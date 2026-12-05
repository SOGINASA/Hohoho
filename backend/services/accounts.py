"""Удаление аккаунта и группы."""
from models import (
    db, BotSession, Media, Membership, Notification, Pair, TelegramLinkToken, User, utcnow,
)
from services import images


def delete_group(group):
    Notification.query.filter_by(group_id=group.id).delete()
    Media.query.filter_by(group_id=group.id).delete()
    db.session.delete(group)


def delete_account(user):
    """
    Личные данные стираются полностью. Из групп до жеребьёвки человек выходит; где она уже
    прошла, место в парах остаётся под именем «Удалённый участник» — пары не пересобираются.
    """
    for membership in Membership.query.filter_by(user_id=user.id).all():
        group = membership.group
        if group.organizer_id == user.id:
            heir = next((m for m in group.memberships if m.user_id != user.id and m.user.is_active), None)
            if heir is None:
                delete_group(group)
                continue
            group.organizer = heir.user

        if group.drawn_at:
            membership.items.clear()
            membership.do_not_gift = ''
            membership.interests = ''
            membership.size_clothing = membership.size_shoes = membership.size_ring = None
            membership.reveal_vote = False
        else:
            for exclusion in list(group.exclusions):
                if user.id in exclusion.user_ids:
                    rest = [i for i in exclusion.user_ids if i != user.id]
                    if len(rest) >= 2:
                        exclusion.user_ids = rest
                    else:
                        group.exclusions.remove(exclusion)
            group.memberships.remove(membership)

    for pair in Pair.query.filter_by(recipient_id=user.id).all():
        images.drop(pair.thanks_photo_id)
        pair.thanks_text = pair.thanks_photo_id = pair.thanks_sent_at = None

    TelegramLinkToken.query.filter_by(user_id=user.id).delete()
    BotSession.query.filter_by(user_id=user.id).delete()
    Notification.query.filter_by(user_id=user.id).delete()
    db.session.flush()
    Media.query.filter_by(owner_id=user.id).delete()

    anonymize(user)


def anonymize(user: User):
    user.email = None
    user.nickname = None
    user.password_hash = None
    user.full_name = None
    user.avatar_ornament = None
    user.avatar_media_id = None
    user.telegram_id = None
    user.notification_channel = 'none'
    user.reset_token = user.verification_token = None
    user.reset_token_expires = None
    user.user_type = 'user'
    user.is_active = False
    user.token_version += 1
    user.deleted_at = utcnow()

