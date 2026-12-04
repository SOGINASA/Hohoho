import { tokenMemory } from '@/shared/auth';
import { API, drawAsOrganizer, signInAs } from '../render-with-providers';
import { users } from '../fixtures/users';

const get = async (path: string, token: string) =>
  (await (await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` } })).json()) as {
    gifts: { outgoing: string; incoming: string };
  };

describe('статусы подарка', () => {
  it('«куплено» — у дарителя исходящий, у получателя входящий; «получено» отмечает получатель', async () => {
    await drawAsOrganizer();
    const boris = await signInAs('boris');
    const { recipient } = (await (
      await fetch(`${API}/groups/g1/recipient`, {
        headers: { Authorization: `Bearer ${boris.access_token}` },
      })
    ).json()) as {
      recipient: { display_name: string };
    };
    await fetch(`${API}/groups/g1/gifts/outgoing/purchased`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${boris.access_token}` },
    });
    expect((await get('/groups/g1/gifts', boris.access_token)).gifts.outgoing).toBe('purchased');

    const key = (Object.keys(users) as (keyof typeof users)[]).find(
      (item) => users[item].name === recipient.display_name,
    )!;
    tokenMemory.clear();
    const receiver = await signInAs(key);
    expect((await get('/groups/g1/gifts', receiver.access_token)).gifts.incoming).toBe('purchased');

    await fetch(`${API}/groups/g1/gifts/incoming/received`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${receiver.access_token}` },
    });
    expect((await get('/groups/g1/gifts', receiver.access_token)).gifts.incoming).toBe('received');
    expect((await get('/groups/g1/gifts', boris.access_token)).gifts.outgoing).toBe('received');
  });
});
