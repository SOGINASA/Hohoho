export const userKeys = {
  profile: (viewerId: string | null) => ['viewer', viewerId, 'profile'] as const,
};
