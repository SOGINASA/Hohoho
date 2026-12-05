import { http } from '@/shared/api';
import { mapRevealPair, type RevealPair, type RevealPairDto } from '../model/reveal.types';

/** До раскрытия сервер отвечает 403 всем, включая организатора */
export async function getReveal(groupId: string, signal?: AbortSignal): Promise<RevealPair[]> {
  const response = await http<{ pairs: RevealPairDto[] }>(`/groups/${groupId}/reveal`, { signal });
  return response.pairs.map(mapRevealPair);
}
