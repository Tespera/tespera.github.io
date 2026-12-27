/* flavor 主题 · 2026 改版交互（自用版）
   1. 二级菜单：电脑端通栏下拉、手机端整屏菜单
   2. 导航红线：悬停时滑到对应菜单项，移开后滑回当前栏目
   3. 正文图片点击放大，连续多图组内切换 */
// Gridea Pro 的本地预览只提供博客本体，独立数据仓库从站点的公开地址读取。
var blogDataOrigin = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) ? 'https://are.ink' : '';
/* 二级菜单的交互：电脑端悬停下拉，手机端整屏菜单。结构由模板输出，这里只管开合。 */
(function () {
  var root = document.documentElement;
  var header = document.querySelector('.site-header');
  var flyout = document.querySelector('.flyout'), scrim = document.querySelector('.flyout-scrim');
  var sheet = document.querySelector('.sheet'), toggle = document.getElementById('btnNavToggle');
  var burger = document.getElementById('hamburger');
  if (!header || !flyout || !sheet) return;
  var triggers = document.querySelectorAll('.nav-item[data-sub]');
  var timer, current = null;

  function open(key) {
    clearTimeout(timer);
    var panel = flyout.querySelector('[data-for="' + key + '"]');
    if (!panel) return close(0);
    flyout.querySelectorAll('.flyout__panel').forEach(function (p) { p.classList.toggle('is-active', p === panel); });
    triggers.forEach(function (t) { t.setAttribute('aria-expanded', t.dataset.sub === key); });
    flyout.style.height = panel.offsetHeight + 'px';
    flyout.classList.add('is-open');
    scrim.classList.add('is-open');
    current = key;
  }
  function close(delay) {
    clearTimeout(timer);
    if (delay) timer = setTimeout(shut, delay); else shut();
  }
  function shut() {
    flyout.style.height = '0px';
    flyout.classList.remove('is-open');
    scrim.classList.remove('is-open');
    flyout.querySelectorAll('.flyout__panel').forEach(function (p) { p.classList.remove('is-active'); });
    triggers.forEach(function (t) { t.setAttribute('aria-expanded', 'false'); });
    current = null;
  }

  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  document.querySelectorAll('.top-bar__nav .nav-item').forEach(function (item) {
    item.addEventListener('mouseenter', function () {
      if (!fine.matches) return;
      clearTimeout(timer);
      if (!item.dataset.sub) return close(80);
      timer = setTimeout(function () { open(item.dataset.sub); }, current === null ? 90 : 0);
    });
    item.addEventListener('focus', function () { item.dataset.sub ? open(item.dataset.sub) : close(0); });
    // 触屏：第一下展开，第二下进入
    item.addEventListener('click', function (e) {
      if (item.dataset.sub && !fine.matches && current !== item.dataset.sub) { e.preventDefault(); open(item.dataset.sub); }
    });
  });
  // 点了要跳转的链接：菜单立刻收起（不走收起动画），页面同时开始加载，不用等新页面出来菜单才消失
  function plainClick(e) { return !(e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey); }
  function leave() {
    root.classList.add('nav-leaving');
    close(0); setMenu(false);
    // 新标签页打开等不离开本页的情况，过一会儿恢复动画
    setTimeout(function () { root.classList.remove('nav-leaving'); }, 600);
  }
  header.addEventListener('click', function (e) { if (plainClick(e) && e.target.closest('.nav-item')) leave(); });
  flyout.addEventListener('click', function (e) { if (plainClick(e) && e.target.closest('.flyout__link')) leave(); });
  // 从下一页返回时页面可能来自往返缓存，保证菜单是收起的
  addEventListener('pageshow', function (e) { if (e.persisted) { root.classList.remove('nav-leaving'); close(0); setMenu(false); } });
  header.addEventListener('mouseleave', function () { if (!flyout.matches(':hover')) close(160); });
  flyout.addEventListener('mouseenter', function () { clearTimeout(timer); });
  flyout.addEventListener('mouseleave', function () { close(160); });
  scrim.addEventListener('click', function () { close(0); });

  function setMenu(on) {
    root.classList.toggle('menu-open', on);
    toggle.setAttribute('aria-expanded', on);
    if (burger) burger.classList.toggle('is-active', on);
    if (!on) back();
  }
  function back() {
    sheet.classList.remove('has-sub');
    sheet.querySelectorAll('.sheet__view--sub').forEach(function (v) { v.classList.remove('is-active'); });
  }
  toggle.addEventListener('click', function () { setMenu(!root.classList.contains('menu-open')); });
  sheet.addEventListener('click', function (e) {
    var row = e.target.closest('[data-sub]');
    if (row) {
      e.preventDefault();
      sheet.classList.add('has-sub');
      sheet.querySelector('.sheet__view--sub[data-for="' + row.dataset.sub + '"]').classList.add('is-active');
    } else if (e.target.closest('.sheet__back')) {
      back();
    } else if (e.target.closest('a[href]') && plainClick(e)) {
      leave();
    }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { close(0); setMenu(false); } });
  window.addEventListener('resize', function () { if (window.innerWidth > 768) setMenu(false); });
})();

/* 文章图片点击放大：从原位置放大到屏幕中央，再点、按 Esc 或下滑关闭；
   同一组连续图片可用左右键、两侧按钮或左右滑动切换。正式版放进主题脚本。 */
(function () {
  var imgs = [].slice.call(document.querySelectorAll('.article-content img')).filter(function (img) { return !img.closest('a'); });
  if (!imgs.length) return;
  var icon = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>'; };
  var box, big, group, index, source;

  function fit(img) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var mw = innerWidth * (innerWidth < 640 ? 1 : .9), mh = innerHeight * .86;
    var k = Math.min(mw / w, mh / h, innerWidth < 640 ? 4 : 2);
    return { w: w * k, h: h * k, x: (innerWidth - w * k) / 2, y: (innerHeight - h * k) / 2 };
  }
  function place(rect, target) {
    big.style.width = target.w + 'px'; big.style.height = target.h + 'px';
    big.style.transform = 'translate(' + rect.left + 'px,' + rect.top + 'px) scale(' + rect.width / target.w + ',' + rect.height / target.h + ')';
  }
  function show(i, animate) {
    index = (i + group.length) % group.length;
    source = group[index];
    big.src = source.currentSrc || source.src;
    var t = fit(source);
    big.style.width = t.w + 'px'; big.style.height = t.h + 'px';
    if (animate) {
      big.style.transition = 'none';
      place(source.getBoundingClientRect(), t);
      void big.offsetWidth;
      big.style.transition = '';
    }
    big.style.transform = 'translate(' + t.x + 'px,' + t.y + 'px)';
    var count = box.querySelector('.lightbox__count');
    count.textContent = group.length > 1 ? (index + 1) + ' / ' + group.length : '';
  }
  function open(img) {
    var wrap = img.closest('.gallery');
    group = wrap ? [].slice.call(wrap.querySelectorAll('img')) : [img];
    box = document.createElement('div');
    box.className = 'lightbox';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', '查看图片');
    box.innerHTML = '<img class="lightbox__img" alt="">'
      + '<button type="button" class="lightbox__close" aria-label="关闭">' + icon('M6 6l12 12M18 6 6 18') + '</button>'
      + (group.length > 1 ? '<button type="button" class="lightbox__btn lightbox__btn--prev" aria-label="上一张">' + icon('M15 6l-6 6 6 6') + '</button>'
        + '<button type="button" class="lightbox__btn lightbox__btn--next" aria-label="下一张">' + icon('M9 6l6 6-6 6') + '</button>' : '')
      + '<div class="lightbox__count"></div>';
    document.body.appendChild(box);
    big = box.querySelector('.lightbox__img');
    big.alt = img.alt || '';
    show(group.indexOf(img), true);
    requestAnimationFrame(function () { box.classList.add('is-open'); });
    document.documentElement.style.overflow = 'hidden';
  }
  function close() {
    if (!box) return;
    var b = box, rect = source.getBoundingClientRect();
    place(rect, fit(source));
    b.classList.remove('is-open');
    document.documentElement.style.overflow = '';
    setTimeout(function () { b.remove(); }, 420);
    box = null;
  }

  imgs.forEach(function (img) { img.addEventListener('click', function (e) { e.preventDefault(); open(img); }); });
  document.addEventListener('click', function (e) {
    if (!box || !box.contains(e.target)) return;
    if (e.target.closest('.lightbox__btn--prev')) return show(index - 1);
    if (e.target.closest('.lightbox__btn--next')) return show(index + 1);
    close();
  });
  document.addEventListener('keydown', function (e) {
    if (!box) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft' && group.length > 1) show(index - 1);
    else if (e.key === 'ArrowRight' && group.length > 1) show(index + 1);
  });
  // 手机：左右滑切换，下滑关闭
  var start = null;
  document.addEventListener('touchstart', function (e) { if (box) start = e.touches[0]; }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!box || !start) return;
    var dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && group.length > 1) show(index + (dx < 0 ? 1 : -1));
    else if (dy > 80) close();
  }, { passive: true });
  addEventListener('resize', function () { if (box) show(index); });
})();

/* 导航红线跟随悬停 */
(function () {
  var bar = document.getElementById('sectionBar'), line = bar && bar.querySelector('.nav-indicator');
  if (!line) return;
  var active = bar.querySelector('.nav-item--active');
  function moveTo(item) {
    if (!item) { line.style.opacity = '0'; return; }
    line.style.opacity = '1';
    line.style.width = (item.offsetWidth - 28) + 'px';
    line.style.transform = 'translateX(' + (item.offsetLeft + 14) + 'px)';
  }
  bar.querySelectorAll('.nav-item').forEach(function (item) {
    item.addEventListener('mouseenter', function () { moveTo(item); });
    item.addEventListener('focus', function () { moveTo(item); });
  });
  // 离开导航条和下拉面板后回到当前栏目
  var header = document.querySelector('.site-header'), flyout = document.querySelector('.flyout');
  function back() { setTimeout(function () { if (!(flyout && flyout.matches(':hover')) && !bar.matches(':hover')) moveTo(active); }, 120); }
  bar.addEventListener('mouseleave', back);
  if (flyout) flyout.addEventListener('mouseleave', back);
  if (header) header.addEventListener('mouseleave', back);
  addEventListener('resize', function () { moveTo(active); });
  // 字体加载完宽度可能变化，再校正一次
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveTo(active); });
})();

/* 下拉刷新：添加到主屏幕后（PWA）浏览器自带的下拉刷新没有了，这里补上。
   页面在顶部时往下拉，12 根细辐条随下拉距离一根根亮起（系统原生的样子），亮满即到位，松手后转起来并重新加载；
   不阻止系统的回弹，只读触摸位置。 */
(function () {
  var standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (!standalone || !('ontouchstart' in window)) return;
  var root = document.documentElement, header = document.querySelector('.site-header');
  var ptr = document.createElement('div'), spokes = '';
  for (var k = 0; k < 12; k++) spokes += '<line x1="14" y1="4.5" x2="14" y2="9" transform="rotate(' + k * 30 + ' 14 14)" style="--k:' + (12 - k) % 12 + '"/>';
  ptr.className = 'ptr';
  ptr.setAttribute('aria-hidden', 'true');
  ptr.innerHTML = '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">' + spokes + '</svg>';
  document.body.appendChild(ptr);
  var lines = ptr.querySelectorAll('line'), MAX = 96, GO = 64;
  var x0, y0, pull = 0, tracking = false, loading = false;

  function blocked(t) { return root.classList.contains('menu-open') || document.body.style.overflow === 'hidden' || t.closest('.search-overlay, .lightbox, .sheet, input, textarea, [contenteditable]'); }
  function draw(d) {
    var n = Math.min(12, Math.floor(d / GO * 12));
    for (var k = 0; k < 12; k++) lines[k].style.opacity = k < n ? '' : '0';
    ptr.style.transform = 'translateY(' + (Math.min(d, GO) * .55 - 40) + 'px)';
    ptr.style.opacity = Math.min(1, d / 24);
    ptr.classList.toggle('is-ready', d >= GO);
  }
  function reset() {
    ptr.classList.add('is-back');
    ptr.style.transform = 'translateY(-40px)'; ptr.style.opacity = '0';
    setTimeout(function () { ptr.classList.remove('is-back', 'is-ready'); }, 300);
  }

  addEventListener('touchstart', function (e) {
    if (loading || e.touches.length > 1 || scrollY > 0 || blocked(e.target)) return;
    if (header) ptr.style.top = header.getBoundingClientRect().bottom + 16 + 'px';
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; pull = 0; tracking = true;
  }, { passive: true });
  addEventListener('touchmove', function (e) {
    if (!tracking) return;
    var dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0;
    // 横向滑动（图片组）、往上推、页面已经不在顶部：不算下拉
    if (pull === 0 && (dy <= 0 || Math.abs(dx) > dy || scrollY > 0)) { tracking = false; return; }
    pull = Math.min(MAX, Math.max(0, dy) * .5);
    draw(pull);
  }, { passive: true });
  addEventListener('touchend', function () {
    if (!tracking) return;
    tracking = false;
    if (pull >= GO) {
      loading = true;
      draw(GO);
      ptr.classList.add('is-loading');
      location.reload();
    } else if (pull > 0) reset();
  }, { passive: true });
  addEventListener('touchcancel', function () { if (tracking) { tracking = false; reset(); } }, { passive: true });
  addEventListener('pageshow', function (e) { if (e.persisted) { loading = false; ptr.classList.remove('is-loading'); reset(); } });
})();

/* 首页热门 · 聚光灯（手机显示；电脑、iPad 用四格）：每 6 秒换一篇，当前项上方红线走满即换；
   有鼠标时悬停某篇就切到它并停住，手机上左右滑封面切换；页面不在屏幕上（切到别的标签页）时不走。 */
(function () {
  var box = document.getElementById('spot');
  if (!box) return;
  var slides = box.querySelectorAll('.spot__slide'), items = box.querySelectorAll('.spot__item');
  var count = box.querySelector('.spot__count b'), n = items.length, cur = 0, timer, DUR = 6000;
  if (n < 2) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  box.style.setProperty('--spot-dur', DUR / 1000 + 's');
  // 只认真鼠标的悬停：手机上手指点过、滑过后，浏览器会让元素一直处于 :hover，按它判断会让轮播一直停住
  var fine = matchMedia('(hover: hover) and (pointer: fine)');
  function hovering() { return fine.matches && box.matches(':hover'); }
  function tick() { if (hovering() || document.hidden) timer = setTimeout(tick, 800); else show(cur + 1); }
  function show(i) {
    cur = (i + n) % n;
    slides.forEach(function (s, k) { s.classList.toggle('is-on', k === cur); });
    items.forEach(function (s, k) { s.classList.toggle('is-on', k === cur); s.classList.remove('is-run'); });
    if (count) count.textContent = String(cur + 1).padStart(2, '0');
    clearTimeout(timer);
    if (still) return;
    void box.offsetWidth;   // 重新触发红线动画
    if (!hovering()) items[cur].classList.add('is-run');
    timer = setTimeout(tick, DUR);
  }
  items.forEach(function (a, k) { a.addEventListener('mouseenter', function () { if (fine.matches && k !== cur) show(k); else if (fine.matches) a.classList.remove('is-run'); }); });
  box.addEventListener('mouseleave', function () { if (fine.matches) show(cur); });
  var sx = null, stage = box.querySelector('.spot__stage');
  stage.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (sx === null) return;
    var dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
  }, { passive: true });
  show(0);
})();
