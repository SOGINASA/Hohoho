import { useTranslation } from '@/shared/lib/i18n';
import { useEffect } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  conversationKeys,
  markConversationRead,
  useMessagesQuery,
  useMyConversationsQuery,
} from '@/entities/conversation';
import { useGroupQuery } from '@/entities/group';
import { MessageComposer, useRetryMessage } from '@/features/send-message';
import { useViewerId } from '@/shared/auth';
import { formatDateHuman } from '@/shared/lib/date';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { PageContainer } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { ChatEmptyState } from './ChatEmptyState';
import { ChatHeader } from './ChatHeader';
import { ConversationSwitcher } from './ConversationSwitcher';
import { MessageList } from './MessageList';

export function ChatPage() {
  const t = useTranslation();
  const { groupId = '', conversationId } = useParams();
  const [search] = useSearchParams();
  const viewerId = useViewerId();
  const queryClient = useQueryClient();
  const { data: group } = useGroupQuery(groupId);
  const drawn = group ? group.phase !== 'gathering' : false;
  const conversations = useMyConversationsQuery(groupId, drawn);
  const messages = useMessagesQuery(groupId, conversationId);
  const retry = useRetryMessage(groupId, conversationId ?? '');
  const unread = conversations.data?.reduce((sum, item) => sum + item.unreadCount, 0) ?? 0;
  useDocumentTitle([t('Чат'), group?.name], unread);

  const lastIncoming = messages.data?.messages.filter((message) => !message.mine).at(-1)?.id;
  const active = conversations.data?.find((item) => item.id === conversationId);
  const hasUnread = Boolean(active?.unreadCount);

  // Прочитано: при открытии и при новых входящих
  useEffect(() => {
    if (!conversationId || !lastIncoming || !hasUnread) return;
    void markConversationRead(conversationId).then(() =>
      queryClient.invalidateQueries({ queryKey: conversationKeys.list(viewerId, groupId) }),
    );
  }, [conversationId, lastIncoming, hasUnread, queryClient, viewerId, groupId]);

  if (!group) return null;

  if (!drawn) {
    return (
      <PageContainer>
        <EmptyState illustration="beforeDraw" title={t('Чат откроется после жеребьёвки')}>
          {t('Жеребьёвка')} {formatDateHuman(group.drawAt, group.timezone)}
          {t(
            '. Потом можно будет анонимно спросить получателя, что ему подарить, и поболтать со своим Сантой.',
          )}
        </EmptyState>
      </PageContainer>
    );
  }

  if (conversations.isPending) {
    return (
      <PageContainer>
        <SkeletonList rows={3} />
      </PageContainer>
    );
  }
  if (conversations.isError) {
    return (
      <PageContainer>
        <ErrorState error={conversations.error} onRetry={() => void conversations.refetch()} />
      </PageContainer>
    );
  }

  if (!conversationId || !active) {
    // ?with=santa — диалог, где я получатель (пишу своему Санте); ?with=recipient — где я дарю
    const want = search.get('with');
    const role = want === 'santa' ? 'recipient' : want === 'recipient' ? 'giver' : null;
    const target = (role && conversations.data.find((item) => item.myRole === role)) ?? conversations.data[0];
    return target ? <Navigate to={paths.chat(groupId, target.id)} replace /> : null;
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-50px-env(safe-area-inset-top)-var(--tabbar-space))] w-full max-w-3xl flex-col lg:h-[calc(100dvh-69px)]">
      <div className="flex flex-col gap-3 border-b-[0.5px] border-separator px-4 pt-2 pb-3 sm:px-6">
        <ConversationSwitcher groupId={groupId} conversations={conversations.data} />
        <ChatHeader conversation={active} />
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4 sm:px-6">
        {messages.isPending && <SkeletonList rows={2} />}
        {messages.isError && <ErrorState error={messages.error} onRetry={() => void messages.refetch()} />}
        {messages.data &&
          (messages.data.messages.length ? (
            <MessageList
              messages={messages.data.messages}
              onRetry={(message) => message.clientId && retry(message.text, message.clientId)}
            />
          ) : (
            <ChatEmptyState role={active.myRole} />
          ))}
      </div>
      <MessageComposer
        groupId={groupId}
        conversationId={active.id}
        placeholder={active.myRole === 'giver' ? t('Написать анонимно') : t('Ответить Санте')}
      />
    </div>
  );
}
