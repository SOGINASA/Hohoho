export const wishlistKeys = {
  mine: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'my-wishlist'] as const,
  recipient: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'my-recipient', 'wishlist'] as const,
};
