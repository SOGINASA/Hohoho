import { useMutation, useQueryClient } from '@tanstack/react-query';
import { mapUser, sessionKeys, type Session } from '@/entities/session';
import { updateProfile, type ProfileInput } from '../api/update-profile';
import { uploadAvatar } from '../api/upload-avatar';

/** Имя и аватар видны в группах, поэтому после сохранения обновляем всё, что под viewer */
function useApplyUser() {
  const queryClient = useQueryClient();
  return (response: { user: Parameters<typeof mapUser>[0] }) => {
    queryClient.setQueryData(sessionKeys.all, { user: mapUser(response.user) } satisfies Session);
    void queryClient.invalidateQueries({ queryKey: ['viewer'] });
  };
}

export function useEditProfile() {
  const apply = useApplyUser();
  return useMutation({ mutationFn: (input: ProfileInput) => updateProfile(input), onSuccess: apply });
}

export function useUploadAvatar() {
  const apply = useApplyUser();
  return useMutation({ mutationFn: uploadAvatar, onSuccess: apply });
}
