import { screen } from '@testing-library/react';
import { renderApp, signInAs } from '../render-with-providers';

describe('вишлист', () => {
  it('добавить желание и увидеть его в списке', async () => {
    await signInAs('gosha');
    const { user } = renderApp('/groups/g1/wishlist');
    await user.click(await screen.findByRole('button', { name: /Написать желание/ }));
    await user.type(screen.getByLabelText('Что хочешь'), 'Шарф в клетку');
    await user.type(screen.getByLabelText(/Ссылка на товар/), 'kaspi.kz/shop/p/sharf-1');
    await user.click(screen.getByRole('button', { name: 'Добавить в список' }));
    expect(await screen.findByText('Шарф в клетку')).toBeInTheDocument();
    expect(screen.getByText('kaspi.kz')).toBeInTheDocument();
  });

  it('не даёт сохранить пустое желание и кривую ссылку, текст не теряется', async () => {
    await signInAs('gosha');
    const { user } = renderApp('/groups/g1/wishlist');
    await user.click(await screen.findByRole('button', { name: /Написать желание/ }));
    await user.type(screen.getByLabelText(/Ссылка на товар/), 'купить носки');
    await user.click(screen.getByRole('button', { name: 'Добавить в список' }));
    expect(screen.getByText(/Напиши, что хочешь/)).toBeInTheDocument();
    expect(screen.getByText('Это не похоже на ссылку')).toBeInTheDocument();
    expect(screen.getByLabelText(/Ссылка на товар/)).toHaveValue('купить носки');
  });
});
