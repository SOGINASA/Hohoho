import { useTranslation } from '@/shared/lib/i18n';
import type { Thanks } from '@/entities/gift';
import { cn } from '@/shared/lib/classnames';

/** Открытка со спасибо: текст почерком, фото — как вклеенная карточка */
export function ThanksNote({ thanks, className }: { thanks: Thanks; className?: string }) {
  const t = useTranslation();
  return (
    <figure
      className={cn('flex flex-col gap-3 rounded-[var(--radius-ticket)] bg-accent-tint p-4', className)}
    >
      {thanks.photoUrl && (
        <img
          src={thanks.photoUrl}
          alt={t('Фото подарка')}
          loading="lazy"
          className="max-h-64 w-full rounded-[10px] bg-raised object-cover"
          style={{ transform: 'rotate(-0.8deg)' }}
        />
      )}
      <blockquote className="font-hand text-[24px] leading-7 break-words text-text">
        «{thanks.text}»
      </blockquote>
    </figure>
  );
}
