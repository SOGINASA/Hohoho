"""Оценка подарка из командной строки.

Примеры (из каталога ml/):
    python scripts/assess.py --wishlist examples/wishlist.json --text "Настольная игра Мафия" --price 5000
    python scripts/assess.py --wishlist examples/wishlist.json --url "https://example.com/product/123"
    python scripts/assess.py --wishlist examples/wishlist.json --image gift.jpg --price 12000
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from gift_ml import AssessmentError, GiftScorer  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--wishlist", required=True, help="JSON-файл вишлиста получателя")
    src = ap.add_mutually_exclusive_group(required=True)
    src.add_argument("--text", help="описание подарка словами")
    src.add_argument("--url", help="ссылка на товар")
    src.add_argument("--image", help="путь к фото подарка")
    ap.add_argument("--caption", default="", help="подпись к фото (необязательно)")
    ap.add_argument("--price", type=float)
    args = ap.parse_args()

    wishlist = json.loads(Path(args.wishlist).read_text(encoding="utf-8"))
    if args.text:
        gift = {"source": "text", "text": args.text}
    elif args.url:
        gift = {"source": "link", "url": args.url}
    else:
        gift = {"source": "image", "image": Path(args.image).read_bytes(), "text": args.caption}
    gift["price"] = args.price

    scorer = GiftScorer.load()
    try:
        result = scorer.assess(wishlist, gift)
    except AssessmentError as exc:
        print(f"Ошибка: {exc}", file=sys.stderr)
        sys.exit(2)
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(result.to_dict(), ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
