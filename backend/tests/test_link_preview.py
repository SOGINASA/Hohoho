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


def test_kaspi_blocked_abroad_explains_why(client, parser, monkeypatch):
    def blocked(url, session=None):
        raise OSError('403')

    monkeypatch.setattr(parser, 'fetch', blocked)
    response = Person(client, 'Aigerim').post(
        '/link-preview', json={'url': 'https://kaspi.kz/shop/p/apple-iphone-15-128gb-chernyi-113137790/'})
    assert response.status_code == 422 and 'Kaspi' in response.get_json()['error']


def test_title_entities_and_browser_headers_and_proxy(client, app, parser, monkeypatch):
    seen = {}

    def fetch(url, session=None):
        seen['proxies'] = session.proxies
        seen['agent'] = parser.USER_AGENT
        return url, '<html><head><meta property="og:title" content="iPhone 15 NanoSIM&amp;#43;eSIM"></head></html>'

    monkeypatch.setattr(parser, 'fetch', fetch)
    app.config['LINK_PREVIEW_PROXY'] = 'http://proxy.kz:3128'
    response = Person(client, 'Aigerim').post('/link-preview', json={'url': 'https://kaspi.kz/shop/p/x-1/'})
    assert response.get_json()['preview']['title'] == 'iPhone 15 NanoSIM+eSIM'
    assert seen['proxies'] == {'http': 'http://proxy.kz:3128', 'https': 'http://proxy.kz:3128'}
    assert 'Chrome' in seen['agent']


def test_ozon_title_from_link_without_loading_page(client, parser, monkeypatch):
    def never(url, session=None):
        raise AssertionError('Ozon не грузим')

    monkeypatch.setattr(parser, 'fetch', never)
    person = Person(client, 'Aigerim')
    body = person.post('/link-preview', json={
        'url': 'https://www.ozon.kz/product/teplye-noski-s-olenyami-dlya-detey-987654321/'}).get_json()
    assert body['preview'] == {'title': 'Теплые носки с оленями для детей', 'price_minor': None,
                               'currency': None, 'image_url': None, 'site': 'ozon.kz'}
    phone = person.post('/link-preview', json={
        'url': 'https://www.ozon.ru/product/smartfon-apple-iphone-15-128-gb-chernyy-1186513284/?asb=1'}).get_json()
    assert phone['preview']['title'] == 'Смартфон Apple iPhone 15 128 GB черный'


def test_wildberries_explains_why(client, parser, monkeypatch):
    monkeypatch.setattr(parser, 'fetch', lambda url, session=None: (_ for _ in ()).throw(AssertionError()))
    response = Person(client, 'Aigerim').post(
        '/link-preview', json={'url': 'https://www.wildberries.ru/catalog/169684889/detail.aspx'})
    assert response.status_code == 422 and 'Wildberries' in response.get_json()['error']
