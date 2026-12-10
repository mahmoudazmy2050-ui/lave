/* =========================================================
   LAVÉ — interactions
   1. smooth scroll + scroll progress
   2. the cycle dial (drag / wheel / keys / labels)
   3. hero scroll morph into the brand screen
   4. reveals, service thumbnails, steps line
   5. bag drawer + booking form
   ========================================================= */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasGSAP = typeof window.gsap !== 'undefined';
  if (hasGSAP && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);

  var head = document.getElementById('head');
  var hero = document.getElementById('hero');
  var heroBrand = document.getElementById('heroBrand');
  var dial = document.getElementById('dial');
  var knob = document.getElementById('knob');
  var arcDot = document.getElementById('arcDot');
  var railDot = document.getElementById('railDot');
  var curvePath = document.getElementById('curvePath');
  var curveDot = document.getElementById('curveDot');
  var cardTitle = document.getElementById('cardTitle');
  var cardMeta = document.getElementById('cardMeta');
  var cardBar = document.getElementById('cardBar');
  var dialHint = document.getElementById('dialHint');
  var headlines = document.querySelectorAll('.headline');
  var sublines = document.querySelectorAll('.subline');
  var ticksGroup = document.getElementById('ticks');

  /* ---------------- 1. smooth scroll ---------------- */
  var lenis = null;
  if (!reduce && typeof window.Lenis !== 'undefined') {
    lenis = new Lenis({ duration: 1.05, smoothWheel: true, wheelMultiplier: 1, touchMultiplier: 1.4 });
    if (hasGSAP) {
      lenis.on('scroll', function () { ScrollTrigger.update(); });
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    } else {
      var raf = function (time) { lenis.raf(time); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }

  function scrollToTarget(target) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.scrollY - (parseInt(getComputedStyle(document.documentElement).getPropertyValue('--head-h'), 10) || 84);
    if (lenis) lenis.scrollTo(top, { duration: 1.2 });
    else window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
  }

  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href');
      if (id.length < 2) return;
      var el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      closeMenu();
      closeBag();
      scrollToTarget(el);
    });
  });

  /* scroll rail + header state */
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (railDot) railDot.style.left = (p * 100) + '%';
    if (head) head.classList.toggle('is-solid', window.scrollY > window.innerHeight * 0.72);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------------- 2. the cycle dial ---------------- */
  var T = 0;                       // 0 = delicate/wash side, 1 = fresh
  var SPREAD = 58;                 // degrees each side of centre
  var R = 96;                      // arc radius in the 260x260 svg box
  var CX = 130, CY = 130;
  var arcLen = curvePath ? curvePath.getTotalLength() : 0;

  var STOPS = [
    [242, 237, 226],   // cream
    [221, 232, 230],   // soft blue
    [217, 228, 207]    // sage
  ];
  var LANG = (document.documentElement.lang || 'en').slice(0,2);
  var COPY_EN = [
    {title:'Pure water<br>wash', meta:'Wash &middot; 30&deg;C', bar:18},
    {title:'Pure water<br>rinse', meta:'Rinse &middot; low heat', bar:56},
    {title:'Freshness<br>finished', meta:'Fresh &middot; ready', bar:100}
  ];
  var COPY_AR = [
    {title:'غسيل بماء<br>نقي', meta:'غسيل &middot; 30&deg;م', bar:18},
    {title:'شطف بماء<br>نقي', meta:'شطف &middot; حرارة منخفضة', bar:56},
    {title:'انتعاش<br>كامل', meta:'جاهز &middot; منتعش', bar:100}
  ];
  var COPY = LANG === 'ar' ? COPY_AR : COPY_EN;
  var DETENTS = [0, 0.25, 0.5, 0.75, 1];

  /* tick marks along the arc */
  if (ticksGroup) {
    DETENTS.forEach(function (d) {
      var a = (-SPREAD + d * SPREAD * 2) * Math.PI / 180;
      var x1 = CX + Math.sin(a) * (R - 7), y1 = CY - Math.cos(a) * (R - 7);
      var x2 = CX + Math.sin(a) * R, y2 = CY - Math.cos(a) * R;
      var ln = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      ln.setAttribute('x1', x1.toFixed(1)); ln.setAttribute('y1', y1.toFixed(1));
      ln.setAttribute('x2', x2.toFixed(1)); ln.setAttribute('y2', y2.toFixed(1));
      ticksGroup.appendChild(ln);
    });
  }

  function mix(a, b, f) {
    return [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f)];
  }
  function bgAt(t) {
    var c = t < 0.5 ? mix(STOPS[0], STOPS[1], t / 0.5) : mix(STOPS[1], STOPS[2], (t - 0.5) / 0.5);
    return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
  }
  function stateOf(t) { return t < 0.34 ? 0 : (t < 0.67 ? 1 : 2); }
  function isProgram(t) { return t >= 0.12; }   /* anything past the Delicate detent runs */

  var lastState = -1;
  function render(t) {
    T = Math.min(1, Math.max(0, t));
    var deg = -SPREAD + T * SPREAD * 2;

    if (knob) knob.style.transform = 'rotate(' + deg.toFixed(2) + 'deg)';
    if (arcDot) {
      var a = deg * Math.PI / 180;
      arcDot.setAttribute('cx', (CX + Math.sin(a) * R).toFixed(2));
      arcDot.setAttribute('cy', (CY - Math.cos(a) * R).toFixed(2));
    }
    if (hero) hero.style.setProperty('--bg', bgAt(T));
    if (head) head.style.setProperty('--headbg', bgAt(T));
    if (dial) {
      dial.setAttribute('aria-valuenow', Math.round(T * 100));
      dial.setAttribute('aria-valuetext', [LANG === 'ar' ? ['غسيل حساس','غسيل','شطف','تجفيف بحرارة منخفضة','انتعاش'] : ['Delicate wash', 'Wash', 'Rinse', 'Low heat dry', 'Fresh']][Math.round(T * 4)]);
    }

    /* the cycle curve draws itself with the dial */
    if (curvePath) {
      curvePath.style.strokeDasharray = arcLen;
      curvePath.style.strokeDashoffset = arcLen * (1 - (0.34 + 0.66 * T));
      if (curveDot) {
        var pt = curvePath.getPointAtLength(arcLen * (0.34 + 0.66 * T));
        curveDot.setAttribute('cx', pt.x.toFixed(1));
        curveDot.setAttribute('cy', pt.y.toFixed(1));
      }
    }

    var s = stateOf(T);
    if (s !== lastState) {
      lastState = s;
      if (hero) hero.setAttribute('data-state', String(s));
      headlines.forEach(function (h, i) { h.classList.toggle('is-on', i === s); });
      sublines.forEach(function (p, i) { p.classList.toggle('is-on', i === s); });
      if (cardTitle) cardTitle.innerHTML = COPY[s].title;
      if (cardMeta) cardMeta.innerHTML = COPY[s].meta;
    }
    if (cardBar && !wash.on && !wash.done) cardBar.style.width = COPY[s].bar + '%';

    /* a program on the dial runs the wash: laundry in, door shut, drum turning, timer counting */
    if (isProgram(T) && !wash.on && !wash.done) startWash();
    else if (!isProgram(T) && (wash.on || wash.done)) stopWash();
  }

  /* ---------------- 2b. the wash itself ---------------- */
  var stageEl = document.getElementById('stage');
  var drumEl = document.getElementById('drum');
  var drumImgEl = drumEl ? drumEl.querySelector('img') : null;
  var tubEl = document.querySelector('.hero-stage .tub');
  var loadEl = document.getElementById('load');
  var cardPhaseEl = document.getElementById('cardPhase');
  var cardTimeEl = document.getElementById('cardTime');

  var PHASE_WORD = LANG === 'ar' ? ['غسيل', 'شطف', 'عصر', 'جاهز'] : ['Wash', 'Rinse', 'Spin', 'Ready'];
  var IDLE_WORD = LANG === 'ar' ? 'في الانتظار' : 'Standby';
  var CYCLE_MS = 22000;            /* how long the demo cycle takes */
  var CYCLE_MIN = 30;              /* what the timer counts down from */
  var SPIN = [1.5, 1.05, 0.55];    /* seconds per drum turn, per phase */

  var wash = { on: false, done: false, t0: 0, raf: 0, phase: -1 };

  function clockText(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function setPhase(p) {
    if (wash.phase === p) return;
    wash.phase = p;
    if (cardPhaseEl) cardPhaseEl.textContent = PHASE_WORD[p];
    if (drumEl && p < 3) drumEl.style.setProperty('--spin', SPIN[p] + 's');
  }

  function drumLoaded() {
    if (!drumEl) return;
    drumEl.classList.add('is-loaded', 'is-running', 'is-closing');
    setTimeout(function () { drumEl.classList.remove('is-closing'); }, 700);
  }

  function flyClothes() {
    if (!loadEl || !drumImgEl || !tubEl || !stageEl || !hasGSAP || reduce) { drumLoaded(); return; }
    var st = stageEl.getBoundingClientRect();
    var tb = tubEl.getBoundingClientRect();
    var dh = drumImgEl.getBoundingClientRect();
    var size = Math.min(tb.width, tb.height) * 0.62;
    var sx = tb.left + tb.width / 2;
    var sy = tb.top + tb.height * 0.44;
    loadEl.style.width = size + 'px';
    loadEl.style.height = size + 'px';
    loadEl.style.left = (sx - st.left - size / 2) + 'px';
    loadEl.style.top = (sy - st.top - size / 2) + 'px';
    var dx = (dh.left + dh.width / 2) - sx;
    var dy = (dh.top + dh.height / 2) - sy;
    var sc = Math.max(0.26, (dh.width * 0.84) / size);
    gsap.killTweensOf(loadEl);
    gsap.set(loadEl, { x: 0, y: 0, scale: 1, rotate: -5, opacity: 1 });
    gsap.to(loadEl, {
      keyframes: [
        { x: dx * 0.45, y: Math.min(-34, dy * 0.4), scale: 0.84, rotate: 10, duration: 0.28, ease: 'power1.out' },
        { x: dx, y: dy, scale: sc, rotate: 0, duration: 0.3, ease: 'power2.in' }
      ],
      onComplete: function () {
        gsap.to(loadEl, { opacity: 0, duration: 0.12 });
        drumLoaded();
      }
    });
  }

  var revealDone = false;

  /* on phones the machine sits below the dial: bring the dial, card and machine into view */
  function revealStage() {
    if (window.innerWidth >= 1024) return;
    var anchor = dial || drumEl;
    if (!anchor) return;
    var headH = head ? head.getBoundingClientRect().height : 70;
    var top = anchor.getBoundingClientRect().top;
    var want = Math.round(window.scrollY + top - headH - 14);
    var max = Math.max(0, Math.round(document.documentElement.scrollHeight - window.innerHeight));
    var target = Math.max(0, Math.min(want, max));
    if (Math.abs(target - window.scrollY) < 10) return;
    if (lenis) {
      lenis.resize();
      lenis.scrollTo(target, { duration: 1.0 });
    } else {
      window.scrollTo({ top: target, behavior: reduce ? 'auto' : 'smooth' });
    }
    /* if the smooth scroller stalls, put it there directly */
    setTimeout(function () {
      if (Math.abs(window.scrollY - target) < 40) return;
      if (lenis) lenis.stop();
      window.scrollTo({ top: target, behavior: 'auto' });
      if (lenis) setTimeout(function () { lenis.start(); }, 900);
    }, 1300);
  }

  function startWash() {
    if (wash.on) return;
    wash.on = true; wash.done = false; wash.phase = -1;
    wash.t0 = performance.now();
    if (hero) hero.classList.add('is-washing');
    if (cardBar) cardBar.style.transition = 'none';
    setPhase(0);
    flyClothes();
    wash.raf = requestAnimationFrame(tickWash);
  }

  function stopWash() {
    wash.on = false; wash.done = false; wash.phase = -1;
    revealDone = false;
    cancelAnimationFrame(wash.raf);
    if (hero) hero.classList.remove('is-washing', 'is-spinning');
    if (drumEl) drumEl.classList.remove('is-running', 'is-loaded', 'is-closing');
    if (loadEl && hasGSAP) gsap.set(loadEl, { opacity: 0 });
    if (cardBar) { cardBar.style.transition = ''; cardBar.style.width = COPY[stateOf(T)].bar + '%'; }
    if (cardPhaseEl) cardPhaseEl.textContent = IDLE_WORD;
    if (cardTimeEl) cardTimeEl.textContent = '--:--';
  }

  function tickWash() {
    if (!wash.on) return;
    var p = Math.min(1, (performance.now() - wash.t0) / CYCLE_MS);
    if (cardBar) cardBar.style.width = (p * 100).toFixed(2) + '%';
    if (cardTimeEl) cardTimeEl.textContent = clockText((1 - p) * CYCLE_MIN * 60);
    if (!revealDone && p > 0.04) {
      revealDone = true;
      if (!dragging) revealStage();
    }
    setPhase(p < 0.45 ? 0 : (p < 0.78 ? 1 : 2));
    if (p >= 1) {
      wash.on = false; wash.done = true;
      if (drumEl) drumEl.classList.remove('is-running');
      setPhase(3);
      if (cardTimeEl) cardTimeEl.textContent = '00:00';
      if (cardBar) cardBar.style.width = '100%';
      return;
    }
    wash.raf = requestAnimationFrame(tickWash);
  }

  render(0);

  /* interactions */
  var dragging = false, startAngle = 0, startT = 0, hintGone = false;

  function angleAt(e) {
    var r = dial.getBoundingClientRect();
    var dx = e.clientX - (r.left + r.width / 2);
    var dy = e.clientY - (r.top + r.height / 2);
    return Math.atan2(dx, -dy) * 180 / Math.PI;
  }
  function hideHint() {
    if (hintGone || !dialHint) return;
    hintGone = true;
    dialHint.style.opacity = '0';
  }
  function snap() {
    var best = DETENTS[0], dist = 1;
    DETENTS.forEach(function (d) {
      var dd = Math.abs(d - T);
      if (dd < dist) { dist = dd; best = d; }
    });
    if (dist < 0.055) animateTo(best);
  }
  function animateTo(v) {
    if (hasGSAP && !reduce) {
      gsap.to({ v: T }, { v: v, duration: 0.6, ease: 'power3.out', onUpdate: function () { render(this.targets()[0].v); } });
    } else {
      render(v);
    }
  }

  if (dial) {
    dial.addEventListener('pointerdown', function (e) {
      dragging = true;
      if (e.cancelable) e.preventDefault();
      startAngle = angleAt(e);
      startT = T;
      dial.classList.add('is-dragging');
      dial.setPointerCapture && dial.setPointerCapture(e.pointerId);
      hideHint();
    });
    dial.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var d = angleAt(e) - startAngle;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      render(startT + d / (SPREAD * 2));
    });
    function endDrag() {
      if (!dragging) return;
      dragging = false;
      dial.classList.remove('is-dragging');
      if (wash.on && !revealDone) { revealDone = true; revealStage(); }
      snap();
    }
    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);
    dial.addEventListener('pointerleave', function () { if (dragging) endDrag(); });

    dial.addEventListener('wheel', function (e) {
      e.preventDefault();
      hideHint();
      render(T - e.deltaY * 0.0009);
    }, { passive: false });

    dial.addEventListener('keydown', function (e) {
      var step = 0.25;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); hideHint(); animateTo(Math.min(1, Math.round((T + step) * 4) / 4)); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); hideHint(); animateTo(Math.max(0, Math.round((T - step) * 4) / 4)); }
      if (e.key === 'Home') { e.preventDefault(); animateTo(0); }
      if (e.key === 'End') { e.preventDefault(); animateTo(1); }
    });

    document.querySelectorAll('.dial-label').forEach(function (lab) {
      lab.style.pointerEvents = 'auto';
      lab.style.cursor = 'pointer';
      lab.addEventListener('click', function () {
        hideHint();
        if (lab.classList.contains('l-delicate')) animateTo(0);
        if (lab.classList.contains('l-wash')) animateTo(0.25);
        if (lab.classList.contains('l-fresh')) animateTo(1);
      });
    });
  }

  /* ---------------- 3. hero scroll morph ---------------- */
  function setupMorph() {
    if (!hasGSAP || reduce) {
      if (heroBrand) { heroBrand.style.opacity = '1'; heroBrand.classList.add('is-live'); }
      return;
    }
    var mm = gsap.matchMedia();
    mm.add('(min-width: 1024px)', function () {
      var tl = gsap.timeline({
        scrollTrigger: {
          trigger: hero,
          start: 'top top',
          end: '+=125%',
          pin: true,
          scrub: 0.2,
          anticipatePin: 1,
          onUpdate: function (self) {
            if (heroBrand) heroBrand.classList.toggle('is-live', self.progress > 0.5);
          }
        }
      });

      tl.to('.hero-copy', { opacity: 0, y: -46, ease: 'power2.out', duration: 0.34 }, 0)
        .to(['.tub', '.stack', '.float'], { opacity: 0, duration: 0.28 }, 0)
        .to(['.machine', '.drum'], { scale: 0.8, xPercent: 8, yPercent: -1, duration: 0.62, ease: 'power2.inOut' }, 0)
        .fromTo('.m-box', { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: 0.5, ease: 'power2.out' }, 0.26)
        .fromTo('.m-linens', { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.45 }, 0.32)
        .fromTo('.m-towels', { opacity: 0, y: 34 }, { opacity: 1, y: 0, duration: 0.45 }, 0.38)
        .fromTo('.m-detergent', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.4 }, 0.44)
        .fromTo('.m-slippers', { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.4 }, 0.5)
        .to('.hero-brand', { opacity: 1, duration: 0.36, ease: 'power2.out' }, 0.34)
        .fromTo('.brand-word', { y: 34, scale: 0.97 }, { y: 0, scale: 1, duration: 0.5, ease: 'power2.out' }, 0.34)
        .fromTo(['.btn-pickup', '.brand-tag'], { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.42, stagger: 0.06 }, 0.46);

      return function () { tl.scrollTrigger && tl.scrollTrigger.kill(); tl.kill(); };
    });
  }
  setupMorph();

  /* ---------------- 4. reveals + extras ---------------- */
  if (hasGSAP) {
    var reveals = gsap.utils.toArray('[data-reveal]');
    if (reduce) {
      gsap.set(reveals, { opacity: 1, y: 0 });
    } else {
      ScrollTrigger.batch('[data-reveal]', {
        start: 'top 88%',
        once: true,
        onEnter: function (els) {
          gsap.to(els, { opacity: 1, y: 0, duration: 0.95, stagger: 0.08, ease: 'power3.out', overwrite: true });
        }
      });
    }

    /* steps line draws as you arrive */
    var stepsFill = document.getElementById('stepsFill');
    if (stepsFill && !reduce) {
      gsap.to(stepsFill, {
        width: '100%', ease: 'none',
        scrollTrigger: { trigger: '.steps', start: 'top 78%', end: 'bottom 62%', scrub: true }
      });
    }

    /* soft parallax on the about figure */
    if (!reduce && window.matchMedia('(min-width: 1024px)').matches) {
      gsap.fromTo('.about-figure img', { yPercent: -3 }, {
        yPercent: 3, ease: 'none',
        scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true }
      });
    }
  }

  /* service rows: image follows the cursor */
  var svcThumb = document.getElementById('svcThumb');
  if (svcThumb && window.matchMedia('(hover:hover) and (min-width: 1024px)').matches) {
    var thumbImg = svcThumb.querySelector('img');
    var qx = hasGSAP ? gsap.quickTo(svcThumb, 'x', { duration: 0.5, ease: 'power3' }) : null;
    var qy = hasGSAP ? gsap.quickTo(svcThumb, 'y', { duration: 0.5, ease: 'power3' }) : null;
    if (hasGSAP) gsap.set(svcThumb, { xPercent: -50, yPercent: -50 });
    document.querySelectorAll('.svc-row').forEach(function (row) {
      row.addEventListener('mouseenter', function () {
        thumbImg.src = (window.laveAsset ? window.laveAsset(row.getAttribute('data-img')) : row.getAttribute('data-img'));
        svcThumb.classList.add('is-on');
      });
      row.addEventListener('mouseleave', function () { svcThumb.classList.remove('is-on'); });
    });
    window.addEventListener('mousemove', function (e) {
      if (!qx) return;
      qx(e.clientX); qy(e.clientY);
    });
  }

  /* ---------------- 5. menu, bag, booking ---------------- */
  var burger = document.getElementById('burger');
  var menu = document.getElementById('menu');
  function closeMenu() {
    if (!menu || menu.hidden) return;
    menu.hidden = true;
    burger.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
  }
  if (burger && menu) {
    burger.addEventListener('click', function () {
      var open = menu.hidden;
      menu.hidden = !open;
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('is-locked', open);
      if (open) closeBag();
    });
  }

  var bagEl = document.getElementById('bag');
  var scrim = document.getElementById('scrim');
  var bagBtn = document.getElementById('bagBtn');
  var bagClose = document.getElementById('bagClose');
  var bagItemsEl = document.getElementById('bagItems');
  var bagEmptyEl = document.getElementById('bagEmpty');
  var bagCountEl = document.getElementById('bagCount');
  var bagTotalEl = document.getElementById('bagTotal');
  var bag = [];

  function money(n) { return '$' + n.toFixed(2); }

  function renderBag() {
    if (!bagItemsEl) return;
    bagItemsEl.innerHTML = '';
    bag.forEach(function (item, i) {
      var row = document.createElement('div');
      row.className = 'bag-item';
      var left = document.createElement('div');
      left.innerHTML = '<p>' + item.name + '</p><span class="mono">' + money(item.price) + ' / ' + item.unit + '</span>';
      var rm = document.createElement('button');
      rm.type = 'button';
      rm.textContent = 'Remove';
      rm.addEventListener('click', function () { bag.splice(i, 1); renderBag(); });
      row.appendChild(left); row.appendChild(rm);
      bagItemsEl.appendChild(row);
    });
    var total = bag.reduce(function (s, it) { return s + it.price; }, 0);
    if (bagTotalEl) bagTotalEl.textContent = money(total);
    if (bagEmptyEl) bagEmptyEl.hidden = bag.length > 0;
    if (bagCountEl) {
      bagCountEl.hidden = bag.length === 0;
      bagCountEl.textContent = String(bag.length);
    }
  }

  function openBag() {
    if (!bagEl) return;
    closeMenu();
    bagEl.classList.add('is-open');
    bagEl.setAttribute('aria-hidden', 'false');
    if (scrim) scrim.hidden = false;
    document.body.classList.add('is-locked');
    if (bagBtn) bagBtn.setAttribute('aria-expanded', 'true');
  }
  function closeBag() {
    if (!bagEl || !bagEl.classList.contains('is-open')) return;
    bagEl.classList.remove('is-open');
    bagEl.setAttribute('aria-hidden', 'true');
    if (scrim) scrim.hidden = true;
    document.body.classList.remove('is-locked');
    if (bagBtn) bagBtn.setAttribute('aria-expanded', 'false');
  }
  if (bagBtn) bagBtn.addEventListener('click', openBag);
  if (bagClose) bagClose.addEventListener('click', closeBag);
  if (scrim) scrim.addEventListener('click', closeBag);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeBag(); closeMenu(); } });

  document.querySelectorAll('.add-to-bag').forEach(function (btn) {
    btn.addEventListener('click', function () {
      bag.push({
        name: btn.getAttribute('data-item'),
        price: parseFloat(btn.getAttribute('data-price')),
        unit: btn.getAttribute('data-unit')
      });
      renderBag();
      openBag();
    });
  });

  var accountBtn = document.getElementById('accountBtn');
  if (accountBtn) {
    accountBtn.addEventListener('click', function () {
      scrollToTarget('#booking');
      setTimeout(function () {
        var n = document.getElementById('f-name');
        if (n) n.focus({ preventScroll: true });
      }, 900);
    });
  }

  /* booking form */
  var form = document.getElementById('bookingForm');
  if (form) {
    var done = document.getElementById('formDone');
    var doneLine = document.getElementById('doneLine');
    var doneMeta = document.getElementById('doneMeta');
    var again = document.getElementById('doneAgain');

    function setErr(name, msg) {
      var field = form.querySelector('[name="' + name + '"]');
      var err = form.querySelector('[data-err="' + name + '"]');
      if (field && field.parentElement) field.parentElement.classList.toggle('has-err', !!msg);
      if (err) err.textContent = msg || '';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var data = new FormData(form);
      var name = (data.get('name') || '').toString().trim();
      var phone = (data.get('phone') || '').toString().trim();
      var address = (data.get('address') || '').toString().trim();
      var service = (data.get('service') || '').toString();
      var win = (data.get('window') || '').toString();
      var ok = true;

      if (name.length < 2) { setErr('name', 'Tell us who to ask for'); ok = false; } else setErr('name', '');
      if (phone.replace(/[^0-9]/g, '').length < 6) { setErr('phone', 'A number we can reach you on'); ok = false; } else setErr('phone', '');
      if (address.length < 4) { setErr('address', 'Where should we collect'); ok = false; } else setErr('address', '');
      if (!service) { setErr('service', 'Choose a service'); ok = false; } else setErr('service', '');
      if (!win) { setErr('window', 'Choose a pickup window'); ok = false; } else setErr('window', '');
      if (!ok) return;

      if (doneLine) doneLine.textContent = 'Thank you, ' + name.split(' ')[0] + '.';
      if (doneMeta) doneMeta.textContent = service + ' · ' + win + ' · ' + address + ' · ' + phone;
      if (done) done.hidden = false;
      if (hasGSAP && !reduce) gsap.fromTo(done, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power2.out' });
    });

    if (again) {
      again.addEventListener('click', function () {
        form.reset();
        ['name', 'phone', 'address', 'service', 'window'].forEach(function (n) { setErr(n, ''); });
        if (done) done.hidden = true;
      });
    }
  }

  /* keep ScrollTrigger honest once fonts and images settle */
  if (hasGSAP) {
    window.addEventListener('load', function () { ScrollTrigger.refresh(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  }
})();
