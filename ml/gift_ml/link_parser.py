"""Извлечение названия, описания, цены и картинки товара по ссылке.

Защита от SSRF: только http/https, стандартные порты, каждый адрес (включая
адреса после редиректов) резолвится и должен быть публичным. Ограничены размер
ответа и время ожидания.

Маркетплейсы часто отдают данные только через JavaScript или блокируют ботов —
тогда используется запасной вариант: слова из адреса страницы (slug).
"""

from __future__ import annotations

import ipaddress
import json
import re
import socket
from dataclasses import dataclass, field
from urllib.parse import unquote, urljoin, urlparse

MAX_BYTES = 2 * 1024 * 1024
TIMEOUT = 6
MAX_REDIRECTS = 4
USER_AGENT = "Mozilla/5.0 (compatible; GiftAssessmentBot/1.0)"


class UnsafeUrlError(ValueError):
    pass


@dataclass
class LinkInfo:
    url: str
    title: str = ""
    description: str = ""
    price: float | None = None
    currency: str = ""
    image_url: str = ""
    from_slug: bool = False
    warnings: list[str] = field(default_factory=list)


def check_url_is_public(url: str) -> None:
    """Бросает UnsafeUrlError, если URL ведёт не в публичный интернет."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise UnsafeUrlError("Поддерживаются только ссылки http и https")
    if not parsed.hostname:
        raise UnsafeUrlError("В ссылке нет адреса сайта")
    if parsed.username or parsed.password:
        raise UnsafeUrlError("Ссылки с логином и паролем не поддерживаются")
    if parsed.port not in (None, 80, 443):
        raise UnsafeUrlError("Нестандартный порт не поддерживается")
    try:
        infos = socket.getaddrinfo(parsed.hostname, None)
    except socket.gaierror as exc:
        raise UnsafeUrlError("Не удалось найти сайт по ссылке") from exc
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global or ip.is_multicast:
            raise UnsafeUrlError("Ссылка ведёт во внутреннюю сеть")


def fetch(url: str, session=None) -> tuple[str, str]:
    """Загружает страницу с проверкой каждого редиректа. Возвращает (итоговый url, html)."""
    import requests

    sess = session or requests.Session()
    current = url
    for _ in range(MAX_REDIRECTS + 1):
        check_url_is_public(current)
        resp = sess.get(
            current,
            timeout=TIMEOUT,
            allow_redirects=False,
            stream=True,
            headers={"User-Agent": USER_AGENT, "Accept-Language": "ru,en;q=0.8"},
        )
        if resp.is_redirect or resp.is_permanent_redirect:
            current = urljoin(current, resp.headers.get("Location", ""))
            resp.close()
            continue
        resp.raise_for_status()
        ctype = resp.headers.get("Content-Type", "")
        if "html" not in ctype and "xml" not in ctype:
            resp.close()
            raise ValueError(f"Ссылка ведёт не на веб-страницу ({ctype or 'неизвестный тип'})")
        chunks, size = [], 0
        for chunk in resp.iter_content(64 * 1024):
            size += len(chunk)
            if size > MAX_BYTES:
                break
            chunks.append(chunk)
        resp.close()
        encoding = resp.encoding if resp.encoding and resp.encoding.lower() != "iso-8859-1" else "utf-8"
        return current, b"".join(chunks).decode(encoding, errors="replace")
    raise UnsafeUrlError("Слишком много перенаправлений")


_PRICE_RE = re.compile(r"\d[\d\s  ]*(?:[.,]\d{1,2})?")


def parse_price(value) -> float | None:
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value) if value > 0 else None
    m = _PRICE_RE.search(str(value))
    if not m:
        return None
    num = re.sub(r"[\s  ]", "", m.group(0)).replace(",", ".")
    try:
        price = float(num)
    except ValueError:
        return None
    return price if price > 0 else None


def _iter_jsonld(soup):
    for tag in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(tag.string or "")
        except (json.JSONDecodeError, TypeError):
            continue
        stack = [data]
        while stack:
            node = stack.pop()
            if isinstance(node, list):
                stack.extend(node)
            elif isinstance(node, dict):
                yield node
                for key in ("@graph", "itemListElement", "mainEntity"):
                    if key in node:
                        stack.append(node[key])


def _jsonld_product(soup) -> dict:
    for node in _iter_jsonld(soup):
        types = node.get("@type")
        types = types if isinstance(types, list) else [types]
        if "Product" in types:
            return node
    return {}


def slug_text(url: str) -> str:
    """Слова из пути ссылки: /shop/p/nastolnaya-igra-karkasson-12345/ → 'nastolnaya igra karkasson'."""
    path = unquote(urlparse(url).path)
    parts = [p for p in re.split(r"[/_\-+.]", path) if p]
    words = [p for p in parts if not re.fullmatch(r"\d+|p|shop|product|products|item|catalog|html?|php|index|ru|kk|kz|en|us|gb|en-us|detail|www", p, re.I)]
    return " ".join(words[-12:])


def parse_html(html: str, url: str) -> LinkInfo:
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    info = LinkInfo(url=url)

    def meta(*names: str) -> str:
        for name in names:
            tag = soup.find("meta", attrs={"property": name}) or soup.find("meta", attrs={"name": name}) \
                or soup.find("meta", attrs={"itemprop": name})
            if tag and tag.get("content"):
                return tag["content"].strip()
        return ""

    product = _jsonld_product(soup)
    info.title = (
        (product.get("name") or "").strip()
        or meta("og:title", "twitter:title")
        or (soup.title.string.strip() if soup.title and soup.title.string else "")
        or (soup.h1.get_text(" ", strip=True) if soup.h1 else "")
    )
    info.description = (
        (product.get("description") or "").strip() if isinstance(product.get("description"), str) else ""
    ) or meta("og:description", "description", "twitter:description")

    offers = product.get("offers")
    offers = offers[0] if isinstance(offers, list) and offers else offers
    if isinstance(offers, dict):
        info.price = parse_price(offers.get("price") or offers.get("lowPrice"))
        info.currency = offers.get("priceCurrency", "") or ""
    if info.price is None:
        info.price = parse_price(meta("product:price:amount", "og:price:amount", "price"))
        info.currency = info.currency or meta("product:price:currency", "og:price:currency", "priceCurrency")

    image = product.get("image")
    if isinstance(image, list) and image:
        image = image[0]
    if isinstance(image, dict):
        image = image.get("url")
    info.image_url = urljoin(url, image or meta("og:image", "twitter:image") or "")

    if not info.title:
        info.title = slug_text(url)
        info.from_slug = bool(info.title)
        info.warnings.append("Страница не отдала название товара — использованы слова из ссылки")
    if info.price is None:
        info.warnings.append("Цена по ссылке не найдена — бюджет не проверен")
    return info


def resolve_link(url: str, session=None) -> LinkInfo:
    url = url.strip()
    check_url_is_public(url)  # ошибка небезопасной ссылки поднимается наверх
    try:
        final_url, html = fetch(url, session=session)
        return parse_html(html, final_url)
    except UnsafeUrlError:
        raise
    except Exception as exc:  # сеть, 403 от маркетплейса, таймаут и т.д.
        info = LinkInfo(url=url, title=slug_text(url), from_slug=True)
        info.warnings.append(f"Страницу не удалось загрузить ({type(exc).__name__}) — использованы слова из ссылки")
        info.warnings.append("Цена по ссылке не найдена — бюджет не проверен")
        return info


def fetch_image(url: str, session=None, max_bytes: int = 5 * 1024 * 1024) -> bytes:
    import requests

    sess = session or requests.Session()
    current = url
    for _ in range(MAX_REDIRECTS + 1):
        check_url_is_public(current)
        resp = sess.get(current, timeout=TIMEOUT, allow_redirects=False, stream=True,
                        headers={"User-Agent": USER_AGENT})
        if resp.is_redirect or resp.is_permanent_redirect:
            current = urljoin(current, resp.headers.get("Location", ""))
            resp.close()
            continue
        resp.raise_for_status()
        if not resp.headers.get("Content-Type", "").startswith("image/"):
            raise ValueError("Ссылка на картинку не ведёт на изображение")
        data = b""
        for chunk in resp.iter_content(64 * 1024):
            data += chunk
            if len(data) > max_bytes:
                raise ValueError("Картинка слишком большая")
        return data
    raise UnsafeUrlError("Слишком много перенаправлений")
