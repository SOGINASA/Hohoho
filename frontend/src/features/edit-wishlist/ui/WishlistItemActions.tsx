import { getErrorMessage } from '@/shared/api';
import { Icon } from '@/shared/ui/icon';
import { Spinner } from '@/shared/ui/spinner';
import { toast } from '@/shared/ui/toast';
import { useWishlistItemEditor } from '../model/use-wishlist-item-editor';

export function WishlistItemActions({
  groupId,
  itemId,
  title,
  onEdit,
}: {
  groupId: string;
  itemId: string;
  title: string;
  onEdit: () => void;
}) {
  const { remove } = useWishlistItemEditor(groupId);
  return (
    <div className="flex shrink-0 items-start">
      <button
        type="button"
        onClick={onEdit}
        className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface"
      >
        <Icon name="edit" size={20} label={`Изменить «${title}»`} />
      </button>
      <button
        type="button"
        disabled={remove.isPending}
        onClick={() => remove.mutate(itemId, { onError: (error) => toast(getErrorMessage(error), 'danger') })}
        className="grid size-11 place-items-center rounded-full text-muted hover:bg-surface hover:text-danger"
      >
        {remove.isPending ? <Spinner /> : <Icon name="trash" size={20} label={`Удалить «${title}»`} />}
      </button>
    </div>
  );
}
