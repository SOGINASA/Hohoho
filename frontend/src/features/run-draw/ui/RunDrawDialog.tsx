import { useTranslation } from '@/shared/lib/i18n';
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
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const draw = useRunDraw(groupId);

  return (
    <>
      <div className="flex flex-col items-start gap-2">
        <Button onClick={() => setOpen(true)} disabled={disabled}>
          {t('Тянуть бумажки')}
        </Button>
        {disabled && disabledReason && <p className="text-sm text-muted">{disabledReason}</p>}
      </div>
      {draw.isError && !open && <DrawImpossibleNotice error={draw.error} />}
      <Dialog
        open={open}
        onClose={() => !draw.isPending && setOpen(false)}
        title={t('Запустить жеребьёвку?')}
        description={t(
          'Отменить её будет нельзя. {0}, {1}.',
          plural(memberCount, ['участник', 'участника', 'участников']),
          plural(exclusionCount, ['исключение', 'исключения', 'исключений']),
        )}
        footer={
          <>
            <Button variant="secondary" disabled={draw.isPending} onClick={() => setOpen(false)}>
              {t('Подождать')}
            </Button>
            <Button
              loading={draw.isPending}
              onClick={() =>
                draw.mutate(undefined, {
                  onSuccess: () => {
                    setOpen(false);
                    toast(t('Бумажки вытянуты! Каждый узнал, кому дарит'), 'success');
                    onDone();
                  },
                  onError: () => setOpen(false),
                })
              }
            >
              {t('Тянуть')}
            </Button>
          </>
        }
      >
        {/* Шапка из слоёв: тень, шапка, бумажки. Пока идёт жеребьёвка, шапка трясётся и из неё вылетают бумажки */}
        <div className="relative mx-auto w-48 py-2">
          <Illustration name="hatShadow" eager className="absolute inset-x-0 top-2" />
          {draw.isPending &&
            [0, 1, 2].map((i) => (
              <div
                key={i}
                className="pointer-events-none absolute top-[18%] left-[38%] w-[24%] opacity-0 motion-safe:animate-[note-fly_1.2s_ease-out_infinite]"
                style={{ animationDelay: `${i * 0.4}s`, ['--note-x' as string]: `${(i - 1) * 46}px` }}
              >
                <Illustration name="hatNote" eager />
              </div>
            ))}
          <div
            className={cn(
              'relative origin-bottom',
              draw.isPending && 'motion-safe:animate-[hat-shake_300ms_ease-in-out_infinite]',
            )}
          >
            <Illustration name={draw.isPending ? 'hatBase' : 'hat'} eager />
          </div>
        </div>
      </Dialog>
    </>
  );
}
