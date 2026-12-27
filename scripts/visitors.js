(function () {
  // ── 访客地图 ──
  // 陆地点阵（/scripts/vmap-land.json，0.5° 栅格，按行记 [起点, 长度]）+ 统计服务 /api/public/visitors（近 7 天，按城市汇总，不含任何个人信息）。
  // 近 7 天的访客是暗红小点；5 分钟内来过的亮起并呼吸；页面开着时每 30 秒刷新，新来的访客荡开涟漪。
  // “你”的位置取 /api/public/whereami（按请求现算、不缓存），只在打开时问一次。
  function initVisitors(root) {
    if (!root || root.dataset.ready) return; root.dataset.ready = 1;
    var STATS = (root.dataset.stats || '').replace(/\/$/, '');
    if (!STATS) return;
    var compact = !root.querySelector('.vmap__ticker');
    var latest = root.querySelector('.vmap__latest');
    var self = root.querySelector('.vmap__self');
    var NS = 'http://www.w3.org/2000/svg', canvas = root.querySelector('canvas'), svg = root.querySelector('svg');
    var past = root.querySelector('.vmap__past'), now = root.querySelector('.vmap__now'), ticker = root.querySelector('.vmap__ticker');
    var L, land, SPAN, cols, W = 0, H = 0, known = {}, lit = {};
    function key(v) { return v.cc + '|' + v.name; }
    function xy(lng, lat) { return [(lng + 180) / 360 * W, (L.lat1 - lat) / SPAN * H]; }
    function el(tag, attrs, parent) { var e = document.createElementNS(NS, tag); for (var k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }
    function place(g, v) {
      g.dataset.lng = v.lng;
      g.dataset.lat = v.lat;
      var p = xy(v.lng, v.lat);
      g.setAttribute('transform', 'translate(' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + ')');
      var label = g.querySelector('.me-label');
      if (label) {
        var atRight = p[0] > W - 22;
        label.setAttribute('x', atRight ? -8 : 8);
        label.setAttribute('text-anchor', atRight ? 'end' : 'start');
      }
      return g;
    }
    function draw() {
      var w = canvas.clientWidth; if (!w || w === W) return;
      W = w; H = Math.round(W * SPAN / 360);
      var dpr = Math.min(window.devicePixelRatio || 1, 3), gap = compact ? 3 : W < 600 ? 4 : 5, r = compact ? .68 : gap < 5 ? .85 : 1.05;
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
      g = lit[k] = el('g', {}, now);
      if (fresh) { el('circle', { class: 'ring', r: 22 }, g); el('circle', { class: 'ring', r: 22 }, g); }
      var R = isMe ? 3.4 : compact ? 2 : 2.8; el('circle', { class: 'glow', r: R }, g); el('circle', { class: 'core', r: R }, g);
      if (isMe) {
        var t = el('text', { class: 'me-label', y: 4 }, g);
        t.textContent = '你';
      }
      place(g, v);
    }
    function ago(iso) {
      var m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 6e4));
      return m < 1 ? '刚刚' : m < 60 ? m + ' 分钟前' : m < 1440 ? Math.floor(m / 60) + ' 小时前' : Math.floor(m / 1440) + ' 天前';
    }
    function update(d, first) {
      root.querySelector('[data-countries]').textContent = d.countries;
      // 两页使用同一条最近来访记录，关于页另列此前的三条。
      var visits = d.visitors.filter(function (city) { return city.name && city.last; })
        .sort(function (a, b) { return Date.parse(b.last) - Date.parse(a.last); });
      var last = visits[0];
      latest.hidden = !last;
      if (last) {
        var time = latest.querySelector('time');
        time.dateTime = last.last;
        time.textContent = ago(last.last);
        latest.querySelector('b').textContent = last.name;
      }
      if (ticker) {
        ticker.replaceChildren();
        visits.slice(1, 4).forEach(function (city) {
          var li = document.createElement('li');
          li.append(document.createElement('i'), ago(city.last) + ' · 来自');
          var name = document.createElement('b');
          name.textContent = city.name;
          li.appendChild(name);
          ticker.appendChild(li);
        });
      }
      var recent = Date.now() - 5 * 6e4;
      d.visitors.forEach(function (v, i) {
        var k = key(v), prev = known[k];
        if (!prev) { var g = place(el('g', {}, past), v); var c = el('circle', { r: compact ? 1.4 : Math.min(1.8 + v.n * .35, 3.6) }, g); c.style.animationDelay = (first ? i * 12 : 0) + 'ms'; }
        var isNew = !first && (!prev || v.last > prev.last);
        if (isNew) light(v, false, true);
        else if (Date.parse(v.last) > recent) light(v, false, false);
        else if (lit[k]) lit[k].classList.add('out');
        known[k] = v;
      });
      // 同城访客刷新时，当前用户的标记始终留在最上层。
      if (lit.me) now.appendChild(lit.me);
    }
    function locateMe() {
      fetch(STATS + '/api/public/whereami', { mode: 'cors', credentials: 'omit', cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (me) {
          if (!me || !me.name || !Number.isFinite(me.lng) || !Number.isFinite(me.lat)) return;
          light(me, true, true);
          self.querySelector('b').textContent = me.name;
          self.hidden = false;
        }).catch(function () { });
    }
    function poll(first) {
      if (!first && (document.hidden || root.closest('[hidden]') || (compact && !visible))) return;
      if (first) locateMe();
      fetch(STATS + '/api/public/visitors', { mode: 'cors', credentials: 'omit' }).then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && d.visitors) update(d, first); }).catch(function () { });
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

  var visible = true;
  var root = document.getElementById('vmap');
  if (!root) return;
  if (root.closest('[hidden]')) {
    root.addEventListener('show-map', function () { initVisitors(root); });
  } else if ('IntersectionObserver' in window) {
    visible = false;
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) initVisitors(root);
    }, {rootMargin: '300px'}).observe(root);
  } else {
    initVisitors(root);
  }
})();
