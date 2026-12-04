import { setupServer } from 'msw/node';
import { handlers } from '@/mocks/handlers';

/** Тот же мок-API, что в браузере, но для Vitest (Node). Базовый адрес — http://localhost:3000/api. */
export const server = setupServer(...handlers);
