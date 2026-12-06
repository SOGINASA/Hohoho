import { cn } from '@/shared/lib/classnames';
import { useLocaleStore, useTranslation, type Locale } from '@/shared/lib/i18n';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const t = useTranslation();
  const locale = useLocaleStore((state) => state.locale);
  const setLocale = useLocaleStore((state) => state.setLocale);
  const languages: { locale: Locale; name: string; short: string }[] = [
    { locale: 'ru', name: 'Русский', short: 'РУС' },
    { locale: 'kk', name: 'Қазақша', short: 'ҚАЗ' },
  ];

  return (
    <div
      role="group"
      aria-label={t('Язык интерфейса')}
      className="inline-flex shrink-0 rounded-full bg-fill p-1"
    >
      {languages.map((language) => (
        <button
          key={language.locale}
          type="button"
          lang={language.locale}
          aria-label={language.name}
          aria-pressed={locale === language.locale}
          onClick={() => setLocale(language.locale)}
          className={cn(
            'min-h-9 rounded-full text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            compact ? 'min-w-11 px-2' : 'min-w-20 px-3',
            locale === language.locale
              ? 'bg-raised font-semibold text-heading shadow-paper'
              : 'text-muted hover:text-text',
          )}
        >
          {compact ? language.short : language.name}
        </button>
      ))}
    </div>
  );
}
