import { Card } from '@/shared/ui/card';
import type { GiftAssessment } from '../model/gift-assessment.types';
import { GiftAssessmentReasons } from './GiftAssessmentReasons';
import { GiftMatchScore } from './GiftMatchScore';

/** Результат оформлен как записка от друга, без значков-искорок (раздел 2) */
export function GiftAssessmentResult({ assessment }: { assessment: GiftAssessment }) {
  return (
    <Card variant="paper" className="flex flex-col gap-4 p-5" aria-live="polite">
      <GiftMatchScore score={assessment.score} verdict={assessment.verdict} />
      <GiftAssessmentReasons reasons={assessment.reasons} />
      {assessment.limitations && <p className="text-sm text-muted">{assessment.limitations}</p>}
    </Card>
  );
}
