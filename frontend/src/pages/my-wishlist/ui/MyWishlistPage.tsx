import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { useParams } from 'react-router';
import { useGroupQuery } from '@/entities/group';
import { useMyWishlistQuery, WishlistItemCard, type WishlistItem } from '@/entities/wishlist';
import {
  DoNotGiftField,
  InterestsField,
  SizesField,
  WishlistItemActions,
  WishlistItemForm,
} from '@/features/edit-wishlist';
import { celebrate } from '@/shared/lib/celebrate';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { formatBudget } from '@/shared/lib/money';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Dialog } from '@/shared/ui/dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Icon } from '@/shared/ui/icon';
import { PageContainer, PageHeader } from '@/shared/ui/page';
import { SkeletonList } from '@/shared/ui/skeleton';
import { toast } from '@/shared/ui/toast';

type Sheet = { mode: 'add' } | { mode: 'edit'; item: WishlistItem } | null;

/** Тетрадный лист в клетку: позиции с рукописными номерами, «что не дарить» — красным карандашом */
export function MyWishlistPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  const wishlist = useMyWishlistQuery(groupId);
  const [sheet, setSheet] = useState<Sheet>(null);
  // Шторка закрывается анимацией: форму держим до конца выезда, чтобы она не мигнула пустой
  const [lastSheet, setLastSheet] = useState<Exclude<Sheet, null>>({ mode: 'add' });
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const openSheet = (next: Exclude<Sheet, null>) => {
    setLastSheet(next);
    setSheet(next);
  };
  const shown = sheet ?? lastSheet;

  const saved = (itemId: string) => {
    const first = shown.mode === 'add' && wishlist.data?.items.length === 0;
    setSheet(null);
    setHighlightId(itemId);
    if (first) celebrate();
    toast(
      shown.mode === 'edit' ? t('Сохранено') : first ? t('Первое желание записано!') : t('Желание добавлено'),
      'success',
    );
  };
  useDocumentTitle([t('Мой вишлист'), group?.name]);

  return (
    <PageContainer>
      <PageHeader
        title={t('Мой вишлист')}
        description={
          group
            ? t('Его увидит только твой Тайный Санта. Бюджет {0}.', formatBudget(group.budget))
            : undefined
        }
      />
      {wishlist.isPending && <SkeletonList rows={3} />}
      {wishlist.isError && <ErrorState error={wishlist.error} onRetry={() => void wishlist.refetch()} />}
      {wishlist.data && (
        <div className="flex flex-col gap-8">
          <Card variant="paper" className="squared relative overflow-hidden px-4 py-3 sm:px-6">
            {wishlist.data.items.length === 0 ? (
              <EmptyState
                illustration="emptyWishlist"
                title={t('Чистый лист')}
                action={
                  <Button onClick={() => openSheet({ mode: 'add' })}>
                    <Icon name="plus" size={20} /> {t('Написать желание')}
                  </Button>
                }
              >
                {t('Напиши хотя бы одно желание, Санте так будет проще.')}
              </EmptyState>
            ) : (
              <>
                <ul className="stagger divide-y divide-line">
                  {wishlist.data.items.map((item, index) => (
                    <WishlistItemCard
                      key={item.id}
                      item={item}
                      index={index}
                      highlight={item.id === highlightId}
                      actions={
                        <WishlistItemActions
                          groupId={groupId}
                          item={item}
                          onEdit={() => openSheet({ mode: 'edit', item })}
                          onRestored={setHighlightId}
                        />
                      }
                    />
                  ))}
                </ul>
                <div className="border-t-[0.5px] border-separator bg-raised py-3">
                  <Button variant="ghost" onClick={() => openSheet({ mode: 'add' })}>
                    <Icon name="plus" size={20} /> {t('Ещё желание')}
                  </Button>
                </div>
              </>
            )}
          </Card>
          <InterestsField groupId={groupId} initial={wishlist.data.interests} />
          <DoNotGiftField groupId={groupId} initial={wishlist.data.doNotGift} />
          <SizesField groupId={groupId} initial={wishlist.data.sizes} />
        </div>
      )}
      <Dialog
        open={sheet !== null}
        onClose={() => setSheet(null)}
        title={shown.mode === 'edit' ? t('Изменить желание') : t('Новое желание')}
        description={shown.mode === 'add' ? t('Вставь ссылку — название и цену подставим сами') : undefined}
      >
        <WishlistItemForm
          key={shown.mode === 'edit' ? shown.item.id : 'new'}
          groupId={groupId}
          item={shown.mode === 'edit' ? shown.item : undefined}
          onDone={saved}
        />
      </Dialog>
    </PageContainer>
  );
}
