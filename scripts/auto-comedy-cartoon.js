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
      videoBannerTags: "#JungleMasalaClub #DoubleMeaning #Comedy #DesiCartoonShow",
      postHashtags: `#JungleMasalaClub #DoubleMeaning #RajaSherSingh #LailaLomdi #ChintuBandar #GajjuHathi #AdultHumor #DesiComedy #HindiComedy #ComedyReels #ViralReels #DesiCartoonShow #Episode${episodeNum}`
    };
  }
  if (mode === "cartoon") {
    return {
      videoBannerTags: "#MohallaPetSociety #Cartoon #Comedy #DesiCartoonShow",
      postHashtags: `#MohallaPetSociety #PushpaBilli #SheruDoggy #MithuPaaji #ChintuBabu #Cartoon #Comedy #TalkingPets #Bhojpuri #Haryanvi #Punjabi #Bengali #ViralReels #Episode${episodeNum}`
    };
  }
  return {
    videoBannerTags: "#DubaiSiteGang #Comedy #HindiComedy #DesiCartoonShow",
    postHashtags: `#DubaiSiteGang #RajuHelper #ForemanSaab #Comedy #HindiComedy #FunnyReels #UAEComedy #DubaiLife #GulfWorkers #DesiComedy #ViralReels #Episode${episodeNum}`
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
  const speakText = String(scene.voice_tts || scene.dialogue || "").trim();
  const screenText = String(scene.dialogue || speakText).trim();
  const lang = String(scene.language || "").toLowerCase();
  const animal = String(scene.pet_type || "").toLowerCase();
  const charName = String(scene.character_name || "").toLowerCase();

  if (hasEdgeTts) {
    try {
      if (mode === "jungle") {
        // Laila Lomdi (Female naughty voice)
        if (animal === "fox" || charName.includes("laila")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+12Hz", speakText, outMp3Path)) return;
        }
        // Chintu Bandar (High mischievous voice)
        if (animal === "monkey" || charName.includes("chintu")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+16%", "+16Hz", speakText, outMp3Path)) return;
        }
        // Raja Sher Singh & Gajju Hathi (Heavy deep voice)
        if (animal === "lion" || animal === "elephant" || charName.includes("sher") || charName.includes("gajju")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+8%", "-8Hz", speakText, outMp3Path)) return;
        }
        if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "+5Hz", speakText, outMp3Path)) return;
      }

      if (mode === "cartoon") {
        // Pushpa Billi (Bhojpuri)
        if (lang.includes("bhojpuri") || charName.includes("pushpa")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+15Hz", speakText, outMp3Path)) return;
        }
        // Sheru Doggy (Haryanvi)
        if (lang.includes("haryanvi") || charName.includes("sheru")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "-3Hz", speakText, outMp3Path)) return;
        }
        // Mithu Paaji (Punjabi)
        if (lang.includes("punjabi") || charName.includes("mithu")) {
          try {
            if (runEdgeTts("pa-IN-OjasNeural", "+14%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-MadhurNeural", "+14%", "+12Hz", screenText, outMp3Path)) return;
          }
        }
        // Chintu Babu (Bengali)
        if (lang.includes("bengali") || lang.includes("bangla") || charName.includes("chintu")) {
          try {
            if (runEdgeTts("bn-IN-TanishaaNeural", "+12%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+8Hz", screenText, outMp3Path)) return;
          }
        }
      }

      // Morning Dubai Site Gang characters
      const role = String(scene.role || "").toLowerCase();
      if (role === "female" || charName.includes("pinky")) {
        if (runEdgeTts("hi-IN-SwaraNeural", "+11%", "+8Hz", speakText, outMp3Path)) return;
      } else if (role === "worker" || role === "helper" || charName.includes("raju") || charName.includes("kallu")) {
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
    fullPrompt = `3D Pixar Disney style funny cartoon character close-up portrait of ${imagePrompt}, big expressive cartoon eyes, cheeky smirk, vibrant lush jungle background, 3D animation render, studio lighting, no text`;
  } else if (mode === "cartoon") {
    fullPrompt = `3D Pixar Disney style cute funny talking cartoon pet character close-up portrait of ${imagePrompt}, big expressive eyes, vibrant colorful home background, 3D animation render, studio lighting, no text`;
  } else {
    fullPrompt = `3D Pixar Disney style funny Indian cartoon character portrait of ${imagePrompt}, expressive face, vibrant Dubai background, 3D animation render, no text`;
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

  // 2. Try Free 3D Cartoon Flux AI Generator (with retry so 3D cartoon is guaranteed)
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const seed = Math.floor(Math.random() * 999999);
      const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?model=flux&width=768&height=768&seed=${seed}&nologo=true`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const pRes = await fetch(pollUrl, {
        headers: { "User-Agent": "Mozilla/5.0", "Accept": "image/*" },
        signal: controller.signal
      });
      clearTimeout(timer);
      const cType = pRes.headers.get("content-type") || "";
      if (pRes.ok && cType.startsWith("image/")) {
        const buf = Buffer.from(await pRes.arrayBuffer());
        if (buf.length > 15000) {
          console.log(`Generated ${mode} 3D cartoon character via Flux AI (attempt ${attempt})`);
          return `data:${cType};base64,${buf.toString("base64")}`;
        }
      }
    } catch (e) {
      console.warn(`Flux 3D attempt ${attempt} skipped:`, e.message);
    }
  }

  // 3. Guaranteed 3D-Styled Vector Cartoon Character Fallback (NEVER real wildlife photos)
  const charPalette = {
    monkey: { bg: "#15803D", face: "#D97706", snout: "#FDE68A", ear: "#B45309" },
    lion: { bg: "#B45309", face: "#F59E0B", snout: "#FEF3C7", ear: "#92400E" },
    elephant: { bg: "#1D4ED8", face: "#64748B", snout: "#94A3B8", ear: "#475569" },
    fox: { bg: "#9A3412", face: "#EA580C", snout: "#FFF7ED", ear: "#7C2D12" },
    cat: { bg: "#047857", face: "#F97316", snout: "#FFEDD5", ear: "#C2410C" },
    dog: { bg: "#0369A1", face: "#D97706", snout: "#FEF3C7", ear: "#92400E" },
    parrot: { bg: "#065F46", face: "#16A34A", snout: "#FACC15", ear: "#15803D" },
    rabbit: { bg: "#6D28D9", face: "#F8FAFC", snout: "#FCE7F3", ear: "#E2E8F0" },
    happy: { bg: "#B45309", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706" },
    shocked: { bg: "#1E40AF", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706" },
    laugh: { bg: "#065F46", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706" },
    female: { bg: "#831843", face: "#FDE68A", snout: "#FEF3C7", ear: "#F59E0B" }
  };
  const c = charPalette[animalOrMood] || charPalette.monkey;
  const cartoonSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="580" viewBox="0 0 760 580">
    <defs>
      <radialGradient id="cBg" cx="50%" cy="40%" r="70%">
        <stop offset="0%" stop-color="${c.bg}" />
        <stop offset="100%" stop-color="#090D16" />
      </radialGradient>
    </defs>
    <rect width="760" height="580" fill="url(#cBg)" />
    <circle cx="235" cy="215" r="68" fill="${c.ear}" stroke="#090D16" stroke-width="8" />
    <circle cx="525" cy="215" r="68" fill="${c.ear}" stroke="#090D16" stroke-width="8" />
    <circle cx="380" cy="295" r="165" fill="${c.face}" stroke="#090D16" stroke-width="10" />
    <ellipse cx="380" cy="355" rx="98" ry="74" fill="${c.snout}" stroke="#090D16" stroke-width="6" />
    <circle cx="322" cy="252" r="32" fill="#FFFFFF" stroke="#090D16" stroke-width="6" />
    <circle cx="438" cy="252" r="32" fill="#FFFFFF" stroke="#090D16" stroke-width="6" />
    <circle cx="328" cy="252" r="15" fill="#090D16" />
    <circle cx="444" cy="252" r="15" fill="#090D16" />
    <circle cx="333" cy="246" r="5" fill="#FFFFFF" />
    <circle cx="449" cy="246" r="5" fill="#FFFFFF" />
    <path d="M 288 212 Q 322 195 352 214" fill="none" stroke="#090D16" stroke-width="8" stroke-linecap="round" />
    <path d="M 408 214 Q 438 195 472 212" fill="none" stroke="#090D16" stroke-width="8" stroke-linecap="round" />
    <ellipse cx="380" cy="322" rx="24" ry="16" fill="#090D16" />
    <path d="M 332 368 Q 380 418 428 368" fill="#DC2626" stroke="#090D16" stroke-width="7" stroke-linecap="round" />
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(cartoonSvg).toString("base64")}`;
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
    "Raat ko ghar mein chuha ghus aaya hai aur sab darr ke maare ek doosre ko aage bhej rahe hain",
    "Ghar mein naya mehman aaya hai aur uske mehenge joote chori ho gaye",
    "Malik ne sabko diet par daal diya hai aur sirf ubli sabzi di hai"
  ];
  const todayPetTopic = petTopics[(episodeNum + Math.floor(Math.random() * 5)) % petTopics.length];

  const jungleTopics = [
    "Chintu Bandar ka chhota kela vs Raja Sher Singh ki lambi poonchh par cheeky double-meaning banter",
    "Gajju Hathi ki lambi soond aur garmi mein nahane par Laila Lomdi aur Chintu Bandar ka naughty mazak",
    "Raat ko gufa mein kaun jayega aur kiska stamina 2 minute ka hai — Raja Sher Singh aur Laila Lomdi ki nok-jhok",
    "Jungle gym mein Gajju Hathi aur Chintu Bandar 'size aur stamina' par double-meaning baat kar rahe hain",
    "Barish mein bheegne ke baad Laila Lomdi aur Raja Sher Singh ke beech cheeky double-meaning flirt comedy",
    "Jungle ke doctor ke paas Chintu Bandar apni 'kamzori' ka ilaaj karwane gaya hai"
  ];
  const todayJungleTopic = jungleTopics[(episodeNum + Math.floor(Math.random() * 5)) % jungleTopics.length];

  const siteTopics = [
    "Salary aate hi Raju Helper ameer ban jata hai aur 20 din baad Kallu Electrician se udhaar maangta hai",
    "Dubai ki 48 degree garmi mein AC kharab hone par Raju Helper aur Foreman Saab ki nok-jhok",
    "Walk-in interview mein Pinky Madam ke saamne Kallu Electrician ke ajeebo-gareeb bahane",
    "Overtime ke laalach mein Raju Helper aur Kallu Electrician ka site par hilarious jugad"
  ];
  const todaySiteTopic = siteTopics[(episodeNum + Math.floor(Math.random() * 3)) % siteTopics.length];

  let prompt = "";

  if (mode === "jungle") {
    prompt = `You are the showrunner of "JUNGLE MASALA CLUB" Episode #${episodeNum} on Facebook Reels.
You MUST use ONLY these 4 permanent recurring characters:
1. "Chintu Bandar" (Monkey - mischievous questioner, pet_type: "monkey")
2. "Raja Sher Singh" (Lion - proud king boasting about his power, pet_type: "lion")
3. "Gajju Hathi" (Elephant - flexing his long trunk/soond, pet_type: "elephant")
4. "Laila Lomdi" (Fox - clever female delivering the final savage punchline, pet_type: "fox")

Today's Episode #${episodeNum} situation: "${todayJungleTopic}".

CRITICAL RULES:
1. NO NARRATOR! Every line must be 100% DIRECT FIRST-PERSON DIALOGUE spoken by that character (characters can address each other by name, e.g., "Sher Singh bhai", "Laila ji", "Chintu").
2. EXACT MATCH: "voice_tts" (Devanagari Hindi) and "dialogue" (Hinglish) MUST be the EXACT SAME short sentence (MAX 10 WORDS)!
3. Clever Kapil Sharma style witty Hindi double-meaning humor (100% Facebook safe).

Return ONLY valid raw JSON:
{
  "title": "JUNGLE MASALA CLUB • EP #${episodeNum}",
  "scenes": [
    {
      "character_name": "Chintu Bandar",
      "badge": "🐵 CHINTU BANDAR • EP ${episodeNum}",
      "headline": "Size Ya Stamina?",
      "dialogue": "Raja Sher Singh, jungle mein size chalta hai ya stamina?",
      "voice_tts": "राजा शेर सिंह, जंगल में साइज चलता है या स्टैमिना?",
      "visual_prompt": "Mischievous 3D cartoon monkey Chintu Bandar holding a yellow banana with a cheeky smirk",
      "pet_type": "monkey"
    },
    {
      "character_name": "Raja Sher Singh",
      "badge": "🦁 RAJA SHER SINGH • EP ${episodeNum}",
      "headline": "Sher Singh Ka Swag!",
      "dialogue": "Chintu beta, jab main raat bhar dahadta hoon toh sab hil jaate hain!",
      "voice_tts": "चिंटू बेटा, जब मैं रात भर दहाड़ता हूँ तो सब हिल जाते हैं!",
      "visual_prompt": "Handsome 3D cartoon lion Raja Sher Singh wearing sunglasses smirking proudly",
      "pet_type": "lion"
    },
    {
      "character_name": "Gajju Hathi",
      "badge": "🐘 GAJJU HATHI • EP ${episodeNum}",
      "headline": "Gajju Ki Lambi Soond!",
      "dialogue": "Par Laila ji ko toh meri lambi soond hi pasand hai!",
      "voice_tts": "पर लैला जी को तो मेरी लंबी सूंड ही पसंद है!",
      "visual_prompt": "Funny 3D cartoon elephant Gajju Hathi winking with raised eyebrows",
      "pet_type": "elephant"
    },
    {
      "character_name": "Laila Lomdi",
      "badge": "🦊 LAILA LOMDI • PUNCH",
      "headline": "Laila Ka Savage Punch!",
      "dialogue": "Par aap dono toh 2 minute baad hi gufa mein so jaate ho!",
      "voice_tts": "पर आप दोनों तो दो मिनट बाद ही गुफा में सो जाते हो!",
      "visual_prompt": "Cheeky 3D cartoon red fox Laila Lomdi laughing hysterically",
      "pet_type": "fox"
    }
  ],
  "caption": "🎬 Jungle Masala Club - Episode #${episodeNum}! 😂 Kiska punch sabse best tha: Chintu Bandar, Raja Sher Singh, Gajju Hathi ya Laila Lomdi? Comment mein batao! 👇"
}`;
  } else if (mode === "cartoon") {
    prompt = `You are the showrunner of "MOHALLA PET SOCIETY" Episode #${episodeNum} on Facebook Reels.
You MUST use ONLY these 4 permanent recurring characters in their signature languages:
1. "Pushpa Billi" (Cat speaking pure funny BHOJPURI, language: "bhojpuri", pet_type: "cat")
2. "Sheru Doggy" (Dog speaking pure funny HARYANVI, language: "haryanvi", pet_type: "dog")
3. "Mithu Paaji" (Parrot speaking pure funny PUNJABI, language: "punjabi", pet_type: "parrot")
4. "Chintu Babu" (Rabbit speaking pure funny BENGALI, language: "bengali", pet_type: "rabbit")

Today's Episode #${episodeNum} situation: "${todayPetTopic}".

CRITICAL RULES:
1. NO NARRATOR! Direct first-person dialogue only! Characters must call each other by name ("Sheru", "Pushpa", "Mithu Paaji", "Chintu Babu").
2. EXACT MATCH: "voice_tts" (native script: Devanagari for Bhojpuri/Haryanvi, Gurmukhi for Punjabi, Bengali script for Bengali) and "dialogue" (Roman script) MUST be the EXACT SAME short sentence (MAX 10 WORDS)!

Return ONLY valid raw JSON:
{
  "title": "MOHALLA PET SOCIETY • EP #${episodeNum}",
  "scenes": [
    {
      "character_name": "Pushpa Billi",
      "badge": "🐱 PUSHPA BILLI (BHOJPURI)",
      "headline": "Pushpa Ka Gussa!",
      "dialogue": "Ka ho Sheru! Fridge se hamar malai tu chura lehlak?",
      "voice_tts": "का हो शेरू! फ्रिज से हमार मलाई तू चुरा लेहलक?",
      "visual_prompt": "Cute angry 3D cartoon ginger cat Pushpa Billi wearing tiny glasses",
      "language": "bhojpuri",
      "pet_type": "cat"
    },
    {
      "character_name": "Sheru Doggy",
      "badge": "🐶 SHERU DOGGY (HARYANVI)",
      "headline": "Sheru Ki Safai!",
      "dialogue": "Na Pushpa, main toh bahar pehra de raha tha!",
      "voice_tts": "ना पुष्पा, मैं तो बाहर पहरा दे रहा था!",
      "visual_prompt": "Funny muscular 3D cartoon golden retriever dog Sheru Doggy in red bandana",
      "language": "haryanvi",
      "pet_type": "dog"
    },
    {
      "character_name": "Mithu Paaji",
      "badge": "🦜 MITHU PAAJI (PUNJABI)",
      "headline": "Mithu Paaji Ne Dekha!",
      "dialogue": "Oye Sheru jhooth na bol, teri muchh te malai lagi hai!",
      "voice_tts": "ਓਏ ਸ਼ੇਰੂ ਝੂਠ ਨਾ ਬੋਲ, ਤੇਰੀ ਮੁੱਛ ਤੇ ਮਲਾਈ ਲੱਗੀ ਹੈ!",
      "visual_prompt": "Laughing 3D cartoon green parrot Mithu Paaji wearing tiny Punjabi turban",
      "language": "punjabi",
      "pet_type": "parrot"
    },
    {
      "character_name": "Chintu Babu",
      "badge": "🐰 CHINTU BABU (BENGALI)",
      "headline": "Chintu Babu Ka Khulasa!",
      "dialogue": "Are baba! Sheru toh pura bati chete kheye niyeche!",
      "voice_tts": "আরে বাবা! শেরু তো পুরো বাটি চেটে খেয়ে নিয়েছে!",
      "visual_prompt": "Shocked cute 3D cartoon white rabbit Chintu Babu with big eyes",
      "language": "bengali",
      "pet_type": "rabbit"
    }
  ],
  "caption": "🎬 Mohalla Pet Society - Episode #${episodeNum}! Pushpa Billi, Sheru Doggy, Mithu Paaji ya Chintu Babu — kiska style best laga? 😂👇"
}`;
  } else {
    prompt = `You are the showrunner of "DUBAI SITE GANG" Episode #${episodeNum} on Facebook Reels.
You MUST use ONLY these 4 permanent recurring characters:
1. "Raju Helper" (innocent funny helper, role: "helper", pet_type: "happy")
2. "Kallu Electrician" (over-smart colleague, role: "worker", pet_type: "shocked")
3. "Pinky Madam" (sharp HR/office coordinator, role: "female", pet_type: "female")
4. "Foreman Saab" (strict yet funny site boss, role: "foreman", pet_type: "laugh")

Today's Episode #${episodeNum} situation: "${todaySiteTopic}".

CRITICAL RULES:
1. NO NARRATOR! Direct first-person dialogue only! Characters address each other by name ("Raju", "Kallu", "Pinky Madam", "Foreman Saab").
2. EXACT MATCH: "voice_tts" (Devanagari Hindi) and "dialogue" (Hinglish) MUST say the EXACT SAME short sentence (MAX 10 WORDS)!

Return ONLY valid raw JSON:
{
  "title": "DUBAI SITE GANG • EP #${episodeNum}",
  "scenes": [
    {
      "character_name": "Raju Helper",
      "badge": "👷 RAJU HELPER • EP ${episodeNum}",
      "headline": "Salary Aate Hi Hero!",
      "dialogue": "Kallu bhai, aaj toh Burj Khalifa pe party hogi!",
      "voice_tts": "कल्लू भाई, आज तो बुर्ज खलीफा पे पार्टी होगी!",
      "visual_prompt": "Young Indian worker Raju Helper in Dubai wearing sunglasses smiling like a boss",
      "role": "helper",
      "pet_type": "happy"
    },
    {
      "character_name": "Kallu Electrician",
      "badge": "⚡ KALLU ELECTRICIAN • EP ${episodeNum}",
      "headline": "20 Din Baad Ki Haalat!",
      "dialogue": "Raju, aaj ek khubz mein hi dono kaam chala lete hain!",
      "voice_tts": "राजू, आज एक खुब्ज़ में ही दोनों काम चला लेते हैं!",
      "visual_prompt": "Indian electrician Kallu looking at phone balance with shocked funny face",
      "role": "worker",
      "pet_type": "shocked"
    },
    {
      "character_name": "Pinky Madam",
      "badge": "👩‍💼 PINKY MADAM (HR) • EP ${episodeNum}",
      "headline": "Pinky Madam Ka Order!",
      "dialogue": "Raju aur Kallu, aaj site par double overtime lagana padega!",
      "voice_tts": "राजू और कल्लू, आज साइट पर डबल ओवरटाइम लगाना पड़ेगा!",
      "visual_prompt": "Confident smiling Indian HR woman Pinky Madam in modern Dubai office",
      "role": "female",
      "pet_type": "female"
    },
    {
      "character_name": "Foreman Saab",
      "badge": "🦺 FOREMAN SAAB • ENDING",
      "headline": "Cash Overtime Ka Dhamaka!",
      "dialogue": "Shabash ladko, aaj ka overtime seedha cash milega!",
      "voice_tts": "शाबाश लड़को, आज का ओवरटाइम सीधा कैश मिलेगा!",
      "visual_prompt": "Happy Indian construction foreman Foreman Saab in white helmet laughing joyfully",
      "role": "foreman",
      "pet_type": "laugh"
    }
  ],
  "caption": "🎬 Dubai Site Gang - Episode #${episodeNum}! 😂 Tag karo apne Raju aur Kallu ko 👇 Roz asli UAE jobs ke liye visit karein https://eliteworkforceservice.com/"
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

function wrapWordsIntoLines(words, maxChars) {
  const lines = [];
  let current = [];
  let len = 0;
  for (const w of words) {
    const addLen = len === 0 ? w.length : len + 1 + w.length;
    if (addLen <= maxChars) {
      current.push(w);
      len = addLen;
    } else {
      if (current.length) lines.push(current);
      current = [w];
      len = w.length;
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

function buildAnimatedFramePng({
  scene,
  index,
  total,
  storyTitle,
  mode,
  faceDataUri,
  episodeNum,
  viralTags,
  framePhase,
  activeWordIndex,
  outPngPath
}) {
  const isJungle = mode === "jungle";
  const isCartoon = mode === "cartoon";

  const bg1 = isJungle ? "#581C87" : isCartoon ? "#065F46" : "#451A03";
  const bg2 = isJungle ? "#090D16" : isCartoon ? "#090D16" : "#0C0A09";
  const accent = isJungle ? "#F472B6" : isCartoon ? "#34D399" : "#FACC15";

  const headlineLines = wrapWordsIntoLines(String(scene.headline || "").trim().split(/\s+/), 22).slice(0, 2);
  const dialogueWords = String(scene.dialogue || "").trim().split(/\s+/);
  const wrappedWordLines = wrapWordsIntoLines(dialogueWords, 26);

  const fontSize = wrappedWordLines.length > 3 ? 33 : 38;
  const lineHeight = wrappedWordLines.length > 3 ? 46 : 52;
  const bubbleHeight = Math.max(220, 80 + wrappedWordLines.length * lineHeight);

  const headlineSvg = headlineLines
    .map(
      (lineWords, idx) =>
        `<text x="540" y="${455 + idx * 60}" text-anchor="middle" fill="#FFFFFF" stroke="#090D16" stroke-width="10" paint-order="stroke" font-size="50" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(lineWords.join(" "))}</text>`
    )
    .join("\n");

  let globalWordIdx = 0;
  const dialogueSvg = wrappedWordLines
    .map((lineWords, lineIdx) => {
      const tspans = lineWords
        .map((w, wIdx) => {
          const isHighlighted = globalWordIdx <= activeWordIndex;
          const isCurrentWord = globalWordIdx === activeWordIndex;
          globalWordIdx++;
          const fill = isCurrentWord ? "#DC2626" : isHighlighted ? "#111827" : "#6B7280";
          const prefix = wIdx === 0 ? "" : " ";
          return `<tspan fill="${fill}">${prefix}${escapeXml(w)}</tspan>`;
        })
        .join("");
      return `<text x="540" y="${1315 + lineIdx * lineHeight}" text-anchor="middle" font-size="${fontSize}" font-weight="900" font-family="DejaVu Sans, sans-serif">${tspans}</text>`;
    })
    .join("\n");

  const phaseTransforms = [
    { scale: 1.0, tilt: 0, dy: 0 },
    { scale: 1.045, tilt: -1.4, dy: -6 },
    { scale: 1.025, tilt: 1.4, dy: -3 }
  ];
  const tf = phaseTransforms[framePhase % 3];

  const faceImageSvg = faceDataUri
    ? `<g transform="translate(540, 875) scale(${tf.scale}) rotate(${tf.tilt}) translate(-540, ${-875 + tf.dy})">
         <image href="${faceDataUri}" x="150" y="575" width="780" height="600" preserveAspectRatio="xMidYMid slice" clip-path="url(#faceClip)" />
       </g>`
    : `<rect x="160" y="585" width="760" height="580" rx="44" fill="#1F2937" />`;

  const barHeightsSets = [
    [14, 28, 18, 36, 22, 30, 16],
    [32, 16, 38, 20, 34, 18, 28],
    [20, 36, 24, 14, 38, 26, 22]
  ];
  const bars = barHeightsSets[framePhase % 3];
  const equalizerSvg = bars
    .map((h, bIdx) => {
      const bx = 465 + bIdx * 22;
      const by = 1138 - h / 2;
      return `<rect x="${bx}" y="${by}" width="12" height="${h}" rx="6" fill="${accent}" />`;
    })
    .join("\n");

  const charBadgeLabel = scene.badge || `${String(scene.character_name || `PART ${index + 1}`).toUpperCase()} • EP ${episodeNum}`;

  const bottomText = isJungle
    ? `JUNGLE MASALA CLUB • EP #${episodeNum} • #DoubleMeaning #Comedy`
    : isCartoon
      ? `MOHALLA PET SOCIETY • EP #${episodeNum} • #Cartoon #Comedy`
      : `DUBAI SITE GANG • EP #${episodeNum} • #Comedy #HindiComedy`;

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

      <!-- Top Series & Episode Banner -->
      <rect x="64" y="160" width="952" height="82" rx="22" fill="${accent}" stroke="#090D16" stroke-width="5" />
      <text x="540" y="213" text-anchor="middle" fill="#090D16" font-size="31" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <!-- Permanent Character Name Pill -->
      <rect x="210" y="325" width="660" height="56" rx="28" fill="#090D16" stroke="${accent}" stroke-width="3.5" />
      <text x="540" y="362" text-anchor="middle" fill="${accent}" font-size="24" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(charBadgeLabel)}</text>

      <!-- Headline -->
      ${headlineSvg}

      <!-- Character Frame with Live Motion & Equalizer -->
      <rect x="152" y="577" width="776" height="596" rx="50" fill="none" stroke="${accent}" stroke-width="9" />
      ${faceImageSvg}
      <rect x="435" y="1110" width="210" height="52" rx="26" fill="#090D16" opacity="0.88" stroke="${accent}" stroke-width="2" />
      ${equalizerSvg}

      <!-- Karaoke Highlight Speech Bubble -->
      <rect x="84" y="1240" width="912" height="${bubbleHeight}" rx="36" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="495,1240 540,1185 585,1240" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="490,1244 540,1191 590,1244" fill="#FFFFFF" />
      ${dialogueSvg}

      <!-- Bottom Series CTA + Hashtags -->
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
  return Math.max(2.0, parseFloat(out.trim()) || 2.8);
}

function buildComedyPunchSfx(outWavPath) {
  const expr =
    "if(lt(t,0.16), 0.55*sin(2*PI*160*t)*exp(-18*t), " +
    "if(lt(t,0.32), 0.60*sin(2*PI*195*(t-0.16))*exp(-18*(t-0.16)), " +
    "0.34*(random(0)*2-1)*exp(-6*(t-0.32))))";
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "lavfi", "-i", `aevalsrc='${expr}|${expr}':s=44100:d=0.75`, outWavPath],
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
  console.log(`Running Studio Generator in mode: ${mode} | Episode #${episodeNum}`);

  const hasEdgeTts = ensureRealVoiceEngine();
  console.log("Neural Real Voice active:", hasEdgeTts);

  const story = await generateScriptWithGemini(mode, episodeNum);
  const maxScenes = 4;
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
      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      generateVoiceOver(scene, mode, voicePath, hasEdgeTts);

      const defaultSubject = mode === "jungle" ? "monkey" : mode === "cartoon" ? "cat" : "happy";
      const faceDataUri = await generateVisualBase64(
        scene.visual_prompt || scene.headline,
        scene.pet_type || defaultSubject,
        mode
      );

      const speechDur = getAudioDuration(voicePath);
      const totalClipDur = speechDur + 0.55;
      const dialogueWords = String(scene.dialogue || "").trim().split(/\s+/);
      const totalSteps = Math.max(dialogueWords.length, Math.ceil(speechDur / 0.24));
      const stepDur = speechDur / totalSteps;

      const animLines = [];

      for (let step = 0; step < totalSteps; step++) {
        const framePng = path.join(tempDir, `scene_${i}_f_${step}.png`);
        if (i === 0 && step === Math.floor(totalSteps / 2)) {
          firstScenePngPath = framePng;
        }

        const activeWordIndex = Math.min(
          dialogueWords.length - 1,
          Math.floor((step / totalSteps) * dialogueWords.length)
        );

        buildAnimatedFramePng({
          scene,
          index: i,
          total: scenes.length,
          storyTitle: story.title || `EPISODE #${episodeNum}`,
          mode,
          faceDataUri,
          episodeNum,
          viralTags,
          framePhase: step % 3,
          activeWordIndex,
          outPngPath: framePng
        });

        animLines.push(`file '${framePng}'`);
        animLines.push(`duration ${stepDur.toFixed(3)}`);
      }

      const holdPng = path.join(tempDir, `scene_${i}_hold.png`);
      buildAnimatedFramePng({
        scene,
        index: i,
        total: scenes.length,
        storyTitle: story.title || `EPISODE #${episodeNum}`,
        mode,
        faceDataUri,
        episodeNum,
        viralTags,
        framePhase: 0,
        activeWordIndex: dialogueWords.length - 1,
        outPngPath: holdPng
      });

      animLines.push(`file '${holdPng}'`);
      animLines.push(`duration 0.55`);
      animLines.push(`file '${holdPng}'`);

      const animListPath = path.join(tempDir, `anim_${i}.txt`);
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
          `[0:v]fps=30,format=yuv420p[v];[1:a]apad=pad_dur=0.55,volume=1.75[vo];[2:a]adelay=${delayMs}|${delayMs},volume=0.80[sfx];[vo][sfx]amix=inputs=2:duration=first[aout]`,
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
          "21",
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

    const rawJoined = path.join(tempDir, "joined.mp4");
    execFileSync(
      "ffmpeg",
      ["-y", "-f", "concat", "-safe", "0", "-i", listFile, "-c", "copy", rawJoined],
      { stdio: "pipe" }
    );

    const totalDur = getAudioDuration(rawJoined);
    const grooveExpr =
      "0.18*sin(2*PI*261.63*t)*exp(-9*mod(t,0.5)) + " +
      "0.15*sin(2*PI*329.63*t)*exp(-9*mod(t+0.25,0.5)) + " +
      "0.14*sin(2*PI*392.00*t)*exp(-10*mod(t+0.125,0.5))";

    execFileSync(
      "ffmpeg",
      [
        "-y",
        "-i",
        rawJoined,
        "-f",
        "lavfi",
        "-i",
        `aevalsrc='${grooveExpr}|${grooveExpr}':s=44100:d=${totalDur.toFixed(2)}`,
        "-filter_complex",
        "[0:a]volume=1.15[vo];[1:a]lowpass=f=1800,volume=0.14[bg];[vo][bg]amix=inputs=2:duration=first[aout]",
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
