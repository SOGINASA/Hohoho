import pytest

from gift_ml.link_parser import UnsafeUrlError, check_url_is_public, parse_html, parse_price, slug_text

JSONLD_PAGE = """
<html><head><title>Магазин</title>
<script type="application/ld+json">
{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList"},
 {"@type":"Product","name":"Настольная игра Каркассон","description":"Классическая игра",
  "image":["/img/1.jpg"],"offers":{"@type":"Offer","price":"12 990","priceCurrency":"KZT"}}]}
</script></head><body></body></html>
"""

OG_PAGE = """
<html><head>
<meta property="og:title" content="Беспроводные наушники X1">
<meta property="og:description" content="Шумоподавление, 30 часов">
<meta property="og:image" content="https://cdn.example.com/x1.jpg">
<meta property="product:price:amount" content="24990.00">
</head></html>
"""


def test_jsonld_product():
    info = parse_html(JSONLD_PAGE, "https://shop.example.com/p/1")
    assert info.title == "Настольная игра Каркассон"
    assert info.price == 12990
    assert info.currency == "KZT"
    assert info.image_url == "https://shop.example.com/img/1.jpg"
    assert not info.warnings


def test_open_graph():
    info = parse_html(OG_PAGE, "https://shop.example.com/x1")
    assert info.title == "Беспроводные наушники X1"
    assert "Шумоподавление" in info.description
    assert info.price == 24990


def test_slug_fallback():
    info = parse_html("<html></html>", "https://kaspi.kz/shop/p/nastolnaja-igra-karkasson-100500/")
    assert info.from_slug
    assert info.title == "nastolnaja igra karkasson"
    assert any("Цена" in w for w in info.warnings)


@pytest.mark.parametrize("raw,expected", [
    ("12 990 ₸", 12990), ("1 499,50", 1499.5), (5000, 5000), ("бесплатно", None), (None, None), ("0", None),
])
def test_parse_price(raw, expected):
    assert parse_price(raw) == expected


def test_slug_text_strips_ids():
    assert slug_text("https://example.com/catalog/123/lego-technic-set.html") == "lego technic set"


@pytest.mark.parametrize("url", [
    "http://127.0.0.1/admin", "http://localhost:80/", "http://10.0.0.5/", "http://169.254.169.254/latest/meta-data",
    "http://[::1]/", "file:///etc/passwd", "ftp://example.com/x", "http://user:pw@example.com/",
    "http://example.com:8080/",
])
def test_unsafe_urls_rejected(url):
    with pytest.raises(UnsafeUrlError):
        check_url_is_public(url)
