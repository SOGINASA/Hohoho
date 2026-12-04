import type { GroupDto } from '@/entities/group';
import { http } from '@/shared/api';
import type { Currency } from '@/shared/lib/money';

export interface CreateGroupInput {
  name: string;
  budgetMinor: number;
  currency: Currency;
  drawAt: string;
  exchangeAt: string;
}

export const createGroup = (input: CreateGroupInput) =>
  http<{ group: GroupDto }>('/groups', {
    method: 'POST',
    body: {
      name: input.name.trim(),
      budget_minor: input.budgetMinor,
      currency: input.currency,
      draw_at: input.drawAt,
      exchange_at: input.exchangeAt,
    },
  });
