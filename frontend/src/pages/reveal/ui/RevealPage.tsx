import { useTranslation } from '@/shared/lib/i18n';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router';
import { useGroupQuery } from '@/entities/group';
import { orderAsChain, useRevealQuery } from '@/entities/reveal';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { plural } from '@/shared/lib/plural';
import { paths } from '@/shared/routes';
import { Button, ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { RevealNote } from './RevealNote';

const STEP_MS = 1100;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** День вручения: бумажки разворачиваются по очереди, цепочкой «кто → кому» */
export function RevealPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  const revealed = group?.reveal.revealed ?? false;
  const reveal = useRevealQuery(groupId, revealed);
  useDocumentTitle([t('Кто кому дарил'), group?.name]);

  const pairs = reveal.data ? orderAsChain(reveal.data) : [];
  const [shown, setShown] = useState(0);
  const [allAtOnce, setAllAtOnce] = useState(prefersReducedMotion);
  const [opened, setOpened] = useState<Set<string>>(() => new Set());
  const total = pairs.length;

  useEffect(() => {
    if (allAtOnce || !total || shown >= total) return;
    const timer = setTimeout(() => setShown((value) => value + 1), shown === 0 ? 500 : STEP_MS);
    return () => clearTimeout(timer);
  }, [allAtOnce, shown, total]);

  if (!group) return null;

  if (!revealed) {
    return (
      <PageContainer>
        <PageHeader title={t('Кто кому дарил')} />
        <EmptyState
          illustration="beforeDraw"
          title={t('Пары пока секрет')}
          action={<ButtonLink to={paths.group(groupId)}>{t('К группе')}</ButtonLink>}
        >
          {group.reveal.available
            ? t('Организатор раскроет пары, когда все обменяются подарками.')
            : t('Пары можно раскрыть в день вручения, не раньше.')}
        </EmptyState>
      </PageContainer>
    );
  }

  const isOpen = (index: number) => allAtOnce || index < shown || opened.has(pairs[index]!.giver.userId);
  const openCount = pairs.filter((_, index) => isOpen(index)).length;

  return (
    <PageContainer>
      <PageHeader
        title={t('Кто кому дарил')}
        description={`${group.name} · ${plural(total, [t('пара'), t('пары'), t('пар')])}`}
      />
      {reveal.isPending && <SkeletonList rows={3} />}
      {reveal.isError && <ErrorState error={reveal.error} onRetry={() => void reveal.refetch()} />}
      {total > 0 && (
        <div className="flex flex-col gap-6">
          <p aria-live="polite" className="sr-only">
            {t('Раскрыто')} {openCount} {t('из')} {total}
          </p>
          <ol className="flex flex-col gap-5">
            {pairs.map((pair, index) => (
              <RevealNote
                key={pair.giver.userId}
                pair={pair}
                index={index}
                open={isOpen(index)}
                onOpen={() => setOpened((current) => new Set(current).add(pair.giver.userId))}
              />
            ))}
          </ol>
          {openCount < total && (
            <Button variant="secondary" className="self-center" onClick={() => setAllAtOnce(true)}>
              {t('Показать всех сразу')}
            </Button>
          )}
        </div>
      )}
    </PageContainer>
  );
}
