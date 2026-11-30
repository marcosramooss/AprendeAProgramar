import clsx from 'clsx';
import { CheckCircle2, CircleHelp, XCircle } from 'lucide-react';
import type { QuizQuestion } from '../api/types';
import { useProgress } from '../store/progress';
import { toastXp } from '../store/toasts';
import { Markdown } from './Markdown';

export function Quiz({ lessonId, questions }: { lessonId: string; questions: QuizQuestion[] }) {
  const answers = useProgress((s) => s.quiz[lessonId]) ?? {};
  const answerQuiz = useProgress((s) => s.answerQuiz);
  const correctCount = questions.filter((_, i) => answers[i]?.correct).length;

  return (
    <section className="quiz" aria-labelledby="quiz-title">
      <div className="quiz-header">
        <div className="quiz-title-row">
          <span className="quiz-icon">
            <CircleHelp size={18} />
          </span>
          <div>
            <h2 id="quiz-title">Comprueba lo que has aprendido</h2>
            <p className="muted">
              {correctCount} de {questions.length} correctas · +5 XP por acierto a la primera
            </p>
          </div>
        </div>
      </div>
      <ol className="quiz-list">
        {questions.map((q, i) => {
          const a = answers[i];
          return (
            <li key={i} className="quiz-question">
              <p className="quiz-q">{renderInline(q.question)}</p>
              {q.code && <Markdown className="quiz-code">{'```java\n' + q.code.trimEnd() + '\n```'}</Markdown>}
              <div className="quiz-options" role="group" aria-label={`Opciones de la pregunta ${i + 1}`}>
                {q.options.map((opt, j) => {
                  const chosen = a?.choice === j;
                  const showCorrect = a?.correct && j === q.answer;
                  return (
                    <button
                      key={j}
                      className={clsx('quiz-option', {
                        correct: showCorrect,
                        wrong: chosen && !a?.correct,
                        locked: a?.correct,
                      })}
                      disabled={a?.correct}
                      onClick={() => {
                        const gained = answerQuiz(lessonId, i, j, j === q.answer);
                        toastXp(gained, 'Respuesta correcta');
                      }}
                    >
                      <span className="quiz-letter">{String.fromCharCode(65 + j)}</span>
                      <span className="quiz-option-text">{renderInline(opt)}</span>
                      {showCorrect && <CheckCircle2 size={18} className="quiz-mark" />}
                      {chosen && !a?.correct && <XCircle size={18} className="quiz-mark" />}
                    </button>
                  );
                })}
              </div>
              {a && !a.correct && <p className="quiz-feedback wrong">No es correcta. Vuelve a intentarlo.</p>}
              {a?.correct && q.explanation && (
                <div className="quiz-feedback correct">
                  <Markdown>{q.explanation}</Markdown>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function renderInline(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((p, i) => (p.startsWith('`') && p.endsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p));
}
