import { screen } from '@testing-library/react';
import { tokenMemory, useViewerStore } from '@/shared/auth';
import { API, renderApp } from '../render-with-providers';

async function registerStranger() {
  const response = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'stranger@mail.kz', password: 'secret12', full_name: 'Чужой' }),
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

describe('доступ к чужой группе', () => {
  it('не участник видит понятное «не твоя группа», а не данные', async () => {
    await registerStranger();
    renderApp('/groups/g1');
    expect(await screen.findByText(/Это не твоя группа/)).toBeInTheDocument();
    expect(screen.queryByText('Айгерим')).not.toBeInTheDocument();
  });

  it('API не отдаёт получателя, вишлист и прогресс чужой группы', async () => {
    const { access_token } = await registerStranger();
    const headers = { Authorization: `Bearer ${access_token}` };
    for (const path of [
      '/groups/g1/recipient',
      '/groups/g1/wishlist',
      '/groups/g1/progress',
      '/groups/g1/members',
    ]) {
      const response = await fetch(`${API}${path}`, { headers });
      expect(response.status, path).toBe(403);
    }
  });

  it('участник, но не организатор, не видит прогресс и исключения', async () => {
    const login = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'boris@demo.kz', password: 'demo1234' }),
    });
    const { access_token } = (await login.json()) as { access_token: string };
    const headers = { Authorization: `Bearer ${access_token}` };
    expect((await fetch(`${API}/groups/g1/progress`, { headers })).status).toBe(403);
    expect((await fetch(`${API}/groups/g1/exclusions`, { headers })).status).toBe(403);
  });
});
