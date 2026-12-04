import { useMutation } from '@tanstack/react-query';
import { authEvents } from '@/shared/api';
import { deleteAccount } from '../api/delete-account';

export const CONFIRM_WORD = 'УДАЛИТЬ';

export function useDeleteAccount() {
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => authEvents.emitSignedOut(),
  });
}
