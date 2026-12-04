export const conversationKeys = {
  list: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'conversations'] as const,
  messages: (viewerId: string | null, groupId: string, conversationId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'conversation', conversationId, 'messages'] as const,
};
