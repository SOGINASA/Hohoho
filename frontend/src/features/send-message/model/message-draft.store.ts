import { create } from 'zustand';

/** Черновики по viewerId + groupId + conversationId. Только в памяти: при выходе очищаются (app/session). */
interface DraftState {
  drafts: Record<string, string>;
  setDraft: (key: string, text: string) => void;
  clearAll: () => void;
}

export const useMessageDraftStore = create<DraftState>((set) => ({
  drafts: {},
  setDraft: (key, text) => set((state) => ({ drafts: { ...state.drafts, [key]: text } })),
  clearAll: () => set({ drafts: {} }),
}));

export const draftKey = (viewerId: string | null, groupId: string, conversationId: string) =>
  `${viewerId}:${groupId}:${conversationId}`;

export const clearMessageDrafts = () => useMessageDraftStore.getState().clearAll();
