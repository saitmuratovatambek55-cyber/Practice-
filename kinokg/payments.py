"""Төлөм катмары: демо-шлюз + Elcart / O!Bank (MBank) интеграциясына даяр структура.

Реалдуу шлюзгө өтүү үчүн .envке ELCART_MERCHANT_ID, ELCART_SECRET, ELCART_BASE_URL
жана OBANK_MERCHANT_ID, OBANK_SECRET коюңуз. Алар жок болсо, демо-режим иштейт
(төлөм толук кандуу «симуляция» болуп, билеттер чыгарылат) — ошондуктан
долбоорду интернеттеги чыныгы акчасыз эле толук сынап көрүүгө болот.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import time

from .security import sign, unsign

CURRENCY = "KGS"


class PaymentError(Exception):
    def __init__(self, message: str, code: int = 400):
        super().__init__(message)
        self.message = message
        self.code = code


def elcart_configured() -> bool:
    return bool(os.environ.get("ELCART_MERCHANT_ID") and os.environ.get("ELCART_SECRET"))


def obank_configured() -> bool:
    return bool(os.environ.get("OBANK_MERCHANT_ID") and os.environ.get("OBANK_SECRET"))


def luhn_ok(number: str) -> bool:
    digits = [int(c) for c in re.sub(r"\D", "", number)]
    if not 13 <= len(digits) <= 19:
        return False
    checksum, parity = 0, len(digits) % 2
    for i, d in enumerate(digits):
        if i % 2 == parity:
            d *= 2
            if d > 9:
                d -= 9
        checksum += d
    return checksum % 10 == 0


def validate_card(card: dict) -> None:
    number = re.sub(r"\s|-", "", str(card.get("number", "")))
    if not luhn_ok(number):
        raise PaymentError("Картанын номери туура эмес. Демо карта: 4242 4242 4242 4242")
    month, year = str(card.get("expiry", "")).split("/") if "/" in str(card.get("expiry", "")) else ("", "")
    try:
        m, y = int(month), int(year)
        if y < 100:
            y += 2000
        now = time.localtime()
        if not 1 <= m <= 12 or (y, m) < (now.tm_year, now.tm_mon):
            raise ValueError
    except ValueError:
        raise PaymentError("Картанын жарактуулук мөөнөтү туура эмес (ММ/ЖЖ)")
    if not re.fullmatch(r"\d{3,4}", str(card.get("cvc", ""))):
        raise PaymentError("CVC коду туура эмес")


def elcart_sign(params: dict, secret: str) -> str:
    """Elcart Signature 2.0: base64(sha1(JSON-params + secret))."""
    raw = json.dumps(params, ensure_ascii=False, separators=(",", ":")) + secret
    return base64.b64encode(hashlib.sha1(raw.encode()).digest()).decode()


def elcart_verify(params: dict, signature: str, secret: str) -> bool:
    body = {k: v for k, v in params.items() if k != "signature"}
    return hmac.compare_digest(elcart_sign(body, secret), signature or "")


def create_payment(order: dict, method: str, card: dict | None = None) -> dict:
    """Төлөмдү баштайт. Кайтарат: {status, provider, ref, redirect_url?, payload}"""
    method = (method or "").lower()
    if method not in {"card", "elcart", "obank", "demo"}:
        raise PaymentError("Төлөм ыкмасы белгисиз")

    if method == "card":
        if not card:
            raise PaymentError("Карта маалыматтары керек")
        validate_card(card)
        last4 = re.sub(r"\D", "", card["number"])[-4:]
        ref = "CARD-" + secrets.token_hex(6).upper()
        return {"status": "succeeded", "provider": "card", "ref": ref,
                "payload": {"last4": last4, "mode": "demo-acquirer"},
                "message": f"•••• {last4} картасынан төлөндү (демо-эквайер)"}

    if method == "elcart":
        if elcart_configured():
            secret = os.environ["ELCART_SECRET"]
            params = {
                "merchant_id": os.environ["ELCART_MERCHANT_ID"],
                "order_id": order["code"],
                "amount": round(order["total"] / 100, 2),
                "currency": CURRENCY,
                "description": f"KINO.KG билет #{order['code']}",
                "timestamp": int(time.time()),
                "callback_url": os.environ.get("PUBLIC_URL", "") + "/api/webhooks/elcart",
            }
            params["signature"] = elcart_sign(params, secret)
            url = os.environ.get("ELCART_BASE_URL", "https://elcart.kg/pay") + "?" + "&".join(
                f"{k}={v}" for k, v in params.items())
            return {"status": "pending", "provider": "elcart", "ref": order["code"],
                    "redirect_url": url, "payload": params}
        return _demo_gateway(order, "elcart")

    if method == "obank":
        if obank_configured():
            secret = os.environ["OBANK_SECRET"]
            ref = "OB-" + secrets.token_hex(8).upper()
            params = {
                "merchantId": os.environ["OBANK_MERCHANT_ID"],
                "orderId": order["code"],
                "amount": order["total"],
                "currency": CURRENCY,
                "signature": hmac.new(secret.encode(), f"{order['code']}{order['total']}{ref}".encode(),
                                      hashlib.sha256).hexdigest(),
            }
            return {"status": "pending", "provider": "obank", "ref": ref,
                    "redirect_url": os.environ.get("OBANK_BASE_URL", "https://obank.kg/pay") + "?" + "&".join(
                        f"{k}={v}" for k, v in params.items()), "payload": params}
        return _demo_gateway(order, "obank")

    return _demo_gateway(order, "demo")


def _demo_gateway(order: dict, provider: str) -> dict:
    ref = provider.upper() + "-DEMO-" + secrets.token_hex(5).upper()
    return {"status": "succeeded", "provider": provider, "ref": ref,
            "payload": {"mode": "demo", "amount": order["total"], "currency": CURRENCY},
            "message": "Демо шлюз аркылуу ийгиликтүү төлөндү (чыныгы акча алынбайт)"}


def ticket_qr_payload(ticket_code: str, order_code: str, secret: str) -> str:
    """Капчыгайсыз QR: код + колтамга (HMAC) — сканер текшере алат."""
    return sign({"t": ticket_code, "o": order_code}, secret, ttl=86400 * 365)


def verify_ticket_qr(token: str, secret: str) -> dict | None:
    return unsign(token, secret)
