"""Суммы, даты и разбор того, что человек пишет боту."""
import re
from datetime import date, datetime, time, timedelta

from flask import current_app

from models import utcnow
from services import clock, telegram

SYMBOLS = {'KZT': '₸', 'RUB': '₽', 'USD': '$'}
CURRENCY_WORDS = {
    'kzt': 'KZT', '₸': 'KZT', 'тг': 'KZT', 'тенге': 'KZT',
    'rub': 'RUB', '₽': 'RUB', 'руб': 'RUB', 'р': 'RUB', 'рублей': 'RUB',
    'usd': 'USD', '$': 'USD',
}

_username_cache = {}


def money(minor, currency):
    amount = f'{round(minor / 100):,}'.replace(',', ' ')
    return f'${amount}' if currency == 'USD' else f'{amount} {SYMBOLS.get(currency, currency)}'


def parse_budget(raw):
    """«10 000», «30 USD», «$30», «3000 руб» → (сумма в минимальных единицах, валюта) или None."""
    match = re.fullmatch(r'\s*(\$)?\s*(\d[\d\s]*)\s*([^\d\s]*?)\.?\s*', raw.lower())
    if not match:
        return None
    prefix, digits, suffix = match.groups()
    currency = CURRENCY_WORDS.get(prefix or suffix) if (prefix or suffix) else 'KZT'
    amount = int(re.sub(r'\s', '', digits))
    if not currency or not 0 < amount <= 10 ** 10:
        return None
    return amount * 100, currency


def today():
    return clock.local_date(utcnow(), clock.DEFAULT_TIMEZONE)


def parse_date(raw):
    """«25.12», «25.12.2026», «2026-12-25», «сегодня», «завтра» → date или None."""
    word = raw.strip().lower()
    now = today()
    if word == 'сегодня':
        return now
    if word == 'завтра':
        return now + timedelta(days=1)
    try:
        if re.fullmatch(r'\d{4}-\d{2}-\d{2}', word):
            return date.fromisoformat(word)
        match = re.fullmatch(r'(\d{1,2})[./](\d{1,2})(?:[./](\d{2}|\d{4}))?', word)
        if not match:
            return None
        day, month, year = match.groups()
        if year:
            return date(int(year) + (2000 if len(year) == 2 else 0), int(month), int(day))
        result = date(now.year, int(month), int(day))
        # «07.01», написанное в декабре, — это следующий январь
        return result if result >= now else result.replace(year=now.year + 1)
    except ValueError:
        return None


def noon_iso(day):
    """Как фронтенд: полдень выбранного дня по времени группы."""
    return datetime.combine(day, time(12), tzinfo=clock.zone(clock.DEFAULT_TIMEZONE)).isoformat()


def short_date(iso):
    return datetime.fromisoformat(iso).strftime('%d.%m.%Y')


def message_time(iso, tz_name):
    return datetime.fromisoformat(iso).astimezone(clock.zone(tz_name)).strftime('%d.%m %H:%M')


def bot_username():
    name = current_app.config.get('TELEGRAM_BOT_USERNAME')
    if name:
        return name
    token = current_app.config.get('TELEGRAM_BOT_TOKEN')
    if token not in _username_cache:
        _username_cache[token] = (telegram.call('getMe', {}) or {}).get('username', '')
    return _username_cache[token]


def app_url(path=''):
    base = current_app.config.get('PUBLIC_APP_URL', '').rstrip('/')
    return f'{base}{path}' if base else ''


def looks_like_link(raw):
    return bool(re.fullmatch(r'(https?://\S+|(www\.)?[\w-]+(\.[\w-]+)*\.[a-zа-я]{2,}/\S*)', raw.strip(), re.I))
