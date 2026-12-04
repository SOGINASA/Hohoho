import { http } from '@/shared/api';
import type { GroupProgress, GroupProgressDto } from '../model/group.types';

export async function getGroupProgress(groupId: string, signal?: AbortSignal): Promise<GroupProgress> {
  const { progress } = await http<{ progress: GroupProgressDto }>(`/groups/${groupId}/progress`, { signal });
  return {
    total: progress.total,
    purchased: progress.purchased,
    received: progress.received,
    updatedAt: progress.updated_at,
  };
}
