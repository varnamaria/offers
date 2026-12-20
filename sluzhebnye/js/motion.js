/* Выезд блоков при прокрутке, один раз (стили — css/motion.css). Что уже видно при загрузке — не трогаем, чтобы не мигало.
   «Меньше движения» в системе или старый браузер — ничего не делаем, всё и так видно */
(function () {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  var SEL = '.sec>.wrap>*,.on-photo .stack,.on-photo .panel,.order:not(.on-photo) .wrap>*,.say>*,.txt>*,.ft .cols>*';
  var GROUPS = '.conds,.cardsrow,.rmap';      // их пункты выезжают по очереди
  var items = [];
  document.querySelectorAll(SEL).forEach(function (el) {
    if (el.matches(GROUPS) || el.querySelector(GROUPS)) {
      var g = el.matches(GROUPS) ? el : el.querySelector(GROUPS);
      [].forEach.call(g.children, function (c, i) { items.push([c, i * 0.09]); });
      if (el !== g) [].forEach.call(el.children, function (c) { if (c !== g && !c.contains(g)) items.push([c, 0]); });
      return;
    }
    items.push([el, 0]);
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  items.forEach(function (it) {
    var el = it[0];
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    if (it[1]) el.style.setProperty('--d', it[1] + 's');
    el.classList.add('rv');
    io.observe(el);
  });
})();
