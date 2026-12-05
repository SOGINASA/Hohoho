"""Превью товара по ссылке: настоящий разбор из ml/, сеть подменена."""
import pytest

from services import ml_bridge
from tests.helpers import Person

PAGE = '''<html><head>
<script type="application/ld+json">{"@type": "Product", "name": "Настолка Каркассон",
 "offers": {"price": "12900", "priceCurrency": "KZT"}, "image": "https://cdn.example.kz/k.jpg"}</script>
</head></html>'''


@pytest.fixture
def parser(app, monkeypatch):
    with app.app_context():
        module = ml_bridge.link_parser()
    monkeypatch.setattr(module, 'check_url_is_public', lambda url: None)
    return module


def test_preview_from_product_page(client, parser, monkeypatch):
    monkeypatch.setattr(parser, 'fetch', lambda url, session=None: (url, PAGE))
    response = Person(client, 'Aigerim').post('/link-preview', json={'url': 'https://www.shop.kz/p/1'})
    assert response.get_json()['preview'] == {
        'title': 'Настолка Каркассон', 'price_minor': 1_290_000, 'currency': 'KZT',
        'image_url': 'https://cdn.example.kz/k.jpg', 'site': 'shop.kz',
    }


def test_unreadable_page(client, parser, monkeypatch):
    def blocked(url, session=None):
        raise OSError('403')

    monkeypatch.setattr(parser, 'fetch', blocked)
    response = Person(client, 'Aigerim').post('/link-preview', json={'url': 'https://shop.kz/p/nastolka'})
    assert response.status_code == 422 and response.get_json()['code'] == 'preview_unavailable'


def test_private_address_behind_domain_is_refused(client, app, monkeypatch):
    with app.app_context():
        module = ml_bridge.link_parser()
    monkeypatch.setattr(module.socket, 'getaddrinfo', lambda host, port: [(2, 1, 6, '', ('10.0.0.5', 0))])
    response = Person(client, 'Aigerim').post('/link-preview', json={'url': 'https://sneaky.example.com/'})
    assert response.status_code == 400
