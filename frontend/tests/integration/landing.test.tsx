import { screen } from '@testing-library/react';
import { renderApp, signInAs } from '../render-with-providers';

describe('главная страница проекта', () => {
  it('открывается без входа и ведёт к регистрации', async () => {
    renderApp('/');
    expect(
      await screen.findByRole('heading', { level: 1, name: /Тайный Санта без бумажек/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole('table', { name: /Кто какие данные видит/ })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Создать группу' })[0]).toHaveAttribute('href', '/sign-up');
  });

  it('после входа ведёт в свои группы', async () => {
    await signInAs('boris');
    renderApp('/');
    expect(await screen.findByRole('link', { name: 'Мои группы' })).toHaveAttribute('href', '/groups');
  });
});
