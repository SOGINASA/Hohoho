import { useTranslation } from '@/shared/lib/i18n';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useSessionQuery } from '@/entities/session';
import { cn } from '@/shared/lib/classnames';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { useScrolled } from '@/shared/lib/scroll';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { Garland } from '@/shared/ui/garland';
import { Icon, type IconName } from '@/shared/ui/icon';
import { Illustration, mittenSpec } from '@/shared/ui/illustration';
import { Logo, LogoMark } from '@/shared/ui/logo';
import { LanguageSwitcher } from '@/shared/ui/language-switcher';
import { ThemeToggle } from '@/shared/ui/theme-switcher';
import { useReveal } from '../lib/use-reveal';
import { PhoneMock } from './PhoneMock';

/* ───────────── общие кусочки ───────────── */

function Reveal({
  children,
  className,
  as = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'li';
}) {
  const ref = useReveal<HTMLElement>();
  const Tag = as;
  return (
    <Tag ref={ref as never} className={cn('reveal', className)}>
      {children}
    </Tag>
  );
}

function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: ReactNode; text?: ReactNode }) {
  return (
    <div className="mx-auto mb-10 max-w-2xl text-center lg:mb-14">
      <p className="mb-2 text-[13px] font-semibold tracking-[0.08em] text-accent uppercase">{eyebrow}</p>
      <h2 className="text-[32px] leading-[38px] tracking-[-0.01em] lg:text-[44px] lg:leading-[52px]">
        {title}
      </h2>
      {text && <p className="mt-3 text-[17px] leading-[26px] text-muted">{text}</p>}
    </div>
  );
}

/* ───────────── шапка ───────────── */

function TopBar({ signedIn }: { signedIn: boolean }) {
  const t = useTranslation();
  const scrolled = useScrolled(8);
  return (
    <header
      className={cn(
        'pt-safe fixed inset-x-0 top-0 z-40 transition-[background-color,box-shadow] duration-300',
        scrolled ? 'glass [box-shadow:inset_0_-0.5px_0_var(--separator)]' : 'bg-transparent',
      )}
    >
      <div className="mx-auto flex min-h-14 max-w-6xl items-center gap-2 px-3 py-1 sm:gap-6 sm:px-6">
        <Link to="/" aria-label={t('Hohoho — на главную')}>
          <span className="sm:hidden">
            <Logo size={30} markOnly />
          </span>
          <span className="hidden sm:inline-flex">
            <Logo size={30} />
          </span>
        </Link>
        <nav
          aria-label={t('Разделы страницы')}
          className="hidden flex-1 gap-5 text-[15px] text-muted lg:flex"
        >
          <a href="#how" className="hover:text-text">
            {t('Как это работает')}
          </a>
          <a href="#privacy" className="hover:text-text">
            {t('Анонимность')}
          </a>
          <a href="#features" className="hover:text-text">
            {t('Возможности')}
          </a>
          <a href="#faq" className="hover:text-text">
            {t('Вопросы')}
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <ThemeToggle className="size-9" />
          <LanguageSwitcher compact />
          {signedIn ? (
            <ButtonLink to={paths.groups} size="sm">
              {t('Мои группы')}
            </ButtonLink>
          ) : (
            <>
              <ButtonLink to={paths.signIn} size="sm" variant="ghost">
                {t('Войти')}
              </ButtonLink>
              <ButtonLink to={paths.signUp} size="sm">
                {t('Начать')}
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/* ───────────── первый экран ───────────── */

function Hero({ signedIn }: { signedIn: boolean }) {
  const t = useTranslation();
  return (
    <section className="relative overflow-hidden pt-[calc(56px+env(safe-area-inset-top))]">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-10 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:gap-8 lg:pt-20 lg:pb-24">
        <div className="text-center lg:text-left">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-raised px-3 py-1.5 text-[13px] font-medium text-muted shadow-card">
            <span className="size-2 rounded-full bg-success" /> {t('Тайный Санта для своих')}
          </p>
          <h1 className="text-[44px] leading-[48px] tracking-[-0.02em] sm:text-[56px] sm:leading-[60px] lg:text-[68px] lg:leading-[72px]">
            {t('Тайный Санта без бумажек и спойлеров')}
          </h1>
          <p className="mx-auto mt-5 max-w-[34rem] text-[18px] leading-[28px] text-muted lg:mx-0">
            {t(
              'Создай группу и позови своих. В назначенный день каждый вытянет бумажку и узнает, кому дарит. И больше никто — даже организатор.',
            )}
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
            <ButtonLink to={signedIn ? paths.newGroup : paths.signUp} className="sm:min-w-52">
              {t('Создать группу')}
            </ButtonLink>
            <ButtonLink to={paths.join()} variant="secondary" className="sm:min-w-44">
              {t('У меня есть код')}
            </ButtonLink>
          </div>
          <p className="mt-4 text-[13px] text-muted">
            {t('Бесплатно · работает в браузере · без номера телефона')}
          </p>
        </div>
        <div className="relative">
          <div className="absolute inset-x-0 top-10 bottom-10 -z-10 overflow-hidden rounded-[40px] opacity-90 lg:-right-24 lg:left-10">
            <Illustration name="heroWide" eager className="h-full object-cover" />
          </div>
          <PhoneMock className="py-6 motion-safe:animate-[rise_700ms_var(--ease-out)_both]" />
        </div>
      </div>
    </section>
  );
}

/* ───────────── как это работает ───────────── */

const steps: { title: string; text: string; visual: ReactNode }[] = [
  {
    title: 'Создай группу',
    text: 'Название, бюджет и две даты: когда тянем бумажки и когда дарим. Ты тоже участвуешь.',
    visual: <Illustration name="beforeDraw" className="w-32" />,
  },
  {
    title: 'Позови своих',
    text: 'Отправь ссылку в чат или продиктуй код из шести букв. Регистрация — почта и пароль.',
    visual: (
      <span className="rounded-[14px] bg-surface px-4 py-3 font-display text-[30px] font-semibold tracking-[0.2em] text-heading shadow-card tabular">
        K7MQX4
      </span>
    ),
  },
  {
    title: 'Тяни бумажки',
    text: 'В назначенный день — или раньше, по кнопке. Пары и семьи можно развести, чтобы не дарили друг другу.',
    visual: <Illustration name="hat" className="w-32" />,
  },
  {
    title: 'Вскрой конверт и дари',
    text: 'Внутри имя и вишлист. Непонятно, что дарить, — спроси в анонимном чате.',
    visual: <Illustration name="seal" className="w-24" />,
  },
];

function HowItWorks() {
  const t = useTranslation();
  return (
    <section id="how" className="scroll-mt-20 py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionTitle eyebrow={t('Как это работает')} title={t('Четыре шага до вручения')} />
      </div>
      {/* На телефоне — карусель с привязкой, как в App Store; на десктопе — четыре колонки */}
      <ol className="mx-auto flex max-w-6xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none] sm:px-6 lg:grid lg:grid-cols-4 lg:gap-5 lg:overflow-visible">
        {steps.map((step, index) => (
          <Reveal
            as="li"
            key={t(step.title)}
            className="flex w-[78%] shrink-0 snap-start flex-col rounded-[28px] bg-raised p-6 shadow-card sm:w-[46%] lg:w-auto"
          >
            <div className="mb-6 grid h-36 place-items-center">{step.visual}</div>
            <p className="text-[13px] font-semibold text-accent tabular">
              {t('Шаг')} {index + 1}
            </p>
            <h3 className="mt-1 text-[22px] leading-7">{t(step.title)}</h3>
            <p className="mt-2 text-[15px] leading-[22px] text-muted">{t(step.text)}</p>
          </Reveal>
        ))}
      </ol>
    </section>
  );
}

/* ───────────── кто что видит ───────────── */

type Cell = true | false | string;
// На узком экране — короткие подписи, чтобы четыре колонки не налезали друг на друга
const columns: { full: string; short: string }[] = [
  { full: 'Ты', short: 'Ты' },
  { full: 'Твой Санта', short: 'Санта' },
  { full: 'Организатор', short: 'Орг.' },
  { full: 'Остальные', short: 'Другие' },
];
const rows: { label: string; cells: Cell[] }[] = [
  { label: 'Кому ты даришь', cells: [true, false, false, false] },
  { label: 'Кто дарит тебе', cells: [false, 'он сам', false, false] },
  { label: 'Твой вишлист', cells: [true, true, false, false] },
  { label: 'Переписка с Сантой', cells: ['без имени', true, false, false] },
  { label: 'Купили и вручили', cells: ['своё', false, 'только числа', false] },
];

function CellMark({ value }: { value: Cell }) {
  const t = useTranslation();
  if (value === true)
    return (
      <span className="mx-auto grid size-7 place-items-center rounded-full bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success">
        <Icon name="check" size={16} label={t('видит')} />
      </span>
    );
  if (value === false)
    return (
      <span className="mx-auto block h-0.5 w-3 rounded-full bg-muted/40">
        <span className="sr-only">{t('не видит')}</span>
      </span>
    );
  return <span className="text-[13px] leading-4 font-medium text-text">{t(value)}</span>;
}

function WhoSeesWhat() {
  const t = useTranslation();
  return (
    <section id="privacy" className="scroll-mt-20 bg-raised py-20 lg:py-28">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <SectionTitle
          eyebrow={t('Анонимность')}
          title={t('Кто что видит')}
          text={t(
            'Пары знает только сервер. Организатор запускает жеребьёвку, но видит ровно то же, что и все: своего получателя.',
          )}
        />
        <Reveal className="overflow-hidden rounded-[28px] bg-surface shadow-card">
          <table className="w-full table-fixed border-collapse text-center">
            <caption className="sr-only">{t('Кто какие данные видит в группе')}</caption>
            <thead>
              <tr className="text-[12px] font-semibold text-muted sm:text-[13px]">
                <th scope="col" className="w-[32%] px-4 py-4 text-left font-semibold sm:w-[30%]">
                  <span className="sr-only">{t('Что')}</span>
                </th>
                {columns.map((column) => (
                  <th key={t(column.full)} scope="col" className="px-1 py-4 font-semibold">
                    <span className="sm:hidden" aria-hidden>
                      {t(column.short)}
                    </span>
                    <span className="max-sm:sr-only">{t(column.full)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={t(row.label)} className="border-t-[0.5px] border-separator">
                  <th
                    scope="row"
                    className="px-4 py-4 text-left text-[14px] leading-5 font-medium sm:text-[16px]"
                  >
                    {t(row.label)}
                  </th>
                  {row.cells.map((cell, index) => (
                    <td key={index} className="px-1 py-4 align-middle">
                      <CellMark value={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
        <ul className="mx-auto mt-8 grid max-w-4xl gap-3 text-[15px] leading-[22px] text-muted sm:grid-cols-3">
          {[
            ['eyeOff', t('В заголовке вкладки и в уведомлениях нет имени получателя')],
            ['clock', t('Время сообщений Санты округлено до 5 минут — по нему не вычислить')],
            ['mitten', t('Санта в чате — варежка без имени, без «был в сети»')],
          ].map(([icon, text]) => (
            <li key={text} className="flex gap-3 rounded-[20px] bg-surface p-4">
              <Icon name={icon as IconName} size={22} className="shrink-0 text-accent" />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────── возможности ───────────── */

function Tile({
  title,
  text,
  children,
  className,
  tone = 'raised',
}: {
  title: string;
  text: string;
  children?: ReactNode;
  className?: string;
  tone?: 'raised' | 'pine' | 'night';
}) {
  return (
    <Reveal
      className={cn(
        'flex flex-col overflow-hidden rounded-[28px] p-6 shadow-card lg:p-7',
        tone === 'raised' && 'bg-raised',
        tone === 'pine' && 'bg-pine text-paper [&_h3]:text-paper',
        tone === 'night' && 'bg-[#0f231a] text-[#f4efe4] [&_h3]:text-[#f4efe4]',
        className,
      )}
    >
      <h3 className="text-[24px] leading-[30px]">{title}</h3>
      <p
        className={cn(
          'mt-2 max-w-md text-[15px] leading-[22px]',
          tone === 'raised' ? 'text-muted' : 'opacity-80',
        )}
      >
        {text}
      </p>
      {children && <div className="mt-6 flex flex-1 items-end">{children}</div>}
    </Reveal>
  );
}

function Features() {
  const t = useTranslation();
  return (
    <section id="features" className="scroll-mt-20 py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionTitle eyebrow={t('Возможности')} title={t('Всё, что нужно для обмена — и ничего лишнего')} />
        <div className="grid gap-4 md:grid-cols-6">
          <Tile
            className="md:col-span-4"
            title={t('Вишлист, который читают')}
            text={t(
              'Желания со ссылками, «что не дарить» красным карандашом и размеры одежды. У каждой группы свой список.',
            )}
          >
            <div className="w-full rounded-[18px] bg-surface p-4 text-[14px]">
              <p className="font-medium">{t('1. Скетчбук A5, плотная бумага')}</p>
              <p className="mt-1 font-medium">{t('2. Чай улун, не пакетики')}</p>
              <p className="mt-3">
                <span className="text-danger">{t('Не дарить:')}</span>{' '}
                <span className="strike-pencil text-text">{t('свечи')}</span>,{' '}
                <span className="strike-pencil text-text">{t('носки с оленями')}</span>
              </p>
            </div>
          </Tile>
          <Tile
            className="md:col-span-2"
            tone="pine"
            title={t('Анонимный чат')}
            text={t(
              'Спроси размер или любимый чай. Санта — варежка, его имени нет ни в одном ответе сервера.',
            )}
          >
            <div className="-mx-3 flex w-[calc(100%+24px)] justify-between">
              {[1, 2, 3].map((n) => (
                <Illustration
                  key={n}
                  spec={mittenSpec(n)}
                  className="-my-4 w-[36%] drop-shadow-[0_6px_10px_rgb(0_0_0/0.25)]"
                />
              ))}
            </div>
          </Tile>
          <Tile
            className="md:col-span-2"
            tone="night"
            title={t('Гирлянда группы')}
            text={t('Организатор видит, сколько подарков уже вручили. Лампочка — подарок, но не человек.')}
          >
            <Garland total={8} lit={5} label={t('Вручено 5 подарков из 8')} className="[&_svg]:h-20" />
          </Tile>
          <Tile
            className="md:col-span-2"
            title={t('Исключения')}
            text={t(
              'Пары и семьи можно развести. Если так жеребьёвка не сходится, Hohoho скажет, кто мешает.',
            )}
          >
            <div className="flex flex-wrap gap-2 text-[14px]">
              <span className="rounded-full bg-accent-tint px-3 py-1.5 font-medium text-accent">
                {t('Айгерим + Боря')}
              </span>
              <span className="rounded-full bg-fill px-3 py-1.5">{t('не дарят друг другу')}</span>
            </div>
          </Tile>
          <Tile
            className="md:col-span-2"
            title={t('Напоминания')}
            text={t(
              'На почту или в Telegram: жеребьёвка прошла, новое сообщение, три дня до вручения. Ночью тихо.',
            )}
          >
            <div className="flex items-center gap-3 rounded-[18px] bg-surface p-3 text-[13px]">
              <LogoMark size={36} className="rounded-[10px]" />
              <span>
                <b className="block font-semibold">Hohoho</b>
                <span className="text-muted">{t('Бумажки вытянуты. Открой конверт')}</span>
              </span>
            </div>
          </Tile>
        </div>
      </div>
    </section>
  );
}

/* ───────────── где работает ───────────── */

const platforms: { name: string; note: string; ready: boolean; icon: IconName }[] = [
  { name: 'Браузер', note: 'Телефон и компьютер, без установки', ready: true, icon: 'link' },
  { name: 'Telegram', note: 'Мини-приложение прямо в чате группы', ready: false, icon: 'send' },
  { name: 'iPhone', note: 'Отдельное приложение', ready: false, icon: 'bell' },
  { name: 'Android', note: 'Отдельное приложение', ready: false, icon: 'bell' },
];

function Platforms() {
  const t = useTranslation();
  return (
    <section className="pb-20 lg:pb-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <SectionTitle eyebrow={t('Где работает')} title={t('Открывается там, где вы уже переписываетесь')} />
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {platforms.map((platform) => (
            <Reveal as="li" key={t(platform.name)} className="rounded-[24px] bg-raised p-5 shadow-card">
              <span
                className={cn(
                  'inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold',
                  platform.ready
                    ? 'bg-[color-mix(in_srgb,var(--success)_14%,transparent)] text-success'
                    : 'bg-fill text-muted',
                )}
              >
                {platform.ready ? t('Уже работает') : t('В планах')}
              </span>
              <p className="mt-4 font-display text-[22px] font-semibold text-heading">{t(platform.name)}</p>
              <p className="mt-1 text-[14px] leading-5 text-muted">{t(platform.note)}</p>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ───────────── вопросы ───────────── */

const faq: { q: string; a: string }[] = [
  {
    q: 'Организатор узнает, кто кому дарит?',
    a: 'Нет. Он запускает жеребьёвку, но видит только своего получателя — как все. В прогрессе группы у него только числа: сколько подарков купили и сколько вручили.',
  },
  {
    q: 'А если кто-то не заполнит вишлист?',
    a: 'Тянуть можно и так: вишлист дописывается в любой момент. Организатор может напомнить, а Санта — спросить в анонимном чате.',
  },
  {
    q: 'Пара не хочет дарить друг другу. Можно?',
    a: 'Да, отметь их в исключениях — жеребьёвка их разведёт. Можно связать и семью из нескольких человек.',
  },
  {
    q: 'Можно переиграть жеребьёвку?',
    a: 'Нет. После неё каждый уже видел свою бумажку, и переигровка выдала бы пары. Поэтому перед запуском Hohoho спрашивает ещё раз.',
  },
  {
    q: 'Что будет, если кто-то удалит аккаунт?',
    a: 'До жеребьёвки он просто выйдет из группы. После — его Санта и получатель увидят «Удалённый участник»: пары не пересобираются, чтобы никто не узнал лишнего.',
  },
  {
    q: 'Какие данные вы храните?',
    a: 'Имя, почту и аватар. Телефон и адрес не спрашиваем.',
  },
];

function Faq() {
  const t = useTranslation();
  return (
    <section id="faq" className="scroll-mt-20 pb-20 lg:pb-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <SectionTitle eyebrow={t('Вопросы')} title={t('Коротко о важном')} />
        <div className="overflow-hidden rounded-[28px] bg-raised shadow-card">
          {faq.map((item) => (
            <details
              key={t(item.q)}
              className="group border-b-[0.5px] border-separator last:border-b-0 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="press flex cursor-pointer list-none items-center gap-4 px-5 py-4 text-[17px] font-medium">
                <span className="flex-1">{t(item.q)}</span>
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fill text-muted transition-transform duration-300 ease-[var(--ease-spring)] group-open:rotate-45">
                  <Icon name="plus" size={16} />
                </span>
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-[23px] text-muted">{t(item.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────── финал ───────────── */

function FinalCta({ signedIn }: { signedIn: boolean }) {
  const t = useTranslation();
  return (
    <section className="px-4 pb-6 sm:px-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[36px] bg-[#0f231a] text-[#f4efe4]">
        <Illustration
          name="nightPortrait"
          className="absolute inset-0 h-full object-cover object-top opacity-90 sm:hidden"
        />
        <Illustration
          name="nightWide"
          className="absolute inset-0 hidden h-full object-cover object-[100%_0%] opacity-90 sm:block"
        />
        <div className="absolute inset-0 bg-[linear-gradient(0deg,#0f231a_20%,rgb(15_35_26/0.4)_70%,transparent)]" />
        <div className="relative px-6 pt-48 pb-12 text-center sm:pt-56 lg:pt-64 lg:pb-16">
          <h2 className="text-[34px] leading-10 text-[#f4efe4] lg:text-[48px] lg:leading-[56px]">
            {t('Шапка уже ждёт бумажки')}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[17px] leading-[26px] text-[#a9c2b2]">
            {t('Группа собирается за пару минут. Остальное Hohoho сделает сам — и никому не проболтается.')}
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            <ButtonLink
              to={signedIn ? paths.newGroup : paths.signUp}
              className="bg-[#d13a48]! text-white! sm:min-w-52"
            >
              {t('Создать группу')}
            </ButtonLink>
            <ButtonLink
              to={paths.join()}
              variant="secondary"
              className="bg-white/12! text-[#f4efe4]! hover:bg-white/20! sm:min-w-44"
            >
              {t('У меня есть код')}
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const t = useTranslation();
  return (
    <footer className="pb-safe mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-[13px] text-muted sm:flex-row sm:px-6">
      <p>
        <Logo size={22} className="mr-1.5 align-middle" /> {t('— Тайный Санта для своих')}
      </p>
      <nav aria-label={t('Ссылки внизу')} className="flex gap-5">
        <Link to={paths.signIn} className="hover:text-text">
          {t('Войти')}
        </Link>
        <Link to={paths.join()} className="hover:text-text">
          {t('Вступить по коду')}
        </Link>
        <a href="#faq" className="hover:text-text">
          {t('Вопросы')}
        </a>
      </nav>
    </footer>
  );
}

/* ───────────── страница ───────────── */

export function LandingPage() {
  const t = useTranslation();
  const session = useSessionQuery();
  const signedIn = Boolean(session.data);
  useDocumentTitle([t('Тайный Санта без бумажек и спойлеров')]);

  return (
    <div className="min-h-dvh">
      <a
        href="#how"
        className="sr-only z-50 rounded-full bg-accent-fill px-4 py-2 text-on-accent focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        {t('К содержанию')}
      </a>
      <TopBar signedIn={signedIn} />
      <main>
        <Hero signedIn={signedIn} />
        <HowItWorks />
        <WhoSeesWhat />
        <Features />
        <Platforms />
        <Faq />
        <FinalCta signedIn={signedIn} />
      </main>
      <Footer />
    </div>
  );
}
