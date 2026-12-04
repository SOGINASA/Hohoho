import { Link, useNavigate, useSearchParams } from 'react-router';
import { formatInviteCode, useInvitationQuery } from '@/entities/group';
import { SignInForm } from '@/features/sign-in';
import { env } from '@/shared/config';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { formatBudget } from '@/shared/lib/money';
import { paths, safeNextPath } from '@/shared/routes';

/** Если пришли по ссылке-приглашению — сверху «Тебя зовут в …» */
export function InvitationBanner({ next }: { next: string | null }) {
  const code = next?.match(/^\/join\/([A-Za-z0-9-]{6,7})/)?.[1];
  const invitation = useInvitationQuery(code);
  if (!code || !invitation.data) return null;
  return (
    <div className="mb-6 rounded-[18px] bg-fill p-4">
      <p className="caps text-muted">тебя зовут в группу · {formatInviteCode(code.replace('-', ''))}</p>
      <p className="mt-1 font-display text-xl font-semibold text-heading">{invitation.data.groupName}</p>
      <p className="text-sm text-muted">
        {invitation.data.organizerName} · {formatBudget(invitation.data.budget)}
      </p>
    </div>
  );
}

export function SignInPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get('next');
  useDocumentTitle(['Вход']);

  return (
    <div className="flex flex-col gap-6">
      <InvitationBanner next={next} />
      <div>
        <h1 className="text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px]">
          Тайный Санта без бумажек и спойлеров
        </h1>
        <p className="mt-3 text-muted">
          Создай группу, позови своих. В назначенный день каждый узнает, кому дарит, и больше никто.
        </p>
      </div>
      <SignInForm onSuccess={() => navigate(safeNextPath(next), { replace: true })} />
      <p className="text-muted">
        Впервые тут?{' '}
        <Link
          to={`${paths.signUp}${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-medium text-accent underline underline-offset-2"
        >
          Зарегистрироваться
        </Link>
      </p>
      {env.useMocks && (
        <p className="rounded-[var(--radius-paper)] bg-raised p-3 text-sm text-muted">
          Демо без сервера: aigerim@demo.kz, boris@demo.kz, vika@demo.kz, gosha@demo.kz — пароль demo1234.
          Айгерим — организатор группы «Офис, 3 этаж».
        </p>
      )}
    </div>
  );
}
