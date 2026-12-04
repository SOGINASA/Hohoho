import { http } from '@/shared/api';
import { mapMember, type MemberDto } from '../model/membership.types';

export async function getGroupMembers(groupId: string, signal?: AbortSignal) {
  const response = await http<{ members: MemberDto[] }>(`/groups/${groupId}/members`, { signal });
  return response.members.map(mapMember);
}
