"""Энкодеры: семантика текста и zero-shot распознавание фото.

- Текст (ru / en / kk и ещё ~90 языков) → ``intfloat/multilingual-e5-small``.
  Все признаки «похоже ли на вишлист» считаются в этом пространстве.
- Фото → ``clip-ViT-B-32``: картинка сравнивается с английскими подписями
  товаров каталога (``a photo of …``), после чего подарок представляется
  взвешенной смесью семантических эмбеддингов их русских названий.

Почему не мультиязычный CLIP для текста: на русском он даёт сходство ~0.95
почти для любой пары фраз, и признаки теряют смысл. Сравнение энкодеров по
точности категории на отложенных товарах (ru / en): multilingual-CLIP — сходства
неразличимы, paraphrase-multilingual-MiniLM — 0.38 / 0.65, LaBSE-en-ru — 0.55 / 0.60,
multilingual-e5-small — 0.55 / 0.65 (выбран: не хуже и быстрее).
"""

from __future__ import annotations

import hashlib
import io
from typing import Protocol, Sequence

import numpy as np

# (модель, префикс запроса). e5 требует префикс "query: ".
TEXT_MODEL = "intfloat/multilingual-e5-small"
TEXT_PREFIX = "query: "
IMAGE_MODEL = "clip-ViT-B-32"


class Encoder(Protocol):
    dim: int

    def encode_text(self, texts: Sequence[str]) -> np.ndarray: ...

    def image_label_probs(self, image_bytes: bytes, labels: Sequence[str]) -> np.ndarray: ...


def _normalize(x: np.ndarray) -> np.ndarray:
    x = np.asarray(x, dtype=np.float32)
    norms = np.linalg.norm(x, axis=-1, keepdims=True)
    return x / np.clip(norms, 1e-8, None)


def _softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - x.max())
    return e / e.sum()


class SemanticEncoder:
    """Ленивая загрузка моделей + кэш эмбеддингов текста в памяти."""

    dim = 384

    def __init__(self, device: str | None = None, batch_size: int = 64,
                 text_model: str = TEXT_MODEL, text_prefix: str = TEXT_PREFIX):
        self.text_model_name = text_model
        self.text_prefix = text_prefix
        self.device = device
        self.batch_size = batch_size
        self._text = None
        self._clip = None
        self._cache: dict[str, np.ndarray] = {}
        self._label_cache: dict[tuple[str, ...], np.ndarray] = {}

    def _text_model(self):
        if self._text is None:
            from sentence_transformers import SentenceTransformer

            self._text = SentenceTransformer(self.text_model_name, device=self.device)
        return self._text

    def _clip_model(self):
        if self._clip is None:
            from sentence_transformers import SentenceTransformer

            self._clip = SentenceTransformer(IMAGE_MODEL, device=self.device)
        return self._clip

    def encode_text(self, texts: Sequence[str]) -> np.ndarray:
        texts = [t.strip() or "—" for t in texts]
        missing = list(dict.fromkeys(t for t in texts if t not in self._cache))
        if missing:
            vecs = self._text_model().encode([self.text_prefix + t for t in missing], batch_size=self.batch_size, convert_to_numpy=True)
            for t, v in zip(missing, _normalize(vecs)):
                self._cache[t] = v
        if not texts:
            return np.zeros((0, self.dim), dtype=np.float32)
        return np.stack([self._cache[t] for t in texts])

    def image_label_probs(self, image_bytes: bytes, labels: Sequence[str]) -> np.ndarray:
        from PIL import Image

        key = tuple(labels)
        if key not in self._label_cache:
            self._label_cache[key] = _normalize(self._clip_model().encode(list(labels), convert_to_numpy=True))
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        img_emb = _normalize(self._clip_model().encode([img], convert_to_numpy=True))[0]
        return _softmax(self._label_cache[key] @ img_emb * 100.0)  # масштаб логитов CLIP


# обратная совместимость имени
ClipEncoder = SemanticEncoder


class HashingEncoder:
    """Детерминированный «энкодер» на мешке слов — только для тестов без скачивания моделей."""

    dim = 256

    def encode_text(self, texts: Sequence[str]) -> np.ndarray:
        out = np.zeros((len(texts), self.dim), dtype=np.float32)
        for i, t in enumerate(texts):
            for tok in t.lower().replace(",", " ").replace(".", " ").split():
                tok = tok[:5]  # грубый «стемминг»
                h = int(hashlib.md5(tok.encode()).hexdigest(), 16)
                out[i, h % self.dim] += 1.0
        out[:, 0] += 1e-3
        return _normalize(out)

    def image_label_probs(self, image_bytes: bytes, labels: Sequence[str]) -> np.ndarray:
        h = hashlib.md5(image_bytes).digest()
        rng = np.random.default_rng(int.from_bytes(h[:4], "little"))
        return _softmax(rng.normal(size=len(labels)) * 3)
