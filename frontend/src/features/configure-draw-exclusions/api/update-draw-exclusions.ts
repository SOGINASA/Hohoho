import type { ExclusionDto } from '@/entities/group';
import { http } from '@/shared/api';

/** Список целиком: связка = пара или семья, внутри неё не дарят друг другу */
export const updateDrawExclusions = (groupId: string, exclusions: string[][]) =>
  http<{ exclusions: ExclusionDto[] }>(`/groups/${groupId}/exclusions`, {
    method: 'PUT',
    body: { exclusions: exclusions.map((userIds) => ({ user_ids: userIds })) },
  });
