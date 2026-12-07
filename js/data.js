/**
 * Portfolio Data Store — Supabase Persistent Source of Truth
 * Pure Vanilla JS wrapper around window.supabaseClient.
 * Preserves synchronous PortfolioStore.get() and subscribe() for renderers,
 * while performing all reads/writes asynchronously against Supabase.
 */

(function (global) {
  'use strict';

  function getClient() {
    if (!global.supabaseClient) {
      throw new Error('Supabase client (window.supabaseClient) is not initialized.');
    }
    return global.supabaseClient;
  }

  /**
   * Minimal neutral structure when database tables are not yet populated.
   * Never fabricates sample projects, certificates, education, or contact details.
   */
  function createEmptyState() {
    return {
      loading: true,
      error: null,
      profileId: null,
      resumeId: null,
      meta: {
        brandMark: 'JA.',
        brandFull: 'Jayaraj A.',
        copyrightName: 'Jayaraj A.',
        footerTagline: ''
      },
      hero: {
        name: 'Jayaraj A.',
        headline: '',
        rotatingFocus: [],
        description: '',
        availabilityText: '',
        availabilityActive: true,
        profileImage: '',
        location: '',
        email: '',
        githubUrl: '',
        linkedinUrl: '',
        metrics: []
      },
      about: {
        sectionLabel: '01 / ABOUT',
        title: '',
        profileImage: '',
        professionalIntro: '',
        educationalBackground: '',
        careerInterests: '',
        technicalInterests: '',
        personalIntro: ''
      },
      skillCategories: [],
      projects: [],
      certificates: [],
      education: [],
      resume: {
        headline: '',
        summary: '',
        fileName: '',
        fileUrl: '',
        customUrl: '',
        highlights: []
      },
      messages: [],
      siteSettings: {}
    };
  }

  let currentData = createEmptyState();
  const listeners = new Set();

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function notify() {
    const snapshot = deepClone(currentData);
    listeners.forEach(function (fn) {
      try {
        fn(snapshot);
      } catch (err) {
        console.error('PortfolioStore subscriber error:', err);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Row <-> Frontend Mappers (Strictly aligned to verified Supabase columns)
     ------------------------------------------------------------------------ */
  function mapProfileRow(row, settingsMap) {
    const base = createEmptyState();
    if (!row) {
      return {
        profileId: null,
        meta: Object.assign({}, base.meta, settingsMap.portfolio_meta || {}),
        hero: base.hero,
        about: base.about
      };
    }

    const heroJson = row.hero_data && typeof row.hero_data === 'object' ? row.hero_data : {};
    const aboutJson = row.about_data && typeof row.about_data === 'object' ? row.about_data : {};
    const metaJson = row.meta_data && typeof row.meta_data === 'object' ? row.meta_data : {};
    const settingsMeta = settingsMap.portfolio_meta && typeof settingsMap.portfolio_meta === 'object' ? settingsMap.portfolio_meta : {};

    return {
      profileId: row.id,
      meta: {
        brandMark: metaJson.brandMark || settingsMeta.brandMark || 'JA.',
        brandFull: metaJson.brandFull || row.full_name || 'Jayaraj A.',
        copyrightName: metaJson.copyrightName || row.full_name || 'Jayaraj A.',
        footerTagline: metaJson.footerTagline || settingsMeta.footerTagline || ''
      },
      hero: {
        name: row.full_name || 'Jayaraj A.',
        headline: row.headline || '',
        rotatingFocus: Array.isArray(heroJson.rotatingFocus) ? heroJson.rotatingFocus : [],
        description: heroJson.description || '',
        availabilityText: heroJson.availabilityText || '',
        availabilityActive: heroJson.availabilityActive !== undefined ? Boolean(heroJson.availabilityActive) : true,
        profileImage: row.profile_image || '',
        location: row.location || '',
        email: row.email || '',
        githubUrl: row.github_url || '',
        linkedinUrl: row.linkedin_url || '',
        metrics: Array.isArray(heroJson.metrics) ? heroJson.metrics : []
      },
      about: {
        sectionLabel: aboutJson.sectionLabel || '01 / ABOUT',
        title: aboutJson.title || '',
        profileImage: aboutJson.profileImage || row.profile_image || '',
        professionalIntro: row.about || aboutJson.professionalIntro || '',
        educationalBackground: aboutJson.educationalBackground || '',
        careerInterests: aboutJson.careerInterests || '',
        technicalInterests: aboutJson.technicalInterests || '',
        personalIntro: aboutJson.personalIntro || ''
      }
    };
  }

  function mapSkillCategories(catRows, skillRows) {
    const categories = (catRows || []).map(function (c) {
      return {
        id: c.id,
        name: c.name,
        subtitle: c.subtitle || '',
        displayOrder: c.display_order || 0,
        skills: []
      };
    });

    const byId = new Map();
    const byName = new Map();
    categories.forEach(function (c) {
      byId.set(c.id, c);
      byName.set(String(c.name || '').toLowerCase(), c);
    });

    (skillRows || []).forEach(function (s) {
      const mapped = {
        id: s.id,
        categoryId: s.category_id || null,
        category: s.category || '',
        name: s.name,
        focus: s.focus || '',
        stage: s.stage || '',
        displayOrder: s.display_order || 0
      };

      let target = s.category_id ? byId.get(s.category_id) : null;
      if (!target && s.category) {
        target = byName.get(String(s.category).toLowerCase());
      }
      if (!target) {
        const fallbackName = s.category || 'General';
        target = {
          id: 'virtual-' + fallbackName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name: fallbackName,
          subtitle: '',
          displayOrder: 999,
          isVirtual: true,
          skills: []
        };
        byName.set(fallbackName.toLowerCase(), target);
        categories.push(target);
      }
      target.skills.push(mapped);
    });

    return categories;
  }

  function mapProjectRow(p) {
    return {
      id: p.id,
      title: p.title || '',
      category: p.category || '',
      year: p.year || '',
      featured: Boolean(p.featured),
      isPublished: Boolean(p.is_published),
      image: p.image_url || '',
      techStack: Array.isArray(p.technologies) ? p.technologies : [],
      summary: p.summary || '',
      description: p.description || '',
      githubUrl: p.github_url || '',
      liveUrl: p.demo_url || '',
      displayOrder: p.display_order || 0
    };
  }

  function mapCertificateRow(c) {
    return {
      id: c.id,
      title: c.title || '',
      issuer: c.issuer || '',
      date: c.issue_date || '',
      category: c.category || '',
      credentialId: c.credential_id || '',
      credentialUrl: c.credential_url || '',
      imageUrl: c.image_url || '',
      summary: c.summary || '',
      isPublished: Boolean(c.is_published),
      displayOrder: c.display_order || 0
    };
  }

  function mapEducationRow(e) {
    const fallbackPeriod = [e.start_year, e.end_year].filter(Boolean).join(' - ');
    return {
      id: e.id,
      degree: e.qualification || e.field_of_study || '',
      institution: e.institution || '',
      fieldOfStudy: e.field_of_study || '',
      startYear: e.start_year || '',
      endYear: e.end_year || '',
      period: e.period || fallbackPeriod,
      status: e.status || '',
      location: e.location || '',
      description: e.description || '',
      highlights: Array.isArray(e.highlights) ? e.highlights : [],
      displayOrder: e.display_order || 0
    };
  }

  function mapResumeRow(r) {
    if (!r) {
      return {
        resumeId: null,
        resume: createEmptyState().resume
      };
    }
    return {
      resumeId: r.id,
      resume: {
        headline: r.headline || '',
        summary: r.summary || '',
        fileName: r.file_name || '',
        fileUrl: r.file_url || '',
        customUrl: r.custom_url || '',
        highlights: Array.isArray(r.highlights) ? r.highlights : []
      }
    };
  }

  function mapMessageRow(m) {
    return {
      id: m.id,
      name: m.name || '',
      email: m.email || '',
      subject: m.subject || '',
      body: m.message || '',
      read: Boolean(m.is_read),
      createdAt: m.created_at
    };
  }

  /* ------------------------------------------------------------------------
     Storage Upload Helper (Enforces configured bucket limits & MIME types)
     ------------------------------------------------------------------------ */
  const BUCKET_RULES = {
    'profile-images': {
      maxBytes: 10 * 1024 * 1024,
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    },
    'project-images': {
      maxBytes: 20971520, // 20 MB (bucket limit)
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    },
    certificates: {
      maxBytes: 20971520, // 20 MB (bucket limit)
      mimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
    },
    resumes: {
      maxBytes: 52428800, // 50 MB (bucket limit)
      mimeTypes: [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ]
    }
  };

  function compressImageToBlob(file, maxWidth) {
    return new Promise(function (resolve, reject) {
      if (file.type === 'image/gif') {
        resolve({ blob: file, ext: 'gif', contentType: 'image/gif' });
        return;
      }

      const reader = new FileReader();
      reader.onerror = function () {
        reject(new Error('Failed to read image file.'));
      };
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = function () {
          reject(new Error('Invalid image file.'));
        };
        img.onload = function () {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          const outType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
          const outExt = outType === 'image/png' ? 'png' : 'jpg';
          canvas.toBlob(
            function (blob) {
              if (!blob) {
                reject(new Error('Failed to compress image.'));
                return;
              }
              resolve({ blob: blob, ext: outExt, contentType: outType });
            },
            outType,
            0.86
          );
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function sanitizeFilename(name) {
    return String(name || 'file')
      .replace(/\.[^/.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'asset';
  }

  async function uploadFile(bucket, file, options) {
    const client = getClient();
    const rules = BUCKET_RULES[bucket];
    if (!rules) throw new Error('Unknown storage bucket: ' + bucket);
    if (!file) throw new Error('No file selected.');

    if (rules.mimeTypes && rules.mimeTypes.indexOf(file.type) === -1) {
      throw new Error('Unsupported file type (' + (file.type || 'unknown') + ') for bucket ' + bucket + '.');
    }

    let uploadPayload = file;
    let contentType = file.type || 'application/octet-stream';
    let ext = (file.name.split('.').pop() || 'bin').toLowerCase();

    if (options && options.compressImage && file.type.startsWith('image/')) {
      const compressed = await compressImageToBlob(file, options.maxWidth || 1200);
      uploadPayload = compressed.blob;
      contentType = compressed.contentType;
      ext = compressed.ext;
    }

    if (uploadPayload.size > rules.maxBytes) {
      const maxMb = Math.round(rules.maxBytes / (1024 * 1024));
      throw new Error('File exceeds the ' + maxMb + ' MB limit for ' + bucket + '.');
    }

    const path = Date.now() + '-' + sanitizeFilename(file.name) + '.' + ext;
    const uploadRes = await client.storage.from(bucket).upload(path, uploadPayload, {
      contentType: contentType,
      upsert: false
    });
    if (uploadRes.error) throw uploadRes.error;

    const pub = client.storage.from(bucket).getPublicUrl(path);
    return {
      path: path,
      publicUrl: pub && pub.data ? pub.data.publicUrl : '',
      fileName: file.name
    };
  }

  /* ------------------------------------------------------------------------
     Database Loaders
     ------------------------------------------------------------------------ */
  async function loadPortfolio(includeAdminData) {
    const client = getClient();
    currentData.loading = true;
    currentData.error = null;

    try {
      const queries = [
        client.from('profiles').select('*').order('updated_at', { ascending: false }).limit(1),
        client.from('skill_categories').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
        client.from('skills').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: true }),
        client.from('projects').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
        client.from('certificates').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
        client.from('education').select('*').order('display_order', { ascending: true }).order('created_at', { ascending: false }),
        client.from('resume').select('*').order('updated_at', { ascending: false }).limit(1),
        client.from('site_settings').select('*')
      ];

      if (includeAdminData) {
        queries.push(client.from('messages').select('*').order('created_at', { ascending: false }));
      }

      const results = await Promise.all(queries);
      for (let i = 0; i < results.length; i++) {
        if (results[i].error) {
          throw results[i].error;
        }
      }

      const profileRow = results[0].data && results[0].data[0] ? results[0].data[0] : null;
      const catRows = results[1].data || [];
      const skillRows = results[2].data || [];
      const projectRows = results[3].data || [];
      const certRows = results[4].data || [];
      const eduRows = results[5].data || [];
      const resumeRow = results[6].data && results[6].data[0] ? results[6].data[0] : null;
      const settingsRows = results[7].data || [];
      const msgRows = includeAdminData && results[8] ? results[8].data || [] : currentData.messages;

      const settingsMap = {};
      settingsRows.forEach(function (row) {
        if (row.setting_key) settingsMap[row.setting_key] = row.setting_value;
      });

      const mappedProfile = mapProfileRow(profileRow, settingsMap);
      const mappedResume = mapResumeRow(resumeRow);

      currentData = {
        loading: false,
        error: null,
        profileId: mappedProfile.profileId,
        resumeId: mappedResume.resumeId,
        meta: mappedProfile.meta,
        hero: mappedProfile.hero,
        about: mappedProfile.about,
        skillCategories: mapSkillCategories(catRows, skillRows),
        projects: projectRows.map(mapProjectRow),
        certificates: certRows.map(mapCertificateRow),
        education: eduRows.map(mapEducationRow),
        resume: mappedResume.resume,
        messages: includeAdminData ? msgRows.map(mapMessageRow) : [],
        siteSettings: settingsMap
      };

      notify();
      return deepClone(currentData);
    } catch (err) {
      console.error('Failed to load portfolio from Supabase:', err);
      currentData.loading = false;
      currentData.error = err.message || 'Failed to load data from Supabase.';
      notify();
      throw err;
    }
  }

  /* ------------------------------------------------------------------------
     Write Operations (Admin & Public Contact)
     ------------------------------------------------------------------------ */
  async function saveProfileAndHero(heroPayload, metaPayload) {
    const client = getClient();
    const cur = currentData;

    const nextHeroData = {
      description: heroPayload.description,
      rotatingFocus: heroPayload.rotatingFocus,
      availabilityText: heroPayload.availabilityText,
      availabilityActive: Boolean(heroPayload.availabilityActive),
      metrics: cur.hero.metrics || []
    };

    const nextMetaData = {
      brandMark: metaPayload.brandMark || 'JA.',
      brandFull: heroPayload.name,
      copyrightName: heroPayload.name,
      footerTagline: metaPayload.footerTagline || ''
    };

    const nextAboutData = {
      sectionLabel: cur.about.sectionLabel || '01 / ABOUT',
      title: cur.about.title || '',
      profileImage: cur.about.profileImage || heroPayload.profileImage || '',
      professionalIntro: cur.about.professionalIntro || '',
      educationalBackground: cur.about.educationalBackground || '',
      careerInterests: cur.about.careerInterests || '',
      technicalInterests: cur.about.technicalInterests || '',
      personalIntro: cur.about.personalIntro || ''
    };

    const dbRow = {
      full_name: heroPayload.name,
      headline: heroPayload.headline,
      email: heroPayload.email,
      location: heroPayload.location,
      profile_image: heroPayload.profileImage,
      github_url: heroPayload.githubUrl,
      linkedin_url: heroPayload.linkedinUrl,
      hero_data: nextHeroData,
      meta_data: nextMetaData,
      about_data: nextAboutData,
      updated_at: new Date().toISOString()
    };

    let res;
    if (cur.profileId) {
      res = await client.from('profiles').update(dbRow).eq('id', cur.profileId).select().single();
    } else {
      res = await client.from('profiles').insert(dbRow).select().single();
    }
    if (res.error) throw res.error;

    await loadPortfolio(true);
    return res.data;
  }

  async function saveAbout(aboutPayload) {
    const client = getClient();
    const cur = currentData;

    const nextAboutData = {
      sectionLabel: aboutPayload.sectionLabel,
      title: aboutPayload.title,
      profileImage: aboutPayload.profileImage,
      professionalIntro: aboutPayload.professionalIntro,
      educationalBackground: aboutPayload.educationalBackground,
      careerInterests: aboutPayload.careerInterests,
      technicalInterests: aboutPayload.technicalInterests,
      personalIntro: aboutPayload.personalIntro
    };

    const dbRow = {
      full_name: cur.hero.name || 'Jayaraj A.',
      about: aboutPayload.professionalIntro,
      about_data: nextAboutData,
      updated_at: new Date().toISOString()
    };

    let res;
    if (cur.profileId) {
      res = await client.from('profiles').update(dbRow).eq('id', cur.profileId).select().single();
    } else {
      res = await client.from('profiles').insert(dbRow).select().single();
    }
    if (res.error) throw res.error;

    await loadPortfolio(true);
    return res.data;
  }

  async function createSkillCategory(name, subtitle) {
    const client = getClient();
    const order = currentData.skillCategories.length;
    const res = await client
      .from('skill_categories')
      .insert({ name: name, subtitle: subtitle || '', display_order: order })
      .select()
      .single();
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function deleteSkillCategory(categoryId) {
    const client = getClient();
    const delSkills = await client.from('skills').delete().eq('category_id', categoryId);
    if (delSkills.error) throw delSkills.error;

    const delCat = await client.from('skill_categories').delete().eq('id', categoryId);
    if (delCat.error) throw delCat.error;

    await loadPortfolio(true);
  }

  async function saveSkill(skillPayload, existingSkillId) {
    const client = getClient();
    const cat = currentData.skillCategories.find(function (c) {
      return c.id === skillPayload.categoryId;
    });
    const row = {
      name: skillPayload.name,
      category: cat ? cat.name : skillPayload.category || 'General',
      category_id: cat && !cat.isVirtual ? cat.id : null,
      stage: skillPayload.stage || null,
      focus: skillPayload.focus || null
    };

    let res;
    if (existingSkillId) {
      res = await client.from('skills').update(row).eq('id', existingSkillId).select().single();
    } else {
      row.display_order = cat ? cat.skills.length : 0;
      res = await client.from('skills').insert(row).select().single();
    }
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function deleteSkill(skillId) {
    const client = getClient();
    const res = await client.from('skills').delete().eq('id', skillId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  async function saveProject(projectPayload, existingId) {
    const client = getClient();
    const row = {
      title: projectPayload.title,
      category: projectPayload.category || null,
      year: projectPayload.year || null,
      featured: Boolean(projectPayload.featured),
      is_published: Boolean(projectPayload.isPublished),
      image_url: projectPayload.image || null,
      technologies: Array.isArray(projectPayload.techStack) ? projectPayload.techStack : [],
      summary: projectPayload.summary || null,
      description: projectPayload.description || null,
      github_url: projectPayload.githubUrl || null,
      demo_url: projectPayload.liveUrl || null,
      updated_at: new Date().toISOString()
    };

    let res;
    if (existingId) {
      res = await client.from('projects').update(row).eq('id', existingId).select().single();
    } else {
      row.display_order = currentData.projects.length;
      res = await client.from('projects').insert(row).select().single();
    }
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function deleteProject(projectId) {
    const client = getClient();
    const res = await client.from('projects').delete().eq('id', projectId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  async function saveCertificate(certPayload, existingId) {
    const client = getClient();
    const row = {
      title: certPayload.title,
      issuer: certPayload.issuer || null,
      issue_date: certPayload.date || null,
      category: certPayload.category || null,
      credential_id: certPayload.credentialId || null,
      credential_url: certPayload.credentialUrl || null,
      image_url: certPayload.imageUrl || null,
      summary: certPayload.summary || null,
      is_published: Boolean(certPayload.isPublished)
    };

    let res;
    if (existingId) {
      res = await client.from('certificates').update(row).eq('id', existingId).select().single();
    } else {
      row.display_order = currentData.certificates.length;
      res = await client.from('certificates').insert(row).select().single();
    }
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function deleteCertificate(certId) {
    const client = getClient();
    const res = await client.from('certificates').delete().eq('id', certId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  async function saveEducation(eduPayload, existingId) {
    const client = getClient();
    const row = {
      qualification: eduPayload.degree,
      institution: eduPayload.institution,
      period: eduPayload.period || null,
      status: eduPayload.status || null,
      location: eduPayload.location || null,
      description: eduPayload.description || null,
      highlights: Array.isArray(eduPayload.highlights) ? eduPayload.highlights : []
    };

    let res;
    if (existingId) {
      res = await client.from('education').update(row).eq('id', existingId).select().single();
    } else {
      row.display_order = currentData.education.length;
      res = await client.from('education').insert(row).select().single();
    }
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function deleteEducation(eduId) {
    const client = getClient();
    const res = await client.from('education').delete().eq('id', eduId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  async function saveResume(resumePayload) {
    const client = getClient();
    const row = {
      headline: resumePayload.headline || null,
      summary: resumePayload.summary || null,
      highlights: Array.isArray(resumePayload.highlights) ? resumePayload.highlights : [],
      file_name: resumePayload.fileName || null,
      file_url: resumePayload.fileUrl || null,
      custom_url: resumePayload.customUrl || null,
      updated_at: new Date().toISOString()
    };

    let res;
    if (currentData.resumeId) {
      res = await client.from('resume').update(row).eq('id', currentData.resumeId).select().single();
    } else {
      res = await client.from('resume').insert(row).select().single();
    }
    if (res.error) throw res.error;
    await loadPortfolio(true);
    return res.data;
  }

  async function submitMessage(msg) {
    const client = getClient();
    // Do NOT chain .select() here: anon has INSERT permission on messages, not SELECT.
    const res = await client.from('messages').insert({
      name: msg.name,
      email: msg.email,
      subject: msg.subject || null,
      message: msg.body
    });
    if (res.error) throw res.error;
    return true;
  }

  async function toggleMessageRead(messageId, nextReadState) {
    const client = getClient();
    const res = await client.from('messages').update({ is_read: Boolean(nextReadState) }).eq('id', messageId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  async function deleteMessage(messageId) {
    const client = getClient();
    const res = await client.from('messages').delete().eq('id', messageId);
    if (res.error) throw res.error;
    await loadPortfolio(true);
  }

  /* ------------------------------------------------------------------------
     Supabase Auth + admin_users Authorization
     ------------------------------------------------------------------------ */
  let cachedIsAdmin = false;

  async function verifyAdminAccess() {
    const client = getClient();
    const sessionRes = await client.auth.getSession();
    const session = sessionRes.data ? sessionRes.data.session : null;
    if (!session || !session.user) {
      cachedIsAdmin = false;
      return { isAdmin: false, user: null };
    }

    const rpcRes = await client.rpc('is_admin');
    if (rpcRes.error) {
      console.error('Admin verification RPC failed:', rpcRes.error);
      cachedIsAdmin = false;
      return { isAdmin: false, user: session.user, error: rpcRes.error };
    }

    cachedIsAdmin = Boolean(rpcRes.data);
    return { isAdmin: cachedIsAdmin, user: session.user };
  }

  const PortfolioStore = {
    get: function () {
      return deepClone(currentData);
    },
    subscribe: function (fn) {
      listeners.add(fn);
      return function () {
        listeners.delete(fn);
      };
    },
    loadPublic: function () {
      return loadPortfolio(false);
    },
    loadAdmin: function () {
      return loadPortfolio(true);
    },
    saveProfileAndHero: saveProfileAndHero,
    saveAbout: saveAbout,
    createSkillCategory: createSkillCategory,
    deleteSkillCategory: deleteSkillCategory,
    saveSkill: saveSkill,
    deleteSkill: deleteSkill,
    saveProject: saveProject,
    deleteProject: deleteProject,
    saveCertificate: saveCertificate,
    deleteCertificate: deleteCertificate,
    saveEducation: saveEducation,
    deleteEducation: deleteEducation,
    saveResume: saveResume,
    addMessage: submitMessage,
    toggleMessageRead: toggleMessageRead,
    deleteMessage: deleteMessage,
    uploadFile: uploadFile,
    auth: {
      isAuthenticated: function () {
        return cachedIsAdmin;
      },
      checkSession: verifyAdminAccess,
      login: async function (email, password) {
        const client = getClient();
        const signInRes = await client.auth.signInWithPassword({
          email: String(email || '').trim(),
          password: String(password || '')
        });
        if (signInRes.error) {
          throw signInRes.error;
        }

        const check = await verifyAdminAccess();
        if (!check.isAdmin) {
          await client.auth.signOut();
          cachedIsAdmin = false;
          throw new Error('Access denied: your account is not listed in admin_users.');
        }
        return check.user;
      },
      logout: async function () {
        const client = getClient();
        cachedIsAdmin = false;
        const res = await client.auth.signOut();
        if (res.error) throw res.error;
      },
      updatePassword: async function (newPassword) {
        const client = getClient();
        const res = await client.auth.updateUser({ password: String(newPassword || '') });
        if (res.error) throw res.error;
        return res.data;
      },
      getCurrentUser: async function () {
        const client = getClient();
        const res = await client.auth.getUser();
        return res.data ? res.data.user : null;
      }
    }
  };

  global.PortfolioStore = PortfolioStore;
})(window);
