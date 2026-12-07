"""SQLite access layer with schema migrations and helpers."""
import os
import sqlite3
from contextlib import contextmanager

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.environ.get("KINOKG_DATA") or os.path.join(ROOT, "data")
DB_PATH = os.path.join(DATA_DIR, "kinokg.sqlite3")

SCHEMA = """
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',      -- user | admin
  city TEXT DEFAULT 'Бишкек',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets(
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS genres(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_ky TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS people(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name_ky TEXT NOT NULL,
  name_ru TEXT NOT NULL,
  name_en TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'actor',     -- actor | director | writer | composer
  born_year INTEGER,
  bio_ky TEXT DEFAULT '',
  bio_ru TEXT DEFAULT '',
  bio_en TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS films(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title_ky TEXT NOT NULL, title_ru TEXT NOT NULL, title_en TEXT NOT NULL,
  original_title TEXT DEFAULT '',
  year INTEGER NOT NULL,
  runtime INTEGER NOT NULL DEFAULT 90,     -- minutes
  genre_id INTEGER REFERENCES genres(id),
  director_id INTEGER REFERENCES people(id),
  studio TEXT DEFAULT 'Кыргызфильм',
  country TEXT DEFAULT 'Кыргызстан',
  language TEXT DEFAULT 'Кыргызча',
  age_rating TEXT DEFAULT '12+',
  poster TEXT DEFAULT '',
  backdrop TEXT DEFAULT '',
  trailer TEXT DEFAULT '',                 -- embeddable https url or ''
  synopsis_ky TEXT DEFAULT '', synopsis_ru TEXT DEFAULT '', synopsis_en TEXT DEFAULT '',
  awards_ky TEXT DEFAULT '', awards_ru TEXT DEFAULT '', awards_en TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'released', -- released | coming_soon
  release_date TEXT DEFAULT '',
  featured INTEGER NOT NULL DEFAULT 0,
  shows_in_cinema INTEGER NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS film_cast(
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  person_id INTEGER NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  character_name TEXT DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(film_id, person_id)
);

CREATE TABLE IF NOT EXISTS cinemas(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  city TEXT NOT NULL,
  address TEXT NOT NULL,
  phone TEXT DEFAULT '',
  map_url TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS halls(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cinema_id INTEGER NOT NULL REFERENCES cinemas(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  rows INTEGER NOT NULL,
  seats_per_row INTEGER NOT NULL,
  format TEXT NOT NULL DEFAULT '2D',       -- 2D | IMAX | 3D | VIP
  base_price INTEGER NOT NULL DEFAULT 350
);

CREATE TABLE IF NOT EXISTS showtimes(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  hall_id INTEGER NOT NULL REFERENCES halls(id) ON DELETE CASCADE,
  starts_at TEXT NOT NULL,                 -- ISO local 'YYYY-MM-DDTHH:MM'
  price INTEGER NOT NULL,
  subtitle_lang TEXT DEFAULT 'Кыргызча',
  status TEXT NOT NULL DEFAULT 'open'      -- open | cancelled
);
CREATE INDEX IF NOT EXISTS idx_showtimes_start ON showtimes(starts_at);

CREATE TABLE IF NOT EXISTS seats(
  showtime_id INTEGER NOT NULL REFERENCES showtimes(id) ON DELETE CASCADE,
  seat TEXT NOT NULL,                      -- e.g. "5-7"
  status TEXT NOT NULL DEFAULT 'free',     -- free | held | sold
  hold_expires TEXT,
  order_id INTEGER,
  PRIMARY KEY(showtime_id, seat)
);

CREATE TABLE IF NOT EXISTS orders(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
  seats TEXT NOT NULL,                     -- JSON array of seat codes
  subtotal INTEGER NOT NULL,
  fee INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  discount INTEGER NOT NULL DEFAULT 0,
  promo TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',  -- pending | paid | refunded | cancelled
  payment_method TEXT DEFAULT '',
  payment_ref TEXT DEFAULT '',
  email TEXT DEFAULT '',
  phone TEXT DEFAULT '',
  qr_secret TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS payments(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  provider TEXT NOT NULL,                  -- card | elcart | obank | demo
  amount INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'created',  -- created | succeeded | failed
  ref TEXT DEFAULT '',
  payload TEXT DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS tickets(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
  seat TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  checked_in INTEGER NOT NULL DEFAULT 0,
  checked_at TEXT
);

CREATE TABLE IF NOT EXISTS promos(
  code TEXT PRIMARY KEY COLLATE NOCASE,
  percent INTEGER NOT NULL,
  max_uses INTEGER NOT NULL DEFAULT 1000,
  used INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS reviews(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 10),
  body TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(film_id, user_id)
);

CREATE TABLE IF NOT EXISTS watchlist(
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  film_id INTEGER NOT NULL REFERENCES films(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY(user_id, film_id)
);

CREATE TABLE IF NOT EXISTS newsletter(
  email TEXT PRIMARY KEY COLLATE NOCASE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blocked_seats(
  showtime_id INTEGER NOT NULL,
  seat TEXT NOT NULL,
  PRIMARY KEY(showtime_id, seat)
);
"""


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def db():
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def rows(sql: str, params=()) -> list[dict]:
    with db() as c:
        return [dict(r) for r in c.execute(sql, params).fetchall()]


def one(sql: str, params=()):
    with db() as c:
        r = c.execute(sql, params).fetchone()
        return dict(r) if r else None


def execute(sql: str, params=()) -> int:
    with db() as c:
        cur = c.execute(sql, params)
        return cur.lastrowid


def init() -> None:
    os.makedirs(DATA_DIR, exist_ok=True)
    with db() as c:
        c.executescript(SCHEMA)
    from . import seed
    seed.seed_all()
