import { useTranslation } from '@/shared/lib/i18n';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { formatInviteCode, useInvitationQuery } from '@/entities/group';
import { DemoAccounts, SignInForm } from '@/features/sign-in';
import { featureFlags } from '@/shared/config';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { formatBudget } from '@/shared/lib/money';
import { paths, safeNextPath } from '@/shared/routes';

/** Если пришли по ссылке-приглашению — сверху «Тебя зовут в …» */
export function InvitationBanner({ next }: { next: string | null }) {
  const t = useTranslation();
  const code = next?.match(/^\/join\/([A-Za-z0-9-]{6,7})/)?.[1];
  const invitation = useInvitationQuery(code);
  if (!code || !invitation.data) return null;
  return (
    <div className="mb-6 rounded-[18px] bg-fill p-4">
      <p className="caps text-muted">
        {t('тебя зовут в группу ·')} {formatInviteCode(code.replace('-', ''))}
      </p>
      <p className="mt-1 font-display text-xl font-semibold text-heading">{invitation.data.groupName}</p>
      <p className="text-sm text-muted">
        {invitation.data.organizerName} · {formatBudget(invitation.data.budget)}
      </p>
    </div>
  );
}

export function SignInPage() {
  const t = useTranslation();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get('next');
  useDocumentTitle([t('Вход')]);
  const done = () => navigate(safeNextPath(next), { replace: true });

  return (
    <div className="flex flex-col gap-6">
      <InvitationBanner next={next} />
      <div>
        <h1 className="text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px]">
          {t('Тайный Санта без бумажек и спойлеров')}
        </h1>
        <p className="mt-3 text-muted">
          {t('Создай группу, позови своих. В назначенный день каждый узнает, кому дарит, и больше никто.')}
        </p>
      </div>
      <SignInForm onSuccess={done} />
      <p className="text-muted">
        {t('Впервые тут?')}{' '}
        <Link
          to={`${paths.signUp}${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-medium text-accent underline underline-offset-2"
        >
          {t('Зарегистрироваться')}
        </Link>
      </p>
      {featureFlags.demoAccounts && (
        <div className="mt-2 border-t-[0.5px] border-separator pt-6">
          <DemoAccounts onSuccess={done} />
        </div>
      )}
    </div>
  );
}
