const GEMINI_KEY = process.env.GEMINI_API_KEY;
const SB_URL = process.env.SUPABASE_URL;
const SB_KEY = process.env.SUPABASE_SECRET_KEY;

async function callGemini(prompt, useSearch = true) {
  const models = ["gemini-3-flash-preview", "gemini-2.5-flash-lite", "gemini-3.5-flash-lite"];
  let lastError = null;

  for (const model of models) {
    const body = { contents: [{ parts: [{ text: prompt }] }] };
    if (useSearch) body.tools = [{ google_search: {} }];

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      }
    );

    const data = await res.json();
    if (res.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
      console.log(`Success using model: ${model} (search=${useSearch})`);
      return data.candidates[0].content.parts[0].text;
    }
    lastError = { model, status: res.status, error: data.error?.message || data };
    console.warn(`Model ${model} failed:`, lastError.error);
  }

  throw new Error("All models failed. Last error: " + JSON.stringify(lastError));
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

  // 2. Genuine UAE jobs dhundhna
  const prompt = `Search for genuine UAE walk-in interviews and direct company vacancies posted in the last 48 hours in Dubai, Ajman, Sharjah, and Abu Dhabi for Electrician, Plumber, Welder, HVAC Technician, Storekeeper, Mason, and General Helper.
  STRICT RULE: Exclude any job asking for visa fees, agency charges, or unverified WhatsApp-only forwarding posts.
  Estimate accurate area Latitude and Longitude in UAE.
  Return ONLY a raw JSON array (no markdown, no explanation) with exact keys:
  title, company, location, salary, contact, type, lat, lng`;

  const rawText = await callGemini(prompt, true);
  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    console.error("Raw Gemini Text:", rawText);
    throw new Error("Could not find JSON array in Gemini response.");
  }

  const jobs = JSON.parse(jsonMatch[0]);

  // 3. Duplicate jobs filter karna
  const existingRes = await fetch(`${SB_URL}/rest/v1/ai_jobs?select=company,contact`, {
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }
  });
  const existing = await existingRes.json();
  const seen = new Set((Array.isArray(existing) ? existing : []).map(j => `${j.company}_${j.contact}`.toLowerCase()));

  const freshJobs = jobs
    .filter(j => j.title && !seen.has(`${j.company}_${j.contact}`.toLowerCase()))
    .map(j => ({
      title: j.title,
      company: j.company,
      location: j.location,
      salary: j.salary,
      contact: j.contact,
      type: j.type || "Urgent",
      lat: parseFloat(j.lat) || null,
      lng: parseFloat(j.lng) || null,
      maps_link: j.lat && j.lng ? `https://www.google.com/maps?q=${j.lat},${j.lng}` : ""
    }));

  if (freshJobs.length === 0) {
    console.log("No new unique jobs found.");
    return;
  }

  // 4. Nayi jobs Supabase mein save karna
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
