export const assignmentKeys = {
  myRecipient: (viewerId: string | null, groupId: string) =>
    ['viewer', viewerId, 'groups', groupId, 'my-recipient'] as const,
};
