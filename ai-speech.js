let trinurSpeechQueue = [];
let trinurActiveUtterance = null;
let trinurSessionId = 0;
let trinurVoicesCache = [];

if ("speechSynthesis" in window) {
  const syncVoices = () => {
    trinurVoicesCache = window.speechSynthesis.getVoices() || [];
  };
  syncVoices();
  window.speechSynthesis.onvoiceschanged = syncVoices;
}

function bersihkanTeksUntukSuara(teks) {
  return String(teks || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`+/g, " ")
    .replace(/[*#_~>]+/g, " ")
    .replace(/https?:\/\/\S+/g, "tautan")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\s*[-•–—]{2,}\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pecahKalimatSuara(teks, maxLen = 220) {
  const bersih = bersihkanTeksUntukSuara(teks);
  if (!bersih) return [];

  const parts = bersih.match(/[^.!?;\n]+[.!?;\n]?/g) || [bersih];
  const chunks = [];

  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if (p.length <= maxLen) {
      chunks.push(p);
    } else {
      const words = p.split(" ");
      let cur = "";
      for (const w of words) {
        const nextStr = cur ? cur + " " + w : w;
        if (nextStr.length > maxLen) {
          if (cur) chunks.push(cur.trim());
          cur = w;
        } else {
          cur = nextStr;
        }
      }
      if (cur.trim()) chunks.push(cur.trim());
    }
  }
  return chunks;
}

function stopSuaraAI() {
  trinurSessionId++;
  trinurSpeechQueue = [];
  trinurActiveUtterance = null;
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function pilihSuaraIndonesia() {
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length) trinurVoicesCache = voices;
  const pool = trinurVoicesCache;
  return (
    pool.find(v => /^id[-_]?ID$/i.test(v.lang) && /google|natural|online|microsoft/i.test(v.name)) ||
    pool.find(v => /id[-_]?ID/i.test(v.lang)) ||
    null
  );
}

function bicaraAI(teks) {
  if (!("speechSynthesis" in window)) return;
  stopSuaraAI();

  const session = trinurSessionId;
  trinurSpeechQueue = pecahKalimatSuara(teks);
  if (!trinurSpeechQueue.length) return;

  const idVoice = pilihSuaraIndonesia();

  const playNext = () => {
    if (session !== trinurSessionId) return;
    if (!trinurSpeechQueue.length) {
      trinurActiveUtterance = null;
      return;
    }

    const kalimat = trinurSpeechQueue.shift();
    const utter = new SpeechSynthesisUtterance(kalimat);
    if (idVoice) utter.voice = idVoice;
    utter.lang = "id-ID";
    utter.rate = 1.0;
    utter.pitch = 1.0;

    let finished = false;
    const advance = () => {
      if (finished || session !== trinurSessionId) return;
      finished = true;
      setTimeout(playNext, 60);
    };

    utter.onend = advance;
    utter.onerror = (ev) => {
      if (ev && ev.error === "interrupted") return;
      advance();
    };

    trinurActiveUtterance = utter;
    window.speechSynthesis.speak(utter);
  };

  // Jeda singkat setelah cancel() agar chunk pertama tidak terpotong di Chromium
  setTimeout(() => {
    if (session === trinurSessionId) playNext();
  }, 120);
}

window.bicaraAI = bicaraAI;
window.stopSuaraAI = stopSuaraAI;
