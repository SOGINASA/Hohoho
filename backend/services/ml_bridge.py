"""
Связь с модулем ml/. Он необязателен: превью ссылок требует только requests и beautifulsoup4.
Оценку подарка делает сервис ml по адресу ML_SERVICE_URL (так в docker-compose.yml), а без него —
модель в этом же процессе, если стоят зависимости из ml/requirements.txt (torch и модели, несколько гигабайт).
"""
import base64
import html
import importlib.util
import ipaddress
import logging
import sys
import threading
from concurrent.futures import ThreadPoolExecutor, TimeoutError as FutureTimeout
from pathlib import Path
from urllib.parse import urlparse

from flask import current_app

from utils.errors import ApiError, invalid
from utils.validation import CURRENCIES

log = logging.getLogger(__name__)

ASSESS_TIMEOUT = 15
VERDICT = {'likely': 'good', 'maybe': 'maybe', 'unlikely': 'risky'}

_lock = threading.Lock()
_executor = ThreadPoolExecutor(max_workers=1, thread_name_prefix='gift-ml')
_scorer = None


# Маркетплейсы (Kaspi, Ozon) отвечают ботам ошибкой или пустой страницей — представляемся браузером
BROWSER_USER_AGENT = ('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 '
                      '(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')


def link_parser():
    """Загружаем один файл, не весь пакет gift_ml: тот тянет за собой numpy и модель."""
    name = 'gift_link_parser'
    with _lock:
        if name not in sys.modules:
            path = Path(current_app.config['ML_DIR']) / 'gift_ml' / 'link_parser.py'
            spec = importlib.util.spec_from_file_location(name, path)
            module = importlib.util.module_from_spec(spec)
            sys.modules[name] = module
            try:
                spec.loader.exec_module(module)
            except Exception:
                del sys.modules[name]
                raise
            module.USER_AGENT = BROWSER_USER_AGENT
        return sys.modules[name]


def _session():
    """
    Kaspi отдаёт страницы только из Казахстана: с сервера за границей превью не получится.
    LINK_PREVIEW_PROXY (http://user:pass@host:port) пускает такие запросы через прокси в KZ.
    """
    import requests
    session = requests.Session()
    proxy = current_app.config.get('LINK_PREVIEW_PROXY')
    if proxy:
        session.proxies = {'http': proxy, 'https': proxy}
    return session


def unavailable_preview():
    return ApiError(422, 'Не получилось прочитать страницу. Впиши название вручную.', 'preview_unavailable')


def _is(host, domain):
    return host == domain or host.endswith('.' + domain)


def link_preview(url):
    host = (urlparse(url).hostname or '').lower()
    site = host.removeprefix('www.')
    # Ozon и WB закрыты проверкой на бота даже из Казахстана — страницу не грузим, это только лишние секунды
    if _is(host, 'ozon.kz') or _is(host, 'ozon.ru'):
        from services.slug_title import ozon_title
        title = ozon_title(url)
        if not title:
            raise ApiError(422, 'Ozon не показывает страницу товара. Впиши название сам — ссылка сохранится.',
                           'preview_unavailable')
        return {'title': title[:120], 'price_minor': None, 'currency': None, 'image_url': None, 'site': site}
    if any(_is(host, domain) for domain in ('wildberries.ru', 'wildberries.kz', 'wb.ru')):
        raise ApiError(422, 'Wildberries не даёт прочитать страницу товара. Впиши название сам — ссылка сохранится.',
                       'preview_unavailable')
    try:
        parser = link_parser()
        info = parser.resolve_link(url, session=_session())
    except Exception as error:
        if type(error).__name__ == 'UnsafeUrlError':
            raise invalid('Такую ссылку открыть нельзя', 'url')
        log.warning('Превью ссылки не получилось: %s', type(error).__name__)
        raise unavailable_preview()
    if not info.title or info.from_slug:
        log.info('Превью %s не получилось: %s', host, '; '.join(info.warnings[:1]))
        if host == 'kaspi.kz' or host.endswith('.kaspi.kz'):
            raise ApiError(422, 'Kaspi не открывает страницу нашему серверу. Впиши название сам — ссылка сохранится.',
                           'preview_unavailable')
        raise unavailable_preview()

    currency = (info.currency or '').upper()
    if not currency:
        currency = 'KZT' if host.endswith('.kz') else 'RUB' if host.endswith('.ru') else ''
    price = None
    if info.price and currency in CURRENCIES and info.price < 10 ** 9:
        price = round(info.price * 100)
    try:
        ipaddress.ip_address(site)
        site = None
    except ValueError:
        pass
    return {
        # Сайты экранируют дважды: «NanoSIM&#43;eSIM» → «NanoSIM+eSIM»
        'title': html.unescape(info.title)[:120],
        'price_minor': price,
        'currency': currency if price else None,
        'image_url': info.image_url if info.image_url.startswith('https://') and len(info.image_url) <= 500 else None,
        'site': site,
    }


def ml_unavailable():
    return ApiError(503, 'Помощник не отвечает, попробуй чуть позже', 'ml_unavailable')


def _assess(ml_dir, wishlist, gift):
    global _scorer
    if ml_dir not in sys.path:
        sys.path.append(ml_dir)
    from gift_ml import GiftInput, GiftScorer
    if _scorer is None:
        _scorer = GiftScorer.load()
    return _scorer.assess(wishlist, GiftInput(**gift)).to_dict()


def _assess_in_process(wishlist, gift):
    """Модель в этом же процессе: для запуска без Docker, когда зависимости ml/ стоят рядом."""
    future = _executor.submit(_assess, str(current_app.config['ML_DIR']), wishlist, gift)
    try:
        return future.result(timeout=ASSESS_TIMEOUT)
    except FutureTimeout:
        future.cancel()
        raise ml_unavailable()
    except Exception as error:
        if type(error).__name__ == 'AssessmentError':
            raise invalid(str(error))
        log.warning('Помощник подарка недоступен: %s: %s', type(error).__name__, error)
        raise ml_unavailable()


def _assess_remote(base_url, wishlist, gift):
    """Модель в сервисе ml (ml/server.py): моделям нужно ~1,8 ГБ, их держит один процесс на все воркеры."""
    import requests
    gift = dict(gift)
    if gift.get('image') is not None:
        gift['image_base64'] = base64.b64encode(gift.pop('image')).decode('ascii')
    try:
        response = requests.post(f'{base_url.rstrip("/")}/assess', json={'wishlist': wishlist, 'gift': gift},
                                 timeout=(3, ASSESS_TIMEOUT))
    except requests.RequestException as error:
        log.warning('Сервис помощника подарка недоступен: %s', type(error).__name__)
        raise ml_unavailable()
    try:
        body = response.json()
    except ValueError:
        body = None
    if not isinstance(body, dict):
        body = {}
    if response.status_code == 422 and isinstance(body.get('error'), str):
        raise invalid(body['error'])
    if response.status_code != 200 or not isinstance(body.get('assessment'), dict):
        log.warning('Сервис помощника подарка ответил %s: %s', response.status_code, body.get('error'))
        raise ml_unavailable()
    return body['assessment']


def assess_gift(membership, budget_minor, gift):
    """Оценить подарок по вишлисту получателя. Имя получателя в модель не передаётся."""
    sizes = ', '.join(filter(None, [membership.size_clothing, membership.size_shoes, membership.size_ring]))
    wishlist = {
        'items': [{'title': i.title, 'comment': i.comment or '', 'link': i.url or ''} for i in membership.items],
        'do_not_gift': membership.do_not_gift or '',
        'interests': membership.interests or '',
        'sizes': sizes,
        'budget': budget_minor / 100,
    }
    service_url = current_app.config.get('ML_SERVICE_URL')
    if service_url:
        result = _assess_remote(service_url, wishlist, gift)
    else:
        result = _assess_in_process(wishlist, gift)
    try:
        return to_frontend(result)
    except (KeyError, TypeError) as error:
        log.warning('Помощник подарка вернул неожиданный ответ: %s: %s', type(error).__name__, error)
        raise ml_unavailable()


def to_frontend(result):
    """Assessment.to_dict() из ml/ → формат фронтенда и iOS."""
    reasons = [{'kind': 'match', 'text': f'Похоже на «{m["wishlist_item"]}» из вишлиста'} for m in result['matches']]
    reasons += [{'kind': 'budget' if c['type'] == 'over_budget' else 'conflict', 'text': c['detail']}
                for c in result['conflicts']]
    reasons += [{'kind': 'note', 'text': text} for text in result['reasons']]
    return {
        'score': round(result['probability'] * 100),
        'verdict': VERDICT[result['verdict']],
        'reasons': reasons,
        'limitations': ' '.join(result['limitations']) or None,
    }
