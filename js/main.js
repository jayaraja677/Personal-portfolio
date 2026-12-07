/**
 * Main Application Entry Point
 * Initializes store, DOM renderer, 3D/animation engine, modals, contact form, and admin dashboard.
 */

(function (global) {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    const store = global.PortfolioStore;
    const renderer = global.PortfolioRenderer;
    const fx = global.PortfolioFX;
    const admin = global.PortfolioAdmin;

    // 1. Preloader & Core 3D / Cursor FX
    fx.initPreloader();
    fx.initCustomCursor();
    fx.initHero3D();
    fx.initParallax();

    // 2. Render initial shell & subscribe to live Supabase store updates
    renderer.renderAll(store.get());
    store.subscribe(function (nextState) {
      renderer.renderAll(nextState);
    });

    // 3. Navigation Spy & Animated Underline
    fx.initNavigationFX();

    // 4. Mobile Drawer
    const burger = document.getElementById('nav-burger');
    const drawer = document.getElementById('mobile-drawer');
    function setDrawer(open) {
      if (!burger || !drawer) return;
      burger.classList.toggle('is-open', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      drawer.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', open ? 'false' : 'true');
      document.body.classList.toggle('modal-open', open);
    }

    if (burger) {
      burger.addEventListener('click', function () {
        setDrawer(!drawer.classList.contains('is-open'));
      });
    }

    document.querySelectorAll('.mobile-drawer__link, .mobile-drawer [data-open-admin]').forEach(function (link) {
      link.addEventListener('click', function () {
        setDrawer(false);
      });
    });

    // 5. Resume Triggers (Hero + Resume Section + Print)
    document.querySelectorAll('[data-open-resume]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault();
        renderer.openResumeModal();
      });
    });

    const printResumeBtn = document.getElementById('btn-print-resume');
    if (printResumeBtn) {
      printResumeBtn.addEventListener('click', function () {
        window.print();
      });
    }

    // 6. Modal Close Handlers
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderer.closeModal(btn.dataset.closeModal);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (e) {
        if (e.target === backdrop) {
          renderer.closeModal(backdrop.id);
        }
      });
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop.is-open').forEach(function (m) {
          renderer.closeModal(m.id);
        });
        const adminOverlay = document.getElementById('admin-overlay');
        if (adminOverlay && adminOverlay.classList.contains('is-open')) {
          admin.closeDashboard();
        }
        setDrawer(false);
      }
      // Subtle keyboard shortcut: Ctrl + Shift + A opens Admin
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        admin.openLoginOrDashboard();
      }
    });

    // 7. Contact Form Submission -> Persists to Supabase messages table
    const contactForm = document.getElementById('contact-form');
    const feedback = document.getElementById('contact-feedback');
    if (contactForm) {
      contactForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const fd = new FormData(contactForm);
        const name = (fd.get('name') || '').trim();
        const email = (fd.get('email') || '').trim();
        const subject = (fd.get('subject') || '').trim();
        const body = (fd.get('body') || '').trim();

        if (!name || !email || !subject || !body) {
          if (feedback) {
            feedback.textContent = 'Please complete all fields before sending.';
            feedback.classList.add('is-error');
          }
          return;
        }

        const submitBtn = contactForm.querySelector('button[type="submit"]');
        const origLabel = submitBtn ? submitBtn.textContent : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = 'Sending...';
        }
        if (feedback) {
          feedback.textContent = '';
          feedback.classList.remove('is-error');
        }

        try {
          await store.addMessage({ name: name, email: email, subject: subject, body: body });
          contactForm.reset();
          if (feedback) {
            feedback.textContent = 'Inquiry transmitted and saved. Thank you for reaching out.';
            feedback.classList.remove('is-error');
          }
          renderer.showToast('Message confirmed by database.');
        } catch (err) {
          console.error('Contact submission failed:', err);
          if (feedback) {
            feedback.textContent = 'Submission failed: ' + (err.message || 'Unable to send message right now.');
            feedback.classList.add('is-error');
          }
          renderer.showToast('Failed to send message.');
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origLabel;
          }
        }
      });
    }

    // 8. Initialize Admin Controller & Load Initial Data from Supabase
    admin.init();

    try {
      const sessionCheck = await store.auth.checkSession();
      if (sessionCheck.isAdmin) {
        await store.loadAdmin();
      } else {
        await store.loadPublic();
      }
    } catch (err) {
      console.error('Initial Supabase load error:', err);
      renderer.showToast('Could not load portfolio data from Supabase.');
    }
  });
})(window);
