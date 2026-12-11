(function () {
  const JOB_ALERTS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwnuZhArkBqlDhcYncIgOs9r0PCS5FuGVza2NIxFOzRzhs1-lYZ66T8n5RZMthCn1YPcQ/exec';
  let liveJobCounts = {};
  let myAppliedJobIds = [];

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

  function decorateJobCardsWithStats() {
    document.querySelectorAll('button[onclick*="openApplyModal"]').forEach(btn => {
      const onclickAttr = btn.getAttribute('onclick') || '';
      const match = onclickAttr.match(/openApplyModal\(\s*['"]?([^'",)]+)['"]?/);
      if (!match) return;
      const jobId = String(match[1]);

      if (myAppliedJobIds.includes(jobId)) {
        btn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Applied ✓';
        btn.style.background = '#334155';
        btn.style.color = '#ffffff';
      }
    });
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

  async function sendApplicationToCompany(jobData, profile) {
    const verifyUrl = `${window.location.origin}/my-profile.html?verify=${encodeURIComponent('EWS-ID-' + (profile.id || '2026'))}`;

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

    if (result.status === 'already_applied') {
      alert('You have already applied for this job! The company already has your profile.');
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

    const emailNote = result.emailSent
      ? `Company (${jobData.company_name}) has been notified via Email!`
      : `Your verified profile has been sent to ${jobData.company_name}!`;

    const cleanCompWa = String(jobData.whatsapp || '').replace(/[^0-9]/g, '');
    if (cleanCompWa) {
      const sendWa = confirm(`Applied Successfully!\n${emailNote}\n\nDo you also want to send your profile directly to ${jobData.company_name} on WhatsApp?`);
      if (sendWa) {
        const waMsg = `*JOB APPLICATION: ${encodeURIComponent(jobData.title.toUpperCase())}*%0A` +
                      `*Name:* ${encodeURIComponent(profile.full_name)}%0A` +
                      `*Trade:* ${encodeURIComponent(profile.trade)} (${encodeURIComponent(profile.gulf_exp || 'Experienced')})%0A` +
                      `*Visa:* ${encodeURIComponent(profile.visa_status || 'UAE')}%0A` +
                      `*Docs:* Passport (${profile.passport_available || 'Yes'}) | EID (${profile.emirates_id_available || 'No'}) | License (${profile.driving_license || 'No'})%0A` +
                      `*Phone:* ${encodeURIComponent(profile.phone_number)}%0A` +
                      `*Verified ID:* ${encodeURIComponent(verifyUrl)}`;
        window.open(`https://wa.me/${cleanCompWa}?text=${waMsg}`, '_blank');
      }
    } else {
      alert(`Applied Successfully!\n${emailNote}`);
    }
  }

  // Override Quick Apply button so logged-in workers apply in 1-tap with full profile + Company Email alert
  const originalOpenApplyModal = window.openApplyModal;
  window.openApplyModal = async function (jobId, jobTitle) {
    const profile = await getLoggedInWorkerProfile();

    if (profile && !profile.incomplete) {
      const jobData = await findJobDetails(jobId, jobTitle);
      const ok = confirm(`Apply to "${jobData.title}" at ${jobData.company_name} using your Verified Profile (${profile.full_name} - ${profile.trade})?`);
      if (!ok) return;
      try {
        await sendApplicationToCompany(jobData, profile);
      } catch (err) {
        alert('Could not send application right now. Please try again.');
      }
      return;
    }

    if (profile && profile.incomplete) {
      if (confirm('Create your Verified Digital ID & Profile in 30 seconds to apply in 1-Click?')) {
        window.location.href = 'my-profile.html';
        return;
      }
    }

    if (typeof originalOpenApplyModal === 'function') {
      originalOpenApplyModal(jobId, jobTitle);
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(syncJobApplicationStats, 1500);
    setInterval(decorateJobCardsWithStats, 2500);
  });
})();
