/* =========================================================================
   Pages: Башкы бет, Фильмдер каталогу, Фильм бети, Кинотеатрлар, Сеанстар
   ========================================================================= */
'use strict';

const Pages = {};

/* -------------------------------- Башкы бет ---------------------------- */
Pages.home = async function (app) {
  const d = State.home || await API.get('/home');
  State.home = d;
  const feat = d.featured[0] || d.trending[0];
  const stats = [
    [num(d.stats.films), t('filmsCount')], [num(d.stats.showtimes), t('showtimesCount')],
    [d.stats.cinemas, t('cinemasCount')], [num(d.stats.tickets), t('ticketsCount')],
  ];
  app.innerHTML = `
  <section class="hero">
    <div class="bg"><img src="${esc(feat?.backdrop || '/static/img/hero.jpg')}" alt="" fetchpriority="high"></div>
    <div class="wrap hero-inner">
      <div class="kicker">${t('heroKicker')}</div>
      <h1>${t('heroTitle')}<em>.</em></h1>
      <p class="lead">${t('heroLead')}</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="#/films">${t('heroBrowse')} →</a>
        <a class="btn btn-outline" href="#/showtimes">🎟 ${t('heroSessions')}</a>
      </div>
      <div class="hero-meta">${stats.map(([v, l]) => `<div><b>${v}</b>${l}</div>`).join('')}</div>
    </div>
    <div class="hero-scroll">KINO.KG · KYRGYZSTAN · 2026</div>
  </section>

  <section class="wrap section">
    ${sectionHead(t('nowPlaying'), t('allFilms'), t('nowInCinema') + ' · ' + t('cinemas'),
      `<a class="btn btn-outline btn-sm" href="#/films">${t('viewAll')} →</a>`)}
    <div class="grid-films" id="grid-now">${skeletonCards(5)}</div>
  </section>

  <section class="wrap section">
    ${sectionHead(t('tonight'), t('heroSessions'), '', `<a class="btn btn-outline btn-sm" href="#/showtimes">${t('viewAll')} →</a>`)}
    <div class="stack" id="tonight-list">${d.tonight.length ? d.tonight.map(tonightRow).join('') : emptyState(t('emptyShowtimes'), '🌙')}</div>
  </section>

  <section class="wrap section">
    ${sectionHead(t('popular'), t('trending'), '', `<a class="btn btn-outline btn-sm" href="#/films?sort=popular">${t('viewAll')} →</a>`)}
    <div class="grid-films">${d.trending.slice(0, 5).map(f => posterCard(f)).join('')}</div>
  </section>

  <section class="wrap section" id="genres-section">
    ${sectionHead(t('genres'), t('genres'), t('allGenres'))}
    <div class="chips">${d.genres.map(g => `<a class="chip" href="#/films?genre=${g.slug}">${esc(L(g))}
      <span class="muted">${g.count}</span></a>`).join('')}</div>
  </section>

  <section class="wrap section">
    ${sectionHead(t('newReleases'), t('trending'), '', `<a class="btn btn-outline btn-sm" href="#/films?sort=new">${t('viewAll')} →</a>`)}
    <div class="grid-films">${[...d.now, ...d.trending].filter((f, i, a) => a.findIndex(x => x.id === f.id) === i)
      .sort((a, b) => b.year - a.year).slice(0, 10).map(f => posterCard(f)).join('')}</div>
  </section>

  ${d.coming.length ? `<section class="wrap section">
    ${sectionHead(t('comingSoon'), t('comingSoon'), '', '')}
    <div class="grid-films">${d.coming.map(f => posterCard(f)).join('')}</div>
  </section>` : ''}

  <section class="wrap section">
    <div class="panel" style="display:grid;grid-template-columns:1fr auto;gap:24px;align-items:center;
         background:linear-gradient(120deg,rgba(227,178,92,.14),rgba(46,125,116,.1) 60%,transparent),var(--panel)">
      <div><div class="kicker">KINO.KG</div>
        <h2 class="serif" style="font-size:clamp(22px,3vw,32px);margin:10px 0 8px">${t('aboutTitle')}</h2>
        <p class="muted" style="margin:0;max-width:70ch">${t('aboutBody')}</p></div>
      <a class="btn btn-primary" href="#/about">${t('details')} →</a>
    </div>
  </section>`;

  $('#grid-now').innerHTML = d.now.slice(0, 5).map(f => posterCard(f)).join('');
  bindCards(app);
  bindTonight(app);
};

function tonightRow(s) {
  return `<div class="show-card">
    <img src="${esc(s.poster)}" alt="" loading="lazy">
    <div style="flex:1 1 200px">
      <a href="#/film/${esc(s.slug)}" style="font-weight:700">${esc(s.title_ky)}</a>
      <div class="muted small">${esc(s.cinema_name)} · ${esc(s.hall_name)} · ${esc(s.format)} · ${s.age_rating}</div>
    </div>
    <button class="time-btn" data-show="${s.id}"><b>${fmtDate(s.starts_at, { time: true })}</b><small>${money(s.price)}</small></button>
  </div>`;
}
function bindTonight(root) {
  $$('[data-show]', root).forEach(b => b.onclick = () => location.hash = '#/book/' + b.dataset.show);
}

/* ------------------------------ Фильмдер ------------------------------- */
Pages.films = async function (app, args, params) {
  const p = params || new URLSearchParams();
  const state = {
    q: p.get('q') || '', genre: p.get('genre') || 'all', sort: p.get('sort') || 'popular',
    year: p.get('year') || '', page: +p.get('page') || 1,
  };
  const genres = State.genres.length ? State.genres : await API.get('/genres');
  const years = [2026, 2025, 2024, 2014, 1998, 1984, 1981, 1975, 1972, 1969, 1968, 1966, 1965, 1963, 1958];
  const sorts = [['popular', 'sortPopular'], ['new', 'sortNew'], ['rating', 'sortRating'], ['title', 'sortTitle']];

  app.innerHTML = `
    <div class="wrap section" style="padding-top:36px">
      <div class="kicker">${t('films')}</div>
      <h1 class="serif" style="font-size:clamp(30px,4vw,46px);margin:10px 0 6px">${t('allFilms')}</h1>
      <p class="muted">${t('filmCountAll')} <b id="films-total" style="color:var(--text)">—</b> ${t('filmsCount')} · «Кыргыз керемети»нен бүгүнкү күнгө чейин</p>

      <div class="toolbar">
        <div class="chips" id="genre-chips">
          <button class="chip ${state.genre === 'all' ? 'active' : ''}" data-genre="all">${t('allGenres')}</button>
          ${genres.map(g => `<button class="chip ${state.genre === g.slug ? 'active' : ''}" data-genre="${g.slug}">${esc(L(g))}
            <span class="muted" style="font-size:11px">${g.count}</span></button>`).join('')}
        </div>
        <div class="row" style="gap:8px;flex-wrap:wrap">
          <input id="films-q" placeholder="${t('searchPh')}" value="${esc(state.q)}" style="width:230px">
          <select id="films-year" class="select-mini">
            <option value="">${t('allYears')}</option>
            ${years.map(y => `<option ${String(state.year) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
          <select id="films-sort" class="select-mini">
            ${sorts.map(([v, k]) => `<option value="${v}" ${state.sort === v ? 'selected' : ''}>${t(k)}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-sm" id="films-reset">${t('reset')}</button>
        </div>
      </div>
      <div class="grid-films" id="films-grid">${skeletonCards(10)}</div>
      <div class="row" style="justify-content:center;margin-top:30px">
        <button class="btn btn-outline" id="load-more" style="display:none">${t('more')} ↓</button>
      </div>
    </div>`;

  const load = async (append = false) => {
    const qp = new URLSearchParams({ sort: state.sort, page: state.page, limit: 15 });
    if (state.q) qp.set('q', state.q);
    if (state.genre !== 'all') qp.set('genre', state.genre);
    if (state.year) qp.set('year', state.year);
    const d = await API.get('/films?' + qp);
    const grid = $('#films-grid');
    if (!append) grid.innerHTML = '';
    grid.insertAdjacentHTML('beforeend', d.items.map(f => posterCard(f)).join('') ||
      (!append ? emptyState(t('empty'), '🔍') : ''));
    $('#films-total').textContent = num(d.total);
    $('#load-more').style.display = d.page < d.pages ? '' : 'none';
    bindCards(grid);
    state.lastPages = d.pages;
  };
  const syncHash = () => {
    const qp = new URLSearchParams();
    if (state.q) qp.set('q', state.q);
    if (state.genre !== 'all') qp.set('genre', state.genre);
    if (state.sort !== 'popular') qp.set('sort', state.sort);
    if (state.year) qp.set('year', state.year);
    const h = '#/films' + (qp.toString() ? '?' + qp : '');
    if (location.hash !== h) history.replaceState(null, '', h);
  };
  const reload = () => { state.page = 1; syncHash(); load(false); };

  $$('#genre-chips .chip').forEach(b => b.onclick = () => {
    state.genre = b.dataset.genre;
    $$('#genre-chips .chip').forEach(x => x.classList.toggle('active', x === b));
    reload();
  });
  $('#films-q').oninput = debounce(e => { state.q = e.target.value.trim(); reload(); }, 320);
  $('#films-year').onchange = e => { state.year = e.target.value; reload(); };
  $('#films-sort').onchange = e => { state.sort = e.target.value; reload(); };
  $('#films-reset').onclick = () => {
    state.q = ''; state.genre = 'all'; state.year = ''; state.sort = 'popular';
    $('#films-q').value = ''; $('#films-year').value = ''; $('#films-sort').value = 'popular';
    $$('#genre-chips .chip').forEach((x, i) => x.classList.toggle('active', i === 0));
    reload();
  };
  $('#load-more').onclick = () => { state.page++; load(true); };
  load();
};

/* ------------------------------- Фильм бети ---------------------------- */
Pages.film = async function (app, slug) {
  app.innerHTML = `<div class="wrap" style="padding:50px 0"><div class="skel" style="height:420px"></div></div>`;
  const f = await API.get('/films/' + encodeURIComponent(slug));
  const rating = f.rating ? (+f.rating).toFixed(1) : '—';
  const cast = f.cast.filter(p => p.role !== 'director' && p.character !== 'Режиссёр');
  const crew = f.cast.filter(p => p.role === 'director' || p.character === 'Режиссёр');
  const byDate = {};
  f.showtimes.forEach(s => { const d = s.starts_at.slice(0, 10); (byDate[d] = byDate[d] || []).push(s); });
  const dates = Object.keys(byDate).sort();
  const dist = Array.from({ length: 10 }, (_, i) => 10 - i).map(r => {
    const n = +f.rating_dist[String(r)] || 0;
    const max = Math.max(1, ...Object.values(f.rating_dist).map(Number));
    return `<div class="row" style="gap:10px;font-size:12px;color:var(--muted)">
      <span style="width:18px;text-align:right">${r}</span>
      <div class="bar" style="flex:1;background:#252b35;height:6px;border-radius:99px;overflow:hidden">
        <i style="display:block;height:100%;width:${(n / max) * 100}%;background:var(--gold)"></i></div>
      <span style="width:26px">${n}</span></div>`;
  }).join('');

  app.innerHTML = `
  <section class="film-hero">
    <div class="bgi"><img src="${esc(f.backdrop || f.poster)}" alt=""></div>
    <div class="wrap">
      <div class="small muted" style="margin-bottom:18px"><a href="#/films" style="color:var(--gold-2)">${t('films')}</a> / ${esc(f.title_ky)}</div>
      <div class="film-layout">
        <div>
          <div class="film-poster"><img src="${esc(f.poster)}" alt="${esc(f.title_ky)}" style="width:100%"></div>
          <div class="stack" style="margin-top:14px">
            ${f.status === 'released'
              ? `<a class="btn btn-primary btn-block" href="#/showtimes?film=${esc(f.slug)}">🎟 ${t('watchNow')}</a>`
              : `<div class="panel center small muted" style="padding:14px">${t('comingSoon')} · ${f.release_date ? fmtDate(f.release_date) : ''}</div>`}
            <button class="btn btn-outline btn-block" id="wl-btn">${f.in_watchlist ? '✓ ' + t('inWatchlist') : '🔖 ' + t('watchlist')}</button>
            ${f.trailer ? `<a class="btn btn-ghost btn-block" href="${esc(f.trailer)}" target="_blank" rel="noopener">▶ Трейлер</a>` : ''}
          </div>
        </div>
        <div>
          <h1 class="film-title">${esc(f['title_' + LANG] || f.title_ky)}</h1>
          <div class="film-sub">
            ${LANG !== 'ky' ? `<span>${esc(f.title_ky)}</span><span class="dot"></span>` : ''}
            <span>${f.year}</span><span class="dot"></span><span>${f.runtime} ${t('min')}</span><span class="dot"></span>
            <span>${esc(L(f.genre))}</span><span class="dot"></span><span class="chip" style="padding:2px 8px;font-size:11px">${f.age_rating}</span>
            ${f.shows_in_cinema && f.status === 'released' ? `<span class="status paid">${t('nowInCinema')}</span>` : ''}
          </div>
          <div class="score">
            <div style="display:flex;gap:12px;align-items:center">
              <div><div class="big">${rating}</div><div class="small muted">${t('rating')} / 10</div></div>
              <div style="display:grid;gap:3px">
                <span class="stars" style="font-size:15px">${'★'.repeat(Math.round(+f.rating || 0))}${'☆'.repeat(10 - Math.round(+f.rating || 0))}</span>
                <span class="small muted">${f.review_count} ${t('votes')} · ${num(f.views)} 👁</span>
              </div>
            </div>
            <div style="flex:1;min-width:220px;display:grid;gap:2px">${dist}</div>
            <button class="btn btn-outline btn-sm" id="jump-review">✍ ${t('writeReview')}</button>
          </div>

          <p class="prose" style="margin-top:22px">${nl2br(L(f.synopsis, 'ky'))}</p>

          <div class="meta-grid">
            <div><span>${t('director')}</span><b><a href="#/films?q=${encodeURIComponent(L(f.director) || f.director_ky)}">${esc(L(f.director) || '—')}</a></b></div>
            <div><span>${t('studio')}</span><b>${esc(f.studio)}</b></div>
            <div><span>${t('country')}</span><b>${esc(f.country)}</b></div>
            <div><span>${t('language')}</span><b>${esc(f.language)}</b></div>
            <div><span>${t('year')}</span><b>${f.year}</b></div>
            <div><span>${t('runtime')}</span><b>${f.runtime} ${t('min')}</b></div>
          </div>

          ${cast.length ? `<h3 class="serif" style="font-size:21px;margin:26px 0 14px">${t('cast')}</h3>
          <div class="cast-strip">${cast.map(p => `<a class="cast-card" href="#/films?q=${encodeURIComponent(p.name_ky)}">
            <div class="ph">${esc(p[('name_' + LANG)]?.[0] || p.name_ky[0])}</div>
            <div style="font-size:13px;font-weight:700">${esc(p['name_' + LANG] || p.name_ky)}</div>
            ${p.character ? `<div class="small muted" style="margin-top:-6px">${esc(p.character)}</div>` : ''}</a>`).join('')}</div>` : ''}

          ${f.awards && L(f.awards) ? `<div class="panel" style="margin-top:24px;border-color:#3a3a2a;background:rgba(227,178,92,.06)">
            <div class="kicker">${t('awards')}</div><p style="margin:10px 0 0;color:#d8d3c6">${esc(L(f.awards))}</p></div>` : ''}
        </div>
      </div>
    </div>
  </section>

  <section class="wrap section" id="showtimes-section">
    ${sectionHead(t('showtimes'), t('showtimes'), t('chooseDate'))}
    ${dates.length ? `<div class="date-strip" id="film-dates">
        ${dates.slice(0, 7).map((d, i) => `<button class="date-btn ${i === 0 ? 'active' : ''}" data-date="${d}">
          <b>${fmtDayLabel(d)}</b><span>${fmtDate(d)}</span></button>`).join('')}
      </div>
      <div class="stack" id="film-showtimes"></div>`
      : emptyState(t('emptyShowtimes'), '🎬')}
  </section>

  <section class="wrap section" id="reviews-section">
    ${sectionHead(t('reviews'), `${t('reviews')} (${f.review_count})`, '')}
    <div style="display:grid;grid-template-columns:1fr 360px;gap:30px" class="reviews-layout">
      <div id="reviews-list">
        ${f.reviews.length ? f.reviews.map(r => reviewRow(r)).join('') : emptyState(t('noReviews'), '💬')}
      </div>
      <div class="panel" style="align-self:start">
        <h3 style="font-size:16px;margin-bottom:12px">${t('writeReview')}</h3>
        <div class="field" style="margin-bottom:12px"><span>${t('yourRating')}</span>
          <div class="rating-input" id="rating-input">${Array.from({ length: 10 }, (_, i) => `<button data-r="${i + 1}">${i + 1}</button>`).join('')}</div>
        </div>
        <label class="field"><span>${t('reviews')}</span><textarea id="review-body" placeholder="${t('reviewPh')}"></textarea></label>
        <button class="btn btn-primary btn-block" id="review-submit" style="margin-top:12px">${t('send')}</button>
        <p class="small muted" id="review-msg" style="margin-top:8px"></p>
      </div>
    </div>
  </section>

  ${f.related.length ? `<section class="wrap section">
    ${sectionHead(t('more'), t('genre') + ': ' + L(f.genre), '')}
    <div class="grid-films">${f.related.map(x => posterCard(x)).join('')}</div></section>` : ''}`;

  bindCards(app);

  // сеанс күндөрү
  const renderDate = (date) => {
    const list = byDate[date] || [];
    $('#film-showtimes').innerHTML = list.map(s => `<div class="show-card">
      <div style="flex:1 1 220px">
        <b>${esc(s.cinema_name)}</b> <span class="muted small">· ${esc(s.city)}</span>
        <div class="muted small">${esc(s.hall_name)} · ${esc(s.format)} · ${esc(s.subtitle_lang)}</div>
      </div>
      <button class="time-btn" data-show="${s.id}"><b>${fmtDate(s.starts_at, { time: true })}</b><small>${money(s.price)}</small></button>
    </div>`).join('');
    bindTonight($('#film-showtimes'));
  };
  $$('#film-dates .date-btn').forEach(b => b.onclick = () => {
    $$('#film-dates .date-btn').forEach(x => x.classList.toggle('active', x === b));
    renderDate(b.dataset.date);
  });
  if (dates.length) renderDate(dates[0]);

  // watchlist
  $('#wl-btn').onclick = async () => {
    if (!State.user) return openAuth('login');
    try {
      const r = await API.post(`/films/${encodeURIComponent(f.slug)}/watchlist`);
      $('#wl-btn').textContent = r.in_watchlist ? '✓ ' + t('inWatchlist') : '🔖 ' + t('watchlist');
      toast(r.in_watchlist ? t('inWatchlist') : t('watchlist'));
    } catch (e) { toast(e.message, 'bad'); }
  };

  // пикир
  let myRating = 0;
  const userReview = State.user ? f.reviews.find(r => r.user_id === State.user.id) : null;
  if (userReview) {
    myRating = userReview.rating;
    $('#review-body').value = userReview.body || '';
    $$('#rating-input button').forEach(b => b.classList.toggle('on', +b.dataset.r <= myRating));
  }
  $$('#rating-input button').forEach(b => b.onclick = () => {
    myRating = +b.dataset.r;
    $$('#rating-input button').forEach(x => x.classList.toggle('on', +x.dataset.r <= myRating));
  });
  $('#jump-review').onclick = () => { $('#reviews-section').scrollIntoView({ behavior: 'smooth' }); $('#review-body').focus(); };
  $('#review-submit').onclick = async () => {
    const msg = $('#review-msg');
    if (!State.user) { openAuth('login', () => Pages.film(app, slug)); return; }
    if (!myRating) { msg.textContent = t('yourRating'); msg.style.color = '#ff9382'; return; }
    const btn = $('#review-submit'); btn.disabled = true; btn.textContent = t('processing');
    try {
      await API.post(`/films/${encodeURIComponent(f.slug)}/reviews`, { rating: myRating, body: $('#review-body').value });
      toast(t('saved'), 'ok');
      const fresh = await API.get('/films/' + encodeURIComponent(slug));
      f.reviews = fresh.reviews; f.review_count = fresh.review_count; f.rating = fresh.rating; f.rating_dist = fresh.rating_dist;
      $('#reviews-list').innerHTML = f.reviews.length ? f.reviews.map(r => reviewRow(r)).join('') : emptyState(t('noReviews'), '💬');
      bindReviewDelete(slug, app);
    } catch (e) { msg.textContent = e.message; msg.style.color = '#ff9382'; }
    btn.disabled = false; btn.textContent = t('send');
  };
  bindReviewDelete(slug, app);
};

function reviewRow(r) {
  return `<div class="review" data-review="${r.id}">
    <div class="who">
      <div class="mini">${esc((r.user_name || '?')[0])}</div>
      <div><b>${esc(r.user_name)}</b><div class="muted small">${timeAgo(r.created_at)}</div></div>
      <div style="margin-left:auto;display:flex;gap:8px;align-items:center">
        <span class="stars">${'★'.repeat(Math.round(r.rating / 2))}${'☆'.repeat(5 - Math.round(r.rating / 2))}</span>
        <b style="color:var(--gold-2)">${r.rating}/10</b>
      </div>
    </div>
    ${r.body ? `<p style="margin:0;color:#c9cdd5">${nl2br(r.body)}</p>` : ''}
    ${State.user && r.user_id === State.user.id ? `<button class="btn btn-ghost btn-sm" data-del-review="${r.id}" style="justify-self:start;padding-left:0;color:#ff8f7d">${t('cancel')}</button>` : ''}
  </div>`;
}

function bindReviewDelete(slug, app) {
  $$('[data-del-review]').forEach(b => b.onclick = async () => {
    if (!confirm('Пикирди өчүрөсүзбү?')) return;
    try {
      await API.del(`/films/${encodeURIComponent(slug)}/reviews`);
      toast(t('saved'));
      Pages.film(app, slug);
    } catch (e) { toast(e.message, 'bad'); }
  });
}

/* ------------------------------ Кинотеатрлар --------------------------- */
Pages.cinemas = async function (app) {
  const d = await API.get('/cinemas');
  app.innerHTML = `
    <div class="wrap section" style="padding-top:36px">
      <div class="kicker">${t('cinemas')}</div>
      <h1 class="serif" style="font-size:clamp(30px,4vw,46px);margin:10px 0 6px">${t('chooseCinema')}</h1>
      <p class="muted">${d.cinemas.length} ${t('cinemasCount')} · ${d.cities.join(' · ')}</p>
      <div class="stack" style="margin-top:26px">
        ${d.cinemas.map(c => `<div class="panel" style="display:grid;gap:18px">
          <div class="spread" style="flex-wrap:wrap">
            <div>
              <h2 class="serif" style="font-size:25px">${esc(c.name)}</h2>
              <div class="muted small" style="margin-top:6px">📍 ${esc(c.city)}, ${esc(c.address)} · ☎ ${esc(c.phone)}</div>
            </div>
            <div class="row">
              ${c.halls.map(h => `<span class="chip" style="pointer-events:none">${esc(h.name)} · ${esc(h.format)}
                · ${h.rows}×${h.seats_per_row}</span>`).join('')}
            </div>
          </div>
          <div>
            <div class="kicker" style="margin-bottom:10px">${t('filmsToday')}</div>
            <div class="grid-films" style="grid-template-columns:repeat(6,1fr)">${c.films.map(f => posterCard(f)).join('') ||
              `<p class="muted small">${t('emptyShowtimes')}</p>`}</div>
          </div>
          <a class="btn btn-outline btn-sm" style="justify-self:start" href="#/showtimes?cinema=${c.id}">${t('showtimes')} →</a>
        </div>`).join('')}
      </div>
    </div>`;
  bindCards(app);
};

/* -------------------------------- Сеанстар ----------------------------- */
Pages.showtimes = async function (app, args, params) {
  const p = params || new URLSearchParams();
  const state = {
    date: p.get('date') || '',
    cinema: p.get('cinema') || '',
    film: p.get('film') || '',
    city: p.get('city') || '',
  };
  const [cins, datesResp] = await Promise.all([API.get('/cinemas'), API.get('/showtimes')]);
  const dates = datesResp.dates;
  if (!state.date) state.date = dates[0].date;
  if (!state.city && cins.cities.length) state.city = cins.cities[0];

  app.innerHTML = `
    <div class="wrap section" style="padding-top:36px">
      <div class="kicker">${t('sessions')}</div>
      <h1 class="serif" style="font-size:clamp(30px,4vw,46px);margin:10px 0 6px">${t('heroSessions')}</h1>
      <p class="muted">${t('chooseDate')} · ${t('buy')} билет онлайн</p>

      <div class="date-strip" id="st-dates" style="margin-top:22px">
        ${dates.map(d => `<button class="date-btn ${d.date === state.date ? 'active' : ''}" data-date="${d.date}">
          <b>${d.label}</b><span>${d.short}</span></button>`).join('')}
      </div>

      <div class="toolbar">
        <div class="chips" id="st-cities">
          ${cins.cities.map(c => `<button class="chip ${c === state.city ? 'active' : ''}" data-city="${esc(c)}">${esc(c)}</button>`).join('')}
        </div>
        <div class="row">
          <select id="st-cinema" class="select-mini">
            <option value="">${t('allCinemas')}</option>
            ${cins.cinemas.map(c => `<option value="${c.id}" ${String(state.cinema) === String(c.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <a class="btn btn-ghost btn-sm" href="#/films">${t('films')} →</a>
        </div>
      </div>

      <div id="st-results">${skeletonCards(4)}</div>
    </div>`;

  const load = async () => {
    const qp = new URLSearchParams({ date: state.date });
    if (state.cinema) qp.set('cinema_id', state.cinema);
    if (state.film) qp.set('film_slug', state.film);
    if (!state.cinema && state.city) qp.set('city', state.city);
    const d = await API.get('/showtimes?' + qp);
    const byFilm = {};
    d.items.forEach(s => { (byFilm[s.film_id] = byFilm[s.film_id] || { ...s, shows: [] }).shows.push(s); });
    const groups = Object.values(byFilm);
    $('#st-results').innerHTML = groups.length ? `<div class="stack" style="gap:14px">
      ${groups.map(g => `<div class="show-card" style="align-items:flex-start">
        <img src="${esc(g.poster)}" alt="">
        <div style="flex:1 1 260px">
          <a href="#/film/${esc(g.film_slug)}" style="font-weight:700;font-size:16px">${esc(g.title_ky)}</a>
          <div class="muted small" style="margin:4px 0 10px">${g.year} · ${g.runtime} ${t('min')} · ${g.age_rating} · ${esc(g.cinema_name)} · ${esc(g.hall_name)}</div>
          <div class="times">${g.shows.map(s => `<button class="time-btn" data-show="${s.id}">
            <b>${fmtDate(s.starts_at, { time: true })}</b><small>${money(s.price)} · ${esc(s.format)}</small></button>`).join('')}</div>
        </div>
      </div>`).join('')}</div>` : emptyState(t('emptyShowtimes'), '🎬');
    bindTonight($('#st-results'));
  };

  $$('#st-dates .date-btn').forEach(b => b.onclick = () => {
    state.date = b.dataset.date;
    $$('#st-dates .date-btn').forEach(x => x.classList.toggle('active', x === b));
    load();
  });
  $$('#st-cities .chip').forEach(b => b.onclick = () => {
    state.city = b.dataset.city; state.cinema = ''; $('#st-cinema').value = '';
    $$('#st-cities .chip').forEach(x => x.classList.toggle('active', x === b));
    load();
  });
  $('#st-cinema').onchange = e => { state.cinema = e.target.value; load(); };
  load();
};

/* ------------------------------- Долбоор жөнүндө ------------------------ */
Pages.about = async function (app) {
  app.innerHTML = `
    <div class="wrap section" style="padding-top:40px;max-width:900px">
      <div class="kicker">KINO.KG</div>
      <h1 class="serif" style="font-size:clamp(32px,4.4vw,52px);margin:12px 0">${t('aboutTitle')}</h1>
      <p class="prose">${t('aboutLead')}</p>
      <p class="prose">${t('aboutBody')}</p>

      <div class="panel" style="margin-top:28px">
        <div class="kicker">${t('techTitle')}</div>
        <div class="stack" style="margin-top:14px">
          ${[
            ['🎬', 'Каталог', '16 кыргыз тасмасы — классика жана заманбап. Ар бири кыргыз, орус, англис тилдеринде.'],
            ['🎟', 'Билет сатуу', 'Орун тандоо, 12 мүнөткө кармоо, промокод, төлөм жана QR-билеттер.'],
            ['🔐', 'Коопсуздук', 'PBKDF2 пароль хэши, HTTP-only сессиялар, CSRF жана rate-limit коргоо.'],
            ['💳', 'Төлөм', 'Карта, Elcart, O!Bank (демо-шлюз). Чыныгы акча алынбайт.'],
          ].map(([i, h, p]) => `<div class="row" style="align-items:flex-start;gap:14px">
            <div style="font-size:22px">${i}</div><div><b>${h}</b><div class="muted small">${p}</div></div></div>`).join('')}
        </div>
      </div>

      <h2 class="serif" style="font-size:28px;margin:38px 0 14px" id="faq">${t('faqTitle')}</h2>
      <div class="stack">
        ${[
          ['Билетти кантип алам?', 'Фильмди тандап, сеансты жана орунду тандаңыз, байланыш маалыматтарын толтуруп төлөңүз. Билет дароо чыгат.'],
          ['Билет кайсы жерде?', 'Төлөмдөн кийин экранда QR-код менен билет пайда болот. Аны кинотеатрда көрсөтөсүз.'],
          ['Акча чын эле алынабы?', 'Жок. Бул демо-долбоор: төлөм шлюзу симуляция режиминде иштейт. Тест карта: 4242 4242 4242 4242.'],
          ['Промокод барбы?', 'Ооба: KINO10 (10%), KYRGYZ20 (20%), STUDENT15 (15%).'],
          ['Заказды кантип көрөм?', 'Киргенден кийин «Менин билеттерим» жана «Заказдар» бөлүмдөрүнөн.'],
        ].map(([q, a]) => `<details class="panel" style="padding:16px 20px">
          <summary style="cursor:pointer;font-weight:700">${q}</summary>
          <p class="muted" style="margin:10px 0 0">${a}</p></details>`).join('')}
      </div>

      <h2 class="serif" style="font-size:28px;margin:38px 0 14px" id="refund">${t('refundTitle')}</h2>
      <div class="panel">
        <ul class="muted" style="margin:0;padding-left:20px;display:grid;gap:10px">
          <li>Сеанс башталганга 2 саат калганга чейин билетти толук кайтарууга болот.</li>
          <li>Сеанс башталганга 2 сааттан аз калганда — 50% кайтарылат.</li>
          <li>Сеанс башталгандан кийин кайтаруу мүмкүн эмес.</li>
          <li>Кайтаруу үчүн info@kinokg.kg дарегине заказдын кодун жазыңыз же админ панелинен «Кайтаруу» баскычын басыңыз.</li>
          <li>Акча 3-5 жумуш күнүнүн ичинде төлөм жасалган ыкмага кайтарылат.</li>
        </ul>
      </div>
      <div style="height:40px"></div>
    </div>`;
};
