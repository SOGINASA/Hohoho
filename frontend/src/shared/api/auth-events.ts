/**
 * Технические сигналы сессии. Реакцию (очистка кэша, черновиков, переход на вход) координирует app/session.
 * - sessionExpired: транспорт получил 401 и не смог обновить токен;
 * - signedOut: пользователь вышел или удалил аккаунт.
 */
type Listener = () => void;
const expired = new Set<Listener>();
const signedOut = new Set<Listener>();

export const authEvents = {
  onSessionExpired(listener: Listener) {
    expired.add(listener);
    return () => {
      expired.delete(listener);
    };
  },
  emitSessionExpired() {
    expired.forEach((listener) => listener());
  },
  onSignedOut(listener: Listener) {
    signedOut.add(listener);
    return () => {
      signedOut.delete(listener);
    };
  },
  emitSignedOut() {
    signedOut.forEach((listener) => listener());
  },
};
