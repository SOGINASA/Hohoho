"""
Анонимный чат. У каждой пары одна переписка; участник видит две — со своим получателем
и со своим Сантой. Получателю нигде не отдаются имя, id и точное время действий Санты.
"""
from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError

from models import db, Message, Pair, utcnow, _utc_iso
from services import clock, notifications
from utils.access import group_access, me
from utils.errors import invalid, not_found
from utils.validation import json_body

chat_bp = Blueprint('chat', __name__)

PAGE_SIZE = 100


def my_pair(conversation_id):
    """Переписка, в которой я участвую. Чужая и несуществующая неотличимы снаружи."""
    pair = Pair.query.filter_by(conversation_id=conversation_id).first()
    if pair and pair.giver_id == me().id:
        return pair, 'giver'
    if pair and pair.recipient_id == me().id:
        return pair, 'recipient'
    raise not_found('Переписка не найдена')


def visible_time(message, side):
    """Время сообщений Санты получатель видит округлённым вниз до 5 минут."""
    if side == 'recipient' and message.sender == 'giver':
        return clock.floor_to(message.sent_at, notifications.SANTA_DELAY_SECONDS)
    return message.sent_at


def message_dto(message, side):
    mine = message.sender == side
    return {
        'id': message.id,
        'mine': mine,
        'text': message.text,
        'sent_at': _utc_iso(visible_time(message, side)),
        'client_id': message.client_id if mine else None,
    }


def conversation_dto(pair, side):
    read_seq = pair.giver_read_seq if side == 'giver' else pair.recipient_read_seq
    last = pair.messages.order_by(Message.seq.desc()).first()
    return {
        'id': pair.conversation_id,
        'my_role': side,
        'counterpart_name': pair.recipient.display_name if side == 'giver' else None,
        'mitten': pair.mitten,
        'unread_count': pair.messages.filter(Message.sender != side, Message.seq > read_seq).count(),
        'last_message_at': _utc_iso(visible_time(last, side)) if last else None,
        'group_id': pair.group_id,
    }


def mark_read(pair, side, seq):
    if side == 'giver':
        pair.giver_read_seq = max(pair.giver_read_seq, seq)
    else:
        pair.recipient_read_seq = max(pair.recipient_read_seq, seq)


@chat_bp.route('/groups/<group_id>/conversations', methods=['GET'])
@jwt_required()
def conversations(group_id):
    group, _ = group_access(group_id)
    user_id = me().id
    pairs = Pair.query.filter(Pair.group_id == group.id,
                              or_(Pair.giver_id == user_id, Pair.recipient_id == user_id)).all()
    pairs.sort(key=lambda p: p.giver_id != user_id)  # сначала переписка с получателем
    return jsonify({'conversations': [
        conversation_dto(p, 'giver' if p.giver_id == user_id else 'recipient') for p in pairs
    ]})


@chat_bp.route('/conversations/<conversation_id>/messages', methods=['GET'])
@jwt_required()
def messages(conversation_id):
    pair, side = my_pair(conversation_id)
    query = pair.messages
    before = request.args.get('before')
    if before:
        anchor = pair.messages.filter(Message.id == before).first()
        if not anchor:
            raise invalid('Неверный курсор', 'before')
        query = query.filter(Message.seq < anchor.seq)
    rows = query.order_by(Message.seq.desc()).limit(PAGE_SIZE + 1).all()
    page = rows[:PAGE_SIZE][::-1]
    return jsonify({
        'messages': [message_dto(m, side) for m in page],
        'next_cursor': page[0].id if len(rows) > PAGE_SIZE else None,
    })


@chat_bp.route('/conversations/<conversation_id>/messages', methods=['POST'])
@jwt_required()
def send(conversation_id):
    pair, side = my_pair(conversation_id)
    data = json_body()
    text = data.get('text').strip() if isinstance(data.get('text'), str) else ''
    if not text:
        raise invalid('Пустое сообщение', 'text')
    if len(text) > 2000:
        raise invalid('Слишком длинное сообщение', 'text')
    client_id = data.get('client_id') if isinstance(data.get('client_id'), str) else None
    client_id = client_id[:64] if client_id else None

    def previous():
        return client_id and pair.messages.filter(Message.sender == side, Message.client_id == client_id).first()

    message = previous()
    if not message:
        message = Message(pair_id=pair.id, sender=side, text=text, client_id=client_id, sent_at=utcnow())
        db.session.add(message)
        try:
            db.session.flush()
        except IntegrityError:  # параллельный повтор с тем же client_id
            db.session.rollback()
            pair, side = my_pair(conversation_id)
            message = previous()
        else:
            mark_read(pair, side, message.seq)
            notifications.notify_message(pair, side)
            db.session.commit()
    return jsonify({'message': {
        'id': message.id,
        'mine': True,
        'text': message.text,
        'sent_at': _utc_iso(message.sent_at),
        'client_id': message.client_id,
    }}), 201


@chat_bp.route('/conversations/<conversation_id>/read', methods=['POST'])
@jwt_required()
def read(conversation_id):
    pair, side = my_pair(conversation_id)
    last = pair.messages.order_by(Message.seq.desc()).first()
    if last:
        mark_read(pair, side, last.seq)
        notifications.drop_pending_message(me().id, pair.group_id, side)
        db.session.commit()
    return '', 204
