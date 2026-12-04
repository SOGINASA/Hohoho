import { Outlet } from 'react-router';
import { Illustration } from '@/shared/ui/illustration';

/** Вход и регистрация: иллюстрация A01 уходит за край, текст слева (раздел 9). На телефоне картинка сверху. */
export function AuthLayout() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative overflow-hidden lg:order-2 lg:h-dvh">
        <div className="overflow-hidden lg:h-full">
          <Illustration
            name="heroPortrait"
            eager
            className="h-[38dvh] object-cover object-[50%_75%] night:hidden lg:hidden"
          />
          <Illustration
            name="heroWide"
            eager
            className="hidden h-full object-cover lg:block night:lg:hidden"
          />
          {/* Ночью — ветка с гирляндой вместо стола (A13) */}
          <Illustration
            name="nightBranch"
            eager
            className="hidden h-[38dvh] object-cover object-top night:block lg:h-full"
          />
        </div>
      </div>
      <main className="pb-safe relative z-10 mx-auto -mt-8 flex w-full max-w-md flex-col justify-center rounded-t-[var(--radius-sheet)] bg-surface px-6 pt-7 pb-8 lg:mt-0 lg:rounded-none lg:bg-transparent lg:py-16">
        <p className="mb-6 font-display text-2xl font-semibold text-heading">Hohoho</p>
        <Outlet />
      </main>
    </div>
  );
}
