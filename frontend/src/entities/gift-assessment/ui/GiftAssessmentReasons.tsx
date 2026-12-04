import { Icon, type IconName } from '@/shared/ui/icon';
import type { GiftAssessment, ReasonKind } from '../model/gift-assessment.types';

const look: Record<ReasonKind, { icon: IconName; className: string }> = {
  match: { icon: 'check', className: 'text-success' },
  conflict: { icon: 'close', className: 'text-danger' },
  budget: { icon: 'mandarin', className: 'text-warning' },
  note: { icon: 'edit', className: 'text-muted' },
};

export function GiftAssessmentReasons({ reasons }: { reasons: GiftAssessment['reasons'] }) {
  return (
    <ul className="flex flex-col gap-2">
      {reasons.map((reason, index) => (
        <li key={index} className="flex gap-2">
          <Icon
            name={look[reason.kind].icon}
            size={20}
            className={`mt-0.5 shrink-0 ${look[reason.kind].className}`}
          />
          <span>{reason.text}</span>
        </li>
      ))}
    </ul>
  );
}
