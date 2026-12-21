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

const PORTAL_URL = "https://uaesupplier0.github.io/ELITE-WORKFORCE-SOLUTIONS/";
const CARD_IMAGE_PATH = path.resolve(process.cwd(), "assets/ews-job-card.jpg");

const VIDEO_THEMES = [
  {
    name: "Royal Navy",
    bg0: "#061024",
    bg1: "#0F2954",
    card: "#122C59",
    stroke: "#3B6EC2",
    accent: "#F59E0B",
    accentText: "#061024",
    pill: "#10B981",
    transition: "slideleft",
    freqs: [220, 277.18, 329.63]
  },
  {
    name: "Emirates Emerald",
    bg0: "#051C18",
    bg1: "#0D3B32",
    card: "#10453B",
    stroke: "#2E8A78",
    accent: "#FBBF24",
    accentText: "#051C18",
    pill: "#34D399",
    transition: "wipeleft",
    freqs: [196, 246.94, 293.66]
  },
  {
    name: "Sunset Slate",
    bg0: "#17110B",
    bg1: "#362312",
    card: "#422B17",
    stroke: "#9C6434",
    accent: "#FB923C",
    accentText: "#17110B",
    pill: "#38BDF8",
    transition: "smoothleft",
    freqs: [246.94, 311.13, 369.99]
  },
  {
    name: "Midnight Indigo",
    bg0: "#100B26",
    bg1: "#251954",
    card: "#2E1F66",
    stroke: "#6B4CD4",
    accent: "#38BDF8",
    accentText: "#0B081C",
    pill: "#FBBF24",
    transition: "fade",
    freqs: [261.63, 329.63, 392.0]
  },
  {
    name: "Crimson Steel",
    bg0: "#1A0A0E",
    bg1: "#3A121D",
    card: "#471624",
    stroke: "#A83250",
    accent: "#FACC15",
    accentText: "#1A0A0E",
    pill: "#4ADE80",
    transition: "slideleft",
    freqs: [207.65, 261.63, 311.13]
  }
];

const VOICE_HOOKS = [
  "Namaskar! Elite Workforce Solutions UAE mein aaj ki direct company vacancies aa gayi hain.",
  "UAE mein urgent job dhoondh rahe hain? Aaj ki verified openings check karein.",
  "Bina kisi agent fees ke Dubai, Sharjah aur Ajman mein seedhi bharti shuru ho gayi hai.",
  "Aaj hi apna role select karein — UAE ki top companies mein immediate joining available hai."
];

function getRunSeed(jobsList) {
  const hourBucket = Math.floor(Date.now() / (60 * 60 * 1000));
  const titleHash = (jobsList[0]?.title || "EWS")
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return hourBucket + titleHash;
}

function rotateArray(arr, offset) {
  if (!arr.length) return [];
  const k = ((offset % arr.length) + arr.length) % arr.length;
  return arr.slice(k).concat(arr.slice(0, k));
}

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
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" }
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

function wrapSvgLines(text, maxChars = 28, maxLines = 2) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];

  const lines = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/[.…]+$/, "") + "...";
  }

  return lines;
}

function renderTspans(text, x, startY, lineHeight, maxChars = 28, maxLines = 2) {
  return wrapSvgLines(text, maxChars, maxLines)
    .map((line, i) => `<tspan x="${x}" dy="${i === 0 ? startY : lineHeight}">${escapeXml(line)}</tspan>`)
    .join("");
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

function buildSlideSvg({ width, height, mode, job, index, total, jobsCount, todayStr, theme }) {
  const isReel = height > 1500;
  const topOffset = isReel ? 175 : 70;
  const centerY = Math.round(height / 2);

  const headerSvg = `
    <g transform="translate(64, ${topOffset})">
      <rect width="560" height="60" rx="30" fill="${theme.card}" stroke="${theme.stroke}" stroke-width="2" />
      <rect x="22" y="18" width="8" height="24" fill="#EF4444" />
      <rect x="30" y="18" width="24" height="8" fill="#10B981" />
      <rect x="30" y="26" width="24" height="8" fill="#FFFFFF" />
      <rect x="30" y="34" width="24" height="8" fill="#111827" />
      <text x="70" y="37" fill="#F8FAFC" font-size="21" font-weight="800" font-family="DejaVu Sans, sans-serif">ELITE WORKFORCE UAE</text>

      <rect x="722" y="0" width="230" height="60" rx="30" fill="${theme.card}" stroke="${theme.accent}" stroke-width="2" />
      <text x="837" y="37" text-anchor="middle" fill="${theme.accent}" font-size="21" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(todayStr)}</text>
    </g>
  `;

  let bodySvg = "";

  if (mode === "intro") {
    bodySvg = `
      <g transform="translate(64, ${centerY - 240})">
        <rect width="390" height="54" rx="27" fill="${theme.accent}" />
        <text x="195" y="35" text-anchor="middle" fill="${theme.accentText}" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">VERIFIED UAE HIRING</text>

        <text x="0" y="145" fill="#FFFFFF" font-size="76" font-weight="800" font-family="DejaVu Sans, sans-serif">URGENT JOBS</text>
        <text x="0" y="232" fill="${theme.accent}" font-size="72" font-weight="800" font-family="DejaVu Sans, sans-serif">ACROSS UAE</text>

        <rect x="0" y="275" width="952" height="145" rx="26" fill="${theme.card}" stroke="${theme.stroke}" stroke-width="2" />
        <text x="36" y="335" fill="#F8FAFC" font-size="31" font-weight="700" font-family="DejaVu Sans, sans-serif">${jobsCount} Active Daily &amp; Permanent Openings</text>
        <text x="36" y="388" fill="${theme.pill}" font-size="28" font-weight="700" font-family="DejaVu Sans, sans-serif">Direct Company Hiring  •  Zero Agent Fees</text>
      </g>
    `;
  } else if (mode === "job" && job) {
    const isDaily = job.type === "Daily Work";
    const badgeBg = isDaily ? theme.accent : theme.pill;
    const badgeLabel = isDaily ? "DAILY / IMMEDIATE JOINING" : "PERMANENT COMPANY ROLE";
    const titleLines = wrapSvgLines(job.title, 26, 2);
    const titleShift = titleLines.length > 1 ? 46 : 0;

    bodySvg = `
      <g transform="translate(64, ${centerY - 325})">
        <text x="0" y="0" fill="#CBD5E1" font-size="25" font-weight="800" font-family="DejaVu Sans, sans-serif">OPENING ${index + 1} OF ${total}</text>

        <rect x="0" y="32" width="952" height="${565 + titleShift}" rx="34" fill="${theme.card}" stroke="${theme.stroke}" stroke-width="3" />
        <rect x="0" y="32" width="952" height="14" rx="7" fill="${badgeBg}" />

        <rect x="44" y="82" width="420" height="52" rx="26" fill="${badgeBg}" />
        <text x="254" y="115" text-anchor="middle" fill="${theme.accentText}" font-size="21" font-weight="800" font-family="DejaVu Sans, sans-serif">${badgeLabel}</text>

        <text x="44" y="0" fill="#FFFFFF" font-size="44" font-weight="800" font-family="DejaVu Sans, sans-serif">${renderTspans(job.title, 44, 198, 50, 26, 2)}</text>
        <text x="44" y="${275 + titleShift}" fill="${theme.accent}" font-size="28" font-weight="700" font-family="DejaVu Sans, sans-serif">${renderTspans(`COMPANY: ${job.company}`, 44, 0, 34, 38, 1)}</text>
        <text x="44" y="${336 + titleShift}" fill="#E2E8F0" font-size="27" font-weight="600" font-family="DejaVu Sans, sans-serif">${renderTspans(`LOCATION: ${job.location} (${job.emirate})`, 44, 0, 34, 40, 1)}</text>
        <text x="44" y="${398 + titleShift}" fill="${theme.pill}" font-size="28" font-weight="800" font-family="DejaVu Sans, sans-serif">${renderTspans(`PACKAGE: ${job.salary}`, 44, 0, 34, 38, 1)}</text>

        <rect x="44" y="${456 + titleShift}" width="864" height="76" rx="20" fill="${theme.bg0}" stroke="${theme.stroke}" stroke-width="2" />
        <text x="476" y="${502 + titleShift}" text-anchor="middle" fill="#FFFFFF" font-size="25" font-weight="700" font-family="DejaVu Sans, sans-serif">Trade: ${escapeXml(job.category)}  •  Free Online Apply</text>
      </g>
    `;
  } else {
    bodySvg = `
      <g transform="translate(64, ${centerY - 255})">
        <text x="476" y="35" text-anchor="middle" fill="${theme.accent}" font-size="28" font-weight="800" font-family="DejaVu Sans, sans-serif">START YOUR UAE CAREER TODAY</text>
        <text x="476" y="122" text-anchor="middle" fill="#FFFFFF" font-size="64" font-weight="800" font-family="DejaVu Sans, sans-serif">APPLY ONLINE NOW</text>
        <text x="476" y="190" text-anchor="middle" fill="#CBD5E1" font-size="29" font-weight="600" font-family="DejaVu Sans, sans-serif">100% Free Registration  •  Direct Employer Contact</text>

        <rect x="26" y="255" width="900" height="150" rx="30" fill="${theme.accent}" />
        <text x="476" y="316" text-anchor="middle" fill="${theme.accentText}" font-size="24" font-weight="800" font-family="DejaVu Sans, sans-serif">OFFICIAL JOB PORTAL</text>
        <text x="476" y="372" text-anchor="middle" fill="${theme.accentText}" font-size="29" font-weight="800" font-family="DejaVu Sans, sans-serif">uaesupplier0.github.io/ELITE-WORKFORCE-SOLUTIONS</text>
      </g>
    `;
  }

  const footerY = height - (isReel ? 175 : 90);

  return `
    <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${theme.bg0}" />
          <stop offset="55%" stop-color="${theme.bg1}" />
          <stop offset="100%" stop-color="${theme.bg0}" />
        </linearGradient>
      </defs>
      <rect width="${width}" height="${height}" fill="url(#bgGrad)" />
      <rect x="28" y="28" width="${width - 56}" height="${height - 56}" rx="36" fill="none" stroke="${theme.stroke}" stroke-width="2" />
      ${headerSvg}
      ${bodySvg}
      <text x="${width / 2}" y="${footerY}" text-anchor="middle" fill="#CBD5E1" font-size="23" font-weight="700" font-family="DejaVu Sans, sans-serif">Elite Workforce Solutions  •  UAE Verified Manpower Portal</text>
    </svg>
  `;
}

function buildAudioTrack(jobsList, totalDuration, tempDir, seed, theme) {
  const mixedAudioPath = path.join(tempDir, "final_audio.m4a");
  const bgMusicPath = path.join(tempDir, "bg_music.wav");
  const voiceMp3Path = path.join(tempDir, "voiceover.mp3");

  const [f1, f2, f3] = theme.freqs;
  const pulseHz = seed % 2 === 0 ? 2 : 3;
  const cutoff = 1500 + (seed % 4) * 200;

  const musicExpr =
    `0.15*sin(2*PI*${f1}*t)*(0.6+0.4*sin(2*PI*${pulseHz}*t)) + ` +
    `0.11*sin(2*PI*${f2}*t)*(0.5+0.5*cos(2*PI*1.5*t)) + ` +
    `0.11*sin(2*PI*${f3}*t)*(0.6+0.4*sin(2*PI*1*t)) + ` +
    `0.07*sin(2*PI*${f1 * 2}*t)*exp(-2.5*mod(t,0.5))`;

  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-f",
      "lavfi",
      "-i",
      `aevalsrc='${musicExpr}|${musicExpr}':s=44100:d=${totalDuration.toFixed(2)}`,
      "-af",
      `lowpass=f=${cutoff},afade=t=in:st=0:d=1,afade=t=out:st=${Math.max(1, totalDuration - 1.5).toFixed(2)}:d=1.5`,
      bgMusicPath
    ],
    { stdio: "pipe" }
  );

  const hook = VOICE_HOOKS[seed % VOICE_HOOKS.length];
  const topRoles = jobsList
    .slice(0, 3)
    .map(j => `${j.title} in ${j.emirate}`)
    .join(", ");
  const voiceScript = `${hook} Featured roles hain: ${topRoles}. Free online registration ke liye abhi Elite Workforce Solutions portal visit karein.`;

  let hasVoice = false;
  try {
    execFileSync("gtts-cli", [voiceScript, "--lang", "hi", "--output", voiceMp3Path], {
      stdio: "pipe",
      timeout: 20000
    });
    if (fs.existsSync(voiceMp3Path) && fs.statSync(voiceMp3Path).size > 1000) {
      hasVoice = true;
    }
  } catch (err) {
    console.warn("Voiceover skipped:", err.message);
  }

  if (hasVoice) {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        bgMusicPath,
        "-i",
        voiceMp3Path,
        "-filter_complex",
        "[0:a]volume=0.32[bg];[1:a]adelay=450|450,volume=1.7[vo];[bg][vo]amix=inputs=2:duration=first:dropout_transition=2[aout]",
        "-map",
        "[aout]",
        "-t",
        totalDuration.toFixed(2),
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        mixedAudioPath
      ],
      { stdio: "pipe" }
    );
  } else {
    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        bgMusicPath,
        "-t",
        totalDuration.toFixed(2),
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        mixedAudioPath
      ],
      { stdio: "pipe" }
    );
  }

  return mixedAudioPath;
}

function buildRecruitmentVideo(jobsList, width, height, outputPath, seed, theme) {
  const featured = jobsList.slice(0, 4);
  const todayStr = new Date()
    .toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Dubai"
    })
    .toUpperCase();

  const tempDir = fs.mkdtempSync("/tmp/ews-video-");
  const slides = [
    { svg: buildSlideSvg({ width, height, mode: "intro", jobsCount: jobsList.length, todayStr, theme }), duration: 3.4 },
    ...featured.map((job, idx) => ({
      svg: buildSlideSvg({ width, height, mode: "job", job, index: idx, total: featured.length, todayStr, theme }),
      duration: 3.7
    })),
    { svg: buildSlideSvg({ width, height, mode: "cta", todayStr, theme }), duration: 3.8 }
  ];

  const ffInputs = [];
  const filterParts = [];
  const fadeDur = 0.45;
  let coverPngBuffer = null;

  slides.forEach((slide, i) => {
    const pngBuf = renderSvgToPng(slide.svg, width);
    if (i === 0) coverPngBuffer = pngBuf;
    const pngPath = path.join(tempDir, `slide_${i}.png`);
    fs.writeFileSync(pngPath, pngBuf);
    ffInputs.push("-loop", "1", "-t", String(slide.duration), "-i", pngPath);
    filterParts.push(`[${i}:v]fps=30,format=yuv420p,setsar=1[v${i}]`);
  });

  let prevLabel = "v0";
  let offset = slides[0].duration - fadeDur;
  for (let i = 1; i < slides.length; i++) {
    const outLabel = i === slides.length - 1 ? "vout" : `xf${i}`;
    filterParts.push(
      `[${prevLabel}][v${i}]xfade=transition=${theme.transition}:duration=${fadeDur}:offset=${offset.toFixed(2)}[${outLabel}]`
    );
    prevLabel = outLabel;
    offset += slides[i].duration - fadeDur;
  }

  const totalDuration = offset + fadeDur;
  const mixedAudioPath = buildAudioTrack(featured, totalDuration, tempDir, seed, theme);
  ffInputs.push("-i", mixedAudioPath);

  execFileSync(
    "ffmpeg",
    [
      "-y",
      ...ffInputs,
      "-filter_complex",
      filterParts.join(";"),
      "-map",
      `[${prevLabel}]`,
      "-map",
      `${slides.length}:a`,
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
    ],
    { stdio: "pipe" }
  );

  fs.rmSync(tempDir, { recursive: true, force: true });
  return coverPngBuffer;
}

function buildHashtags(jobsList) {
  const tags = new Set();
  const tradeKeywords = [
    { key: "hvac", tag: "#HVAC" },
    { key: "electrician", tag: "#Electrician" },
    { key: "mep", tag: "#MEP" },
    { key: "welder", tag: "#Welder" },
    { key: "fitter", tag: "#Fitter" },
    { key: "plumber", tag: "#Plumber" },
    { key: "mason", tag: "#Mason" },
    { key: "civil", tag: "#CivilJobs" },
    { key: "storekeeper", tag: "#Storekeeper" },
    { key: "logistics", tag: "#Logistics" },
    { key: "driver", tag: "#Driver" },
    { key: "helper", tag: "#Helper" }
  ];

  jobsList.forEach(j => {
    const combined = `${j.title || ""} ${j.category || ""}`.toLowerCase();
    tradeKeywords.forEach(({ key, tag }) => {
      if (combined.includes(key)) tags.add(tag);
    });

    const emirateClean = String(j.emirate || "").replace(/[^a-zA-Z0-9]/g, "");
    if (emirateClean) tags.add(`#${emirateClean}Jobs`);
  });

  ["#UAEJobs", "#GulfJobs", "#UrgentHiring", "#WalkInInterview", "#DailyWorkUAE", "#EliteWorkforceSolutions"].forEach(
    t => tags.add(t)
  );

  return Array.from(tags).slice(0, 20).join(" ");
}

async function publishTextStatus(message) {
  const res = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, access_token: FB_PAGE_ACCESS_TOKEN })
  });
  const data = await res.json();
  if (!res.ok || !data.id) throw new Error("FB text status failed: " + JSON.stringify(data));
  console.log("Facebook Text Status published:", data.id);
}

async function uploadUnpublishedPhoto(buffer, mime, fileName) {
  const formData = new FormData();
  formData.append("source", new Blob([buffer], { type: mime }), fileName);
  formData.append("published", "false");
  formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

  const res = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photos`, {
    method: "POST",
    body: formData
  });
  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error("FB unpublished photo failed: " + JSON.stringify(data));
  }
  return data.id;
}

async function publishStatusWithImages(statusMessage, images = []) {
  const validImages = images.filter(img => img && img.buffer && img.buffer.length > 0);
  if (validImages.length === 0) {
    return publishTextStatus(statusMessage);
  }

  const mediaIds = [];
  for (const img of validImages.slice(0, 4)) {
    const id = await uploadUnpublishedPhoto(img.buffer, img.mime, img.fileName);
    mediaIds.push({ media_fbid: id });
  }

  const res = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/feed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message: statusMessage,
      attached_media: mediaIds,
      access_token: FB_PAGE_ACCESS_TOKEN
    })
  });
  const data = await res.json();
  if (!res.ok || !data.id) {
    throw new Error("FB status + images failed: " + JSON.stringify(data));
  }
  console.log("Facebook Status + Images published:", data.id);
  return data.id;
}

async function publishPhotoPost(fallbackPngBuffer, caption) {
  const hasSavedCard = fs.existsSync(CARD_IMAGE_PATH);
  const buffer = hasSavedCard ? fs.readFileSync(CARD_IMAGE_PATH) : fallbackPngBuffer;
  const mime = hasSavedCard ? "image/jpeg" : "image/png";
  const fileName = hasSavedCard ? "ews-job-card.jpg" : "ews-job-alert.png";

  if (!buffer || !buffer.length) throw new Error("FB image buffer is empty.");

  const formData = new FormData();
  formData.append("source", new Blob([buffer], { type: mime }), fileName);
  formData.append("caption", caption);
  formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

  const res = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photos`, {
    method: "POST",
    body: formData
  });
  const data = await res.json();
  if (!res.ok || !data.id) throw new Error("FB photo post failed: " + JSON.stringify(data));
  console.log("Facebook Photo Post published:", data.id);
}

async function publishFeedVideo(videoPath, title, description) {
  const videoBuffer = fs.readFileSync(videoPath);
  const formData = new FormData();
  formData.append("source", new Blob([videoBuffer], { type: "video/mp4" }), "uae-jobs-feed.mp4");
  formData.append("title", title);
  formData.append("description", description);
  formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

  const res = await fetch(`https://graph-video.facebook.com/v21.0/${FB_PAGE_ID}/videos`, {
    method: "POST",
    body: formData
  });
  const data = await res.json();
  if (res.ok && data.id) {
    console.log("Facebook Feed Video published:", data.id);
  } else {
    throw new Error("Facebook Feed Video failed: " + JSON.stringify(data));
  }
}

async function publishFacebookReel(videoPath, description) {
  const videoBuffer = fs.readFileSync(videoPath);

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
    throw new Error("Facebook Reel start failed: " + JSON.stringify(startData));
  }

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
    throw new Error("Facebook Reel binary upload failed: " + JSON.stringify(uploadData));
  }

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
    console.log("Facebook Reel published:", startData.video_id);
  } else {
    throw new Error("Facebook Reel publish failed: " + JSON.stringify(finishData));
  }
}

async function postBothToFacebookPage(socialCaption, freshJobs) {
  if (!FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    console.warn("Facebook secrets missing — skipping Facebook post.");
    return;
  }

  const approvedJobs = freshJobs.filter(j => j.status === "approved");
  const basePool = approvedJobs.length > 0 ? approvedJobs : freshJobs;
  const seed = getRunSeed(basePool);
  const theme = VIDEO_THEMES[seed % VIDEO_THEMES.length];
  const jobsToHighlight = rotateArray(basePool, seed).slice(0, 5);

  const jobSummaryLines = jobsToHighlight
    .map(j => `• ${j.title} (${j.emirate}) — ${j.type}`)
    .join("\n");

  const hashtagsBlock = buildHashtags(jobsToHighlight);
  const cleanCaption = (socialCaption || "").replace(/#\w+/g, "").trim();

  const finalMessage = cleanCaption
    ? `${cleanCaption}\n\nLatest Openings:\n${jobSummaryLines}\n\nApply Online Now: ${PORTAL_URL}\n\n${hashtagsBlock}`
    : `New UAE Daily & Permanent Job Vacancies!\n\n${jobSummaryLines}\n\nDirect Company & Verified Manpower Requirements — Zero Agent Fees!\nApply Now: ${PORTAL_URL}\n\n${hashtagsBlock}`;

  const shortStatus = `URGENT UAE HIRING ALERT (${jobsToHighlight.length} New Openings)\n\n${jobSummaryLines}\n\nFree Online Registration: ${PORTAL_URL}\n${hashtagsBlock}`;

  const videoTitle = `URGENT UAE HIRING (${jobsToHighlight.length} Openings) | Elite Workforce Solutions`;
  const feedVideoPath = "/tmp/ews-feed-1080x1350.mp4";
  const reelVideoPath = "/tmp/ews-reel-1080x1920.mp4";

  let feedCoverPng = null;
  try {
    console.log(`Rendering with theme "${theme.name}" & transition "${theme.transition}"...`);
    feedCoverPng = buildRecruitmentVideo(jobsToHighlight, 1080, 1350, feedVideoPath, seed, theme);
    buildRecruitmentVideo(jobsToHighlight, 1080, 1920, reelVideoPath, seed + 1, theme);

    const imagesToPost = [];
    if (fs.existsSync(CARD_IMAGE_PATH)) {
      imagesToPost.push({
        buffer: fs.readFileSync(CARD_IMAGE_PATH),
        mime: "image/jpeg",
        fileName: "ews-job-card.jpg"
      });
    }
    if (feedCoverPng && feedCoverPng.length > 0) {
      imagesToPost.push({
        buffer: feedCoverPng,
        mime: "image/png",
        fileName: "ews-cover-slide.png"
      });
    }

    const publishTasks = [
      ["Status + Images", () => publishStatusWithImages(shortStatus, imagesToPost)],
      ["Feed Video", () => publishFeedVideo(feedVideoPath, videoTitle, finalMessage)],
      ["Facebook Reel", () => publishFacebookReel(reelVideoPath, finalMessage)]
    ];

    for (const [label, taskFn] of publishTasks) {
      try {
        await taskFn();
      } catch (err) {
        console.error(`[${label}] failed (continuing next):`, err.message);
      }
    }
  } catch (err) {
    console.error("Video render error:", err.message);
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

  Also generate ONE ready-to-post bilingual (English + Hindi) Facebook caption promoting these new UAE Daily & Permanent jobs on Elite Workforce Solutions (${PORTAL_URL}).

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
  const seen = new Set(
    (Array.isArray(existing) ? existing : []).map(j => `${j.company}_${j.title}`.toLowerCase())
  );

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
