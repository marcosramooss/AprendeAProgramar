import { useMutation } from '@tanstack/react-query';
import type { ReactCodeMirrorRef } from '@uiw/react-codemirror';
import clsx from 'clsx';
import { CheckCircle2, Eye, Lightbulb, Loader2, Play, RotateCcw, Send, Sparkles } from 'lucide-react';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { ExecutionResult, ExerciseView, SubmissionResult } from '../api/types';
import { useProgress } from '../store/progress';
import { toastXp } from '../store/toasts';
import { jumpToLine } from '../lib/editor';
import { Markdown } from './Markdown';
import { EmptyConsole, RunOutput, SubmissionOutput } from './OutputConsole';

const CodeEditor = lazy(() => import('./CodeEditor').then((m) => ({ default: m.CodeEditor })));

const DIFFICULTY_LABEL = { FACIL: 'Fácil', MEDIA: 'Media', DIFICIL: 'Difícil' } as const;

const FALLBACK = `public class Main {

    public static void main(String[] args) {

    }
}
`;

type Output = { kind: 'run'; data: ExecutionResult } | { kind: 'submit'; data: SubmissionResult } | null;

export function ExerciseWorkspace({ exercise }: { exercise: ExerciseView }) {
  const codeKey = `ex:${exercise.id}`;
  const saved = useProgress((s) => s.code[codeKey]);
  const saveCode = useProgress((s) => s.saveCode);
  const resetCode = useProgress((s) => s.resetCode);
  const solved = useProgress((s) => !!s.solved[exercise.id]);
  const viewedSolution = useProgress((s) => !!s.viewedSolutions[exercise.id]);
  const registerAttempt = useProgress((s) => s.registerAttempt);
  const markSolved = useProgress((s) => s.markSolved);
  const markSolutionViewed = useProgress((s) => s.markSolutionViewed);
  const touch = useProgress((s) => s.touch);

  const starter = exercise.starterCode ?? FALLBACK;
  const [code, setCode] = useState(saved ?? starter);
  const [stdin, setStdin] = useState(exercise.examples[0]?.input ?? '');
  const [output, setOutput] = useState<Output>(null);
  const [error, setError] = useState<string | null>(null);
  const [hintsShown, setHintsShown] = useState(0);
  const [solution, setSolution] = useState<string | null>(null);
  const [confirmSolution, setConfirmSolution] = useState(false);
  const editorRef = useRef<ReactCodeMirrorRef | null>(null);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setCode(useProgress.getState().code[codeKey] ?? starter);
    setStdin(exercise.examples[0]?.input ?? '');
    setOutput(null);
    setError(null);
    setHintsShown(0);
    setSolution(null);
    setConfirmSolution(false);
  }, [exercise.id]);

  const updateCode = (value: string) => {
    setCode(value);
    saveCode(codeKey, value);
  };

  const showConsole = () => {
    if (window.matchMedia('(max-width: 1080px)').matches) {
      consoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const run = useMutation({
    mutationFn: () => api.run(code, stdin, exercise.files?.length ? exercise.id : undefined),
    onMutate: () => setError(null),
    onSuccess: (data) => {
      touch();
      setOutput({ kind: 'run', data });
      showConsole();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Error inesperado'),
  });

  const submit = useMutation({
    mutationFn: () => api.submit(exercise.id, code),
    onMutate: () => {
      setError(null);
      registerAttempt(exercise.id);
    },
    onSuccess: (data) => {
      setOutput({ kind: 'submit', data });
      if (data.passed) {
        const gained = markSolved(exercise.id, data.xp);
        toastXp(gained, `Ejercicio «${exercise.title}» superado`);
      }
      showConsole();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Error inesperado'),
  });

  const busy = run.isPending || submit.isPending;
  const doRun = () => !busy && run.mutate();
  const doSubmit = () => !busy && submit.mutate();

  const revealSolution = async () => {
    try {
      const s = await api.solution(exercise.id);
      if (!solved) markSolutionViewed(exercise.id);
      setSolution(s.code);
      setConfirmSolution(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'No se pudo cargar la solución');
    }
  };

  const diagnostics = output?.data.diagnostics ?? [];

  return (
    <div className="workspace">
      <div className="ws-header">
        <div className="ws-title">
          <h3>{exercise.title}</h3>
          <div className="ws-badges">
            <span className={`badge badge-${exercise.difficulty.toLowerCase()}`}>{DIFFICULTY_LABEL[exercise.difficulty]}</span>
            <span className="badge">
              <Sparkles size={11} /> {exercise.xp} XP
            </span>
            {solved && (
              <span className="badge badge-solved">
                <CheckCircle2 size={12} /> Resuelto
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="ws-statement">
        <Markdown>{exercise.statement}</Markdown>
        {exercise.examples.length > 0 && (
          <div className="examples">
            {exercise.examples.slice(0, 2).map((ex, i) => (
              <div className="example" key={i}>
                <div className="example-head">
                  <span>Ejemplo {i + 1}</span>
                  {ex.input && (
                    <button className="link-btn" onClick={() => setStdin(ex.input)}>
                      Usar esta entrada
                    </button>
                  )}
                </div>
                <div className="example-io">
                  {ex.input && (
                    <div>
                      <span className="io-label">Entrada</span>
                      <pre>{ex.input.trimEnd()}</pre>
                    </div>
                  )}
                  <div>
                    <span className="io-label">Salida esperada</span>
                    <pre>{ex.expected.trimEnd()}</pre>
                  </div>
                </div>
              </div>
            ))}
            {exercise.hiddenTests > 0 && (
              <p className="muted small">
                + {exercise.hiddenTests} {exercise.hiddenTests === 1 ? 'prueba oculta' : 'pruebas ocultas'} al enviar.
              </p>
            )}
          </div>
        )}

        {exercise.files && exercise.files.length > 0 && (
          <div className="data-files">
            <span className="io-label">Ficheros de datos</span>
            {exercise.files.map((f) => (
              <details className="data-file" key={f.name}>
                <summary>
                  <code>{f.name}</code>
                  <span className="muted small"> · {f.content.split('\n').filter(Boolean).length} líneas</span>
                </summary>
                <pre>{f.content.trimEnd()}</pre>
              </details>
            ))}
            <p className="muted small">
              Al pulsar <strong>Ejecutar</strong> tu programa encuentra estos ficheros en su carpeta de trabajo:
              ábrelos con su nombre, por ejemplo <code>new FileReader("{exercise.files[0].name}")</code>.
            </p>
          </div>
        )}

        <div className="assist">
          {exercise.hints.slice(0, hintsShown).map((h, i) => (
            <div className="hint" key={i}>
              <Lightbulb size={15} />
              <Markdown>{h}</Markdown>
            </div>
          ))}
          <div className="assist-actions">
            {hintsShown < exercise.hints.length && (
              <button className="btn btn-sm btn-ghost" onClick={() => setHintsShown(hintsShown + 1)}>
                <Lightbulb size={14} /> {hintsShown === 0 ? 'Ver una pista' : 'Otra pista'} ({hintsShown}/{exercise.hints.length})
              </button>
            )}
            {!solution && !confirmSolution && (
              <button className="btn btn-sm btn-ghost" onClick={() => (solved ? revealSolution() : setConfirmSolution(true))}>
                <Eye size={14} /> Ver solución
              </button>
            )}
          </div>
          {confirmSolution && (
            <div className="callout">
              <span>
                Si ves la solución antes de resolverlo, el ejercicio no sumará XP. Inténtalo un poco más: equivocarse es parte
                de aprender.
              </span>
              <div className="callout-actions">
                <button className="btn btn-sm" onClick={() => setConfirmSolution(false)}>
                  Seguir intentándolo
                </button>
                <button className="btn btn-sm btn-ghost" onClick={revealSolution}>
                  Ver igualmente
                </button>
              </div>
            </div>
          )}
          {solution && (
            <div className="solution">
              <div className="solution-head">
                <strong>Solución propuesta</strong>
                <button className="btn btn-sm" onClick={() => updateCode(solution)}>
                  Copiar al editor
                </button>
              </div>
              <Markdown>{'```java\n' + solution.trimEnd() + '\n```'}</Markdown>
              {viewedSolution && !solved && <p className="muted small">Este ejercicio ya no sumará XP.</p>}
            </div>
          )}
        </div>
      </div>

      <div className="editor-shell">
        <div className="editor-bar">
          <span className="file-tab">{fileName(code)}</span>
          <button
            className="btn btn-sm btn-ghost"
            onClick={() => {
              resetCode(codeKey);
              setCode(starter);
              setOutput(null);
            }}
            title="Restaurar el código inicial"
          >
            <RotateCcw size={14} /> Reiniciar
          </button>
        </div>
        <div className="editor-area">
          <Suspense fallback={<div className="skeleton" style={{ height: '100%' }} />}>
            <CodeEditor
              value={code}
              onChange={updateCode}
              diagnostics={diagnostics}
              onRun={doRun}
              onSubmit={doSubmit}
              ariaLabel={`Código del ejercicio ${exercise.title}`}
              editorRef={editorRef}
            />
          </Suspense>
        </div>
        <label className="stdin">
          <span className="io-label">Entrada (stdin) · un dato por línea</span>
          <textarea
            value={stdin}
            onChange={(e) => setStdin(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder="Escribe aquí lo que teclearía el usuario"
          />
        </label>
        <div className="actions">
          <span className="muted small shortcut">
            <span>
              <kbd>Ctrl</kbd> + <kbd>Enter</kbd> ejecutar
            </span>
            <span>
              <kbd>Ctrl</kbd> + <kbd>Espacio</kbd> autocompletar
            </span>
          </span>
          <button className="btn" onClick={doRun} disabled={busy}>
            {run.isPending ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
            Ejecutar
          </button>
          <button className={clsx('btn', solved ? 'btn-success' : 'btn-primary')} onClick={doSubmit} disabled={busy}>
            {submit.isPending ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
            Enviar
          </button>
        </div>
      </div>

      <div className="console" ref={consoleRef} aria-live="polite">
        <div className="console-head">
          <span>{output?.kind === 'submit' ? 'Resultado de la corrección' : 'Consola'}</span>
          {busy && (
            <span className="muted small">
              <Loader2 size={13} className="spin" /> {submit.isPending ? 'Corrigiendo…' : 'Compilando y ejecutando…'}
            </span>
          )}
        </div>
        <div className="console-body">
          {error && <div className="callout error">{error}</div>}
          {!error && !output && <EmptyConsole />}
          {!error && output?.kind === 'run' && (
            <RunOutput result={output.data} onJump={(l) => jumpToLine(editorRef.current, l)} />
          )}
          {!error && output?.kind === 'submit' && (
            <SubmissionOutput result={output.data} onJump={(l) => jumpToLine(editorRef.current, l)} />
          )}
        </div>
      </div>
    </div>
  );
}

function fileName(code: string): string {
  const m = code.match(/public\s+(?:final\s+|abstract\s+)*class\s+(\w+)/);
  return `${m ? m[1] : 'Main'}.java`;
}
