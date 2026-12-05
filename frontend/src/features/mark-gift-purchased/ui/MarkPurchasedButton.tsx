import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { celebrate } from '@/shared/lib/celebrate';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { toast } from '@/shared/ui/toast';
import { useMarkGiftPurchased } from '../model/use-mark-gift-purchased';

/** На коробке завязывается бант (0,6 с) — один раз, при реальном изменении */
export function MarkPurchasedButton({ groupId, purchased }: { groupId: string; purchased: boolean }) {
  const t = useTranslation();
  const mark = useMarkGiftPurchased(groupId);
  const [justTied, setJustTied] = useState(false);

  if (purchased) {
    return (
      <p className="inline-flex items-center gap-2 font-medium text-success">
        <span className={justTied ? 'motion-safe:animate-[rise_600ms_var(--ease-unfold)]' : undefined}>
          <Icon name="gift" />
        </span>
        {t('Подарок куплен')}
      </p>
    );
  }

  return (
    <Button
      loading={mark.isPending}
      onClick={() =>
        mark.mutate(undefined, {
          onSuccess: () => {
            setJustTied(true);
            celebrate();
            toast(t('Отмечено. Получатель увидит, что Санта уже купил подарок'), 'success');
          },
          onError: (error) => toast(getErrorMessage(error, t('Не получилось, попробуй ещё раз')), 'danger'),
        })
      }
    >
      <Icon name="gift" size={20} /> {t('Отметить купленным')}
    </Button>
  );
}
