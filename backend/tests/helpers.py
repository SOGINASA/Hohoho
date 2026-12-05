"""Помощники для сценарных тестов: всё делается через API, как это делает фронтенд."""
from datetime import timedelta

from models import db, Group, Pair, utcnow


class Person:
    def __init__(self, client, name):
        self.client = client
        self.name = name
        response = client.post('/api/auth/register', json={
            'email': f'{name.lower()}@example.com', 'password': 'secret123', 'full_name': name,
        })
        assert response.status_code == 201, response.get_json()
        body = response.get_json()
        self.id = body['user']['id']
        self.token = body['access_token']
        self.refresh = body['refresh_token']

    def call(self, method, path, **kwargs):
        headers = {'Authorization': f'Bearer {self.token}'}
        return self.client.open(f'/api{path}', method=method, headers=headers, **kwargs)

    def get(self, path, **kwargs):
        return self.call('GET', path, **kwargs)

    def post(self, path, **kwargs):
        return self.call('POST', path, **kwargs)

    def put(self, path, **kwargs):
        return self.call('PUT', path, **kwargs)

    def patch(self, path, **kwargs):
        return self.call('PATCH', path, **kwargs)

    def delete(self, path, **kwargs):
        return self.call('DELETE', path, **kwargs)


def in_days(days):
    return (utcnow() + timedelta(days=days)).isoformat()


def make_group(client, names=('Aigerim', 'Boris', 'Vika', 'Gosha'), draw_in=3, exchange_in=9):
    people = [Person(client, name) for name in names]
    response = people[0].post('/groups', json={
        'name': 'Офис', 'budget_minor': 1_000_000, 'currency': 'KZT',
        'draw_at': in_days(draw_in), 'exchange_at': in_days(exchange_in),
    })
    assert response.status_code == 201, response.get_json()
    group = response.get_json()['group']
    for person in people[1:]:
        joined = person.post('/groups/join', json={'code': group['invite_code']})
        assert joined.status_code == 200, joined.get_json()
    return group, people


def shift_dates(group_id, **days):
    """Перемотать время: shift_dates(id, draw_at=-1)."""
    group = db.session.get(Group, group_id)
    for field, value in days.items():
        setattr(group, field, utcnow() + timedelta(days=value))
    db.session.commit()


def pairs_of(group_id):
    """Заглянуть в базу: {id дарителя: id получателя}. Через API так узнать нельзя."""
    return {str(p.giver_id): str(p.recipient_id) for p in Pair.query.filter_by(group_id=group_id).all()}
