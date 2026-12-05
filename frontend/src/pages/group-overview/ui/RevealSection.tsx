import { useTranslation } from '@/shared/lib/i18n';
import { useNavigate } from 'react-router';
import type { Group } from '@/entities/group';
import { RunRevealDialog } from '@/features/run-reveal';
import { RevealVoteRow } from '@/features/vote-reveal';
import { plural } from '@/shared/lib/plural';
import { paths } from '@/shared/routes';
import { List, ListItem } from '@/shared/ui/list';

/** После жеребьёвки: голос за раскрытие, в день вручения — кнопка организатора, потом ссылка на пары */
export function RevealSection({ group }: { group: Group }) {
  const t = useTranslation();
  const navigate = useNavigate();
  const { reveal } = group;

  if (reveal.revealed) {
    return (
      <List header={t('Раскрытие')}>
        <ListItem
          to={paths.reveal(group.id)}
          icon="eye"
          tint="foil"
          title={t('Кто кому дарил')}
          subtitle={t('Пары раскрыты — смотри, кто был чьим Сантой')}
        />
      </List>
    );
  }

  const tally = t(
    '«За» — {0} из {1}',
    reveal.votes,
    plural(group.memberCount, ['участника', 'участников', 'участников']),
  );
  const footer = reveal.available
    ? group.isOrganizer
      ? t('{0}. Раскрыть пары можешь ты, когда все обменяются.', tally)
      : t('{0}. Решение за организатором.', tally)
    : t('{0}. Раскрыть пары можно в день вручения.', tally);

  return (
    <div className="flex flex-col gap-3">
      <List header={t('Раскрытие')} footer={footer}>
        <RevealVoteRow groupId={group.id} myVote={reveal.myVote} />
      </List>
      {group.isOrganizer && reveal.available && (
        <RunRevealDialog
          groupId={group.id}
          votes={reveal.votes}
          memberCount={group.memberCount}
          onDone={() => void navigate(paths.reveal(group.id))}
        />
      )}
    </div>
  );
}
