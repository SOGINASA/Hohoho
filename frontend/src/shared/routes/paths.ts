export const paths = {
  signIn: '/sign-in',
  signUp: '/sign-up',
  groups: '/groups',
  newGroup: '/groups/new',
  join: (code?: string) => (code ? `/join/${encodeURIComponent(code)}` : '/join'),
  group: (groupId: string) => `/groups/${groupId}`,
  members: (groupId: string) => `/groups/${groupId}/members`,
  settings: (groupId: string) => `/groups/${groupId}/settings`,
  wishlist: (groupId: string) => `/groups/${groupId}/wishlist`,
  draw: (groupId: string) => `/groups/${groupId}/draw`,
  recipient: (groupId: string) => `/groups/${groupId}/recipient`,
  chat: (groupId: string, conversationId?: string) =>
    conversationId ? `/groups/${groupId}/chat/${conversationId}` : `/groups/${groupId}/chat`,
  /** Нужный из двух диалогов группы: santa — со своим Сантой, recipient — с тем, кому даришь */
  chatWith: (groupId: string, with_: 'santa' | 'recipient') => `/groups/${groupId}/chat?with=${with_}`,
  giftAssistant: (groupId: string) => `/groups/${groupId}/gift-assistant`,
  reveal: (groupId: string) => `/groups/${groupId}/reveal`,
  profile: '/profile',
} as const;

/** Возврат после входа только на внутренний путь: защита от открытого редиректа. */
export function safeNextPath(next: string | null | undefined, fallback: string = paths.groups): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
