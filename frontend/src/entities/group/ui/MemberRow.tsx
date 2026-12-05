import { useTranslation } from '@/shared/lib/i18n';
import type { ReactNode } from 'react';
import { Icon } from '@/shared/ui/icon';
import type { Member } from '../model/membership.types';

/** Аватар и действие приходят слотами: сущность не тянет UI соседних сущностей */
export function MemberRow({
  member,
  avatar,
  action,
}: {
  member: Member;
  avatar: ReactNode;
  action?: ReactNode;
}) {
  const t = useTranslation();
  return (
    <li className="flex min-h-16 items-center gap-3 border-b-[0.5px] border-separator py-2 last:border-b-0">
      {avatar}
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium" title={member.displayName}>
          {member.displayName}
          {member.isMe && <span className="ml-1.5 text-sm font-normal text-muted">{t('это ты')}</span>}
        </span>
        <span className="flex items-center gap-1 text-sm text-muted">
          {member.role === 'organizer' && <span>{t('организатор ·')}</span>}
          {member.wishlistFilled ? (
            <span className="inline-flex items-center gap-1 text-success">
              <Icon name="check" size={16} /> {t('вишлист заполнен')}
            </span>
          ) : (
            <span className="text-warning">{t('вишлист пустой')}</span>
          )}
        </span>
      </div>
      {action}
    </li>
  );
}
