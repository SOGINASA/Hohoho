import { screen, waitFor, within } from '@testing-library/react';
import { relativeTime } from '@/entities/notification';
import { API, renderApp, signInAs } from '../render-with-providers';

describe('центр уведомлений', () => {
  it('колокольчик показывает новое, шторка — список, после закрытия всё прочитано', async () => {
    const { access_token } = await signInAs('organizer');
    const { user } = renderApp('/groups');

    const bell = await screen.findByRole('button', { name: /Уведомления: \d+ нов/ });
    await user.click(bell);
    const sheet = await screen.findByRole('dialog', { name: 'Уведомления' });
    expect(within(sheet).getByText(/Жеребьёвка прошла/)).toBeInTheDocument();
    expect(within(sheet).getAllByText(/Семья/).length).toBeGreaterThan(0);

    await user.click(within(sheet).getByRole('button', { name: 'Закрыть' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Уведомления' })).toBeInTheDocument());

    const response = await fetch(`${API}/notifications`, {
      headers: { Authorization: `Bearer ${access_token}` },
    });
    expect(((await response.json()) as { unread_count: number }).unread_count).toBe(0);
  });

  it('пуш в моках недоступен — вместо переключателя пояснение, запрос разрешения не всплывает', async () => {
    await signInAs('boris');
    const { user } = renderApp('/groups');
    await user.click(await screen.findByRole('button', { name: /Уведомления/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Уведомления' });
    expect(await within(sheet).findByText(/не умеет присылать уведомления/)).toBeInTheDocument();
    expect(within(sheet).queryByRole('switch')).not.toBeInTheDocument();
  });

  it('относительное время', () => {
    const now = Date.parse('2026-12-20T12:00:00+05:00');
    expect(relativeTime('2026-12-20T11:59:40+05:00', now)).toBe('только что');
    expect(relativeTime('2026-12-20T11:48:00+05:00', now)).toBe('12 мин назад');
    expect(relativeTime('2026-12-20T09:00:00+05:00', now)).toBe('3 ч назад');
  });
});

describe('код приглашения', () => {
  it('на карточке собирающейся группы копируется одной кнопкой, карточка остаётся ссылкой', async () => {
    await signInAs('boris');
    const { user } = renderApp('/groups');

    const copy = await screen.findByRole('button', { name: 'Скопировать код приглашения K7MQX4' });
    await user.click(copy);
    // userEvent подставляет свой буфер обмена — читаем из него
    expect(await navigator.clipboard.readText()).toBe('K7MQX4');
    expect(await screen.findByText('Скопировано')).toBeInTheDocument();
    // У группы после жеребьёвки кнопки нет — звать уже некого
    expect(screen.queryByRole('button', { name: /F4MLY8/ })).not.toBeInTheDocument();
    const card = copy.closest('.perforated')!;
    expect(within(card as HTMLElement).getByRole('link', { name: 'Офис, 3 этаж' })).toHaveAttribute(
      'href',
      '/groups/g1',
    );
    expect(card.querySelector('a button')).toBeNull();
  });
});
