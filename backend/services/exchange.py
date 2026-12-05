"""Жеребьёвка над базой: ручная и автоматическая."""
import logging
import secrets

from sqlalchemy.exc import IntegrityError

from models import db, Group, Membership, Pair, utcnow
from services.draw import MIN_MEMBERS, DrawImpossible, run_draw
from services.notifications import notify

log = logging.getLogger(__name__)


class AlreadyDrawn(Exception):
    pass


def lock_group(group_id):
    """Блокировка строки группы (PostgreSQL): жеребьёвка и вступление не идут одновременно."""
    return db.session.execute(
        db.select(Group).where(Group.id == group_id).with_for_update()
        .execution_options(populate_existing=True)
    ).scalar_one_or_none()


def active_memberships(group_id):
    return [m for m in Membership.query.filter_by(group_id=group_id).order_by(Membership.id).all()
            if m.user.is_active]


def perform_draw(group_id):
    """Провести жеребьёвку и сохранить пары. Бросает AlreadyDrawn или DrawImpossible."""
    try:
        group = lock_group(group_id)
        if group is None or group.drawn_at:
            raise AlreadyDrawn()
        memberships = active_memberships(group.id)
        users = {m.user_id: m.user for m in memberships}
        result = run_draw(
            list(users),
            [exclusion.user_ids for exclusion in group.exclusions],
            {user_id: user.display_name for user_id, user in users.items()},
        )
        rng = secrets.SystemRandom()
        pairs = list(result.items())
        rng.shuffle(pairs)
        for giver_id, recipient_id in pairs:
            group.pairs.append(Pair(giver_id=giver_id, recipient_id=recipient_id, mitten=rng.randint(1, 6)))
        group.drawn_at = utcnow()
        group.progress_at = None
        for user in users.values():
            notify(user, group, 'draw', dedupe_key=f'draw:{group.id}:{user.id}')
        db.session.commit()
        return group
    except IntegrityError:
        db.session.rollback()
        raise AlreadyDrawn()
    except Exception:
        db.session.rollback()
        raise


def auto_draw_if_due(group):
    """Жеребьёвка проходит сама в назначенную дату (ТЗ, п. 4)."""
    if group.drawn_at or utcnow() < group.draw_at:
        return
    if len(active_memberships(group.id)) < MIN_MEMBERS:
        return
    group_id = group.id
    try:
        perform_draw(group_id)
    except AlreadyDrawn:
        pass
    except DrawImpossible as error:
        group = db.session.get(Group, group_id)
        if not group.draw_failure_notified:
            group.draw_failure_notified = True
            notify(group.organizer, group, 'draw_failed')
            db.session.commit()
            log.info('Автоматическая жеребьёвка группы %s невозможна: %s', group_id, error)
