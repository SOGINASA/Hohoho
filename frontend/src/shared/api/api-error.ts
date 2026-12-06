import { t as translate } from '@/shared/lib/i18n';
export type ApiErrorCode =
  | 'network'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'draw_impossible'
  | 'not_drawn'
  | 'server'
  | 'unknown';

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: Record<string, unknown> | undefined;

  constructor(status: number, code: ApiErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

const codeByStatus = (status: number): ApiErrorCode => {
  if (status === 401) return 'unauthorized';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'validation';
  if (status >= 500) return 'server';
  return 'unknown';
};

/** Flask-шаблон отвечает `{ error: "текст" }` или `{ error, message }`; новые эндпоинты — `{ error, code, details }`. */
export function apiErrorFromResponse(status: number, body: unknown): ApiError {
  const data = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const message =
    (typeof data.message === 'string' && data.error === 'JWT Error'
      ? translate('Сессия истекла')
      : undefined) ??
    (typeof data.error === 'string' ? data.error : undefined) ??
    (typeof data.message === 'string' ? data.message : undefined) ??
    translate('Что-то пошло не так');
  const code = typeof data.code === 'string' ? (data.code as ApiErrorCode) : codeByStatus(status);
  const details =
    data.details && typeof data.details === 'object' ? (data.details as Record<string, unknown>) : undefined;
  return new ApiError(status, code, message, details);
}

const fallbackByCode: Partial<Record<ApiErrorCode, string>> = {
  network: 'Связь пропала. Всё, что ты ввёл, на месте, попробуй ещё раз.',
  forbidden: 'Это не твоя группа. Если тебя звали, попроси ссылку ещё раз.',
  not_found: 'Тут ничего нет.',
  server: 'На сервере что-то сломалось. Попробуй через минуту.',
};

/** Текст для человека. Серверное сообщение важнее общего, кроме сетевых и 5xx. */
export function getErrorMessage(
  error: unknown,
  fallback = translate('Что-то пошло не так, попробуй ещё раз.'),
): string {
  if (!isApiError(error)) return translate(fallback);
  if (error.code === 'network' || error.code === 'server')
    return translate(fallbackByCode[error.code] ?? fallback);
  return translate(error.message || fallbackByCode[error.code] || fallback);
}
