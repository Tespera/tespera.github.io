/* 关于页（/about/）：标签切换、悬停提示、邮箱兜底，以及 GitHub、AI 账单、足迹、访客四个标签页的渲染。
   数据：#aboutPage 的 data-src（blog-data 仓库，同域名）下 github/github.json、ai/tokens.json、trips/trips.json + trips/map.svg，每天更新；
   访客、累计浏览取 data-stats 指向的统计服务公开接口；文章数、字数、第一篇取页面里的 #abPosts。
   取不到的数字保持“—”，标签页显示“暂时读不到数据”，不影响页面其他部分。 */
(function () {
  var page = document.getElementById('aboutPage'); if (!page) return;
  var SRC = page.dataset.src || '/blog-data/', STATS = (page.dataset.stats || '').replace(/\/$/, '');
  var STAR = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .67.42l1.88 3.8 4.2.61a.75.75 0 0 1 .41 1.28l-3.04 2.96.72 4.18a.75.75 0 0 1-1.09.79L8 12.33l-3.75 1.96a.75.75 0 0 1-1.09-.79l.72-4.18L.84 6.36a.75.75 0 0 1 .41-1.28l4.2-.61L7.33.67A.75.75 0 0 1 8 .25Z"/></svg>';
  var WK = '一二三四五六日';

  function num(n) { return Number(n).toLocaleString('en-US'); }
  function money(v) { return '$' + num(Math.round(v)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function day(s) { return new Date(s + 'T00:00:00Z'); }
  function days(a, b) { return Math.round((day(b) - day(a)) / 864e5); }
  function dotted(s) { return s.replace(/-/g, '.'); }
  function set(key, html) { page.querySelectorAll('[data-ab="' + key + '"]').forEach(function (el) { el.innerHTML = html; }); }
  var cache = {};
  function load(path, type) {
    if (!cache[path]) cache[path] = fetch(SRC + path, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return type === 'text' ? r.text() : r.json(); });
    return cache[path];
  }

  // ── 页头与“关于博客”的数字 ──
  try {
    var posts = JSON.parse(document.getElementById('abPosts').textContent).filter(Boolean);
    if (posts.length) {
      var words = posts.reduce(function (s, p) { return s + p[0]; }, 0), first = posts.map(function (p) { return p[1]; }).sort()[0];
      set('posts', posts.length + '<small>篇</small>');
      page.querySelector('.ab-stats [data-ab="posts"]').textContent = posts.length;
      set('words', (words / 1e4).toFixed(1) + '<small>万字</small>');
      set('first', first.slice(0, 4) + '<small>.' + first.slice(5, 7) + '</small>');
    }
  } catch (e) { }
  if (STATS) fetch(STATS + '/api/public/tally', { mode: 'cors', credentials: 'omit' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) { var pv = d && d.site && d.site.pageviews; if (pv) set('views', pv >= 1e4 ? (pv / 1e4).toFixed(1) + '<small>万</small>' : num(pv)); })
    .catch(function () { });
  load('github/github.json').then(function (G) {
    set('stars', num(G.stars)); set('year', num(G.year.total));
    page.querySelectorAll('[data-star]').forEach(function (el) { var p = G.projects && G.projects[el.dataset.star]; if (p) { el.querySelector('b').textContent = p[0]; el.hidden = false; } });
    page.querySelectorAll('[data-fork]').forEach(function (el) { var p = G.projects && G.projects[el.dataset.fork]; if (p) { el.querySelector('b').textContent = p[1]; el.hidden = false; } });
  }).catch(function () { });

  // ── GitHub ──
  function renderGithub(G) {
    var today = day(G.updated), joined = day(G.joined);
    var months = (today.getUTCFullYear() - joined.getUTCFullYear()) * 12 + today.getUTCMonth() - joined.getUTCMonth();
    var age = months % 12 ? Math.floor(months / 12) + ' 年 ' + months % 12 + ' 个月' : months / 12 + ' 年';
    var y = G.year, ai = G.ai_commits.Claude, share = Math.round(ai * 100 / Math.max(G.commits_total, 1));
    var head = '<div class="ab-ghid"><p><a href="https://github.com/' + esc(G.login) + '">@' + esc(G.login) + '</a>，' + joined.getUTCFullYear() + ' 年 ' + (joined.getUTCMonth() + 1) + ' 月加入 GitHub，已经 <b>' + age + '</b>。</p>' +
      '<ul><li><b>' + G.repos + '</b> 个原创仓库</li><li><b>' + num(G.stars) + '</b> 个 Star</li><li><b>' + G.merged_prs + '</b> 个合并的 PR</li><li><b>' + G.followers + '</b> 位关注者</li></ul></div>';
    var figs = '<dl class="ab-figures"><div><dt>近一年贡献</dt><dd>' + num(y.total) + '</dd></div><div><dt>活跃天数</dt><dd>' + y.active + '<small>天</small></dd></div>' +
      '<div><dt>最长连续</dt><dd>' + y.best_streak + '<small>天</small></dd></div><div><dt>和 Claude 合写的提交</dt><dd>' + num(ai) + '<small>次 · ' + share + '%</small></dd></div></dl>';
    // 热力图（近一年），分档按非零天的四分位
    var cal = G.calendar, cnts = cal.map(function (d) { return d[1]; }).filter(Boolean).sort(function (a, b) { return a - b; });
    var q = [.25, .5, .75].map(function (f) { return cnts[Math.floor(cnts.length * f)] || 1; });
    function lv(c) { return !c ? 0 : c <= q[0] ? 1 : c <= q[1] ? 2 : c <= q[2] ? 3 : 4; }
    var pad = day(cal[0][0]).getUTCDay(), cells = new Array(pad + 1).join('<i class="l-"></i>'), mlab = '', seen = {};
    cal.forEach(function (d, i) {
      cells += '<i class="l' + lv(d[1]) + '" data-tip="' + d[0] + '　' + d[1] + ' 次贡献"></i>';
      var m = d[0].slice(0, 7);
      if (!seen[m] && d[0].slice(8) <= '07') { seen[m] = 1; mlab += '<span style="grid-column:' + (Math.floor((i + pad) / 7) + 1) + '">' + Number(d[0].slice(5, 7)) + '月</span>'; }
    });
    var heat = '<div class="ab-card ab-heat"><div class="ab-card__head"><h3>近一年的贡献</h3><span class="ab-legend">少 <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> 多</span></div>' +
      '<div class="ab-heat__scroll"><div class="ab-heat__months">' + mlab + '</div><div class="ab-heat__grid">' + cells + '</div></div></div>';
    // 历年贡献
    var yrs = Object.keys(G.by_year).sort(), mx = Math.max.apply(null, yrs.map(function (k) { return G.by_year[k]; }));
    var peak = yrs.reduce(function (a, k) { return G.by_year[k] > G.by_year[a] ? k : a; }, yrs[0]);
    var bars = yrs.map(function (k) {
      var v = G.by_year[k];
      return '<div class="ab-ybar" data-tip="' + k + ' 年　' + num(v) + ' 次贡献"><span class="ab-ybar__v">' + (k === peak || k === yrs[0] ? num(v) : '') + '</span><i style="height:' + Math.max(v / mx * 100, .8).toFixed(1) + '%"></i><span class="ab-ybar__y">' + k.slice(2) + '</span></div>';
    }).join('');
    var years = '<div class="ab-card"><div class="ab-card__head"><h3>历年贡献</h3><span>' + yrs[0] + '–' + yrs[yrs.length - 1] + '</span></div><div class="ab-years">' + bars + '</div></div>';
    // 写代码的时间：星期 × 小时
    var P = G.punch, pm = 1, best = [0, 0], hours = [], dots = '';
    for (var d = 0; d < 7; d++) for (var h = 0; h < 24; h++) { pm = Math.max(pm, P[d][h]); if (P[d][h] > P[best[0]][best[1]]) best = [d, h]; hours[h] = (hours[h] || 0) + P[d][h]; }
    var all = hours.reduce(function (a, b) { return a + b; }, 0), night = Math.floor([22, 23, 0, 1, 2, 3].reduce(function (s, h) { return s + hours[h]; }, 0) * 100 / Math.max(all, 1));
    for (d = 0; d < 7; d++) {
      dots += '<span>' + WK[d] + '</span>';
      for (h = 0; h < 24; h++) dots += '<i data-tip="周' + WK[d] + ' ' + h + ':00–' + (h + 1) + ':00　' + P[d][h] + ' 次提交"><b style="--s:' + Math.sqrt(P[d][h] / pm).toFixed(2) + '"></b></i>';
    }
    dots += '<span></span>';
    for (h = 0; h < 24; h++) dots += '<em>' + (h % 6 ? '' : h) + '</em>';
    var punch = '<div class="ab-card"><div class="ab-card__head"><h3>什么时候写代码</h3><span>最近 ' + num(G.punch_sample) + ' 次提交</span></div><div class="ab-punch">' + dots + '</div>' +
      '<p class="ab-card__note">最忙是周' + WK[best[0]] + ' ' + best[1] + ' 点；' + night + '% 的提交在晚上 10 点到凌晨 4 点之间。</p></div>';
    // Gridea Pro 的 Star 曲线
    var curve = G.gridea_stars, t0 = curve[0][0], span = Math.max(days(t0, G.updated), 1), top = curve[curve.length - 1][1], W = 600, H = 160;
    var line = 'M' + curve.map(function (c) { return (days(t0, c[0]) / span * W).toFixed(1) + ' ' + (H - c[1] / top * (H - 12)).toFixed(1); }).join('L') + 'L' + W + ' 12';
    var stars = '<div class="ab-card ab-stars"><div class="ab-card__head"><h3>Gridea Pro 的 Star</h3><span>' + dotted(t0.slice(0, 7)) + ' 开源至今</span></div>' +
      '<div class="ab-stars__plot"><svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><path class="ab-stars__area" d="' + line + 'L' + W + ' ' + H + 'L0 ' + H + 'Z"/><path class="ab-stars__line" d="' + line + '"/></svg>' +
      '<b class="ab-stars__end">' + top + '</b><div class="ab-stars__cross" hidden><i></i><span></span></div></div>' +
      '<div class="ab-stars__axis"><span>' + dotted(t0.slice(0, 7)) + '</span><span>' + dotted(G.updated.slice(0, 7)) + '</span></div></div>';
    // 常写的语言（按提交次数）
    var cl = G.commit_langs.slice(0, 6), tot = G.commit_langs.reduce(function (s, l) { return s + l[1]; }, 0);
    var langs = '<div class="ab-card"><div class="ab-card__head"><h3>常写的语言</h3><span>按提交次数</span></div><ul class="ab-hbars">' + cl.map(function (l) {
      return '<li data-tip="' + esc(l[0]) + '　' + l[1] + ' 次提交"><span>' + esc(l[0]) + '</span><i><b style="width:' + (l[1] / cl[0][1] * 100).toFixed(1) + '%"></b></i><em>' + Math.round(l[1] * 100 / tot) + '%</em></li>';
    }).join('') + '</ul></div>';
    return { html: head + figs + heat + '<div class="ab-cols">' + years + punch + '</div><div class="ab-cols ab-cols--wide">' + stars + langs + '</div>', after: function (panel) { bindStars(panel, curve, t0, G.updated); } };
  }
  function bindStars(panel, curve, t0, t1) {
    var st = panel.querySelector('.ab-stars'); if (!st) return;
    var a = day(t0).getTime(), b = day(t1).getTime(), top = curve[curve.length - 1][1];
    var plot = st.querySelector('.ab-stars__plot'), cross = st.querySelector('.ab-stars__cross'), dot = cross.querySelector('i'), lab = cross.querySelector('span');
    plot.addEventListener('pointermove', function (e) {
      var r = plot.getBoundingClientRect(), f = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1), t = a + f * (b - a), n = 0;
      for (var i = 0; i < curve.length && day(curve[i][0]).getTime() <= t; i++) n = curve[i][1];
      cross.hidden = false; cross.style.left = f * 100 + '%';
      dot.style.top = (r.height - n / top * (r.height - 12)) - 4 + 'px';
      lab.textContent = new Date(t).toISOString().slice(0, 10) + '　' + n + ' Star';
      lab.style.left = f > .7 ? 'auto' : '8px'; lab.style.right = f > .7 ? '8px' : 'auto';
    });
    plot.addEventListener('pointerleave', function () { cross.hidden = true; });
  }

  // ── AI 账单 ──
  function renderAI(T) {
    var t = T.total, top = t.top_day.split('-');
    var rows = T.months.map(function (m) { return '<tr><td>' + dotted(m.month) + '</td><td>' + m.days + '</td><td>' + (m.tokens / 1e8).toFixed(1) + ' 亿</td><td>' + money(m.cost) + '</td></tr>'; }).join('');
    var cm = (page.dataset.crabMeta || '36,16,61,12').split(',').map(Number);
    var crab = '--crab:url(' + page.dataset.crab + ');--n:' + cm[2] + ';--dur:' + (cm[2] / cm[3]).toFixed(2) + 's;--cw:' + cm[0] + ';--ch:' + cm[1];
    var receipt = '<div class="ab-receipt"><div class="ab-receipt__crab" style="' + crab + '" role="img" aria-label="Claude 的小螃蟹 Clawd 在写代码"></div>' +
      '<p class="ab-receipt__brand">CLAUDE CODE</p><p class="ab-receipt__sub">我的 Vibe Coding 账单</p>' +
      '<p class="ab-receipt__range">' + dotted(T.since) + ' — ' + dotted(T.updated) + '</p>' +
      '<table><thead><tr><th>月份</th><th>天</th><th>Tokens</th><th>折合</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><td>合计</td><td>' + t.days + '</td><td>' + Math.round(t.tokens / 1e8) + ' 亿</td><td>' + money(t.cost) + '</td></tr></tfoot></table>' +
      '<dl><div><dt>最忙的一天</dt><dd>' + top[1] + '.' + top[2] + ' · ' + money(t.top_cost) + '</dd></div><div><dt>会话</dt><dd>' + num(t.sessions) + ' 次</dd></div><div><dt>Claude 回复</dt><dd>' + num(t.replies) + ' 条</dd></div></dl>' +
      '<p class="ab-receipt__stamp" aria-hidden="true"><b>PAID</b><small>WITH MAX PLAN</small></p>' +
      '<p class="ab-receipt__note">按 Anthropic API 官方价目折算 · 实际用的是 Max 订阅</p><div class="ab-receipt__code" aria-hidden="true"></div></div>';
    var daily = T.daily, mx = Math.max.apply(null, daily.map(function (d) { return d[1]; })), d0 = daily[0][0], n = days(d0, T.updated) + 1, by = {}, bars = '';
    daily.forEach(function (d) { by[d[0]] = d; });
    for (var i = 0; i < n; i++) {
      var ds = new Date(day(d0).getTime() + i * 864e5).toISOString().slice(0, 10), x = by[ds] || [ds, 0, {}];
      var top3 = Object.keys(x[2]).sort(function (a, b) { return x[2][b] - x[2][a]; }).slice(0, 3).map(function (k) { return esc(k) + ' ' + money(x[2][k]); }).join('、');
      bars += '<i data-tip="' + ds + '　' + money(x[1]) + (top3 ? '　' + top3 : '') + '"><b style="height:' + (x[1] / mx * 100).toFixed(1) + '%"></b></i>';
    }
    var mmax = T.models[0].cost;
    var models = '<ul class="ab-hbars ab-hbars--models">' + T.models.filter(function (m) { return m.cost >= 1; }).map(function (m) {
      return '<li data-tip="' + esc(m.model) + '　' + (m.tokens / 1e8).toFixed(1) + ' 亿 tokens"><span>' + esc(m.model) + '</span><i><b style="width:' + (m.cost / mmax * 100).toFixed(1) + '%"></b></i><em>' + money(m.cost) + '</em></li>';
    }).join('') + '</ul>';
    var figs = '<dl class="ab-figures ab-figures--6">' +
      '<div data-tip="' + (days(T.since, T.updated) + 1) + ' 天里有 ' + t.days + ' 天在用 Claude Code"><dt>Coding 天数</dt><dd>' + t.days + '<small>天</small></dd></div>' +
      '<div><dt>最忙的一天</dt><dd>' + Number(top[1]) + '<small>月</small>' + Number(top[2]) + '<small>日</small><small class="ab-figures__aside">' + money(t.top_cost) + '</small></dd></div>' +
      '<div><dt>会话</dt><dd>' + num(t.sessions) + '<small>次</small></dd></div>' +
      '<div><dt>Claude 回复</dt><dd>' + num(t.replies) + '<small>条</small></dd></div>' +
      '<div><dt>Tokens</dt><dd>' + Math.round(t.tokens / 1e8) + '<small>亿</small></dd></div>' +
      '<div><dt>折合 API 费用</dt><dd>' + money(t.cost) + '</dd></div></dl>';
    var side = '<div class="ab-ai-side"><div class="ab-card ab-card--daily"><div class="ab-card__head"><h3>每天的花费</h3><span>峰值 ' + money(mx) + '</span></div><div class="ab-daily">' + bars + '</div>' +
      '<div class="ab-stars__axis"><span>' + dotted(d0) + '</span><span>' + dotted(T.updated) + '</span></div></div>' +
      '<div class="ab-card"><div class="ab-card__head"><h3>用到的模型</h3><span>折合费用</span></div>' + models + '</div></div>';
    return { html: figs + '<div class="ab-ai-grid">' + receipt + side + '</div>' };
  }

  // ── 足迹 ──
  function renderTrips(TR, svg) {
    var s = TR.summary, stay = TR.cities.filter(function (c) { return c.kind === 'stay'; }), passed = TR.cities.filter(function (c) { return c.kind === 'pass'; }), prov = {}, order = [];
    stay.forEach(function (c) { if (!prov[c.province]) { prov[c.province] = []; order.push(c.province); } prov[c.province].push(c); });
    order.sort(function (a, b) { return prov[b].length - prov[a].length; });
    var groups = order.map(function (p) {
      return '<div><dt>' + esc(p) + '</dt><dd>' + prov[p].map(function (c) { return '<span data-tip="' + esc(c.name) + '　去过 ' + c.days + ' 天 · ' + dotted(c.first) + ' 第一次">' + esc(c.name) + '</span>'; }).join('') + '</dd></div>';
    }).join('');
    return { html: '<dl class="ab-figures"><div><dt>去过的城市</dt><dd>' + s.cities + '</dd></div><div><dt>省级行政区</dt><dd>' + s.provinces + '</dd></div>' +
      '<div><dt>途经</dt><dd>' + s.passed + '<small>座</small></dd></div><div><dt>记录始于</dt><dd>' + esc(TR.since) + '</dd></div></dl>' +
      '<div class="ab-card ab-tmap">' + svg + '<p class="ab-tmap__legend"><span><i class="line"></i>走过的路（地面轨迹，飞机段不画）</span><span><i class="dot"></i>去过</span><span><i class="ring"></i>途经</span></p></div>' +
      '<dl class="ab-provs">' + groups + '</dl><p class="ab-passed"><b>途经</b>' + passed.map(function (c) { return esc(c.name); }).join('、') + '</p>' +
      '<p class="ab-card__note">来自手机的足迹记录。一座城市累计停留满 2 小时算“去过”，不满的算“途经”（坐车路过）。</p>' };
  }

  var RENDER = {
    github: function () { return load('github/github.json').then(renderGithub); },
    ai: function () { return load('ai/tokens.json').then(renderAI); },
    trips: function () { return Promise.all([load('trips/trips.json'), load('trips/map.svg', 'text')]).then(function (r) { return renderTrips(r[0], r[1]); }); },
  };
  function render(panel) {
    var key = panel.dataset.render; if (!key || panel.dataset.state) return;
    panel.dataset.state = 'loading';
    RENDER[key]().then(function (r) {
      panel.innerHTML = r.html; panel.dataset.state = 'done';
      if (r.after) r.after(panel);
      if (key === 'github') { var h = panel.querySelector('.ab-heat__scroll'); if (h) h.scrollLeft = h.scrollWidth; }
      if (revealAfter === panel) { revealAfter = null; reveal(); }   // 数据到了页面才够长，再滚一次
    }).catch(function () { panel.innerHTML = '<p class="ab-loading">暂时读不到数据，稍后刷新再试。</p>'; delete panel.dataset.state; });
  }

  // ── 访客地图 ──
  // 陆地点阵（/scripts/vmap-land.json，0.5° 栅格，按行记 [起点, 长度]）+ 统计服务 /api/public/visitors（近 7 天，按城市汇总，不含任何个人信息）。
  // 近 7 天的访客是暗红小点；5 分钟内来过的亮起并呼吸；页面开着时每 30 秒刷新，新来的访客荡开涟漪。
  // “你”的位置取 /api/public/whereami（按请求现算、不缓存），只在打开时问一次。
  function initVisitors(root) {
    if (!root || root.dataset.ready) return; root.dataset.ready = 1;
    if (!STATS) return;
    var NS = 'http://www.w3.org/2000/svg', canvas = root.querySelector('canvas'), svg = root.querySelector('svg');
    var past = root.querySelector('.vmap__past'), now = root.querySelector('.vmap__now'), ticker = root.querySelector('.vmap__ticker'), online = root.querySelector('[data-online]');
    var L, land, SPAN, cols, W = 0, H = 0, known = {}, lit = {};
    function key(v) { return v.cc + '|' + v.name; }
    function xy(lng, lat) { return [(lng + 180) / 360 * W, (L.lat1 - lat) / SPAN * H]; }
    function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }
    function place(g, v) { g.dataset.lng = v.lng; g.dataset.lat = v.lat; var p = xy(v.lng, v.lat); g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')'); return g; }
    function draw() {
      var w = canvas.clientWidth; if (!w || w === W) return;
      W = w; H = Math.round(W * SPAN / 360);
      var dpr = Math.min(window.devicePixelRatio || 1, 3), gap = W < 600 ? 4 : 5, r = gap < 5 ? .85 : 1.05;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.height = H + 'px';
      var ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr);
      ctx.fillStyle = getComputedStyle(root).getPropertyValue('--vmap-land').trim() || 'rgba(255,255,255,.24)';
      ctx.beginPath();
      for (var y = gap / 2; y < H; y += gap) {
        var row = land[Math.floor(y / H * SPAN / L.res)]; if (!row) continue;
        for (var x = gap / 2; x < W; x += gap) {
          if (!row[Math.floor(x / W * cols)]) continue;
          var px = Math.round(x * dpr) / dpr, py = Math.round(y * dpr) / dpr;   // 圆心对齐设备像素
          ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, Math.PI * 2);
        }
      }
      ctx.fill();
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      svg.querySelectorAll('[data-lng]').forEach(function (g) { place(g, { lng: +g.dataset.lng, lat: +g.dataset.lat }); });
    }
    function light(v, isMe, fresh) {
      var k = isMe ? 'me' : key(v), g = lit[k];
      if (g) { g.remove(); }
      g = lit[k] = place(el('g', {}, now), v);
      if (fresh) { el('circle', { class: 'ring', r: 22 }, g); el('circle', { class: 'ring', r: 22 }, g); }
      var R = isMe ? 3.4 : 2.8; el('circle', { class: 'glow', r: R }, g); el('circle', { class: 'core', r: R }, g);
      if (isMe) { var t = el('text', { class: 'me-label', x: 8, y: 4 }, g); t.textContent = '你'; }
    }
    function tick(text) {
      var li = document.createElement('li'); li.innerHTML = '<i></i>' + text;
      ticker.insertBefore(li, ticker.firstChild); while (ticker.children.length > 4) ticker.lastChild.remove();
    }
    function ago(iso) {
      var m = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 6e4));
      return m < 1 ? '刚刚' : m < 60 ? m + ' 分钟前' : m < 1440 ? Math.floor(m / 60) + ' 小时前' : Math.floor(m / 1440) + ' 天前';
    }
    function update(d, first) {
      root.querySelector('[data-countries]').textContent = d.countries;
      var recent = Date.now() - 5 * 6e4;
      d.visitors.forEach(function (v, i) {
        var k = key(v), prev = known[k];
        if (!prev) { var g = place(el('g', {}, past), v); var c = el('circle', { r: Math.min(1.8 + v.n * .35, 3.6) }, g); c.style.animationDelay = (first ? i * 12 : 0) + 'ms'; }
        var isNew = !first && (!prev || v.last > prev.last);
        if (isNew) { light(v, false, true); tick('刚刚 · 来自<b>' + esc(v.name) + '</b>'); }
        else if (Date.parse(v.last) > recent) light(v, false, false);
        else if (lit[k]) lit[k].classList.add('out');
        known[k] = v;
      });
      if (first) d.visitors.slice(-4).forEach(function (v) { tick(ago(v.last) + ' · 来自<b>' + esc(v.name) + '</b>'); });
    }
    function poll(first) {
      if (!first && (document.hidden || root.closest('[hidden]'))) return;
      if (first) fetch(STATS + '/api/public/whereami', { mode: 'cors', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (me) { if (me && me.name) setTimeout(function () { light(me, true, true); tick('你 · <b>' + esc(me.name) + '</b>'); }, 600); }).catch(function () { });
      fetch(STATS + '/api/public/visitors', { mode: 'cors', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.visitors) update(d, first); }).catch(function () { });
      fetch(STATS + '/api/public/online', { mode: 'cors', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && typeof d.online === 'number') online.textContent = Math.max(d.online, 1); }).catch(function () { });
    }
    fetch('/scripts/vmap-land.json').then(function (r) { return r.json(); }).then(function (l) {
      L = l; SPAN = L.lat1 - L.lat0; cols = 360 / L.res;
      land = L.mask.map(function (runs) { var row = new Uint8Array(cols); for (var i = 0; i < runs.length; i += 2) row.fill(1, runs[i], runs[i] + runs[i + 1]); return row; });
      draw(); poll(true);
      addEventListener('resize', draw);
      new MutationObserver(function () { W = 0; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });   // 切换深浅色时重画
      if (window.ResizeObserver) new ResizeObserver(draw).observe(canvas);
      setInterval(poll, 30000);
      document.addEventListener('visibilitychange', function () { poll(false); });
    }).catch(function () { });
  }

  // ── 标签切换（网址带 #标签名，可直接分享某一页） ──
  function select(key) {
    var btn = page.querySelector('.ab-tabs [data-tab="' + key + '"]'); if (!btn) return;
    page.querySelectorAll('.ab-tabs [data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b === btn); });
    page.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== key; if (!p.hidden) render(p); });
    if (key === 'visitors') initVisitors(document.getElementById('vmap'));
    hideTip();
  }
  // 导航二级菜单里指向本页的链接（关于我 = /about/，AI 账单 = /about/#ai）跟着当前标签高亮；“关于我”标签不带 #，对应 /about/
  function syncMenu() {
    var cur = location.hash === '#me' ? '' : location.hash;
    document.querySelectorAll('.flyout__link, .sheet__view--sub .sheet__row').forEach(function (a) {
      var u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
      if (u.origin !== location.origin || u.pathname !== location.pathname) return;
      var on = u.hash === cur, cls = a.classList.contains('flyout__link') ? 'flyout__link--active' : 'sheet__row--active';
      a.classList.toggle(cls, on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }
  // 从别处带 #标签 进来（如导航里的“AI 账单”）时，把标签栏滚到页头下面，直接看到内容
  // 要渲染数据的标签页刚打开时内容还很短，页面滚不到位，等数据渲染完（render 里）再滚一次
  var revealAfter = null;
  function reveal() { var t = page.querySelector('.ab-tabs'); if (t) t.scrollIntoView({ block: 'start' }); }
  function revealSoon() {
    var p = page.querySelector('[data-panel]:not([hidden])');
    if (p && p.dataset.render && p.dataset.state !== 'done') revealAfter = p;
    reveal();
  }
  page.querySelectorAll('.ab-tabs [data-tab]').forEach(function (b) { b.addEventListener('click', function () { select(b.dataset.tab); history.replaceState(null, '', '#' + b.dataset.tab); syncMenu(); }); });
  addEventListener('hashchange', function () { select(location.hash.slice(1)); syncMenu(); revealSoon(); });
  if (location.hash) { select(location.hash.slice(1)); syncMenu(); if (location.hash !== '#me') revealSoon(); }
  addEventListener('wheel', function () { revealAfter = null; }, { passive: true });   // 读者自己动了就不再替他滚
  addEventListener('touchmove', function () { revealAfter = null; }, { passive: true });

  // ── 悬停提示：任何带 data-tip 的元素 ──
  var tip = null;
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  page.addEventListener('pointerover', function (e) {
    var t = e.target.closest('[data-tip]'); if (!t || !page.contains(t)) return hideTip();
    if (!tip) { tip = document.createElement('div'); tip.className = 'ab-tip'; document.body.appendChild(tip); }
    tip.textContent = t.dataset.tip;
    var r = t.getBoundingClientRect(), x = Math.min(Math.max(r.left + r.width / 2, 90), innerWidth - 90);
    tip.style.left = x + 'px'; tip.style.top = r.top + 'px';
  });
  page.addEventListener('pointerleave', hideTip);
  addEventListener('scroll', hideTip, { passive: true });

  // ── 邮箱：链接本身是 mailto（带好主题）；0.8 秒后页面还在前台，说明没打开邮件软件，弹出兜底小框 ──
  var pop = null;
  function closePop() { if (pop) { pop.remove(); pop = null; } }
  document.addEventListener('click', function (e) {
    if (pop && !pop.contains(e.target)) closePop();
    var a = e.target.closest('a[data-mail]'); if (!a) return;
    var addr = a.dataset.mail, left = false, r = a.getBoundingClientRect();
    function gone() { left = true; }
    addEventListener('blur', gone, { once: true }); document.addEventListener('visibilitychange', gone, { once: true });
    setTimeout(function () {
      removeEventListener('blur', gone); document.removeEventListener('visibilitychange', gone);
      if (left || document.hidden) return;
      closePop(); pop = document.createElement('div'); pop.className = 'ab-mailpop';
      var subj = encodeURIComponent('你好，Eliauk');
      pop.innerHTML = '<p>没有打开邮件软件？可以复制地址，或用网页邮箱写信：<b>' + esc(addr) + '</b></p><div><button type="button" data-copy>复制地址</button>' +
        '<a href="https://mail.google.com/mail/?view=cm&to=' + encodeURIComponent(addr) + '&su=' + subj + '" target="_blank" rel="noopener">Gmail</a>' +
        '<a href="https://outlook.live.com/mail/0/deeplink/compose?to=' + encodeURIComponent(addr) + '&subject=' + subj + '" target="_blank" rel="noopener">Outlook</a></div>';
      document.body.appendChild(pop);
      var x = Math.min(Math.max(r.left, 12), innerWidth - pop.offsetWidth - 12), y = r.bottom + 8;
      if (y + pop.offsetHeight > innerHeight - 12) y = r.top - pop.offsetHeight - 8;
      pop.style.left = x + 'px'; pop.style.top = y + 'px';
      pop.querySelector('[data-copy]').addEventListener('click', function (ev) {
        var b = ev.currentTarget; navigator.clipboard && navigator.clipboard.writeText(addr).then(function () { b.textContent = '已复制'; });
      });
    }, 800);
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape') closePop(); });
})();
