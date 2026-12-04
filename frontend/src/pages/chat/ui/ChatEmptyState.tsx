import type { ConversationRole } from '@/entities/conversation';
import { Illustration } from '@/shared/ui/illustration';

export function ChatEmptyState({ role }: { role: ConversationRole }) {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-3 py-8 text-center">
      <Illustration name="emptyChat" className="w-36" />
      <p className="font-medium">Тут пока тихо</p>
      <p className="text-sm text-muted">
        {role === 'giver'
          ? 'Спроси что-нибудь, что не написано в вишлисте. Например, какой чай любит.'
          : 'Санта может написать первым, а ты — ответить. Или спроси, как у него дела с поиском.'}
      </p>
    </div>
  );
}
