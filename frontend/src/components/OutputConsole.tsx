import clsx from 'clsx';
import { AlertTriangle, CheckCircle2, Clock, Lightbulb, Lock, Terminal, XCircle } from 'lucide-react';
import type { CompilerDiagnostic, ExecutionResult, ExecutionStatus, SubmissionResult, TestResult } from '../api/types';

const STATUS: Record<ExecutionStatus, { label: string; tone: string }> = {
  OK: { label: 'Ejecutado', tone: 'ok' },
  COMPILE_ERROR: { label: 'Error de compilación', tone: 'error' },
  RUNTIME_ERROR: { label: 'Error de ejecución', tone: 'error' },
  TIMEOUT: { label: 'Tiempo excedido', tone: 'warn' },
};

export function StatusBadge({ status }: { status: ExecutionStatus }) {
  const s = STATUS[status];
  return <span className={`status-badge ${s.tone}`}>{s.label}</span>;
}

export function Diagnostics({ items, onJump }: { items: CompilerDiagnostic[]; onJump?: (line: number) => void }) {
  const errors = items.filter((d) => d.severity === 'ERROR');
  if (errors.length === 0) return null;
  return (
    <ul className="diagnostics">
      {errors.map((d, i) => (
        <li key={i}>
          <button className="diag-line" onClick={() => onJump?.(d.line)} title="Ir a la línea">
            Línea {d.line}
          </button>
          <div>
            <code className="diag-message">{d.message}</code>
            {d.hint && (
              <p className="diag-hint">
                <Lightbulb size={14} /> {d.hint}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RunOutput({ result, onJump }: { result: ExecutionResult; onJump?: (line: number) => void }) {
  return (
    <div className="run-output">
      <div className="run-meta">
        <StatusBadge status={result.status} />
        {result.status !== 'COMPILE_ERROR' && (
          <span className="muted small">
            <Clock size={13} /> {result.timeMs} ms
          </span>
        )}
      </div>
      <Diagnostics items={result.diagnostics} onJump={onJump} />
      {result.status !== 'COMPILE_ERROR' && (
        <pre className="terminal">
          {result.stdout || (!result.stderr && <span className="muted">(El programa no ha mostrado nada)</span>)}
          {result.stderr && <span className="stderr">{result.stderr}</span>}
          {result.truncated && <span className="muted">{'\n'}… salida recortada</span>}
        </pre>
      )}
      {result.hint && result.status !== 'COMPILE_ERROR' && (
        <div className="callout warn">
          <AlertTriangle size={16} />
          <span>{result.hint}</span>
        </div>
      )}
    </div>
  );
}

export function SubmissionOutput({ result, onJump }: { result: SubmissionResult; onJump?: (line: number) => void }) {
  if (result.status === 'COMPILE_ERROR' && result.results.length === 0) {
    return (
      <div className="run-output">
        <div className="run-meta">
          <StatusBadge status="COMPILE_ERROR" />
        </div>
        <Diagnostics items={result.diagnostics} onJump={onJump} />
      </div>
    );
  }
  return (
    <div className="run-output">
      <div className={clsx('verdict', result.passed ? 'pass' : 'fail')}>
        {result.passed ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
        <div>
          <strong>{result.passed ? '¡Ejercicio superado!' : 'Todavía no'}</strong>
          <span>
            {result.passedCount} de {result.total} pruebas superadas
          </span>
        </div>
        <div className="verdict-bar">
          <div style={{ width: `${(result.passedCount / result.total) * 100}%` }} />
        </div>
      </div>
      <ul className="tests">
        {result.results.map((t) => (
          <TestCard key={t.index} test={t} />
        ))}
      </ul>
    </div>
  );
}

function TestCard({ test }: { test: TestResult }) {
  return (
    <li className={clsx('test', test.passed ? 'pass' : 'fail')}>
      <details open={!test.passed && !test.hidden}>
        <summary>
          {test.passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
          <span className="test-name">{test.name}</span>
          {test.hidden && (
            <span className="badge">
              <Lock size={11} /> oculta
            </span>
          )}
          {test.status !== 'OK' && <StatusBadge status={test.status} />}
          <span className="muted small test-time">{test.timeMs} ms</span>
        </summary>
        {!test.hidden && (
          <div className="test-body">
            {test.input && (
              <div className="io">
                <span className="io-label">Entrada</span>
                <pre>{test.input}</pre>
              </div>
            )}
            <div className="io-grid">
              <div className="io">
                <span className="io-label">Salida esperada</span>
                <pre>{test.expected}</pre>
              </div>
              <div className="io">
                <span className="io-label">Tu salida</span>
                <pre className={clsx(!test.passed && 'mismatch')}>
                  {test.actual || <span className="muted">(vacía)</span>}
                  {test.stderr && <span className="stderr">{test.stderr}</span>}
                </pre>
              </div>
            </div>
          </div>
        )}
        {test.hint && (
          <p className="test-hint">
            <Lightbulb size={14} /> {test.hint}
          </p>
        )}
      </details>
    </li>
  );
}

export function EmptyConsole() {
  return (
    <div className="console-empty">
      <Terminal size={22} />
      <p>
        Pulsa <strong>Ejecutar</strong> para probar tu código con la entrada de arriba, o <strong>Enviar</strong> para
        corregirlo con todas las pruebas.
      </p>
    </div>
  );
}
