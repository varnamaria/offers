/* Шапка: после прокрутки остаётся одна строка; меню закрывается по Esc и клику мимо */
(function () {
  var hd = document.querySelector('.hd'), menu = document.querySelector('.menu');
  if (!hd) return;
  function onScroll() { hd.classList.toggle('solid', window.scrollY > 60); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  document.addEventListener('click', function (e) { if (menu.open && !menu.contains(e.target)) menu.open = false; });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
  });
})();

/* Заявка: проверка полей, отправка в mailer.php, при успехе — окно «Спасибо». Без JS mailer.php открывает thanks.html */
(function () {
  var f = document.getElementById('lead'), sent = document.getElementById('sent');
  if (!f || !sent) return;
  var btn = f.querySelector('[type=submit]'), status = f.querySelector('.status'), label = btn.textContent, busy = false;
  var MSG = {
    sending: 'Отправляем…',
    error: 'Не отправилось. Попробуйте ещё раз или напишите в мессенджер',
    phone: 'Телефон: от 10 цифр, можно с +7',
    consent: 'Без согласия мы не можем принять заявку',
    links: 'Уберите ссылки из заявки — так мы отсекаем спам'
  };
  function mark(el, text) {
    var box = el.closest('label');
    box.classList.add('bad');
    el.setAttribute('aria-invalid', 'true');
    var p = document.createElement('p');
    p.className = 'err all';
    p.textContent = text;
    if (el.type === 'checkbox') box.after(p); else box.append(p);
  }
  function clean() {
    f.querySelectorAll('.err:not(.status)').forEach(function (n) { n.remove(); });
    f.querySelectorAll('.bad').forEach(function (n) { n.classList.remove('bad'); });
    f.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    status.textContent = '';
  }
  f.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (busy) return;
    clean();
    var bad = [];
    if (f.elements.phone.value.replace(/\D/g, '').length < 10) { mark(f.elements.phone, MSG.phone); bad.push(f.elements.phone); }
    if (!f.elements.consent.checked) { mark(f.elements.consent, MSG.consent); bad.push(f.elements.consent); }
    if (bad.length) { bad[0].focus(); return; }
    busy = true; btn.disabled = true; btn.textContent = MSG.sending;
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 15000);
    try {
      if (!f.hasAttribute('data-demo')) {   // data-demo — только в превью: заявка никуда не уходит
        var r = await fetch(f.action, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' }, signal: ctrl.signal });
        var j = await r.json().catch(function () { return {}; });
        if (!r.ok || !j.ok) throw new Error(j.error || r.status);
      }
      f.reset();
      sent.showModal();
    } catch (err) {
      status.textContent = MSG[err.message] || MSG.error;   // введённое не стираем
      status.focus();
    } finally {
      clearTimeout(timer);
      busy = false; btn.disabled = false; btn.textContent = label;
    }
  });
  sent.addEventListener('click', function (e) { if (e.target === sent || e.target.closest('[data-close]')) sent.close(); });
})();

/* Согласие на cookie. Метрика грузится только после «Принять»; выбор хранится год, изменить — «Настройки cookie» в подвале.
   Карте и другим виджетам: слушать событие site:consent или проверить siteConsent() === 'yes' */
(function () {
  var YM_ID = '';                       // номер счётчика Яндекс Метрики; пусто — не грузится
  var KEY = 'cookie-consent', YEAR = 365 * 24 * 3600 * 1000;
  var box = document.getElementById('cookie'), opener = null, loaded = false;

  function read() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY));
      return s && Date.now() - s.time < YEAR ? s.choice : '';
    } catch (e) { return ''; }
  }
  function metrika() {
    if (!YM_ID || loaded) return;
    loaded = true;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(s);
    // webvisor выключен: имя и телефон из формы в Метрику не передаём
    window.ym(YM_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webvisor: false });
  }
  function choose(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({ choice: choice, time: Date.now() })); } catch (e) {}
    box.hidden = true;
    if (opener) { opener.focus(); opener = null; }
    if (choice === 'yes') metrika();
    else if (loaded) { location.reload(); return; }   // согласие отозвали — перезагрузка уже без счётчика
    document.dispatchEvent(new CustomEvent('site:consent', { detail: choice }));
  }
  window.siteConsent = read;
  if (!box) return;
  box.querySelector('[data-yes]').addEventListener('click', function () { choose('yes'); });
  box.querySelector('[data-no]').addEventListener('click', function () { choose('no'); });
  document.querySelectorAll('[data-cookie-open]').forEach(function (b) {
    b.hidden = false;
    b.addEventListener('click', function () { opener = b; box.hidden = false; box.querySelector('[data-yes]').focus(); });
  });
  var now = read();
  if (now === 'yes') metrika();
  else if (!now) box.hidden = false;
})();
