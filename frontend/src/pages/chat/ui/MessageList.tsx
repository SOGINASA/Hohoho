import { useTranslation } from '@/shared/lib/i18n';
import { useEffect, useRef } from 'react';
import { MessageBubble, type Message } from '@/entities/conversation';

export function MessageList({
  messages,
  onRetry,
}: {
  messages: Message[];
  onRetry: (message: Message) => void;
}) {
  const t = useTranslation();
  const endRef = useRef<HTMLLIElement>(null);
  const last = messages.at(-1)?.id;

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [last]);

  return (
    <ol aria-label={t('Сообщения')} aria-live="polite" className="flex flex-col gap-2">
      {messages.map((message) => (
        <MessageBubble
          key={message.clientId ?? message.id}
          message={message}
          onRetry={() => onRetry(message)}
        />
      ))}
      <li ref={endRef} aria-hidden className="h-px" />
    </ol>
  );
}
