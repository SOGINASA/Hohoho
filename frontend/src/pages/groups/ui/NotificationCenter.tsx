import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { NotificationItem, useMarkNotificationsRead, useNotificationsQuery } from '@/entities/notification';
import { PushToggle } from '@/features/push-notifications';
import { plural } from '@/shared/lib/plural';
import { Dialog } from '@/shared/ui/dialog';
import { ErrorState } from '@/shared/ui/error-state';
import { Icon } from '@/shared/ui/icon';
import { SkeletonList } from '@/shared/ui/skeleton';

/** Колокольчик на главной: счётчик новых и шторка со всеми событиями по группам */
export function NotificationCenter() {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const feed = useNotificationsQuery();
  const markRead = useMarkNotificationsRead();
  const unread = feed.data?.unreadCount ?? 0;

  const close = () => {
    setOpen(false);
    if (unread) markRead.mutate();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={
          unread ? t('Уведомления: {0}', plural(unread, ['новое', 'новых', 'новых'])) : t('Уведомления')
        }
        aria-haspopup="dialog"
        className="relative grid size-9 shrink-0 place-items-center rounded-full bg-fill text-text transition-colors hover:bg-fill-strong active:scale-95"
      >
        <Icon name="bell" size={20} />
        {unread > 0 && (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-accent-fill px-1 text-[11px] leading-none font-semibold text-on-accent tabular ring-2 ring-surface"
          >
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      <Dialog
        open={open}
        onClose={close}
        title={t('Уведомления')}
        description={unread ? plural(unread, [t('новое'), t('новых'), t('новых')]) : t('Всё прочитано')}
      >
        <div className="flex flex-col gap-3">
          <PushToggle />
          {feed.isPending && <SkeletonList rows={3} />}
          {feed.isError && <ErrorState error={feed.error} onRetry={() => void feed.refetch()} />}
          {feed.data &&
            (feed.data.items.length ? (
              <ul className="-mx-3 flex flex-col">
                {feed.data.items.map((item) => (
                  <li key={item.id}>
                    <NotificationItem item={item} onOpen={close} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-muted">
                {t('Пока тихо. Здесь появятся жеребьёвка, сообщения в чате и спасибо за подарки.')}
              </p>
            ))}
        </div>
      </Dialog>
    </>
  );
}
