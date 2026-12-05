import { useTranslation } from '@/shared/lib/i18n';
import { useParams } from 'react-router';
import { useGroupMembersQuery, useGroupQuery } from '@/entities/group';
import { InviteMembersDialog, InviteTicket } from '@/features/invite-members';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { plural } from '@/shared/lib/plural';
import { ErrorState } from '@/shared/ui/error-state';
import { PageContainer, PageHeader, Section } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { MemberList } from './MemberList';

export function GroupMembersPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  const members = useGroupMembersQuery(groupId);
  useDocumentTitle([t('Участники'), group?.name]);
  if (!group) return null;

  const gathering = group.phase === 'gathering';
  const filled = members.data?.filter((member) => member.wishlistFilled).length ?? 0;

  return (
    <PageContainer>
      <PageHeader
        title={t('Участники')}
        description={
          members.data
            ? t(
                '{0}, вишлист заполнили {1}',
                plural(members.data.length, ['человек', 'человека', 'человек']),
                filled,
              )
            : undefined
        }
        action={
          gathering ? <InviteMembersDialog code={group.inviteCode} groupName={group.name} /> : undefined
        }
      />
      <div className="flex flex-col gap-8">
        {gathering && members.data && members.data.length < 3 && (
          <Section title={t('Позови ещё')}>
            <p className="text-muted">
              {t('Нужно хотя бы трое, иначе все всё поймут. Отправь ссылку в общий чат или продиктуй код.')}
            </p>
            <InviteTicket code={group.inviteCode} />
          </Section>
        )}
        {members.isPending && <SkeletonList rows={4} />}
        {members.isError && <ErrorState error={members.error} onRetry={() => void members.refetch()} />}
        {members.data && (
          <MemberList groupId={group.id} members={members.data} canNudge={group.isOrganizer && gathering} />
        )}
      </div>
    </PageContainer>
  );
}
