/**
 * Код приглашения приходит вместе с группой (invite_code). Ссылка собирается на клиенте.
 * Если бэкенд добавит перевыпуск кода (POST /groups/:id/invitation), вызов будет здесь.
 */
export const invitationLink = (code: string) => `${window.location.origin}/join/${code}`;
