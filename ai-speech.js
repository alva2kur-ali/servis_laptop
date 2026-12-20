let trinurSpeechQueue = [];
let trinurActiveUtterance = null;
let trinurKeepAliveTimer = null;

function bersihkanTeksUntukSuara(teks) {
  return String(teks || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[*#_`~>-]+/g, " ")
    .replace(/https?:\/\/\S+/g, "tautan")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function pecahKalimatSuara(teks, maxLen = 180) {
  const bersih = bersihkanTeksUntukSuara(teks);
  if (!bersih) return [];

  const parts = bersih.match(/[^.!?]+[.!?]?/g) || [bersih];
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
        if ((cur + " " + w).trim().length > maxLen) {
          if (cur) chunks.push(cur.trim());
          cur = w;
        } else {
          cur += " " + w;
        }
      }
      if (cur.trim()) chunks.push(cur.trim());
    }
  }
  return chunks;
}

function stopSuaraAI() {
  trinurSpeechQueue = [];
  trinurActiveUtterance = null;
  clearInterval(trinurKeepAliveTimer);
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function bicaraAI(teks) {
  if (!("speechSynthesis" in window)) return;
  stopSuaraAI();

  trinurSpeechQueue = pecahKalimatSuara(teks);
  if (!trinurSpeechQueue.length) return;

  const voices = window.speechSynthesis.getVoices();
  const idVoice = voices.find(v => /id[-_]?ID/i.test(v.lang)) || null;

  const playNext = () => {
    if (!trinurSpeechQueue.length) {
      clearInterval(trinurKeepAliveTimer);
      trinurActiveUtterance = null;
      return;
    }

    const kalimat = trinurSpeechQueue.shift();
    const utter = new SpeechSynthesisUtterance(kalimat);
    if (idVoice) utter.voice = idVoice;
    utter.lang = "id-ID";
    utter.rate = 1.0;

    utter.onend = () => playNext();
    utter.onerror = () => playNext();

    trinurActiveUtterance = utter;
    window.speechSynthesis.speak(utter);
  };

  // Menjaga sesi TTS tetap aktif di browser desktop
  trinurKeepAliveTimer = setInterval(() => {
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }
  }, 12000);

  playNext();
}
