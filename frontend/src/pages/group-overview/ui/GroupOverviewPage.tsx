import { Link, useParams } from 'react-router';
import { GroupBudget, GroupPhaseBadge, useGroupQuery } from '@/entities/group';
import { CopyInviteCodeButton } from '@/features/invite-members';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { plural } from '@/shared/lib/plural';
import { paths } from '@/shared/routes';
import { Icon } from '@/shared/ui/icon';
import { List, ListItem } from '@/shared/ui/list';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { GroupDates } from './GroupDates';
import { GroupProgress } from './GroupProgress';
import { MyGiftProgress } from './MyGiftProgress';
import { RevealSection } from './RevealSection';

export function GroupOverviewPage() {
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  useDocumentTitle([group?.name]);
  if (!group) return null;

  const gathering = group.phase === 'gathering';
  const codeRow = (
    <ListItem
      icon="copy"
      tint="foil"
      title="Код приглашения"
      subtitle="Друзья вводят его в «У меня код»"
      trailing={<CopyInviteCodeButton code={group.inviteCode} />}
    />
  );

  return (
    <PageContainer>
      <PageHeader
        eyebrow={<GroupPhaseBadge phase={group.phase} />}
        title={group.name}
        description={
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            <GroupBudget budget={group.budget} />
            <span>{plural(group.memberCount, ['участник', 'участника', 'участников'])}</span>
            <span>организатор — {group.isOrganizer ? 'ты' : group.organizerName}</span>
          </span>
        }
      />
      <div className="flex flex-col gap-7">
        <GroupDates group={group} />

        {gathering && !group.myWishlistFilled && (
          <Link
            to={paths.wishlist(group.id)}
            className="press flex items-center gap-3 rounded-[var(--radius-card)] bg-raised p-4 shadow-card"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-tint text-accent">
              <Icon name="list" size={22} />
            </span>
            <span className="min-w-0 flex-1 text-[15px] leading-5">
              <b className="block text-[17px] leading-[22px] font-semibold text-accent">Заполни вишлист</b>
              <span className="text-muted">Хотя бы одно желание — и Санте проще</span>
            </span>
            <Icon name="chevronRight" size={18} className="shrink-0 text-muted/60" />
          </Link>
        )}

        {gathering && group.isOrganizer && (
          <List header="Пока собираемся">
            <ListItem
              to={paths.members(group.id)}
              icon="plus"
              tint="accent"
              title="Позвать людей"
              subtitle="Ссылка для мессенджера и напоминания"
            />
            {codeRow}
            <ListItem
              to={paths.draw(group.id)}
              icon="hat"
              tint="pine"
              title="К жеребьёвке"
              subtitle="Проверить готовность и тянуть бумажки"
            />
          </List>
        )}

        {gathering && !group.isOrganizer && <List header="Пока собираемся">{codeRow}</List>}

        {gathering && !group.isOrganizer && (
          <p className="text-muted">
            Бумажки ещё в шапке. Когда {group.organizerName} запустит жеребьёвку, здесь появится, кому ты
            даришь.
          </p>
        )}

        {!gathering && <MyGiftProgress groupId={group.id} />}
        {!gathering && group.isOrganizer && <GroupProgress groupId={group.id} />}
        {!gathering && <RevealSection group={group} />}

        <List header="Ещё">
          <ListItem
            to={paths.members(group.id)}
            icon="users"
            tint="night"
            title="Участники"
            detail={group.memberCount}
          />
          {group.isOrganizer && (
            <ListItem
              to={paths.draw(group.id)}
              icon="scissors"
              tint="cranberry"
              title="Жеребьёвка и исключения"
              subtitle={gathering ? 'Кто не дарит друг другу' : 'Уже прошла'}
            />
          )}
          {group.isOrganizer && (
            <ListItem
              to={paths.settings(group.id)}
              icon="settings"
              tint="muted"
              title="Настройки группы"
              subtitle="Название, бюджет, даты"
            />
          )}
        </List>
      </div>
    </PageContainer>
  );
}
