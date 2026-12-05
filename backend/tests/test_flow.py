"""Весь сценарий из ТЗ через API, с проверкой прав и анонимности."""
import base64
import io
import json
from datetime import datetime

from flask_jwt_extended import decode_token
from PIL import Image

from models import Group
from tests.helpers import Person, in_days, make_group, pairs_of, shift_dates


def jpeg(size=(40, 30)):
    out = io.BytesIO()
    Image.new('RGB', size, 'red').save(out, 'JPEG')
    out.seek(0)
    return out


def chain(people, gid):
    """{человек: кому он дарит} — по ответу /recipient каждого."""
    by_name = {p.name: p for p in people}
    return {p: by_name[p.get(f'/groups/{gid}/recipient').get_json()['recipient']['display_name']]
            for p in people}


class TestGroups:
    def test_create_join_and_list(self, client):
        group, (org, boris, *_) = make_group(client)
        assert group['my_role'] == 'organizer' and group['phase'] == 'gathering'
        assert len(group['invite_code']) == 6
        mine = boris.get('/groups').get_json()['groups']
        assert [g['id'] for g in mine] == [group['id']]
        assert mine[0]['member_count'] == 4 and mine[0]['my_role'] == 'member'
        members = boris.get(f'/groups/{group["id"]}/members').get_json()['members']
        assert [m['display_name'] for m in members] == ['Aigerim', 'Boris', 'Vika', 'Gosha']
        assert 'email' not in json.dumps(members)

    def test_user_can_be_in_several_groups(self, client):
        _, (_, boris, *_) = make_group(client)
        second = boris.post('/groups', json={'name': 'Семья', 'budget_minor': 5000, 'currency': 'RUB',
                                             'draw_at': in_days(1), 'exchange_at': in_days(2)})
        assert second.status_code == 201
        assert len(boris.get('/groups').get_json()['groups']) == 2

    def test_invitation_works_without_login_and_with_dashed_lowercase_code(self, client):
        group, _ = make_group(client)
        code = group['invite_code']
        response = client.get(f'/api/invitations/{code[:3].lower()}-{code[3:].lower()}')
        assert response.status_code == 200
        invitation = response.get_json()['invitation']
        assert invitation['joinable'] and not invitation['already_member']

    def test_outsider_gets_403_and_unknown_group_404(self, client):
        group, _ = make_group(client)
        outsider = Person(client, 'Eve')
        for path in ('', '/members', '/recipient', '/wishlist', '/gifts', '/conversations', '/reveal'):
            assert outsider.get(f'/groups/{group["id"]}{path}').status_code == 403, path
        assert outsider.get('/groups/nope').status_code == 404
        assert client.get(f'/api/groups/{group["id"]}').status_code == 401

    def test_organizer_only_actions(self, client):
        group, (org, boris, vika, _) = make_group(client)
        gid = group['id']
        assert boris.patch(f'/groups/{gid}', json={'name': 'x'}).status_code == 403
        assert boris.delete(f'/groups/{gid}').status_code == 403
        assert boris.post(f'/groups/{gid}/draw').status_code == 403
        assert boris.get(f'/groups/{gid}/progress').status_code == 403
        assert boris.get(f'/groups/{gid}/exclusions').status_code == 403
        assert boris.put(f'/groups/{gid}/exclusions', json={'exclusions': []}).status_code == 403
        assert boris.post(f'/groups/{gid}/members/{vika.id}/nudge').status_code == 403
        assert org.post(f'/groups/{gid}/members/{vika.id}/nudge').status_code == 204
        assert org.delete(f'/groups/{gid}').status_code == 204
        assert org.get(f'/groups/{gid}').status_code == 404

    def test_validation(self, client):
        org = Person(client, 'Org')
        base = {'name': 'A', 'budget_minor': 100, 'currency': 'KZT',
                'draw_at': in_days(3), 'exchange_at': in_days(9)}
        for patch in ({'name': ' '}, {'budget_minor': 0}, {'budget_minor': '100'}, {'currency': 'EUR'},
                      {'draw_at': 'soon'}, {'exchange_at': in_days(1)}, {'draw_at': in_days(-3)}):
            response = org.post('/groups', json={**base, **patch})
            assert response.status_code == 400, patch
            assert response.get_json()['code'] == 'validation'

    def test_draw_date_today_does_not_fire_while_people_join(self, client):
        group, people = make_group(client, draw_in=0, exchange_in=2)
        assert people[0].get(f'/groups/{group["id"]}').get_json()['group']['phase'] == 'gathering'


class TestDraw:
    def test_draw_and_anonymity(self, client):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        assert people[1].get(f'/groups/{gid}/recipient').get_json()['code'] == 'not_drawn'

        response = org.post(f'/groups/{gid}/draw')
        assert response.status_code == 200
        assert response.get_json()['group']['phase'] == 'drawn'
        assert 'recipient' not in json.dumps(response.get_json())
        assert org.post(f'/groups/{gid}/draw').status_code == 409

        gives = chain(people, gid)
        assert sorted(p.name for p in gives.values()) == sorted(p.name for p in people)
        assert all(giver is not recipient for giver, recipient in gives.items())
        assert pairs_of(gid) == {g.id: r.id for g, r in gives.items()}

        # До раскрытия пары закрыты всем, включая организатора
        for person in people:
            reveal = person.get(f'/groups/{gid}/reveal')
            assert reveal.status_code == 403 and reveal.get_json()['code'] == 'not_revealed'

    def test_late_join_is_refused(self, client):
        group, people = make_group(client)
        people[0].post(f'/groups/{group["id"]}/draw')
        late = Person(client, 'Late')
        assert late.post('/groups/join', json={'code': group['invite_code']}).status_code == 409
        preview = client.get(f'/api/invitations/{group["invite_code"]}').get_json()['invitation']
        assert preview['joinable'] is False

    def test_exclusions(self, client):
        group, (org, boris, vika, _) = make_group(client)
        gid = group['id']
        saved = org.put(f'/groups/{gid}/exclusions',
                        json={'exclusions': [{'user_ids': [org.id, boris.id, vika.id]}, {'user_ids': ['999']}]})
        assert [e['user_ids'] for e in saved.get_json()['exclusions']] == [[org.id, boris.id, vika.id]]
        response = org.post(f'/groups/{gid}/draw')
        assert response.status_code == 422
        assert response.get_json()['code'] == 'draw_impossible'
        assert 'не могут дарить друг другу' in response.get_json()['error']

        org.put(f'/groups/{gid}/exclusions', json={'exclusions': [{'user_ids': [org.id, boris.id]}]})
        assert org.post(f'/groups/{gid}/draw').status_code == 200
        pairs = pairs_of(gid)
        assert pairs[org.id] != boris.id and pairs[boris.id] != org.id
        assert org.put(f'/groups/{gid}/exclusions', json={'exclusions': []}).status_code == 409

    def test_two_people_cannot_draw(self, client):
        group, people = make_group(client, names=('A1', 'B1'))
        assert people[0].post(f'/groups/{group["id"]}/draw').status_code == 422

    def test_automatic_draw_on_date(self, client):
        group, people = make_group(client)
        shift_dates(group['id'], draw_at=-0.001)
        assert people[2].get(f'/groups/{group["id"]}/recipient').status_code == 200

    def test_organizer_cannot_move_exchange_earlier_after_draw(self, client):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        org.post(f'/groups/{gid}/draw')
        assert org.patch(f'/groups/{gid}', json={'exchange_at': in_days(-1)}).status_code == 409
        assert org.patch(f'/groups/{gid}', json={'budget_minor': 5}).status_code == 409
        later = org.patch(f'/groups/{gid}', json={'name': 'Новое', 'exchange_at': in_days(12),
                                                  'budget_minor': 1_000_000})
        assert later.status_code == 200, later.get_json()


class TestWishlist:
    def test_only_santa_sees_wishlist(self, client):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        for person in people:
            created = person.post(f'/groups/{gid}/wishlist/items', json={
                'title': f'Хочу-{person.name}', 'comment': 'c', 'url': 'kaspi.kz/shop/p/x/',
                'image_url': 'http://insecure/x.jpg', 'price_minor': 100, 'currency': 'KZT'})
            assert created.status_code == 201, created.get_json()
            item = created.get_json()['item']
            assert item['url'] == 'https://kaspi.kz/shop/p/x/' and item['image_url'] is None
            person.put(f'/groups/{gid}/wishlist/preferences',
                       json={'do_not_gift': 'носки', 'interests': 'чай', 'sizes': {'shoes': '43'}})
        org.post(f'/groups/{gid}/draw')
        for giver, recipient in chain(people, gid).items():
            wishlist = giver.get(f'/groups/{gid}/recipient').get_json()['recipient']['wishlist']
            assert [i['title'] for i in wishlist['items']] == [f'Хочу-{recipient.name}']
            assert wishlist['sizes']['shoes'] == '43'
            own = giver.get(f'/groups/{gid}/wishlist').get_json()['wishlist']
            assert [i['title'] for i in own['items']] == [f'Хочу-{giver.name}']

    def test_edit_and_delete_only_own_item(self, client):
        group, (org, boris, *_) = make_group(client)
        path = f'/groups/{group["id"]}/wishlist/items'
        item = org.post(path, json={'title': 'Чай'}).get_json()['item']
        assert boris.patch(f'{path}/{item["id"]}', json={'title': 'x'}).status_code == 404
        assert boris.delete(f'{path}/{item["id"]}').status_code == 404
        edited = org.patch(f'{path}/{item["id"]}', json={'comment': 'улун'}).get_json()['item']
        assert edited['title'] == 'Чай' and edited['comment'] == 'улун'
        assert org.delete(f'{path}/{item["id"]}').status_code == 204

    def test_dangerous_links_are_rejected(self, client):
        group, (org, *_) = make_group(client)
        path = f'/groups/{group["id"]}/wishlist/items'
        for url in ('javascript:alert(1)', 'http://127.0.0.1/', 'http://localhost:5000/',
                    'ftp://example.com/a', 'http://[::1]/', 'http://2130706433/'):
            assert org.post(path, json={'title': 'a', 'url': url}).status_code == 400, url
        for url in ('http://127.0.0.1/', 'file:///etc/passwd'):
            assert org.post('/link-preview', json={'url': url}).status_code == 400, url


class TestChat:
    def test_anonymous_chat(self, client):
        group, people = make_group(client)
        gid = group['id']
        people[0].post(f'/groups/{gid}/draw')
        gives = chain(people, gid)
        santa = people[1]
        child = gives[santa]

        mine = santa.get(f'/groups/{gid}/conversations').get_json()['conversations']
        assert [c['my_role'] for c in mine] == ['giver', 'recipient']
        assert mine[0]['counterpart_name'] == child.name and mine[1]['counterpart_name'] is None
        conversation = mine[0]['id']
        path = f'/conversations/{conversation}/messages'

        sent = santa.post(path, json={'text': ' Привет ', 'client_id': 'k1'})
        assert sent.status_code == 201 and sent.get_json()['message']['text'] == 'Привет'
        again = santa.post(path, json={'text': 'Привет', 'client_id': 'k1'})
        assert again.get_json()['message']['id'] == sent.get_json()['message']['id']

        theirs = child.get(f'/groups/{gid}/conversations').get_json()['conversations']
        from_santa = next(c for c in theirs if c['my_role'] == 'recipient')
        assert from_santa['id'] == conversation and from_santa['counterpart_name'] is None
        assert from_santa['unread_count'] == 1

        response = child.get(path)
        raw = response.get_data(as_text=True)
        (message,) = response.get_json()['messages']
        assert message['mine'] is False and message['client_id'] is None
        assert set(message) == {'id', 'mine', 'text', 'sent_at', 'client_id'}
        assert santa.name not in raw and 'example.com' not in raw
        moment = datetime.fromisoformat(message['sent_at'])
        assert moment.minute % 5 == 0 and moment.second == 0 and moment.microsecond == 0

        assert child.post(f'/conversations/{conversation}/read').status_code == 204
        theirs = child.get(f'/groups/{gid}/conversations').get_json()['conversations']
        assert next(c for c in theirs if c['id'] == conversation)['unread_count'] == 0

        # Тот же client_id у другой стороны — другое сообщение
        child.post(path, json={'text': 'Кто ты?', 'client_id': 'k1'})
        thread = santa.get(path).get_json()['messages']
        assert [(m['text'], m['mine']) for m in thread] == [('Привет', True), ('Кто ты?', False)]

    def test_strangers_cannot_read_or_write(self, client):
        group, people = make_group(client)
        gid = group['id']
        people[0].post(f'/groups/{gid}/draw')
        gives = chain(people, gid)
        santa = people[1]
        child = gives[santa]
        conversation = santa.get(f'/groups/{gid}/conversations').get_json()['conversations'][0]['id']
        strangers = [p for p in people if p not in (santa, child)] + [Person(client, 'Eve')]
        for stranger in strangers:  # включая организатора, если он не участник пары
            assert stranger.get(f'/conversations/{conversation}/messages').status_code == 404
            assert stranger.post(f'/conversations/{conversation}/messages',
                                 json={'text': 'x'}).status_code == 404
            assert stranger.post(f'/conversations/{conversation}/read').status_code == 404

    def test_message_validation_and_pagination(self, client):
        group, people = make_group(client)
        gid = group['id']
        people[0].post(f'/groups/{gid}/draw')
        conversation = people[0].get(f'/groups/{gid}/conversations').get_json()['conversations'][0]['id']
        path = f'/conversations/{conversation}/messages'
        assert people[0].post(path, json={'text': '  '}).status_code == 400
        assert people[0].post(path, json={'text': 'a' * 2001}).status_code == 400
        for index in range(105):
            people[0].post(path, json={'text': str(index)})
        page = people[0].get(path).get_json()
        assert [page['messages'][0]['text'], page['messages'][-1]['text']] == ['5', '104']
        older = people[0].get(f'{path}?before={page["next_cursor"]}').get_json()
        assert [m['text'] for m in older['messages']] == ['0', '1', '2', '3', '4']
        assert older['next_cursor'] is None


class TestGiftsAndReveal:
    def test_statuses_progress_thanks_reveal(self, client):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        assert org.post(f'/groups/{gid}/gifts/outgoing/purchased').status_code == 409
        org.post(f'/groups/{gid}/draw')
        gives = chain(people, gid)
        santa = people[1]
        child = gives[santa]

        bought = santa.post(f'/groups/{gid}/gifts/outgoing/purchased').get_json()['gifts']
        assert bought['outgoing'] == 'purchased'
        assert child.get(f'/groups/{gid}/gifts').get_json()['gifts']['incoming'] == 'purchased'

        assert child.post(f'/groups/{gid}/thanks', data={'text': 'рано'}).status_code == 409
        child.post(f'/groups/{gid}/gifts/incoming/received')
        assert santa.get(f'/groups/{gid}/gifts').get_json()['gifts']['outgoing'] == 'received'

        progress = org.get(f'/groups/{gid}/progress').get_json()['progress']
        assert (progress['total'], progress['purchased'], progress['received']) == (4, 1, 1)
        assert set(progress) == {'total', 'purchased', 'received', 'updated_at'}

        said = child.post(f'/groups/{gid}/thanks', data={'text': 'Спасибо!', 'photo': (jpeg(), 'a.jpg')},
                          content_type='multipart/form-data')
        assert said.status_code == 201, said.get_json()
        got = santa.get(f'/groups/{gid}/gifts').get_json()['gifts']['thanks_received']
        assert got['text'] == 'Спасибо!'
        assert client.get(got['photo_url']).mimetype == 'image/jpeg'
        assert santa.name not in said.get_data(as_text=True)

        vote = santa.put(f'/groups/{gid}/reveal/vote', json={'vote': True}).get_json()['reveal']
        assert vote == {'revealed': False, 'available': False, 'votes': 1, 'my_vote': True}
        assert org.post(f'/groups/{gid}/reveal').get_json()['code'] == 'too_early'

        shift_dates(gid, exchange_at=-0.01)
        assert santa.post(f'/groups/{gid}/reveal').status_code == 403
        assert org.post(f'/groups/{gid}/reveal').get_json()['reveal']['revealed'] is True
        assert santa.put(f'/groups/{gid}/reveal/vote', json={'vote': False}).status_code == 409
        pairs = child.get(f'/groups/{gid}/reveal').get_json()['pairs']
        assert {p['giver']['user_id']: p['recipient']['user_id'] for p in pairs} == pairs_of(gid)
        assert sum(1 for p in pairs if p['thanks']) == 1

    def test_progress_is_a_snapshot_when_interval_is_set(self, client, app):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        org.post(f'/groups/{gid}/draw')
        app.config['PROGRESS_REFRESH_SECONDS'] = 3600 * 24 * 365
        try:
            first = org.get(f'/groups/{gid}/progress').get_json()['progress']
            people[1].post(f'/groups/{gid}/gifts/outgoing/purchased')
            assert org.get(f'/groups/{gid}/progress').get_json()['progress'] == first
        finally:
            app.config['PROGRESS_REFRESH_SECONDS'] = 0


class TestAccount:
    def test_jwt_carries_own_data(self, client):
        person = Person(client, 'Aigerim')
        claims = decode_token(person.token)
        assert claims['sub'] == person.id
        assert claims['email'] == 'aigerim@example.com' and claims['full_name'] == 'Aigerim'

    def test_profile_and_avatar(self, client):
        person = Person(client, 'Aigerim')
        body = person.put('/auth/profile', json={'full_name': 'Айя', 'avatar_ornament': 3}).get_json()
        assert body['user']['avatar_ornament'] == 3 and body['user']['full_name'] == 'Айя'
        assert person.put('/auth/profile', json={'avatar_ornament': 13}).status_code == 400
        uploaded = person.post('/auth/avatar', data={'file': (jpeg((600, 300)), 'a.jpg')},
                               content_type='multipart/form-data').get_json()['user']
        assert Image.open(io.BytesIO(client.get(uploaded['avatar_url']).data)).size == (256, 256)
        bad = person.post('/auth/avatar', data={'file': (io.BytesIO(b'<svg/>'), 'a.svg')},
                          content_type='multipart/form-data')
        assert bad.status_code == 400

    def test_password_change_revokes_old_tokens(self, client):
        person = Person(client, 'Aigerim')
        changed = person.post('/auth/change-password',
                              json={'current_password': 'secret123', 'new_password': 'another123'})
        assert person.get('/auth/me').status_code == 401
        person.token = changed.get_json()['access_token']
        assert person.get('/auth/me').status_code == 200

    def test_delete_account_before_draw(self, client):
        group, (org, boris, *_) = make_group(client)
        assert org.delete('/auth/deactivate').status_code == 204
        assert org.get('/auth/me').status_code == 401
        refreshed = client.post('/api/auth/refresh', headers={'Authorization': f'Bearer {org.refresh}'})
        assert refreshed.status_code == 401
        after = boris.get(f'/groups/{group["id"]}').get_json()['group']
        assert after['member_count'] == 3 and after['my_role'] == 'organizer'
        assert Person(client, 'Aigerim').id != org.id  # почта освободилась

    def test_delete_account_after_draw_keeps_pairs(self, client):
        group, people = make_group(client)
        gid = group['id']
        people[0].post(f'/groups/{gid}/draw')
        gives = chain(people, gid)
        leaver = people[1]
        santa = next(g for g, r in gives.items() if r is leaver)
        leaver.post(f'/groups/{gid}/wishlist/items', json={'title': 'секрет'})
        before = pairs_of(gid)
        assert leaver.delete('/auth/deactivate').status_code == 204
        assert pairs_of(gid) == before
        recipient = santa.get(f'/groups/{gid}/recipient').get_json()['recipient']
        assert recipient['display_name'] == 'Удалённый участник'
        assert recipient['wishlist']['items'] == []

    def test_deleting_the_last_member_removes_the_group(self, client):
        solo = Person(client, 'Solo')
        solo.post('/groups', json={'name': 'A', 'budget_minor': 1, 'currency': 'KZT',
                                   'draw_at': in_days(1), 'exchange_at': in_days(2)})
        assert solo.delete('/auth/deactivate').status_code == 204
        assert Group.query.count() == 0

    def test_group_with_history_can_be_deleted(self, client):
        group, people = make_group(client)
        org, gid = people[0], group['id']
        org.post(f'/groups/{gid}/wishlist/items', json={'title': 'a'})
        org.put(f'/groups/{gid}/exclusions', json={'exclusions': [{'user_ids': [people[1].id, people[2].id]}]})
        org.post(f'/groups/{gid}/draw')
        conversation = org.get(f'/groups/{gid}/conversations').get_json()['conversations'][0]['id']
        org.post(f'/conversations/{conversation}/messages', json={'text': 'привет'})
        org.post(f'/groups/{gid}/gifts/incoming/received')
        org.post(f'/groups/{gid}/thanks', data={'text': 'ура', 'photo': (jpeg(), 'a.jpg')},
                 content_type='multipart/form-data')
        assert org.delete(f'/groups/{gid}').status_code == 204
        assert people[1].get('/groups').get_json()['groups'] == []

    def test_admin_api_does_not_expose_pairs(self, client, admin_headers):
        group, people = make_group(client)
        people[0].post(f'/groups/{group["id"]}/draw')
        assert client.get(f'/api/groups/{group["id"]}/reveal', headers=admin_headers).status_code == 403
        assert client.get(f'/api/groups/{group["id"]}/recipient', headers=admin_headers).status_code == 403


class TestGiftAssessment:
    def test_requires_draw_and_degrades_to_503(self, client, monkeypatch):
        group, people = make_group(client)
        path = f'/groups/{group["id"]}/gift-assessment'
        body = {'kind': 'description', 'value': 'настольная игра'}
        assert people[0].post(path, json=body).status_code == 409
        people[0].post(f'/groups/{group["id"]}/draw')

        def missing(*args):
            raise ImportError('torch')

        monkeypatch.setattr('services.ml_bridge._assess', missing)
        assert people[0].post(path, json=body).status_code == 503


class FakeResponse:
    def __init__(self, status, body):
        self.status_code = status
        self.body = body

    def json(self):
        return self.body


ASSESSMENT = {
    'probability': 0.734, 'verdict': 'likely', 'gift': {'source': 'text', 'title': 'Каркассон'},
    'matches': [{'wishlist_item': 'Каркассон', 'similarity': 0.97}],
    'conflicts': [{'type': 'over_budget', 'detail': 'Цена 12 000 выше бюджета 10 000 на 20%'}],
    'reasons': ['Совпадает с интересами: «настолки»'],
    'limitations': ['Оценка — подсказка модели', 'Цена не указана'],
    'model_version': 'test',
}


class TestGiftAssessmentService:
    """API ходит в сервис ml (ml/server.py) по ML_SERVICE_URL."""

    def drawn(self, client, app, monkeypatch, respond):
        """respond — функция или список функций: ответ сервиса на каждый следующий вызов."""
        monkeypatch.setitem(app.config, 'ML_SERVICE_URL', 'http://ml:8000/')
        calls = []
        responses = respond if isinstance(respond, list) else None

        def post(url, json, timeout):
            calls.append({'url': url, 'json': json})
            return responses[len(calls) - 1]() if responses else respond()

        monkeypatch.setattr('requests.post', post)
        group, people = make_group(client)
        people[0].post(f'/groups/{group["id"]}/draw')
        return f'/groups/{group["id"]}/gift-assessment', people, calls

    def test_description_goes_to_service_without_recipient_name(self, client, app, monkeypatch):
        path, people, calls = self.drawn(client, app, monkeypatch, lambda: FakeResponse(200, {'assessment': ASSESSMENT}))
        response = people[0].post(path, json={'kind': 'description', 'value': 'настольная игра'})
        assert response.status_code == 200
        assert response.get_json()['assessment'] == {
            'score': 73, 'verdict': 'good',
            'reasons': [{'kind': 'match', 'text': 'Похоже на «Каркассон» из вишлиста'},
                        {'kind': 'budget', 'text': 'Цена 12 000 выше бюджета 10 000 на 20%'},
                        {'kind': 'note', 'text': 'Совпадает с интересами: «настолки»'}],
            'limitations': 'Оценка — подсказка модели Цена не указана',
        }
        [call] = calls
        assert call['url'] == 'http://ml:8000/assess'
        assert call['json']['gift'] == {'source': 'text', 'text': 'настольная игра'}
        assert set(call['json']['wishlist']) == {'items', 'do_not_gift', 'interests', 'sizes', 'budget'}
        names = ('Aigerim', 'Boris', 'Vika', 'Gosha')
        assert not any(name in json.dumps(call['json'], ensure_ascii=False) for name in names)

    def test_photo_is_sent_as_base64(self, client, app, monkeypatch):
        path, people, calls = self.drawn(client, app, monkeypatch, lambda: FakeResponse(200, {'assessment': ASSESSMENT}))
        photo = jpeg().getvalue()
        response = people[0].post(path, data={'kind': 'photo', 'file': (io.BytesIO(photo), 'gift.jpg')},
                                  content_type='multipart/form-data')
        assert response.status_code == 200
        gift = calls[0]['json']['gift']
        assert gift['source'] == 'image' and 'image' not in gift
        assert base64.b64decode(gift['image_base64']) == photo

    def test_input_error_is_shown_to_user(self, client, app, monkeypatch):
        path, people, _ = self.drawn(client, app, monkeypatch,
                                     lambda: FakeResponse(422, {'error': 'Не удалось прочитать изображение'}))
        response = people[0].post(path, json={'kind': 'description', 'value': 'настольная игра'})
        assert response.status_code == 400
        assert response.get_json()['error'] == 'Не удалось прочитать изображение'

    def test_service_down_or_broken_gives_503(self, client, app, monkeypatch):
        import requests

        def refused():
            raise requests.ConnectionError('ml')

        responses = [refused, lambda: FakeResponse(503, {'error': 'Модель ещё загружается'}),
                     lambda: FakeResponse(500, None), lambda: FakeResponse(200, {'assessment': {'verdict': 'x'}})]
        path, people, _ = self.drawn(client, app, monkeypatch, responses)
        for _ in responses:
            response = people[0].post(path, json={'kind': 'description', 'value': 'настольная игра'})
            assert response.status_code == 503
            assert response.get_json()['code'] == 'ml_unavailable'
