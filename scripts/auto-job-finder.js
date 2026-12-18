const GEMINI_KEY = process.env.GEMINI_API_KEY;
const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;
const JOOBLE_KEY = process.env.JOOBLE_API_KEY || ""; // Optional: Free API key from jooble.org/api/about
const FB_PAGE_ID = process.env.FB_PAGE_ID;
const FB_PAGE_ACCESS_TOKEN = process.env.FB_PAGE_ACCESS_TOKEN;

async function fetchAllSources() {
  const rssFeeds = [
    // 1. Daily / Urgent / Immediate Joining & Industrial Area Jobs (Dubai, Sharjah, Ajman, Abu Dhabi)
    "https://news.google.com/rss/search?q=UAE+urgent+hiring+immediate+joining+electrician+OR+helper+OR+welder+OR+HVAC+when:4d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=(Al+Quoz+OR+Sajja+OR+Ajman+OR+Mussafah)+walk+in+interview+OR+urgent+manpower+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=Dubai+OR+Sharjah+daily+basis+OR+short+term+OR+shutdown+technician+OR+helper+jobs+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    // 2. General UAE Walk-in & Permanent Technical Jobs
    "https://news.google.com/rss/search?q=UAE+walk+in+interview+Dubai+OR+Sharjah+OR+Ajman+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=Dubai+hiring+electrician+OR+HVAC+OR+plumber+OR+welder+OR+fitter+when:5d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=UAE+jobs+storekeeper+OR+driver+OR+mason+OR+helper+when:5d&hl=en-AE&gl=AE&ceid=AE:en"
  ];

  let combinedData = "";

  // 1. Live Google News UAE RSS Feeds (Daily + Permanent)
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

  // 2. Optional Jooble Real Job Board API (Daily/Urgent + Permanent Technical)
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
    const fbRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/feed`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: finalMessage,
        link: websiteUrl,
        access_token: FB_PAGE_ACCESS_TOKEN
      })
    });

    const fbData = await fbRes.json();
    if (fbRes.ok && fbData.id) {
      console.log("Facebook Page post published successfully! Post ID:", fbData.id);
    } else {
      console.error("Facebook Page post failed:", JSON.stringify(fbData));
    }
  } catch (err) {
    console.error("Facebook API request error:", err.message);
  }
}

async function runProJobFinder() {
  if (!GEMINI_KEY || !SB_URL || !SB_KEY) {
    throw new Error("Missing GitHub Secrets.");
  }

  // 1. 7 din se purani jobs auto-delete karna
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  await fetch(`${SB_URL}/rest/v1/ai_jobs?created_at=lt.${encodeURIComponent(sevenDaysAgo)}`, {
    method: "DELETE",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });

  // 2. Multi-source UAE job data fetch karna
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

  // 3. Duplicate check + Trust Score routing (7+ = Auto-Approved, <7 = Pending Admin Review)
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

  // 4. Nayi jobs save hone ke baad Facebook Page par auto-post karna
  if (insertRes.ok) {
    await postToFacebookPage(socialCaption, freshJobs);
  }
}

runProJobFinder();
