# TAMASHA Cinema

A responsive, full-stack cinema website for a Bishkek cinema. Guests can explore a sample film lineup, see local showtimes, choose seats, add snacks, reserve tickets, and look up a booking later. Showtimes, seat availability, snack orders, and reservations are stored in SQLite.

## Run locally

Requires Node.js 22.13 or newer (uses Node's built-in `node:sqlite`; no npm packages are required).

```sh
npm start
```

Then open <http://localhost:3000>. For auto-restart while editing, use `npm run dev`. The SQLite database is created and seeded at `data/cinema.sqlite` on first run; that file is intentionally ignored by Git.

Run the API tests with:

```sh
npm test
```

## What is included

- Responsive movie catalogue and a date-based showtime picker.
- Live seat availability, server-side seat collision protection, and booking confirmation codes.
- Customer and ticket records, plus optional snack add-ons, persisted in SQLite.
- Booking lookup using the confirmation code and the email used at checkout.
- Local defaults for Bishkek (`Asia/Bishkek`) and Kyrgyz som (KGS).
- JSON endpoints under `/api`; `GET /api/health` is useful for a quick check.

## Before using for a real cinema

The movies, prices, venue name, screen schedule, and snacks are clearly sample data in `server.js`. Replace them with the cinema's actual catalogue and schedule. This is a reservation demo: it does **not** process payments, send email/SMS, or issue a barcode/QR ticket. Add a payment provider, customer-notification service, production hosting, backups, and the cinema's privacy/terms information before accepting real customers. The included demo booking lookup is intentionally limited to the booking code plus the matching email.

## Useful API routes

- `GET /api/movies`
- `GET /api/snacks`
- `GET /api/showtimes?date=YYYY-MM-DD&movieId=1`
- `GET /api/showtimes/:id/seats`
- `POST /api/bookings`
- `GET /api/bookings/:code?email=name@example.com`
- `GET /api/health`
