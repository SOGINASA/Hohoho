import { useMutation } from '@tanstack/react-query';
import { nudgeMember } from '../api/nudge-member';

export const useNudgeMember = (groupId: string, userId: string) =>
  useMutation({ mutationFn: () => nudgeMember(groupId, userId) });
