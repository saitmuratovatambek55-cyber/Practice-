'use strict';

const TIME_ZONE = 'Asia/Bishkek';
const ART_STYLES = new Set(['orbit', 'postcard', 'midnight', 'summer', 'mountain']);
const state = {
  movies: [],
  snacks: [],
  showtimes: [],
  selectedMovieId: null,
  selectedDate: dateKeyInBishkek(new Date()),
  selectedShowtime: null,
  selectedSeats: new Set(),
  snackQuantities: new Map(),
  activeGenre: 'all',
  searchTerm: '',
};
let showtimeRequest = 0;
let seatRequest = 0;
let toastTimeout;

const byId = (id) => document.getElementById(id);

function dateKeyInBishkek(date) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(dateKey, days) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function dateAtNoon(dateKey) {
  return new Date(`${dateKey}T12:00:00+06:00`);
}

function formatMoney(amount) {
  return `${new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 }).format(Number(amount) || 0)} сом`;
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function safeArt(value) {
  return ART_STYLES.has(value) ? value : 'orbit';
}

function runtimeLabel(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours}h ${String(rest).padStart(2, '0')}m`;
}

function dayLabel(dateKey) {
  if (dateKey === dateKeyInBishkek(new Date())) return 'Today';
  return new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE, weekday: 'short' }).format(dateAtNoon(dateKey));
}

function dateDescription(dateKey) {
  return new Intl.DateTimeFormat('en', {
    timeZone: TIME_ZONE, weekday: 'long', month: 'long', day: 'numeric',
  }).format(dateAtNoon(dateKey));
}

function timeLabel(value) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(value));
}

function dateTimeLabel(value) {
  return new Intl.DateTimeFormat('en', {
    timeZone: TIME_ZONE, weekday: 'short', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date(value));
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) },
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The cinema server returned an unexpected response. Please try again.');
  }
  if (!response.ok) {
    const error = new Error(payload?.error?.message || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.code = payload?.error?.code;
    throw error;
  }
  return payload;
}

function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.classList.add('visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('visible'), 2800);
}

function showFormError(element, message) {
  element.textContent = message;
  element.hidden = !message;
}

function renderFeaturedMovie() {
  if (!state.movies.length) return;
  const movie = state.movies.find((item) => item.featured) || state.movies[0];
  byId('heroMovie').innerHTML = escapeHtml(movie.title).replace(/\s+/, '<br>');
  byId('heroGenre').textContent = movie.genre.toUpperCase();
  byId('heroPoster').classList.remove(...[...ART_STYLES].map((style) => `art-${style}`));
  byId('heroPoster').classList.add(`art-${safeArt(movie.art)}`);
  byId('featuredCount').textContent = String(state.movies.length).padStart(2, '0');
  byId('featuredLink').addEventListener('click', (event) => {
    event.preventDefault();
    selectMovie(movie.id, true);
  });
}

function renderMovieSelect() {
  const select = byId('movieSelect');
  select.innerHTML = state.movies.map((movie) => (
    `<option value="${Number(movie.id)}">${escapeHtml(movie.title)} · from ${formatMoney(movie.basePriceKgs)}</option>`
  )).join('');
  if (state.selectedMovieId !== null) select.value = String(state.selectedMovieId);
}

function mainGenre(genre) {
  return String(genre).split(/[·,]/)[0].trim();
}

function renderGenreFilters() {
  const genres = [...new Set(state.movies.map((movie) => mainGenre(movie.genre)))];
  byId('genreFilters').innerHTML = [
    `<button class="filter-chip ${state.activeGenre === 'all' ? 'active' : ''}" type="button" data-genre="all" aria-pressed="${state.activeGenre === 'all'}">All films</button>`,
    ...genres.map((genre) => `<button class="filter-chip ${state.activeGenre === genre ? 'active' : ''}" type="button" data-genre="${escapeHtml(genre)}" aria-pressed="${state.activeGenre === genre}">${escapeHtml(genre)}</button>`),
  ].join('');
}

function filteredMovies() {
  const term = state.searchTerm.toLowerCase();
  return state.movies.filter((movie) => {
    const matchesGenre = state.activeGenre === 'all' || mainGenre(movie.genre) === state.activeGenre;
    const matchesSearch = !term || `${movie.title} ${movie.genre} ${movie.description}`.toLowerCase().includes(term);
    return matchesGenre && matchesSearch;
  });
}

function renderMovies() {
  const movies = filteredMovies();
  byId('emptyFilms').hidden = movies.length !== 0;
  if (!movies.length) {
    byId('movieGrid').innerHTML = '';
    return;
  }
  byId('movieGrid').innerHTML = movies.map((movie, index) => `
    <article class="movie-card">
      <div class="movie-art art-${safeArt(movie.art)}" aria-hidden="true">
        <span class="art-sheen"></span>
        <span class="poster-age">${escapeHtml(movie.ageRating)}</span>
        <span class="poster-serial">T / ${String(index + 1).padStart(2, '0')}</span>
        <div class="poster-art-title"><span>${escapeHtml(mainGenre(movie.genre))}</span><strong>${escapeHtml(movie.title)}</strong></div>
      </div>
      <div class="movie-details">
        <div class="movie-meta"><span>${escapeHtml(movie.genre)}</span><span class="meta-dot">✳</span><span>${runtimeLabel(movie.runtimeMinutes)}</span></div>
        <h3 title="${escapeHtml(movie.title)}">${escapeHtml(movie.title)}</h3>
        <p class="movie-description">${escapeHtml(movie.description)}</p>
        <div class="movie-card-bottom"><span class="from-price">TICKETS FROM<strong>${formatMoney(movie.basePriceKgs)}</strong></span><button class="movie-book-button" type="button" data-book-movie="${Number(movie.id)}">Showtimes&nbsp; ↗</button></div>
      </div>
    </article>
  `).join('');
}

function renderDateStrip() {
  const today = dateKeyInBishkek(new Date());
  const dates = Array.from({ length: 7 }, (_, offset) => shiftDateKey(today, offset));
  byId('dateStrip').innerHTML = dates.map((dateKey) => {
    const day = dateKey === today ? 'Today' : new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE, weekday: 'short' }).format(dateAtNoon(dateKey));
    const number = new Intl.DateTimeFormat('en', { timeZone: TIME_ZONE, day: 'numeric' }).format(dateAtNoon(dateKey));
    return `<button class="date-button ${state.selectedDate === dateKey ? 'active' : ''}" type="button" data-date="${dateKey}" aria-pressed="${state.selectedDate === dateKey}" aria-label="${escapeHtml(dateDescription(dateKey))}"><span>${escapeHtml(day)}</span><strong>${escapeHtml(number)}</strong></button>`;
  }).join('');
}

function resetSelectedScreening() {
  state.selectedShowtime = null;
  state.selectedSeats.clear();
  byId('seatFlow').hidden = true;
  byId('bookingError').hidden = true;
  renderShowtimes();
  updateOrderSummary();
}

async function loadShowtimes() {
  if (!state.selectedMovieId) return;
  const request = ++showtimeRequest;
  const params = new URLSearchParams({ date: state.selectedDate, movieId: String(state.selectedMovieId) });
  byId('showtimeCaption').textContent = `${dateDescription(state.selectedDate)} · Bishkek time`;
  byId('showtimeList').innerHTML = '<div class="loading-state">Checking the schedule <span class="loading-dots">···</span></div>';
  try {
    const data = await api(`/api/showtimes?${params}`);
    if (request !== showtimeRequest) return;
    state.showtimes = data.showtimes;
    renderShowtimes();
  } catch (error) {
    if (request !== showtimeRequest) return;
    byId('showtimeList').innerHTML = `<div class="no-showtimes"><strong>Schedule taking a breather.</strong><span>${escapeHtml(error.message)}</span></div>`;
  }
}

function renderShowtimes() {
  const container = byId('showtimeList');
  if (!state.showtimes.length) {
    container.innerHTML = `<div class="no-showtimes"><strong>No more screenings today.</strong><span>Try another date — the next good story is just around the corner.</span></div>`;
    return;
  }
  container.innerHTML = state.showtimes.map((showtime) => {
    const full = showtime.seatsRemaining === 0;
    const selected = state.selectedShowtime?.id === showtime.id;
    return `<button class="showtime-button ${selected ? 'active' : ''}" type="button" data-showtime="${Number(showtime.id)}" aria-pressed="${selected}" ${full ? 'disabled' : ''}>
      <strong>${timeLabel(showtime.startsAt)}</strong>
      <span class="showtime-meta"><span>${full ? 'FULL' : `${escapeHtml(showtime.screen)} · ${escapeHtml(showtime.format)}`}</span><span class="showtime-price">${full ? '—' : formatMoney(showtime.priceKgs)}</span></span>
    </button>`;
  }).join('');
}

function sortSeats(seats) {
  return [...seats].sort((first, second) => {
    const rowOrder = first.charCodeAt(0) - second.charCodeAt(0);
    return rowOrder || Number(first.slice(1)) - Number(second.slice(1));
  });
}

function renderSeatMap(seats) {
  const map = byId('seatMap');
  const seatByLabel = new Map(seats.map((seat) => [seat.label, seat]));
  map.innerHTML = [...'ABCDEFGH'].map((row) => `
    <div class="seat-row"><span class="seat-row-label">${row}</span><div class="seat-row-buttons">
      ${Array.from({ length: 10 }, (_, index) => {
        const label = `${row}${index + 1}`;
        const taken = seatByLabel.get(label)?.taken;
        const chosen = state.selectedSeats.has(label);
        return `<button class="seat-spot ${taken ? 'taken' : ''} ${chosen ? 'selected' : ''}" type="button" data-seat="${label}" aria-label="Seat ${label}${taken ? ', taken' : chosen ? ', selected' : ', available'}" aria-pressed="${chosen}" ${taken ? 'disabled' : ''}>${index + 1}</button>`;
      }).join('')}
    </div></div>
  `).join('');
}

async function chooseShowtime(showtime) {
  state.selectedShowtime = showtime;
  state.selectedSeats.clear();
  byId('bookingError').hidden = true;
  renderShowtimes();
  byId('seatFlow').hidden = false;
  byId('seatShowtimeDetail').textContent = `${showtime.movieTitle} · ${dateTimeLabel(showtime.startsAt)} · ${showtime.screen} · ${showtime.format}`;
  byId('seatMap').innerHTML = '<div class="loading-state">Checking which seats are yours to choose <span class="loading-dots">···</span></div>';
  updateOrderSummary();

  const request = ++seatRequest;
  try {
    const data = await api(`/api/showtimes/${showtime.id}/seats`);
    if (request !== seatRequest || state.selectedShowtime?.id !== showtime.id) return;
    state.selectedShowtime = { ...showtime, ...data.showtime };
    renderSeatMap(data.seats);
    updateOrderSummary();
    if (window.matchMedia('(max-width: 800px)').matches) {
      byId('seatFlow').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  } catch (error) {
    if (request !== seatRequest) return;
    byId('seatMap').innerHTML = `<div class="no-showtimes"><strong>Seat map unavailable.</strong><span>${escapeHtml(error.message)}</span></div>`;
  }
}

function renderSnackGrid() {
  const grid = byId('snackGrid');
  if (!state.snacks.length) {
    grid.innerHTML = '<div class="no-showtimes"><strong>The snack counter is closed.</strong><span>Please try again in a moment.</span></div>';
    return;
  }
  grid.innerHTML = state.snacks.map((snack) => {
    const quantity = state.snackQuantities.get(snack.id) || 0;
    const controls = quantity === 0
      ? `<button class="snack-stepper-add" type="button" data-snack-change="${Number(snack.id)}" data-delta="1" aria-label="Add ${escapeHtml(snack.name)}">+</button>`
      : `<button type="button" data-snack-change="${Number(snack.id)}" data-delta="-1" aria-label="Remove one ${escapeHtml(snack.name)}">−</button><output aria-label="Quantity">${quantity}</output><button type="button" data-snack-change="${Number(snack.id)}" data-delta="1" aria-label="Add one ${escapeHtml(snack.name)}">+</button>`;
    return `<article class="snack-card">
      <div class="snack-card-top"><span class="snack-icon" aria-hidden="true">${escapeHtml(snack.icon)}</span>${quantity ? `<span class="snack-in-cart" aria-label="${quantity} in your order">${quantity}</span>` : ''}</div>
      <div class="snack-copy"><h3>${escapeHtml(snack.name)}</h3><p>${escapeHtml(snack.description)}</p></div>
      <div class="snack-card-bottom"><span class="snack-price">${formatMoney(snack.priceKgs)}</span><div class="snack-stepper">${controls}</div></div>
    </article>`;
  }).join('');
}

function updateOrderSummary() {
  const count = state.selectedSeats.size;
  const seatPrice = state.selectedShowtime?.priceKgs || 0;
  const ticketTotal = count * seatPrice;
  const snacks = state.snacks.filter((snack) => (state.snackQuantities.get(snack.id) || 0) > 0);
  const snackTotal = snacks.reduce((total, snack) => total + snack.priceKgs * (state.snackQuantities.get(snack.id) || 0), 0);
  const total = ticketTotal + snackTotal;
  const seats = sortSeats(state.selectedSeats);

  byId('selectedSeatCount').textContent = count ? `${count} seat${count === 1 ? '' : 's'} selected` : 'No seats yet';
  byId('selectedSeatNames').textContent = seats.length ? seats.join(' · ') : 'Choose seats from the map.';
  byId('ticketSubtotal').textContent = formatMoney(ticketTotal);
  byId('orderTotal').textContent = formatMoney(total);
  byId('reserveButton').disabled = !count;
  byId('reserveButton').innerHTML = count
    ? `Demo checkout · ${formatMoney(total)} <span aria-hidden="true">→</span>`
    : 'Choose your seats <span aria-hidden="true">→</span>';

  byId('orderAddons').innerHTML = snacks.length
    ? snacks.map((snack) => {
      const quantity = state.snackQuantities.get(snack.id) || 0;
      return `<div class="addon-line"><span>${escapeHtml(snack.icon)} ${escapeHtml(snack.name)} × ${quantity}</span><span>${formatMoney(snack.priceKgs * quantity)}</span></div>`;
    }).join('')
    : '<span class="addon-empty">Snacks can be added below.</span>';
}

async function selectMovie(movieId, scrollToSchedule = false) {
  const movie = state.movies.find((item) => item.id === Number(movieId));
  if (!movie) return;
  state.selectedMovieId = movie.id;
  byId('movieSelect').value = String(movie.id);
  resetSelectedScreening();
  renderShowtimes();
  await loadShowtimes();
  if (scrollToSchedule) byId('tickets').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

async function handleBookingSubmit(event) {
  event.preventDefault();
  if (!state.selectedShowtime || !state.selectedSeats.size) {
    showFormError(byId('bookingError'), 'Choose at least one available seat first.');
    return;
  }
  const submit = byId('reserveButton');
  const original = submit.innerHTML;
  submit.disabled = true;
  submit.textContent = 'Simulating demo payment…';
  showFormError(byId('bookingError'), '');
  const payload = {
    showtimeId: state.selectedShowtime.id,
    seats: sortSeats(state.selectedSeats),
    name: byId('customerName').value.trim(),
    email: byId('customerEmail').value.trim(),
    phone: byId('customerPhone').value.trim(),
    paymentMethod: 'demo',
    snacks: state.snacks
      .map((snack) => ({ productId: snack.id, quantity: state.snackQuantities.get(snack.id) || 0 }))
      .filter((snack) => snack.quantity > 0),
  };

  try {
    const result = await api('/api/bookings', { method: 'POST', body: JSON.stringify(payload) });
    renderTicket(result.booking);
    state.selectedSeats.clear();
    state.snackQuantities.clear();
    byId('bookingForm').reset();
    renderSnackGrid();
    updateOrderSummary();
    try {
      const refresh = await api(`/api/showtimes/${state.selectedShowtime.id}/seats`);
      renderSeatMap(refresh.seats);
      state.selectedShowtime = { ...state.selectedShowtime, seatsRemaining: refresh.showtime.seatsRemaining };
      renderShowtimes();
    } catch { /* The reservation is already saved; do not invite a duplicate submission. */ }
    byId('ticketDialog').showModal();
  } catch (error) {
    showFormError(byId('bookingError'), error.message);
    if (error.status === 409 && state.selectedShowtime) {
      try {
        const refreshed = await api(`/api/showtimes/${state.selectedShowtime.id}/seats`);
        const nowTaken = new Set(refreshed.seats.filter((seat) => seat.taken).map((seat) => seat.label));
        for (const label of nowTaken) state.selectedSeats.delete(label);
        renderSeatMap(refreshed.seats);
        updateOrderSummary();
      } catch { /* keep the original seat map and let the guest retry */ }
    }
    submit.innerHTML = original;
  } finally {
    if (!byId('ticketDialog').open) submit.disabled = state.selectedSeats.size === 0;
  }
}

function renderTicket(booking) {
  byId('ticketHeading').innerHTML = "You're on the list<span class=\"heading-period\">.</span>";
  byId('receiptStatus').textContent = booking.status || 'CONFIRMED';
  byId('receiptMovie').textContent = booking.movieTitle;
  byId('receiptScreening').textContent = `${dateTimeLabel(booking.startsAt)} · ${booking.format}`;
  byId('receiptSeats').textContent = sortSeats(booking.seats).join(' · ');
  byId('receiptScreen').textContent = booking.screen;
  byId('receiptTotal').textContent = formatMoney(booking.totalKgs);
  byId('receiptCode').textContent = booking.code;
  const payment = booking.payment;
  byId('receiptPaymentStatus').textContent = payment?.status === 'SIMULATED'
    ? 'SIMULATED · NO CHARGE'
    : 'NO PAYMENT RECORD';
  byId('receiptPaymentReference').textContent = payment?.reference
    ? `Test reference · ${payment.reference}`
    : 'No payment reference stored';
  const snackLines = booking.snacks || [];
  byId('receiptSnacks').hidden = snackLines.length === 0;
  byId('receiptSnacks').innerHTML = snackLines.map((snack) => (
    `<div class="receipt-snack-row"><span>${escapeHtml(snack.icon)} ${escapeHtml(snack.name)} × ${snack.quantity}</span><span>${formatMoney(snack.unitPriceKgs * snack.quantity)}</span></div>`
  )).join('');
}

function openLookup() {
  byId('lookupError').hidden = true;
  byId('lookupDialog').showModal();
  window.setTimeout(() => byId('lookupCode').focus(), 40);
}

async function handleLookup(event) {
  event.preventDefault();
  const code = byId('lookupCode').value.trim().toUpperCase().replace(/\s+/g, '');
  const email = byId('lookupEmail').value.trim();
  const button = byId('lookupSubmit');
  const original = button.innerHTML;
  button.disabled = true;
  button.textContent = 'Looking it up…';
  showFormError(byId('lookupError'), '');
  try {
    const result = await api(`/api/bookings/${encodeURIComponent(code)}?email=${encodeURIComponent(email)}`);
    renderTicket(result.booking);
    byId('lookupDialog').close();
    byId('ticketHeading').innerHTML = 'Welcome back<span class="heading-period">.</span>';
    byId('ticketDialog').showModal();
  } catch (error) {
    showFormError(byId('lookupError'), error.message);
  } finally {
    button.disabled = false;
    button.innerHTML = original;
  }
}

function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function setupEvents() {
  byId('movieSelect').addEventListener('change', (event) => selectMovie(Number(event.target.value)));
  byId('dateStrip').addEventListener('click', async (event) => {
    const button = event.target.closest('[data-date]');
    if (!button || button.dataset.date === state.selectedDate) return;
    state.selectedDate = button.dataset.date;
    renderDateStrip();
    resetSelectedScreening();
    await loadShowtimes();
  });
  byId('showtimeList').addEventListener('click', (event) => {
    const button = event.target.closest('[data-showtime]');
    if (!button || button.disabled) return;
    const showtime = state.showtimes.find((item) => item.id === Number(button.dataset.showtime));
    if (showtime) chooseShowtime(showtime);
  });
  byId('seatMap').addEventListener('click', (event) => {
    const button = event.target.closest('[data-seat]');
    if (!button || button.disabled) return;
    const label = button.dataset.seat;
    if (state.selectedSeats.has(label)) state.selectedSeats.delete(label);
    else if (state.selectedSeats.size >= 10) {
      showToast('A reservation can include up to 10 seats.');
      return;
    } else state.selectedSeats.add(label);
    button.classList.toggle('selected', state.selectedSeats.has(label));
    button.setAttribute('aria-pressed', String(state.selectedSeats.has(label)));
    button.setAttribute('aria-label', `Seat ${label}, ${state.selectedSeats.has(label) ? 'selected' : 'available'}`);
    byId('bookingError').hidden = true;
    updateOrderSummary();
  });
  byId('changeShowtime').addEventListener('click', () => {
    resetSelectedScreening();
    byId('showtimeList').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  byId('movieGrid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-book-movie]');
    if (button) selectMovie(Number(button.dataset.bookMovie), true);
  });
  byId('genreFilters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-genre]');
    if (!button) return;
    state.activeGenre = button.dataset.genre;
    renderGenreFilters();
    renderMovies();
  });
  byId('movieSearch').addEventListener('input', (event) => {
    state.searchTerm = event.target.value.trim();
    renderMovies();
  });
  byId('snackGrid').addEventListener('click', (event) => {
    const button = event.target.closest('[data-snack-change]');
    if (!button) return;
    const id = Number(button.dataset.snackChange);
    const product = state.snacks.find((snack) => snack.id === id);
    if (!product) return;
    const nextQuantity = Math.min(10, Math.max(0, (state.snackQuantities.get(id) || 0) + Number(button.dataset.delta)));
    if (nextQuantity) state.snackQuantities.set(id, nextQuantity);
    else state.snackQuantities.delete(id);
    renderSnackGrid();
    updateOrderSummary();
    showToast(nextQuantity ? `${product.name} added to your night.` : `${product.name} removed from your order.`);
  });
  byId('bookingForm').addEventListener('submit', handleBookingSubmit);
  byId('lookupForm').addEventListener('submit', handleLookup);
  byId('openLookup').addEventListener('click', openLookup);
  byId('footerLookup').addEventListener('click', openLookup);
  document.querySelectorAll('[data-close-lookup]').forEach((button) => button.addEventListener('click', () => byId('lookupDialog').close()));
  document.querySelectorAll('[data-close-ticket]').forEach((button) => button.addEventListener('click', () => byId('ticketDialog').close()));
  byId('printTicket').addEventListener('click', () => window.print());
  closeOnBackdrop(byId('lookupDialog'));
  closeOnBackdrop(byId('ticketDialog'));
  byId('menuToggle').addEventListener('click', () => {
    const expanded = byId('menuToggle').getAttribute('aria-expanded') === 'true';
    byId('menuToggle').setAttribute('aria-expanded', String(!expanded));
    byId('menuToggle').setAttribute('aria-label', expanded ? 'Open navigation' : 'Close navigation');
    document.querySelector('.main-nav').classList.toggle('open', !expanded);
  });
  document.querySelectorAll('.main-nav a').forEach((link) => link.addEventListener('click', () => {
    document.querySelector('.main-nav').classList.remove('open');
    byId('menuToggle').setAttribute('aria-expanded', 'false');
    byId('menuToggle').setAttribute('aria-label', 'Open navigation');
  }));
}

async function initialize() {
  byId('yearNow').textContent = String(new Date().getFullYear());
  setupEvents();
  renderDateStrip();
  try {
    const [movieData, snackData] = await Promise.all([api('/api/movies'), api('/api/snacks')]);
    state.movies = movieData.movies;
    state.snacks = snackData.snacks;
    if (!state.movies.length) throw new Error('There are no films in the cinema schedule yet.');
    state.selectedMovieId = (state.movies.find((movie) => movie.featured) || state.movies[0]).id;
    renderFeaturedMovie();
    renderMovieSelect();
    renderGenreFilters();
    renderMovies();
    renderSnackGrid();
    updateOrderSummary();
    await loadShowtimes();
  } catch (error) {
    byId('movieGrid').innerHTML = `<div class="no-showtimes"><strong>We couldn't reach the cinema.</strong><span>${escapeHtml(error.message)} Check that the site server is running and reload.</span></div>`;
    byId('showtimeList').innerHTML = '<div class="no-showtimes"><strong>Schedule unavailable.</strong><span>Try refreshing in a moment.</span></div>';
    byId('snackGrid').innerHTML = '<div class="no-showtimes"><strong>Snack counter unavailable.</strong><span>Try refreshing in a moment.</span></div>';
  }
}

initialize();
