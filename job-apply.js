(function () {
  const JOB_ALERTS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwnuZhArkBqlDhcYncIgOs9r0PCS5FuGVza2NIxFOzRzhs1-lYZ66T8n5RZMthCn1YPcQ/exec';
  const ADMIN_FALLBACK_EMAIL = 'mohdmanjur021@gmail.com';
  const PORTAL_BASE_URL = 'https://eliteworkforceservice.com';

  let liveJobCounts = {};
  let myAppliedJobIds = [];
  let cachedAiJobs = [];
  let crmLatestAiJobs = [];

  function getDbClient() {
    if (typeof getSupabaseClient === 'function') {
      const c = getSupabaseClient();
      if (c) return c;
    }
    if (typeof _supabase !== 'undefined' && _supabase) return _supabase;
    if (typeof supabaseClient !== 'undefined' && supabaseClient) return supabaseClient;
    if (typeof sb !== 'undefined' && sb) return sb;
    if (window._supabase) return window._supabase;
    if (window.supabase && typeof window.supabase.createClient === 'function') {
      window._supabase = window.supabase.createClient(
        'https://maakqzczkhkoimlmnvws.supabase.co',
        'sb_publishable_kiZxMM-2_11uQA_GQctlxw_DoEo_pu1'
      );
      return window._supabase;
    }
    return null;
  }

  async function waitForDbClient(maxTries = 15) {
    for (let i = 0; i < maxTries; i++) {
      const db = getDbClient();
      if (db) return db;
      await new Promise(r => setTimeout(r, 300));
    }
    return null;
  }

  function safeAttrId(val) {
    return String(val ?? '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function formatUaeWhatsApp(rawPhone) {
    let digits = String(rawPhone || '').replace(/[^0-9]/g, '');
    if (digits.startsWith('00971')) digits = digits.slice(2);
    else if (digits.startsWith('05') && digits.length === 10) digits = '971' + digits.slice(1);
    else if (digits.startsWith('5') && digits.length === 9) digits = '971' + digits;
    return digits.length >= 11 && digits.startsWith('971') ? digits : (digits.length >= 9 ? digits : '');
  }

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

      .ews-post-job-trigger {
        background: linear-gradient(135deg, #b45309 0%, #d97706 55%, #f59e0b 100%) !important;
        color: #ffffff !important;
        border: 1px solid #fde68a !important;
        border-radius: 10px !important;
        padding: 8px 13px !important;
        font-size: 12px !important;
        font-weight: 800 !important;
        cursor: pointer !important;
        box-shadow: 0 4px 12px rgba(217, 119, 6, 0.3) !important;
        white-space: nowrap !important;
      }

      .ews-ai-pill,
      .ews-ai-type-pill {
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 11.5px;
        font-weight: 700;
        border: 1px solid #cbd5e1;
        background: #f8fafc;
        color: #334155;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.15s ease;
      }
      .ews-ai-pill.active,
      .ews-ai-type-pill.active {
        background: linear-gradient(135deg, #061b3a 0%, #0284c7 100%);
        color: #ffffff;
        border-color: #38bdf8;
        box-shadow: 0 2px 8px rgba(2, 132, 199, 0.3);
      }
    `;
    document.head.appendChild(style);
  }

  // =========================================================================
  // NORMALIZE JOB TYPE: NON-DAILY JOBS AUTOMATICALLY GO TO PERMANENT JOBS
  // =========================================================================
  function isDailyJobType(rawTypeOrText) {
    const t = String(rawTypeOrText || '').toLowerCase();
    const hasMonthlySalary = /\b[1-9][0-9]{3}\b/.test(t) && !t.includes('per day') && !t.includes('/day') && !t.includes('daily');
    if (hasMonthlySalary && !t.includes('shutdown') && !t.includes('short term') && !t.includes('short-term')) {
      return false;
    }
    return (
      t.includes('daily') ||
      t.includes('per day') ||
      t.includes('/day') ||
      t.includes('short term') ||
      t.includes('short-term') ||
      t.includes('shutdown') ||
      t.includes('immediate helper') ||
      t.includes('immediate joining')
    );
  }

  function normalizeJobListToDailyOrPermanent() {
    if (typeof allFetchedJobs !== 'undefined' && Array.isArray(allFetchedJobs)) {
      allFetchedJobs.forEach(job => {
        const rawType = job.job_type || job.category_type || job.work_type || job.type || '';
        if (!isDailyJobType(`${rawType} ${job.job_title || job.title || ''} ${job.salary || ''}`)) {
          job.job_type = 'Permanent Job';
          job.category_type = 'Permanent Jobs';
          job.work_type = 'Permanent';
        } else {
          job.job_type = 'Daily Work';
          job.category_type = 'Daily Work';
          job.work_type = 'Daily';
        }
      });
    }
  }

  function hookCategoryFilter() {
    if (typeof window.filterJobCategory === 'function' && !window.filterJobCategory._ewsHooked) {
      const origFilter = window.filterJobCategory;
      window.filterJobCategory = function (cat, btn) {
        normalizeJobListToDailyOrPermanent();
        return origFilter.apply(this, arguments);
      };
      window.filterJobCategory._ewsHooked = true;
    }
  }

  // =========================================================================
  // SAFE CLEANUP FOR BROKEN SCRAPER CARDS
  // =========================================================================
  function isBrokenScraperText(txt) {
    const lower = String(txt || '').toLowerCase();
    return (
      lower.includes('location_new') ||
      lower.includes('salarynew') ||
      lower.includes('commitmentfull') ||
      lower.includes('yearsgender') ||
      lower.includes('other - benefits included')
    );
  }

  function restylePublicJobCardsToAiStyle() {
    if (isPrivetRcmPage()) return;
    normalizeJobListToDailyOrPermanent();
    hookCategoryFilter();

    document.querySelectorAll('button[onclick*="openApplyModal"]').forEach(btn => {
      if (btn.closest('#ewsAiJobsSection')) return;
      const card = btn.closest('.job-card, [class*="card"], div');
      if (card && isBrokenScraperText(card.innerText || '')) {
        card.style.display = 'none';
      }
    });
  }

  // =========================================================================
  // PART 1: MAIN PAGE (index.html) - 1-CLICK APPLY + PUBLIC POST JOB MODAL
  // =========================================================================
  async function syncJobApplicationStats() {
    try {
      let userEmail = '';
      const db = getDbClient();
      if (db && db.auth) {
        const { data: { session } } = await db.auth.getSession();
        if (session && session.user) userEmail = session.user.email;
      }

      const res = await fetch(`${JOB_ALERTS_SCRIPT_URL}?email=${encodeURIComponent(userEmail)}`);
      const json = await res.json();
      if (json && json.status === 'success') {
        liveJobCounts = json.countsByJob || {};
        myAppliedJobIds = json.appliedJobIds || [];
        decorateJobCardsWithStats();
        renderFilteredAiJobs();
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
    restylePublicJobCardsToAiStyle();

    document.querySelectorAll('button[onclick*="openApplyModal"]').forEach(btn => {
      const onclickAttr = btn.getAttribute('onclick') || '';
      const match = onclickAttr.match(/openApplyModal\(\s*['"]?([^'",)]+)['"]?/);
      if (!match) return;
      const jobId = String(match[1]);
      const count = liveJobCounts[jobId] || 0;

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

  function injectPublicPostJobModal() {
    if (isPrivetRcmPage() || document.getElementById('ewsPublicPostJobModal')) return;

    const modal = document.createElement('div');
    modal.id = 'ewsPublicPostJobModal';
    modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(4,15,36,0.78);z-index:99999;align-items:center;justify-content:center;padding:14px;font-family:Inter,Arial,sans-serif;';
    modal.innerHTML = `
      <div style="background:#ffffff;width:100%;max-width:440px;border-radius:18px;padding:18px;box-shadow:0 20px 45px rgba(0,0,0,0.35);border:1px solid #93c5fd;max-height:92vh;overflow-y:auto;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
          <div>
            <div style="font-size:16px;font-weight:800;color:#061b3a;">➕ Post a Job Vacancy (Free)</div>
            <div style="font-size:11px;color:#059669;font-weight:700;">Goes live after quick Admin approval & boost</div>
          </div>
          <button type="button" onclick="ewsClosePostJobModal()" style="background:#f1f5f9;border:0;width:30px;height:30px;border-radius:50%;font-weight:800;cursor:pointer;color:#334155;">✕</button>
        </div>

        <form id="ewsPublicPostJobForm" onsubmit="ewsSubmitPublicJob(event)">
          <div style="margin-bottom:9px;">
            <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Posting As</label>
            <select id="pubJobPosterType" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;font-weight:600;background:#f8fafc;">
              <option value="Direct Company">🏢 Direct Company (Employer)</option>
              <option value="Manpower Supplier">👷 Manpower Supplier / Agency</option>
            </select>
          </div>

          <div style="margin-bottom:9px;">
            <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Company / Agency Name *</label>
            <input type="text" id="pubJobCompany" required placeholder="e.g. Al Noor Electromechanical LLC" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;box-sizing:border-box;">
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px;">
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Trade / Job Title *</label>
              <input type="text" id="pubJobTitle" required placeholder="e.g. 5 Electricians" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Job Type *</label>
              <select id="pubJobType" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;font-weight:700;color:#0284c7;background:#f8fafc;">
                <option value="daily">⚡ Daily Work</option>
                <option value="permanent">💼 Permanent Job</option>
              </select>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px;">
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Emirate / Location *</label>
              <select id="pubJobLocation" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;background:#f8fafc;">
                <option value="Dubai">Dubai</option>
                <option value="Ajman">Ajman</option>
                <option value="Sharjah">Sharjah</option>
                <option value="Abu Dhabi">Abu Dhabi</option>
                <option value="Ras Al Khaimah">Ras Al Khaimah</option>
                <option value="Fujairah">Fujairah</option>
                <option value="Umm Al Quwain">Umm Al Quwain</option>
              </select>
            </div>
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Salary / Daily Rate *</label>
              <input type="text" id="pubJobSalary" required placeholder="e.g. AED 120/day or 2200/mo" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;box-sizing:border-box;">
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:9px;">
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">WhatsApp / Phone *</label>
              <input type="tel" id="pubJobPhone" required placeholder="e.g. 971501234567" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;box-sizing:border-box;">
            </div>
            <div>
              <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Company Email</label>
              <input type="email" id="pubJobEmail" placeholder="hr@company.ae" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:13px;box-sizing:border-box;">
            </div>
          </div>

          <div style="margin-bottom:12px;">
            <label style="display:block;font-size:11.5px;font-weight:700;color:#1e293b;margin-bottom:4px;">Duty Hours, Visa & Facilities</label>
            <textarea id="pubJobDesc" rows="2" placeholder="e.g. 8 hrs duty + OT, Free accommodation & transport, Azad/Visit visa accepted" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:9px;font-size:12.5px;box-sizing:border-box;"></textarea>
          </div>

          <button type="submit" id="pubJobSubmitBtn" class="ews-scifi-apply-btn" style="width:100%;padding:11px;font-size:13.5px;cursor:pointer;">
            Submit Job for Approval
          </button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) window.ewsClosePostJobModal();
    });
  }

  window.ewsOpenPostJobModal = function () {
    injectPublicPostJobModal();
    const modal = document.getElementById('ewsPublicPostJobModal');
    if (modal) modal.style.display = 'flex';
  };

  window.ewsClosePostJobModal = function () {
    const modal = document.getElementById('ewsPublicPostJobModal');
    if (modal) modal.style.display = 'none';
  };

  window.ewsSubmitPublicJob = async function (e) {
    e.preventDefault();
    const db = getDbClient();
    if (!db) return;

    const btn = document.getElementById('pubJobSubmitBtn');
    btn.disabled = true;
    btn.textContent = 'Submitting...';

    const posterType = document.getElementById('pubJobPosterType').value;
    const companyName = document.getElementById('pubJobCompany').value.trim();
    const rawTitle = document.getElementById('pubJobTitle').value.trim();
    const jobType = document.getElementById('pubJobType').value;
    const location = document.getElementById('pubJobLocation').value;
    const salary = document.getElementById('pubJobSalary').value.trim();
    const phone = document.getElementById('pubJobPhone').value.trim();
    const companyEmail = document.getElementById('pubJobEmail').value.trim();
    const desc = document.getElementById('pubJobDesc').value.trim();

    try {
      const { error } = await db.from('job_vacancies').insert([{
        title: `${rawTitle} - ${companyName}`,
        company_name: companyName,
        company_email: companyEmail || null,
        poster_type: posterType,
        job_type: jobType,
        location: location,
        salary: salary,
        phone: phone,
        description: desc || `${rawTitle} required in ${location}. Salary: ${salary}.`,
        status: 'pending',
        is_boosted: false
      }]);

      if (error) throw error;

      document.getElementById('ewsPublicPostJobForm').reset();
      window.ewsClosePostJobModal();
      if (typeof showToast === 'function') {
        showToast('✅ Job submitted! Live after admin approval.');
      } else {
        alert('✅ Job submitted! It will go live on the board right after Admin approval.');
      }
    } catch (err) {
      if (typeof showToast === 'function') {
        showToast('Error: ' + err.message, 'error');
      } else {
        alert('Could not post job: ' + err.message);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = 'Submit Job for Approval';
    }
  };

  function enhanceMainPagePostJobForm() {
    if (isPrivetRcmPage() || document.getElementById('ewsMainPosterType')) return;

    const compInput = Array.from(document.querySelectorAll('input')).find(inp => {
      const ph = (inp.placeholder || '').toLowerCase();
      const id = (inp.id || '').toLowerCase();
      return (ph.includes('company') || id.includes('company')) && !id.includes('email') && !inp.closest('#ewsPublicPostJobModal');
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
    const db = getDbClient();
    if (!db || !db.auth) return null;
    const { data: { session } } = await db.auth.getSession();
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

    const { data: worker } = await db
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
    const idStr = String(jobId);
    const db = getDbClient();

    if (idStr.startsWith('ai_')) {
      const rawId = idStr.replace('ai_', '');
      let aiJob = cachedAiJobs.find(j => String(j.id) === rawId && j._source === 'AI');
      if (!aiJob && db) {
        try {
          const { data } = await db.from('ai_jobs').select('*').eq('id', rawId).maybeSingle();
          aiJob = data;
        } catch (e) {}
      }
      aiJob = aiJob || {};
      return {
        id: idStr,
        title: fallbackTitle || aiJob.title || 'UAE AI Verified Vacancy',
        company_name: aiJob.company || 'UAE Employer',
        company_email: aiJob.company_email || '',
        whatsapp: aiJob.contact || '',
        apply_url: aiJob.apply_url || ''
      };
    }

    let job = null;
    if (typeof allFetchedJobs !== 'undefined' && Array.isArray(allFetchedJobs)) {
      job = allFetchedJobs.find(j => String(j.id) === idStr);
    }
    if (!job && db) {
      try {
        const { data } = await db.from('job_vacancies').select('*').eq('id', jobId).maybeSingle();
        job = data;
      } catch (e) {}
    }
    job = job || {};
    return {
      id: idStr,
      title: fallbackTitle || job.job_title || job.title || 'Job Vacancy',
      company_name: job.company_name || job.employer_name || job.company || 'Company',
      company_email: job.company_email || job.email || job.contact_email || '',
      whatsapp: job.whatsapp_number || job.whatsapp || job.phone || job.contact_phone || '',
      apply_url: job.apply_url || ''
    };
  }

  async function sendApplicationToCompany(jobData, profile, btnEl) {
    const verifyUrl = `${PORTAL_BASE_URL}/my-profile.html?verify=${encodeURIComponent('EWS-ID-' + (profile.id || '2026'))}`;
    const targetEmail = (jobData.company_email || '').trim() || ADMIN_FALLBACK_EMAIL;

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
        companyEmail: targetEmail,
        hasDirectCompanyEmail: Boolean(jobData.company_email),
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
        renderFilteredAiJobs();
      }
      if (typeof showToast === 'function') showToast('Already applied for this job!');
      return;
    }

    if (!myAppliedJobIds.includes(String(jobData.id))) {
      myAppliedJobIds.push(String(jobData.id));
      liveJobCounts[String(jobData.id)] = (liveJobCounts[String(jobData.id)] || 0) + 1;
      decorateJobCardsWithStats();
      renderFilteredAiJobs();
    }

    if (typeof trackApplyClick === 'function' && !String(jobData.id).startsWith('ai_')) {
      try { trackApplyClick(Number(jobData.id) || jobData.id); } catch (e) {}
    }

    if (!jobData.company_email) {
      const cleanWa = formatUaeWhatsApp(jobData.whatsapp);
      if (cleanWa.length >= 9) {
        const waMsg = encodeURIComponent(
          `Assalam Alaikum / Hello, I applied via Elite Workforce Solutions for *${jobData.title}*.\nName: ${profile.full_name}\nTrade: ${profile.trade}\nVisa: ${profile.visa_status || 'UAE'}\nProfile: ${verifyUrl}`
        );
        if (typeof showToast === 'function') showToast('Applied ✓ Opening employer WhatsApp...');
        setTimeout(() => window.open(`https://wa.me/${cleanWa}?text=${waMsg}`, '_blank'), 600);
        return;
      }
      if (jobData.apply_url && /^https?:\/\//i.test(jobData.apply_url)) {
        if (typeof showToast === 'function') showToast('Applied ✓ Opening employer portal...');
        setTimeout(() => window.open(jobData.apply_url, '_blank'), 600);
        return;
      }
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
  // PART 2: PRIVET RCM (privet-rcm.html) - AI JOBS + PENDING APPROVAL + CRM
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
          if (emailVal && !row.company_email) row.company_email = emailVal;
          if (!row.poster_type) row.poster_type = posterTypeVal;
          const existingType = `${row.job_type || ''} ${row.job_title || row.title || ''} ${row.salary || ''}`;
          if (!isDailyJobType(existingType)) {
            row.job_type = 'Permanent Job';
          }
        };
        if (Array.isArray(parsed)) parsed.forEach(enrichRow);
        else if (parsed && typeof parsed === 'object') enrichRow(parsed);
        init.body = JSON.stringify(parsed);
      } catch (e) {}
    }
    return origFetch.apply(this, arguments);
  };

  // =========================================================================
  // 1-CLICK SOCIAL POSTER BANNER / CARD GENERATOR (1080x1080 PNG + CAPTION)
  // =========================================================================
  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let lineCount = 0;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      if (ctx.measureText(testLine).width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, y);
        line = words[n] + ' ';
        y += lineHeight;
        lineCount++;
        if (maxLines && lineCount >= maxLines - 1) {
          ctx.fillText(line.trim(), x, y);
          return y + lineHeight;
        }
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, y);
    return y + lineHeight;
  }

  window.ewsGenerateSocialPoster = function (singleJobId) {
    const previewBox = document.getElementById('crmAiPosterPreviewWrap');
    const previewImg = document.getElementById('crmAiPosterPreviewImg');
    const captionBox = document.getElementById('crmAiSocialCaptionBox');
    if (!previewBox || !previewImg) return;

    let selectedJobs = [];
    let isSingleMode = false;

    if (singleJobId) {
      const found = crmLatestAiJobs.find(j => String(j.id) === String(singleJobId));
      if (found) {
        selectedJobs = [found];
        isSingleMode = true;
      }
    }
    if (selectedJobs.length === 0) {
      const liveOnes = crmLatestAiJobs.filter(j => (j.status || 'approved') === 'approved');
      selectedJobs = (liveOnes.length > 0 ? liveOnes : crmLatestAiJobs).slice(0, 5);
    }

    if (selectedJobs.length === 0) {
      alert('No AI jobs loaded yet to create a poster.');
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1080);
    bgGrad.addColorStop(0, '#040f24');
    bgGrad.addColorStop(0.5, '#07224d');
    bgGrad.addColorStop(1, '#03132e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx <= 1080; gx += 60) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, 1080); ctx.stroke();
    }
    for (let gy = 0; gy <= 1080; gy += 60) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(1080, gy); ctx.stroke();
    }

    const glow = ctx.createRadialGradient(880, 160, 20, 880, 160, 380);
    glow.addColorStop(0, 'rgba(2, 132, 199, 0.35)');
    glow.addColorStop(1, 'rgba(2, 132, 199, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1080, 1080);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 4;
    drawRoundedRect(ctx, 28, 28, 1024, 1024, 32);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 26px Arial, sans-serif';
    ctx.fillText('ELITE WORKFORCE SOLUTIONS', 64, 96);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 20px Arial, sans-serif';
    ctx.fillText('UAE SKILLED & TECHNICAL MANPOWER PORTAL', 64, 128);

    drawRoundedRect(ctx, 745, 66, 270, 52, 26);
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px Arial, sans-serif';
    ctx.fillText('✓ ZERO AGENCY FEE', 772, 99);

    ctx.fillStyle = '#facc15';
    ctx.font = '900 46px Arial, sans-serif';
    ctx.fillText(isSingleMode ? 'URGENT UAE VACANCY' : 'URGENT HIRING IN UAE', 64, 205);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 24px Arial, sans-serif';
    const todayStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    ctx.fillText(`Daily Basis & Permanent Company Jobs  •  ${todayStr}`, 64, 244);

    if (isSingleMode) {
      const job = selectedJobs[0];
      const isDaily = isDailyJobType(`${job.type || ''} ${job.title || ''} ${job.salary || ''}`);

      drawRoundedRect(ctx, 64, 285, 952, 585, 28);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 3;
      ctx.stroke();

      drawRoundedRect(ctx, 100, 325, 250, 48, 14);
      ctx.fillStyle = isDaily ? '#f59e0b' : '#0284c7';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px Arial, sans-serif';
      ctx.fillText(isDaily ? '⚡ DAILY WORK' : '💼 PERMANENT JOB', 124, 356);

      drawRoundedRect(ctx, 370, 325, 320, 48, 14);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.font = '700 21px Arial, sans-serif';
      ctx.fillText(String(job.category || 'Technical Trade').toUpperCase(), 392, 356);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px Arial, sans-serif';
      let nextY = wrapCanvasText(ctx, job.title || 'UAE Technical Vacancy', 100, 435, 880, 54, 2);

      ctx.fillStyle = '#7dd3fc';
      ctx.font = '800 30px Arial, sans-serif';
      ctx.fillText(`🏢  ${job.company || 'Direct UAE Employer'}`, 100, nextY + 25);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 28px Arial, sans-serif';
      ctx.fillText(`📍  Location: ${job.emirate || 'UAE'} (${job.location || 'Direct Site'})`, 100, nextY + 95);
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`💰  Salary: ${job.salary || 'As per UAE labor standards'}`, 100, nextY + 155);
      ctx.fillStyle = '#fde047';
      ctx.fillText(`📞  Contact: ${job.contact || 'Apply Direct on Portal'}`, 100, nextY + 215);

      if (captionBox) {
        captionBox.value =
          `🚨 URGENT UAE JOB: ${job.title} (${isDaily ? 'Daily Work' : 'Permanent Job'})\n` +
          `🏢 Company: ${job.company || 'UAE Employer'}\n` +
          `📍 Location: ${job.emirate || 'UAE'} - ${job.location || ''}\n` +
          `💰 Salary: ${job.salary || 'Attractive UAE Package'}\n` +
          `📞 Contact: ${job.contact || 'Quick Apply on Portal'}\n\n` +
          `✅ 100% Free Direct Apply (Zero Agent Fee) 👇\n` +
          `👉 ${PORTAL_BASE_URL}/\n\n` +
          `#UAEJobs #DubaiJobs #AjmanJobs #SharjahJobs #AbuDhabiJobs #DailyWorkUAE #EliteWorkforceSolutions`;
      }
    } else {
      let startY = 278;
      const cardH = 112;
      selectedJobs.forEach((job) => {
        const isDaily = isDailyJobType(`${job.type || ''} ${job.title || ''} ${job.salary || ''}`);
        drawRoundedRect(ctx, 64, startY, 952, cardH, 18);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = isDaily ? '#f59e0b' : '#38bdf8';
        drawRoundedRect(ctx, 64, startY, 12, cardH, 6);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 26px Arial, sans-serif';
        const titleTrim = String(job.title || 'UAE Vacancy').slice(0, 42);
        ctx.fillText(titleTrim, 96, startY + 42);

        drawRoundedRect(ctx, 795, startY + 16, 198, 36, 10);
        ctx.fillStyle = isDaily ? 'rgba(245, 158, 11, 0.25)' : 'rgba(2, 132, 199, 0.32)';
        ctx.fill();
        ctx.fillStyle = isDaily ? '#fde68a' : '#bae6fd';
        ctx.font = '800 18px Arial, sans-serif';
        ctx.fillText(isDaily ? '⚡ DAILY WORK' : '💼 PERMANENT', 816, startY + 40);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 21px Arial, sans-serif';
        const subLine = `📍 ${job.emirate || 'UAE'}  •  💰 ${String(job.salary || 'UAE Standard').slice(0, 26)}  •  📞 ${String(job.contact || 'Portal').slice(0, 22)}`;
        ctx.fillText(subLine, 96, startY + 86);

        startY += cardH + 14;
      });
    }

    drawRoundedRect(ctx, 64, 905, 952, 115, 22);
    const ctaGrad = ctx.createLinearGradient(64, 905, 1016, 1020);
    ctaGrad.addColorStop(0, '#0284c7');
    ctaGrad.addColorStop(1, '#059669');
    ctx.fillStyle = ctaGrad;
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 27px Arial, sans-serif';
    ctx.fillText('⚡ 1-CLICK QUICK APPLY ONLINE (FREE)', 96, 952);

    ctx.fillStyle = '#ecfeff';
    ctx.font = '700 22px Arial, sans-serif';
    ctx.fillText(`🌐 ${PORTAL_BASE_URL}/`, 96, 992);

    const dataUrl = canvas.toDataURL('image/png');
    previewImg.src = dataUrl;
    previewBox.style.display = 'block';
    previewBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  window.ewsDownloadSocialPoster = function () {
    const previewImg = document.getElementById('crmAiPosterPreviewImg');
    if (!previewImg || !previewImg.src) return;
    const link = document.createElement('a');
    link.download = `Elite-Workforce-UAE-Jobs-${Date.now()}.png`;
    link.href = previewImg.src;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  window.ewsSharePosterWithCaption = async function () {
    const previewImg = document.getElementById('crmAiPosterPreviewImg');
    const captionBox = document.getElementById('crmAiSocialCaptionBox');
    const captionText = captionBox ? captionBox.value : '';

    if (!previewImg || !previewImg.src) return;

    try {
      const res = await fetch(previewImg.src);
      const blob = await res.blob();
      const file = new File([blob], 'Elite-Workforce-UAE-Jobs.png', { type: 'image/png' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Elite Workforce Solutions - UAE Jobs',
          text: captionText,
          files: [file]
        });
        return;
      }
    } catch (e) {}

    window.ewsDownloadSocialPoster();
    window.ewsCopyCrmAiCaption();
  };

  async function renderCrmAiJobsPanel() {
    if (!isPrivetRcmPage() || document.getElementById('ewsCrmAiJobsCard')) return;

    const mainContainer = document.querySelector('main, .container, body');
    if (!mainContainer) return;

    const card = document.createElement('div');
    card.id = 'ewsCrmAiJobsCard';
    card.style.cssText = 'max-width:480px;margin:18px auto 14px auto;background:#ffffff;border:1px solid #93c5fd;border-radius:16px;padding:16px;box-shadow:0 6px 18px rgba(6,27,58,0.08);font-family:Inter,Arial,sans-serif;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:#061b3a;">🤖 AI UAE Jobs & Social Post</div>
          <div style="font-size:11px;color:#64748b;">Approve/Hide, Generate Poster Banner & Copy Caption</div>
        </div>
        <button type="button" id="refreshCrmAiJobsBtn" class="ews-scifi-apply-btn" style="padding:7px 13px;font-size:11px;cursor:pointer;">
          Refresh
        </button>
      </div>
      <div id="ewsCrmAiJobsContent" style="font-size:12px;color:#475569;text-align:center;padding:10px 0;">
        Loading AI UAE jobs from Supabase...
      </div>
    `;

    const lastCard = Array.from(document.querySelectorAll('div')).find(d => d.contains(document.getElementById('crmCompanyEmail')));
    if (lastCard && lastCard.parentNode) {
      lastCard.parentNode.insertBefore(card, lastCard.nextSibling);
    } else {
      mainContainer.appendChild(card);
    }

    document.getElementById('refreshCrmAiJobsBtn').addEventListener('click', loadCrmAiJobsData);
    await loadCrmAiJobsData();
  }

  async function loadCrmAiJobsData() {
    const box = document.getElementById('ewsCrmAiJobsContent');
    if (!box) return;

    const db = await waitForDbClient(8);
    if (!db) {
      box.innerHTML = 'Supabase database not connected on this page.';
      return;
    }

    box.innerHTML = 'Syncing AI jobs from Supabase...';

    try {
      const { data, error } = await db
        .from('ai_jobs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(25);

      if (error) {
        box.innerHTML = `<div style="color:#dc2626;font-weight:600;">Error: ${error.message}</div>`;
        return;
      }

      if (!data || data.length === 0) {
        box.innerHTML = 'No AI jobs in Supabase yet. Run Daily UAE AI Job Finder workflow in GitHub Actions.';
        return;
      }

      crmLatestAiJobs = data;

      const latestCaptionItem = data.find(j => j.social_caption && j.social_caption.trim().length > 0);
      const captionText = latestCaptionItem
        ? latestCaptionItem.social_caption
        : 'No social caption generated yet.';

      let html = `
        <div style="text-align:left;background:linear-gradient(135deg,#061b3a 0%,#0b3d91 100%);color:#fff;padding:12px;border-radius:12px;margin-bottom:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
            <strong style="font-size:12px;">📱 Social Poster & Caption</strong>
            <div style="display:flex;gap:6px;">
              <button type="button" onclick="ewsGenerateSocialPoster()" style="background:#0284c7;color:#fff;border:1px solid #7dd3fc;padding:5px 10px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">
                🖼️ Make Poster
              </button>
              <button type="button" onclick="ewsCopyCrmAiCaption()" style="background:#10b981;color:#fff;border:0;padding:5px 10px;border-radius:7px;font-weight:700;font-size:11px;cursor:pointer;">
                Copy Caption
              </button>
            </div>
          </div>

          <div id="crmAiPosterPreviewWrap" style="display:none;background:rgba(4,15,36,0.85);border:1px solid rgba(125,211,252,0.45);border-radius:10px;padding:10px;margin-bottom:10px;text-align:center;">
            <img id="crmAiPosterPreviewImg" alt="UAE Jobs Poster" style="width:100%;max-width:340px;border-radius:8px;border:1px solid #38bdf8;display:block;margin:0 auto 8px auto;" />
            <div style="display:flex;gap:8px;justify-content:center;">
              <button type="button" onclick="ewsDownloadSocialPoster()" style="flex:1;background:#0284c7;color:#fff;border:0;padding:8px 10px;border-radius:8px;font-weight:700;font-size:11.5px;cursor:pointer;">
                ⬇️ Download PNG
              </button>
              <button type="button" onclick="ewsSharePosterWithCaption()" style="flex:1;background:#059669;color:#fff;border:0;padding:8px 10px;border-radius:8px;font-weight:700;font-size:11.5px;cursor:pointer;">
                📤 Share Photo + Text
              </button>
            </div>
          </div>

          <textarea id="crmAiSocialCaptionBox" readonly style="width:100%;min-height:85px;background:rgba(255,255,255,0.12);color:#fff;border:1px solid rgba(255,255,255,0.28);border-radius:8px;padding:8px;font-size:11.5px;line-height:1.45;box-sizing:border-box;">${captionText}</textarea>
        </div>
      `;

      html += data.map(j => {
        const sid = safeAttrId(j.id);
        const isApproved = (j.status || 'approved') === 'approved';
        const isDaily = isDailyJobType(`${j.type || ''} ${j.title || ''} ${j.salary || ''}`);
        const typeBadge = isDaily
          ? `<span style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">⚡ Daily Work</span>`
          : `<span style="background:#e0f2fe;color:#0369a1;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">💼 Permanent</span>`;

        const statusBadge = isApproved
          ? `<span style="background:#dcfce7;color:#166534;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">✓ LIVE</span>`
          : `<span style="background:#fef3c7;color:#92400e;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">⏳ PENDING</span>`;

        const toggleBtn = isApproved
          ? `<button type="button" onclick="ewsUpdateCrmAiJobStatus('${sid}', 'pending')" style="background:#f59e0b;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Hide</button>`
          : `<button type="button" onclick="ewsUpdateCrmAiJobStatus('${sid}', 'approved')" style="background:#059669;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Approve</button>`;

        return `
          <div style="text-align:left;border:1px solid #e2e8f0;background:#f8fafc;border-radius:10px;padding:10px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <strong style="font-size:12.5px;color:#061b3a;">${j.title || 'UAE Vacancy'}</strong>
              <div style="display:flex;gap:4px;align-items:center;">${typeBadge} ${statusBadge}</div>
            </div>
            <div style="font-size:11px;color:#334155;margin-top:3px;">
              🏢 ${j.company || 'UAE Employer'} • <span style="color:#0284c7;font-weight:700;">${j.category || 'General'}</span>
            </div>
            <div style="font-size:10.5px;color:#64748b;margin-top:2px;">
              📍 ${j.emirate || 'UAE'} — ${j.location || ''} • 💰 ${j.salary || '-'} • 📞 ${j.contact || '-'}
              ${j.company_email ? ` • ✉️ ${j.company_email}` : ''}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:6px;">
              <span style="font-size:10.5px;font-weight:700;color:#475569;">Trust: ${j.trust_score || 8}/10</span>
              <div style="display:flex;gap:5px;">
                <button type="button" onclick="ewsGenerateSocialPoster('${sid}')" style="background:#0284c7;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">🖼️ Poster</button>
                ${toggleBtn}
                <button type="button" onclick="ewsDeleteCrmAiJob('${sid}')" style="background:#ef4444;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Delete</button>
              </div>
            </div>
          </div>
        `;
      }).join('');

      box.innerHTML = html;
    } catch (e) {
      box.innerHTML = 'Could not load AI jobs.';
    }
  }

  window.ewsUpdateCrmAiJobStatus = async function (id, newStatus) {
    const db = getDbClient();
    if (!db) return;
    const { error } = await db.from('ai_jobs').update({ status: newStatus }).eq('id', id);
    if (error) alert('Error: ' + error.message);
    else loadCrmAiJobsData();
  };

  window.ewsDeleteCrmAiJob = async function (id) {
    const db = getDbClient();
    if (!db) return;
    if (!confirm('Delete this AI job permanently?')) return;
    const { error } = await db.from('ai_jobs').delete().eq('id', id);
    if (error) alert('Error: ' + error.message);
    else loadCrmAiJobsData();
  };

  window.ewsCopyCrmAiCaption = function () {
    const box = document.getElementById('crmAiSocialCaptionBox');
    if (!box) return;
    box.select();
    box.setSelectionRange(0, 99999);
    navigator.clipboard.writeText(box.value).then(() => {
      alert('Caption copied! Ab Facebook / Instagram par paste kar dein.');
    }).catch(() => {
      document.execCommand('copy');
      alert('Caption copied!');
    });
  };

  let jobPosterMap = {};

  async function renderPrivatePostedJobsPanel() {
    if (!isPrivetRcmPage() || document.getElementById('ewsPrivateJobsCard')) return;

    const mainContainer = document.querySelector('main, .container, body');
    if (!mainContainer) return;

    const card = document.createElement('div');
    card.id = 'ewsPrivateJobsCard';
    card.style.cssText = 'max-width:480px;margin:14px auto 14px auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:16px;padding:16px;box-shadow:0 4px 14px rgba(15,23,42,0.06);font-family:Inter,Arial,sans-serif;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:12px;">
        <div>
          <div style="font-size:15px;font-weight:800;color:#061b3a;">🔒 Company & Public Jobs Manager</div>
          <div style="font-size:11px;color:#64748b;">Approve pending submissions, Boost top jobs, or Delete</div>
        </div>
        <button type="button" id="refreshPrivateJobsBtn" class="ews-scifi-apply-btn" style="padding:7px 13px;font-size:11px;cursor:pointer;">
          Refresh
        </button>
      </div>
      <div id="ewsPrivateJobsList" style="font-size:12px;color:#475569;text-align:center;padding:10px 0;">
        Loading job vacancies...
      </div>
    `;

    const aiCard = document.getElementById('ewsCrmAiJobsCard');
    if (aiCard && aiCard.parentNode) {
      aiCard.parentNode.insertBefore(card, aiCard.nextSibling);
    } else {
      mainContainer.appendChild(card);
    }

    document.getElementById('refreshPrivateJobsBtn').addEventListener('click', loadPrivateJobsData);
    await loadPrivateJobsData();
  }

  async function loadPrivateJobsData() {
    const listBox = document.getElementById('ewsPrivateJobsList');
    if (!listBox) return;

    const db = await waitForDbClient(8);
    if (!db) {
      listBox.innerHTML = 'Database not connected on this view.';
      return;
    }

    try {
      const { data: jobs, error } = await db
        .from('job_vacancies')
        .select('id, job_title, title, company_name, poster_type, company_email, job_type, location, salary, phone, status, is_boosted, created_at')
        .order('created_at', { ascending: false })
        .limit(25);

      if (error || !jobs || jobs.length === 0) {
        listBox.innerHTML = 'No jobs found.';
        return;
      }

      const sortedJobs = [...jobs].sort((a, b) => {
        const aPending = (a.status || 'approved') === 'pending' ? 1 : 0;
        const bPending = (b.status || 'approved') === 'pending' ? 1 : 0;
        return bPending - aPending;
      });

      sortedJobs.forEach(j => {
        const pType = (j.poster_type || '').toLowerCase();
        const isManpower = pType.includes('manpower') || (j.company_name || '').toLowerCase().includes('manpower');
        jobPosterMap[String(j.id)] = isManpower ? 'Manpower Supplier' : 'Direct Company';
      });

      listBox.innerHTML = sortedJobs.map(j => {
        const sid = safeAttrId(j.id);
        const isManpower = jobPosterMap[String(j.id)] === 'Manpower Supplier';
        const isDaily = isDailyJobType(`${j.job_type || ''} ${j.job_title || j.title || ''}`);
        const isApproved = (j.status || 'approved') === 'approved';
        const isBoosted = Boolean(j.is_boosted);

        const typeTag = isDaily ? '⚡ Daily' : '💼 Permanent';
        const sourceBadge = isManpower
          ? `<span style="font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;padding:2px 6px;border-radius:6px;">👷 Manpower</span>`
          : `<span style="font-size:10px;font-weight:700;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;padding:2px 6px;border-radius:6px;">🏢 Company</span>`;

        const statusBadge = isApproved
          ? `<span style="background:#dcfce7;color:#166534;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">✓ LIVE</span>`
          : `<span style="background:#fee2e2;color:#991b1b;padding:2px 6px;border-radius:5px;font-size:10px;font-weight:800;">⏳ PENDING</span>`;

        const approveBtn = isApproved
          ? `<button type="button" onclick="ewsUpdateVacancyStatus('${sid}', 'pending')" style="background:#64748b;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Hide</button>`
          : `<button type="button" onclick="ewsUpdateVacancyStatus('${sid}', 'approved')" style="background:#059669;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">✓ Approve</button>`;

        const boostBtn = isBoosted
          ? `<button type="button" onclick="ewsToggleVacancyBoost('${sid}', false)" style="background:#f59e0b;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">🚀 Boosted</button>`
          : `<button type="button" onclick="ewsToggleVacancyBoost('${sid}', true)" style="background:#0284c7;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Boost</button>`;

        return `
          <div style="text-align:left;border:1px solid ${isApproved ? '#e2e8f0' : '#fca5a5'};background:${isApproved ? '#f8fafc' : '#fef2f2'};border-radius:10px;padding:10px 11px;margin-bottom:8px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;">
              <div style="font-size:12.5px;font-weight:700;color:#061b3a;">${j.job_title || j.title || 'Job'} <span style="font-size:10px;color:#0284c7;">(${typeTag})</span></div>
              <div style="display:flex;gap:4px;align-items:center;">${statusBadge} ${sourceBadge}</div>
            </div>
            <div style="font-size:11px;color:#475569;margin-top:3px;">
              ${j.company_name || '-'} ${j.location ? '• 📍 ' + j.location : ''} ${j.salary ? '• 💰 ' + j.salary : ''}
            </div>
            <div style="font-size:10.5px;color:#64748b;margin-top:2px;">
              📞 ${j.phone || '-'} ${j.company_email ? '• ✉️ ' + j.company_email : ''}
            </div>
            <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:8px;">
              ${approveBtn}
              ${boostBtn}
              <button type="button" onclick="ewsDeleteVacancy('${sid}')" style="background:#ef4444;color:#fff;border:0;padding:5px 8px;border-radius:6px;font-size:10.5px;font-weight:700;cursor:pointer;">Delete</button>
            </div>
          </div>
        `;
      }).join('');
    } catch (e) {
      listBox.innerHTML = 'Could not load job vacancies.';
    }
  }

  window.ewsUpdateVacancyStatus = async function (id, newStatus) {
    const db = getDbClient();
    if (!db) return;
    const { error } = await db.from('job_vacancies').update({ status: newStatus }).eq('id', id);
    if (error) alert('Error: ' + error.message);
    else loadPrivateJobsData();
  };

  window.ewsToggleVacancyBoost = async function (id, boostVal) {
    const db = getDbClient();
    if (!db) return;
    const { error } = await db.from('job_vacancies').update({ is_boosted: boostVal, status: 'approved' }).eq('id', id);
    if (error) alert('Error: ' + error.message);
    else loadPrivateJobsData();
  };

  window.ewsDeleteVacancy = async function (id) {
    const db = getDbClient();
    if (!db) return;
    if (!confirm('Delete this job vacancy permanently?')) return;
    const { error } = await db.from('job_vacancies').delete().eq('id', id);
    if (error) alert('Error: ' + error.message);
    else loadPrivateJobsData();
  };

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
        const cleanWa = formatUaeWhatsApp(app.workerPhone);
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

  // =========================================================================
  // PART 3: UNIFIED LIVE UAE JOBS BOARD (CRM + AI + BOOST + POST JOB)
  // =========================================================================
  let selectedAiEmirate = 'ALL';
  let selectedAiCategory = 'ALL';
  let selectedAiWorkType = 'DAILY';
  let workerMatchedTrade = '';

  async function initLiveAiJobsSection() {
    if (isPrivetRcmPage() || document.getElementById('ewsAiJobsSection')) return;

    const existingJobsAnchor =
      document.getElementById('dynamic-jobs-container') ||
      document.getElementById('job-vacancies-container') ||
      document.getElementById('job-vacancies') ||
      document.getElementById('dynamicJobsList') ||
      document.getElementById('jobsContainer') ||
      document.querySelector('#jobs-section .container') ||
      document.querySelector('main, .container, body');

    if (!existingJobsAnchor) return;

    const section = document.createElement('div');
    section.id = 'ewsAiJobsSection';
    section.style.cssText = 'max-width:960px;margin:10px auto 22px auto;padding:16px;background:linear-gradient(180deg,#f8fafc 0%,#eff6ff 100%);border:1px solid #bfdbfe;border-radius:18px;box-shadow:0 8px 24px rgba(6,27,58,0.07);font-family:Inter,Arial,sans-serif;';

    section.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
        <div>
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span style="background:linear-gradient(135deg,#061b3a,#0284c7);color:#fff;font-size:10.5px;font-weight:800;padding:3px 9px;border-radius:999px;letter-spacing:0.4px;">🤖 AI & DIRECT VERIFIED</span>
            <span style="font-size:11px;font-weight:700;color:#059669;">• Zero Agency Fee</span>
          </div>
          <h3 style="margin:5px 0 2px 0;font-size:17px;font-weight:800;color:#061b3a;">Latest UAE Daily & Permanent Company Jobs</h3>
          <p style="margin:0;font-size:11.5px;color:#475569;">Direct employer & AI-verified vacancies across Dubai, Ajman, Sharjah & Abu Dhabi</p>
        </div>

        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
          <button type="button" onclick="ewsOpenPostJobModal()" class="ews-post-job-trigger">
            ➕ Post Free Job
          </button>
          <select id="ewsAiCategorySelect" style="padding:8px 12px;border-radius:10px;border:1px solid #93c5fd;background:#ffffff;color:#061b3a;font-size:12px;font-weight:700;cursor:pointer;">
            <option value="ALL">🛠️ All Trades / Categories</option>
            <option value="Electrician">⚡ MEP / Electrician</option>
            <option value="HVAC">❄️ HVAC Technician</option>
            <option value="Welder">🔥 Welder / Fitter</option>
            <option value="Mason">🧱 Civil / Mason</option>
            <option value="Logistics">📦 Logistics / Storekeeper</option>
            <option value="Helper">👷 General Helper</option>
          </select>
        </div>
      </div>

      <div id="ewsAiWorkTypePills" style="display:flex;gap:7px;overflow-x:auto;padding-bottom:8px;margin-bottom:6px;">
        <button type="button" class="ews-ai-type-pill active" data-worktype="DAILY">⚡ Daily Work</button>
        <button type="button" class="ews-ai-type-pill" data-worktype="PERMANENT">💼 Permanent Jobs</button>
      </div>

      <div id="ewsAiEmiratePills" style="display:flex;gap:7px;overflow-x:auto;padding-bottom:8px;margin-bottom:12px;">
        <button type="button" class="ews-ai-pill active" data-emirate="ALL">🇦🇪 All UAE</button>
        <button type="button" class="ews-ai-pill" data-emirate="Dubai">Dubai</button>
        <button type="button" class="ews-ai-pill" data-emirate="Ajman">Ajman</button>
        <button type="button" class="ews-ai-pill" data-emirate="Sharjah">Sharjah</button>
        <button type="button" class="ews-ai-pill" data-emirate="Abu Dhabi">Abu Dhabi</button>
      </div>

      <div id="ewsAiJobsGrid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:12px;">
        <div style="text-align:center;padding:18px;color:#475569;font-size:13px;">Loading verified UAE jobs...</div>
      </div>
    `;

    if (existingJobsAnchor.id === 'dynamic-jobs-container' || existingJobsAnchor.id === 'job-vacancies-container') {
      existingJobsAnchor.innerHTML = '';
      existingJobsAnchor.appendChild(section);
    } else if (existingJobsAnchor.parentNode && existingJobsAnchor !== document.body) {
      existingJobsAnchor.parentNode.insertBefore(section, existingJobsAnchor.nextSibling);
    } else {
      document.body.appendChild(section);
    }

    document.getElementById('ewsAiCategorySelect').addEventListener('change', (e) => {
      selectedAiCategory = e.target.value;
      renderFilteredAiJobs();
    });

    document.querySelectorAll('#ewsAiWorkTypePills .ews-ai-type-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('#ewsAiWorkTypePills .ews-ai-type-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedAiWorkType = pill.dataset.worktype;
        renderFilteredAiJobs();
      });
    });

    document.querySelectorAll('#ewsAiEmiratePills .ews-ai-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('#ewsAiEmiratePills .ews-ai-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        selectedAiEmirate = pill.dataset.emirate;
        renderFilteredAiJobs();
      });
    });

    const db = await waitForDbClient(15);
    if (!db) {
      const grid = document.getElementById('ewsAiJobsGrid');
      if (grid) {
        grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:14px;color:#dc2626;font-size:12.5px;">Database connection timeout. Please refresh the page.</div>';
      }
      return;
    }

    try {
      const prof = await getLoggedInWorkerProfile();
      if (prof && prof.trade) workerMatchedTrade = String(prof.trade).toLowerCase();
    } catch (e) {}

    await fetchApprovedAiJobs(db);
  }

  async function fetchApprovedAiJobs(passedDb) {
    const grid = document.getElementById('ewsAiJobsGrid');
    const db = passedDb || await waitForDbClient(10);
    if (!grid || !db) return;

    try {
      const [aiRes, crmRes] = await Promise.all([
        db.from('ai_jobs').select('*').eq('status', 'approved').order('created_at', { ascending: false }).limit(35),
        db.from('job_vacancies').select('*').eq('status', 'approved').order('is_boosted', { ascending: false }).order('created_at', { ascending: false }).limit(35)
      ]);

      const aiList = (aiRes.data || []).map(j => ({
        ...j,
        is_boosted: false,
        _source: 'AI',
        _applyKey: `ai_${j.id}`
      }));

      const crmList = (crmRes.data || []).map(j => ({
        id: j.id,
        title: j.job_title || j.title || 'UAE Vacancy',
        company: j.company_name || j.employer_name || 'Direct Employer',
        company_email: j.company_email || '',
        category: j.category || j.trade || j.title || 'Technical',
        emirate: j.emirate || j.location || 'UAE',
        location: j.location || '',
        salary: j.salary || 'As per UAE labor standards',
        contact: j.whatsapp_number || j.whatsapp || j.phone || '',
        type: j.job_type || j.work_type || '',
        is_boosted: Boolean(j.is_boosted),
        trust_score: 10,
        created_at: j.created_at,
        _source: 'CRM',
        _applyKey: String(j.id)
      }));

      cachedAiJobs = [...crmList, ...aiList].sort((a, b) => {
        if (Boolean(b.is_boosted) !== Boolean(a.is_boosted)) {
          return Boolean(b.is_boosted) ? 1 : -1;
        }
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });

      renderFilteredAiJobs();
    } catch (e) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:14px;color:#dc2626;font-size:12.5px;">Error loading jobs: ${e.message || 'Please refresh'}</div>`;
    }
  }

  function renderFilteredAiJobs() {
    const grid = document.getElementById('ewsAiJobsGrid');
    if (!grid) return;

    const filtered = cachedAiJobs.filter(job => {
      const isDaily = isDailyJobType(`${job.type || ''} ${job.title || ''} ${job.salary || ''}`);
      const typeOk =
        (selectedAiWorkType === 'DAILY' && isDaily) ||
        (selectedAiWorkType === 'PERMANENT' && !isDaily);

      const emirateOk = selectedAiEmirate === 'ALL' ||
        (job.emirate || job.location || '').toLowerCase().includes(selectedAiEmirate.toLowerCase());
      const catOk = selectedAiCategory === 'ALL' ||
        (`${job.category || ''} ${job.title || ''}`).toLowerCase().includes(selectedAiCategory.toLowerCase());
      return typeOk && emirateOk && catOk;
    });

    if (filtered.length === 0) {
      grid.innerHTML = `<div style="grid-column:1/-1;text-align:center;padding:18px;background:#fff;border-radius:12px;border:1px dashed #cbd5e1;color:#475569;font-size:13px;">
        No vacancies found for this filter right now. Try switching between <b>Daily Work</b> and <b>Permanent Jobs</b> or <b>All UAE</b>.
      </div>`;
      return;
    }

    grid.innerHTML = filtered.map(job => {
      const applyKey = safeAttrId(job._applyKey || `ai_${job.id}`);
      const isApplied = myAppliedJobIds.includes(String(job._applyKey || `ai_${job.id}`));
      const count = liveJobCounts[String(job._applyKey || `ai_${job.id}`)] || 0;
      const safeTitle = safeAttrId(job.title || 'UAE Vacancy');
      const isTradeMatch = workerMatchedTrade &&
        (`${job.title} ${job.category}`).toLowerCase().includes(workerMatchedTrade);

      const isBoosted = Boolean(job.is_boosted);
      const isDaily = isDailyJobType(`${job.type || ''} ${job.title || ''} ${job.salary || ''}`);

      const workTypeBadge = isDaily
        ? `<span style="font-size:10.5px;font-weight:800;background:#fef3c7;color:#92400e;border:1px solid #fde68a;padding:2px 8px;border-radius:6px;">⚡ Daily Work</span>`
        : `<span style="font-size:10.5px;font-weight:800;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;padding:2px 8px;border-radius:6px;">💼 Permanent Job</span>`;

      const sourceBadge = job._source === 'CRM'
        ? `<span style="font-size:10.5px;font-weight:800;background:#ede9fe;color:#5b21b6;padding:2px 8px;border-radius:6px;">🏢 Direct Posted</span>`
        : `<span style="font-size:10.5px;font-weight:700;background:#ecfdf5;color:#047857;padding:2px 8px;border-radius:6px;">🤖 AI Verified</span>`;

      const boostBadge = isBoosted
        ? `<span style="font-size:10.5px;font-weight:800;background:linear-gradient(135deg,#f59e0b,#d97706);color:#ffffff;padding:2px 8px;border-radius:6px;">🚀 BOOSTED</span>`
        : '';

      const cardBorder = isBoosted
        ? '2px solid #f59e0b'
        : (isTradeMatch ? '1.5px solid #38bdf8' : '1px solid #dbeafe');

      const cardBg = isBoosted
        ? 'linear-gradient(180deg, #fffbeb 0%, #ffffff 35%)'
        : '#ffffff';

      const hasValidUrl = job.apply_url && /^https?:\/\//i.test(job.apply_url);
      const cleanWa = formatUaeWhatsApp(job.contact);

      return `
        <div style="background:${cardBg};border:${cardBorder};border-radius:14px;padding:14px;box-shadow:0 4px 12px rgba(15,23,42,0.06);display:flex;flex-direction:column;justify-content:space-between;gap:10px;">
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
              <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                ${boostBadge}
                ${workTypeBadge}
              </div>
              ${sourceBadge}
            </div>

            ${isTradeMatch ? `<div style="font-size:10.5px;font-weight:800;color:#0284c7;margin-bottom:4px;">🔥 Matches Your Trade Profile</div>` : ''}

            <div style="font-size:15px;font-weight:800;color:#061b3a;line-height:1.3;">${job.title || 'Job Vacancy'}</div>
            <div style="font-size:12.5px;font-weight:700;color:#334155;margin-top:3px;">🏢 ${job.company || 'UAE Employer'}</div>

            <div style="font-size:11.5px;color:#475569;margin-top:6px;line-height:1.5;">
              <div>📍 <strong>${job.emirate || 'UAE'}</strong>${job.location && job.location !== job.emirate ? ' — ' + job.location : ''}</div>
              <div>💰 ${job.salary || 'As per UAE labor standards'}</div>
              <div>📞 ${job.contact || 'Direct Walk-in / Portal'}</div>
            </div>
          </div>

          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#64748b;margin-bottom:8px;">
              <span><i class="fa-solid fa-user-check" style="color:#0284c7;"></i> <strong>${count}</strong> Applied</span>
              ${job.maps_link ? `<a href="${job.maps_link}" target="_blank" style="color:#0284c7;font-weight:700;text-decoration:none;">🗺️ View Map</a>` : ''}
            </div>

            <div style="display:flex;gap:8px;">
              <button type="button" onclick="openApplyModal('${applyKey}', '${safeTitle}')"
                class="ews-scifi-apply-btn ${isApplied ? 'ews-applied-state' : ''}"
                style="flex:1;padding:9px 10px;font-size:12px;cursor:pointer;">
                ${isApplied ? '<i class="fa-solid fa-circle-check" style="color:#5eead4;"></i> Applied ✓' : '<i class="fa-solid fa-bolt" style="color:#7dd3fc;"></i> Quick Apply'}
              </button>

              ${cleanWa.length >= 9
                ? `<a href="https://wa.me/${cleanWa}" target="_blank" class="ews-scifi-wa-btn" style="padding:9px 12px;font-size:12px;text-decoration:none;display:flex;align-items:center;justify-content:center;">WhatsApp</a>`
                : (hasValidUrl ? `<a href="${job.apply_url}" target="_blank" class="ews-scifi-wa-btn" style="padding:9px 12px;font-size:12px;text-decoration:none;display:flex;align-items:center;justify-content:center;">Portal ↗</a>` : '')
              }
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  window.addEventListener('DOMContentLoaded', () => {
    injectSciFiButtonStyles();
    if (isPrivetRcmPage()) {
      setTimeout(async () => {
        injectCrmCompanyAndManpowerFields();
        await renderCrmAiJobsPanel();
        await renderPrivatePostedJobsPanel();
        renderCrmApplicantsPanel();
      }, 600);
    } else {
      setTimeout(() => {
        normalizeJobListToDailyOrPermanent();
        hookCategoryFilter();
        enhanceMainPagePostJobForm();
        initLiveAiJobsSection();
        decorateJobCardsWithStats();
        syncJobApplicationStats();
      }, 700);
      setInterval(() => {
        normalizeJobListToDailyOrPermanent();
        hookCategoryFilter();
        enhanceMainPagePostJobForm();
        decorateJobCardsWithStats();
      }, 2200);
    }
  });
})();
