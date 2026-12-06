import { useTranslation } from '@/shared/lib/i18n';
import type { Conversation } from '@/entities/conversation';
import { Avatar } from '@/shared/ui/avatar';

/** Аноним — варежка с постоянным узором для этой пары. Озвучивается как «Тайный Санта». */
export function ChatHeader({ conversation }: { conversation: Conversation }) {
  const t = useTranslation();
  const giver = conversation.myRole === 'giver';
  const name = giver ? (conversation.counterpartName ?? t('Получатель')) : t('Твой Тайный Санта');
  return (
    <div className="flex items-center gap-3">
      {giver ? (
        <Avatar name={name} size="md" />
      ) : (
        <Avatar name={t('Тайный Санта')} mitten={conversation.mitten} size="md" label={t('Тайный Санта')} />
      )}
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        <p className="text-sm text-muted">
          {giver ? t('Не знает, что пишешь ты') : t('Ты не знаешь, кто это — и это нормально')}
        </p>
      </div>
    </div>
  );
}
