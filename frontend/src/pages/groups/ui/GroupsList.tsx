import { useTranslation } from '@/shared/lib/i18n';
import { GroupCard, type Group } from '@/entities/group';
import { CopyInviteCodeButton } from '@/features/invite-members';
import { paths } from '@/shared/routes';

export function GroupsList({ groups }: { groups: Group[] }) {
  const t = useTranslation();
  const active = groups.filter((group) => group.phase !== 'archived');
  const archived = groups.filter((group) => group.phase === 'archived');
  return (
    <div className="flex flex-col gap-8">
      <ul className="stagger flex flex-col gap-4">
        {active.map((group) => (
          <li key={group.id}>
            <GroupCard
              group={group}
              to={paths.group(group.id)}
              action={
                group.phase === 'gathering' ? <CopyInviteCodeButton code={group.inviteCode} /> : undefined
              }
            />
          </li>
        ))}
      </ul>
      {archived.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg text-muted">{t('Прошлые обмены')}</h2>
          <ul className="flex flex-col gap-3">
            {archived.map((group) => (
              <li key={group.id}>
                <GroupCard group={group} to={paths.group(group.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
