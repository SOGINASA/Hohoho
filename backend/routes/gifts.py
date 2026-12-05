"""Статусы подарка, спасибо Санте и раскрытие пар."""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required

from models import db, utcnow
from routes.groups import reveal_available, reveal_dto
from services import images
from services.notifications import notify
from utils.access import group_access, me, pair_where_i_give, pair_where_i_receive
from utils.errors import ApiError, conflict, invalid
from utils.validation import json_body

gifts_bp = Blueprint('gifts', __name__)

PHOTO_MAX_BYTES = 5 * 1024 * 1024


def statuses(group):
    outgoing = pair_where_i_give(group)
    incoming = pair_where_i_receive(group)
    return {
        'outgoing': outgoing.gift_status if outgoing else 'pending',
        'incoming': incoming.gift_status if incoming else 'pending',
        # Санта видит спасибо от своего получателя; получатель — что он уже поблагодарил
        'thanks_received': outgoing.thanks_dict() if outgoing else None,
        'thanks_sent': incoming.thanks_dict() if incoming else None,
    }


def drawn(pair):
    if not pair:
        raise conflict('Жеребьёвки ещё не было')
    return pair


@gifts_bp.route('/groups/<group_id>/gifts', methods=['GET'])
@jwt_required()
def get_gifts(group_id):
    group, _ = group_access(group_id)
    return jsonify({'gifts': statuses(group)})


@gifts_bp.route('/groups/<group_id>/gifts/outgoing/purchased', methods=['POST'])
@jwt_required()
def purchased(group_id):
    """«Куплено» отмечает даритель."""
    group, _ = group_access(group_id)
    pair = drawn(pair_where_i_give(group))
    if pair.gift_status == 'pending':
        pair.gift_status = 'purchased'
        db.session.commit()
    return jsonify({'gifts': statuses(group)})


@gifts_bp.route('/groups/<group_id>/gifts/incoming/received', methods=['POST'])
@jwt_required()
def received(group_id):
    """«Получено» отмечает получатель."""
    group, _ = group_access(group_id)
    pair = drawn(pair_where_i_receive(group))
    pair.gift_status = 'received'
    db.session.commit()
    return jsonify({'gifts': statuses(group)})


@gifts_bp.route('/groups/<group_id>/thanks', methods=['POST'])
@jwt_required()
def thanks(group_id):
    group, _ = group_access(group_id)
    pair = drawn(pair_where_i_receive(group))
    if pair.gift_status != 'received':
        raise conflict('Сначала отметь, что подарок получен')
    text = request.form.get('text', '').strip()
    if not text or len(text) > 1000:
        raise invalid('Напиши пару слов, до 1000 символов', 'text')

    photo_id = None
    photo = request.files.get('photo')
    if photo:
        raw = photo.read(PHOTO_MAX_BYTES + 1)
        if len(raw) > PHOTO_MAX_BYTES:
            raise invalid('Фото слишком большое', 'photo')
        if raw:
            photo_id = images.store(raw, me().id, 1280, group_id=group.id)

    # Повторная отправка заменяет прошлое спасибо
    first_time = pair.thanks_sent_at is None
    images.drop(pair.thanks_photo_id)
    pair.thanks_text, pair.thanks_photo_id, pair.thanks_sent_at = text, photo_id, utcnow()
    if first_time:
        notify(pair.giver, group, 'thanks')
    db.session.commit()
    return jsonify({'thanks': pair.thanks_dict()}), 201


@gifts_bp.route('/groups/<group_id>/reveal/vote', methods=['PUT'])
@jwt_required()
def vote(group_id):
    group, membership = group_access(group_id)
    if not group.drawn_at:
        raise conflict('Жеребьёвки ещё не было')
    if group.revealed_at:
        raise conflict('Пары уже раскрыты')
    value = json_body().get('vote')
    if not isinstance(value, bool):
        raise invalid('Голос — да или нет', 'vote')
    membership.reveal_vote = value
    db.session.commit()
    return jsonify({'reveal': reveal_dto(group, membership)})


@gifts_bp.route('/groups/<group_id>/reveal', methods=['POST'])
@jwt_required()
def run_reveal(group_id):
    """Раскрыть пары: только организатор и не раньше дня вручения. Отменить нельзя."""
    group, membership = group_access(group_id, 'Раскрыть пары может только организатор')
    if not group.drawn_at:
        raise conflict('Жеребьёвки ещё не было')
    if not reveal_available(group):
        raise conflict('Раскрыть пары можно в день вручения, не раньше', 'too_early')
    group.revealed_at = group.revealed_at or utcnow()
    db.session.commit()
    return jsonify({'reveal': reveal_dto(group, membership)})


@gifts_bp.route('/groups/<group_id>/reveal', methods=['GET'])
@jwt_required()
def get_reveal(group_id):
    """Все пары. До раскрытия закрыто для всех, включая организатора и администратора."""
    group, _ = group_access(group_id)
    if not group.revealed_at:
        raise ApiError(403, 'Пары пока секрет. Их откроют в день вручения.', 'not_revealed')

    def person(user):
        return {'user_id': str(user.id), **user.person_dict()}

    return jsonify({'pairs': [{
        'giver': person(pair.giver),
        'recipient': person(pair.recipient),
        'gift_status': pair.gift_status,
        'thanks': pair.thanks_dict(),
    } for pair in sorted(group.pairs, key=lambda p: p.giver_id)]})
