// 标题和推荐分别循环。文章链接跟随整条推荐切换，避免文案与链接错位。
(() => {
  const hero = document.querySelector('.hero-section')
  if (!hero) return
  const headings = Array.from(hero.querySelectorAll('.hero-title'))
  const titles = headings.map(el => el.textContent.trim()).filter(Boolean)
  const title = headings.shift()
  headings.forEach(el => el.remove())
  if (title) {
    title.hidden = !titles.length
    title.textContent = titles[0] || ''
  }
  const stories = Array.from(hero.querySelectorAll('.hero-story')).filter(el => {
    el.hidden = true
    return el.querySelector('.hero-subtitle').textContent.trim()
  })
  if (stories.length) stories[0].hidden = false
  if (titles.length < 2 && stories.length < 2) return

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const controls = document.createElement('div')
  controls.className = 'hero-controls'
  const nav = document.createElement('div')
  nav.className = 'hero-nav'
  const dots = stories.length > 1 ? stories.map((story, i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.setAttribute('aria-label', '推荐 ' + (i + 1) + ' · ' + story.querySelector('p').textContent)
    button.setAttribute('aria-pressed', String(i === 0))
    button.onclick = () => {
      display(i)
      elapsed = 0
      duration = 7200
    }
    nav.append(button)
    return button
  }) : []
  const play = document.createElement('button')
  play.type = 'button'
  play.className = 'hero-play'
  controls.append(nav, play)
  hero.append(controls)

  let current = 0, headline = 0, elapsed = 0, duration = 3400
  let paused = reduced.matches, visible = false, frame = 0, last = 0
  let typing = null
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh') : null
  const split = text => segmenter ? Array.from(segmenter.segment(text), x => x.segment) : Array.from(text)

  function display(index) {
    if (!dots.length) return
    stories[current].hidden = true
    dots[current].setAttribute('aria-pressed', 'false')
    current = index
    stories[current].hidden = false
    const dot = dots[current]
    dot.setAttribute('aria-pressed', 'true')
    dot.style.setProperty('--progress', 0)
    if (nav.scrollWidth > nav.clientWidth) nav.scrollLeft = dot.offsetLeft - (nav.clientWidth - dot.offsetWidth) / 2
    const text = stories[current].querySelector('p')
    text.getAnimations().forEach(a => a.cancel())
    if (!reduced.matches) {
      text.animate([{opacity: 0, transform: 'translateY(6px)'}, {opacity: 1, transform: 'translateY(0)'}],
        {duration: 560, easing: 'cubic-bezier(.21,.78,.25,1)'})
    }
  }

  function nextTitle() {
    const from = split(titles[headline])
    headline = (headline + 1) % titles.length
    const target = titles[headline]
    const to = split(target)
    title.setAttribute('aria-label', target)
    if (reduced.matches || paused) {
      title.textContent = target
      typing = null
      return
    }
    const erase = from.length * 82
    let at = erase + 190
    const times = to.map((char, i) => {
      const time = at
      at += /[，,]/u.test(char) ? 800 : /[。！？!?]/u.test(to[i + 1] || '') ? 200 : i % 2 ? 160 : 170
      return time
    })
    // 较长的自定义标题也应打完再停留，不被下一次轮换截断。
    duration = Math.max(duration, at + 2300)
    typing = {from, to, times, erase, ms: 0}
  }

  function animateTitle(delta) {
    if (!typing) return
    const {from, to, times, erase} = typing
    const ms = typing.ms += delta
    let text
    if (ms < erase) text = from.slice(0, from.length - Math.floor(ms / 82)).join('')
    else if (ms >= times[times.length - 1]) {
      text = titles[headline]
      typing = null
    } else text = to.slice(0, times.findIndex(at => at > ms)).join('')
    if (text !== title.textContent) title.textContent = text
    title.classList.toggle('is-typing', Boolean(typing))
  }

  function tick(now) {
    const delta = Math.min(90, now - last)
    last = now
    elapsed += delta
    if (elapsed >= duration && !typing) {
      duration = 7200
      elapsed = 0
      if (titles.length > 1) nextTitle()
      if (dots.length) display((current + 1) % stories.length)
    }
    animateTitle(delta)
    if (dots.length) dots[current].style.setProperty('--progress', Math.min(1, elapsed / duration))
    frame = requestAnimationFrame(tick)
  }

  // 读者准备打开文章时，保留当前链接直到指针或键盘焦点离开。
  let hovering = false, focused = false
  function sync() {
    const running = !paused && visible && !document.hidden && !hovering && !focused
    play.setAttribute('aria-label', paused ? '播放首页轮换' : '暂停首页轮换')
    play.classList.toggle('is-paused', paused)
    if (title) title.classList.toggle('has-caret', running && titles.length > 1 && !reduced.matches)
    if (running && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(tick)
    } else if (!running && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }
  play.onclick = () => { paused = !paused; sync() }
  hero.querySelectorAll('.hero-cta').forEach(link => {
    link.onpointerenter = () => { hovering = true; sync() }
    link.onpointerleave = () => { hovering = false; sync() }
    link.onfocus = () => { focused = true; sync() }
    link.onblur = () => { focused = false; sync() }
  })
  reduced.addEventListener('change', () => {
    paused = reduced.matches
    if (typing) {
      title.textContent = titles[headline]
      title.classList.remove('is-typing')
      typing = null
    }
    sync()
  })
  document.addEventListener('visibilitychange', sync)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }).observe(hero)
  sync()
})()
