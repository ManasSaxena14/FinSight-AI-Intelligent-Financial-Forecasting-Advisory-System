"""
FinSight AI -- Rule-based parsers for smart input
=================================================
Turn free text, bank/UPI SMS, and CSV/PDF statements into proposed
transactions. These run without any LLM; the LLM path (app/ai/extract.py)
is tried first for free text and falls back to these.

Every proposal is a dict: {date, type, category, amount, merchant, note,
confidence, raw}. Nothing is saved until the user confirms.
"""

from __future__ import annotations

import csv
import io
import re
from datetime import date, datetime, timedelta

from app.ai.categorize import categorize, looks_like_income
from app.ml.common import today as today_ist

MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], start=1)}

# Whole month names or their abbreviations only: "Decathlon" and "market" are not months.
MONTH_WORD = (r"(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|"
              r"sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b")
DATE_TEXT = re.compile(
    rf"\b\d{{4}}-\d{{1,2}}-\d{{1,2}}\b|\b\d{{1,2}}[/\-.]\d{{1,2}}[/\-.]\d{{2,4}}\b|"
    rf"\b\d{{1,2}}(?:st|nd|rd|th)?[\s\-]*{MONTH_WORD}\.?(?:[\s\-,]*\d{{4}}\b)?|"
    rf"\b{MONTH_WORD}\.?\s*\d{{1,2}}(?:st|nd|rd|th)?\b",
    re.I,
)
# Commas inside a number ("15,000", "1,50,000") are separators, not a list of entries.
THOUSANDS = re.compile(r"(?<=\d),(?=\d{2,3}(?!\d))")

AMOUNT_RE = re.compile(
    r"(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(k|lakh|lac|l)?\b|\b([\d,]+(?:\.\d{1,2})?)\s*(k|lakh|lac|rupees|rs)?\b",
    re.I,
)


def _to_amount(number: str, unit: str | None) -> float | None:
    try:
        value = float(number.replace(",", ""))
    except ValueError:
        return None
    unit = (unit or "").lower()
    if unit == "k":
        value *= 1_000
    elif unit in ("lakh", "lac", "l"):
        value *= 100_000
    return value if 0 < value < 1e9 else None


def parse_date(text: str, today: date | None = None) -> date | None:
    today = today or today_ist()
    t = (text or "").lower()
    if "day before yesterday" in t:
        return today - timedelta(days=2)
    if "yesterday" in t or "kal" in t.split():
        return today - timedelta(days=1)
    if "today" in t or "aaj" in t.split():
        return today
    for pattern in (r"\b(\d{4})-(\d{1,2})-(\d{1,2})\b",):
        m = re.search(pattern, t)
        if m:
            try:
                return date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
            except ValueError:
                pass
    m = re.search(r"\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b", t)
    if m:
        d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        y = y + 2000 if y < 100 else y
        try:
            return date(y, mo, d)
        except ValueError:
            pass
    # "5 Oct", "5th October 2026", "Oct 5"
    m = re.search(rf"\b(\d{{1,2}})(?:st|nd|rd|th)?[\s\-]*({MONTH_WORD})\.?(?:[\s\-,]*(\d{{4}}|\d{{2}})\b)?", t)
    if m:
        day, month, year_txt = int(m.group(1)), MONTHS[m.group(2)[:3]], m.group(3)
    else:
        m = re.search(rf"\b({MONTH_WORD})\.?\s*(\d{{1,2}})(?:st|nd|rd|th)?\b", t)
        if not m:
            return None
        day, month, year_txt = int(m.group(2)), MONTHS[m.group(1)[:3]], None
    year = int(year_txt) if year_txt else today.year
    year = year + 2000 if year < 100 else year
    try:
        parsed = date(year, month, day)
    except ValueError:
        return None
    # No year given and the date is in the future -> it was last year.
    if not year_txt and parsed > today:
        parsed = parsed.replace(year=year - 1)
    return parsed


def _merchant_from_phrase(phrase: str) -> str | None:
    m = re.search(r"\b(?:on|at|to|for|from|in|via|par|pe)\s+([a-z][\w&' .\-]{1,40})", phrase, re.I)
    candidate = m.group(1) if m else re.sub(AMOUNT_RE, " ", phrase)
    candidate = re.sub(r"\b(today|yesterday|spent|paid|bought|got|for|on|at|the|a|an|rs|inr|rupees|kharcha|kiya|diye|"
                       r"me|mein|pe|par|ko|and|aur|received|salary|credited|of|with|using|via|upi)\b", " ", candidate, flags=re.I)
    candidate = re.sub(rf"\b(?:\d{{1,2}}(?:st|nd|rd|th)?\b|{MONTH_WORD})", " ", candidate, flags=re.I)
    candidate = " ".join(candidate.split()).strip(" .,-")
    return candidate.title()[:40] or None


def _pick_amount(phrase: str) -> float | None:
    """An amount marked with ₹, Rs, k or lakh wins; otherwise the largest number ("2 shirts for 1500")."""
    found = []
    for m in AMOUNT_RE.finditer(phrase):
        value = _to_amount(m.group(1) or m.group(3), m.group(2) or m.group(4))
        if value is not None:
            found.append((bool(m.group(1) or m.group(4)), value))
    return max(found)[1] if found else None


def parse_free_text(text: str, today: date | None = None, history: dict | None = None) -> list[dict]:
    """'450 on Swiggy and 1.2k Uber yesterday, got salary 72000' -> proposals."""
    today = today or today_ist()
    text = THOUSANDS.sub("", text)
    shared_date = parse_date(text, today) or today
    parts = re.split(r",|;|\n|\band\b|\baur\b|\bplus\b|&", text, flags=re.I)
    proposals = []
    for part in parts:
        part = part.strip()
        if not part:
            continue
        words = DATE_TEXT.sub(" ", part)  # a date's digits are never the amount
        amount = _pick_amount(words)
        if amount is None:
            continue
        merchant = _merchant_from_phrase(words)
        income = looks_like_income(part)
        cat = categorize(merchant, part, history)
        proposals.append({
            "date": (parse_date(part, today) or shared_date).isoformat(),
            "type": "income" if income else "expense",
            "category": "Income" if income else (cat["category"] or "Shopping"),
            "amount": round(amount, 2),
            "merchant": merchant,
            "note": None,
            "confidence": 0.75 if income else max(0.4, cat["confidence"] - 0.1),
            "raw": part,
        })
    return proposals


# ── SMS ────────────────────────────────────────────────────────────────────

SMS_DEBIT = re.compile(r"\b(debited|spent|paid|sent|withdrawn|purchase|dr\.?)\b", re.I)
SMS_CREDIT = re.compile(r"\b(credited|received|deposited|cr\.?|refund)\b", re.I)
SMS_MERCHANT_CUE = re.compile(r"\bto\b|\bat\b|\bVPA\b|\binfo:?|\bby\b|\bfrom\b|\bmerchant\b|;", re.I)
SMS_MERCHANT_NAME = re.compile(
    r"\s*(?:VPA\s+)?([A-Za-z0-9@._\- &]{3,40}?)(?=\s+(?:on|via|ref|upi|avl|bal|to|is|\.|\(|$)|[.;]|$)", re.I)
SMS_NOT_A_MERCHANT = re.compile(r"a/c|\bac\b|acct|account|xx\d|x\d{3}|\*\d|card|\brs\b|\binr\b", re.I)
SMS_AMOUNT = re.compile(r"(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d{1,2})?)", re.I)
SMS_BALANCE_CUE = re.compile(r"\b(?:bal|balance|lmt|limit)\b[^\d₹]{0,8}$", re.I)


def _sms_merchant(msg: str) -> str | None:
    # Try after every cue, so a rejected account number doesn't hide the name that follows it.
    for cue in SMS_MERCHANT_CUE.finditer(msg):
        m = SMS_MERCHANT_NAME.match(msg, cue.end())
        if not m or SMS_NOT_A_MERCHANT.search(m.group(1)):
            continue
        name = m.group(1).strip().split("@")[0].replace(".", " ").strip().title()[:40]
        if name:
            return name
    return None


def parse_sms(text: str, today: date | None = None, history: dict | None = None) -> list[dict]:
    """One proposal per SMS (messages separated by blank lines or one per line)."""
    today = today or today_ist()
    messages = [m.strip() for m in re.split(r"\n\s*\n|\n(?=\S)", text) if m.strip()]
    out = []
    for msg in messages:
        if re.search(r"\b(otp|one time password)\b", msg, re.I):
            continue
        # The first amount that isn't the account balance or card limit.
        amt = next((m for m in SMS_AMOUNT.finditer(msg) if not SMS_BALANCE_CUE.search(msg[:m.start()])), None)
        if not amt:
            continue
        amount = _to_amount(amt.group(1), None)
        if amount is None:
            continue
        # Whichever comes first says what happened to this account ("debited ... merchant credited").
        credit, debit = SMS_CREDIT.search(msg), SMS_DEBIT.search(msg)
        is_credit = bool(credit) and (not debit or credit.start() < debit.start())
        merchant = _sms_merchant(msg)
        cat = categorize(merchant, msg, history)
        out.append({
            "date": (parse_date(msg, today) or today).isoformat(),
            "type": "income" if is_credit else "expense",
            "category": "Income" if is_credit else (cat["category"] or "Shopping"),
            "amount": round(amount, 2),
            "merchant": merchant,
            "note": None,
            "confidence": 0.7 if cat["category"] or is_credit else 0.4,
            "raw": msg[:200],
        })
    return out


# ── CSV / PDF statements ───────────────────────────────────────────────────

def _find(headers: list[str], *names: str, skip: str | None = None) -> int | None:
    """First header holding one of `names` as a word, trying names in order ("cr" is not in "description")."""
    for name in names:
        pattern = re.compile(rf"(?<![a-z]){re.escape(name)}s?(?![a-z])")
        for i, h in enumerate(headers):
            if pattern.search(h) and not (skip and re.search(skip, h)):
                return i
    return None


def _parse_any_date(value: str) -> date | None:
    value = (value or "").strip()
    for fmt in ("%d/%m/%Y", "%d-%m-%Y", "%Y-%m-%d", "%d/%m/%y", "%d-%m-%y", "%d %b %Y", "%d-%b-%Y", "%d-%b-%y",
                "%d %b %y", "%b %d, %Y", "%d.%m.%Y"):
        try:
            return datetime.strptime(value, fmt).date()
        except ValueError:
            continue
    return parse_date(value)


def _money(value: str) -> float:
    cleaned = re.sub(r"[^\d.\-]", "", value or "")
    try:
        return abs(float(cleaned)) if cleaned not in ("", "-", ".") else 0.0
    except ValueError:
        return 0.0


def parse_csv_statement(content: str, history: dict | None = None) -> list[dict]:
    rows = list(csv.reader(io.StringIO(content)))
    header_idx = next((i for i, r in enumerate(rows[:30])
                       if any("date" in c.lower() for c in r) and len(r) >= 3), None)
    if header_idx is None:
        return []
    headers = [h.strip().lower() for h in rows[header_idx]]
    i_date = _find(headers, "txn date", "transaction date", "value date", "date")
    i_desc = _find(headers, "narration", "description", "particulars", "remarks", "details", "merchant")
    not_money = r"\b(?:card|no|number|ref|type)\b|dr\s*/\s*cr|cr\s*/\s*dr|balance"
    i_debit = _find(headers, "withdrawal", "debit", "dr", skip=not_money)
    i_credit = _find(headers, "deposit", "credit", "cr", skip=not_money)
    i_amount = _find(headers, "amount", "amt", skip="balance")
    i_type = _find(headers, "type", "dr/cr", "cr/dr")
    out = []
    for row in rows[header_idx + 1:]:
        if i_date is None or len(row) <= i_date:
            continue
        d = _parse_any_date(row[i_date])
        if not d:
            continue
        desc = row[i_desc].strip() if i_desc is not None and i_desc < len(row) else ""
        debit = _money(row[i_debit]) if i_debit is not None and i_debit < len(row) else 0.0
        credit = _money(row[i_credit]) if i_credit is not None and i_credit < len(row) and i_credit != i_debit else 0.0
        if not debit and not credit and i_amount is not None and i_amount < len(row):
            amount = _money(row[i_amount])
            kind = (row[i_type] if i_type is not None and i_type < len(row) else "").lower()
            cell = row[i_amount].strip().lower()
            if "cr" in kind or "credit" in kind or cell.startswith("+") or cell.endswith("cr"):
                credit = amount
            else:
                debit = amount
        if not debit and not credit:
            continue
        merchant = _clean_narration(desc)
        is_credit = credit > 0 and not debit
        cat = categorize(merchant, desc, history)
        out.append({
            "date": d.isoformat(),
            "type": "income" if is_credit else "expense",
            "category": "Income" if is_credit else (cat["category"] or "Shopping"),
            "amount": round(credit if is_credit else debit, 2),
            "merchant": merchant,
            "note": None,
            "confidence": 0.85 if cat["category"] or is_credit else 0.45,
            "raw": desc[:200],
        })
    return out


CHANNEL_WORDS = {"to transfer", "by transfer", "transfer", "upi", "dr", "cr", "neft", "imps", "rtgs", "p2m", "p2a"}


def _clean_narration(desc: str) -> str | None:
    text = re.sub(r"^(upi|neft|imps|rtgs|pos|ach|nach|ecs|atm)[/\- ]+", "", desc.strip(), flags=re.I)
    # Bank-transfer narrations also use hyphens as separators; other names keep theirs.
    separators = r"[/|\-]" if re.search(r"\b(?:upi|neft|imps|rtgs)\b", desc, re.I) else r"[/|]"
    parts = [p for p in re.split(separators, text)
             if p.strip() and not re.fullmatch(r"(?=.*\d)[\dA-Z]{6,}|\d+", p.strip())
             and p.strip().lower() not in CHANNEL_WORDS]
    name = parts[0] if parts else text
    name = name.split("@")[0]
    name = re.sub(r"\b\d{4,}\b", " ", name)
    name = " ".join(name.split()).strip(" -.")
    return name.title()[:40] or None


STATEMENT_LINE = re.compile(
    r"^(?P<date>\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{1,2}[\s\-][A-Za-z]{3}[\s\-]\d{2,4})\s+(?P<desc>.+?)\s+"
    r"(?P<amount>[\d,]+\.\d{2})\s*(?P<kind>cr|dr)?\b",
    re.I,
)


def parse_pdf_text(text: str, history: dict | None = None) -> list[dict]:
    out = []
    for line in text.splitlines():
        m = STATEMENT_LINE.search(line.strip())
        if not m:
            continue
        d = _parse_any_date(m.group("date"))
        amount = _money(m.group("amount"))
        if not d or not amount:
            continue
        desc = m.group("desc")
        kind = (m.group("kind") or "").lower()
        is_credit = kind == "cr" or (not kind and looks_like_income(desc))
        merchant = _clean_narration(desc)
        cat = categorize(merchant, desc, history)
        out.append({
            "date": d.isoformat(), "type": "income" if is_credit else "expense",
            "category": "Income" if is_credit else (cat["category"] or "Shopping"),
            "amount": round(amount, 2), "merchant": merchant, "note": None,
            "confidence": 0.6 if cat["category"] or is_credit else 0.35, "raw": line.strip()[:200],
        })
    return out


def dedupe_key(tx: dict) -> str:
    merchant = re.sub(r"[^a-z]", "", (tx.get("merchant") or "").lower())[:12]
    return f"{tx['date']}|{tx['type']}|{round(float(tx['amount']))}|{merchant}"
