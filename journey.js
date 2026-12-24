/* ==========================================================================
   Maya and Leo Learn Marathi — My Journey Engine (Wave 1 · v2.9.0)
   Self-contained module for:
   - Fresh v2 multi-profile localStorage (`maya_leo_marathi_journey_v2`)
   - ZERO inheritance from legacy `maya_leo_marathi_progress_v1`
   - Up to 3 local profiles + UTF-8 safe Backup/Restore (code & JSON file)
   - Storybook Passport (inline SVG watercolor stamps + L1→L2→L3 rings)
   - Script (Akshargat) seals & Days in the Treehouse leaf strip
   - Wave 1 Treehouse & Postcard live-tracked previews (Wave 2 art/TTS ready)
   - Completion-screen ink-stamp banner & unread terracotta dot
   ========================================================================== */

(function () {
  "use strict";

  const FALLBACK_STORAGE_KEY = "maya_leo_marathi_journey_v2";
  const MAX_PROFILES_FALLBACK = 3;

  const ctx = {
    data: null,
    lessonsRegistry: null,
    scriptData: null,
    appVer: "2.9.0",
    storageKey: FALLBACK_STORAGE_KEY,
    maxProfiles: MAX_PROFILES_FALLBACK,
    store: null,
    activeSubTab: "passport", // passport | treehouse | postcards
    onProfileChange: null,
    onJump: null,
    modalBound: false,
    pendingResetId: null,
    editingProfileId: null,
    backupMsg: "",
    backupMsgKind: "", // "" | "ok" | "err"
    initialized: false,
  };

  // ---------- Helpers ----------
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function localDateStr(dateObj) {
    const d = dateObj || new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function addDaysLocal(baseDateStr, delta) {
    const parts = String(baseDateStr).split("-").map(Number);
    const d = new Date(parts[0], (parts[1] || 1) - 1, parts[2] || 1);
    d.setDate(d.getDate() + delta);
    return localDateStr(d);
  }

  function formatShortDate(isoLocal) {
    if (!isoLocal) return "";
    const parts = String(isoLocal).split("-").map(Number);
    if (parts.length !== 3) return isoLocal;
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[(parts[1] || 1) - 1]} ${parts[2]}`;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const bin = atob(b64.replace(/\s+/g, ""));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function defaultPrefs() {
    return {
      storyLevel: "1",
      quizLevel: "1",
      showStoryText: true,
      highlightPrefs: { "1": true, "2": false, "3": false },
    };
  }

  function makeEmptyProfile(meta) {
    return {
      id: meta.id,
      name: String(meta.name || "Reader").trim().slice(0, 24) || "Reader",
      icon: meta.icon || "marigold",
      isTest: Boolean(meta.isTest),
      createdAt: localDateStr(),
      prefs: defaultPrefs(),
      seenWords: {},
      completedPages: {},
      completedModes: {},
      completedScripts: {},
      sayItCount: 0,
      activeDays: [],
      unlockedMilestones: {},
    };
  }

  function normalizeProfile(p) {
    const base = makeEmptyProfile(p || { id: "p1", name: "Reader 1", icon: "marigold" });
    if (!p || typeof p !== "object") return base;
    const rawPrefs = p.prefs && typeof p.prefs === "object" ? p.prefs : {};
    const hp = rawPrefs.highlightPrefs && typeof rawPrefs.highlightPrefs === "object" ? rawPrefs.highlightPrefs : {};
    return {
      ...p,
      id: String(p.id || base.id),
      name: String(p.name || base.name).trim().slice(0, 24) || base.name,
      icon: ["marigold", "leaf", "moon", "star"].includes(p.icon) ? p.icon : "marigold",
      isTest: Boolean(p.isTest),
      createdAt: p.createdAt || base.createdAt,
      prefs: {
        storyLevel: ["1", "2", "3"].includes(String(rawPrefs.storyLevel)) ? String(rawPrefs.storyLevel) : "1",
        quizLevel: ["1", "2", "3"].includes(String(rawPrefs.quizLevel)) ? String(rawPrefs.quizLevel) : "1",
        showStoryText: typeof rawPrefs.showStoryText === "boolean" ? rawPrefs.showStoryText : true,
        highlightPrefs: {
          "1": typeof hp["1"] === "boolean" ? hp["1"] : true,
          "2": typeof hp["2"] === "boolean" ? hp["2"] : false,
          "3": typeof hp["3"] === "boolean" ? hp["3"] : false,
        },
      },
      seenWords: p.seenWords && typeof p.seenWords === "object" ? p.seenWords : {},
      completedPages: p.completedPages && typeof p.completedPages === "object" ? p.completedPages : {},
      completedModes: p.completedModes && typeof p.completedModes === "object" ? p.completedModes : {},
      completedScripts: p.completedScripts && typeof p.completedScripts === "object" ? p.completedScripts : {},
      sayItCount: Number.isFinite(Number(p.sayItCount)) && Number(p.sayItCount) >= 0 ? Math.floor(Number(p.sayItCount)) : 0,
      activeDays: Array.isArray(p.activeDays)
        ? Array.from(new Set(p.activeDays.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x))))).sort()
        : [],
      unlockedMilestones: p.unlockedMilestones && typeof p.unlockedMilestones === "object" ? p.unlockedMilestones : {},
    };
  }

  function makeFreshStore() {
    const defs =
      ctx.data && Array.isArray(ctx.data.default_profiles) && ctx.data.default_profiles.length
        ? ctx.data.default_profiles
        : [
            { id: "p1", name: "Reader 1", icon: "marigold", isTest: false },
            { id: "p2", name: "Mom (Test)", icon: "leaf", isTest: true },
          ];
    const profiles = defs.slice(0, ctx.maxProfiles).map(makeEmptyProfile);
    return {
      schemaVersion: 2,
      activeProfileId: profiles[0].id,
      profiles,
    };
  }

  function loadStore() {
    // IMPORTANT: Never read legacy `maya_leo_marathi_progress_v1` — fresh start by design.
    try {
      const raw = localStorage.getItem(ctx.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.schemaVersion === 2 && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
          const profiles = parsed.profiles.slice(0, ctx.maxProfiles).map(normalizeProfile);
          const activeExists = profiles.some((p) => p.id === parsed.activeProfileId);
          return {
            schemaVersion: 2,
            activeProfileId: activeExists ? parsed.activeProfileId : profiles[0].id,
            profiles,
          };
        }
      }
    } catch (_) {
      /* ignore storage errors in restricted contexts */
    }
    const fresh = makeFreshStore();
    saveStoreObj(fresh);
    return fresh;
  }

  function saveStoreObj(storeObj) {
    try {
      localStorage.setItem(ctx.storageKey, JSON.stringify(storeObj));
    } catch (_) {
      /* ignore storage errors */
    }
  }

  function saveStore() {
    if (ctx.store) saveStoreObj(ctx.store);
  }

  function getActiveProfile() {
    if (!ctx.store) ctx.store = loadStore();
    const found = ctx.store.profiles.find((p) => p.id === ctx.store.activeProfileId);
    return found || ctx.store.profiles[0];
  }

  function touchActiveDay(profile) {
    const today = localDateStr();
    if (!profile.activeDays.includes(today)) {
      profile.activeDays.push(today);
      profile.activeDays.sort();
      return true;
    }
    return false;
  }

  // ---------- Domain Queries ----------
  function getAvailableBooks() {
    const lessons = (ctx.lessonsRegistry && ctx.lessonsRegistry.lessons) || [];
    return lessons.filter((l) => l.status === "available");
  }

  function getAvailableScripts() {
    const lessons = (ctx.scriptData && ctx.scriptData.lessons) || [];
    return lessons.filter((l) => l.status === "available");
  }

  function pickPairedScriptId(bookId) {
    const avail = getAvailableScripts();
    const exact = avail.find((s) => s.paired_book_id === bookId);
    if (exact) return exact.id;
    return avail.length ? avail[avail.length - 1].id : "script-01";
  }

  function getWordsExploredCount(profile) {
    const sw = profile.seenWords || {};
    let total = 0;
    Object.keys(sw).forEach((bookId) => {
      if (sw[bookId] && typeof sw[bookId] === "object") {
        total += Object.keys(sw[bookId]).length;
      }
    });
    return total;
  }

  function getMaxStoryLevel(profile, bookId) {
    const s = (profile.completedModes[bookId] && profile.completedModes[bookId].story) || {};
    if (s["3"]) return 3;
    if (s["2"]) return 2;
    if (s["1"]) return 1;
    return 0;
  }

  function isBookFinished(profile, bookId) {
    return getMaxStoryLevel(profile, bookId) >= 1;
  }

  function getFinishedBooksCount(profile) {
    return getAvailableBooks().filter((b) => isBookFinished(profile, b.id)).length;
  }

  function isScriptFinished(profile, scriptId) {
    const sc = profile.completedScripts[scriptId] || {};
    return Boolean(sc.build || sc.quiz);
  }

  function getFinishedScriptsCount(profile) {
    return getAvailableScripts().filter((s) => isScriptFinished(profile, s.id)).length;
  }

  function hasStoryLevelDone(profile, levelStr) {
    const lv = String(levelStr);
    return Object.values(profile.completedModes || {}).some((m) => m && m.story && Boolean(m.story[lv]));
  }

  function countStoryLevelBooks(profile, levelStr) {
    const lv = String(levelStr);
    return Object.values(profile.completedModes || {}).filter((m) => m && m.story && Boolean(m.story[lv])).length;
  }

  function getUnreadCount(profile) {
    const um = profile.unlockedMilestones || {};
    return Object.values(um).filter((x) => x && !x.opened).length;
  }

  function getDuckStage(profile) {
    const books = getFinishedBooksCount(profile);
    const words = getWordsExploredCount(profile);
    if (books >= 6 || words >= 100) return { stage: 4, label: "Relaxing with a marigold wreath" };
    if (books >= 3 || words >= 50) return { stage: 3, label: "Reading a tiny upside-down book" };
    if (books >= 1 || words >= 10) return { stage: 2, label: "Wearing a paper boat hat" };
    return { stage: 1, label: "Peeking out of a porch crate" };
  }

  function getBirdCount(profile) {
    const c = profile.sayItCount || 0;
    return [1, 5, 15, 30].filter((t) => c >= t).length;
  }

  function getMarigoldClusters(profile) {
    return Math.min(9, Math.floor(getWordsExploredCount(profile) / 20));
  }

  // ---------- Milestone Evaluation ----------
  function isTriggerMet(trigger, profile) {
    if (!trigger || typeof trigger !== "object") return false;
    switch (trigger.type) {
      case "words_count":
        return getWordsExploredCount(profile) >= (trigger.threshold || 1);
      case "books_finished":
        return getFinishedBooksCount(profile) >= (trigger.threshold || 1);
      case "say_it_count":
        return (profile.sayItCount || 0) >= (trigger.threshold || 1);
      case "scripts_finished":
        return getFinishedScriptsCount(profile) >= (trigger.threshold || 1);
      case "active_days":
        return (profile.activeDays || []).length >= (trigger.threshold || 1);
      case "story_level":
        return countStoryLevelBooks(profile, trigger.level) >= (trigger.threshold || 1);
      case "book_set": {
        const ids = Array.isArray(trigger.book_ids) ? trigger.book_ids : [];
        return ids.length > 0 && ids.every((bid) => isBookFinished(profile, bid));
      }
      case "all_available_books": {
        const avail = getAvailableBooks();
        return avail.length > 0 && avail.every((b) => isBookFinished(profile, b.id));
      }
      case "all_available_scripts": {
        const avail = getAvailableScripts();
        return avail.length > 0 && avail.every((s) => isScriptFinished(profile, s.id));
      }
      default:
        return false;
    }
  }

  function evaluateMilestones(profile) {
    const list = (ctx.data && ctx.data.milestones) || [];
    const newlyUnlocked = [];
    const today = localDateStr();
    profile.unlockedMilestones = profile.unlockedMilestones || {};
    list.forEach((m) => {
      if (profile.unlockedMilestones[m.id]) return;
      if (isTriggerMet(m.trigger, profile)) {
        profile.unlockedMilestones[m.id] = { unlockedAt: today, opened: false, announced: false };
        newlyUnlocked.push(m);
      }
    });
    return newlyUnlocked;
  }

  // ---------- Inline SVG Icons & Watercolor Stamps ----------
  function iconSvg(kind, size) {
    const s = size || 18;
    const attrs = `width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    if (kind === "marigold") {
      return `<svg ${attrs}><circle cx="12" cy="12" r="3.4" fill="#D99B32" stroke="#9A6414"/><path d="M12 3.5c1.8 1.4 1.8 3.6 0 5-1.8-1.4-1.8-3.6 0-5ZM12 15.5c1.8 1.4 1.8 3.6 0 5-1.8-1.4-1.8-3.6 0-5ZM3.5 12c1.4-1.8 3.6-1.8 5 0-1.4 1.8-3.6 1.8-5 0ZM15.5 12c1.4-1.8 3.6-1.8 5 0-1.4 1.8-3.6 1.8-5 0ZM5.9 5.9c2.2 0 3.6 1.4 3.6 3.6-2.2 0-3.6-1.4-3.6-3.6ZM14.5 14.5c2.2 0 3.6 1.4 3.6 3.6-2.2 0-3.6-1.4-3.6-3.6ZM18.1 5.9c0 2.2-1.4 3.6-3.6 3.6 0-2.2 1.4-3.6 3.6-3.6ZM9.5 14.5c0 2.2-1.4 3.6-3.6 3.6 0-2.2 1.4-3.6 3.6-3.6Z" fill="#E8B24A" fill-opacity="0.72" stroke="#B67B1D" stroke-width="1.2"/></svg>`;
    }
    if (kind === "leaf") {
      return `<svg ${attrs}><path d="M19.5 4.5C11 4.5 5 9.5 5 18c0 .5.1 1 .2 1.5C13.8 19.5 19.5 13.5 19.5 4.5Z" fill="#8CB39A" fill-opacity="0.6" stroke="#2F6347"/><path d="M4.5 19.5 13 11" stroke="#2F6347"/></svg>`;
    }
    if (kind === "moon") {
      return `<svg ${attrs}><path d="M19 14.8A7.5 7.5 0 0 1 9.2 5a7.5 7.5 0 1 0 9.8 9.8Z" fill="#E8C670" fill-opacity="0.65" stroke="#8C6220"/></svg>`;
    }
    return `<svg ${attrs}><path d="m12 3.2 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.6l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8L12 3.2Z" fill="#E6B84C" fill-opacity="0.65" stroke="#9A6414"/></svg>`;
  }

  function stampSvg(kind, status, levelTag) {
    // status: "off" | "on" | "l1" | "l2" | "l3"
    const active = status !== "off";
    const fill =
      status === "l3"
        ? "#F6DFB0"
        : status === "l2"
        ? "#DFEFE4"
        : status === "l1" || status === "on"
        ? kind === "quiz"
          ? "#FCECD8"
          : kind === "script"
          ? "#F5E4E3"
          : "#E6F1EA"
        : "none";
    const stroke =
      status === "l3"
        ? "#B47A18"
        : active
        ? kind === "quiz"
          ? "#A76A1A"
          : kind === "script"
          ? "#9E3436"
          : "#2F6347"
        : "#B9AA98";

    let glyph = "";
    if (kind === "words") {
      glyph = `<rect x="13" y="14" width="18" height="16" rx="3" fill="${active ? "#FFFDF8" : "none"}" stroke="${stroke}" stroke-width="1.6"/>
        <path d="M17 20h10M17 24h7" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round"/>`;
    } else if (kind === "story") {
      if (status === "l3") {
        glyph = `<path d="M12 29c4-1 8-6 10-12 2 6 6 11 10 12" fill="none" stroke="#2F6347" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="22" cy="18" r="4.6" fill="#E8B24A" stroke="#9A6414" stroke-width="1.5"/>
          <path d="M22 10.5v2M22 23.5v2M14.5 18h2M27.5 18h2" stroke="#9A6414" stroke-width="1.4" stroke-linecap="round"/>`;
      } else {
        glyph = `<path d="M13 28V16c4-.8 7-.4 9 1.6 2-2 5-2.4 9-1.6v12c-4-.8-7-.4-9 1.2-2-1.6-5-2-9-1.2Z" fill="${active ? "#FFFDF8" : "none"}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
          <path d="M22 17.6v11.6" stroke="${stroke}" stroke-width="1.4"/>`;
      }
    } else if (kind === "quiz") {
      glyph = `<path d="m22 12.2 2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9 2.9-6Z" fill="${active ? "#F5CF7E" : "none"}" stroke="${stroke}" stroke-width="1.5" stroke-linejoin="round"/>`;
    } else {
      // script
      glyph = `<path d="M14 29c2.5-6.5 7.5-12 16-15-1 7-6 12-13.5 13.5" fill="${active ? "#FCEEEE" : "none"}" stroke="${stroke}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M14 29l7-7" stroke="${stroke}" stroke-width="1.5" stroke-linecap="round"/>`;
    }

    const outerRing =
      status === "l2"
        ? `<circle cx="22" cy="22" r="20.4" fill="none" stroke="#2F6347" stroke-width="1.4" stroke-dasharray="3 2.5"/>`
        : status === "l3"
        ? `<circle cx="22" cy="22" r="20.5" fill="none" stroke="#C89232" stroke-width="2.1"/>
           <circle cx="22" cy="22" r="18.2" fill="none" stroke="#2F6347" stroke-width="1.1" stroke-dasharray="2.5 2.5"/>`
        : "";

    const tag = levelTag
      ? `<g><rect x="27" y="29" width="16" height="12" rx="6" fill="${status === "l3" ? "#B47A18" : "#2F6347"}"/><text x="35" y="38" text-anchor="middle" fill="#FEFBF3" font-size="7.6" font-weight="800" font-family="Nunito, sans-serif">${escapeHtml(levelTag)}</text></g>`
      : "";

    return `<svg class="jp-stamp-svg" width="44" height="44" viewBox="0 0 44 44" aria-hidden="true">
      ${outerRing}
      <circle cx="22" cy="22" r="16.5" fill="${fill}" stroke="${stroke}" stroke-width="${active ? "1.8" : "1.35"}" ${active ? "" : 'stroke-dasharray="3.2 2.8"'}/>
      ${glyph}
      ${tag}
    </svg>`;
  }

  // ---------- Profile Pill & Unread Dot ----------
  function renderProfilePill() {
    const btn = document.getElementById("btn-profile-pill");
    if (!btn) return;
    const p = getActiveProfile();
    btn.classList.toggle("is-test", Boolean(p.isTest));
    btn.innerHTML = `<span class="rp-icon">${iconSvg(p.icon, 15)}</span><span class="rp-name">${escapeHtml(p.name)}</span><span class="rp-caret" aria-hidden="true">&#9662;</span>`;
    btn.title = `Switch reader profile (${p.name})`;
  }

  function updateUnreadDot() {
    const dot = document.getElementById("journey-tab-dot");
    if (!dot) return;
    const count = getUnreadCount(getActiveProfile());
    dot.classList.toggle("hidden", count === 0);
  }

  // ---------- Sub-Screen Renderers ----------
  function renderPassportPane(profile) {
    const availBooks = getAvailableBooks();
    const availScripts = getAvailableScripts();
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};

    const bookRowsHtml = availBooks
      .map((book) => {
        const bm = profile.completedModes[book.id] || {};
        const wordsDone = Boolean(bm.words);
        const storyMax = getMaxStoryLevel(profile, book.id);
        const storyStatus = storyMax === 3 ? "l3" : storyMax === 2 ? "l2" : storyMax === 1 ? "l1" : "off";
        const quizObj = bm.quiz || {};
        const quizLevels = ["1", "2", "3"].filter((lv) => Boolean(quizObj[lv]));
        const quizDone = quizLevels.length > 0;
        const pairedScriptId = pickPairedScriptId(book.id);
        const scriptDone = isScriptFinished(profile, pairedScriptId);
        const seenCnt = Object.keys(profile.seenWords[book.id] || {}).length;
        const ks = keepsakes[book.id];

        return `
          <article class="jp-book-card">
            <div class="jp-book-head">
              <div class="jp-book-titles">
                <span class="jp-book-num">Book ${book.book_number}</span>
                <span class="jp-book-mr">${escapeHtml(book.title_mr)}</span>
                <span class="jp-book-en">${escapeHtml(book.title_en)}</span>
              </div>
              <span class="jp-book-meta">${seenCnt > 0 ? `${seenCnt}/${book.word_count} words` : ks ? escapeHtml(ks.keepsake_en) : ""}</span>
            </div>
            <div class="jp-stamp-row">
              <button type="button" class="jp-stamp-btn${wordsDone ? " is-done" : ""}" data-jump="vocab" data-book-id="${escapeHtml(book.id)}" aria-label="Book ${book.book_number} Words${wordsDone ? " completed" : " — start"}">
                ${stampSvg("words", wordsDone ? "on" : "off")}
                <span class="jp-stamp-lbl">Words</span>
              </button>
              <button type="button" class="jp-stamp-btn${storyMax > 0 ? " is-done" : ""}" data-jump="story" data-book-id="${escapeHtml(book.id)}" aria-label="Book ${book.book_number} Story${storyMax ? ` level ${storyMax}` : " — start"}">
                ${stampSvg("story", storyStatus, storyMax > 0 ? `L${storyMax}` : "")}
                <span class="jp-stamp-lbl">Story</span>
              </button>
              <button type="button" class="jp-stamp-btn${quizDone ? " is-done" : ""}" data-jump="quiz" data-book-id="${escapeHtml(book.id)}" aria-label="Book ${book.book_number} Quiz${quizDone ? ` levels ${quizLevels.join(",")}` : " — start"}">
                ${stampSvg("quiz", quizDone ? "on" : "off", quizDone ? `L${quizLevels[quizLevels.length - 1]}` : "")}
                <span class="jp-stamp-lbl">Quiz</span>
              </button>
              <button type="button" class="jp-stamp-btn${scriptDone ? " is-done" : ""}" data-jump="book-script" data-book-id="${escapeHtml(book.id)}" data-script-id="${escapeHtml(pairedScriptId)}" aria-label="Book ${book.book_number} Script${scriptDone ? " completed" : " — start"}">
                ${stampSvg("script", scriptDone ? "on" : "off")}
                <span class="jp-stamp-lbl">Script</span>
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    const scriptSealsHtml = availScripts
      .map((sl) => {
        const sc = profile.completedScripts[sl.id] || {};
        const done = Boolean(sc.build || sc.quiz);
        const letter = (sl.summary_letters && sl.summary_letters[0]) || String(sl.lesson_number);
        const subMark =
          sc.build && sc.quiz ? "Build + Quiz" : sc.build ? "Built" : sc.quiz ? "Quiz" : `Lesson ${sl.lesson_number}`;
        return `
          <button type="button" class="jp-script-seal${done ? " is-done" : ""}" data-jump="script" data-script-id="${escapeHtml(sl.id)}" aria-label="Script Lesson ${sl.lesson_number}: ${escapeHtml(sl.title_en)}${done ? " completed" : ""}">
            <span class="jp-seal-circle">${escapeHtml(letter)}</span>
            <span class="jp-seal-meta">${escapeHtml(subMark)}</span>
          </button>
        `;
      })
      .join("");

    // Last 14 calendar days (local time) — zero guilt, never resets
    const today = localDateStr();
    const activeSet = new Set(profile.activeDays || []);
    const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
    const daysHtml = [];
    for (let i = -13; i <= 0; i += 1) {
      const ds = addDaysLocal(today, i);
      const parts = ds.split("-").map(Number);
      const dow = new Date(parts[0], parts[1] - 1, parts[2]).getDay();
      const on = activeSet.has(ds);
      const isToday = i === 0;
      daysHtml.push(`
        <div class="jp-day-cell${on ? " is-active" : ""}${isToday ? " is-today" : ""}" title="${escapeHtml(formatShortDate(ds))}${on ? " · Visited" : ""}">
          <span class="jp-day-leaf">${on ? iconSvg("leaf", 16) : '<span class="jp-day-dot"></span>'}</span>
          <span class="jp-day-lbl">${dayLetters[dow]}</span>
        </div>
      `);
    }

    const totalDays = (profile.activeDays || []).length;
    return `
      <div class="jp-legend-row">
        <span class="jp-legend-item">${stampSvg("story", "l1", "L1")}<span>L1 Ink</span></span>
        <span class="jp-legend-item">${stampSvg("story", "l2", "L2")}<span>L2 Leaf Ring</span></span>
        <span class="jp-legend-item">${stampSvg("story", "l3", "L3")}<span>L3 Marigold</span></span>
      </div>

      <section class="jp-section">
        <h3 class="jp-section-title">Story Book Stamps</h3>
        <p class="jp-section-hint">Tap any outline to jump right into that activity.</p>
        <div class="jp-books-grid">${bookRowsHtml}</div>
      </section>

      <section class="jp-section">
        <h3 class="jp-section-title">Script (Akshargat) Seals</h3>
        <div class="jp-script-seals">${scriptSealsHtml}</div>
      </section>

      <section class="jp-section jp-days-card">
        <div class="jp-days-head">
          <div>
            <h3 class="jp-section-title">Days in the Treehouse</h3>
            <p class="jp-section-hint">Leaves only grow — missing a day never resets your journey.</p>
          </div>
          <span class="jp-days-total">${totalDays} ${totalDays === 1 ? "day" : "days"}</span>
        </div>
        <div class="jp-days-strip">${daysHtml.join("")}</div>
      </section>
    `;
  }

  function renderTreehousePane(profile) {
    const availBooks = getAvailableBooks();
    const availScripts = getAvailableScripts();
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const wordsCount = getWordsExploredCount(profile);
    const marigolds = getMarigoldClusters(profile);
    const birds = getBirdCount(profile);
    const duck = getDuckStage(profile);

    const keepsakeItems = availBooks
      .map((b) => {
        const earned = isBookFinished(profile, b.id);
        const ks = keepsakes[b.id];
        return `<li class="jp-ks-item${earned ? " is-earned" : ""}">
          <span class="jp-ks-mark">${earned ? "&#10003;" : "&#9675;"}</span>
          <span class="jp-ks-text"><strong>${escapeHtml(ks ? ks.keepsake_en : b.title_en)}</strong> <small>Book ${b.book_number}</small></span>
        </li>`;
      })
      .join("");

    const lanternItems = availScripts
      .map((s) => {
        const earned = isScriptFinished(profile, s.id);
        const letter = (s.summary_letters && s.summary_letters[0]) || String(s.lesson_number);
        return `<span class="jp-lantern-chip${earned ? " is-earned" : ""}" title="Script Lesson ${s.lesson_number}">${escapeHtml(letter)}</span>`;
      })
      .join("");

    return `
      <div class="jp-wave-banner">
        <p class="jp-wave-kicker">WAVE 1 PREVIEW · LIVE TRACKING ON</p>
        <h3 class="jp-wave-title">Maya &amp; Leo&rsquo;s watercolor Treehouse arrives in Wave 2</h3>
        <p class="jp-wave-desc">Every book, word, script lesson, and &ldquo;Say It&rdquo; try you finish now is already saved and will bloom inside the illustrated Treehouse automatically.</p>
      </div>

      <div class="jp-th-grid">
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Silly Duck on the Porch</span>
            <span class="jp-th-badge">Stage ${duck.stage} / 4</span>
          </div>
          <p class="jp-th-note">${escapeHtml(duck.label)}</p>
        </div>
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Garden Marigolds</span>
            <span class="jp-th-badge">${marigolds} / 9 clusters</span>
          </div>
          <p class="jp-th-note">${wordsCount} words explored (1 cluster every 20 words)</p>
        </div>
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Calling Birds</span>
            <span class="jp-th-badge">${birds} / 4 birds</span>
          </div>
          <p class="jp-th-note">${profile.sayItCount || 0} &ldquo;Say It&rdquo; tries (birds arrive at 1, 5, 15, 30)</p>
        </div>
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Letter Lanterns</span>
            <span class="jp-th-badge">${availScripts.filter((s) => isScriptFinished(profile, s.id)).length} / ${availScripts.length}</span>
          </div>
          <div class="jp-lantern-row">${lanternItems}</div>
        </div>
      </div>

      <section class="jp-section">
        <h3 class="jp-section-title">Book Keepsakes</h3>
        <ul class="jp-ks-list">${keepsakeItems}</ul>
      </section>
    `;
  }

  function renderPostcardsPane(profile) {
    const all = (ctx.data && ctx.data.milestones) || [];
    const um = profile.unlockedMilestones || {};
    const unlocked = all.filter((m) => Boolean(um[m.id]));
    const lockedCount = all.length - unlocked.length;

    const cardsHtml = unlocked
      .map((m) => {
        const meta = um[m.id];
        const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
        return `
          <article class="jp-pc-card">
            <div class="jp-pc-top">
              <span class="jp-pc-cast">${escapeHtml(castLabel)}</span>
              <span class="jp-pc-date">${escapeHtml(formatShortDate(meta.unlockedAt))}</span>
            </div>
            <h4 class="jp-pc-title">${escapeHtml(m.title_en)}</h4>
            <p class="jp-pc-mr">${escapeHtml(m.caption_mr)}</p>
            <p class="jp-pc-translit">${escapeHtml(m.caption_translit)}</p>
            <p class="jp-pc-en">${escapeHtml(m.caption_en)}</p>
            <span class="jp-pc-pill">Watercolor postcard &amp; voice arriving in Wave 2</span>
          </article>
        `;
      })
      .join("");

    const emptyHtml =
      unlocked.length === 0
        ? `<div class="jp-empty-card">
             <p class="jp-empty-title">No postcards yet — your first one is close!</p>
             <p class="jp-empty-desc">Explore 10 Marathi words, finish your first book, try &ldquo;Say It&rdquo; 3 times, or finish Script Lesson 1 to unlock a note from Silly Duck &amp; Bird.</p>
           </div>`
        : "";

    const waitingHtml =
      lockedCount > 0
        ? `<div class="jp-pc-waiting">${lockedCount} more ${lockedCount === 1 ? "postcard" : "postcards"} waiting as you explore&hellip;</div>`
        : `<div class="jp-pc-waiting is-all">You unlocked all ${all.length} postcards!</div>`;

    return `
      <div class="jp-pc-grid">${cardsHtml}</div>
      ${emptyHtml}
      ${waitingHtml}
    `;
  }

  function renderJourneyPanel() {
    const panel = document.getElementById("home-panel-journey");
    if (!panel || !ctx.initialized) return;
    const profile = getActiveProfile();
    const wordsCount = getWordsExploredCount(profile);
    const booksCount = getFinishedBooksCount(profile);
    const scriptsCount = getFinishedScriptsCount(profile);
    const daysCount = (profile.activeDays || []).length;
    const unread = getUnreadCount(profile);

    let bodyHtml = "";
    if (ctx.activeSubTab === "treehouse") {
      bodyHtml = renderTreehousePane(profile);
    } else if (ctx.activeSubTab === "postcards") {
      bodyHtml = renderPostcardsPane(profile);
    } else {
      bodyHtml = renderPassportPane(profile);
    }

    panel.innerHTML = `
      <div class="jp-shell">
        <header class="jp-header-card">
          <div class="jp-header-top">
            <div class="jp-reader-title">
              <span class="jp-reader-avatar">${iconSvg(profile.icon, 24)}</span>
              <div>
                <h2 class="jp-title">${escapeHtml(profile.name)}&rsquo;s Marathi Passport</h2>
                <p class="jp-sub-stats">${wordsCount} words &middot; ${booksCount} ${booksCount === 1 ? "book" : "books"} &middot; ${scriptsCount} script &middot; ${daysCount} ${daysCount === 1 ? "day" : "days"}</p>
              </div>
            </div>
            <button type="button" class="jp-switch-btn" id="jp-btn-open-profiles">Switch Reader / Backup</button>
          </div>
          <div class="jp-subtabs" role="tablist" aria-label="Journey sections">
            <button type="button" class="jp-subtab${ctx.activeSubTab === "passport" ? " active" : ""}" data-jp-tab="passport" role="tab" aria-selected="${ctx.activeSubTab === "passport"}">Passport</button>
            <button type="button" class="jp-subtab${ctx.activeSubTab === "treehouse" ? " active" : ""}" data-jp-tab="treehouse" role="tab" aria-selected="${ctx.activeSubTab === "treehouse"}">Treehouse</button>
            <button type="button" class="jp-subtab${ctx.activeSubTab === "postcards" ? " active" : ""}" data-jp-tab="postcards" role="tab" aria-selected="${ctx.activeSubTab === "postcards"}">Postcards${unread > 0 ? `<span class="jp-subtab-dot" aria-hidden="true"></span>` : ""}</button>
          </div>
        </header>
        <div class="jp-body">${bodyHtml}</div>
      </div>
    `;

    const switchBtn = document.getElementById("jp-btn-open-profiles");
    if (switchBtn) switchBtn.addEventListener("click", openProfileModal);

    panel.querySelectorAll(".jp-subtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.activeSubTab = btn.dataset.jpTab || "passport";
        if (ctx.activeSubTab === "postcards") {
          markMilestonesSeen();
        }
        renderJourneyPanel();
      });
    });

    panel.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (typeof ctx.onJump === "function") {
          ctx.onJump({
            action: btn.dataset.jump,
            bookId: btn.dataset.bookId || "",
            scriptId: btn.dataset.scriptId || "",
          });
        }
      });
    });
  }

  // ---------- Profile Switcher & Parent Backup Modal ----------
  function closeProfileModal() {
    const modal = document.getElementById("profile-modal");
    if (modal) modal.classList.add("hidden");
    ctx.pendingResetId = null;
    ctx.editingProfileId = null;
    ctx.backupMsg = "";
    ctx.backupMsgKind = "";
  }

  function openProfileModal() {
    const modal = document.getElementById("profile-modal");
    if (!modal) return;
    ctx.pendingResetId = null;
    ctx.editingProfileId = null;
    ctx.backupMsg = "";
    ctx.backupMsgKind = "";
    renderProfileModal();
    modal.classList.remove("hidden");
  }

  function exportBackupCode() {
    const payload = JSON.stringify(ctx.store);
    return utf8ToBase64(payload);
  }

  function downloadBackupFile() {
    try {
      const jsonStr = JSON.stringify(ctx.store, null, 2);
      const blob = new Blob([jsonStr], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `maya-leo-marathi-backup-${localDateStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    } catch (_) {
      return false;
    }
  }

  function importBackupCode(rawInput) {
    const cleaned = String(rawInput || "").trim();
    if (!cleaned) return { ok: false, error: "Paste a backup code or JSON first." };
    let parsed = null;
    try {
      if (cleaned.startsWith("{")) {
        parsed = JSON.parse(cleaned);
      } else {
        parsed = JSON.parse(base64ToUtf8(cleaned));
      }
    } catch (_) {
      return { ok: false, error: "That backup code could not be read." };
    }
    if (!parsed || parsed.schemaVersion !== 2 || !Array.isArray(parsed.profiles) || parsed.profiles.length === 0) {
      return { ok: false, error: "Backup format does not match v2 Journey data." };
    }
    const profiles = parsed.profiles.slice(0, ctx.maxProfiles).map(normalizeProfile);
    const activeExists = profiles.some((p) => p.id === parsed.activeProfileId);
    ctx.store = {
      schemaVersion: 2,
      activeProfileId: activeExists ? parsed.activeProfileId : profiles[0].id,
      profiles,
    };
    saveStore();
    notifyProfileChange();
    return { ok: true, count: profiles.length };
  }

  function notifyProfileChange() {
    renderProfilePill();
    updateUnreadDot();
    if (typeof ctx.onProfileChange === "function") {
      ctx.onProfileChange(getActiveProfile());
    }
    renderJourneyPanel();
  }

  function switchProfile(profileId) {
    if (!ctx.store.profiles.some((p) => p.id === profileId)) return;
    ctx.store.activeProfileId = profileId;
    saveStore();
    notifyProfileChange();
  }

  function renameProfile(profileId, newName, newIcon) {
    const p = ctx.store.profiles.find((x) => x.id === profileId);
    if (!p) return;
    const trimmed = String(newName || "").trim().slice(0, 24);
    if (trimmed) p.name = trimmed;
    if (["marigold", "leaf", "moon", "star"].includes(newIcon)) p.icon = newIcon;
    saveStore();
    notifyProfileChange();
  }

  function addProfile(name, icon) {
    if (ctx.store.profiles.length >= ctx.maxProfiles) return false;
    const trimmed = String(name || "").trim().slice(0, 24) || `Reader ${ctx.store.profiles.length + 1}`;
    const id = `p${Date.now().toString(36)}`;
    const np = makeEmptyProfile({ id, name: trimmed, icon: icon || "star", isTest: false });
    ctx.store.profiles.push(np);
    ctx.store.activeProfileId = np.id;
    saveStore();
    notifyProfileChange();
    return true;
  }

  function resetProfile(profileId) {
    const idx = ctx.store.profiles.findIndex((x) => x.id === profileId);
    if (idx < 0) return;
    const old = ctx.store.profiles[idx];
    ctx.store.profiles[idx] = makeEmptyProfile({
      id: old.id,
      name: old.name,
      icon: old.icon,
      isTest: old.isTest,
    });
    saveStore();
    notifyProfileChange();
  }

  function renderProfileModal() {
    const body = document.getElementById("pm-body");
    if (!body) return;
    const activeId = ctx.store.activeProfileId;
    const icons = (ctx.data && ctx.data.profile_icons) || ["marigold", "leaf", "moon", "star"];
    const canAdd = ctx.store.profiles.length < ctx.maxProfiles;

    const listHtml = ctx.store.profiles
      .map((p) => {
        const isCurrent = p.id === activeId;
        const words = getWordsExploredCount(p);
        const books = getFinishedBooksCount(p);
        const isEditing = ctx.editingProfileId === p.id;
        const isConfirmReset = ctx.pendingResetId === p.id;

        if (isEditing) {
          const iconBtns = icons
            .map(
              (ic) =>
                `<button type="button" class="pm-icon-choice${p.icon === ic ? " active" : ""}" data-edit-icon="${ic}" aria-label="${ic}">${iconSvg(ic, 18)}</button>`
            )
            .join("");
          return `
            <div class="pm-profile-card is-editing" data-edit-wrap="${escapeHtml(p.id)}">
              <input type="text" class="pm-input" id="pm-edit-name" maxlength="24" value="${escapeHtml(p.name)}" aria-label="Reader name" />
              <div class="pm-icon-row">${iconBtns}</div>
              <div class="pm-inline-actions">
                <button type="button" class="pm-btn-primary" data-save-edit="${escapeHtml(p.id)}">Save</button>
                <button type="button" class="pm-btn-ghost" data-cancel-edit="1">Cancel</button>
              </div>
            </div>
          `;
        }

        return `
          <div class="pm-profile-card${isCurrent ? " is-current" : ""}">
            <button type="button" class="pm-profile-main" data-switch-profile="${escapeHtml(p.id)}">
              <span class="pm-avatar">${iconSvg(p.icon, 20)}</span>
              <span class="pm-meta">
                <span class="pm-name">${escapeHtml(p.name)}</span>
                <span class="pm-stats">${words} words &middot; ${books} ${books === 1 ? "book" : "books"}</span>
              </span>
              ${isCurrent ? '<span class="lp-opt-tag">Active</span>' : ""}
            </button>
            <div class="pm-row-tools">
              <button type="button" class="pm-mini-btn" data-start-edit="${escapeHtml(p.id)}">Rename</button>
              ${
                isConfirmReset
                  ? `<button type="button" class="pm-mini-btn is-danger" data-confirm-reset="${escapeHtml(p.id)}">Confirm Reset</button>
                     <button type="button" class="pm-mini-btn" data-cancel-reset="1">Cancel</button>`
                  : `<button type="button" class="pm-mini-btn" data-ask-reset="${escapeHtml(p.id)}">Reset</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    const addHtml = canAdd
      ? `
        <div class="pm-add-row">
          <input type="text" class="pm-input" id="pm-new-name" maxlength="24" placeholder="New reader name" aria-label="New reader name" />
          <button type="button" class="pm-btn-secondary" id="pm-btn-add">+ Add Reader</button>
        </div>
      `
      : `<p class="pm-cap-note">Up to ${ctx.maxProfiles} local readers on this device.</p>`;

    const msgHtml = ctx.backupMsg
      ? `<p class="pm-status ${ctx.backupMsgKind === "err" ? "is-err" : "is-ok"}" role="status">${escapeHtml(ctx.backupMsg)}</p>`
      : "";

    body.innerHTML = `
      <div class="pm-profiles-list">${listHtml}</div>
      ${addHtml}

      <div class="pm-divider"></div>

      <details class="pm-backup-box"${ctx.backupMsg ? " open" : ""}>
        <summary class="pm-backup-summary">Parent Backup &amp; Restore</summary>
        <p class="pm-backup-hint">Save a copy to protect progress before clearing browser data or switching phones.</p>
        <div class="pm-backup-actions">
          <button type="button" class="pm-btn-secondary" id="pm-btn-copy-code">Copy Backup Code</button>
          <button type="button" class="pm-btn-ghost" id="pm-btn-download">Download .json</button>
        </div>
        <textarea id="pm-restore-input" class="pm-restore-area" rows="2" placeholder="Paste backup code or JSON here..."></textarea>
        <div class="pm-backup-actions">
          <button type="button" class="pm-btn-primary" id="pm-btn-restore">Restore Code</button>
          <label class="pm-btn-ghost pm-file-lbl">Import .json<input type="file" id="pm-file-import" accept=".json,application/json" hidden /></label>
        </div>
        ${msgHtml}
      </details>
    `;

    // Bind profile actions
    body.querySelectorAll("[data-switch-profile]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchProfile(btn.dataset.switchProfile);
        renderProfileModal();
      });
    });

    body.querySelectorAll("[data-start-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.editingProfileId = btn.dataset.startEdit;
        ctx.pendingResetId = null;
        renderProfileModal();
        const inp = document.getElementById("pm-edit-name");
        if (inp) inp.focus();
      });
    });

    let pickedIcon = null;
    const editingProf = ctx.store.profiles.find((x) => x.id === ctx.editingProfileId);
    if (editingProf) pickedIcon = editingProf.icon;

    body.querySelectorAll("[data-edit-icon]").forEach((btn) => {
      btn.addEventListener("click", () => {
        pickedIcon = btn.dataset.editIcon;
        body.querySelectorAll("[data-edit-icon]").forEach((b) => b.classList.toggle("active", b === btn));
      });
    });

    body.querySelectorAll("[data-save-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const inp = document.getElementById("pm-edit-name");
        renameProfile(btn.dataset.saveEdit, inp ? inp.value : "", pickedIcon);
        ctx.editingProfileId = null;
        renderProfileModal();
      });
    });

    body.querySelectorAll("[data-cancel-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.editingProfileId = null;
        renderProfileModal();
      });
    });

    body.querySelectorAll("[data-ask-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.pendingResetId = btn.dataset.askReset;
        ctx.editingProfileId = null;
        renderProfileModal();
      });
    });

    body.querySelectorAll("[data-cancel-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.pendingResetId = null;
        renderProfileModal();
      });
    });

    body.querySelectorAll("[data-confirm-reset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        resetProfile(btn.dataset.confirmReset);
        ctx.pendingResetId = null;
        renderProfileModal();
      });
    });

    const addBtn = document.getElementById("pm-btn-add");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        const inp = document.getElementById("pm-new-name");
        const name = inp ? inp.value.trim() : "";
        addProfile(name || `Reader ${ctx.store.profiles.length + 1}`, "moon");
        renderProfileModal();
      });
    }

    const copyBtn = document.getElementById("pm-btn-copy-code");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const code = exportBackupCode();
        const area = document.getElementById("pm-restore-input");
        if (area) area.value = code;
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(code);
            copied = true;
          }
        } catch (_) {
          copied = false;
        }
        ctx.backupMsg = copied
          ? "Backup code copied! Paste it into Notes to keep it safe."
          : "Backup code shown in the box below — tap and copy to save it.";
        ctx.backupMsgKind = "ok";
        renderProfileModal();
        const nextArea = document.getElementById("pm-restore-input");
        if (nextArea) nextArea.value = code;
      });
    }

    const dlBtn = document.getElementById("pm-btn-download");
    if (dlBtn) {
      dlBtn.addEventListener("click", () => {
        const ok = downloadBackupFile();
        ctx.backupMsg = ok ? "Backup JSON downloaded." : "Download blocked — use Copy Backup Code instead.";
        ctx.backupMsgKind = ok ? "ok" : "err";
        renderProfileModal();
      });
    }

    const restoreBtn = document.getElementById("pm-btn-restore");
    if (restoreBtn) {
      restoreBtn.addEventListener("click", () => {
        const area = document.getElementById("pm-restore-input");
        const res = importBackupCode(area ? area.value : "");
        if (res.ok) {
          ctx.backupMsg = `Restored ${res.count} ${res.count === 1 ? "profile" : "profiles"}!`;
          ctx.backupMsgKind = "ok";
        } else {
          ctx.backupMsg = res.error;
          ctx.backupMsgKind = "err";
        }
        renderProfileModal();
      });
    }

    const fileInput = document.getElementById("pm-file-import");
    if (fileInput) {
      fileInput.addEventListener("change", (ev) => {
        const f = ev.target.files && ev.target.files[0];
        if (!f) return;
        const reader = new FileReader();
        reader.onload = () => {
          const res = importBackupCode(String(reader.result || ""));
          ctx.backupMsg = res.ok ? `Restored ${res.count} profiles from file!` : res.error;
          ctx.backupMsgKind = res.ok ? "ok" : "err";
          renderProfileModal();
        };
        reader.readAsText(f);
      });
    }
  }

  function bindGlobalModalControls() {
    if (ctx.modalBound) return;
    ctx.modalBound = true;

    const pill = document.getElementById("btn-profile-pill");
    if (pill) pill.addEventListener("click", openProfileModal);

    const closeBtn = document.getElementById("pm-close");
    const backdrop = document.getElementById("pm-backdrop");
    if (closeBtn) closeBtn.addEventListener("click", closeProfileModal);
    if (backdrop) backdrop.addEventListener("click", closeProfileModal);

    document.addEventListener("keydown", (ev) => {
      const modal = document.getElementById("profile-modal");
      if (ev.key === "Escape" && modal && !modal.classList.contains("hidden")) {
        closeProfileModal();
      }
    });
  }

  // ---------- Public API ----------
  async function init(opts) {
    ctx.lessonsRegistry = (opts && opts.lessonsRegistry) || null;
    ctx.scriptData = (opts && opts.scriptData) || null;
    ctx.appVer = (opts && opts.appVer) || "2.9.0";
    ctx.onProfileChange = (opts && opts.onProfileChange) || null;
    ctx.onJump = (opts && opts.onJump) || null;

    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.journeyData) {
      ctx.data = bundle.journeyData;
    } else {
      try {
        const sep = "journey_data.json".includes("?") ? "&" : "?";
        const resp = await fetch(`journey_data.json${sep}v=${ctx.appVer}`);
        if (resp.ok) ctx.data = await resp.json();
      } catch (_) {
        ctx.data = null;
      }
    }
    if (ctx.data && ctx.data.storage_key) ctx.storageKey = ctx.data.storage_key;
    if (ctx.data && Number(ctx.data.max_profiles) > 0) ctx.maxProfiles = Number(ctx.data.max_profiles);

    ctx.store = loadStore();
    ctx.initialized = true;
    bindGlobalModalControls();
    renderProfilePill();
    updateUnreadDot();
    return getActiveProfile();
  }

  function saveActivePrefs(prefs) {
    const p = getActiveProfile();
    if (!prefs || typeof prefs !== "object") return;
    p.prefs = {
      storyLevel: ["1", "2", "3"].includes(String(prefs.storyLevel)) ? String(prefs.storyLevel) : p.prefs.storyLevel,
      quizLevel: ["1", "2", "3"].includes(String(prefs.quizLevel)) ? String(prefs.quizLevel) : p.prefs.quizLevel,
      showStoryText: typeof prefs.showStoryText === "boolean" ? prefs.showStoryText : p.prefs.showStoryText,
      highlightPrefs:
        prefs.highlightPrefs && typeof prefs.highlightPrefs === "object"
          ? { ...p.prefs.highlightPrefs, ...prefs.highlightPrefs }
          : { ...p.prefs.highlightPrefs },
    };
    saveStore();
  }

  function recordWordSeen(bookId, audioSlug) {
    if (!bookId || !audioSlug) return;
    const p = getActiveProfile();
    p.seenWords[bookId] = p.seenWords[bookId] || {};
    const isNewWord = !p.seenWords[bookId][audioSlug];
    if (isNewWord) p.seenWords[bookId][audioSlug] = true;
    const dayAdded = touchActiveDay(p);
    const unlocked = evaluateMilestones(p);
    if (isNewWord || dayAdded || unlocked.length > 0) {
      saveStore();
      updateUnreadDot();
    }
  }

  function recordPageDone(bookId, spreadId) {
    if (!bookId || !spreadId) return;
    const p = getActiveProfile();
    p.completedPages[bookId] = p.completedPages[bookId] || {};
    const isNew = !p.completedPages[bookId][spreadId];
    if (isNew) p.completedPages[bookId][spreadId] = true;
    const dayAdded = touchActiveDay(p);
    if (isNew || dayAdded) saveStore();
  }

  function recordSayIt() {
    const p = getActiveProfile();
    p.sayItCount = (p.sayItCount || 0) + 1;
    touchActiveDay(p);
    const unlocked = evaluateMilestones(p);
    saveStore();
    updateUnreadDot();
    return unlocked;
  }

  function recordScriptStep(scriptId, stepName) {
    if (!scriptId || !["letters", "mixer", "build", "quiz"].includes(stepName)) return;
    const p = getActiveProfile();
    p.completedScripts[scriptId] = p.completedScripts[scriptId] || {};
    const isNew = !p.completedScripts[scriptId][stepName];
    if (stepName === "letters" || stepName === "mixer") {
      p.completedScripts[scriptId][stepName] = true;
    }
    const dayAdded = touchActiveDay(p);
    if (isNew && (stepName === "letters" || stepName === "mixer")) saveStore();
    else if (dayAdded) saveStore();
  }

  function recordModeComplete({ mode, bookId, storyLevel, scriptId }) {
    const p = getActiveProfile();
    let stampLabel = "Passport Stamped!";
    let newlyStamped = false;
    let treehouseHint = "";
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const bookMeta = getAvailableBooks().find((b) => b.id === bookId);
    const bookNumLabel = bookMeta ? `Book ${bookMeta.book_number}` : "Book";

    if (mode === "vocab" && bookId) {
      p.completedModes[bookId] = p.completedModes[bookId] || {};
      newlyStamped = !p.completedModes[bookId].words;
      p.completedModes[bookId].words = true;
      stampLabel = newlyStamped ? `Passport Stamped · ${bookNumLabel} Words` : `${bookNumLabel} Words Stamp Earned`;
      const wc = getWordsExploredCount(p);
      const rem = 20 - (wc % 20);
      treehouseHint = rem === 20 ? "A new marigold cluster bloomed in your Treehouse!" : `${rem} more words to bloom the next marigold cluster.`;
    } else if (mode === "readaloud" && bookId) {
      const lv = ["1", "2", "3"].includes(String(storyLevel)) ? String(storyLevel) : "1";
      const wasBookDone = isBookFinished(p, bookId);
      p.completedModes[bookId] = p.completedModes[bookId] || {};
      p.completedModes[bookId].story = p.completedModes[bookId].story || {};
      newlyStamped = !p.completedModes[bookId].story[lv];
      p.completedModes[bookId].story[lv] = true;
      stampLabel = newlyStamped
        ? `Passport Stamped · ${bookNumLabel} Story L${lv}`
        : `${bookNumLabel} Story L${lv} Stamp Earned`;
      const ks = keepsakes[bookId];
      if (!wasBookDone && ks) {
        treehouseHint = `Earned for your Treehouse: ${ks.keepsake_en}!`;
      } else if (newlyStamped && lv === "2") {
        treehouseHint = "Your Story stamp grew a leafy Level 2 ring!";
      } else if (newlyStamped && lv === "3") {
        treehouseHint = "Your Story stamp bloomed a golden Level 3 marigold ring!";
      }
    } else if ((mode === "quiz-1" || mode === "quiz-2") && bookId) {
      const lv = mode === "quiz-2" ? "2" : "1";
      p.completedModes[bookId] = p.completedModes[bookId] || {};
      p.completedModes[bookId].quiz = p.completedModes[bookId].quiz || {};
      newlyStamped = !p.completedModes[bookId].quiz[lv];
      p.completedModes[bookId].quiz[lv] = true;
      stampLabel = newlyStamped
        ? `Passport Stamped · ${bookNumLabel} Quiz L${lv}`
        : `${bookNumLabel} Quiz L${lv} Stamp Earned`;
    } else if (mode === "script-build" && scriptId) {
      const wasDone = isScriptFinished(p, scriptId);
      p.completedScripts[scriptId] = p.completedScripts[scriptId] || {};
      newlyStamped = !p.completedScripts[scriptId].build;
      p.completedScripts[scriptId].build = true;
      const sl = getAvailableScripts().find((s) => s.id === scriptId);
      const ln = sl ? `Lesson ${sl.lesson_number}` : "Script";
      stampLabel = newlyStamped ? `Script Sealed · ${ln} Built` : `${ln} Script Seal Earned`;
      if (!wasDone) treehouseHint = "A new Letter Lantern lit up in your Treehouse!";
    } else if (mode === "quiz-3" && scriptId) {
      const wasDone = isScriptFinished(p, scriptId);
      p.completedScripts[scriptId] = p.completedScripts[scriptId] || {};
      newlyStamped = !p.completedScripts[scriptId].quiz;
      p.completedScripts[scriptId].quiz = true;
      if (bookId) {
        p.completedModes[bookId] = p.completedModes[bookId] || {};
        p.completedModes[bookId].quiz = p.completedModes[bookId].quiz || {};
        p.completedModes[bookId].quiz["3"] = true;
      }
      const sl = getAvailableScripts().find((s) => s.id === scriptId);
      const ln = sl ? `Lesson ${sl.lesson_number}` : "Script";
      stampLabel = newlyStamped ? `Script Sealed · ${ln} Quiz` : `${ln} Script Seal Earned`;
      if (!wasDone) treehouseHint = "A new Letter Lantern lit up in your Treehouse!";
    }

    touchActiveDay(p);
    evaluateMilestones(p);
    const allMs = (ctx.data && ctx.data.milestones) || [];
    const newMilestones = [];
    allMs.forEach((m) => {
      const entry = p.unlockedMilestones && p.unlockedMilestones[m.id];
      if (entry && !entry.announced && !entry.opened) {
        entry.announced = true;
        newMilestones.push(m);
      }
    });
    saveStore();
    updateUnreadDot();

    return {
      stampLabel,
      newlyStamped,
      treehouseHint,
      newMilestones,
    };
  }

  function renderCompleteBanner(result) {
    const el = document.getElementById("complete-journey-banner");
    if (!el) return;
    if (!result) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const milestonesHtml = (result.newMilestones || [])
      .map(
        (m) => `
        <div class="cj-milestone-card">
          <p class="cj-ms-kicker">NEW MILESTONE POSTCARD UNLOCKED</p>
          <h3 class="cj-ms-title">${escapeHtml(m.title_en)}</h3>
          <p class="cj-ms-mr">${escapeHtml(m.caption_mr)}</p>
          <button type="button" class="cj-ms-btn" data-cj-open="postcards">See in My Journey &rarr;</button>
        </div>
      `
      )
      .join("");

    el.innerHTML = `
      <div class="cj-stamp-pill${result.newlyStamped ? " is-fresh" : ""}">
        <span class="cj-stamp-icon">${stampSvg("quiz", "on")}</span>
        <span class="cj-stamp-text">${escapeHtml(result.stampLabel || "Passport Stamped!")}</span>
      </div>
      ${result.treehouseHint ? `<p class="cj-th-hint">${escapeHtml(result.treehouseHint)}</p>` : ""}
      ${milestonesHtml}
    `;
    el.classList.remove("hidden");

    el.querySelectorAll("[data-cj-open]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ctx.activeSubTab = btn.dataset.cjOpen || "postcards";
        if (ctx.activeSubTab === "postcards") markMilestonesSeen();
        if (typeof ctx.onJump === "function") {
          ctx.onJump({ action: "journey", subTab: ctx.activeSubTab });
        }
      });
    });
  }

  function markMilestonesSeen() {
    const p = getActiveProfile();
    const um = p.unlockedMilestones || {};
    let changed = false;
    Object.keys(um).forEach((k) => {
      if (um[k] && (!um[k].opened || !um[k].announced)) {
        um[k].opened = true;
        um[k].announced = true;
        changed = true;
      }
    });
    if (changed) {
      saveStore();
      updateUnreadDot();
    }
  }

  function openSubTab(subTab) {
    if (subTab && ["passport", "treehouse", "postcards"].includes(subTab)) {
      ctx.activeSubTab = subTab;
      if (subTab === "postcards") markMilestonesSeen();
    }
    renderJourneyPanel();
  }

  window.MayaLeoJourney = {
    init,
    getActiveProfile,
    saveActivePrefs,
    recordWordSeen,
    recordPageDone,
    recordSayIt,
    recordScriptStep,
    recordModeComplete,
    renderCompleteBanner,
    markMilestonesSeen,
    render: renderJourneyPanel,
    openSubTab,
    openProfileModal,
    closeProfileModal,
    exportBackupCode,
    importBackupCode,
  };
})();
