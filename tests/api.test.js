'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createAppServer, dateKeyInBishkek } = require('../server');

async function startTestServer(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'tamasha-test-'));
  const server = createAppServer({ databasePath: path.join(directory, 'cinema.sqlite') });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  t.after(async () => {
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return baseUrl;
}

function nextDateKey() {
  const [year, month, day] = dateKeyInBishkek().split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

test('health, movie catalogue and upcoming showtimes are served by the app', async (t) => {
  const baseUrl = await startTestServer(t);
  const health = await fetch(`${baseUrl}/api/health`).then((response) => response.json());
  assert.equal(health.status, 'ok');
  assert.equal(health.timeZone, 'Asia/Bishkek');
  assert.equal(health.paymentMode, 'demo');
  assert.equal((await fetch(`${baseUrl}/server.js`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/.git/config`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/server.js`, { method: 'HEAD' })).status, 404);

  const { movies } = await fetch(`${baseUrl}/api/movies`).then((response) => response.json());
  assert.equal(movies.length, 5);
  assert.equal(movies[0].title, 'Beyond the Orbit');

  const { showtimes } = await fetch(`${baseUrl}/api/showtimes?date=${nextDateKey()}&movieId=${movies[0].id}`).then((response) => response.json());
  assert.ok(showtimes.length > 0);
  assert.equal(showtimes[0].movieTitle, movies[0].title);
  assert.ok(showtimes[0].priceKgs > 0);
});

test('a booking reserves seats, includes snacks, and can only be looked up with its email', async (t) => {
  const baseUrl = await startTestServer(t);
  const { movies } = await fetch(`${baseUrl}/api/movies`).then((response) => response.json());
  const { showtimes } = await fetch(`${baseUrl}/api/showtimes?date=${nextDateKey()}&movieId=${movies[0].id}`).then((response) => response.json());
  const showtime = showtimes[0];
  assert.ok(showtime);
  const seatResponse = await fetch(`${baseUrl}/api/showtimes/${showtime.id}/seats`).then((response) => response.json());
  const seatLabels = seatResponse.seats.slice(0, 2).map((seat) => seat.label);
  const { snacks } = await fetch(`${baseUrl}/api/snacks`).then((response) => response.json());

  const payload = {
    showtimeId: showtime.id,
    seats: seatLabels,
    paymentMethod: 'demo',
    name: 'Aida Example',
    email: 'aida@example.com',
    phone: '+996 555 010 010',
    snacks: [{ productId: snacks[0].id, quantity: 2 }],
  };
  const createdResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal(createdResponse.status, 201);
  const { booking } = await createdResponse.json();
  assert.match(booking.code, /^TM-[A-F0-9]{16}$/);
  assert.deepEqual(booking.seats, seatLabels);
  assert.equal(booking.snacks[0].quantity, 2);
  assert.equal(booking.totalKgs, showtime.priceKgs * 2 + snacks[0].priceKgs * 2);
  assert.equal(booking.payment.provider, 'demo');
  assert.equal(booking.payment.status, 'SIMULATED');
  assert.equal(booking.payment.realCharge, false);
  assert.match(booking.payment.reference, /^DEMO-[A-F0-9]{16}$/);
  assert.equal('cardDetails' in booking, false);

  const duplicateResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...payload, name: 'Another Guest', email: 'other@example.com' }),
  });
  assert.equal(duplicateResponse.status, 409);

  const wrongEmail = await fetch(`${baseUrl}/api/bookings/${booking.code}?email=wrong@example.com`);
  assert.equal(wrongEmail.status, 404);
  const lookupResponse = await fetch(`${baseUrl}/api/bookings/${booking.code}?email=AIDA%40EXAMPLE.COM`);
  assert.equal(lookupResponse.status, 200);
  const found = await lookupResponse.json();
  assert.equal(found.booking.code, booking.code);
  assert.equal(found.booking.status, 'CONFIRMED');
  assert.equal(found.booking.payment.status, 'SIMULATED');
  assert.equal(found.booking.payment.reference, booking.payment.reference);

  const updatedSeats = await fetch(`${baseUrl}/api/showtimes/${showtime.id}/seats`).then((response) => response.json());
  for (const seat of seatLabels) assert.equal(updatedSeats.seats.find((item) => item.label === seat).taken, true);
});

test('invalid booking input and malformed dates are rejected cleanly', async (t) => {
  const baseUrl = await startTestServer(t);
  const invalidDate = await fetch(`${baseUrl}/api/showtimes?date=2026-02-30`);
  assert.equal(invalidDate.status, 400);

  const invalidBooking = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ showtimeId: 1, seats: ['Z99'], paymentMethod: 'demo', name: '', email: 'not-an-email' }),
  });
  assert.equal(invalidBooking.status, 400);

  const cardDataResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentMethod: 'demo', cardNumber: '4111111111111111' }),
  });
  assert.equal(cardDataResponse.status, 400);

  const realProviderResponse = await fetch(`${baseUrl}/api/bookings`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paymentMethod: 'stripe' }),
  });
  assert.equal(realProviderResponse.status, 400);
});
