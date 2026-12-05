import os
from datetime import timedelta
from pathlib import Path
from sqlalchemy.engine import URL, make_url

BACKEND_DIR = Path(__file__).resolve().parent


def database_url(value=None):
    """Явный URL имеет приоритет; локально SQLite, в Compose PostgreSQL."""
    if value:
        url = make_url(value)
        if url.drivername in ('postgres', 'postgresql'):
            url = url.set(drivername='postgresql+psycopg')
        if url.drivername in ('sqlite', 'sqlite+pysqlite'):
            if url.database and url.database != ':memory:':
                path = Path(url.database)
                if not path.is_absolute():
                    path = BACKEND_DIR / path
                url = url.set(database=str(path.resolve()))
        elif url.drivername != 'postgresql+psycopg':
            raise ValueError('DATABASE_URL must use SQLite or PostgreSQL with psycopg')
        return url

    engine = os.environ.get('DATABASE_ENGINE', 'sqlite').strip().lower()
    if engine == 'sqlite':
        return URL.create('sqlite', database=str(BACKEND_DIR / 'database' / 'database.db'))
    if engine != 'postgresql':
        raise ValueError('DATABASE_ENGINE must be sqlite or postgresql')
    return URL.create(
        'postgresql+psycopg',
        username=os.environ.get('POSTGRES_USER', 'decentra'),
        password=os.environ.get('POSTGRES_PASSWORD', 'decentra-local-password'),
        host=os.environ.get('POSTGRES_HOST', 'localhost'),
        port=int(os.environ.get('POSTGRES_PORT', '5432')),
        database=os.environ.get('POSTGRES_DB', 'decentra'),
    )


def _cors_origins():
    """CORS origins из env (через запятую) или дефолт для локальной разработки"""
    raw = os.environ.get('CORS_ORIGINS')
    if raw:
        return [o.strip() for o in raw.split(',') if o.strip()]
    return ['http://localhost:3000', 'http://localhost:5173', 'http://127.0.0.1:3000', 'http://127.0.0.1:5173']


def _quiet_hours(value):
    """'23-9' → (23, 9); пустая строка отключает тихие часы."""
    if not value.strip():
        return None
    start, end = (int(part) % 24 for part in value.split('-', 1))
    return (start, end) if start != end else None


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'dev-secret-key-change-in-production')

    SQLALCHEMY_DATABASE_URI = database_url(os.environ.get('DATABASE_URL'))
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {'pool_pre_ping': True}

    # CORS
    CORS_ORIGINS = _cors_origins()

    # JWT
    JWT_SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'dev-jwt-secret-key-change-in-production')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(hours=24)
    JWT_REFRESH_TOKEN_EXPIRES = timedelta(days=30)

    MAX_CONTENT_LENGTH = 8 * 1024 * 1024

    # Адреса: приложения (ссылка в уведомлениях) и API, если он на другом домене (для картинок)
    PUBLIC_APP_URL = os.environ.get('PUBLIC_APP_URL', '')
    PUBLIC_API_URL = os.environ.get('PUBLIC_API_URL', '')

    # Пуш. Веб: ключи VAPID можно не задавать — сервер создаст их сам и сохранит в базе.
    VAPID_PRIVATE_KEY = os.environ.get('VAPID_PRIVATE_KEY', '')
    VAPID_PUBLIC_KEY = os.environ.get('VAPID_PUBLIC_KEY', '')
    VAPID_CONTACT = os.environ.get('VAPID_CONTACT', '')
    # iPhone: ключ APNs (.p8) из Apple Developer → Keys. Без него iOS получает уведомления опросом.
    APNS_KEY_ID = os.environ.get('APNS_KEY_ID', '')
    APNS_TEAM_ID = os.environ.get('APNS_TEAM_ID', '')
    APNS_PRIVATE_KEY = os.environ.get('APNS_PRIVATE_KEY', '')
    APNS_BUNDLE_ID = os.environ.get('APNS_BUNDLE_ID', 'kz.hohoho.app')
    APNS_USE_SANDBOX = os.environ.get('APNS_USE_SANDBOX', 'false').lower() == 'true'
    FRONTEND_DIST = os.environ.get('FRONTEND_DIST') or str(BACKEND_DIR.parent / 'frontend' / 'dist')
    # Прокси для превью ссылок (Kaspi пускает только из Казахстана): http://user:pass@host:port
    LINK_PREVIEW_PROXY = os.environ.get('LINK_PREVIEW_PROXY') or None
    ML_DIR = os.environ.get('ML_DIR') or str(BACKEND_DIR.parent / 'ml')
    # Сервис помощника подарка (ml/server.py). Без адреса модель загружается в процесс API из ML_DIR.
    ML_SERVICE_URL = os.environ.get('ML_SERVICE_URL') or None

    # Как часто организатору обновляется общий прогресс (0 — сразу)
    PROGRESS_REFRESH_SECONDS = int(os.environ.get('PROGRESS_REFRESH_SECONDS', '3600'))

    # Уведомления
    RUN_WORKER = os.environ.get('RUN_WORKER', 'true').lower() == 'true'
    REMINDER_DAYS_BEFORE = int(os.environ.get('REMINDER_DAYS_BEFORE', '3'))
    NOTIFY_QUIET_HOURS = _quiet_hours(os.environ.get('NOTIFY_QUIET_HOURS', '23-9'))
    SMTP_HOST = os.environ.get('SMTP_HOST', '')
    SMTP_PORT = int(os.environ.get('SMTP_PORT', '587'))
    SMTP_USER = os.environ.get('SMTP_USER', '')
    SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
    SMTP_FROM = os.environ.get('SMTP_FROM', '')
    SMTP_STARTTLS = os.environ.get('SMTP_STARTTLS', 'true').lower() == 'true'

    # Telegram (бот и Mini App)
    TELEGRAM_BOT_TOKEN = os.environ.get('TELEGRAM_BOT_TOKEN', '')
    TELEGRAM_BOT_USERNAME = os.environ.get('TELEGRAM_BOT_USERNAME', '').lstrip('@')


class DevelopmentConfig(Config):
    """Конфигурация для разработки"""
    DEBUG = True


class TestingConfig(Config):
    """Конфигурация для тестирования"""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = (
        database_url(os.environ['TEST_DATABASE_URL'])
        if os.environ.get('TEST_DATABASE_URL') else 'sqlite:///:memory:'
    )
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(minutes=5)
    # Тесты не зависят от backend/.env
    PUBLIC_APP_URL = PUBLIC_API_URL = ''
    FRONTEND_DIST = str(BACKEND_DIR / 'tests' / 'no-frontend')
    PROGRESS_REFRESH_SECONDS = 0
    RUN_WORKER = False
    REMINDER_DAYS_BEFORE = 3
    NOTIFY_QUIET_HOURS = None
    SMTP_HOST = ''
    TELEGRAM_BOT_TOKEN = TELEGRAM_BOT_USERNAME = ''


class ProductionConfig(Config):
    """Конфигурация для продакшена"""
    DEBUG = False


config = {
    'development': DevelopmentConfig,
    'testing': TestingConfig,
    'production': ProductionConfig,
    'default': DevelopmentConfig,
}


def get_config():
    """Получить текущую конфигурацию по FLASK_ENV"""
    return config.get(os.environ.get('FLASK_ENV') or 'default', DevelopmentConfig)


def validate_config():
    """Проверить критичные настройки (вызывать при деплое)"""
    errors = []
    if os.environ.get('FLASK_ENV') == 'production':
        for var in ('SECRET_KEY', 'JWT_SECRET_KEY'):
            if not os.environ.get(var):
                errors.append(f'Переменная окружения {var} обязательна в продакшене')
        if (database_url(os.environ.get('DATABASE_URL')).get_backend_name() == 'postgresql'
                and not os.environ.get('DATABASE_URL')
                and not os.environ.get('POSTGRES_PASSWORD')):
            errors.append('Укажите DATABASE_URL или POSTGRES_PASSWORD')

    if errors:
        print('Ошибки конфигурации:')
        for error in errors:
            print(f'   • {error}')
        return False

    print('Конфигурация корректна')
    return True
