import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import type { Exclusion, Member } from '@/entities/group';
import { getErrorMessage } from '@/shared/api';
import { cn } from '@/shared/lib/classnames';
import { Avatar } from '@/shared/ui/avatar';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { toast } from '@/shared/ui/toast';
import { useDrawExclusions } from '../model/use-draw-exclusions';
import { ExcludedPairRow } from './ExcludedPairRow';

interface Props {
  groupId: string;
  members: Member[];
  exclusions: Exclusion[];
  disabled?: boolean;
}

/** Выбери двоих или больше — они не будут дарить друг другу (пара, семья, соседи по столу) */
export function DrawExclusionsEditor({ groupId, members, exclusions, disabled }: Props) {
  const t = useTranslation();
  const [selected, setSelected] = useState<string[]>([]);
  const save = useDrawExclusions(groupId);
  const nameOf = (id: string) => members.find((member) => member.userId === id)?.displayName ?? t('Кто-то');

  const commit = (next: string[][]) =>
    save.mutate(next, {
      onSuccess: () => setSelected([]),
      onError: (error) => toast(getErrorMessage(error), 'danger'),
    });

  const toggle = (id: string) =>
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );

  return (
    <section className="flex flex-col gap-4" aria-labelledby="exclusions-title">
      <div>
        <h2 id="exclusions-title" className="text-[22px] leading-7">
          {t('Кто не дарит друг другу')}
        </h2>
        <p className="mt-1 text-muted">
          {t('Пары и семьи обычно дарят друг другу и так. Отметь их, чтобы жеребьёвка их развела.')}
        </p>
      </div>

      {exclusions.length > 0 && (
        <ul className="rounded-[var(--radius-card)] bg-raised px-4 shadow-card">
          {exclusions.map((exclusion) => (
            <ExcludedPairRow
              key={exclusion.id}
              names={exclusion.userIds.map(nameOf)}
              disabled={disabled || save.isPending}
              onCut={() =>
                commit(exclusions.filter((item) => item.id !== exclusion.id).map((item) => item.userIds))
              }
            />
          ))}
        </ul>
      )}

      {!disabled && (
        <>
          <div role="group" aria-label={t('Участники для связки')} className="flex flex-wrap gap-2">
            {members.map((member) => {
              const on = selected.includes(member.userId);
              return (
                <button
                  key={member.userId}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(member.userId)}
                  className={cn(
                    'inline-flex min-h-11 items-center gap-2 rounded-full py-1 pr-4 pl-1 transition-[background-color,transform] duration-150 active:scale-95',
                    on
                      ? 'bg-accent-tint text-accent ring-1 ring-accent ring-inset'
                      : 'bg-raised shadow-card hover:bg-fill',
                  )}
                >
                  <Avatar
                    name={member.displayName}
                    ornament={member.avatarOrnament}
                    src={member.avatarUrl}
                    size="sm"
                  />
                  <span className="max-w-36 truncate">{member.displayName}</span>
                  {on && <Icon name="check" size={18} className="text-accent" />}
                </button>
              );
            })}
          </div>
          <Button
            variant="secondary"
            disabled={selected.length < 2}
            loading={save.isPending}
            onClick={() => commit([...exclusions.map((item) => item.userIds), selected])}
            className="self-start"
          >
            <Icon name="thread" size={20} />
            {selected.length < 2 ? t('Выбери хотя бы двоих') : t('Связать: {0}', selected.length)}
          </Button>
        </>
      )}
    </section>
  );
}
