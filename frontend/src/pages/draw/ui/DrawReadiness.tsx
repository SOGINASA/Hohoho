import { useTranslation } from '@/shared/lib/i18n';
import type { Member } from '@/entities/group';
import { plural } from '@/shared/lib/plural';
import { Icon } from '@/shared/ui/icon';

/** Готовность к жеребьёвке: сколько людей, сколько заполнили вишлист. Имена тех, кто не заполнил, организатору видны — это не пары. */
export function DrawReadiness({ members }: { members: Member[] }) {
  const t = useTranslation();
  const filled = members.filter((member) => member.wishlistFilled);
  const empty = members.filter((member) => !member.wishlistFilled);
  const enough = members.length >= 3;

  return (
    <ul className="overflow-hidden rounded-[var(--radius-card)] bg-raised shadow-card">
      <li className="relative flex items-start gap-3 px-4 py-3 after:absolute after:right-0 after:bottom-0 after:left-[52px] after:h-px after:origin-bottom after:scale-y-50 after:bg-separator last:after:hidden">
        <Icon name={enough ? 'check' : 'alert'} className={enough ? 'text-success' : 'text-warning'} />
        <span>
          {t('В группе')} {plural(members.length, [t('участник'), t('участника'), t('участников')])}
          {!enough && t('. Нужно хотя бы трое, иначе все всё поймут')}
        </span>
      </li>
      <li className="relative flex items-start gap-3 px-4 py-3 after:absolute after:right-0 after:bottom-0 after:left-[52px] after:h-px after:origin-bottom after:scale-y-50 after:bg-separator last:after:hidden">
        <Icon
          name={empty.length ? 'clock' : 'check'}
          className={empty.length ? 'text-warning' : 'text-success'}
        />
        <span>
          {t('Вишлист заполнили')} {filled.length} {t('из')} {members.length}
          {empty.length > 0 && (
            <span className="block text-sm text-muted">
              {t('Ещё нет:')} {empty.map((member) => member.displayName).join(', ')}
              {t('. Тянуть можно и так — вишлист можно дописать потом.')}
            </span>
          )}
        </span>
      </li>
    </ul>
  );
}
