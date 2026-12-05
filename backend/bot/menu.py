"""Главное меню, профиль, привязка к аккаунту сайта и удаление аккаунта."""
import io

from models import db, Membership, TelegramLinkToken, User, utcnow
from services import accounts, telegram
from bot import text
from bot.core import button, link_button, on_callback, on_step

MENU_ROW = [button('🏠 Меню', 'menu')]

HELP = (
    '🎅 Тайный Санта прямо в Telegram.\n\n'
    '1. Организатор создаёт группу и зовёт людей по ссылке или коду.\n'
    '2. Каждый заполняет вишлист.\n'
    '3. После жеребьёвки ты видишь только своего получателя.\n'
    '4. С получателем и с Сантой можно переписываться анонимно.\n'
    '5. Отмечайте «куплено» и «получено», а в день вручения раскройте пары.\n\n'
    'Команды: /menu, /groups, /new, /join КОД, /profile, /cancel'
)


@on_callback('menu')
def show_menu(ctx, greeting=None):
    keyboard = [
        [button('🎄 Мои группы', 'groups')],
        [button('➕ Создать группу', 'new'), button('🔑 Вступить по коду', 'code')],
        [button('👤 Профиль', 'profile'), button('❓ Помощь', 'help')],
    ]
    url = text.app_url()
    if url.startswith('https://'):
        keyboard.append([{'text': '📱 Открыть приложение', 'web_app': {'url': url}}])
    elif url:
        keyboard.append([link_button('🌐 Открыть сайт', url)])
    ctx.send(greeting or f'🎅 Привет, {ctx.user().display_name}! Что делаем?', keyboard)


@on_callback('help')
def show_help(ctx):
    ctx.send(HELP, [MENU_ROW])


# ── Привязка Telegram к аккаунту сайта: /start <токен> ──────────

def _link_target(token):
    row = db.session.get(TelegramLinkToken, telegram.token_hash(token))
    if not row or row.expires_at < utcnow():
        return None
    user = db.session.get(User, row.user_id)
    return user if user and user.is_active else None


def _bot_account(telegram_id):
    """Аккаунт, в который можно войти только через этот Telegram: без почты и пароля."""
    user = User.query.filter_by(telegram_id=telegram_id).first()
    return user if user and not user.email and not user.password_hash else None


def link(ctx, token):
    target = _link_target(token)
    if not target:
        ctx.send('Ссылка устарела. Получи новую в профиле приложения.', [MENU_ROW])
        return
    current = _bot_account(ctx.telegram_id)
    if current and current.id != target.id and Membership.query.filter_by(user_id=current.id).count():
        # Иначе группы, собранные в боте, молча остались бы без хозяина
        ctx.set_state('relink', token=token)
        ctx.send(
            f'Этот Telegram уже участвует в группах как «{current.display_name}».\n\n'
            f'Если подключить его к аккаунту «{target.display_name}», аккаунт бота удалится: '
            'из групп до жеребьёвки ты выйдешь, в остальных останется «Удалённый участник». '
            'Отменить это нельзя.',
            [[button('Подключить и удалить аккаунт бота', 'relink')], [button('Оставить как есть', 'menu')]],
        )
        return
    _finish_link(ctx, token, target, current)


def _finish_link(ctx, token, target, current):
    target_id, name = target.id, target.display_name
    if current and current.id != target_id:
        accounts.delete_account(current)
        db.session.flush()
    if not telegram.link_account(token, ctx.telegram_id):
        db.session.rollback()
        ctx.send('Ссылка устарела. Получи новую в профиле приложения.', [MENU_ROW])
        return
    show_menu(ctx, f'Готово, Telegram подключён к аккаунту «{name}». Можно вернуться в приложение '
                   'или продолжить здесь.')


@on_callback('relink', keep_state=True)
def confirm_relink(ctx):
    step, data = ctx.state()
    target = _link_target(data.get('token', '')) if step == 'relink' else None
    if not target:
        ctx.send('Ссылка устарела. Получи новую в профиле приложения.', [MENU_ROW])
        return
    ctx.clear_state()
    _finish_link(ctx, data['token'], target, _bot_account(ctx.telegram_id))


# ── Профиль ─────────────────────────────────────────────────────

@on_callback('profile')
def show_profile(ctx):
    user = ctx.api('GET', '/auth/me')['data']['user']
    avatar = 'фото загружено' if user['avatar_url'] else 'не выбран'
    on = user['notification_channel'] == 'telegram'
    channel = {'telegram': 'в Telegram', 'email': 'на почту', 'none': 'выключены'}[user['notification_channel']]
    ctx.send(
        f'👤 {ctx.user().display_name}\nАватар: {avatar}\nУведомления: {channel}',
        [
            [button('✏️ Имя', 'name'), button('🖼 Аватар', 'avatar')],
            [button('🔕 Выключить уведомления' if on else '🔔 Присылать сюда',
                    'notify:none' if on else 'notify:telegram')],
            [button('🗑 Удалить аккаунт', 'wipe')],
            MENU_ROW,
        ],
    )


@on_callback('name')
def ask_name(ctx):
    ctx.set_state('name')
    ctx.send('Как тебя показывать в группах? Напиши имя.', [[button('Отмена', 'profile')]])


@on_step('name')
def save_name(ctx, data, value):
    ctx.api('PUT', '/auth/profile', json={'full_name': value})
    ctx.clear_state()
    show_profile(ctx)


@on_callback('avatar')
def ask_avatar(ctx):
    ctx.set_state('avatar')
    ctx.send('Пришли фото — поставлю его на аватар.', [[button('Отмена', 'profile')]])


@on_step('avatar', photo=True)
def save_avatar(ctx, data, value):
    if not ctx.photo_id:
        ctx.send('Нужна именно фотография (не файлом).', [[button('Отмена', 'profile')]])
        return
    image = telegram.download_file(ctx.photo_id, 2 * 1024 * 1024)
    ctx.api('POST', '/auth/avatar', form={'file': (io.BytesIO(image), 'avatar.jpg')})
    ctx.clear_state()
    show_profile(ctx)


@on_callback('notify')
def set_notifications(ctx, channel):
    ctx.api('PUT', '/auth/notifications', json={'notification_channel': channel})
    show_profile(ctx)


@on_callback('wipe')
def ask_wipe(ctx):
    ctx.send(
        'Удалить аккаунт? Имя, аватар, вишлисты и привязка Telegram сотрутся навсегда. '
        'Из групп до жеребьёвки ты выйдешь, в остальных останется «Удалённый участник».',
        [[button('Да, удалить навсегда', 'wipeyes')], [button('Нет', 'profile')]],
    )


@on_callback('wipeyes')
def wipe(ctx):
    ctx.api('DELETE', '/auth/deactivate')
    ctx.send('Аккаунт удалён. Если захочешь вернуться, напиши /start — это будет новый аккаунт.')
