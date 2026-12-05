import { useNavigate } from 'react-router';
import type { Group } from '@/entities/group';
import { RunRevealDialog } from '@/features/run-reveal';
import { RevealVoteRow } from '@/features/vote-reveal';
import { plural } from '@/shared/lib/plural';
import { paths } from '@/shared/routes';
import { List, ListItem } from '@/shared/ui/list';

/** После жеребьёвки: голос за раскрытие, в день вручения — кнопка организатора, потом ссылка на пары */
export function RevealSection({ group }: { group: Group }) {
  const navigate = useNavigate();
  const { reveal } = group;

  if (reveal.revealed) {
    return (
      <List header="Раскрытие">
        <ListItem
          to={paths.reveal(group.id)}
          icon="eye"
          tint="foil"
          title="Кто кому дарил"
          subtitle="Пары раскрыты — смотри, кто был чьим Сантой"
        />
      </List>
    );
  }

  const tally = `«За» — ${reveal.votes} из ${plural(group.memberCount, ['участника', 'участников', 'участников'])}`;
  const footer = reveal.available
    ? group.isOrganizer
      ? `${tally}. Раскрыть пары можешь ты, когда все обменяются.`
      : `${tally}. Решение за организатором.`
    : `${tally}. Раскрыть пары можно в день вручения.`;

  return (
    <div className="flex flex-col gap-3">
      <List header="Раскрытие" footer={footer}>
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
