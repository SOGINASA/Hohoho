import type { GroupDto } from '@/entities/group';
import { http } from '@/shared/api';

/** Жеребьёвка на сервере. Ответ — только группа, без пар: свою пару каждый узнаёт через /recipient. */
export const runDraw = (groupId: string) =>
  http<{ group: GroupDto }>(`/groups/${groupId}/draw`, { method: 'POST' });
