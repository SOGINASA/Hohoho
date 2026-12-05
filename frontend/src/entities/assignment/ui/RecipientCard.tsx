import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';
import { PaperNote } from '@/shared/ui/paper-note';
import type { Recipient } from '../model/assignment.types';

/**
 * Бумажка с именем получателя. Кнопка «Спрятать» размывает имя, пока его не зажать пальцем —
 * на случай, когда получатель сидит рядом (раздел 7, п. 24).
 */
export function RecipientCard({ recipient, unfold }: { recipient: Recipient; unfold?: boolean }) {
  const t = useTranslation();
  const [hidden, setHidden] = useState(false);
  const [peek, setPeek] = useState(false);
  const blurred = hidden && !peek;

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className={cn('w-full transition-[filter] duration-200', blurred && 'blur-md select-none')}
        onPointerDown={() => hidden && setPeek(true)}
        onPointerUp={() => setPeek(false)}
        onPointerLeave={() => setPeek(false)}
        aria-hidden={blurred || undefined}
      >
        <PaperNote name={recipient.displayName} unfold={unfold} />
      </div>
      <button
        type="button"
        onClick={() => setHidden((value) => !value)}
        aria-pressed={hidden}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-sm text-muted hover:bg-raised"
      >
        <Icon name={hidden ? 'eye' : 'eyeOff'} size={18} />
        {hidden ? t('Показать имя') : t('Спрятать имя')}
      </button>
      {blurred && <p className="text-sm text-muted">{t('Зажми бумажку, чтобы подсмотреть')}</p>}
    </div>
  );
}
