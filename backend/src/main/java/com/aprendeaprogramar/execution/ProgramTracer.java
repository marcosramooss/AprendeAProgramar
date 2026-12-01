package com.aprendeaprogramar.execution;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;

import com.aprendeaprogramar.execution.TraceResult.Frame;
import com.aprendeaprogramar.execution.TraceResult.Step;
import com.aprendeaprogramar.execution.TraceResult.Variable;
import com.sun.jdi.AbsentInformationException;
import com.sun.jdi.ArrayReference;
import com.sun.jdi.ArrayType;
import com.sun.jdi.Bootstrap;
import com.sun.jdi.CharValue;
import com.sun.jdi.ClassType;
import com.sun.jdi.Field;
import com.sun.jdi.IncompatibleThreadStateException;
import com.sun.jdi.LocalVariable;
import com.sun.jdi.Location;
import com.sun.jdi.LongValue;
import com.sun.jdi.Method;
import com.sun.jdi.ObjectReference;
import com.sun.jdi.PrimitiveValue;
import com.sun.jdi.ReferenceType;
import com.sun.jdi.StackFrame;
import com.sun.jdi.StringReference;
import com.sun.jdi.ThreadReference;
import com.sun.jdi.Value;
import com.sun.jdi.VirtualMachine;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.connect.IllegalConnectorArgumentsException;
import com.sun.jdi.connect.ListeningConnector;
import com.sun.jdi.event.BreakpointEvent;
import com.sun.jdi.event.ClassPrepareEvent;
import com.sun.jdi.event.Event;
import com.sun.jdi.event.EventSet;
import com.sun.jdi.event.LocatableEvent;
import com.sun.jdi.event.StepEvent;
import com.sun.jdi.event.VMDeathEvent;
import com.sun.jdi.event.VMDisconnectEvent;
import com.sun.jdi.request.BreakpointRequest;
import com.sun.jdi.request.ClassPrepareRequest;
import com.sun.jdi.request.EventRequest;
import com.sun.jdi.request.EventRequestManager;
import com.sun.jdi.request.StepRequest;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Ejecuta el programa del alumno bajo el depurador de Java (JDI) y registra cada línea:
 * la pila de llamadas, las variables de cada método y la salida mostrada hasta ese
 * momento. Así el alumno puede ver cómo cambian las variables en cada vuelta de un bucle.
 */
final class ProgramTracer {

    private static final Logger log = LoggerFactory.getLogger(ProgramTracer.class);

    /** Máximo de pasos registrados: suficiente para entender un bucle sin generar respuestas enormes. */
    static final int MAX_STEPS = 800;
    private static final int MAX_FRAMES = 8;
    private static final int MAX_ITEMS = 30;
    private static final int MAX_ROWS = 12;
    private static final int MAX_FIELDS = 15;
    private static final int MAX_STRING = 120;
    private static final Duration MIN_TIMEOUT = Duration.ofSeconds(20);

    private static final String[] EXCLUDED = {"java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*", "aap.*",
        "*.Lecturas", "Lecturas"};

    private final ExecutionProperties props;
    private final List<CompilerDiagnostic> diagnostics;
    private final String mainClass;
    private final Function<List<String>, ProcessBuilder> command;

    private final List<Step> steps = new ArrayList<>();
    private final List<Long> stepOutput = new ArrayList<>();
    private ClassType launcher;
    private boolean truncated;

    ProgramTracer(ExecutionProperties props, List<CompilerDiagnostic> diagnostics, String mainClass,
            Function<List<String>, ProcessBuilder> command) {
        this.props = props;
        this.diagnostics = diagnostics;
        this.mainClass = mainClass;
        this.command = command;
    }

    TraceResult trace(String stdin) {
        long start = System.nanoTime();
        Duration limit = props.timeout().multipliedBy(4).compareTo(MIN_TIMEOUT) > 0
                ? props.timeout().multipliedBy(4) : MIN_TIMEOUT;
        long deadline = System.currentTimeMillis() + limit.toMillis();

        ListeningConnector connector = Bootstrap.virtualMachineManager().listeningConnectors().stream()
                .filter(c -> "com.sun.jdi.SocketListen".equals(c.name()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("El servidor no tiene el depurador de Java (jdk.jdi)."));
        Map<String, Connector.Argument> args = connector.defaultArguments();
        args.get("port").setValue("0");
        args.get("localAddress").setValue("127.0.0.1");
        args.get("timeout").setValue("15000");

        Process process = null;
        VirtualMachine vm = null;
        JavaCodeRunner.LimitedCapture out = new JavaCodeRunner.LimitedCapture(props.maxOutputBytes());
        JavaCodeRunner.LimitedCapture err = new JavaCodeRunner.LimitedCapture(props.maxOutputBytes());
        boolean timedOut = false;
        CompletableFuture<Void> readers = CompletableFuture.completedFuture(null);
        try {
            String address = connector.startListening(args);
            try {
                ProcessBuilder pb = command.apply(List.of(
                        "-agentlib:jdwp=transport=dt_socket,server=n,suspend=y,address=" + address,
                        "-Daap.traza=true"));
                process = pb.start();
                Process p = process;
                readers = CompletableFuture.allOf(
                        CompletableFuture.runAsync(() -> out.drain(p.getInputStream()), Thread::startVirtualThread),
                        CompletableFuture.runAsync(() -> err.drain(p.getErrorStream()), Thread::startVirtualThread));
                Thread.startVirtualThread(() -> {
                    try (OutputStream in = p.getOutputStream()) {
                        in.write(stdin.getBytes(StandardCharsets.UTF_8));
                    } catch (IOException ignored) {
                        // el programa terminó sin leer toda la entrada
                    }
                });
                vm = connector.accept(args);
            } finally {
                connector.stopListening(args);
            }
            timedOut = !runEventLoop(vm, deadline);
        } catch (IOException e) {
            throw new UncheckedIOException("No se ha podido iniciar la ejecución paso a paso", e);
        } catch (IllegalConnectorArgumentsException e) {
            throw new IllegalStateException(e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            timedOut = true;
        } finally {
            finish(vm, process, timedOut);
            try {
                readers.get(2, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException e) {
                log.debug("Lectura de salida incompleta", e);
            }
        }

        int exit = process.isAlive() ? -1 : process.exitValue();
        String stdout = out.text();
        String stderr = JavaCodeRunner.cleanErr(err.text());
        List<Step> withOutput = new ArrayList<>(steps.size());
        for (int i = 0; i < steps.size(); i++) {
            Step s = steps.get(i);
            withOutput.add(new Step(s.line(), s.frames(), out.prefix(stepOutput.get(i)), null));
        }
        ExecutionStatus status = timedOut ? ExecutionStatus.TIMEOUT
                : exit == 0 ? ExecutionStatus.OK : ExecutionStatus.RUNTIME_ERROR;
        String hint = null;
        if (status == ExecutionStatus.TIMEOUT) {
            hint = ErrorHints.forTimeout(limit.toSeconds());
        } else if (status == ExecutionStatus.RUNTIME_ERROR) {
            hint = ErrorHints.forRuntime(stderr);
            if (!withOutput.isEmpty()) {
                // La excepción se produjo en la última línea registrada.
                Step last = withOutput.remove(withOutput.size() - 1);
                withOutput.add(new Step(last.line(), last.frames(), last.stdout(), exceptionLine(stderr)));
            }
        }
        long ms = (System.nanoTime() - start) / 1_000_000;
        return new TraceResult(status, diagnostics, List.copyOf(withOutput), stdout, stderr, truncated, ms, hint);
    }

    /** Devuelve false si se agotó el tiempo. */
    private boolean runEventLoop(VirtualMachine vm, long deadline) throws InterruptedException {
        EventRequestManager erm = vm.eventRequestManager();
        ClassPrepareRequest prepare = erm.createClassPrepareRequest();
        prepare.addClassFilter(mainClass);
        prepare.setSuspendPolicy(EventRequest.SUSPEND_ALL);
        prepare.enable();
        StepRequest stepRequest = null;
        vm.resume();

        while (true) {
            long left = deadline - System.currentTimeMillis();
            if (left <= 0) {
                return false;
            }
            EventSet set = vm.eventQueue().remove(left);
            if (set == null) {
                return false;
            }
            for (Event event : set) {
                if (event instanceof VMDeathEvent || event instanceof VMDisconnectEvent) {
                    return true;
                }
                if (event instanceof ClassPrepareEvent cpe) {
                    breakAtMain(erm, cpe.referenceType());
                } else if (event instanceof BreakpointEvent be) {
                    erm.deleteEventRequest(be.request());
                    stepRequest = erm.createStepRequest(be.thread(), StepRequest.STEP_LINE, StepRequest.STEP_INTO);
                    for (String pattern : EXCLUDED) {
                        stepRequest.addClassExclusionFilter(pattern);
                    }
                    stepRequest.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD);
                    stepRequest.enable();
                    record(vm, be);
                } else if (event instanceof StepEvent se) {
                    record(vm, se);
                    if (steps.size() >= MAX_STEPS && stepRequest != null) {
                        truncated = true;
                        erm.deleteEventRequest(stepRequest);
                        stepRequest = null;
                    }
                }
            }
            set.resume();
        }
    }

    private void breakAtMain(EventRequestManager erm, ReferenceType type) {
        for (Method m : type.methodsByName("main")) {
            if (m.isStatic() && m.location() != null) {
                BreakpointRequest bp = erm.createBreakpointRequest(m.location());
                bp.setSuspendPolicy(EventRequest.SUSPEND_EVENT_THREAD);
                bp.enable();
                return;
            }
        }
    }

    private void record(VirtualMachine vm, LocatableEvent event) {
        Location here = event.location();
        if (isExcluded(here.declaringType().name()) || here.lineNumber() < 0) {
            return;
        }
        ThreadReference thread = event.thread();
        List<Frame> frames = new ArrayList<>();
        try {
            for (StackFrame frame : thread.frames()) {
                Location loc = frame.location();
                if (isExcluded(loc.declaringType().name())) {
                    continue;
                }
                frames.add(describeFrame(frame, frames.isEmpty()));
                if (frames.size() >= MAX_FRAMES) {
                    break;
                }
            }
        } catch (IncompatibleThreadStateException e) {
            return;
        }
        steps.add(new Step(here.lineNumber(), List.copyOf(frames), null, null));
        stepOutput.add(outputBytes(vm));
    }

    private Frame describeFrame(StackFrame frame, boolean top) {
        Location loc = frame.location();
        List<Variable> vars = new ArrayList<>();
        try {
            for (LocalVariable lv : frame.visibleVariables()) {
                if (lv.name().equals("args") && lv.typeName().equals("java.lang.String[]")) {
                    continue; // siempre vacío: solo despista
                }
                vars.add(describe(lv.name(), simpleType(lv.typeName()), frame.getValue(lv), 0));
            }
        } catch (AbsentInformationException ignored) {
            // clase sin información de depuración
        }
        ObjectReference self = frame.thisObject();
        if (self != null) {
            vars.add(describe("this", simpleType(self.referenceType().name()), self, 0));
        }
        if (top) {
            ReferenceType type = loc.declaringType();
            for (Field f : type.fields()) {
                if (f.isStatic() && !f.isFinal() && !f.isSynthetic()) {
                    vars.add(describe(f.name() + " (static)", simpleType(f.typeName()), type.getValue(f), 0));
                }
            }
        }
        return new Frame(loc.method().name(), simpleType(loc.declaringType().name()), loc.lineNumber(),
                List.copyOf(vars));
    }

    // ---------- Descripción de valores ----------

    private Variable describe(String name, String type, Value v, int depth) {
        if (v == null) {
            return Variable.simple(name, type, "null");
        }
        if (v instanceof PrimitiveValue || v instanceof StringReference) {
            return Variable.simple(name, type, shortValue(v, depth));
        }
        if (v instanceof ArrayReference arr) {
            return describeArray(name, type, arr);
        }
        ObjectReference obj = (ObjectReference) v;
        String cls = obj.referenceType().name();
        String boxed = boxedValue(obj);
        if (boxed != null) {
            return Variable.simple(name, type, boxed);
        }
        List<String> listItems = listItems(obj);
        if (listItems != null) {
            return new Variable(name, type, simpleType(cls) + " (" + listSize(obj, listItems) + " elementos)",
                    listItems, null, null);
        }
        List<Variable> entries = mapEntries(obj, depth);
        if (entries != null) {
            return new Variable(name, type, simpleType(cls) + " (" + entries.size()
                    + (entries.size() >= MAX_ITEMS ? "+" : "") + " entradas)", null, null, entries);
        }
        List<String> setItems = setItems(obj);
        if (setItems != null) {
            return new Variable(name, type, simpleType(cls) + " (" + setItems.size() + " elementos)", setItems,
                    null, null);
        }
        if (isEnum(obj)) {
            return Variable.simple(name, type, enumName(obj));
        }
        if (isExcluded(cls)) {
            return Variable.simple(name, type, simpleType(cls));
        }
        // Objeto de una clase del alumno: sus atributos.
        List<Variable> fields = new ArrayList<>();
        if (depth < 2) {
            for (Field f : obj.referenceType().allFields()) {
                if (f.isStatic() || f.isSynthetic()) {
                    continue;
                }
                fields.add(describe(f.name(), simpleType(f.typeName()), obj.getValue(f), depth + 1));
                if (fields.size() >= MAX_FIELDS) {
                    break;
                }
            }
        }
        return new Variable(name, type, shortValue(obj, depth), null, null, fields.isEmpty() ? null : fields);
    }

    private Variable describeArray(String name, String type, ArrayReference arr) {
        int n = arr.length();
        String component = ((ArrayType) arr.referenceType()).componentTypeName();
        List<Value> values = n == 0 ? List.of() : arr.getValues(0, Math.min(n, MAX_ITEMS));
        if (component.endsWith("[]")) {
            List<List<String>> rows = new ArrayList<>();
            int cols = 0;
            for (Value row : values.subList(0, Math.min(values.size(), MAX_ROWS))) {
                List<String> cells = new ArrayList<>();
                if (row instanceof ArrayReference r) {
                    cols = Math.max(cols, r.length());
                    for (Value c : r.length() == 0 ? List.<Value>of() : r.getValues(0, Math.min(r.length(), MAX_ROWS))) {
                        cells.add(shortValue(c, 1));
                    }
                }
                rows.add(cells);
            }
            String dims = simpleType(component.substring(0, component.indexOf('['))) + "[" + n + "][" + cols + "]";
            return new Variable(name, type, dims, null, rows, null);
        }
        List<String> items = new ArrayList<>();
        for (Value item : values) {
            items.add(shortValue(item, 1));
        }
        return new Variable(name, type, simpleType(component) + "[" + n + "]", items, null, null);
    }

    /** Valor en una línea, para celdas de arrays, elementos de listas y atributos anidados. */
    private String shortValue(Value v, int depth) {
        if (v == null) {
            return "null";
        }
        if (v instanceof CharValue c) {
            return "'" + c.value() + "'";
        }
        if (v instanceof PrimitiveValue p) {
            return p.toString();
        }
        if (v instanceof StringReference s) {
            String text = s.value().replace("\n", "\\n").replace("\t", "\\t");
            return "\"" + (text.length() > MAX_STRING ? text.substring(0, MAX_STRING) + "…" : text) + "\"";
        }
        if (v instanceof ArrayReference a) {
            String component = ((ArrayType) a.referenceType()).componentTypeName();
            return simpleType(component) + "[" + a.length() + "]";
        }
        ObjectReference obj = (ObjectReference) v;
        String boxed = boxedValue(obj);
        if (boxed != null) {
            return boxed;
        }
        if (isEnum(obj)) {
            return enumName(obj);
        }
        String cls = simpleType(obj.referenceType().name());
        if (isExcluded(obj.referenceType().name())) {
            List<String> items = listItems(obj);
            return items != null ? cls + items : cls;
        }
        if (depth > 2) {
            return cls + "{…}";
        }
        StringBuilder sb = new StringBuilder(cls).append('{');
        int count = 0;
        for (Field f : obj.referenceType().allFields()) {
            if (f.isStatic() || f.isSynthetic()) {
                continue;
            }
            if (count++ > 0) {
                sb.append(", ");
            }
            if (count > 6) {
                sb.append('…');
                break;
            }
            sb.append(f.name()).append('=').append(shortValue(obj.getValue(f), depth + 1));
        }
        return sb.append('}').toString();
    }

    private static final java.util.Set<String> BOXED = java.util.Set.of("java.lang.Integer", "java.lang.Long",
            "java.lang.Double", "java.lang.Float", "java.lang.Short", "java.lang.Byte", "java.lang.Character",
            "java.lang.Boolean");

    private String boxedValue(ObjectReference obj) {
        String cls = obj.referenceType().name();
        if (!BOXED.contains(cls)) {
            return null;
        }
        Field value = obj.referenceType().fieldByName("value");
        return value == null ? null : shortValue(obj.getValue(value), 1);
    }

    private static Value field(ObjectReference obj, String name) {
        Field f = obj.referenceType().fieldByName(name);
        return f == null ? null : obj.getValue(f);
    }

    private static boolean isSubclassOf(ObjectReference obj, String className) {
        if (!(obj.referenceType() instanceof ClassType ct)) {
            return false;
        }
        for (ClassType t = ct; t != null; t = t.superclass()) {
            if (t.name().equals(className)) {
                return true;
            }
        }
        return false;
    }

    /** Elementos de ArrayList, Vector o LinkedList (leídos de sus campos internos). */
    private List<String> listItems(ObjectReference obj) {
        if (isSubclassOf(obj, "java.util.ArrayList") || isSubclassOf(obj, "java.util.Vector")) {
            Value data = field(obj, "elementData");
            Value size = field(obj, "size");
            if (size == null) {
                size = field(obj, "elementCount");
            }
            if (!(data instanceof ArrayReference arr) || !(size instanceof PrimitiveValue sz)) {
                return null;
            }
            int n = Math.min(sz.intValue(), Math.min(arr.length(), MAX_ITEMS));
            List<String> items = new ArrayList<>();
            for (Value v : n == 0 ? List.<Value>of() : arr.getValues(0, n)) {
                items.add(shortValue(v, 1));
            }
            return items;
        }
        if (isSubclassOf(obj, "java.util.LinkedList")) {
            List<String> items = new ArrayList<>();
            Value node = field(obj, "first");
            while (node instanceof ObjectReference n && items.size() < MAX_ITEMS) {
                items.add(shortValue(field(n, "item"), 1));
                node = field(n, "next");
            }
            return items;
        }
        return null;
    }

    private static int listSize(ObjectReference obj, List<String> shown) {
        Value size = field(obj, "size");
        if (size == null) {
            size = field(obj, "elementCount");
        }
        return size instanceof PrimitiveValue p ? p.intValue() : shown.size();
    }

    /** Pares clave → valor de HashMap, LinkedHashMap y TreeMap. */
    private List<Variable> mapEntries(ObjectReference obj, int depth) {
        List<Variable> entries = new ArrayList<>();
        if (isSubclassOf(obj, "java.util.LinkedHashMap")) {
            Value e = field(obj, "head");
            while (e instanceof ObjectReference n && entries.size() < MAX_ITEMS) {
                entries.add(entry(n));
                e = field(n, "after");
            }
            return entries;
        }
        if (isSubclassOf(obj, "java.util.HashMap")) {
            Value table = field(obj, "table");
            if (table instanceof ArrayReference arr) {
                for (Value bucket : arr.length() == 0 ? List.<Value>of() : arr.getValues()) {
                    Value e = bucket;
                    while (e instanceof ObjectReference n && entries.size() < MAX_ITEMS) {
                        entries.add(entry(n));
                        e = field(n, "next");
                    }
                }
            }
            return entries;
        }
        if (isSubclassOf(obj, "java.util.TreeMap")) {
            // Recorrido en orden (iterativo) del árbol rojo-negro.
            java.util.ArrayDeque<ObjectReference> stack = new java.util.ArrayDeque<>();
            Value cur = field(obj, "root");
            while ((cur instanceof ObjectReference || !stack.isEmpty()) && entries.size() < MAX_ITEMS) {
                while (cur instanceof ObjectReference n) {
                    stack.push(n);
                    cur = field(n, "left");
                }
                ObjectReference n = stack.pop();
                entries.add(entry(n));
                cur = field(n, "right");
            }
            return entries;
        }
        return null;
    }

    private Variable entry(ObjectReference node) {
        return Variable.simple(shortValue(field(node, "key"), 1), "", shortValue(field(node, "value"), 1));
    }

    /** Elementos de HashSet, LinkedHashSet y TreeSet (guardan los datos en un mapa interno). */
    private List<String> setItems(ObjectReference obj) {
        if (!isSubclassOf(obj, "java.util.HashSet") && !isSubclassOf(obj, "java.util.TreeSet")) {
            return null;
        }
        Value map = field(obj, "map");
        if (!(map instanceof ObjectReference m)) {
            return null;
        }
        List<Variable> entries = mapEntries(m, 1);
        return entries == null ? null : entries.stream().map(Variable::name).toList();
    }

    private static boolean isEnum(ObjectReference obj) {
        return isSubclassOf(obj, "java.lang.Enum");
    }

    private String enumName(ObjectReference obj) {
        Value name = field(obj, "name");
        return name instanceof StringReference s ? s.value() : simpleType(obj.referenceType().name());
    }

    private long outputBytes(VirtualMachine vm) {
        if (launcher == null) {
            List<ReferenceType> types = vm.classesByName("aap.runtime.Lanzador");
            if (types.isEmpty() || !(types.get(0) instanceof ClassType ct)) {
                return 0;
            }
            launcher = ct;
        }
        Field f = launcher.fieldByName("bytesEscritos");
        Value v = f == null ? null : launcher.getValue(f);
        return v instanceof LongValue l ? l.value() : 0;
    }

    private static boolean isExcluded(String className) {
        return className.startsWith("java.") || className.startsWith("javax.") || className.startsWith("jdk.")
                || className.startsWith("sun.") || className.startsWith("com.sun.")
                || className.startsWith("aap.") || className.equals("Lecturas") || className.endsWith(".Lecturas");
    }

    /** "java.util.ArrayList" → "ArrayList"; "Ejercicios.Persona$Dir" → "Persona.Dir". */
    static String simpleType(String name) {
        String base = name;
        int lt = base.indexOf('<');
        if (lt >= 0) {
            base = base.substring(0, lt);
        }
        String suffix = "";
        int br = base.indexOf('[');
        if (br >= 0) {
            suffix = base.substring(br);
            base = base.substring(0, br);
        }
        int dot = base.lastIndexOf('.');
        return base.substring(dot + 1).replace('$', '.') + suffix;
    }

    private static String exceptionLine(String stderr) {
        for (String line : stderr.split("\n")) {
            String l = line.strip();
            if (l.isEmpty()) {
                continue;
            }
            return l.replaceFirst("^Exception in thread \"[^\"]*\"\\s*", "");
        }
        return "El programa terminó con un error";
    }

    private void finish(VirtualMachine vm, Process process, boolean timedOut) {
        if (process == null) {
            return;
        }
        try {
            if (vm != null && !timedOut) {
                // Si quedaba algo por ejecutar (pasos de más), se deja terminar sin registrar.
                process.waitFor(Math.max(1, props.timeout().toMillis()), TimeUnit.MILLISECONDS);
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        if (process.isAlive()) {
            if (vm != null) {
                try {
                    vm.exit(1);
                } catch (RuntimeException e) {
                    log.debug("La JVM depurada ya no responde", e);
                }
            }
            process.descendants().forEach(ProcessHandle::destroyForcibly);
            process.destroyForcibly();
            try {
                process.waitFor(2, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        try {
            if (vm != null) {
                vm.dispose();
            }
        } catch (RuntimeException ignored) {
            // ya desconectada
        }
    }
}
