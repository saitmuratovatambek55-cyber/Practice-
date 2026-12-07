/* =========================================================================
   Account: билеттер, заказдар, watchlist, жөндөөлөр; Admin панели
   ========================================================================= */
'use strict';

const Account = {
  async shell(app, args, params) {
    if (!State.user) {
      app.innerHTML = `<div class="wrap section" style="max-width:520px">
        <div class="panel center" style="padding:40px 26px">
          <div style="font-size:40px">🔐</div>
          <h2 class="serif" style="font-size:26px;margin:12px 0 8px">${t('loginRequired')}</h2>
          <p class="muted" style="margin:0 0 20px">Билеттериңизди, заказдарыңызды жана «Кийин көрүү» тизмеңизди көрүү үчүн кириңиз.</p>
          <div class="row" style="justify-content:center">
            <button class="btn btn-primary" id="acc-login">${t('login')}</button>
            <button class="btn btn-outline" id="acc-register">${t('register')}</button>
          </div>
        </div></div>`;
      $('#acc-login').onclick = () => openAuth('login', () => Router.render());
      $('#acc-register').onclick = () => openAuth('register', () => Router.render());
      return;
    }
    const path = location.hash.replace(/^#/, '').split('?')[0] || '/account/tickets';
    const tab = path.endsWith('/orders') ? 'orders' : path.endsWith('/watchlist') ? 'watchlist'
      : path.endsWith('/settings') ? 'settings' : 'tickets';
    const u = State.user;
    app.innerHTML = `
      <div class="wrap">
        <div class="profile-head">
          <div class="ava">${esc((u.name || '?')[0].toUpperCase())}</div>
          <div>
            <h1 class="serif" style="font-size:clamp(24px,3vw,34px)">${esc(u.name)}</h1>
            <div class="muted small">${esc(u.email)} · ${esc(u.city || 'Бишкек')}
              ${u.role === 'admin' ? `<span class="status paid" style="margin-left:8px">ADMIN</span>` : ''}</div>
          </div>
          <div class="row" style="margin-left:auto">
            ${u.role === 'admin' ? `<a class="btn btn-outline btn-sm" href="#/admin">⚙ ${t('admin')}</a>` : ''}
            <button class="btn btn-ghost btn-sm" id="acc-logout">${t('logout')}</button>
          </div>
        </div>
        <div class="tabs">
          ${[['tickets', '🎟 ' + t('myTicketsTab')], ['orders', '🧾 ' + t('myOrders')],
             ['watchlist', '🔖 ' + t('myWatchlist')], ['settings', '👤 ' + t('settings')]]
            .map(([id, label]) => `<button data-tab="${id}" class="${tab === id ? 'active' : ''}">${label}</button>`).join('')}
        </div>
        <div id="account-body" style="padding-bottom:40px"><div class="skel" style="height:220px"></div></div>
      </div>`;
    $('#acc-logout').onclick = () => Auth.logout();
    $$('.tabs button').forEach(b => b.onclick = () => { location.hash = '#/account/' + b.dataset.tab; });
    if (tab === 'tickets') await this.tickets($('#account-body'));
    else if (tab === 'orders') await this.orders($('#account-body'));
    else if (tab === 'watchlist') await this.watchlist($('#account-body'));
    else this.settings($('#account-body'));
  },

  async tickets(el) {
    const d = await API.get('/me/tickets');
    if (!d.items.length) {
      el.innerHTML = emptyState(t('noTickets'), '🎟') +
        `<div class="center" style="margin-top:16px"><a class="btn btn-primary" href="#/showtimes">${t('showtimes')} →</a></div>`;
      return;
    }
    const now = new Date();
    const upcoming = d.items.filter(x => new Date(x.starts_at.replace(' ', 'T')) >= now);
    const past = d.items.filter(x => new Date(x.starts_at.replace(' ', 'T')) < now);
    const card = (tk) => `<div class="panel" style="display:grid;grid-template-columns:1fr auto;gap:18px;align-items:center">
      <div class="row" style="gap:14px;align-items:flex-start">
        <div style="width:96px;text-align:center;border-right:1px solid var(--line-soft);padding-right:14px">
          <div style="font-size:26px;font-family:var(--serif);color:var(--gold-2);line-height:1">${fmtDate(tk.starts_at, { time: true })}</div>
          <div class="small muted">${fmtDate(tk.starts_at)}</div>
        </div>
        <div>
          <a href="#/film/${esc(tk.film_slug)}" style="font-weight:700">${esc(tk.title_ky)}</a>
          <div class="small muted">${esc(tk.cinema_name)} · ${esc(tk.hall_name)} · ${esc(tk.format)}</div>
          <div class="small" style="margin-top:6px">${t('row')} ${tk.seat.split('-')[0]} · ${t('seat')} ${tk.seat.split('-')[1]}
            <span class="dot" style="margin:0 6px"></span><span class="mono">${esc(tk.code)}</span>
            ${tk.checked_in ? `<span class="status refunded" style="margin-left:8px">${t('ticketChecked')}</span>` : ''}</div>
        </div>
      </div>
      <div class="row" style="gap:8px">
        <div class="qr-mini" data-qr="${esc(tk.qr)}" style="width:74px;height:74px;background:#f4f1e8;border-radius:8px;padding:4px"></div>
        <a class="btn btn-outline btn-sm" href="#/order/${esc(tk.order_code)}">${t('details')}</a>
      </div>
    </div>`;
    el.innerHTML = `
      ${upcoming.length ? `<div class="kicker" style="margin-bottom:12px">${t('yourTickets')} · ${upcoming.length}</div>
        <div class="stack">${upcoming.map(card).join('')}</div>` : ''}
      ${past.length ? `<div class="kicker" style="margin:26px 0 12px">Архив · ${past.length}</div>
        <div class="stack" style="opacity:.72">${past.slice(0, 20).map(card).join('')}</div>` : ''}`;
    $$('[data-qr]', el).forEach(x => { x.innerHTML = qrSvg(x.dataset.qr); x.querySelector('svg')?.setAttribute('style', 'width:100%;height:100%'); });
  },

  async orders(el) {
    const d = await API.get('/me/orders');
    if (!d.items.length) { el.innerHTML = emptyState(t('noOrders'), '🧾'); return; }
    el.innerHTML = `<div class="stack">${d.items.map(o => `
      <div class="order-item">
        <img src="${esc(o.showtime?.poster || '')}" alt="">
        <div>
          <div class="row" style="gap:10px;flex-wrap:wrap">
            <b>${esc(o.showtime?.title_ky || '—')}</b>${statusBadge(o.status)}</div>
          <div class="small muted">${o.showtime ? `${fmtDate(o.showtime.starts_at, { full: true })} · ${fmtDate(o.showtime.starts_at, { time: true })}` : ''}</div>
          <div class="small muted">${esc(o.showtime?.cinema_name || '')} · ${esc(o.showtime?.hall_name || '')} · ${t('seats')}: ${o.seats.join(', ')}</div>
          <div class="small mono" style="margin-top:4px">${esc(o.code)}</div>
        </div>
        <div style="text-align:right">
          <div style="font-weight:800;color:var(--gold-2)">${money(o.total)}</div>
          <a class="btn btn-outline btn-sm" style="margin-top:8px" href="#/${o.status === 'paid' ? 'order' : 'checkout'}/${esc(o.code)}">
            ${o.status === 'paid' ? t('yourTickets') : o.status === 'pending' ? t('payNow') : t('details')}</a>
        </div>
      </div>`).join('')}</div>`;
  },

  async watchlist(el) {
    const d = await API.get('/me/watchlist');
    if (!d.items.length) {
      el.innerHTML = emptyState(t('noWatchlist'), '🔖') +
        `<div class="center" style="margin-top:16px"><a class="btn btn-primary" href="#/films">${t('films')} →</a></div>`;
      return;
    }
    el.innerHTML = `<div class="grid-films">${d.items.map(f => posterCard(f)).join('')}</div>`;
    bindCards(el);
  },

  settings(el) {
    el.innerHTML = `<div class="panel" style="max-width:560px">
      <h2 style="font-size:19px;margin-bottom:16px">${t('settings')}</h2>
      <form id="settings-form" class="form-grid">
        <label class="field"><span>${t('name')}</span><input name="name" value="${esc(State.user.name)}" required></label>
        <label class="field"><span>${t('city')}</span>
          <select name="city">${['Бишкек','Ош','Каракол','Жалал-Абад','Нарын','Талас','Баткен'].map(c =>
            `<option ${c === State.user.city ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label class="field wide"><span>${t('email')}</span><input value="${esc(State.user.email)}" disabled></label>
        <p class="small muted wide" style="margin:0">Почта өзгөртүлбөйт. Жардам үчүн info@kinokg.kg.</p>
        <button class="btn btn-primary wide" type="submit">${t('save')}</button>
        <p class="ok-text wide" id="settings-msg"></p>
      </form>
    </div>
    <div class="panel" style="max-width:560px;margin-top:20px;border-color:#3d2a2a">
      <h3 style="font-size:16px;color:#ff9382">${t('logout')}</h3>
      <p class="small muted">Сессия бардык түзмөктөрдөн жабылат.</p>
      <button class="btn btn-danger btn-sm" id="settings-logout">${t('logout')}</button>
    </div>`;
    $('#settings-form').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      localStorage.setItem('kinokg-name', fd.get('name'));
      $('#settings-msg').textContent = '✓ ' + t('saved');
    };
    $('#settings-logout').onclick = () => Auth.logout();
  },

  async reset(app, args, params) {
    const token = params?.get('token') || new URLSearchParams(location.hash.split('?')[1] || '').get('token') || '';
    app.innerHTML = `<div class="wrap section" style="max-width:480px">
      <div class="panel">
        <h2 class="serif" style="font-size:26px">${t('reset')} ${t('password').toLowerCase()}</h2>
        <form id="reset-form" class="stack" style="margin-top:16px">
          <label class="field"><span>${t('password')}</span>
            <input name="password" type="password" minlength="6" required></label>
          <button class="btn btn-primary" type="submit">${t('save')}</button>
          <p class="small" id="reset-msg"></p>
        </form>
      </div></div>`;
    $('#reset-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await API.post('/auth/reset-password', { token, password: e.target.password.value });
        $('#reset-msg').textContent = '✓ ' + t('saved');
        $('#reset-msg').style.color = '#6fdca0';
        setTimeout(() => location.hash = '#/', 1200);
      } catch (err) {
        $('#reset-msg').textContent = err.message;
        $('#reset-msg').style.color = '#ff9382';
      }
    };
  },
};

/* ================================ ADMIN ================================= */
const Admin = {
  async page(app) {
    if (!State.user) { openAuth('login', () => Router.render()); app.innerHTML = ''; return; }
    if (State.user.role !== 'admin') {
      app.innerHTML = `<div class="wrap section">${emptyState('Бул бөлүмгө админ укугу керек', '⛔')}</div>`;
      return;
    }
    app.innerHTML = `<div class="wrap" style="padding:30px 0 40px">
      <div class="spread" style="margin-bottom:22px;flex-wrap:wrap">
        <div><div class="kicker">ADMIN</div>
          <h1 class="serif" style="font-size:clamp(26px,3.4vw,38px);margin-top:8px">${t('adminTitle')}</h1>
          <p class="muted small" style="margin:4px 0 0">${esc(State.user.email)} · бардык операциялар журналга жазылат</p></div>
        <div class="row" style="flex-wrap:wrap">
          <button class="btn btn-outline btn-sm" id="ad-refresh">↻ Жаңыртуу</button>
          <button class="btn btn-outline btn-sm" id="ad-verify">🎫 ${t('verifyTicket')}</button>
          <button class="btn btn-primary btn-sm" id="ad-new-film">+ ${t('newFilm')}</button>
          <button class="btn btn-outline btn-sm" id="ad-new-show">+ ${t('newShowtime')}</button>
        </div>
      </div>
      <div id="ad-body"><div class="skel" style="height:300px"></div></div>
    </div>`;
    const reload = () => this.load($('#ad-body'));
    $('#ad-refresh').onclick = reload;
    $('#ad-new-film').onclick = () => this.filmForm(null, reload);
    $('#ad-new-show').onclick = () => this.showtimeForm(reload);
    $('#ad-verify').onclick = () => this.verifyModal();
    reload();
  },

  async load(el) {
    const [d, refs, orders] = await Promise.all([
      API.get('/admin/stats'), API.get('/admin/refs'),
      API.get('/admin/orders'),
    ]);
    Admin.refs = refs;
    const s = d.stats;
    const cards = [
      [t('revenue'), money(s.revenue), '💰', '#e3b25c'],
      [t('tickets'), num(s.tickets), '🎟', '#2e7d74'],
      [t('myOrders'), num(s.orders), '🧾', '#8b8fd8'],
      [t('users'), num(s.users), '👤', '#d99a2b'],
      [t('films'), num(s.films), '🎬', '#c8402f'],
      [t('rating'), (+s.avg_rating).toFixed(2), '★', '#3fa76a'],
      ['Check-in', num(s.checked_in), '✅', '#2e7d74'],
      [t('showtimes'), num(s.showtimes), '🕐', '#8b919e'],
    ];
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px">
        ${cards.map(([label, val, ico, color]) => `<div class="panel" style="padding:16px">
          <div class="row" style="justify-content:space-between"><span class="small muted">${label}</span>
            <span style="font-size:17px">${ico}</span></div>
          <div style="font-size:25px;font-weight:800;color:${color};margin-top:8px;font-family:var(--serif)">${val}</div>
        </div>`).join('')}
      </div>

      <div class="panel" style="margin-top:20px">
        <div class="spread" style="margin-bottom:14px">
          <h3 style="font-size:17px">Заказдар</h3>
          <div class="chips" id="ad-filters">
            ${['', 'paid', 'pending', 'refunded'].map(st => `<button class="chip ${st === '' ? 'active' : ''}" data-st="${st}">
              ${st ? t('status' + st[0].toUpperCase() + st.slice(1)) : t('viewAll')}</button>`).join('')}
          </div>
        </div>
        <div style="overflow-x:auto">
        <table style="width:100%;border-collapse:collapse;font-size:13.5px" id="ad-table">
          <thead><tr style="text-align:left;color:var(--muted);font-size:11.5px;text-transform:uppercase;letter-spacing:.08em">
            <th style="padding:8px 6px">Код</th><th>Фильм</th><th>Сеанс</th><th>Орундар</th><th>Сумма</th><th>Абал</th><th></th></tr></thead>
          <tbody>${orders.items.length ? orders.items.map(o => `<tr style="border-top:1px solid var(--line-soft)">
            <td style="padding:9px 6px" class="mono">${esc(o.code)}</td>
            <td>${esc(o.title_ky)}</td>
            <td class="small muted">${fmtDate(o.starts_at, { time: true })} · ${fmtDate(o.starts_at)}</td>
            <td class="small">${o.seats.join(', ')}</td>
            <td><b>${money(o.total)}</b></td>
            <td>${statusBadge(o.status)}</td>
            <td style="text-align:right">${o.status === 'paid' ? `<button class="btn btn-danger btn-sm" data-refund="${esc(o.code)}">${t('refund')}</button>` : ''}</td>
          </tr>`).join('') : `<tr><td colspan="7" class="muted center" style="padding:20px">${t('noData')}</td></tr>`}</tbody>
        </table></div>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:20px" class="admin-grid">
        <div class="panel">
          <h3 style="font-size:17px;margin-bottom:14px">Топ фильмдер</h3>
          <div class="stack">
            ${(d.top_films.length ? d.top_films : []).map((f, i) => `<div class="row" style="justify-content:space-between">
              <div class="row"><span class="muted" style="width:18px">${i + 1}</span>
                <a href="#/film/${esc(f.slug)}" class="small" style="font-weight:600">${esc(f.title_ky)}</a></div>
              <b class="small" style="color:var(--gold-2)">${f.sold} 🎟</b></div>`).join('') || `<p class="muted small">${t('noData')}</p>`}
          </div>
        </div>
        <div class="panel">
          <h3 style="font-size:17px;margin-bottom:14px">Акыркы заказдар</h3>
          <div class="stack">
            ${d.recent_orders.slice(0, 6).map(o => `<div class="row" style="justify-content:space-between">
              <div><div class="small">${esc(o.title_ky)}</div>
                <div class="mono" style="font-size:11px;color:var(--muted)">${esc(o.code)} · ${esc(o.user_name || 'конок')}</div></div>
              <div style="text-align:right"><b class="small">${money(o.total)}</b><div>${statusBadge(o.status)}</div></div>
            </div>`).join('') || `<p class="muted small">${t('noData')}</p>`}
          </div>
        </div>
      </div>

      <div class="panel" style="margin-top:20px">
        <div class="spread"><h3 style="font-size:17px">Каталог</h3>
          <span class="small muted">${refs.films.length} ${t('filmsCount')}</span></div>
        <div style="overflow-x:auto;margin-top:12px">
          <table style="width:100%;border-collapse:collapse;font-size:13.5px">
            <thead><tr style="text-align:left;color:var(--muted);font-size:11.5px;text-transform:uppercase">
              <th style="padding:8px 6px">Фильм</th><th>Жылы</th><th>Жанр</th><th>Статус</th><th></th></tr></thead>
            <tbody>${refs.films.map(f => `<tr style="border-top:1px solid var(--line-soft)">
              <td style="padding:9px 6px"><div class="row" style="gap:10px"><img src="${esc(f.poster)}" alt="" style="width:28px;height:42px;object-fit:cover;border-radius:5px">
                <span>${esc(f.title_ky)}</span></div></td><td>${f.year}</td><td class="small muted">${esc(f.genre_name || '—')}</td>
              <td><span class="status ${f.status === 'released' ? 'paid' : 'pending'}">${f.status === 'released' ? 'Чыккан' : t('comingSoon')}</span></td>
              <td style="text-align:right"><button class="btn btn-ghost btn-sm" data-edit="${f.id}">✏</button></td>
            </tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;

    $$('[data-refund]').forEach(b => b.onclick = async () => {
      if (!confirm('Заказды кайтарасызбы? ' + b.dataset.refund)) return;
      try { await API.post(`/admin/orders/${b.dataset.refund}/refund`); toast('Кайтарылды', 'ok'); this.load(el); }
      catch (e) { toast(e.message, 'bad'); }
    });
    $$('[data-edit]').forEach(b => b.onclick = async () => {
      const film = refs.films.find(f => f.id === +b.dataset.edit);
      try {
        const full = await API.get('/films/' + encodeURIComponent(film.slug));
        this.filmForm(full, () => this.load(el));
      } catch (e) { toast(e.message, 'bad'); }
    });
    $$('#ad-filters .chip').forEach(b => b.onclick = () => {
      $$('#ad-filters .chip').forEach(x => x.classList.toggle('active', x === b));
      this.filterOrders(b.dataset.st);
    });
  },

  async filterOrders(status) {
    const d = await API.get('/admin/orders' + (status ? '?status=' + status : ''));
    const tbody = $('#ad-table tbody');
    tbody.innerHTML = d.items.map(o => `<tr style="border-top:1px solid var(--line-soft)">
      <td style="padding:9px 6px" class="mono">${esc(o.code)}</td>
      <td>${esc(o.title_ky)}</td>
      <td class="small muted">${fmtDate(o.starts_at, { time: true })} · ${fmtDate(o.starts_at)}</td>
      <td class="small">${o.seats.join(', ')}</td>
      <td><b>${money(o.total)}</b></td><td>${statusBadge(o.status)}</td>
      <td style="text-align:right">${o.status === 'paid' ? `<button class="btn btn-danger btn-sm" data-refund="${esc(o.code)}">${t('refund')}</button>` : ''}</td>
    </tr>`).join('') || `<tr><td colspan="7" class="muted center" style="padding:20px">${t('noData')}</td></tr>`;
    $$('[data-refund]', tbody).forEach(b => b.onclick = async () => {
      if (!confirm('Кайтаруу: ' + b.dataset.refund)) return;
      try { await API.post(`/admin/orders/${b.dataset.refund}/refund`); toast('Кайтарылды', 'ok'); this.filterOrders(status); }
      catch (e) { toast(e.message, 'bad'); }
    });
  },

  filmForm(film, done) {
    const isNew = !film;
    Modal.open(`<div class="head"><div><h2>${isNew ? t('newFilm') : '✏ ' + esc(film.title_ky)}</h2>
      <p class="muted small" style="margin:4px 0 0">Кыргыз тилиндеги маалымат милдеттүү</p></div>
      <button class="x" data-close>✕</button></div>
      <form id="film-form" class="form-grid">
        <label class="field"><span>Аталышы (кыргызча) *</span><input name="title_ky" required value="${esc(film?.title_ky || '')}"></label>
        <label class="field"><span>Название (русский) *</span><input name="title_ru" required value="${esc(film?.title_ru || '')}"></label>
        <label class="field"><span>Title (English) *</span><input name="title_en" required value="${esc(film?.title_en || '')}"></label>
        <label class="field"><span>Жылы *</span><input name="year" type="number" min="1920" max="2030" required value="${film?.year || 2026}"></label>
        <label class="field"><span>Узундугу (мүн) *</span><input name="runtime" type="number" min="1" max="400" required value="${film?.runtime || 90}"></label>
        <label class="field"><span>Жанр</span><select name="genre_id">${(Admin.refs?.genres || []).map(g =>
          `<option value="${g.id}" ${film?.genre_id === g.id ? 'selected' : ''}>${esc(g.name_ky)}</option>`).join('')}</select></label>
        <label class="field"><span>Режиссёр</span><select name="director_id">${(Admin.refs?.directors || []).map(p =>
          `<option value="${p.id}" ${film?.director_id === p.id ? 'selected' : ''}>${esc(p.name_ky)}</option>`).join('')}</select></label>
        <label class="field"><span>Жаш чектөө</span><select name="age_rating">
          ${['0+', '6+', '12+', '16+', '18+'].map(a => `<option ${film?.age_rating === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label>
        <label class="field"><span>Постер URL</span><input name="poster" value="${esc(film?.poster || '')}" placeholder="/static/img/posters/...svg"></label>
        <label class="field"><span>Статус</span><select name="status">
          <option value="released" ${film?.status !== 'coming_soon' ? 'selected' : ''}>Чыккан</option>
          <option value="coming_soon" ${film?.status === 'coming_soon' ? 'selected' : ''}>Жакында</option></select></label>
        <label class="field wide"><span>Сюжет (кыргызча)</span><textarea name="synopsis_ky">${esc(film?.synopsis_ky || '')}</textarea></label>
        <label class="field wide"><span>Описание (русский)</span><textarea name="synopsis_ru">${esc(film?.synopsis_ru || '')}</textarea></label>
        <label class="field wide"><span>Synopsis (English)</span><textarea name="synopsis_en">${esc(film?.synopsis_en || '')}</textarea></label>
        <label class="check"><input type="checkbox" name="featured" ${film?.featured ? 'checked' : ''}> Башкы бетте</label>
        <label class="check"><input type="checkbox" name="shows_in_cinema" ${film?.shows_in_cinema ? 'checked' : ''}> Кинотеатрда көрсөтүлөт</label>
        <p class="error-text wide" id="film-err"></p>
        <button class="btn btn-primary wide" type="submit">${t('save')}</button>
      </form>`, { width: 780, onMount(box) {
      $('#film-form', box).onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const data = Object.fromEntries(fd.entries());
        data.featured = fd.get('featured') ? 1 : 0;
        data.shows_in_cinema = fd.get('shows_in_cinema') ? 1 : 0;
        try {
          if (isNew) await API.post('/admin/films', data);
          else await API.post('/admin/films/' + film.id, data);
          Modal.close(); toast(t('saved'), 'ok'); done && done();
        } catch (err) { $('#film-err', box).textContent = err.message; }
      };
    } });
  },

  showtimeForm(done) {
    const refs = Admin.refs || {};
    const today = new Date().toISOString().slice(0, 10);
    Modal.open(`<div class="head"><h2>${t('newShowtime')}</h2><button class="x" data-close>✕</button></div>
      <form id="show-form" class="form-grid">
        <label class="field wide"><span>Фильм</span><select name="film_id">${(refs.films || []).map(f =>
          `<option value="${f.id}">${esc(f.title_ky)} (${f.year})</option>`).join('')}</select></label>
        <label class="field wide"><span>Зал</span><select name="hall_id">${(refs.halls || []).map(h =>
          `<option value="${h.id}">${esc(h.cinema_name)} — ${esc(h.name)}</option>`).join('')}</select></label>
        <label class="field"><span>Күнү жана убактысы</span><input name="starts_at" type="datetime-local"
          value="${today}T20:00" required></label>
        <label class="field"><span>Баасы (сом)</span><input name="price" type="number" min="0" value="400" required></label>
        <label class="field wide"><span>Тил</span><select name="subtitle_lang">
          <option>Кыргызча</option><option>Орусча</option><option>Кыргызча (субтитр)</option></select></label>
        <p class="error-text wide" id="show-err"></p>
        <button class="btn btn-primary wide" type="submit">${t('save')}</button>
      </form>`, { width: 560, onMount(box) {
      $('#show-form', box).onsubmit = async (e) => {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(e.target).entries());
        try {
          await API.post('/admin/showtimes', data);
          Modal.close(); toast(t('saved'), 'ok'); done && done();
        } catch (err) { $('#show-err', box).textContent = err.message; }
      };
    } });
  },

  verifyModal() {
    Modal.open(`<div class="head"><div><h2>${t('verifyTicket')}</h2>
      <p class="muted small" style="margin:4px 0 0">QR-кодду сканерлеңиз же билет кодун киргизиңиз</p></div>
      <button class="x" data-close>✕</button></div>
      <form id="verify-form" class="stack">
        <label class="field"><span>Билет коду / QR мазмуну</span>
          <input name="token" placeholder="T-XXXXXXXXXXXX" required autofocus></label>
        <button class="btn btn-primary" type="submit">${t('verifyTicket')} →</button>
      </form>
      <div id="verify-out" style="margin-top:16px"></div>`, { width: 520, onMount(box) {
      $('#verify-form', box).onsubmit = async (e) => {
        e.preventDefault();
        const out = $('#verify-out', box);
        try {
          const r = await API.post('/tickets/verify', { token: $('[name=token]', box).value.trim() });
          out.innerHTML = `<div class="panel" style="border-color:#2e6b4a;background:rgba(63,167,106,.08)">
            <b style="color:#6fdca0">${r.already ? '⚠️ ' + t('ticketChecked') : '✅ ' + t('verified')}</b>
            <div class="small muted" style="margin-top:6px">${esc(r.ticket.code)} · ${esc(r.ticket.seat)}
            · ${r.ticket.checked_in ? esc(r.ticket.checked_at || '') : ''}</div></div>`;
        } catch (err) {
          out.innerHTML = `<div class="panel" style="border-color:#6b2e2e;background:rgba(200,64,47,.08)">
            <b style="color:#ff9382">✕ ${esc(err.message)}</b></div>`;
        }
      };
    } });
  },
};
