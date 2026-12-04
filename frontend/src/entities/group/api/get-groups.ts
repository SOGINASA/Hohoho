import { http } from '@/shared/api';
import { mapGroup, type GroupDto } from '../model/group.types';

export async function getGroups(signal?: AbortSignal) {
  const response = await http<{ groups: GroupDto[] }>('/groups', { signal });
  return response.groups.map(mapGroup);
}
