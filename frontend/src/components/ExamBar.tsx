import { GraduationCap, Timer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { LessonDetail } from '../api/types';
import { examScore, formatClock, remainingMs, useExam } from '../store/exam';
import { useProgress } from '../store/progress';

const DURATIONS = [30, 60, 90, 120];

/** Botón para empezar un examen y diálogo para elegir la duración. */
export function ExamStart({ lesson }: { lesson: LessonDetail }) {
  const start = useExam((s) => s.start);
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState(lesson.exercises.length > 2 ? 90 : 60);

  if (!open) {
    return (
      <button className="btn btn-sm btn-ghost exam-start" onClick={() => setOpen(true)}>
        <GraduationCap size={15} /> Modo examen
      </button>
    );
  }
  return (
    <div className="callout exam-dialog" role="dialog" aria-label="Empezar modo examen">
      <div>
        <strong>Modo examen</strong>
        <p className="small">
          Practica como en el examen real: se oculta la teoría, las pistas, el esquema y la solución, y corre el reloj.
          Al terminar verás tu nota según los ejercicios que superes ({lesson.exercises.length} en total).
        </p>
        <div className="exam-durations" role="radiogroup" aria-label="Duración">
          {DURATIONS.map((m) => (
            <button
              key={m}
              role="radio"
              aria-checked={minutes === m}
              className={`btn btn-sm ${minutes === m ? 'btn-primary' : ''}`}
              onClick={() => setMinutes(m)}
            >
              {m} min
            </button>
          ))}
        </div>
      </div>
      <div className="callout-actions">
        <button className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>
          Cancelar
        </button>
        <button
          className="btn btn-sm btn-primary"
          onClick={() => {
            start(lesson.id, minutes);
            setOpen(false);
            window.scrollTo(0, 0);
          }}
        >
          Empezar
        </button>
      </div>
    </div>
  );
}

/** Barra con el tiempo restante; al acabar el tiempo o pulsar «Terminar» guarda la nota. */
export function ExamBar({ lesson }: { lesson: LessonDetail }) {
  const exam = useExam((s) => s.active);
  const finish = useExam((s) => s.finish);
  const saveExam = useProgress((s) => s.saveExam);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const left = exam ? remainingMs(exam, now) : 0;

  const end = () => {
    const done = finish();
    if (!done) return;
    const passed = lesson.exercises.filter((e) => done.passed[e.id]).length;
    const total = lesson.exercises.length;
    saveExam({
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      at: new Date().toISOString(),
      minutes: Math.min(done.minutes, Math.ceil((Date.now() - done.startedAt) / 60_000)),
      passed,
      total,
      score: examScore(passed, total),
    });
  };

  useEffect(() => {
    if (exam && left === 0) end();
  }, [left === 0]);

  if (!exam) return null;
  const passed = lesson.exercises.filter((e) => exam.passed[e.id]).length;
  return (
    <div className={`exam-bar ${left < 5 * 60_000 ? 'urgent' : ''}`} role="status">
      <GraduationCap size={16} />
      <strong>Modo examen</strong>
      <span className="exam-clock" aria-label="Tiempo restante">
        <Timer size={15} /> {formatClock(left)}
      </span>
      <span className="muted small">
        {passed}/{lesson.exercises.length} superados
      </span>
      <button className="btn btn-sm" onClick={end}>
        <X size={14} /> Terminar
      </button>
    </div>
  );
}

/** Resultado del último examen de la lección, si se acaba de terminar. */
export function ExamResultCard({ lessonId, since }: { lessonId: string; since: number }) {
  const last = useProgress((s) => [...s.exams].reverse().find((e) => e.lessonId === lessonId));
  const [hidden, setHidden] = useState(false);
  if (!last || hidden || Date.parse(last.at) < since) return null;
  const tone = last.score >= 5 ? 'pass' : 'fail';
  return (
    <div className={`verdict exam-result ${tone}`}>
      <GraduationCap size={20} />
      <div>
        <strong>Nota: {last.score.toLocaleString('es-ES')} / 10</strong>
        <span>
          {last.passed} de {last.total} ejercicios superados en {last.minutes} min.{' '}
          {last.score >= 5 ? '¡Aprobado!' : 'Repasa los ejercicios que faltan y vuelve a intentarlo.'}
        </span>
      </div>
      <button className="btn btn-sm btn-ghost" onClick={() => setHidden(true)} aria-label="Cerrar">
        <X size={14} />
      </button>
    </div>
  );
}
