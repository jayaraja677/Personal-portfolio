/**
 * Admin Dashboard Controller — Connected to Supabase Auth, Database & Storage
 * Preserves existing UI/UX while performing all operations securely via PortfolioStore.
 */

(function (global) {
  'use strict';

  let currentTab = 'overview';
  let editingProjectId = null;
  let editingCertId = null;
  let editingEduId = null;
  let editingSkillRef = null; // { catId, skillId }

  function esc(str) {
    return global.PortfolioRenderer ? global.PortfolioRenderer.esc(str) : String(str || '');
  }

  function toast(msg) {
    if (global.PortfolioRenderer) global.PortfolioRenderer.showToast(msg);
  }

  function setBusy(btn, busy, busyLabel) {
    if (!btn) return;
    if (busy) {
      btn.dataset.origText = btn.textContent;
      btn.textContent = busyLabel || 'Saving...';
      btn.disabled = true;
    } else {
      btn.textContent = btn.dataset.origText || btn.textContent;
      btn.disabled = false;
    }
  }

  async function openLoginOrDashboard() {
    try {
      const check = await global.PortfolioStore.auth.checkSession();
      if (check.isAdmin) {
        await global.PortfolioStore.loadAdmin();
        openDashboard();
        return;
      }
    } catch (err) {
      console.error('Session check failed:', err);
    }

    const errEl = document.getElementById('admin-login-error');
    if (errEl) errEl.textContent = '';
    global.PortfolioRenderer.openModal('admin-login-modal');
    setTimeout(function () {
      const userField = document.getElementById('admin-login-user');
      if (userField) userField.focus();
    }, 120);
  }

  function openDashboard() {
    global.PortfolioRenderer.closeModal('admin-login-modal');
    const overlay = document.getElementById('admin-overlay');
    if (!overlay) return;
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    renderSidebarCounts();
    renderTab(currentTab);
  }

  function closeDashboard() {
    const overlay = document.getElementById('admin-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.is-open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function renderSidebarCounts() {
    const data = global.PortfolioStore.get();
    const skillCount = (data.skillCategories || []).reduce(function (sum, c) {
      return sum + (c.skills ? c.skills.length : 0);
    }, 0);
    const unreadMsgs = (data.messages || []).filter(function (m) {
      return !m.read;
    }).length;

    const map = {
      skills: skillCount,
      projects: (data.projects || []).length,
      certificates: (data.certificates || []).length,
      education: (data.education || []).length,
      messages: unreadMsgs
    };

    Object.keys(map).forEach(function (key) {
      const el = document.getElementById('admin-count-' + key);
      if (el) el.textContent = String(map[key]);
    });
  }

  function setTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.admin-nav-btn[data-admin-tab]').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.dataset.adminTab === tab);
    });
    renderTab(tab);
  }

  function renderTab(tab) {
    const container = document.getElementById('admin-main-content');
    if (!container) return;
    const data = global.PortfolioStore.get();

    renderSidebarCounts();

    switch (tab) {
      case 'overview':
        renderOverviewTab(container, data);
        break;
      case 'hero':
        renderHeroTab(container, data);
        break;
      case 'about':
        renderAboutTab(container, data);
        break;
      case 'skills':
        renderSkillsTab(container, data);
        break;
      case 'projects':
        renderProjectsTab(container, data);
        break;
      case 'certificates':
        renderCertificatesTab(container, data);
        break;
      case 'education':
        renderEducationTab(container, data);
        break;
      case 'resume':
        renderResumeTab(container, data);
        break;
      case 'messages':
        renderMessagesTab(container, data);
        break;
      case 'security':
        renderSecurityTab(container);
        break;
      default:
        renderOverviewTab(container, data);
    }
  }

  /* ------------------------------------------------------------------------
     Tab: Overview (Safe backup + live DB refresh; no destructive reset)
     ------------------------------------------------------------------------ */
  function renderOverviewTab(container, data) {
    const totalSkills = (data.skillCategories || []).reduce(function (acc, c) {
      return acc + (c.skills ? c.skills.length : 0);
    }, 0);
    const publishedProjects = (data.projects || []).filter(function (p) {
      return p.isPublished;
    }).length;
    const unread = (data.messages || []).filter(function (m) {
      return !m.read;
    }).length;

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Dashboard Overview</h2><p>Connected to Supabase. All changes persist directly to your live database and storage buckets.</p></div></div>' +
      '<div class="admin-stats-grid">' +
      '<div class="admin-stat-card"><span class="admin-stat-card__label">Projects (Published / Total)</span><div class="admin-stat-card__value">' +
      publishedProjects + ' / ' + (data.projects || []).length +
      '</div></div>' +
      '<div class="admin-stat-card"><span class="admin-stat-card__label">Skills</span><div class="admin-stat-card__value">' +
      totalSkills +
      '</div></div>' +
      '<div class="admin-stat-card"><span class="admin-stat-card__label">Certificates</span><div class="admin-stat-card__value">' +
      (data.certificates || []).length +
      '</div></div>' +
      '<div class="admin-stat-card"><span class="admin-stat-card__label">Unread Messages</span><div class="admin-stat-card__value">' +
      unread +
      '</div></div>' +
      '</div>' +
      '<div class="admin-card">' +
      '<div class="admin-card__title"><span>Database Synchronization &amp; Backup</span></div>' +
      '<p style="color:var(--text-secondary); font-size:0.9rem;">Export a JSON snapshot of your current Supabase portfolio records or re-sync from the database. Destructive factory reset is disabled to protect live data.</p>' +
      '<div style="display:flex; flex-wrap:wrap; gap:0.75rem;">' +
      '<button type="button" class="admin-btn-sm admin-btn-sm--accent" id="btn-export-json">Export JSON Backup</button>' +
      '<button type="button" class="admin-btn-sm" id="btn-refresh-db">Sync From Database</button>' +
      '</div>' +
      '</div>' +
      '</div>';

    document.getElementById('btn-export-json').addEventListener('click', function () {
      const blob = new Blob([JSON.stringify(global.PortfolioStore.get(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'jayaraj-portfolio-supabase-backup.json';
      a.click();
      URL.revokeObjectURL(url);
      toast('Portfolio JSON backup exported.');
    });

    document.getElementById('btn-refresh-db').addEventListener('click', async function (e) {
      const btn = e.currentTarget;
      setBusy(btn, true, 'Syncing...');
      try {
        await global.PortfolioStore.loadAdmin();
        renderTab('overview');
        toast('Synced latest records from Supabase.');
      } catch (err) {
        toast('Sync failed: ' + (err.message || 'Database error'));
      } finally {
        setBusy(btn, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Hero & Profile
     ------------------------------------------------------------------------ */
  function renderHeroTab(container, data) {
    const h = data.hero;
    const m = data.meta;
    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Hero &amp; Identity</h2><p>Saved to the Supabase profiles table and profile-images storage bucket.</p></div></div>' +
      '<form id="admin-hero-form" class="admin-card">' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Display Name</label><input class="field-input" name="name" value="' + esc(h.name) + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Navbar Monogram</label><input class="field-input" name="brandMark" value="' + esc(m.brandMark) + '" required /></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Professional Headline</label><input class="field-input" name="headline" value="' + esc(h.headline) + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Short Description</label><textarea class="field-textarea" name="description" style="min-height:86px;">' + esc(h.description) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Rotating Focus Phrases (one per line)</label><textarea class="field-textarea" name="rotatingFocus" style="min-height:86px;">' + esc((h.rotatingFocus || []).join('\n')) + '</textarea></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Availability Label</label><input class="field-input" name="availabilityText" value="' + esc(h.availabilityText) + '" /></div>' +
      '<div class="field-group" style="justify-content:flex-end;"><label class="admin-checkbox"><input type="checkbox" name="availabilityActive" ' + (h.availabilityActive ? 'checked' : '') + ' /> Show Active Green Status Indicator</label></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Hero Profile Image (URL or Upload to profile-images)</label>' +
      '<div class="admin-upload-row">' +
      '<img id="hero-img-preview" class="admin-upload-preview" src="' + esc(h.profileImage || 'assets/profile.jpg') + '" alt="Preview" />' +
      '<input class="field-input" id="hero-img-input" name="profileImage" value="' + esc(h.profileImage) + '" style="flex:1; min-width:200px;" placeholder="https://..." />' +
      '<label class="admin-btn-sm" style="cursor:pointer;">Upload Photo<input type="file" id="hero-img-file" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;" /></label>' +
      '</div></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Email</label><input class="field-input" type="email" name="email" value="' + esc(h.email) + '" /></div>' +
      '<div class="field-group"><label class="field-label">Location</label><input class="field-input" name="location" value="' + esc(h.location) + '" /></div>' +
      '<div class="field-group"><label class="field-label">GitHub URL</label><input class="field-input" name="githubUrl" value="' + esc(h.githubUrl) + '" /></div>' +
      '<div class="field-group"><label class="field-label">LinkedIn URL</label><input class="field-input" name="linkedinUrl" value="' + esc(h.linkedinUrl) + '" /></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Footer Tagline</label><input class="field-input" name="footerTagline" value="' + esc(m.footerTagline) + '" /></div>' +
      '<div><button type="submit" id="hero-save-btn" class="admin-btn-sm admin-btn-sm--accent">Save Hero &amp; Profile</button></div>' +
      '</form>' +
      '</div>';

    document.getElementById('hero-img-file').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      toast('Uploading profile photo to Supabase Storage...');
      try {
        const uploaded = await global.PortfolioStore.uploadFile('profile-images', file, {
          compressImage: true,
          maxWidth: 960
        });
        document.getElementById('hero-img-input').value = uploaded.publicUrl;
        document.getElementById('hero-img-preview').src = uploaded.publicUrl;
        toast('Profile photo uploaded. Click Save Hero & Profile to store URL.');
      } catch (err) {
        toast('Upload failed: ' + (err.message || 'Storage error'));
      }
    });

    document.getElementById('admin-hero-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('hero-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveProfileAndHero(
          {
            name: fd.get('name').trim(),
            headline: fd.get('headline').trim(),
            description: fd.get('description').trim(),
            rotatingFocus: fd
              .get('rotatingFocus')
              .split('\n')
              .map(function (s) { return s.trim(); })
              .filter(Boolean),
            availabilityText: fd.get('availabilityText').trim(),
            availabilityActive: e.target.querySelector('[name="availabilityActive"]').checked,
            profileImage: fd.get('profileImage').trim(),
            email: fd.get('email').trim(),
            location: fd.get('location').trim(),
            githubUrl: fd.get('githubUrl').trim(),
            linkedinUrl: fd.get('linkedinUrl').trim()
          },
          {
            brandMark: fd.get('brandMark').trim() || 'JA.',
            footerTagline: fd.get('footerTagline').trim()
          }
        );
        toast('Hero & Profile saved to Supabase.');
      } catch (err) {
        toast('Save failed: ' + (err.message || 'Database error'));
      } finally {
        setBusy(btn, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Tab: About Me
     ------------------------------------------------------------------------ */
  function renderAboutTab(container, data) {
    const a = data.about;
    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>About Me Editor</h2><p>Edit your narrative blocks and portrait in the Supabase profiles table.</p></div></div>' +
      '<form id="admin-about-form" class="admin-card">' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Section Kicker</label><input class="field-input" name="sectionLabel" value="' + esc(a.sectionLabel) + '" /></div>' +
      '<div class="field-group"><label class="field-label">Section Title</label><input class="field-input" name="title" value="' + esc(a.title) + '" /></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">About Photo (URL or Upload to profile-images)</label>' +
      '<div class="admin-upload-row">' +
      '<img id="about-img-preview" class="admin-upload-preview" src="' + esc(a.profileImage || 'assets/profile.jpg') + '" alt="Preview" />' +
      '<input class="field-input" id="about-img-input" name="profileImage" value="' + esc(a.profileImage) + '" style="flex:1; min-width:200px;" placeholder="https://..." />' +
      '<label class="admin-btn-sm" style="cursor:pointer;">Upload Photo<input type="file" id="about-img-file" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;" /></label>' +
      '</div></div>' +
      '<div class="field-group"><label class="field-label">Professional Introduction</label><textarea class="field-textarea" name="professionalIntro">' + esc(a.professionalIntro) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Educational Background</label><textarea class="field-textarea" name="educationalBackground">' + esc(a.educationalBackground) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Career Interests</label><textarea class="field-textarea" name="careerInterests">' + esc(a.careerInterests) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Technical Interests</label><textarea class="field-textarea" name="technicalInterests">' + esc(a.technicalInterests) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Personal Introduction</label><textarea class="field-textarea" name="personalIntro">' + esc(a.personalIntro) + '</textarea></div>' +
      '<div><button type="submit" id="about-save-btn" class="admin-btn-sm admin-btn-sm--accent">Save About Me</button></div>' +
      '</form>' +
      '</div>';

    document.getElementById('about-img-file').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      toast('Uploading about photo to Supabase Storage...');
      try {
        const uploaded = await global.PortfolioStore.uploadFile('profile-images', file, {
          compressImage: true,
          maxWidth: 960
        });
        document.getElementById('about-img-input').value = uploaded.publicUrl;
        document.getElementById('about-img-preview').src = uploaded.publicUrl;
        toast('Photo uploaded. Click Save About Me to store URL.');
      } catch (err) {
        toast('Upload failed: ' + (err.message || 'Storage error'));
      }
    });

    document.getElementById('admin-about-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('about-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveAbout({
          sectionLabel: fd.get('sectionLabel').trim(),
          title: fd.get('title').trim(),
          profileImage: fd.get('profileImage').trim(),
          professionalIntro: fd.get('professionalIntro').trim(),
          educationalBackground: fd.get('educationalBackground').trim(),
          careerInterests: fd.get('careerInterests').trim(),
          technicalInterests: fd.get('technicalInterests').trim(),
          personalIntro: fd.get('personalIntro').trim()
        });
        toast('About Me saved to Supabase.');
      } catch (err) {
        toast('Save failed: ' + (err.message || 'Database error'));
      } finally {
        setBusy(btn, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Skills Manager
     ------------------------------------------------------------------------ */
  function renderSkillsTab(container, data) {
    const categories = (data.skillCategories || []).filter(function (c) {
      return !c.isVirtual;
    });
    const allCategories = data.skillCategories || [];

    let activeEditSkill = null;
    if (editingSkillRef) {
      const cat = allCategories.find(function (c) { return c.id === editingSkillRef.catId; });
      if (cat) {
        activeEditSkill = (cat.skills || []).find(function (s) { return s.id === editingSkillRef.skillId; });
      }
    }

    const catOptions = categories
      .map(function (c) {
        const selected = editingSkillRef && editingSkillRef.catId === c.id ? 'selected' : '';
        return '<option value="' + esc(c.id) + '" ' + selected + '>' + esc(c.name) + '</option>';
      })
      .join('');

    const listHtml = allCategories
      .map(function (cat) {
        const items = (cat.skills || [])
          .map(function (sk) {
            return (
              '<div class="admin-item-row">' +
              '<div class="admin-item-row__info"><div>' +
              '<div class="admin-item-row__title">' + esc(sk.name) + (sk.stage ? ' — <span style="color:var(--accent); font-size:0.78rem;">' + esc(sk.stage) + '</span>' : '') + '</div>' +
              '<div class="admin-item-row__sub">' + esc(sk.focus) + '</div>' +
              '</div></div>' +
              '<div class="admin-item-row__actions">' +
              '<button type="button" class="admin-btn-sm" data-edit-skill="' + esc(cat.id) + '::' + esc(sk.id) + '">Edit</button>' +
              '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-skill="' + esc(sk.id) + '">Delete</button>' +
              '</div>' +
              '</div>'
            );
          })
          .join('');

        return (
          '<div class="admin-card">' +
          '<div class="admin-card__title"><span>' + esc(cat.name) + ' <small style="color:var(--text-muted); font-weight:400;">(' + (cat.skills || []).length + ')</small></span>' +
          (!cat.isVirtual
            ? '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-cat="' + esc(cat.id) + '">Remove Category</button>'
            : '') +
          '</div>' +
          '<div class="admin-list">' + (items || '<p style="color:var(--text-muted); font-size:0.86rem;">No skills in this category.</p>') + '</div>' +
          '</div>'
        );
      })
      .join('');

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Skills Manager</h2><p>Manage skill_categories and skills in Supabase. Qualitative focus tags are used without invented percentages.</p></div></div>' +
      '<div class="admin-grid-2">' +
      '<form id="admin-skill-form" class="admin-card">' +
      '<div class="admin-card__title"><span>' + (activeEditSkill ? 'Edit Skill' : 'Add Skill') + '</span></div>' +
      '<div class="field-group"><label class="field-label">Category</label><select class="field-select" name="catId" required>' +
      (catOptions || '<option value="">Create a category first</option>') +
      '</select></div>' +
      '<div class="field-group"><label class="field-label">Skill Name</label><input class="field-input" name="name" value="' + esc(activeEditSkill ? activeEditSkill.name : '') + '" placeholder="e.g. Python" required /></div>' +
      '<div class="field-group"><label class="field-label">Stage / Role Tag (optional)</label><input class="field-input" name="stage" value="' + esc(activeEditSkill ? activeEditSkill.stage : '') + '" placeholder="e.g. Core Stack" /></div>' +
      '<div class="field-group"><label class="field-label">Focus Description</label><input class="field-input" name="focus" value="' + esc(activeEditSkill ? activeEditSkill.focus : '') + '" placeholder="Brief description of how you apply this skill" required /></div>' +
      '<div style="display:flex; gap:0.6rem;">' +
      '<button type="submit" id="skill-save-btn" class="admin-btn-sm admin-btn-sm--accent" ' + (categories.length ? '' : 'disabled') + '>' + (activeEditSkill ? 'Update Skill' : 'Add Skill') + '</button>' +
      (activeEditSkill ? '<button type="button" class="admin-btn-sm" id="cancel-skill-edit">Cancel</button>' : '') +
      '</div>' +
      '</form>' +
      '<form id="admin-cat-form" class="admin-card" style="align-content:start;">' +
      '<div class="admin-card__title"><span>Add New Category</span></div>' +
      '<div class="field-group"><label class="field-label">Category Name</label><input class="field-input" name="catName" placeholder="e.g. Programming" required /></div>' +
      '<div class="field-group"><label class="field-label">Subtitle</label><input class="field-input" name="catSub" placeholder="Short category subtitle" /></div>' +
      '<div><button type="submit" id="cat-save-btn" class="admin-btn-sm">Create Category</button></div>' +
      '</form>' +
      '</div>' +
      (listHtml || '<div class="admin-card"><p style="color:var(--text-muted);">Create a skill category first, then add skills to it.</p></div>') +
      '</div>';

    if (document.getElementById('cancel-skill-edit')) {
      document.getElementById('cancel-skill-edit').addEventListener('click', function () {
        editingSkillRef = null;
        renderTab('skills');
      });
    }

    document.getElementById('admin-skill-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('skill-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveSkill(
          {
            categoryId: fd.get('catId'),
            name: fd.get('name').trim(),
            stage: fd.get('stage').trim(),
            focus: fd.get('focus').trim()
          },
          activeEditSkill ? activeEditSkill.id : null
        );
        editingSkillRef = null;
        renderTab('skills');
        toast('Skill saved to Supabase.');
      } catch (err) {
        toast('Failed to save skill: ' + (err.message || 'Database error'));
        setBusy(btn, false);
      }
    });

    document.getElementById('admin-cat-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('cat-save-btn');
      setBusy(btn, true, 'Creating...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.createSkillCategory(fd.get('catName').trim(), fd.get('catSub').trim());
        renderTab('skills');
        toast('Skill category created.');
      } catch (err) {
        toast('Failed to create category: ' + (err.message || 'Database error'));
        setBusy(btn, false);
      }
    });

    container.querySelectorAll('[data-edit-skill]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const parts = btn.dataset.editSkill.split('::');
        editingSkillRef = { catId: parts[0], skillId: parts[1] };
        renderTab('skills');
      });
    });

    container.querySelectorAll('[data-del-skill]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this skill from Supabase?')) return;
        const id = btn.dataset.delSkill;
        try {
          await global.PortfolioStore.deleteSkill(id);
          if (editingSkillRef && editingSkillRef.skillId === id) editingSkillRef = null;
          renderTab('skills');
          toast('Skill deleted.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });

    container.querySelectorAll('[data-del-cat]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Remove this entire skill category and all skills inside it?')) return;
        const id = btn.dataset.delCat;
        try {
          await global.PortfolioStore.deleteSkillCategory(id);
          renderTab('skills');
          toast('Category removed.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Projects Manager
     ------------------------------------------------------------------------ */
  function renderProjectsTab(container, data) {
    const projects = data.projects || [];
    const editing = editingProjectId ? projects.find(function (p) { return p.id === editingProjectId; }) : null;

    const listHtml = projects
      .map(function (p) {
        const statusBadge = p.isPublished
          ? '<span style="color:#34d399; font-size:0.75rem;">[Published]</span>'
          : '<span style="color:var(--text-muted); font-size:0.75rem;">[Draft]</span>';
        return (
          '<div class="admin-item-row">' +
          '<div class="admin-item-row__info">' +
          '<img class="admin-thumb" src="' + esc(p.image || 'assets/project-analytics.jpg') + '" alt="" />' +
          '<div>' +
          '<div class="admin-item-row__title">' + esc(p.title) + ' ' + statusBadge + (p.featured ? ' <span style="color:var(--accent); font-size:0.75rem;">[Featured]</span>' : '') + '</div>' +
          '<div class="admin-item-row__sub">' + esc(p.category || 'Uncategorized') + ' | ' + esc(p.year || '') + ' | ' + esc((p.techStack || []).join(', ')) + '</div>' +
          '</div></div>' +
          '<div class="admin-item-row__actions">' +
          '<button type="button" class="admin-btn-sm" data-edit-proj="' + esc(p.id) + '">Edit</button>' +
          '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-proj="' + esc(p.id) + '">Delete</button>' +
          '</div></div>'
        );
      })
      .join('');

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Projects Manager</h2><p>Create, publish, and curate projects in Supabase. Only published projects appear on the public portfolio.</p></div></div>' +
      '<form id="admin-project-form" class="admin-card">' +
      '<div class="admin-card__title"><span>' + (editing ? 'Edit Project' : 'Add New Project') + '</span></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Project Title</label><input class="field-input" name="title" value="' + esc(editing ? editing.title : '') + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Category</label><input class="field-input" name="category" value="' + esc(editing ? editing.category : 'Data Analytics') + '" required /></div>' +
      '</div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Year</label><input class="field-input" name="year" value="' + esc(editing ? editing.year : String(new Date().getFullYear())) + '" /></div>' +
      '<div class="field-group" style="justify-content:flex-end; gap:0.65rem;">' +
      '<label class="admin-checkbox"><input type="checkbox" name="isPublished" ' + (!editing || editing.isPublished ? 'checked' : '') + ' /> Published on Public Website</label>' +
      '<label class="admin-checkbox"><input type="checkbox" name="featured" ' + (editing && editing.featured ? 'checked' : '') + ' /> Mark as Featured Project</label>' +
      '</div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Project Image (URL or Upload to project-images)</label>' +
      '<div class="admin-upload-row">' +
      '<img id="proj-img-preview" class="admin-upload-preview" src="' + esc(editing && editing.image ? editing.image : 'assets/project-analytics.jpg') + '" alt="Preview" />' +
      '<input class="field-input" id="proj-img-input" name="image" value="' + esc(editing ? editing.image : '') + '" style="flex:1; min-width:200px;" placeholder="https://..." />' +
      '<label class="admin-btn-sm" style="cursor:pointer;">Upload Cover<input type="file" id="proj-img-file" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;" /></label>' +
      '</div></div>' +
      '<div class="field-group"><label class="field-label">Tech Stack (comma separated)</label><input class="field-input" name="techStack" value="' + esc(editing ? (editing.techStack || []).join(', ') : '') + '" placeholder="Python, SQL, Power BI" /></div>' +
      '<div class="field-group"><label class="field-label">Card Summary</label><textarea class="field-textarea" name="summary" style="min-height:80px;" required>' + esc(editing ? editing.summary : '') + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Full Case Study Description (Modal)</label><textarea class="field-textarea" name="description">' + esc(editing ? editing.description : '') + '</textarea></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">GitHub Repository URL</label><input class="field-input" name="githubUrl" value="' + esc(editing ? editing.githubUrl : '') + '" placeholder="https://github.com/..." /></div>' +
      '<div class="field-group"><label class="field-label">Live Demo URL</label><input class="field-input" name="liveUrl" value="' + esc(editing ? editing.liveUrl : '') + '" placeholder="https://..." /></div>' +
      '</div>' +
      '<div style="display:flex; gap:0.6rem;">' +
      '<button type="submit" id="proj-save-btn" class="admin-btn-sm admin-btn-sm--accent">' + (editing ? 'Update Project' : 'Add Project') + '</button>' +
      (editing ? '<button type="button" class="admin-btn-sm" id="cancel-proj-edit">Cancel</button>' : '') +
      '</div>' +
      '</form>' +
      '<div class="admin-list">' + (listHtml || '<div class="admin-card"><p style="color:var(--text-muted);">No projects stored in Supabase yet.</p></div>') + '</div>' +
      '</div>';

    document.getElementById('proj-img-file').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      toast('Uploading project image to Supabase Storage...');
      try {
        const uploaded = await global.PortfolioStore.uploadFile('project-images', file, {
          compressImage: true,
          maxWidth: 1400
        });
        document.getElementById('proj-img-input').value = uploaded.publicUrl;
        document.getElementById('proj-img-preview').src = uploaded.publicUrl;
        toast('Cover image uploaded. Save the project to persist.');
      } catch (err) {
        toast('Upload failed: ' + (err.message || 'Storage error'));
      }
    });

    if (document.getElementById('cancel-proj-edit')) {
      document.getElementById('cancel-proj-edit').addEventListener('click', function () {
        editingProjectId = null;
        renderTab('projects');
      });
    }

    document.getElementById('admin-project-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('proj-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveProject(
          {
            title: fd.get('title').trim(),
            category: fd.get('category').trim(),
            year: fd.get('year').trim(),
            isPublished: e.target.querySelector('[name="isPublished"]').checked,
            featured: e.target.querySelector('[name="featured"]').checked,
            image: fd.get('image').trim(),
            techStack: fd.get('techStack').split(',').map(function (t) { return t.trim(); }).filter(Boolean),
            summary: fd.get('summary').trim(),
            description: fd.get('description').trim(),
            githubUrl: fd.get('githubUrl').trim(),
            liveUrl: fd.get('liveUrl').trim()
          },
          editing ? editing.id : null
        );
        editingProjectId = null;
        renderTab('projects');
        toast(editing ? 'Project updated in Supabase.' : 'Project added to Supabase.');
      } catch (err) {
        toast('Failed to save project: ' + (err.message || 'Database error'));
        setBusy(btn, false);
      }
    });

    container.querySelectorAll('[data-edit-proj]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editingProjectId = btn.dataset.editProj;
        renderTab('projects');
      });
    });

    container.querySelectorAll('[data-del-proj]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this project from Supabase?')) return;
        const id = btn.dataset.delProj;
        try {
          await global.PortfolioStore.deleteProject(id);
          if (editingProjectId === id) editingProjectId = null;
          renderTab('projects');
          toast('Project deleted.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Certificates Manager
     ------------------------------------------------------------------------ */
  function renderCertificatesTab(container, data) {
    const certs = data.certificates || [];
    const editing = editingCertId ? certs.find(function (c) { return c.id === editingCertId; }) : null;

    const listHtml = certs
      .map(function (c) {
        const statusBadge = c.isPublished
          ? '<span style="color:#34d399; font-size:0.75rem;">[Published]</span>'
          : '<span style="color:var(--text-muted); font-size:0.75rem;">[Draft]</span>';
        return (
          '<div class="admin-item-row">' +
          '<div class="admin-item-row__info">' +
          (c.imageUrl ? '<img class="admin-thumb" src="' + esc(c.imageUrl) + '" alt="" />' : '') +
          '<div>' +
          '<div class="admin-item-row__title">' + esc(c.title) + ' ' + statusBadge + '</div>' +
          '<div class="admin-item-row__sub">' + esc(c.issuer || '') + ' | ' + esc(c.date || 'No date') + ' | ' + esc(c.category || '') + '</div>' +
          '</div></div>' +
          '<div class="admin-item-row__actions">' +
          '<button type="button" class="admin-btn-sm" data-edit-cert="' + esc(c.id) + '">Edit</button>' +
          '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-cert="' + esc(c.id) + '">Delete</button>' +
          '</div></div>'
        );
      })
      .join('');

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Certificates Manager</h2><p>Manage verified credentials in Supabase. Only published certificates appear on the public portfolio.</p></div></div>' +
      '<form id="admin-cert-form" class="admin-card">' +
      '<div class="admin-card__title"><span>' + (editing ? 'Edit Certificate' : 'Add Certificate') + '</span></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Certificate Title</label><input class="field-input" name="title" value="' + esc(editing ? editing.title : '') + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Issuing Organization</label><input class="field-input" name="issuer" value="' + esc(editing ? editing.issuer : '') + '" required /></div>' +
      '</div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Category</label><input class="field-input" name="category" value="' + esc(editing ? editing.category : 'Data Analytics') + '" /></div>' +
      '<div class="field-group"><label class="field-label">Issue Date (YYYY-MM-DD)</label><input class="field-input" type="date" name="date" value="' + esc(editing ? editing.date : '') + '" /></div>' +
      '</div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Credential ID</label><input class="field-input" name="credentialId" value="' + esc(editing ? editing.credentialId : '') + '" /></div>' +
      '<div class="field-group"><label class="field-label">Verification URL</label><input class="field-input" name="credentialUrl" value="' + esc(editing ? editing.credentialUrl : '') + '" placeholder="https://..." /></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Certificate Image (Optional, upload to certificates bucket)</label>' +
      '<div class="admin-upload-row">' +
      (editing && editing.imageUrl
        ? '<img id="cert-img-preview" class="admin-upload-preview" src="' + esc(editing.imageUrl) + '" alt="Preview" />'
        : '<img id="cert-img-preview" class="admin-upload-preview" style="display:none;" alt="Preview" />') +
      '<input class="field-input" id="cert-img-input" name="imageUrl" value="' + esc(editing ? editing.imageUrl : '') + '" style="flex:1; min-width:200px;" placeholder="https://..." />' +
      '<label class="admin-btn-sm" style="cursor:pointer;">Upload Image<input type="file" id="cert-img-file" accept="image/jpeg,image/png,image/webp,image/gif" style="display:none;" /></label>' +
      '</div></div>' +
      '<div class="field-group"><label class="field-label">Summary</label><textarea class="field-textarea" name="summary" style="min-height:80px;">' + esc(editing ? editing.summary : '') + '</textarea></div>' +
      '<div><label class="admin-checkbox"><input type="checkbox" name="isPublished" ' + (!editing || editing.isPublished ? 'checked' : '') + ' /> Published on Public Website</label></div>' +
      '<div style="display:flex; gap:0.6rem;">' +
      '<button type="submit" id="cert-save-btn" class="admin-btn-sm admin-btn-sm--accent">' + (editing ? 'Update Certificate' : 'Add Certificate') + '</button>' +
      (editing ? '<button type="button" class="admin-btn-sm" id="cancel-cert-edit">Cancel</button>' : '') +
      '</div>' +
      '</form>' +
      '<div class="admin-list">' + (listHtml || '<div class="admin-card"><p style="color:var(--text-muted);">No certificates stored in Supabase yet.</p></div>') + '</div>' +
      '</div>';

    document.getElementById('cert-img-file').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      toast('Uploading certificate image to Supabase Storage...');
      try {
        const uploaded = await global.PortfolioStore.uploadFile('certificates', file, {
          compressImage: true,
          maxWidth: 1400
        });
        document.getElementById('cert-img-input').value = uploaded.publicUrl;
        const prev = document.getElementById('cert-img-preview');
        prev.src = uploaded.publicUrl;
        prev.style.display = 'block';
        toast('Certificate image uploaded. Save certificate to persist.');
      } catch (err) {
        toast('Upload failed: ' + (err.message || 'Storage error'));
      }
    });

    if (document.getElementById('cancel-cert-edit')) {
      document.getElementById('cancel-cert-edit').addEventListener('click', function () {
        editingCertId = null;
        renderTab('certificates');
      });
    }

    document.getElementById('admin-cert-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('cert-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveCertificate(
          {
            title: fd.get('title').trim(),
            issuer: fd.get('issuer').trim(),
            category: fd.get('category').trim(),
            date: fd.get('date').trim() || null,
            credentialId: fd.get('credentialId').trim(),
            credentialUrl: fd.get('credentialUrl').trim(),
            imageUrl: fd.get('imageUrl').trim(),
            summary: fd.get('summary').trim(),
            isPublished: e.target.querySelector('[name="isPublished"]').checked
          },
          editing ? editing.id : null
        );
        editingCertId = null;
        renderTab('certificates');
        toast('Certificate saved to Supabase.');
      } catch (err) {
        toast('Failed to save certificate: ' + (err.message || 'Database error'));
        setBusy(btn, false);
      }
    });

    container.querySelectorAll('[data-edit-cert]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editingCertId = btn.dataset.editCert;
        renderTab('certificates');
      });
    });

    container.querySelectorAll('[data-del-cert]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this certificate from Supabase?')) return;
        const id = btn.dataset.delCert;
        try {
          await global.PortfolioStore.deleteCertificate(id);
          if (editingCertId === id) editingCertId = null;
          renderTab('certificates');
          toast('Certificate deleted.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Education Manager
     ------------------------------------------------------------------------ */
  function renderEducationTab(container, data) {
    const list = data.education || [];
    const editing = editingEduId ? list.find(function (e) { return e.id === editingEduId; }) : null;

    const listHtml = list
      .map(function (e) {
        return (
          '<div class="admin-item-row">' +
          '<div class="admin-item-row__info"><div>' +
          '<div class="admin-item-row__title">' + esc(e.degree) + '</div>' +
          '<div class="admin-item-row__sub">' + esc(e.institution) + ' | ' + esc(e.period) + '</div>' +
          '</div></div>' +
          '<div class="admin-item-row__actions">' +
          '<button type="button" class="admin-btn-sm" data-edit-edu="' + esc(e.id) + '">Edit</button>' +
          '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-edu="' + esc(e.id) + '">Delete</button>' +
          '</div></div>'
        );
      })
      .join('');

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Education Timeline</h2><p>Manage academic milestones and coursework highlights in Supabase.</p></div></div>' +
      '<form id="admin-edu-form" class="admin-card">' +
      '<div class="admin-card__title"><span>' + (editing ? 'Edit Education Entry' : 'Add Education Entry') + '</span></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Degree / Qualification</label><input class="field-input" name="degree" value="' + esc(editing ? editing.degree : '') + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Institution</label><input class="field-input" name="institution" value="' + esc(editing ? editing.institution : '') + '" required /></div>' +
      '</div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Period</label><input class="field-input" name="period" value="' + esc(editing ? editing.period : '') + '" placeholder="e.g. 2023 - Present" required /></div>' +
      '<div class="field-group"><label class="field-label">Status</label><input class="field-input" name="status" value="' + esc(editing ? editing.status : 'Ongoing') + '" /></div>' +
      '</div>' +
      '<div class="field-group"><label class="field-label">Location</label><input class="field-input" name="location" value="' + esc(editing ? editing.location : data.hero.location || '') + '" /></div>' +
      '<div class="field-group"><label class="field-label">Description</label><textarea class="field-textarea" name="description" style="min-height:80px;">' + esc(editing ? editing.description : '') + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Highlights / Coursework (comma separated)</label><input class="field-input" name="highlights" value="' + esc(editing ? (editing.highlights || []).join(', ') : '') + '" /></div>' +
      '<div style="display:flex; gap:0.6rem;">' +
      '<button type="submit" id="edu-save-btn" class="admin-btn-sm admin-btn-sm--accent">' + (editing ? 'Update Entry' : 'Add Entry') + '</button>' +
      (editing ? '<button type="button" class="admin-btn-sm" id="cancel-edu-edit">Cancel</button>' : '') +
      '</div>' +
      '</form>' +
      '<div class="admin-list">' + (listHtml || '<div class="admin-card"><p style="color:var(--text-muted);">No education entries stored in Supabase yet.</p></div>') + '</div>' +
      '</div>';

    if (document.getElementById('cancel-edu-edit')) {
      document.getElementById('cancel-edu-edit').addEventListener('click', function () {
        editingEduId = null;
        renderTab('education');
      });
    }

    document.getElementById('admin-edu-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('edu-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveEducation(
          {
            degree: fd.get('degree').trim(),
            institution: fd.get('institution').trim(),
            period: fd.get('period').trim(),
            status: fd.get('status').trim(),
            location: fd.get('location').trim(),
            description: fd.get('description').trim(),
            highlights: fd.get('highlights').split(',').map(function (h) { return h.trim(); }).filter(Boolean)
          },
          editing ? editing.id : null
        );
        editingEduId = null;
        renderTab('education');
        toast('Education saved to Supabase.');
      } catch (err) {
        toast('Failed to save education: ' + (err.message || 'Database error'));
        setBusy(btn, false);
      }
    });

    container.querySelectorAll('[data-edit-edu]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        editingEduId = btn.dataset.editEdu;
        renderTab('education');
      });
    });

    container.querySelectorAll('[data-del-edu]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this education entry from Supabase?')) return;
        const id = btn.dataset.delEdu;
        try {
          await global.PortfolioStore.deleteEducation(id);
          if (editingEduId === id) editingEduId = null;
          renderTab('education');
          toast('Education entry deleted.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Resume Manager (with Supabase Storage resumes bucket upload)
     ------------------------------------------------------------------------ */
  function renderResumeTab(container, data) {
    const r = data.resume;
    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Resume Manager</h2><p>Manage resume summary, upload a PDF to the resumes bucket, or link an external resume URL.</p></div></div>' +
      '<form id="admin-resume-form" class="admin-card">' +
      '<div class="field-group"><label class="field-label">Resume Headline</label><input class="field-input" name="headline" value="' + esc(r.headline) + '" required /></div>' +
      '<div class="field-group"><label class="field-label">Executive Summary</label><textarea class="field-textarea" name="summary">' + esc(r.summary) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Key Highlights (one per line)</label><textarea class="field-textarea" name="highlights">' + esc((r.highlights || []).join('\n')) + '</textarea></div>' +
      '<div class="field-group"><label class="field-label">Upload Resume PDF (resumes bucket, max 50 MB)</label>' +
      '<div class="admin-upload-row">' +
      '<input class="field-input" id="resume-url-input" name="fileUrl" value="' + esc(r.fileUrl || '') + '" style="flex:1; min-width:200px;" placeholder="Public file URL from resumes bucket..." />' +
      '<label class="admin-btn-sm" style="cursor:pointer;">Upload PDF<input type="file" id="resume-file-input" accept="application/pdf,.pdf,.doc,.docx" style="display:none;" /></label>' +
      '</div></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">Display File Name</label><input class="field-input" id="resume-name-input" name="fileName" value="' + esc(r.fileName) + '" placeholder="Jayaraj_A_Resume.pdf" /></div>' +
      '<div class="field-group"><label class="field-label">External URL Override (optional)</label><input class="field-input" name="customUrl" value="' + esc(r.customUrl || '') + '" placeholder="https://..." /></div>' +
      '</div>' +
      '<div style="display:flex; flex-wrap:wrap; gap:0.75rem;">' +
      '<button type="submit" id="resume-save-btn" class="admin-btn-sm admin-btn-sm--accent">Save Resume Settings</button>' +
      '<button type="button" class="admin-btn-sm" id="admin-preview-resume">Preview / Open Resume</button>' +
      '</div>' +
      '</form>' +
      '</div>';

    document.getElementById('resume-file-input').addEventListener('change', async function (e) {
      const file = e.target.files[0];
      if (!file) return;
      toast('Uploading resume to Supabase Storage...');
      try {
        const uploaded = await global.PortfolioStore.uploadFile('resumes', file);
        document.getElementById('resume-url-input').value = uploaded.publicUrl;
        document.getElementById('resume-name-input').value = uploaded.fileName;
        toast('Resume file uploaded. Click Save Resume Settings to persist.');
      } catch (err) {
        toast('Upload failed: ' + (err.message || 'Storage error'));
      }
    });

    document.getElementById('admin-preview-resume').addEventListener('click', function () {
      closeDashboard();
      global.PortfolioRenderer.openResumeModal();
    });

    document.getElementById('admin-resume-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const btn = document.getElementById('resume-save-btn');
      setBusy(btn, true, 'Saving...');
      try {
        const fd = new FormData(e.target);
        await global.PortfolioStore.saveResume({
          headline: fd.get('headline').trim(),
          summary: fd.get('summary').trim(),
          fileName: fd.get('fileName').trim() || 'Jayaraj_A_Resume.pdf',
          fileUrl: fd.get('fileUrl').trim(),
          customUrl: fd.get('customUrl').trim(),
          highlights: fd.get('highlights').split('\n').map(function (l) { return l.trim(); }).filter(Boolean)
        });
        toast('Resume saved to Supabase.');
      } catch (err) {
        toast('Failed to save resume: ' + (err.message || 'Database error'));
      } finally {
        setBusy(btn, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Messages Inbox
     ------------------------------------------------------------------------ */
  function renderMessagesTab(container, data) {
    const msgs = data.messages || [];
    const listHtml = msgs.length
      ? msgs
          .map(function (m) {
            return (
              '<div class="admin-message-card ' + (m.read ? '' : 'is-unread') + '">' +
              '<div class="admin-message-card__head">' +
              '<div><strong>' + esc(m.name) + '</strong> <span style="color:var(--text-muted); font-size:0.84rem;">(' + esc(m.email) + ')</span></div>' +
              '<span style="font-family:var(--font-mono); font-size:0.72rem; color:var(--text-muted);">' + new Date(m.createdAt).toLocaleString() + '</span>' +
              '</div>' +
              '<div style="font-weight:600; font-size:0.9rem; color:var(--silver);">Subject: ' + esc(m.subject) + '</div>' +
              '<p class="admin-message-card__body">' + esc(m.body) + '</p>' +
              '<div style="display:flex; gap:0.5rem;">' +
              '<button type="button" class="admin-btn-sm" data-toggle-read="' + esc(m.id) + '" data-next-read="' + (!m.read) + '">' + (m.read ? 'Mark Unread' : 'Mark Read') + '</button>' +
              '<button type="button" class="admin-btn-sm admin-btn-sm--danger" data-del-msg="' + esc(m.id) + '">Delete</button>' +
              '</div></div>'
            );
          })
          .join('')
      : '<div class="admin-card"><p style="color:var(--text-muted);">No contact form inquiries received yet.</p></div>';

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Contact Messages</h2><p>Inquiries stored in the Supabase messages table.</p></div></div>' +
      '<div class="admin-list">' + listHtml + '</div>' +
      '</div>';

    container.querySelectorAll('[data-toggle-read]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        try {
          await global.PortfolioStore.toggleMessageRead(btn.dataset.toggleRead, btn.dataset.nextRead === 'true');
          renderTab('messages');
        } catch (err) {
          toast('Update failed: ' + (err.message || 'Database error'));
        }
      });
    });

    container.querySelectorAll('[data-del-msg]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        if (!confirm('Delete this message from Supabase?')) return;
        try {
          await global.PortfolioStore.deleteMessage(btn.dataset.delMsg);
          renderTab('messages');
          toast('Message deleted.');
        } catch (err) {
          toast('Delete failed: ' + (err.message || 'Database error'));
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     Tab: Security (Supabase Auth Password Update)
     ------------------------------------------------------------------------ */
  async function renderSecurityTab(container) {
    const user = await global.PortfolioStore.auth.getCurrentUser();
    const email = user ? user.email : 'Authenticated Admin';

    container.innerHTML =
      '<div class="admin-panel">' +
      '<div class="admin-panel__head"><div><h2>Admin Security</h2><p>Manage your Supabase Auth admin account password.</p></div></div>' +
      '<form id="admin-security-form" class="admin-card">' +
      '<div class="field-group"><label class="field-label">Authenticated Admin Email</label><input class="field-input" value="' + esc(email) + '" disabled /></div>' +
      '<div class="admin-grid-2">' +
      '<div class="field-group"><label class="field-label">New Password</label><input class="field-input" type="password" name="newPassword" minlength="6" placeholder="At least 6 characters" required /></div>' +
      '<div class="field-group"><label class="field-label">Confirm Password</label><input class="field-input" type="password" name="confirmPassword" minlength="6" placeholder="Repeat new password" required /></div>' +
      '</div>' +
      '<div><button type="submit" id="sec-save-btn" class="admin-btn-sm admin-btn-sm--accent">Update Password</button></div>' +
      '</form>' +
      '</div>';

    document.getElementById('admin-security-form').addEventListener('submit', async function (e) {
      e.preventDefault();
      const fd = new FormData(e.target);
      const pw = fd.get('newPassword');
      const confirmPw = fd.get('confirmPassword');
      if (pw !== confirmPw) {
        toast('Passwords do not match.');
        return;
      }

      const btn = document.getElementById('sec-save-btn');
      setBusy(btn, true, 'Updating...');
      try {
        await global.PortfolioStore.auth.updatePassword(pw);
        e.target.reset();
        toast('Supabase Auth password updated.');
      } catch (err) {
        toast('Password update failed: ' + (err.message || 'Auth error'));
      } finally {
        setBusy(btn, false);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Initialization
     ------------------------------------------------------------------------ */
  function initAdmin() {
    document.querySelectorAll('[data-open-admin]').forEach(function (trigger) {
      trigger.addEventListener('click', function (e) {
        e.preventDefault();
        openLoginOrDashboard();
      });
    });

    const loginForm = document.getElementById('admin-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        const email = document.getElementById('admin-login-user').value;
        const pass = document.getElementById('admin-login-pass').value;
        const errEl = document.getElementById('admin-login-error');
        const submitBtn = document.getElementById('admin-login-submit');

        if (errEl) errEl.textContent = '';
        setBusy(submitBtn, true, 'Authenticating...');

        try {
          await global.PortfolioStore.auth.login(email, pass);
          await global.PortfolioStore.loadAdmin();
          loginForm.reset();
          openDashboard();
          toast('Admin session verified via Supabase Auth.');
        } catch (err) {
          if (errEl) errEl.textContent = err.message || 'Authentication failed.';
        } finally {
          setBusy(submitBtn, false);
        }
      });
    }

    document.querySelectorAll('.admin-nav-btn[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setTab(btn.dataset.adminTab);
      });
    });

    const closeBtn = document.getElementById('admin-close-btn');
    if (closeBtn) closeBtn.addEventListener('click', closeDashboard);

    const logoutBtn = document.getElementById('admin-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function () {
        try {
          await global.PortfolioStore.auth.logout();
          await global.PortfolioStore.loadPublic();
          closeDashboard();
          toast('Signed out of Admin Dashboard.');
        } catch (err) {
          toast('Sign out error: ' + (err.message || 'Auth error'));
        }
      });
    }
  }

  global.PortfolioAdmin = {
    init: initAdmin,
    openLoginOrDashboard: openLoginOrDashboard,
    closeDashboard: closeDashboard
  };
})(window);
