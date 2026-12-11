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
    document.querySelectorAll('[data-job-id], button[onclick*="handleApplyDirect"]').forEach(el => {
      let jobId = el.getAttribute('data-job-id');
      if (!jobId) {
        const onclickAttr = el.getAttribute('onclick') || '';
        const match = onclickAttr.match(/handleApplyDirect\(\s*['"]?([^'",)]+)['"]?/);
        if (match) jobId = match[1];
      }
      if (!jobId) return;

      const card = el.closest('.job-card, .bg-white, article, li') || el.parentElement;
      const count = liveJobCounts[String(jobId)] || 0;

      if (card && count > 0 && !card.querySelector('.ews-applied-badge')) {
        const badge = document.createElement('span');
        badge.className = 'ews-applied-badge inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-full ml-2';
        badge.innerHTML = `<i class="fa-solid fa-fire text-amber-600"></i> ${count} Applied`;
        const titleEl = card.querySelector('h3, h4, .job-title');
        if (titleEl) titleEl.appendChild(badge);
      }

      const applyBtn = card ? card.querySelector('button[onclick*="handleApplyDirect"]') : null;
      if (applyBtn && myAppliedJobIds.includes(String(jobId))) {
        applyBtn.innerHTML = '<i class="fa-solid fa-circle-check"></i> Applied ✓';
        applyBtn.classList.remove('bg-emerald-600', 'bg-blue-600', 'bg-amber-500');
        applyBtn.classList.add('bg-slate-700', 'text-white');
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

  window.handleApplyDirect = async function (jobId, jobTitleArg, companyNameArg, companyEmailArg, companyPhoneArg) {
    const profile = await getLoggedInWorkerProfile();

    if (!profile) {
      alert('Please sign in with Google first to apply for this job.');
      return;
    }

    if (profile.incomplete) {
      if (confirm('Please create your Verified Digital ID & Profile first (takes 30 seconds). Open My Profile now?')) {
        window.location.href = 'my-profile.html';
      }
      return;
    }

    let jobData = {
      id: jobId,
      title: jobTitleArg || '',
      company_name: companyNameArg || '',
      company_email: companyEmailArg || '',
      whatsapp: companyPhoneArg || ''
    };

    if ((!jobData.company_email || !jobData.title) && typeof _supabase !== 'undefined') {
      try {
        const { data: dbJob } = await _supabase
          .from('job_vacancies')
          .select('*')
          .eq('id', jobId)
          .maybeSingle();
        if (dbJob) {
          jobData.title = jobData.title || dbJob.job_title || dbJob.title || 'Job Vacancy';
          jobData.company_name = jobData.company_name || dbJob.company_name || dbJob.employer_name || 'Company';
          jobData.company_email = jobData.company_email || dbJob.company_email || dbJob.email || dbJob.contact_email || '';
          jobData.whatsapp = jobData.whatsapp || dbJob.whatsapp_number || dbJob.phone || dbJob.contact_phone || '';
        }
      } catch (e) {}
    }

    const verifyUrl = `${window.location.origin}/my-profile.html?verify=${encodeURIComponent('EWS-ID-' + (profile.id || '2026'))}`;

    try {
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

      const emailNote = result.emailSent
        ? `Company (${jobData.company_name}) has been notified via Email!`
        : `Your application has been recorded for ${jobData.company_name}!`;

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
    } catch (err) {
      alert('Could not submit application right now. Please try again.');
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    setTimeout(syncJobApplicationStats, 1200);
  });
})();
