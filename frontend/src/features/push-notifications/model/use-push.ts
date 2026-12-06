import { t as translate } from '@/shared/lib/i18n';
import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '@/shared/api';
import { tokenMemory, useViewerId } from '@/shared/auth';
import {
  disablePush,
  enablePush,
  pushState,
  resyncPush,
  sendTestPush,
  type PushState,
} from '@/shared/lib/push';
import { toast } from '@/shared/ui/toast';

export function usePush() {
  const viewerId = useViewerId();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!viewerId) return;
    let alive = true;
    void pushState().then((next) => {
      if (!alive) return;
      setState(next);
      if (next === 'on') void resyncPush(tokenMemory.getRefresh());
    });
    return () => {
      alive = false;
    };
  }, [viewerId]);

  const run = useCallback(async (action: () => Promise<PushState>) => {
    setBusy(true);
    try {
      const next = await action();
      setState(next);
      return next;
    } catch (error) {
      toast(getErrorMessage(error, translate('Не получилось включить уведомления')), 'danger');
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const enable = useCallback(async () => {
    const next = await run(() => enablePush(tokenMemory.getRefresh()));
    if (next === 'on') toast(translate('Уведомления включены'), 'success');
    if (next === 'denied') toast(translate('Уведомления запрещены в настройках браузера'), 'danger');
  }, [run]);

  const disable = useCallback(() => run(disablePush), [run]);

  const test = useCallback(async () => {
    setBusy(true);
    try {
      const { delivered } = await sendTestPush();
      toast(
        delivered
          ? translate('Отправили — проверь уведомления')
          : translate('Устройство не ответило, включи заново'),
      );
      if (!delivered) setState('off');
    } catch (error) {
      toast(getErrorMessage(error), 'danger');
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, enable, disable, test };
}
