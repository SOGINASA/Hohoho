import { http, isApiError } from '@/shared/api';
import { mapRecipient, type RecipientDto } from '../model/assignment.types';

/** null — жеребьёвки ещё не было (сервер отвечает 404 с code=not_drawn) */
export async function getMyRecipient(groupId: string, signal?: AbortSignal) {
  try {
    const response = await http<{ recipient: RecipientDto }>(`/groups/${groupId}/recipient`, { signal });
    return mapRecipient(response.recipient);
  } catch (error) {
    if (isApiError(error) && error.status === 404 && error.code === 'not_drawn') return null;
    throw error;
  }
}
