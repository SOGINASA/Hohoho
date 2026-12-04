import { http, isApiError, refreshAccessToken } from '@/shared/api';
import { tokenMemory } from '@/shared/auth';
import { mapUser, type Session, type UserDto } from '../model/session.types';

/** null — не вошёл. Access token в памяти теряется при перезагрузке, поэтому сначала пробуем refresh. */
export async function getSession(signal?: AbortSignal): Promise<Session | null> {
  if (!tokenMemory.getAccess()) {
    const restored = await refreshAccessToken();
    if (!restored) return null;
  }
  try {
    const response = await http<{ data: { user: UserDto } }>('/auth/me', { signal });
    return { user: mapUser(response.data.user) };
  } catch (error) {
    if (isApiError(error) && (error.status === 401 || error.status === 404)) {
      tokenMemory.clear();
      return null;
    }
    throw error;
  }
}
