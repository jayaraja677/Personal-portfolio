/**
 * 3D Web Animations & Micro-Interactions Engine
 * Pure Vanilla JavaScript — zero external libraries.
 */

(function (global) {
  'use strict';

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function prefersReducedMotion() {
    return reducedMotionQuery.matches;
  }

  /* ------------------------------------------------------------------------
     1. Animated Preloader
     ------------------------------------------------------------------------ */
  function initPreloader() {
    const preloader = document.getElementById('preloader');
    const bar = document.getElementById('preloader-bar');
    const pct = document.getElementById('preloader-percent');

    if (!preloader) return;

    if (prefersReducedMotion()) {
      preloader.classList.add('is-done');
      document.body.classList.remove('is-loading');
      return;
    }

    let progress = 0;
    const interval = setInterval(function () {
      progress += Math.floor(Math.random() * 14) + 8;
      if (progress >= 100) {
        progress = 100;
        clearInterval(interval);
        if (bar) bar.style.width = '100%';
        if (pct) pct.textContent = '100';
        setTimeout(function () {
          preloader.classList.add('is-done');
          document.body.classList.remove('is-loading');
        }, 260);
      } else {
        if (bar) bar.style.width = progress + '%';
        if (pct) pct.textContent = String(progress).padStart(2, '0');
      }
    }, 55);
  }

  /* ------------------------------------------------------------------------
     2. Custom Desktop Cursor
     ------------------------------------------------------------------------ */
  function initCustomCursor() {
    const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    if (isTouch || prefersReducedMotion()) return;

    const dot = document.getElementById('cursor-dot');
    const ring = document.getElementById('cursor-ring');
    if (!dot || !ring) return;

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let activated = false;

    window.addEventListener('mousemove', function (e) {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.left = mouseX + 'px';
      dot.style.top = mouseY + 'px';
      if (!activated) {
        activated = true;
        document.body.classList.add('has-custom-cursor');
      }
    }, { passive: true });

    document.addEventListener('mouseleave', function () {
      document.body.classList.remove('has-custom-cursor');
      activated = false;
    });

    document.addEventListener('mouseover', function (e) {
      const viewTarget = e.target.closest('[data-cursor="view"]');
      const hoverTarget = e.target.closest('a, button, input, textarea, select, [data-magnetic]');

      if (viewTarget) {
        ring.classList.add('is-view');
        ring.classList.remove('is-hover');
        ring.textContent = 'VIEW';
        dot.classList.add('is-hidden');
      } else if (hoverTarget) {
        ring.classList.add('is-hover');
        ring.classList.remove('is-view');
        ring.textContent = '';
        dot.classList.remove('is-hidden');
      } else {
        ring.classList.remove('is-hover', 'is-view');
        ring.textContent = '';
        dot.classList.remove('is-hidden');
      }
    });

    function animate() {
      ringX += (mouseX - ringX) * 0.16;
      ringY += (mouseY - ringY) * 0.16;
      ring.style.left = ringX + 'px';
      ring.style.top = ringY + 'px';
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
  }

  /* ------------------------------------------------------------------------
     3. Pure-JS 3D Interactive Canvas Scene (Hero)
     Renders rotating 3D icosahedron lattice + depth particles + perspective grid
     ------------------------------------------------------------------------ */
  function initHero3D() {
    const canvas = document.getElementById('hero-3d-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    // Build Icosahedron vertices & edges
    const phi = (1 + Math.sqrt(5)) / 2;
    const rawVerts = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
    ].map(function (v) {
      const len = Math.hypot(v[0], v[1], v[2]);
      return { x: v[0] / len, y: v[1] / len, z: v[2] / len };
    });

    const edges = [];
    for (let i = 0; i < rawVerts.length; i++) {
      for (let j = i + 1; j < rawVerts.length; j++) {
        const d = Math.hypot(
          rawVerts[i].x - rawVerts[j].x,
          rawVerts[i].y - rawVerts[j].y,
          rawVerts[i].z - rawVerts[j].z
        );
        if (d < 1.15) edges.push([i, j]);
      }
    }

    // 3D Floating Data Particles
    const particleCount = 64;
    const particles = [];
    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: (Math.random() - 0.5) * 2.8,
        y: (Math.random() - 0.5) * 1.9,
        z: (Math.random() - 0.5) * 2.2,
        size: Math.random() * 1.8 + 0.8,
        crimson: Math.random() > 0.72,
        speed: (Math.random() * 0.4 + 0.2) * (Math.random() > 0.5 ? 1 : -1)
      });
    }

    let targetMX = 0;
    let targetMY = 0;
    let curMX = 0;
    let curMY = 0;

    window.addEventListener('mousemove', function (e) {
      targetMX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetMY = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    let angleY = 0;
    let angleX = 0.25;

    function rotatePoint(p, rx, ry) {
      // Rotate Y
      const cosY = Math.cos(ry);
      const sinY = Math.sin(ry);
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.z * cosY + p.x * sinY;
      // Rotate X
      const cosX = Math.cos(rx);
      const sinX = Math.sin(rx);
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = z1 * cosX + p.y * sinX;
      return { x: x1, y: y2, z: z2 };
    }

    function renderFrame() {
      ctx.clearRect(0, 0, width, height);

      const scrollOffset = window.scrollY || 0;
      if (scrollOffset > height * 1.15) {
        if (!prefersReducedMotion()) requestAnimationFrame(renderFrame);
        return;
      }

      curMX += (targetMX - curMX) * 0.045;
      curMY += (targetMY - curMY) * 0.045;

      if (!prefersReducedMotion()) {
        angleY += 0.0032;
        angleX += 0.0011;
      }

      const rx = angleX + curMY * 0.35;
      const ry = angleY + curMX * 0.45;

      const centerX = width > 920 ? width * 0.72 : width * 0.5;
      const centerY = height * 0.48 - scrollOffset * 0.14;
      const scale = Math.min(width, height) * 0.22;
      const fov = 3.2;

      // Subtle 3D perspective horizon grid at bottom
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.lineWidth = 1;
      const horizonY = height * 0.66 - scrollOffset * 0.08;
      const vanishX = width * 0.5 + curMX * 36;
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(vanishX + i * 28, horizonY);
        ctx.lineTo(vanishX + i * 190, height + 60);
        ctx.stroke();
      }
      for (let r = 1; r <= 6; r++) {
        const t = Math.pow(r / 6, 1.8);
        const y = horizonY + t * (height - horizonY + 30);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Project particles
      particles.forEach(function (pt) {
        if (!prefersReducedMotion()) {
          pt.y += pt.speed * 0.0007;
          if (pt.y > 1) pt.y = -1;
          if (pt.y < -1) pt.y = 1;
        }
        const rp = rotatePoint(pt, curMY * 0.18, curMX * 0.22 + angleY * 0.25);
        const depth = fov / (fov + rp.z + 1.8);
        const sx = width * 0.5 + rp.x * width * 0.44 * depth;
        const sy = height * 0.5 + rp.y * height * 0.42 * depth - scrollOffset * 0.1;
        const alpha = Math.max(0.08, Math.min(0.75, depth * 0.6));

        ctx.beginPath();
        ctx.arc(sx, sy, pt.size * depth, 0, Math.PI * 2);
        ctx.fillStyle = pt.crimson
          ? 'rgba(224, 62, 82, ' + alpha.toFixed(2) + ')'
          : 'rgba(212, 216, 226, ' + (alpha * 0.65).toFixed(2) + ')';
        ctx.fill();
      });

      // Project & draw 3D polyhedron wireframe
      const projected = rawVerts.map(function (v) {
        const rp = rotatePoint(v, rx, ry);
        const persp = fov / (fov + rp.z);
        return {
          x: centerX + rp.x * scale * persp,
          y: centerY + rp.y * scale * persp,
          z: rp.z,
          persp: persp
        };
      });

      edges.forEach(function (edge, idx) {
        const a = projected[edge[0]];
        const b = projected[edge[1]];
        const avgZ = (a.z + b.z) * 0.5;
        const alpha = Math.max(0.06, Math.min(0.42, 0.26 - avgZ * 0.16));

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = idx % 5 === 0
          ? 'rgba(224, 62, 82, ' + (alpha * 1.35).toFixed(2) + ')'
          : 'rgba(212, 216, 226, ' + alpha.toFixed(2) + ')';
        ctx.lineWidth = idx % 5 === 0 ? 1.25 : 0.9;
        ctx.stroke();
      });

      // Draw vertex nodes
      projected.forEach(function (p, i) {
        const alpha = Math.max(0.15, Math.min(0.85, 0.55 - p.z * 0.3));
        ctx.beginPath();
        ctx.arc(p.x, p.y, i % 3 === 0 ? 2.6 * p.persp : 1.7 * p.persp, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0
          ? 'rgba(224, 62, 82, ' + alpha.toFixed(2) + ')'
          : 'rgba(243, 244, 246, ' + alpha.toFixed(2) + ')';
        ctx.fill();
      });

      if (!prefersReducedMotion()) {
        requestAnimationFrame(renderFrame);
      }
    }

    renderFrame();
  }

  /* ------------------------------------------------------------------------
     4. Reusable 3D Tilt & Specular Spotlight
     ------------------------------------------------------------------------ */
  function attachTilt3D(selector) {
    if (prefersReducedMotion()) return;
    const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    if (isTouch) return;

    const elements = document.querySelectorAll(selector);
    elements.forEach(function (el) {
      if (el.dataset.tiltBound === 'true') return;
      el.dataset.tiltBound = 'true';

      const maxTilt = parseFloat(el.dataset.tiltMax || '8');

      el.addEventListener('mousemove', function (e) {
        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;

        const rotY = (px - 0.5) * maxTilt * 2;
        const rotX = (0.5 - py) * maxTilt * 2;

        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        el.style.transform =
          'perspective(1000px) rotateX(' + rotX.toFixed(2) + 'deg) rotateY(' + rotY.toFixed(2) + 'deg) translateZ(6px)';
      });

      el.addEventListener('mouseleave', function () {
        el.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
      });
    });
  }

  /* ------------------------------------------------------------------------
     5. Magnetic Buttons
     ------------------------------------------------------------------------ */
  function attachMagnetic(selector) {
    if (prefersReducedMotion()) return;
    const isTouch = window.matchMedia('(hover: none), (pointer: coarse)').matches;
    if (isTouch) return;

    const els = document.querySelectorAll(selector);
    els.forEach(function (el) {
      if (el.dataset.magneticBound === 'true') return;
      el.dataset.magneticBound = 'true';

      const strength = parseFloat(el.dataset.magneticStrength || '0.26');

      el.addEventListener('mousemove', function (e) {
        const rect = el.getBoundingClientRect();
        const dx = e.clientX - (rect.left + rect.width / 2);
        const dy = e.clientY - (rect.top + rect.height / 2);
        el.style.transform =
          'translate3d(' + (dx * strength).toFixed(1) + 'px, ' + (dy * strength).toFixed(1) + 'px, 0)';
      });

      el.addEventListener('mouseleave', function () {
        el.style.transform = 'translate3d(0, 0, 0)';
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Scroll Reveals (IntersectionObserver)
     ------------------------------------------------------------------------ */
  let revealObserver = null;

  function observeReveals() {
    const targets = document.querySelectorAll('[data-reveal]');
    if (!targets.length) return;

    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      targets.forEach(function (t) {
        t.classList.add('is-visible');
      });
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              const delay = entry.target.dataset.revealDelay || '0';
              entry.target.style.transitionDelay = delay + 'ms';
              entry.target.classList.add('is-visible');
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
      );
    }

    targets.forEach(function (target) {
      if (!target.classList.contains('is-visible')) {
        revealObserver.observe(target);
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. Sticky Navbar, Animated Sliding Underline & Scroll Spy
     ------------------------------------------------------------------------ */
  function initNavigationFX() {
    const nav = document.getElementById('site-nav');
    const linksWrap = document.getElementById('nav-links');
    const underline = document.getElementById('nav-underline');
    const navLinks = Array.from(document.querySelectorAll('.nav-link[data-section]'));
    const mobileLinks = Array.from(document.querySelectorAll('.mobile-drawer__link[data-section]'));

    function moveUnderline(linkEl) {
      if (!underline || !linksWrap || !linkEl) return;
      const wrapRect = linksWrap.getBoundingClientRect();
      const linkRect = linkEl.getBoundingClientRect();
      underline.style.width = linkRect.width + 'px';
      underline.style.transform = 'translateX(' + (linkRect.left - wrapRect.left) + 'px)';
      underline.style.opacity = '1';
    }

    function setActiveSection(id) {
      let activeDesktop = null;
      navLinks.forEach(function (link) {
        const match = link.dataset.section === id;
        link.classList.toggle('is-active', match);
        if (match) activeDesktop = link;
      });
      mobileLinks.forEach(function (link) {
        link.classList.toggle('is-active', link.dataset.section === id);
      });
      if (activeDesktop) moveUnderline(activeDesktop);
    }

    navLinks.forEach(function (link) {
      link.addEventListener('mouseenter', function () {
        moveUnderline(link);
      });
    });

    if (linksWrap) {
      linksWrap.addEventListener('mouseleave', function () {
        const current = linksWrap.querySelector('.nav-link.is-active') || navLinks[0];
        if (current) moveUnderline(current);
      });
    }

    function onScroll() {
      const scrollY = window.scrollY || window.pageYOffset;
      if (nav) {
        nav.classList.toggle('is-scrolled', scrollY > 28);
      }

      const sections = Array.from(document.querySelectorAll('main section[id]'));
      let currentId = 'home';
      const offset = 150;
      sections.forEach(function (sec) {
        if (scrollY >= sec.offsetTop - offset) {
          currentId = sec.id;
        }
      });
      setActiveSection(currentId);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () {
      const current = document.querySelector('.nav-link.is-active');
      if (current) moveUnderline(current);
    });

    setTimeout(onScroll, 60);
  }

  /* ------------------------------------------------------------------------
     8. Subtle Parallax on Scroll
     ------------------------------------------------------------------------ */
  function initParallax() {
    if (prefersReducedMotion()) return;
    const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]'));
    if (!parallaxEls.length) return;

    let ticking = false;
    function update() {
      const vh = window.innerHeight;
      parallaxEls.forEach(function (el) {
        const speed = parseFloat(el.dataset.parallax || '0.08');
        const rect = el.getBoundingClientRect();
        const centerOffset = rect.top + rect.height / 2 - vh / 2;
        const shift = centerOffset * speed * -0.25;
        el.style.transform = 'translate3d(0, ' + shift.toFixed(1) + 'px, 0)';
      });
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     9. Hero Rotating Focus Text
     ------------------------------------------------------------------------ */
  let rotatorTimer = null;
  function initFocusRotator(phrases) {
    const el = document.getElementById('hero-focus-text');
    if (!el) return;
    if (rotatorTimer) clearInterval(rotatorTimer);

    const list = Array.isArray(phrases) && phrases.length ? phrases : ['Data Intelligence'];
    let idx = 0;
    el.textContent = list[0];

    if (list.length <= 1 || prefersReducedMotion()) return;

    rotatorTimer = setInterval(function () {
      idx = (idx + 1) % list.length;
      el.style.opacity = '0';
      setTimeout(function () {
        el.textContent = list[idx];
        el.style.opacity = '1';
      }, 220);
    }, 3400);
  }

  function refreshDynamicFX() {
    attachTilt3D('[data-tilt]');
    attachMagnetic('[data-magnetic]');
    observeReveals();
  }

  global.PortfolioFX = {
    initPreloader: initPreloader,
    initCustomCursor: initCustomCursor,
    initHero3D: initHero3D,
    initNavigationFX: initNavigationFX,
    initParallax: initParallax,
    initFocusRotator: initFocusRotator,
    refreshDynamicFX: refreshDynamicFX
  };
})(window);
