/* 浏览量显示：从自建 Umami 的公开计数接口取全站与各文章的累计数字，填进带 data-views 的位置。
   一页只请求一次；取不到（网络失败、接口未就绪）时这些位置保持隐藏，不显示占位符。 */
(function () {
  var script = document.currentScript;
  var host = script && script.getAttribute('data-host');
  var items = document.querySelectorAll('[data-views]');
  var site = document.querySelector('[data-views-site]');
  if (!host || (!items.length && !site)) return;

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

  fetch(host.replace(/\/$/, '') + '/api/public/tally', { mode: 'cors', credentials: 'omit' })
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
})();
