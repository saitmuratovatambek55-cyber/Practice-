/* =========================================================================
   Booking: орун тандоо → төлөм → билет (QR)
   ========================================================================= */
'use strict';

const Booking = {
  /* кэштелген абал */
  selected: new Set(),
  st: null,
  filmShows: [],

  async start(app, args) {
    const sid = +(Array.isArray(args) ? args[0] : args);
    if (!sid) { location.hash = '#/showtimes'; return; }
    Booking.selected = new Set();
    app.innerHTML = `<div class="wrap" style="padding:44px 0"><div class="skel" style="height:460px"></div></div>`;
    const st = await API.get('/showtimes/' + sid);
    Booking.st = st;

    // ошол фильмдин башка сеанстары
    let sameFilm = [];
    try {
      const r = await API.get(`/showtimes?film_slug=${encodeURIComponent(st.film_slug)}&date=${st.starts_at.slice(0, 10)}`);
      sameFilm = r.items;
    } catch (e) {}
    Booking.filmShows = sameFilm;

    const premiumFrom = st.rows - 1;
    app.innerHTML = `
    <div class="wrap" style="padding:30px 0 10px">
      <div class="small muted" style="margin-bottom:16px">
        <a href="#/film/${esc(st.film_slug)}" style="color:var(--gold-2)">${esc(st.title_ky)}</a> / ${t('chooseSeats')}
      </div>
      <div class="film-layout" style="grid-template-columns:1fr 380px;gap:34px;align-items:start">
        <div>
          <div class="panel">
            <div class="spread" style="flex-wrap:wrap;gap:14px">
              <div class="row" style="gap:14px;align-items:flex-start">
                <img src="${esc(st.poster)}" alt="" style="width:72px;border-radius:10px">
                <div>
                  <h1 class="serif" style="font-size:clamp(22px,2.6vw,32px)">${esc(st.title_ky)}</h1>
                  <div class="muted small" style="margin-top:6px">${esc(st.cinema_name)} · ${esc(st.hall_name)} · ${esc(st.format)}</div>
                  <div class="row small" style="margin-top:8px;gap:8px;flex-wrap:wrap">
                    <span class="chip" style="pointer-events:none">📅 ${fmtDate(st.starts_at, { full: true })}</span>
                    <span class="chip" style="pointer-events:none">🕐 ${fmtDate(st.starts_at, { time: true })}</span>
                    <span class="chip" style="pointer-events:none">🗣 ${esc(st.subtitle_lang)}</span>
                    <span class="chip" style="pointer-events:none">${st.age_rating}</span>
                  </div>
                </div>
              </div>
              ${sameFilm.length > 1 ? `<select class="select-mini" id="switch-show">
                ${sameFilm.map(s => `<option value="${s.id}" ${s.id === st.id ? 'selected' : ''}>${fmtDate(s.starts_at, { time: true })} · ${esc(s.hall_name)} · ${money(s.price)}</option>`).join('')}
              </select>` : ''}
            </div>
          </div>

          <div class="panel" style="margin-top:18px">
            <div class="screen"><span>${t('screen')}</span></div>
            <div class="hall" id="hall"><div class="hall-grid" id="hall-grid"></div></div>
            <div class="legend">
              <span><i style="background:#1d222b;border:1px solid #3b4553"></i>${t('legendFree')}</span>
              <span><i style="background:var(--gold)"></i>${t('legendSelected')}</span>
              <span><i style="background:#2a2626;border:1px solid #3a3030"></i>${t('legendTaken')}</span>
              <span><i style="background:#1d222b;border:1px solid #6d5a2e"></i>${t('legendPremium')} ${money(st.price_premium)}</span>
            </div>
            <p class="small muted center" style="margin:6px 0 0">Максимум 8 орун · ${money(st.price)} / ${t('seat')}</p>
          </div>
        </div>

        <aside class="summary" id="summary"></aside>
      </div>
    </div>`;

    if ($('#switch-show')) $('#switch-show').onchange = e => location.hash = '#/book/' + e.target.value;

    // орундарды чийүү
    const grid = $('#hall-grid');
    const cols = st.seats_per_row;
    const aisleAfter = cols >= 12 ? [Math.floor(cols / 2)] : [];
    grid.style.gridTemplateColumns = `22px repeat(${cols}, 26px)`;
    let html = '';
    for (let r = 1; r <= st.rows; r++) {
      html += `<div class="row-label">${r}</div>`;
      for (let c = 1; c <= cols; c++) {
        const key = `${r}-${c}`;
        const status = st.sold[key];
        const blocked = st.blocked.includes(key);
        const premium = r >= premiumFrom;
        const cls = ['seat', status === 'sold' ? 'taken' : status === 'held' ? 'blocked' : blocked ? 'blocked' : '',
          premium ? 'premium' : '', Booking.selected.has(key) ? 'selected' : ''].filter(Boolean).join(' ');
        html += `<button class="${cls}" data-seat="${key}" data-r="${r}" data-c="${c}"
          ${status || blocked ? 'disabled' : ''} title="${t('row')} ${r}, ${t('seat')} ${c}${premium ? ' · premium' : ''}"
          aria-label="${t('row')} ${r} ${t('seat')} ${c}">${status ? '' : c}</button>`;
        if (aisleAfter.includes(c)) html += `<div class="aisle" aria-hidden="true"></div>`;
      }
    }
    grid.innerHTML = html;
    $$('#hall-grid .seat:not([disabled])').forEach(btn => btn.onclick = () => toggleSeat(btn));
    renderSummary();
  },

};

function seatPrice(st, seat) {
  if (!/^\d+-\d+$/.test(String(seat))) return st.price;
  const r = +seat.split('-')[0];
  return r >= st.rows - 1 ? st.price_premium : st.price;
}

function toggleSeat(btn) {
  const st = Booking.st;
  const key = btn.dataset.seat;
  if (!key) return;
  if (Booking.selected.has(key)) {
    Booking.selected.delete(key);
    btn.classList.remove('selected');
  } else {
    if (Booking.selected.size >= 8) { toast('Бир заказда эң көп 8 орун', 'bad'); return; }
    Booking.selected.add(key);
    btn.classList.add('selected');
  }
  renderSummary();
}

function renderSummary() {
  const st = Booking.st;
  const seats = [...Booking.selected].sort((a, b) => {
    const [ar, ac] = a.split('-').map(Number), [br, bc] = b.split('-').map(Number);
    return ar - br || ac - bc;
  });
  const subtotal = seats.reduce((s, k) => s + seatPrice(st, k), 0);
  const fee = seats.length ? st.service_fee : 0;
  const count = seats.length;
  const rows = [...new Set(seats.map(s => s.split('-')[0]))];
  const user = State.user;

  $('#summary').innerHTML = `
    <div class="panel">
      <div class="spread"><h3 style="font-size:16px">${t('orderSummary')}</h3>
        <span class="small muted">${t('holdNote')}</span></div>
      <div class="stack" style="margin-top:16px">
        <div class="line"><span>${t('subtotal')} (${count})</span><b>${money(subtotal)}</b></div>
        <div class="line"><span>${t('serviceFee')}</span><b>${money(fee)}</b></div>
        <div class="line" style="color:var(--text);font-size:13px">
          <span>${t('row')}</span><b>${rows.join(', ') || '—'}</b></div>
        <div class="line" style="color:var(--text);font-size:13px">
          <span>${t('seatsSelected')}</span><b>${seats.join(', ') || '—'}</b></div>
        <div class="total"><span>${t('total')}</span><b>${money(subtotal + fee)}</b></div>
      </div>

      <form id="contact-form" class="stack" style="margin-top:16px">
        <label class="field"><span>${t('email')} *</span>
          <input name="email" type="email" required value="${esc(user?.email || '')}" placeholder="siz@mail.kg"></label>
        <label class="field"><span>${t('phone')}</span>
          <input name="phone" type="tel" placeholder="+996 700 12 34 56"></label>
        <label class="field"><span>${t('promo')}</span>
          <div class="row" style="gap:6px"><input name="promo" placeholder="KINO10" style="text-transform:uppercase">
          <span class="small muted" id="promo-hint"></span></div></label>
      </form>

      <button class="btn btn-primary btn-block" id="to-pay" style="margin-top:14px" ${count ? '' : 'disabled'}>
        ${t('continuePay')} →</button>
      ${count ? '' : `<p class="small muted center" style="margin:8px 0 0">${t('pickSeats')}</p>`}
      ${!user ? `<p class="small muted center" style="margin:8px 0 0">Конок катары сатып алсаңыз болот</p>` : ''}
    </div>
    <div class="panel" style="padding:14px 18px">
      <div class="row" style="gap:10px;align-items:flex-start">
        <span style="font-size:18px">🔒</span>
        <p class="small muted" style="margin:0">Төлөм коопсуз. Орундар 12 мүнөткө кармалат, төлөнбөсө автоматтык бошотулат.</p>
      </div>
    </div>`;

  $$('#hall-grid .seat.selected').forEach(() => {});
  const btn = $('#to-pay');
  if (btn) btn.onclick = createOrder;
}

async function createOrder() {
  const st = Booking.st;
  const seats = [...Booking.selected].filter(s => /^\d+-\d+$/.test(String(s)));
  if (!seats.length) return;
  const form = $('#contact-form');
  const fd = new FormData(form);
  const btn = $('#to-pay');
  btn.disabled = true; btn.textContent = t('processing');
  try {
    const order = await API.post('/orders', {
      showtime_id: st.id, seats,
      email: (fd.get('email') || '').toString().trim(),
      phone: (fd.get('phone') || '').toString().trim(),
      promo: (fd.get('promo') || '').toString().trim(),
    });
    location.hash = '#/checkout/' + order.code;
  } catch (e) {
    toast(e.message, 'bad');
    if (e.status === 409) {
      // орундар жаңыртылат
      const fresh = await API.get('/showtimes/' + st.id);
      Booking.st = fresh;
      Booking.selected.clear();
      Pages.seatRefresh?.();
      location.hash = '#/book/' + st.id;
      Router.render();
    } else {
      btn.disabled = false; btn.textContent = t('continuePay') + ' →';
    }
  }
}

/* ------------------------------- Төлөм --------------------------------- */
Booking.checkout = async function (app, code) {
  app.innerHTML = `<div class="wrap" style="padding:44px 0"><div class="skel" style="height:420px"></div></div>`;
  const order = await API.get('/orders/' + encodeURIComponent(code));
  if (order.status === 'paid') { location.hash = '#/order/' + order.code; return; }
  if (order.status !== 'pending' || order.expired) {
    app.innerHTML = `<div class="wrap section"><div class="panel center">
      <h2>${t('orderExpired')}</h2>
      <p class="muted">${t('orderCode')}: <b class="mono">${esc(order.code)}</b></p>
      <a class="btn btn-primary" href="#/showtimes">${t('showtimes')} →</a></div></div>`;
    return;
  }
  const s = order.showtime;
  const methods = [
    ['card', '💳', 'Банк картасы', 'Visa · Mastercard · Элкарт'],
    ['elcart', '🇰🇬', 'Elcart', 'Улуттук төлөм системасы'],
    ['obank', '📱', 'O!Bank', 'MBank тиркемеси'],
    ['demo', '🧪', 'Демо-төлөм', 'Сыноо режими'],
  ];
  let method = 'card';

  app.innerHTML = `
  <div class="wrap" style="padding:30px 0">
    <div class="steps" style="margin-bottom:20px">
      <span>${t('chooseSeats')}</span><span class="sep"></span><b>${t('payment')}</b><span class="sep"></span><span>${t('yourTickets')}</span>
    </div>
    <div class="film-layout" style="grid-template-columns:1fr 380px;gap:34px;align-items:start">
      <div class="panel">
        <div class="spread">
          <h2 style="font-size:20px">${t('payMethods')}</h2>
          <span class="chip" style="pointer-events:none" id="hold-timer">⏳ 12:00</span>
        </div>
        <div class="pay-methods" style="margin-top:16px" id="methods">
          ${methods.map(([id, ico, name, sub]) => `<button class="pay-opt ${id === method ? 'active' : ''}" data-m="${id}">
            <span class="ico" style="font-size:15px">${ico}</span>
            <span><b style="display:block;font-size:13.5px">${name}</b><span class="small muted">${sub}</span></span></button>`).join('')}
        </div>

        <div id="method-body" style="margin-top:20px"></div>

        <div class="row" style="margin-top:20px;gap:10px;align-items:flex-start">
          <span>🔒</span>
          <p class="small muted" style="margin:0">${t('paymentDemo')}. Тест карта: <b class="mono" style="color:var(--gold-2)">4242 4242 4242 4242</b>,
            мөөнөтү каалаган келечектеги күн, CVC — каалаган 3 сан.</p>
        </div>
      </div>

      <aside class="summary">
        <div class="panel">
          <div class="row" style="gap:12px;align-items:flex-start">
            <img src="${esc(s.poster)}" alt="" style="width:58px;border-radius:8px">
            <div><b>${esc(s.title_ky)}</b>
              <div class="muted small">${esc(s.cinema_name)} · ${esc(s.hall_name)}</div>
              <div class="muted small">${fmtDate(s.starts_at, { full: true })} · ${fmtDate(s.starts_at, { time: true })}</div>
            </div>
          </div>
          <div class="stack" style="margin-top:16px;border-top:1px dashed #333c49;padding-top:14px">
            <div class="line"><span>${t('orderCode')}</span><b class="mono">${esc(order.code)}</b></div>
            <div class="line"><span>${t('seatsSelected')}</span><b>${order.seats.join(', ')}</b></div>
            <div class="line"><span>${t('subtotal')}</span><b>${money(order.subtotal)}</b></div>
            ${order.discount ? `<div class="line" style="color:#6fdca0"><span>${t('discount')} ${order.promo ? '· ' + esc(order.promo) : ''}</span><b>−${money(order.discount)}</b></div>` : ''}
            <div class="line"><span>${t('serviceFee')}</span><b>${money(order.fee)}</b></div>
            <div class="total"><span>${t('total')}</span><b>${money(order.total)}</b></div>
          </div>
          <p class="small muted" style="margin:12px 0 0">${t('holdNote')}</p>
        </div>
        <a class="btn btn-ghost btn-block" href="#/book/${s.id}">← ${t('back')}</a>
      </aside>
    </div>
  </div>`;

  // карта формасы
  const cardForm = () => `
    <div class="pred">
      <div class="card-preview" style="max-width:380px">
        <div class="spread"><span class="chip-i"></span><span style="font-weight:800;letter-spacing:.1em;font-size:13px;color:#dfe3e8">KINO.KG</span></div>
        <div class="num" id="card-num-view">•••• •••• •••• ••••</div>
        <div class="spread small" style="color:#9aa2ae">
          <span id="card-name-view">АТЫ-ЖӨНҮ</span><span id="card-exp-view">ММ/ЖЖ</span></div>
      </div>
      <div class="form-grid" style="margin-top:16px">
        <label class="field wide"><span>${t('cardNumber')}</span>
          <input id="card-number" inputmode="numeric" placeholder="4242 4242 4242 4242" autocomplete="cc-number" maxlength="23"></label>
        <label class="field"><span>${t('expiry')}</span>
          <input id="card-exp" placeholder="12/29" autocomplete="cc-exp" maxlength="5"></label>
        <label class="field"><span>${t('cvc')}</span>
          <input id="card-cvc" inputmode="numeric" placeholder="123" autocomplete="cc-csc" maxlength="4" type="password"></label>
        <label class="field wide"><span>Картадагы ат</span>
          <input id="card-holder" placeholder="AIBEK ASANOV" autocomplete="cc-name"></label>
      </div>
    </div>`;

  const renderMethod = () => {
    const body = $('#method-body');
    if (method === 'card') body.innerHTML = cardForm();
    else if (method === 'elcart' || method === 'obank') {
      body.innerHTML = `<div class="panel" style="background:#0f1217;border-color:#333c49">
        <div class="row" style="gap:14px;align-items:flex-start">
          <div class="ico" style="width:44px;height:34px;border-radius:8px;background:#232a34;display:grid;place-items:center">${method === 'elcart' ? '🇰🇬' : '📱'}</div>
          <div><b>${method === 'elcart' ? 'Elcart төлөм барагында улантасыз' : 'O!Bank / MBank аркылуу төлөйсүз'}</b>
          <p class="small muted" style="margin:6px 0 0">Демо режим: «${t('payNow')}» басканда төлөм ийгиликтүү болуп эсептелет.</p></div>
        </div></div>`;
    } else body.innerHTML = `<div class="panel" style="background:#0f1217;border-color:#333c49">
      <b>Демо-төлөм</b><p class="small muted" style="margin:6px 0 0">Карта талаасыз төлөм имитациясы. Билет дароо чыгарылат.</p></div>`;

    if (method === 'card') {
      const numInput = $('#card-number'), expInput = $('#card-exp'), holder = $('#card-holder');
      numInput.oninput = () => {
        let v = numInput.value.replace(/\D/g, '').slice(0, 19);
        numInput.value = v.replace(/(.{4})/g, '$1 ').trim();
        $('#card-num-view').textContent = (v.padEnd(16, '•').match(/.{1,4}/g) || []).join(' ');
      };
      expInput.oninput = () => {
        let v = expInput.value.replace(/\D/g, '').slice(0, 4);
        if (v.length >= 3) v = v.slice(0, 2) + '/' + v.slice(2);
        expInput.value = v;
        $('#card-exp-view').textContent = v || 'ММ/ЖЖ';
      };
      holder.oninput = () => { $('#card-name-view').textContent = (holder.value || 'АТЫ-ЖӨНҮ').toUpperCase().slice(0, 22); };
    }
  };

  $$('#methods .pay-opt').forEach(b => b.onclick = () => {
    method = b.dataset.m;
    $$('#methods .pay-opt').forEach(x => x.classList.toggle('active', x === b));
    renderMethod();
  });
  renderMethod();

  // «Төлөө» баскычы
  const payBtn = document.createElement('button');
  payBtn.className = 'btn btn-primary btn-block';
  payBtn.style.marginTop = '20px';
  payBtn.textContent = `${t('payNow')} · ${money(order.total)}`;
  $('#method-body').after(payBtn);

  payBtn.onclick = async () => {
    const payload = { method };
    if (method === 'card') {
      payload.card = {
        number: $('#card-number').value, expiry: $('#card-exp').value,
        cvc: $('#card-cvc').value, holder: $('#card-holder').value,
      };
    }
    payBtn.disabled = true; payBtn.textContent = t('processing');
    try {
      const res = await API.post(`/orders/${encodeURIComponent(order.code)}/pay`, payload);
      if (res.redirect_url) {
        toast('Төлөм шлюзуна өтүү…');
        location.href = res.redirect_url;
        return;
      }
      toast(t('orderPaid'), 'ok');
      location.hash = '#/order/' + order.code;
    } catch (e) {
      toast(e.message, 'bad');
      payBtn.disabled = false; payBtn.textContent = `${t('payNow')} · ${money(order.total)}`;
    }
  };

  // кармоо таймери
  const expires = new Date(order.expires_at).getTime();
  const timer = setInterval(() => {
    const left = Math.max(0, expires - Date.now());
    const el = $('#hold-timer');
    if (!el) return clearInterval(timer);
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    el.textContent = `⏳ ${pad(m)}:${pad(s)}`;
    if (left <= 0) { clearInterval(timer); el.textContent = '⏳ 00:00'; toast(t('orderExpired'), 'bad'); }
  }, 1000);
  window.addEventListener('hashchange', () => clearInterval(timer), { once: true });
};

/* ------------------------------ Билет бети ----------------------------- */
Booking.order = async function (app, code) {
  app.innerHTML = `<div class="wrap" style="padding:44px 0"><div class="skel" style="height:360px"></div></div>`;
  let order;
  try { order = await API.get('/orders/' + encodeURIComponent(code)); }
  catch (e) {
    app.innerHTML = `<div class="wrap section">${emptyState('Заказ табылган жок', '🧾')}</div>`;
    return;
  }
  if (order.status === 'pending') { location.hash = '#/checkout/' + order.code; return; }
  const s = order.showtime;
  const paid = order.status === 'paid';
  const view = `<div class="wrap" style="padding:34px 0">
    <div class="center" style="margin-bottom:26px">
      <div style="font-size:46px">${paid ? '🎉' : '⚠️'}</div>
      <h1 class="serif" style="font-size:clamp(26px,3.4vw,40px);margin:10px 0 6px">
        ${paid ? t('orderPaid') : statusBadge(order.status)}</h1>
      <p class="muted">${t('confirmEmail')}</p>
    </div>

    <div class="panel" style="margin-bottom:22px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap">
      <div><span class="small muted">${t('orderCode')}</span>
        <div class="mono" style="font-size:20px;font-weight:800;letter-spacing:.06em">${esc(order.code)}</div></div>
      <div><span class="small muted">${t('total')}</span>
        <div style="font-size:20px;font-weight:800;color:var(--gold-2)">${money(order.total)}</div></div>
      <div><span class="small muted">${t('payment')}</span>
        <div style="font-weight:700">${esc(order.payment_method || '—')} ${order.paid_at ? '· ' + fmtDate(order.paid_at) : ''}</div></div>
      ${paid ? `<button class="btn btn-outline btn-sm" onclick="window.print()">🖨 ${t('print')}</button>` : ''}
    </div>

    <div class="stack" id="tickets">
      ${paid ? order.tickets.map((tk, i) => ticketCard(tk, order, s, i)).join('') : ''}
    </div>

    ${!paid ? `<div class="panel center"><p class="muted">Заказ төлөнгөн эмес же кайтарылган.</p>
      <a class="btn btn-primary" href="#/showtimes">${t('showtimes')} →</a></div>` : ''}

    ${paid && State.user && !order.user_id ? `<div class="panel center" style="margin-top:16px">
      <p class="muted small" style="margin:0 0 10px">Бул заказ конок катары түзүлгөн. Билеттериңизди аккаунтуңуздан көрүү үчүн байлаңыз.</p>
      <button class="btn btn-outline btn-sm" id="claim-order">Бул заказды аккаунтума байлоо</button></div>` : ''}
    <div class="row center-row" style="justify-content:center;gap:12px;margin-top:26px">
      <a class="btn btn-outline" href="#/account/tickets">${t('myTickets')}</a>
      <a class="btn btn-ghost" href="#/">${t('backHome')}</a>
    </div>
  </div>`;
  app.innerHTML = view;

  $$('[data-qr]').forEach(el => { el.innerHTML = qrSvg(el.dataset.qr, 140); });
  const claimBtn = $('#claim-order');
  if (claimBtn) claimBtn.onclick = async () => {
    try {
      await API.post(`/orders/${encodeURIComponent(order.code)}/claim`, {});
      toast('Заказ аккаунтуңузга байланды', 'ok');
      claimBtn.disabled = true; claimBtn.textContent = '✓ ' + t('saved');
    } catch (e) { toast(e.message, 'bad'); }
  };
  $$('[data-download]').forEach(btn => btn.onclick = () => downloadTicket(btn.dataset.download));
  Booking._lastOrder = order;
};

function ticketCard(tk, order, s, i) {
  const seatRow = tk.seat.split('-');
  return `<div class="ticket">
    <div class="main">
      <div class="spread">
        <div><div class="kicker">KINO.KG · E-TICKET</div>
          <h3 style="margin:8px 0 2px">${esc(s.title_ky)}</h3>
          <div class="muted small">${esc(s.title_ru)} · ${s.year} · ${s.age_rating}</div></div>
        <span class="chip" style="pointer-events:none">${i + 1}/${order.tickets.length}</span>
      </div>
      <div class="kv">
        <div><span>${t('date')}</span><b>${fmtDate(s.starts_at, { full: true })}</b></div>
        <div><span>${t('time')}</span><b>${fmtDate(s.starts_at, { time: true })}</b></div>
        <div><span>${t('cinema')}</span><b>${esc(s.cinema_name)}</b></div>
        <div><span>${t('hall')}</span><b>${esc(s.hall_name)} · ${esc(s.format)}</b></div>
        <div><span>${t('row')} / ${t('seat')}</span><b class="seatbig">${seatRow[0]} / ${seatRow[1]}</b></div>
        <div><span>${t('price')}</span><b>${money(s.price)}</b></div>
      </div>
      <div class="ticket-row">
        <div class="small muted">📍 ${esc(s.address)}, ${esc(s.city)}</div>
        <button class="btn btn-outline btn-sm" data-download="${esc(tk.code)}">⬇ ${t('downloadTicket')}</button>
      </div>
      <div class="cut"></div>
    </div>
    <div class="stub">
      <div data-qr="${esc(tk.qr)}"></div>
      <div class="mono" style="font-size:13px;font-weight:800;letter-spacing:.08em">${esc(tk.code)}</div>
      <div class="small muted center">${t('orderCode')} ${esc(order.code)}</div>
    </div>
  </div>`;
}

function downloadTicket(code) {
  const order = Booking._lastOrder;
  if (!order) return;
  const tk = order.tickets.find(x => x.code === code);
  if (!tk) return;
  const s = order.showtime;
  const row = tk.seat.split('-');
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>KINO.KG билет ${code}</title>
  <style>body{font-family:Arial,sans-serif;background:#fff;color:#111;padding:32px;max-width:720px;margin:auto}
  .t{border:2px solid #e3b25c;border-radius:16px;padding:24px;display:flex;gap:24px;justify-content:space-between}
  h1{font-size:26px;margin:0 0 4px}.muted{color:#666;font-size:13px}
  table{margin-top:16px;border-collapse:collapse;font-size:14px}td{padding:6px 18px 6px 0}td:first-child{color:#777;font-size:12px;text-transform:uppercase}
  .qr svg{width:150px;height:150px}.code{font-family:monospace;font-weight:bold;letter-spacing:1px;margin-top:8px}
  @media print{body{padding:0}}</style></head><body>
  <div class="t"><div>
    <div class="muted">KINO.KG · ЭЛЕКТРОНДУК БИЛЕТ</div>
    <h1>${esc(s.title_ky)}</h1><div class="muted">${esc(s.title_ru)} · ${s.year} · ${s.age_rating}</div>
    <table>
      <tr><td>Күнү</td><td>${fmtDate(s.starts_at, { full: true })}</td></tr>
      <tr><td>Убактысы</td><td>${fmtDate(s.starts_at, { time: true })}</td></tr>
      <tr><td>Кинотеатр</td><td>${esc(s.cinema_name)}, ${esc(s.city)}, ${esc(s.address)}</td></tr>
      <tr><td>Зал</td><td>${esc(s.hall_name)} · ${esc(s.format)}</td></tr>
      <tr><td>Катар / Орун</td><td><b>${row[0]} / ${row[1]}</b></td></tr>
      <tr><td>Заказ</td><td>${esc(order.code)}</td></tr>
      <tr><td>Баасы</td><td>${money(s.price)}</td></tr>
    </table></div>
    <div class="qr">${qrSvg(tk.qr, 150)}<div class="code">${esc(tk.code)}</div></div>
  </div>
  <p class="muted" style="margin-top:18px">Бул билетти кинотеатрда QR-код менен көрсөтүңүз. Көчүрмөлөөгө жараксыз.</p>
  </body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `KINO-KG-bilet-${code}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
