import type { CompilerDiagnostic, ExecutionResult, OutputComparison, SubmissionResult, TestResult } from '../api/types';
import { ApiError } from '../api/client';
import { useToasts } from '../store/toasts';
import { BASE } from './mode';

/** Versión de CheerpJ (JVM en WebAssembly) y de Java que ofrece. */
const CHEERPJ_LOADER = 'https://cjrtnc.leaningtech.com/5.0/loader.js';
const RUN_TIMEOUT_MS = 5000;
const MAX_SHOWN_OUTPUT = 4000;

interface MotorApi {
  compilar(code: string): Promise<string>;
  ejecutar(stdin: string, files: string, timeoutMs: number): Promise<string>;
  comparar(actual: string, expected: string, mode: string): Promise<string>;
}

declare global {
  interface Window {
    cheerpjInit?: (options: Record<string, unknown>) => Promise<void>;
    cheerpjRunLibrary?: (classPath: string) => Promise<{ aap: { browser: { Motor: Promise<MotorApi> } } }>;
  }
}

interface BrowserTest {
  name: string | null;
  input: string;
  expected: string;
  match: string;
  hidden: boolean;
  files: Record<string, string>;
}

export interface ExerciseTests {
  exerciseId: string;
  xp: number;
  files: Record<string, string>;
  tests: BrowserTest[];
}

let motor: Promise<MotorApi> | null = null;

/**
 * Mensaje cuando no se puede descargar o arrancar Java en el navegador. Lo más habitual es que
 * la red bloquee el servidor de CheerpJ (filtros, cortafuegos o bloqueos temporales de algunas
 * direcciones de Cloudflare por parte del operador).
 */
const ENGINE_UNAVAILABLE =
  'No se ha podido cargar Java en tu navegador: tu red está bloqueando el servidor de CheerpJ ' +
  '(cjrtnc.leaningtech.com). Prueba con otra conexión (por ejemplo, datos del móvil) o con una VPN, ' +
  'o usa la app instalada, que no lo necesita. La teoría y los apuntes siguen funcionando.';

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      reject(new Error('No se ha podido descargar CheerpJ'));
    };
    document.head.appendChild(s);
  });
}

/** Arranca Java en el navegador la primera vez (tarda unos segundos; luego queda en caché). */
function getMotor(): Promise<MotorApi> {
  if (!motor) {
    useToasts.getState().push({
      kind: 'info',
      title: 'Preparando Java en tu navegador…',
      description: 'Solo la primera vez: se descarga una JVM que funciona sin servidor.',
      duration: 8000,
    });
    motor = (async () => {
      await loadScript(CHEERPJ_LOADER);
      await window.cheerpjInit!({ version: 17, status: 'none' });
      // CheerpJ ve el servidor web en /app/.
      const lib = await window.cheerpjRunLibrary!(`/app${BASE}aap-browser.jar`);
      return await lib.aap.browser.Motor;
    })().catch((e) => {
      motor = null;
      console.error('CheerpJ no disponible', e);
      throw new ApiError(ENGINE_UNAVAILABLE, 0);
    });
  }
  return motor;
}

/** El motor guarda el programa compilado: las llamadas van de una en una. */
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(task: () => Promise<T>): Promise<T> {
  const guarded = () =>
    task().catch((e: unknown) => {
      if (e instanceof ApiError) throw e;
      console.error('Error del motor de Java del navegador', e);
      throw new ApiError('Java se ha detenido en el navegador. Recarga la página y vuelve a intentarlo.', 0);
    });
  const next = queue.then(guarded, guarded);
  queue = next.catch(() => undefined);
  return next;
}

function encodeFiles(files: Record<string, string>): string {
  return Object.entries(files)
    .flatMap(([name, content]) => [name, content])
    .join('\0');
}

interface Compiled {
  ok: boolean;
  diagnostics: CompilerDiagnostic[];
  timeMs: number;
}

async function compile(m: MotorApi, code: string): Promise<Compiled> {
  return JSON.parse(await m.compilar(code)) as Compiled;
}

async function execute(m: MotorApi, stdin: string, files: Record<string, string>): Promise<ExecutionResult> {
  return JSON.parse(await m.ejecutar(stdin, encodeFiles(files), RUN_TIMEOUT_MS)) as ExecutionResult;
}

const COMPILE_HINT = 'El programa no compila. Corrige los errores marcados en el editor.';

export function runInBrowser(
  code: string,
  stdin: string,
  files: Record<string, string> = {},
): Promise<ExecutionResult> {
  return serial(async () => {
    const m = await getMotor();
    const c = await compile(m, code);
    if (!c.ok) {
      return {
        status: 'COMPILE_ERROR',
        diagnostics: c.diagnostics,
        stdout: '',
        stderr: '',
        timeMs: c.timeMs,
        truncated: false,
        hint: COMPILE_HINT,
      } as ExecutionResult;
    }
    const r = await execute(m, stdin, files);
    return { ...r, diagnostics: c.diagnostics };
  });
}

function clip(s: string): string {
  return s.length <= MAX_SHOWN_OUTPUT ? s : s.slice(0, MAX_SHOWN_OUTPUT) + '\n…';
}

/** Corrige con las mismas reglas que el servidor (ver GradingService). */
export function gradeInBrowser(data: ExerciseTests, code: string): Promise<SubmissionResult> {
  return serial(async () => {
    const m = await getMotor();
    const total = data.tests.length;
    const c = await compile(m, code);
    if (!c.ok) {
      return {
        exerciseId: data.exerciseId,
        passed: false,
        passedCount: 0,
        total,
        xp: 0,
        status: 'COMPILE_ERROR',
        diagnostics: c.diagnostics,
        results: [],
      } as SubmissionResult;
    }
    const results: TestResult[] = [];
    let passed = 0;
    for (let i = 0; i < total; i++) {
      const t = data.tests[i];
      const r = await execute(m, t.input, { ...data.files, ...t.files });
      let ok = false;
      let comparison: OutputComparison | null = null;
      if (r.status === 'OK') {
        const cmp = JSON.parse(await m.comparar(r.stdout, t.expected, t.match)) as {
          matches: boolean;
          comparison?: OutputComparison;
        };
        ok = cmp.matches;
        comparison = cmp.comparison ?? null;
      }
      if (ok) passed++;
      const name = t.name ?? `Prueba ${i + 1}`;
      const hiddenHint =
        'Falla una prueba oculta. Piensa en casos límite: cero, negativos, valores repetidos o muy grandes.';
      if (t.hidden) {
        results.push({
          index: i + 1,
          name,
          hidden: true,
          passed: ok,
          status: r.status,
          hint: ok ? undefined : (r.hint ?? hiddenHint),
          timeMs: r.timeMs,
        });
      } else {
        const generic = 'La salida no coincide con la esperada. Compara las líneas con atención.';
        results.push({
          index: i + 1,
          name,
          hidden: false,
          passed: ok,
          status: r.status,
          input: t.input,
          expected: t.expected,
          actual: clip(r.stdout),
          stderr: clip(r.stderr),
          hint: ok || (comparison && !r.hint) ? undefined : (r.hint ?? generic),
          timeMs: r.timeMs,
          comparison: ok ? null : comparison,
        });
      }
    }
    const all = passed === total;
    return {
      exerciseId: data.exerciseId,
      passed: all,
      passedCount: passed,
      total,
      xp: all ? data.xp : 0,
      status: results.find((x) => x.status !== 'OK')?.status ?? 'OK',
      diagnostics: c.diagnostics,
      results,
    } as SubmissionResult;
  });
}
