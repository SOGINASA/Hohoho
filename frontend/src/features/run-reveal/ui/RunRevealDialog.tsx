import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { celebrate } from '@/shared/lib/celebrate';
import { getErrorMessage } from '@/shared/api';
import { plural } from '@/shared/lib/plural';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { Icon } from '@/shared/ui/icon';
import { toast } from '@/shared/ui/toast';
import { useRunReveal } from '../model/use-run-reveal';

interface Props {
  groupId: string;
  votes: number;
  memberCount: number;
  onDone: () => void;
}

/** Организатор открывает все пары. Подтверждение обязательно: тайна исчезнет у всех сразу. */
export function RunRevealDialog({ groupId, votes, memberCount, onDone }: Props) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const reveal = useRunReveal(groupId);

  return (
    <>
      <Button onClick={() => setOpen(true)} className="self-start">
        <Icon name="eye" size={20} /> {t('Раскрыть пары')}
      </Button>
      <Dialog
        open={open}
        onClose={() => !reveal.isPending && setOpen(false)}
        title={t('Раскрыть, кто кому дарил?')}
        description={t(
          'Все участники увидят пары. Отменить нельзя. «За» — {0} из {1}.',
          votes,
          plural(memberCount, ['участника', 'участников', 'участников']),
        )}
        footer={
          <>
            <Button variant="secondary" disabled={reveal.isPending} onClick={() => setOpen(false)}>
              {t('Подождать')}
            </Button>
            <Button
              loading={reveal.isPending}
              onClick={() =>
                reveal.mutate(undefined, {
                  onSuccess: () => {
                    setOpen(false);
                    celebrate();
                    onDone();
                  },
                  onError: (error) => {
                    setOpen(false);
                    toast(getErrorMessage(error, t('Не получилось раскрыть пары')), 'danger');
                  },
                })
              }
            >
              {t('Раскрыть')}
            </Button>
          </>
        }
      />
    </>
  );
}
