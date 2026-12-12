from datetime import datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import main, models
from app.core import mail
from app.core.database import Base, get_db


@pytest.fixture
def auth_env(monkeypatch):
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    sessions = sessionmaker(bind=engine)
    def database():
        with sessions() as db:
            yield db
    previous = dict(main.app.dependency_overrides)
    main.app.dependency_overrides[get_db] = database
    main._RL_BUCKETS.clear()
    sent = []
    def send(to, name, code, *, purpose):
        sent.append((to, code, purpose))
        return True
    monkeypatch.setattr(mail, "send_otp_email", send)
    monkeypatch.setattr(mail, "_send_email", lambda *args, **kwargs: True)
    # Account creation must not contact external marketing services in tests.
    from app import crud
    monkeypatch.setattr(crud, "_welcome_ambassador", lambda user: None)
    with TestClient(main.app) as client:
        yield client, sessions, sent
    main.app.dependency_overrides.clear()
    main.app.dependency_overrides.update(previous)
    engine.dispose()


def profile(email="verified@example.com"):
    return dict(email=email, first_name="Verified", last_name="User", phone="07123456789",
                password="StrongPassword123", policy_accepted=True,
                counsellor_id="counsellor-1", counsellor_name="Test Counsellor")


def start(client, email="verified@example.com"):
    return client.post("/auth/register/initiate", json={"email": email, "full_name": "Verified User"})


def test_registration_requires_code_and_preserves_profile(auth_env):
    client, sessions, sent = auth_env
    data = profile()
    assert client.post("/auth/register/simple", json=data).status_code == 400
    assert client.post("/auth/register", json={"email": data['email'], "full_name": "User", "password": data['password']}).status_code == 400
    assert start(client).status_code == 200
    with sessions() as db:
        assert db.query(models.User).count() == 0
    assert sent[-1][2] == 'registration'
    response = client.post('/auth/register/verify', json={'email': data['email'], 'otp': sent[-1][1]})
    assert response.status_code == 200
    data['verification_token'] = response.json()['verification_token']
    assert client.post('/auth/register/simple', json={**data, 'email': 'other@example.com'}).status_code == 400
    response = client.post('/auth/register/simple', json=data)
    assert response.status_code == 201
    assert client.post('/auth/register/simple', json=data).status_code == 400
    with sessions() as db:
        user = db.query(models.User).one()
        assert user.phone == data['phone']
        assert user.counsellor_id == data['counsellor_id']
        assert user.policy_accepted_at is not None
        assert db.query(models.OTPVerification).count() == 0


def test_failed_delivery_does_not_claim_sent_or_create_code(auth_env, monkeypatch):
    client, sessions, _ = auth_env
    monkeypatch.setattr(mail, 'send_otp_email', lambda *a, **k: False)
    assert start(client).status_code == 503
    with sessions() as db:
        assert db.query(models.OTPVerification).count() == 0
        assert db.query(models.User).count() == 0


def test_resend_invalidates_previous_code_and_limits_attempts(auth_env):
    client, sessions, sent = auth_env
    assert start(client).status_code == 200
    assert start(client).status_code == 429
    with sessions() as db:
        entry = db.query(models.OTPVerification).one()
        entry.created_at = datetime.utcnow() - timedelta(minutes=2)
        entry.otp_code = 'old-code'
        db.commit()
    assert start(client).status_code == 200
    code = sent[-1][1]
    wrong = '000000' if code != '000000' else '999999'
    with sessions() as db:
        assert db.query(models.OTPVerification).count() == 1
    for _ in range(5):
        assert client.post('/auth/register/verify', json={'email': sent[-1][0], 'otp': wrong}).status_code == 400
    assert client.post('/auth/register/verify', json={'email': sent[-1][0], 'otp': code}).status_code == 400


def test_expired_code_and_proof_rejected(auth_env):
    client, sessions, sent = auth_env
    start(client)
    with sessions() as db:
        entry = db.query(models.OTPVerification).one()
        entry.expires_at = datetime.utcnow() - timedelta(seconds=1)
        db.commit()
    assert client.post('/auth/register/verify', json={'email': sent[-1][0], 'otp': sent[-1][1]}).status_code == 400
    with sessions() as db:
        entry = db.query(models.OTPVerification).one()
        entry.is_verified = True
        entry.verification_token = 'expired-proof'
        db.commit()
    assert client.post('/auth/register/simple', json={**profile(), 'verification_token': 'expired-proof'}).status_code == 400
    assert client.post('/auth/register/complete', json={'email': sent[-1][0], 'password': 'StrongPassword123', 'verification_token': 'expired-proof'}).status_code == 400


def test_reset_code_is_separate_single_use_and_revokes_old_session(auth_env):
    client, sessions, sent = auth_env
    start(client)
    data = profile()
    code = sent[-1][1]
    # A signup code cannot reset a password.
    assert client.post('/auth/reset-password', json={'email': data['email'], 'otp': code, 'password': 'NewPassword123'}).status_code == 400
    data['verification_token'] = client.post('/auth/register/verify', json={'email': data['email'], 'otp': code}).json()['verification_token']
    old_token = client.post('/auth/register/simple', json=data).json()['access_token']
    assert client.post('/auth/forgot-password', json={'email': data['email']}).status_code == 200
    assert sent[-1][2] == 'password_reset'
    reset = {'email': data['email'], 'otp': sent[-1][1], 'password': 'NewPassword123'}
    assert client.post('/auth/register/verify', json={'email': data['email'], 'otp': sent[-1][1]}).status_code == 400
    assert client.post('/auth/reset-password', json=reset).status_code == 200
    assert client.post('/auth/reset-password', json=reset).status_code == 400
    assert client.get('/auth/me', headers={'Authorization': 'Bearer '+old_token}).status_code == 401
    assert client.post('/auth/login', json={'email': data['email'], 'password': 'NewPassword123'}).status_code == 200


def test_auth_email_sender_and_content(monkeypatch, capsys):
    deliveries = []
    monkeypatch.setattr(mail, '_send_email', lambda *a, **k: deliveries.append((a,k)) or True)
    for purpose in ['registration', 'password_reset']:
        assert mail.send_otp_email('test@example.com', '<User>', '123456', purpose=purpose)
        args, kwargs = deliveries[-1]
        assert kwargs['from_address'] == 'no-reply@bheuni.io'
        assert '123456' not in args[1]
        assert '123456' in args[2]
        assert '&lt;User&gt;' in args[3]
    assert '123456' not in capsys.readouterr().out


def test_otp_migration_invalidates_legacy_codes(monkeypatch):
    engine = create_engine('sqlite://')
    with engine.begin() as connection:
        connection.execute(text('CREATE TABLE otp_verifications (id TEXT PRIMARY KEY)'))
        connection.execute(text("INSERT INTO otp_verifications VALUES ('old')"))
    monkeypatch.setattr(main, 'engine', engine)
    main._ensure_otp_columns()
    main._ensure_otp_columns()
    with engine.connect() as connection:
        row = connection.execute(text('SELECT purpose, attempts FROM otp_verifications')).one()
        assert row == ('legacy', 0)


def test_mailersend_auth_sender_overrides_general_sender(monkeypatch):
    import json
    requests = []
    class Response:
        status = 202
        def __enter__(self):
            return self
        def __exit__(self, *args):
            pass
    def deliver(request, **kwargs):
        requests.append(json.loads(request.data))
        return Response()
    monkeypatch.setattr(mail.urllib.request, 'urlopen', deliver)
    monkeypatch.setattr(mail.settings, 'MAILERSEND_API_TOKEN', 'test-token')
    monkeypatch.setattr(mail.settings, 'MAILERSEND_FROM_ADDRESS', 'other@example.com')
    assert mail.send_otp_email('test@example.com', 'Test', '123456')
    assert requests[0]['from']['email'] == 'no-reply@bheuni.io'


def test_failed_reset_delivery_does_not_claim_success(auth_env, monkeypatch):
    client, sessions, sent = auth_env
    start(client)
    data = profile()
    data['verification_token'] = client.post('/auth/register/verify', json={'email': data['email'], 'otp': sent[-1][1]}).json()['verification_token']
    client.post('/auth/register/simple', json=data)
    monkeypatch.setattr(mail, 'send_otp_email', lambda *a, **k: False)
    assert client.post('/auth/forgot-password', json={'email': data['email']}).status_code == 503
    with sessions() as db:
        assert db.query(models.OTPVerification).filter_by(purpose='password_reset').count() == 0
