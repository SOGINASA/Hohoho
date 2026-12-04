import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { drawAsOrganizer, renderApp, signInAs } from '../render-with-providers';
import { server } from '../mocks/server';

describe('[ML] помощник подарка', () => {
  it('ошибка модели не ломает экран и предлагает спросить в чате', async () => {
    await drawAsOrganizer();
    await signInAs('boris');
    server.use(
      http.post('*/api/groups/:groupId/gift-assessment', () =>
        HttpResponse.json({ error: 'ML timeout' }, { status: 503 }),
      ),
    );
    const { user } = renderApp('/groups/g1/gift-assistant');
    await user.type(await screen.findByLabelText('Что думаешь подарить'), 'Настолка');
    await user.click(screen.getByRole('button', { name: 'Проверить по вишлисту' }));
    expect(await screen.findByText(/Помощник сейчас не отвечает/)).toBeInTheDocument();
    expect(screen.getByText(/можно спросить у получателя в чате/)).toBeInTheDocument();
  });

  it('пустое описание не отправляется', async () => {
    await drawAsOrganizer();
    await signInAs('boris');
    const { user } = renderApp('/groups/g1/gift-assistant');
    await user.click(await screen.findByRole('button', { name: 'Проверить по вишлисту' }));
    expect(screen.getByText('Опиши подарок хотя бы парой слов')).toBeInTheDocument();
  });
});
