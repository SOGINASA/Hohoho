import { useTranslation } from '@/shared/lib/i18n';
import { useMemo, useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';
import { buildQrMatrix, QR_MARGIN, renderQrPng } from '../lib/invite-qr';

/** QR со ссылкой-приглашением: навёл камеру — открыл /join/:code */
export function InviteQrCode({ link, code }: { link: string; code: string }) {
  const t = useTranslation();
  const qr = useMemo(() => buildQrMatrix(link), [link]);
  const [saving, setSaving] = useState(false);
  const box = qr.size + QR_MARGIN * 2;

  const download = async () => {
    setSaving(true);
    try {
      const anchor = document.createElement('a');
      anchor.href = await renderQrPng(link);
      anchor.download = `hohoho-invite-${code}.png`;
      anchor.click();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <svg
        viewBox={`${-QR_MARGIN} ${-QR_MARGIN} ${box} ${box}`}
        className="size-52 rounded-[var(--radius-paper)] bg-white shadow-[0_6px_12px_rgb(42_35_32/0.12)]"
        shapeRendering="crispEdges"
        role="img"
        aria-label={t('QR-код приглашения в группу')}
      >
        <path d={qr.path} fill="#2a2320" />
      </svg>
      <p className="text-center text-sm text-muted">{t('Наведи камеру телефона, чтобы вступить')}</p>
      <Button variant="ghost" size="sm" loading={saving} onClick={() => void download()}>
        <Icon name="download" size={18} /> {t('Скачать QR-код')}
      </Button>
    </div>
  );
}
