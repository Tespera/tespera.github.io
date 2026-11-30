/* 站内搜索：点放大镜或 ⌘K / Ctrl+K 打开。
   第一次打开时读取 Gridea Pro 生成的 /api/search.json；匹配规则：标题 > 标签 > 正文，命中处高亮。
   没输入时列最近六篇；↑↓ 选择，回车打开，Esc 关闭。 */
(function () {
  var posts = null, loading = false;
  var overlay = document.getElementById('searchOverlay');
  if (!overlay) return;
  var input = document.getElementById('searchInput'), results = document.getElementById('searchResults');
  var kbd = overlay.querySelector('.search-kbd'), active = -1;

  // search.json 里的日期是“2026年03月03日”，统一成 2026-03-03；正文只保留前 600 字用于摘要
  function load(cb) {
    if (posts) return cb();
    if (loading) return;
    loading = true;
    results.innerHTML = '<div class="search-empty">加载中…</div>';
    fetch('/api/search.json').then(function (r) { return r.ok ? r.json() : []; }).catch(function () { return []; }).then(function (list) {
      posts = (list || []).map(function (p) {
        return { title: p.title || '', link: p.link, tags: p.tags || [], content: (p.content || '').slice(0, 600),
          date: String(p.date || '').replace(/(\d{4})年(\d{2})月(\d{2})日/, '$1-$2-$3') };
      });
      loading = false;
      cb();
    });
  }

  function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function hl(text, q) {
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    return i < 0 ? esc(text) : esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length));
  }
  function excerpt(text, q) {
    var i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
    if (i < 0) return esc(text.slice(0, 80));
    var a = Math.max(0, i - 30);
    return (a ? '…' : '') + hl(text.slice(a, i + q.length + 50), q) + '…';
  }
  function row(p, q) {
    var tags = (p.tags || []).map(function (t) {
      return '<span class="search-result-item__tag' + (q && t.toLowerCase() === q.toLowerCase() ? ' search-result-item__tag--hit' : '') + '">' + esc(t) + '</span>';
    }).join('');
    return '<a class="search-result-item" href="' + esc(p.link) + '" role="option" aria-selected="false">'
      + '<div class="search-result-item__title">' + (q ? hl(p.title, q) : esc(p.title)) + '</div>'
      + '<div class="search-result-item__excerpt">' + excerpt(p.content || '', q) + '</div>'
      + '<div class="search-result-item__meta"><span class="search-result-item__date">' + esc(p.date) + '</span><div class="search-result-item__tags">' + tags + '</div></div>'
      + '<span class="search-arrow" aria-hidden="true">↵</span></a>';
  }
  function render(q) {
    q = (q || '').trim(); active = -1;
    if (!q) {
      // 没输入时列最近六篇，比随机推荐更可预期
      var recent = posts.slice().sort(function (a, b) { return b.date.localeCompare(a.date); }).slice(0, 6);
      results.innerHTML = '<div class="search-group">最近文章</div>' + recent.map(function (p) { return row(p, ''); }).join('');
      return;
    }
    var lq = q.toLowerCase();
    var hits = posts.map(function (p) {
      var ti = p.title.toLowerCase().indexOf(lq), ci = (p.content || '').toLowerCase().indexOf(lq);
      var tag = (p.tags || []).some(function (t) { return t.toLowerCase().indexOf(lq) >= 0; });
      if (ti < 0 && ci < 0 && !tag) return null;
      return { p: p, s: (ti >= 0 ? 10 * (1 + 1 / (1 + ti)) : 0) + (tag ? 5 : 0) + (ci >= 0 ? 1 + 1 / (1 + ci) : 0) };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s; });
    results.innerHTML = hits.length
      ? '<div class="search-group">' + hits.length + ' 篇相关</div>' + hits.map(function (h) { return row(h.p, q); }).join('')
      : '<div class="search-empty">没有找到“' + esc(q) + '”相关的文章</div>';
  }
  function setActive(i) {
    var items = results.querySelectorAll('.search-result-item');
    if (!items.length) return;
    active = (i + items.length) % items.length;
    items.forEach(function (el, k) { el.classList.toggle('is-active', k === active); el.setAttribute('aria-selected', k === active); });
    items[active].scrollIntoView({ block: 'nearest' });
  }
  function open() {
    overlay.style.display = '';
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    input.value = '';
    requestAnimationFrame(function () { input.focus(); });
    load(function () { render(input.value); });
  }
  function close() { overlay.style.display = 'none'; overlay.setAttribute('aria-hidden', 'true'); document.body.style.overflow = ''; }

  document.querySelectorAll('.search-btn').forEach(function (b) { b.addEventListener('click', function (e) { e.preventDefault(); open(); }); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); open(); }
  });
  overlay.addEventListener('click', function (e) { if (e.target === overlay || e.target.closest('.search-close, .search-kbd')) close(); });
  input.addEventListener('input', function () { if (posts) render(input.value); });
  overlay.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
  });
  results.addEventListener('mousemove', function (e) {
    var item = e.target.closest('.search-result-item');
    if (item) setActive([].indexOf.call(results.querySelectorAll('.search-result-item'), item));
  });

  // 回车打开当前高亮的结果
  input.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    var item = results.querySelectorAll('.search-result-item')[active < 0 ? 0 : active];
    if (item) location.href = item.getAttribute('href');
  });
})();
