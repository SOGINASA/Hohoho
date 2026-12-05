"""Алгоритм жеребьёвки с исключениями (ТЗ, раздел 5)."""
import random
from collections import Counter

import pytest

from services.draw import DrawImpossible, run_draw

IDS = [1, 2, 3, 4, 5]
NAMES = {1: 'Аня', 2: 'Боря', 3: 'Вика', 4: 'Гоша', 5: 'Дана'}


def assert_valid(pairs, ids, exclusions=()):
    assert sorted(pairs) == sorted(ids), 'дарит каждый, ровно одному'
    assert sorted(pairs.values()) == sorted(ids), 'получает каждый, ровно от одного'
    for giver, recipient in pairs.items():
        assert giver != recipient, 'себе никто не дарит'
        for group in exclusions:
            assert not (giver in group and recipient in group)


@pytest.mark.parametrize('size', [3, 4, 5, 6, 12, 60, 300])
def test_everyone_gives_and_receives_once(size):
    ids = list(range(size))
    for seed in range(20):
        assert_valid(run_draw(ids, [], rng=random.Random(seed)), ids)


def test_exclusions_are_respected():
    exclusions = [[1, 2], [3, 4]]
    for seed in range(200):
        assert_valid(run_draw(IDS, exclusions, rng=random.Random(seed)), IDS, exclusions)


def test_all_valid_results_are_reachable_and_even():
    """Для троих без исключений вариантов два, и оба выпадают примерно поровну."""
    rng = random.Random(7)
    seen = Counter(tuple(sorted(run_draw([1, 2, 3], [], rng=rng).items())) for _ in range(600))
    assert len(seen) == 2
    assert min(seen.values()) > 220


def test_two_families_must_cross_over():
    families = [[1, 2, 3], [4, 5, 6]]
    for seed in range(50):
        pairs = run_draw([1, 2, 3, 4, 5, 6], families, rng=random.Random(seed))
        assert_valid(pairs, [1, 2, 3, 4, 5, 6], families)


def test_overlapping_exclusions_in_a_big_group():
    ids = list(range(40))
    exclusions = [[i, i + 1] for i in range(39)]
    for seed in range(10):
        assert_valid(run_draw(ids, exclusions, rng=random.Random(seed)), ids, exclusions)


def test_less_than_three_is_impossible():
    with pytest.raises(DrawImpossible, match='хотя бы трое'):
        run_draw([1, 2], [])


def test_too_big_family_is_explained():
    with pytest.raises(DrawImpossible) as error:
        run_draw([1, 2, 3, 4], [[1, 2, 3]], NAMES)
    assert 'Аня, Боря и Вика не могут дарить друг другу' in str(error.value)
    assert 'только Гоша' in str(error.value)


def test_member_with_nobody_to_give_is_explained():
    with pytest.raises(DrawImpossible, match='Аня'):
        run_draw([1, 2, 3], [[1, 2], [1, 3]], NAMES)


def test_hidden_bottleneck_is_explained():
    """Ни одна связка не больше половины, но троим даны одни и те же два получателя."""
    # 1, 2, 3 могут дарить только 4 и 5
    exclusions = [[1, 2], [1, 3], [2, 3], [1, 6], [2, 6], [3, 6]]
    with pytest.raises(DrawImpossible, match='могут'):
        run_draw([1, 2, 3, 4, 5, 6], [[1, 2, 3], [1, 6], [2, 6], [3, 6]], NAMES)
    with pytest.raises(DrawImpossible, match='могут'):
        run_draw([1, 2, 3, 4, 5, 6], exclusions, NAMES)


def test_single_possible_result_is_rejected():
    """Если вариант один, организатор знал бы все пары — анонимности нет."""
    only_mutual = [[1, 3], [1, 4], [2, 3], [2, 4]]  # остаётся только 1↔2 и 3↔4
    with pytest.raises(DrawImpossible, match='ровно один вариант'):
        run_draw([1, 2, 3, 4], only_mutual, NAMES)


def test_unknown_ids_in_exclusions_are_ignored():
    assert_valid(run_draw([1, 2, 3], [[1, 99], []]), [1, 2, 3])
