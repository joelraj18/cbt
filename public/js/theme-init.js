// Runs before first paint (render-blocking on purpose, tiny) so the saved theme, text size and motion choice apply without a flash.
(function () {
  try {
    var t = localStorage.getItem('cbt:theme');
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    if (localStorage.getItem('cbt:text') === 'large') document.documentElement.setAttribute('data-text', 'large');
    var m = localStorage.getItem('cbt:motion');
  } catch (e) { /* storage blocked: fall back to system theme */ }
  var osReduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  document.documentElement.setAttribute('data-motion', m === 'reduced' || (m !== 'full' && osReduce) ? 'reduced' : 'full');
  window.__bootStart = (window.performance && performance.now) ? performance.now() : 0;
})();
