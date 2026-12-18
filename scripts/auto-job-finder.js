const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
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

function renderSvgToPng(svg, width) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    font: {
      loadSystemFonts: true,
      defaultFontFamily: "DejaVu Sans"
    }
  });
  return resvg.render().asPng();
}

function buildSlideSvg({ width, height, mode, job, index, total, jobsCount, todayStr }) {
  const isReel = height > 1500;
  const topOffset = isReel ? 180 : 75;
  const centerY = Math.round(height / 2);

  const headerSvg = `
    <g transform="translate(64, ${topOffset})">
      <rect width="540" height="58" rx="29" fill="#102852" stroke="#2B4F8C" stroke-width="2" />
      <rect x="22" y="17" width="8" height="24" fill="#EF4444" />
      <rect x="30" y="17" width="24" height="8" fill="#10B981" />
      <rect x="30" y="25" width="24" height="8" fill="#FFFFFF" />
      <rect x="30" y="33" width="24" height="8" fill="#111827" />
      <text x="70" y="36" fill="#F8FAFC" font-size="21" font-weight="700" font-family="DejaVu Sans, sans-serif">ELITE WORKFORCE SOLUTIONS</text>

      <rect x="732" y="0" width="220" height="58" rx="29" fill="#102852" stroke="#F59E0B" stroke-width="2" />
      <text x="842" y="36" text-anchor="middle" fill="#FBBF24" font-size="21" font-weight="700" font-family="DejaVu Sans, sans-serif">${escapeXml(todayStr)}</text>
    </g>
  `;

  let bodySvg = "";

  if (mode === "intro") {
    bodySvg = `
      <g transform="translate(64, ${centerY - 220})">
        <rect width="380" height="52" rx="26" fill="#F59E0B" />
        <text x="190" y="34" text-anchor="middle" fill="#060F21" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">NEW UAE JOB ALERT</text>

        <text x="0" y="145" fill="#FFFFFF" font-size="78" font-weight="800" font-family="DejaVu Sans, sans-serif">URGENT HIRING</text>
        <text x="0" y="235" fill="#FBBF24" font-size="74" font-weight="800" font-family="DejaVu Sans, sans-serif">ACROSS UAE 🇦🇪</text>

        <text x="0" y="325" fill="#CBD5E1" font-size="32" font-weight="400" font-family="DejaVu Sans, sans-serif">${jobsCount} Verified Daily &amp; Permanent Openings</text>
        <text x="0" y="380" fill="#34D399" font-size="30" font-weight="700" font-family="DejaVu Sans, sans-serif">✓ Direct Company  •  ✓ Zero Agent Fees</text>
      </g>
    `;
  } else if (mode === "job" && job) {
    const isDaily = job.type === "Daily Work";
    const badgeBg = isDaily ? "#F59E0B" : "#10B981";
    const badgeLabel = isDaily ? "DAILY / URGENT JOINING" : "PERMANENT COMPANY ROLE";
    const title = escapeXml(trimText(job.title, 28));
    const company = escapeXml(trimText(job.company, 36));
    const location = escapeXml(trimText(`${job.location} (${job.emirate})`, 40));
    const salary = escapeXml(trimText(job.salary, 36));

    bodySvg = `
      <g transform="translate(64, ${centerY - 310})">
        <text x="0" y="0" fill="#93C5FD" font-size="26" font-weight="700" letter-spacing="2" font-family="DejaVu Sans, sans-serif">VACANCY ${index + 1} OF ${total}</text>

        <rect x="0" y="34" width="952" height="540" rx="32" fill="#0F2244" stroke="#2B4F8C" stroke-width="3" />
        <rect x="0" y="34" width="952" height="14" rx="7" fill="${badgeBg}" />

        <rect x="44" y="84" width="380" height="52" rx="26" fill="${badgeBg}" />
        <text x="234" y="117" text-anchor="middle" fill="#060F21" font-size="21" font-weight="800" font-family="DejaVu Sans, sans-serif">${badgeLabel}</text>

        <text x="44" y="215" fill="#FFFFFF" font-size="48" font-weight="800" font-family="DejaVu Sans, sans-serif">${title}</text>
        <text x="44" y="280" fill="#FBBF24" font-size="30" font-weight="700" font-family="DejaVu Sans, sans-serif">🏢 ${company}</text>
        <text x="44" y="345" fill="#E2E8F0" font-size="28" font-weight="400" font-family="DejaVu Sans, sans-serif">📍 ${location}</text>
        <text x="44" y="410" fill="#34D399" font-size="30" font-weight="700" font-family="DejaVu Sans, sans-serif">💰 ${salary}</text>

        <rect x="44" y="462" width="864" height="72" rx="18" fill="#163161" />
        <text x="476" y="506" text-anchor="middle" fill="#FFFFFF" font-size="25" font-weight="700" font-family="DejaVu Sans, sans-serif">Category: ${escapeXml(job.category)} • Direct Apply</text>
      </g>
    `;
  } else {
    bodySvg = `
      <g transform="translate(64, ${centerY - 250})">
        <text x="476" y="40" text-anchor="middle" fill="#FBBF24" font-size="30" font-weight="800" letter-spacing="2" font-family="DejaVu Sans, sans-serif">READY TO START WORK?</text>
        <text x="476" y="130" text-anchor="middle" fill="#FFFFFF" font-size="66" font-weight="800" font-family="DejaVu Sans, sans-serif">APPLY ONLINE NOW</text>
        <text x="476" y="200" text-anchor="middle" fill="#CBD5E1" font-size="30" font-weight="400" font-family="DejaVu Sans, sans-serif">100% Free Registration • Direct Employer Contact</text>

        <rect x="36" y="265" width="880" height="140" rx="28" fill="url(#goldGrad)" />
        <text x="476" y="325" text-anchor="middle" fill="#060F21" font-size="26" font-weight="800" font-family="DejaVu Sans, sans-serif">VISIT OUR OFFICIAL JOB PORTAL</text>
        <text x="476" y="378" text-anchor="middle" fill="#060F21" font-size="36" font-weight="800" font-family="DejaVu Sans, sans-serif">www.eliteworkforceservice.com</text>
      </g>
    `;
  }

  const footerY = height - (isReel ? 180 : 95);

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#050D1D" />
          <stop offset="50%" stop-color="#0B1E40" />
          <stop offset="100%" stop-color="#061226" />
        </linearGradient>
        <linearGradient id="goldGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#F59E0B" />
          <stop offset="100%" stop-color="#FBBF24" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bgGrad)" />
      <rect x="28" y="28" width="${width - 56}" height="${height - 56}" rx="36" fill="none" stroke="#1E3A6E" stroke-width="2" />
      ${headerSvg}
      ${bodySvg}
      <text x="${width / 2}" y="${footerY}" text-anchor="middle" fill="#94A3B8" font-size="24" font-weight="700" font-family="DejaVu Sans, sans-serif">eliteworkforceservice.com  •  UAE Workforce Network</text>
    </svg>
  `;
}

function buildRecruitmentVideo(jobsList, width, height, outputPath) {
  const featured = jobsList.slice(0, 4);
  const todayStr = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai"
  }).toUpperCase();

  const tempDir = fs.mkdtempSync("/tmp/ews-video-");
  const slides = [];

  slides.push({
    svg: buildSlideSvg({ width, height, mode: "intro", jobsCount: jobsList.length, todayStr }),
    duration: 3
  });

  featured.forEach((job, idx) => {
    slides.push({
      svg: buildSlideSvg({
        width,
        height,
        mode: "job",
        job,
        index: idx,
        total: featured.length,
        todayStr
      }),
      duration: 3.5
    });
  });

  slides.push({
    svg: buildSlideSvg({ width, height, mode: "cta", todayStr }),
    duration: 3.5
  });

  const ffInputs = [];
  const filterParts = [];
  const fadeDur = 0.45;
  let totalDuration = 0;

  slides.forEach((slide, i) => {
    const pngPath = path.join(tempDir, `slide_${i}.png`);
    fs.writeFileSync(pngPath, renderSvgToPng(slide.svg, width));
    ffInputs.push("-loop", "1", "-t", String(slide.duration), "-i", pngPath);

    filterParts.push(`[${i}:v]fps=30,format=yuv420p,setsar=1[v${i}]`);
  });

  // Silent stereo audio stream required by Facebook Reels API
  const audioIdx = slides.length;
  ffInputs.push("-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100");

  let prevLabel = "v0";
  let offset = slides[0].duration - fadeDur;

  for (let i = 1; i < slides.length; i++) {
    const outLabel = i === slides.length - 1 ? "vout" : `xf${i}`;
    filterParts.push(
      `[${prevLabel}][v${i}]xfade=transition=fade:duration=${fadeDur}:offset=${offset.toFixed(2)}[${outLabel}]`
    );
    prevLabel = outLabel;
    offset += slides[i].duration - fadeDur;
  }

  totalDuration = offset + fadeDur;

  const args = [
    "-y",
    ...ffInputs,
    "-filter_complex",
    filterParts.join(";"),
    "-map",
    `[${prevLabel}]`,
    "-map",
    `${audioIdx}:a`,
    "-t",
    totalDuration.toFixed(2),
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-b:a",
    "128k",
    "-movflags",
    "+faststart",
    outputPath
  ];

  execFileSync("ffmpeg", args, { stdio: "pipe" });
  fs.rmSync(tempDir, { recursive: true, force: true });
  return outputPath;
}

async function publishFeedVideo(videoPath, description) {
  const videoBuffer = fs.readFileSync(videoPath);
  const formData = new FormData();
  formData.append("source", new Blob([videoBuffer], { type: "video/mp4" }), "uae-jobs-feed.mp4");
  formData.append("description", description);
  formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

  const res = await fetch(`https://graph-video.facebook.com/v21.0/${FB_PAGE_ID}/videos`, {
    method: "POST",
    body: formData
  });
  const data = await res.json();
  if (res.ok && data.id) {
    console.log("Facebook Feed Video published! Video ID:", data.id);
  } else {
    console.error("Facebook Feed Video failed:", JSON.stringify(data));
  }
}

async function publishFacebookReel(videoPath, description) {
  const videoBuffer = fs.readFileSync(videoPath);

  // Step 1: Start Reel upload session
  const startRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_reels`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      upload_phase: "start",
      access_token: FB_PAGE_ACCESS_TOKEN
    })
  });
  const startData = await startRes.json();
  if (!startRes.ok || !startData.video_id || !startData.upload_url) {
    console.error("Facebook Reel start failed:", JSON.stringify(startData));
    return;
  }

  // Step 2: Upload video binary to rupload
  const uploadRes = await fetch(startData.upload_url, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${FB_PAGE_ACCESS_TOKEN}`,
      offset: "0",
      file_size: String(videoBuffer.length),
      "Content-Type": "application/octet-stream"
    },
    body: videoBuffer
  });
  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.success) {
    console.error("Facebook Reel binary upload failed:", JSON.stringify(uploadData));
    return;
  }

  // Step 3: Finish & Publish Reel
  const finishRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_reels`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      upload_phase: "finish",
      video_id: startData.video_id,
      video_state: "PUBLISHED",
      description,
      access_token: FB_PAGE_ACCESS_TOKEN
    })
  });
  const finishData = await finishRes.json();
  if (finishRes.ok && finishData.success) {
    console.log("Facebook Reel published successfully! Video ID:", startData.video_id);
  } else {
    console.error("Facebook Reel publish failed:", JSON.stringify(finishData));
  }
}

async function postBothToFacebookPage(socialCaption, freshJobs) {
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

  const feedVideoPath = "/tmp/ews-feed-1080x1350.mp4";
  const reelVideoPath = "/tmp/ews-reel-1080x1920.mp4";

  try {
    console.log("Rendering 1080x1350 Feed Video & 1080x1920 Vertical Reel...");
    buildRecruitmentVideo(jobsToHighlight, 1080, 1350, feedVideoPath);
    buildRecruitmentVideo(jobsToHighlight, 1080, 1920, reelVideoPath);

    await publishFeedVideo(feedVideoPath, finalMessage);
    await publishFacebookReel(reelVideoPath, finalMessage);
  } catch (err) {
    console.error("Dual Video Post error:", err.message);
  } finally {
    [feedVideoPath, reelVideoPath].forEach(p => {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    });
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
    await postBothToFacebookPage(socialCaption, freshJobs);
  }
}

runProJobFinder();
