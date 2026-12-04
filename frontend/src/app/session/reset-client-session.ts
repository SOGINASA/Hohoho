import type { QueryClient } from '@tanstack/react-query';
import { clearGiftInput } from '@/features/assess-gift';
import { clearMessageDrafts } from '@/features/send-message';
import { tokenMemory, useViewerStore } from '@/shared/auth';

/**
 * Выход, смена аккаунта, истёкшая сессия (architecture.md, раздел 6):
 * отменить запросы, очистить кэш и приватные черновики, забыть токены.
 * Поздний ответ старой сессии не заполнит данные новой: кэш уже пуст, а ключи содержат viewerId.
 */
export async function resetClientSession(queryClient: QueryClient) {
  await queryClient.cancelQueries();
  tokenMemory.clear();
  useViewerStore.getState().setViewerId(null);
  clearMessageDrafts();
  clearGiftInput();
  // Сессию не удаляем, а обнуляем: подписчики (RequireSession) сразу увидят выход
  queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'session' });
  queryClient.getMutationCache().clear();
  queryClient.setQueryData(['session'], null);
}
