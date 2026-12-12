"""Account suspension: what it stops and, just as importantly, what it must not.

Suspension exists to stop an ambassador sending new business, not to withhold
money. These tests pin both halves: new referrals and the public link are
refused, while the wallet, the transaction history and payout requests keep
working exactly as before.
"""
import pytest
from decimal import Decimal
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from app.core.database import Base, get_db
from app.main import app

SQLALCHEMY_DATABASE_URL = "sqlite:///./test.db"
engine = create_engine(SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False})
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def override_get_db():
    try:
        db = TestingSessionLocal()
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db
Base.metadata.create_all(bind=engine)
client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    try:
        import app.main as _m
        _m._RL_BUCKETS.clear()
    except Exception:
        pass


@pytest.fixture(autouse=True)
def _no_network(monkeypatch):
    """No outbound email or CRM calls from these tests."""
    monkeypatch.setattr("app.core.mail._send_email", lambda *a, **k: True, raising=False)
    monkeypatch.setattr("app.integrations.crm_client.push_lead_to_crm",
                        lambda *a, **k: None, raising=False)


def _register(email, full_name, password):
    from datetime import datetime, timedelta
    from uuid import uuid4
    from app.models import OTPVerification
    token = str(uuid4())
    with TestingSessionLocal() as db:
        db.add(OTPVerification(email=email, full_name=full_name, otp_code="123456",
                               purpose="registration", is_verified=True,
                               verification_token=token,
                               expires_at=datetime.utcnow() + timedelta(minutes=10)))
        db.commit()
    return client.post("/auth/register", json={
        "email": email, "full_name": full_name, "password": password,
        "verification_token": token,
    })


def _hdr(email, password):
    tok = client.post("/auth/login", json={"email": email, "password": password}).json()["access_token"]
    return {"Authorization": f"Bearer {tok}"}


def _setup():
    """First registered user becomes admin; the second is the ambassador."""
    _register("admin_susp@bheuni.ac.uk", "Admin Susp", "strongpassword123")
    amb = _register("amb_susp@bheuni.ac.uk", "Amb Susp", "strongpassword123").json()
    return (
        _hdr("admin_susp@bheuni.ac.uk", "strongpassword123"),
        _hdr("amb_susp@bheuni.ac.uk", "strongpassword123"),
        amb["id"],
        amb["referral_code"],
    )


MESSAGE = "Your account is paused while we speak with you. Email ask@bheuni.io."
REASON = "Internal note that must never reach the ambassador."


def _suspend(admin_hdr, amb_id, message=MESSAGE, reason=REASON):
    return client.put(f"/admin/ambassadors/{amb_id}/suspension", headers=admin_hdr,
                      json={"suspended": True, "message": message, "reason": reason})


def test_suspension_blocks_new_referrals_and_the_public_link():
    admin_hdr, amb_hdr, amb_id, code = _setup()

    # The link and the referral form work while active.
    assert client.get(f"/public/referral/{code}").status_code == 200
    ok = client.post("/ambassador/referrals", headers=amb_hdr, json={
        "lead_name": "Before Suspension", "lead_email": "before@example.com",
        "lead_phone": "07000000001", "education_interest": "Business",
        "referrer_consent": True,
    })
    assert ok.status_code == 201

    assert _suspend(admin_hdr, amb_id).status_code == 200

    # New referrals are refused, with the admin's message as the reason.
    blocked = client.post("/ambassador/referrals", headers=amb_hdr, json={
        "lead_name": "After Suspension", "lead_email": "after@example.com",
        "lead_phone": "07000000002", "education_interest": "Business",
        "referrer_consent": True,
    })
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == MESSAGE

    # The public link resolves exactly like an unknown code: a plain 404, with
    # no hint that the account exists and no sight of the admin's message.
    resolved = client.get(f"/public/referral/{code}")
    assert resolved.status_code == 404
    assert MESSAGE not in resolved.text
    assert REASON not in resolved.text

    captured = client.post(f"/public/referral/{code}/capture", json={
        "lead_name": "Public Lead", "lead_email": "public@example.com",
        "lead_phone": "07000000003", "course_interested": "Business",
        "lead_consent": True,
    })
    assert captured.status_code == 404
    assert REASON not in captured.text


def test_suspension_never_touches_the_money():
    admin_hdr, amb_hdr, amb_id, _code = _setup()

    # Give the ambassador a balance, then suspend.
    from app.models import User
    with TestingSessionLocal() as db:
        u = db.query(User).filter(User.id == amb_id).first()
        u.wallet_balance = Decimal("100.00")
        u.total_earned = Decimal("100.00")
        db.commit()
    assert _suspend(admin_hdr, amb_id).status_code == 200

    # The wallet is still readable and still worth what it was worth.
    me = client.get("/auth/me", headers=amb_hdr).json()
    assert me["suspended"] is True
    assert Decimal(str(me["wallet_balance"])) == Decimal("100.00")
    assert client.get("/ambassador/transactions", headers=amb_hdr).status_code == 200
    assert client.get("/ambassador/payouts", headers=amb_hdr).status_code == 200

    # And a payout can still be requested. This is the whole point: suspension
    # stops new business, it is never a way to withhold money already earned.
    payout = client.post("/ambassador/payouts", headers=amb_hdr, json={
        "amount": 20, "payment_method": "gift_card",
        "gift_card_email": "amb_susp@bheuni.ac.uk",
    })
    assert payout.status_code == 201, payout.text


def test_internal_reason_is_never_exposed_to_the_ambassador():
    admin_hdr, amb_hdr, amb_id, _code = _setup()
    assert _suspend(admin_hdr, amb_id).status_code == 200

    me = client.get("/auth/me", headers=amb_hdr)
    assert me.json()["suspension_message"] == MESSAGE
    assert REASON not in me.text

    # The admin table, which is admin-only, does carry the internal reason.
    row = next(r for r in client.get("/admin/ambassadors", headers=admin_hdr).json()
               if r["id"] == amb_id)
    assert row["suspended"] is True
    assert row["suspension_reason"] == REASON


def test_blank_message_falls_back_to_the_standard_wording():
    admin_hdr, amb_hdr, amb_id, _code = _setup()
    from app.crud import DEFAULT_SUSPENSION_MESSAGE

    assert client.put(f"/admin/ambassadors/{amb_id}/suspension", headers=admin_hdr,
                      json={"suspended": True, "message": "   "}).status_code == 200
    assert client.get("/auth/me", headers=amb_hdr).json()["suspension_message"] == DEFAULT_SUSPENSION_MESSAGE


def test_reactivation_restores_everything_and_clears_the_message():
    admin_hdr, amb_hdr, amb_id, code = _setup()
    assert _suspend(admin_hdr, amb_id).status_code == 200

    back = client.put(f"/admin/ambassadors/{amb_id}/suspension", headers=admin_hdr,
                      json={"suspended": False})
    assert back.status_code == 200

    me = client.get("/auth/me", headers=amb_hdr).json()
    assert me["suspended"] is False
    assert me["suspension_message"] is None

    assert client.get(f"/public/referral/{code}").status_code == 200
    again = client.post("/ambassador/referrals", headers=amb_hdr, json={
        "lead_name": "After Reactivation", "lead_email": "again@example.com",
        "lead_phone": "07000000004", "education_interest": "Business",
        "referrer_consent": True,
    })
    assert again.status_code == 201

    # Reactivating wipes the internal note too, so a later suspension can never
    # inherit stale wording from an unrelated incident.
    row = next(r for r in client.get("/admin/ambassadors", headers=admin_hdr).json()
               if r["id"] == amb_id)
    assert row["suspension_reason"] is None


def test_only_an_admin_can_suspend():
    _admin_hdr, amb_hdr, amb_id, _code = _setup()
    denied = client.put(f"/admin/ambassadors/{amb_id}/suspension", headers=amb_hdr,
                        json={"suspended": True, "message": MESSAGE})
    assert denied.status_code == 403
    assert client.get("/auth/me", headers=amb_hdr).json()["suspended"] is False


def test_every_change_is_written_to_the_audit_log():
    admin_hdr, _amb_hdr, amb_id, _code = _setup()
    assert _suspend(admin_hdr, amb_id).status_code == 200
    assert client.put(f"/admin/ambassadors/{amb_id}/suspension", headers=admin_hdr,
                      json={"suspended": False}).status_code == 200

    from app.models import AuditLog
    with TestingSessionLocal() as db:
        actions = [a.action for a in db.query(AuditLog)
                   .filter(AuditLog.target_id == amb_id)
                   .order_by(AuditLog.created_at).all()]
    assert "suspend_ambassador" in actions
    assert "reactivate_ambassador" in actions
