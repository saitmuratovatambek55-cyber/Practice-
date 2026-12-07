"""KINO.KG API тесттери (стандарттуу unittest, сырткы китепкана жок).

Иштетүү:
    python3 -m unittest discover -s tests -v
"""
import http.cookiejar
import json
import os
import sys
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# Тесттер өзүнчө убактылуу база менен иштейт
_tmp = tempfile.mkdtemp(prefix="kinokg-test-")
os.environ["KINOKG_DATA"] = _tmp
os.environ.setdefault("KINOKG_SECRET", "test-secret")

from kinokg import db, server, payments  # noqa: E402

PORT = 8791
BASE = f"http://127.0.0.1:{PORT}"


class Client:
    def __init__(self):
        self.jar = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))

    def call(self, path, data=None, method=None):
        body = json.dumps(data).encode() if data is not None else None
        req = urllib.request.Request(BASE + path, data=body, method=method,
                                     headers={"Content-Type": "application/json", "Origin": BASE})
        try:
            with self.opener.open(req) as r:
                return r.status, json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            raw = e.read()
            try:
                return e.code, json.loads(raw or b"{}")
            except json.JSONDecodeError:
                return e.code, {"raw": raw.decode(errors="replace")}


def setUpModule():
    db.DB_PATH = os.path.join(_tmp, "kinokg.sqlite3")
    db.init()
    server.init = lambda: None  # кайра инициализация керек эмес
    httpd = server.Server(("127.0.0.1", PORT), server.Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    globals()["HTTPD"] = httpd


def tearDownModule():
    HTTPD.shutdown()


class SecurityTests(unittest.TestCase):
    def test_password_hash_roundtrip(self):
        from kinokg.security import hash_password, verify_password
        h = hash_password("sirduu-parol-123")
        self.assertNotIn("sirduu-parol-123", h)
        self.assertTrue(verify_password("sirduu-parol-123", h))
        self.assertFalse(verify_password("wrong", h))

    def test_short_password_rejected(self):
        from kinokg.security import hash_password
        with self.assertRaises(ValueError):
            hash_password("123")

    def test_signed_token_expiry(self):
        from kinokg.security import sign, unsign
        tok = sign({"a": 1}, "s", ttl=1)
        self.assertEqual(unsign(tok, "s")["a"], 1)
        self.assertIsNone(unsign(tok, "other-secret"))
        self.assertIsNone(unsign(sign({"a": 1}, "s", ttl=-5), "s"))

    def test_luhn(self):
        self.assertTrue(payments.luhn_ok("4242424242424242"))
        self.assertFalse(payments.luhn_ok("4242424242424241"))

    def test_card_validation_messages(self):
        with self.assertRaises(payments.PaymentError):
            payments.validate_card({"number": "1234", "expiry": "12/30", "cvc": "123"})
        with self.assertRaises(payments.PaymentError):
            payments.validate_card({"number": "4242424242424242", "expiry": "01/20", "cvc": "123"})


class CatalogueTests(unittest.TestCase):
    def setUp(self):
        self.c = Client()

    def test_home_payload(self):
        status, d = self.c.call("/api/home")
        self.assertEqual(status, 200)
        self.assertGreaterEqual(len(d["featured"]), 1)
        self.assertGreaterEqual(d["stats"]["films"], 15)
        self.assertTrue(d["genres"])

    def test_films_search_and_genre_filter(self):
        _, d = self.c.call("/api/films?q=" + urllib.parse.quote("кеме"))
        self.assertTrue(any("кеме" in f["title_ky"].lower() for f in d["items"]))
        _, d = self.c.call("/api/films?genre=drama")
        self.assertTrue(all(f["genre"]["slug"] == "drama" for f in d["items"]))
        _, d = self.c.call("/api/films?sort=rating")
        ratings = [f["rating"] or 0 for f in d["items"]]
        self.assertEqual(ratings, sorted(ratings, reverse=True))

    def test_film_detail_fields(self):
        _, f = self.c.call("/api/films/ak-keme")
        self.assertEqual(f["title_ky"], "Ак кеме")
        self.assertIn("ky", f["synopsis"])
        self.assertTrue(f["director"]["ky"])
        self.assertIsInstance(f["cast"], list)

    def test_404(self):
        status, _ = self.c.call("/api/films/jok-film")
        self.assertEqual(status, 404)


class AuthTests(unittest.TestCase):
    def test_register_login_me_logout(self):
        c = Client()
        status, d = c.call("/api/auth/register", {"name": "Тест Колдонуучу", "email": "test1@mail.kg",
                                                 "password": "parol123"})
        self.assertEqual(status, 201)
        self.assertEqual(d["user"]["email"], "test1@mail.kg")
        _, me = c.call("/api/auth/me")
        self.assertEqual(me["user"]["name"], "Тест Колдонуучу")
        c.call("/api/auth/logout", {})
        _, me = c.call("/api/auth/me")
        self.assertIsNone(me["user"])

    def test_duplicate_email(self):
        c = Client()
        status, _ = c.call("/api/auth/register", {"name": "Кайтала", "email": "demo@kinokg.kg",
                                                  "password": "parol123"})
        self.assertEqual(status, 409)

    def test_wrong_password(self):
        c = Client()
        status, _ = c.call("/api/auth/login", {"email": "demo@kinokg.kg", "password": "xxxxxx"})
        self.assertEqual(status, 401)

    def test_admin_guard(self):
        c = Client()
        status, _ = c.call("/api/admin/stats")
        self.assertEqual(status, 401)
        c.call("/api/auth/login", {"email": "demo@kinokg.kg", "password": "demo1234"})
        status, _ = c.call("/api/admin/stats")
        self.assertEqual(status, 403)

    def test_password_reset_flow(self):
        c = Client()
        _, d = c.call("/api/auth/forgot-password", {"email": "admin@kinokg.kg"})
        token = d["demo_token"]
        status, _ = c.call("/api/auth/reset-password", {"token": token, "password": "newparol1"})
        self.assertEqual(status, 200)
        status, _ = c.call("/api/auth/login", {"email": "admin@kinokg.kg", "password": "newparol1"})
        self.assertEqual(status, 200)
        # кийинки тесттер үчүн кайтарабыз
        _, d = c.call("/api/auth/forgot-password", {"email": "admin@kinokg.kg"})
        c.call("/api/auth/reset-password", {"token": d["demo_token"], "password": "admin1234"})


class BookingTests(unittest.TestCase):
    def setUp(self):
        self.c = Client()
        _, st = self.c.call("/api/showtimes")
        self.show = st["items"][0]
        self.sid = self.show["id"]

    def free_seats(self, n=2):
        _, d = self.c.call(f"/api/showtimes/{self.sid}")
        taken = set(d["sold"])
        out = []
        for r in range(1, d["rows"] + 1):
            for c in range(1, d["seats_per_row"] + 1):
                if f"{r}-{c}" not in taken:
                    out.append(f"{r}-{c}")
                if len(out) == n:
                    return out
        return out

    def test_seatmap(self):
        status, d = self.c.call(f"/api/showtimes/{self.sid}")
        self.assertEqual(status, 200)
        self.assertIn("rows", d)
        self.assertIn("price_premium", d)

    def test_order_promo_and_payment(self):
        seats = self.free_seats(2)
        price = self.show["price"]
        _, o = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats,
                                          "email": "buyer@mail.kg", "promo": "STUDENT15"})
        self.assertEqual(o["subtotal"], price * 2)
        self.assertEqual(o["discount"], round(price * 2 * 15 / 100))
        self.assertEqual(o["total"], o["subtotal"] - o["discount"] + o["fee"])

        _, p = self.c.call(f"/api/orders/{o['code']}/pay",
                           {"method": "card", "card": {"number": "4242424242424242",
                                                       "expiry": "12/30", "cvc": "123"}})
        self.assertEqual(p["order"]["status"], "paid")
        self.assertEqual(len(p["order"]["tickets"]), 2)
        self.assertTrue(p["order"]["tickets"][0]["qr"])

        # билет QR колтамгасы менен текшерилет (админ)
        admin = Client()
        admin.call("/api/auth/login", {"email": "admin@kinokg.kg", "password": "admin1234"})
        _, v = admin.call("/api/tickets/verify", {"token": p["order"]["tickets"][0]["qr"]})
        if v.get("error") and "аракет" in v["error"]:
            time.sleep(2)
            _, v = admin.call("/api/tickets/verify", {"token": p["order"]["tickets"][0]["qr"]})
        self.assertTrue(v.get("valid"), v)
        _, v2 = admin.call("/api/tickets/verify", {"token": p["order"]["tickets"][0]["qr"]})
        self.assertTrue(v2.get("already"), v2)
        _, bad = admin.call("/api/tickets/verify", {"token": "JOK-CODE"})
        self.assertEqual(bad.get("error"), "Билет табылган жок же колтамга жараксыз")

    def test_double_booking_rejected(self):
        seats = self.free_seats(1)
        _, first = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        status, err = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        self.assertEqual(status, 409)
        self.assertIn("ээленди", err["error"])

    def test_too_many_seats(self):
        seats = self.free_seats(9)
        status, _ = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        self.assertEqual(status, 400)

    def test_invalid_promo(self):
        seats = self.free_seats(1)
        status, _ = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats, "promo": "JOK"})
        self.assertEqual(status, 400)

    def test_bad_card_rejected(self):
        seats = self.free_seats(1)
        _, o = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        status, err = self.c.call(f"/api/orders/{o['code']}/pay",
                                  {"method": "card", "card": {"number": "1111222233334444",
                                                              "expiry": "1230", "cvc": "1"}})
        self.assertEqual(status, 400)
        self.assertIn("Карта", err["error"])

    def test_refund_releases_seats(self):
        seats = self.free_seats(1)
        _, o = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        self.c.call(f"/api/orders/{o['code']}/pay", {"method": "demo"})
        admin = Client()
        admin.call("/api/auth/login", {"email": "admin@kinokg.kg", "password": "admin1234"})
        status, _ = admin.call(f"/api/admin/orders/{o['code']}/refund", {})
        self.assertEqual(status, 200)
        # орун кайра бош
        _, again = self.c.call("/api/orders", {"showtime_id": self.sid, "seats": seats})
        self.assertEqual(again["status"], "pending")


class ReviewTests(unittest.TestCase):
    def test_review_upsert_and_delete(self):
        c = Client()
        c.call("/api/auth/register", {"name": "Сынчы", "email": "reviewer@mail.kg", "password": "parol123"})
        _, d = c.call("/api/films/zhamiyla/reviews", {"rating": 9, "body": "Сонун тасма"})
        self.assertTrue(d["ok"])
        _, f = c.call("/api/films/zhamiyla")
        self.assertTrue(any(r["body"] == "Сонун тасма" for r in f["reviews"]))
        # upsert
        c.call("/api/films/zhamiyla/reviews", {"rating": 8, "body": "Жаңыртылды"})
        _, f = c.call("/api/films/zhamiyla")
        mine = [r for r in f["reviews"] if r["body"] == "Жаңыртылды"]
        self.assertEqual(len(mine), 1)
        self.assertEqual(mine[0]["rating"], 8)
        status, _ = c.call("/api/films/zhamiyla/reviews", method="DELETE")
        self.assertEqual(status, 200)

    def test_rating_bounds(self):
        c = Client()
        c.call("/api/auth/login", {"email": "demo@kinokg.kg", "password": "demo1234"})
        status, _ = c.call("/api/films/zhamiyla/reviews", {"rating": 11, "body": "x"})
        self.assertEqual(status, 400)

    def test_guest_cannot_review(self):
        c = Client()
        status, _ = c.call("/api/films/zhamiyla/reviews", {"rating": 5})
        self.assertEqual(status, 401)


class AdminTests(unittest.TestCase):
    def test_create_film_and_showtime(self):
        c = Client()
        c.call("/api/auth/login", {"email": "admin@kinokg.kg", "password": "admin1234"})
        _, refs = c.call("/api/admin/refs")
        genre = refs["genres"][0]["id"]
        status, d = c.call("/api/admin/films", {
            "title_ky": "Жаңы сыноо тасмасы", "title_ru": "Новый тестовый фильм",
            "title_en": "A New Test Film", "year": 2026, "runtime": 99, "genre_id": genre,
            "synopsis_ky": "Сыноо үчүн.", "status": "released", "shows_in_cinema": 1,
        })
        self.assertEqual(status, 201)
        self.assertTrue(d["slug"])
        start = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%dT18:00")
        status, s = c.call("/api/admin/showtimes", {
            "film_id": d["id"], "hall_id": refs["halls"][0]["id"],
            "starts_at": start, "price": 450,
        })
        self.assertEqual(status, 201)
        _, shows = c.call(f"/api/showtimes?film_id={d['id']}")
        self.assertTrue(any(x["id"] == s["id"] for x in shows["items"]))

    def test_missing_fields(self):
        c = Client()
        c.call("/api/auth/login", {"email": "admin@kinokg.kg", "password": "admin1234"})
        status, _ = c.call("/api/admin/films", {"title_ky": "Толук эмес"})
        self.assertEqual(status, 400)


class StaticTests(unittest.TestCase):
    def test_index_and_assets(self):
        import urllib.request as u
        for path, ctype in [("/", "text/html"), ("/static/css/app.css", "text/css"),
                            ("/static/js/core.js", "javascript")]:
            with u.urlopen(BASE + path) as r:
                self.assertEqual(r.status, 200)
                self.assertIn(ctype, r.headers["Content-Type"])
        with u.urlopen(BASE + "/film/ak-keme") as r:
            self.assertEqual(r.status, 200)  # SPA fallback

    def test_security_headers(self):
        import urllib.request as u
        with u.urlopen(BASE + "/") as r:
            self.assertEqual(r.headers["X-Frame-Options"], "SAMEORIGIN")
            self.assertEqual(r.headers["X-Content-Type-Options"], "nosniff")


if __name__ == "__main__":
    unittest.main(verbosity=2)
