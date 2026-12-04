"""Признаки пары «вишлист получателя — подарок».

Подарок и вишлист кодируются мультиязычной моделью семантического сходства. Из эмбеддингов строятся
интерпретируемые признаки (сходство с позициями вишлиста, с «что не дарить»,
совпадение категорий, цена относительно бюджета). Классификатор поверх них
выдаёт вероятность того, что подарок понравится.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import numpy as np

from .catalog import CATEGORIES, CATEGORY_KEYS
from .encoders import Encoder
from .schemas import Wishlist

FEATURE_NAMES: tuple[str, ...] = (
    "wish_max",          # макс. сходство с позицией вишлиста
    "wish_mean",         # среднее сходство с позициями
    "wish_second",       # второе по величине сходство
    "interest_max",      # сходство с интересами
    "avoid_max",         # макс. сходство с «что не дарить»
    "wish_minus_avoid",  # wish_max - avoid_max
    "cat_match",         # совпадение распределений категорий подарка и вишлиста
    "cat_avoid",         # совпадение категории подарка с запретами
    "gift_cat_conf",     # уверенность в категории подарка
    "price_ratio",       # цена / бюджет
    "log_price_ratio",
    "over_budget",       # 1, если цена > бюджета
    "has_price",
    "n_items",
    "has_avoid",
    "has_interests",
)

CAT_TEMPERATURE = 50.0

_SPLIT_RE = re.compile(r"[,;\n•·]+|\s+и\s+|\s+and\s+", re.I)
_NEG_RE = re.compile(
    r"^(пожалуйста|точно|только|никаких|никакой|никакого|никакие|без|не\s+(надо|нужно|нужны|дарите|дарить|хочу|люблю|покупайте)|"
    r"please|no|not|don'?t\s+(buy|give)|nothing)\b[\s:—-]*",
    re.I,
)


def split_phrases(text: str) -> list[str]:
    out = []
    for part in _SPLIT_RE.split(text or ""):
        part = part.strip(" .!-—:")
        prev = None
        while part and part != prev:
            prev = part
            part = _NEG_RE.sub("", part).strip(" .!-—:")
        if len(part) >= 2:
            out.append(part)
    return out


def _softmax(x: np.ndarray, axis: int = -1) -> np.ndarray:
    x = x - x.max(axis=axis, keepdims=True)
    e = np.exp(x)
    return e / e.sum(axis=axis, keepdims=True)


@dataclass
class WishContext:
    item_texts: list[str]
    item_embs: np.ndarray       # (n, d)
    interest_phrases: list[str]
    interest_embs: np.ndarray   # (k, d)
    avoid_phrases: list[str]
    avoid_embs: np.ndarray      # (m, d)
    wish_cat: np.ndarray        # (C,)
    avoid_cat: np.ndarray       # (C,)
    budget: float | None


def category_anchor_texts(anchor_items: set[str] | None = None) -> list[tuple[str, str]]:
    """(категория, текст) — опорные фразы для kNN-распознавания категории.

    ``anchor_items`` ограничивает список товаров-якорей (по русскому названию):
    при обучении сюда передаются только обучающие товары, чтобы тест был честным.
    """
    out = []
    for key in CATEGORY_KEYS:
        cat = CATEGORIES[key]
        texts = [cat.name, *cat.prototypes, *cat.interests]
        texts += [p for a in cat.avoid for p in split_phrases(a)[:1]]
        for it in cat.items:
            if anchor_items is None or it.ru in anchor_items:
                texts += [it.ru, it.en]
        out += [(key, t) for t in dict.fromkeys(texts)]
    return out


class FeatureBuilder:
    TOP_K = 3

    def __init__(self, encoder: Encoder, anchor_items: set[str] | None = None):
        self.encoder = encoder
        anchors = category_anchor_texts(anchor_items)
        self.anchor_embs = encoder.encode_text([t for _, t in anchors])  # (A, d)
        index = {k: i for i, k in enumerate(CATEGORY_KEYS)}
        self.anchor_cat = np.array([index[k] for k, _ in anchors])

    # ---- категории ----
    def cat_dist(self, embs: np.ndarray) -> np.ndarray:
        """kNN по якорям: для каждой категории среднее top-k сходств → softmax."""
        if embs.ndim == 1:
            embs = embs[None]
        sims = embs @ self.anchor_embs.T  # (n, A)
        scores = np.full((len(embs), len(CATEGORY_KEYS)), -1.0, dtype=np.float32)
        for c in range(len(CATEGORY_KEYS)):
            s = np.sort(sims[:, self.anchor_cat == c], axis=1)[:, ::-1][:, : self.TOP_K]
            scores[:, c] = s.mean(axis=1)
        return _softmax(scores * CAT_TEMPERATURE)

    # ---- вишлист ----
    def wish_context(self, wishlist: Wishlist) -> WishContext:
        enc = self.encoder
        item_texts = [it.text() for it in wishlist.items]
        interest_phrases = split_phrases(wishlist.interests)
        avoid_phrases = split_phrases(wishlist.do_not_gift)
        empty = np.zeros((0, self.anchor_embs.shape[1]), dtype=np.float32)
        item_embs = enc.encode_text(item_texts) if item_texts else empty
        interest_embs = enc.encode_text(interest_phrases) if interest_phrases else empty
        avoid_embs = enc.encode_text(avoid_phrases) if avoid_phrases else empty

        pos = np.concatenate([item_embs, interest_embs]) if len(item_embs) + len(interest_embs) else empty
        C = len(CATEGORY_KEYS)
        wish_cat = self.cat_dist(pos).mean(axis=0) if len(pos) else np.full(C, 1.0 / C)
        avoid_cat = self.cat_dist(avoid_embs).max(axis=0) if len(avoid_embs) else np.zeros(C)
        return WishContext(item_texts, item_embs, interest_phrases, interest_embs,
                           avoid_phrases, avoid_embs, wish_cat, avoid_cat, wishlist.budget)

    # ---- пара ----
    def features(self, ctx: WishContext, gift_emb: np.ndarray, price: float | None,
                 gift_cat: np.ndarray | None = None) -> np.ndarray:
        nan = np.nan
        if gift_cat is None:
            gift_cat = self.cat_dist(gift_emb)[0]

        if len(ctx.item_embs):
            sims = np.sort(ctx.item_embs @ gift_emb)[::-1]
            wish_max, wish_mean = float(sims[0]), float(sims.mean())
            wish_second = float(sims[1]) if len(sims) > 1 else nan
        else:
            wish_max = wish_mean = wish_second = nan

        interest_max = float((ctx.interest_embs @ gift_emb).max()) if len(ctx.interest_embs) else nan
        avoid_max = float((ctx.avoid_embs @ gift_emb).max()) if len(ctx.avoid_embs) else nan
        best_pos = np.nanmax([wish_max, interest_max]) if not (np.isnan(wish_max) and np.isnan(interest_max)) else nan
        wish_minus_avoid = best_pos - avoid_max if not (np.isnan(best_pos) or np.isnan(avoid_max)) else nan

        cat_match = float(gift_cat @ ctx.wish_cat)
        cat_avoid = float(gift_cat @ ctx.avoid_cat) if len(ctx.avoid_embs) else nan

        if price is not None and ctx.budget:
            ratio = price / ctx.budget
            price_ratio, log_ratio, over = min(ratio, 20.0), float(np.log(max(ratio, 1e-3))), float(ratio > 1.0)
            has_price = 1.0
        else:
            price_ratio = log_ratio = over = nan
            has_price = 0.0

        return np.array([
            wish_max, wish_mean, wish_second, interest_max, avoid_max, wish_minus_avoid,
            cat_match, cat_avoid, float(gift_cat.max()),
            price_ratio, log_ratio, over, has_price,
            float(len(ctx.item_texts)), float(len(ctx.avoid_phrases) > 0), float(len(ctx.interest_phrases) > 0),
        ], dtype=np.float32)
