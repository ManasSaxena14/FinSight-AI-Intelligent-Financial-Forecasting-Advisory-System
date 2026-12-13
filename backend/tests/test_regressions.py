"""Cases that were once read or handled wrongly."""

from datetime import date, datetime, timezone

import pytest

from app.ai.categorize import looks_like_income, rule_category
from app.ai.parsers import parse_csv_statement, parse_free_text, parse_sms
from app.ml import common
from app.services.auth import get_password_hash, verify_password
from app.services.guardrails import redact_pii

TODAY = date(2026, 11, 30)


@pytest.mark.parametrize("text,amount", [
    ("rent 15,000", 15000),
    ("1,50,000 income", 150000),
    ("bought 2 shirts for 1500", 1500),
    ("12/11/2026 chai 250", 250),
    ("Rs 40 for 2000 steps app", 40),
])
def test_amounts_are_read_whole(text, amount):
    rows = parse_free_text(text, TODAY)
    assert [r["amount"] for r in rows] == [amount]


def test_month_like_words_stay_in_the_merchant_name():
    row = parse_free_text("900 at Decathlon market", TODAY)[0]
    assert row["merchant"] == "Decathlon Market" and row["date"] == TODAY.isoformat()


@pytest.mark.parametrize("text", ["current account", "parental gift", "chocolate", "public library", "auto debit", "different"])
def test_keywords_do_not_match_inside_other_words(text):
    assert rule_category(text) is None


@pytest.mark.parametrize("text,category", [("groceries", "Food"), ("Dominos", "Food"), ("olacabs", "Travel"),
                                           ("electricity bill", "Bills"), ("UPI_SWIGGY", "Food")])
def test_keywords_still_match_real_merchants(text, category):
    assert rule_category(text) == category
    assert not looks_like_income("interested in a car")


@pytest.mark.parametrize("sms,amount,kind,merchant", [
    ("Rs.450.00 debited from a/c XX1234 on 05-11-26 to VPA swiggy@icici UPI Ref 1", 450, "expense", "Swiggy"),
    ("Your a/c XX11 is debited by Rs.300 and merchant ZOMATO is credited.", 300, "expense", "Zomato"),
    ("Sent Rs.120 from Kotak Bank AC X123 to uber@axis on 22-11-26.", 120, "expense", "Uber"),
    ("Avl Bal Rs 5000. Rs 40 debited for SMS charges", 40, "expense", None),
])
def test_bank_sms(sms, amount, kind, merchant):
    row = parse_sms(sms, TODAY)[0]
    assert (row["amount"], row["type"], row["merchant"]) == (amount, kind, merchant)


def test_csv_description_is_not_mistaken_for_a_credit_column():
    content = ("Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance\n"
               "1 Nov 2026,1 Nov 2026,TO TRANSFER-UPI/DR/123456/SWIGGY,,250.00,,100")
    row = parse_csv_statement(content)[0]
    assert (row["amount"], row["type"], row["merchant"]) == (250, "expense", "Swiggy")


def test_csv_card_number_column_is_not_money():
    row = parse_csv_statement("Date,Particulars,Credit Card No,Amount\n01/11/2026,Amazon,4111,999")[0]
    assert (row["amount"], row["type"]) == (999, "expense")


def test_card_redaction_keeps_the_following_space():
    assert redact_pii("card 4111 1111 1111 1111 ok") == "card [card number] ok"


def test_long_passwords_hash_and_verify():
    password = "p" * 100
    assert verify_password(password, get_password_hash(password))


def test_today_is_indian_time(monkeypatch):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):  # 20:00 UTC on the 30th is already 1 December in India
            return datetime(2026, 11, 30, 20, 0, tzinfo=timezone.utc).astimezone(tz)

    monkeypatch.setattr(common, "datetime", Clock)
    assert common.today() == date(2026, 12, 1)


def test_identical_rows_in_one_batch_are_both_saved(client):
    row = {"date": "2026-11-01", "type": "expense", "category": "Food", "amount": 20, "merchant": "Chai"}
    first = client.post("/api/transactions/batch", json={"transactions": [row, row], "source": "import"}).json()
    again = client.post("/api/transactions/batch", json={"transactions": [row], "source": "import"}).json()
    assert (first["added"], again["added"], again["skipped_duplicates"]) == (2, 0, 1)


def test_weekly_digest_is_rebuilt_after_new_entries(client):
    entry = {"date": common.today().isoformat(), "type": "expense", "category": "Food", "amount": 100}
    client.post("/api/transactions", json=entry)
    assert client.get("/api/ai/digest").json()["spent"] == 100
    client.post("/api/transactions", json=entry)
    assert client.get("/api/ai/digest").json()["spent"] == 200


def test_saved_proposal_stays_saved(client, fake_db):
    fake_db["conversations"].docs.append({
        "_id": "c1", "user_id": "user-1", "title": "t", "updated_at": datetime.now(timezone.utc),
        "messages": [{"id": "m1", "role": "assistant", "text": "", "cards": [{"type": "action", "action": "create_goal"}]}],
    })
    body = {"conversation_id": "c1", "message_id": "m1", "card_index": 0, "status": "saved"}
    assert client.post("/api/advisor/cards/status", json=body).status_code == 200
    assert client.get("/api/advisor/conversations/c1").json()["messages"][0]["cards"][0]["resolved"] == "saved"
    assert client.post("/api/advisor/cards/status", json={**body, "message_id": "nope"}).status_code == 404


def test_goal_name_cannot_be_blank(client):
    response = client.post("/api/premium/goals", json={"name": "   ", "target_amount": 100, "target_date": "2099-01-01"})
    assert response.status_code == 422


def _production(**overrides):
    from app.config import Settings

    base = dict(ENV="production", DEBUG=False, JWT_SECRET_KEY="k" * 40, GROQ_API_KEY="key",
                ALLOWED_ORIGINS=["https://app.example.com"])
    return Settings(_env_file=None, **{**base, **overrides})


def test_production_needs_the_frontend_origin():
    _production().validate_startup()
    with pytest.raises(RuntimeError, match="https://"):
        _production(ALLOWED_ORIGINS=["http://localhost:5173"]).validate_startup()


def test_default_origins_are_local_only():
    from app.config import Settings

    assert all(o.startswith("http://localhost") or o.startswith("http://127.0.0.1")
               for o in Settings(_env_file=None).ALLOWED_ORIGINS)


def test_health_answers_head_requests(client, monkeypatch):
    """Uptime monitors often send HEAD; it must not be refused with 405."""
    from app.main import DatabaseManager

    class Admin:
        async def command(self, name):
            return {"ok": 1}

    class Client:
        admin = Admin()

    monkeypatch.setattr(DatabaseManager, "db", object())
    monkeypatch.setattr(DatabaseManager, "client", Client())
    assert client.head("/api/health").status_code == 200
    assert client.get("/api/health").json() == {"status": "ok", "mongodb": "connected"}


def test_live_check_never_touches_the_database(client, monkeypatch):
    from app.db import DatabaseManager

    class Admin:
        async def command(self, name):
            raise AssertionError("the liveness check must not reach MongoDB")

    class Client:
        admin = Admin()

    monkeypatch.setattr(DatabaseManager, "client", Client())
    assert client.head("/api/live").status_code == 200
    assert client.get("/api/live").json() == {"status": "ok"}
