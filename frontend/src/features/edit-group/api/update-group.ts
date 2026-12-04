import type { GroupDto } from '@/entities/group';
import { http } from '@/shared/api';
import type { Currency } from '@/shared/lib/money';

export interface UpdateGroupInput {
  name?: string;
  budgetMinor?: number;
  currency?: Currency;
  drawAt?: string;
  exchangeAt?: string;
}

export const updateGroup = (groupId: string, input: UpdateGroupInput) =>
  http<{ group: GroupDto }>(`/groups/${groupId}`, {
    method: 'PATCH',
    body: {
      ...(input.name !== undefined && { name: input.name.trim() }),
      ...(input.budgetMinor !== undefined && { budget_minor: input.budgetMinor }),
      ...(input.currency !== undefined && { currency: input.currency }),
      ...(input.drawAt !== undefined && { draw_at: input.drawAt }),
      ...(input.exchangeAt !== undefined && { exchange_at: input.exchangeAt }),
    },
  });

export const deleteGroup = (groupId: string) => http<void>(`/groups/${groupId}`, { method: 'DELETE' });
