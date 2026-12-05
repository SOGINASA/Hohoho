"""Картинки, превью ссылки на товар и помощник подарка."""
from flask import Blueprint, Response, jsonify, request
from flask_jwt_extended import jwt_required

from models import db, Media, Membership
from services import ml_bridge
from utils.access import group_access, pair_where_i_give
from utils.errors import conflict, invalid, not_found
from utils.validation import clean, json_body, public_http_url

extras_bp = Blueprint('extras', __name__)

PHOTO_MAX_BYTES = 5 * 1024 * 1024


@extras_bp.route('/media/<media_id>', methods=['GET'])
def media(media_id):
    """
    <img> не умеет слать Authorization, поэтому доступ — по непредсказуемому id,
    который получает только тот, кому картинка и так видна.
    """
    item = db.session.get(Media, media_id)
    if not item:
        raise not_found('Картинки нет')
    return Response(item.data, mimetype=item.content_type, headers={
        'Cache-Control': 'private, max-age=86400',
        'X-Content-Type-Options': 'nosniff',
    })


@extras_bp.route('/link-preview', methods=['POST'])
@jwt_required()
def link_preview():
    url = public_http_url(json_body().get('url'))
    if not url:
        raise invalid('Вставь ссылку', 'url')
    return jsonify({'preview': ml_bridge.link_preview(url)})


@extras_bp.route('/groups/<group_id>/gift-assessment', methods=['POST'])
@jwt_required()
def gift_assessment(group_id):
    group, _ = group_access(group_id)
    pair = pair_where_i_give(group)
    if not pair:
        raise conflict('Сначала дождись жеребьёвки')

    if request.mimetype == 'multipart/form-data':
        file = request.files.get('file')
        raw = file.read(PHOTO_MAX_BYTES + 1) if file else b''
        if request.form.get('kind') != 'photo' or not raw:
            raise invalid('Выбери фото подарка', 'file')
        if len(raw) > PHOTO_MAX_BYTES:
            raise invalid('Фото больше 5 МБ, выбери поменьше', 'file')
        gift = {'source': 'image', 'image': raw}
    else:
        data = json_body()
        value = clean(data.get('value'), 1000)
        if data.get('kind') == 'link':
            gift = {'source': 'link', 'url': public_http_url(value) or ''}
        elif data.get('kind') == 'description':
            gift = {'source': 'text', 'text': value}
        else:
            raise invalid('Неизвестный тип подарка', 'kind')
        if len(value) < 3:
            raise invalid('Опиши подарок хотя бы парой слов', 'value')

    membership = Membership.query.filter_by(group_id=group.id, user_id=pair.recipient_id).first()
    if not membership:
        raise conflict('Вишлиста получателя больше нет')
    return jsonify({'assessment': ml_bridge.assess_gift(membership, group.budget_minor, gift)})
