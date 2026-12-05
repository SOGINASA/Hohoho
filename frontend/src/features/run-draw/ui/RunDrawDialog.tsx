import { useState } from 'react';
import { plural } from '@/shared/lib/plural';
import { cn } from '@/shared/lib/classnames';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { Illustration } from '@/shared/ui/illustration';
import { toast } from '@/shared/ui/toast';
import { useRunDraw } from '../model/use-run-draw';
import { DrawImpossibleNotice } from './DrawImpossibleNotice';

interface Props {
  groupId: string;
  memberCount: number;
  exclusionCount: number;
  onDone: () => void;
  disabled?: boolean;
  disabledReason?: string;
}

/** «Тянуть бумажки»: подтверждение → шапка трясётся, пока сервер думает → переход к своему получателю */
export function RunDrawDialog({
  groupId,
  memberCount,
  exclusionCount,
  onDone,
  disabled,
  disabledReason,
}: Props) {
  const [open, setOpen] = useState(false);
  const draw = useRunDraw(groupId);

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button onClick={() => setOpen(true)} disabled={disabled}>
          Тянуть бумажки
        </Button>
        {disabled && disabledReason && <p className="text-sm text-muted">{disabledReason}</p>}
      </div>
      {draw.isError && !open && <DrawImpossibleNotice error={draw.error} />}
      <Dialog
        open={open}
        onClose={() => !draw.isPending && setOpen(false)}
        title="Запустить жеребьёвку?"
        description={`Отменить её будет нельзя. ${plural(memberCount, ['участник', 'участника', 'участников'])}, ${plural(exclusionCount, ['исключение', 'исключения', 'исключений'])}.`}
        footer={
          <>
            <Button variant="secondary" disabled={draw.isPending} onClick={() => setOpen(false)}>
              Подождать
            </Button>
            <Button
              loading={draw.isPending}
              onClick={() =>
                draw.mutate(undefined, {
                  onSuccess: () => {
                    setOpen(false);
                    toast('Бумажки вытянуты! Каждый узнал, кому дарит', 'success');
                    onDone();
                  },
                  onError: () => setOpen(false),
                })
              }
            >
              Тянуть
            </Button>
          </>
        }
      >
        <div className="mx-auto w-48 py-2">
          <div
            className={cn(
              'origin-bottom',
              draw.isPending && 'motion-safe:animate-[hat-shake_300ms_ease-in-out_infinite]',
            )}
          >
            <Illustration name="hat" eager />
          </div>
        </div>
      </Dialog>
    </>
  );
}
