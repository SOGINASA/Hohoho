"""
Телеграм-бот «Тайного Санты»: весь сценарий в личном чате (ТЗ, п. 4).
Апдейты получает services/telegram.poll в фоновом воркере.
"""
import logging
import re

from models import User
from services import telegram
from bot import chat, exchange, groups, menu, wishlist  # noqa: F401 — регистрируют обработчики
from bot.core import CALLBACKS, KEEP_STATE, PHOTO_STEPS, STEPS, ApiFailed, Context

log = logging.getLogger(__name__)

COMMANDS = [
    ('menu', 'Главное меню'),
    ('groups', 'Мои группы'),
    ('new', 'Создать группу'),
    ('join', 'Вступить по коду'),
    ('profile', 'Профиль'),
    ('cancel', 'Отменить действие'),
    ('help', 'Как это работает'),
]


def setup():
    telegram.call('setMyCommands', {'commands': [{'command': c, 'description': d} for c, d in COMMANDS]})


def handle_update(update):
    """Нужен контекст приложения. Групповые чаты игнорируем: там чужие увидели бы секреты."""
    query = update.get('callback_query')
    message = (query or {}).get('message') or update.get('message') or {}
    chat_info = message.get('chat') or {}
    sender = (query or message).get('from') or {}
    if query:
        _answer(query)
    if chat_info.get('type') != 'private' or 'id' not in sender or sender.get('is_bot'):
        return
    if query:
        context = Context(chat_info['id'], sender)
        _guard(context, _button, query.get('data') or '')
    else:
        photos = message.get('photo') or []
        context = Context(chat_info['id'], sender, message_id=message.get('message_id'),
                          text=message.get('text') or message.get('caption') or '',
                          photo_id=photos[-1]['file_id'] if photos else None)
        _guard(context, _message)


def _answer(query):
    """Погасить «часики» на кнопке."""
    try:
        telegram.call('answerCallbackQuery', {'callback_query_id': query['id']})
    except Exception as error:  # старый запрос — не повод терять само действие
        log.info('answerCallbackQuery: %s', error)


def _guard(ctx, handler, *args):
    try:
        handler(ctx, *args)
    except ApiFailed as error:
        ctx.send(f'⚠️ {error.message}', [menu.MENU_ROW])
    except telegram.AccountDisabled:
        ctx.send('Этот аккаунт отключён.')
    except telegram.FileTooBig:
        ctx.send('⚠️ Фото слишком большое, пришли поменьше.')
    except Exception:
        ctx.send('⚠️ Что-то сломалось. Попробуй ещё раз чуть позже.', [menu.MENU_ROW])
        raise


def _registered(ctx):
    if User.query.filter_by(telegram_id=ctx.telegram_id).first():
        return True
    ctx.send('Напиши /start, чтобы начать.')
    return False


def _button(ctx, data):
    if not _registered(ctx):  # старые кнопки после удаления аккаунта не создают новый
        return
    name, *args = data.split(':')
    if name == 'in':  # кнопка-ответ на текущий вопрос
        _step(ctx, ':'.join(args))
    elif name in CALLBACKS:
        if name not in KEEP_STATE:
            ctx.clear_state()
        CALLBACKS[name](ctx, *args)


def _step(ctx, value):
    step, data = ctx.state()
    if step in STEPS:
        STEPS[step](ctx, data, value)
    else:
        menu.show_menu(ctx, 'Этот шаг уже не активен. Что делаем?')


def _message(ctx):
    if ctx.text.startswith('/') and not ctx.photo_id:
        _command(ctx)
        return
    if not _registered(ctx):
        return
    step, _ = ctx.state()
    if step not in STEPS:
        menu.show_menu(ctx, 'Не понял. Если это было в чат, открой его заново из группы. Что делаем?')
    elif step not in PHOTO_STEPS and (ctx.photo_id or not ctx.text):
        ctx.send('Здесь нужен обычный текст.', [menu.MENU_ROW])
    else:
        _step(ctx, ctx.text)


def _command(ctx):
    command, _, argument = ctx.text.partition(' ')
    command = command.split('@')[0].lower()
    argument = argument.strip()
    ctx.clear_state()

    if command == '/start':
        _start(ctx, argument)
    elif command == '/join' and argument:
        groups.show_invitation(ctx, argument)
    else:
        actions = {'/menu': menu.show_menu, '/groups': groups.list_groups, '/new': groups.new_group,
                   '/join': groups.ask_code, '/profile': menu.show_profile, '/cancel': menu.show_menu,
                   '/help': menu.show_help}
        actions.get(command, menu.show_help)(ctx)


def _start(ctx, argument):
    invite = re.fullmatch(r'join_([A-Za-z0-9]{6})', argument)
    if invite:
        groups.show_invitation(ctx, invite[1])
    elif argument:
        menu.link(ctx, argument)
    elif User.query.filter_by(telegram_id=ctx.telegram_id).first():
        menu.show_menu(ctx)
    else:
        name = ctx.user().display_name
        menu.show_menu(ctx, f'🎅 Привет, {name}! Это «Тайный Санта»: всё можно сделать прямо здесь.\n\n'
                            'Уже есть аккаунт на сайте? Сначала подключи Telegram в профиле на сайте, '
                            'и группы появятся тут.')
