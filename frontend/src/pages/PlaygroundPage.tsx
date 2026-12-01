import { useMutation } from '@tanstack/react-query';
import type { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import { Footprints, Loader2, Play, RotateCcw } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { ExecutionResult, TraceResult } from '../api/types';
import { EmptyConsole, RunOutput } from '../components/OutputConsole';
import { StepViewer } from '../components/StepViewer';
import { jumpToLine } from '../lib/editor';
import { STATIC } from '../lib/mode';
import { useProgress } from '../store/progress';

const CodeEditor = lazy(() => import('../components/CodeEditor').then((m) => ({ default: m.CodeEditor })));

const TEMPLATES: Record<string, { label: string; code: string; stdin: string }> = {
  hola: {
    label: 'Hola mundo',
    stdin: '',
    code: `package Playground;

public class Main {

    public static void main(String[] args) {
        System.out.println("¡Hola, mundo!");
    }
}
`,
  },
  entrada: {
    label: 'Leer datos (BufferedReader)',
    stdin: 'Ada\n2024\n',
    code: `package Playground;

import java.io.*;

public class Ejercicio1 {

    public static void main(String[] args) throws IOException {
        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));

        System.out.println("Introduce tu nombre");
        String nombre = leer.readLine();
        System.out.println("Introduce un año");
        int año = Integer.parseInt(leer.readLine());

        if (año % 4 == 0 && año % 100 != 0 || año % 400 == 0) {
            System.out.println(nombre + ", el año " + año + " es bisiesto");
        } else {
            System.out.println(nombre + ", el año " + año + " no es bisiesto");
        }
    }
}
`,
  },
  metodos: {
    label: 'Métodos y recursividad',
    stdin: '10\n',
    code: `package Playground;

import java.io.*;

public class Metodos {

    public static void main(String[] args) throws IOException {
        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));

        System.out.println("¿Cuántos términos de Fibonacci?");
        int n = Integer.parseInt(leer.readLine());
        for (int i = 0; i < n; i++) {
            System.out.print(fibonacci(i) + " ");
        }
        System.out.println();
        System.out.println(n + "! = " + factorial(n));
    }

    public static int fibonacci(int n) {
        if (n <= 1) {
            return n;
        }
        return fibonacci(n - 1) + fibonacci(n - 2);
    }

    public static long factorial(int n) {
        if (n <= 1) {
            return 1;
        }
        return n * factorial(n - 1);
    }
}
`,
  },
  poo: {
    label: 'Clases y objetos',
    stdin: '',
    code: `package Playground;

import java.util.ArrayList;

public class Tienda {

    public static void main(String[] args) {
        ArrayList<Producto> carrito = new ArrayList<>();
        carrito.add(new Producto("Teclado", 25.5));
        carrito.add(new Producto("Ratón", 12));
        carrito.add(new Producto("Monitor", 149.99));

        double total = 0;
        for (Producto p : carrito) {
            System.out.println(p);
            total += p.getPrecio();
        }
        System.out.printf("Total: %.2f €%n", total);
    }
}

class Producto {
    private String nombre;
    private double precio;

    public Producto(String nombre, double precio) {
        this.nombre = nombre;
        this.precio = precio;
    }

    public double getPrecio() {
        return precio;
    }

    @Override
    public String toString() {
        return nombre + " - " + precio + " €";
    }
}
`,
  },
};

const STORAGE_KEY = 'playground';

export function PlaygroundPage() {
  const location = useLocation();
  const incoming = (location.state as { code?: string } | null)?.code;
  const saved = useProgress((s) => s.code[STORAGE_KEY]);
  const saveCode = useProgress((s) => s.saveCode);
  const touch = useProgress((s) => s.touch);

  const [code, setCode] = useState(incoming ?? saved ?? TEMPLATES.hola.code);
  const [stdin, setStdin] = useState('');
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [traceResult, setTraceResult] = useState<TraceResult | null>(null);
  const [traceStep, setTraceStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const editorRef = useRef<ReactCodeMirrorRef | null>(null);

  useEffect(() => {
    if (incoming) {
      setCode(incoming);
      saveCode(STORAGE_KEY, incoming);
      setResult(null);
      window.history.replaceState({}, '');
    }
  }, [incoming, saveCode]);

  const run = useMutation({
    mutationFn: () => api.run(code, stdin),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      touch();
      setTraceResult(null);
      setResult(data);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Error inesperado'),
  });

  const trace = useMutation({
    mutationFn: () => api.trace(code, stdin),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      touch();
      setResult(null);
      setTraceStep(0);
      setTraceResult(data);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Error inesperado'),
  });

  const busy = run.isPending || trace.isPending;
  const doRun = () => !busy && run.mutate();
  const traced = traceResult?.steps[traceStep];

  const loadTemplate = (key: string) => {
    const t = TEMPLATES[key];
    if (!t) return;
    setCode(t.code);
    setStdin(t.stdin);
    saveCode(STORAGE_KEY, t.code);
    setResult(null);
    setTraceResult(null);
  };

  return (
    <div className="playground">
      <div className="pg-toolbar container-wide">
        <div>
          <h1>Playground</h1>
          <p className="muted small">
            Escribe cualquier programa Java y ejecútalo. Tu código se guarda automáticamente.
          </p>
        </div>
        <div className="pg-actions">
          <label className="select">
            <span className="sr-only">Plantilla</span>
            <select defaultValue="" onChange={(e) => (loadTemplate(e.target.value), (e.target.value = ''))}>
              <option value="" disabled>
                Cargar plantilla…
              </option>
              {Object.entries(TEMPLATES).map(([k, t]) => (
                <option key={k} value={k}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-ghost btn-sm" onClick={() => loadTemplate('hola')} title="Empezar de cero">
            <RotateCcw size={14} /> Limpiar
          </button>
          {!STATIC && (
            <button
              className="btn"
              onClick={() => !busy && trace.mutate()}
              disabled={busy}
              title="Ejecuta línea a línea y muestra cómo cambian las variables"
            >
              {trace.isPending ? <Loader2 size={16} className="spin" /> : <Footprints size={16} />} Paso a paso
            </button>
          )}
          <button className="btn btn-primary" onClick={doRun} disabled={busy}>
            {run.isPending ? <Loader2 size={16} className="spin" /> : <Play size={16} />} Ejecutar
          </button>
        </div>
      </div>
      <div className="pg-grid container-wide">
        <div className="pg-editor card">
          <Suspense fallback={<div className="skeleton" style={{ height: '100%' }} />}>
            <CodeEditor
              value={code}
              onChange={(v) => {
                setCode(v);
                saveCode(STORAGE_KEY, v);
                setTraceResult(null);
              }}
              diagnostics={result?.diagnostics ?? traceResult?.diagnostics}
              onRun={doRun}
              editorRef={editorRef}
              traceLine={traced?.line ?? null}
              traceError={!!traced?.exception}
            />
          </Suspense>
        </div>
        <div className="pg-side">
          <label className="card stdin pg-stdin">
            <span className="io-label">Entrada (stdin) · un dato por línea</span>
            <textarea
              value={stdin}
              onChange={(e) => setStdin(e.target.value)}
              rows={5}
              spellCheck={false}
              placeholder="Datos para readLine()"
            />
          </label>
          <div className="card console">
            <div className="console-head">
              <span>{traceResult ? 'Paso a paso' : 'Consola'}</span>
              <span className="muted small">
                <kbd>Ctrl</kbd> + <kbd>Enter</kbd> ejecutar · <kbd>Ctrl</kbd> + <kbd>Espacio</kbd> autocompletar
              </span>
            </div>
            <div className="console-body">
              {error && <div className="callout error">{error}</div>}
              {!error && !result && !traceResult && <EmptyConsole />}
              {!error && traceResult && (
                <StepViewer
                  result={traceResult}
                  step={traceStep}
                  onStep={setTraceStep}
                  onClose={() => setTraceResult(null)}
                  onJump={(l) => jumpToLine(editorRef.current, l)}
                />
              )}
              {!error && result && <RunOutput result={result} onJump={(l) => jumpToLine(editorRef.current, l)} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
