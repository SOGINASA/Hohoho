import { useMutation } from '@tanstack/react-query';
import { authEvents } from '@/shared/api';
import { signOut } from '../api/sign-out';

/** Очистку кэша, черновиков и токенов выполняет app/session по событию signedOut */
export function useSignOut() {
  return useMutation({
    mutationFn: signOut,
    onSettled: () => authEvents.emitSignedOut(),
  });
}
