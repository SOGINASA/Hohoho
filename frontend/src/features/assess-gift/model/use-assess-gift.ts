import { useMutation } from '@tanstack/react-query';
import { mapGiftAssessment } from '@/entities/gift-assessment';
import { assessGift } from '../api/assess-gift';
import type { GiftInput } from './gift-input.types';

export function useAssessGift(groupId: string) {
  return useMutation({
    mutationFn: async (input: GiftInput) => mapGiftAssessment((await assessGift(groupId, input)).assessment),
  });
}
