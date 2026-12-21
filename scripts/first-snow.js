/* First Snow · 单文件网页飘雪 */
(() => {
  'use strict';

  const tag = document.currentScript;
  const config = { ...tag?.dataset };
  const root = document.documentElement;
  const tau = Math.PI * 2;
  const range = (min, max) => min + Math.random() * (max - min);

  // 以头像正方形为坐标系，让弧形白边落在左上方的发际线上。
  function addHats(selector) {
    const avatars = document.querySelectorAll(selector);
    if (!avatars.length) return () => {};
    const pairs = Array.from(avatars, avatar => {
      const hat = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      hat.setAttribute('viewBox', '0 0 100 100');
      hat.setAttribute('aria-hidden', 'true');
      hat.setAttribute('data-first-snow', 'hat');
      hat.style.cssText = 'position:absolute;pointer-events:none;overflow:visible;max-width:none;' +
        'filter:drop-shadow(0 .4px .5px #0005);z-index:1;left:0;top:0';
      hat.innerHTML = `
        <path fill="#e5332a" d="M54 2 C47 -14 24 -24 4 -14 Q-23 -1 -19 46
          L-9 46 Q-9 26 -2 21 L5 51 Q12 9 54 2Z"/>
        <path fill="none" stroke="white" stroke-width="15" stroke-linecap="round"
          d="M5 51 A58 58 0 0 1 54 2"/>
        <circle cx="-14" cy="54" r="10" fill="white"/>`;
      avatar.after(hat);
      return { avatar, hat };
    });

    // 与头像共用定位父级，滚动、固定导航和粘性侧栏都由浏览器同步。
    function align() {
      for (const { avatar, hat } of pairs) {
        const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = avatar;
        hat.style.display = w && h && getComputedStyle(avatar).visibility === 'visible' ? 'block' : 'none';
        hat.style.width = w + 'px';
        hat.style.height = h + 'px';
        hat.style.transform = `translate(${x}px,${y}px)`;
      }
    }
    const observer = new ResizeObserver(align);
    for (const { avatar } of pairs) {
      observer.observe(avatar);
      observer.observe(avatar.parentElement);
    }
    window.addEventListener('resize', align);
    align();
    return () => {
      window.removeEventListener('resize', align);
      observer.disconnect();
      for (const { hat } of pairs) hat.remove();
    };
  }

  // 单位长度的六枝晶体。绘制时只改变比例和方向，线宽始终为一个 CSS 像素。
  const crystal = new Path2D();
  for (let arm = 0; arm < 6; arm++) {
    const angle = arm * tau / 6;
    const x = Math.cos(angle), y = Math.sin(angle);
    crystal.moveTo(0, 0);
    crystal.lineTo(x, y);
    for (const fork of [angle - 0.9, angle + 0.9]) {
      crystal.moveTo(x * 0.58, y * 0.58);
      crystal.lineTo(x * 0.58 + Math.cos(fork) * 0.36, y * 0.58 + Math.sin(fork) * 0.36);
    }
  }

  function snowfall(enableBurst) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    canvas.dataset.firstSnow = 'snow';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:997';
    document.body.append(canvas);

    let width, height, frame, last;
    const flakes = [], sparks = [];
    function flake(y) {
      return {
        x: range(0, width), y, radius: range(1, 3.4), opacity: range(0.45, 0.95),
        phase: range(0, tau), drift: range(8, 26), speed: range(22, 60)
      };
    }
    function resize() {
      const scale = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight);
      // 手机地址栏伸缩时保留每片雪的位置，避免整屏闪动。
      for (const f of flakes) {
        f.x *= w / width;
        f.y *= h / height;
      }
      width = w;
      height = h;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.lineCap = 'round';
      ctx.fillStyle = ctx.strokeStyle = '#fff';
      const count = Math.max(28, Math.min(90, Math.round(width / 16)));
      while (flakes.length < count) flakes.push(flake(range(0, height)));
      flakes.length = count;
    }

    function draw(x, y, radius, angle, opacity) {
      ctx.globalAlpha = opacity;
      if (radius < 2.1) {
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, tau);
        ctx.fill();
      } else {
        const size = radius * 2.6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(size, size);
        ctx.lineWidth = 1 / size;
        ctx.stroke(crystal);
        ctx.restore();
      }
    }

    function burst(event) {
      // click 不响应拖动或滑屏。键盘激活和脚本触发的点击没有真实的落点。
      if (event.button !== 0 || !event.detail || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
      const start = range(0, tau);
      for (let i = 0; i < 18; i++) {
        const angle = start + tau * i / 18 + range(-0.13, 0.13);
        const speed = range(90, 245);
        sparks.push({
          x: event.clientX, y: event.clientY, angle, speed,
          radius: i % 3 === 0 ? range(2.1, 3.3) : range(1, 2),
          age: 0, lifetime: range(0.65, 1.15)
        });
      }
      if (sparks.length > 144) sparks.splice(0, sparks.length - 144);
    }

    function tick(now) {
      const dt = Math.min(0.05, (now - (last ?? now)) / 1000);
      last = now;
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.phase += 0.9 * dt;
        f.y += f.speed * dt;
        if (f.y > height + 9) {
          flakes[i] = flake(-9);
          continue;
        }
        draw(f.x + Math.sin(f.phase) * f.drift, f.y, f.radius, f.phase * 0.4, f.opacity);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        const t = s.age += dt;
        if (t >= s.lifetime) {
          sparks.splice(i, 1);
          continue;
        }
        // 初速度快速衰减，再随重力落下。按实际时间计算，避免高刷屏上加速。
        const distance = s.speed * (1 - Math.exp(-2.5 * t)) / 2.5;
        draw(s.x + Math.cos(s.angle) * distance, s.y + Math.sin(s.angle) * distance + 62 * t * t,
          s.radius, s.angle + t * 1.8, 1 - (t / s.lifetime) ** 1.5);
      }
      frame = requestAnimationFrame(tick);
    }
    function visibility() {
      cancelAnimationFrame(frame);
      last = undefined;
      if (!document.hidden) frame = requestAnimationFrame(tick);
    }
    resize();
    visibility();
    // 旧版 WebKit 在空白区域轻触时，需要由 body 接收点击才能触发事件。
    if (enableBurst) document.body.addEventListener('click', burst, true);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      cancelAnimationFrame(frame);
      document.body.removeEventListener('click', burst, true);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', visibility);
      canvas.remove();
    };
  }

  let cleanup;
  function destroy() {
    cleanup?.();
    cleanup = undefined;
  }
  function mount(options = {}) {
    destroy();
    const { dark, avatar = '[data-snow-avatar]', burst } = { ...config, ...options };
    const system = matchMedia('(prefers-color-scheme: dark)');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const print = matchMedia('print');
    let removeHats, stopSnow;
    function update() {
      if (document.readyState === 'loading') return;
      const active = !print.matches && (dark ? root.matches(dark) : system.matches);
      if (active && !removeHats && avatar) removeHats = addHats(avatar);
      if (!active) {
        removeHats?.();
        removeHats = undefined;
      }
      if (!active || reduce.matches) {
        stopSnow?.();
        stopSnow = undefined;
      } else if (!stopSnow) {
        stopSnow = snowfall(burst !== 'false' && burst !== false);
      }
    }
    const observer = new MutationObserver(update);
    if (dark) observer.observe(root, { attributes: true });
    else system.addEventListener('change', update);
    reduce.addEventListener('change', update);
    print.addEventListener('change', update);
    document.addEventListener('DOMContentLoaded', update, { once: true });
    cleanup = () => {
      document.removeEventListener('DOMContentLoaded', update);
      observer.disconnect();
      for (const query of [system, reduce, print]) query.removeEventListener('change', update);
      stopSnow?.();
      removeHats?.();
    };
    update();
  }

  window.FirstSnow?.destroy?.();
  window.FirstSnow = { mount, destroy };
  if (!('manual' in config)) mount();
})();
