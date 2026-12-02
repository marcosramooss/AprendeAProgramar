import { BarChart3 } from 'lucide-react';
import { useMemo } from 'react';
import type { CourseOverview } from '../api/types';
import { activityGrid, moduleStats, summary, weeklySolved } from '../lib/stats';
import { useProgress } from '../store/progress';

const WEEKS = 8;
const HEATMAP_WEEKS = 12;

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)} %`);

function fmtDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

/** Estadísticas del alumno: cifras clave, ejercicios por semana, avance por módulo y días de actividad. */
export function StatsSection({ course }: { course: CourseOverview }) {
  const solved = useProgress((s) => s.solved);
  const quiz = useProgress((s) => s.quiz);
  const activity = useProgress((s) => s.activity);

  const s = useMemo(() => summary(solved, quiz, activity), [solved, quiz, activity]);
  const weeks = useMemo(() => weeklySolved(solved, WEEKS), [solved]);
  const modules = useMemo(() => moduleStats(course, solved), [course, solved]);
  const grid = useMemo(() => activityGrid(activity, HEATMAP_WEEKS), [activity]);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const maxIdx = weeks.findIndex((w) => w.count === max);

  return (
    <section className="card progress-section stats" aria-labelledby="stats-title">
      <h2 id="stats-title">
        <BarChart3 size={18} /> Estadísticas
      </h2>

      <dl className="stat-tiles">
        <div>
          <dt>Ejercicios resueltos</dt>
          <dd>{s.solved}</dd>
        </div>
        <div>
          <dt>Resueltos a la primera</dt>
          <dd>{pct(s.firstTryRate)}</dd>
        </div>
        <div>
          <dt>Intentos por ejercicio</dt>
          <dd>{s.avgAttempts === null ? '—' : s.avgAttempts.toLocaleString('es-ES', { maximumFractionDigits: 1 })}</dd>
        </div>
        <div>
          <dt>Test acertados a la primera</dt>
          <dd>{pct(s.quizAccuracy)}</dd>
        </div>
        <div>
          <dt>Días con actividad</dt>
          <dd>{s.activeDays}</dd>
        </div>
      </dl>

      <h3>Ejercicios resueltos por semana</h3>
      <div className="bar-chart" role="img" aria-label={`Ejercicios resueltos en las últimas ${WEEKS} semanas`}>
        {weeks.map((w, i) => (
          <div className="bar-col" key={w.start}>
            <div className="bar-track">
              {w.count > 0 && i === maxIdx && <span className="bar-value">{w.count}</span>}
              <div
                className="bar"
                style={{ height: `${(w.count / max) * 100}%` }}
                data-tip={`Semana del ${w.label}: ${w.count} ${w.count === 1 ? 'ejercicio' : 'ejercicios'}`}
              />
            </div>
            <span className="bar-label">{w.label}</span>
          </div>
        ))}
      </div>
      <details className="chart-table">
        <summary>Ver como tabla</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Semana del</th>
              <th scope="col">Ejercicios</th>
            </tr>
          </thead>
          <tbody>
            {weeks.map((w) => (
              <tr key={w.start}>
                <td>{w.label}</td>
                <td>{w.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <h3>Avance por módulo</h3>
      <ul className="module-bars">
        {modules.map((m) => (
          <li key={m.id}>
            <span className="module-bar-name">{m.title}</span>
            <span
              className="module-bar-track"
              role="progressbar"
              aria-label={m.title}
              aria-valuemin={0}
              aria-valuemax={m.total}
              aria-valuenow={m.done}
            >
              <span className="module-bar-fill" style={{ width: `${(m.done / m.total) * 100}%` }} />
            </span>
            <span className="module-bar-count">
              {m.done}/{m.total}
            </span>
          </li>
        ))}
      </ul>

      <h3>Días de práctica (últimas {HEATMAP_WEEKS} semanas)</h3>
      <div className="heatmap" role="img" aria-label={`${s.activeDays} días con actividad en total`}>
        {grid.map((col, w) => (
          <div className="heatmap-col" key={w}>
            {col.map((c) => (
              <span
                key={c.day}
                className={`heatmap-cell ${c.active ? 'on' : ''} ${c.future ? 'future' : ''}`}
                data-tip={c.future ? undefined : `${fmtDay(c.day)}: ${c.active ? 'practicaste' : 'sin actividad'}`}
              />
            ))}
          </div>
        ))}
      </div>
      <p className="muted small heatmap-legend">
        <span className="heatmap-cell" /> sin actividad <span className="heatmap-cell on" /> practicaste ese día
      </p>
    </section>
  );
}
