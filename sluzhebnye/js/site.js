/* Шапка: вверху прозрачная, после прокрутки — заливка и одна строка; меню закрывается по Esc и клику мимо.
   Кнопки с data-ask открывают форму заявки в шапке: data-ask="dates" — сразу календарь, "guests" — выбор гостей. Без JS они ведут по ссылке */
(function () {
  var hd = document.querySelector('.hd'), menu = document.querySelector('.menu'), ask = document.getElementById('ask');
  if (!hd) return;
  var opener = null, openers = document.querySelectorAll('[data-ask]'), block = document.getElementById('zayavka');
  document.documentElement.classList.add('js');
  hd.classList.add('live');
  function paint() { hd.classList.toggle('solid', window.scrollY > 24 || !!ask && !ask.hidden); }
  function toggleAsk(open) {
    ask.hidden = !open;
    hd.classList.toggle('asking', open);
    openers.forEach(function (a) { a.setAttribute('aria-expanded', open); });
    paint();
    document.dispatchEvent(new Event('site:overlay'));
  }
  function closeAsk(back) {
    if (!ask || ask.hidden) return;
    toggleAsk(false);
    if (back && opener) opener.focus({ preventScroll: true });
  }
  window.siteCloseAsk = closeAsk;
  window.addEventListener('scroll', paint, { passive: true });
  paint();
  if (ask) openers.forEach(function (a) {
    a.setAttribute('role', 'button');
    a.setAttribute('aria-controls', 'ask');
    a.setAttribute('aria-expanded', 'false');
    a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
    a.addEventListener('click', function (e) { e.preventDefault(); openAsk(a); });
  });
  function openAsk(a) {
    opener = menu.contains(a) ? menu.querySelector('summary') : a;   // кнопка из меню спрячется вместе с ним
    menu.open = false;
    toggleAsk(true);
    var want = a.dataset.ask || '';
    if (want === 'dates') ask.querySelector('.cal-btn').dispatchEvent(new Event('site:open'));
    else if (want) ask.querySelector('[name=' + want + ']').focus();
    else document.getElementById('ask-h').focus();
  }
  // обычная ссылка на блок заявки (оглавление): блок виден — прокрутка к нему, спрятан — открываем форму в шапке
  if (ask) document.querySelectorAll('a[href$="#zayavka"]:not([data-ask])').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (block && block.offsetParent) { closeAsk(false); return; }
      e.preventDefault();
      openAsk(a);
    });
  });
  if (ask && location.hash === '#zayavka' && !(block && block.offsetParent)) toggleAsk(true);   // пришли по ссылке на блок, а он спрятан
  if (ask) ask.querySelector('[data-ask-close]').addEventListener('click', function () { closeAsk(true); });
  menu.addEventListener('toggle', function () { if (menu.open) closeAsk(false); document.dispatchEvent(new Event('site:overlay')); });
  document.addEventListener('pointerdown', function (e) {
    if (hd.contains(e.target) || e.target.closest('[data-ask],a[href$="#zayavka"],dialog,.cookie')) return;
    menu.open = false;
    closeAsk(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (menu.open) { menu.open = false; menu.querySelector('summary').focus(); } else closeAsk(true);
  });
})();

/* Календарь к полю дат: первый клик — заезд, второй — отъезд. В поле можно и писать словами: «середина июня».
   В форме шапки на компьютере открыт всегда, на широком экране — два месяца; в остальных местах раскрывается под полем.
   На телефоне первое касание поля открывает календарь без клавиатуры, второе — клавиатуру */
(function () {
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  var TITLES = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
  var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" d="M6 9l6 6 6-6"/></svg>';
  var AHEAD = 18;                          // на сколько месяцев вперёд
  var touch = window.matchMedia('(pointer:coarse)'), desk = window.matchMedia('(min-width:861px)'), wide = window.matchMedia('(min-width:1140px)');

  function text(a, b) {
    var y = ' ' + (b || a).getFullYear(), m = function (d) { return ' ' + MONTHS[d.getMonth()]; };
    if (!b) return a.getDate() + m(a) + y;
    if (a.getFullYear() !== b.getFullYear()) return a.getDate() + m(a) + ' ' + a.getFullYear() + ' – ' + b.getDate() + m(b) + y;
    if (a.getMonth() !== b.getMonth()) return a.getDate() + m(a) + ' – ' + b.getDate() + m(b) + y;
    return a.getDate() + '–' + b.getDate() + m(b) + y;
  }

  document.querySelectorAll('.fld.dates').forEach(function (fld) {
    var input = fld.querySelector('input'), btn = fld.querySelector('.cal-btn'), cal = fld.querySelector('.cal');
    var now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var first = new Date(today.getFullYear(), today.getMonth(), 1), last = new Date(today.getFullYear(), today.getMonth() + AHEAD, 0);
    var view = first, from = null, to = null, mine = false;

    var inHead = !!fld.closest('#ask');
    function fixed() { return false; }                                      // календарь везде выпадает из поля дат (Мария 18.12; раньше в шапке был открыт всегда)
    function count() { return 1; }                                          // один месяц: форма в шапке компактнее (Мария 18.12)
    function month(d, add) { return new Date(d.getFullYear(), d.getMonth() + (add || 0), 1); }
    function day(d) { return cal.querySelector('[data-t="' + d.getTime() + '"]'); }
    function arrow(step, off) { return '<button type="button" data-go="' + step + '" aria-label="' + (step < 0 ? 'Предыдущий' : 'Следующий') + ' месяц"' + (off ? ' disabled' : '') + '>' + ARROW + '</button>'; }
    function grid(m) {
      var n = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), out = '';
      for (var k = 1; k <= n; k++) {
        var d = new Date(m.getFullYear(), m.getMonth(), k), t = d.getTime(), sel = from && t === from.getTime() || to && t === to.getTime();
        out += '<button type="button" data-t="' + t + '" tabindex="-1" aria-label="' + text(d) + '" aria-pressed="' + !!sel + '"' +
          (sel ? ' class="sel"' : from && to && d > from && d < to ? ' class="in"' : '') + (d < today ? ' disabled' : '') +
          (k === 1 ? ' style="grid-column-start:' + ((d.getDay() + 6) % 7 + 1) + '"' : '') + '>' + k + '</button>';
      }
      return '<div class="cal-days">' + ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (w) { return '<b aria-hidden="true">' + w + '</b>'; }).join('') + out + '</div>';
    }
    function draw(focus) {
      var n = count(), opts = '', html = '';
      if (month(view, n - 1) > last) view = month(last, 1 - n);
      for (var i = 0; i <= AHEAD - n; i++) {
        var o = month(first, i);
        opts += '<option value="' + i + '"' + (o.getTime() === view.getTime() ? ' selected' : '') + '>' + TITLES[o.getMonth()] + ' ' + o.getFullYear() + '</option>';
      }
      for (var k = 0; k < n; k++) {
        var m = month(view, k);
        html += '<div><div class="cal-top">' + (k ? '<strong>' + TITLES[m.getMonth()] + ' ' + m.getFullYear() + '</strong>' : arrow(-1, view <= first) + '<select aria-label="Месяц">' + opts + '</select>') +
          (k === n - 1 ? arrow(1, month(m, 1) > last) : '') + '</div>' + grid(m) + '</div>';
      }
      cal.innerHTML = html;
      var stop = from && day(from) || cal.querySelector('.cal-days button:enabled');   // сюда попадает Tab, дальше стрелки
      if (stop) stop.tabIndex = 0;
      if (focus && day(focus)) { if (stop) stop.tabIndex = -1; day(focus).tabIndex = 0; day(focus).focus({ preventScroll: true }); }
    }
    function go(step) { view = month(view, step); }
    function open(focusDay) {
      if (cal.hidden) {
        if (from) view = month(from);
        cal.hidden = false;
        btn.setAttribute('aria-expanded', 'true');
        draw();
        cal.scrollIntoView({ block: 'nearest' });
      }
      if (focusDay) { var d = cal.querySelector('.cal-days [tabindex="0"]'); if (d) d.focus({ preventScroll: true }); }
    }
    function close() {
      if (cal.hidden || fixed()) return;
      cal.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      if (touch.matches) input.inputMode = 'none';
    }
    function layout() { if (fixed()) { cal.hidden = false; draw(); } else if (inHead) { cal.hidden = true; } btn.setAttribute('aria-expanded', !cal.hidden); }
    function put(value) { mine = true; input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); mine = false; }

    btn.hidden = false;
    if (touch.matches) input.inputMode = 'none';
    btn.addEventListener('click', function () { if (cal.hidden || fixed()) open(true); else close(); });
    btn.addEventListener('site:open', function () { open(true); });
    input.addEventListener('click', function () {
      if (cal.hidden) { open(); return; }
      if (touch.matches && input.inputMode === 'none') { if (!fixed()) close(); input.inputMode = 'text'; input.blur(); input.focus(); }
    });
    input.addEventListener('blur', function () { if (touch.matches) setTimeout(function () { if (document.activeElement !== input) input.inputMode = 'none'; }, 0); });
    input.addEventListener('input', function () { if (!mine) { from = to = null; if (!cal.hidden) draw(); } });   // написали словами — выбор в календаре сбрасываем
    cal.addEventListener('change', function (e) { view = month(first, Number(e.target.value)); draw(); cal.querySelector('select').focus(); e.stopPropagation(); });
    cal.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.go) { go(Number(b.dataset.go)); draw(); var same = cal.querySelector('[data-go="' + b.dataset.go + '"]'); (same.disabled ? cal.querySelector('select') : same).focus(); return; }
      var d = new Date(Number(b.dataset.t));
      if (!from || to || d < from) { from = d; to = null; } else if (d > from) to = d;
      put(text(from, to));
      draw(d);
      if (to && !fixed()) { close(); btn.focus({ preventScroll: true }); }
    });
    cal.addEventListener('mouseover', function (e) {       // пока выбираем отъезд, подсвечиваем будущий период
      if (!from || to || !e.target.dataset.t) return;
      cal.querySelectorAll('[data-t]').forEach(function (b) { var t = Number(b.dataset.t); b.classList.toggle('in', t > from.getTime() && t <= Number(e.target.dataset.t)); });
    });
    cal.addEventListener('keydown', function (e) {
      var t = e.target.dataset && e.target.dataset.t;
      if (!t) return;
      var d = new Date(Number(t)), step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key], mon = { PageUp: -1, PageDown: 1 }[e.key];
      if (!step && !mon) return;
      e.preventDefault();
      d = step ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + step)
        : new Date(d.getFullYear(), d.getMonth() + mon, Math.min(d.getDate(), new Date(d.getFullYear(), d.getMonth() + mon + 1, 0).getDate()));
      d = d < today ? today : d > last ? last : d;
      if (month(d) < view) view = month(d); else if (month(d) > month(view, count() - 1)) view = month(d, 1 - count());
      draw(d);
    });
    fld.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !cal.hidden && !fixed()) { e.stopPropagation(); close(); btn.focus(); } });
    fld.addEventListener('focusout', function (e) { if (e.relatedTarget && !fld.contains(e.relatedTarget)) close(); });
    document.addEventListener('pointerdown', function (e) { if (!fld.contains(e.target) && !e.target.closest('[data-ask]')) close(); });
    fld.closest('form').addEventListener('reset', function () { from = to = null; view = first; close(); if (!cal.hidden) draw(); });
    desk.addEventListener('change', layout);
    wide.addEventListener('change', layout);
    layout();
  });
})();

/* Заявка: форма в шапке и форма в блоке страницы. Введённое в одной видно в другой, даты и гости — ещё и в шапке.
   Проверка полей, отправка в mailer.php, при успехе — окно «Спасибо». Без JS mailer.php открывает thanks.html */
(function () {
  var forms = Array.prototype.slice.call(document.querySelectorAll('.lead-form')), sent = document.getElementById('sent');
  if (!forms.length || !sent) return;
  var MSG = {
    sending: 'Отправляем…',
    error: 'Не отправилось. Попробуйте ещё раз или напишите в мессенджер',
    phone: 'Телефон: от 10 цифр, можно с +7',
    consent: 'Без согласия мы не можем принять заявку',
    links: 'Уберите ссылки из заявки — так мы отсекаем спам'
  };
  var labels = Array.prototype.map.call(document.querySelectorAll('[data-show]'), function (n) { return { el: n, name: n.dataset.show, empty: n.textContent }; });
  function show() { labels.forEach(function (l) { l.el.textContent = forms[0].elements[l.name].value.trim() || l.empty; }); }

  forms.forEach(function (f, i) {
    var btn = f.querySelector('[type=submit]'), status = f.querySelector('.status'), label = btn.textContent, busy = false;
    function mark(el, text) {
      var box = el.closest('.fld,.chk'), p = document.createElement('p');
      box.classList.add('bad');
      p.className = 'err';
      p.textContent = text;
      p.id = 'err-' + i + '-' + el.name;
      el.setAttribute('aria-invalid', 'true');
      el.setAttribute('aria-describedby', p.id);
      if (el.type === 'checkbox') box.after(p); else box.append(p);
    }
    function clean() {
      f.querySelectorAll('.err:not(.status):not(.fail)').forEach(function (n) { n.remove(); });
      f.querySelectorAll('.bad').forEach(function (n) { n.classList.remove('bad'); });
      f.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); n.removeAttribute('aria-describedby'); });
      status.textContent = '';
    }
    f.addEventListener('input', function (e) {
      var name = e.target.name;
      if (!name || name === 'consent' || name === 'website') return;
      forms.forEach(function (other) { if (other !== f) other.elements[name].value = e.target.value; });
      show();
    });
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
        forms.forEach(function (x) { x.reset(); });
        show();
        if (window.siteCloseAsk) window.siteCloseAsk(true);
        sent.showModal();
      } catch (err) {
        status.textContent = MSG[err.message] || MSG.error;   // введённое не стираем
        status.focus();
      } finally {
        clearTimeout(timer);
        busy = false; btn.disabled = false; btn.textContent = label;
      }
    });
  });
  show();
  sent.addEventListener('click', function (e) { if (e.target === sent || e.target.closest('[data-close]')) sent.close(); });
})();

/* Кнопка заявки внизу телефона: прячем, пока открыты окно cookie, меню или форма и пока на экране блок заявки или кнопка первого экрана */
(function () {
  var stick = document.querySelector('.stick');
  if (!stick) return;
  var cookie = document.getElementById('cookie'), ask = document.getElementById('ask'), menu = document.querySelector('.menu'), seen = [];
  function paint() { stick.hidden = seen.length > 0 || !!cookie && !cookie.hidden || !!ask && !ask.hidden || !!menu && menu.open; }
  if ('IntersectionObserver' in window) {
    var eye = new IntersectionObserver(function (list) {
      list.forEach(function (x) { seen = seen.filter(function (n) { return n !== x.target; }); if (x.isIntersecting) seen.push(x.target); });
      paint();
    });
    document.querySelectorAll('#zayavka,.hero .btn').forEach(function (n) { eye.observe(n); });
  }
  ['site:overlay', 'site:cookie'].forEach(function (n) { document.addEventListener(n, paint); });
  paint();
})();

/* График по месяцам: на телефоне листается вбок и открывается на месяце с классом start (без JS — с первого) */
(function () {
  document.querySelectorAll('.chart').forEach(function (ch) {
    var start = ch.querySelector('.start'), label = ch.querySelector('.rl');
    function paint() { ch.classList.toggle('end', ch.scrollLeft + ch.clientWidth >= ch.scrollWidth - 4); }
    ch.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    if (start) ch.scrollLeft = start.offsetLeft - label.offsetWidth;
    paint();
  });
})();

/* Содержание документов: в разметке свёрнуто (на телефоне страница не прыгает), на компьютере раскрываем */
(function () {
  var box = document.querySelector('.toc details'), wide = window.matchMedia('(min-width:861px)');
  if (!box) return;
  function paint() { box.open = wide.matches; box.querySelector('summary').tabIndex = wide.matches ? -1 : 0; }
  wide.addEventListener('change', paint);
  paint();
})();

/* «Позвать друзей»: на телефоне — окно «Поделиться», на компьютере ссылка копируется, надпись на 2,5 с меняется */
(function () {
  var touch = window.matchMedia('(pointer:coarse)');
  function url() { var c = document.querySelector('link[rel="canonical"]'); return c && !/\[/.test(c.href) ? c.href : location.href.split('#')[0]; }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(t); t.select();
    var ok = document.execCommand('copy');
    t.remove();
    return ok ? Promise.resolve() : Promise.reject();
  }
  document.querySelectorAll('[data-share]').forEach(function (b) {
    var label = b.querySelector('span'), base = label.textContent, timer;
    label.setAttribute('aria-live', 'polite');
    b.hidden = false;
    b.addEventListener('click', function () {
      if (navigator.share && touch.matches) { navigator.share({ title: document.title, url: url() }).catch(function () {}); return; }
      copy(url()).then(function () {
        label.textContent = 'Ссылка скопирована';
        clearTimeout(timer);
        timer = setTimeout(function () { label.textContent = base; }, 2500);
      }, function () { window.prompt('Скопируйте ссылку', url()); });
    });
  });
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
  // пока окно открыто, внизу страницы остаётся место под него: низ подвала и кнопки можно докрутить
  function room() {
    document.body.style.paddingBottom = box.hidden ? '' : box.offsetHeight + 'px';
    document.dispatchEvent(new Event('site:cookie'));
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
    box.hidden = true; room();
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
    b.addEventListener('click', function () { opener = b; box.hidden = false; room(); box.querySelector('[data-yes]').focus(); });
  });
  var now = read();
  if (now === 'yes') metrika();
  else if (!now) box.hidden = false;
  room();
  window.addEventListener('resize', room);
})();
