"""
Проверки прав. Кто спрашивает — берём из JWT, что ему можно — всегда из базы:
роли и пары в токене устаревали бы и читались бы клиентом.
"""
from flask_jwt_extended import get_current_user

from models import db, Group, Membership, Pair
from services.exchange import auto_draw_if_due
from utils.errors import forbidden, not_found


def me():
    return get_current_user()


def group_access(group_id, organizer_message=None):
    """
    Пользователь состоит в группе (иначе 404 / 403). С organizer_message — ещё и организатор.
    Возвращает (group, membership).
    """
    group = db.session.get(Group, group_id)
    if not group:
        raise not_found('Группа не найдена')
    membership = Membership.query.filter_by(group_id=group.id, user_id=me().id).first()
    if not membership:
        raise forbidden('Это не твоя группа. Если тебя звали, попроси ссылку ещё раз.')
    if organizer_message and group.organizer_id != me().id:
        raise forbidden(organizer_message)
    auto_draw_if_due(group)
    return group, membership


def pair_where_i_give(group):
    return Pair.query.filter_by(group_id=group.id, giver_id=me().id).first()


def pair_where_i_receive(group):
    return Pair.query.filter_by(group_id=group.id, recipient_id=me().id).first()
