import { FormField } from '@/shared/ui/form-field';
import { Textarea } from '@/shared/ui/textarea';
import { useGiftInputStore } from '../model/gift-input.store';

export function GiftDescriptionInput({ error }: { error?: string | null }) {
  const text = useGiftInputStore((state) => state.text);
  const setText = useGiftInputStore((state) => state.setText);
  return (
    <FormField label="Что думаешь подарить" error={error}>
      <Textarea
        value={text}
        maxLength={500}
        onChange={(event) => setText(event.target.value)}
        placeholder="Настолка «Каркассон», около 9 000 ₸"
      />
    </FormField>
  );
}
