import { useTranslation } from '@/shared/lib/i18n';
import {
  isWishlistEmpty,
  useRecipientWishlistQuery,
  WishlistItemCard,
  WishlistPreferences,
} from '@/entities/wishlist';
import { Card } from '@/shared/ui/card';
import { ErrorState } from '@/shared/ui/error-state';
import { Section } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';

export function RecipientWishlist({ groupId }: { groupId: string }) {
  const t = useTranslation();
  const wishlist = useRecipientWishlistQuery(groupId);
  if (wishlist.isPending) return <SkeletonList rows={2} />;
  if (wishlist.isError) return <ErrorState error={wishlist.error} onRetry={() => void wishlist.refetch()} />;

  if (isWishlistEmpty(wishlist.data)) {
    return (
      <Section title={t('Вишлист')}>
        <p className="text-muted">
          {t('Вишлист пока пустой. Спроси в чате — анонимно, твоё имя не покажется.')}
        </p>
      </Section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {wishlist.data.items.length > 0 && (
        <Section title={t('Хочет')}>
          <Card variant="paper" className="squared px-4 py-1 sm:px-6">
            <ul className="divide-y divide-line">
              {wishlist.data.items.map((item, index) => (
                <WishlistItemCard key={item.id} item={item} index={index} />
              ))}
            </ul>
          </Card>
        </Section>
      )}
      <WishlistPreferences wishlist={wishlist.data} />
    </div>
  );
}
