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
  // UAE Time (UTC+4): Subah 6 AM - 2 PM = comedy, baaki = cartoon
  const uaeHour = (new Date().getUTCHours() + 4) % 24;
  return uaeHour >= 6 && uaeHour < 14 ? "comedy" : "cartoon";
}

async function generateScriptWithGemini(mode) {
  const models = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite",
    "gemini-2.0-flash",
    "gemini-2.0-flash-lite"
  ];

  const prompt =
    mode === "comedy"
      ? `You are a viral Hindi-English comedy scriptwriter for UAE workers (electricians, helpers, drivers, technicians).
Create a hilarious, relatable 3-scene comedy skit about UAE job/site life (e.g., Foreman vs Helper, Salary Day vs Month End, AC Technician in Dubai heat, Walk-in Interview excuses).
Keep each scene's narration short (1-2 punchy Hindi sentences in Roman Hindi/Hinglish so text-to-speech reads it clearly with funny timing).

Return ONLY valid raw JSON (no markdown):
{
  "title": "Short Catchy Title (max 30 chars)",
  "theme_color": "#F59E0B",
  "scenes": [
    {
      "badge": "SCENE 1",
      "headline": "Short Bold Visual Text (max 26 chars)",
      "dialogue": "Funny bubble line on screen (max 55 chars)",
      "voice_hi": "Hindi comedy voiceover line for this scene",
      "emoji_art": "👷‍♂️🔥😅"
    },
    {
      "badge": "SCENE 2",
      "headline": "Short Bold Visual Text",
      "dialogue": "Funny punchline on screen",
      "voice_hi": "Hindi comedy voiceover line for scene 2",
      "emoji_art": "💸😂🤦‍♂️"
    },
    {
      "badge": "ENDING TWIST",
      "headline": "Funny Ending Text",
      "dialogue": "Final comedy punchline",
      "voice_hi": "Funny ending Hindi line",
      "emoji_art": "🤣🇦🇪🚀"
    }
  ],
  "caption": "Funny Hinglish Facebook Reel caption + subtle line: UAE mein asli daily ya permanent job chahiye toh visit karein https://eliteworkforceservice.com/ #UAEComedy #DubaiLife #GulfWorkers #FunnyReels #HindiComedy"
}`
      : `You are a creative viral cartoon storyteller for Facebook Reels.
Create a random, funny, family-friendly 3-scene cartoon story (for example: a flying green snake cracking jokes in the clouds, a clever desert camel outsmarting a lazy tourist, a talking cat boss in an office, or two funny birds arguing).
Make it imaginative, funny, and written in simple Roman Hindi/Hinglish for clear Hindi voiceover.

Return ONLY valid raw JSON (no markdown):
{
  "title": "Short Cartoon Title (max 30 chars)",
  "theme_color": "#10B981",
  "scenes": [
    {
      "badge": "CARTOON PART 1",
      "headline": "Short Cartoon Scene Title (max 26 chars)",
      "dialogue": "Funny cartoon dialogue on screen (max 55 chars)",
      "voice_hi": "Funny Hindi cartoon narration for scene 1",
      "emoji_art": "🐍☁️😎"
    },
    {
      "badge": "CARTOON PART 2",
      "headline": "Funny Twist Title",
      "dialogue": "Cartoon character funny reaction",
      "voice_hi": "Funny Hindi cartoon narration for scene 2",
      "emoji_art": "🦅😲💥"
    },
    {
      "badge": "FUNNY ENDING",
      "headline": "Comedy Climax",
      "dialogue": "Final cartoon joke line",
      "voice_hi": "Funny ending Hindi cartoon line",
      "emoji_art": "😂🎉✨"
    }
  ],
  "caption": "Funny Hinglish cartoon Reel caption with engaging question for comments + hashtags #HindiCartoon #FunnyCartoon #CartoonStory #ComedyReels #ViralReels"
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

function buildScenePng(scene, index, total, storyTitle, mode, outPngPath) {
  const isCartoon = mode === "cartoon";
  const bg1 = isCartoon ? "#1E1B4B" : "#1F1209";
  const bg2 = isCartoon ? "#312E81" : "#3B1D08";
  const accent = isCartoon ? "#34D399" : "#FBBF24";
  const cardBg = isCartoon ? "#252159" : "#2D1606";

  const headlineLines = wrapText(scene.headline, 22);
  const dialogueLines = wrapText(scene.dialogue, 30);

  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="540" y="${540 + idx * 66}" text-anchor="middle" fill="#FFFFFF" font-size="54" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const dialogueSvg = dialogueLines
    .map(
      (line, idx) =>
        `<text x="540" y="${1175 + idx * 48}" text-anchor="middle" fill="#111827" font-size="36" font-weight="700" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const cartoonDecor = isCartoon
    ? `
      <circle cx="190" cy="340" r="95" fill="#4338CA" opacity="0.45" />
      <circle cx="890" cy="410" r="120" fill="#059669" opacity="0.35" />
      <circle cx="840" cy="1520" r="140" fill="#6366F1" opacity="0.3" />
    `
    : `
      <circle cx="870" cy="330" r="110" fill="#D97706" opacity="0.28" />
      <circle cx="200" cy="1540" r="130" fill="#B45309" opacity="0.25" />
    `;

  const svg = `
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}" />
          <stop offset="100%" stop-color="${bg2}" />
        </linearGradient>
      </defs>

      <rect width="1080" height="1920" fill="url(#bg)" />
      ${cartoonDecor}
      <rect x="36" y="36" width="1008" height="1848" rx="44" fill="none" stroke="${accent}" stroke-width="4" opacity="0.65" />

      <!-- Top Header Pill -->
      <rect x="80" y="150" width="920" height="74" rx="37" fill="${cardBg}" stroke="${accent}" stroke-width="2.5" />
      <text x="540" y="197" text-anchor="middle" fill="${accent}" font-size="28" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <!-- Scene Badge -->
      <rect x="330" y="380" width="420" height="58" rx="29" fill="${accent}" />
      <text x="540" y="418" text-anchor="middle" fill="#090D16" font-size="24" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(scene.badge || `PART ${index + 1}/${total}`)}</text>

      <!-- Bold Headline -->
      ${headlineSvg}

      <!-- Center Character Stage -->
      <rect x="140" y="750" width="800" height="290" rx="48" fill="${cardBg}" stroke="${accent}" stroke-width="3" />
      <text x="540" y="935" text-anchor="middle" font-size="135" font-family="DejaVu Sans, sans-serif">${escapeXml(scene.emoji_art || "😂🎬")}</text>

      <!-- Comic Speech Bubble -->
      <rect x="90" y="1100" width="900" height="240" rx="36" fill="#FFFFFF" />
      <polygon points="500,1100 540,1055 580,1100" fill="#FFFFFF" />
      ${dialogueSvg}

      <!-- Footer -->
      <text x="540" y="1720" text-anchor="middle" fill="#E2E8F0" font-size="26" font-weight="700" font-family="DejaVu Sans, sans-serif">${isCartoon ? "Daily Cartoon Comedy • Follow for More!" : "UAE Site Comedy • Follow for Daily Laughs!"}</text>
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
  return Math.max(3.5, parseFloat(out.trim()) || 4.0);
}

async function createAndPublishEntertainmentReel() {
  if (!GEMINI_KEY || !FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    throw new Error("Missing GEMINI_API_KEY, ENT_FB_PAGE_ID, or ENT_FB_PAGE_ACCESS_TOKEN.");
  }

  const mode = detectMode();
  console.log("Running Entertainment Reel Generator in mode:", mode);

  const story = await generateScriptWithGemini(mode);
  const scenes = Array.isArray(story.scenes) ? story.scenes.slice(0, 3) : [];
  if (scenes.length === 0) throw new Error("No scenes returned from Gemini.");

  const tempDir = fs.mkdtempSync("/tmp/ews-ent-");
  const outputVideo = path.join(tempDir, "reel.mp4");

  try {
    const clipPaths = [];

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const pngPath = path.join(tempDir, `scene_${i}.png`);
      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      buildScenePng(scene, i, scenes.length, story.title || "UAE Comedy", mode, pngPath);

      execFileSync("gtts-cli", [scene.voice_hi || scene.dialogue, "--lang", "hi", "--output", voicePath], {
        stdio: "pipe",
        timeout: 20000
      });

      const dur = getAudioDuration(voicePath) + 0.6;
      const frames = Math.ceil(dur * 30);

      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loop",
          "1",
          "-i",
          pngPath,
          "-i",
          voicePath,
          "-filter_complex",
          `[0:v]scale=1188:2112,zoompan=z='min(zoom+0.0012,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30,format=yuv420p[v];[1:a]apad=pad_dur=0.6,volume=1.5[a]`,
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
          "23",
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
    const bgExpr =
      mode === "cartoon"
        ? "0.14*sin(2*PI*330*t)*(0.5+0.5*sin(2*PI*4*t)) + 0.10*sin(2*PI*440*t)*(0.5+0.5*cos(2*PI*3*t))"
        : "0.14*sin(2*PI*261.63*t)*(0.6+0.4*sin(2*PI*2*t)) + 0.10*sin(2*PI*329.63*t)";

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
        "[0:a]volume=1.3[vo];[1:a]lowpass=f=1600,volume=0.28[bg];[vo][bg]amix=inputs=2:duration=first[aout]",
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
        description: story.caption || `${story.title} 😂 #HindiComedy #UAEComedy`,
        access_token: FB_PAGE_ACCESS_TOKEN
      })
    });
    const finishData = await finishRes.json();
    if (finishRes.ok && finishData.success) {
      console.log(`Published ${mode.toUpperCase()} Reel successfully! Video ID:`, startData.video_id);
    } else {
      throw new Error("Reel publish failed: " + JSON.stringify(finishData));
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

createAndPublishEntertainmentReel();
