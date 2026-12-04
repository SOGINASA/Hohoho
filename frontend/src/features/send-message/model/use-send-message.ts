import { useMutation, useQueryClient } from '@tanstack/react-query';
import { conversationKeys, mapMessage, type Message, type MessagesPage } from '@/entities/conversation';
import { useViewerId } from '@/shared/auth';
import { haptics } from '@/shared/lib/haptics';
import { sendMessage } from '../api/send-message';

interface Variables {
  text: string;
  clientId: string;
}

/** Сообщение сразу появляется в ленте с часиками; ответ сервера меняет их на галочку */
export function useSendMessage(groupId: string, conversationId: string) {
  const queryClient = useQueryClient();
  const viewerId = useViewerId();
  const key = conversationKeys.messages(viewerId, groupId, conversationId);

  const patch = (clientId: string, update: (message: Message) => Message | null) =>
    queryClient.setQueryData<MessagesPage>(key, (page) =>
      page
        ? {
            ...page,
            messages: page.messages.flatMap((message) => {
              if (message.clientId !== clientId) return [message];
              const next = update(message);
              return next ? [next] : [];
            }),
          }
        : page,
    );

  return useMutation({
    mutationFn: ({ text, clientId }: Variables) => sendMessage(conversationId, text, clientId),
    onMutate: async ({ text, clientId }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const optimistic: Message = {
        id: clientId,
        mine: true,
        text,
        sentAt: new Date().toISOString(),
        clientId,
        status: 'sending',
      };
      queryClient.setQueryData<MessagesPage>(key, (page) => ({
        messages: [...(page?.messages.filter((message) => message.clientId !== clientId) ?? []), optimistic],
        nextCursor: page?.nextCursor ?? null,
      }));
    },
    onSuccess: (response, { clientId }) => {
      const confirmed = mapMessage(response.message);
      patch(clientId, () => ({ ...confirmed, clientId }));
    },
    onError: (_error, { clientId }) => {
      haptics.error();
      patch(clientId, (message) => ({ ...message, status: 'failed' }));
    },
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: conversationKeys.list(viewerId, groupId) }),
  });
}

export const newClientId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
