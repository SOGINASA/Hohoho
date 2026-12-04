import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mapUser, sessionKeys, type AuthResponseDto, type Session } from '@/entities/session';
import { tokenMemory, useViewerStore } from '@/shared/auth';
import { signIn } from '../api/sign-in';

/** Общая часть входа и регистрации: токены в память, пользователь в кэш сессии */
export function applyAuthResponse(queryClient: ReturnType<typeof useQueryClient>, response: AuthResponseDto) {
  tokenMemory.setAccess(response.access_token);
  tokenMemory.setRefresh(response.refresh_token);
  const session: Session = { user: mapUser(response.user) };
  useViewerStore.getState().setViewerId(session.user.id);
  queryClient.setQueryData(sessionKeys.all, session);
  return session;
}

export function useSignIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: signIn,
    onSuccess: (response) => applyAuthResponse(queryClient, response),
  });
}
