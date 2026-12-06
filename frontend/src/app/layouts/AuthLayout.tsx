import { Outlet } from 'react-router';
import { Illustration } from '@/shared/ui/illustration';
import { Logo } from '@/shared/ui/logo';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { ThemeToggle } from '@/shared/ui/theme-switcher';

/** Вход и регистрация: иллюстрация A01 уходит за край, текст слева (раздел 9). На телефоне картинка сверху. */
export function AuthLayout() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative overflow-hidden lg:sticky lg:top-0 lg:order-2 lg:h-dvh">
        <div className="overflow-hidden lg:h-full">
          <Illustration
            name="heroPortrait"
            eager
            className="h-[30dvh] object-cover object-[50%_78%] night:hidden lg:hidden"
          />
          <Illustration
            name="heroWide"
            eager
            className="hidden h-full object-cover lg:block night:lg:hidden"
          />
          {/* Ночью — окно и ветка с игрушками вместо стола (A13) */}
          <Illustration
            name="nightPortrait"
            eager
            className="hidden h-[30dvh] object-cover object-[50%_15%] night:max-lg:block"
          />
          <Illustration name="nightWide" eager className="hidden h-full object-cover night:lg:block" />
        </div>
      </div>
      <main className="pb-safe relative z-10 mx-auto -mt-8 flex w-full max-w-md flex-col justify-center rounded-t-[var(--radius-sheet)] bg-surface px-6 pt-7 pb-8 lg:mt-0 lg:rounded-none lg:bg-transparent lg:py-16">
        <div className="mb-6 flex items-center justify-between gap-3">
          <Logo size={32} />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher compact />
          </div>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
