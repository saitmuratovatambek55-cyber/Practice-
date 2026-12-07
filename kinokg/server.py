"""KINO.KG — кыргыз киносунун онлайн порталы. Backend: Python stdlib + SQLite."""
import json
import mimetypes
import os
import re
import secrets
import sqlite3
import time
import traceback
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from . import payments
from .db import ROOT, DB_PATH, db, execute, init, one, rows
from .security import (RateLimiter, hash_password, new_token, secret_key, sign, token_hash,
                       unsign, verify_password)

STATIC_DIR = os.path.join(ROOT, "static")
INDEX_FILE = os.path.join(ROOT, "index.html")
MAX_BODY = 512 * 1024
SESSION_TTL_DAYS = 30
HOLD_MINUTES = 12
MAX_SEATS = 8
SERVICE_FEE = 50  # билет үчүн тейлөө акысы (сом)

login_limiter = RateLimiter(12, 300)
order_limiter = RateLimiter(20, 300)
api_limiter = RateLimiter(240, 60)
ticket_limiter = RateLimiter(120, 60)


# --------------------------------------------------------------------------- #
#  Жардамчылар
# --------------------------------------------------------------------------- #
def ok(handler, data, code=200, headers=None):
    _send_json(handler, data, code, headers)


def err(handler, message, code=400):
    _send_json(handler, {"error": message}, code)


def _send_json(handler, data, code=200, headers=None):
    body = json.dumps(data, ensure_ascii=False, default=str).encode()
    handler.send_response(code)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("X-Content-Type-Options", "nosniff")
    for k, v in (headers or {}).items():
        handler.send_header(k, v)
    handler.end_headers()
    if handler.command != "HEAD":
        handler.wfile.write(body)


def now_iso() -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def cents(v) -> int:
    """Бааны тыйынга айландырат (бүтүн сом)."""
    try:
        return int(round(float(v)))
    except (TypeError, ValueError):
        return 0


def qs(query: str) -> dict:
    return {k: v[0] for k, v in parse_qs(query, keep_blank_values=True).items()}


def json_body(handler) -> dict:
    length = int(handler.headers.get("Content-Length") or 0)
    if length > MAX_BODY:
        raise ValueError("Сурам өтө чоң")
    if not length:
        return {}
    raw = handler.rfile.read(length)
    try:
        data = json.loads(raw.decode("utf-8"))
    except Exception:
        raise ValueError("JSON форматы туура эмес")
    if not isinstance(data, dict):
        raise ValueError("JSON объект болушу керек")
    return data


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[a-zA-Z]{2,}$")
PHONE_RE = re.compile(r"^\+?[0-9 ()\-]{9,20}$")


# --------------------------------------------------------------------------- #
#  Аутентификация
# --------------------------------------------------------------------------- #
def current_user(handler):
    token = handler.cookies.get("session")
    if not token:
        return None
    row = one("""SELECT u.id,u.name,u.email,u.role,u.city,s.expires_at FROM sessions s
                 JOIN users u ON u.id=s.user_id WHERE s.token_hash=?""", (token_hash(token),))
    if not row:
        return None
    return row


def require_user(handler):
    user = current_user(handler)
    if not user:
        err(handler, "Кирүү талап кылынат", 401)
        return None
    return user


def require_admin(handler):
    user = require_user(handler)
    if not user:
        return None
    if user["role"] != "admin":
        err(handler, "Бул бөлүмгө админ укугу керек", 403)
        return None
    return user


def session_cookie(token: str) -> dict:
    return {"Set-Cookie": f"session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_DAYS*86400}"}


def clear_session(handler):
    token = handler.cookies.get("session")
    if token:
        execute("DELETE FROM sessions WHERE token_hash=?", (token_hash(token),))
    _send_json(handler, {"ok": True}, 200,
               {"Set-Cookie": "session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"})


def user_public(u: dict) -> dict:
    return {"id": u["id"], "name": u["name"], "email": u["email"], "role": u["role"], "city": u.get("city", "")}


# --------------------------------------------------------------------------- #
#  Фильмдер
# --------------------------------------------------------------------------- #
FILM_SELECT = """
SELECT f.*, g.slug AS genre_slug, g.name_ky AS genre_ky, g.name_ru AS genre_ru, g.name_en AS genre_en,
       d.slug AS director_slug, d.name_ky AS director_ky, d.name_ru AS director_ru,
       d.name_en AS director_en,
       (SELECT ROUND(AVG(rating),1) FROM reviews WHERE film_id=f.id) AS rating,
       (SELECT COUNT(*) FROM reviews WHERE film_id=f.id) AS review_count,
       (SELECT MIN(starts_at) FROM showtimes st WHERE st.film_id=f.id AND st.starts_at>datetime('now','localtime')) AS next_show
FROM films f
LEFT JOIN genres g ON g.id=f.genre_id
LEFT JOIN people d ON d.id=f.director_id
"""


def film_card(f: dict) -> dict:
    return {k: f.get(k) for k in (
        "id", "slug", "title_ky", "title_ru", "title_en", "year", "runtime", "poster", "backdrop",
        "status", "featured", "shows_in_cinema", "views", "age_rating", "release_date",
        "rating", "review_count", "next_show")} | {
        "genre": {"slug": f.get("genre_slug"), "ky": f.get("genre_ky"), "ru": f.get("genre_ru"), "en": f.get("genre_en")},
        "director": {"slug": f.get("director_slug"), "ky": f.get("director_ky"), "ru": f.get("director_ru"), "en": f.get("director_en")},
    }


def api_films(handler, q):
    where, params = ["1=1"], []
    if q.get("status"):
        where.append("f.status=?")
        params.append(q["status"])
    if q.get("q"):
        term = f"%{q['q'].strip()}%"
        where.append("(f.title_ky LIKE ? OR f.title_ru LIKE ? OR f.title_en LIKE ? OR f.synopsis_ky LIKE ? "
                     "OR d.name_ky LIKE ? OR g.name_ky LIKE ?)")
        params += [term] * 6
    if q.get("genre") and q["genre"] != "all":
        where.append("g.slug=?")
        params.append(q["genre"])
    if q.get("year"):
        where.append("f.year=?")
        params.append(q["year"])
    sort = q.get("sort", "popular")
    order = {
        "popular": "f.views DESC",
        "new": "f.year DESC, f.id DESC",
        "title": "f.title_ky ASC",
        "rating": "COALESCE(rating,0) DESC",
    }.get(sort, "f.views DESC")
    limit = min(int(q.get("limit", 60) or 60), 200)
    offset = max(int(q.get("page", 1) or 1) - 1, 0) * limit
    where_sql = " AND ".join(where)
    total = one(f"SELECT COUNT(*) AS n FROM films f LEFT JOIN genres g ON g.id=f.genre_id "
                f"LEFT JOIN people d ON d.id=f.director_id WHERE {where_sql}", params)["n"]
    data = rows(f"{FILM_SELECT} WHERE {where_sql} ORDER BY {order} LIMIT ? OFFSET ?", params + [limit, offset])
    ok(handler, {"items": [film_card(f) for f in data], "total": total, "page": int(q.get("page", 1) or 1),
                 "pages": max(1, (total + limit - 1) // limit)})


def api_film(handler, slug):
    f = one(FILM_SELECT + " WHERE f.slug=?", (slug,))
    if not f:
        return err(handler, "Фильм табылган жок", 404)
    execute("UPDATE films SET views=views+1 WHERE id=?", (f["id"],))
    cast = rows("""SELECT p.*, c.character_name FROM film_cast c JOIN people p ON p.id=c.person_id
                   WHERE c.film_id=? ORDER BY c.position, p.name_ky""", (f["id"],))
    reviews = rows("""SELECT r.id,r.rating,r.body,r.created_at,r.updated_at,u.name AS user_name,u.id AS user_id
                      FROM reviews r JOIN users u ON u.id=r.user_id WHERE r.film_id=?
                      ORDER BY r.created_at DESC LIMIT 50""", (f["id"],))
    dist = {str(r["rating"]): r["n"] for r in rows(
        "SELECT rating, COUNT(*) AS n FROM reviews WHERE film_id=? GROUP BY rating", (f["id"],))}
    showtimes = rows("""SELECT st.id, st.starts_at, st.price, st.subtitle_lang, h.name AS hall_name,
                        h.format, c.name AS cinema_name, c.city, c.slug AS cinema_slug
                        FROM showtimes st JOIN halls h ON h.id=st.hall_id JOIN cinemas c ON c.id=h.cinema_id
                        WHERE st.film_id=? AND st.status='open' AND st.starts_at>datetime('now','localtime')
                        ORDER BY st.starts_at LIMIT 40""", (f["id"],))
    me = current_user(handler)
    watched = False
    if me:
        watched = bool(one("SELECT 1 FROM watchlist WHERE user_id=? AND film_id=?", (me["id"], f["id"])))
    related = rows(FILM_SELECT + " WHERE f.genre_id=? AND f.id<>? ORDER BY f.views DESC LIMIT 4",
                   (f["genre_id"], f["id"]))
    out = film_card(f)
    out.update({
        "synopsis": {"ky": f["synopsis_ky"], "ru": f["synopsis_ru"], "en": f["synopsis_en"]},
        "awards": {"ky": f["awards_ky"], "ru": f["awards_ru"], "en": f["awards_en"]},
        "studio": f["studio"], "country": f["country"], "language": f["language"], "trailer": f["trailer"],
        "genre_id": f["genre_id"], "director_id": f["director_id"], "featured": f["featured"],
        "synopsis_ky": f["synopsis_ky"], "synopsis_ru": f["synopsis_ru"], "synopsis_en": f["synopsis_en"],
        "cast": [{"id": p["id"], "slug": p["slug"], "name_ky": p["name_ky"], "name_ru": p["name_ru"],
                  "name_en": p["name_en"], "role": p["role"], "character": p["character_name"]} for p in cast],
        "reviews": reviews, "rating_dist": dist, "showtimes": showtimes, "in_watchlist": watched,
        "related": [film_card(x) for x in related],
    })
    ok(handler, out)


def api_home(handler, q):
    featured = rows(FILM_SELECT + " WHERE f.featured=1 AND f.status='released' ORDER BY f.year DESC LIMIT 6")
    trending = rows(FILM_SELECT + " WHERE f.status='released' ORDER BY f.views DESC LIMIT 10")
    now_in = rows(FILM_SELECT + " WHERE f.shows_in_cinema=1 AND f.status='released' "
                                "AND EXISTS(SELECT 1 FROM showtimes s WHERE s.film_id=f.id) "
                                "ORDER BY f.featured DESC, f.year DESC LIMIT 10")
    coming = rows(FILM_SELECT + " WHERE f.status='coming_soon' ORDER BY f.release_date LIMIT 6")
    tonight = rows("""SELECT st.id, st.starts_at, st.price, f.title_ky, f.slug, f.poster, f.age_rating,
                             f.year, c.name AS cinema_name, h.format, h.name AS hall_name
                      FROM showtimes st JOIN films f ON f.id=st.film_id JOIN halls h ON h.id=st.hall_id
                      JOIN cinemas c ON c.id=h.cinema_id
                      WHERE st.status='open' AND date(st.starts_at)=date('now','localtime')
                        AND st.starts_at>datetime('now','localtime')
                      ORDER BY st.starts_at LIMIT 8""")
    stats = {
        "films": one("SELECT COUNT(*) AS n FROM films")["n"],
        "showtimes": one("SELECT COUNT(*) AS n FROM showtimes WHERE starts_at>datetime('now','localtime')")["n"],
        "cinemas": one("SELECT COUNT(*) AS n FROM cinemas")["n"],
        "tickets": one("SELECT COUNT(*) AS n FROM tickets")["n"],
    }
    ok(handler, {
        "featured": [film_card(f) for f in featured],
        "trending": [film_card(f) for f in trending],
        "now": [film_card(f) for f in now_in],
        "coming": [film_card(f) for f in coming],
        "tonight": tonight,
        "stats": stats,
        "genres": rows("SELECT g.*, (SELECT COUNT(*) FROM films WHERE genre_id=g.id) AS count FROM genres g ORDER BY count DESC"),
        "dates": upcoming_dates(7),
    })


def upcoming_dates(n=7):
    out = []
    names = ["Дүйшөмбү", "Шейшемби", "Шаршемби", "Бейшемби", "Жума", "Ишемби", "Жекшемби"]
    months = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"]
    today = datetime.now().date()
    for i in range(n):
        d = today + timedelta(days=i)
        label = "Бүгүн" if i == 0 else ("Эртең" if i == 1 else names[d.weekday()])
        out.append({"date": d.isoformat(), "label": label,
                    "short": f"{d.day} {months[d.month-1]}", "weekday": d.weekday()})
    return out


# --------------------------------------------------------------------------- #
#  Сеанстар жана орундар
# --------------------------------------------------------------------------- #
def api_showtimes(handler, q):
    where = ["st.status='open'", "st.starts_at>datetime('now','localtime')"]
    params = []
    if q.get("film_id"):
        where.append("st.film_id=?")
        params.append(int(q["film_id"]))
    if q.get("date"):
        where.append("date(st.starts_at)=?")
        params.append(q["date"])
    if q.get("cinema_id"):
        where.append("h.cinema_id=?")
        params.append(int(q["cinema_id"]))
    if q.get("city"):
        where.append("c.city=?")
        params.append(q["city"])
    if q.get("film_slug"):
        where.append("f.slug=?")
        params.append(q["film_slug"])
    data = rows("""SELECT st.id, st.starts_at, st.price, st.subtitle_lang, f.id AS film_id, f.slug AS film_slug,
                          f.title_ky, f.title_ru, f.poster, f.runtime, f.age_rating, f.year,
                          h.id AS hall_id, h.name AS hall_name, h.format, h.rows, h.seats_per_row,
                          c.id AS cinema_id, c.name AS cinema_name, c.city, c.address, c.slug AS cinema_slug
                   FROM showtimes st JOIN films f ON f.id=st.film_id JOIN halls h ON h.id=st.hall_id
                   JOIN cinemas c ON c.id=h.cinema_id
                   WHERE """ + " AND ".join(where) + " ORDER BY st.starts_at LIMIT 400", params)
    ok(handler, {"items": data, "dates": upcoming_dates(7)})


def api_cinemas(handler, q):
    cins = rows("SELECT * FROM cinemas ORDER BY city, name")
    for c in cins:
        c["halls"] = rows("SELECT id,name,rows,seats_per_row,format,base_price FROM halls WHERE cinema_id=?", (c["id"],))
        c["films"] = rows(FILM_SELECT + """ WHERE f.id IN (SELECT st.film_id FROM showtimes st
                          JOIN halls h ON h.id=st.hall_id WHERE h.cinema_id=?
                          AND st.starts_at>datetime('now','localtime'))""", (c["id"],))
        c["films"] = [film_card(f) for f in c["films"]]
    cities = sorted({c["city"] for c in cins})
    ok(handler, {"cinemas": cins, "cities": cities, "dates": upcoming_dates(7)})


def _release_expired_holds(conn, showtime_id=None):
    sql = ("DELETE FROM seats WHERE status='held' AND hold_expires IS NOT NULL "
           "AND hold_expires < datetime('now') AND showtime_id IN "
           "(SELECT id FROM orders WHERE status='pending' UNION SELECT -1)")
    # орундар order менен байланыштуу; мөөнөтү өткөндөрдү бошотот
    conn.execute("""UPDATE orders SET status='cancelled'
                    WHERE status='pending' AND created_at < datetime('now', ?)""", (f"-{HOLD_MINUTES} minutes",))
    conn.execute("""DELETE FROM seats WHERE status='held' AND hold_expires IS NOT NULL
                    AND hold_expires < datetime('now')""")


def api_showtime_detail(handler, sid):
    st = one("""SELECT st.*, f.title_ky, f.title_ru, f.slug AS film_slug, f.poster, f.runtime, f.age_rating,
                       f.year, f.synopsis_ky, h.name AS hall_name, h.rows, h.seats_per_row, h.format,
                       c.name AS cinema_name, c.address, c.city, c.id AS cinema_id
                FROM showtimes st JOIN films f ON f.id=st.film_id JOIN halls h ON h.id=st.hall_id
                JOIN cinemas c ON c.id=h.cinema_id WHERE st.id=?""", (sid,))
    if not st:
        return err(handler, "Сеанс табылган жок", 404)
    with db() as c:
        _release_expired_holds(c)
        seats = {r["seat"]: r["status"] for r in
                 c.execute("SELECT seat,status FROM seats WHERE showtime_id=? AND status IN ('held','sold')", (sid,))}
        blocked = {r["seat"] for r in c.execute("SELECT seat FROM blocked_seats WHERE showtime_id=?", (sid,))}
    st["price_premium"] = st["price"] + 100
    st["sold"] = seats
    st["blocked"] = list(blocked)
    st["service_fee"] = SERVICE_FEE
    st["dates"] = upcoming_dates(7)
    ok(handler, st)


# --------------------------------------------------------------------------- #
#  Заказдар жана төлөм
# --------------------------------------------------------------------------- #
def api_create_order(handler, user):
    if not order_limiter.allow(f"order:{handler.client_ip}"):
        return err(handler, "Өтө көп аракет. Бир аз күтүңүз.", 429)
    body = json_body(handler)
    try:
        sid = int(body.get("showtime_id"))
    except (TypeError, ValueError):
        return err(handler, "Сеанс тандалган эмес")
    seats = body.get("seats") or []
    if not isinstance(seats, list) or not seats:
        return err(handler, "Орун тандаңыз")
    if len(seats) > MAX_SEATS:
        return err(handler, f"Бир заказда эң көп {MAX_SEATS} орун")
    seats = sorted({str(s) for s in seats})
    st = one("""SELECT st.*, h.rows, h.seats_per_row FROM showtimes st JOIN halls h ON h.id=st.hall_id
                WHERE st.id=?""", (sid,))
    if not st or st["status"] != "open":
        return err(handler, "Сеанс жеткиликсиз", 404)
    if st["starts_at"] <= datetime.now().strftime("%Y-%m-%dT%H:%M"):
        return err(handler, "Бул сеанс башталып кеткен")
    for s in seats:
        if not re.fullmatch(r"\d{1,3}-\d{1,3}", s):
            return err(handler, "Орун форматы туура эмес")
        r_, c_ = map(int, s.split("-"))
        if not (1 <= r_ <= st["rows"] and 1 <= c_ <= st["seats_per_row"]):
            return err(handler, f"{s} оруну жок")
    email = (body.get("email") or (user or {}).get("email") or "").strip()
    phone = (body.get("phone") or "").strip()
    if email and not EMAIL_RE.match(email):
        return err(handler, "Электрондук почта туура эмес")
    if phone and not PHONE_RE.match(phone):
        return err(handler, "Телефон номери туура эмес")

    subtotal = st["price"] * len(seats)
    discount = 0
    promo_code = (body.get("promo") or "").strip()
    if promo_code:
        p = one("SELECT * FROM promos WHERE code=? AND active=1", (promo_code,))
        if not p or p["used"] >= p["max_uses"]:
            return err(handler, "Промокод жараксыз")
        discount = round(subtotal * p["percent"] / 100)
        promo_code = p["code"]
    total = subtotal - discount + SERVICE_FEE

    code = "KG-" + secrets.token_hex(3).upper()
    qr_secret = secrets.token_urlsafe(16)
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        _release_expired_holds(conn)
        for s in seats:
            taken = conn.execute("SELECT 1 FROM seats WHERE showtime_id=? AND seat=? AND status IN ('held','sold')",
                                 (sid, s)).fetchone()
            if taken:
                conn.rollback()
                return err(handler, f"{s} оруну эми эле ээленди. Башка орун тандаңыз.", 409)
            blocked = conn.execute("SELECT 1 FROM blocked_seats WHERE showtime_id=? AND seat=?", (sid, s)).fetchone()
            if blocked:
                conn.rollback()
                return err(handler, f"{s} оруну сатылбайт", 409)
        cur = conn.execute("""INSERT INTO orders(code,user_id,showtime_id,seats,subtotal,fee,total,discount,
                              promo,status,email,phone,qr_secret) VALUES(?,?,?,?,?,?,?,?,?,'pending',?,?,?)""",
                           (code, (user or {}).get("id"), sid, json.dumps(seats), subtotal, SERVICE_FEE, total,
                            discount, promo_code, email, phone, qr_secret))
        oid = cur.lastrowid
        hold_until = (datetime.now() + timedelta(minutes=HOLD_MINUTES)).strftime("%Y-%m-%d %H:%M:%S")
        for s in seats:
            conn.execute("INSERT INTO seats(showtime_id,seat,status,hold_expires,order_id) VALUES(?,?,'held',?,?)",
                         (sid, s, hold_until, oid))
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    order = one("SELECT * FROM orders WHERE id=?", (oid,))
    ok(handler, decorate_order(handler, order), 201)


def decorate_order(handler, o: dict) -> dict:
    st = one("""SELECT st.id, st.starts_at, st.price, st.subtitle_lang, f.title_ky, f.title_ru, f.poster,
                       f.slug AS film_slug, f.runtime, f.age_rating, h.name AS hall_name, h.format,
                       h.rows, h.seats_per_row, c.name AS cinema_name, c.address, c.city
                FROM showtimes st JOIN films f ON f.id=st.film_id JOIN halls h ON h.id=st.hall_id
                JOIN cinemas c ON c.id=h.cinema_id WHERE st.id=?""", (o["showtime_id"],))
    o = dict(o)
    o["seats"] = json.loads(o["seats"])
    o["showtime"] = st
    expired = False
    created = datetime.strptime(o["created_at"], "%Y-%m-%d %H:%M:%S")
    if o["status"] == "pending" and created + timedelta(minutes=HOLD_MINUTES) < datetime.now():
        expired = True
    o["expires_at"] = (created + timedelta(minutes=HOLD_MINUTES)).strftime("%Y-%m-%dT%H:%M")
    o["expired"] = expired
    o["hold_minutes"] = HOLD_MINUTES
    tickets = rows("SELECT * FROM tickets WHERE order_id=? ORDER BY seat", (o["id"],)) if o["status"] == "paid" else []
    for t in tickets:
        t["qr"] = payments.ticket_qr_payload(t["code"], o["code"], secret_key())
    o["tickets"] = tickets
    o.pop("qr_secret", None)
    return o


def api_order(handler, code, user):
    o = one("SELECT * FROM orders WHERE code=?", (code,))
    if not o:
        return err(handler, "Заказ табылган жок", 404)
    if user and o["user_id"] and o["user_id"] != user["id"] and user["role"] != "admin":
        return err(handler, "Бул заказ сизге тиешелүү эмес", 403)
    if not user and not o["user_id"]:
        # конок заказ: кодду билген адам көрө алат
        pass
    ok(handler, decorate_order(handler, o))


def api_pay_order(handler, code, user):
    if not api_limiter.allow(f"pay:{handler.client_ip}"):
        return err(handler, "Өтө көп аракет", 429)
    body = json_body(handler)
    o = one("SELECT * FROM orders WHERE code=?", (code,))
    if not o:
        return err(handler, "Заказ табылган жок", 404)
    if o["status"] == "paid":
        return ok(handler, decorate_order(handler, o))
    if o["status"] != "pending":
        return err(handler, "Заказ жараксыз абалда")
    created = datetime.strptime(o["created_at"], "%Y-%m-%d %H:%M:%S")
    if created + timedelta(minutes=HOLD_MINUTES) < datetime.now():
        with db() as c:
            c.execute("DELETE FROM seats WHERE order_id=? AND status='held'", (o["id"],))
            c.execute("UPDATE orders SET status='cancelled' WHERE id=?", (o["id"],))
        return err(handler, "Орунду кармоо убактысы бүттү. Кайра тандаңыз.", 410)

    method = (body.get("method") or "demo").lower()
    try:
        result = payments.create_payment(o, method, body.get("card"))
    except payments.PaymentError as e:
        execute("INSERT INTO payments(order_id,provider,amount,status,payload) VALUES(?,?,?,?,?)",
                (o["id"], method, o["total"], "failed", json.dumps({"error": e.message}, ensure_ascii=False)))
        return err(handler, e.message)

    execute("INSERT INTO payments(order_id,provider,amount,status,ref,payload) VALUES(?,?,?,?,?,?)",
            (o["id"], result["provider"], o["total"],
             "succeeded" if result["status"] == "succeeded" else "created",
             result["ref"], json.dumps(result.get("payload", {}), ensure_ascii=False, default=str)))

    if result["status"] != "succeeded":
        o2 = one("SELECT * FROM orders WHERE id=?", (o["id"],))
        return ok(handler, {"order": decorate_order(handler, o2), "payment": result,
                            "redirect_url": result.get("redirect_url")}, 202)

    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("BEGIN IMMEDIATE")
        seats = json.loads(o["seats"])
        for s in seats:
            conn.execute("UPDATE seats SET status='sold', hold_expires=NULL WHERE showtime_id=? AND seat=? AND order_id=?",
                         (o["showtime_id"], s, o["id"]))
        conn.execute("UPDATE orders SET status='paid', payment_method=?, payment_ref=?, paid_at=datetime('now') WHERE id=?",
                     (result["provider"], result["ref"], o["id"]))
        for s in seats:
            conn.execute("INSERT INTO tickets(order_id,showtime_id,seat,code) VALUES(?,?,?,?)",
                         (o["id"], o["showtime_id"], s, "T-" + secrets.token_hex(6).upper()))
        if o["promo"]:
            conn.execute("UPDATE promos SET used=used+1 WHERE code=?", (o["promo"],))
        conn.commit()
    finally:
        conn.close()
    o2 = one("SELECT * FROM orders WHERE code=?", (code,))
    data = decorate_order(handler, o2)
    data["payment_message"] = result.get("message", "")
    ok(handler, {"order": data, "payment": result})


def api_claim_order(handler, code, user):
    """Конок катары түзүлгөн заказды аккаунтка байлоо (почта дал келсе)."""
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    o = one("SELECT * FROM orders WHERE code=?", (code,))
    if not o:
        return err(handler, "Заказ табылган жок", 404)
    if o["user_id"] and o["user_id"] != user["id"]:
        return err(handler, "Бул заказ башка колдонуучуга тиешелүү", 403)
    if not o["user_id"]:
        if (o["email"] or "").strip().lower() != user["email"].lower():
            return err(handler, "Заказдын почтасы сиздин почтаңызга дал келбейт", 403)
        execute("UPDATE orders SET user_id=? WHERE id=?", (user["id"], o["id"]))
    ok(handler, {"ok": True, "code": code})


def api_my_orders(handler, user):
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    data = rows("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC LIMIT 100", (user["id"],))
    ok(handler, {"items": [decorate_order(handler, o) for o in data]})


def api_my_tickets(handler, user):
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    data = rows("""SELECT t.*, o.code AS order_code, st.starts_at, st.subtitle_lang,
                          f.title_ky, f.title_ru, f.poster, f.age_rating, f.slug AS film_slug,
                          h.name AS hall_name, h.format, h.rows, h.seats_per_row,
                          c.name AS cinema_name, c.address, c.city
                   FROM tickets t JOIN orders o ON o.id=t.order_id JOIN showtimes st ON st.id=t.showtime_id
                   JOIN films f ON f.id=st.film_id JOIN halls h ON h.id=st.hall_id
                   JOIN cinemas c ON c.id=h.cinema_id
                   WHERE o.user_id=? ORDER BY st.starts_at DESC""", (user["id"],))
    for t in data:
        t["qr"] = payments.ticket_qr_payload(t["code"], t["order_code"], secret_key())
    ok(handler, {"items": data})


# --------------------------------------------------------------------------- #
#  Пикирлер, watchlist, издөө
# --------------------------------------------------------------------------- #
def api_post_review(handler, slug, user):
    if not user:
        return err(handler, "Пикир жазуу үчүн кириңиз", 401)
    body = json_body(handler)
    try:
        rating = int(body.get("rating"))
    except (TypeError, ValueError):
        return err(handler, "Баа 1ден 10го чейин болушу керек")
    if not 1 <= rating <= 10:
        return err(handler, "Баа 1ден 10го чейин болушу керек")
    body_text = str(body.get("body") or "").strip()[:2000]
    f = one("SELECT id FROM films WHERE slug=?", (slug,))
    if not f:
        return err(handler, "Фильм табылган жок", 404)
    execute("""INSERT INTO reviews(film_id,user_id,rating,body) VALUES(?,?,?,?)
               ON CONFLICT(film_id,user_id) DO UPDATE SET rating=excluded.rating, body=excluded.body,
               updated_at=datetime('now')""", (f["id"], user["id"], rating, body_text))
    ok(handler, {"ok": True})


def api_delete_review(handler, slug, user):
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    f = one("SELECT id FROM films WHERE slug=?", (slug,))
    if not f:
        return err(handler, "Фильм табылган жок", 404)
    execute("DELETE FROM reviews WHERE film_id=? AND user_id=?", (f["id"], user["id"]))
    ok(handler, {"ok": True})


def api_watchlist_toggle(handler, slug, user):
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    f = one("SELECT id FROM films WHERE slug=?", (slug,))
    if not f:
        return err(handler, "Фильм табылган жок", 404)
    if one("SELECT 1 FROM watchlist WHERE user_id=? AND film_id=?", (user["id"], f["id"])):
        execute("DELETE FROM watchlist WHERE user_id=? AND film_id=?", (user["id"], f["id"]))
        return ok(handler, {"in_watchlist": False})
    execute("INSERT INTO watchlist(user_id,film_id) VALUES(?,?)", (user["id"], f["id"]))
    ok(handler, {"in_watchlist": True})


def api_my_watchlist(handler, user):
    if not user:
        return err(handler, "Кирүү талап кылынат", 401)
    data = rows(FILM_SELECT + " JOIN watchlist w ON w.film_id=f.id WHERE w.user_id=? ORDER BY w.created_at DESC",
                (user["id"],))
    ok(handler, {"items": [film_card(f) for f in data]})


def api_search(handler, q):
    term = (q.get("q") or "").strip()
    if not term:
        return ok(handler, {"films": [], "people": [], "cinemas": []})
    like = f"%{term}%"
    films = rows(FILM_SELECT + " WHERE f.title_ky LIKE ? OR f.title_ru LIKE ? OR f.title_en LIKE ? LIMIT 8",
                 (like, like, like))
    people = rows("SELECT id,slug,name_ky,name_ru,name_en,role FROM people WHERE name_ky LIKE ? OR name_ru LIKE ? LIMIT 6",
                  (like, like))
    cins = rows("SELECT id,slug,name,city,address FROM cinemas WHERE name LIKE ? OR city LIKE ? LIMIT 4", (like, like))
    ok(handler, {"films": [film_card(f) for f in films], "people": people, "cinemas": cins})


# --------------------------------------------------------------------------- #
#  Админ
# --------------------------------------------------------------------------- #
def api_admin_stats(handler):
    stats = {
        "orders": one("SELECT COUNT(*) AS n FROM orders")["n"],
        "paid_orders": one("SELECT COUNT(*) AS n FROM orders WHERE status='paid'")["n"],
        "revenue": one("SELECT COALESCE(SUM(total),0) AS s FROM orders WHERE status='paid'")["s"],
        "tickets": one("SELECT COUNT(*) AS n FROM tickets")["n"],
        "checked_in": one("SELECT COUNT(*) AS n FROM tickets WHERE checked_in=1")["n"],
        "users": one("SELECT COUNT(*) AS n FROM users")["n"],
        "films": one("SELECT COUNT(*) AS n FROM films")["n"],
        "showtimes": one("SELECT COUNT(*) AS n FROM showtimes WHERE starts_at>datetime('now','localtime')")["n"],
        "reviews": one("SELECT COUNT(*) AS n FROM reviews")["n"],
        "avg_rating": one("SELECT ROUND(AVG(rating),2) AS a FROM reviews")["a"] or 0,
    }
    recent = rows("""SELECT o.code, o.total, o.status, o.created_at, o.seats, f.title_ky, st.starts_at,
                            u.name AS user_name
                     FROM orders o JOIN showtimes st ON st.id=o.showtime_id JOIN films f ON f.id=st.film_id
                     LEFT JOIN users u ON u.id=o.user_id ORDER BY o.created_at DESC LIMIT 15""")
    for r in recent:
        r["seats"] = json.loads(r["seats"])
    top = rows("""SELECT f.title_ky, f.slug, COUNT(t.id) AS sold FROM tickets t
                  JOIN showtimes st ON st.id=t.showtime_id JOIN films f ON f.id=st.film_id
                  GROUP BY f.id ORDER BY sold DESC LIMIT 6""")
    ok(handler, {"stats": stats, "recent_orders": recent, "top_films": top,
                 "dates": upcoming_dates(7)})


def api_admin_film_save(handler, body, film_id=None):
    required = ["title_ky", "title_ru", "title_en", "year", "runtime"]
    for k in required:
        if not str(body.get(k) or "").strip():
            return err(handler, f"«{k}» талаасы бош болбошу керек")
    slug = body.get("slug") or None
    if not slug:
        from .seed import slugify
        base = slugify(body["title_en"] or body["title_ky"])
        slug = base
        n = 2
        while one("SELECT 1 FROM films WHERE slug=? AND id<>?", (slug, film_id or 0)):
            slug = f"{base}-{n}"
            n += 1
    values = [body.get("title_ky"), body.get("title_ru"), body.get("title_en"), int(body.get("year")),
              int(body.get("runtime")), body.get("genre_id"), body.get("director_id"),
              body.get("studio") or "Кыргызфильм", body.get("poster") or "/static/img/hero.jpg",
              body.get("synopsis_ky") or "", body.get("synopsis_ru") or "", body.get("synopsis_en") or "",
              body.get("status") or "released", int(bool(body.get("featured"))), int(bool(body.get("shows_in_cinema"))),
              body.get("age_rating") or "12+", slug]
    if film_id:
        execute("""UPDATE films SET title_ky=?,title_ru=?,title_en=?,year=?,runtime=?,genre_id=?,director_id=?,
                   studio=?,poster=?,synopsis_ky=?,synopsis_ru=?,synopsis_en=?,status=?,featured=?,
                   shows_in_cinema=?,age_rating=?,slug=? WHERE id=?""", values + [film_id])
        ok(handler, {"ok": True, "id": film_id, "slug": slug})
    else:
        new_id = execute("""INSERT INTO films(title_ky,title_ru,title_en,year,runtime,genre_id,director_id,
                            studio,poster,synopsis_ky,synopsis_ru,synopsis_en,status,featured,shows_in_cinema,
                            age_rating,slug) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""", values)
        ok(handler, {"ok": True, "id": new_id, "slug": slug}, 201)


def api_admin_showtime_save(handler, body):
    try:
        film_id, hall_id = int(body["film_id"]), int(body["hall_id"])
        starts_at = str(body["starts_at"])
        datetime.strptime(starts_at, "%Y-%m-%dT%H:%M")
        price = int(body["price"])
    except Exception:
        return err(handler, "Бардык талааларды туура толтуруңуз")
    st_id = execute("INSERT INTO showtimes(film_id,hall_id,starts_at,price,subtitle_lang) VALUES(?,?,?,?,?)",
                    (film_id, hall_id, starts_at, price, body.get("subtitle_lang") or "Кыргызча"))
    ok(handler, {"ok": True, "id": st_id}, 201)


def api_admin_order_list(handler, q):
    where, params = ["1=1"], []
    if q.get("status"):
        where.append("o.status=?")
        params.append(q["status"])
    data = rows("""SELECT o.*, f.title_ky, st.starts_at, u.name AS user_name FROM orders o
                   JOIN showtimes st ON st.id=o.showtime_id JOIN films f ON f.id=st.film_id
                   LEFT JOIN users u ON u.id=o.user_id WHERE """ + " AND ".join(where) +
                " ORDER BY o.created_at DESC LIMIT 200", params)
    for o in data:
        o["seats"] = json.loads(o["seats"])
        o.pop("qr_secret", None)
    ok(handler, {"items": data})


def api_verify_ticket(handler, body):
    token = str(body.get("token") or body.get("code") or "")
    if not token_limiter_ok(handler):
        return err(handler, "Өтө көп аракет", 429)
    t = None
    payload = payments.verify_ticket_qr(token, secret_key())
    if payload:
        t = one("SELECT * FROM tickets WHERE code=?", (payload["t"],))
    if not t and token:
        t = one("SELECT * FROM tickets WHERE code=?", (token.upper(),))
    if not t:
        return err(handler, "Билет табылган жок же колтамга жараксыз", 404)
    if t["checked_in"]:
        return ok(handler, {"valid": False, "already": True, "ticket": t})
    execute("UPDATE tickets SET checked_in=1, checked_at=datetime('now') WHERE id=?", (t["id"],))
    ok(handler, {"valid": True, "ticket": one("SELECT * FROM tickets WHERE id=?", (t["id"],))})


def token_limiter_ok(handler):
    return ticket_limiter.allow(f"ticket:{handler.client_ip}")


def api_admin_refund(handler, code):
    o = one("SELECT * FROM orders WHERE code=?", (code,))
    if not o:
        return err(handler, "Заказ табылган жок", 404)
    if o["status"] != "paid":
        return err(handler, "Кайтарым үчүн заказ төлөнгөн болушу керек")
    seats = json.loads(o["seats"])
    with db() as c:
        for s in seats:
            c.execute("DELETE FROM seats WHERE showtime_id=? AND seat=? AND order_id=?", (o["showtime_id"], s, o["id"]))
        c.execute("DELETE FROM tickets WHERE order_id=?", (o["id"],))
        c.execute("UPDATE orders SET status='refunded' WHERE id=?", (o["id"],))
        c.execute("INSERT INTO payments(order_id,provider,amount,status,ref,payload) VALUES(?,?,?,?,?,?)",
                  (o["id"], o["payment_method"] or "demo", o["total"], "succeeded", "REFUND-" + secrets.token_hex(4).upper(),
                   json.dumps({"type": "refund"})))
        if o["promo"]:
            c.execute("UPDATE promos SET used=MAX(used-1,0) WHERE code=?", (o["promo"],))
    ok(handler, {"ok": True})


def api_newsletter(handler, body):
    email = (body.get("email") or "").strip()
    if not EMAIL_RE.match(email):
        return err(handler, "Электрондук почта туура эмес")
    execute("INSERT OR IGNORE INTO newsletter(email) VALUES(?)", (email,))
    ok(handler, {"ok": True})


# --------------------------------------------------------------------------- #
#  HTTP handler
# --------------------------------------------------------------------------- #
class Handler(BaseHTTPRequestHandler):
    server_version = "KinoKG/1.0"
    protocol_version = "HTTP/1.1"

    def __init__(self, *a, **kw):
        self.cookies = {}
        super().__init__(*a, **kw)

    # ---- жалпы ----
    def log_message(self, fmt, *args):
        if os.environ.get("KINOKG_QUIET"):
            return
        print(f"[{self.log_date_time_string()}] {self.client_ip} {fmt % args}")

    @property
    def client_ip(self):
        return self.headers.get("X-Forwarded-For", self.client_address[0]).split(",")[0].strip()

    def parse_cookies(self):
        raw = self.headers.get("Cookie", "")
        out = {}
        for part in raw.split(";"):
            if "=" in part:
                k, v = part.split("=", 1)
                out[k.strip()] = v.strip()
        self.cookies = out

    def _guard(self) -> bool:
        if not api_limiter.allow(f"ip:{self.client_ip}"):
            err(self, "Өтө көп сурам. Бир аз күтүңүз.", 429)
            return False
        return True

    def do_GET(self):
        self.parse_cookies()
        parsed = urlparse(self.path)
        path, q = parsed.path, qs(parsed.query)
        if path.startswith("/api/"):
            if not self._guard():
                return
            try:
                self.route_get(path, q)
            except Exception:
                traceback.print_exc()
                err(self, "Сервердеги ката. Кайра аракет кылыңыз.", 500)
            return
        self.serve_static(path)

    def do_HEAD(self):
        self.do_GET()

    def do_POST(self):
        self.parse_cookies()
        parsed = urlparse(self.path)
        path = parsed.path
        if not path.startswith("/api/"):
            return self.send_error(405)
        if not self._guard():
            return
        # Same-origin текшерүү (CSRF коргоо)
        origin = self.headers.get("Origin")
        if origin:
            host = self.headers.get("Host", "")
            if urlparse(origin).netloc != host:
                return err(self, "Origin дал келбейт", 403)
        try:
            self.route_post(path)
        except ValueError as e:
            err(self, str(e), 400)
        except Exception:
            traceback.print_exc()
            err(self, "Сервердеги ката. Кайра аракет кылыңыз.", 500)

    def do_DELETE(self):
        self.parse_cookies()
        parsed = urlparse(self.path)
        if not self._guard():
            return
        try:
            self.route_delete(parsed.path)
        except Exception:
            traceback.print_exc()
            err(self, "Сервердеги ката", 500)

    # ---- GET маршруттары ----
    def route_get(self, path, q):
        if path == "/api/health":
            return ok(self, {"ok": True, "time": now_iso()})
        if path == "/api/home":
            return api_home(self, q)
        if path == "/api/films":
            return api_films(self, q)
        if path == "/api/genres":
            return ok(self, rows("SELECT g.*, (SELECT COUNT(*) FROM films WHERE genre_id=g.id AND status='released') AS count "
                                 "FROM genres g ORDER BY name_ky"))
        if path == "/api/cinemas":
            return api_cinemas(self, q)
        if path == "/api/showtimes":
            return api_showtimes(self, q)
        if path == "/api/search":
            return api_search(self, q)
        if path == "/api/auth/me":
            u = current_user(self)
            return ok(self, {"user": user_public(u) if u else None})
        if path == "/api/me/orders":
            return api_my_orders(self, current_user(self))
        if path == "/api/me/tickets":
            return api_my_tickets(self, current_user(self))
        if path == "/api/me/watchlist":
            return api_my_watchlist(self, current_user(self))
        if path == "/api/admin/stats":
            if not require_admin(self):
                return
            return api_admin_stats(self)
        if path == "/api/admin/orders":
            if not require_admin(self):
                return
            return api_admin_order_list(self, q)
        if path == "/api/admin/refs":
            if not require_admin(self):
                return
            return ok(self, {
                "genres": rows("SELECT id,slug,name_ky FROM genres ORDER BY name_ky"),
                "directors": rows("SELECT id,slug,name_ky FROM people WHERE role='director' ORDER BY name_ky"),
                "halls": rows("SELECT h.id,h.name,c.name AS cinema_name FROM halls h JOIN cinemas c ON c.id=h.cinema_id"),
                "films": rows("""SELECT f.id,f.slug,f.title_ky,f.year,f.poster,f.status,g.name_ky AS genre_name,
                                 d.name_ky AS director_name FROM films f LEFT JOIN genres g ON g.id=f.genre_id
                                 LEFT JOIN people d ON d.id=f.director_id ORDER BY f.title_ky"""),
            })
        m = re.fullmatch(r"/api/films/([^/]+)", path)
        if m:
            return api_film(self, unquote(m.group(1)))
        m = re.fullmatch(r"/api/showtimes/(\d+)", path)
        if m:
            return api_showtime_detail(self, int(m.group(1)))
        m = re.fullmatch(r"/api/orders/([A-Za-z0-9\-]+)", path)
        if m:
            return api_order(self, m.group(1), current_user(self))
        err(self, "API бөлүмү табылган жок", 404)

    # ---- POST маршруттары ----
    def route_post(self, path):
        if path == "/api/auth/register":
            body = json_body(self)
            name = str(body.get("name") or "").strip()
            email = str(body.get("email") or "").strip()
            password = str(body.get("password") or "")
            if len(name) < 2:
                return err(self, "Атыңызды жазыңыз")
            if not EMAIL_RE.match(email):
                return err(self, "Электрондук почта туура эмес")
            if len(password) < 6:
                return err(self, "Пароль кеминде 6 белгиден турушу керек")
            if one("SELECT 1 FROM users WHERE email=?", (email,)):
                return err(self, "Бул почта менен колдонуучу бар. Кириңиз.", 409)
            uid = execute("INSERT INTO users(name,email,password_hash,city) VALUES(?,?,?,?)",
                          (name, email, hash_password(password), body.get("city") or "Бишкек"))
            token = new_token()
            execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
                    (token_hash(token), uid, (datetime.now() + timedelta(days=SESSION_TTL_DAYS)).strftime("%Y-%m-%d %H:%M:%S")))
            u = one("SELECT * FROM users WHERE id=?", (uid,))
            return ok(self, {"user": user_public(u)}, 201,
                      {"Set-Cookie": f"session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_DAYS*86400}"})
        if path == "/api/auth/login":
            if not login_limiter.allow(f"login:{self.client_ip}"):
                return err(self, "Өтө көп кирүү аракети. 5 мүнөттөн кийин кайра аракет кылыңыз.", 429)
            body = json_body(self)
            email, password = str(body.get("email") or ""), str(body.get("password") or "")
            u = one("SELECT * FROM users WHERE email=?", (email,))
            if not u or not verify_password(password, u["password_hash"]):
                return err(self, "Почта же пароль туура эмес", 401)
            login_limiter.reset(f"login:{self.client_ip}")
            token = new_token()
            execute("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)",
                    (token_hash(token), u["id"], (datetime.now() + timedelta(days=SESSION_TTL_DAYS)).strftime("%Y-%m-%d %H:%M:%S")))
            return ok(self, {"user": user_public(u)}, 200,
                      {"Set-Cookie": f"session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={SESSION_TTL_DAYS*86400}"})
        if path == "/api/auth/logout":
            return clear_session(self)
        if path == "/api/auth/forgot-password":
            body = json_body(self)
            email = str(body.get("email") or "").strip()
            u = one("SELECT id FROM users WHERE email=?", (email,))
            generic = {"ok": True, "message": "Эгер мындай почта катталган болсо, кат жөнөтүлөт."}
            if u:
                token = new_token()
                execute("INSERT INTO password_resets(token_hash,user_id,expires_at) VALUES(?,?,?)",
                        (token_hash(token), u["id"],
                         (datetime.now() + timedelta(hours=1)).strftime("%Y-%m-%d %H:%M:%S")))
                # Демо: SMTP жок болгондуктан шилтеме түздөн-түз кайтарылат.
                generic["reset_link"] = f"/#/reset?token={token}"
                generic["demo_token"] = token
            return ok(self, generic)
        if path == "/api/auth/reset-password":
            body = json_body(self)
            token = str(body.get("token") or "")
            password = str(body.get("password") or "")
            if len(password) < 6:
                return err(self, "Пароль кеминде 6 белгиден турушу керек")
            r = one("SELECT * FROM password_resets WHERE token_hash=? AND used=0", (token_hash(token),))
            if not r or r["expires_at"] < now_iso():
                return err(self, "Шилтеме жараксыз же мөөнөтү бүткөн", 410)
            execute("UPDATE users SET password_hash=? WHERE id=?", (hash_password(password), r["user_id"]))
            execute("UPDATE password_resets SET used=1 WHERE token_hash=?", (token_hash(token),))
            execute("DELETE FROM sessions WHERE user_id=?", (r["user_id"],))
            return ok(self, {"ok": True})
        if path == "/api/orders":
            return api_create_order(self, current_user(self))
        if path == "/api/newsletter":
            return api_newsletter(self, json_body(self))
        if path == "/api/tickets/verify":
            if not require_admin(self):
                return
            return api_verify_ticket(self, json_body(self))
        if path == "/api/admin/films":
            if not require_admin(self):
                return
            return api_admin_film_save(self, json_body(self))
        if path == "/api/admin/showtimes":
            if not require_admin(self):
                return
            return api_admin_showtime_save(self, json_body(self))
        m = re.fullmatch(r"/api/orders/([A-Za-z0-9\-]+)/claim", path)
        if m:
            return api_claim_order(self, m.group(1), current_user(self))
        m = re.fullmatch(r"/api/orders/([A-Za-z0-9\-]+)/pay", path)
        if m:
            return api_pay_order(self, m.group(1), current_user(self))
        m = re.fullmatch(r"/api/films/([^/]+)/reviews", path)
        if m:
            return api_post_review(self, unquote(m.group(1)), current_user(self))
        m = re.fullmatch(r"/api/films/([^/]+)/watchlist", path)
        if m:
            return api_watchlist_toggle(self, unquote(m.group(1)), current_user(self))
        m = re.fullmatch(r"/api/admin/orders/([A-Za-z0-9\-]+)/refund", path)
        if m:
            if not require_admin(self):
                return
            return api_admin_refund(self, m.group(1))
        m = re.fullmatch(r"/api/admin/films/(\d+)", path)
        if m:
            if not require_admin(self):
                return
            return api_admin_film_save(self, json_body(self), int(m.group(1)))
        if path == "/api/webhooks/elcart":
            # Elcart callback: колтамганы текшерип, заказды төлөнгөн деп белгилейбиз
            body = json_body(self)
            secret = os.environ.get("ELCART_SECRET", "")
            if secret and not payments.elcart_verify(body, body.get("signature", ""), secret):
                return err(self, "Колтамга туура эмес", 403)
            o = one("SELECT * FROM orders WHERE code=?", (body.get("order_id"),))
            if o and o["status"] == "pending" and body.get("status") in ("paid", "success"):
                execute("UPDATE orders SET status='paid', payment_method='elcart', payment_ref=?, paid_at=datetime('now') "
                        "WHERE id=?", (body.get("payment_id", ""), o["id"]))
                with db() as c:
                    for s in json.loads(o["seats"]):
                        c.execute("UPDATE seats SET status='sold', hold_expires=NULL WHERE showtime_id=? AND seat=? AND order_id=?",
                                  (o["showtime_id"], s, o["id"]))
                        c.execute("INSERT OR IGNORE INTO tickets(order_id,showtime_id,seat,code) VALUES(?,?,?,?)",
                                  (o["id"], o["showtime_id"], s, "T-" + secrets.token_hex(6).upper()))
            return ok(self, {"ok": True})
        err(self, "API бөлүмү табылган жок", 404)

    def route_delete(self, path):
        m = re.fullmatch(r"/api/films/([^/]+)/reviews", path)
        if m:
            return api_delete_review(self, unquote(m.group(1)), current_user(self))
        m = re.fullmatch(r"/api/admin/films/(\d+)", path)
        if m:
            if not require_admin(self):
                return
            execute("DELETE FROM films WHERE id=?", (int(m.group(1)),))
            return ok(self, {"ok": True})
        err(self, "API бөлүмү табылган жок", 404)

    # ---- статикалык файлдар / SPA ----
    def serve_static(self, path):
        if path in ("/", ""):
            return self.send_file(INDEX_FILE, "text/html; charset=utf-8")
        if path.startswith("/static/"):
            safe = os.path.normpath(os.path.join(ROOT, path.lstrip("/")))
            if not safe.startswith(STATIC_DIR) or not os.path.isfile(safe):
                return self.send_error(404)
            ctype = mimetypes.guess_type(safe)[0] or "application/octet-stream"
            if safe.endswith(".svg"):
                ctype = "image/svg+xml"
            cache = "public, max-age=3600"
            return self.send_file(safe, ctype, cache)
        # SPA маршруттары (history API)
        if "." not in path.rsplit("/", 1)[-1]:
            return self.send_file(INDEX_FILE, "text/html; charset=utf-8")
        self.send_error(404)

    def send_file(self, filepath, ctype, cache="no-cache"):
        try:
            with open(filepath, "rb") as f:
                data = f.read()
        except OSError:
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def run(port: int | None = None):
    init()
    port = int(port or os.environ.get("PORT", 8000))
    print(f"KINO.KG иштеп жатат → http://0.0.0.0:{port}")
    Server(("0.0.0.0", port), Handler).serve_forever()


if __name__ == "__main__":
    run()
