const GEMINI_KEY = process.env.GEMINI_API_KEY;
const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;

async function fetchLiveFeeds() {
  const feeds = [
    "https://www.gulftalent.com/uae/jobs/rss",
    "https://www.bayt.com/en/uae/jobs/rss/"
  ];
  let combined = "";
  for (const url of feeds) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (r.ok) {
        const xml = await r.text();
        combined += xml.slice(0, 18000) + "\n";
      }
    } catch (e) {
      console.warn("Feed skipped:", url);
    }
  }
  return combined;
}

async function runJobFinder() {
  if (!GEMINI_KEY || !SB_URL || !SB_KEY) {
    throw new Error("Missing GitHub Secrets.");
  }

  // 1. 7 din se purani jobs auto-delete karna
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  await fetch(`${SB_URL}/rest/v1/ai_jobs?created_at=lt.${encodeURIComponent(sevenDaysAgo)}`, {
    method: "DELETE",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });

  // 2. Live RSS feeds se raw data lana
  const feedData = await fetchLiveFeeds();
  if (!feedData.trim()) {
    throw new Error("Could not fetch live UAE job feeds.");
  }

  // 3. Gemini se clean JSON jobs extract karna (bina paid search tool ke)
  const prompt = `Extract genuine UAE vacancies (Dubai, Ajman, Sharjah, Abu Dhabi) from the XML job feed below. Prioritize technical, skilled, storekeeper, technician, driver, or helper roles if present, or other genuine UAE direct company roles.
  STRICT RULE: Exclude any job asking for visa fees or agency charges.
  Estimate accurate UAE area Latitude and Longitude.
  Return ONLY a raw JSON array (no markdown) with exact keys:
  title, company, location, salary, contact, type, lat, lng

  FEED DATA:
  ${feedData}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${GEMINI_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    }
  );

  const data = await res.json();
  if (!res.ok || !data.candidates?.[0]?.content?.parts?.[0]?.text) {
    console.error("Gemini Response:", JSON.stringify(data, null, 2));
    throw new Error("Gemini failed on free tier. Use Option 2 (Billing or Groq API).");
  }

  const rawText = data.candidates[0].content.parts[0].text;
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("No JSON array returned.");

  const jobs = JSON.parse(jsonMatch[0]);

  // 4. Duplicate filter + Supabase mein save
  const existingRes = await fetch(`${SB_URL}/rest/v1/ai_jobs?select=company,title`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });
  const existing = await existingRes.json();
  const seen = new Set((Array.isArray(existing) ? existing : []).map(j => `${j.company}_${j.title}`.toLowerCase()));

  const freshJobs = jobs
    .filter(j => j.title && !seen.has(`${j.company}_${j.title}`.toLowerCase()))
    .map(j => ({
      title: j.title,
      company: j.company || "UAE Employer",
      location: j.location || "Dubai, UAE",
      salary: j.salary || "As per company standards",
      contact: j.contact || "Apply via Portal",
      type: j.type || "Urgent",
      lat: parseFloat(j.lat) || 25.2048,
      lng: parseFloat(j.lng) || 55.2708,
      maps_link: j.lat && j.lng ? `https://www.google.com/maps?q=${j.lat},${j.lng}` : ""
    }));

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

  console.log("Saved jobs status:", insertRes.status, "Count:", freshJobs.length);
}

runJobFinder();
