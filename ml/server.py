"""HTTP-сервис помощника подарка.

torch с моделями e5 и CLIP занимают ~1,8 ГБ памяти. Поэтому их держит один отдельный процесс,
а API с несколькими воркерами gunicorn обращается к нему по сети (ML_SERVICE_URL бэкенда).

    POST /assess  {"wishlist": {...}, "gift": {"source": "text", "text": "..."}}
                  фото: {"source": "image", "image_base64": "..."}
                  → 200 {"assessment": Assessment.to_dict()}
                  → 422 {"error": "..."} — ошибка ввода, текст можно показать пользователю
    GET  /health  → 200, когда модели загружены и прогреты; до этого 503

В Docker это цель ml из backend/Dockerfile. Локально:

    gunicorn -w 1 --threads 4 -b 127.0.0.1:8000 "server:create_app()"
    python server.py --check     # загрузить модели, оценить текст и фото и выйти
"""

from __future__ import annotations

import base64
import binascii
import ctypes
import gc
import io
import json
import logging
import sys
import threading
import time
from typing import Any, Callable

from flask import Flask, jsonify, request

log = logging.getLogger("gift_ml.server")

# Сколько запрос, пришедший сразу после старта, ждёт загрузки моделей
WAIT_READY_SECONDS = 20
# Оценки идут по одной: токенизаторы HuggingFace нельзя вызывать из нескольких потоков сразу
WAIT_TURN_SECONDS = 20
# Фото до 8 МБ (предел модели) в base64 и вишлист
MAX_BODY_BYTES = 12 * 1024 * 1024

SAMPLE_WISHLIST = {
    "items": [{"title": "Настольная игра Каркассон"}, {"title": "Термос для чая"}],
    "interests": "настолки, походы",
    "do_not_gift": "косметику",
    "budget": 15000,
}


def sample_image() -> bytes:
    from PIL import Image

    out = io.BytesIO()
    Image.new("RGB", (224, 224), (180, 40, 40)).save(out, "PNG")
    return out.getvalue()


def load_scorer():
    """Загрузить модель и прогреть e5 и CLIP: без прогрева первая оценка идёт ~20 с."""
    from gift_ml import GiftScorer

    started = time.monotonic()
    scorer = GiftScorer.load()
    scorer.assess(SAMPLE_WISHLIST, {"source": "text", "text": "Настольная игра"})
    scorer.assess(SAMPLE_WISHLIST, {"source": "image", "image": sample_image()})
    release_freed_memory()
    log.info("Модели загружены за %.1f с, версия %s", time.monotonic() - started, scorer.version)
    return scorer


def release_freed_memory():
    """Загрузка весов оставляет освобождённую память у glibc; malloc_trim отдаёт её системе."""
    gc.collect()
    if sys.platform.startswith("linux"):
        try:
            ctypes.CDLL("libc.so.6").malloc_trim(0)
        except (OSError, AttributeError):
            pass


def create_app(loader: Callable[[], Any] = load_scorer) -> Flask:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    app = Flask(__name__)
    app.config["MAX_CONTENT_LENGTH"] = MAX_BODY_BYTES

    state: dict[str, Any] = {"scorer": None, "error": None}
    ready = threading.Event()
    turn = threading.Lock()

    def warm_up():
        try:
            state["scorer"] = loader()
        except Exception as error:  # noqa: BLE001 — сервис живёт и отвечает 503, причина в логе и /health
            log.exception("Модель не загрузилась")
            state["error"] = f"{type(error).__name__}: {error}"
        finally:
            ready.set()

    # Модели грузятся в фоне: gunicorn сразу принимает запросы, /health отвечает 503, пока идёт загрузка
    threading.Thread(target=warm_up, name="gift-ml-warm-up", daemon=True).start()

    def error(status: int, message: str):
        return jsonify({"error": message}), status

    @app.get("/health")
    def health():
        scorer = state["scorer"]
        if scorer is None:
            status = "failed" if ready.is_set() else "loading"
            return jsonify({"status": status, "error": state["error"]}), 503
        return jsonify({"status": "ok", "model_version": scorer.version})

    @app.post("/assess")
    def assess():
        if not ready.wait(WAIT_READY_SECONDS):
            return error(503, "Модель ещё загружается")
        scorer = state["scorer"]
        if scorer is None:
            return error(503, "Модель не загрузилась")

        data = request.get_json(silent=True)
        if not isinstance(data, dict) or not isinstance(data.get("wishlist"), dict) \
                or not isinstance(data.get("gift"), dict):
            return error(400, "Нужны объекты wishlist и gift")
        gift = dict(data["gift"])
        encoded = gift.pop("image_base64", None)
        if encoded is not None:
            try:
                gift["image"] = base64.b64decode(encoded, validate=True)
            except (binascii.Error, TypeError, ValueError):
                return error(400, "image_base64 не в base64")

        if not turn.acquire(timeout=WAIT_TURN_SECONDS):
            return error(503, "Помощник занят, попробуйте позже")
        try:
            result = scorer.assess(data["wishlist"], gift)
        except Exception as exc:  # noqa: BLE001
            if type(exc).__name__ == "AssessmentError":
                return error(422, str(exc))
            log.exception("Оценка не удалась")
            return error(500, "Оценка не удалась")
        finally:
            turn.release()
        return jsonify({"assessment": result.to_dict()})

    return app


def check() -> int:
    """Проверка при сборке образа: модели берутся из образа без сети и оценивают текст и фото."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    scorer = load_scorer()
    text = scorer.assess(SAMPLE_WISHLIST, {"source": "text", "text": "Настольная игра Каркассон", "price": 12000})
    photo = scorer.assess(SAMPLE_WISHLIST, {"source": "image", "image": sample_image()})
    for result in (text, photo):
        print(json.dumps(result.to_dict(), ensure_ascii=False))
        assert 0.0 <= result.probability <= 1.0
    assert text.matches, "позиция из вишлиста должна найтись"
    return 0


if __name__ == "__main__":
    if "--check" in sys.argv[1:]:
        sys.exit(check())
    create_app().run(host="127.0.0.1", port=8000, threaded=True)
