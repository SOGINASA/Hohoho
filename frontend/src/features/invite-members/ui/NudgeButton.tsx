import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { toast } from '@/shared/ui/toast';
import { useNudgeMember } from '../model/use-nudge-member';

export function NudgeButton({ groupId, userId, name }: { groupId: string; userId: string; name: string }) {
  const nudge = useNudgeMember(groupId, userId);
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={nudge.isPending}
      disabled={nudge.isSuccess}
      onClick={() =>
        nudge.mutate(undefined, {
          onSuccess: () => toast(`Напомнили. ${name} не узнает, от кого`, 'success'),
          onError: (error) => toast(getErrorMessage(error), 'danger'),
        })
      }
    >
      {nudge.isSuccess ? 'Напомнили' : 'Пнуть'}
    </Button>
  );
}
