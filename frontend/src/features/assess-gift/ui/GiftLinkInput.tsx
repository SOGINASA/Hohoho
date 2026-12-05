import { useTranslation } from '@/shared/lib/i18n';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { useGiftInputStore } from '../model/gift-input.store';

export function GiftLinkInput({ error }: { error?: string | null }) {
  const t = useTranslation();
  const url = useGiftInputStore((state) => state.url);
  const setUrl = useGiftInputStore((state) => state.setUrl);
  return (
    <FormField label={t('Ссылка на товар')} error={error}>
      <Input
        value={url}
        inputMode="url"
        onChange={(event) => setUrl(event.target.value)}
        placeholder="kaspi.kz/shop/p/..."
      />
    </FormField>
  );
}
