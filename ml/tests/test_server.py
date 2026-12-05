import base64
import threading

import numpy as np
import pytest

import server
from gift_ml.encoders import HashingEncoder
from gift_ml.features import FEATURE_NAMES
from gift_ml.scorer import GiftScorer


class StubModel:
    def predict_proba(self, X):
        p = np.clip(np.nan_to_num(X[:, FEATURE_NAMES.index("wish_max")], nan=0.0), 0, 1)
        return np.stack([1 - p, p], axis=1)


def stub_scorer():
    return GiftScorer(StubModel(), HashingEncoder(), {"version": "test"})


def ready_client(loader=stub_scorer):
    app = server.create_app(loader)
    client = app.test_client()
    for _ in range(100):  # модель грузится в фоне
        if client.get("/health").get_json()["status"] != "loading":
            break
        threading.Event().wait(0.02)
    return client


@pytest.fixture(scope="module")
def client():
    return ready_client()


def test_health_reports_model_version(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.get_json() == {"status": "ok", "model_version": "test"}


def test_text_assessment(client):
    response = client.post("/assess", json={"wishlist": server.SAMPLE_WISHLIST,
                                            "gift": {"source": "text", "text": "Настольная игра Каркассон"}})
    assert response.status_code == 200
    result = response.get_json()["assessment"]
    assert 0 <= result["probability"] <= 1
    assert result["matches"][0]["wishlist_item"] == "Настольная игра Каркассон"
    assert result["model_version"] == "test"


def test_photo_comes_as_base64(client):
    image = base64.b64encode(server.sample_image()).decode()
    response = client.post("/assess", json={"wishlist": server.SAMPLE_WISHLIST,
                                            "gift": {"source": "image", "image_base64": image}})
    assert response.status_code == 200
    assert response.get_json()["assessment"]["gift"]["source"] == "image"


def test_input_errors_are_422_and_readable(client):
    response = client.post("/assess", json={"wishlist": {}, "gift": {"source": "text", "text": "a"}})
    assert response.status_code == 422
    assert response.get_json()["error"] == "Опишите подарок хотя бы парой слов"


def test_malformed_requests_are_400(client):
    assert client.post("/assess", json={"gift": {"source": "text", "text": "игра"}}).status_code == 400
    assert client.post("/assess", data="not json").status_code == 400
    bad = {"wishlist": {}, "gift": {"source": "image", "image_base64": "%%%"}}
    assert client.post("/assess", json=bad).status_code == 400


def test_failed_model_gives_503():
    def broken():
        raise RuntimeError("нет файла модели")

    client = ready_client(broken)
    health = client.get("/health")
    assert health.status_code == 503
    assert health.get_json()["status"] == "failed"
    response = client.post("/assess", json={"wishlist": {}, "gift": {"source": "text", "text": "игра"}})
    assert response.status_code == 503
