import { useTranslation } from '@/shared/lib/i18n';
import { useState } from 'react';
import { celebrate } from '@/shared/lib/celebrate';
import { useParams } from 'react-router';
import { envelopeSeen, RecipientCard, useMyRecipientQuery } from '@/entities/assignment';
import { useMyGiftStatusesQuery } from '@/entities/gift';
import { useGroupQuery } from '@/entities/group';
import { MarkPurchasedButton } from '@/features/mark-gift-purchased';
import { useViewerId } from '@/shared/auth';
import { featureFlags } from '@/shared/config';
import { formatDateHuman } from '@/shared/lib/date';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { formatBudget } from '@/shared/lib/money';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Icon } from '@/shared/ui/icon';
import { PageContainer } from '@/shared/ui/page';
import { Skeleton } from '@/shared/ui/skeleton';
import { Envelope } from './Envelope';
import { RecipientWishlist } from './RecipientWishlist';

export function RecipientPage() {
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const viewerId = useViewerId() ?? '';
  const { data: group } = useGroupQuery(groupId);
  const recipient = useMyRecipientQuery(groupId);
  const gifts = useMyGiftStatusesQuery(groupId, Boolean(recipient.data));
  const [opened, setOpened] = useState(() => envelopeSeen.get(viewerId, groupId));
  const [justOpened, setJustOpened] = useState(false);
  // В заголовке вкладки имени получателя нет: вкладку видят все, кто рядом
  useDocumentTitle([t('Получатель'), group?.name]);

  if (!group || recipient.isPending) {
    return (
      <PageContainer>
        <Skeleton className="mx-auto h-48 max-w-xs" />
      </PageContainer>
    );
  }
  if (recipient.isError) {
    return (
      <PageContainer>
        <ErrorState error={recipient.error} onRetry={() => void recipient.refetch()} />
      </PageContainer>
    );
  }

  if (!recipient.data) {
    return (
      <PageContainer>
        <EmptyState
          illustration="beforeDraw"
          title={t('Бумажки ещё в шапке')}
          action={
            <ButtonLink to={paths.wishlist(groupId)} variant="secondary">
              {t('Пока заполнить свой вишлист')}
            </ButtonLink>
          }
        >
          {t('Жеребьёвка')} {formatDateHuman(group.drawAt, group.timezone)}
          {t('. После неё здесь появится имя того, кому ты даришь.')}
        </EmptyState>
      </PageContainer>
    );
  }

  if (!opened) {
    return (
      <PageContainer>
        <Envelope
          onOpen={() => {
            envelopeSeen.set(viewerId, groupId);
            setJustOpened(true);
            setOpened(true);
            // Конфетти — когда бумажка развернётся и станет видно имя
            setTimeout(() => celebrate(), 450);
          }}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <div className="flex flex-col gap-10">
        <RecipientCard recipient={recipient.data} unfold={justOpened} />

        <div className="flex flex-col gap-3 rounded-[var(--radius-card)] bg-raised p-4 shadow-card">
          <p>
            {t('Бюджет')} <b className="font-semibold">{formatBudget(group.budget)}</b>
            {t(', вручение')} {formatDateHuman(group.exchangeAt, group.timezone)}.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {gifts.data && (
              <MarkPurchasedButton groupId={groupId} purchased={gifts.data.outgoing !== 'pending'} />
            )}
            <ButtonLink to={paths.chatWith(groupId, 'recipient')} variant="ghost">
              <Icon name="mitten" size={20} /> {t('Спросить анонимно')}
            </ButtonLink>
            {featureFlags.giftAssistant && (
              <ButtonLink to={paths.giftAssistant(groupId)} variant="ghost">
                {t('Проверить идею подарка')}
              </ButtonLink>
            )}
          </div>
        </div>

        <RecipientWishlist groupId={groupId} />
      </div>
    </PageContainer>
  );
}
