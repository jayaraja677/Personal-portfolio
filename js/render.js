/**
 * Portfolio Renderer & Interactive Modals
 * Pure Vanilla JS DOM rendering from PortfolioStore.
 */

(function (global) {
  'use strict';

  const ICONS = {
    arrowUpRight:
      '<svg class="icon-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7"/><path d="M8 7h9v9"/></svg>',
    download:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    github:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0 0 22 12.017C22 6.484 17.522 2 12 2z"/></svg>',
    linkedin:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"/></svg>',
    close:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>'
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  let activeSkillFilter = 'all';
  let activeProjectFilter = 'all';

  /* ------------------------------------------------------------------------
     Modal Helpers
     ------------------------------------------------------------------------ */
  function openModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal(modalId) {
    const el = document.getElementById(modalId);
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.is-open') && !document.getElementById('admin-overlay').classList.contains('is-open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function showToast(message) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 3000);
  }

  /* ------------------------------------------------------------------------
     Render Sections
     ------------------------------------------------------------------------ */
  function renderBrandAndFooter(data) {
    const brandMark = document.getElementById('nav-brand-mark');
    const brandName = document.getElementById('nav-brand-name');
    const footerBrand = document.getElementById('footer-brand');
    const footerTagline = document.getElementById('footer-tagline');
    const footerCopy = document.getElementById('footer-copy');

    if (brandMark) brandMark.textContent = data.meta.brandMark || 'JA.';
    if (brandName) brandName.textContent = data.meta.brandFull || data.hero.name;
    if (footerBrand) footerBrand.textContent = data.meta.brandFull || data.hero.name;
    if (footerTagline) footerTagline.textContent = data.meta.footerTagline || '';
    if (footerCopy) {
      footerCopy.textContent = 'Copyright ' + new Date().getFullYear() + ' ' + (data.meta.copyrightName || data.hero.name) + '. All rights reserved.';
    }
  }

  function renderHero(data) {
    const hero = data.hero;
    const statusDot = document.getElementById('hero-status-dot');
    const statusText = document.getElementById('hero-status-text');
    const nameEl = document.getElementById('hero-name');
    const headlineEl = document.getElementById('hero-headline');
    const descEl = document.getElementById('hero-description');
    const profileImg = document.getElementById('hero-profile-img');
    const badgeTitle = document.getElementById('hero-badge-title');
    const badgeSub = document.getElementById('hero-badge-sub');
    const githubBtn = document.getElementById('hero-github-link');
    const linkedinBtn = document.getElementById('hero-linkedin-link');
    const metricsEl = document.getElementById('hero-metrics');

    if (statusDot) statusDot.classList.toggle('is-paused', !hero.availabilityActive);
    if (statusText) statusText.textContent = hero.availabilityText || (data.loading ? 'Loading...' : 'Portfolio Online');
    if (nameEl) nameEl.textContent = hero.name || 'Jayaraj A.';
    if (headlineEl) headlineEl.textContent = hero.headline || '';
    if (descEl) descEl.textContent = hero.description || '';
    if (profileImg) {
      profileImg.src = hero.profileImage || 'assets/profile.jpg';
      profileImg.alt = (hero.name || 'Jayaraj A.') + ' portrait';
    }
    if (badgeTitle) badgeTitle.textContent = hero.name || 'Jayaraj A.';
    if (badgeSub) badgeSub.textContent = hero.location || 'Portfolio';
    if (githubBtn) {
      githubBtn.href = hero.githubUrl || '#contact';
      githubBtn.style.display = hero.githubUrl ? '' : 'none';
    }
    if (linkedinBtn) {
      linkedinBtn.href = hero.linkedinUrl || '#contact';
      linkedinBtn.style.display = hero.linkedinUrl ? '' : 'none';
    }

    if (metricsEl) {
      metricsEl.innerHTML = (hero.metrics || [])
        .map(function (m) {
          return (
            '<div class="hero-metric">' +
            '<span class="hero-metric__label">' + esc(m.label) + '</span>' +
            '<span class="hero-metric__value">' + esc(m.value) + '</span>' +
            '</div>'
          );
        })
        .join('');
    }

    if (global.PortfolioFX) {
      global.PortfolioFX.initFocusRotator(hero.rotatingFocus);
    }
  }

  function renderAbout(data) {
    const about = data.about;
    const labelEl = document.getElementById('about-kicker');
    const titleEl = document.getElementById('about-title');
    const imgEl = document.getElementById('about-photo');
    const captionLoc = document.getElementById('about-caption-loc');
    const leadEl = document.getElementById('about-lead');
    const blocksEl = document.getElementById('about-blocks');

    if (labelEl) labelEl.textContent = about.sectionLabel || '01 / ABOUT';
    if (titleEl) titleEl.textContent = about.title || 'About Me';
    if (imgEl) {
      imgEl.src = about.profileImage || data.hero.profileImage || 'assets/profile.jpg';
      imgEl.alt = (data.hero.name || 'Jayaraj A.') + ' profile photograph';
    }
    if (captionLoc) captionLoc.textContent = data.hero.location || 'Profile';
    if (leadEl) leadEl.textContent = about.professionalIntro || (data.loading ? 'Loading profile...' : '');

    if (blocksEl) {
      const cards = [
        { label: 'Educational Background', text: about.educationalBackground },
        { label: 'Career Interests', text: about.careerInterests },
        { label: 'Technical Interests', text: about.technicalInterests },
        { label: 'Personal Introduction', text: about.personalIntro }
      ].filter(function (c) {
        return Boolean(c.text && c.text.trim());
      });

      if (!cards.length && !about.professionalIntro) {
        blocksEl.innerHTML =
          '<article class="about-card about-card--full"><span class="about-card__label">Status</span><p>' +
          (data.loading ? 'Loading profile details from Supabase...' : 'About details have not been published yet. Sign in to the Admin Dashboard to add your profile narrative.') +
          '</p></article>';
      } else {
        blocksEl.innerHTML = cards
          .map(function (c, i) {
            return (
              '<article class="about-card" data-reveal data-reveal-delay="' + i * 70 + '">' +
              '<span class="about-card__label">' + esc(c.label) + '</span>' +
              '<p>' + esc(c.text) + '</p>' +
              '</article>'
            );
          })
          .join('');
      }
    }
  }

  function renderSkills(data) {
    const tabsEl = document.getElementById('skills-tabs');
    const containerEl = document.getElementById('skills-categories');
    const categories = data.skillCategories || [];

    if (activeSkillFilter !== 'all' && !categories.some(function (c) { return c.id === activeSkillFilter; })) {
      activeSkillFilter = 'all';
    }

    if (tabsEl) {
      const tabsHtml =
        '<button type="button" class="filter-pill ' +
        (activeSkillFilter === 'all' ? 'is-active' : '') +
        '" data-skill-filter="all">All Capabilities</button>' +
        categories
          .map(function (cat) {
            return (
              '<button type="button" class="filter-pill ' +
              (activeSkillFilter === cat.id ? 'is-active' : '') +
              '" data-skill-filter="' +
              esc(cat.id) +
              '">' +
              esc(cat.name) +
              '</button>'
            );
          })
          .join('');
      tabsEl.innerHTML = tabsHtml;

      tabsEl.querySelectorAll('[data-skill-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeSkillFilter = btn.dataset.skillFilter;
          renderSkills(global.PortfolioStore.get());
          if (global.PortfolioFX) global.PortfolioFX.refreshDynamicFX();
        });
      });
    }

    if (containerEl) {
      if (!categories.length) {
        containerEl.innerHTML =
          '<p style="color: var(--text-muted);">' +
          (data.loading ? 'Loading skills from Supabase...' : 'No skills published yet.') +
          '</p>';
        return;
      }

      const visibleCats =
        activeSkillFilter === 'all'
          ? categories
          : categories.filter(function (c) {
              return c.id === activeSkillFilter;
            });

      containerEl.innerHTML = visibleCats
        .map(function (cat) {
          const cardsHtml = (cat.skills || [])
            .map(function (sk, idx) {
              return (
                '<article class="skill-card" data-tilt data-tilt-max="7" data-reveal data-reveal-delay="' +
                Math.min(idx * 50, 250) +
                '">' +
                '<div class="skill-card__top">' +
                '<h4 class="skill-card__name">' +
                esc(sk.name) +
                '</h4>' +
                (sk.stage ? '<span class="skill-card__stage">' + esc(sk.stage) + '</span>' : '') +
                '</div>' +
                '<p class="skill-card__focus">' +
                esc(sk.focus) +
                '</p>' +
                '<div class="skill-card__accent-bar" aria-hidden="true"></div>' +
                '</article>'
              );
            })
            .join('');

          return (
            '<div class="skill-category-block">' +
            '<div class="skill-category-block__head">' +
            '<h3 class="skill-category-block__title">' +
            esc(cat.name) +
            '</h3>' +
            '<span class="skill-category-block__sub">' +
            esc(cat.subtitle || '') +
            '</span>' +
            '</div>' +
            '<div class="skills-grid">' +
            cardsHtml +
            '</div>' +
            '</div>'
          );
        })
        .join('');
    }
  }

  function renderProjects(data) {
    const filtersEl = document.getElementById('projects-filters');
    const gridEl = document.getElementById('projects-grid');
    // Only display published projects on the public website
    const projects = (data.projects || []).filter(function (p) {
      return p.isPublished === true;
    });

    const categories = ['all'];
    projects.forEach(function (p) {
      if (p.category && categories.indexOf(p.category) === -1) {
        categories.push(p.category);
      }
    });

    if (categories.indexOf(activeProjectFilter) === -1) {
      activeProjectFilter = 'all';
    }

    if (filtersEl) {
      filtersEl.innerHTML = categories
        .map(function (cat) {
          const label = cat === 'all' ? 'All Projects' : cat;
          return (
            '<button type="button" class="filter-pill ' +
            (activeProjectFilter === cat ? 'is-active' : '') +
            '" data-project-filter="' +
            esc(cat) +
            '">' +
            esc(label) +
            '</button>'
          );
        })
        .join('');

      filtersEl.querySelectorAll('[data-project-filter]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          activeProjectFilter = btn.dataset.projectFilter;
          renderProjects(global.PortfolioStore.get());
          if (global.PortfolioFX) global.PortfolioFX.refreshDynamicFX();
        });
      });
    }

    if (gridEl) {
      const list =
        activeProjectFilter === 'all'
          ? projects
          : projects.filter(function (p) {
              return p.category === activeProjectFilter;
            });

      if (!list.length) {
        gridEl.innerHTML =
          '<p style="color: var(--text-muted);">' +
          (data.loading ? 'Loading published projects...' : 'No published projects yet.') +
          '</p>';
        return;
      }

      gridEl.innerHTML = list
        .map(function (p, idx) {
          const tagsHtml = (p.techStack || [])
            .map(function (t) {
              return '<span class="tech-tag">' + esc(t) + '</span>';
            })
            .join('');

          return (
            '<article class="project-card" data-tilt data-tilt-max="6" data-reveal data-reveal-delay="' +
            Math.min(idx * 80, 240) +
            '">' +
            '<div class="project-card__media" data-cursor="view" data-open-project="' +
            esc(p.id) +
            '">' +
            '<img class="project-card__img" src="' +
            esc(p.image || 'assets/project-analytics.jpg') +
            '" alt="' +
            esc(p.title) +
            '" loading="lazy" />' +
            '<div class="project-card__meta-overlay">' +
            '<span class="project-pill">' +
            esc(p.category || 'Project') +
            '</span>' +
            (p.featured ? '<span class="project-pill project-pill--featured">Featured</span>' : '<span class="project-pill">' + esc(p.year || '') + '</span>') +
            '</div>' +
            '</div>' +
            '<div class="project-card__body">' +
            '<h3 class="project-card__title">' +
            esc(p.title) +
            '</h3>' +
            '<p class="project-card__summary">' +
            esc(p.summary) +
            '</p>' +
            '<div class="project-card__tags">' +
            tagsHtml +
            '</div>' +
            '<div class="project-card__footer">' +
            '<button type="button" class="text-link" data-open-project="' +
            esc(p.id) +
            '">Case Details ' +
            ICONS.arrowUpRight +
            '</button>' +
            '<div class="project-card__links">' +
            (p.githubUrl
              ? '<a class="text-link" href="' + esc(p.githubUrl) + '" target="_blank" rel="noopener noreferrer">Code</a>'
              : '') +
            (p.liveUrl
              ? '<a class="text-link" href="' + esc(p.liveUrl) + '" target="_blank" rel="noopener noreferrer">Live</a>'
              : '') +
            '</div>' +
            '</div>' +
            '</div>' +
            '</article>'
          );
        })
        .join('');

      gridEl.querySelectorAll('[data-open-project]').forEach(function (trigger) {
        trigger.addEventListener('click', function () {
          openProjectModal(trigger.dataset.openProject);
        });
      });
    }
  }

  function formatCertDate(rawDate) {
    if (!rawDate) return '';
    const d = new Date(rawDate + 'T00:00:00');
    if (isNaN(d.getTime())) return rawDate;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short' });
  }

  function renderCertificates(data) {
    const gridEl = document.getElementById('certificates-grid');
    if (!gridEl) return;

    // Only display published certificates on the public website
    const certs = (data.certificates || []).filter(function (c) {
      return c.isPublished === true;
    });
    if (!certs.length) {
      gridEl.innerHTML =
        '<p style="color: var(--text-muted);">' +
        (data.loading ? 'Loading published certificates...' : 'No published certificates yet.') +
        '</p>';
      return;
    }

    gridEl.innerHTML = certs
      .map(function (c, idx) {
        return (
          '<article class="cert-card" data-tilt data-tilt-max="6" data-reveal data-reveal-delay="' +
          Math.min(idx * 70, 220) +
          '">' +
          (c.imageUrl
            ? '<div style="margin:-0.25rem 0 0.35rem; border-radius:var(--radius-sm); overflow:hidden; aspect-ratio:16/9; border:1px solid var(--border-hairline); background:var(--bg-charcoal);"><img src="' +
              esc(c.imageUrl) +
              '" alt="' +
              esc(c.title) +
              '" loading="lazy" style="width:100%; height:100%; object-fit:cover;" /></div>'
            : '') +
          '<div class="cert-card__head">' +
          '<span class="cert-card__cat">' +
          esc(c.category || 'Credential') +
          '</span>' +
          '<span class="cert-card__date">' +
          esc(formatCertDate(c.date)) +
          '</span>' +
          '</div>' +
          '<h3 class="cert-card__title">' +
          esc(c.title) +
          '</h3>' +
          '<p class="cert-card__issuer">' +
          esc(c.issuer || '') +
          '</p>' +
          '<p class="cert-card__summary">' +
          esc(c.summary || '') +
          '</p>' +
          '<div class="cert-card__foot">' +
          '<span class="cert-card__id">ID: ' +
          esc(c.credentialId || 'Verified') +
          '</span>' +
          (c.credentialUrl
            ? '<a class="text-link" href="' + esc(c.credentialUrl) + '" target="_blank" rel="noopener noreferrer">Verify ' + ICONS.arrowUpRight + '</a>'
            : '') +
          '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderEducation(data) {
    const timelineEl = document.getElementById('education-timeline');
    if (!timelineEl) return;

    const list = data.education || [];
    if (!list.length) {
      timelineEl.innerHTML =
        '<p style="color: var(--text-muted);">' +
        (data.loading ? 'Loading education timeline...' : 'No education entries added yet.') +
        '</p>';
      return;
    }
    timelineEl.innerHTML = list
      .map(function (edu, idx) {
        const highlights = (edu.highlights || [])
          .map(function (h) {
            return '<span class="tech-tag">' + esc(h) + '</span>';
          })
          .join('');
        return (
          '<article class="edu-item" data-reveal data-reveal-delay="' +
          idx * 90 +
          '">' +
          '<div class="edu-item__top">' +
          '<h3 class="edu-item__degree">' +
          esc(edu.degree) +
          '</h3>' +
          '<span class="edu-item__period">' +
          esc(edu.period) +
          '</span>' +
          '</div>' +
          '<p class="edu-item__meta">' +
          esc(edu.institution) +
          (edu.location ? ' — ' + esc(edu.location) : '') +
          (edu.status ? ' (' + esc(edu.status) + ')' : '') +
          '</p>' +
          '<p class="edu-item__desc">' +
          esc(edu.description) +
          '</p>' +
          '<div class="edu-item__highlights">' +
          highlights +
          '</div>' +
          '</article>'
        );
      })
      .join('');
  }

  function renderResume(data) {
    const res = data.resume;
    const headlineEl = document.getElementById('resume-headline');
    const summaryEl = document.getElementById('resume-summary');
    const listEl = document.getElementById('resume-highlights');
    const fileEl = document.getElementById('resume-filename');

    if (headlineEl) headlineEl.textContent = res.headline || (data.loading ? 'Loading resume...' : 'Curriculum Vitae');
    if (summaryEl) summaryEl.textContent = res.summary || 'Resume details can be published from the Admin Dashboard.';
    if (fileEl) {
      if (res.fileUrl) {
        fileEl.textContent = res.fileName || 'Uploaded Resume PDF';
      } else if (res.customUrl) {
        fileEl.textContent = 'External Resume Linked';
      } else {
        fileEl.textContent = res.fileName || 'Printable Resume Sheet';
      }
    }
    if (listEl) {
      listEl.innerHTML = (res.highlights || [])
        .map(function (h) {
          return '<li>' + esc(h) + '</li>';
        })
        .join('');
    }
  }

  function renderContact(data) {
    const hero = data.hero;
    const emailEl = document.getElementById('contact-email-val');
    const emailLink = document.getElementById('contact-email-link');
    const locEl = document.getElementById('contact-location-val');
    const ghLink = document.getElementById('contact-github-link');
    const liLink = document.getElementById('contact-linkedin-link');

    if (emailEl) emailEl.textContent = hero.email || 'Not configured yet';
    if (emailLink) emailLink.href = hero.email ? 'mailto:' + hero.email : '#contact';
    if (locEl) locEl.textContent = hero.location || '—';
    if (ghLink) {
      ghLink.href = hero.githubUrl || '#contact';
      ghLink.style.display = hero.githubUrl ? '' : 'none';
    }
    if (liLink) {
      liLink.href = hero.linkedinUrl || '#contact';
      liLink.style.display = hero.linkedinUrl ? '' : 'none';
    }
  }

  /* ------------------------------------------------------------------------
     Project Detail & Resume Modals
     ------------------------------------------------------------------------ */
  function openProjectModal(projectId) {
    const data = global.PortfolioStore.get();
    const project = (data.projects || []).find(function (p) {
      return p.id === projectId;
    });
    if (!project) return;

    const body = document.getElementById('project-modal-body');
    if (!body) return;

    const tagsHtml = (project.techStack || [])
      .map(function (t) {
        return '<span class="tech-tag">' + esc(t) + '</span>';
      })
      .join('');

    body.innerHTML =
      '<img class="modal-hero-img" src="' +
      esc(project.image || 'assets/project-analytics.jpg') +
      '" alt="' +
      esc(project.title) +
      '" />' +
      '<div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.75rem; margin-bottom:0.75rem;">' +
      '<span class="section-kicker" style="margin:0;">' +
      esc(project.category || 'Project') +
      '</span>' +
      '<span style="font-family:var(--font-mono); font-size:0.78rem; color:var(--text-muted);">' +
      esc(project.year || '') +
      '</span>' +
      '</div>' +
      '<h2 style="font-family:var(--font-display); font-size:clamp(1.5rem, 3vw, 2.1rem); margin-bottom:0.85rem;">' +
      esc(project.title) +
      '</h2>' +
      '<p style="color:var(--text-secondary); line-height:1.75; margin-bottom:1.35rem;">' +
      esc(project.description || project.summary) +
      '</p>' +
      '<div style="display:flex; flex-wrap:wrap; gap:0.45rem; margin-bottom:1.6rem;">' +
      tagsHtml +
      '</div>' +
      '<div style="display:flex; flex-wrap:wrap; gap:0.85rem;">' +
      (project.githubUrl
        ? '<a class="btn btn--ghost" href="' + esc(project.githubUrl) + '" target="_blank" rel="noopener noreferrer">' + ICONS.github + ' View Repository</a>'
        : '') +
      (project.liveUrl
        ? '<a class="btn btn--accent" href="' + esc(project.liveUrl) + '" target="_blank" rel="noopener noreferrer">Open Live Demo ' + ICONS.arrowUpRight + '</a>'
        : '') +
      '</div>';

    openModal('project-modal');
  }

  function openResumeModal() {
    const data = global.PortfolioStore.get();
    const directUrl = (data.resume && (data.resume.fileUrl || data.resume.customUrl) || '').trim();
    if (directUrl) {
      window.open(directUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    const sheet = document.getElementById('resume-sheet-preview');
    if (!sheet) return;

    const skillsSummary = (data.skillCategories || [])
      .map(function (cat) {
        const names = (cat.skills || []).map(function (s) {
          return s.name;
        });
        return '<li><strong>' + esc(cat.name) + ':</strong> ' + esc(names.join(', ')) + '</li>';
      })
      .join('');

    const eduHtml = (data.education || [])
      .map(function (e) {
        return '<li><strong>' + esc(e.degree) + '</strong> — ' + esc(e.institution) + ' (' + esc(e.period) + ')</li>';
      })
      .join('');

    const projHtml = (data.projects || [])
      .filter(function (p) { return p.isPublished === true; })
      .slice(0, 4)
      .map(function (p) {
        return '<li><strong>' + esc(p.title) + ':</strong> ' + esc(p.summary) + '</li>';
      })
      .join('');

    sheet.innerHTML =
      '<h2>' +
      esc(data.hero.name) +
      '</h2>' +
      '<p class="resume-sheet__role">' +
      esc(data.hero.headline) +
      '</p>' +
      '<div class="resume-sheet__meta">' +
      '<span>Email: ' +
      esc(data.hero.email) +
      '</span>' +
      '<span>Location: ' +
      esc(data.hero.location) +
      '</span>' +
      '<span>GitHub: ' +
      esc(data.hero.githubUrl) +
      '</span>' +
      '</div>' +
      '<div class="resume-sheet__sec"><h3>Professional Summary</h3><p>' +
      esc(data.resume.summary) +
      '</p></div>' +
      '<div class="resume-sheet__sec"><h3>Technical Capabilities</h3><ul>' +
      skillsSummary +
      '</ul></div>' +
      '<div class="resume-sheet__sec"><h3>Selected Projects</h3><ul>' +
      projHtml +
      '</ul></div>' +
      '<div class="resume-sheet__sec"><h3>Education</h3><ul>' +
      eduHtml +
      '</ul></div>';

    openModal('resume-modal');
  }

  function renderAll(data) {
    const state = data || global.PortfolioStore.get();
    renderBrandAndFooter(state);
    renderHero(state);
    renderAbout(state);
    renderSkills(state);
    renderProjects(state);
    renderCertificates(state);
    renderEducation(state);
    renderResume(state);
    renderContact(state);
    if (global.PortfolioFX) {
      global.PortfolioFX.refreshDynamicFX();
    }
  }

  global.PortfolioRenderer = {
    renderAll: renderAll,
    openModal: openModal,
    closeModal: closeModal,
    openProjectModal: openProjectModal,
    openResumeModal: openResumeModal,
    showToast: showToast,
    esc: esc
  };
})(window);
