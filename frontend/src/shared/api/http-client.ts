import { t as translate } from '@/shared/lib/i18n';
import { tokenMemory } from '../auth';
import { env } from '../config';
import { ApiError, apiErrorFromResponse } from './api-error';
import { authEvents } from './auth-events';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  signal?: AbortSignal;
  /** Не пытаться обновить токен и не сообщать об истечении сессии (вход, регистрация). */
  anonymous?: boolean;
}

let refreshing: Promise<boolean> | null = null;

/** POST /auth/refresh с refresh token в заголовке, как в backend/routes/auth.py. Один запрос на все ожидающие. */
export function refreshAccessToken(): Promise<boolean> {
  const refresh = tokenMemory.getRefresh();
  if (!refresh) return Promise.resolve(false);
  refreshing ??= fetch(`${env.apiBaseUrl}/auth/refresh`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${refresh}` },
  })
    .then(async (response) => {
      if (!response.ok) return false;
      const data = (await response.json()) as { access_token?: string };
      if (!data.access_token) return false;
      tokenMemory.setAccess(data.access_token);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const access = tokenMemory.getAccess();
  if (access && !options.anonymous) headers.Authorization = `Bearer ${access}`;
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) body = options.body;
  else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  try {
    return await fetch(`${env.apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'network', translate('Нет связи с сервером'));
  }
}

async function parse(response: Response): Promise<unknown> {
  if (response.status === 204) return undefined;
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function http<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, options);

  if (response.status === 401 && !options.anonymous) {
    const renewed = await refreshAccessToken();
    if (renewed) response = await send(path, options);
    if (response.status === 401) {
      authEvents.emitSessionExpired();
    }
  }

  const data = await parse(response);
  if (!response.ok) throw apiErrorFromResponse(response.status, data);
  return data as T;
}
