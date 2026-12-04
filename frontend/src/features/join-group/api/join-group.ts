import type { GroupDto } from '@/entities/group';
import { http } from '@/shared/api';

export const normalizeCode = (value: string) =>
  value
    .replace(/[^a-z0-9]/gi, '')
    .toUpperCase()
    .slice(0, 6);

export const joinGroup = (code: string) =>
  http<{ group: GroupDto }>('/groups/join', { method: 'POST', body: { code: normalizeCode(code) } });
