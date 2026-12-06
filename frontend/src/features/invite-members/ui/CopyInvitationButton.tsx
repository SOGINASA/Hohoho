import { useTranslation } from '@/shared/lib/i18n';
import { Button } from '@/shared/ui/button';
import { Icon } from '@/shared/ui/icon';

/** После нажатия на 1,5 с «Скопировано» с галочкой — toast не нужен (раздел 7, п. 8) */
export function CopyInvitationButton({ copied, onCopy }: { copied: boolean; onCopy: () => void }) {
  const t = useTranslation();
  return (
    <Button variant="secondary" onClick={onCopy} className="min-w-44" aria-live="polite">
      <Icon name={copied ? 'check' : 'copy'} size={20} />
      {copied ? t('Скопировано') : t('Скопировать ссылку')}
    </Button>
  );
}
