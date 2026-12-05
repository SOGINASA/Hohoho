import { useTranslation } from '@/shared/lib/i18n';
import { Badge } from '@/shared/ui/badge';
import { giftStatusLabel, type GiftStatus } from '../model/gift.types';

export function GiftStatusBadge({
  direction,
  status,
}: {
  direction: 'outgoing' | 'incoming';
  status: GiftStatus;
}) {
  const t = useTranslation();
  const tone = status === 'received' ? 'success' : status === 'purchased' ? 'accent' : 'neutral';
  const icon = status === 'received' ? 'giftOpen' : status === 'purchased' ? 'gift' : 'clock';
  return (
    <Badge tone={tone} icon={icon}>
      {t(giftStatusLabel[direction][status])}
    </Badge>
  );
}
