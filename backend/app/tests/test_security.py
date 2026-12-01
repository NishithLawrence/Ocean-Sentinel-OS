from datetime import UTC, datetime

import jwt
import pytest
from sqlalchemy import func, select

from .conftest import LOCAL_ORIGIN, PASSWORD, PRODUCTION_ORIGIN

LOGIN = '/api/v1/auth/login'
PROFILE = '/api/v1/users/me'


def test_login_returns_expiring_token_and_rejects_wrong_password(client):
    from app.auth.jwt import decode_access_token

    payload = {'email': 'fixture1@example.com', 'password': PASSWORD}
    response = client.post(LOGIN, json=payload)
    assert response.status_code == 200
    data = response.json()
    assert decode_access_token(data['access_token'])['exp'] > datetime.now(UTC).timestamp()
    assert 'password_hash' not in data['user'] and 'password' not in data['user']
    assert client.post(LOGIN, json=payload | {'password': 'Incorrect fixture password'}).status_code == 401


@pytest.mark.parametrize('kind', ['missing', 'invalid', 'expired'])
def test_protected_endpoint_rejects_unauthorized_requests(client, kind):
    from app.config import get_settings

    token = 'invalid'
    if kind == 'expired':
        settings = get_settings()
        token = jwt.encode({'user_id': 1, 'exp': 1}, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    headers = {} if kind == 'missing' else {'Authorization': f'Bearer {token}'}
    assert client.get(PROFILE, headers=headers).status_code == 401


def test_registration_hashes_password_and_cannot_assign_admin(client, db_session, caplog):
    from app.auth.passwords import verify_password
    from app.models.user import User

    email = 'registration-fixture@example.com'
    response = client.post('/api/v1/auth/register', json={
        'employee_id': 'REGISTER-FIXTURE', 'full_name': 'Test Registration', 'email': email,
        'password': PASSWORD, 'organization': 'Tests', 'role': 'Admin',
    })
    assert response.status_code == 201
    assert response.json()['role'] == 'Marine Conservation Officer'
    assert 'password_hash' not in response.json()
    with db_session() as db:
        stored = db.scalar(select(User).where(User.email == email)).password_hash
    assert stored.startswith('$2b$') and stored != PASSWORD
    assert verify_password(PASSWORD, stored) and not verify_password('wrong', stored)
    clear_login = client.post(LOGIN, json={'email': email, 'password': PASSWORD})
    assert clear_login.status_code == 200
    assert PASSWORD not in caplog.text and clear_login.json()['access_token'] not in caplog.text


def test_admin_stubs_require_database_admin_role(client, auth):
    path = '/api/v1/admin/users'
    assert client.get(path).status_code == 401
    assert client.get(path, headers=auth(1, role='Admin')).status_code == 403
    assert client.get(path, headers=auth(3)).status_code == 501


@pytest.mark.parametrize('origin', [LOCAL_ORIGIN, PRODUCTION_ORIGIN])
def test_allowed_origins_authorize_requests(client, auth, origin):
    actual = client.get(PROFILE, headers=auth() | {'Origin': origin})
    assert actual.status_code == 200 and actual.headers['Access-Control-Allow-Origin'] == origin
    preflight = client.options('/api/v1/predict', headers={
        'Origin': origin, 'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Authorization, Content-Type',
    })
    assert preflight.status_code == 200 and preflight.headers['Access-Control-Allow-Origin'] == origin


@pytest.mark.parametrize('origin', ['https://unapproved.vercel.app', 'http://127.0.0.1:5173'])
def test_disallowed_origins_receive_no_cors_permission(client, origin):
    response = client.get('/health', headers={'Origin': origin})
    assert response.status_code == 200 and 'Access-Control-Allow-Origin' not in response.headers
    preflight = client.options(LOGIN, headers={'Origin': origin, 'Access-Control-Request-Method': 'POST'})
    assert preflight.status_code == 400 and 'Access-Control-Allow-Origin' not in preflight.headers


def test_login_allows_ten_then_limits_same_address(client):
    for index in range(10):
        password = PASSWORD if index == 0 else 'wrong'
        result = client.post(LOGIN, json={'email': 'fixture1@example.com', 'password': password})
        assert result.status_code == (200 if index == 0 else 401)
    payload = {'email': 'fixture1@example.com', 'password': PASSWORD}
    limited = client.post(LOGIN, json=payload, headers={'X-Forwarded-For': '198.51.100.20'})
    assert limited.status_code == 429 and set(limited.json()) == {'detail', 'hint'}
    assert client.post('/api/v1/auth/token', data={
        'username': payload['email'], 'password': payload['password'],
    }).status_code == 429


def test_login_limiter_starts_clean_per_test(client):
    response = client.post(LOGIN, json={'email': 'fixture1@example.com', 'password': PASSWORD})
    assert response.status_code == 200


def test_prediction_limit_is_twenty_per_authenticated_user(scan, db_session):
    from app.models.prediction import Prediction

    assert [scan().status_code for _ in range(20)] == [200] * 20
    limited = scan()
    assert limited.status_code == 429 and set(limited.json()) == {'detail', 'hint'}
    with db_session() as db:
        assert db.scalar(select(func.count()).select_from(Prediction)) == 20
    assert scan(user=2).status_code == 200


def test_prediction_limiter_starts_clean_per_test(scan):
    assert scan().status_code == 200
