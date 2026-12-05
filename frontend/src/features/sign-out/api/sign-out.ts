import { forgetPushDevice } from '@/shared/lib/push';

/**
 * JWT во Flask-шаблоне без отзыва на сервере: выход — это забыть токены на клиенте.
 * До этого отвязываем устройство от пуша, чтобы уведомления не приходили следующему, кто войдёт.
 */
export async function signOut(): Promise<void> {
  await forgetPushDevice();
}
