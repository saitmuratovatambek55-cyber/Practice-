"""Password hashing, session tokens, signed tokens and rate limiting (stdlib only)."""
import base64
import hashlib
import hmac
import json
import os
import secrets
import threading
import time

ITERATIONS = 120_000
_PBKDF = "pbkdf2_sha256"


def hash_password(password: str, iterations: int = ITERATIONS) -> str:
    if not password or len(password) < 6:
        raise ValueError("Пароль кеминде 6 белгиден турушу керек")
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, iterations)
    return f"{_PBKDF}${iterations}${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algo, iters, salt_hex, digest_hex = stored.split("$")
        if algo != _PBKDF:
            return False
        digest = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), int(iters))
        return hmac.compare_digest(digest.hex(), digest_hex)
    except Exception:
        return False


def new_token(nbytes: int = 32) -> str:
    return secrets.token_urlsafe(nbytes)


def token_hash(token: str) -> str:
    """Only hashes of session/reset tokens are stored in the database."""
    return hashlib.sha256(token.encode()).hexdigest()


def _b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def sign(payload: dict, secret: str, ttl: int = 86400) -> str:
    body = dict(payload)
    body["exp"] = int(time.time()) + ttl
    raw = _b64e(json.dumps(body, separators=(",", ":")).encode())
    sig = _b64e(hmac.new(secret.encode(), raw.encode(), hashlib.sha256).digest())
    return f"{raw}.{sig}"


def unsign(token: str, secret: str) -> dict | None:
    try:
        raw, sig = token.split(".")
        expect = _b64e(hmac.new(secret.encode(), raw.encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(sig, expect):
            return None
        body = json.loads(_b64d(raw))
        if body.get("exp", 0) < time.time():
            return None
        return body
    except Exception:
        return None


class RateLimiter:
    """Tiny in-memory sliding-window limiter, good enough for a single process."""

    def __init__(self, limit: int, window: int):
        self.limit, self.window = limit, window
        self._hits: dict[str, list[float]] = {}
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.time()
        with self._lock:
            hits = [t for t in self._hits.get(key, []) if now - t < self.window]
            if len(hits) >= self.limit:
                self._hits[key] = hits
                return False
            hits.append(now)
            self._hits[key] = hits
            return True

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)


def secret_key() -> str:
    return os.environ.get("KINOKG_SECRET") or "kinokg-dev-secret-change-me"
