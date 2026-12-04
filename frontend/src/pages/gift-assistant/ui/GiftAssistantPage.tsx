import { Navigate, useParams } from 'react-router';
import { GiftAssessmentResult } from '@/entities/gift-assessment';
import { useGroupQuery } from '@/entities/group';
import { GiftAssessmentForm } from '@/features/assess-gift';
import { featureFlags } from '@/shared/config';
import { useDocumentTitle } from '@/shared/lib/document-title';
import { paths } from '@/shared/routes';
import { PageContainer, PageHeader } from '@/shared/ui/page';

/** [ML] Бонус: проверить идею подарка по вишлисту получателя. Без значков-искорок — это записка, а не магия. */
export function GiftAssistantPage() {
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  useDocumentTitle(['Идея подарка', group?.name]);
  if (!featureFlags.giftAssistant) return <Navigate to={paths.recipient(groupId)} replace />;
  if (!group) return null;

  return (
    <PageContainer>
      <PageHeader
        title="Проверить идею подарка"
        description="Опиши подарок или вставь ссылку. Сравним с вишлистом и списком «что не дарить». Имя получателя никуда не уходит."
      />
      {group.phase === 'gathering' ? (
        <p className="text-muted">Сначала дождись жеребьёвки.</p>
      ) : (
        <GiftAssessmentForm
          groupId={groupId}
          renderResult={(assessment) => <GiftAssessmentResult assessment={assessment} />}
        />
      )}
    </PageContainer>
  );
}
