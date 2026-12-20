(function () {
  const DEFAULT_SCRIPT_URL =
    typeof SCRIPT_URL !== "undefined"
      ? SCRIPT_URL
      : "https://script.google.com/macros/s/AKfycbwq-dw0RC5LEtGvV3V7yLdOmLUHw-5XMLqmfbYioA6z932FnAZuBwtFVfThb_YpDPAY/exec";

  const STORAGE_KEY = "trinur_tutorial_custom_v1";
  const DEFAULT_ADMIN_PIN = typeof ADMIN_PIN !== "undefined" ? String(ADMIN_PIN) : "445566";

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

  function renderTutorialCards(container, items, isAdminView, onDelete) {
    if (!container) return;
    if (!items.length) {
      container.innerHTML =
        '<div class="glass-card p-5 rounded-2xl text-sm text-slate-400">Belum ada tutorial tambahan. Gunakan form di samping untuk menambahkan panduan baru.</div>';
      return;
    }

    container.innerHTML = items
      .map((item) => {
        const stepsHtml = (item.steps || [])
          .map((st) => `<li>${escapeHtml(st)}</li>`)
          .join("");
        const delBtn = isAdminView
          ? `<button type="button" data-del-id="${escapeHtml(item.id)}" class="mt-3 text-xs px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white">Hapus</button>`
          : "";
        return `
          <div class="glass-card p-5 rounded-2xl space-y-2 border border-white/10">
            <div class="flex items-center justify-between gap-2">
              <div class="text-sky-300 font-bold text-base">${escapeHtml(item.icon || "📘")} ${escapeHtml(item.judul)}</div>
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

    if (isAdminView && typeof onDelete === "function") {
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

  function mountTutorialInput(options) {
    const opts = Object.assign(
      {
        formId: "tutorialInputForm",
        listId: "tutorialCustomList",
        statusId: "tutorialInputStatus",
        requireAdminCheck: null
      },
      options || {}
    );

    const form = document.getElementById(opts.formId);
    const listEl = document.getElementById(opts.listId);
    const statusEl = document.getElementById(opts.statusId);
    if (!form || !listEl) return;

    function refreshList() {
      const items = loadLocalTutorials();
      const adminOk =
        typeof opts.requireAdminCheck === "function"
          ? Boolean(opts.requireAdminCheck())
          : true;

      renderTutorialCards(listEl, items, adminOk, (id) => {
        const next = loadLocalTutorials().filter((x) => x.id !== id);
        saveLocalTutorials(next);
        refreshList();
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (typeof opts.requireAdminCheck === "function" && !opts.requireAdminCheck()) {
        alert("Silakan aktifkan Mode Admin terlebih dahulu.");
        return;
      }

      const judul = (form.querySelector('[name="judul"]')?.value || "").trim();
      const kategori = (form.querySelector('[name="kategori"]')?.value || "Panduan").trim();
      const icon = (form.querySelector('[name="icon"]')?.value || "📘").trim();
      const ringkasan = (form.querySelector('[name="ringkasan"]')?.value || "").trim();
      const steps = parseSteps(form.querySelector('[name="langkah"]')?.value || "");

      if (!judul || !steps.length) {
        alert("Judul dan minimal 1 baris langkah tutorial wajib diisi.");
        return;
      }

      const entry = {
        id: "TUT-" + Date.now(),
        tanggal: new Date().toLocaleString("id-ID"),
        judul,
        kategori,
        icon,
        ringkasan,
        steps
      };

      const current = loadLocalTutorials();
      current.unshift(entry);
      saveLocalTutorials(current);

      const synced = await syncTutorialToCloud(entry);
      form.reset();
      if (statusEl) {
        statusEl.textContent = synced
          ? "Tersimpan ke browser & cloud."
          : "Tersimpan di browser (lokal). Tambahkan handler createTutorial di Kode.gs untuk sinkron sheet.";
      }
      refreshList();
    });

    refreshList();
    return { refresh: refreshList, pin: DEFAULT_ADMIN_PIN };
  }

  window.TrinurTutorialInput = {
    mount: mountTutorialInput,
    getAll: loadLocalTutorials
  };
})();
