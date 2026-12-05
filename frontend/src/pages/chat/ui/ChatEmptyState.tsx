import { useTranslation } from '@/shared/lib/i18n';
import type { ConversationRole } from '@/entities/conversation';
import { Illustration } from '@/shared/ui/illustration';

export function ChatEmptyState({ role }: { role: ConversationRole }) {
  const t = useTranslation();
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-3 py-8 text-center">
      <Illustration name="emptyChat" className="w-36" />
      <p className="font-medium">{t('Тут пока тихо')}</p>
      <p className="text-sm text-muted">
        {role === 'giver'
          ? t('Спроси что-нибудь, что не написано в вишлисте. Например, какой чай любит.')
          : t('Санта может написать первым, а ты — ответить. Или спроси, как у него дела с поиском.')}
      </p>
    </div>
  );
}
