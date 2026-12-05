import { useTranslation } from '@/shared/lib/i18n';
import { getErrorMessage } from '@/shared/api';
import { Icon } from '@/shared/ui/icon';
import { Spinner } from '@/shared/ui/spinner';
import type { WishlistItem } from '@/entities/wishlist';
import { toast } from '@/shared/ui/toast';
import { useWishlistItemEditor } from '../model/use-wishlist-item-editor';

export function WishlistItemActions({
  groupId,
  item,
  onEdit,
  onRestored,
}: {
  groupId: string;
  item: WishlistItem;
  onEdit: () => void;
  /** Вернули удалённое — id нового желания, чтобы подсветить */
  onRestored?: (itemId: string) => void;
}) {
  const t = useTranslation();
  const { remove, add } = useWishlistItemEditor(groupId);
  const { id: itemId, title } = item;

  // Удаление без «вы уверены?»: сразу убираем, а в уведомлении — «Вернуть»
  const removeWithUndo = () =>
    remove.mutate(itemId, {
      onError: (error) => toast(getErrorMessage(error), 'danger'),
      onSuccess: () =>
        toast(t('«{0}» убрано из списка', title), 'neutral', {
          action: {
            label: t('Вернуть'),
            onClick: () =>
              add.mutate(
                {
                  title: item.title,
                  comment: item.comment,
                  url: item.url ?? '',
                  imageUrl: item.imageUrl,
                  price: item.price,
                },
                {
                  onSuccess: (response) => onRestored?.(response.item.id),
                  onError: (error) => toast(getErrorMessage(error), 'danger'),
                },
              ),
          },
        }),
    });
  return (
    <div className="flex shrink-0 items-start">
      <button
        type="button"
        onClick={onEdit}
        className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface"
      >
        <Icon name="edit" size={20} label={t('Изменить «{0}»', title)} />
      </button>
      <button
        type="button"
        disabled={remove.isPending}
        onClick={removeWithUndo}
        className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger"
      >
        {remove.isPending ? <Spinner /> : <Icon name="trash" size={20} label={t('Удалить «{0}»', title)} />}
      </button>
    </div>
  );
}
