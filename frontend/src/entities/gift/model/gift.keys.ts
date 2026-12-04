export const giftKeys = {
  mine: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'gift-statuses'] as const,
};
