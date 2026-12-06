import { t as translate, useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Dialog } from '@/shared/ui/dialog';
import { Icon } from '@/shared/ui/icon';
import { useInvitation } from '../model/use-invitation';
import { CopyInvitationButton } from './CopyInvitationButton';
import { InviteQrCode } from './InviteQrCode';
import { InviteTicket } from './InviteTicket';

export function InviteMembersDialog({
  code,
  groupName,
  trigger = translate('Позвать людей'),
}: {
  code: string;
  groupName: string;
  trigger?: string;
}) {
  const t = useTranslation();
  const [open, setOpen] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const invitation = useInvitation(code, groupName);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Icon name="plus" size={20} /> {trigger}
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={t('Позвать в группу')}
        description={t(
          'Отправь ссылку в общий чат. Кто откроет, сразу попадёт в группу. Можно продиктовать и код.',
        )}
      >
        <div className="flex flex-col gap-4 pb-5">
          <InviteTicket code={code} />
          {showQr && <InviteQrCode link={invitation.link} code={code} />}
          <p
            className="truncate rounded-[var(--radius-paper)] bg-surface px-3 py-2 text-sm text-muted"
            title={invitation.link}
          >
            {invitation.link}
          </p>
          <div className="flex flex-wrap gap-2">
            <CopyInvitationButton copied={invitation.copied} onCopy={invitation.copy} />
            <Button variant="ghost" onClick={() => setShowQr((value) => !value)} aria-expanded={showQr}>
              <Icon name="qr" size={20} /> {showQr ? t('Скрыть QR-код') : t('Показать QR-код')}
            </Button>
            {invitation.canShare && (
              <Button variant="ghost" onClick={invitation.share}>
                <Icon name="send" size={20} /> {t('Поделиться')}
              </Button>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}
