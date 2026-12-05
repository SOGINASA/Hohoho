export const notificationKeys = {
  feed: (viewerId: string | null) => ['viewer', viewerId, 'notifications'] as const,
};
