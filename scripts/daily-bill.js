(function () {
  var box = document.getElementById('dailyBill');
  if (!box) return;
  function tokens(count) {
    var unit = count >= 1e8 ? '亿' : count >= 1e4 ? '万' : '';
    var divisor = unit === '亿' ? 1e8 : unit === '万' ? 1e4 : 1;
    var value = (count / divisor).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
    return '<span class="bill-number" title="' + count.toLocaleString('zh-CN') + ' Tokens">' +
      value + (unit ? ' ' + unit : '') + '</span>';
  }

  function render(data) {
    // 账单按 UTC+8 汇总，访客所在时区不影响日期。
    var today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    var start = Date.parse(today) - 7 * 86400000;
    var dates = Array.from({ length: 7 }, function (_, index) {
      return new Date(start + index * 86400000).toISOString().slice(0, 10);
    });
    var rows = new Map(data.daily.map(function (row) { return [row[0], row]; }));
    var totals = { 'Claude Code': 0, 'Codex': 0 };
    var total = 0, cost = 0, unpriced = 0, legacy = false, recorded = false;
    var days = dates.map(function (date) {
      var row = rows.get(date);
      if (!row) return { date: date };
      recorded = true;
      cost += row[1];
      if (!row[3]) {
        legacy = true;
        return { date: date, cost: row[1] };
      }
      var count = 0;
      Object.keys(totals).forEach(function (name) {
        var entry = row[3][name];
        if (!entry) return;
        count += entry.tokens;
        totals[name] += entry.tokens;
        unpriced += entry.unpriced || 0;
      });
      total += count;
      return { date: date, count: count };
    });
    if (!recorded) {
      box.textContent = '近 7 日暂无记录';
      return;
    }
    var peak = Math.max(1, ...days.map(function (day) { return day.count || 0; }));
    var html = '<dl class="bill-days">';
    days.forEach(function (day) {
      var value = day.count != null ? tokens(day.count) : day.cost != null ? '$' + day.cost.toFixed(2) : '—';
      var bar = day.count ? '<i style="width:' + (day.count / peak * 100) + '%"></i>' : '';
      html += '<div><dt><time datetime="' + day.date + '">' + day.date.slice(5) + '</time></dt>' +
        '<dd><span aria-hidden="true">' + bar + '</span><b>' + value + '</b></dd></div>';
    });
    html += '</dl><dl class="bill-totals">';
    Object.keys(totals).forEach(function (name) {
      if (total) html += '<div><dt>' + name + '</dt><dd>' + (totals[name] ? tokens(totals[name]) : '—') + '</dd></div>';
    });
    if (total) html += '<div class="bill-total"><dt>Tokens</dt><dd>' + tokens(total) + '</dd></div>';
    html += '</dl><p class="bill-note">折合 API 费用 $' + cost.toFixed(2) + (unpriced ? ' · 部分未计价' : '') + '</p>';
    if (legacy) html += '<p class="bill-note">旧账单仅有折合费用</p>';
    box.innerHTML = html;
  }

  fetch(blogDataOrigin + '/blog-data/ai/tokens.json', { cache: 'no-cache' }).then(function (response) {
    if (!response.ok) throw new Error(response.status);
    return response.json();
  }).then(render).catch(function () { box.textContent = '暂时读不到账单'; });
})();
