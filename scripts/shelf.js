/* 书影页：读取 blog-data 仓库 shelf 目录下的 data.json，渲染统计、最近看过和电影 / 剧集 / 书架三个标签页。
   电影、剧集：海报网格，按标记年份切换，每次多看 20 部。
   书架：想读 / 在读 / 读过三层搁板，点书脊转出封面并更新该层的说明。
   网址带 #film / #tv / #book 时直接打开对应标签。 */
(function () {
  var reading = document.getElementById('readingShelf');
  var page = reading || document.getElementById('shelfPage'), body = reading || document.getElementById('shelfBody');
  if (!page || !body) return;
  var base = blogDataOrigin + page.dataset.src;

  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function stars(n) { return n ? '<span class="stars" aria-label="我打 ' + n + ' 星">' + '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i></span>' : ''; }
  function cover(i, lazy) {
    return i.cover ? '<img class="shelf-cover"' + (lazy ? ' loading="lazy"' : '') + ' src="' + base + esc(i.cover) + '" alt="' + esc(i.title) + '">' : '<span class="shelf-cover" aria-hidden="true"></span>';
  }
  function short(title) { return String(title).split('（')[0]; }

  // ── 电影、剧集 ──
  function poster(i, k) {
    return '<a class="poster"' + (k >= 20 ? ' hidden' : '') + ' href="' + esc(i.url) + '" target="_blank" rel="noopener">' + cover(i, true)
      + '<span class="poster__title">' + esc(i.title) + '</span><span class="poster__meta">' + stars(i.my_rating) + '<span>' + esc(i.year || '') + '</span></span></a>';
  }
  function gridPanel(list) {
    var years = [];
    list.forEach(function (i) { var y = i.marked_at.slice(0, 4); if (years.indexOf(y) < 0) years.push(y); });
    years.sort().reverse();
    var buttons = '', grids = '';
    years.forEach(function (y, n) {
      var group = list.filter(function (i) { return i.marked_at.slice(0, 4) === y; });
      buttons += '<button type="button" data-year="' + y + '" aria-pressed="' + (n ? 'false' : 'true') + '">' + y + ' · ' + group.length + '</button>';
      var more = group.length > 20 ? '<div class="shelf-more"><button type="button" class="btn btn--secondary" data-more>再看 ' + Math.min(20, group.length - 20) + ' 部</button></div>' : '';
      grids += '<div class="poster-year" data-year="' + y + '"' + (n ? ' hidden' : '') + '><div class="poster-grid">' + group.map(poster).join('') + '</div>' + more + '</div>';
    });
    return list.length ? '<div class="shelf-years">' + buttons + '</div>' + grids : '<p class="shelf-empty">还没有</p>';
  }

  // ── 书架 ──
  var VERB = { wish: '想读', doing: '在读', done: '读过' };
  function describe(i) {
    var parts = String(i.meta || '').split(' / ');
    var line = [parts[0], parts[2] || '', i.marked_at + ' ' + VERB[i.status]];
    if (i.douban_rating) line.push('豆瓣 ' + i.douban_rating);
    return line.filter(Boolean).join(' · ');
  }
  // 书按真实尺寸摆：高度用国家图书馆登记的厘米数，厚度按页数折算（每张纸约 0.1 毫米，精装另加两块封板），
  // 正面宽度按封面比例。搁板高度对应 25 厘米；尺寸缺失时按常见的 21 厘米、300 页平装估。多册的书一册一本
  var SHELF_MM = 250, CN = '一二三四五六七八九十';
  function spines(i, on) {
    var title = short(i.title);
    var author = String(i.meta || '').split(' / ')[0].replace(/^[\[（(【［][^\]）)】］]*[\]）)】］]\s*/, '').split('、')[0].slice(0, 5);
    var hard = i.binding === '精装';
    var h = (i.height_cm || 21) * 10;
    var ar = i.cover_w && i.cover_h ? i.cover_w / i.cover_h : 0;
    if (ar < 0.55 || ar > 0.8) ar = 0.7;   // 方形宣传图、带白边的封面比例不可信，用常见书的比例
    var pages = i.pages && i.pages.length ? i.pages : [300];
    return pages.map(function (p, v) {
      var t = p / 2 * 0.1 + (hard ? 5 : 1.2);
      var style = '--bh:' + (h / SHELF_MM).toFixed(4) + ';--bt:' + (t / SHELF_MM).toFixed(4) + ';--ar:' + ar.toFixed(3) + ';--sp:' + (i.spine || '#3a3a3c') + ';--ink:' + (i.ink || '#faf8f3');
      var open = on && v === 0;
      return '<button type="button" class="bk bk--book' + (hard ? ' bk--hard' : '') + (title.length > 8 ? ' bk--long' : '') + (open ? ' on' : '') + '" aria-pressed="' + open + '" aria-label="' + esc(title) + (pages.length > 1 ? ' 第' + CN[v] + '册' : '') + '" style="' + style + '"'
        + ' data-title="' + esc(title) + '" data-rating="' + (i.my_rating || 0) + '" data-line="' + esc(describe(i)) + '" data-url="' + esc(i.url) + '">'
        + '<span class="bk__spine"><b>' + esc(title) + '</b><em>' + esc(pages.length > 1 ? CN[v] : author) + '</em></span>'
        + '<span class="bk__cover">' + (i.cover ? '<img loading="' + (open ? 'eager' : 'lazy') + '" src="' + base + esc(i.cover) + '" alt="">' : '') + '</span></button>';
    }).join('');
  }
  function bookcase(books) {
    var tiers = (reading ? [['doing', '在读']] : [['wish', '想读'], ['doing', '在读'], ['done', '读过']]).map(function (t) {
      var mine = books.filter(function (i) { return i.status === t[0]; }).sort(function (a, b) { return b.marked_at.localeCompare(a.marked_at); });
      var track = '<p class="shelf-empty">还没有</p>', cap = '';
      if (mine.length) {
        var first = mine[0];
        track = mine.map(function (i, k) { return spines(i, k === 0); }).join('');
        cap = '<div class="shelf-cap" aria-live="polite"><strong>' + esc(short(first.title)) + '</strong><span class="stars">' + (first.my_rating ? '★'.repeat(first.my_rating) + '<i>' + '★'.repeat(5 - first.my_rating) + '</i>' : '') + '</span>'
          + '<p><span data-line>' + esc(describe(first)) + '</span>　<a href="' + esc(first.url) + '" target="_blank" rel="noopener">详情 ↗</a></p></div>';
      }
      var title = reading ? '' : '<h3 class="shelf-tier__name">' + t[1] + '<span>' + mine.length + '</span></h3>';
      return '<section class="shelf-tier">' + title + '<div class="shelf"><div class="shelf__track">' + track + '</div></div>' + cap + '</section>';
    }).join('');
    if (reading) return tiers;
    return '<div class="shelf-card">' + tiers + '<div class="shelf-foot"><span>点书脊看封面，左右滑动翻看</span><span>数据来自 <a href="https://book.douban.com/people/162368243/" target="_blank" rel="noopener">豆瓣读书</a></span></div></div>';
  }

  function render(data) {
    var items = (data.items || []).filter(function (i) { return i.source !== 'weread'; });
    var films = items.filter(function (i) { return i.kind === 'movie'; });
    var shows = items.filter(function (i) { return i.kind === 'tv'; });
    var books = items.filter(function (i) { return i.kind === 'book'; });
    if (reading) {
      body.innerHTML = bookcase(books);
      body.removeAttribute('aria-busy');
      bindBooks();
      return;
    }
    var rated = films.concat(shows).map(function (i) { return i.my_rating; }).filter(Boolean);
    var avg = rated.length ? (rated.reduce(function (a, b) { return a + b; }, 0) / rated.length).toFixed(1) : '–';
    var first = films.concat(shows).sort(function (a, b) { return b.marked_at.localeCompare(a.marked_at); })[0];
    var parts = first ? String(first.meta || '').split(' / ') : [];
    var tab = function (key, name, on) { return '<button type="button" role="tab" aria-selected="' + on + '" data-tab="' + key + '">' + name + '</button>'; };
    var rest = function (list) { return list.filter(function (i) { return i !== first; }); };
    body.innerHTML =
      '<div class="shelf-stats"><div><b>' + films.length + '</b><span>部电影</span></div><div><b>' + shows.length + '</b><span>部剧集</span></div><div><b>' + books.length + '</b><span>本书</span></div><div><b>' + avg + '</b><span>平均打分</span></div></div>'
      + (first ? '<a class="shelf-feature" href="' + esc(first.url) + '" target="_blank" rel="noopener">' + cover(first, false) + '<div><div class="shelf-feature__label">最近看过</div><div class="shelf-feature__title">' + esc(first.title) + '</div>'
        + '<p class="shelf-feature__meta">' + esc(parts.slice(0, 3).join(' / ')) + '<br>' + esc(first.marked_at) + ' 看过　' + stars(first.my_rating) + (first.douban_rating ? '　豆瓣 ' + first.douban_rating : '') + '</p></div></a>' : '')
      + '<div class="shelf-tabs" role="tablist">' + tab('film', '电影', true) + tab('tv', '剧集', false) + tab('book', '书架', false) + '</div>'
      + '<section data-panel="film">' + gridPanel(rest(films)) + '</section>'
      + '<section data-panel="tv" hidden>' + gridPanel(rest(shows)) + '</section>'
      + '<section data-panel="book" hidden>' + bookcase(books) + '</section>';
    body.removeAttribute('aria-busy');
    bind();
    var hash = location.hash.slice(1);
    if (hash) select(hash);
  }

  function select(key) {
    var btn = body.querySelector('.shelf-tabs [data-tab="' + key + '"]');
    if (!btn) return;
    body.querySelectorAll('.shelf-tabs [data-tab]').forEach(function (x) { x.setAttribute('aria-selected', x === btn); });
    body.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== key; });
  }

  function bind() {
    body.querySelectorAll('.shelf-tabs [data-tab]').forEach(function (b) {
      b.addEventListener('click', function () { select(b.dataset.tab); history.replaceState(null, '', '#' + b.dataset.tab); });
    });
    addEventListener('hashchange', function () { select(location.hash.slice(1)); });

    // 海报网格：年份切换与“再看 20 部”
    body.querySelectorAll('[data-panel]').forEach(function (panel) {
      if (!panel.querySelector('.poster-year')) return;
      panel.addEventListener('click', function (e) {
        var year = e.target.closest('.shelf-years button');
        if (year) {
          panel.querySelectorAll('.shelf-years button').forEach(function (b) { b.setAttribute('aria-pressed', b === year); });
          panel.querySelectorAll('.poster-year').forEach(function (g) { g.hidden = g.dataset.year !== year.dataset.year; });
          return;
        }
        var more = e.target.closest('[data-more]');
        if (!more) return;
        var left = more.closest('.poster-year').querySelectorAll('.poster[hidden]');
        for (var i = 0; i < Math.min(20, left.length); i++) left[i].hidden = false;
        var remain = left.length - 20;
        if (remain > 0) more.textContent = '再看 ' + Math.min(20, remain) + ' 部';
        else more.parentElement.remove();
      });
    });

    bindBooks();
  }

  function bindBooks() {
    // 书架：每层各自点开一本
    body.querySelectorAll('.shelf-tier').forEach(function (tier) {
      var cap = tier.querySelector('.shelf-cap'), track = tier.querySelector('.shelf__track');
      if (!cap) return;
      tier.addEventListener('click', function (e) {
        var item = e.target.closest('.bk');
        if (!item) return;
        track.querySelectorAll('.bk').forEach(function (b) { b.classList.toggle('on', b === item); b.setAttribute('aria-pressed', b === item); });
        var d = item.dataset;
        cap.querySelector('strong').textContent = d.title;
        cap.querySelector('.stars').innerHTML = d.rating > 0 ? '★'.repeat(+d.rating) + '<i>' + '★'.repeat(5 - d.rating) + '</i>' : '';
        cap.querySelector('[data-line]').textContent = d.line;
        cap.querySelector('a').href = d.url;
        // 等展开动画结束再滚到可见处
        setTimeout(function () { item.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' }); }, 620);
      });
      track.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        var max = track.scrollWidth - track.clientWidth, next = track.scrollLeft + e.deltaY;
        if (next > 0 && next < max) { e.preventDefault(); track.scrollLeft = next; }
      }, { passive: false });
    });
  }

  fetch(base + 'data.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(render).catch(function () {
    body.removeAttribute('aria-busy');
    body.innerHTML = '<p class="shelf-empty">暂时读不到书架数据</p>';
  });
})();
