import { useTranslation } from '@/shared/lib/i18n';
import { getErrorMessage } from '@/shared/api';
import { env } from '@/shared/config';
import { Avatar } from '@/shared/ui/avatar';
import { List, ListItem } from '@/shared/ui/list';
import { Spinner } from '@/shared/ui/spinner';
import { DEMO_PASSWORD, demoAccounts } from '../model/demo-accounts';
import { useSignIn } from '../model/use-sign-in';

const MOCK_DB_KEY = 'hohoho.mock-db';

/** Вход в демо-аккаунт одним нажатием: на показе не нужно вводить почту и пароль */
export function DemoAccounts({ onSuccess }: { onSuccess: () => void }) {
  const t = useTranslation();
  const signIn = useSignIn();
  const pendingEmail = signIn.isPending ? signIn.variables?.email : null;

  const footer = (
    <>
      {t('Пароль у всех')} <b className="font-semibold">{DEMO_PASSWORD}</b>.
      {env.useMocks && (
        <>
          {' '}
          <button
            type="button"
            className="font-medium text-accent underline underline-offset-2"
            onClick={() => {
              // Данные мок-сервера живут в localStorage: сброс и перезагрузка возвращают демо к началу
              localStorage.removeItem(MOCK_DB_KEY);
              window.location.reload();
            }}
          >
            {t('Сбросить демо-данные')}
          </button>
        </>
      )}
    </>
  );

  return (
    <section aria-labelledby="demo-accounts" className="flex flex-col gap-2">
      <List
        header={<span id="demo-accounts">{t('Демо-аккаунты — вход в одно касание')}</span>}
        footer={footer}
      >
        {demoAccounts.map((account) => (
          <ListItem
            key={account.email}
            ariaLabel={t('Войти как {0}', account.name)}
            leading={<Avatar name={account.name} ornament={account.ornament} size="sm" />}
            title={
              <>
                {account.name} <span className="text-[15px] text-muted">· {t(account.role)}</span>
              </>
            }
            subtitle={t(account.hint)}
            trailing={
              pendingEmail === account.email ? (
                <Spinner label={t('Вхожу')} />
              ) : (
                <span className="shrink-0 text-[15px] font-medium text-accent">{t('Войти')}</span>
              )
            }
            onClick={() => {
              if (signIn.isPending) return;
              signIn.mutate({ email: account.email, password: DEMO_PASSWORD }, { onSuccess });
            }}
          />
        ))}
      </List>
      {signIn.isError && (
        <p role="alert" className="px-4 text-[15px] text-danger">
          {getErrorMessage(signIn.error, t('Демо-вход не сработал'))}
        </p>
      )}
    </section>
  );
}
