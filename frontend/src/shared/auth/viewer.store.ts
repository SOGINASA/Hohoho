import { create } from 'zustand';

/**
 * Кто сейчас вошёл. Заполняет app/session, читают ключи кэша приватных запросов:
 * ['viewer', viewerId, ...] — чтобы данные одного аккаунта не всплыли у другого.
 */
interface ViewerState {
  viewerId: string | null;
  setViewerId: (id: string | null) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
  viewerId: null,
  setViewerId: (viewerId) => set({ viewerId }),
}));

export const useViewerId = () => useViewerStore((state) => state.viewerId);
