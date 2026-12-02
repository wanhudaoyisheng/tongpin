/* ===========================================================
   同频 · pre 开场时间轴
   7 个镜头，自动播放约 45 秒；点击画面 / 继续按钮可提前切入下一镜
   =========================================================== */
(function () {
  'use strict';

  // 每个镜头的停留时长（毫秒）
  var PLAN = [3000, 8000, 8000, 8000, 8000, 6000, 3200];
  var NEXT_PAGE = 'index.html';
  var GUARD = 260;               // 连点保护，避免一次双击跳过两镜

  var qs = new URLSearchParams(location.search);
  var speed = parseFloat(qs.get('speed')) || 1;
  var jumpTo = qs.get('shot');
  var noExit = qs.has('noexit');   // 调试用：播完不跳转

  var shots = [];
  for (var i = 0; i < PLAN.length; i++) shots.push(document.getElementById('shot' + i));

  var intro = document.getElementById('intro');
  var flash = document.getElementById('flash');
  var nextBtn = document.getElementById('nextBtn');
  var skipBtn = document.getElementById('skipBtn');

  var timer = null;
  var cur = -1;
  var lastAct = 0;
  var ended = false;

  window.__playLog = [];            // 播放记录，便于核对流程

  function show(i) {
    if (cur === i || !shots[i]) return;
    for (var k = 0; k < shots.length; k++) shots[k].classList.remove('on');
    var s = shots[i];
    void s.offsetWidth;            // 强制回流，保证动画从头播
    s.classList.add('on');
    window.__playLog.push(i);
    cur = i;
  }

  function leave() {
    window.clearTimeout(timer);
    // 带上原参数（sharecode 等），并追加时间戳强制拿最新页面，避免浏览器/CDN 给旧版 HTML
    var out = new URLSearchParams(location.search);
    out.delete('shot');
    out.delete('speed');
    out.delete('noexit');
    out.set('_', String(Date.now()));
    var target = NEXT_PAGE + '?' + out.toString();
    try { location.replace(target); } catch (e) { location.href = target; }
  }

  function finish() {
    if (ended) return;
    ended = true;
    window.clearTimeout(timer);
    flash.classList.add('on');
    if (noExit) { document.body.classList.add('finished'); return; }
    timer = window.setTimeout(leave, 700 / speed);
  }

  function step(i) {
    window.clearTimeout(timer);
    if (i >= PLAN.length) { finish(); return; }
    show(i);
    timer = window.setTimeout(function () { step(i + 1); }, PLAN[i] / speed);
  }

  // 手动推进到下一镜
  function goNext() {
    if (ended) return;
    var now = Date.now();
    if (now - lastAct < GUARD) return;
    lastAct = now;

    window.clearTimeout(timer);
    document.body.classList.add('quick');
    window.setTimeout(function () { document.body.classList.remove('quick'); }, 1000);

    if (cur + 1 >= PLAN.length) { finish(); return; }
    step(cur + 1);
  }

  // 调试用：?shot=3 直接停在第 3 个镜头，方便截图核对
  if (jumpTo !== null) {
    document.body.classList.add('instant');
    show(parseInt(jumpTo, 10) || 0);
    return;
  }

  step(0);

  // 点击画面任意处进入下一镜（按钮区域除外）
  intro.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('button')) return;
    goNext();
  });

  if (nextBtn) nextBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    goNext();
  });
  if (skipBtn) skipBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    leave();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { leave(); return; }
    if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'Enter' || e.key === 'PageDown') {
      e.preventDefault();
      goNext();
    }
  });
})();
