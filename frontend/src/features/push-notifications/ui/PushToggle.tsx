import { useTranslation } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { Switch } from '@/shared/ui/switch';
import { usePush } from '../model/use-push';

const HINTS = {
  'needs-install':
    'На iPhone уведомления работают у сайта на экране «Домой»: «Поделиться» → «На экран Домой».',
  denied: 'Уведомления запрещены. Разреши их для сайта в настройках браузера и обнови страницу.',
  unsupported: 'Этот браузер не умеет присылать уведомления — они останутся здесь, в колокольчике.',
} as const;

/** Пуш на этом устройстве. Разрешение спрашиваем только по нажатию. */
export function PushToggle() {
  const t = useTranslation();
  const push = usePush();
  if (!push.state) return null;
  const on = push.state === 'on';
  const hint = push.state === 'on' || push.state === 'off' ? null : HINTS[push.state];

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-fill px-4 py-3">
      <div className="flex items-center gap-3">
        <Icon name="bell" size={20} className="shrink-0 text-muted" />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-medium text-heading">{t('Уведомления на устройстве')}</p>
          {!hint && (
            <p className="text-[13px] text-muted">
              {on ? t('Включены: жеребьёвка, сообщения, спасибо') : t('Пришлём, даже когда сайт закрыт')}
            </p>
          )}
        </div>
        {!hint && (
          <Switch
            checked={on}
            label={t('Уведомления на устройстве')}
            onChange={(next) => void (next ? push.enable() : push.disable())}
          />
        )}
      </div>
      {hint && <p className="text-[13px] leading-[18px] text-muted">{t(hint)}</p>}
      {on && (
        <Button
          size="sm"
          variant="ghost"
          loading={push.busy}
          onClick={() => void push.test()}
          className="self-start"
        >
          {t('Прислать проверочное')}
        </Button>
      )}
    </div>
  );
}
