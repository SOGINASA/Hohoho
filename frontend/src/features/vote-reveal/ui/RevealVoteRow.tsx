import { useTranslation } from '@/shared/lib/i18n';
import { getErrorMessage } from '@/shared/api';
import { Switch } from '@/shared/ui/switch';
import { toast } from '@/shared/ui/toast';
import { useVoteReveal } from '../model/use-vote-reveal';

/** «Хочу узнать, кто кому дарил» — голос можно поменять до раскрытия */
export function RevealVoteRow({ groupId, myVote }: { groupId: string; myVote: boolean }) {
  const t = useTranslation();
  const vote = useVoteReveal(groupId);
  return (
    <label className="flex min-h-[52px] items-center gap-3 px-4 py-2.5">
      <span className="min-w-0 flex-1 text-[17px] leading-[22px]">
        {t('Хочу узнать, кто кому дарил')}
        <span className="block text-[13px] leading-[18px] text-muted">
          {t('Голос анонимный, видно только сколько «за»')}
        </span>
      </span>
      <Switch
        label={t('Хочу узнать, кто кому дарил')}
        checked={myVote}
        onChange={(next) =>
          vote.mutate(next, {
            onError: (error) => toast(getErrorMessage(error, t('Голос не сохранился')), 'danger'),
          })
        }
      />
    </label>
  );
}
