const GEMINI_KEY = process.env.GEMINI_API_KEY;
const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;

async function fetchLiveFeeds() {
  const feeds = [
    "https://news.google.com/rss/search?q=UAE+walk+in+interview+Dubai+OR+Sharjah+OR+Ajman+when:7d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=Dubai+hiring+electrician+OR+technician+OR+plumber+OR+welder+OR+helper+when:7d&hl=en-AE&gl=AE&ceid=AE:en",
    "https://news.google.com/rss/search?q=UAE+jobs+storekeeper+OR+driver+OR+mason+OR+HVAC+when:7d&hl=en-AE&gl=AE&ceid=AE:en"
  ];
  let combined = "";
  for (const url of feeds) {
    try {
      const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (r.ok) {
        const xml = await r.text();
        combined += xml.slice(0, 12000) + "\n";
      } else {
        console.warn("Feed status:", r.status, url);
      }
    } catch (e) {
      console.warn("Feed skipped:", url, e.message);
    }
  }
  return combined;
}

async function generateFreeTier(prompt) {
  const models = [
    "gemini-2.5-flash",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite"
  ];
  let lastError = null;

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
      console.log("Success with free model:", model);
      return data.candidates[0].content.parts[0].text;
    }
    lastError = { model, error: data.error?.message || data };
    console.warn(`Skipped ${model}:`, lastError.error);
  }
  throw new Error("No free tier model available: " + JSON.stringify(lastError));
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

  // 2. Live Google News UAE RSS feeds se vacancies lana
  const feedData = await fetchLiveFeeds();
  if (!feedData.trim()) {
    throw new Error("Could not fetch live UAE job feeds.");
  }

  const prompt = `Analyze the UAE job news and recruitment RSS items below and extract 6 to 10 genuine UAE job opportunities or walk-in recruitment drives in Dubai, Ajman, Sharjah, and Abu Dhabi (especially technical trades like Electrician, Plumber, Welder, HVAC Technician, Storekeeper, Driver, Mason, or Helper).
  STRICT RULE: Exclude any job asking for visa fees or agency charges.
  Estimate accurate UAE area Latitude and Longitude.
  Return ONLY a raw JSON array (no markdown, no explanation) with exact keys:
  title, company, location, salary, contact, type, lat, lng

  FEED DATA:
  ${feedData}`;

  const rawText = await generateFreeTier(prompt);
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) throw new Error("No JSON array returned.");

  const jobs = JSON.parse(jsonMatch[0]);

  // 3. Duplicate filter + Supabase mein save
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
      salary: j.salary || "As per UAE labor standards",
      contact: j.contact || "Direct Walk-in / Official Portal",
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
