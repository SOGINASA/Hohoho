export const groupKeys = {
  all: (viewerId: string | null) => ['viewer', viewerId, 'groups'] as const,
  detail: (viewerId: string | null, groupId: string) => ['viewer', viewerId, 'groups', groupId] as const,
  members: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'members'] as const,
  progress: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'progress'] as const,
  exclusions: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'exclusions'] as const,
  invitation: (code: string) => ['invitation', code] as const,
};
