/**
 * JWT во Flask-шаблоне без отзыва на сервере: выход — это забыть токены на клиенте.
 * Если бэкенд добавит POST /auth/logout (denylist refresh token), вызов будет здесь.
 */
export async function signOut(): Promise<void> {}
