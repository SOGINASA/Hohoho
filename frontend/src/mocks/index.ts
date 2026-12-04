/** Мок-сервер для разработки без бэкенда (VITE_USE_MOCKS=true). В production-сборку не попадает. */
export async function startMocks() {
  const { worker } = await import('./browser');
  await worker.start({ onUnhandledRequest: 'bypass', quiet: true });
}

export { resetMockDb } from './db';
