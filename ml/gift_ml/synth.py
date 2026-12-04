"""Генератор синтетического датасета «вишлист + подарок → понравился / нет».

Идея: у каждого синтетического пользователя есть скрытые предпочтения
(любимые, смежные и нелюбимые категории, бюджет). По ним строится то, что
пользователь *написал бы* в вишлисте (позиции, интересы, «что не дарить»),
а для каждого подарка считается скрытая вероятность понравиться:

    u = base + совпадение с позицией вишлиста + любимая категория + смежная категория
        − нелюбимая категория − штраф за выход за бюджет + привлекательность товара + шум
    p = sigmoid(u),   label ~ Bernoulli(p)

Модель видит только тексты и цену, а не скрытые категории, — ей приходится
восстанавливать предпочтения из формулировок, как и в реальном приложении.
Скрытая вероятность p сохраняется, чтобы проверить калибровку модели.
"""

from __future__ import annotations

import hashlib
import math
from dataclasses import dataclass
from typing import Iterator

import numpy as np

from .catalog import ALL_ITEMS, CATEGORIES, CATEGORY_KEYS, RELATED, Item

BUDGETS = [3000, 5000, 7000, 10000, 15000, 20000, 25000, 30000, 50000]
WISH_COMMENTS = ["", "", "", "любой цвет", "можно б/у", "очень хочу!", "мечтаю давно", "лучше чёрный",
                 "не обязательно дорогой", "any color is fine"]
GIFT_SUFFIXES = ["", "", "", ", в подарочной упаковке", ", новый", " — хит продаж", ", отличный подарок на Новый год"]

# Утилита (логит) скрытой модели предпочтений
W_BASE = -1.7
W_EXACT = 3.4
W_LIKED = 2.6
W_RELATED = 0.9
W_DISLIKED = -3.2
W_OVER_BUDGET = -1.4   # за каждое удвоение сверх бюджета
W_TOO_CHEAP = -0.4
SIGMA_USER = 0.5


@dataclass
class SynthUser:
    liked: dict[str, float]   # категория → вес (максимум 1.0)
    disliked: list[str]
    budget: int
    wish_items: list[Item]
    wishlist: dict


def split_items(seed: int = 7, test_frac: float = 0.25) -> tuple[set[Item], set[Item]]:
    """Разбиение товаров: тестовые подарки ни разу не встречаются в обучении."""
    rng = np.random.default_rng(seed)
    train, test = set(), set()
    for key in CATEGORY_KEYS:
        items = list(CATEGORIES[key].items)
        n_test = max(1, round(len(items) * test_frac))
        idx = rng.permutation(len(items))
        test.update(items[i] for i in idx[:n_test])
        train.update(items[i] for i in idx[n_test:])
    return train, test


def _item_appeal(item: Item) -> float:
    # стабильная «общая привлекательность» товара, без зависимости от глобального rng
    h = int(hashlib.md5(item.ru.encode()).hexdigest(), 16) % 10_000 / 10_000
    return (h - 0.5) * 0.8


def _wish_title(rng: np.random.Generator, item: Item) -> str:
    r = rng.random()
    if r < 0.15:
        return item.en
    if r < 0.30:
        return item.ru.lower()
    return item.ru


def _gift_text(rng: np.random.Generator, item: Item, coarse_prob: float) -> str:
    r = rng.random()
    if r < coarse_prob:
        # имитация грубого распознавания (фото/плохая ссылка): только категория
        return str(rng.choice(CATEGORIES[item.category].prototypes))
    r = rng.random()
    if r < 0.15:
        return item.en
    return item.ru + str(rng.choice(GIFT_SUFFIXES))


def _price(rng: np.random.Generator, item: Item) -> float:
    lo, hi = math.log(item.price_lo), math.log(item.price_hi)
    return float(round(math.exp(rng.uniform(lo, hi)), -2))


def make_user(rng: np.random.Generator, pool: list[Item]) -> SynthUser:
    by_cat: dict[str, list[Item]] = {}
    for it in pool:
        by_cat.setdefault(it.category, []).append(it)
    cats = [c for c in CATEGORY_KEYS if c in by_cat]

    n_like = int(rng.choice([1, 2, 3], p=[0.3, 0.45, 0.25]))
    liked_keys = list(rng.choice(cats, n_like, replace=False))
    w = rng.dirichlet(np.ones(n_like) * 2)
    liked = {k: float(v / w.max()) for k, v in zip(liked_keys, w)}

    rest = [c for c in CATEGORY_KEYS if c not in liked]
    n_dis = int(rng.choice([0, 1, 2], p=[0.35, 0.45, 0.2]))
    disliked = list(rng.choice(rest, n_dis, replace=False)) if n_dis else []

    budget = int(rng.choice(BUDGETS))

    wish_items: list[Item] = []
    no_items = rng.random() < 0.05
    if not no_items:
        for k in liked_keys:
            n = int(rng.choice([1, 2], p=[0.65, 0.35]))
            choice = rng.choice(len(by_cat[k]), min(n, len(by_cat[k])), replace=False)
            wish_items.extend(by_cat[k][i] for i in choice)
        rng.shuffle(wish_items)

    items = [{"title": _wish_title(rng, it), "comment": str(rng.choice(WISH_COMMENTS))} for it in wish_items]

    interests = ""
    if no_items or rng.random() < 0.45:
        phrases = [str(rng.choice(CATEGORIES[k].interests)) for k in liked_keys if rng.random() < 0.8]
        interests = ", ".join(phrases)

    avoid_parts = [str(rng.choice(CATEGORIES[k].avoid)) for k in disliked]
    if avoid_parts and rng.random() < 0.3:
        avoid_parts[0] = "не дарите " + avoid_parts[0]
    do_not_gift = ", ".join(avoid_parts)

    sizes = str(rng.choice(["", "", "M", "L", "S, обувь 38", "XL, обувь 43"]))

    wishlist = {"items": items, "interests": interests, "do_not_gift": do_not_gift,
                "sizes": sizes, "budget": budget}
    return SynthUser(liked, disliked, budget, wish_items, wishlist)


def true_probability(user: SynthUser, item: Item, price: float, rng: np.random.Generator) -> float:
    u = W_BASE + _item_appeal(item)
    if item in user.wish_items:
        u += W_EXACT
    if item.category in user.liked:
        u += W_LIKED * user.liked[item.category]
    elif any(item.category in RELATED.get(k, ()) for k in user.liked):
        u += W_RELATED
    if item.category in user.disliked:
        u += W_DISLIKED
    ratio = price / user.budget
    if ratio > 1.0:
        u += W_OVER_BUDGET * min(math.log2(ratio), 2.5)
    elif ratio < 0.3:
        u += W_TOO_CHEAP
    u += rng.normal(0, SIGMA_USER)
    return 1.0 / (1.0 + math.exp(-u))


def sample_gift(rng: np.random.Generator, user: SynthUser, pool: list[Item]) -> tuple[Item, str]:
    pool_set = set(pool)
    r = rng.random()
    wish_in_pool = [it for it in user.wish_items if it in pool_set]
    if r < 0.15 and wish_in_pool:
        return wish_in_pool[rng.integers(len(wish_in_pool))], "wishlist_item"
    if r < 0.45:
        cand = [it for it in pool if it.category in user.liked]
        kind = "liked_category"
    elif r < 0.60:
        rel = {c for k in user.liked for c in RELATED.get(k, ())} - set(user.liked)
        cand = [it for it in pool if it.category in rel]
        kind = "related_category"
    elif r < 0.75 and user.disliked:
        cand = [it for it in pool if it.category in user.disliked]
        kind = "disliked_category"
    else:
        cand, kind = [], "random"
    if not cand:
        cand, kind = pool, "random"
    return cand[rng.integers(len(cand))], kind


def generate(n_users: int, gift_pool: list[Item], wish_pool: list[Item], seed: int,
             gifts_per_user: int = 8, coarse_prob: float = 0.08) -> Iterator[dict]:
    rng = np.random.default_rng(seed)
    for uid in range(n_users):
        user = make_user(rng, wish_pool)
        for _ in range(gifts_per_user):
            item, kind = sample_gift(rng, user, gift_pool)
            price = _price(rng, item)
            p = true_probability(user, item, price, rng)
            yield {
                "user_id": f"{seed}-{uid}",
                "wishlist": user.wishlist,
                "gift_text": _gift_text(rng, item, coarse_prob),
                "gift_price": price if rng.random() > 0.25 else None,
                "label": int(rng.random() < p),
                "true_p": round(p, 4),
                "gift_kind": kind,
                "gift_category": item.category,
                "gift_item": item.ru,
            }


def build_datasets(n_train_users: int = 4000, n_test_users: int = 1000, seed: int = 42):
    train_items, test_items = split_items()
    train_pool = sorted(train_items, key=lambda i: i.ru)
    test_pool = sorted(test_items, key=lambda i: i.ru)
    all_pool = list(ALL_ITEMS)
    train = list(generate(n_train_users, train_pool, train_pool, seed))
    # тест: подарки — только товары, которых не было в обучении; вишлисты — из всего каталога
    test = list(generate(n_test_users, test_pool, all_pool, seed + 1))
    return train, test
