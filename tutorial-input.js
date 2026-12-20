(function () {
  const DEFAULT_SCRIPT_URL =
    typeof SCRIPT_URL !== "undefined"
      ? SCRIPT_URL
      : "https://script.google.com/macros/s/AKfycbzf7ovcxHy3TOHfzQBxfEgcO_FhlOfwU4EP1gf-yT3uKaZQcuPkEgzXcexuwcK0V-4_/exec";

  const STORAGE_KEY = "trinur_tutorial_custom_v1";
  const DEFAULT_ADMIN_PIN = typeof ADMIN_PIN !== "undefined" ? String(ADMIN_PIN) : "445566";

  let lastAdminState = null;
  let lastListSignature = "";
  let observer = null;
  let debounceTimer = null;

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function loadLocalTutorials() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = JSON.parse(raw || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveLocalTutorials(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function parseSteps(rawSteps) {
    return String(rawSteps || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function isAdminActive() {
    if (typeof window.isAdminMode === "boolean") return window.isAdminMode;
    if (typeof window.adminLoggedIn === "boolean") return window.adminLoggedIn;
    if (typeof isAdmin === "boolean") return isAdmin;

    const adminBtn = document.querySelector("[data-admin-active='true'], .admin-active");
    if (adminBtn) return true;

    const badge = document.querySelector("#adminBadge, .admin-badge, [id*='admin']");
    if (badge && /MODE ADMIN AKTIF/i.test(badge.textContent || "")) return true;

    return false;
  }

  function renderTutorialCards(container, items, adminOk, onDelete) {
    if (!container) return;

    const sig = adminOk + "::" + JSON.stringify(items);
    if (sig === lastListSignature) return;
    lastListSignature = sig;

    if (!items.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const stepsHtml = (item.steps || [])
          .map((st) => `<li>${escapeHtml(st)}</li>`)
          .join("");
        const delBtn = adminOk
          ? `<button type="button" data-del-id="${escapeHtml(item.id)}" class="mt-3 text-xs px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white">Hapus</button>`
          : "";
        return `
          <div class="glass-card p-5 rounded-2xl space-y-2 border border-white/10">
            <div class="flex items-center justify-between gap-2">
              <div class="text-sky-300 font-bold text-base">${escapeHtml(item.icon \vert{}\vert{} "📘")} ${escapeHtml(item.judul)}</div>
              <span class="text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300">${escapeHtml(item.kategori || "Umum")}</span>
            </div>
            ${item.ringkasan ? `<p class="text-xs text-slate-400">${escapeHtml(item.ringkasan)}</p>` : ""}
            <ol class="list-decimal list-inside text-sm text-slate-200 space-y-1 leading-relaxed">${stepsHtml}</ol>
            <div class="flex items-center justify-between pt-1">
              <span class="text-[11px] text-slate-500">${escapeHtml(item.tanggal || "")}</span>
              ${delBtn}
            </div>
          </div>
        `;
      })
      .join("");

    if (adminOk && typeof onDelete === "function") {
      container.querySelectorAll("[data-del-id]").forEach((btn) => {
        btn.addEventListener("click", () => onDelete(btn.getAttribute("data-del-id")));
      });
    }
  }

  async function syncTutorialToCloud(payload) {
    try {
      const res = await fetch(DEFAULT_SCRIPT_URL, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          action: "createTutorial",
          sheet: "Tutorial",
          data: payload
        })
      });
      const json = await res.json();
      return Boolean(json && json.status === "success");
    } catch (_) {
      return false;
    }
  }

  function findTutorialSection() {
    const headings = Array.from(document.querySelectorAll("h1, h2, h3, div"));
    const match = headings.find((el) => /Tutorial\s*&\s*Panduan/i.test(el.textContent || ""));
    if (!match) return null;
    return match.closest("section") || match.parentElement;
  }

  function mountAdminOnlyInIndex(forceRender) {
    const section = findTutorialSection();
    if (!section) return;

    let host = document.getElementById("trinurAdminTutorialHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "trinurAdminTutorialHost";
      host.className = "mt-5 space-y-4";
      host.innerHTML = `
        <div id="tutorialAdminBox" class="hidden glass-card p-5 rounded-2xl border border-amber-400/30 space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="font-bold text-amber-300 text-sm">Input Tutorial Baru (Khusus Admin)</h3>
            <span class="text-[11px] text-slate-400">Sheet: Tutorial</span>
          </div>
          <form id="tutorialInputForm" class="space-y-3 text-sm">
            <input name="judul" required placeholder="Judul tutorial..." class="glass-input w-full rounded-xl px-3 py-2" />
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select name="kategori" class="glass-input w-full rounded-xl px-3 py-2">
                <option value="Perawatan">Perawatan</option>
                <option value="Troubleshooting">Troubleshooting</option>
                <option value="Garansi & Nota">Garansi & Nota</option>
              </select>
              <input name="icon" value="📘" class="glass-input w-full rounded-xl px-3 py-2" />
            </div>
            <input name="ring
