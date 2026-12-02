import clsx from 'clsx';
import { AlertTriangle, ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TraceFrame, TraceResult, TraceStep, TraceVariable } from '../api/types';
import { Diagnostics, StatusBadge } from './OutputConsole';

/**
 * Visor de la ejecución paso a paso: controles para avanzar y retroceder, la pila de
 * llamadas con sus variables (resaltando las que acaban de cambiar) y la salida.
 */
export function StepViewer({
  result,
  step,
  onStep,
  onClose,
  onJump,
}: {
  result: TraceResult;
  step: number;
  onStep: (n: number) => void;
  onClose: () => void;
  onJump?: (line: number) => void;
}) {
  const total = result.steps.length;
  const [playing, setPlaying] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!playing) return;
    if (step >= total - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => onStep(step + 1), 650);
    return () => window.clearTimeout(id);
  }, [playing, step, total, onStep]);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
  }, []);

  if (result.status === 'COMPILE_ERROR') {
    return (
      <div className="run-output">
        <div className="run-meta">
          <StatusBadge status="COMPILE_ERROR" />
        </div>
        <Diagnostics items={result.diagnostics} onJump={onJump} />
      </div>
    );
  }

  if (total === 0) {
    return (
      <div className="run-output">
        <div className="run-meta">
          <StatusBadge status={result.status} />
        </div>
        <p className="muted small">No se ha registrado ningún paso.</p>
        <pre className="terminal">{result.stdout || result.stderr}</pre>
      </div>
    );
  }

  const current = result.steps[Math.min(step, total - 1)];
  const previous = step > 0 ? result.steps[step - 1] : null;
  const go = (n: number) => onStep(Math.max(0, Math.min(total - 1, n)));

  return (
    <section className="step-viewer" aria-label="Ejecución paso a paso">
      <div
        className="step-controls"
        role="toolbar"
        aria-label="Controles del paso a paso (flechas izquierda y derecha)"
        ref={rootRef}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            go(step + 1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            go(step - 1);
          }
        }}
      >
        <div className="step-buttons">
          <button className="icon-btn" onClick={() => go(0)} disabled={step === 0} aria-label="Primer paso">
            <ChevronFirst size={16} />
          </button>
          <button className="icon-btn" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Paso anterior">
            <ChevronLeft size={16} />
          </button>
          <button
            className="icon-btn primary"
            onClick={() => (step >= total - 1 ? (go(0), setPlaying(true)) : setPlaying(!playing))}
            aria-label={playing ? 'Pausar' : 'Reproducir'}
          >
            {playing ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <button
            className="icon-btn"
            onClick={() => go(step + 1)}
            disabled={step >= total - 1}
            aria-label="Paso siguiente"
          >
            <ChevronRight size={16} />
          </button>
          <button
            className="icon-btn"
            onClick={() => go(total - 1)}
            disabled={step >= total - 1}
            aria-label="Último paso"
          >
            <ChevronLast size={16} />
          </button>
        </div>
        <span className="step-count" aria-live="polite">
          Paso <strong>{step + 1}</strong> de {total} · línea <strong>{current.line}</strong>
        </span>
        <button className="icon-btn" onClick={onClose} aria-label="Cerrar el paso a paso" title="Cerrar">
          <X size={16} />
        </button>
        <input
          className="step-slider"
          type="range"
          min={0}
          max={total - 1}
          value={step}
          onChange={(e) => {
            setPlaying(false);
            go(Number(e.target.value));
          }}
          aria-label="Ir a un paso"
        />
      </div>

      {result.truncated && (
        <p className="muted small step-note">
          Se muestran los primeros {total} pasos; el resto del programa se ejecutó sin registrarlo.
        </p>
      )}

      <div className="step-frames">
        {current.frames.map((f, i) => (
          <FrameCard
            key={`${f.method}-${current.frames.length - i}`}
            frame={f}
            top={i === 0}
            previous={matchingFrame(previous, current, i)}
          />
        ))}
      </div>

      {current.exception && (
        <div className="callout error step-exception">
          <AlertTriangle size={16} />
          <div>
            <strong>{current.exception}</strong>
            {result.hint && <p className="small">{result.hint}</p>}
          </div>
        </div>
      )}

      <div className="step-output">
        <span className="io-label">Salida hasta este paso</span>
        <pre className="terminal">
          {current.stdout || <span className="muted">(todavía no ha mostrado nada)</span>}
          {step === total - 1 && result.stderr && <span className="stderr">{result.stderr}</span>}
        </pre>
      </div>
      <p className="muted small step-help">
        Usa <kbd>←</kbd> y <kbd>→</kbd> para moverte. La línea resaltada en el editor es la que <em>va a</em>{' '}
        ejecutarse.
      </p>
    </section>
  );
}

/** El mismo método en el paso anterior (contando desde el fondo de la pila), para detectar cambios. */
function matchingFrame(previous: TraceStep | null, current: TraceStep, index: number): TraceFrame | null {
  if (!previous) return null;
  const fromBottom = current.frames.length - 1 - index;
  const j = previous.frames.length - 1 - fromBottom;
  const f = previous.frames[j];
  return f && f.method === current.frames[index].method ? f : null;
}

function FrameCard({ frame, top, previous }: { frame: TraceFrame; top: boolean; previous: TraceFrame | null }) {
  const before = useMemo(() => new Map(previous?.variables.map((v) => [v.name, JSON.stringify(v)])), [previous]);
  return (
    <section className={clsx('frame-card', top && 'top')}>
      <header>
        <code>
          {frame.className}.{frame.method}()
        </code>
        <span className="muted small">línea {frame.line}</span>
      </header>
      {frame.variables.length === 0 ? (
        <p className="muted small frame-empty">Sin variables todavía.</p>
      ) : (
        <ul className="var-list">
          {frame.variables.map((v) => {
            const old = before.get(v.name);
            const isNew = previous !== null && old === undefined;
            const changed = old !== undefined && old !== JSON.stringify(v);
            return (
              <li key={v.name} className={clsx('var-row', (changed || isNew) && 'changed')}>
                <span className="var-name">
                  {v.name}
                  {v.type && <span className="var-type">{v.type}</span>}
                </span>
                <VarValue v={v} />
                {(changed || isNew) && <span className="var-flag">{isNew ? 'nueva' : 'cambia'}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function VarValue({ v }: { v: TraceVariable }) {
  if (v.rows) {
    return (
      <div className="var-value">
        <span className="var-summary">{v.value}</span>
        <table className="var-matrix">
          <tbody>
            {v.rows.map((r, i) => (
              <tr key={i}>
                <th scope="row">{i}</th>
                {r.map((c, j) => (
                  <td key={j}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (v.items) {
    return (
      <div className="var-value">
        <span className="var-summary">{v.value}</span>
        {v.items.length > 0 && (
          <ol className="var-cells" start={0}>
            {v.items.map((c, i) => (
              <li key={i}>
                <span className="cell">{c}</span>
                <span className="idx">{i}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    );
  }
  if (v.fields) {
    return (
      <div className="var-value">
        <span className="var-summary">{v.value}</span>
        <ul className="var-fields">
          {v.fields.map((f, i) => (
            <li key={i}>
              <span className="var-name">{f.name}</span>
              <VarValue v={f} />
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return <code className="var-plain">{v.value}</code>;
}
