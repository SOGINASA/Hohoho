import { Badge } from '@/shared/ui/badge';
import type { IconName } from '@/shared/ui/icon';
import { phaseLabel, type GroupPhase } from '../model/group.types';

const look: Record<GroupPhase, { tone: 'neutral' | 'accent' | 'success' | 'night'; icon: IconName }> = {
  gathering: { tone: 'neutral', icon: 'hat' },
  drawn: { tone: 'accent', icon: 'gift' },
  exchanged: { tone: 'success', icon: 'giftOpen' },
  archived: { tone: 'neutral', icon: 'clock' },
};

export function GroupPhaseBadge({ phase }: { phase: GroupPhase }) {
  return (
    <Badge tone={look[phase].tone} icon={look[phase].icon}>
      {phaseLabel[phase]}
    </Badge>
  );
}
