import { cn } from '@/shared/lib/classnames';
import { useTranslation } from '@/shared/lib/i18n';
import { useThemeStore, type ThemeMode } from '@/shared/lib/theme';
import { Icon, type IconName } from '@/shared/ui/icon';

/** Полный выбор: светлая, тёмная или как в системе. Для профиля и боковой панели. */
export function ThemeSwitcher() {
  const t = useTranslation();
  const mode = useThemeStore((state) => state.mode);
  const setMode = useThemeStore((state) => state.setMode);
  const options: { mode: ThemeMode; label: string; icon: IconName }[] = [
    { mode: 'light', label: t('Светлая'), icon: 'sun' },
    { mode: 'night', label: t('Тёмная'), icon: 'moon' },
    { mode: 'system', label: t('Авто'), icon: 'auto' },
  ];

  return (
    <div
      role="group"
      aria-label={t('Тема оформления')}
      className="inline-flex shrink-0 rounded-full bg-fill p-1"
    >
      {options.map((option) => (
        <button
          key={option.mode}
          type="button"
          aria-pressed={mode === option.mode}
          title={option.mode === 'system' ? t('Как в системе') : undefined}
          onClick={() => setMode(option.mode)}
          className={cn(
            'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
            mode === option.mode
              ? 'bg-raised font-semibold text-heading shadow-paper'
              : 'text-muted hover:text-text',
          )}
        >
          <Icon name={option.icon} size={16} />
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Одна кнопка для шапок: переключает между светлой и тёмной */
export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslation();
  const resolved = useThemeStore((state) => state.resolved);
  const setMode = useThemeStore((state) => state.setMode);
  const toNight = resolved === 'light';

  return (
    <button
      type="button"
      onClick={() => setMode(toNight ? 'night' : 'light')}
      aria-label={toNight ? t('Включить тёмную тему') : t('Включить светлую тему')}
      title={toNight ? t('Включить тёмную тему') : t('Включить светлую тему')}
      className={cn(
        'grid size-11 shrink-0 place-items-center rounded-full bg-fill text-text transition-[transform,background-color] duration-150 hover:bg-fill-strong active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
    >
      <Icon name={toNight ? 'moon' : 'sun'} size={20} />
    </button>
  );
}
