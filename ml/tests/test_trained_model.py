"""Проверки поведения обученной модели (нужны artifacts/gift_model.joblib и скачанный CLIP)."""

import pytest

from gift_ml.scorer import DEFAULT_ARTIFACT

pytestmark = pytest.mark.skipif(not DEFAULT_ARTIFACT.exists(), reason="модель не обучена: python scripts/train.py")


@pytest.fixture(scope="module")
def scorer():
    from gift_ml import GiftScorer

    return GiftScorer.load()


WISHLIST = {
    "items": [{"title": "Настольная игра Каркассон"}, {"title": "Хороший кофе в зёрнах"}],
    "interests": "люблю настолки и походы в горы",
    "do_not_gift": "косметику, алкоголь",
    "budget": 15000,
}


def p(scorer, text, price=None):
    return scorer.assess(WISHLIST, {"source": "text", "text": text, "price": price}).probability


def test_ranking(scorer):
    exact = p(scorer, "Каркассон, настольная игра", 12000)
    same_cat = p(scorer, "Настольная игра Мафия", 6000)
    unrelated = p(scorer, "Набор отвёрток", 8000)
    banned = p(scorer, "Бутылка виски", 12000)
    assert exact > same_cat > banned
    assert exact > unrelated > banned


def test_over_budget_lowers_probability(scorer):
    assert p(scorer, "Настольная игра Каркассон", 12000) > p(scorer, "Настольная игра Каркассон", 60000)


def test_english_input(scorer):
    assert p(scorer, "Carcassonne board game", 12000) > p(scorer, "lipstick", 12000)
