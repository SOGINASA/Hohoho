"""Выбор БД и реальный локальный запуск без PostgreSQL."""
import os
from pathlib import Path
import sqlite3
import subprocess
import sys

import pytest
from sqlalchemy.engine import URL

from config import BACKEND_DIR, database_url


def test_local_default_ignores_postgres_credentials(monkeypatch):
    monkeypatch.delenv('DATABASE_ENGINE', raising=False)
    monkeypatch.setenv('POSTGRES_HOST', 'postgres')
    monkeypatch.setenv('POSTGRES_PASSWORD', 'docker-password')
    url = database_url()
    assert url.get_backend_name() == 'sqlite'
    assert Path(url.database) == BACKEND_DIR / 'database' / 'database.db'


def test_docker_selects_postgres_and_preserves_password(monkeypatch):
    monkeypatch.setenv('DATABASE_ENGINE', 'postgresql')
    monkeypatch.setenv('POSTGRES_HOST', 'postgres')
    monkeypatch.setenv('POSTGRES_PASSWORD', 'p@ss:/?#%')
    monkeypatch.setenv('POSTGRES_PORT', '5432')
    url = database_url()
    assert url.drivername == 'postgresql+psycopg'
    assert url.host == 'postgres'
    assert url.port == 5432
    assert url.password == 'p@ss:/?#%'


@pytest.mark.parametrize('scheme', ['postgres', 'postgresql', 'postgresql+psycopg'])
def test_explicit_postgres_url_overrides_local_mode(monkeypatch, scheme):
    monkeypatch.setenv('DATABASE_ENGINE', 'sqlite')
    url = database_url(f'{scheme}://user:pass@localhost/example')
    assert url.drivername == 'postgresql+psycopg'
    assert url.database == 'example'


def test_relative_sqlite_path_is_independent_of_working_directory(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv('DATABASE_ENGINE', 'postgresql')
    url = database_url('sqlite:///database/custom.db')
    assert Path(url.database) == BACKEND_DIR / 'database' / 'custom.db'
    assert database_url('sqlite:///:memory:').database == ':memory:'


def test_invalid_database_configuration_fails_clearly(monkeypatch):
    monkeypatch.setenv('DATABASE_ENGINE', 'postgreql')
    with pytest.raises(ValueError, match='DATABASE_ENGINE'):
        database_url()
    with pytest.raises(ValueError, match='DATABASE_URL'):
        database_url('mysql://localhost/example')


def test_local_entrypoint_initializes_and_preserves_sqlite(tmp_path):
    database = tmp_path / 'nested' / 'local.db'
    env = os.environ.copy()
    env.update(
        DATABASE_ENGINE='sqlite',
        DATABASE_URL=URL.create('sqlite', database=str(database)).render_as_string(),
        FLASK_ENV='development',
        PYTHONIOENCODING='utf-8',
    )
    # Execute the real startup path, replacing only the blocking HTTP server.
    script = '''
import runpy
import sys
from unittest.mock import patch
sys.path.insert(0, sys.argv[1])
with patch('flask.Flask.run') as run:
    namespace = runpy.run_path(sys.argv[2], run_name='__main__')
    run.assert_called_once()
app = namespace['app']
client = app.test_client()
assert client.get('/api/ready').status_code == 200
response = client.post('/api/auth/register', json={
    'email': 'sqlite@example.com', 'password': 'test-password-123'
})
assert response.status_code in (201, 400)
response = client.post('/api/auth/login', json={
    'identifier': 'sqlite@example.com', 'password': 'test-password-123'
})
assert response.status_code == 200, response.get_json()
'''
    for working_directory in (BACKEND_DIR.parent, BACKEND_DIR):
        result = subprocess.run(
            [sys.executable, '-c', script, str(BACKEND_DIR), str(BACKEND_DIR / 'app.py')],
            cwd=working_directory, env=env, capture_output=True, text=True,
            encoding='utf-8', timeout=30,
        )
        assert result.returncode == 0, result.stdout + result.stderr
    with sqlite3.connect(database) as connection:
        assert connection.execute('SELECT count(*) FROM users').fetchone()[0] == 1
