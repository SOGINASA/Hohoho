import { create } from 'zustand';

export type ToastTone = 'neutral' | 'success' | 'danger';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastOptions {
  /** Кнопка в уведомлении, например «Вернуть» после удаления */
  action?: ToastAction;
  /** Сколько висит, мс. С кнопкой — дольше, чтобы успеть нажать. */
  duration?: number;
}

export interface Toast {
  id: number;
  text: string;
  tone: ToastTone;
  action?: ToastAction;
  /** Уезжает вверх: ещё на экране, но уже исчезает */
  leaving: boolean;
}

interface ToastState {
  toasts: Toast[];
  show: (text: string, tone?: ToastTone, options?: ToastOptions) => number;
  dismiss: (id: number) => void;
}

const LEAVE_MS = 260;
let nextId = 1;

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (text, tone = 'neutral', options = {}) => {
    const id = nextId++;
    // Одинаковое уведомление подряд не дублируем — просто показываем заново
    const rest = get().toasts.filter((item) => item.text !== text);
    set({ toasts: [...rest.slice(-2), { id, text, tone, action: options.action, leaving: false }] });
    setTimeout(() => get().dismiss(id), options.duration ?? (options.action ? 6000 : 3200));
    return id;
  },
  dismiss: (id) => {
    const target = get().toasts.find((item) => item.id === id);
    if (!target || target.leaving) return;
    set({ toasts: get().toasts.map((item) => (item.id === id ? { ...item, leaving: true } : item)) });
    setTimeout(() => set({ toasts: get().toasts.filter((item) => item.id !== id) }), LEAVE_MS);
  },
}));

export const toast = (text: string, tone?: ToastTone, options?: ToastOptions) =>
  useToastStore.getState().show(text, tone, options);
