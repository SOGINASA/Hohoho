"""Даты в часовом поясе группы."""
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from models import utcnow

DEFAULT_TIMEZONE = 'Asia/Almaty'


def zone(name):
    try:
        return ZoneInfo(name or DEFAULT_TIMEZONE)
    except Exception:
        return timezone(timedelta(hours=5))


def local_date(moment, tz_name):
    return moment.astimezone(zone(tz_name)).date()


def end_of_day(moment, tz_name):
    day = local_date(moment, tz_name)
    return datetime.combine(day, time(23, 59), tzinfo=zone(tz_name)).astimezone(timezone.utc)


def phase(group, now=None):
    """gathering | drawn | exchanged | archived"""
    now = now or utcnow()
    exchange = group.exchange_at
    local = exchange.astimezone(zone(group.timezone))
    year = local.year + (1 if local.month == 12 else 0)
    archive_at = datetime(year, 1, 8, tzinfo=zone(group.timezone))
    if now >= archive_at and now > exchange:
        return 'archived'
    if now > exchange + timedelta(days=1):
        return 'exchanged'
    return 'drawn' if group.drawn_at else 'gathering'


def floor_to(moment, seconds):
    stamp = int(moment.timestamp())
    return datetime.fromtimestamp(stamp - stamp % seconds, tz=timezone.utc)
