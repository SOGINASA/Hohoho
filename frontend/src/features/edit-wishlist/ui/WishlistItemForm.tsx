import { useState, type FormEvent } from 'react';
import type { WishlistItem } from '@/entities/wishlist';
import { getErrorMessage } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { WishlistItemInput } from '../api/add-wishlist-item';
import { useWishlistItemEditor, validateItem } from '../model/use-wishlist-item-editor';

interface Props {
  groupId: string;
  item?: WishlistItem;
  onDone: () => void;
}

export function WishlistItemForm({ groupId, item, onDone }: Props) {
  const [values, setValues] = useState<WishlistItemInput>({
    title: item?.title ?? '',
    comment: item?.comment ?? '',
    url: item?.url ?? '',
  });
  const [errors, setErrors] = useState<ReturnType<typeof validateItem>>({});
  const { add, update } = useWishlistItemEditor(groupId);
  const mutation = item ? update : add;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateItem(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (item) update.mutate({ itemId: item.id, input: values }, { onSuccess: onDone });
    else
      add.mutate(values, {
        onSuccess: () => {
          setValues({ title: '', comment: '', url: '' });
          onDone();
        },
      });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField label="Что хочешь" error={errors.title}>
        <Input
          value={values.title}
          maxLength={120}
          autoFocus
          onChange={(event) => setValues({ ...values, title: event.target.value })}
          placeholder="настолка для двоих"
        />
      </FormField>
      <FormField label="Подробности" optional>
        <Textarea
          value={values.comment}
          maxLength={500}
          rows={2}
          onChange={(event) => setValues({ ...values, comment: event.target.value })}
          placeholder="Что-нибудь вроде «Каркассона», но партия покороче"
        />
      </FormField>
      <FormField
        label="Ссылка на товар"
        optional
        error={errors.url}
        hint="Kaspi, Wildberries, Ozon — любой магазин"
      >
        <Input
          value={values.url}
          inputMode="url"
          onChange={(event) => setValues({ ...values, url: event.target.value })}
          placeholder="kaspi.kz/shop/p/..."
        />
      </FormField>
      {mutation.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending}>
          {item ? 'Сохранить' : 'Добавить в список'}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Отмена
        </Button>
      </div>
    </form>
  );
}
