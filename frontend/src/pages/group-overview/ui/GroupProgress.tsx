import { useTranslation } from '@/shared/lib/i18n';
import { useGroupProgressQuery } from '@/entities/group';
import { formatTime } from '@/shared/lib/date';
import { Garland } from '@/shared/ui/garland';
import { Section } from '@/shared/ui/page';
import { Skeleton } from '@/shared/ui/skeleton';

/** Только счётчики и гирлянда: без имён, лампочки не привязаны к людям (ТЗ, п. 7; раздел 7, п. 23) */
export function GroupProgress({ groupId }: { groupId: string }) {
  const t = useTranslation();
  const progress = useGroupProgressQuery(groupId, true);
  if (progress.isPending) return <Skeleton className="h-28" />;
  if (progress.isError) return null;
  const { total, purchased, received, updatedAt } = progress.data;
  return (
    <Section title={t('Как идут дела')}>
      <div className="rounded-[var(--radius-card)] bg-raised p-4 shadow-card">
        <Garland total={total} lit={received} label={t('Получено {0} из {1} подарков', received, total)} />
        <p className="mt-3">
          {t('Куплено')} <b className="tabular">{purchased}</b> {t('из')} {total}
          {t(', получено')} <b className="tabular">{received}</b>.
        </p>
        <p className="mt-1 text-sm text-muted">
          {t('Кто кому дарит, не видишь даже ты. Обновляется раз в час, последний раз в')}{' '}
          {formatTime(updatedAt)} {t('— так по времени нельзя угадать пары.')}
        </p>
      </div>
    </Section>
  );
}
