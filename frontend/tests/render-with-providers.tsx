import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '@/app/router/router';
import { SessionLifecycle } from '@/app/session/SessionLifecycle';
import { createQueryClient } from '@/shared/api';
import { tokenMemory, useViewerStore } from '@/shared/auth';
import { ToastViewport } from '@/shared/ui/toast';
import { users, type DemoUser } from './fixtures/users';

export const API = 'http://localhost:3000/api';

/** Войти как демо-пользователь напрямую через мок-API, минуя форму */
export async function signInAs(who: DemoUser) {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: users[who].email, password: users[who].password }),
  });
  const data = (await response.json()) as {
    access_token: string;
    refresh_token: string;
    user: { id: string };
  };
  tokenMemory.setAccess(data.access_token);
  tokenMemory.setRefresh(data.refresh_token);
  useViewerStore.getState().setViewerId(data.user.id);
  return data;
}

/** Полное приложение на нужном маршруте, со своим QueryClient — как в браузере */
export function renderApp(path: string) {
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false, staleTime: 0 } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  const view = render(
    <QueryClientProvider client={queryClient}>
      <SessionLifecycle>
        <RouterProvider router={router} />
        <ToastViewport />
      </SessionLifecycle>
    </QueryClientProvider>,
  );
  return { ...view, user, router, queryClient };
}

/** Запустить жеребьёвку от имени организатора через API */
export async function drawAsOrganizer(groupId = 'g1') {
  const { access_token } = await signInAs('organizer');
  await fetch(`${API}/groups/${groupId}/draw`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${access_token}` },
  });
  tokenMemory.clear();
}
