import { useTranslation } from '@/shared/lib/i18n';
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
  const t = useTranslation();
  const { groupId = '' } = useParams();
  const { data: group } = useGroupQuery(groupId);
  useDocumentTitle([t('Идея подарка'), group?.name]);
  if (!featureFlags.giftAssistant) return <Navigate to={paths.recipient(groupId)} replace />;
  if (!group) return null;

  return (
    <PageContainer>
      <PageHeader
        title={t('Проверить идею подарка')}
        description={t(
          'Опиши подарок или вставь ссылку. Сравним с вишлистом и списком «что не дарить». Имя получателя никуда не уходит.',
        )}
      />
      {group.phase === 'gathering' ? (
        <p className="text-muted">{t('Сначала дождись жеребьёвки.')}</p>
      ) : (
        <GiftAssessmentForm
          groupId={groupId}
          renderResult={(assessment) => <GiftAssessmentResult assessment={assessment} />}
        />
      )}
    </PageContainer>
  );
}
