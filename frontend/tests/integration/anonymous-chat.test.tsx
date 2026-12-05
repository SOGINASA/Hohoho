import { screen } from '@testing-library/react';
import { tokenMemory } from '@/shared/auth';
import { API, drawAsOrganizer, renderApp, signInAs } from '../render-with-providers';
import { users } from '../fixtures/users';
import { sampleMessages } from '../fixtures/conversations';

const names = Object.values(users).map((user) => user.name);

async function api<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  });
  return (await response.json()) as T;
}

describe('анонимность', () => {
  it('ни один ответ API не раскрывает получателю имя Санты', async () => {
    await drawAsOrganizer();
    const boris = await signInAs('boris');
    const { conversations } = await api<{ conversations: { id: string; my_role: string }[] }>(
      '/groups/g1/conversations',
      boris.access_token,
    );
    const toRecipient = conversations.find((item) => item.my_role === 'giver')!;
    await api(`/conversations/${toRecipient.id}/messages`, boris.access_token, {
      method: 'POST',
      body: JSON.stringify({ text: sampleMessages.fromSanta, client_id: 'x1' }),
    });

    // Находим, кому дарит Боря, и смотрим его сторону
    const recipient = await api<{ recipient: { display_name: string } }>(
      '/groups/g1/recipient',
      boris.access_token,
    );
    const recipientKey = (Object.keys(users) as (keyof typeof users)[]).find(
      (key) => users[key].name === recipient.recipient.display_name,
    )!;
    tokenMemory.clear();
    const other = await signInAs(recipientKey);
    const list = await api<unknown>('/groups/g1/conversations', other.access_token);
    const fromSanta = (list as { conversations: { id: string; my_role: string }[] }).conversations.find(
      (item) => item.my_role === 'recipient',
    )!;
    const messages = await api<unknown>(`/conversations/${fromSanta.id}/messages`, other.access_token);

    const raw = JSON.stringify([fromSanta, messages]);
    expect(raw).toContain(sampleMessages.fromSanta);
    expect(raw).not.toContain('Боря');
    expect(raw).not.toContain('u2');
  });

  it('организатор не получает чужие пары: в прогрессе только числа', async () => {
    await drawAsOrganizer();
    const organizer = await signInAs('organizer');
    const progress = JSON.stringify(await api('/groups/g1/progress', organizer.access_token));
    for (const name of names) expect(progress).not.toContain(name);
    expect(progress).toMatch(/"total":4/);
  });

  it('получатель видит варежку и «Мне дарит Санта», без имени', async () => {
    await drawAsOrganizer();
    await signInAs('vika');
    const { user } = renderApp('/groups/g1/chat');
    await user.click(await screen.findByRole('link', { name: /Мне дарит Санта/ }));
    expect(await screen.findByText('Твой Тайный Санта')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Тайный Санта' })).toBeInTheDocument();
  });
});

describe('нужный диалог по ссылке', () => {
  it('«Написать Санте» открывает диалог с Сантой, «Спросить анонимно» — с получателем', async () => {
    await drawAsOrganizer();
    await signInAs('boris');
    const { router } = renderApp('/groups/g1/chat?with=santa');
    expect(await screen.findByText('Твой Тайный Санта')).toBeInTheDocument();
    const santaPath = router.state.location.pathname;

    await router.navigate('/groups/g1/chat?with=recipient');
    expect(await screen.findByText('Не знает, что пишешь ты')).toBeInTheDocument();
    expect(router.state.location.pathname).not.toBe(santaPath);
  });
});
