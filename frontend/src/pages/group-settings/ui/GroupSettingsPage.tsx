import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { useGroupQuery } from '@/entities/group';
import { BudgetField, GroupDateFields } from '@/features/create-group';
import { EditGroupForm, useDeleteGroup } from '@/features/edit-group';
import { getErrorMessage } from '@/shared/api';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { PageContainer, PageHeader, Section } from '@/shared/ui/page';

function DeleteGroup({ groupId, name }: { groupId: string; name: string }) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const remove = useDeleteGroup(groupId);
  const navigate = useNavigate();
  return (
    <>
      <Button variant="ghost" className="self-start text-danger" onClick={() => setOpen(true)}>
        {t('Удалить группу')}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('Удалить «{0}»?', name)}
        description={t('Пропадут участники, вишлисты, пары и переписки. Вернуть будет нельзя.')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('Не удалять')}
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, { onSuccess: () => navigate(paths.groups, { replace: true }) })
              }
            >
              {t('Удалить')}
            </Button>
          </>
        }
      >
        {remove.isError && <p className="pb-2 text-danger">{getErrorMessage(remove.error)}</p>}
      </Dialog>
    </>
  );
}

export function GroupSettingsPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  useDocumentTitle([t('Настройки'), group?.name]);
  if (!group) return null;
  if (!group.isOrganizer) return <Navigate to={paths.group(groupId)} replace />;

  return (
    <PageContainer>
      <PageHeader title={t('Настройки группы')} />
      <div className="flex flex-col gap-10">
        <EditGroupForm
          group={group}
          renderBudget={(props) => (
            <BudgetField
              budget={props.budget}
              currency={props.currency}
              error={props.error}
              onChange={props.onChange}
            />
          )}
          renderDates={(props) => <GroupDateFields {...props} />}
        />
        <Section title={t('Опасная зона')}>
          <DeleteGroup groupId={group.id} name={group.name} />
        </Section>
      </div>
    </PageContainer>
  );
}
