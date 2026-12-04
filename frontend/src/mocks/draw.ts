/**
 * Жеребьёвка с исключениями для мок-сервера. Настоящая жеребьёвка выполняется на бэкенде (ТЗ, раздел 5),
 * этот модуль только повторяет её поведение, чтобы фронт можно было проверить без сервера.
 * Каждый дарит ровно одному и получает ровно от одного, никто не дарит себе,
 * люди из одной связки-исключения не дарят друг другу.
 */
export type DrawResult = { ok: true; pairs: Map<string, string> } | { ok: false; reason: string };

export function runDraw(
  memberIds: string[],
  exclusions: string[][],
  names: Record<string, string>,
  random: () => number = Math.random,
): DrawResult {
  if (memberIds.length < 3) return { ok: false, reason: 'Нужно хотя бы трое, иначе все всё поймут.' };

  const blocked = new Map<string, Set<string>>();
  for (const id of memberIds) blocked.set(id, new Set([id]));
  for (const group of exclusions) {
    for (const a of group) for (const b of group) blocked.get(a)?.add(b);
  }

  const allowed = (giver: string) => memberIds.filter((id) => !blocked.get(giver)!.has(id));

  // Быстрая проверка: кому вообще некого дарить
  for (const id of memberIds) {
    if (allowed(id).length === 0) {
      const group = exclusions.find((g) => g.includes(id)) ?? [id];
      return { ok: false, reason: impossibleText(group, memberIds, names) };
    }
  }

  const shuffle = <T>(list: T[]) => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [copy[i], copy[j]] = [copy[j]!, copy[i]!];
    }
    return copy;
  };

  // Перебор с возвратом; сначала тех, у кого меньше вариантов
  const order = shuffle(memberIds).sort((a, b) => allowed(a).length - allowed(b).length);
  const taken = new Set<string>();
  const pairs = new Map<string, string>();

  const assign = (index: number): boolean => {
    if (index === order.length) return true;
    const giver = order[index]!;
    for (const recipient of shuffle(allowed(giver))) {
      if (taken.has(recipient)) continue;
      taken.add(recipient);
      pairs.set(giver, recipient);
      if (assign(index + 1)) return true;
      taken.delete(recipient);
      pairs.delete(giver);
    }
    return false;
  };

  if (assign(0)) return { ok: true, pairs };

  const biggest = [...exclusions].sort((a, b) => b.length - a.length)[0] ?? [];
  return { ok: false, reason: impossibleText(biggest, memberIds, names) };
}

function impossibleText(group: string[], memberIds: string[], names: Record<string, string>) {
  const inGroup = group.map((id) => names[id] ?? 'кто-то');
  const others = memberIds.filter((id) => !group.includes(id)).map((id) => names[id] ?? 'кто-то');
  const list = (items: string[]) =>
    items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} и ${items[items.length - 1]}`;
  if (others.length === 0) return 'Все участники в одной связке — дарить некому. Уберите исключение.';
  return `Не получается: ${list(inGroup)} не могут дарить друг другу, а кроме них в группе ${
    others.length === 1 ? 'только' : ''
  } ${list(others)}. Уберите одно исключение или позовите ещё кого-нибудь.`.replace(/\s+/g, ' ');
}
