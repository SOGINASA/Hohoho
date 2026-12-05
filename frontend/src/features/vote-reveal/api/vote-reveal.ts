import type { RevealStateDto } from '@/entities/group';
import { http } from '@/shared/api';

export const voteReveal = (groupId: string, vote: boolean) =>
  http<{ reveal: RevealStateDto }>(`/groups/${groupId}/reveal/vote`, { method: 'PUT', body: { vote } });
