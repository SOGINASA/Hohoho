import { useTranslation } from '@/shared/lib/i18n';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/classnames';
import { paths } from '@/shared/routes';
import { Icon, type IconName } from '@/shared/ui/icon';
import type { AppNotification } from '../model/notification.types';
import { relativeTime } from '../model/relative-time';

const ICONS: Record<string, IconName> = {
  draw: 'hat',
  draw_failed: 'alert',
  message_from_santa: 'chat',
  message_from_recipient: 'chat',
  nudge: 'list',
  thanks: 'gift',
  exchange: 'calendar',
};

function target(item: AppNotification): string | null {
  if (!item.groupId) return null;
  // Пишет Санта — открыть диалог с Сантой; пишет получатель — диалог с тем, кому даришь
  if (item.kind === 'message_from_santa') return paths.chatWith(item.groupId, 'santa');
  if (item.kind === 'message_from_recipient') return paths.chatWith(item.groupId, 'recipient');
  return paths.group(item.groupId);
}

export function NotificationItem({ item, onOpen }: { item: AppNotification; onOpen?: () => void }) {
  const t = useTranslation();
  const to = target(item);
  const body = (
    <>
      <span
        aria-hidden
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-full',
          item.unread ? 'bg-accent-tint text-accent' : 'bg-fill text-muted',
        )}
      >
        <Icon name={ICONS[item.kind] ?? 'bell'} size={20} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn('text-[15px] leading-5', item.unread ? 'font-medium text-heading' : 'text-text')}>
          {t(item.text)}
        </span>
        <span className="text-[13px] text-muted">
          {item.groupName ? `${item.groupName} · ` : ''}
          {relativeTime(item.createdAt)}
        </span>
      </span>
      {item.unread && (
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-accent-fill" aria-label={t('новое')} />
      )}
    </>
  );
  const className = 'flex items-start gap-3 rounded-2xl px-3 py-3 text-left';
  return to ? (
    <Link to={to} onClick={onOpen} className={cn(className, 'transition-colors hover:bg-fill')}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
