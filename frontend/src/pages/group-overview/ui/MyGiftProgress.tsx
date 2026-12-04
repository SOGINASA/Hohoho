import { GiftStatusBadge, useMyGiftStatusesQuery } from '@/entities/gift';
import { MarkPurchasedButton } from '@/features/mark-gift-purchased';
import { MarkReceivedButton } from '@/features/mark-gift-received';
import { paths } from '@/shared/routes';
import { ButtonLink } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Section } from '@/shared/ui/page';
import { Skeleton } from '@/shared/ui/skeleton';

/** «Куплено» — про подарок, который дарю я; «Получено» — про подарок мне */
export function MyGiftProgress({ groupId }: { groupId: string }) {
  const gifts = useMyGiftStatusesQuery(groupId);
  if (gifts.isPending) return <Skeleton className="h-40" />;
  if (gifts.isError) return null;
  const { outgoing, incoming } = gifts.data;

  return (
    <Section title="Мои подарки">
      <div className="grid gap-3 sm:grid-cols-2">
        <Card variant="flat" className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-sans text-base font-semibold">Я дарю</h3>
            <GiftStatusBadge direction="outgoing" status={outgoing} />
          </div>
          <MarkPurchasedButton groupId={groupId} purchased={outgoing !== 'pending'} />
          <ButtonLink to={paths.recipient(groupId)} variant="ghost" size="sm" className="self-start">
            Кому и что
          </ButtonLink>
        </Card>
        <Card variant="flat" className="flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-sans text-base font-semibold">Мне дарят</h3>
            <GiftStatusBadge direction="incoming" status={incoming} />
          </div>
          <MarkReceivedButton groupId={groupId} received={incoming === 'received'} />
          <ButtonLink to={paths.chat(groupId)} variant="ghost" size="sm" className="self-start">
            Написать Санте
          </ButtonLink>
        </Card>
      </div>
    </Section>
  );
}
