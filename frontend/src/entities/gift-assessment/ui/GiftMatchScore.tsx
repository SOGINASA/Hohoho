import { useTranslation } from '@/shared/lib/i18n';
import type { AssessmentVerdict } from '../model/gift-assessment.types';
import { verdictLabel } from '../model/gift-assessment.types';

export function GiftMatchScore({ score, verdict }: { score: number; verdict: AssessmentVerdict }) {
  const t = useTranslation();
  const color = verdict === 'good' ? 'text-success' : verdict === 'maybe' ? 'text-warning' : 'text-danger';
  return (
    <div className="flex items-baseline gap-3">
      <span className={`font-display text-5xl font-semibold tabular ${color}`}>{score}</span>
      <span className="text-muted">
        {t('из 100 ·')} {t(verdictLabel[verdict])}
      </span>
    </div>
  );
}
