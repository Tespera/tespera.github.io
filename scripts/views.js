/* 浏览量显示：从自建 Umami 的公开计数接口取全站与各文章的累计数字，填进带 data-views 的位置。
   一页只请求一次；取不到（网络失败、接口未就绪）时这些位置保持隐藏，不显示占位符。 */
(function () {
  var script = document.currentScript;
  var host = script && script.getAttribute('data-host');
  var items = document.querySelectorAll('[data-views]');
  var site = document.querySelector('[data-views-site]');
  var mapOnline = document.querySelector('#vmap [data-online]');
  if (!host || (!items.length && !site && !mapOnline)) return;

  // 与服务端口径一致：只取路径、去掉结尾斜杠，中文路径按解码后的形式比对
  function normalize(link) {
    var path;
    try { path = new URL(link, location.href).pathname; } catch (e) { return ''; }
    try { path = decodeURI(path); } catch (e) { }
    return path.replace(/\/+$/, '') || '/';
  }

  // 十万以下用千分位（20,106），十万起用「12.3 万」
  function format(n) {
    if (n >= 100000) return (Math.floor(n / 1000) / 10).toFixed(1).replace(/\.0$/, '') + ' 万';
    return n.toLocaleString('en-US');
  }

  if (items.length || site) fetch(host.replace(/\/$/, '') + '/api/public/tally', { mode: 'cors', credentials: 'omit' })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (!data || !data.pages) return;
      items.forEach(function (el) {
        var n = data.pages[normalize(el.getAttribute('data-views'))];
        if (!n) return;
        el.querySelector('[data-views-num]').textContent = format(n) + (el.getAttribute('data-views-unit') || '');
        el.hidden = false;
      });
      if (site && data.site && data.site.pageviews) {
        site.querySelector('[data-views-site-pv]').textContent = format(data.site.pageviews);
        site.querySelector('[data-views-site-uv]').textContent = format(data.site.visitors);
        site.hidden = false;
      }
    })
    .catch(function () { });

  // 在线人数：最近 5 分钟内的访客，单独接口、缓存更短（最多晚 30 秒）。
  // 停留在页面上时每 30 秒刷新一次，切回标签页时立即刷新；页面在后台时不请求。
  // 正在看这一页的人一定在线，但他自己的访问可能还没进缓存，所以至少显示 1。
  var online = site && site.querySelector('[data-views-online]');
  if (online || mapOnline) {
    var loadOnline = function () {
      if (document.hidden) return;
      fetch(host.replace(/\/$/, '') + '/api/public/online', { mode: 'cors', credentials: 'omit' })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (!data || typeof data.online !== 'number') return;
          var count = format(Math.max(data.online, 1));
          if (mapOnline) mapOnline.textContent = count;
          if (online) {
            online.querySelector('[data-views-online-num]').textContent = count;
            online.hidden = false;
          }
        })
        .catch(function () { });
    };
    loadOnline();
    setInterval(loadOnline, 30000);
    document.addEventListener('visibilitychange', loadOnline);
  }
})();
