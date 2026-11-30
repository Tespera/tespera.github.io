/* flavor 主题 · 2026 改版交互（自用版）
   1. 二级菜单：电脑端通栏下拉、手机端整屏菜单
   2. 导航红线：悬停时滑到对应菜单项，移开后滑回当前栏目
   3. 正文图片点击放大，连续多图组内切换 */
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
    timer = setTimeout(function () {
      flyout.style.height = '0px';
      flyout.classList.remove('is-open');
      scrim.classList.remove('is-open');
      flyout.querySelectorAll('.flyout__panel').forEach(function (p) { p.classList.remove('is-active'); });
      triggers.forEach(function (t) { t.setAttribute('aria-expanded', 'false'); });
      current = null;
    }, delay);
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
