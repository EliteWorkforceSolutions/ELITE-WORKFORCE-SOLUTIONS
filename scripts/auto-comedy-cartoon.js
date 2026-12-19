const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Resvg } = require("@resvg/resvg-js");

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const FB_PAGE_ID = process.env.ENT_FB_PAGE_ID;
const FB_PAGE_ACCESS_TOKEN = process.env.ENT_FB_PAGE_ACCESS_TOKEN;
const MANUAL_MODE = process.env.MANUAL_MODE || "";

function detectMode() {
  if (MANUAL_MODE === "comedy" || MANUAL_MODE === "cartoon") {
    return MANUAL_MODE;
  }
  const uaeHour = (new Date().getUTCHours() + 4) % 24;
  return uaeHour >= 6 && uaeHour < 14 ? "comedy" : "cartoon";
}

async function generateScriptWithGemini(mode) {
  const models = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite"
  ];

  const prompt =
    mode === "comedy"
      ? `You are a viral Hindi-English comedy scriptwriter for UAE workers (electricians, helpers, drivers, technicians).
Create a hilarious, fast-paced 3-scene comedy skit about UAE job/site life (e.g., Foreman vs Helper, Salary Day vs Month End, AC Technician in Dubai heat, Walk-in Interview excuses).
Keep narration punchy (1-2 short, funny Hinglish sentences per scene).

Choose one character per scene strictly from: "helper", "foreman", "boss", "rich_bro".

Return ONLY valid raw JSON (no markdown):
{
  "title": "DUBAI SALARY KA JADOO",
  "scenes": [
    {
      "badge": "PART 1 • SALARY DAY",
      "headline": "Salary Aate Hi Hero!",
      "dialogue": "Aaj toh Burj Khalifa pe party hogi bhai!",
      "voice_hi": "Jab salary account mein aati hai, toh helper bhi khud ko company ka malik samajhta hai!",
      "character": "rich_bro",
      "mood": "happy"
    },
    {
      "badge": "PART 2 • 20 DIN BAAD",
      "headline": "Month End Ki Haalat!",
      "dialogue": "Bhai, ek khubz mein do log kaam chala lenge!",
      "voice_hi": "Lekin bees din baad wahi sher, mobile ka balance dekh kar bheegi billi ban jaata hai!",
      "character": "helper",
      "mood": "shocked"
    },
    {
      "badge": "ENDING TWIST",
      "headline": "Overtime Ka Dhamaka!",
      "dialogue": "Boss bola aaj cash overtime milega!",
      "voice_hi": "Asli energy toh tab aati hai jab foreman bole, aaj overtime hai aur paisa cash milega!",
      "character": "foreman",
      "mood": "laugh"
    }
  ],
  "caption": "Tag your Dubai/UAE room partner 😂👇 Roz asli UAE jobs ke liye visit karein https://eliteworkforceservice.com/ #UAEComedy #DubaiLife #GulfWorkers #FunnyReels #HindiComedy"
}`
      : `You are a viral Hindi cartoon storyteller for Facebook Reels.
Create a funny, family-friendly 3-scene cartoon story (for example: a flying green snake cracking jokes in the clouds, a clever desert camel outsmarting a lazy tourist, a strict cat boss in an office, or a funny hero character).
Keep narration punchy (1-2 short, funny Hinglish sentences per scene).

Choose one character per scene strictly from: "snake", "camel", "cat_boss", "hero".

Return ONLY valid raw JSON (no markdown):
{
  "title": "UDNE WALA HARA SAAMP",
  "scenes": [
    {
      "badge": "CARTOON • PART 1",
      "headline": "Badalon Mein Swag!",
      "dialogue": "Zameen pe traffic hai, apun toh ud ke jayega!",
      "voice_hi": "Ek din ek hara saamp badalon ke upar udte hue bola, neeche bahut traffic hai bhai!",
      "character": "snake",
      "mood": "happy"
    },
    {
      "badge": "CARTOON • PART 2",
      "headline": "Oonth Ka Jawab!",
      "dialogue": "Bhai hawa kam hui toh seedha neeche girega!",
      "voice_hi": "Tabhi neeche khade oonth ne has kar kaha, zyada hawa mein mat ud, warna seedha ret mein girega!",
      "character": "camel",
      "mood": "laugh"
    },
    {
      "badge": "FUNNY CLIMAX",
      "headline": "Billi Boss Ki Entry!",
      "dialogue": "Udna band karo, pehle report submit karo!",
      "voice_hi": "Itne mein billi boss aa gayi aur boli, udna band karo, pehle aaj ki report submit karo!",
      "character": "cat_boss",
      "mood": "shocked"
    }
  ],
  "caption": "Agla cartoon kis par banayein? Comment mein likho! 😂👇 #HindiCartoon #DesiCartoonShow #FunnyCartoon #ComedyReels #ViralReels"
}`;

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
      const raw = data.candidates[0].content.parts[0].text;
      const match = raw.match(/\{[\s\S]*\}/);
      if (match) {
        console.log("Generated script using:", model);
        return JSON.parse(match[0]);
      }
    }
    lastErr = data.error?.message || model;
  }
  throw new Error("Gemini script generation failed: " + lastErr);
}

function escapeXml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapText(text, maxChars) {
  const words = String(text || "").trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length <= maxChars) {
      current = (current + " " + w).trim();
    } else {
      if (current) lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 3);
}

function renderCartoonCharacterSvg(character, mood, frameTick) {
  const bounceY = frameTick % 2 === 1 ? -14 : 0;
  const mouthOpen = frameTick % 2 === 1;
  const pupilShift = frameTick % 4 === 2 ? 5 : frameTick % 4 === 3 ? -5 : 0;

  const mouthSvg = mouthOpen
    ? `<ellipse cx="0" cy="36" rx="26" ry="20" fill="#7F1D1D" stroke="#111827" stroke-width="4" />
       <ellipse cx="0" cy="44" rx="16" ry="9" fill="#F87171" />`
    : mood === "shocked"
      ? `<circle cx="0" cy="36" r="14" fill="#7F1D1D" stroke="#111827" stroke-width="4" />`
      : `<path d="M -26 28 Q 0 52 26 28" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round" />`;

  const eyesSvg = `
    <circle cx="-32" cy="-14" r="22" fill="#FFFFFF" stroke="#111827" stroke-width="4" />
    <circle cx="32" cy="-14" r="22" fill="#FFFFFF" stroke="#111827" stroke-width="4" />
    <circle cx="${-32 + pupilShift}" cy="-14" r="9" fill="#111827" />
    <circle cx="${32 + pupilShift}" cy="-14" r="9" fill="#111827" />
    <circle cx="${-35 + pupilShift}" cy="-18" r="3" fill="#FFFFFF" />
    <circle cx="${29 + pupilShift}" cy="-18" r="3" fill="#FFFFFF" />
  `;

  if (character === "snake") {
    return `
      <g transform="translate(540, ${880 + bounceY})">
        <!-- Wings -->
        <path d="M -70 20 Q -190 -70 -160 40 Q -110 55 -70 35 Z" fill="#FEF08A" stroke="#111827" stroke-width="5" />
        <path d="M 70 20 Q 190 -70 160 40 Q 110 55 70 35 Z" fill="#FEF08A" stroke="#111827" stroke-width="5" />
        <!-- Coiled Green Body -->
        <path d="M -20 80 C -110 110, 110 150, -30 190 C -100 210, 60 235, 110 215" fill="none" stroke="#10B981" stroke-width="42" stroke-linecap="round" />
        <path d="M -20 80 C -110 110, 110 150, -30 190 C -100 210, 60 235, 110 215" fill="none" stroke="#047857" stroke-width="42" stroke-linecap="round" stroke-dasharray="18 26" opacity="0.45" />
        <!-- Snake Head -->
        <ellipse cx="0" cy="0" rx="82" ry="72" fill="#34D399" stroke="#111827" stroke-width="5" />
        <!-- Red Forked Tongue -->
        <path d="M 0 56 L 0 88 L -12 102 M 0 88 L 12 102" fill="none" stroke="#EF4444" stroke-width="5" stroke-linecap="round" />
        ${eyesSvg}
        ${mouthSvg}
      </g>
    `;
  }

  if (character === "camel") {
    return `
      <g transform="translate(540, ${890 + bounceY})">
        <!-- Neck -->
        <rect x="-32" y="45" width="64" height="140" rx="28" fill="#D97706" stroke="#111827" stroke-width="5" />
        <!-- Ears -->
        <ellipse cx="-78" cy="-36" rx="22" ry="14" transform="rotate(-25 -78 -36)" fill="#F59E0B" stroke="#111827" stroke-width="5" />
        <ellipse cx="78" cy="-36" rx="22" ry="14" transform="rotate(25 78 -36)" fill="#F59E0B" stroke="#111827" stroke-width="5" />
        <!-- Camel Face -->
        <rect x="-74" y="-68" width="148" height="145" rx="58" fill="#FBBF24" stroke="#111827" stroke-width="5" />
        <!-- Snout -->
        <ellipse cx="0" cy="34" rx="56" ry="38" fill="#FDE68A" stroke="#111827" stroke-width="4" />
        ${eyesSvg}
        ${mouthSvg}
      </g>
    `;
  }

  if (character === "cat_boss") {
    return `
      <g transform="translate(540, ${890 + bounceY})">
        <!-- Suit Body -->
        <path d="M -95 180 L -75 75 L 75 75 L 95 180 Z" fill="#1E293B" stroke="#111827" stroke-width="5" />
        <polygon points="0,80 -16,145 0,165 16,145" fill="#EF4444" />
        <!-- Cat Ears -->
        <polygon points="-76,-35 -64,-115 -14,-62" fill="#94A3B8" stroke="#111827" stroke-width="5" />
        <polygon points="76,-35 64,-115 14,-62" fill="#94A3B8" stroke="#111827" stroke-width="5" />
        <!-- Cat Head -->
        <ellipse cx="0" cy="0" rx="86" ry="76" fill="#CBD5E1" stroke="#111827" stroke-width="5" />
        <!-- Whiskers -->
        <line x1="-105" y1="15" x2="-55" y2="20" stroke="#111827" stroke-width="4" />
        <line x1="-105" y1="32" x2="-55" y2="30" stroke="#111827" stroke-width="4" />
        <line x1="105" y1="15" x2="55" y2="20" stroke="#111827" stroke-width="4" />
        <line x1="105" y1="32" x2="55" y2="30" stroke="#111827" stroke-width="4" />
        ${eyesSvg}
        <polygon points="-10,14 10,14 0,25" fill="#F472B6" />
        ${mouthSvg}
      </g>
    `;
  }

  // Human Comedy Characters: helper, foreman, boss, rich_bro
  const shirtColor =
    character === "foreman" ? "#2563EB" : character === "rich_bro" ? "#10B981" : "#F97316";
  const helmetColor =
    character === "foreman" ? "#FFFFFF" : character === "helper" ? "#FACC15" : null;

  return `
    <g transform="translate(540, ${895 + bounceY})">
      <!-- Shoulders / Shirt -->
      <path d="M -105 180 C -100 95, 100 95, 105 180 Z" fill="${shirtColor}" stroke="#111827" stroke-width="5" />
      <!-- Reflective Vest Stripes for Worker/Foreman -->
      ${
        helmetColor
          ? `<rect x="-56" y="108" width="18" height="72" fill="#A3E635" />
             <rect x="38" y="108" width="18" height="72" fill="#A3E635" />`
          : ""
      }
      <!-- Neck -->
      <rect x="-22" y="58" width="44" height="42" rx="14" fill="#FDBA74" stroke="#111827" stroke-width="4" />
      <!-- Head -->
      <ellipse cx="0" cy="0" rx="76" ry="78" fill="#FED7AA" stroke="#111827" stroke-width="5" />
      <!-- Safety Helmet or Hair -->
      ${
        helmetColor
          ? `<path d="M -82 -24 C -82 -95, 82 -95, 82 -24 Z" fill="${helmetColor}" stroke="#111827" stroke-width="5" />
             <rect x="-96" y="-28" width="192" height="16" rx="8" fill="${helmetColor}" stroke="#111827" stroke-width="4" />`
          : `<path d="M -76 -22 C -78 -92, 78 -92, 76 -22 C 45 -52, -45 -52, -76 -22 Z" fill="#1E293B" stroke="#111827" stroke-width="4" />`
      }
      ${eyesSvg}
      <!-- Sunglasses for Rich Bro -->
      ${
        character === "rich_bro"
          ? `<rect x="-62" y="-32" width="54" height="32" rx="8" fill="#111827" />
             <rect x="8" y="-32" width="54" height="32" rx="8" fill="#111827" />
             <line x1="-8" y1="-18" x2="8" y2="-18" stroke="#FBBF24" stroke-width="5" />`
          : ""
      }
      ${mouthSvg}
    </g>
  `;
}

function buildSceneFramePng(scene, index, total, storyTitle, mode, frameTick, outPngPath) {
  const isCartoon = mode === "cartoon";
  const bg1 = isCartoon ? "#312E81" : "#7C2D12";
  const bg2 = isCartoon ? "#1E1B4B" : "#1C1917";
  const accent = isCartoon ? "#34D399" : "#FACC15";
  const stageBg = isCartoon ? "#1E1B4B" : "#292524";

  const headlineLines = wrapText(scene.headline, 21);
  const dialogueLines = wrapText(scene.dialogue, 28);

  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="540" y="${460 + idx * 68}" text-anchor="middle" fill="#FFFFFF" stroke="#111827" stroke-width="10" paint-order="stroke" font-size="58" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const dialogueSvg = dialogueLines
    .map(
      (line, idx) =>
        `<text x="540" y="${1265 + idx * 50}" text-anchor="middle" fill="#111827" font-size="38" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const characterSvg = renderCartoonCharacterSvg(
    scene.character || (isCartoon ? "snake" : "helper"),
    scene.mood || "happy",
    frameTick
  );

  const svg = `
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="bgRad" cx="50%" cy="45%" r="70%">
          <stop offset="0%" stop-color="${bg1}" />
          <stop offset="100%" stop-color="${bg2}" />
        </radialGradient>
      </defs>

      <rect width="1080" height="1920" fill="url(#bgRad)" />

      <!-- Comic Sunburst Rays -->
      <g opacity="0.14" fill="#FFFFFF">
        <polygon points="540,900 0,0 240,0" />
        <polygon points="540,900 840,0 1080,0" />
        <polygon points="540,900 1080,650 1080,950" />
        <polygon points="540,900 0,650 0,950" />
        <polygon points="540,900 150,1920 420,1920" />
        <polygon points="540,900 660,1920 930,1920" />
      </g>

      <!-- Top Viral Hook Banner -->
      <rect x="64" y="130" width="952" height="84" rx="22" fill="${accent}" stroke="#111827" stroke-width="6" />
      <text x="540" y="184" text-anchor="middle" fill="#111827" font-size="34" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <!-- Scene Pill -->
      <rect x="310" y="310" width="460" height="58" rx="29" fill="#111827" stroke="${accent}" stroke-width="4" />
      <text x="540" y="348" text-anchor="middle" fill="${accent}" font-size="25" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(scene.badge || `SCENE ${index + 1}/${total}`)}</text>

      <!-- Bold Headline -->
      ${headlineSvg}

      <!-- Animated Character Stage -->
      <rect x="120" y="650" width="840" height="450" rx="48" fill="${stageBg}" stroke="${accent}" stroke-width="6" />
      ${characterSvg}

      <!-- Comic Speech Bubble -->
      <rect x="84" y="1180" width="912" height="250" rx="38" fill="#FFFFFF" stroke="#111827" stroke-width="6" />
      <polygon points="495,1180 540,1120 585,1180" fill="#FFFFFF" stroke="#111827" stroke-width="6" />
      <polygon points="490,1184 540,1126 590,1184" fill="#FFFFFF" />
      ${dialogueSvg}

      <!-- Bottom CTA -->
      <rect x="180" y="1675" width="720" height="64" rx="32" fill="#111827" opacity="0.85" />
      <text x="540" y="1716" text-anchor="middle" fill="#FFFFFF" font-size="26" font-weight="800" font-family="DejaVu Sans, sans-serif">${isCartoon ? "FOLLOW FOR DAILY CARTOON STORIES 😂" : "FOLLOW FOR DAILY UAE COMEDY 😂"}</text>
    </svg>
  `;

  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: 1080 },
    font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" }
  });
  fs.writeFileSync(outPngPath, resvg.render().asPng());
}

function getAudioDuration(audioPath) {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", audioPath],
    { encoding: "utf8" }
  );
  return Math.max(3.2, parseFloat(out.trim()) || 3.8);
}

async function createAndPublishEntertainmentReel() {
  if (!GEMINI_KEY || !FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    throw new Error("Missing GEMINI_API_KEY, ENT_FB_PAGE_ID, or ENT_FB_PAGE_ACCESS_TOKEN.");
  }

  const mode = detectMode();
  console.log("Running Animated Entertainment Reel Generator in mode:", mode);

  const story = await generateScriptWithGemini(mode);
  const scenes = Array.isArray(story.scenes) ? story.scenes.slice(0, 3) : [];
  if (scenes.length === 0) throw new Error("No scenes returned from Gemini.");

  const tempDir = fs.mkdtempSync("/tmp/ews-ent-");
  const outputVideo = path.join(tempDir, "reel.mp4");

  try {
    const clipPaths = [];

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      execFileSync("gtts-cli", [scene.voice_hi || scene.dialogue, "--lang", "hi", "--output", voicePath], {
        stdio: "pipe",
        timeout: 20000
      });

      const dur = getAudioDuration(voicePath) + 0.45;

      // Render 4 alternating talking/bouncing frames for lively cartoon motion
      for (let tick = 0; tick < 4; tick++) {
        const framePng = path.join(tempDir, `s${i}_f${tick}.png`);
        buildSceneFramePng(scene, i, scenes.length, story.title || "DESI CARTOON SHOW", mode, tick, framePng);
      }

      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-framerate",
          "4",
          "-loop",
          "1",
          "-i",
          path.join(tempDir, `s${i}_f%d.png`),
          "-i",
          voicePath,
          "-filter_complex",
          "[0:v]fps=30,format=yuv420p[v];[1:a]atempo=1.12,apad=pad_dur=0.45,volume=1.65[a]",
          "-map",
          "[v]",
          "-map",
          "[a]",
          "-t",
          dur.toFixed(2),
          "-c:v",
          "libx264",
          "-preset",
          "fast",
          "-crf",
          "22",
          "-c:a",
          "aac",
          "-b:a",
          "128k",
          clipPath
        ],
        { stdio: "pipe" }
      );

      clipPaths.push(clipPath);
    }

    const listFile = path.join(tempDir, "clips.txt");
    fs.writeFileSync(listFile, clipPaths.map(p => `file '${p}'`).join("\n"));

    const rawJoined = path.join(tempDir, "joined.mp4");
    execFileSync("ffmpeg", ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", rawJoined], {
      stdio: "pipe"
    });

    const totalDur = getAudioDuration(rawJoined);
    // Upbeat playful cartoon marimba-style rhythm + comedy boing accents
    const bgExpr =
      "0.16*sin(2*PI*392*t)*exp(-6*mod(t,0.5)) + " +
      "0.14*sin(2*PI*523.25*t)*exp(-6*mod(t+0.25,0.5)) + " +
      "0.12*sin(2*PI*659.25*t)*exp(-8*mod(t,1.0))";

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        rawJoined,
        "-f",
        "lavfi",
        "-i",
        `aevalsrc='${bgExpr}|${bgExpr}':s=44100:d=${totalDur.toFixed(2)}`,
        "-filter_complex",
        "[0:a]volume=1.35[vo];[1:a]lowpass=f=2200,volume=0.35[bg];[vo][bg]amix=inputs=2:duration=first[aout]",
        "-map",
        "0:v",
        "-map",
        "[aout]",
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outputVideo
      ],
      { stdio: "pipe" }
    );

    const videoBuffer = fs.readFileSync(outputVideo);

    const startRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_reels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_phase: "start", access_token: FB_PAGE_ACCESS_TOKEN })
    });
    const startData = await startRes.json();
    if (!startRes.ok || !startData.video_id || !startData.upload_url) {
      throw new Error("Reel start failed: " + JSON.stringify(startData));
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
      throw new Error("Reel upload failed: " + JSON.stringify(uploadData));
    }

    const finishRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_reels`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        upload_phase: "finish",
        video_id: startData.video_id,
        video_state: "PUBLISHED",
        description: story.caption || `${story.title} 😂 #DesiCartoonShow #HindiComedy`,
        access_token: FB_PAGE_ACCESS_TOKEN
      })
    });
    const finishData = await finishRes.json();
    if (finishRes.ok && finishData.success) {
      console.log(`Published Animated ${mode.toUpperCase()} Reel! Video ID:`, startData.video_id);
    } else {
      throw new Error("Reel publish failed: " + JSON.stringify(finishData));
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

createAndPublishEntertainmentReel();
