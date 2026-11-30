import clsx from 'clsx';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Circle, Clock, Code2, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLesson } from '../api/queries';
import { ExamBar, ExamResultCard, ExamStart } from '../components/ExamBar';
import { ExerciseWorkspace } from '../components/ExerciseWorkspace';
import { Markdown } from '../components/Markdown';
import { Quiz } from '../components/Quiz';
import { useExam } from '../store/exam';
import { useProgress } from '../store/progress';
import { toastXp } from '../store/toasts';

export function LessonPage() {
  const { lessonId } = useParams();
  const { data: lesson, isLoading, error } = useLesson(lessonId);
  const [tab, setTab] = useState<'teoria' | 'practica'>('teoria');
  const [activeExercise, setActiveExercise] = useState(0);
  const [searchParams] = useSearchParams();
  const exerciseParam = searchParams.get('ej');
  const examActive = useExam((s) => !!s.active && s.active.lessonId === lessonId);
  const otherExam = useExam((s) => (s.active && s.active.lessonId !== lessonId ? s.active.lessonId : null));
  const examPassed = useExam((s) => s.active?.passed);
  const [openedAt] = useState(() => Date.now());
  const isDone = (id: string) => (examActive ? !!examPassed?.[id] : !!solved[id]);

  const quizAnswers = useProgress((s) => (lessonId ? s.quiz[lessonId] : undefined));
  const solved = useProgress((s) => s.solved);
  const completedAt = useProgress((s) => (lessonId ? s.completedLessons[lessonId] : undefined));
  const completeLesson = useProgress((s) => s.completeLesson);
  const setLastLesson = useProgress((s) => s.setLastLesson);

  useEffect(() => {
    setTab('teoria');
    setActiveExercise(0);
    window.scrollTo(0, 0);
    if (lessonId) setLastLesson(lessonId);
  }, [lessonId, setLastLesson]);

  // ?ej=<id> abre directamente la práctica en ese ejercicio (enlaces del repaso de errores).
  useEffect(() => {
    if (!lesson || !exerciseParam) return;
    const i = lesson.exercises.findIndex((e) => e.id === exerciseParam);
    if (i >= 0) {
      setActiveExercise(i);
      setTab('practica');
    }
  }, [lesson, exerciseParam]);

  useEffect(() => {
    if (examActive) setTab('practica');
  }, [examActive]);

  const quizDone = !!lesson && lesson.quiz.every((_, i) => quizAnswers?.[i]?.correct);
  const exercisesDone = !!lesson && lesson.exercises.every((e) => solved[e.id]);
  const solvedCount = lesson ? lesson.exercises.filter((e) => solved[e.id]).length : 0;

  useEffect(() => {
    if (lesson && !completedAt && quizDone && exercisesDone) {
      const gained = completeLesson(lesson.id);
      toastXp(gained, `Lección «${lesson.title}» completada`);
    }
  }, [lesson, completedAt, quizDone, exercisesDone, completeLesson]);

  if (isLoading) {
    return (
      <div className="lesson-layout split">
        <div className="lesson-article">
          <div className="skeleton" style={{ height: 40, width: '60%', marginBottom: 24 }} />
          <div className="skeleton" style={{ height: 520 }} />
        </div>
        <div className="lesson-practice">
          <div className="skeleton" style={{ height: '70vh', margin: 20 }} />
        </div>
      </div>
    );
  }
  if (error || !lesson) {
    return (
      <div className="error-state">
        <h2>Lección no encontrada</h2>
        <p>{error instanceof Error ? error.message : ''}</p>
        <Link to="/temario" className="btn">
          Volver al temario
        </Link>
      </div>
    );
  }

  const hasExercises = lesson.exercises.length > 0;
  const exercise = lesson.exercises[Math.min(activeExercise, lesson.exercises.length - 1)];

  return (
    <div className="lesson-page">
      {examActive && <ExamBar lesson={lesson} />}
      {hasExercises && !examActive && (
        <div className="lesson-tabs" role="tablist">
          <button
            role="tab"
            aria-selected={tab === 'teoria'}
            className={clsx(tab === 'teoria' && 'active')}
            onClick={() => setTab('teoria')}
          >
            <BookOpen size={16} /> Teoría
          </button>
          <button
            role="tab"
            aria-selected={tab === 'practica'}
            className={clsx(tab === 'practica' && 'active')}
            onClick={() => {
              setTab('practica');
              window.scrollTo(0, 0);
            }}
          >
            <Code2 size={16} /> Práctica
            <span className="tab-count">
              {solvedCount}/{lesson.exercises.length}
            </span>
          </button>
        </div>
      )}

      <div className={clsx('lesson-layout', examActive ? 'exam' : hasExercises ? 'split' : 'single')}>
        <article className={clsx('lesson-article', tab !== 'teoria' && 'mobile-hidden')} hidden={examActive}>
          <nav className="breadcrumb" aria-label="Ruta">
            <Link to="/temario">Temario</Link>
            <span>/</span>
            <Link to={`/temario#${lesson.moduleId}`}>{lesson.moduleTitle}</Link>
          </nav>
          <header className="lesson-head">
            <h1>{lesson.title}</h1>
            <p className="lesson-summary">{lesson.summary}</p>
            <div className="lesson-meta-row">
              <span>
                <Clock size={14} /> {lesson.minutes} min
              </span>
              <span>
                Lección {lesson.position} de {lesson.total}
              </span>
              {completedAt && (
                <span className="ok">
                  <CheckCircle2 size={14} /> Completada
                </span>
              )}
            </div>
          </header>

          <Markdown className="lesson-content">{lesson.content}</Markdown>

          {lesson.quiz.length > 0 && <Quiz lessonId={lesson.id} questions={lesson.quiz} />}

          <section className={clsx('card completion', completedAt && 'is-complete')}>
            <div className="completion-head">
              {completedAt ? <Trophy size={20} /> : <CheckCircle2 size={20} />}
              <strong>{completedAt ? '¡Lección completada!' : 'Para completar la lección'}</strong>
            </div>
            <ul>
              <li className={clsx(quizDone && 'ok')}>
                {quizDone ? <CheckCircle2 size={16} /> : <Circle size={16} />} Responde bien todas las preguntas del
                test
              </li>
              {hasExercises && (
                <li className={clsx(exercisesDone && 'ok')}>
                  {exercisesDone ? <CheckCircle2 size={16} /> : <Circle size={16} />} Resuelve los ejercicios (
                  {solvedCount}/{lesson.exercises.length})
                  {!exercisesDone && (
                    <button className="link-btn mobile-only" onClick={() => setTab('practica')}>
                      Ir a la práctica
                    </button>
                  )}
                </li>
              )}
            </ul>
          </section>

          <nav className="lesson-nav" aria-label="Navegación entre lecciones">
            {lesson.previous ? (
              <Link to={`/leccion/${lesson.previous.id}`} className="lesson-nav-link">
                <ArrowLeft size={18} />
                <span>
                  <span className="muted small">Anterior</span>
                  <strong>{lesson.previous.title}</strong>
                </span>
              </Link>
            ) : (
              <span />
            )}
            {lesson.next ? (
              <Link
                to={`/leccion/${lesson.next.id}`}
                className={clsx('lesson-nav-link next', completedAt && 'primary')}
              >
                <span>
                  <span className="muted small">Siguiente</span>
                  <strong>{lesson.next.title}</strong>
                </span>
                <ArrowRight size={18} />
              </Link>
            ) : (
              <Link to="/" className="lesson-nav-link next">
                <span>
                  <span className="muted small">Fin del curso</span>
                  <strong>Volver al inicio</strong>
                </span>
                <ArrowRight size={18} />
              </Link>
            )}
          </nav>
        </article>

        {hasExercises && exercise && (
          <aside className={clsx('lesson-practice', tab !== 'practica' && 'mobile-hidden')} aria-label="Práctica">
            <ExamResultCard lessonId={lesson.id} since={openedAt} />
            {!examActive && !otherExam && (
              <div className="practice-tools">
                <ExamStart lesson={lesson} />
              </div>
            )}
            {otherExam && (
              <p className="callout small">
                Tienes un examen en curso en <Link to={`/leccion/${otherExam}`}>otra lección</Link>.
              </p>
            )}
            {lesson.exercises.length > 1 && (
              <div className="exercise-switcher" role="tablist" aria-label="Ejercicios">
                {lesson.exercises.map((e, i) => (
                  <button
                    key={e.id}
                    role="tab"
                    aria-selected={i === activeExercise}
                    className={clsx(i === activeExercise && 'active', isDone(e.id) && 'solved')}
                    onClick={() => setActiveExercise(i)}
                  >
                    {isDone(e.id) ? <CheckCircle2 size={14} /> : <span className="ex-num">{i + 1}</span>}
                    <span className="ex-title">{e.title}</span>
                  </button>
                ))}
              </div>
            )}
            <ExerciseWorkspace key={exercise.id} exercise={exercise} examMode={examActive} />
          </aside>
        )}
      </div>
    </div>
  );
}
