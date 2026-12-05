export const revealKeys = {
  pairs: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'reveal'] as const,
};
