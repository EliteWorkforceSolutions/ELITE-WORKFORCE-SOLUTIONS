const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { Resvg } = require("@resvg/resvg-js");

const GEMINI_KEY = process.env.GEMINI_API_KEY;
const FB_PAGE_ID = process.env.ENT_FB_PAGE_ID;
const FB_PAGE_ACCESS_TOKEN = process.env.ENT_FB_PAGE_ACCESS_TOKEN;
const MANUAL_MODE = process.env.MANUAL_MODE || "";
const REAL_VIDEO_MODE = process.env.REAL_VIDEO_MODE === "true";
const VIDEO_GEN_ENDPOINT = process.env.VIDEO_GEN_ENDPOINT || "";
const VEO_MODEL = process.env.VEO_MODEL || "veo-2.0-generate-001";

let cachedEdgeTts = null;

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
      postHashtags: `#JungleMasalaClub #DoubleMeaning #RajaSherSingh #LailaLomdi #ChintuBandar #GajjuHathi #AdultHumor #DesiComedy #HindiComedy #ComedyReels #ViralReels #DesiCartoonShow #Episode${episodeNum}`,
      firstComment: `😂 Jungle Masala Club Ep #${episodeNum} mein sabse savage kaun tha? 🐵 Chintu Bandar, 🦁 Raja Sher Singh, 🐘 Gajju Hathi ya 🦊 Laila Lomdi? Apna vote comment mein likho! 👇🔥`
    };
  }
  if (mode === "cartoon") {
    return {
      videoBannerTags: "#MohallaPetSociety #Cartoon #Comedy #DesiCartoonShow",
      postHashtags: `#MohallaPetSociety #PushpaBilli #SheruDoggy #MithuPaaji #ChintuBabu #Cartoon #Comedy #TalkingPets #Bhojpuri #Haryanvi #Punjabi #Bengali #ViralReels #Episode${episodeNum}`,
      firstComment: `🐾 Mohalla Pet Society Ep #${episodeNum}! Aapko kiski boli sabse mast lagi? 🐱 Pushpa Billi (Bhojpuri), 🐶 Sheru Doggy (Haryanvi), 🦜 Mithu Paaji (Punjabi) ya 🐰 Chintu Babu (Bengali)? 👇😂`
    };
  }
  return {
    videoBannerTags: "#DubaiSiteGang #Comedy #HindiComedy #DesiCartoonShow",
    postHashtags: `#DubaiSiteGang #RajuHelper #KalluElectrician #PinkyMadam #ForemanSaab #Comedy #HindiComedy #FunnyReels #UAEComedy #DubaiLife #GulfWorkers #DesiComedy #ViralReels #Episode${episodeNum}`,
    firstComment: `👷‍♂️ Dubai Site Gang Ep #${episodeNum}! Aapke group ka "Raju Helper" aur "Kallu Electrician" kaun hai? Tag karo aur UAE jobs ke liye dekhein: https://eliteworkforceservice.com/ 👇😂`
  };
}

function ensureRealVoiceEngine() {
  if (cachedEdgeTts !== null) return cachedEdgeTts;
  try {
    execFileSync("python3", ["-m", "edge_tts", "--version"], { stdio: "pipe" });
    cachedEdgeTts = true;
    return true;
  } catch {
    try {
      execFileSync("python3", ["-m", "pip", "install", "-q", "edge-tts"], {
        stdio: "pipe",
        timeout: 45000
      });
      cachedEdgeTts = true;
      return true;
    } catch {
      cachedEdgeTts = false;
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
        if (animal === "fox" || charName.includes("laila")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+12Hz", speakText, outMp3Path)) return;
        }
        if (animal === "monkey" || charName.includes("chintu")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+16%", "+16Hz", speakText, outMp3Path)) return;
        }
        if (animal === "lion" || animal === "elephant" || charName.includes("sher") || charName.includes("gajju")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+8%", "-8Hz", speakText, outMp3Path)) return;
        }
        if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "+5Hz", speakText, outMp3Path)) return;
      }

      if (mode === "cartoon") {
        if (lang.includes("bhojpuri") || charName.includes("pushpa")) {
          if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+15Hz", speakText, outMp3Path)) return;
        }
        if (lang.includes("haryanvi") || charName.includes("sheru")) {
          if (runEdgeTts("hi-IN-MadhurNeural", "+12%", "-3Hz", speakText, outMp3Path)) return;
        }
        if (lang.includes("punjabi") || charName.includes("mithu")) {
          try {
            if (runEdgeTts("pa-IN-OjasNeural", "+14%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-MadhurNeural", "+14%", "+12Hz", screenText, outMp3Path)) return;
          }
        }
        if (lang.includes("bengali") || lang.includes("bangla") || charName.includes("chintu")) {
          try {
            if (runEdgeTts("bn-IN-TanishaaNeural", "+12%", "+10Hz", speakText, outMp3Path)) return;
          } catch {
            if (runEdgeTts("hi-IN-SwaraNeural", "+12%", "+8Hz", screenText, outMp3Path)) return;
          }
        }
      }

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
    fullPrompt = `3D Pixar Disney style funny cartoon animal close-up portrait of ${imagePrompt}, strictly NO humans, big expressive cartoon eyes, cheeky smirk, vibrant lush jungle background, 3D animation render, studio lighting, no text`;
  } else if (mode === "cartoon") {
    fullPrompt = `3D Pixar Disney style cute funny talking cartoon pet character close-up portrait of ${imagePrompt}, big expressive eyes, vibrant colorful home background, 3D animation render, studio lighting, no text`;
  } else {
    fullPrompt = `3D Pixar Disney style funny Indian cartoon character portrait of ${imagePrompt}, expressive face, vibrant Dubai background, 3D animation render, no text`;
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
      console.log(`Generated ${mode} 3D visual via gemini-2.5-flash-image`);
      return { uri: `data:${mime};base64,${imgPart.inlineData.data}`, isVector: false };
    }
  } catch (e) {
    console.warn("gemini-2.5-flash-image skipped:", e.message);
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const seed = Math.floor(Math.random() * 999999);
      const pollUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?model=flux&width=768&height=768&seed=${seed}&nologo=true`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const pRes = await fetch(pollUrl, {
        headers: { "User-Agent": "Mozilla/5.0", Accept: "image/*" },
        signal: controller.signal
      });
      clearTimeout(timer);
      const cType = pRes.headers.get("content-type") || "";
      if (pRes.ok && cType.startsWith("image/")) {
        const buf = Buffer.from(await pRes.arrayBuffer());
        if (buf.length > 15000) {
          console.log(`Generated ${mode} 3D cartoon character via Flux AI (attempt ${attempt})`);
          return { uri: `data:${cType};base64,${buf.toString("base64")}`, isVector: false };
        }
      }
    } catch (e) {
      console.warn(`Flux 3D attempt ${attempt} skipped:`, e.message);
    }
  }

  return { uri: "", isVector: true, subject: animalOrMood };
}

async function generateSceneVideoClip(scene, mode, outMp4Path) {
  if (!REAL_VIDEO_MODE || !VIDEO_GEN_ENDPOINT || !GEMINI_KEY) {
    return false;
  }

  const subjectHint = scene.visual_prompt || scene.headline || scene.character_name;
  const videoPrompt =
    mode === "jungle"
      ? `3D Pixar Disney animated jungle animal close-up of ${subjectHint}, strictly NO humans, smooth camera glide, expressive eyes and mouth motion, vibrant forest lighting, no text, no watermarks`
      : mode === "cartoon"
        ? `3D Pixar Disney animated pet character close-up of ${subjectHint}, smooth camera glide, expressive eyes and mouth motion, vibrant home lighting, no text, no watermarks`
        : `3D Pixar Disney animated Indian character in Dubai, ${subjectHint}, smooth camera glide, expressive face, no text, no watermarks`;

  try {
    const startRes = await fetch(VIDEO_GEN_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": GEMINI_KEY
      },
      body: JSON.stringify({
        model: VEO_MODEL,
        instances: [{ prompt: videoPrompt }],
        parameters: {
          aspectRatio: "9:16",
          durationSeconds: 5,
          personGeneration: mode === "jungle" ? "dont_allow" : "allow_adult"
        }
      })
    });

    if (!startRes.ok) {
      console.warn(`Scene video API skipped (${startRes.status}); falling back to image/SVG clip.`);
      return false;
    }

    let data = await startRes.json();

    // Poll long-running operation if endpoint returns an operation name
    if (data?.name && !data?.videoBase64 && !data?.videos && !data?.generateVideoResponse) {
      const baseOrigin = new URL(VIDEO_GEN_ENDPOINT).origin;
      const opUrl = `${baseOrigin}/v1beta/${String(data.name).replace(/^\/+/, "")}`;
      for (let poll = 0; poll < 12; poll++) {
        await new Promise(r => setTimeout(r, 5000));
        const pollRes = await fetch(opUrl, {
          headers: { "x-goog-api-key": GEMINI_KEY }
        });
        if (!pollRes.ok) break;
        data = await pollRes.json();
        if (data.done) break;
      }
    }

    const base64Mp4 =
      data?.videoBase64 ||
      data?.videos?.[0]?.bytesBase64Encoded ||
      data?.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.videoBytes ||
      data?.generateVideoResponse?.generatedSamples?.[0]?.video?.videoBytes;

    if (!base64Mp4) {
      console.warn("Scene video API returned no MP4 payload; falling back to image/SVG clip.");
      return false;
    }

    fs.writeFileSync(outMp4Path, Buffer.from(base64Mp4, "base64"));
    const ok = fs.existsSync(outMp4Path) && fs.statSync(outMp4Path).size > 10000;
    if (ok) console.log(`Generated real motion clip for ${scene.character_name}`);
    return ok;
  } catch (e) {
    console.warn("generateSceneVideoClip fallback:", e.message);
    return false;
  }
}

function buildVectorCartoonLayer(subject, mouthPhase) {
  const charPalette = {
    monkey: { bg: "#15803D", face: "#D97706", snout: "#FDE68A", ear: "#B45309", hat: "none" },
    lion: { bg: "#B45309", face: "#F59E0B", snout: "#FEF3C7", ear: "#92400E", hat: "crown" },
    elephant: { bg: "#1D4ED8", face: "#64748B", snout: "#94A3B8", ear: "#475569", hat: "none" },
    fox: { bg: "#9A3412", face: "#EA580C", snout: "#FFF7ED", ear: "#7C2D12", hat: "bow" },
    cat: { bg: "#047857", face: "#F97316", snout: "#FFEDD5", ear: "#C2410C", hat: "glasses" },
    dog: { bg: "#0369A1", face: "#D97706", snout: "#FEF3C7", ear: "#92400E", hat: "bandana" },
    parrot: { bg: "#065F46", face: "#16A34A", snout: "#FACC15", ear: "#15803D", hat: "turban" },
    rabbit: { bg: "#6D28D9", face: "#F8FAFC", snout: "#FCE7F3", ear: "#E2E8F0", hat: "none" },
    happy: { bg: "#B45309", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706", hat: "helmet" },
    shocked: { bg: "#1E40AF", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706", hat: "helmet" },
    laugh: { bg: "#065F46", face: "#FBBF24", snout: "#FEF3C7", ear: "#D97706", hat: "helmet" },
    female: { bg: "#831843", face: "#FDE68A", snout: "#FEF3C7", ear: "#F59E0B", hat: "glasses" }
  };
  const c = charPalette[subject] || charPalette.monkey;

  const mouths = [
    `<path d="M 485 955 Q 540 985 595 955" fill="none" stroke="#090D16" stroke-width="8" stroke-linecap="round" />`,
    `<ellipse cx="540" cy="968" rx="34" ry="22" fill="#991B1B" stroke="#090D16" stroke-width="7" />
     <ellipse cx="540" cy="978" rx="20" ry="9" fill="#F87171" />`,
    `<path d="M 485 950 Q 540 1018 595 950 Z" fill="#991B1B" stroke="#090D16" stroke-width="7" />
     <path d="M 505 985 Q 540 1005 575 985 Z" fill="#F87171" />`
  ];
  const mouthSvg = mouths[mouthPhase % 3];

  const earsSvg =
    subject === "elephant"
      ? `<ellipse cx="325" cy="870" rx="115" ry="155" fill="${c.ear}" stroke="#090D16" stroke-width="9" />
         <ellipse cx="755" cy="870" rx="115" ry="155" fill="${c.ear}" stroke="#090D16" stroke-width="9" />`
      : subject === "fox"
        ? `<polygon points="395,785 435,610 515,745" fill="${c.ear}" stroke="#090D16" stroke-width="8" />
           <polygon points="685,785 645,610 565,745" fill="${c.ear}" stroke="#090D16" stroke-width="8" />`
        : `<circle cx="395" cy="805" r="68" fill="${c.ear}" stroke="#090D16" stroke-width="8" />
           <circle cx="685" cy="805" r="68" fill="${c.ear}" stroke="#090D16" stroke-width="8" />`;

  const maneOrTrunkSvg =
    subject === "lion"
      ? `<circle cx="540" cy="885" r="225" fill="#92400E" stroke="#090D16" stroke-width="10" />`
      : subject === "elephant"
        ? `<path d="M 510 925 Q 540 1135 635 1105 Q 665 1095 655 1065 Q 585 1085 570 925 Z" fill="${c.snout}" stroke="#090D16" stroke-width="8" />`
        : "";

  const accessorySvg =
    c.hat === "crown"
      ? `<polygon points="475,725 495,675 540,705 585,675 605,725" fill="#FACC15" stroke="#090D16" stroke-width="6" />`
      : c.hat === "helmet"
        ? `<path d="M 385 815 Q 540 665 695 815 Z" fill="#FACC15" stroke="#090D16" stroke-width="7" />
           <rect x="370" y="808" width="340" height="22" rx="11" fill="#EAB308" stroke="#090D16" stroke-width="6" />`
        : c.hat === "glasses"
          ? `<circle cx="482" cy="838" r="42" fill="none" stroke="#090D16" stroke-width="8" />
             <circle cx="598" cy="838" r="42" fill="none" stroke="#090D16" stroke-width="8" />
             <line x1="524" y1="838" x2="556" y2="838" stroke="#090D16" stroke-width="8" />`
          : "";

  return `
    <g clip-path="url(#faceClip)">
      <rect x="160" y="585" width="760" height="580" fill="${c.bg}" />
      ${maneOrTrunkSvg}
      ${earsSvg}
      <circle cx="540" cy="885" r="165" fill="${c.face}" stroke="#090D16" stroke-width="10" />
      <ellipse cx="540" cy="948" rx="98" ry="74" fill="${c.snout}" stroke="#090D16" stroke-width="6" />
      <circle cx="482" cy="838" r="32" fill="#FFFFFF" stroke="#090D16" stroke-width="6" />
      <circle cx="598" cy="838" r="32" fill="#FFFFFF" stroke="#090D16" stroke-width="6" />
      <circle cx="488" cy="838" r="15" fill="#090D16" />
      <circle cx="604" cy="838" r="15" fill="#090D16" />
      <circle cx="493" cy="832" r="5" fill="#FFFFFF" />
      <circle cx="609" cy="832" r="5" fill="#FFFFFF" />
      <path d="M 448 796 Q 482 778 512 798" fill="none" stroke="#090D16" stroke-width="8" stroke-linecap="round" />
      <path d="M 568 798 Q 598 778 632 796" fill="none" stroke="#090D16" stroke-width="8" stroke-linecap="round" />
      <ellipse cx="540" cy="908" rx="24" ry="16" fill="#090D16" />
      ${mouthSvg}
      ${accessorySvg}
    </g>
  `;
}

function validateAndNormalizeScript(parsed, mode, episodeNum) {
  if (!parsed || typeof parsed !== "object") {
    throw new Error("Script is not a valid JSON object.");
  }
  const scenes = Array.isArray(parsed.scenes) ? parsed.scenes.slice(0, 4) : [];
  if (scenes.length < 4) {
    throw new Error(`Expected 4 scenes, got ${scenes.length}.`);
  }

  const normalizedScenes = scenes.map((scene, idx) => {
    const characterName = String(scene.character_name || "").trim();
    const dialogue = String(scene.dialogue || "").trim();
    const voiceTts = String(scene.voice_tts || "").trim();

    if (!characterName || !dialogue || !voiceTts) {
      throw new Error(`Scene ${idx + 1} missing required fields.`);
    }

    const dialogueWords = dialogue.split(/\s+/).filter(Boolean);
    const ttsWords = voiceTts.split(/\s+/).filter(Boolean);
    if (dialogueWords.length > 11 || ttsWords.length > 11) {
      throw new Error(
        `Scene ${idx + 1} exceeded 11 words (dialogue=${dialogueWords.length}, tts=${ttsWords.length}).`
      );
    }

    return {
      ...scene,
      character_name: characterName,
      dialogue,
      voice_tts: voiceTts,
      headline: String(scene.headline || `Punch #${idx + 1}`).trim(),
      visual_prompt: String(scene.visual_prompt || scene.headline || characterName).trim()
    };
  });

  return {
    title: String(parsed.title || `EPISODE #${episodeNum}`).trim(),
    scenes: normalizedScenes,
    caption: String(parsed.caption || `${mode.toUpperCase()} Episode #${episodeNum} 😂`).trim()
  };
}

async function generateScriptWithGemini(mode, episodeNum) {
  const model = "gemini-2.5-flash";

  const petTopics = [
    "Fridge se malai gayab ho gayi hai aur sab ek doosre par ilzaam laga rahe hain",
    "Aaj sab pets ke nahane ka din hai aur sab bhaag rahe hain",
    "Malik ghar par nahi hai aur sab AC full karke party kar rahe hain",
    "Raat ko ghar mein chuha ghus aaya hai aur sab darr ke maare ek doosre ko aage bhej rahe hain",
    "Ghar mein naya mehman aaya hai aur uske mehenge joote chori ho gaye",
    "Malik ne sabko diet par daal diya hai aur sirf ubli sabzi di hai",
    "Pados wali Billi ke saamne Sheru Doggy aur Mithu Paaji apni body dikha rahe hain",
    "Ghar ka Wi-Fi band ho gaya hai aur sab ek doosre ko dosh de rahe hain",
    "Sunday ko biryani bani hai aur sab apna hissa bachane ke liye natak kar rahe hain",
    "Malik ne naya mehenga sofa kharida hai aur us par panje ke nishan pad gaye hain"
  ];
  const todayPetTopic = petTopics[(episodeNum * 3 + Math.floor(Math.random() * 4)) % petTopics.length];

  const jungleTopics = [
    "Chintu Bandar ka chhota kela vs Raja Sher Singh ki lambi poonchh par cheeky double-meaning banter",
    "Gajju Hathi ki lambi soond aur garmi mein nahane par Laila Lomdi aur Chintu Bandar ka naughty mazak",
    "Raat ko gufa mein kaun jayega aur kiska stamina 2 minute ka hai — Raja Sher Singh aur Laila Lomdi ki nok-jhok",
    "Jungle gym mein Gajju Hathi aur Chintu Bandar 'size aur stamina' par double-meaning baat kar rahe hain",
    "Barish mein bheegne ke baad Laila Lomdi aur Raja Sher Singh ke beech cheeky double-meaning flirt comedy",
    "Jungle ke hakim ke paas Chintu Bandar aur Raja Sher Singh apni 'raat ki kamzori' ka ilaaj karwane gaye hain",
    "Laila Lomdi ke swayamvar mein Raja Sher Singh aur Gajju Hathi apni 'taqat aur lambai' ke daave thok rahe hain",
    "Sardiyon ki raat mein gufa ke andar garmi badhane par Chintu Bandar aur Laila Lomdi ka naughty mazak",
    "Jungle beauty contest mein Laila Lomdi ke husn par Raja Sher Singh aur Gajju Hathi fisal rahe hain",
    "Chintu Bandar ne jungle mein 'desi shilajit' bechne ki dukaan kholi hai aur pehla grahak Raja Sher Singh hai"
  ];
  const todayJungleTopic = jungleTopics[(episodeNum * 3 + Math.floor(Math.random() * 4)) % jungleTopics.length];

  const siteTopics = [
    "Salary aate hi Raju Helper ameer ban jata hai aur 20 din baad Kallu Electrician se udhaar maangta hai",
    "Dubai ki 48 degree garmi mein AC kharab hone par Raju Helper aur Foreman Saab ki nok-jhok",
    "Walk-in interview mein Pinky Madam ke saamne Kallu Electrician ke ajeebo-gareeb bahane",
    "Overtime ke laalach mein Raju Helper aur Kallu Electrician ka site par hilarious jugad",
    "Karak chai aur 1 dirham ke samosa par Raju Helper aur Kallu Electrician ki karodpati wali baatein",
    "Ghar se biwi ka phone aate hi Foreman Saab aur Raju Helper ki hawa tight ho jati hai",
    "Weekend par Deira aur Bur Dubai ghumne ke chakkar mein Raju Helper ki jeb khali ho gayi",
    "Site inspection par client aane wala hai aur Raju Helper ne ulta helmet pehna hua hai"
  ];
  const todaySiteTopic = siteTopics[(episodeNum * 3 + Math.floor(Math.random() * 4)) % siteTopics.length];

  let basePrompt = "";

  if (mode === "jungle") {
    basePrompt = `You are a master Bollywood & Kapil Sharma Show comedy writer creating "JUNGLE MASALA CLUB" Episode #${episodeNum} for viral Facebook Reels.

CHARACTERS (Use ONLY these 4):
1. "Chintu Bandar" (Monkey - cheeky instigator, pet_type: "monkey")
2. "Raja Sher Singh" (Lion - overconfident king, pet_type: "lion")
3. "Gajju Hathi" (Elephant - flexing size/trunk, pet_type: "elephant")
4. "Laila Lomdi" (Fox - savage roast finale, pet_type: "fox")

EPISODE #${episodeNum} PLOT: "${todayJungleTopic}"

STRICT RULES:
- 100% DIRECT FIRST-PERSON DIALOGUE (NO narrator). Characters address each other by name.
- "voice_tts" (Devanagari Hindi) and "dialogue" (Hinglish) MUST match meaning and be AT MOST 11 WORDS each.
- Return ONLY valid raw JSON with keys: title, scenes (4 items), caption.`;
  } else if (mode === "cartoon") {
    basePrompt = `You are a master regional Indian comedy writer creating "MOHALLA PET SOCIETY" Episode #${episodeNum} for viral Facebook Reels.

CHARACTERS (Use ONLY these 4):
1. "Pushpa Billi" (BHOJPURI, language: "bhojpuri", pet_type: "cat")
2. "Sheru Doggy" (HARYANVI, language: "haryanvi", pet_type: "dog")
3. "Mithu Paaji" (PUNJABI, language: "punjabi", pet_type: "parrot")
4. "Chintu Babu" (BENGALI, language: "bengali", pet_type: "rabbit")

EPISODE #${episodeNum} PLOT: "${todayPetTopic}"

STRICT RULES:
- 100% DIRECT FIRST-PERSON DIALOGUE (NO narrator). Characters call each other by name.
- "voice_tts" (native script) and "dialogue" (Roman script) MUST match meaning and be AT MOST 11 WORDS each.
- Return ONLY valid raw JSON with keys: title, scenes (4 items), caption.`;
  } else {
    basePrompt = `You are a master comedy writer creating "DUBAI SITE GANG" Episode #${episodeNum} for viral Facebook Reels about expat workers in Dubai/UAE.

CHARACTERS (Use ONLY these 4):
1. "Raju Helper" (role: "helper", pet_type: "happy")
2. "Kallu Electrician" (role: "worker", pet_type: "shocked")
3. "Pinky Madam" (role: "female", pet_type: "female")
4. "Foreman Saab" (role: "foreman", pet_type: "laugh")

EPISODE #${episodeNum} PLOT: "${todaySiteTopic}"

STRICT RULES:
- 100% DIRECT FIRST-PERSON DIALOGUE (NO narrator). Characters address each other by name.
- "voice_tts" (Devanagari Hindi) and "dialogue" (Hinglish) MUST match meaning and be AT MOST 11 WORDS each.
- Return ONLY valid raw JSON with keys: title, scenes (4 items), caption.`;
  }

  let lastErr = null;
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const retryNote = lastErr
      ? `\nPREVIOUS ATTEMPT FAILED VALIDATION: ${lastErr}. Fix it strictly: output ONLY valid JSON, 4 scenes, and <= 11 words per scene.`
      : "";

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: basePrompt + retryNote }] }],
          generationConfig: {
            temperature: attempt === 1 ? 0.95 : 0.7,
            topP: 0.95,
            responseMimeType: "application/json"
          }
        })
      }
    );

    const data = await res.json();
    if (!res.ok) {
      lastErr = data.error?.message || `HTTP ${res.status}`;
      continue;
    }

    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      lastErr = "No JSON object found in model output.";
      continue;
    }

    try {
      const parsed = JSON.parse(match[0]);
      const validated = validateAndNormalizeScript(parsed, mode, episodeNum);
      console.log(`Generated & validated sitcom script using: ${model} (attempt ${attempt})`);
      return validated;
    } catch (validationErr) {
      lastErr = validationErr.message;
      console.warn(`Validation failed on ${model} attempt ${attempt}: ${lastErr}`);
    }
  }

  throw new Error("Gemini script generation & validation failed: " + lastErr);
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
  visualAsset,
  episodeNum,
  viralTags,
  framePhase,
  activeWordIndex,
  progressRatio,
  outPngPath
}) {
  const isJungle = mode === "jungle";
  const isCartoon = mode === "cartoon";

  const bg1 = isJungle ? "#581C87" : isCartoon ? "#065F46" : "#451A03";
  const bg2 = isJungle ? "#090D16" : isCartoon ? "#090D16" : "#0C0A09";
  const accent = isJungle ? "#F472B6" : isCartoon ? "#34D399" : "#FACC15";

  const dialogueWords = String(scene.dialogue || "").trim().split(/\s+/).filter(Boolean);
  const safeDialogueWords = dialogueWords.length ? dialogueWords : ["..."];
  const wrappedWordLines = wrapWordsIntoLines(safeDialogueWords, 26);

  if (REAL_VIDEO_MODE) {
    const subLines = wrapWordsIntoLines(safeDialogueWords, 28).slice(0, 2);
    const subSvg = subLines
      .map(
        (lineWords, idx) =>
          `<text x="540" y="${1695 + idx * 54}" text-anchor="middle" fill="#FFFFFF" stroke="#090D16" stroke-width="9" paint-order="stroke" font-size="40" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(lineWords.join(" "))}</text>`
      )
      .join("\n");

    const zoomBoost = 1.0 + progressRatio * 0.05;
    const bgLayer =
      visualAsset && !visualAsset.isVector && visualAsset.uri
        ? `<g transform="translate(540, 960) scale(${zoomBoost.toFixed(3)}) translate(-540, -960)">
             <image href="${visualAsset.uri}" x="0" y="0" width="1080" height="1920" preserveAspectRatio="xMidYMid slice" />
           </g>`
        : `<g transform="translate(540, 960) scale(${zoomBoost.toFixed(3)}) translate(-540, -960)">
             <rect width="1080" height="1920" fill="${bg1}" />
             ${buildVectorCartoonLayer(visualAsset?.subject || "monkey", framePhase)}
           </g>`;

    const svg = `
      <svg width="1080" height="1920" viewBox="0 0 1080 1920" xmlns="http://www.w3.org/2000/svg">
        ${bgLayer}
        <rect x="0" y="1615" width="1080" height="305" fill="#090D16" opacity="0.55" />
        ${subSvg}
      </svg>
    `;
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: 1080 },
      font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" }
    });
    fs.writeFileSync(outPngPath, resvg.render().asPng());
    return;
  }

  const headlineLines = wrapWordsIntoLines(String(scene.headline || "").trim().split(/\s+/).filter(Boolean), 22).slice(0, 2);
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

  const zoomBoost = 1.0 + progressRatio * 0.06;
  const phaseTransforms = [
    { scale: zoomBoost, tilt: 0, dy: 0 },
    { scale: zoomBoost + 0.035, tilt: -1.5, dy: -6 },
    { scale: zoomBoost + 0.02, tilt: 1.5, dy: -3 }
  ];
  const tf = phaseTransforms[framePhase % 3];

  const characterVisualSvg =
    visualAsset && !visualAsset.isVector && visualAsset.uri
      ? `<g transform="translate(540, 875) scale(${tf.scale.toFixed(3)}) rotate(${tf.tilt}) translate(-540, ${-875 + tf.dy})">
           <image href="${visualAsset.uri}" x="150" y="575" width="780" height="600" preserveAspectRatio="xMidYMid slice" clip-path="url(#faceClip)" />
         </g>`
      : `<g transform="translate(540, 875) scale(${tf.scale.toFixed(3)}) rotate(${tf.tilt}) translate(-540, ${-875 + tf.dy})">
           ${buildVectorCartoonLayer(visualAsset?.subject || "monkey", framePhase)}
         </g>`;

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
  const overallProgress = Math.min(1, Math.max(0.05, (index + progressRatio) / total));
  const progressWidth = Math.round(952 * overallProgress);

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

      <rect x="64" y="88" width="952" height="52" rx="26" fill="#090D16" stroke="${accent}" stroke-width="2.5" opacity="0.92" />
      <text x="540" y="121" text-anchor="middle" fill="${accent}" font-size="22" font-weight="800" font-family="DejaVu Sans, sans-serif">${escapeXml(viralTags.videoBannerTags)}</text>

      <rect x="64" y="160" width="952" height="82" rx="22" fill="${accent}" stroke="#090D16" stroke-width="5" />
      <text x="540" y="213" text-anchor="middle" fill="#090D16" font-size="31" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(storyTitle.toUpperCase())}</text>

      <rect x="64" y="256" width="952" height="12" rx="6" fill="#1F2937" />
      <rect x="64" y="256" width="${progressWidth}" height="12" rx="6" fill="${accent}" />

      <rect x="210" y="325" width="660" height="56" rx="28" fill="#090D16" stroke="${accent}" stroke-width="3.5" />
      <text x="540" y="362" text-anchor="middle" fill="${accent}" font-size="24" font-weight="900" font-family="DejaVu Sans, sans-serif">${escapeXml(charBadgeLabel)}</text>

      ${headlineSvg}

      <rect x="152" y="577" width="776" height="596" rx="50" fill="none" stroke="${accent}" stroke-width="9" />
      ${characterVisualSvg}
      <rect x="435" y="1110" width="210" height="52" rx="26" fill="#090D16" opacity="0.88" stroke="${accent}" stroke-width="2" />
      ${equalizerSvg}

      <rect x="84" y="1240" width="912" height="${bubbleHeight}" rx="36" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="495,1240 540,1185 585,1240" fill="#FFFFFF" stroke="#090D16" stroke-width="5" />
      <polygon points="490,1244 540,1191 590,1244" fill="#FFFFFF" />
      ${dialogueSvg}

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

function buildComedyPunchSfx(outWavPath, isFinale) {
  const expr = isFinale
    ? "if(lt(t,0.14), 0.55*sin(2*PI*160*t)*exp(-18*t), " +
      "if(lt(t,0.28), 0.60*sin(2*PI*195*(t-0.14))*exp(-18*(t-0.14)), " +
      "0.30*(random(0)*2-1)*exp(-5*(t-0.28)) + 0.25*sin(2*PI*420*t)*abs(sin(2*PI*7*t))*exp(-2.2*(t-0.28))))"
    : "if(lt(t,0.15), 0.55*sin(2*PI*165*t)*exp(-18*t), " +
      "if(lt(t,0.30), 0.60*sin(2*PI*200*(t-0.15))*exp(-18*(t-0.15)), " +
      "0.32*(random(0)*2-1)*exp(-7*(t-0.30))))";
  const dur = isFinale ? "1.10" : "0.65";
  execFileSync(
    "ffmpeg",
    ["-y", "-f", "lavfi", "-i", `aevalsrc='${expr}|${expr}':s=44100:d=${dur}`, outWavPath],
    { stdio: "pipe" }
  );
}

async function postAutoFirstComment(objectId, commentMessage) {
  if (!objectId || !commentMessage) return;
  try {
    const res = await fetch(`https://graph.facebook.com/v21.0/${objectId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: commentMessage,
        access_token: FB_PAGE_ACCESS_TOKEN
      })
    });
    const data = await res.json();
    if (res.ok && data.id) {
      console.log("Auto first engagement comment posted! Comment ID:", data.id);
    }
  } catch (err) {
    console.warn("First comment skipped:", err.message);
  }
}

async function publishReelToPage(videoBuffer, description, firstComment) {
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
    await postAutoFirstComment(startData.video_id, firstComment);
  } else {
    throw new Error("Reel publish failed: " + JSON.stringify(finishData));
  }
}

async function publishFeedPostToPage(videoBuffer, title, description, firstComment) {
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
      await postAutoFirstComment(data.id, firstComment);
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
  console.log(`Running Pro Cartoon Studio in mode: ${mode} | Episode #${episodeNum} | REAL_VIDEO_MODE=${REAL_VIDEO_MODE}`);

  const hasEdgeTts = ensureRealVoiceEngine();
  console.log("Neural Real Voice active:", hasEdgeTts);

  const story = await generateScriptWithGemini(mode, episodeNum);
  const maxScenes = 4;
  const scenes = Array.isArray(story.scenes) ? story.scenes.slice(0, maxScenes) : [];
  if (scenes.length === 0) throw new Error("No scenes returned from Gemini.");

  const tempDir = fs.mkdtempSync("/tmp/ews-ent-");
  const outputVideo = path.join(tempDir, "reel.mp4");
  const regularSfxPath = path.join(tempDir, "punch_regular.wav");
  const finaleSfxPath = path.join(tempDir, "punch_finale.wav");
  buildComedyPunchSfx(regularSfxPath, false);
  buildComedyPunchSfx(finaleSfxPath, true);

  try {
    const clipPaths = [];
    let firstScenePngPath = "";

    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const isFinale = i === scenes.length - 1;
      const voicePath = path.join(tempDir, `voice_${i}.mp3`);
      const clipPath = path.join(tempDir, `clip_${i}.mp4`);

      generateVoiceOver(scene, mode, voicePath, hasEdgeTts);

      const speechDur = getAudioDuration(voicePath);
      const holdDur = isFinale ? 0.95 : 0.55;
      const totalClipDur = speechDur + holdDur;
      const delayMs = Math.round(speechDur * 1000);
      const activeSfxPath = isFinale ? finaleSfxPath : regularSfxPath;

      const rawVideoClipPath = path.join(tempDir, `raw_video_${i}.mp4`);
      const gotRealClip = await generateSceneVideoClip(scene, mode, rawVideoClipPath);

      if (gotRealClip) {
        execFileSync(
          "ffmpeg",
          [
            "-y",
            "-stream_loop",
            "-1",
            "-i",
            rawVideoClipPath,
            "-i",
            voicePath,
            "-i",
            activeSfxPath,
            "-filter_complex",
            `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30,format=yuv420p[v];[1:a]apad=pad_dur=${holdDur.toFixed(2)},volume=1.75[vo];[2:a]adelay=${delayMs}|${delayMs},volume=0.85[sfx];[vo][sfx]amix=inputs=2:duration=first[aout]`,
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

        if (i === 0) {
          const coverPng = path.join(tempDir, "story_cover.png");
          execFileSync(
            "ffmpeg",
            ["-y", "-i", rawVideoClipPath, "-frames:v", "1", coverPng],
            { stdio: "pipe" }
          );
          firstScenePngPath = coverPng;
        }
      } else {
        const defaultSubject = mode === "jungle" ? "monkey" : mode === "cartoon" ? "cat" : "happy";
        const visualAsset = await generateVisualBase64(
          scene.visual_prompt || scene.headline,
          scene.pet_type || defaultSubject,
          mode
        );

        const dialogueWords = String(scene.dialogue || "").trim().split(/\s+/).filter(Boolean);
        const wordCount = Math.max(1, dialogueWords.length);
        const totalSteps = Math.max(wordCount * 2, Math.ceil(speechDur / 0.18));
        const stepDur = speechDur / totalSteps;

        const animLines = [];

        for (let step = 0; step < totalSteps; step++) {
          const framePng = path.join(tempDir, `scene_${i}_f_${step}.png`);
          if (i === 0 && step === Math.floor(totalSteps / 2)) {
            firstScenePngPath = framePng;
          }

          const progressRatio = step / totalSteps;
          const activeWordIndex = Math.min(
            wordCount - 1,
            Math.floor(progressRatio * wordCount)
          );

          buildAnimatedFramePng({
            scene,
            index: i,
            total: scenes.length,
            storyTitle: story.title || `EPISODE #${episodeNum}`,
            mode,
            visualAsset,
            episodeNum,
            viralTags,
            framePhase: step % 3,
            activeWordIndex,
            progressRatio,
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
          visualAsset,
          episodeNum,
          viralTags,
          framePhase: isFinale ? 2 : 0,
          activeWordIndex: wordCount - 1,
          progressRatio: 1.0,
          outPngPath: holdPng
        });

        animLines.push(`file '${holdPng}'`);
        animLines.push(`duration ${holdDur.toFixed(2)}`);
        animLines.push(`file '${holdPng}'`);

        const animListPath = path.join(tempDir, `anim_${i}.txt`);
        fs.writeFileSync(animListPath, animLines.join("\n"));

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
            activeSfxPath,
            "-filter_complex",
            `[0:v]fps=30,format=yuv420p[v];[1:a]apad=pad_dur=${holdDur.toFixed(2)},volume=1.75[vo];[2:a]adelay=${delayMs}|${delayMs},volume=0.85[sfx];[vo][sfx]amix=inputs=2:duration=first[aout]`,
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
      }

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

    await publishReelToPage(videoBuffer, fullHashtagCaption, viralTags.firstComment);
    await publishFeedPostToPage(videoBuffer, feedPostTitle, fullHashtagCaption, viralTags.firstComment);
    await publishStoryStatusToPage(videoBuffer, firstScenePngPath);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

createAndPublishEntertainmentReel();
