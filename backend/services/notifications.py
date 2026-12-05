"""
Уведомления: почта или Telegram. В тексте только факт события — без имён
получателей, Санты и без текста сообщений.

События складываются в таблицу notifications, рассылает их фоновый воркер.
Ночью (по умолчанию 23:00–9:00 по времени группы) они копятся и утром приходят одним сообщением.
"""
import logging
import smtplib
from datetime import datetime, time, timedelta, timezone
from email.message import EmailMessage

from flask import current_app
from sqlalchemy import or_, update

from models import db, Group, Membership, Notification, User, utcnow
from services.clock import floor_to, local_date, zone

log = logging.getLogger(__name__)

SANTA_DELAY_SECONDS = 5 * 60
MAX_ATTEMPTS = 5

TEXTS = {
    'draw': 'Жеребьёвка прошла. Открой приложение и узнай, кому даришь.',
    'message_from_santa': 'Новое сообщение от Санты.',
    'message_from_recipient': 'Новое сообщение от твоего получателя.',
    'nudge': 'Напоминание: заполни вишлист, чтобы Санте было проще.',
    'thanks': 'Тебе сказали спасибо за подарок.',
    'draw_failed': 'Жеребьёвка не прошла в назначенный день: проверь исключения и запусти её вручную.',
}


def after_quiet_hours(moment, tz_name):
    """Если момент попадает в тихие часы — перенести на их конец."""
    quiet = current_app.config.get('NOTIFY_QUIET_HOURS')
    if not quiet:
        return moment
    start, end = quiet
    local = moment.astimezone(zone(tz_name))
    if start > end:
        is_quiet = local.hour >= start or local.hour < end
    else:
        is_quiet = start <= local.hour < end
    if not is_quiet:
        return moment
    day = local.date()
    if local.hour >= end:
        day += timedelta(days=1)
    return datetime.combine(day, time(end), tzinfo=zone(tz_name)).astimezone(timezone.utc)


def notify(user, group, kind, text=None, dedupe_key=None, send_after=None):
    """
    Поставить уведомление в очередь. Коммит — на вызывающей стороне.
    Оно же попадает в центр уведомлений в приложении. Если человек выбрал «не присылать»,
    запись остаётся только в центре: рассылать её некуда.
    """
    if user is None or not user.is_active:
        return
    if dedupe_key and Notification.query.filter_by(dedupe_key=dedupe_key).first():
        return
    silent = user.notification_channel == 'none'
    when = send_after or utcnow()
    db.session.add(Notification(
        user_id=user.id,
        group_id=group.id,
        kind=kind,
        text=text or TEXTS[kind],
        dedupe_key=dedupe_key,
        # В центре событие видно с send_after: тихие часы его не прячут, задержка Санты — прячет
        send_after=when if silent else after_quiet_hours(when, group.timezone),
        sent_at=utcnow() if silent else None,
    ))


def notify_message(pair, sender):
    """
    О новом сообщении — другой стороне. Пока предыдущее такое же не отправлено, второе не копим.
    Уведомление о сообщении Санты уходит на следующей границе 5 минут: точное время его выдало бы.
    """
    to_recipient = sender == 'giver'
    user = pair.recipient if to_recipient else pair.giver
    kind = 'message_from_santa' if to_recipient else 'message_from_recipient'
    waiting = Notification.query.filter_by(user_id=user.id, group_id=pair.group_id, kind=kind,
                                           sent_at=None).first()
    if waiting:
        return
    when = utcnow()
    if to_recipient:
        when = floor_to(when, SANTA_DELAY_SECONDS) + timedelta(seconds=SANTA_DELAY_SECONDS)
    notify(user, pair.group, kind, send_after=when)


def drop_pending_message(user_id, group_id, my_side):
    """Переписку прочитали раньше, чем ушло уведомление, — оно больше не нужно."""
    kind = 'message_from_santa' if my_side == 'recipient' else 'message_from_recipient'
    Notification.query.filter_by(user_id=user_id, group_id=group_id, kind=kind, sent_at=None).delete()


def enqueue_exchange_reminders():
    """Напомнить о близкой дате вручения (за REMINDER_DAYS_BEFORE дней и меньше), один раз на дату."""
    now = utcnow()
    horizon = now + timedelta(days=current_app.config['REMINDER_DAYS_BEFORE'])
    groups = Group.query.filter(Group.exchange_at > now, Group.exchange_at <= horizon).all()
    for group in groups:
        day = local_date(group.exchange_at, group.timezone)
        days = (day - local_date(now, group.timezone)).days
        when = 'сегодня' if days <= 0 else 'завтра' if days == 1 else f'через {days} дн.'
        for membership in Membership.query.filter_by(group_id=group.id).all():
            notify(membership.user, group, 'exchange',
                   text=f'Вручение подарков {when} ({day:%d.%m}).',
                   dedupe_key=f'exchange:{group.id}:{day.isoformat()}:{membership.user_id}')
    db.session.commit()


def deliver_due():
    """Разослать всё, чему пришло время: по одному сообщению на человека."""
    now = utcnow()
    stale = now - timedelta(minutes=5)
    claimable = or_(Notification.claimed_at.is_(None), Notification.claimed_at < stale)
    due = Notification.query.filter(
        Notification.sent_at.is_(None), Notification.send_after <= now, claimable,
    ).order_by(Notification.id).limit(500).all()

    by_user = {}
    for item in due:
        # Атомарный захват: второй воркер ту же запись не возьмёт
        claimed = db.session.execute(
            update(Notification)
            .where(Notification.id == item.id, Notification.sent_at.is_(None), claimable)
            .values(claimed_at=now)
            .execution_options(synchronize_session=False)
        ).rowcount
        if claimed:
            by_user.setdefault(item.user_id, []).append(item.id)
    db.session.commit()

    for user_id, ids in by_user.items():
        items = Notification.query.filter(Notification.id.in_(ids)).order_by(Notification.id).all()
        text = '\n'.join(dict.fromkeys(item.text for item in items))
        events = [(item.kind, item.group_id) for item in items]
        try:
            _send(db.session.get(User, user_id), text, events)
        except Exception as error:  # сеть, SMTP, Telegram — повторим позже
            log.warning('Не удалось отправить уведомление пользователю %s: %s', user_id, error)
            for item in items:
                item.attempts += 1
                item.claimed_at = None
                item.send_after = now + timedelta(minutes=5 * item.attempts)
                if item.attempts >= MAX_ATTEMPTS:
                    item.sent_at = now
        else:
            for item in items:
                item.sent_at = utcnow()
        db.session.commit()


def _send(user, text, events=()):
    if user is None or not user.is_active:
        return
    # Пуш на устройства, где человек разрешил уведомления. Сбой пуша не мешает почте и Telegram.
    try:
        from services import push
        push.send_to_user(user, text, events)
    except Exception as error:
        db.session.rollback()
        log.warning('Пуш пользователю %s не отправлен: %s', user.id, error)
    link = current_app.config.get('PUBLIC_APP_URL')
    body = f'{text}\n\n{link}' if link else text
    channel = user.notification_channel
    if channel == 'telegram' and user.telegram_id:
        if current_app.config.get('TELEGRAM_BOT_TOKEN'):
            from bot import push  # бот стоит над сервисами, импорт здесь разрывает цикл
            push.notification(user, text, events)
        else:
            log.info('[уведомление, бот не настроен] user=%s: %s', user.id, text)
    elif channel == 'email' and user.email:
        if current_app.config.get('SMTP_HOST'):
            _send_email(user.email, body)
        else:
            log.info('[уведомление, SMTP не настроен] user=%s: %s', user.id, text)


def _send_email(address, body):
    config = current_app.config
    message = EmailMessage()
    message['Subject'] = 'Тайный Санта'
    message['From'] = config.get('SMTP_FROM') or config.get('SMTP_USER')
    message['To'] = address
    message.set_content(body)
    use_ssl = config['SMTP_PORT'] == 465
    factory = smtplib.SMTP_SSL if use_ssl else smtplib.SMTP
    with factory(config['SMTP_HOST'], config['SMTP_PORT'], timeout=20) as server:
        if not use_ssl and config['SMTP_STARTTLS']:
            server.starttls()
        if config.get('SMTP_USER'):
            server.login(config['SMTP_USER'], config.get('SMTP_PASSWORD') or '')
        server.send_message(message)
