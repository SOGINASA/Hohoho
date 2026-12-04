import { create } from 'zustand';
import type { GiftInput, GiftInputKind } from './gift-input.types';

interface GiftInputState {
  kind: GiftInputKind;
  url: string;
  text: string;
  file: File | null;
  setKind: (kind: GiftInputKind) => void;
  setUrl: (url: string) => void;
  setText: (text: string) => void;
  setFile: (file: File | null) => void;
  reset: () => void;
}

export const useGiftInputStore = create<GiftInputState>((set) => ({
  kind: 'description',
  url: '',
  text: '',
  file: null,
  setKind: (kind) => set({ kind }),
  setUrl: (url) => set({ url }),
  setText: (text) => set({ text }),
  setFile: (file) => set({ file }),
  reset: () => set({ url: '', text: '', file: null }),
}));

export const currentInput = (state: GiftInputState): GiftInput =>
  state.kind === 'link'
    ? { kind: 'link', url: state.url }
    : state.kind === 'photo'
      ? { kind: 'photo', file: state.file }
      : { kind: 'description', text: state.text };

/** Черновик подарка приватный: при выходе и смене аккаунта забываем его */
export const clearGiftInput = () =>
  useGiftInputStore.setState({ kind: 'description', url: '', text: '', file: null });
