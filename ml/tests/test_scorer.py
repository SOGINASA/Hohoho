import numpy as np
import pytest

from gift_ml.encoders import HashingEncoder
from gift_ml.features import FEATURE_NAMES, FeatureBuilder, split_phrases
from gift_ml.schemas import GiftInput, Wishlist
from gift_ml.scorer import AssessmentError, GiftScorer, extract_price_from_text


class StubModel:
    """Возвращает вероятность из сходства с вишлистом — для проверки обвязки без обучения."""

    def predict_proba(self, X):
        wish = np.nan_to_num(X[:, FEATURE_NAMES.index("wish_max")], nan=0.0)
        p = np.clip(wish, 0, 1)
        return np.stack([1 - p, p], axis=1)


@pytest.fixture(scope="module")
def scorer():
    return GiftScorer(StubModel(), HashingEncoder(), {"version": "test"})


WISHLIST = {
    "items": [{"title": "Настольная игра Каркассон"}, {"title": "Термос для чая", "comment": "1 литр"}],
    "do_not_gift": "не дарите косметику, алкоголь",
    "sizes": "M",
    "budget": 10000,
}


def test_split_phrases_removes_negations():
    assert split_phrases("Не дарите косметику, никаких носков; алкоголь и сладкое") == \
        ["косметику", "носков", "алкоголь", "сладкое"]


def test_features_shape_and_missing():
    b = FeatureBuilder(HashingEncoder())
    ctx = b.wish_context(Wishlist.from_dict({"items": []}))
    x = b.features(ctx, HashingEncoder().encode_text(["что-то"])[0], None)
    assert x.shape == (len(FEATURE_NAMES),)
    assert np.isnan(x[FEATURE_NAMES.index("wish_max")])
    assert x[FEATURE_NAMES.index("has_price")] == 0


def test_exact_wish_scores_higher(scorer):
    hit = scorer.assess(WISHLIST, {"source": "text", "text": "Настольная игра Каркассон", "price": 9000})
    miss = scorer.assess(WISHLIST, {"source": "text", "text": "Набор отвёрток", "price": 9000})
    assert hit.probability > miss.probability
    assert hit.matches and hit.matches[0].wishlist_item == "Настольная игра Каркассон"
    d = hit.to_dict()
    assert set(d) >= {"probability", "verdict", "gift", "matches", "conflicts", "reasons", "limitations"}


def test_conflicts(scorer):
    res = scorer.assess(WISHLIST, {"source": "text", "text": "алкоголь", "price": 25000})
    types = {c.type for c in res.conflicts}
    assert types == {"do_not_gift", "over_budget"}


def test_price_from_text(scorer):
    assert extract_price_from_text("Наушники за 15 000 тг") == 15000
    res = scorer.assess(WISHLIST, {"source": "text", "text": "Термос за 7000 ₸"})
    assert res.gift["price"] == 7000


def test_input_errors(scorer):
    with pytest.raises(AssessmentError):
        scorer.assess(WISHLIST, {"source": "text", "text": " "})
    with pytest.raises(AssessmentError):
        scorer.assess(WISHLIST, {"source": "link", "url": "http://127.0.0.1:5000/admin"})
    with pytest.raises(AssessmentError):
        scorer.assess(WISHLIST, GiftInput(source="image", image=None))
    with pytest.raises(ValueError):
        GiftInput.from_dict({"source": "video"})


def test_image_source(scorer):
    import io

    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (32, 32), "red").save(buf, format="PNG")
    res = scorer.assess(WISHLIST, {"source": "image", "image": buf.getvalue()})
    assert res.gift["source"] == "image"
    assert len(res.gift["detected_as"]) == 3
    assert 0.0 <= res.probability <= 1.0
