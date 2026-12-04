import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { useGiftInputStore } from '../model/gift-input.store';

export function GiftPhotoInput({ error }: { error?: string | null }) {
  const file = useGiftInputStore((state) => state.file);
  const setFile = useGiftInputStore((state) => state.setFile);
  return (
    <FormField label="Фото подарка" hint={file ? file.name : 'До 5 МБ'} error={error}>
      <Input
        type="file"
        accept="image/*"
        className="py-2.5"
        onChange={(event) => setFile(event.target.files?.[0] ?? null)}
      />
    </FormField>
  );
}
