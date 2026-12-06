import { useTranslation } from '@/shared/lib/i18n';
import { useParams } from 'react-router';
import type { Conversation } from '@/entities/conversation';
import { paths } from '@/shared/routes';
import { Icon } from '@/shared/ui/icon';
import { SegmentedControl } from '@/shared/ui/segmented';

/** Две переписки разведены явно: «Я дарю → Айгерим» и «Мне дарит» с варежкой */
export function ConversationSwitcher({
  groupId,
  conversations,
}: {
  groupId: string;
  conversations: Conversation[];
}) {
  const t = useTranslation();
  const { conversationId = '' } = useParams();
  return (
    <SegmentedControl
      label={t('Переписки')}
      selected={conversationId}
      segments={conversations.map((conversation) => {
        const giver = conversation.myRole === 'giver';
        return {
          key: conversation.id,
          to: paths.chat(groupId, conversation.id),
          label: (
            <>
              <Icon name={giver ? 'gift' : 'mitten'} size={17} className="shrink-0" />
              <span className="truncate">
                {giver ? t('Я дарю → {0}', conversation.counterpartName ?? '') : t('Мне дарит Санта')}
              </span>
              {conversation.unreadCount > 0 && (
                <span className="rounded-full bg-cranberry px-1.5 text-[11px] leading-[18px] font-semibold text-white tabular">
                  {conversation.unreadCount}
                  <span className="sr-only"> {t('непрочитанных')}</span>
                </span>
              )}
            </>
          ),
        };
      })}
    />
  );
}
