import { create } from 'zustand';

export interface Toast {
  id: number;
  title: string;
  description?: string;
  kind: 'xp' | 'success' | 'info';
  /** Milisegundos visible (por defecto 3800). */
  duration?: number;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, 'id'>) => void;
  dismiss: (id: number) => void;
}

let counter = 0;

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast) => {
    const id = ++counter;
    set({ toasts: [...get().toasts, { ...toast, id }].slice(-3) });
    window.setTimeout(() => get().dismiss(id), toast.duration ?? 3800);
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export function toastXp(xp: number, title: string) {
  if (xp > 0) {
    useToasts.getState().push({ kind: 'xp', title: `+${xp} XP`, description: title });
  }
}
