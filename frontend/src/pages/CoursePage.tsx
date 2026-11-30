import clsx from 'clsx';
import { CheckCircle2, ChevronRight, Circle, Clock, ListChecks } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useCourse } from '../api/queries';
import { ModuleIcon } from '../components/ModuleIcon';
import { courseProgress, moduleProgress } from '../lib/courseProgress';
import { useProgress } from '../store/progress';

export function CoursePage() {
  const { data: course, isLoading, error } = useCourse();
  const completed = useProgress((s) => s.completedLessons);
  const solved = useProgress((s) => s.solved);
  const { hash } = useLocation();

  useEffect(() => {
    if (course && hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [course, hash]);

  if (isLoading) {
    return (
      <div className="page">
        <div className="container narrow">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 220, marginBottom: 20 }} />
          ))}
        </div>
      </div>
    );
  }
  if (error || !course) {
    return (
      <div className="error-state">
        <h2>No se ha podido cargar el temario</h2>
        <p>{error instanceof Error ? error.message : ''}</p>
      </div>
    );
  }

  const total = courseProgress(course, completed, solved);

  return (
    <div className="page course">
      <div className="container narrow">
        <header className="page-head">
          <span className="eyebrow">Temario</span>
          <h1>{course.title}</h1>
          <p className="muted">
            {course.modules.length} módulos · {course.totalLessons} lecciones · {course.totalExercises} ejercicios con
            corrección automática. Llevas {total.lessonsDone} lecciones completadas.
          </p>
        </header>

        <ol className="module-list">
          {course.modules.map((m, i) => {
            const mp = moduleProgress(m, completed);
            return (
              <li key={m.id} id={m.id} className="card module-block">
                <div className="module-block-head">
                  <span className="module-icon lg">
                    <ModuleIcon name={m.icon} size={22} />
                  </span>
                  <div className="module-block-title">
                    <span className="muted small">
                      Módulo {i + 1} · {m.level}
                    </span>
                    <h2>{m.title}</h2>
                    <p className="muted">{m.description}</p>
                  </div>
                  <div className="module-block-progress">
                    <strong>
                      {mp.done}/{mp.total}
                    </strong>
                    <div className="progress-bar">
                      <div style={{ width: `${mp.ratio * 100}%` }} />
                    </div>
                  </div>
                </div>
                <ul className="lesson-list">
                  {m.lessons.map((l) => {
                    const done = !!completed[l.id];
                    const solvedCount = l.exercises.filter((e) => solved[e.id]).length;
                    return (
                      <li key={l.id}>
                        <Link to={`/leccion/${l.id}`} className={clsx('lesson-row', done && 'done')}>
                          <span className="lesson-status">{done ? <CheckCircle2 size={18} /> : <Circle size={18} />}</span>
                          <span className="lesson-text">
                            <strong>{l.title}</strong>
                            <span className="muted">{l.summary}</span>
                          </span>
                          <span className="lesson-meta">
                            {l.exercises.length > 0 && (
                              <span className={clsx('meta-item', solvedCount === l.exercises.length && 'ok')}>
                                <ListChecks size={14} /> {solvedCount}/{l.exercises.length}
                              </span>
                            )}
                            <span className="meta-item">
                              <Clock size={14} /> {l.minutes} min
                            </span>
                          </span>
                          <ChevronRight size={18} className="lesson-chevron" />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
