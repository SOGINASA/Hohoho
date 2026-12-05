"""
Фоновые задачи: автоматическая жеребьёвка, напоминания о вручении, рассылка, Telegram-бот.
Запускать в одном процессе: `flask --app app worker` (в Docker это делает entrypoint.sh),
локально `python app.py` поднимает те же задачи в фоновых потоках.
"""
import logging
import threading

from models import db, Group, utcnow
from services import notifications, telegram
from services.exchange import auto_draw_if_due

log = logging.getLogger(__name__)

TICK_SECONDS = 10


def tick():
    """Один проход. Нужен контекст приложения."""
    due = [row.id for row in Group.query.filter(Group.drawn_at.is_(None), Group.draw_at <= utcnow()).all()]
    for group_id in due:
        try:
            group = db.session.get(Group, group_id)
            if group:
                auto_draw_if_due(group)
        except Exception:
            db.session.rollback()
            log.exception('Автоматическая жеребьёвка группы %s не удалась', group_id)
    notifications.enqueue_exchange_reminders()
    notifications.deliver_due()


def run(app, stop=None):
    stop = stop or threading.Event()
    if app.config.get('TELEGRAM_BOT_TOKEN'):
        threading.Thread(target=telegram.poll, args=(app, stop), daemon=True, name='telegram').start()
    while not stop.is_set():
        try:
            with app.app_context():
                tick()
        except Exception:
            log.exception('Ошибка фонового воркера')
        stop.wait(TICK_SECONDS)


def start_in_background(app):
    threading.Thread(target=run, args=(app,), daemon=True, name='worker').start()
