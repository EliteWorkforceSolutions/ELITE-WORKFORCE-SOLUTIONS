const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Resvg } = require("@resvg/resvg-js");

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const FB_PAGE_ID = process.env.ENT_FB_PAGE_ID;
const FB_PAGE_ACCESS_TOKEN = process.env.ENT_FB_PAGE_ACCESS_TOKEN;
const MANUAL_MODE = process.env.MANUAL_MODE || "";

function detectMode() {
  if (MANUAL_MODE === "comedy" || MANUAL_MODE === "cartoon" || MANUAL_MODE === "jungle") {
    return MANUAL_MODE;
  }
  const uaeHour = (new Date().getUTCHours() + 4) % 24;
  if (uaeHour >= 6 && uaeHour < 13) return "comedy";
  if (uaeHour >= 13 && uaeHour < 18) return "cartoon";
  return "jungle";
}

function getEpisodeNumber() {
  const startMs = Date.UTC(2026, 11, 20);
  const nowMs = Date.now();
  const diffDays = Math.floor((nowMs - startMs) / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays + 1);
}

function getViralHashtags(mode, episodeNum) {
  if (mode === "jungle") {
    return {
      videoBannerTags: "#JungleComedy #DoubleMeaning #CartoonComedy #DesiCartoonShow",
      postHashtags: `#JungleComedy #DoubleMeaning #AdultHumor #DesiComedy #FunnyAnimals #SherAurBandar #HindiComedy #ComedyReels #ViralReels #DesiCartoonShow #Episode${episodeNum} #TrendingReels`
    };
  }
  if (mode === "cartoon") {
    return {
      videoBannerTags: "#Cartoon #Comedy #TalkingPets #DesiCartoonShow",
      postHashtags: `#Cartoon #Comedy #DesiCartoonShow #TalkingPets #Bhojpuri #Haryanvi #Punjabi #Bengali #HindiCartoon #ComedyReels #ViralReels #Episode${episodeNum} #PetComedy`
    };
  }
  return {
    videoBannerTags: "#Comedy #HindiComedy #FunnyReels #UAEComedy",
    postHashtags: "#Comedy #HindiComedy #FunnyReels #UAEComedy #DubaiLife #GulfWorkers #DesiComedy #ViralReels #TrendingReels #DesiCartoonShow"
  };
}

function ensureRealVoiceEngine() {
  try {
    execFileSync("python3", ["-m", "edge_tts", "--version"], { stdio: "pipe" });
    return true;
  } catch {
    try {
      execFileSync("python3", ["-m", "pip", "install", "-q", "edge-tts"], {
        stdio: "pipe",
        timeout: 45000
      });
      return true;
    } catch {
      return false;
    }
  }
}

function runEdgeTts(voice, rate, pitch, text, outMp3Path) {
  execFileSync(
    "python3",
    [
      "-m",
      "edge_tts",
      "--voice",
      voice,
      `--rate=${rate}`,
      `--pitch=${pitch}`,
      "--text",
      text,
      "--write-media",
      outMp3Path
    ],
    { stdio: "pipe", timeout: 25000 }
  );
  return fs.existsSync(outMp3Path) && fs.statSync(outMp3Path).size > 1000;
}

function generateVoiceOver(scene, mode, outMp3Path, hasEdgeTts) {
  // Always speak ONLY direct dialogue — NEVER third-person narration
  const speakText = String(scene.voice_tts || scene.dialogue || "").trim();
  const screenText = String(scene.dialogue || speakText).trim();
  const lang = String(scene.language || "").toLowerCase();
  const animal = String(scene.pet_type || "").toLowerCase();

  if (hasEdgeTts) {
    try {
      if (mode === "jungle") {
        if (animal === "fox" || animal === "lomdi") {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+12Hz", speakText, outMp3Path)) return;
        }
        if (animal === "monkey" || animal === "bandar") {
          if (runEdgeTts("hi-IN-MadhurNeural", "+16%", "+16Hz", speakText, outMp3Path)) return;
        }
        if (animal === "lion" || animal === "elephant") {
          if (runEdgeTts("hi-IN-MadhurNeural", "+8%", "-8Hz", speakText, outMp3Path)) return;
        }
        if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "+5Hz", speakText, outMp3Path)) return;
      }

      if (mode === "cartoon") {
        if (lang.includes("bhojpuri")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+15Hz", speakText, outMp3Path)) return;
        }
        if (lang.includes("haryanvi")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "-3Hz", speakText, outMp3Path)) return;
        }
        if (lang.includes("punjabi")) {
          try {
            if (runEdgeTts("pa-IN-OjasNeural", "+14%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-MadhurNeural", "+14%", "+12Hz", screenText, outMp3Path)) return;
          }
        }
        if (lang.includes("bengali") || lang.includes("bangla")) {
          try {
            if (runEdgeTts("bn-IN-TanishaaNeural", "+12%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+8Hz", screenText, outMp3Path)) return;
          }
        }
      }

      const role = String(scene.role || "").toLowerCase();
      if (role === "female") {
        if (runEdgeTts("hi-IN-SwaraNeural", "+11%", "+8Hz", speakText, outMp3Path)) return;
      } else if (role === "worker" || role === "helper") {
        if (runEdgeTts("hi-IN-MadhurNeural", "+14%", "+10Hz", speakText, outMp3Path)) return;
      } else {
        if (runEdgeTts("hi-IN-MadhurNeural", "+10%", "-4Hz", speakText, outMp3Path)) return;
      }
    } catch (e) {
      console.warn("Neural TTS retry with gtts:", e.message);
    }
  }

  execFileSync("gtts-cli", [screenText, "--lang", "hi", "--output", outMp3Path], {
    stdio: "pipe",
    timeout: 20000
  });
}

async function generateVisualBase64(imagePrompt, animalOrMood, mode) {
  let fullPrompt = "";
  if (mode === "jungle") {
    fullPrompt = `3D Pixar Disney style funny cartoon character close-up portrait of ${imagePrompt}, big expressive cartoon eyes, cheeky smirk, vibrant lush jungle background, 3D animation render, no text`;
  } else if (mode === "cartoon") {
    fullPrompt = `3D Pixar Disney style cute funny talking cartoon pet character close-up portrait of ${imagePrompt}, big expressive eyes, vibrant colorful background, 3D animation render, no text`;
  } else {
    fullPrompt = `Close-up vertical portrait photo of a real expressive Indian person face, ${imagePrompt}, cinematic lighting, vibrant background, no text`;
  }

  // 1. Try Gemini 2.5 Flash Image
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: { responseModalities: ["IMAGE"] }
        })
      }
    );
    const data = await res.json();
    const parts = data.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find(p => p.inlineData?.data);
    if (res.ok && imgPart) {
      const mime = imgPart.inlineData.mimeType || "image/png";
      console.log(`Generated ${mode} 3D visual via gemini-2.5-flash-image`);
      return `data:${mime};base64,${imgPart.inlineData.data}`;
    }
  } catch (e) {
    console.warn("gemini-2.5-flash-image skipped:", e.message);
  }

  // 2. Try Free 3D Cartoon AI Generator (Pollinations Flux) so it NEVER looks like a boring wildlife photo
  if (mode === "jungle" || mode === "cartoon") {
    try {
      const seed = Math.floor(Math.random() * 99999);
      const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?width=768&height=768&seed=${seed}&nologo=true`;
      const pRes = await fetch(pollUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (pRes.ok) {
        const buf = Buffer.from(await pRes.arrayBuffer());
        if (buf.length > 15000) {
          console.log(`Generated ${mode} 3D cartoon character via Pollinations`);
          return `data:image/jpeg;base64,${buf.toString("base64")}`;
        }
      }
    } catch (e) {
      console.warn("Pollinations 3D cartoon skipped:", e.message);
    }
  }

  // 3. Fallback Portraits
  const fallbacks = {
    lion: "https://images.pexels.com/photos/247502/pexels-photo-247502.jpeg?auto=compress&cs=tinysrgb&w=800",
    monkey: "https://images.pexels.com/photos/321552/pexels-photo-321552.jpeg?auto=compress&cs=tinysrgb&w=800",
    elephant: "https://images.pexels.com/photos/66898/elephant-cub-tsavo-kenya-66898.jpeg?auto=compress&cs=tinysrgb&w=800",
    fox: "https://images.pexels.com/photos/2295744/pexels-photo-2295744.jpeg?auto=compress&cs=tinysrgb&w=800",
    cat: "https://images.pexels.com/photos/45201/kitty-cat-kitten-pet-45201.jpeg?auto=compress&cs=tinysrgb&w=800",
    dog: "https://images.pexels.com/photos/1805164/pexels-photo-1805164.jpeg?auto=compress&cs=tinysrgb&w=800",
    parrot: "https://images.pexels.com/photos/97533/pexels-photo-97533.jpeg?auto=compress&cs=tinysrgb&w=800",
    rabbit: "https://images.pexels.com/photos/326012/pexels-photo-326012.jpeg?auto=compress&cs=tinysrgb&w=800",
    happy: "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=800",
    shocked: "https://images.pexels.com/photos/3777943/pexels-photo-3777943.jpeg?auto=compress&cs=tinysrgb&w=800",
    laugh: "https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=800"
  };

  const chosenUrl = fallbacks[animalOrMood] || fallbacks.monkey;
  try {
    const fRes = await fetch(chosenUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (fRes.ok) {
      const buf = Buffer.from(await fRes.arrayBuffer());
      return `data:image/jpeg;base64,${buf.toString("base64")}`;
    }
  } catch {}

  return "";
}

async function generateScriptWithGemini(mode, episodeNum) {
  const models = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite"
  ];

  const petTopics = [
    "Fridge se malai gayab ho gayi hai aur sab ek doosre par ilzaam laga rahe hain",
    "Aaj sab pets ke nahane ka din hai aur sab bhaag rahe hain",
    "Malik ghar par nahi hai aur sab AC full karke party kar rahe hain",
    "Raat ko ghar mein chuha ghus aaya hai aur sab darr ke maare ek doosre ko aage bhej rahe hain"
  ];
  const todayPetTopic = petTopics[(episodeNum - 1) % petTopics.length];

  const jungleTopics = [
    "Bandar ka chhota kela vs Sher ki lambi poonchh par cheeky double-meaning banter",
    "Hathi ki lambi soond aur garmi mein nahane par Lomdi aur Bandar ka naughty mazak",
    "Raat ko gufa mein kaun jayega aur kiska stamina 2 minute ka hai — Sher aur Lomdi ki nok-jhok",
    "Jungle gym mein Bhalu aur Bandar 'size aur stamina' par double-meaning baat kar rahe hain"
  ];
  const todayJungleTopic = jungleTopics[(episodeNum - 1) % jungleTopics.length];

  let prompt = "";

  if (mode === "jungle") {
    prompt = `You are a viral Indian Reel comedy writer creating a fast, punchy 3-scene DOUBLE-MEANING comedy skit starring talking JUNGLE ANIMALS (Monkey, Lion, Fox).
Topic: "${todayJungleTopic}".

CRITICAL RULES (MUST FOLLOW):
1. NO NARRATOR! Never write "Bandar bola" or "Sher ne kaha". Every line must be 100% DIRECT FIRST-PERSON DIALOGUE spoken by the character!
2. EXACT MATCH: "voice_tts" (in Devanagari Hindi) and "dialogue" (in Roman Hinglish) MUST say the EXACT SAME short sentence — word-for-word!
3. CRISP PUNCHLINES: Each dialogue MUST be MAX 11 WORDS (around 3–4 seconds spoken) so the Reel is fast, snappy, and hilarious!
4. Clever Kapil Sharma style witty Hindi double-meaning humor (cheeky wordplay on kela, poonchh, gufa, stamina — 100% Facebook safe).

Return ONLY valid raw JSON:
{
  "title": "JUNGLE NIGHT MASALA • EP ${episodeNum}",
  "scenes": [
    {
      "badge": "BANDAR • JUNGLE COMEDY",
      "headline": "Size Ya Stamina?",
      "dialogue": "Sher bhai, jungle mein size chalta hai ya stamina?",
      "voice_tts": "शेर भाई, जंगल में साइज चलता है या स्टैमिना?",
      "visual_prompt": "Funny 3D cartoon monkey holding a yellow banana with a mischievous grin",
      "pet_type": "monkey"
    },
    {
      "badge": "SHER • JUNGLE COMEDY",
      "headline": "Sher Ka Swag!",
      "dialogue": "Beta, jab Sher raat bhar dahadta hai toh sab hil jaate hain!",
      "voice_tts": "बेटा, जब शेर रात भर दहाड़ता है तो सब हिल जाते हैं!",
      "visual_prompt": "Handsome 3D cartoon lion with cool sunglasses smirking proudly",
      "pet_type": "lion"
    },
    {
      "badge": "LOMDI • ENDING PUNCH",
      "headline": "2 Minute Ki Dahad!",
      "dialogue": "Par aap toh 2 minute baad hi gufa mein so jaate ho!",
      "voice_tts": "पर आप तो दो मिनट बाद ही गुफा में सो जाते हो!",
      "visual_prompt": "Cheeky 3D cartoon red fox winking and laughing hysterically",
      "pet_type": "fox"
    }
  ],
  "caption": "😂 Samajhne wale samajh gaye! 🙈👇 Kiska punch sabse best tha: Bandar, Sher ya Lomdi?"
}`;
  } else if (mode === "cartoon") {
    prompt = `You are the writer of "MOHALLA PET SOCIETY" Episode #${episodeNum} on Facebook Reels.
Topic: "${todayPetTopic}".

CRITICAL RULES:
1. NO NARRATOR! Direct first-person dialogue only!
2. EXACT MATCH: "voice_tts" (native script) and "dialogue" (Roman script) MUST be the EXACT SAME short sentence (MAX 11 WORDS)!
3. 4 characters in 4 Indian languages:
   - Scene 1: Pushpa Billi in BHOJPURI ("voice_tts" in Devanagari Bhojpuri)
   - Scene 2: Sheru Doggy in HARYANVI ("voice_tts" in Devanagari Haryanvi)
   - Scene 3: Mithu Tota in PUNJABI ("voice_tts" in Gurmukhi Punjabi)
   - Scene 4: Chintu Khargosh in BENGALI ("voice_tts" in Bengali script)

Return ONLY valid raw JSON:
{
  "title": "EPISODE #${episodeNum} • PET PANCHAYAT",
  "scenes": [
    {
      "badge": "BHOJPURI BILLI • EP ${episodeNum}",
      "headline": "Malai Kaun Khaya?",
      "dialogue": "Ka ho! Fridge se hamar malai ke chura lehlak?",
      "voice_tts": "का हो! फ्रिज से हमार मलाई के चुरा लेहलक?",
      "visual_prompt": "Cute angry 3D cartoon ginger cat wearing tiny glasses",
      "language": "bhojpuri",
      "pet_type": "cat"
    },
    {
      "badge": "HARYANVI SHERU • EP ${episodeNum}",
      "headline": "Sheru Ki Safai!",
      "dialogue": "Maine na khayi bhai, main toh bahar pehra de raha tha!",
      "voice_tts": "मैंने ना खायी भाई, मैं तो बाहर पहरा दे रहा था!",
      "visual_prompt": "Funny muscular 3D cartoon golden retriever dog in red bandana",
      "language": "haryanvi",
      "pet_type": "dog"
    },
    {
      "badge": "PUNJABI MITHU • EP ${episodeNum}",
      "headline": "Mithu Ne Dekh Liya!",
      "dialogue": "Oye jhooth na bol, teri muchh te malai lagi hai!",
      "voice_tts": "ਓਏ ਝੂਠ ਨਾ ਬੋਲ, ਤੇਰੀ ਮੁੱਛ ਤੇ ਮਲਾਈ ਲੱਗੀ ਹੈ!",
      "visual_prompt": "Laughing 3D cartoon green parrot wearing tiny Punjabi turban",
      "language": "punjabi",
      "pet_type": "parrot"
    },
    {
      "badge": "BENGALI CHINTU • EP ${episodeNum}",
      "headline": "Chintu Ka Dhamaka!",
      "dialogue": "Are baba! Sheru toh pura bati chete kheye niyeche!",
      "voice_tts": "আরে বাবা! শেরু তো পুরো বাটি চেটে খেয়ে নিয়েছে!",
      "visual_prompt": "Shocked cute 3D cartoon white rabbit with big eyes",
      "language": "bengali",
      "pet_type": "rabbit"
    }
  ],
  "caption": "🎬 Mohalla Pet Society Episode #${episodeNum}! Bhojpuri Billi, Haryanvi Sheru, Punjabi Mithu ya Bengali Chintu — kaun best laga? 😂👇"
}`;
  } else {
    prompt = `You are a viral Hindi comedy Reel writer for UAE workers.
CRITICAL RULES:
1. NO NARRATOR! Direct first-person dialogue only!
2. EXACT MATCH: "voice_tts" (Devanagari Hindi) and "dialogue" (Hinglish) MUST say the EXACT SAME short sentence (MAX 11 WORDS)!

Return ONLY valid raw JSON:
{
  "title": "DUBAI SALARY KA JADOO",
  "scenes": [
    {
      "badge": "PART 1 • SALARY DAY",
      "headline": "Salary Aate Hi Hero!",
      "dialogue": "Aaj toh Burj Khalifa pe party hogi bhai!",
      "voice_tts": "आज तो बुर्ज खलीफा पे पार्टी होगी भाई!",
      "visual_prompt": "Young Indian worker in Dubai wearing sunglasses smiling like a boss",
      "role": "worker",
      "pet_type": "happy"
    },
    {
      "badge": "PART 2 • 20 DIN BAAD",
      "headline": "Month End Ki Haalat!",
      "dialogue": "Bhai, ek khubz mein do log kaam chala lenge!",
      "voice_tts": "भाई, एक खुब्ज़ में दो लोग काम चला लेंगे!",
      "visual_prompt": "Indian worker looking at phone balance with shocked funny face",
      "role": "helper",
      "pet_type": "shocked"
    },
    {
      "badge": "ENDING TWIST",
      "headline": "Cash Overtime!",
      "dialogue": "Oye ready ho jao, aaj cash overtime milega!",
      "voice_tts": "ओये रेडी हो जाओ, आज कैश ओवरटाइम मिलेगा!",
      "visual_prompt": "Happy Indian foreman in white helmet laughing joyfully",
      "role": "foreman",
      "pet_type": "laugh"
    }
  ],
  "caption": "Tag your Dubai room partner 😂👇 Roz asli UAE jobs ke liye visit karein https://eliteworkforceservice.com/"
}`;
  }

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

function wrapTextFull(text, maxChars) {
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
  return lines; // Never truncate — return all wrapped lines
}

function buildScenePng(
  scene,
  index,
  total,
  storyTitle,
  mode,
  faceDataUri,
  episodeNum,
  viralTags,
  mouthOpen,
  outPngPath
) {
  const isJungle = mode === "jungle";
  const isCartoon = mode === "cartoon";

  const bg1 = isJungle ? "#581C87" : isCartoon ? "#065F46" : "#451A03";
  const bg2 = isJungle ? "#090D16" : isCartoon ? "#090D16" : "#0C0A09";
  const accent = isJungle ? "#F472B6" : isCartoon ? "#34D399" : "#FACC15";

  const headlineLines = wrapTextFull(scene.headline, 22).slice(0, 2);
  const dialogueLines = wrapTextFull(scene.dialogue, 30);
  const fontSize = dialogueLines.length > 3 ? 31 : 36;
  const lineHeight = dialogueLines.length > 3 ? 42 : 48;
  const bubbleHeight = Math.max(210, 75 + dialogueLines.length * lineHeight);

  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="540" y="${455 + idx * 60}" text-anchor="middle" fill="#FFFFFF" stroke="#090D16" stroke-width="10" paint-order="stroke" font-size="50" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const dialogueSvg = dialogueLines
    .map(
      (line, idx) =>
        `<text x="540" y="${1315 + idx * lineHeight}" text-anchor="middle" fill="#111827" font-size="${fontSize}" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  // Subtle talking scale pulse when mouthOpen is true so character visibly animates while speaking
  const imgX = mouthOpen ? 152 : 160;
  const imgY = mouthOpen ? 578 : 585;
  const imgW = mouthOpen ? 776 : 760;
  const imgH = mouthOpen ? 594 : 580;

  const faceImageSvg = faceDataUri
    ? `<image href="${faceDataUri}" x="${imgX}" y="${imgY}" width="${imgW}" height="${imgH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#faceClip)" />`
    : `<rect x="160" y="585" width="760" height="580" rx="44" fill="#1F2937" />`;

  // Animated Talking Sound-Wave / Speaking Indicator + Cartoon Mouth Lip-Sync Badge on Frame
  const speakingBadgeSvg = mouthOpen
    ? `
      <rect x="370" y="1115" width="340" height="44" rx="22" fill="${accent}" stroke="#090D16" stroke-width="3" />
      <text x="540" y="1144" text-anchor="middle" fill="#090D16" font-size="21" font-weight="900" font-family="DejaVu Sans, sans-serif">🗣️ SPEAKING...</text>
    `
    : `
      <rect x="395" y="1118" width="290" height="38" rx="19" fill="#090D16" opacity="0.82" />
      <text x="540" y="1143" text-anchor="middle" fill="#FFFFFF" font-size="19" font-weight="800" font-family="DejaVu Sans, sans-serif">🎙️ LIVE DIALOGUE</text>
    `;

  const bottomText = isJungle
    ? "JUNGLE NIGHT COMEDY • #DoubleMeaning #Comedy #DesiCartoonShow"
    : isCartoon
      ? `EPISODE #${episodeNum} • #Cartoon #Comedy #DesiCartoonShow`
      : "DESI CARTOON SHOW • #Comedy #HindiComedy #FunnyReels";

  const svg = `
    <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="bgRad" cx="50%" cy="42%" r="75%">
          <stop offset="0%" stop-color="${bg1}" />
          <stop offset="100%" stop-color="${bg2}" />
        </radialGradient>
        <clipPath id="faceClip">
          <rect x="160" y="585" width="760" height="580" rx="44" />
        </clipPath>
      </defs>

      <rect width="1080" height="1920" fill="url(#bgRad)" />

      <!-- Viral Hashtag Bar -->
      <rect x="64" y="88" width="952" height="52" rx="26" fill="#090D16" stroke="${accent}" stroke-width="2.5" opacity="0.92" />
      <text x="540" y="121" text-anchor="middle" fill="${accent}" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(viralTags.videoBannerTags)}</text>

      <!-- Top Episode Banner -->
      <rect x="64" y="160" width="952" height="82" rx="22" fill="${accent}" stroke="#090D16" stroke-width="5" />
      <text x="540" y="213" text-anchor="middle" fill="#090D16" font-size="31" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <!-- Character Pill -->
      <rect x="250" y="325" width="580" height="54" rx="27" fill="#090D16" stroke="${accent}" stroke-width="3.5" />
      <text x="540" y="361" text-anchor="middle" fill="${accent}" font-size="24" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(scene.badge || `PART ${index + 1}/${total}`)}</text>

      <!-- Headline -->
      ${headlineSvg}

      <!-- Character Frame -->
      <rect x="152" y="577" width="776" height="596" rx="50" fill="none" stroke="${accent}" stroke-width="${mouthOpen ? 11 : 7}" />
      ${faceImageSvg}
      ${speakingBadgeSvg}

      <!-- Auto-Expanding Speech Bubble (Zero Cutoff) -->
      <rect x="84" y="1240" width="912" height="${bubbleHeight}" rx="36" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="495,1240 540,1185 585,1240" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="490,1244 540,1191 590,1244" fill="#FFFFFF" />
      ${dialogueSvg}

      <!-- Bottom CTA + Hashtags -->
      <rect x="90" y="1685" width="900" height="64" rx="32" fill="#090D16" opacity="0.88" />
      <text x="540" y="1725" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(bottomText)}</text>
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
  return Math.max(2.2, parseFloat(out.trim()) || 3.0);
}

function buildComedyPunchSfx(outWavPath) {
  // Crisp "Ba-Dum-Tss" Comedy Rimshot Punch SFX (0.9s)
  const expr =
    "if(lt(t,0.18), 0.55*sin(2*PI*160*t)*exp(-18*t), " +
    "if(lt(t,0.36), 0.60*sin(2*PI*190*(t-0.18))*exp(-18*(t-0.18)), " +
    "0.35*(random(0)*2-1)*exp(-5*(t-0.36))))";
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "lavfi", "-i", `aevalsrc='${expr}|${expr}':s=44100:d=0.85`, outWavPath],
    { stdio: "pipe" }
  );
}

async function publishReelToPage(videoBuffer, description) {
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
      description,
      access_token: FB_PAGE_ACCESS_TOKEN
    })
  });
  const finishData = await finishRes.json();
  if (finishRes.ok && finishData.success) {
    console.log("1/3 Facebook Reel published! Video ID:", startData.video_id);
  } else {
    throw new Error("Reel publish failed: " + JSON.stringify(finishData));
  }
}

async function publishFeedPostToPage(videoBuffer, title, description) {
  try {
    const formData = new FormData();
    formData.append("source", new Blob([videoBuffer], { type: "video/mp4" }), "desi-cartoon-post.mp4");
    formData.append("title", title);
    formData.append("description", description);
    formData.append("access_token", FB_PAGE_ACCESS_TOKEN);

    const res = await fetch(`https://graph-video.facebook.com/v21.0/${FB_PAGE_ID}/videos`, {
      method: "POST",
      body: formData
    });
    const data = await res.json();
    if (res.ok && data.id) {
      console.log("2/3 Facebook Page Feed Post published! Video ID:", data.id);
    }
  } catch (err) {
    console.warn("Page Feed Post error:", err.message);
  }
}

async function publishStoryStatusToPage(videoBuffer, coverPngPath) {
  try {
    const startRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_stories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ upload_phase: "start", access_token: FB_PAGE_ACCESS_TOKEN })
    });
    const startData = await startRes.json();

    if (startRes.ok && startData.video_id && startData.upload_url) {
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

      if (uploadRes.ok && uploadData.success) {
        const finishRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/video_stories`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            upload_phase: "finish",
            video_id: startData.video_id,
            access_token: FB_PAGE_ACCESS_TOKEN
          })
        });
        const finishData = await finishRes.json();
        if (finishRes.ok && finishData.success) {
          console.log("3/3 Facebook Page Video Story (Status) published! Story ID:", startData.video_id);
          return;
        }
      }
    }
  } catch {}

  try {
    if (!coverPngPath || !fs.existsSync(coverPngPath)) return;
    const pngBuffer = fs.readFileSync(coverPngPath);
    const photoForm = new FormData();
    photoForm.append("source", new Blob([pngBuffer], { type: "image/png" }), "story-cover.png");
    photoForm.append("published", "false");
    photoForm.append("access_token", FB_PAGE_ACCESS_TOKEN);

    const upRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photos`, {
      method: "POST",
      body: photoForm
    });
    const upData = await upRes.json();
    if (!upRes.ok || !upData.id) return;

    const storyRes = await fetch(`https://graph.facebook.com/v21.0/${FB_PAGE_ID}/photo_stories`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        photo_id: upData.id,
        access_token: FB_PAGE_ACCESS_TOKEN
      })
    });
    const storyData = await storyRes.json();
    if (storyRes.ok && storyData.success) {
      console.log("3/3 Facebook Page Photo Story (Status) published! Story ID:", storyData.post_id || upData.id);
    }
  } catch {}
}

async function createAndPublishEntertainmentReel() {
  if (!GEMINI_KEY || !FB_PAGE_ID || !FB_PAGE_ACCESS_TOKEN) {
    throw new Error("Missing GEMINI_API_KEY, ENT_FB_PAGE_ID, or ENT_FB_PAGE_ACCESS_TOKEN.");
  }

  const mode = detectMode();
  const episodeNum = getEpisodeNumber();
  const viralTags = getViralHashtags(mode, episodeNum);
  console.log(`Running Generator in mode: ${mode} | Episode #${episodeNum}`);

  const hasEdgeTts = ensureRealVoiceEngine();
  console.log("Neural Real Voice active:", hasEdgeTts);

  const story = await generateScriptWithGemini(mode, episodeNum);
  const maxScenes = mode === "cartoon" ? 4 : 3;
  const scenes = Array.isArray(story.scenes) ? story.scenes.slice(0, maxScenes) : [];
  if (scenes.length === 0) throw new Error("No scenes returned from Gemini.");

  const tempDir = fs.mkdtempSync("/tmp/ews-ent-");
  const outputVideo = path.join(tempDir, "reel.mp4");
  const punchSfxPath = path.join(tempDir, "punch_sfx.wav");
  buildComedyPunchSfx(punchSfxPath);

  try {
    const clipPaths = [];
    let firstScenePngPath = "";

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const sceneClosedPng = path.join(tempDir, `scene_${i}_closed.png`);
      const sceneOpenPng = path.join(tempDir, `scene_${i}_open.png`);
      if (i === 0) firstScenePngPath = sceneOpenPng;

      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      generateVoiceOver(scene, mode, voicePath, hasEdgeTts);

      const defaultSubject = mode === "jungle" ? "monkey" : mode === "cartoon" ? "cat" : "happy";
      const faceDataUri = await generateVisualBase64(
        scene.visual_prompt || scene.headline,
        scene.pet_type || defaultSubject,
        mode
      );

      // Build 2 alternating frames (Closed & Open Talking) for live talking animation
      buildScenePng(
        scene,
        i,
        scenes.length,
        story.title || `EPISODE #${episodeNum}`,
        mode,
        faceDataUri,
        episodeNum,
        viralTags,
        false,
        sceneClosedPng
      );

      buildScenePng(
        scene,
        i,
        scenes.length,
        story.title || `EPISODE #${episodeNum}`,
        mode,
        faceDataUri,
        episodeNum,
        viralTags,
        true,
        sceneOpenPng
      );

      const speechDur = getAudioDuration(voicePath);
      const totalClipDur = speechDur + 0.65;

      // Alternate Closed/Open frames every 0.22s during speech so character animates while talking,
      // and play Ba-Dum-Tss comedy punch SFX right at the end of the line!
      const animListPath = path.join(tempDir, `anim_${i}.txt`);
      const animLines = [];
      let elapsed = 0;
      let toggle = true;
      while (elapsed < speechDur) {
        const step = Math.min(0.22, speechDur - elapsed);
        animLines.push(`file '${toggle ? sceneOpenPng : sceneClosedPng}'`);
        animLines.push(`duration ${step.toFixed(2)}`);
        elapsed += step;
        toggle = !toggle;
      }
      animLines.push(`file '${sceneClosedPng}'`);
      animLines.push(`duration 0.65`);
      animLines.push(`file '${sceneClosedPng}'`);
      fs.writeFileSync(animListPath, animLines.join("\n"));

      const delayMs = Math.round(speechDur * 1000);

      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          animListPath,
          "-i",
          voicePath,
          "-i",
          punchSfxPath,
          "-filter_complex",
          `[0:v]fps=30,format=yuv420p[v];[1:a]apad=pad_dur=0.65,volume=1.65[vo];[2:a]adelay=${delayMs}|${delayMs},volume=0.85[sfx];[vo][sfx]amix=inputs=2:duration=first[aout]`,
          "-map",
          "[v]",
          "-map",
          "[aout]",
          "-t",
          totalClipDur.toFixed(2),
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
          "-movflags",
          "+faststart",
          clipPath
        ],
        { stdio: "pipe" }
      );

      clipPaths.push(clipPath);
    }

    const listFile = path.join(tempDir, "clips.txt");
    fs.writeFileSync(listFile, clipPaths.map(p => `file '${p}'`).join("\n"));

    execFileSync(
      "ffmpeg",
      ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", "-movflags", "+faststart", outputVideo],
      { stdio: "pipe" }
    );

    const videoBuffer = fs.readFileSync(outputVideo);

    const cleanCaption = (story.caption || `${story.title} 😂`).replace(/#\w+/g, "").trim();
    const fullHashtagCaption = `${cleanCaption}\n\n${viralTags.postHashtags}`;
    const feedPostTitle = `${story.title || `Episode #${episodeNum}`} | #Comedy #DesiCartoonShow`;

    await publishReelToPage(videoBuffer, fullHashtagCaption);
    await publishFeedPostToPage(videoBuffer, feedPostTitle, fullHashtagCaption);
    await publishStoryStatusToPage(videoBuffer, firstScenePngPath);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

createAndPublishEntertainmentReel();
