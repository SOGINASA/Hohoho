import { screen, within } from '@testing-library/react';
import { API, renderApp, signInAs } from '../render-with-providers';

describe('жеребьёвка с исключениями', () => {
  it('если исключения не дают провести жеребьёвку — понятное сообщение с именами', async () => {
    const { access_token } = await signInAs('organizer');
    await fetch(`${API}/groups/g1/exclusions`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ exclusions: [{ user_ids: ['u1', 'u2', 'u3'] }] }),
    });

    const { user } = renderApp('/groups/g1/draw');
    await user.click(await screen.findByRole('button', { name: 'Тянуть бумажки' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Тянуть' }));

    const alert = await screen.findByText(/Жеребьёвка не сходится/);
    expect(alert).toBeInTheDocument();
    expect(screen.getByText(/Айгерим, Боря и Вика не могут дарить друг другу/)).toBeInTheDocument();
  });

  it('без исключений проходит и ведёт к своему получателю', async () => {
    await signInAs('organizer');
    const { user, router } = renderApp('/groups/g1/draw');
    await user.click(await screen.findByRole('button', { name: 'Тянуть бумажки' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Тянуть' }));
    await screen.findByRole('button', { name: 'Вскрыть' });
    expect(router.state.location.pathname).toBe('/groups/g1/recipient');
  });
});
