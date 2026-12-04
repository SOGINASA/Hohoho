import { runDraw } from './draw';

const ids = ['a', 'b', 'c', 'd', 'e'];
const names = { a: 'Аня', b: 'Боря', c: 'Вика', d: 'Гоша', e: 'Дана' };

describe('runDraw', () => {
  it('каждый дарит одному и получает от одного, себе никто не дарит', () => {
    for (let run = 0; run < 50; run++) {
      const result = runDraw(ids, [], names);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect([...result.pairs.keys()].sort()).toEqual(ids);
      expect(new Set(result.pairs.values()).size).toBe(ids.length);
      for (const [giver, recipient] of result.pairs) expect(giver).not.toBe(recipient);
    }
  });

  it('соблюдает исключения', () => {
    for (let run = 0; run < 50; run++) {
      const result = runDraw(
        ids,
        [
          ['a', 'b'],
          ['c', 'd'],
        ],
        names,
      );
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.pairs.get('a')).not.toBe('b');
      expect(result.pairs.get('b')).not.toBe('a');
      expect(result.pairs.get('c')).not.toBe('d');
      expect(result.pairs.get('d')).not.toBe('c');
    }
  });

  it('понятно объясняет, почему невозможно', () => {
    const result = runDraw(['a', 'b', 'c', 'd'], [['a', 'b', 'c']], names);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toContain('Аня, Боря и Вика не могут дарить друг другу');
    expect(result.reason).toContain('только Гоша');
  });

  it('меньше трёх — нельзя', () => {
    expect(runDraw(['a', 'b'], [], names).ok).toBe(false);
  });
});
