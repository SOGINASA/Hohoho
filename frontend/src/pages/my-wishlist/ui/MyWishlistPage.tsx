import { useState } from 'react';
import { useParams } from 'react-router';
import { useGroupQuery } from '@/entities/group';
import { useMyWishlistQuery, WishlistItemCard } from '@/entities/wishlist';
import {
  DoNotGiftField,
  InterestsField,
  SizesField,
  WishlistItemActions,
  WishlistItemForm,
} from '@/features/edit-wishlist';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { formatBudget } from '@/shared/lib/money';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Icon } from '@/shared/ui/icon';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';

/** Тетрадный лист в клетку: позиции с рукописными номерами, «что не дарить» — красным карандашом */
export function MyWishlistPage() {
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  const wishlist = useMyWishlistQuery(groupId);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  useDocumentTitle(['Мой вишлист', group?.name]);

  return (
    <PageContainer>
      <PageHeader
        title="Мой вишлист"
        description={
          group ? `Его увидит только твой Тайный Санта. Бюджет ${formatBudget(group.budget)}.` : undefined
        }
      />
      {wishlist.isPending && <SkeletonList rows={3} />}
      {wishlist.isError && <ErrorState error={wishlist.error} onRetry={() => void wishlist.refetch()} />}
      {wishlist.data && (
        <div className="flex flex-col gap-8">
          <Card variant="paper" className="squared relative overflow-hidden px-4 py-3 sm:px-6">
            {wishlist.data.items.length === 0 && !adding ? (
              <EmptyState
                illustration="emptyWishlist"
                title="Чистый лист"
                action={
                  <Button onClick={() => setAdding(true)}>
                    <Icon name="plus" size={20} /> Написать желание
                  </Button>
                }
              >
                Напиши хотя бы одно желание, Санте так будет проще.
              </EmptyState>
            ) : (
              <>
                <ul className="divide-y divide-line">
                  {wishlist.data.items.map((item, index) =>
                    editingId === item.id ? (
                      <li key={item.id} className="bg-raised py-4">
                        <WishlistItemForm groupId={groupId} item={item} onDone={() => setEditingId(null)} />
                      </li>
                    ) : (
                      <WishlistItemCard
                        key={item.id}
                        item={item}
                        index={index}
                        actions={
                          <WishlistItemActions
                            groupId={groupId}
                            itemId={item.id}
                            title={item.title}
                            onEdit={() => setEditingId(item.id)}
                          />
                        }
                      />
                    ),
                  )}
                </ul>
                <div className="border-t-[0.5px] border-separator bg-raised py-4">
                  {adding ? (
                    <WishlistItemForm groupId={groupId} onDone={() => setAdding(false)} />
                  ) : (
                    <Button variant="ghost" onClick={() => setAdding(true)}>
                      <Icon name="plus" size={20} /> Ещё желание
                    </Button>
                  )}
                </div>
              </>
            )}
          </Card>
          <InterestsField groupId={groupId} initial={wishlist.data.interests} />
          <DoNotGiftField groupId={groupId} initial={wishlist.data.doNotGift} />
          <SizesField groupId={groupId} initial={wishlist.data.sizes} />
        </div>
      )}
    </PageContainer>
  );
}
