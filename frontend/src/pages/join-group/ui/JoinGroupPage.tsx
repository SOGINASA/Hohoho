import { useTranslation } from '@/shared/lib/i18n';
import { useNavigate, useParams } from 'react-router';
import { celebrate } from '@/shared/lib/celebrate';
import { formatInviteCode, GroupBudget, useInvitationQuery } from '@/entities/group';
import { JoinGroupForm, normalizeCode, useJoinGroup } from '@/features/join-group';
import { getErrorMessage } from '@/shared/api';
import { formatDate } from '@/shared/lib/date';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { plural } from '@/shared/lib/plural';
import { paths } from '@/shared/routes';
import { Button, ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { Skeleton } from '@/shared/ui/skeleton';
import { toast } from '@/shared/ui/toast';

function InvitationPreview({ code }: { code: string }) {
  const t = useTranslation();
  const navigate = useNavigate();
  const invitation = useInvitationQuery(code);
  const join = useJoinGroup();

  if (invitation.isPending) return <Skeleton className="h-48" />;
  if (invitation.isError)
    return (
      <EmptyState
        title={t('Такого кода нет')}
        action={
          <ButtonLink to={paths.join()} variant="secondary">
            {t('Ввести другой код')}
          </ButtonLink>
        }
      >
        {getErrorMessage(invitation.error)}
      </EmptyState>
    );

  const data = invitation.data;
  if (data.alreadyMember) {
    return (
      <EmptyState
        title={t('Ты уже в «{0}»', data.groupName)}
        action={<ButtonLink to={paths.group(data.groupId)}>{t('Открыть группу')}</ButtonLink>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="drop-shadow-[0_6px_8px_rgb(42_35_32/0.16)]">
        <div className="perforated flex flex-col gap-3 rounded-[var(--radius-card)] bg-raised px-8 py-6">
          <p className="caps text-muted">
            {t('приглашение ·')} {formatInviteCode(code)}
          </p>
          <h2 className="text-[28px] leading-[34px] break-words">{data.groupName}</h2>
          <p className="text-muted">
            {t('Организатор —')} {data.organizerName}
          </p>
          <dl className="grid grid-cols-2 gap-3 border-t border-dashed border-line pt-3 text-sm">
            <div>
              <dt className="text-muted">{t('Бюджет')}</dt>
              <dd className="font-medium">
                <GroupBudget budget={data.budget} />
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t('Уже вступили')}</dt>
              <dd className="font-medium">
                {plural(data.memberCount, [t('человек'), t('человека'), t('человек')])}
              </dd>
            </div>
            <div>
              <dt className="text-muted">{t('Жеребьёвка')}</dt>
              <dd className="font-medium">{formatDate(data.drawAt)}</dd>
            </div>
            <div>
              <dt className="text-muted">{t('Вручение')}</dt>
              <dd className="font-medium">{formatDate(data.exchangeAt)}</dd>
            </div>
          </dl>
        </div>
      </div>
      {data.joinable ? (
        <div className="flex flex-col gap-2">
          <Button
            loading={join.isPending}
            className="sm:self-start"
            onClick={() =>
              join.mutate(code, {
                onSuccess: (response) => {
                  celebrate();
                  toast(t('Ты в группе. Заполни вишлист, Санте так будет проще'), 'success');
                  navigate(paths.wishlist(response.group.id), { replace: true });
                },
              })
            }
          >
            {t('Вступить')}
          </Button>
          {join.isError && (
            <p role="alert" className="text-danger">
              {getErrorMessage(join.error)}
            </p>
          )}
        </div>
      ) : (
        <p className="text-muted">
          {t('Жеребьёвка в этой группе уже прошла, вступить нельзя. Попроси организатора создать новую.')}
        </p>
      )}
    </div>
  );
}

export function JoinGroupPage() {
  const t = useTranslation();
  const { code: rawCode } = useParams();
  const navigate = useNavigate();
  const code = rawCode ? normalizeCode(rawCode) : undefined;
  useDocumentTitle([t('Вступить в группу')]);

  return (
    <PageContainer className="max-w-xl">
      <PageHeader
        title={code ? t('Тебя зовут') : t('Вступить по коду')}
        description={code ? undefined : t('Код из шести символов присылает организатор.')}
      />
      {code ? (
        <InvitationPreview code={code} />
      ) : (
        <JoinGroupForm onSubmitCode={(value) => navigate(paths.join(value))} />
      )}
    </PageContainer>
  );
}
