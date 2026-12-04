"""Оценка подарка: вероятность, что он понравится получателю, + объяснение.

Пример::

    from gift_ml import GiftScorer
    scorer = GiftScorer.load()          # один раз при старте Flask
    result = scorer.assess(
        wishlist={"items": [{"title": "Настольная игра Каркассон"}],
                  "do_not_gift": "косметику", "budget": 15000},
        gift={"source": "text", "text": "Настольная игра Колонизаторы", "price": 14000},
    )
    result.to_dict()
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import numpy as np

from .catalog import ALL_ITEMS, CATEGORIES, CATEGORY_KEYS
from .encoders import Encoder, SemanticEncoder
from .features import FEATURE_NAMES, FeatureBuilder, WishContext
from .link_parser import UnsafeUrlError, fetch_image, resolve_link
from .schemas import Assessment, Conflict, GiftInput, Match, ResolvedGift, Wishlist

DEFAULT_ARTIFACT = Path(__file__).resolve().parent.parent / "artifacts" / "gift_model.joblib"

LIKELY_T = 0.60
UNLIKELY_T = 0.35
MAX_TEXT_LEN = 1000
MAX_IMAGE_BYTES = 8 * 1024 * 1024

# Пороги для объяснений. Абсолютное сходство e5 сжато в диапазон ~0.8–1.0 и плохо
# разделяет «похоже / не похоже» (виски~«алкоголь» 0.85, виски~«настолки» 0.85),
# а категории определяются уверенно («алкоголь» → Алкоголь 0.96). Поэтому
# объяснения строятся на совпадении категорий, прямое сходство — только для
# почти точного совпадения текста.
EXPLAIN = {"exact": 0.93, "cat_gift": 0.3, "cat_phrase": 0.25}

_PRICE_IN_TEXT = re.compile(
    r"(\d[\d\s ]{0,9}\d|\d)\s*(?:тг|тенге|₸|kzt|руб|₽|rub|\$|usd|сом)", re.I
)


def extract_price_from_text(text: str) -> float | None:
    m = _PRICE_IN_TEXT.search(text or "")
    if not m:
        return None
    try:
        return float(re.sub(r"\s", "", m.group(1)))
    except ValueError:
        return None


class AssessmentError(ValueError):
    """Ошибка входных данных, которую можно показать пользователю."""


class GiftScorer:
    def __init__(self, model: Any, encoder: Encoder, meta: dict | None = None):
        self.model = model
        self.encoder = encoder
        anchors = (meta or {}).get("anchor_items")
        self.builder = FeatureBuilder(encoder, set(anchors) if anchors else None)
        self.meta = meta or {}
        self._vocab = None

    # ------------------------------------------------------------------ загрузка
    @classmethod
    def load(cls, path: str | Path = DEFAULT_ARTIFACT, encoder: Encoder | None = None) -> "GiftScorer":
        import joblib

        bundle = joblib.load(path)
        if tuple(bundle["feature_names"]) != FEATURE_NAMES:
            raise RuntimeError("Артефакт модели обучен на другом наборе признаков — переобучите модель")
        meta = bundle.get("meta", {})
        if encoder is None:
            kw = {k: meta[m] for k, m in (("text_model", "text_model"), ("text_prefix", "text_prefix")) if m in meta}
            encoder = SemanticEncoder(**kw)
        return cls(bundle["model"], encoder, meta)

    @property
    def version(self) -> str:
        return self.meta.get("version", "dev")

    # ------------------------------------------------------- распознавание фото
    def _image_vocab(self):
        """Словарь товаров для zero-shot распознавания фото: подписи для CLIP + семантика названий."""
        if self._vocab is None:
            prompts = [f"a photo of {it.en}" for it in ALL_ITEMS]
            self._vocab = (prompts, self.encoder.encode_text([it.ru for it in ALL_ITEMS]))
        return self._vocab

    def _recognize_image(self, image: bytes) -> tuple[np.ndarray, list[dict]]:
        prompts, ru_embs = self._image_vocab()
        w = self.encoder.image_label_probs(image, prompts)
        top = np.argsort(w)[::-1][:5]
        pseudo = (w[top, None] * ru_embs[top]).sum(axis=0)
        pseudo /= np.linalg.norm(pseudo)
        detected = [{"label": ALL_ITEMS[i].ru, "category": CATEGORIES[ALL_ITEMS[i].category].name,
                     "confidence": round(float(w[i]), 3)} for i in top[:3]]
        return pseudo, detected

    # ------------------------------------------------------------ разбор входа
    def resolve(self, gift: GiftInput) -> tuple[ResolvedGift, np.ndarray, np.ndarray | None]:
        if gift.source == "text":
            text = gift.text.strip()[:MAX_TEXT_LEN]
            if len(text) < 2:
                raise AssessmentError("Опишите подарок хотя бы парой слов")
            price = gift.price if gift.price is not None else extract_price_from_text(text)
            rg = ResolvedGift("text", title=text, price=price)
            return rg, self.encoder.encode_text([rg.text()])[0], None

        if gift.source == "link":
            if not gift.url.strip():
                raise AssessmentError("Укажите ссылку на товар")
            try:
                info = resolve_link(gift.url)
            except UnsafeUrlError as exc:
                raise AssessmentError(str(exc)) from exc
            if not info.title:
                raise AssessmentError("Не удалось понять, что за товар по ссылке. Опишите подарок словами")
            rg = ResolvedGift("link", title=info.title[:300], description=info.description[:500],
                              price=gift.price if gift.price is not None else info.price,
                              image_url=info.image_url, warnings=list(info.warnings))
            if gift.price is not None:
                rg.warnings = [w for w in rg.warnings if "Цена" not in w]
            emb = self.encoder.encode_text([rg.text()])[0]
            if info.from_slug and info.image_url:
                try:  # страница без текста, но с картинкой — смешиваем с распознаванием фото
                    pseudo, detected = self._recognize_image(fetch_image(info.image_url))
                    emb = emb + pseudo
                    emb /= np.linalg.norm(emb)
                    rg.detected_as = detected
                except Exception:
                    pass
            return rg, emb, None

        if gift.source == "image":
            if not gift.image:
                raise AssessmentError("Загрузите фото подарка")
            if len(gift.image) > MAX_IMAGE_BYTES:
                raise AssessmentError("Фото слишком большое (максимум 8 МБ)")
            try:
                pseudo, detected = self._recognize_image(gift.image)
            except Exception as exc:
                raise AssessmentError("Не удалось прочитать изображение") from exc
            rg = ResolvedGift("image", title=detected[0]["label"], price=gift.price, detected_as=detected)
            warnings = ["Фото распознаётся по каталогу типовых подарков; если товар необычный, лучше описать его словами"]
            if detected[0]["confidence"] < 0.3:
                warnings.append("Фото распознано неуверенно")
            if gift.text.strip():  # подпись к фото уточняет распознавание
                txt = self.encoder.encode_text([gift.text.strip()[:MAX_TEXT_LEN]])[0]
                pseudo = pseudo + txt
                pseudo /= np.linalg.norm(pseudo)
                rg.description = gift.text.strip()[:300]
            if gift.price is None:
                warnings.append("Цена не указана — бюджет не проверен")
            rg.warnings = warnings
            return rg, pseudo, None

        raise AssessmentError("Неизвестный тип подарка")

    # ----------------------------------------------------------------- оценка
    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        return self.model.predict_proba(X)[:, 1]

    def assess(self, wishlist: Wishlist | dict, gift: GiftInput | dict) -> Assessment:
        wl = wishlist if isinstance(wishlist, Wishlist) else Wishlist.from_dict(wishlist)
        gi = gift if isinstance(gift, GiftInput) else GiftInput.from_dict(gift)
        rg, emb, gift_cat = self.resolve(gi)
        ctx = self.builder.wish_context(wl)
        if gift_cat is None:
            gift_cat = self.builder.cat_dist(emb)[0]
        x = self.builder.features(ctx, emb, rg.price, gift_cat=gift_cat)
        p = float(self.predict_proba(x[None])[0])
        return self._explain(p, wl, ctx, rg, emb, gift_cat, x)

    def _same_category(self, embs: np.ndarray, gi: int) -> np.ndarray:
        """Вероятность категории gi для каждой фразы, если gi — её главная категория, иначе 0."""
        d = self.builder.cat_dist(embs)
        return np.where(d.argmax(axis=1) == gi, d[:, gi], 0.0)

    def _explain(self, p: float, wl: Wishlist, ctx: WishContext, rg: ResolvedGift,
                 emb: np.ndarray, gift_cat: np.ndarray, x: np.ndarray) -> Assessment:
        t = EXPLAIN
        reasons: list[str] = []
        conflicts: list[Conflict] = []
        limitations = ["Оценка — подсказка модели, обученной на синтетических данных, а не гарантия"]

        gi = int(np.argmax(gift_cat))
        gift_cat_name = CATEGORIES[CATEGORY_KEYS[gi]].name
        confident = gift_cat[gi] >= t["cat_gift"]

        # «что не дарить»: почти точное совпадение фразы или та же категория
        if len(ctx.avoid_embs):
            sims = ctx.avoid_embs @ emb
            j = int(sims.argmax())
            in_cat = self._same_category(ctx.avoid_embs, gi)
            k = int(in_cat.argmax())
            if sims[j] >= t["exact"]:
                conflicts.append(Conflict("do_not_gift", f"Получатель просил не дарить: «{ctx.avoid_phrases[j]}»"))
            elif confident and in_cat[k] >= t["cat_phrase"]:
                conflicts.append(Conflict(
                    "do_not_gift", f"Получатель просил не дарить: «{ctx.avoid_phrases[k]}» — а это «{gift_cat_name}»"))
        banned = bool(conflicts)

        # совпадения с позициями вишлиста: почти тот же текст или та же категория
        matches: list[Match] = []
        if len(ctx.item_embs):
            sims = ctx.item_embs @ emb
            item_in_cat = self._same_category(ctx.item_embs, gi)
            for i in np.argsort(sims)[::-1]:
                if sims[i] >= t["exact"] or (confident and item_in_cat[i] >= t["cat_phrase"]):
                    matches.append(Match(wl.items[i].title, round(float(sims[i]), 3)))
            matches = matches[:3]
        if matches:
            prefix = "Есть в вишлисте" if matches[0].similarity >= t["exact"] else "Похоже на позицию из вишлиста"
            reasons.append(f"{prefix}: «{matches[0].wishlist_item}»")
        if len(ctx.interest_embs) and confident and not banned:
            in_cat = self._same_category(ctx.interest_embs, gi)
            if in_cat.max() >= t["cat_phrase"]:
                reasons.append(f"Совпадает с интересами: «{ctx.interest_phrases[int(in_cat.argmax())]}»")

        if rg.price is not None and wl.budget:
            ratio = rg.price / wl.budget
            if ratio > 1.0:
                conflicts.append(Conflict("over_budget",
                                          f"Цена {rg.price:,.0f} выше бюджета {wl.budget:,.0f} на {ratio - 1:.0%}".replace(",", " ")))
            elif ratio < 0.3:
                reasons.append("Подарок заметно дешевле бюджета группы — можно добавить что-то ещё")
            else:
                reasons.append(f"Укладывается в бюджет: {rg.price:,.0f} из {wl.budget:,.0f}".replace(",", " "))
        elif not wl.budget:
            limitations.append("Бюджет группы не передан — цена не учитывалась")

        if CATEGORY_KEYS[gi] == "clothes" and wl.sizes.strip():
            reasons.append(f"Проверьте размер получателя: {wl.sizes.strip()}")
        if not ctx.item_texts and not ctx.interest_phrases:
            limitations.append("Вишлист пуст — оценка почти не учитывает вкусы получателя")
        limitations.extend(rg.warnings)
        if not matches and not banned and not any(r.startswith("Совпадает") for r in reasons):
            reasons.insert(0, "Явных совпадений с вишлистом и интересами нет")

        verdict = "likely" if p >= LIKELY_T else "unlikely" if p < UNLIKELY_T else "maybe"
        gift_info = {"source": rg.source, "title": rg.title, "price": rg.price, "category": gift_cat_name}
        if rg.detected_as:
            gift_info["detected_as"] = rg.detected_as
        if rg.image_url:
            gift_info["image_url"] = rg.image_url
        return Assessment(
            probability=round(p, 3),
            verdict=verdict,
            gift=gift_info,
            matches=matches,
            conflicts=conflicts,
            reasons=reasons,
            limitations=limitations,
            model_version=self.version,
        )
