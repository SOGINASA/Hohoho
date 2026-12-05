import type { RevealStateDto } from '@/entities/group';
import { http } from '@/shared/api';

export const runReveal = (groupId: string) =>
  http<{ reveal: RevealStateDto }>(`/groups/${groupId}/reveal`, { method: 'POST' });
