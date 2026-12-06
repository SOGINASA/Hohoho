import { useTranslation } from '@/shared/lib/i18n';
import { FormField } from '@/shared/ui/form-field';
import { Textarea } from '@/shared/ui/textarea';
import { useGiftInputStore } from '../model/gift-input.store';

export function GiftDescriptionInput({ error }: { error?: string | null }) {
  const t = useTranslation();
  const text = useGiftInputStore((state) => state.text);
  const setText = useGiftInputStore((state) => state.setText);
  return (
    <FormField label={t('Что думаешь подарить')} error={error}>
      <Textarea
        value={text}
        maxLength={500}
        onChange={(event) => setText(event.target.value)}
        placeholder={t('Настолка «Каркассон», около 9 000 ₸')}
      />
    </FormField>
  );
}
