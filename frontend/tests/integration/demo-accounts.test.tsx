import { screen } from '@testing-library/react';
import { renderApp } from '../render-with-providers';

describe('демо-аккаунты на входе', () => {
  it('одно нажатие — и ты в группах под выбранным аккаунтом', async () => {
    const { user, router } = renderApp('/sign-in');
    await user.click(await screen.findByRole('button', { name: 'Войти как Боря' }));
    await screen.findByRole('heading', { level: 1, name: /Группы|Мои группы/ });
    expect(router.state.location.pathname).toBe('/groups');
  });
});
