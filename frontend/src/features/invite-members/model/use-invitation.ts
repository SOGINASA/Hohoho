import { t as translate } from '@/shared/lib/i18n';
import { useState } from 'react';
import { invitationLink } from '../api/create-invitation';

export function useInvitation(code: string, groupName: string) {
  const link = invitationLink(code);
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    try {
      await navigator.share({
        title: translate('Тайный Санта: {0}', groupName),
        text: translate('Тебя зовут в «{0}». Код: {1}', groupName, code),
        url: link,
      });
    } catch {
      /* пользователь закрыл меню */
    }
  };

  return { link, copied, copy, canShare, share };
}
