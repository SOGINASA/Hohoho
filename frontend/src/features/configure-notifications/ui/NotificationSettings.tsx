import { useTranslation } from '@/shared/lib/i18n';
import type { NotificationChannel } from '@/entities/session';
import { getErrorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';
import { toast } from '@/shared/ui/toast';
import { useNotificationSettings } from '../model/use-notification-settings';

const options: { value: NotificationChannel; title: string; text: string }[] = [
  { value: 'email', title: 'Почта', text: 'Письмо о жеребьёвке, новых сообщениях и за 3 дня до вручения' },
  { value: 'telegram', title: 'Telegram', text: 'То же самое, но сообщением от бота' },
  { value: 'none', title: 'Не присылать', text: 'Буду сам заходить и проверять' },
];

/** В тексте уведомлений никогда нет имени получателя и текста сообщений — только факт события */
export function NotificationSettings({
  current,
  telegramConnected,
}: {
  current: NotificationChannel;
  telegramConnected: boolean;
}) {
  const t = useTranslation();
  const update = useNotificationSettings();
  return (
    <fieldset className="flex flex-col">
      <legend className="mb-1.5 px-4 text-[13px] font-medium text-muted">
        {t('Куда присылать напоминания')}
      </legend>
      <div className="overflow-hidden rounded-[var(--radius-card)] bg-raised shadow-card">
        {options.map((option) => {
          const checked = current === option.value;
          // Telegram можно выбрать только после привязки бота
          const locked = option.value === 'telegram' && !telegramConnected;
          return (
            <label
              key={option.value}
              className={cn(
                'press relative flex min-h-[50px] items-center gap-3 px-4 after:absolute after:right-0 after:bottom-0 after:left-4 after:h-px after:origin-bottom after:scale-y-50 after:bg-separator last:after:hidden',
                locked ? 'cursor-default opacity-60' : 'cursor-pointer',
              )}
            >
              <input
                type="radio"
                name="notification-channel"
                value={option.value}
                checked={checked}
                disabled={update.isPending || locked}
                onChange={() =>
                  update.mutate(option.value, { onError: (error) => toast(getErrorMessage(error), 'danger') })
                }
                className="peer sr-only"
              />
              <span className="flex min-w-0 flex-1 flex-col py-3">
                <span className="text-[17px] leading-[22px]">{t(option.title)}</span>
                <span className="mt-0.5 text-[14px] leading-[19px] text-muted">
                  {locked ? t('Сначала подключи Telegram ниже') : t(option.text)}
                </span>
              </span>
              {/* Галочка справа вместо кружка радиокнопки, как в Настройках */}
              <Icon name="check" size={22} className={cn('shrink-0 text-accent', !checked && 'invisible')} />
              <span className="pointer-events-none absolute inset-0 rounded-[inherit] peer-focus-visible:outline-2 peer-focus-visible:-outline-offset-2 peer-focus-visible:outline-[var(--focus)]" />
            </label>
          );
        })}
      </div>
      <p className="mt-1.5 px-4 text-[13px] leading-[18px] text-muted">
        {t('Ночью, с 23:00 до 9:00, уведомления копятся и приходят одним сообщением утром.')}
      </p>
    </fieldset>
  );
}
