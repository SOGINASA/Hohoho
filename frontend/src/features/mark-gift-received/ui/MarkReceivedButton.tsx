import { getErrorMessage } from '@/shared/api';
import { celebrate } from '@/shared/lib/celebrate';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { Illustration } from '@/shared/ui/illustration';
import { toast } from '@/shared/ui/toast';
import { useMarkGiftReceived } from '../model/use-mark-gift-received';

export function MarkReceivedButton({ groupId, received }: { groupId: string; received: boolean }) {
  const mark = useMarkGiftReceived(groupId);
  if (received) {
    return (
      <div className="flex items-center gap-4">
        <div className="w-24 shrink-0 motion-safe:animate-[rise_.5s_ease-out]">
          <Illustration name="giftOpen" />
        </div>
        <p className="inline-flex items-center gap-2 font-medium text-success">
          <Icon name="giftOpen" /> Подарок получен
        </p>
      </div>
    );
  }
  return (
    <Button
      variant="secondary"
      loading={mark.isPending}
      onClick={() =>
        mark.mutate(undefined, {
          onSuccess: () => {
            celebrate();
            toast('Санта узнает, что подарок дошёл', 'success');
          },
          onError: (error) => toast(getErrorMessage(error, 'Не получилось, попробуй ещё раз'), 'danger'),
        })
      }
    >
      <Icon name="giftOpen" size={20} /> Я получил подарок
    </Button>
  );
}
