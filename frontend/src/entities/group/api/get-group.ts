import { http } from '@/shared/api';
import { mapGroup, mapInvitation, type GroupDto, type InvitationDto } from '../model/group.types';

export async function getGroup(groupId: string, signal?: AbortSignal) {
  const response = await http<{ group: GroupDto }>(`/groups/${groupId}`, { signal });
  return mapGroup(response.group);
}

/** Превью приглашения: доступно и до вступления, без пар и участников */
export async function getInvitation(code: string, signal?: AbortSignal) {
  const response = await http<{ invitation: InvitationDto }>(`/invitations/${encodeURIComponent(code)}`, {
    signal,
  });
  return mapInvitation(response.invitation);
}
