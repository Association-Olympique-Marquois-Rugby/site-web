/* OMR Association – interactions du site */
(function () {
  var h = document.querySelector('header');
  var f = function () { h.classList.toggle('scrolled', window.scrollY > 40); };
  window.addEventListener('scroll', f); f();
  var mob = document.querySelector('.mobile');
  document.querySelector('.burger').onclick = function () { mob.classList.toggle('open'); };
  mob.querySelectorAll('a').forEach(function (a) { a.onclick = function () { mob.classList.remove('open'); }; });
  var els = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (e) { e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('on'); io.unobserve(x.target); } }); }, { threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('on'); });
  var d = new Date();
  var today = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  document.querySelectorAll('.ev[data-date]').forEach(function (ev) { if (ev.dataset.date && ev.dataset.date < today) ev.remove(); });
  document.querySelectorAll('.evlist[data-limit]').forEach(function (l) {
    var n = +l.dataset.limit; Array.prototype.slice.call(l.children, n).forEach(function (x) { x.remove(); });
  });
  document.querySelectorAll('.evlist').forEach(function (l) {
    if (!l.children.length) { var m = l.previousElementSibling; if (m && m.hasAttribute('data-month')) m.remove(); l.remove(); }
  });
  document.querySelectorAll('.evempty').forEach(function (x) { if (!x.parentNode.querySelector('.ev')) x.hidden = false; });
  var next = document.querySelector('input[name="_next"]');
  if (next) next.value = new URL(next.dataset.next, location.href).href;
  var sujet = new URLSearchParams(location.search).get('sujet');
  if (sujet) { var opt = document.querySelector('select[name="Sujet"] option[data-key="' + sujet + '"]'); if (opt) opt.selected = true; }
})();
