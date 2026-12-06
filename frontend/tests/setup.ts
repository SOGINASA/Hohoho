import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { clearGiftInput } from '@/features/assess-gift';
import { clearMessageDrafts } from '@/features/send-message';
import { resetMockDb } from '@/mocks';
import { tokenMemory, useViewerStore } from '@/shared/auth';
import { useLocaleStore } from '@/shared/lib/i18n';
import { server } from './mocks/server';

// jsdom не умеет <dialog>.showModal и matchMedia — минимальные заглушки
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
}
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => {},
  removeListener: () => {},
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia;
Element.prototype.scrollIntoView ??= () => {};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetMockDb();
  tokenMemory.clear();
  useViewerStore.getState().setViewerId(null);
  clearGiftInput();
  clearMessageDrafts();
  useLocaleStore.getState().setLocale('ru');
  localStorage.clear();
});
afterAll(() => server.close());
