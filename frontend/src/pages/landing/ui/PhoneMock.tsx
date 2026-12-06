import { useTranslation } from '@/shared/lib/i18n';
import { Icon, type IconName } from '@/shared/ui/icon';
import { PaperNote } from '@/shared/ui/paper-note';

const tabs: { icon: IconName; label: string }[] = [
  { icon: 'hat', label: 'Обзор' },
  { icon: 'envelope', label: 'Получатель' },
  { icon: 'list', label: 'Вишлист' },
  { icon: 'chat', label: 'Чат' },
];

/** Телефон с настоящим экраном «Получатель»: бумажка, бюджет и стеклянная панель вкладок. Это картинка, не интерактив. */
export function PhoneMock({ className }: { className?: string }) {
  const t = useTranslation();
  return (
    <div aria-hidden className={className}>
      <div className="relative mx-auto w-[272px] rounded-[48px] bg-[#1d1a18] p-[9px] shadow-[0_40px_80px_-30px_rgb(42_35_32/0.55),0_0_0_1px_rgb(255_255_255/0.06)_inset]">
        <div className="relative h-[560px] overflow-hidden rounded-[40px] bg-surface">
          {/* «Остров» */}
          <span className="absolute top-2.5 left-1/2 z-20 h-[26px] w-[86px] -translate-x-1/2 rounded-full bg-[#1d1a18]" />
          <div className="flex items-center justify-between px-6 pt-3 text-[12px] font-semibold text-text">
            <span>9:41</span>
            <span className="flex items-center gap-1">
              <span className="h-2.5 w-4 rounded-[3px] border border-text/80" />
            </span>
          </div>
          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-center px-2 text-[13px]">
            <span className="flex items-center text-accent">
              <Icon name="chevronLeft" size={20} /> {t('Группы')}
            </span>
            <span className="font-semibold">{t('Офис, 3 этаж')}</span>
            <span />
          </div>
          <div className="px-4 pt-5">
            <PaperNote name={t('Вика')} className="max-w-[220px] [&_p.font-hand]:text-[34px]" />
            <div className="mt-6 rounded-[18px] bg-raised p-3 text-[12px] shadow-card">
              <p>
                {t('Бюджет')} <b>{t('до 10 000 ₸')}</b>
                {t(', вручение 14 декабря')}
              </p>
              <span className="mt-2.5 flex h-9 items-center justify-center gap-1.5 rounded-full bg-accent-fill text-[13px] font-semibold text-on-accent">
                <Icon name="gift" size={16} /> {t('Отметить купленным')}
              </span>
              <span className="mt-1.5 flex h-9 items-center justify-center gap-1.5 rounded-full bg-fill text-[13px] font-semibold text-accent">
                <Icon name="mitten" size={16} /> {t('Спросить анонимно')}
              </span>
            </div>
            <p className="mt-5 px-1 text-[11px] font-medium text-muted">{t('Вишлист')}</p>
            <div className="mt-1 rounded-[18px] bg-raised px-3 py-2.5 text-[12px] shadow-card">
              <p className="font-medium">{t('Скетчбук A5, плотная бумага')}</p>
              <p className="text-muted">{t('для акварели, без линовки')}</p>
            </div>
          </div>
          {/* Стеклянная панель с линзой на «Получатель» */}
          <div className="glass absolute inset-x-3 bottom-4 flex h-[52px] rounded-full p-[3px]">
            <span className="absolute top-[3px] bottom-[3px] left-[calc(3px+25%-1.5px)] w-[calc(25%-1.5px)] rounded-full bg-fill-strong [box-shadow:inset_0_1px_0_var(--glass-edge)]" />
            {tabs.map((tab, index) => (
              <span
                key={t(tab.label)}
                className={`relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[8.5px] font-semibold ${index === 1 ? 'text-accent' : 'text-text/70'}`}
              >
                <Icon name={tab.icon} size={19} />
                {t(tab.label)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
