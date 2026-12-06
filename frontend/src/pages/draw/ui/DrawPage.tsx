import { useTranslation } from '@/shared/lib/i18n';
import { useNavigate, useParams } from 'react-router';
import { useDrawExclusionsQuery, useGroupMembersQuery, useGroupQuery } from '@/entities/group';
import { DrawExclusionsEditor } from '@/features/configure-draw-exclusions';
import { RunDrawDialog } from '@/features/run-draw';
import { formatDateHuman } from '@/shared/lib/date';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Illustration } from '@/shared/ui/illustration';
import { PageContainer, PageHeader, Section } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { DrawReadiness } from './DrawReadiness';

export function DrawPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const navigate = useNavigate();
  const { data: group } = useGroupQuery(groupId);
  const organizer = Boolean(group?.isOrganizer);
  const members = useGroupMembersQuery(groupId);
  const exclusions = useDrawExclusionsQuery(groupId, organizer && group?.phase === 'gathering');
  useDocumentTitle([t('Жеребьёвка'), group?.name]);
  if (!group) return null;

  if (group.phase !== 'gathering') {
    return (
      <PageContainer>
        <EmptyState
          illustration="hat"
          title={t('Бумажки вытянуты')}
          action={<ButtonLink to={paths.recipient(groupId)}>{t('Кому я дарю')}</ButtonLink>}
        >
          {t('Каждый тянул бумажку, свою видишь только ты.')}
        </EmptyState>
      </PageContainer>
    );
  }

  if (!organizer) {
    return (
      <PageContainer>
        <EmptyState illustration="hat" title={t('Жеребьёвку запускает организатор')}>
          {group.organizerName} {t('запустит её до')} {formatDateHuman(group.drawAt, group.timezone)}
          {t('. Если не успеет, бумажки вытянутся сами в этот день.')}
        </EmptyState>
      </PageContainer>
    );
  }

  const memberCount = members.data?.length ?? group.memberCount;

  return (
    <PageContainer>
      <PageHeader
        title={t('Жеребьёвка')}
        description={t(
          'Если не запустишь раньше, бумажки вытянутся сами {0}.',
          formatDateHuman(group.drawAt, group.timezone),
        )}
      />
      <div className="flex flex-col gap-10">
        <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
          <Illustration name="hat" className="mx-auto w-40 sm:w-full" />
          <div className="flex flex-col gap-5">
            {members.isPending ? (
              <SkeletonList rows={1} />
            ) : members.data ? (
              <DrawReadiness members={members.data} />
            ) : null}
            <RunDrawDialog
              groupId={groupId}
              memberCount={memberCount}
              exclusionCount={exclusions.data?.length ?? 0}
              disabled={memberCount < 3}
              disabledReason={t('Нужно хотя бы трое, иначе все всё поймут')}
              onDone={() => navigate(paths.recipient(groupId))}
            />
          </div>
        </div>

        <Section>
          {members.isError && <ErrorState error={members.error} onRetry={() => void members.refetch()} />}
          {exclusions.isError && (
            <ErrorState error={exclusions.error} onRetry={() => void exclusions.refetch()} />
          )}
          {members.data && exclusions.data && (
            <DrawExclusionsEditor groupId={groupId} members={members.data} exclusions={exclusions.data} />
          )}
        </Section>
      </div>
    </PageContainer>
  );
}
