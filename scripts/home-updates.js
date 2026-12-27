(function () {
  function element(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function rotate(block, delay) {
    var track = block.querySelector('.home-slides');
    var slides = Array.from(track.children);
    if (slides.length < 2) return;
    var reduced = matchMedia('(prefers-reduced-motion: reduce)');
    var paused = reduced.matches, visible = false, active = 0;
    var controls = element('div', 'home-controls');
    controls.style.setProperty('--slide-duration', delay + 'ms');
    function button(label, text) {
      var b = element('button', '', text);
      b.type = 'button';
      b.setAttribute('aria-label', label);
      controls.append(b);
      return b;
    }
    var dots = slides.map(function (_, index) {
      var b = button('第 ' + (index + 1) + ' 条');
      b.dataset.slide = index;
      b.addEventListener('click', function () { select(index); });
      return b;
    });
    var toggle = button('暂停轮播');
    function schedule() {
      var hovering = matchMedia('(hover: hover)').matches && block.matches(':hover');
      controls.classList.toggle('is-playing', !paused && visible && !document.hidden && !hovering && !block.querySelector(':focus-visible'));
    }
    // 进度条走完再切换，暂停和恢复共用同一段动画。
    controls.addEventListener('animationend', function (event) {
      if (event.animationName === 'home-progress' && event.target === dots[active]) {
        select((active + 1) % slides.length);
      }
    });
    function select(index) {
      active = index;
      slides.forEach(function (slide, i) {
        slide.classList.toggle('is-active', i === active);
        slide.inert = i !== active;
        dots[i].setAttribute('aria-current', String(i === active));
      });
      schedule();
    }
    function setPaused(value) {
      paused = value;
      toggle.textContent = paused ? '▶' : 'Ⅱ';
      toggle.setAttribute('aria-label', paused ? '继续轮播' : '暂停轮播');
      schedule();
    }
    toggle.addEventListener('click', function () { setPaused(!paused); });
    reduced.addEventListener('change', function () { setPaused(reduced.matches); });
    block.addEventListener('pointerenter', schedule);
    block.addEventListener('pointerleave', schedule);
    block.addEventListener('focusin', schedule);
    block.addEventListener('focusout', function () { requestAnimationFrame(schedule); });
    document.addEventListener('visibilitychange', schedule);
    track.classList.add('is-ready');
    var heading = block.querySelector('.home-heading');
    if (block.classList.contains('home-comments')) heading.append(controls);
    else block.append(controls);
    setPaused(paused);
    select(0);
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      schedule();
    }).observe(block);
  }

  var notes = document.querySelector('.home-notes');
  if (notes) rotate(notes, 3000);
  var projects = document.querySelector('.home-projects');
  if (projects) {
    projects.querySelectorAll('[data-cover]').forEach(function (slide) {
      var image = element('img', 'home-project__cover');
      image.alt = '';
      if (!blogDataOrigin) image.loading = 'lazy';
      image.addEventListener('error', function () { image.remove(); });
      image.src = slide.dataset.cover;
      slide.prepend(image);
    });
    rotate(projects, 5000);
  }
  var activity = document.querySelector('.home-activity');
  function loadWhenVisible(block, load) {
    if (!block) return;
    // 本机预览打开时就填充数据，线上在读者接近侧栏时再请求。
    if (blogDataOrigin) return load();
    var observer = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      observer.disconnect();
      load();
    }, { rootMargin: '500px' });
    observer.observe(block);
  }
  loadWhenVisible(projects || activity, function () {
    get(blogDataOrigin + '/blog-data/github/github.json').then(renderGithub).catch(function () {
      if (activity) activity.querySelector('.home-activity__caption').textContent = '暂时读不到贡献数据';
    });
  });

  function renderGithub(data) {
    document.querySelectorAll('.home-projects [data-project]').forEach(function (el) {
      var repo = data.projects[el.dataset.project];
      if (repo) el.textContent = '★ ' + repo[0].toLocaleString('zh-CN');
    });
    if (!activity) return;
    var end = Date.parse(data.updated);
    var start = end - 29 * 86400000;
    var days = data.calendar.filter(function (row) {
      var date = Date.parse(row[0]);
      return date >= start && date <= end;
    });
    if (days.length !== 30) throw new Error('GitHub 贡献日历不完整');
    var counts = days.map(function (row) { return row[1]; });
    var total = counts.reduce(function (sum, count) { return sum + count; }, 0);
    var active = counts.filter(Boolean).length;
    var peak = Math.max(...counts);
    var block = activity.querySelector('.home-activity__summary');
    var caption = block.querySelector('.home-activity__caption');
    caption.replaceChildren(
      element('strong', '', total.toLocaleString('zh-CN')), '次贡献',
      element('span', '', '近 30 天 · ' + active + ' 天活跃')
    );
    var trend = block.querySelector('.home-activity__trend');
    var plot = trend.querySelector('.home-activity__plot');
    var marker = plot.querySelector('.home-activity__marker');
    function shortDate(index) {
      return days[index][0].slice(5).replace('-', '/').replace(/^0/, '');
    }
    // 30 天之间有 29 个间隔，横坐标与图中的 290 个单位对应。
    var heights = counts.map(function (n) { return 86 * (1 - n / (peak || 1)); });
    var line = 'M' + heights.map(function (y, i) { return i * 10 + ',' + y; }).join(' L');
    plot.querySelector('.home-activity__line').setAttribute('d', line);
    plot.querySelector('.home-activity__area').setAttribute('d', line + ' V86 H0 Z');
    trend.querySelector('.home-activity__range').append(element('span', '', shortDate(0)), element('span', '', shortDate(29)));
    var selected = -1;
    function mark(index) {
      if (selected === index) return;
      selected = index;
      marker.style.left = index / 29 * 100 + '%';
      marker.style.top = heights[index] + 'px';
      marker.firstElementChild.replaceChildren(shortDate(index) + ' · ', element('b', '', counts[index] + ' 次'));
      var label = marker.firstElementChild;
      var half = label.offsetWidth / 2;
      var center = plot.clientWidth * index / 29;
      label.style.left = Math.max(half - center, Math.min(0, plot.clientWidth - half - center)) + 'px';
    }
    trend.hidden = false;
    var highest = counts.indexOf(peak);
    mark(highest);
    block.setAttribute('aria-label', caption.textContent + '，' + days[0][0] + ' 至 ' + data.updated +
      '，最高单日 ' + peak + ' 次，查看 GitHub 详情');
    plot.addEventListener('pointermove', function (event) {
      if (event.pointerType !== 'mouse') return;
      var bounds = plot.getBoundingClientRect();
      var index = Math.round((event.clientX - bounds.left) / bounds.width * 29);
      mark(Math.max(0, Math.min(29, index)));
    });
    plot.addEventListener('pointerleave', function () { mark(highest); });
  }

  var comments = document.querySelector('.home-comments');
  if (!comments) return;

  function get(url) {
    return fetch(url, { credentials: 'omit', cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    });
  }
  function commentSources() {
    var sources = new Map();
    document.querySelectorAll('.nav-item, .flyout__link').forEach(function (link) {
      if (link.origin !== location.origin || link.hash || link.search) return;
      var label = link.querySelector('.flyout__name') || link;
      sources.set(link.pathname, { title: label.textContent.trim(), type: 'page' });
    });
    return fetch('/archives/', { cache: 'no-cache' }).then(function (response) {
      if (!response.ok) throw new Error(response.status);
      return response.text();
    }).then(function (html) {
      var template = document.createElement('template');
      template.innerHTML = html;
      template.content.querySelectorAll('.archive-item').forEach(function (link) {
        var path = new URL(link.getAttribute('href'), location.href).pathname;
        sources.set(path, { title: link.querySelector('.archive-item__title').textContent, type: 'article' });
      });
    }).catch(function () {
      // 归档暂时不可用时，仍可展示导航中的页面留言。
    }).then(function () { return sources; });
  }
  function commentSlide(item, target) {
    var card = element('div', 'home-slide');
    var reader = element('div', 'home-reader');
    var avatar = element('span', 'home-reader__avatar', Array.from(item.nick || '匿')[0]);
    if (item.avatar && item.avatar.startsWith('https://')) {
      var image = element('img');
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', function () { image.remove(); });
      image.src = item.avatar;
      avatar.append(image);
    }
    var time = element('time', '', new Date(item.time).toLocaleDateString('zh-CN', {
      timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric'
    }));
    time.dateTime = new Date(item.time).toISOString();
    reader.append(avatar, element('span', 'home-reader__name', item.nick || '匿名'), time);
    // 只呈现纯文本，评论内的链接、样式和图片都不带入首页。
    var template = document.createElement('template');
    template.innerHTML = item.comment;
    var text = template.content.textContent.trim();
    if (!text) return;
    var reply = element('a');
    var bubble = element('div', 'home-bubble');
    bubble.append(element('p', '', text));
    reply.append(reader, bubble);
    var source = element('a', 'home-source');
    var icon = comments.querySelector('.home-source-icons').content.querySelector('.' + target.type);
    source.append(icon.cloneNode(true), element('span', '', target.title));
    source.title = (target.type === 'article' ? '文章' : '页面') + ' · ' + target.title;
    source.setAttribute('aria-label', source.title);
    source.href = item.url;
    reply.href = item.url + '#' + item.objectId;
    reply.title = '查看这条评论';
    card.append(reply, source);
    return card;
  }
  function render(results) {
    var sources = results[1];
    var track = comments.querySelector('.home-slides');
    results[0].data.forEach(function (item) {
      if (track.children.length >= 5 || item.status !== 'approved' || !/^\d+$/.test(item.objectId)) return;
      var target = sources.get(item.url);
      if (!target) return;
      var card = commentSlide(item, target);
      if (card) track.append(card);
    });
    if (!track.children.length) return;
    comments.hidden = false;
    rotate(comments, 3000);
  }

  function loadComments() {
    Promise.all([get(comments.dataset.server + '/api/comment?type=recent&count=20'), commentSources()])
      .then(render).catch(function () { comments.hidden = true; });
  }
  loadWhenVisible(notes || comments.parentElement, loadComments);
})();
