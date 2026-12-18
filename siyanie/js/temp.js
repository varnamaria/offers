/* Температура в шапке: число берём у своего temp.php. Нет ответа — место остаётся скрытым.
   Подключение: <script src="/js/temp.js" data-src="/temp.php" defer></script> — по data-src сборщик архива находит temp.php */
(function () {
  var el = document.querySelector('.temp'), url = document.currentScript.dataset.src;
  if (!el || !url) return;
  fetch(url).then(function (r) { return r.status === 200 ? r.text() : ''; }).then(function (s) {
    if (!/^-?\d{1,2}$/.test(s.trim())) return;
    var t = Number(s);
    el.textContent = (t < 0 ? '−' : t > 0 ? '+' : '') + Math.abs(t) + ' °C';   // настоящий минус, ноль без знака
    el.hidden = false;
  }).catch(function () {});
})();
