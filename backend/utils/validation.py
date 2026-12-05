"""Разбор входных данных."""
import ipaddress
from datetime import datetime, timezone
from urllib.parse import urlparse

from flask import request

from utils.errors import invalid

CURRENCIES = ('KZT', 'RUB', 'USD')


def json_body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise invalid('Данные не предоставлены')
    return data


def clean(value, limit):
    """Строка без крайних пробелов, обрезанная до limit; всё остальное — пустая строка."""
    return value.strip()[:limit] if isinstance(value, str) else ''


def parse_datetime(value, field):
    if not isinstance(value, str):
        raise invalid('Укажите дату', field)
    try:
        parsed = datetime.fromisoformat(value.replace('Z', '+00:00'))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        parsed = parsed.astimezone(timezone.utc)
    except (ValueError, OverflowError):
        raise invalid('Неверный формат даты', field)
    if not 2000 <= parsed.year <= 2100:
        raise invalid('Дата вне разумных пределов', field)
    return parsed


def public_http_url(value):
    """
    Ссылка на товар: только http(s) и доменное имя. Локальные адреса и IP отклоняются.
    Пустое значение — None. DNS здесь не проверяется: сервер по этой ссылке не ходит
    (за это отвечает link_parser в /link-preview).
    """
    raw = clean(value, 500)
    if not raw:
        return None
    if '://' not in raw:
        raw = f'https://{raw}'
    try:
        parsed = urlparse(raw)
        host = (parsed.hostname or '').rstrip('.').lower()
    except ValueError:
        raise invalid('Это не похоже на ссылку', 'url')
    if parsed.scheme.lower() not in ('http', 'https'):
        raise invalid('Нужна ссылка на сайт: http или https', 'url')
    if '.' not in host or host == 'localhost' or host.endswith(('.localhost', '.local', '.internal')):
        raise invalid('Нужна ссылка на сайт', 'url')
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        raise invalid('Ссылки на IP-адреса не принимаются', 'url')
    if host.replace('.', '').isdigit():
        raise invalid('Ссылки на IP-адреса не принимаются', 'url')
    return raw[:500]
