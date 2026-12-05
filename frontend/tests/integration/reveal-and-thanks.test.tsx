import { screen, within } from '@testing-library/react';
import { tokenMemory } from '@/shared/auth';
import { API, drawAsOrganizer, renderApp, signInAs } from '../render-with-providers';

const call = (path: string, token: string, init: RequestInit = {}) =>
  fetch(`${API}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, ...init.headers } });

const json = (body: unknown): RequestInit => ({
  method: 'PUT',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

describe('раскрытие пар', () => {
  it('до раскрытия пары закрыты всем, даже организатору', async () => {
    const organizer = await signInAs('organizer');
    const response = await call('/groups/g2/reveal', organizer.access_token);
    expect(response.status).toBe(403);
    const body = (await response.json()) as { pairs?: unknown };
    expect(body.pairs).toBeUndefined();
  });

  it('раньше дня вручения раскрыть нельзя', async () => {
    await drawAsOrganizer('g1');
    const organizer = await signInAs('organizer');
    const response = await call('/groups/g1/reveal', organizer.access_token, { method: 'POST' });
    expect(response.status).toBe(409);
  });

  it('раскрывает только организатор; после этого пары видят все', async () => {
    const boris = await signInAs('boris');
    expect((await call('/groups/g2/reveal', boris.access_token, { method: 'POST' })).status).toBe(403);
    const vote = await call('/groups/g2/reveal/vote', boris.access_token, json({ vote: false }));
    expect(((await vote.json()) as { reveal: { votes: number } }).reveal.votes).toBe(0);

    tokenMemory.clear();
    const organizer = await signInAs('organizer');
    expect((await call('/groups/g2/reveal', organizer.access_token, { method: 'POST' })).status).toBe(200);

    tokenMemory.clear();
    const vika = await signInAs('vika');
    const { pairs } = (await (await call('/groups/g2/reveal', vika.access_token)).json()) as {
      pairs: { giver: { display_name: string }; recipient: { display_name: string } }[];
    };
    expect(pairs).toHaveLength(3);
    expect(pairs.map((pair) => `${pair.giver.display_name}→${pair.recipient.display_name}`)).toContain(
      'Айгерим→Боря',
    );
  });

  it('организатор раскрывает из группы и видит бумажки; «Показать всех сразу» открывает все', async () => {
    await signInAs('organizer');
    const { user } = renderApp('/groups/g2');
    await user.click(await screen.findByRole('button', { name: /Раскрыть пары/ }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Раскрыть' }));
    expect(await screen.findByRole('heading', { name: 'Кто кому дарил', level: 1 })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Показать всех сразу' }));
    expect(screen.getByRole('article', { name: 'Айгерим — Санта для Боря' })).toBeInTheDocument();
    expect(screen.getAllByRole('article', { name: /Санта для/ })).toHaveLength(3);
    // спасибо от Бори видно на его бумажке
    expect(screen.getByText(/Настолка — огонь/)).toBeInTheDocument();
  });
});

describe('спасибо Санте', () => {
  it('нельзя до «получено»; после — Санта видит спасибо, а имя Санты получатель не узнаёт', async () => {
    // В «Семье» Вика дарит Айгерим (получено), Боря дарит Вике (только куплено)
    const vika = await signInAs('vika');
    const early = new FormData();
    early.append('text', 'Спасибо!');
    expect((await call('/groups/g2/thanks', vika.access_token, { method: 'POST', body: early })).status).toBe(
      409,
    );

    tokenMemory.clear();
    const organizer = await signInAs('organizer');
    const form = new FormData();
    form.append('text', 'Очень тёплый шарф, спасибо!');
    const sent = await call('/groups/g2/thanks', organizer.access_token, { method: 'POST', body: form });
    expect(sent.status).toBe(201);
    const mine = (await (await call('/groups/g2/gifts', organizer.access_token)).json()) as {
      gifts: Record<string, unknown>;
    };
    expect(mine.gifts.thanks_sent).toMatchObject({ text: 'Очень тёплый шарф, спасибо!' });
    expect(JSON.stringify(mine)).not.toContain('Вика');

    tokenMemory.clear();
    const santa = await signInAs('vika');
    const gifts = (await (await call('/groups/g2/gifts', santa.access_token)).json()) as {
      gifts: { thanks_received: { text: string } | null };
    };
    expect(gifts.gifts.thanks_received?.text).toBe('Очень тёплый шарф, спасибо!');
  });

  it('получатель пишет спасибо из группы', async () => {
    await signInAs('organizer');
    const { user } = renderApp('/groups/g2');
    await user.click(await screen.findByRole('button', { name: /Сказать спасибо/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Что хочешь сказать'), 'Шарф — топ');
    await user.click(within(dialog).getByRole('button', { name: 'Отправить' }));
    expect(await screen.findByText('Твоё спасибо Санте')).toBeInTheDocument();
    expect(screen.getByText('«Шарф — топ»')).toBeInTheDocument();
  });
});
