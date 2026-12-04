import type { Conversation } from '@/entities/conversation';
import { Avatar } from '@/shared/ui/avatar';

/** Аноним — варежка с постоянным узором для этой пары. Озвучивается как «Тайный Санта». */
export function ChatHeader({ conversation }: { conversation: Conversation }) {
  const giver = conversation.myRole === 'giver';
  const name = giver ? (conversation.counterpartName ?? 'Получатель') : 'Твой Тайный Санта';
  return (
    <div className="flex items-center gap-3">
      {giver ? (
        <Avatar name={name} size="md" />
      ) : (
        <Avatar name="Тайный Санта" mitten={conversation.mitten} size="md" label="Тайный Санта" />
      )}
      <div className="min-w-0">
        <p className="truncate font-medium">{name}</p>
        <p className="text-sm text-muted">
          {giver ? 'Не знает, что пишешь ты' : 'Ты не знаешь, кто это — и это нормально'}
        </p>
      </div>
    </div>
  );
}
