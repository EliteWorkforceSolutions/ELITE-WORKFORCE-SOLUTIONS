(function () {
  const JOB_ALERTS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwnuZhArkBqlDhcYncIgOs9r0PCS5FuGVza2NIxFOzRzhs1-lYZ66T8n5RZMthCn1YPcQ/exec';
  let liveJobCounts = {};
  let myAppliedJobIds = [];

  // =========================================================================
  // SCI-FI HERO-STYLE BUTTON THEME INJECTOR
  // =========================================================================
  function injectSciFiButtonStyles() {
    if (document.getElementById('ews-scifi-btn-styles')) return;
    const style = document.createElement('style');
    style.id = 'ews-scifi-btn-styles';
    style.textContent = `
      @keyframes ewsCyberSweep {
        0% { left: -120%; }
        60%, 100% { left: 140%; }
      }

      /* Futuristic Sci-Fi Quick Apply Button */
      button[onclick*="openApplyModal"],
      .ews-scifi-apply-btn {
        position: relative !important;
        overflow: hidden !important;
        background: linear-gradient(135deg, #061b3a 0%, #0b3d91 52%, #0284c7 100%) !important;
        color: #ffffff !important;
        border: 1px solid rgba(56, 189, 248, 0.65) !important;
        border-radius: 12px !important;
        font-weight: 700 !important;
        letter-spacing: 0.35px !important;
        box-shadow: 0 4px 15px rgba(2, 132, 199, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25) !important;
        transition: transform 0.18s ease, box-shadow 0.22s ease, border-color 0.22s ease !important;
      }

      button[onclick*="openApplyModal"]::after,
      .ews-scifi-apply-btn::after {
        content: '';
        position: absolute;
        top: 0;
        left: -120%;
        width: 55%;
        height: 100%;
        background: linear-gradient(90deg, transparent, rgba(186, 230, 253, 0.35), transparent);
        transform: skewX(-22deg);
        animation: ewsCyberSweep 3.8s infinite;
        pointer-events: none;
      }

      button[onclick*="openApplyModal"]:active,
      .ews-scifi-apply-btn:active {
        transform: scale(0.96) !important;
        box-shadow: 0 2px 10px rgba(56, 189, 248, 0.5) !important;
      }

      /* Applied Verified Sci-Fi State */
      button[onclick*="openApplyModal"].ews-applied-state,
      .ews-scifi-apply-btn.ews-applied-state {
        background: linear-gradient(135deg, #0f172a 0%, #1e293b 60%, #0f766e 100%) !important;
        border: 1px solid rgba(45, 212, 191, 0.6) !important;
        color: #ccfbf1 !important;
        box-shadow: 0 4px 14px rgba(13, 148, 136, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.14) !important;
      }

      button[onclick*="openApplyModal"].ews-applied-state::after {
        display: none !important;
      }

      /* Matching Sci-Fi Emerald WhatsApp Button on Job Cards */
      .ews-scifi-wa-btn {
        position: relative !important;
        overflow: hidden !important;
        background: linear-gradient(135deg, #064e3b 0%, #059669 55%, #10b981 100%) !important;
        color: #ffffff !important;
        border: 1px solid rgba(52, 211, 153, 0.65) !important;
        border-radius: 12px !important;
        font-weight: 700 !important;
        letter-spacing: 0.3px !important;
        box-shadow: 0 4px 15px rgba(16, 185, 129, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.22) !important;
        transition: transform 0.18s ease, box-shadow 0.22s ease !important;
      }

      .ews-scifi-wa-btn:active {
        transform: scale(0.96) !important;
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // PART 1: MAIN PAGE (index.html) - 1-CLICK APPLY + COMPANY/MANPOWER FORM
  // =========================================================================
  async function syncJobApplicationStats() {
    try {
      let userEmail = '';
      if (typeof _supabase !== 'undefined') {
        const { data: { session } } = await _supabase.auth.getSession();
        if (session && session.user) userEmail = session.user.email;
      }

      const res = await fetch(`${JOB_ALERTS_SCRIPT_URL}?email=${encodeURIComponent(userEmail)}`);
      const json = await res.json();
      if (json && json.status === 'success') {
        liveJobCounts = json.countsByJob || {};
        myAppliedJobIds = json.appliedJobIds || [];
        decorateJobCardsWithStats();
      }
    } catch (e) {}
  }

  function updateCardCountDisplay(btn, count) {
    const card = btn.closest('div')?.parentElement || btn.parentElement;
    if (!card) return;
    const countEl = Array.from(card.querySelectorAll('span, div, p')).find(el =>
      el.children.length <= 1 && /^\s*\d+\s+Applied\s*$/i.test(el.textContent || '')
    );
    if (countEl) {
      countEl.innerHTML = `<i class="fa-solid fa-user-check" style="color:#0284c7;"></i> <strong>${count}</strong> Applied`;
    }
  }

  function decorateJobCardsWithStats() {
    injectSciFiButtonStyles();

    document.querySelectorAll('button[onclick*="openApplyModal"]').forEach(btn => {
      const onclickAttr = btn.getAttribute('onclick') || '';
      const match = onclickAttr.match(/openApplyModal\(\s*['"]?([^'",)]+)['"]?/);
      if (!match) return;
      const jobId = String(match[1]);
      const count = liveJobCounts[jobId] || 0;

      // Style sibling WhatsApp button in matching Sci-Fi Emerald look
      const btnRow = btn.parentElement;
      if (btnRow) {
        const waBtn = Array.from(btnRow.querySelectorAll('a, button')).find(el =>
          el !== btn && (el.textContent || '').toLowerCase().includes('whatsapp')
        );
        if (waBtn && !waBtn.classList.contains('ews-scifi-wa-btn')) {
          waBtn.classList.add('ews-scifi-wa-btn');
        }
      }

      if (count > 0) {
        updateCardCountDisplay(btn, count);
      }

      if (myAppliedJobIds.includes(jobId)) {
        btn.classList.add('ews-applied-state');
        btn.innerHTML = '<i class="fa-solid fa-circle-check" style="color:#5eead4;"></i> Applied ✓';
      } else if (!btn.disabled) {
        btn.classList.remove('ews-applied-state');
        if (!btn.dataset.ewsStyled) {
          btn.innerHTML = '<i class="fa-solid fa-bolt" style="color:#7dd3fc;"></i> Quick Apply';
          btn.dataset.ewsStyled = '1';
        }
      }
    });
  }

  // Allow both Direct Company & Manpower Supplier to fill job form on main page
  function enhanceMainPagePostJobForm() {
    if (isPrivetRcmPage() || document.getElementById('ewsMainPosterType')) return;

    const compInput = Array.from(document.querySelectorAll('input')).find(inp => {
      const ph = (inp.placeholder || '').toLowerCase();
      const id = (inp.id || '').toLowerCase();
      return (ph.includes('company') || id.includes('company')) && !id.includes('email');
    });
    if (!compInput) return;

    const wrapper = compInput.closest('div') || compInput.parentElement;
    const roleBox = document.createElement('div');
    roleBox.style.marginBottom = '10px';
    roleBox.innerHTML = `
      <label style="display:block;font-size:12px;font-weight:700;color:#1e293b;margin-bottom:5px;">
        Posting As (Company or Manpower)
      </label>
      <select id="ewsMainPosterType" style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;font-weight:600;background:#f8fafc;color:#0f172a;">
        <option value="Direct Company">🏢 Direct Company (Employer)</option>
        <option value="Manpower Supplier">👷 Manpower Supplier / Agency</option>
      </select>
    `;
    wrapper.parentNode.insertBefore(roleBox, wrapper);

    const typeSelect = document.getElementById('ewsMainPosterType');
    typeSelect.addEventListener('change', () => {
      compInput.placeholder = typeSelect.value === 'Manpower Supplier'
        ? 'Enter Manpower / Agency Name'
        : 'Enter Company Name';
    });

    if (!document.getElementById('ewsMainCompanyEmail')) {
      const emailBox = document.createElement('div');
      emailBox.style.marginTop = '10px';
      emailBox.innerHTML = `
        <label style="display:block;font-size:12px;font-weight:700;color:#1e293b;margin-bottom:5px;">
          Company / Manpower Email <span style="font-size:11px;color:#059669;">(For Applicant Alerts)</span>
        </label>
        <input type="email" id="ewsMainCompanyEmail" placeholder="e.g. hr@company.ae (Optional)"
          style="width:100%;padding:10px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;box-sizing:border-box;">
      `;
      wrapper.parentNode.insertBefore(emailBox, wrapper.nextSibling);
    }
  }

  async function getLoggedInWorkerProfile() {
    if (typeof _supabase === 'undefined') return null;
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session || !session.user) return null;

    const email = session.user.email;
    let cached = {};
    try {
      cached = JSON.parse(localStorage.getItem('selected_profile_data')) ||
               JSON.parse(localStorage.getItem('ews_cv_v3_' + email)) || {};
    } catch (e) {}

    if (cached && cached.email === email && cached.full_name) {
      return cached;
    }

    const { data: worker } = await _supabase
      .from('azad_workers')
      .select('*')
      .eq('email', email)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!worker) return { email: email, incomplete: true };

    let meta = {};
    try { meta = JSON.parse(localStorage.getItem('ews_cv_v3_' + email)) || {}; } catch (e) {}

    return {
      ...worker,
      ...meta,
      passport_available: meta.has_passport !== false ? 'Yes' : 'No',
      emirates_id_available: meta.has_emirates_id ? 'Yes' : 'No',
      driving_license: meta.has_license ? `Yes (${meta.license_country || 'UAE'} - ${meta.license_type || 'Light Vehicle'})` : 'No'
    };
  }

  async function findJobDetails(jobId, fallbackTitle) {
    let job = null;
    if (typeof allFetchedJobs !== 'undefined' && Array.isArray(allFetchedJobs)) {
      job = allFetchedJobs.find(j => String(j.id) === String(jobId));
    }
    if (!job && typeof _supabase !== 'undefined') {
      try {
        const { data } = await _supabase.from('job_vacancies').select('*').eq('id', jobId).maybeSingle();
        job = data;
      } catch (e) {}
    }
    job = job || {};
    return {
      id: String(jobId),
      title: fallbackTitle || job.job_title || job.title || 'Job Vacancy',
      company_name: job.company_name || job.employer_name || job.company || 'Company',
      company_email: job.company_email || job.email || job.contact_email || '',
      whatsapp: job.whatsapp_number || job.whatsapp || job.phone || job.contact_phone || ''
    };
  }

  async function sendApplicationToCompany(jobData, profile, btnEl) {
    const verifyUrl = `${window.location.origin}/my-profile.html?verify=${encodeURIComponent('EWS-ID-' + (profile.id || '2026'))}`;

    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" style="color:#7dd3fc;"></i> Applying...';
    }

    const resp = await fetch(JOB_ALERTS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        jobId: String(jobData.id),
        jobTitle: jobData.title,
        companyName: jobData.company_name,
        companyEmail: jobData.company_email,
        companyPhone: jobData.whatsapp,
        workerName: profile.full_name,
        workerEmail: profile.email,
        workerPhone: profile.phone_number,
        workerTrade: profile.trade,
        workerLocation: profile.location,
        visaStatus: profile.visa_status || 'Visit Visa (UAE)',
        gulfExp: profile.gulf_exp || 'UAE Experienced',
        passport: profile.passport_available || 'Yes',
        emiratesId: profile.emirates_id_available || 'No',
        drivingLicense: profile.driving_license || 'No',
        verifyUrl: verifyUrl
      })
    });
    const result = await resp.json();

    if (btnEl) btnEl.disabled = false;

    if (result.status === 'already_applied') {
      if (!myAppliedJobIds.includes(String(jobData.id))) {
        myAppliedJobIds.push(String(jobData.id));
        decorateJobCardsWithStats();
      }
      if (typeof showToast === 'function') showToast('Already applied for this job!');
      return;
    }

    if (!myAppliedJobIds.includes(String(jobData.id))) {
      myAppliedJobIds.push(String(jobData.id));
      liveJobCounts[String(jobData.id)] = (liveJobCounts[String(jobData.id)] || 0) + 1;
      decorateJobCardsWithStats();
    }

    if (typeof trackApplyClick === 'function') {
      try { trackApplyClick(Number(jobData.id) || jobData.id); } catch (e) {}
    }

    if (typeof showToast === 'function') {
      showToast(`Applied ✓ ${jobData.company_name} notified!`);
    }
  }

  const originalOpenApplyModal = window.openApplyModal;
  window.openApplyModal = async function (jobId, jobTitle) {
    const profile = await getLoggedInWorkerProfile();
    const clickedBtn = Array.from(document.querySelectorAll('button[onclick*="openApplyModal"]')).find(b => {
      const m = (b.getAttribute('onclick') || '').match(/openApplyModal\(\s*['"]?([^'",)]+)['"]?/);
      return m && String(m[1]) === String(jobId);
    });

    if (profile && !profile.incomplete) {
      if (myAppliedJobIds.includes(String(jobId))) {
        if (typeof showToast === 'function') showToast('Already applied ✓');
        return;
      }
      const jobData = await findJobDetails(jobId, jobTitle);
      try {
        await sendApplicationToCompany(jobData, profile, clickedBtn);
      } catch (err) {
        if (clickedBtn) {
          clickedBtn.disabled = false;
          clickedBtn.innerHTML = '<i class="fa-solid fa-bolt" style="color:#7dd3fc;"></i> Quick Apply';
        }
        if (typeof showToast === 'function') showToast('Could not send application. Please try again.', 'error');
      }
      return;
    }

    if (profile && profile.incomplete) {
      window.location.href = 'my-profile.html';
      return;
    }

    if (typeof originalOpenApplyModal === 'function') {
      originalOpenApplyModal(jobId, jobTitle);
    }
  };

  // =========================================================================
  // PART 2: PRIVET RCM (privet-rcm.html) - PRIVATE BADGES, EMAIL & APPLICANTS
  // =========================================================================
  function isPrivetRcmPage() {
    return (document.body.innerText || '').includes('Privet RCM') ||
           (document.body.innerText || '').includes('Smart AI Lead Parser');
  }

  function injectCrmCompanyAndManpowerFields() {
    if (!isPrivetRcmPage() || document.getElementById('crmPosterType')) return;

    const compInput = Array.from(document.querySelectorAll('input')).find(inp =>
      (inp.placeholder || '').toLowerCase().includes('company')
    );
    const phoneInput = Array.from(document.querySelectorAll('input')).find(inp =>
      (inp.placeholder || '').toLowerCase().includes('phone')
    );

    if (compInput) {
      const compWrapper = compInput.closest('div') || compInput.parentElement;
      const roleDiv = document.createElement('div');
      roleDiv.style.marginBottom = '12px';
      roleDiv.innerHTML = `
        <label style="display:block;font-size:13px;font-weight:700;color:#1e293b;margin-bottom:6px;">
          Client Type (Private Tag)
        </label>
        <select id="crmPosterType" style="width:100%;padding:11px 13px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;font-weight:600;background:#f8fafc;color:#0f172a;">
          <option value="Direct Company">🏢 Direct Company</option>
          <option value="Manpower Supplier">👷 Manpower Supplier</option>
        </select>
      `;
      compWrapper.parentNode.insertBefore(roleDiv, compWrapper);

      const roleSelect = document.getElementById('crmPosterType');
      roleSelect.addEventListener('change', () => {
        compInput.placeholder = roleSelect.value === 'Manpower Supplier'
          ? 'Manpower / Agency Name'
          : 'Company Name';
      });
    }

    if (phoneInput && !document.getElementById('crmCompanyEmail')) {
      const phoneWrapper = phoneInput.closest('div') || phoneInput.parentElement;
      const emailDiv = document.createElement('div');
      emailDiv.style.marginTop = '12px';
      emailDiv.innerHTML = `
        <label style="display:block;font-size:13px;font-weight:700;color:#1e293b;margin-bottom:6px;">
          Company / Manpower Email <span style="font-size:11px;font-weight:600;color:#059669;">(For Instant Applicant Alerts)</span>
        </label>
        <input type="email" id="crmCompanyEmail" placeholder="e.g. hr@company.ae (Optional)"
          style="width:100%;padding:11px 13px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px;box-sizing:border-box;background:#ffffff;">
      `;
      phoneWrapper.parentNode.insertBefore(emailDiv, phoneWrapper.nextSibling);

      const parseTextarea = document.querySelector('textarea');
      if (parseTextarea) {
        const extractEmailAndRole = () => {
          const txt = parseTextarea.value || '';
          const match = txt.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
          const emailField = document.getElementById('crmCompanyEmail');
          if (match && emailField && !emailField.value) {
            emailField.value = match[0].toLowerCase();
          }
          const roleField = document.getElementById('crmPosterType');
          if (roleField && /manpower|supply|agency|outsourc/i.test(txt)) {
            roleField.value = 'Manpower Supplier';
          }
        };
        parseTextarea.addEventListener('input', extractEmailAndRole);
        document.querySelectorAll('button').forEach(btn => {
          if ((btn.innerText || '').includes('Magic Parse')) {
            btn.addEventListener('click', () => setTimeout(extractEmailAndRole, 100));
          }
        });
      }
    }
  }

  // Intercept Supabase job_vacancies POST from BOTH index.html & privet-rcm.html
  const origFetch = window.fetch;
  window.fetch = async function (resource, init) {
    const urlStr = typeof resource === 'string' ? resource : (resource && resource.url) || '';

    if (urlStr.includes('/rest/v1/job_vacancies') && init && (init.method || '').toUpperCase() === 'POST' && init.body) {
      const crmEmail = document.getElementById('crmCompanyEmail')?.value.trim() || '';
      const mainEmail = document.getElementById('ewsMainCompanyEmail')?.value.trim() || '';
      const emailVal = crmEmail || mainEmail;

      const crmType = document.getElementById('crmPosterType')?.value || '';
      const mainType = document.getElementById('ewsMainPosterType')?.value || '';
      const posterTypeVal = crmType || mainType || 'Direct Company';

      try {
        const parsed = JSON.parse(init.body);
        const enrichRow = (row) => {
          if (emailVal) row.company_email = emailVal;
          row.poster_type = posterTypeVal;
        };
        if (Array.isArray(parsed)) parsed.forEach(enrichRow);
        else if (parsed && typeof parsed === 'object') enrichRow(parsed);
        init.body = JSON.stringify(parsed);
      } catch (e) {}
    }
    return origFetch.apply(this, arguments);
  };

  let jobPosterMap = {};

  async function renderPrivatePostedJobsPanel() {
    if (!isPrivetRcmPage() || document.getElementById('ewsPrivateJobsCard')) return;

    const mainContainer = document.querySelector('main, .container, body');
    if (!mainContainer) return;

    const card = document.createElement('div');
    card.id = 'ewsPrivateJobsCard';
    card.style.cssText = 'max-width:480px;margin:18px auto 14px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:16px;padding:16px;box-shadow:0 4px 14px rgba(15,23,42,0.06);font-family:Inter,Arial,sans-serif;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:#061b3a;">🔒 Posted Jobs Source (Private View)</div>
          <div style="font-size:11px;color:#64748b;">Only visible to you: Direct Company vs Manpower</div>
        </div>
        <button type="button" id="refreshPrivateJobsBtn" class="ews-scifi-apply-btn" style="padding:7px 13px;font-size:11px;cursor:pointer;">
          Refresh
        </button>
      </div>
      <div id="ewsPrivateJobsList" style="font-size:12px;color:#475569;text-align:center;padding:10px 0;">
        Loading job sources...
      </div>
    `;

    const lastCard = Array.from(document.querySelectorAll('div')).find(d => d.contains(document.getElementById('crmCompanyEmail')));
    if (lastCard && lastCard.parentNode) {
      lastCard.parentNode.insertBefore(card, lastCard.nextSibling);
    } else {
      mainContainer.appendChild(card);
    }

    document.getElementById('refreshPrivateJobsBtn').addEventListener('click', loadPrivateJobsData);
    await loadPrivateJobsData();
  }

  async function loadPrivateJobsData() {
    const listBox = document.getElementById('ewsPrivateJobsList');
    if (!listBox) return;

    if (typeof _supabase === 'undefined') {
      listBox.innerHTML = 'Database not connected on this view.';
      return;
    }

    try {
      const { data: jobs, error } = await _supabase
        .from('job_vacancies')
        .select('id, job_title, title, company_name, poster_type, company_email, created_at')
        .order('created_at', { ascending: false })
        .limit(15);

      if (error || !jobs || jobs.length === 0) {
        listBox.innerHTML = 'No jobs found.';
        return;
      }

      jobs.forEach(j => {
        const pType = (j.poster_type || '').toLowerCase();
        const isManpower = pType.includes('manpower') || (j.company_name || '').toLowerCase().includes('manpower');
        jobPosterMap[String(j.id)] = isManpower ? 'Manpower Supplier' : 'Direct Company';
      });

      listBox.innerHTML = jobs.map(j => {
        const isManpower = jobPosterMap[String(j.id)] === 'Manpower Supplier';
        const badgeHtml = isManpower
          ? `<span style="font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;padding:2px 7px;border-radius:6px;">👷 Manpower Supplier</span>`
          : `<span style="font-size:10px;font-weight:700;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;padding:2px 7px;border-radius:6px;">🏢 Direct Company</span>`;

        return `
          <div style="text-align:left;border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;padding:9px 11px;margin-bottom:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div style="font-size:12.5px;font-weight:700;color:#061b3a;">${j.job_title || j.title || 'Job'}</div>
              <div style="font-size:11px;color:#475569;">${j.company_name || '-'} ${j.company_email ? '• ' + j.company_email : ''}</div>
            </div>
            <div style="flex-shrink:0;">${badgeHtml}</div>
          </div>
        `;
      }).join('');
    } catch (e) {
      listBox.innerHTML = 'Could not load job sources.';
    }
  }

  async function renderCrmApplicantsPanel() {
    if (!isPrivetRcmPage() || document.getElementById('ewsCrmApplicantsCard')) return;

    const mainContainer = document.querySelector('main, .container, body');
    if (!mainContainer) return;

    const card = document.createElement('div');
    card.id = 'ewsCrmApplicantsCard';
    card.style.cssText = 'max-width:480px;margin:14px auto 32px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:16px;padding:16px;box-shadow:0 4px 14px rgba(15,23,42,0.06);font-family:Inter,Arial,sans-serif;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:#061b3a;">🔥 Interested Job Applicants</div>
          <div style="font-size:11px;color:#64748b;">Workers who clicked Quick Apply on your jobs</div>
        </div>
        <button type="button" id="refreshApplicantsBtn" class="ews-scifi-apply-btn" style="padding:7px 13px;font-size:11px;cursor:pointer;">
          Refresh
        </button>
      </div>
      <div id="ewsApplicantsList" style="font-size:12px;color:#475569;text-align:center;padding:14px 0;">
        Loading interested workers...
      </div>
    `;

    const privateJobsCard = document.getElementById('ewsPrivateJobsCard');
    if (privateJobsCard && privateJobsCard.parentNode) {
      privateJobsCard.parentNode.insertBefore(card, privateJobsCard.nextSibling);
    } else {
      mainContainer.appendChild(card);
    }

    document.getElementById('refreshApplicantsBtn').addEventListener('click', loadApplicantsData);
    loadApplicantsData();
  }

  async function loadApplicantsData() {
    const listBox = document.getElementById('ewsApplicantsList');
    if (!listBox) return;
    listBox.innerHTML = 'Syncing applications...';

    try {
      const res = await origFetch(`${JOB_ALERTS_SCRIPT_URL}?action=get_all_applications`);
      const json = await res.json();

      const counts = (json && json.countsByJob) ? json.countsByJob : {};
      const apps = (json && json.allApplications) ? json.allApplications : [];

      if (apps.length === 0) {
        const totalCount = Object.values(counts).reduce((a, b) => a + b, 0);
        listBox.innerHTML = totalCount > 0
          ? `<div style="font-weight:700;color:#061b3a;">Total Applications Recorded: ${totalCount}</div><div style="font-size:11px;margin-top:4px;">Open your Google Sheet (<b>Job_Applications</b> tab) for full candidate details.</div>`
          : 'No applications yet. Once a worker clicks Quick Apply, they will appear here instantly.';
        return;
      }

      listBox.innerHTML = apps.slice(0, 25).map(app => {
        const cleanWa = String(app.workerPhone || '').replace(/[^0-9]/g, '');
        const waHref = cleanWa ? `https://wa.me/${cleanWa}` : '#';
        const sourceType = jobPosterMap[String(app.jobId)] || ((app.companyName || '').toLowerCase().includes('manpower') ? 'Manpower Supplier' : 'Direct Company');
        const sourceBadge = sourceType === 'Manpower Supplier'
          ? `<span style="font-size:9.5px;font-weight:700;background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:5px;">👷 Manpower</span>`
          : `<span style="font-size:9.5px;font-weight:700;background:#dbeafe;color:#1e40af;padding:1px 6px;border-radius:5px;">🏢 Company</span>`;

        return `
          <div style="text-align:left;border:1px solid #e2e8f0;background:#f8fafc;border-radius:12px;padding:11px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <strong style="font-size:13px;color:#061b3a;">${app.workerName || 'Candidate'}</strong>
              <span style="font-size:10px;font-weight:700;background:#e2e8f0;color:#1e293b;padding:2px 7px;border-radius:6px;">${app.workerTrade || ''}</span>
            </div>
            <div style="font-size:11px;color:#334155;margin-top:4px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span>Applied for: <strong>${app.jobTitle || 'Job'}</strong> (${app.companyName || ''})</span>
              ${sourceBadge}
            </div>
            <div style="font-size:10.5px;color:#64748b;margin-top:3px;">
              📍 ${app.workerLocation || '-'} • 🛂 ${app.visaStatus || '-'} • 📄 Passport: ${app.passport || 'Yes'} | EID: ${app.emiratesId || 'No'}
            </div>
            <div style="display:flex;gap:8px;margin-top:9px;">
              ${cleanWa ? `<a href="${waHref}" target="_blank" class="ews-scifi-wa-btn" style="flex:1;text-align:center;text-decoration:none;font-size:11px;padding:7px;">WhatsApp</a>` : ''}
              ${app.verifyUrl ? `<a href="${app.verifyUrl}" target="_blank" class="ews-scifi-apply-btn" style="flex:1;text-align:center;text-decoration:none;font-size:11px;padding:7px;">Verify ID</a>` : ''}
            </div>
          </div>
        `;
      }).join('');
    } catch (e) {
      listBox.innerHTML = 'Could not load applications right now.';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectSciFiButtonStyles();
    if (isPrivetRcmPage()) {
      setTimeout(async () => {
        injectCrmCompanyAndManpowerFields();
        await renderPrivatePostedJobsPanel();
        renderCrmApplicantsPanel();
      }, 600);
    } else {
      setTimeout(() => {
        enhanceMainPagePostJobForm();
        decorateJobCardsWithStats();
        syncJobApplicationStats();
      }, 1000);
      setInterval(() => {
        enhanceMainPagePostJobForm();
        decorateJobCardsWithStats();
      }, 2200);
    }
  });
})();
