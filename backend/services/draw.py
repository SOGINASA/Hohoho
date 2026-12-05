"""
Жеребьёвка с исключениями (чистый алгоритм, без базы).

Каждый дарит ровно одному и получает ровно от одного, никто не дарит себе,
люди из одной связки-исключения не дарят друг другу.

1. Двудольное паросочетание (увеличивающие пути) за полиномиальное время отвечает,
   возможна ли жеребьёвка вообще, и объясняет, кто мешает.
2. Если допустимый вариант ровно один, пары были бы известны тому, кто задал
   исключения, — такая жеребьёвка отклоняется.
3. Сама выборка — случайные перестановки до первой подходящей: все допустимые
   варианты равновероятны. При очень жёстких исключениях берётся случайное паросочетание.
"""
import secrets

MIN_MEMBERS = 3
SAMPLE_ATTEMPTS = 2000

_system_random = secrets.SystemRandom()


class DrawImpossible(Exception):
    """Текст исключения показывается организатору."""


def run_draw(member_ids, exclusions, names=None, rng=None):
    """
    member_ids — участники; exclusions — списки связок; names — {id: имя} для сообщений.
    Возвращает {даритель: получатель} или бросает DrawImpossible.
    """
    rng = rng or _system_random
    names = names or {}
    members = list(dict.fromkeys(member_ids))
    if len(members) < MIN_MEMBERS:
        raise DrawImpossible('Нужно хотя бы трое, иначе все всё поймут.')

    present = set(members)
    groups = [[m for m in dict.fromkeys(group) if m in present] for group in exclusions]
    groups = [group for group in groups if len(group) >= 2]

    blocked = {m: {m} for m in members}
    for group in groups:
        for member in group:
            blocked[member].update(group)
    allowed = {m: [r for r in members if r not in blocked[m]] for m in members}

    for member in members:
        if not allowed[member]:
            group = max((g for g in groups if member in g), key=len, default=[member])
            raise DrawImpossible(_group_text(group, members, names))

    matching, stuck = _find_matching(members, allowed, rng)
    if matching is None:
        too_big = max((g for g in groups if len(g) * 2 > len(members)), key=len, default=None)
        if too_big:
            raise DrawImpossible(_group_text(too_big, members, names))
        givers, recipients = stuck
        raise DrawImpossible(
            f'Не получается: {_join(givers, members, names)} могут дарить только '
            f'{_join(recipients, members, names)}, на всех получателей не хватает. '
            'Уберите одно исключение или позовите ещё кого-нибудь.'
        )

    if groups and _is_only_option(members, allowed, matching, rng):
        raise DrawImpossible(
            'С такими исключениями остаётся ровно один вариант, и пары были бы известны заранее. '
            'Уберите одно исключение или позовите ещё кого-нибудь.'
        )

    recipients = list(members)
    for _ in range(SAMPLE_ATTEMPTS):
        rng.shuffle(recipients)
        if all(r not in blocked[g] for g, r in zip(members, recipients)):
            return dict(zip(members, recipients))
    return matching


def _find_matching(members, allowed, rng, banned=None):
    """Паросочетание даритель → получатель. (matching, None) или (None, (дарители, получатели))."""
    owner = {}      # получатель → даритель
    assigned = {}   # даритель → получатель
    order = list(members)
    rng.shuffle(order)
    for start in order:
        came_from = {}  # получатель → даритель, из которого пришли
        queue = [start]
        free = None
        for giver in queue:  # очередь растёт на ходу
            options = list(allowed[giver])
            rng.shuffle(options)
            for recipient in options:
                if recipient in came_from or (giver, recipient) == banned:
                    continue
                came_from[recipient] = giver
                if recipient not in owner:
                    free = recipient
                    break
                queue.append(owner[recipient])
            if free is not None:
                break
        if free is None:
            return None, (queue, list(came_from))
        while free is not None:
            giver = came_from[free]
            previous = assigned.get(giver)
            owner[free] = giver
            assigned[giver] = free
            free = previous
    return assigned, None


def _is_only_option(members, allowed, matching, rng):
    """Нет второго варианта, если без любой из найденных пар паросочетание не существует."""
    return all(
        _find_matching(members, allowed, rng, banned=edge)[0] is None
        for edge in matching.items()
    )


def _join(ids, members, names):
    wanted = set(ids)
    items = [names.get(m, 'кто-то') for m in members if m in wanted]
    if len(items) <= 1:
        return items[0] if items else 'никому'
    return f'{", ".join(items[:-1])} и {items[-1]}'


def _group_text(group, members, names):
    others = [m for m in members if m not in set(group)]
    if not others:
        return 'Все участники в одной связке — дарить некому. Уберите исключение.'
    only = 'только ' if len(others) == 1 else ''
    return (
        f'Не получается: {_join(group, members, names)} не могут дарить друг другу, а кроме них '
        f'в группе {only}{_join(others, members, names)}. Уберите одно исключение или позовите ещё кого-нибудь.'
    )
