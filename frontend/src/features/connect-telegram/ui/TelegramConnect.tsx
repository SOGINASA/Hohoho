import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { List, ListItem } from '@/shared/ui/list';
import { Spinner } from '@/shared/ui/spinner';
import { toast } from '@/shared/ui/toast';
import { useConnectTelegram } from '../model/use-connect-telegram';

/** Строка «Telegram» в профиле: подключить, дождаться бота, отключить */
export function TelegramConnect({ connected }: { connected: boolean }) {
  const { link, waiting, create, disconnect } = useConnectTelegram(connected);

  if (connected) {
    return (
      <List header="Telegram" footer="Бот пишет только о событиях: без имён и текста сообщений.">
        <ListItem
          icon="send"
          tint="night"
          title="Подключён"
          trailing={
            <Button
              variant="ghost"
              size="sm"
              loading={disconnect.isPending}
              onClick={() =>
                disconnect.mutate(undefined, {
                  onSuccess: () => toast('Telegram отключён, напоминания придут на почту'),
                  onError: (error) => toast(getErrorMessage(error), 'danger'),
                })
              }
            >
              Отключить
            </Button>
          }
        />
      </List>
    );
  }

  if (waiting && link) {
    return (
      <List
        header="Telegram"
        footer="Открой бота и нажми «Start». Ссылка работает 10 минут, вернись сюда — мы сами увидим подключение."
      >
        <ListItem
          icon="send"
          tint="night"
          title="Ждём бота…"
          subtitle="Нажми «Start» в Telegram"
          trailing={<Spinner label="Проверяю подключение" />}
        />
        <div className="px-4 py-3">
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 font-semibold text-on-accent"
          >
            <Icon name="send" size={18} /> Открыть бота
          </a>
        </div>
      </List>
    );
  }

  return (
    <List header="Telegram" footer="Напоминания и новые сообщения придут от бота, а не на почту.">
      <ListItem
        icon="send"
        tint="night"
        title="Подключить Telegram"
        subtitle={create.isPending ? 'Готовлю ссылку…' : 'Пара секунд: открыть бота и нажать «Start»'}
        onClick={() =>
          create.mutate(undefined, { onError: (error) => toast(getErrorMessage(error), 'danger') })
        }
      />
    </List>
  );
}
