from routes.auth import auth_bp
from routes.admin import admin_bp
from routes.groups import groups_bp
from routes.wishlist import wishlist_bp
from routes.gifts import gifts_bp
from routes.chat import chat_bp
from routes.extras import extras_bp
from routes.notifications import notifications_bp


def register_blueprints(app):
    app.register_blueprint(auth_bp, url_prefix='/api/auth')
    app.register_blueprint(admin_bp, url_prefix='/api/admin')
    for blueprint in (groups_bp, wishlist_bp, gifts_bp, chat_bp, extras_bp, notifications_bp):
        app.register_blueprint(blueprint, url_prefix='/api')


__all__ = ['register_blueprints']
