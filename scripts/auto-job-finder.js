const { Resvg } = require("@resvg/resvg-js");

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;
const JOOBLE_KEY = process.env.JOOBLE_API_KEY || "";
const FB_PAGE_ID = process.env.FB_PAGE_ID;
const FB_PAGE_ACCESS_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN;

async function fetchAllSources() {
  const rssFeeds = [
    "https://news.google.com/rss/search?q=UAE+urgent+hiring+immediate+joining+electrician+OR+helper+OR+welder+OR+HVAC+when:4d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=(Al+Quoz+OR+Sajja+OR+Ajman+OR+Mussafah)+walk+in+interview+OR+urgent+manpower+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=Dubai+OR+Sharjah+daily+basis+OR+short+term+OR+shutdown+technician+OR+helper+jobs+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=UAE+walk+in+interview+Dubai+OR+Sharjah+OR+Ajman+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=Dubai+hiring+electrician+OR+HVAC+OR+plumber+OR+welder+OR+fitter+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=UAE+jobs+storekeeper+OR+driver+OR+mason+OR+helper+when:5d&hl=en-AE&gl=AE&ceid=AE:en"
  ];

  let combinedData = "";

  for (const url of rssFeeds) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (r.ok) {
        const xml = await r.text();
        combinedData += xml.slice(0, 8500) + "\n";
      }
    } catch (e) {
      console.warn("RSS skipped:", url);
    }
  }

  if (JOOBLE_KEY) {
    try {
      const jRes = await fetch(`https://jooble.org/api/${JOOBLE_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          keywords: "urgent OR immediate OR daily OR electrician OR welder OR HVAC OR plumber OR helper",
          location: "United Arab Emirates"
        })
      });
      if (jRes.ok) {
        const jData = await jRes.json();
        combinedData += "\nJOOBLE_JOBS:\n" + JSON.stringify((jData.jobs || []).slice(0, 15));
      }
    } catch (e) {
      console.warn("Jooble API skipped:", e.message);
    }
  }

  return combinedData;
}

async function generateWithFreeGemini(prompt) {
  const models = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite"
  ];
  let lastErr = null;

  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );
    const data = await res.json();
    if (res.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
      console.log("AI processed using:", model);
      return data.candidates[0].content.parts[0].text;
    }
    lastErr = data.error?.message || model;
  }
  throw new Error("All free Gemini models failed: " + lastErr);
}

function classifyAiJobType(rawType, title, salary, location) {
  const combined = `${rawType || ""} ${title || ""} ${salary || ""} ${location || ""}`.toLowerCase();
  if (
    combined.includes("daily") ||
    combined.includes("per day") ||
    combined.includes("/day") ||
    combined.includes("urgent") ||
    combined.includes("immediate") ||
    combined.includes("short term") ||
    combined.includes("short-term") ||
    combined.includes("shutdown") ||
    combined.includes("walk-in") ||
    combined.includes("walk in")
  ) {
    return "Daily Work";
  }
  return "Permanent Job";
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function trimText(str, maxLen) {
  const clean = String(str || "").trim();
  return clean.length > maxLen ? clean.slice(0, maxLen - 1) + "…" : clean;
}

function buildJobPosterPng(jobsList) {
  const featured = jobsList.slice(0, 5);
  const todayStr = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai"
  }).toUpperCase();

  const cardsSvg = featured
    .map((job, i) => {
      const y = 390 + i * 146;
      const isDaily = job.type === "Daily Work";
      const badgeBg = isDaily ? "#F59E0B" : "#10B981";
      const badgeText = isDaily ? "DAILY / URGENT" : "PERMANENT";
      const accentBar = isDaily ? "#F59E0B" : "#34D399";

      const title = escapeXml(trimText(job.title, 34));
      const meta = escapeXml(
        trimText(`${job.emirate} • ${job.category} • ${job.salary}`, 52)
      );

      return `
        <g transform="translate(64, ${y})">
          <rect width="952" height="126" rx="20" fill="#0F2244" stroke="#27467A" stroke-width="2" />
          <rect x="0" y="18" width="8" height="90" rx="4" fill="${accentBar}" />
          <text x="32" y="54" fill="#FFFFFF" font-size="30" font-weight="700" font-family="DejaVu Sans, sans-serif">${title}</text>
          <text x="32" y="96" fill="#93C5FD" font-size="22" font-weight="400" font-family="DejaVu Sans, sans-serif">${meta}</text>
          <rect x="722" y="38" width="204" height="48" rx="24" fill="${badgeBg}" />
          <text x="824" y="69" text-anchor="middle" fill="#071124" font-size="18" font-weight="800" font-family="DejaVu Sans, sans-serif">${badgeText}</text>
        </g>
      `;
    })
    .join("\n");

  const svg = `
    <svg width="1080" height="1350" viewBox="0 0 1080 1350" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#060F21" />
          <stop offset="55%" stop-color="#0B1D3D" />
          <stop offset="100%" stop-color="#071329" />
        </linearGradient>
        <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#F59E0B" />
          <stop offset="100%" stop-color="#FBBF24" />
        </linearGradient>
        <radialGradient id="glowTop" cx="85%" cy="10%" r="55%">
          <stop offset="0%" stop-color="#1D4ED8" stop-opacity="0.32" />
          <stop offset="100%" stop-color="#060F21" stop-opacity="0" />
        </radialGradient>
      </defs>

      <!-- Background -->
      <rect width="1080" height="1350" fill="url(#bgGrad)" />
      <rect width="1080" height="1350" fill="url(#glowTop)" />
      <rect x="28" y="28" width="1024" height="1294" rx="34" fill="none" stroke="#1E3A6E" stroke-width="2" />

      <!-- Top Brand Header -->
      <g transform="translate(64, 68)">
        <rect width="520" height="54" rx="27" fill="#102852" stroke="#2B4F8C" stroke-width="1.5" />
        <!-- Mini UAE Flag Accent -->
        <rect x="20" y="15" width="8" height="24" fill="#EF4444" />
        <rect x="28" y="15" width="22" height="8" fill="#10B981" />
        <rect x="28" y="23" width="22" height="8" fill="#FFFFFF" />
        <rect x="28" y="31" width="22" height="8" fill="#111827" />
        <text x="66" y="34" fill="#F8FAFC" font-size="20" font-weight="700" font-family="DejaVu Sans, sans-serif">ELITE WORKFORCE SOLUTIONS</text>

        <!-- Date Pill -->
        <rect x="742" y="0" width="210" height="54" rx="27" fill="#102852" stroke="#F59E0B" stroke-width="1.5" />
        <text x="847" y="34" text-anchor="middle" fill="#FBBF24" font-size="20" font-weight="700" font-family="DejaVu Sans, sans-serif">${escapeXml(todayStr)}</text>
      </g>

      <!-- Main Headline -->
      <text x="64" y="205" fill="#FBBF24" font-size="26" font-weight="800" letter-spacing="2" font-family="DejaVu Sans, sans-serif">UAE VERIFIED RECRUITMENT UPDATE</text>
      <text x="64" y="275" fill="#FFFFFF" font-size="62" font-weight="800" font-family="DejaVu Sans, sans-serif">URGENT UAE HIRING</text>
      <text x="64" y="330" fill="#CBD5E1" font-size="26" font-weight="400" font-family="DejaVu Sans, sans-serif">Daily Work &amp; Permanent Openings • Direct Company • Zero Agent Fees</text>

      <!-- Dynamic Job Cards -->
      ${cardsSvg}

      <!-- Bottom CTA Banner -->
      <g transform="translate(64, 1142)">
        <rect width="952" height="118" rx="24" fill="url(#goldGrad)" />
        <text x="476" y="50" text-anchor="middle" fill="#060F21" font-size="24" font-weight="800" font-family="DejaVu Sans, sans-serif">APPLY ONLINE NOW — IMMEDIATE JOINING</text>
        <text x="476" y="92" text-anchor="middle" fill="#060F21" font-size="34" font-weight="800" font-family="DejaVu Sans, sans-serif">www.eliteworkforceservice.com</text>
      </g>
    </svg>
  `;

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1080 },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: "DejaVu Sans"
    }
  });

  return resvg.render().asPng();
}

async function postToFacebookPage(socialCaption, freshJobs) {
  if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    console.warn("Facebook secrets missing — skipping Facebook post.");
    return;
  }

  const websiteUrl = "https://eliteworkforceservice.com/";
  const approvedJobs = freshJobs.filter(j => j.status === "approved");
  const jobsToHighlight = (approvedJobs.length > 0 ? approvedJobs : freshJobs).slice(0, 5);

  const jobSummaryLines = jobsToHighlight
    .map(j => `• ${j.title} (${j.emirate}) — ${j.type}`)
    .join("\n");

  const finalMessage = socialCaption && socialCaption.trim()
    ? `${socialCaption.trim()}\n\n📋 Latest Openings:\n${jobSummaryLines}\n\n👉 Apply Online Now: ${websiteUrl}`
    : `🇦🇪 New UAE Daily & Permanent Job Vacancies!\n\n${jobSummaryLines}\n\n✅ Direct Company & Verified Manpower Requirements — No Agent Fees!\n👉 Apply Now: ${websiteUrl}\n\n#UAEJobs #DubaiJobs #AjmanJobs #SharjahJobs #EliteWorkforceSolutions`;

  try {
    const posterPng = buildJobPosterPng(jobsToHighlight);
    const formData = new FormData();
    formData.append("source", new Blob([posterPng], { type: "image/png" }), "uae-jobs-poster.png");
    formData.append("caption", finalMessage);
    formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

    const fbRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photos`, {
      method: "POST",
      body: formData
    });

    const fbData = await fbRes.json();
    if (fbRes.ok && (fbData.id || fbData.post_id)) {
      console.log("Facebook Dynamic Poster published! Post ID:", fbData.post_id || fbData.id);
    } else {
      console.error("Facebook Photo post failed:", JSON.stringify(fbData));
    }
  } catch (err) {
    console.error("Facebook API request error:", err.message);
  }
}

async function runProJobFinder() {
  if (!GEMINI_KEY || !SB_URL || !SB_KEY) {
    throw new Error("Missing GitHub Secrets.");
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  await fetch(`${SB_URL}/rest/v1/ai_jobs?created_at=lt.${encodeURIComponent(sevenDaysAgo)}`, {
    method: "DELETE",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });

  const rawFeeds = await fetchAllSources();
  if (!rawFeeds.trim()) throw new Error("No feed data fetched.");

  const prompt = `You are the Senior AI Recruitment Manager for "Elite Workforce Solutions" (UAE).
  Analyze the UAE recruitment data below and extract 10 to 14 genuine UAE vacancies (include a balanced mix of BOTH urgent/daily/short-term/walk-in jobs AND permanent monthly company jobs).
  STRICT RULES:
  - Reject any job asking for visa fees, agent commission, or personal ID numbers.
  - Categorize "category" strictly as one of: "MEP / Electrician", "HVAC", "Welder / Fitter", "Civil / Mason", "Logistics / Storekeeper", "General Helper".
  - Categorize "emirate" strictly as one of: "Dubai", "Ajman", "Sharjah", "Abu Dhabi".
  - Categorize "type" strictly as either "Daily Work" (if urgent, immediate joining, per-day pay, short-term, shutdown, or walk-in interview) OR "Permanent Job" (for regular monthly/long-term company roles).
  - Assign "trust_score" (1 to 10): 8-10 if direct company walk-in or verified portal link exists; 5-7 if details are partial.
  - Estimate accurate area Latitude ("lat") and Longitude ("lng") in UAE (e.g., Al Quoz, Sajja, Ajman Industrial, Mussafah).

  Also generate ONE ready-to-post bilingual (English + Hindi) Facebook caption promoting these new UAE Daily & Permanent jobs on Elite Workforce Solutions (https://eliteworkforceservice.com/) with relevant UAE job hashtags.

  Return ONLY valid raw JSON (no markdown) in this exact object structure:
  {
    "social_caption": "string",
    "jobs": [
      {
        "title": "string",
        "company": "string",
        "location": "string",
        "emirate": "string",
        "category": "string",
        "salary": "string",
        "contact": "string",
        "apply_url": "string",
        "type": "Daily Work",
        "trust_score": 8,
        "lat": 25.2048,
        "lng": 55.2708
      }
    ]
  }

  SOURCE DATA:
  ${rawFeeds}`;

  const aiResponse = await generateWithFreeGemini(prompt);
  const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error("Invalid JSON object from AI.");

  const parsed = JSON.parse(jsonMatch[0]);
  const jobs = Array.isArray(parsed.jobs) ? parsed.jobs : [];
  const socialCaption = parsed.social_caption || "";

  const existingRes = await fetch(`${SB_URL}/rest/v1/ai_jobs?select=company,title`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });
  const existing = await existingRes.json();
  const seen = new Set((Array.isArray(existing) ? existing : []).map(j => `${j.company}_${j.title}`.toLowerCase()));

  const freshJobs = jobs
    .filter(j => j.title && !seen.has(`${j.company}_${j.title}`.toLowerCase()))
    .map((j, idx) => {
      const score = Number(j.trust_score) || 7;
      const detectedType = classifyAiJobType(j.type, j.title, j.salary, j.location);
      return {
        title: j.title,
        company: j.company || "UAE Employer",
        location: j.location || `${j.emirate || "Dubai"}, UAE`,
        emirate: j.emirate || "Dubai",
        category: j.category || "General Helper",
        salary: j.salary || "As per UAE labor standards",
        contact: j.contact || "Direct Walk-in / Official Portal",
        apply_url: j.apply_url || "",
        type: detectedType,
        trust_score: score,
        status: score >= 7 ? "approved" : "pending",
        lat: parseFloat(j.lat) || 25.2048,
        lng: parseFloat(j.lng) || 55.2708,
        maps_link: j.lat && j.lng ? `https://www.google.com/maps?q=${j.lat},${j.lng}` : "",
        social_caption: idx === 0 ? socialCaption : ""
      };
    });

  if (freshJobs.length === 0) {
    console.log("No new unique jobs found.");
    return;
  }

  const insertRes = await fetch(`${SB_URL}/rest/v1/ai_jobs`, {
    method: "POST",
    headers: {
      apikey: SB_KEY,
      Authorization: `Bearer ${SB_KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=minimal"
    },
    body: JSON.stringify(freshJobs)
  });

  console.log("Pro Job Finder complete! Status:", insertRes.status, "Saved:", freshJobs.length);

  if (insertRes.ok) {
    await postToFacebookPage(socialCaption, freshJobs);
  }
}

runProJobFinder();
