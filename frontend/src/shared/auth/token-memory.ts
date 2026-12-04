/**
 * Access token живёт только в памяти вкладки (architecture.md, раздел 9).
 * Refresh token нужен, чтобы пережить перезагрузку страницы: Flask-шаблон отдаёт его в JSON,
 * поэтому пока храним в localStorage. Когда бэкенд перейдёт на httpOnly cookie,
 * refreshStore заменяется на no-op, остальной код не меняется.
 */
const REFRESH_KEY = 'hohoho.refresh';

let accessToken: string | null = null;

export const tokenMemory = {
  getAccess: () => accessToken,
  setAccess: (token: string | null) => {
    accessToken = token;
  },
  getRefresh: (): string | null => {
    try {
      return localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  setRefresh: (token: string | null) => {
    try {
      if (token) localStorage.setItem(REFRESH_KEY, token);
      else localStorage.removeItem(REFRESH_KEY);
    } catch {
      /* приватный режим Safari: живём без восстановления сессии */
    }
  },
  clear: () => {
    accessToken = null;
    tokenMemory.setRefresh(null);
  },
};
