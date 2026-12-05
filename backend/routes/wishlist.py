"""Свой вишлист в группе. Чужой виден только Санте — через /recipient."""
from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required

from models import db, WishlistItem
from utils.access import group_access
from utils.errors import ApiError, invalid, not_found
from utils.validation import CURRENCIES, clean, json_body, public_http_url

wishlist_bp = Blueprint('wishlist', __name__)

MAX_ITEMS = 50


def apply_fields(item, data, partial):
    if not partial or 'title' in data:
        title = clean(data.get('title'), 120)
        if not title:
            raise invalid('Напиши, что хочешь', 'title')
        item.title = title
    if not partial or 'comment' in data:
        item.comment = clean(data.get('comment'), 500)
    if not partial or 'url' in data:
        item.url = public_http_url(data.get('url'))
    # Картинка и цена приходят из превью ссылки: только https и разумная цена
    if not partial or 'image_url' in data:
        image = clean(data.get('image_url'), 500)
        item.image_url = image if image.startswith('https://') else None
    if not partial or 'price_minor' in data:
        price = data.get('price_minor')
        item.price_minor = price if type(price) is int and 0 < price < 10 ** 12 else None
    if not partial or 'currency' in data:
        item.currency = data.get('currency') if data.get('currency') in CURRENCIES else None


def own_item(membership, item_id):
    item = WishlistItem.query.filter_by(id=item_id, membership_id=membership.id).first()
    if not item:
        raise not_found('Такой позиции нет')
    return item


@wishlist_bp.route('/groups/<group_id>/wishlist', methods=['GET'])
@jwt_required()
def get_wishlist(group_id):
    _, membership = group_access(group_id)
    return jsonify({'wishlist': membership.wishlist_dict()})


@wishlist_bp.route('/groups/<group_id>/wishlist/items', methods=['POST'])
@jwt_required()
def add_item(group_id):
    _, membership = group_access(group_id)
    if len(membership.items) >= MAX_ITEMS:
        raise ApiError(409, f'В вишлисте уже {MAX_ITEMS} желаний, убери лишнее', 'conflict')
    item = WishlistItem(position=max((i.position for i in membership.items), default=0) + 1)
    apply_fields(item, json_body(), partial=False)
    membership.items.append(item)
    db.session.commit()
    return jsonify({'item': item.to_dict()}), 201


@wishlist_bp.route('/groups/<group_id>/wishlist/items/<item_id>', methods=['PATCH'])
@jwt_required()
def update_item(group_id, item_id):
    _, membership = group_access(group_id)
    item = own_item(membership, item_id)
    apply_fields(item, json_body(), partial=True)
    db.session.commit()
    return jsonify({'item': item.to_dict()})


@wishlist_bp.route('/groups/<group_id>/wishlist/items/<item_id>', methods=['DELETE'])
@jwt_required()
def remove_item(group_id, item_id):
    _, membership = group_access(group_id)
    membership.items.remove(own_item(membership, item_id))
    db.session.commit()
    return '', 204


@wishlist_bp.route('/groups/<group_id>/wishlist/preferences', methods=['PUT'])
@jwt_required()
def preferences(group_id):
    _, membership = group_access(group_id)
    data = json_body()
    if 'do_not_gift' in data:
        membership.do_not_gift = clean(data['do_not_gift'], 500)
    if 'interests' in data:
        membership.interests = clean(data['interests'], 300)
    if isinstance(data.get('sizes'), dict):
        sizes = data['sizes']
        membership.size_clothing = clean(sizes.get('clothing'), 10) or None
        membership.size_shoes = clean(sizes.get('shoes'), 10) or None
        membership.size_ring = clean(sizes.get('ring'), 10) or None
    db.session.commit()
    return jsonify({'wishlist': membership.wishlist_dict()})
