"""Входные и выходные структуры ML-оценки подарка.

Формат намеренно простой (dict ↔ dataclass), чтобы Flask мог передавать
данные из БД без зависимости от ORM.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

GiftSource = Literal["text", "link", "image"]
Verdict = Literal["likely", "maybe", "unlikely"]


@dataclass
class WishlistItem:
    title: str
    comment: str = ""
    link: str = ""

    def text(self) -> str:
        return f"{self.title}. {self.comment}".strip(" .") if self.comment else self.title


@dataclass
class Wishlist:
    items: list[WishlistItem] = field(default_factory=list)
    do_not_gift: str = ""
    interests: str = ""
    sizes: str = ""
    budget: float | None = None  # бюджет группы, в той же валюте, что и цена подарка

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Wishlist":
        items = [
            WishlistItem(**{k: v for k, v in it.items() if k in ("title", "comment", "link")})
            if isinstance(it, dict)
            else WishlistItem(title=str(it))
            for it in data.get("items", [])
        ]
        budget = data.get("budget")
        return cls(
            items=[i for i in items if i.title.strip()],
            do_not_gift=data.get("do_not_gift") or "",
            interests=data.get("interests") or "",
            sizes=data.get("sizes") or "",
            budget=float(budget) if budget not in (None, "") else None,
        )


@dataclass
class GiftInput:
    """Подарок, который хочет оценить даритель: ровно один из источников."""

    source: GiftSource
    text: str = ""
    url: str = ""
    image: bytes | None = None
    price: float | None = None  # можно указать вручную, иначе извлекается из ссылки

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "GiftInput":
        source = data.get("source") or data.get("type")
        if source not in ("text", "link", "image"):
            raise ValueError("source должен быть 'text', 'link' или 'image'")
        price = data.get("price")
        return cls(
            source=source,
            text=data.get("text") or "",
            url=data.get("url") or "",
            image=data.get("image"),
            price=float(price) if price not in (None, "") else None,
        )


@dataclass
class ResolvedGift:
    """Подарок после разбора ссылки / распознавания фото."""

    source: GiftSource
    title: str
    description: str = ""
    price: float | None = None
    detected_as: list[dict[str, Any]] = field(default_factory=list)  # для фото
    image_url: str = ""
    warnings: list[str] = field(default_factory=list)

    def text(self) -> str:
        if self.description:
            return f"{self.title}. {self.description[:300]}"
        return self.title


@dataclass
class Match:
    wishlist_item: str
    similarity: float


@dataclass
class Conflict:
    type: Literal["do_not_gift", "over_budget"]
    detail: str


@dataclass
class Assessment:
    probability: float
    verdict: Verdict
    gift: dict[str, Any]
    matches: list[Match]
    conflicts: list[Conflict]
    reasons: list[str]
    limitations: list[str]
    model_version: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)
