import logging
import os
from pathlib import Path

# Подхватываем backend/.env до чтения любых os.environ
from dotenv import load_dotenv
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_jwt_extended.exceptions import JWTExtendedException
from werkzeug.exceptions import HTTPException
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.exc import DataError, SQLAlchemyError

from config import get_config, validate_config
from models import db, User
from routes import register_blueprints
from services import worker
from utils.errors import ApiError

# Инициализация расширений
migrate = Migrate()
jwt = JWTManager()


def create_app(config_object=None):
    config_object = config_object or get_config()
    app = Flask(__name__)
    app.config.from_object(config_object)
    if not app.debug and not app.testing and not validate_config():
        raise RuntimeError('Некорректная конфигурация для продакшена')
    CORS(app, supports_credentials=True, origins=app.config['CORS_ORIGINS'])

    url = make_url(app.config['SQLALCHEMY_DATABASE_URI'])
    if url.get_backend_name() == 'sqlite' and url.database not in (None, '', ':memory:'):
        path = Path(url.database)
        if not path.is_absolute():
            path = Path(app.instance_path) / path
        path.parent.mkdir(parents=True, exist_ok=True)

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)

    register_blueprints(app)
    register_errors(app)
    register_cli(app)

    # Главная страница API
    @app.route('/api')
    def api_info():
        return jsonify({
            'message': 'API is alive',
            'version': '1.0.0',
            'endpoints': {
                'auth': '/api/auth - авторизация и регистрация',
                'groups': '/api/groups - группы, жеребьёвка, вишлисты, подарки',
                'conversations': '/api/conversations - анонимный чат',
                'admin': '/api/admin - администрирование пользователей',
            },
        })

    @app.route('/api/ready')
    def readiness():
        try:
            db.session.execute(text('SELECT 1'))
        except SQLAlchemyError:
            db.session.rollback()
            return jsonify({'status': 'database_unavailable'}), 503
        return jsonify({'status': 'ready'})

    register_frontend(app)
    return app


def register_frontend(app):
    """Если фронтенд собран (frontend/dist), отдаём его с того же домена, что и API."""
    dist = Path(app.config['FRONTEND_DIST'])
    if not (dist / 'index.html').is_file():
        return

    @app.route('/', defaults={'path': ''})
    @app.route('/<path:path>')
    def frontend(path):
        if path == 'api' or path.startswith('api/'):
            return jsonify({'error': 'Тут ничего нет.', 'code': 'not_found'}), 404
        if path and (dist / path).is_file():
            response = send_from_directory(dist, path)
            if path.startswith('assets/'):
                response.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
        else:
            response = send_from_directory(dist, 'index.html')
            response.headers['Cache-Control'] = 'no-cache'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response


def register_errors(app):
    @app.errorhandler(ApiError)
    def handle_api_error(error):
        db.session.rollback()
        return jsonify(error.to_body()), error.status

    @app.errorhandler(DataError)
    def handle_data_error(error):
        # PostgreSQL не принял значение (например, нулевой байт в строке)
        db.session.rollback()
        app.logger.warning('База отклонила значение: %s', type(error.orig).__name__)
        return jsonify({'error': 'Недопустимые символы или значение', 'code': 'validation'}), 400

    @app.errorhandler(JWTExtendedException)
    def handle_jwt_error(error):
        return jsonify({'error': 'Сессия истекла, войди ещё раз'}), 401

    @app.errorhandler(HTTPException)
    def handle_http_exception(error):
        messages = {404: 'Тут ничего нет.', 405: 'Так нельзя.', 413: 'Файл слишком большой'}
        codes = {404: 'not_found', 413: 'validation'}
        body = {'error': messages.get(error.code, 'Неверный запрос')}
        if error.code in codes:
            body['code'] = codes[error.code]
        return jsonify(body), error.code


@jwt.user_lookup_loader
def load_user(jwt_header, jwt_payload):
    """Токен действует, пока жив аккаунт и не менялся пароль."""
    try:
        user = db.session.get(User, int(jwt_payload['sub']))
    except (KeyError, ValueError):
        return None
    if not user or not user.is_active or jwt_payload.get('ver', 0) != user.token_version:
        return None
    return user


@jwt.user_lookup_error_loader
def user_lookup_error(jwt_header, jwt_payload):
    return jsonify({'error': 'Сессия истекла, войди ещё раз'}), 401


@jwt.expired_token_loader
def expired_token_callback(jwt_header, jwt_payload):
    return jsonify({'error': 'Токен истек'}), 401


@jwt.invalid_token_loader
def invalid_token_callback(error):
    return jsonify({'error': 'Недействительный токен'}), 401


@jwt.unauthorized_loader
def missing_token_callback(error):
    return jsonify({'error': 'Требуется авторизация'}), 401


def register_cli(app):
    @app.cli.command('init-db')
    def init_db():
        """Инициализация базы данных"""
        print('Инициализация базы данных...')
        db.create_all()
        print('База данных инициализирована!')

    @app.cli.command('create-admin')
    def create_admin():
        """Создать администратора"""
        email = input('Email администратора: ').strip().lower()
        password = input('Пароль: ')
        full_name = input('Полное имя: ')

        if User.query.filter_by(email=email).first():
            print('Пользователь с таким email уже существует')
            return

        admin = User(full_name=full_name, email=email, user_type='admin', is_verified=True)
        admin.set_password(password)

        db.session.add(admin)
        db.session.commit()

        print(f'Администратор {email} создан')

    @app.cli.command('worker')
    def run_worker():
        """Фоновые задачи: авто-жеребьёвка, уведомления, Telegram-бот"""
        logging.basicConfig(level=logging.INFO, format='%(asctime)s %(name)s: %(message)s')
        worker.run(app)


app = create_app()


if __name__ == '__main__':
    logging.basicConfig(level=logging.INFO, format='%(asctime)s %(name)s: %(message)s')
    with app.app_context():
        db.create_all()
    # С перезагрузчиком Flask код выполняется в двух процессах — воркер нужен только в рабочем
    if app.config['RUN_WORKER'] and (not app.debug or os.environ.get('WERKZEUG_RUN_MAIN') == 'true'):
        worker.start_in_background(app)
    app.run(debug=app.config['DEBUG'], host='0.0.0.0', port=int(os.environ.get('PORT', 1337)))
