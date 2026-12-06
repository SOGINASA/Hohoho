import { useTranslation } from '@/shared/lib/i18n';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';
import type { Message } from '../model/message.types';
import { MessageTime } from './MessageTime';

interface Props {
  message: Message;
  onRetry?: () => void;
}

/** Статусы: часики → одна галочка «доставлено». «Прочитано» у Санты не показываем (раздел 7, п. 29). */
export function MessageBubble({ message, onRetry }: Props) {
  const t = useTranslation();
  const mine = message.mine;
  return (
    <li className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[82%] px-4 pt-2 pb-1.5 shadow-paper motion-safe:animate-[rise_200ms_var(--ease-out)]',
          mine
            ? 'rounded-[var(--radius-bubble)] rounded-br-[4px] bg-[color-mix(in_srgb,var(--accent-base)_14%,var(--surface-raised))]'
            : 'rounded-[var(--radius-bubble)] rounded-bl-[4px] bg-raised',
        )}
      >
        <p className="break-words whitespace-pre-wrap">{message.text}</p>
        <p className="mt-0.5 flex items-center justify-end gap-1 text-xs text-muted tabular">
          <MessageTime iso={message.sentAt} />
          {mine && message.status === 'sending' && <Icon name="clock" size={14} label={t('Отправляется')} />}
          {mine && message.status === 'sent' && <Icon name="check" size={14} label={t('Доставлено')} />}
        </p>
        {message.status === 'failed' && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-1 flex items-center gap-1 text-sm text-danger"
          >
            <Icon name="alert" size={16} /> {t('Не отправилось. Повторить')}
          </button>
        )}
      </div>
    </li>
  );
}
