import { http } from '@/shared/api';
import type { Exclusion, ExclusionDto } from '../model/group.types';

export const mapExclusion = (dto: ExclusionDto): Exclusion => ({ id: dto.id, userIds: dto.user_ids });

export async function getDrawExclusions(groupId: string, signal?: AbortSignal) {
  const response = await http<{ exclusions: ExclusionDto[] }>(`/groups/${groupId}/exclusions`, { signal });
  return response.exclusions.map(mapExclusion);
}
