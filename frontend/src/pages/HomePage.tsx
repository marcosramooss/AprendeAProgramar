import { ArrowRight, BookOpen, CheckCircle2, Clock, Flame, GraduationCap, ListChecks, Sparkles, Target, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCourse } from '../api/queries';
import { DailyChallenge } from '../components/DailyChallenge';
import { ModuleIcon } from '../components/ModuleIcon';
import { ProgressRing } from '../components/ProgressRing';
import { courseProgress, moduleProgress, nextLesson } from '../lib/courseProgress';
import { computeStreak, levelInfo, levelTitle } from '../lib/gamification';
import { useProgress } from '../store/progress';

export function HomePage() {
  const { data: course, isLoading, error } = useCourse();
  const xp = useProgress((s) => s.xp);
  const completed = useProgress((s) => s.completedLessons);
  const solved = useProgress((s) => s.solved);
  const activity = useProgress((s) => s.activity);
  const lastLessonId = useProgress((s) => s.lastLessonId);

  if (isLoading) return <HomeSkeleton />;
  if (error || !course) {
    return (
      <div className="error-state">
        <h2>No se ha podido cargar el curso</h2>
        <p>{error instanceof Error ? error.message : 'Inténtalo de nuevo en unos segundos.'}</p>
      </div>
    );
  }

  const progress = courseProgress(course, completed, solved);
  const next = nextLesson(course, completed, lastLessonId);
  const level = levelInfo(xp);
  const streak = computeStreak(activity);
  const isNew = progress.lessonsDone === 0 && Object.keys(solved).length === 0 && xp === 0;
  const hours = Math.round(course.totalMinutes / 60);

  return (
    <div className="page home">
      <div className="container">
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">Programación · DAW / DAM</span>
            <h1>
              {isNew ? (
                <>
                  Aprende Java <em>escribiendo Java</em>.
                </>
              ) : (
                <>
                  Hola de nuevo. <em>Sigamos programando.</em>
                </>
              )}
            </h1>
            <p className="hero-sub">
              Teoría clara, ejercicios con corrección automática y un editor que compila y ejecuta tu código en una JVM real.
              Desde el primer <code>println</code> hasta la programación orientada a objetos.
            </p>
            <div className="hero-actions">
              {next ? (
                <Link to={`/leccion/${next.lesson.id}`} className="btn btn-primary btn-lg">
                  {isNew ? 'Empezar el curso' : 'Continuar'} <ArrowRight size={18} />
                </Link>
              ) : (
                <Link to="/temario" className="btn btn-primary btn-lg">
                  Repasar el temario <ArrowRight size={18} />
                </Link>
              )}
              <Link to="/playground" className="btn btn-lg">
                Abrir el playground
              </Link>
            </div>
            <ul className="hero-facts">
              <li>
                <BookOpen size={16} /> {course.totalLessons} lecciones
              </li>
              <li>
                <ListChecks size={16} /> {course.totalExercises} ejercicios
              </li>
              <li>
                <Clock size={16} /> ~{hours} h de contenido
              </li>
            </ul>
          </div>

          <div className="card progress-card">
            <div className="progress-card-top">
              <ProgressRing value={progress.ratio} size={132} stroke={11}>
                <strong>{Math.round(progress.ratio * 100)}%</strong>
                <span>completado</span>
              </ProgressRing>
              <div className="level">
                <span className="level-chip">
                  <GraduationCap size={14} /> Nivel {level.level}
                </span>
                <strong className="level-title">{levelTitle(level.level)}</strong>
                <div
                  className="progress-bar"
                  role="progressbar"
                  aria-label="Progreso hacia el siguiente nivel"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(level.progress * 100)}
                >
                  <div style={{ width: `${level.progress * 100}%` }} />
                </div>
                <span className="muted small">
                  {xp - level.current} / {level.next - level.current} XP para el nivel {level.level + 1}
                </span>
              </div>
            </div>
            <div className="stats">
              <Stat icon={<Sparkles size={16} />} tone="warning" value={xp} label="XP" />
              <Stat icon={<Flame size={16} />} tone="accent" value={streak} label={streak === 1 ? 'día de racha' : 'días de racha'} />
              <Stat icon={<CheckCircle2 size={16} />} tone="success" value={`${progress.lessonsDone}/${progress.lessonsTotal}`} label="lecciones" />
              <Stat icon={<Target size={16} />} tone="blue" value={`${progress.exercisesDone}/${progress.exercisesTotal}`} label="ejercicios" />
            </div>
            {next && (
              <Link to={`/leccion/${next.lesson.id}`} className="continue">
                <span className="continue-icon">
                  <ModuleIcon name={next.module.icon} size={18} />
                </span>
                <span className="continue-text">
                  <span className="muted small">{isNew ? 'Primera lección' : 'Siguiente lección'}</span>
                  <strong>{next.lesson.title}</strong>
                </span>
                <ArrowRight size={18} />
              </Link>
            )}
            {!next && (
              <div className="continue done">
                <Trophy size={18} />
                <strong>¡Has completado todo el curso!</strong>
              </div>
            )}
          </div>
        </section>

        <DailyChallenge course={course} />

        <section className="section">
          <div className="section-head">
            <h2>Ruta de aprendizaje</h2>
            <Link to="/temario" className="link">
              Ver temario completo <ArrowRight size={15} />
            </Link>
          </div>
          <div className="module-grid">
            {course.modules.map((m, i) => {
              const mp = moduleProgress(m, completed);
              const exercises = m.lessons.reduce((n, l) => n + l.exercises.length, 0);
              return (
                <Link key={m.id} to={`/temario#${m.id}`} className="module-card card">
                  <div className="module-card-top">
                    <span className="module-icon">
                      <ModuleIcon name={m.icon} />
                    </span>
                    <span className="module-number">{String(i + 1).padStart(2, '0')}</span>
                  </div>
                  <h3>{m.title}</h3>
                  <p>{m.description}</p>
                  <div className="module-card-meta">
                    <span>{m.lessons.length} lecciones</span>
                    <span>·</span>
                    <span>{exercises} ejercicios</span>
                    <span className="badge">{m.level}</span>
                  </div>
                  <div className="module-progress">
                    <div className="progress-bar">
                      <div style={{ width: `${mp.ratio * 100}%` }} />
                    </div>
                    <span className="small muted">
                      {mp.done}/{mp.total}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ icon, value, label, tone }: { icon: React.ReactNode; value: React.ReactNode; label: string; tone: string }) {
  return (
    <div className="stat">
      <span className={`stat-icon tone-${tone}`}>{icon}</span>
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="page">
      <div className="container">
        <div className="hero">
          <div className="skeleton" style={{ height: 280 }} />
          <div className="skeleton" style={{ height: 380 }} />
        </div>
        <div className="module-grid section">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton" style={{ height: 210 }} />
          ))}
        </div>
      </div>
    </div>
  );
}
