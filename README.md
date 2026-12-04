# TAMASHA Cinema

A responsive, full-stack cinema website for a Bishkek cinema. Guests can explore a sample film lineup, see local showtimes, choose seats, add snacks, complete a clearly labeled demo checkout, and look up a booking later. Showtimes, seat availability, snack orders, reservations, and simulated payment references are stored in SQLite.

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
- Demo checkout that records a simulated payment reference but never collects card details or charges money.
- Booking lookup using the confirmation code and the email used at checkout.
- Local defaults for Bishkek (`Asia/Bishkek`) and Kyrgyz som (KGS).
- JSON endpoints under `/api`; `GET /api/health` is useful for a quick check.

## Before using for a real cinema

The movies, prices, venue name, screen schedule, and snacks are clearly sample data in `server.js`. Replace them with the cinema's actual catalogue and schedule. Checkout is **demo only**: it writes a `SIMULATED` payment record and reference, but does not connect to a Kyrgyz payment provider, collect card details, or charge money. Before real sales, integrate the cinema's chosen bank/acquirer using its official hosted checkout/API, configure secrets outside source control, and add notification services, rate limiting, production backups, and privacy/terms information. The included booking lookup is intentionally limited to the booking code plus the matching email.

## Useful API routes

- `GET /api/movies`
- `GET /api/snacks`
- `GET /api/showtimes?date=YYYY-MM-DD&movieId=1`
- `GET /api/showtimes/:id/seats`
- `POST /api/bookings` (set `paymentMethod` to `"demo"`)
- `GET /api/bookings/:code?email=name@example.com`
- `GET /api/health`
