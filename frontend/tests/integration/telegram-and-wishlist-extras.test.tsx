import { screen, waitFor } from '@testing-library/react';
import { tokenMemory } from '@/shared/auth';
import { API, drawAsOrganizer, renderApp, signInAs } from '../render-with-providers';

const post = (path: string, token: string | null, body?: unknown) =>
  fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('Telegram', () => {
  it('ссылка на бота → после Start аккаунт помечен как подключённый', async () => {
    const boris = await signInAs('boris');
    const link = (await (await post('/auth/telegram/link', boris.access_token)).json()) as { url: string };
    expect(link.url).toMatch(/^https:\/\/t\.me\/.+\?start=/);
    const me = (await (
      await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${boris.access_token}` } })
    ).json()) as { data: { user: { telegram_connected: boolean } } };
    expect(me.data.user.telegram_connected).toBe(true);
  });

  it('Telegram в уведомлениях нельзя выбрать без привязки', async () => {
    const gosha = await signInAs('gosha');
    const response = await fetch(`${API}/auth/notifications`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gosha.access_token}` },
      body: JSON.stringify({ notification_channel: 'telegram' }),
    });
    expect(response.status).toBe(409);
  });

  it('вход из Mini App по initData', async () => {
    const initData = new URLSearchParams({ user: JSON.stringify({ id: 100001, first_name: 'Айгерим' }) });
    const response = await post('/auth/telegram', null, { init_data: initData.toString() });
    const body = (await response.json()) as { user: { email: string }; access_token: string };
    expect(body.user.email).toBe('aigerim@demo.kz');
    expect(body.access_token).toBeTruthy();
  });

  it('в профиле можно подключить бота', async () => {
    await signInAs('boris');
    const { user } = renderApp('/profile');
    await user.click(await screen.findByRole('button', { name: /Подключить Telegram/ }));
    expect(await screen.findByRole('link', { name: /Открыть бота/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^https:\/\/t\.me\//),
    );
  });
});

describe('вишлист: ссылка и интересы', () => {
  it('по ссылке подставляется название и цена', async () => {
    await signInAs('gosha');
    const { user } = renderApp('/groups/g1/wishlist');
    await user.click(await screen.findByRole('button', { name: /Написать желание/ }));
    await user.type(
      screen.getByLabelText(/Ссылка на товар/),
      'https://kaspi.kz/shop/p/nastolnaya-lampa-102030/',
    );
    await waitFor(() => expect(screen.getByLabelText('Что хочешь')).toHaveValue('Nastolnaya lampa'), {
      timeout: 3000,
    });
    await user.click(screen.getByRole('button', { name: 'Добавить в список' }));
    expect(await screen.findByText(/≈ 12\s?900/)).toBeInTheDocument();
  });

  it('интересы видит Санта', async () => {
    await drawAsOrganizer('g1');
    const pairs = ['organizer', 'boris', 'vika', 'gosha'] as const;
    // ищем того, кто дарит Боре: у Бори в сиде заполнены интересы
    for (const who of pairs) {
      const session = await signInAs(who);
      const response = await fetch(`${API}/groups/g1/recipient`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const { recipient } = (await response.json()) as {
        recipient: { display_name: string; wishlist: { interests: string } };
      };
      tokenMemory.clear();
      if (recipient.display_name !== 'Боря') continue;
      expect(recipient.wishlist.interests).toBe('настолки, походы, чай');
      await signInAs(who);
      const { user } = renderApp('/groups/g1/recipient');
      await user.click(await screen.findByRole('button', { name: 'Вскрыть' }));
      expect(await screen.findByText('настолки, походы, чай')).toBeInTheDocument();
      return;
    }
    throw new Error('никто не дарит Боре');
  });
});
