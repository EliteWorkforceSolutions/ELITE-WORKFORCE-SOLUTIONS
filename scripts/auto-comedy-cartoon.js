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
  // UAE Time (UTC+4):
  // 6 AM - 1 PM  => comedy (Morning Real-Face)
  // 1 PM - 6 PM  => cartoon (Afternoon Multi-Language Pets)
  // 6 PM ke baad => jungle (Evening Jungle Double-Meaning Comedy)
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
      videoBannerTags: "#JungleComedy #DoubleMeaning #FunnyAnimals #DesiCartoonShow",
      postHashtags: `#JungleComedy #DoubleMeaning #AdultHumor #DesiComedy #FunnyAnimals #SherAurBandar #HindiComedy #ComedyReels #ViralReels #NaughtyJokes #DesiCartoonShow #Episode${episodeNum} #TrendingReels #FunnyVideos`
    };
  }
  if (mode === "cartoon") {
    return {
      videoBannerTags: "#Cartoon #Comedy #TalkingPets #DesiCartoonShow",
      postHashtags: `#Cartoon #Comedy #DesiCartoonShow #TalkingPets #FunnyAnimals #Bhojpuri #Haryanvi #Punjabi #Bengali #HindiCartoon #ComedyReels #ViralReels #Episode${episodeNum} #PetComedy #ReelsIndia`
    };
  }
  return {
    videoBannerTags: "#Comedy #HindiComedy #FunnyReels #UAEComedy",
    postHashtags: "#Comedy #HindiComedy #FunnyReels #UAEComedy #DubaiLife #GulfWorkers #DesiComedy #ComedyVideo #ViralReels #FunnyVideos #TrendingReels #ReelsHindi #DesiCartoonShow"
  };
}

function ensureRealVoiceEngine() {
  try {
    execFileSync("python3", ["-m", "edge_tts", "--version"], { stdio: "pipe" });
    return true;
  } catch {
    try {
      console.log("Installing Neural Real Voice Engine (edge-tts)...");
      execFileSync("python3", ["-m", "pip", "install", "-q", "edge-tts"], {
        stdio: "pipe",
        timeout: 45000
      });
      return true;
    } catch (err) {
      console.warn("edge-tts install skipped, falling back to gtts:", err.message);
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
  const nativeText = String(scene.voice_tts || scene.dialogue || "").trim();
  const fallbackText = String(scene.dialogue || nativeText).trim();
  const lang = String(scene.language || "").toLowerCase();
  const animal = String(scene.pet_type || "").toLowerCase();

  if (hasEdgeTts) {
    try {
      if (mode === "jungle") {
        // Jungle animals naughty/cheeky comic voices
        if (animal === "fox" || animal === "lomdi") {
          if (runEdgeTts("hi-IN-SwaraNeural", "+7%", "+10Hz", nativeText, outMp3Path)) return;
        }
        if (animal === "monkey" || animal === "bandar") {
          if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "+14Hz", nativeText, outMp3Path)) return;
        }
        if (animal === "lion" || animal === "elephant") {
          if (runEdgeTts("hi-IN-MadhurNeural", "+5%", "-6Hz", nativeText, outMp3Path)) return;
        }
        if (runEdgeTts("hi-IN-MadhurNeural", "+8%", "+4Hz", nativeText, outMp3Path)) return;
      }

      if (mode === "cartoon") {
        if (lang.includes("bhojpuri")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+8%", "+14Hz", nativeText, outMp3Path)) return;
        }
        if (lang.includes("haryanvi")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+8%", "-2Hz", nativeText, outMp3Path)) return;
        }
        if (lang.includes("punjabi")) {
          try {
            if (runEdgeTts("pa-IN-OjasNeural", "+10%", "+10Hz", nativeText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "+12Hz", fallbackText, outMp3Path)) return;
          }
        }
        if (lang.includes("bengali") || lang.includes("bangla")) {
          try {
            if (runEdgeTts("bn-IN-TanishaaNeural", "+8%", "+10Hz", nativeText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-SwaraNeural", "+8%", "+8Hz", fallbackText, outMp3Path)) return;
          }
        }
      }

      const role = String(scene.role || "").toLowerCase();
      if (role === "female") {
        if (runEdgeTts("hi-IN-SwaraNeural", "+7%", "+6Hz", nativeText, outMp3Path)) return;
      } else if (role === "worker" || role === "helper") {
        if (runEdgeTts("hi-IN-MadhurNeural", "+10%", "+9Hz", nativeText, outMp3Path)) return;
      } else {
        if (runEdgeTts("hi-IN-MadhurNeural", "+6%", "-3Hz", nativeText, outMp3Path)) return;
      }
    } catch (e) {
      console.warn("Neural TTS retry with gtts:", e.message);
    }
  }

  execFileSync("gtts-cli", [fallbackText, "--lang", "hi", "--output", outMp3Path], {
    stdio: "pipe",
    timeout: 20000
  });
}

async function generateVisualBase64(imagePrompt, animalOrMood, mode) {
  let fullPrompt = "";
  if (mode === "jungle") {
    fullPrompt = `3D Pixar-style hyper-realistic expressive talking wild jungle animal close-up portrait, ${imagePrompt}, cheeky smirking expression with raised eyebrow and open mouth talking, lush green tropical jungle background with golden sunset rays, cinematic lighting, sharp focus, no text`;
  } else if (mode === "cartoon") {
    fullPrompt = `3D Pixar-style hyper-realistic cute funny talking pet animal close-up portrait, ${imagePrompt}, expressive face with mouth open talking, colorful cozy Indian home background, cinematic lighting, sharp focus, no text`;
  } else {
    fullPrompt = `Close-up vertical portrait photo of a real expressive human face, ${imagePrompt}, cinematic studio lighting, sharp focus on face, natural skin texture, vibrant background, no text`;
  }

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
      console.log(`Generated ${mode} visual using gemini-2.5-flash-image`);
      return `data:${mime};base64,${imgPart.inlineData.data}`;
    }
  } catch (e) {
    console.warn("gemini-2.5-flash-image skipped:", e.message);
  }

  try {
    const imgRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/imagen-3.0-generate-002:predict?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instances: [{ prompt: fullPrompt }],
          parameters: { sampleCount: 1, aspectRatio: "1:1" }
        })
      }
    );
    const imgData = await imgRes.json();
    const b64 = imgData.predictions?.[0]?.bytesBase64Encoded;
    if (imgRes.ok && b64) {
      console.log(`Generated ${mode} visual using imagen-3.0`);
      return `data:image/png;base64,${b64}`;
    }
  } catch (e) {
    console.warn("imagen-3.0 skipped:", e.message);
  }

  const jungleFallbacks = {
    lion: "https://images.pexels.com/photos/247502/pexels-photo-247502.jpeg?auto=compress&cs=tinysrgb&w=800",
    monkey: "https://images.pexels.com/photos/321552/pexels-photo-321552.jpeg?auto=compress&cs=tinysrgb&w=800",
    elephant: "https://images.pexels.com/photos/66898/elephant-cub-tsavo-kenya-66898.jpeg?auto=compress&cs=tinysrgb&w=800",
    fox: "https://images.pexels.com/photos/2295744/pexels-photo-2295744.jpeg?auto=compress&cs=tinysrgb&w=800"
  };

  const petFallbacks = {
    cat: "https://images.pexels.com/photos/45201/kitty-cat-kitten-pet-45201.jpeg?auto=compress&cs=tinysrgb&w=800",
    dog: "https://images.pexels.com/photos/1805164/pexels-photo-1805164.jpeg?auto=compress&cs=tinysrgb&w=800",
    parrot: "https://images.pexels.com/photos/97533/pexels-photo-97533.jpeg?auto=compress&cs=tinysrgb&w=800",
    rabbit: "https://images.pexels.com/photos/326012/pexels-photo-326012.jpeg?auto=compress&cs=tinysrgb&w=800"
  };

  const humanFallbacks = {
    happy: "https://images.pexels.com/photos/2379004/pexels-photo-2379004.jpeg?auto=compress&cs=tinysrgb&w=800",
    shocked: "https://images.pexels.com/photos/3777943/pexels-photo-3777943.jpeg?auto=compress&cs=tinysrgb&w=800",
    laugh: "https://images.pexels.com/photos/1222271/pexels-photo-1222271.jpeg?auto=compress&cs=tinysrgb&w=800",
    female: "https://images.pexels.com/photos/1239291/pexels-photo-1239291.jpeg?auto=compress&cs=tinysrgb&w=800"
  };

  const pool =
    mode === "jungle" ? jungleFallbacks : mode === "cartoon" ? petFallbacks : humanFallbacks;
  const chosenUrl = pool[animalOrMood] || Object.values(pool)[0];

  try {
    const pRes = await fetch(chosenUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (pRes.ok) {
      const buf = Buffer.from(await pRes.arrayBuffer());
      console.log(`Loaded ${mode} fallback visual:`, animalOrMood);
      return `data:image/jpeg;base64,${buf.toString("base64")}`;
    }
  } catch (e) {
    console.warn("Portrait URL fallback failed:", e.message);
  }

  return "";
}

async function generateScriptWithGemini(mode, episodeNum) {
  const models = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite"
  ];

  const petTopics = [
    "Malik ghar par nahi hai aur fridge mein rakhi malai/biryani gayab ho gayi hai",
    "Aaj sab pets ke nahane (bath day) ka din hai aur sab bhaag rahe hain",
    "Ghar mein naya mehman aaya hai aur uske mehenge joote chori ho gaye",
    "Sab pets milkar malik se AC chalane aur extra khana maangne ki strike kar rahe hain",
    "Raat ko ghar mein chuha ghus aaya hai aur sab ek doosre ko aage bhej rahe hain",
    "Malik ne sabko diet par daal diya hai aur sirf ubli sabzi di hai"
  ];
  const todayPetTopic = petTopics[(episodeNum - 1) % petTopics.length];

  const jungleTopics = [
    "Bandar ka kela (banana) aur uski lambi poonchh par Sher aur Lomdi ke beech naughty double-meaning mazak",
    "Hathi ki lambi soond aur garmi mein nahane par jungle ke jaanwaron ka cheeky double-meaning banter",
    "Raat ko gufa (cave) mein kaun andar jayega aur kaun bahar rahega — Sher, Lomdi aur Bandar ka double-meaning comedy",
    "Jungle mein naya gym khula hai aur Bhalu aur Bandar 'chota-bada size' aur 'stamina' par double-meaning baat kar rahe hain"
  ];
  const todayJungleTopic = jungleTopics[(episodeNum - 1) % jungleTopics.length];

  let prompt = "";

  if (mode === "jungle") {
    prompt = `You are a viral Indian comedy writer creating a cheeky, clever, witty DOUBLE-MEANING comedy skit starring talking JUNGLE ANIMALS (Lion/Sher, Monkey/Bandar, Fox/Lomdi, Elephant/Hathi) for Facebook Reels.
Today's theme: "${todayJungleTopic}".

IMPORTANT RULES:
- Use classic Bollywood / Kapil Sharma style witty Hindi DOUBLE-MEANING wordplay (innocent jungle context on the surface, hilarious cheeky adult double meaning between the lines—e.g., kela, poonchh, gufa, soond, size, stamina, raat bhar—while keeping it 100% Facebook policy-safe with no explicit slurs).
- Write "voice_tts" in expressive Devanagari Hindi so Neural TTS delivers the punchlines with naughty comic timing, and "dialogue" in easy Hinglish for the screen bubble.
- Choose "pet_type" strictly from: "lion", "monkey", "fox", "elephant".

Return ONLY valid raw JSON (no markdown):
{
  "title": "JUNGLE NIGHT MASALA • EP ${episodeNum}",
  "scenes": [
    {
      "badge": "BANDAR KA SAWAL • JUNGLE",
      "headline": "Kela Chhota Ya Bada?",
      "dialogue": "Sher bhai, size se farak padta hai ya stamina se?",
      "voice_tts": "बंदर ने शरारती मुस्कान के साथ पूछा, शेर भाई, जंगल में असली मज़ा साइज से आता है या स्टैमिना से?",
      "visual_prompt": "Mischievous jungle monkey holding a banana with a cheeky smirk and raised eyebrow",
      "pet_type": "monkey"
    },
    {
      "badge": "SHER KA JAWAB • JUNGLE",
      "headline": "Raat Bhar Ka Jalwa!",
      "dialogue": "Jab Sher dahadta hai toh poora jungle hil jaata hai!",
      "voice_tts": "शेर ने मूंछों पर ताव देकर कहा, अरे पगले, जब हम रात भर दहाड़ते हैं ना, तो अच्छे-अच्छों की हवा निकल जाती है!",
      "visual_prompt": "Handsome muscular lion smiling proudly with a witty smug expression in the jungle",
      "pet_type": "lion"
    },
    {
      "badge": "LOMDI KA TWIST • JUNGLE",
      "headline": "Lomdi Ne Pol Khol Di!",
      "dialogue": "Par subah hote hi toh aap gufa mein so jaate ho!",
      "voice_tts": "लोमड़ी आंख मारकर बोली, पर शेर जी, सुना है दो मिनट की दहाड़ के बाद आप पूरी रात गुफा में खर्राटे लेते हो!",
      "visual_prompt": "Clever sly red fox winking and laughing mischievously in tropical jungle",
      "pet_type": "fox"
    }
  ],
  "caption": "😂 Samajhne wale samajh gaye! 🙈👇 Aapko kiska punch sabse khatarnak laga: Bandar, Sher ya Lomdi? Comment mein batao!"
}`;
  } else if (mode === "cartoon") {
    prompt = `You are the showrunner of a viral daily Indian pet comedy web-series called "MOHALLA PET SOCIETY" on Facebook Reels.
Today is EPISODE #${episodeNum}. Story situation for Episode #${episodeNum}: "${todayPetTopic}".

Create a hilarious 4-scene episode starring 4 talking pet roommates, where EACH pet speaks a DIFFERENT Indian regional language:
- Scene 1: "Pushpa Billi" (Cat) speaking pure funny **BHOJPURI** ("voice_tts" in Devanagari Bhojpuri, "dialogue" in Roman Bhojpuri).
- Scene 2: "Sheru Doggy" (Dog) speaking pure funny **HARYANVI** ("voice_tts" in Devanagari Haryanvi, "dialogue" in Roman Haryanvi).
- Scene 3: "Mithu Tota" (Parrot) speaking pure funny **PUNJABI** ("voice_tts" in Gurmukhi Punjabi script, "dialogue" in Roman Punjabi).
- Scene 4: "Chintu Khargosh" (Rabbit) speaking pure funny **BENGALI** ("voice_tts" in Bengali script, "dialogue" in Roman Bengali).

Keep each scene crisp (1 short punchy sentence, max 12 words) so the whole 4-character episode stays fast, viral, and around 22-26 seconds!

Return ONLY valid raw JSON (no markdown):
{
  "title": "EPISODE #${episodeNum} • PET PANCHAYAT",
  "scenes": [
    {
      "badge": "BHOJPURI BILLI • EP ${episodeNum}",
      "headline": "Pushpa Billi Ka Gussa!",
      "dialogue": "Ka ho malik! Dudh naikhe milal, ka irada ba?",
      "voice_tts": "का हो मालिक! सुबह से दूध नइखे मिलल, का इरादा बा?",
      "visual_prompt": "Cute fluffy ginger cat wearing tiny glasses talking angrily like a Bhojpuri don",
      "language": "bhojpuri",
      "pet_type": "cat"
    },
    {
      "badge": "HARYANVI SHERU • EP ${episodeNum}",
      "headline": "Sheru Ki Dabangg Entry!",
      "dialogue": "Ke baat hai billi, aaj badi chaud mein dikhe hai!",
      "voice_tts": "के बात है बिल्ली, आज तो बड़ी चौड़ में दिखे है!",
      "visual_prompt": "Funny muscular golden retriever dog wearing red bandana talking in Haryanvi swag",
      "language": "haryanvi",
      "pet_type": "dog"
    },
    {
      "badge": "PUNJABI MITHU • EP ${episodeNum}",
      "headline": "Mithu Tota Da Swag!",
      "dialogue": "Oye chak de phatte! Eh dono fer ladan lag paye!",
      "voice_tts": "ਓਏ ਚੱਕ ਦੇ ਫੱਟੇ! ਇਹ ਦੋਵੇਂ ਫੇਰ ਲੜਨ ਲੱਗ ਪਏ!",
      "visual_prompt": "Colorful green parrot wearing tiny turban laughing and talking excitedly",
      "language": "punjabi",
      "pet_type": "parrot"
    },
    {
      "badge": "BENGALI CHINTU • EP ${episodeNum}",
      "headline": "Chintu Ne Pol Khol Di!",
      "dialogue": "Are baba! Sob biryani toh malik nijei kheye nilo!",
      "voice_tts": "আরে বাবা! সব বিরিয়ানি তো মালিক নিজেই খেয়ে নিল!",
      "visual_prompt": "Cute white fluffy rabbit with big expressive eyes looking shocked and funny",
      "language": "bengali",
      "pet_type": "rabbit"
    }
  ],
  "caption": "🎬 Mohalla Pet Society - Episode #${episodeNum}! Aapko kiska style sabse best laga: Bhojpuri Billi, Haryanvi Sheru, Punjabi Mithu ya Bengali Chintu? 😂👇 Comment karo!"
}`;
  } else {
    prompt = `You are a viral Hindi-English comedy scriptwriter for UAE workers (electricians, helpers, drivers, technicians).
Create a hilarious, fast-paced 3-scene comedy skit about UAE job/site life (e.g., Foreman vs Helper, Salary Day vs Month End, AC Technician in Dubai heat, Walk-in Interview excuses).
Write "voice_tts" in Devanagari Hindi so Neural TTS speaks with an authentic Indian accent, and "dialogue" in easy Hinglish for the screen bubble.

Return ONLY valid raw JSON (no markdown):
{
  "title": "DUBAI SALARY KA JADOO",
  "scenes": [
    {
      "badge": "PART 1 • SALARY DAY",
      "headline": "Salary Aate Hi Hero!",
      "dialogue": "Aaj toh Burj Khalifa pe party hogi bhai!",
      "voice_tts": "अरे भाई! जब सैलरी अकाउंट में आती है ना, तो हेल्पर भी खुद को कंपनी का मालिक समझता है!",
      "visual_prompt": "Young Indian man in Dubai wearing stylish sunglasses smiling proudly like a millionaire",
      "role": "worker",
      "pet_type": "happy"
    },
    {
      "badge": "PART 2 • 20 DIN BAAD",
      "headline": "Month End Ki Haalat!",
      "dialogue": "Bhai, ek khubz mein do log kaam chala lenge!",
      "voice_tts": "लेकिन बीस दिन बाद वही शेर, मोबाइल का बैलेंस देखकर भीगी बिल्ली बन जाता है!",
      "visual_prompt": "South Asian worker holding phone with a hilarious shocked worried expression",
      "role": "helper",
      "pet_type": "shocked"
    },
    {
      "badge": "ENDING TWIST",
      "headline": "Overtime Ka Dhamaka!",
      "dialogue": "Boss bola aaj cash overtime milega!",
      "voice_tts": "असली एनर्जी तो तब आती है जब फोरमैन बोले, आज ओवरटाइम है और पैसा सीधा कैश मिलेगा!",
      "visual_prompt": "Indian construction foreman wearing white safety helmet laughing joyfully with big excited smile",
      "role": "foreman",
      "pet_type": "laugh"
    }
  ],
  "caption": "Tag your Dubai/UAE room partner 😂👇 Roz asli UAE jobs ke liye visit karein https://eliteworkforceservice.com/"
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

function buildScenePng(scene, index, total, storyTitle, mode, faceDataUri, episodeNum, viralTags, outPngPath) {
  const isJungle = mode === "jungle";
  const isCartoon = mode === "cartoon";

  const bg1 = isJungle ? "#581C87" : isCartoon ? "#065F46" : "#451A03";
  const bg2 = isJungle ? "#090D16" : isCartoon ? "#090D16" : "#0C0A09";
  const accent = isJungle ? "#F472B6" : isCartoon ? "#34D399" : "#FACC15";

  const headlineLines = wrapText(scene.headline, 22);
  const dialogueLines = wrapText(scene.dialogue, 28);

  const headlineSvg = headlineLines
    .map(
      (line, idx) =>
        `<text x="540" y="${460 + idx * 62}" text-anchor="middle" fill="#FFFFFF" stroke="#090D16" stroke-width="10" paint-order="stroke" font-size="52" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const dialogueSvg = dialogueLines
    .map(
      (line, idx) =>
        `<text x="540" y="${1345 + idx * 48}" text-anchor="middle" fill="#111827" font-size="36" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(line)}</text>`
    )
    .join("\n");

  const faceImageSvg = faceDataUri
    ? `<image href="${faceDataUri}" x="160" y="595" width="760" height="585" preserveAspectRatio="xMidYMid slice" clip-path="url(#faceClip)" />`
    : `<rect x="160" y="595" width="760" height="585" rx="44" fill="#1F2937" />`;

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
          <rect x="160" y="595" width="760" height="585" rx="44" />
        </clipPath>
      </defs>

      <rect width="1080" height="1920" fill="url(#bgRad)" />

      <!-- Viral Hashtag Bar -->
      <rect x="64" y="88" width="952" height="52" rx="26" fill="#090D16" stroke="${accent}" stroke-width="2.5" opacity="0.92" />
      <text x="540" y="121" text-anchor="middle" fill="${accent}" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(viralTags.videoBannerTags)}</text>

      <!-- Top Episode / Story Banner -->
      <rect x="64" y="160" width="952" height="82" rx="22" fill="${accent}" stroke="#090D16" stroke-width="5" />
      <text x="540" y="213" text-anchor="middle" fill="#090D16" font-size="31" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <!-- Character Pill -->
      <rect x="250" y="325" width="580" height="54" rx="27" fill="#090D16" stroke="${accent}" stroke-width="3.5" />
      <text x="540" y="361" text-anchor="middle" fill="${accent}" font-size="24" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(scene.badge || `PART ${index + 1}/${total}`)}</text>

      <!-- Headline -->
      ${headlineSvg}

      <!-- Character Visual Frame -->
      <rect x="152" y="587" width="776" height="601" rx="50" fill="none" stroke="${accent}" stroke-width="8" />
      ${faceImageSvg}

      <!-- Speech Bubble -->
      <rect x="84" y="1260" width="912" height="240" rx="36" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="495,1260 540,1205 585,1260" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="490,1264 540,1211 590,1264" fill="#FFFFFF" />
      ${dialogueSvg}

      <!-- Bottom CTA + Hashtags -->
      <rect x="90" y="1675" width="900" height="64" rx="32" fill="#090D16" opacity="0.88" />
      <text x="540" y="1715" text-anchor="middle" fill="#FFFFFF" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(bottomText)}</text>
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
  return Math.max(2.8, parseFloat(out.trim()) || 3.4);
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
    console.log("1/3 Facebook Reel published with hashtags! Video ID:", startData.video_id);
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
      console.log("2/3 Facebook Page Feed Post published with hashtags! Video ID:", data.id);
    } else {
      console.warn("Page Feed Post skipped:", JSON.stringify(data));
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
  } catch (err) {
    console.warn("Video Story attempt skipped:", err.message);
  }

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
      console.log("3/3 Facebook Page Photo Story (Status) published with #Tags! Story ID:", storyData.post_id || upData.id);
    }
  } catch (err) {
    console.warn("Photo Story fallback error:", err.message);
  }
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

  try {
    const clipPaths = [];
    let firstScenePngPath = "";

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const scenePng = path.join(tempDir, `scene_${i}.png`);
      if (i === 0) firstScenePngPath = scenePng;

      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      generateVoiceOver(scene, mode, voicePath, hasEdgeTts);

      const defaultSubject = mode === "jungle" ? "monkey" : mode === "cartoon" ? "cat" : "happy";
      const faceDataUri = await generateVisualBase64(
        scene.visual_prompt || scene.headline,
        scene.pet_type || defaultSubject,
        mode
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
        scenePng
      );

      const dur = getAudioDuration(voicePath) + 0.35;
      const frames = Math.ceil(dur * 30);

      execFileSync(
        "ffmpeg",
        [
          "-y",
          "-loop",
          "1",
          "-i",
          scenePng,
          "-i",
          voicePath,
          "-filter_complex",
          `[0:v]scale=1188:2112,zoompan=z='min(zoom+0.0014,1.10)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=1080x1920:fps=30,format=yuv420p[v];[1:a]apad=pad_dur=0.35,volume=1.55[a]`,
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
    const bgExpr =
      "0.14*sin(2*PI*392*t)*exp(-6*mod(t,0.5)) + " +
      "0.12*sin(2*PI*523.25*t)*exp(-6*mod(t+0.25,0.5)) + " +
      "0.10*sin(2*PI*659.25*t)*exp(-8*mod(t,1.0))";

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
        "[0:a]volume=1.35[vo];[1:a]lowpass=f=2200,volume=0.28[bg];[vo][bg]amix=inputs=2:duration=first[aout]",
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
