import { useTranslation } from '@/shared/lib/i18n';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { toast } from '@/shared/ui/toast';
import { useNudgeMember } from '../model/use-nudge-member';

export function NudgeButton({ groupId, userId, name }: { groupId: string; userId: string; name: string }) {
  const t = useTranslation();
  const nudge = useNudgeMember(groupId, userId);
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={nudge.isPending}
      disabled={nudge.isSuccess}
      onClick={() =>
        nudge.mutate(undefined, {
          onSuccess: () => toast(t('Напомнили. {0} не узнает, от кого', name), 'success'),
          onError: (error) => toast(getErrorMessage(error), 'danger'),
        })
      }
    >
      {nudge.isSuccess ? t('Напомнили') : t('Пнуть')}
    </Button>
  );
}
