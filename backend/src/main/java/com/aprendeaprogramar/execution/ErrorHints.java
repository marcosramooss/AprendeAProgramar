package com.aprendeaprogramar.execution;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Traduce los errores más habituales de javac y de la JVM a explicaciones en
 * español pensadas para quien empieza.
 */
public final class ErrorHints {

    private static final Map<String, String> COMPILER = new LinkedHashMap<>();
    private static final Map<String, String> RUNTIME = new LinkedHashMap<>();
    private static final Pattern EXCEPTION = Pattern.compile(
            "Exception in thread \"[^\"]*\" ([\\w.$]+)(?::\\s*(.*))?");

    static {
        String cantResolve = "Java no encuentra ese nombre. Comprueba que la variable, método o clase esté "
                + "declarada, que esté bien escrita (Java distingue mayúsculas de minúsculas) y que hayas "
                + "importado la clase (por ejemplo: import java.io.*;).";
        COMPILER.put("compiler.err.cant.resolve", cantResolve);
        COMPILER.put("compiler.err.cant.resolve.location", cantResolve);
        COMPILER.put("compiler.err.cant.resolve.location.args", cantResolve);
        COMPILER.put("compiler.err.cant.resolve.args", cantResolve);
        String expected = "Falta un símbolo. Lo más habitual es olvidar el punto y coma ';' al final de "
                + "la instrucción, o un paréntesis o llave sin cerrar.";
        COMPILER.put("compiler.err.expected", expected);
        COMPILER.put("compiler.err.expected2", expected);
        COMPILER.put("compiler.err.expected3", expected);
        COMPILER.put("compiler.err.expected4", expected);
        COMPILER.put("compiler.err.premature.eof",
                "El código termina antes de tiempo: casi seguro que falta cerrar una llave '}'.");
        COMPILER.put("compiler.err.prob.found.req",
                "Tipos incompatibles: intentas guardar un valor de un tipo en una variable de otro tipo. "
                        + "Puede que necesites un cast, por ejemplo (int) 3.7, o convertir un texto con "
                        + "Integer.parseInt(...).");
        COMPILER.put("compiler.err.var.might.not.have.been.initialized",
                "Usas una variable antes de darle un valor. Inicialízala al declararla o asegúrate de que "
                        + "todos los caminos le asignan un valor.");
        COMPILER.put("compiler.err.already.defined",
                "Ya existe algo con ese nombre en este bloque. Cambia el nombre o elimina la declaración repetida.");
        COMPILER.put("compiler.err.unreported.exception.need.to.catch.or.throw",
                "Este código puede lanzar una excepción comprobada. Añade 'throws IOException' a la "
                        + "cabecera del método o envuélvelo en un bloque try/catch.");
        COMPILER.put("compiler.err.missing.ret.stmt",
                "El método promete devolver un valor, pero algún camino termina sin 'return'.");
        COMPILER.put("compiler.err.not.stmt",
                "Eso no es una instrucción válida. ¿Has escrito una expresión suelta o te falta un operador?");
        COMPILER.put("compiler.err.illegal.start.of.expr",
                "Hay algo fuera de sitio. Revisa que las llaves '{ }' y los paréntesis estén bien emparejados.");
        COMPILER.put("compiler.err.illegal.start.of.type",
                "Hay código fuera de un método. Las instrucciones deben ir dentro de main u otro método.");
        COMPILER.put("compiler.err.class.method.or.field.expected",
                "Se esperaba una clase, método o atributo. Probablemente sobra o falta una llave '}'.");
        COMPILER.put("compiler.err.unclosed.str.lit", "Falta cerrar las comillas de un texto: \"...\".");
        COMPILER.put("compiler.err.unclosed.char.lit", "Falta cerrar la comilla simple de un char: 'a'.");
        COMPILER.put("compiler.err.operator.cant.be.applied",
                "Ese operador no se puede usar con ese tipo de dato.");
        COMPILER.put("compiler.err.operator.cant.be.applied.1",
                "Ese operador no se puede usar con esos tipos. Por ejemplo, no puedes usar && con números "
                        + "ni comparar textos con <.");
        COMPILER.put("compiler.err.incomparable.types",
                "Estás comparando dos valores de tipos que no se pueden comparar entre sí.");
        COMPILER.put("compiler.err.non-static.cant.be.ref",
                "Usas un método o atributo no estático desde main (que es static). Decláralo 'static' "
                        + "o crea un objeto y llámalo a través de él.");
        COMPILER.put("compiler.err.unreachable.stmt",
                "Código inalcanzable: esta línea nunca se ejecutará porque va después de un return, break o continue.");
        COMPILER.put("compiler.err.cant.apply.symbol",
                "Llamas al método con argumentos incorrectos: revisa cuántos le pasas y de qué tipo son.");
        COMPILER.put("compiler.err.cant.apply.symbols",
                "Ninguna versión de ese método acepta esos argumentos. Revisa el número y el tipo de los parámetros.");
        COMPILER.put("compiler.err.does.not.override.abstract",
                "La clase debe implementar todos los métodos abstractos de su superclase o interfaz.");
        COMPILER.put("compiler.err.else.without.if",
                "'else' sin 'if'. Suele pasar por poner ';' justo después del if o por llaves mal cerradas.");
        COMPILER.put("compiler.err.break.outside.switch.loop",
                "'break' solo puede usarse dentro de un bucle o de un switch.");
        COMPILER.put("compiler.err.cant.deref",
                "No puedes usar '.' sobre un tipo primitivo (int, double, char...). Solo los objetos tienen métodos.");
        COMPILER.put("compiler.err.abstract.cant.be.instantiated",
                "No se puede hacer 'new' de una clase abstracta o interfaz. Crea un objeto de una subclase concreta.");
        COMPILER.put("compiler.err.report.access",
                "Ese miembro es private (o no es accesible desde aquí). Usa un getter/setter o cambia la visibilidad.");
        COMPILER.put("compiler.err.cant.assign.val.to.var",
                "Intentas cambiar el valor de una constante 'final'. Una vez asignada no se puede modificar.");
        COMPILER.put("compiler.err.missing.meth.body.or.decl.abstract",
                "El método no tiene cuerpo. Añade las llaves { } o decláralo abstract.");
        COMPILER.put("compiler.err.invalid.meth.decl.ret.type.req",
                "Falta el tipo de retorno del método (usa void si no devuelve nada). Si es un constructor, "
                        + "debe llamarse exactamente igual que la clase.");
        COMPILER.put("compiler.err.int.number.too.large",
                "El número es demasiado grande para un int. Usa long y añade una L al final: 10000000000L.");
        COMPILER.put("compiler.err.duplicate.class", "Hay dos clases con el mismo nombre.");
        COMPILER.put("compiler.err.call.must.be.first.stmt.in.ctor",
                "La llamada a super(...) o this(...) debe ser la primera instrucción del constructor.");

        RUNTIME.put("java.security.AccessControlException",
                "Por seguridad, los programas no pueden usar la red, ejecutar otros programas ni leer ficheros "
                        + "fuera de su carpeta de trabajo. Usa rutas relativas como \"datos.txt\".");
        RUNTIME.put("java.lang.ArithmeticException",
                "División entre cero con números enteros. Comprueba el divisor antes de dividir.");
        RUNTIME.put("java.lang.ArrayIndexOutOfBoundsException",
                "Accedes a una posición que no existe en el array. Recuerda: los índices van de 0 a length - 1.");
        RUNTIME.put("java.lang.StringIndexOutOfBoundsException",
                "Accedes a una posición que no existe en el String. Los índices van de 0 a length() - 1.");
        RUNTIME.put("java.lang.IndexOutOfBoundsException",
                "Accedes a una posición que no existe en la lista. Los índices van de 0 a size() - 1.");
        RUNTIME.put("java.lang.NullPointerException",
                "Usas una referencia que vale null (un objeto que no se ha creado con new, o una entrada "
                        + "que no existe). Si lees datos, comprueba que el programa recibe todas las líneas que espera.");
        RUNTIME.put("java.lang.NumberFormatException",
                "Intentas convertir a número un texto que no es un número válido (o una línea vacía). "
                        + "Revisa la entrada estándar.");
        RUNTIME.put("java.util.InputMismatchException",
                "El dato introducido no coincide con el tipo esperado.");
        RUNTIME.put("java.util.NoSuchElementException",
                "El programa intenta leer más datos de los que hay en la entrada estándar.");
        RUNTIME.put("java.lang.ClassCastException",
                "Intentas convertir un objeto a un tipo que no es el suyo. Usa instanceof antes del cast.");
        RUNTIME.put("java.lang.StackOverflowError",
                "Recursión infinita: el método se llama a sí mismo sin llegar nunca al caso base.");
        RUNTIME.put("java.lang.OutOfMemoryError",
                "El programa se ha quedado sin memoria. ¿Creas objetos o arrays dentro de un bucle infinito?");
        RUNTIME.put("java.util.ConcurrentModificationException",
                "Modificas una colección mientras la recorres con for-each. Usa un Iterator o recórrela por índice.");
        RUNTIME.put("java.lang.IllegalArgumentException",
                "Se ha pasado un argumento no válido a un método.");
        RUNTIME.put("java.lang.IllegalStateException",
                "Se ha llamado a un método en un momento en el que el objeto no lo permite.");
    }

    private ErrorHints() {
    }

    public static String forCompilerCode(String code) {
        return code == null ? null : COMPILER.get(code);
    }

    /**
     * Busca la excepción que ha terminado el programa en la salida de error y
     * devuelve una explicación.
     */
    public static String forRuntime(String stderr) {
        if (stderr == null || stderr.isBlank()) {
            return null;
        }
        Matcher m = EXCEPTION.matcher(stderr);
        String type = null;
        if (m.find()) {
            type = m.group(1);
        } else {
            for (String known : RUNTIME.keySet()) {
                if (stderr.contains(known)) {
                    type = known;
                    break;
                }
            }
        }
        if (type == null) {
            return null;
        }
        String hint = RUNTIME.get(type);
        String simple = type.substring(type.lastIndexOf('.') + 1);
        return hint != null ? simple + ": " + hint
                : simple + ": el programa ha terminado con una excepción no capturada.";
    }

    public static String forTimeout(long seconds) {
        return "El programa ha superado el tiempo máximo (" + seconds + " s). ¿Hay un bucle infinito, "
                + "o el programa espera más datos de entrada de los que le has dado?";
    }
}
