import { AlertCircle, Download, Eye, GraduationCap, RotateCcw, Upload } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCourse } from '../api/queries';
import { StatsSection } from '../components/StatsSection';
import type { CourseOverview } from '../api/types';
import { EXPORT_FORMAT, PROGRESS_KEYS, useProgress } from '../store/progress';

interface ReviewItem {
  id: string;
  title: string;
  lessonId: string;
  lessonTitle: string;
  attempts: number;
  solved: boolean;
  viewedSolution: boolean;
  reason?: string;
  at?: string;
}

/** Ejercicios que más han costado: sin resolver tras intentarlo, resueltos tras muchos intentos o mirando la solución. */
export function reviewItems(
  course: CourseOverview,
  p: Pick<ReturnType<typeof useProgress.getState>, 'attempts' | 'solved' | 'viewedSolutions' | 'failures'>,
): ReviewItem[] {
  const items: ReviewItem[] = [];
  for (const m of course.modules) {
    for (const l of m.lessons) {
      for (const e of l.exercises) {
        const attempts = p.attempts[e.id] ?? 0;
        const solved = !!p.solved[e.id];
        const viewed = !!p.viewedSolutions[e.id];
        const struggled = solved ? attempts >= 3 || viewed : attempts > 0 || viewed;
        if (!struggled) continue;
        items.push({
          id: e.id,
          title: e.title,
          lessonId: l.id,
          lessonTitle: l.title,
          attempts,
          solved,
          viewedSolution: viewed,
          reason: solved ? undefined : p.failures[e.id]?.reason,
          at: p.failures[e.id]?.at,
        });
      }
    }
  }
  // Primero lo pendiente, y dentro de cada grupo lo que más intentos ha costado.
  return items.sort((a, b) => Number(a.solved) - Number(b.solved) || b.attempts - a.attempts);
}

export function ProgressPage() {
  const { data: course } = useCourse();
  const progress = useProgress();
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const items = useMemo(() => (course ? reviewItems(course, progress) : []), [course, progress]);
  const pending = items.filter((i) => !i.solved);
  const done = items.filter((i) => i.solved);
  const exams = [...progress.exams].reverse();

  const exportProgress = () => {
    const state = useProgress.getState();
    const data = Object.fromEntries(PROGRESS_KEYS.map((k) => [k, state[k]]));
    const blob = new Blob(
      [
        JSON.stringify(
          { format: EXPORT_FORMAT, version: 1, exportedAt: new Date().toISOString(), progress: data },
          null,
          2,
        ),
      ],
      {
        type: 'application/json',
      },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aprendeaprogramar-progreso-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage({
      tone: 'ok',
      text: 'Copia descargada. Impórtala en otro navegador u ordenador para seguir donde lo dejaste.',
    });
  };

  const importProgress = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      useProgress.getState().importData(data);
      setMessage({ tone: 'ok', text: 'Progreso importado correctamente.' });
    } catch (e) {
      setMessage({
        tone: 'error',
        text:
          e instanceof SyntaxError
            ? 'El archivo no es un JSON válido.'
            : e instanceof Error
              ? e.message
              : 'No se pudo importar.',
      });
    }
  };

  const solvedCount = Object.keys(progress.solved).length;
  const lessonsCount = Object.keys(progress.completedLessons).length;

  return (
    <div className="page progress-page">
      <div className="container narrow">
        <header className="page-head">
          <span className="eyebrow">Mi progreso</span>
          <h1>Tu progreso</h1>
          <p className="muted">
            {progress.xp} XP · {lessonsCount} lecciones completadas · {solvedCount} ejercicios resueltos.
          </p>
        </header>

        {course && <StatsSection course={course} />}

        <section className="card progress-section">
          <h2>
            <AlertCircle size={18} /> Repaso de errores
          </h2>
          <p className="muted small">
            Los ejercicios que más te han costado. Vuelve a ellos antes del examen: lo que falló una vez suele volver a
            fallar.
          </p>
          {!course && <div className="skeleton" style={{ height: 120 }} />}
          {course && items.length === 0 && (
            <p className="empty-note">
              Aún no hay nada que repasar. Cuando un ejercicio se te resista, aparecerá aquí.
            </p>
          )}
          {pending.length > 0 && (
            <>
              <h3>Pendientes ({pending.length})</h3>
              <ul className="review-list">
                {pending.map((i) => (
                  <ReviewRow key={i.id} item={i} />
                ))}
              </ul>
            </>
          )}
          {done.length > 0 && (
            <>
              <h3>Resueltos con esfuerzo ({done.length})</h3>
              <ul className="review-list">
                {done.map((i) => (
                  <ReviewRow key={i.id} item={i} />
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card progress-section">
          <h2>
            <GraduationCap size={18} /> Exámenes de práctica
          </h2>
          {exams.length === 0 ? (
            <p className="empty-note">
              Todavía no has hecho ninguno. Entra en la práctica de cualquier lección (por ejemplo, la del módulo de
              exámenes) y pulsa <strong>Modo examen</strong>.
            </p>
          ) : (
            <table className="exam-table">
              <thead>
                <tr>
                  <th scope="col">Fecha</th>
                  <th scope="col">Lección</th>
                  <th scope="col">Ejercicios</th>
                  <th scope="col">Tiempo</th>
                  <th scope="col">Nota</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((e, i) => (
                  <tr key={i}>
                    <td>{new Date(e.at).toLocaleDateString('es-ES')}</td>
                    <td>
                      <Link to={`/leccion/${e.lessonId}`}>{e.lessonTitle}</Link>
                    </td>
                    <td>
                      {e.passed}/{e.total}
                    </td>
                    <td>{e.minutes} min</td>
                    <td className={e.score >= 5 ? 'ok' : 'ko'}>{e.score.toLocaleString('es-ES')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card progress-section">
          <h2>
            <Download size={18} /> Copia de seguridad
          </h2>
          <p className="muted small">
            Tu progreso se guarda solo en este navegador. Descarga una copia para no perderlo o para continuar en otro
            equipo (también en la versión online).
          </p>
          <div className="backup-actions">
            <button className="btn" onClick={exportProgress}>
              <Download size={16} /> Exportar progreso
            </button>
            <button className="btn" onClick={() => fileRef.current?.click()}>
              <Upload size={16} /> Importar progreso
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void importProgress(f);
                e.target.value = '';
              }}
            />
            {!confirmReset ? (
              <button className="btn btn-ghost" onClick={() => setConfirmReset(true)}>
                <RotateCcw size={16} /> Empezar de cero
              </button>
            ) : (
              <span className="reset-confirm">
                ¿Borrar todo el progreso de este navegador?
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    useProgress.getState().resetAll();
                    setConfirmReset(false);
                    setMessage({ tone: 'ok', text: 'Progreso borrado.' });
                  }}
                >
                  Sí, borrar
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setConfirmReset(false)}>
                  Cancelar
                </button>
              </span>
            )}
          </div>
          {message && (
            <p className={`callout ${message.tone === 'error' ? 'error' : ''}`} role="status">
              {message.text}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function ReviewRow({ item }: { item: ReviewItem }) {
  return (
    <li className={`review-item ${item.solved ? 'is-solved' : ''}`}>
      <div>
        <Link to={`/leccion/${item.lessonId}?ej=${encodeURIComponent(item.id)}`} className="review-title">
          {item.title}
        </Link>
        <span className="muted small"> · {item.lessonTitle}</span>
        {item.reason && <p className="review-reason">{item.reason}</p>}
      </div>
      <div className="review-meta">
        <span className="badge">
          {item.attempts} {item.attempts === 1 ? 'intento' : 'intentos'}
        </span>
        {item.viewedSolution && (
          <span className="badge" title="Viste la solución">
            <Eye size={11} /> solución
          </span>
        )}
      </div>
    </li>
  );
}
