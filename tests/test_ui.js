/**
 * KINO.KG — фронтенддин smoke-тесттери (jsdom).
 * Сервер иштеп турган болушу керек:  python3 app.py  (PORT=8000)
 *
 * Иштетүү:
 *   npm i jsdom --no-save
 *   BASE=http://localhost:8000 node tests/test_ui.js
 */
const path = require('path');
let JSDOM, VirtualConsole;
try {
  ({ JSDOM, VirtualConsole } = require('jsdom'));
} catch (e) {
  console.error('jsdom табылган жок. Орнотуңуз:  npm i jsdom --no-save');
  process.exit(2);
}

const BASE = process.env.BASE || 'http://localhost:8000';
const SCRIPTS = ['vendor-qrcode', 'core', 'pages-main', 'pages-booking', 'pages-account']
  .map(n => `/static/js/${n}.js`);
const errors = [];
const vc = new VirtualConsole();
vc.on('jsdomError', e => errors.push(e.detail?.message || e.message));
const wait = ms => new Promise(r => setTimeout(r, ms));
let pass = 0, fail = 0;
const ok = (cond, label) => { cond ? pass++ : fail++; console.log(`${cond ? '✓' : '✗'} ${label}`); };

async function boot(hashPath) {
  const html = await (await fetch(BASE + '/')).text();
  const dom = new JSDOM(html, {
    url: BASE + '/#' + hashPath, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.fetch = (u, o = {}) => fetch(new URL(u, BASE).toString(), o);
      w.scrollTo = () => {}; w.confirm = () => true; w.print = () => {};
      w.URL.createObjectURL = () => 'blob:x';
      w.addEventListener('error', e => errors.push('window: ' + e.message));
    }
  });
  for (const src of SCRIPTS) {
    const s = dom.window.document.createElement('script');
    s.textContent = await (await fetch(BASE + src)).text();
    dom.window.document.body.appendChild(s);
  }
  await wait(150);
  dom.window.dispatchEvent(new dom.window.Event('DOMContentLoaded'));
  await wait(1000);
  return dom;
}

(async () => {
  // 1. Башкы бет
  let dom = await boot('/');
  let doc = dom.window.document;
  ok(doc.querySelectorAll('#grid-now .poster-card').length === 5, 'башкы бет: 5 карточка');
  ok(doc.querySelectorAll('#tonight-list .show-card').length > 0, 'башкы бет: бүгүнкү сеанстар');
  ok(doc.querySelectorAll('#genres-section .chip').length >= 6, 'башкы бет: жанрлар');
  dom.window.close();

  // 2. Каталог
  dom = await boot('/films?genre=drama');
  doc = dom.window.document;
  ok(doc.querySelectorAll('#films-grid .poster-card').length > 3, 'каталог: жанр фильтри');
  ok(doc.querySelector('#films-total').textContent !== '—', 'каталог: жалпы сан');
  dom.window.close();

  // 3. Фильм бети
  dom = await boot('/film/ak-keme');
  doc = dom.window.document;
  ok(doc.querySelector('.film-title').textContent === 'Ак кеме', 'фильм бети: аталышы');
  ok(doc.querySelectorAll('#film-dates .date-btn').length >= 3, 'фильм бети: сеанс күндөрү');
  ok(doc.querySelector('#reviews-list').textContent.length > 10, 'фильм бети: пикирлер');
  dom.window.close();

  // 4. Зал картасы + заказ + төлөм + билет
  const st = await (await fetch(BASE + '/api/showtimes')).json();
  dom = await boot('/book/' + st.items[0].id);
  doc = dom.window.document;
  const win = dom.window;
  const seats = [...doc.querySelectorAll('#hall-grid .seat:not([disabled])')];
  ok(seats.length > 50, `зал картасы: ${seats.length} бош орун`);
  seats[0].click(); seats[1].click();
  await wait(100);
  ok(doc.querySelectorAll('#hall-grid .seat.selected').length === 2, '2 орун тандалды');
  ok(/сом/.test(doc.querySelector('.summary .total b').textContent), 'жалпы сумма эсептелди');
  doc.querySelector('[name=email]').value = 'uitest@mail.kg';
  doc.querySelector('#to-pay').click();
  await wait(1500);
  ok(/#\/checkout\//.test(win.location.hash), 'төлөм бетине өтүү');
  const num = doc.querySelector('#card-number');
  num.value = '4242424242424242'; num.dispatchEvent(new win.Event('input'));
  doc.querySelector('#card-exp').value = '12/30';
  doc.querySelector('#card-cvc').value = '123';
  const payBtn = [...doc.querySelectorAll('.btn-primary')].find(b => /Төлөө/.test(b.textContent));
  if (!payBtn) console.log('   ⚠ Төлөө баскычы табылган жок');
  payBtn && payBtn.click();
  await wait(1800);
  const toastText = [...doc.querySelectorAll('#toasts .toast')].map(x => x.textContent).join(' | ');
  if (toastText) console.log('   билдирүү:', toastText);
  ok(/#\/order\//.test(win.location.hash), 'заказ бетине өтүү');
  ok(doc.querySelectorAll('.ticket').length === 2, '2 QR-билет чыгарылды');
  dom.window.close();

  // 5. Кинотеатрлар / сеанстар / долбоор
  for (const [route, sel, label] of [['/cinemas', '.panel', 'кинотеатрлар'],
                                     ['/showtimes', '#st-results .show-card', 'сеанстар'],
                                     ['/about', 'details', 'долбоор жөнүндө']]) {
    dom = await boot(route);
    ok(dom.window.document.querySelectorAll(sel).length > 0, label);
    dom.window.close();
  }

  // 6. Конок → кирүү формасы
  dom = await boot('/account/tickets');
  ok(!!dom.window.document.querySelector('#acc-login'), 'кабинет: кирүү талабы');
  dom.window.close();

  console.log(`\n${pass} өттү, ${fail} ката`);
  console.log('JavaScript каталары:', errors.length ? [...new Set(errors)].slice(0, 5) : 'жок ✓');
  process.exit(fail || errors.length ? 1 : 0);
})();
