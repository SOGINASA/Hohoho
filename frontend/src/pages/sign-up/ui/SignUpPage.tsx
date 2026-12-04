import { Link, useNavigate, useSearchParams } from 'react-router';
import { SignUpForm } from '@/features/sign-up';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths, safeNextPath } from '@/shared/routes';

export function SignUpPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get('next');
  useDocumentTitle(['Регистрация']);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] leading-[34px] lg:text-[36px] lg:leading-[44px]">
          Пара полей — и можно тянуть бумажки
        </h1>
        <p className="mt-3 text-muted">Нужны только имя, почта и пароль. Телефон и адрес не спрашиваем.</p>
      </div>
      <SignUpForm onSuccess={() => navigate(safeNextPath(next), { replace: true })} />
      <p className="text-muted">
        Уже есть аккаунт?{' '}
        <Link
          to={`${paths.signIn}${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-medium text-accent underline underline-offset-2"
        >
          Войти
        </Link>
      </p>
    </div>
  );
}
