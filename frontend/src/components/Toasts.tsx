import { CheckCircle2, Hourglass, Sparkles } from 'lucide-react';
import { useToasts } from '../store/toasts';

export function Toasts() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <div className="toast-icon">
            {t.kind === 'xp' ? (
              <Sparkles size={17} />
            ) : t.kind === 'info' ? (
              <Hourglass size={17} />
            ) : (
              <CheckCircle2 size={17} />
            )}
          </div>
          <div>
            <strong>{t.title}</strong>
            {t.description && <span className="muted">{t.description}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}
