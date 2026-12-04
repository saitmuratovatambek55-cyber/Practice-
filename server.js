'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomBytes } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const ROOT = __dirname;
const DEFAULT_DATABASE = path.join(ROOT, 'data', 'cinema.sqlite');
const TIME_ZONE = 'Asia/Bishkek';
const MAX_BODY_BYTES = 64 * 1024;
const PUBLIC_FILES = new Map([
  ['/', 'index.html'],
  ['/index.html', 'index.html'],
  ['/styles.css', 'styles.css'],
  ['/app.js', 'app.js'],
]);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

const SAMPLE_MOVIES = [
  {
    slug: 'beyond-the-orbit', title: 'Beyond the Orbit', genre: 'Sci-fi · Adventure',
    runtime_minutes: 138, age_rating: '12+', description: 'A rescue mission at the edge of the known universe.',
    base_price_kgs: 480, art: 'orbit', featured: 1,
  },
  {
    slug: 'the-last-postcard', title: 'The Last Postcard', genre: 'Drama · Romance',
    runtime_minutes: 116, age_rating: '12+', description: 'Two strangers. One small town. A story worth keeping.',
    base_price_kgs: 420, art: 'postcard', featured: 0,
  },
  {
    slug: 'midnight-run', title: 'Midnight Run', genre: 'Action · Thriller',
    runtime_minutes: 124, age_rating: '16+', description: 'One night in the city. No room for a wrong turn.',
    base_price_kgs: 500, art: 'midnight', featured: 0,
  },
  {
    slug: 'little-big-summer', title: 'Little Big Summer', genre: 'Family · Comedy',
    runtime_minutes: 102, age_rating: '6+', description: 'The tiniest plans can make the biggest memories.',
    base_price_kgs: 380, art: 'summer', featured: 0,
  },
  {
    slug: 'the-mountain-between', title: 'The Mountain Between', genre: 'Adventure · Drama',
    runtime_minutes: 111, age_rating: '12+', description: 'A journey home through the heart of the mountains.',
    base_price_kgs: 450, art: 'mountain', featured: 0,
  },
];

const SAMPLE_SNACKS = [
  { name: 'House popcorn', description: 'Fresh, warm & lightly salted', icon: '🍿', price_kgs: 250 },
  { name: 'Chilled drink', description: 'Choose your favorite fizz', icon: '🥤', price_kgs: 180 },
  { name: 'Caramel bites', description: 'A little something sweet', icon: '🍫', price_kgs: 220 },
  { name: 'Date-night combo', description: 'Two drinks + sharing popcorn', icon: '✨', price_kgs: 650 },
];

function dateKeyInBishkek(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function isDateKey(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function initializeDatabase(databasePath = DEFAULT_DATABASE) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS movies (
      id INTEGER PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      genre TEXT NOT NULL,
      runtime_minutes INTEGER NOT NULL,
      age_rating TEXT NOT NULL,
      description TEXT NOT NULL,
      base_price_kgs INTEGER NOT NULL CHECK (base_price_kgs >= 0),
      art TEXT NOT NULL DEFAULT 'orbit',
      featured INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS showtimes (
      id INTEGER PRIMARY KEY,
      movie_id INTEGER NOT NULL REFERENCES movies(id),
      starts_at TEXT NOT NULL,
      screen_name TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT '2D',
      price_kgs INTEGER NOT NULL CHECK (price_kgs >= 0),
      UNIQUE (movie_id, starts_at)
    );
    CREATE INDEX IF NOT EXISTS showtimes_starts_at_idx ON showtimes(starts_at);

    CREATE TABLE IF NOT EXISTS snack_products (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      icon TEXT NOT NULL,
      price_kgs INTEGER NOT NULL CHECK (price_kgs >= 0),
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      customer_phone TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      total_kgs INTEGER NOT NULL CHECK (total_kgs >= 0),
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS bookings_email_idx ON bookings(customer_email);

    CREATE TABLE IF NOT EXISTS booking_seats (
      id INTEGER PRIMARY KEY,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      showtime_id INTEGER NOT NULL REFERENCES showtimes(id),
      seat_label TEXT NOT NULL,
      price_kgs INTEGER NOT NULL CHECK (price_kgs >= 0),
      UNIQUE (showtime_id, seat_label)
    );

    CREATE TABLE IF NOT EXISTS booking_snacks (
      id INTEGER PRIMARY KEY,
      booking_id INTEGER NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES snack_products(id),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
      unit_price_kgs INTEGER NOT NULL CHECK (unit_price_kgs >= 0)
    );

    CREATE TABLE IF NOT EXISTS booking_payments (
      id INTEGER PRIMARY KEY,
      booking_id INTEGER NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
      provider TEXT NOT NULL,
      method TEXT NOT NULL,
      amount_kgs INTEGER NOT NULL CHECK (amount_kgs >= 0),
      currency TEXT NOT NULL DEFAULT 'KGS',
      status TEXT NOT NULL CHECK (status = 'SIMULATED'),
      transaction_ref TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL
    );
  `);

  const movieCount = db.prepare('SELECT COUNT(*) AS count FROM movies').get().count;
  if (movieCount === 0) {
    const addMovie = db.prepare(`
      INSERT INTO movies (slug, title, genre, runtime_minutes, age_rating, description, base_price_kgs, art, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const movie of SAMPLE_MOVIES) {
      addMovie.run(movie.slug, movie.title, movie.genre, movie.runtime_minutes, movie.age_rating,
        movie.description, movie.base_price_kgs, movie.art, movie.featured);
    }
  }

  const snackCount = db.prepare('SELECT COUNT(*) AS count FROM snack_products').get().count;
  if (snackCount === 0) {
    const addSnack = db.prepare(`
      INSERT INTO snack_products (name, description, icon, price_kgs) VALUES (?, ?, ?, ?)
    `);
    for (const snack of SAMPLE_SNACKS) addSnack.run(snack.name, snack.description, snack.icon, snack.price_kgs);
  }

  const movies = db.prepare('SELECT id, base_price_kgs FROM movies WHERE active = 1 ORDER BY id').all();
  const times = ['11:00', '13:45', '16:30', '19:15', '22:00'];
  const addShowtime = db.prepare(`
    INSERT OR IGNORE INTO showtimes (movie_id, starts_at, screen_name, format, price_kgs)
    VALUES (?, ?, ?, ?, ?)
  `);
  const today = dateKeyInBishkek();
  for (let dayOffset = 0; dayOffset < 15; dayOffset += 1) {
    const dateKey = shiftDateKey(today, dayOffset);
    movies.forEach((movie, index) => {
      const firstTime = (index + dayOffset) % times.length;
      const secondTime = (index + dayOffset + 2) % times.length;
      [firstTime, secondTime].forEach((timeIndex, showIndex) => {
        const time = times[timeIndex];
        const startsAt = `${dateKey}T${time}:00+06:00`;
        const peak = timeIndex >= 3 ? 60 : 0;
        const weekend = new Date(`${dateKey}T00:00:00.000Z`).getUTCDay();
        const weekendSurcharge = weekend === 0 || weekend === 6 ? 40 : 0;
        addShowtime.run(movie.id, startsAt, `Hall ${((index + showIndex) % 3) + 1}`,
          index === 0 && timeIndex === 2 ? '3D' : '2D', movie.base_price_kgs + peak + weekendSurcharge);
      });
    });
  }

  return db;
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function sendError(response, statusCode, message, code = 'request_error') {
  sendJson(response, statusCode, { error: { code, message } });
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const error = new Error('Request body is too large.');
        error.statusCode = 413;
        reject(error);
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        const error = new Error('Please send valid JSON.');
        error.statusCode = 400;
        reject(error);
      }
    });
    request.on('error', reject);
  });
}

function getShowtime(db, showtimeId) {
  return db.prepare(`
    SELECT s.id, s.movie_id, s.starts_at, s.screen_name, s.format, s.price_kgs,
           m.title AS movie_title, m.genre AS movie_genre, m.runtime_minutes, m.age_rating,
           80 - (SELECT COUNT(*) FROM booking_seats bs WHERE bs.showtime_id = s.id) AS seats_remaining
    FROM showtimes s
    JOIN movies m ON m.id = s.movie_id
    WHERE s.id = ? AND m.active = 1
  `).get(showtimeId);
}

function getBooking(db, code, email) {
  const booking = db.prepare(`
    SELECT b.id, b.code, b.customer_name, b.customer_email, b.status, b.total_kgs, b.created_at,
           s.starts_at, s.screen_name, s.format, m.title AS movie_title,
           p.provider AS payment_provider, p.method AS payment_method,
           p.amount_kgs AS payment_amount_kgs, p.currency AS payment_currency,
           p.status AS payment_status, p.transaction_ref AS payment_reference,
           p.created_at AS payment_created_at
    FROM bookings b
    JOIN showtimes s ON s.id = b.showtime_id
    JOIN movies m ON m.id = s.movie_id
    LEFT JOIN booking_payments p ON p.booking_id = b.id
    WHERE b.code = ? AND lower(b.customer_email) = lower(?)
  `).get(code, email);
  if (!booking) return null;

  const seats = db.prepare(`
    SELECT seat_label, price_kgs FROM booking_seats WHERE booking_id = ? ORDER BY substr(seat_label, 1, 1), CAST(substr(seat_label, 2) AS INTEGER)
  `).all(booking.id);
  const snacks = db.prepare(`
    SELECT p.name, p.icon, bs.quantity, bs.unit_price_kgs
    FROM booking_snacks bs
    JOIN snack_products p ON p.id = bs.product_id
    WHERE bs.booking_id = ? ORDER BY bs.id
  `).all(booking.id);

  return {
    code: booking.code,
    name: booking.customer_name,
    movieTitle: booking.movie_title,
    startsAt: booking.starts_at,
    screen: booking.screen_name,
    format: booking.format,
    seats: seats.map((seat) => seat.seat_label),
    snacks: snacks.map((snack) => ({
      name: snack.name, icon: snack.icon, quantity: snack.quantity,
      unitPriceKgs: snack.unit_price_kgs,
    })),
    totalKgs: booking.total_kgs,
    status: booking.status,
    payment: booking.payment_reference ? {
      provider: booking.payment_provider,
      method: booking.payment_method,
      status: booking.payment_status,
      reference: booking.payment_reference,
      amountKgs: booking.payment_amount_kgs,
      currency: booking.payment_currency,
      realCharge: false,
      createdAt: booking.payment_created_at,
    } : null,
    createdAt: booking.created_at,
  };
}

function normalizeSnacks(input) {
  if (input === undefined) return [];
  if (!Array.isArray(input) || input.length > 12) {
    const error = new Error('Please check the snack selections.');
    error.statusCode = 400;
    throw error;
  }
  const quantities = new Map();
  for (const item of input) {
    const productId = Number(item?.productId);
    const quantity = Number(item?.quantity);
    if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      const error = new Error('Please check the snack selections.');
      error.statusCode = 400;
      throw error;
    }
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
    if (quantities.get(productId) > 10) {
      const error = new Error('You can add up to 10 of each snack.');
      error.statusCode = 400;
      throw error;
    }
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
}

function createBooking(db, payload) {
  const name = typeof payload.name === 'string' ? payload.name.trim().replace(/\s+/g, ' ') : '';
  const email = typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '';
  const phone = typeof payload.phone === 'string' ? payload.phone.trim().slice(0, 30) : '';
  const showtimeId = Number(payload.showtimeId);
  const seats = payload.seats;

  if (payload.paymentMethod !== 'demo') {
    const error = new Error('Only the clearly marked demo checkout is enabled; no real payment provider is connected.');
    error.statusCode = 400;
    throw error;
  }
  if (['cardNumber', 'card_number', 'cvv', 'cvc', 'securityCode'].some((key) => key in payload)) {
    const error = new Error('Demo checkout never collects card details. Remove those fields and try again.');
    error.statusCode = 400;
    throw error;
  }
  if (name.length < 2 || name.length > 80) {
    const error = new Error('Enter your name (2–80 characters).');
    error.statusCode = 400;
    throw error;
  }
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const error = new Error('Enter a valid email address.');
    error.statusCode = 400;
    throw error;
  }
  if (!Number.isInteger(showtimeId) || showtimeId < 1) {
    const error = new Error('Choose a valid screening.');
    error.statusCode = 400;
    throw error;
  }
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > 10 ||
      seats.some((seat) => typeof seat !== 'string' || !/^[A-H](?:10|[1-9])$/.test(seat)) ||
      new Set(seats).size !== seats.length) {
    const error = new Error('Choose between 1 and 10 different seats.');
    error.statusCode = 400;
    throw error;
  }
  const snacks = normalizeSnacks(payload.snacks);
  const showtime = getShowtime(db, showtimeId);
  if (!showtime || new Date(showtime.starts_at).getTime() <= Date.now()) {
    const error = new Error('That screening is no longer available. Choose another showtime.');
    error.statusCode = 404;
    throw error;
  }

  const placeholders = seats.map(() => '?').join(',');
  const occupied = db.prepare(`
    SELECT seat_label FROM booking_seats WHERE showtime_id = ? AND seat_label IN (${placeholders})
  `).all(showtimeId, ...seats).map((row) => row.seat_label);
  if (occupied.length) {
    const error = new Error(`Sorry, ${occupied.join(', ')} ${occupied.length === 1 ? 'has' : 'have'} just been taken. Please choose different seats.`);
    error.statusCode = 409;
    throw error;
  }

  const snackIds = snacks.map((snack) => snack.productId);
  const products = snackIds.length
    ? db.prepare(`SELECT id, name, icon, price_kgs FROM snack_products WHERE active = 1 AND id IN (${snackIds.map(() => '?').join(',')})`).all(...snackIds)
    : [];
  if (products.length !== snackIds.length) {
    const error = new Error('One of those snacks is no longer available. Refresh and try again.');
    error.statusCode = 400;
    throw error;
  }

  const productById = new Map(products.map((product) => [product.id, product]));
  const ticketTotal = showtime.price_kgs * seats.length;
  const snackTotal = snacks.reduce((sum, snack) => sum + productById.get(snack.productId).price_kgs * snack.quantity, 0);
  const totalKgs = ticketTotal + snackTotal;
  let code;

  db.exec('BEGIN IMMEDIATE');
  try {
    const conflict = db.prepare(`
      SELECT seat_label FROM booking_seats WHERE showtime_id = ? AND seat_label IN (${placeholders})
    `).all(showtimeId, ...seats).map((row) => row.seat_label);
    if (conflict.length) {
      const error = new Error(`Sorry, ${conflict.join(', ')} ${conflict.length === 1 ? 'has' : 'have'} just been taken. Please choose different seats.`);
      error.statusCode = 409;
      throw error;
    }

    const insertBooking = db.prepare(`
      INSERT INTO bookings (code, showtime_id, customer_name, customer_email, customer_phone, total_kgs, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertSeat = db.prepare(`
      INSERT INTO booking_seats (booking_id, showtime_id, seat_label, price_kgs) VALUES (?, ?, ?, ?)
    `);
    const insertSnack = db.prepare(`
      INSERT INTO booking_snacks (booking_id, product_id, quantity, unit_price_kgs) VALUES (?, ?, ?, ?)
    `);
    const insertPayment = db.prepare(`
      INSERT INTO booking_payments (booking_id, provider, method, amount_kgs, currency, status, transaction_ref, created_at)
      VALUES (?, 'demo', 'sandbox_checkout', ?, 'KGS', 'SIMULATED', ?, ?)
    `);

    let bookingId;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      code = `TM-${randomBytes(8).toString('hex').toUpperCase()}`;
      try {
        bookingId = Number(insertBooking.run(code, showtimeId, name, email, phone, totalKgs, new Date().toISOString()).lastInsertRowid);
        break;
      } catch (error) {
        if (!String(error.message).includes('bookings.code') || attempt === 4) throw error;
      }
    }

    for (const seat of seats) insertSeat.run(bookingId, showtimeId, seat, showtime.price_kgs);
    for (const snack of snacks) {
      insertSnack.run(bookingId, snack.productId, snack.quantity, productById.get(snack.productId).price_kgs);
    }
    const paymentReference = `DEMO-${randomBytes(8).toString('hex').toUpperCase()}`;
    insertPayment.run(bookingId, totalKgs, paymentReference, new Date().toISOString());
    db.exec('COMMIT');
    return getBooking(db, code, email);
  } catch (error) {
    db.exec('ROLLBACK');
    if (String(error.message).includes('UNIQUE constraint failed: booking_seats.showtime_id, booking_seats.seat_label')) {
      error.statusCode = 409;
      error.message = 'One of those seats was just taken. Please choose different seats.';
    }
    throw error;
  }
}

function serveStatic(response, pathname) {
  const publicFile = PUBLIC_FILES.get(pathname);
  if (!publicFile) {
    sendError(response, 404, 'Page not found.', 'file_not_found');
    return;
  }
  const filePath = path.join(ROOT, publicFile);
  fs.readFile(filePath, (error, contents) => {
    if (error) {
      sendError(response, error.code === 'ENOENT' ? 404 : 500,
        error.code === 'ENOENT' ? 'Page not found.' : 'Unable to read this file.', 'file_error');
      return;
    }
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache',
    });
    response.end(contents);
  });
}

function createAppServer({ databasePath = process.env.DATABASE_PATH || DEFAULT_DATABASE } = {}) {
  const db = initializeDatabase(databasePath);
  const server = http.createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'self'; frame-ancestors 'none'");

    let url;
    try {
      url = new URL(request.url, 'http://localhost');
    } catch {
      sendError(response, 400, 'That URL is not valid.', 'invalid_url');
      return;
    }
    const pathname = url.pathname;

    if (!pathname.startsWith('/api/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        sendError(response, 405, 'This method is not supported.', 'method_not_allowed');
        return;
      }
      if (request.method === 'HEAD') {
        const publicFile = PUBLIC_FILES.get(pathname);
        if (!publicFile) {
          response.writeHead(404).end();
          return;
        }
        const filePath = path.join(ROOT, publicFile);
        response.writeHead(200, { 'Content-Type': MIME_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream' }).end();
        return;
      }
      serveStatic(response, pathname);
      return;
    }

    try {
      if (request.method === 'GET' && pathname === '/api/health') {
        sendJson(response, 200, { status: 'ok', database: 'connected', timeZone: TIME_ZONE, paymentMode: 'demo' });
        return;
      }

      if (request.method === 'GET' && pathname === '/api/movies') {
        const movies = db.prepare(`
          SELECT id, slug, title, genre, runtime_minutes AS runtimeMinutes, age_rating AS ageRating,
                 description, base_price_kgs AS basePriceKgs, art, featured
          FROM movies WHERE active = 1 ORDER BY featured DESC, id ASC
        `).all();
        sendJson(response, 200, { movies });
        return;
      }

      if (request.method === 'GET' && pathname === '/api/snacks') {
        const snacks = db.prepare(`
          SELECT id, name, description, icon, price_kgs AS priceKgs
          FROM snack_products WHERE active = 1 ORDER BY id
        `).all();
        sendJson(response, 200, { snacks });
        return;
      }

      if (request.method === 'GET' && pathname === '/api/showtimes') {
        const date = url.searchParams.get('date') || dateKeyInBishkek();
        if (!isDateKey(date)) {
          sendError(response, 400, 'Choose a valid date.', 'invalid_date');
          return;
        }
        const movieIdValue = url.searchParams.get('movieId');
        const movieId = movieIdValue ? Number(movieIdValue) : null;
        if (movieIdValue && (!Number.isInteger(movieId) || movieId < 1)) {
          sendError(response, 400, 'Choose a valid movie.', 'invalid_movie');
          return;
        }
        const query = `
          SELECT s.id, s.movie_id AS movieId, s.starts_at AS startsAt,
                 s.screen_name AS screen, s.format, s.price_kgs AS priceKgs,
                 m.title AS movieTitle, m.genre AS movieGenre,
                 80 - (SELECT COUNT(*) FROM booking_seats bs WHERE bs.showtime_id = s.id) AS seatsRemaining
          FROM showtimes s JOIN movies m ON m.id = s.movie_id
          WHERE m.active = 1 AND substr(s.starts_at, 1, 10) = ?
            AND datetime(s.starts_at) > datetime('now')
            ${movieId ? 'AND s.movie_id = ?' : ''}
          ORDER BY s.starts_at ASC
        `;
        const showtimes = movieId ? db.prepare(query).all(date, movieId) : db.prepare(query).all(date);
        sendJson(response, 200, { date, showtimes });
        return;
      }

      const seatsMatch = pathname.match(/^\/api\/showtimes\/(\d+)\/seats$/);
      if (request.method === 'GET' && seatsMatch) {
        const showtimeId = Number(seatsMatch[1]);
        const showtime = getShowtime(db, showtimeId);
        if (!showtime || new Date(showtime.starts_at).getTime() <= Date.now()) {
          sendError(response, 404, 'This screening is no longer available.', 'showtime_not_found');
          return;
        }
        const taken = new Set(db.prepare('SELECT seat_label FROM booking_seats WHERE showtime_id = ?').all(showtimeId).map((row) => row.seat_label));
        const seats = [];
        for (const row of 'ABCDEFGH') {
          for (let number = 1; number <= 10; number += 1) {
            const label = `${row}${number}`;
            seats.push({ label, taken: taken.has(label) });
          }
        }
        sendJson(response, 200, {
          showtime: {
            id: showtime.id, startsAt: showtime.starts_at, movieTitle: showtime.movie_title,
            screen: showtime.screen_name, format: showtime.format, priceKgs: showtime.price_kgs,
            seatsRemaining: showtime.seats_remaining,
          },
          seats,
        });
        return;
      }

      if (request.method === 'POST' && pathname === '/api/bookings') {
        const contentType = request.headers['content-type'] || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          sendError(response, 415, 'Send the booking as JSON.', 'unsupported_media_type');
          return;
        }
        const payload = await readJsonBody(request);
        const booking = createBooking(db, payload);
        sendJson(response, 201, { booking });
        return;
      }

      const bookingMatch = pathname.match(/^\/api\/bookings\/([a-zA-Z0-9-]+)$/);
      if (request.method === 'GET' && bookingMatch) {
        const code = bookingMatch[1].toUpperCase();
        const email = (url.searchParams.get('email') || '').trim().toLowerCase();
        if (!email || email.length > 160) {
          sendError(response, 400, 'Enter the email used for the booking.', 'email_required');
          return;
        }
        const booking = getBooking(db, code, email);
        if (!booking) {
          sendError(response, 404, 'We could not find a booking with that code and email.', 'booking_not_found');
          return;
        }
        sendJson(response, 200, { booking });
        return;
      }

      sendError(response, 404, 'API route not found.', 'route_not_found');
    } catch (error) {
      const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
      if (statusCode >= 500) console.error('API request failed:', error);
      if (!response.headersSent && !response.destroyed) {
        sendError(response, statusCode, statusCode === 500 ? 'Something went wrong. Please try again.' : error.message,
          statusCode === 409 ? 'seat_conflict' : statusCode === 413 ? 'body_too_large' : 'request_error');
      }
    }
  });

  server.on('close', () => db.close());
  server.database = db;
  return server;
}

if (require.main === module) {
  const server = createAppServer();
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`TAMASHA Cinema is listening on http://0.0.0.0:${port}`);
    console.log(`SQLite database: ${process.env.DATABASE_PATH || DEFAULT_DATABASE}`);
  });
}

module.exports = { createAppServer, initializeDatabase, dateKeyInBishkek };
