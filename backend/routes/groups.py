"""Группы, приглашения, участники, исключения, жеребьёвка и «мой получатель»."""
import secrets
from datetime import timedelta

from flask import Blueprint, jsonify, current_app
from flask_jwt_extended import jwt_required
from sqlalchemy.exc import IntegrityError

from models import db, Exclusion, Group, Membership, utcnow, _utc_iso
from services import accounts, clock
from services.draw import DrawImpossible
from services.exchange import AlreadyDrawn, auto_draw_if_due, lock_group, perform_draw
from services.notifications import notify
from utils.access import group_access, me, pair_where_i_give
from utils.errors import ApiError, conflict, forbidden, invalid, not_found
from utils.validation import CURRENCIES, json_body, parse_datetime

groups_bp = Blueprint('groups', __name__)

CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'  # без 0/O, 1/I/L
BUDGET_LIMIT = 10 ** 12


def reveal_available(group):
    return bool(group.drawn_at) and utcnow() >= group.exchange_at


def reveal_dto(group, membership):
    return {
        'revealed': bool(group.revealed_at),
        'available': reveal_available(group),
        'votes': sum(1 for m in group.memberships if m.reveal_vote),
        'my_vote': bool(membership.reveal_vote),
    }


def group_dto(group, membership):
    zone = clock.zone(group.timezone)
    return {
        'id': group.id,
        'name': group.name,
        'budget_minor': group.budget_minor,
        'currency': group.currency,
        'draw_at': _utc_iso(group.draw_at.astimezone(zone)),
        'exchange_at': _utc_iso(group.exchange_at.astimezone(zone)),
        'timezone': group.timezone,
        'phase': clock.phase(group),
        'my_role': 'organizer' if group.organizer_id == membership.user_id else 'member',
        'member_count': len(group.memberships),
        'invite_code': group.invite_code,
        'organizer_name': group.organizer.display_name,
        'my_wishlist_filled': membership.wishlist_filled,
        'reveal': reveal_dto(group, membership),
    }


def group_response(group, status=200):
    membership = Membership.query.filter_by(group_id=group.id, user_id=me().id).one()
    return jsonify({'group': group_dto(group, membership)}), status


def read_fields(data, partial):
    """Проверенные поля группы из тела запроса (при partial — только присланные)."""
    fields = {}
    if not partial or 'name' in data:
        name = data.get('name').strip() if isinstance(data.get('name'), str) else ''
        if not name:
            raise invalid('Придумай название группы', 'name')
        if len(name) > 60:
            raise invalid('Название длиннее 60 символов', 'name')
        fields['name'] = name
    if not partial or 'budget_minor' in data:
        budget = data.get('budget_minor')
        if type(budget) is not int or not 0 < budget <= BUDGET_LIMIT:
            raise invalid('Укажи бюджет больше нуля', 'budget_minor')
        fields['budget_minor'] = budget
    if 'currency' in data:
        if data['currency'] not in CURRENCIES:
            raise invalid('Валюта: KZT, RUB или USD', 'currency')
        fields['currency'] = data['currency']
    for key in ('draw_at', 'exchange_at'):
        if not partial or key in data:
            fields[key] = parse_datetime(data.get(key), key)
    return fields


def check_dates(draw_at, exchange_at, tz_name):
    if clock.local_date(exchange_at, tz_name) < clock.local_date(draw_at, tz_name):
        raise invalid('Дата вручения не может быть раньше жеребьёвки', 'exchange_at')


def schedule_draw(draw_at, tz_name):
    """
    Клиент присылает полдень выбранного дня. Если это сегодня и полдень уже прошёл,
    жеребьёвка переносится на конец дня — иначе она сработала бы, пока люди ещё вступают.
    """
    now = utcnow()
    if clock.local_date(draw_at, tz_name) < clock.local_date(now, tz_name):
        raise invalid('Эта дата жеребьёвки уже прошла', 'draw_at')
    return clock.end_of_day(draw_at, tz_name) if draw_at <= now else draw_at


def new_invite_code():
    while True:
        code = ''.join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not Group.query.filter_by(invite_code=code).first():
            return code


def group_by_code(code):
    normalized = ''.join(c for c in str(code) if c.isascii() and c.isalnum()).upper()
    group = Group.query.filter_by(invite_code=normalized).first() if len(normalized) == 6 else None
    if not group:
        raise not_found('Такого кода нет. Проверь буквы или попроси ссылку ещё раз.')
    return group


@groups_bp.route('/groups', methods=['GET'])
@jwt_required()
def list_groups():
    memberships = Membership.query.filter_by(user_id=me().id).all()
    for membership in memberships:
        auto_draw_if_due(membership.group)
    memberships = Membership.query.filter_by(user_id=me().id).all()
    memberships.sort(key=lambda m: m.group.exchange_at)
    return jsonify({'groups': [group_dto(m.group, m) for m in memberships]})


@groups_bp.route('/groups', methods=['POST'])
@jwt_required()
def create_group():
    fields = read_fields(json_body(), partial=False)
    tz_name = clock.DEFAULT_TIMEZONE
    check_dates(fields['draw_at'], fields['exchange_at'], tz_name)
    fields['draw_at'] = schedule_draw(fields['draw_at'], tz_name)
    group = Group(organizer_id=me().id, invite_code=new_invite_code(), timezone=tz_name, **fields)
    group.memberships.append(Membership(user_id=me().id))
    db.session.add(group)
    db.session.commit()
    return group_response(group, 201)


@groups_bp.route('/groups/<group_id>', methods=['GET'])
@jwt_required()
def get_group(group_id):
    group, membership = group_access(group_id)
    return jsonify({'group': group_dto(group, membership)})


@groups_bp.route('/groups/<group_id>', methods=['PATCH'])
@jwt_required()
def update_group(group_id):
    group, membership = group_access(group_id, 'Менять группу может только организатор')
    fields = read_fields(json_body(), partial=True)
    tz_name = group.timezone

    def day(moment):
        return clock.local_date(moment, tz_name)

    # Та же дата, что и была, — не изменение
    for key in ('draw_at', 'exchange_at'):
        if key in fields and day(fields[key]) == day(getattr(group, key)):
            del fields[key]

    if group.drawn_at:
        if ('draw_at' in fields
                or fields.get('budget_minor', group.budget_minor) != group.budget_minor
                or fields.get('currency', group.currency) != group.currency):
            raise conflict('После жеребьёвки нельзя менять бюджет и дату жеребьёвки')
        if 'exchange_at' in fields and fields['exchange_at'] < group.exchange_at:
            # Иначе организатор сдвинул бы вручение на «вчера» и раскрыл пары раньше срока
            raise conflict('После жеребьёвки вручение можно только перенести на более позднюю дату')

    check_dates(fields.get('draw_at', group.draw_at), fields.get('exchange_at', group.exchange_at), tz_name)
    if 'draw_at' in fields:
        fields['draw_at'] = schedule_draw(fields['draw_at'], tz_name)
        group.draw_failure_notified = False
    for key, value in fields.items():
        setattr(group, key, value)
    db.session.commit()
    return jsonify({'group': group_dto(group, membership)})


@groups_bp.route('/groups/<group_id>', methods=['DELETE'])
@jwt_required()
def delete_group(group_id):
    group, _ = group_access(group_id, 'Удалить группу может только организатор')
    accounts.delete_group(group)
    db.session.commit()
    return '', 204


@groups_bp.route('/invitations/<code>', methods=['GET'])
@jwt_required(optional=True)
def invitation(code):
    """Превью приглашения: без участников и пар."""
    group = group_by_code(code)
    auto_draw_if_due(group)
    user = me()
    return jsonify({'invitation': {
        'group_id': group.id,
        'group_name': group.name,
        'organizer_name': group.organizer.display_name,
        'budget_minor': group.budget_minor,
        'currency': group.currency,
        'draw_at': _utc_iso(group.draw_at),
        'exchange_at': _utc_iso(group.exchange_at),
        'member_count': len(group.memberships),
        'joinable': not group.drawn_at,
        'already_member': bool(user and any(m.user_id == user.id for m in group.memberships)),
    }})


@groups_bp.route('/groups/join', methods=['POST'])
@jwt_required()
def join_group():
    group = group_by_code(json_body().get('code'))
    user_id = me().id
    if not Membership.query.filter_by(group_id=group.id, user_id=user_id).first():
        auto_draw_if_due(group)
        group = lock_group(group.id)
        if group.drawn_at:
            raise conflict('Жеребьёвка в этой группе уже прошла, вступить нельзя.')
        group.memberships.append(Membership(user_id=user_id))
        group.draw_failure_notified = False
        try:
            db.session.commit()
        except IntegrityError:  # двойной клик: уже вступил
            db.session.rollback()
    return group_response(group)


@groups_bp.route('/groups/<group_id>/members', methods=['GET'])
@jwt_required()
def members(group_id):
    group, _ = group_access(group_id)
    return jsonify({'members': [{
        'user_id': str(m.user_id),
        **m.user.person_dict(),
        'role': 'organizer' if m.user_id == group.organizer_id else 'member',
        'wishlist_filled': m.wishlist_filled,
        'is_me': m.user_id == me().id,
    } for m in group.memberships]})


@groups_bp.route('/groups/<group_id>/members/<user_id>/nudge', methods=['POST'])
@jwt_required()
def nudge(group_id, user_id):
    group, _ = group_access(group_id, 'Напоминать может только организатор')
    target = next((m for m in group.memberships if str(m.user_id) == user_id), None)
    if not target:
        raise not_found('Такого участника нет')
    if not target.wishlist_filled:
        hour = utcnow().strftime('%Y%m%d%H')
        notify(target.user, group, 'nudge', dedupe_key=f'nudge:{group.id}:{target.user_id}:{hour}')
        db.session.commit()
    return '', 204


@groups_bp.route('/groups/<group_id>/progress', methods=['GET'])
@jwt_required()
def progress(group_id):
    """
    Только организатор и только счётчики. Снимок обновляется раз в PROGRESS_REFRESH_SECONDS:
    по моменту изменения счётчика в маленькой группе можно было бы угадать пару.
    """
    group, _ = group_access(group_id, 'Прогресс видит только организатор')
    interval = current_app.config['PROGRESS_REFRESH_SECONDS']
    now = utcnow()
    bucket = clock.floor_to(now, interval) if interval > 0 else now
    if not group.drawn_at:
        total, purchased, received = len(group.memberships), 0, 0
    else:
        if group.progress_at is None or group.progress_at < bucket - timedelta(microseconds=1):
            statuses = [pair.gift_status for pair in group.pairs]
            group.progress_purchased = sum(1 for s in statuses if s != 'pending')
            group.progress_received = statuses.count('received')
            group.progress_at = bucket
            db.session.commit()
        total, purchased, received = len(group.pairs), group.progress_purchased, group.progress_received
        bucket = group.progress_at
    return jsonify({'progress': {
        'total': total,
        'purchased': purchased,
        'received': received,
        'updated_at': _utc_iso(bucket),
    }})


@groups_bp.route('/groups/<group_id>/exclusions', methods=['GET'])
@jwt_required()
def get_exclusions(group_id):
    group, _ = group_access(group_id, 'Исключения настраивает организатор')
    return jsonify({'exclusions': [e.to_dict() for e in group.exclusions]})


@groups_bp.route('/groups/<group_id>/exclusions', methods=['PUT'])
@jwt_required()
def set_exclusions(group_id):
    group, _ = group_access(group_id, 'Исключения настраивает организатор')
    if group.drawn_at:
        raise conflict('Жеребьёвка уже прошла')
    items = json_body().get('exclusions')
    if not isinstance(items, list) or len(items) > 500:
        raise invalid('Ожидается список связок', 'exclusions')

    member_ids = {str(m.user_id): m.user_id for m in group.memberships}
    result = []
    for item in items:
        ids = item.get('user_ids') if isinstance(item, dict) else None
        if not isinstance(ids, list):
            raise invalid('В каждой связке нужен список участников', 'exclusions')
        chosen = list(dict.fromkeys(member_ids[str(i)] for i in ids if str(i) in member_ids))
        if len(chosen) >= 2:
            result.append(Exclusion(position=len(result), user_ids=chosen))
    group.exclusions = result
    group.draw_failure_notified = False
    db.session.commit()
    return jsonify({'exclusions': [e.to_dict() for e in group.exclusions]})


@groups_bp.route('/groups/<group_id>/draw', methods=['POST'])
@jwt_required()
def draw(group_id):
    """Жеребьёвка на сервере. В ответе нет пар — даже для организатора."""
    group = db.session.get(Group, group_id)
    if not group:
        raise not_found('Группа не найдена')
    if group.organizer_id != me().id:
        raise forbidden('Запустить жеребьёвку может только организатор')
    try:
        group = perform_draw(group_id)
    except AlreadyDrawn:
        raise conflict('Жеребьёвка уже прошла')
    except DrawImpossible as error:
        raise ApiError(422, str(error), 'draw_impossible')
    return group_response(group)


@groups_bp.route('/groups/<group_id>/recipient', methods=['GET'])
@jwt_required()
def recipient(group_id):
    """Только мой получатель: кто это, сервер определяет по токену, клиент ничего не передаёт."""
    group, _ = group_access(group_id)
    pair = pair_where_i_give(group)
    if not pair:
        raise ApiError(404, 'Жеребьёвки ещё не было', 'not_drawn')
    membership = Membership.query.filter_by(group_id=group.id, user_id=pair.recipient_id).first()
    wishlist = membership.wishlist_dict() if membership else {
        'items': [], 'do_not_gift': '', 'interests': '',
        'sizes': {'clothing': None, 'shoes': None, 'ring': None},
    }
    return jsonify({'recipient': {**pair.recipient.person_dict(), 'wishlist': wishlist}})

