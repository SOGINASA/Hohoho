import { useTranslation } from '@/shared/lib/i18n';
import { useState, type FormEvent } from 'react';
import type { WishlistItem } from '@/entities/wishlist';
import { getErrorMessage } from '@/shared/api';
import { formatMoney } from '@/shared/lib/money';
import { validatePublicUrl } from '@/shared/lib/url';
import { Icon } from '@/shared/ui/icon';
import { Spinner } from '@/shared/ui/spinner';
import { Button } from '@/shared/ui/button';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { WishlistItemInput } from '../api/add-wishlist-item';
import { useLinkPreview } from '../model/use-link-preview';
import { useWishlistItemEditor, validateItem } from '../model/use-wishlist-item-editor';

const normalize = (url: string | null | undefined) => {
  const checked = url ? validatePublicUrl(url) : null;
  return checked?.ok ? checked.url.toString() : null;
};

interface Props {
  groupId: string;
  item?: WishlistItem;
  /** Сохранено: id нового или изменённого желания — чтобы подсветить его в списке */
  onDone: (itemId: string) => void;
  /** Без него кнопки «Отмена» нет: в шторке закрывают крестиком или свайпом */
  onCancel?: () => void;
}

export function WishlistItemForm({ groupId, item, onDone, onCancel }: Props) {
  const t = useTranslation();
  const [values, setValues] = useState<WishlistItemInput>({
    title: item?.title ?? '',
    comment: item?.comment ?? '',
    url: item?.url ?? '',
    imageUrl: item?.imageUrl ?? null,
    price: item?.price ?? null,
  });
  // Превью уже применено к этой ссылке: не перетираем то, что человек поправил руками
  const [appliedUrl, setAppliedUrl] = useState(() => normalize(item?.url));
  const [autoTitle, setAutoTitle] = useState<string | null>(null);
  const preview = useLinkPreview(values.url);

  if (preview.data && preview.url && preview.url === normalize(values.url) && preview.url !== appliedUrl) {
    setAppliedUrl(preview.url);
    const canFillTitle = !values.title.trim() || values.title === autoTitle;
    const title = canFillTitle && preview.data.title ? preview.data.title : values.title;
    if (canFillTitle && preview.data.title) setAutoTitle(preview.data.title);
    setValues({
      ...values,
      title,
      imageUrl: preview.data.image_url,
      price:
        preview.data.price_minor && preview.data.currency
          ? { amountMinor: preview.data.price_minor, currency: preview.data.currency }
          : null,
    });
  }
  const urlFilled = Boolean(values.url.trim());
  const showPreview = urlFilled && preview.url !== null;
  const [errors, setErrors] = useState<ReturnType<typeof validateItem>>({});
  const { add, update } = useWishlistItemEditor(groupId);
  const mutation = item ? update : add;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const found = validateItem(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    if (item) update.mutate({ itemId: item.id, input: values }, { onSuccess: () => onDone(item.id) });
    else
      add.mutate(values, {
        onSuccess: (response) => {
          setValues({ title: '', comment: '', url: '', imageUrl: null, price: null });
          setAppliedUrl(null);
          setAutoTitle(null);
          onDone(response.item.id);
        },
      });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField
        label={t('Ссылка на товар')}
        optional
        error={errors.url}
        hint={t('Вставь ссылку — подставим название и цену')}
      >
        <Input
          value={values.url}
          inputMode="url"
          autoFocus={!item}
          onChange={(event) => setValues({ ...values, url: event.target.value })}
          placeholder="kaspi.kz/shop/p/..."
        />
      </FormField>
      {showPreview && (
        <div aria-live="polite" className="-mt-2">
          {preview.isFetching && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Spinner /> {t('Смотрю страницу…')}
            </p>
          )}
          {!preview.isFetching && preview.isError && (
            <p className="text-sm text-muted">
              {getErrorMessage(
                preview.error,
                t('Страницу прочитать не вышло. Название впиши сам, ссылка сохранится.'),
              )}
            </p>
          )}
          {!preview.isFetching && preview.data && (
            <div className="flex items-center gap-3 rounded-[var(--radius-control)] bg-fill p-2.5">
              {preview.data.image_url ? (
                <img
                  src={preview.data.image_url}
                  alt=""
                  className="size-12 shrink-0 rounded-[10px] bg-raised object-cover"
                />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-[10px] bg-raised text-accent">
                  <Icon name="tag" size={22} />
                </span>
              )}
              <span className="min-w-0 flex-1 text-[15px] leading-5">
                <b className="block truncate font-semibold">{preview.data.title ?? t('Без названия')}</b>
                <span className="text-muted">
                  {preview.data.site}
                  {values.price && ` · ${formatMoney(values.price)}`}
                </span>
              </span>
            </div>
          )}
        </div>
      )}
      <FormField label={t('Что хочешь')} error={errors.title}>
        <Input
          value={values.title}
          maxLength={120}
          autoFocus={Boolean(item)}
          onChange={(event) => setValues({ ...values, title: event.target.value })}
          placeholder={t('настолка для двоих')}
        />
      </FormField>
      <FormField label={t('Подробности')} optional>
        <Textarea
          value={values.comment}
          maxLength={500}
          rows={2}
          onChange={(event) => setValues({ ...values, comment: event.target.value })}
          placeholder={t('Что-нибудь вроде «Каркассона», но партия покороче')}
        />
      </FormField>
      {mutation.isError && (
        <p role="alert" className="text-danger">
          {getErrorMessage(mutation.error)}
        </p>
      )}
      <div className="flex flex-col gap-2 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row">
        <Button type="submit" loading={mutation.isPending} block className="sm:w-auto">
          {item ? t('Сохранить') : t('Добавить в список')}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t('Отмена')}
          </Button>
        )}
      </div>
    </form>
  );
}
