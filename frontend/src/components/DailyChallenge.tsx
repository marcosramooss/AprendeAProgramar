import { CalendarCheck, CheckCircle2, Sparkles, Zap } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { CourseOverview } from '../api/types';
import { DAILY_XP, findExercise, pickDaily } from '../lib/daily';
import { dayKey } from '../lib/gamification';
import { useProgress } from '../store/progress';

const DIFFICULTY_LABEL = { FACIL: 'Fácil', MEDIA: 'Media', DIFICIL: 'Difícil' } as const;

/** Tarjeta del reto del día en el inicio: un ejercicio pendiente distinto cada día, con XP extra. */
export function DailyChallenge({ course }: { course: CourseOverview }) {
  const daily = useProgress((s) => s.daily);
  const dailyCount = useProgress((s) => s.dailyCount);
  const setDaily = useProgress((s) => s.setDaily);
  const today = dayKey();

  useEffect(() => {
    if (daily?.date === today) return;
    const pick = pickDaily(course, useProgress.getState().solved, today);
    if (pick) setDaily(today, pick.id);
  }, [course, daily?.date, today, setDaily]);

  const exercise = daily?.date === today ? findExercise(course, daily.exerciseId) : undefined;
  if (!daily || !exercise) return null;

  return (
    <section className={`card daily-card ${daily.done ? 'is-done' : ''}`} aria-labelledby="daily-title">
      <div className="daily-icon">{daily.done ? <CheckCircle2 size={22} /> : <Zap size={22} />}</div>
      <div className="daily-body">
        <span className="eyebrow">Reto del día</span>
        <h2 id="daily-title">{exercise.title}</h2>
        <p className="muted small">
          {exercise.moduleTitle} · {exercise.lessonTitle} ·{' '}
          <span className={`badge badge-${exercise.difficulty.toLowerCase()}`}>
            {DIFFICULTY_LABEL[exercise.difficulty]}
          </span>
        </p>
        {daily.done ? (
          <p className="daily-done">¡Reto de hoy superado! Mañana tendrás otro.</p>
        ) : (
          <p className="small">
            Supéralo hoy y ganas <strong>+{DAILY_XP} XP extra</strong> además de los del ejercicio.
          </p>
        )}
      </div>
      <div className="daily-side">
        {!daily.done && (
          <Link to={`/leccion/${exercise.lessonId}?ej=${encodeURIComponent(exercise.id)}`} className="btn btn-primary">
            <Sparkles size={16} /> Aceptar el reto
          </Link>
        )}
        <span className="muted small">
          <CalendarCheck size={14} /> {dailyCount} {dailyCount === 1 ? 'reto superado' : 'retos superados'}
        </span>
      </div>
    </section>
  );
}
