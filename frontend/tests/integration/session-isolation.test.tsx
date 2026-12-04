import { screen, waitFor } from '@testing-library/react';
import { authEvents } from '@/shared/api';
import { tokenMemory } from '@/shared/auth';
import { renderApp, signInAs } from '../render-with-providers';

describe('смена аккаунта', () => {
  it('после выхода данные прошлого пользователя не показываются следующему', async () => {
    await signInAs('boris');
    const { router, queryClient } = renderApp('/groups/g1/wishlist');
    expect(await screen.findByText('Настолка для двоих')).toBeInTheDocument();

    authEvents.emitSignedOut();
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(tokenMemory.getAccess()).toBeNull();
    // Данные Бори из кэша удалены (ключи с его id пусты)
    const leftovers = queryClient
      .getQueryCache()
      .findAll({ queryKey: ['viewer', 'u2'] })
      .filter((query) => query.state.data !== undefined);
    expect(leftovers).toHaveLength(0);

    await signInAs('vika');
    queryClient.setQueryData(['session'], undefined);
    await queryClient.invalidateQueries({ queryKey: ['session'] });
    await router.navigate('/groups/g1/wishlist');
    expect(await screen.findByText('Скетчбук A5')).toBeInTheDocument();
    expect(screen.queryByText('Настолка для двоих')).not.toBeInTheDocument();
  });

  it('без сессии отправляет на вход и помнит, куда шёл', async () => {
    const { router } = renderApp('/join/K7MQX4');
    await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'));
    expect(router.state.location.search).toBe(`?next=${encodeURIComponent('/join/K7MQX4')}`);
    expect(await screen.findByText('Офис, 3 этаж')).toBeInTheDocument();
  });
});
