import { useTranslation } from '@/shared/lib/i18n';
import type { ReactNode } from 'react';
import { formatMoney } from '@/shared/lib/money';
import { shopDomain } from '@/shared/lib/url';
import { cn } from '@/shared/lib/classnames';
import { Icon } from '@/shared/ui/icon';
import type { WishlistItem } from '../model/wishlist.types';

/** Позиция как строчка на тетрадном листе: рукописный номер слева, ссылка — бирка на ниточке */
export function WishlistItemCard({
  item,
  index,
  actions,
  highlight,
}: {
  item: WishlistItem;
  index: number;
  actions?: ReactNode;
  /** Только что добавлено или изменено: всплывает и на секунду подсвечивается */
  highlight?: boolean;
}) {
  const t = useTranslation();
  const domain = item.url ? shopDomain(item.url) : null;
  return (
    <li
      className={cn(
        'flex gap-3 py-3',
        highlight && '-mx-2 rounded-[12px] px-2 motion-safe:animate-[flash-in_1400ms_var(--ease-out)_both]',
      )}
    >
      <span aria-hidden className="w-6 shrink-0 pt-0.5 text-right font-hand text-2xl leading-6 text-accent">
        {index + 1}.
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="font-medium break-words">
          {item.title}
          {item.price && (
            <span className="ml-2 text-sm font-normal whitespace-nowrap text-muted">
              ≈ {formatMoney(item.price)}
            </span>
          )}
        </p>
        {item.comment && <p className="text-sm break-words text-muted">{item.comment}</p>}
        {item.url && domain && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="mt-1 inline-flex max-w-full items-center gap-1.5 self-start rounded-full bg-fill py-1 pr-3 pl-2 text-sm text-accent underline-offset-2 hover:underline"
          >
            <Icon name="tag" size={16} />
            <span className="truncate">{domain}</span>
            <span className="sr-only">{t('(откроется в новой вкладке)')}</span>
          </a>
        )}
      </div>
      {item.imageUrl && (
        <img
          src={item.imageUrl}
          alt=""
          loading="lazy"
          className="size-14 shrink-0 rounded-[10px] bg-fill object-cover"
        />
      )}
      {actions}
    </li>
  );
}
