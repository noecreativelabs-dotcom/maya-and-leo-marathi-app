/* ==========================================================================
   Maya and Leo Learn Marathi — My Journey Engine (Wave 2.1 · v3.1.0)
   Self-contained module for:
   - Fresh v2 multi-profile localStorage (`maya_leo_marathi_journey_v2`)
   - ZERO inheritance from legacy `maya_leo_marathi_progress_v1`
   - Up to 3 local profiles + UTF-8 safe Backup/Restore (code & JSON file)
   - Live interactive watercolor Treehouse (default tab: Duck, Keepsakes, Lanterns, Marigolds, Birds)
   - Storybook Passport (watercolor stamp PNGs + crimson Devanagari seals + L1→L2→L3)
   - Effort-gated floating garden toast (`effortKeys`, zero passive-Next farming)
   - Option A "Just Earned!" reveal modal over blurred active last card/page
   - Illustrated, voiced & printable Milestone Postcards (pc-01..pc-15) with sealed envelope 3D flip
   - Single-instance calm Marathi audio manager synced with app.js
   ========================================================================== */

(function () {
  "use strict";

  const FALLBACK_STORAGE_KEY = "maya_leo_marathi_journey_v2";
  const MAX_PROFILES_FALLBACK = 3;
  const DEFAULT_TH_CAPTION = "Tap Silly Duck or any keepsake in your Treehouse to hear Marathi!";
  const DEFAULT_MARIGOLD_THRESHOLDS = [5, 15, 25, 35, 45, 55, 65, 75, 90];

  const ctx = {
    data: null,
    lessonsRegistry: null,
    scriptData: null,
    appVer: "3.2.0",
    storageKey: FALLBACK_STORAGE_KEY,
    maxProfiles: MAX_PROFILES_FALLBACK,
    store: null,
    activeSubTab: "treehouse", // treehouse | passport | postcards
    onProfileChange: null,
    onJump: null,
    getDisplayPrefs: null,
    stopAppAudio: null,
    isVoiceOn: null,
    activeAudio: null,
    activeAudioBtn: null,
    thCaptionHtml: "",
    toastTimer: null,
    pcQueue: [],
    pcIndex: 0,
    pcIsNew: true,
    pcFlipped: false,
    pcOnDone: null,
    emOnContinue: null,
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

  function withVer(url) {
    if (!url || /^(data:|blob:)/i.test(url)) return url;
    const sep = String(url).includes("?") ? "&" : "?";
    return `${url}${sep}v=${ctx.appVer}`;
  }

  function resolveJourneyAsset(relPath) {
    if (!relPath) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.journeyAssets && bundle.journeyAssets[relPath]) {
      return bundle.journeyAssets[relPath];
    }
    return withVer(relPath);
  }

  function resolveBookAudio(bookId, audioRel) {
    if (!bookId || !audioRel) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.assets) {
      const key = `${bookId}::${audioRel}`;
      if (bundle.assets[key]) return bundle.assets[key];
      if (bundle.assets[audioRel]) return bundle.assets[audioRel];
    }
    const lessons = (ctx.lessonsRegistry && ctx.lessonsRegistry.lessons) || [];
    const meta = lessons.find((l) => l.id === bookId);
    const base = meta && meta.asset_base ? meta.asset_base : `../projects/${bookId}/`;
    return withVer(base + audioRel);
  }

  function resolveScriptAudio(audioSlug) {
    if (!audioSlug) return "";
    const relPath = `script_assets/audio/${audioSlug}.mp3`;
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.scriptAssets && bundle.scriptAssets[relPath]) {
      return bundle.scriptAssets[relPath];
    }
    return withVer(relPath);
  }

  function stopJourneyAudio() {
    if (ctx.activeAudio) {
      const prev = ctx.activeAudio;
      ctx.activeAudio = null;
      try {
        prev.pause();
      } catch (_) {}
    }
    if (ctx.activeAudioBtn) {
      ctx.activeAudioBtn.classList.remove("is-speaking");
      ctx.activeAudioBtn = null;
    }
    document.querySelectorAll(".is-speaking").forEach((el) => el.classList.remove("is-speaking"));
  }

  function playJourneyAudio(srcUrl, triggerBtn) {
    stopJourneyAudio();
    if (typeof ctx.stopAppAudio === "function") {
      ctx.stopAppAudio();
    }
    const voiceEnabled = typeof ctx.isVoiceOn === "function" ? ctx.isVoiceOn() : true;
    if (!voiceEnabled || !srcUrl) return;
    const audio = new Audio(srcUrl);
    ctx.activeAudio = audio;
    ctx.activeAudioBtn = triggerBtn || null;
    if (triggerBtn) triggerBtn.classList.add("is-speaking");
    const clearIfCurrent = () => {
      if (ctx.activeAudio !== audio) return;
      ctx.activeAudio = null;
      if (ctx.activeAudioBtn) {
        ctx.activeAudioBtn.classList.remove("is-speaking");
        ctx.activeAudioBtn = null;
      }
      if (triggerBtn) triggerBtn.classList.remove("is-speaking");
    };
    audio.addEventListener("ended", clearIfCurrent);
    audio.addEventListener("error", clearIfCurrent);
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => clearIfCurrent());
    }
  }

  function getLanternSlot(th, idx, total) {
    const arr = (th && Array.isArray(th.lanterns) && th.lanterns) || [];
    if (idx < arr.length && total <= arr.length) return arr[idx];
    const t = total > 1 ? idx / (total - 1) : 0.5;
    return {
      index: idx + 1,
      file: "lantern_blank.png",
      x: Number((37.6 + t * 16.0).toFixed(2)),
      y: Number((35.3 + 3.7 * (1 - Math.pow(2 * t - 1, 2))).toFixed(2)),
      w: Number(Math.max(1.85, Math.min(2.35, 16.0 / Math.max(total, 7))).toFixed(2)),
    };
  }

  function formatThCaption(mrText, enText) {
    if (mrText && enText) {
      return `<span class="th-cap-line"><span class="th-cap-mr">${escapeHtml(mrText)}</span></span><span class="th-cap-line"><span class="th-cap-en">${escapeHtml(enText)}</span></span>`;
    }
    if (mrText) return `<span class="th-cap-line"><span class="th-cap-mr">${escapeHtml(mrText)}</span></span>`;
    return `<span class="th-cap-line"><span class="th-cap-en">${escapeHtml(enText || DEFAULT_TH_CAPTION)}</span></span>`;
  }

  function setThCaption(htmlStr) {
    ctx.thCaptionHtml = htmlStr;
    const bar = document.getElementById("th-caption-bar");
    if (bar) bar.innerHTML = htmlStr;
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
      calmPace: "off",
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
      effortKeys: {},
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
        calmPace: ["off", "gentle", "full"].includes(String(rawPrefs.calmPace)) ? String(rawPrefs.calmPace) : "off",
      },
      seenWords: p.seenWords && typeof p.seenWords === "object" ? p.seenWords : {},
      completedPages: p.completedPages && typeof p.completedPages === "object" ? p.completedPages : {},
      completedModes: p.completedModes && typeof p.completedModes === "object" ? p.completedModes : {},
      completedScripts: p.completedScripts && typeof p.completedScripts === "object" ? p.completedScripts : {},
      sayItCount: Number.isFinite(Number(p.sayItCount)) && Number(p.sayItCount) >= 0 ? Math.floor(Number(p.sayItCount)) : 0,
      effortKeys: p.effortKeys && typeof p.effortKeys === "object" && !Array.isArray(p.effortKeys) ? p.effortKeys : {},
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

  function getEffortCount(profile) {
    return Object.keys((profile && profile.effortKeys) || {}).length;
  }

  function getMarigoldThresholds() {
    const arr = ctx.data && Array.isArray(ctx.data.marigold_thresholds) ? ctx.data.marigold_thresholds : null;
    return arr && arr.length ? arr : DEFAULT_MARIGOLD_THRESHOLDS;
  }

  function getMarigoldClusters(profile) {
    const c = getEffortCount(profile);
    return Math.min(9, getMarigoldThresholds().filter((t) => c >= t).length);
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

  function getStampAssetPath(key, fallback) {
    const stamps = (ctx.data && ctx.data.stamps) || {};
    return stamps[key] || fallback || "";
  }

  function stampArtKey(kind, status) {
    if (kind === "words") return "words";
    if (kind === "story") {
      if (status === "l3") return "story_l3";
      if (status === "l2") return "story_l2";
      return "story_l1";
    }
    if (kind === "quiz") return "quiz";
    return "script";
  }

  function stampArtHtml(kind, status, levelTag) {
    const active = status !== "off";
    const key = stampArtKey(kind, status);
    const src = resolveJourneyAsset(getStampAssetPath(key, `journey_assets/stamps/stamp_${key}.png`));
    const tagCls = status === "l3" ? "jp-stamp-level is-l3" : "jp-stamp-level";
    const tagHtml = levelTag ? `<span class="${tagCls}">${escapeHtml(levelTag)}</span>` : "";
    return `<span class="jp-stamp-medallion${active ? " is-stamped" : " is-unstamped"}">
      <img class="jp-stamp-img${active ? "" : " is-unstamped"}" src="${escapeHtml(src)}" alt="" draggable="false" />
      ${tagHtml}
    </span>`;
  }

  function scriptSealHtml(letter, isDone, extraClass) {
    const bgSrc = resolveJourneyAsset(getStampAssetPath("seal_bg", "journey_assets/stamps/seal_crimson_bg.png"));
    const cls = ["jp-seal-watercolor", isDone ? "is-done" : "is-unstamped", extraClass || ""].filter(Boolean).join(" ");
    return `<span class="${cls}">
      <img class="jp-seal-bg-img" src="${escapeHtml(bgSrc)}" alt="" draggable="false" />
      <span class="jp-seal-letter">${escapeHtml(letter)}</span>
    </span>`;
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
                ${stampArtHtml("words", wordsDone ? "on" : "off")}
                <span class="jp-stamp-lbl">Words</span>
              </button>
              <button type="button" class="jp-stamp-btn${storyMax > 0 ? " is-done" : ""}" data-jump="story" data-book-id="${escapeHtml(book.id)}" aria-label="Book ${book.book_number} Story${storyMax ? ` level ${storyMax}` : " — start"}">
                ${stampArtHtml("story", storyStatus, storyMax > 0 ? `L${storyMax}` : "")}
                <span class="jp-stamp-lbl">Story</span>
              </button>
              <button type="button" class="jp-stamp-btn${quizDone ? " is-done" : ""}" data-jump="quiz" data-book-id="${escapeHtml(book.id)}" aria-label="Book ${book.book_number} Quiz${quizDone ? ` levels ${quizLevels.join(",")}` : " — start"}">
                ${stampArtHtml("quiz", quizDone ? "on" : "off", quizDone ? `L${quizLevels[quizLevels.length - 1]}` : "")}
                <span class="jp-stamp-lbl">Quiz</span>
              </button>
              <button type="button" class="jp-stamp-btn${scriptDone ? " is-done" : ""}" data-jump="book-script" data-book-id="${escapeHtml(book.id)}" data-script-id="${escapeHtml(pairedScriptId)}" aria-label="Book ${book.book_number} Script${scriptDone ? " completed" : " — start"}">
                ${stampArtHtml("script", scriptDone ? "on" : "off")}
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
            ${scriptSealHtml(letter, done)}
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
        <span class="jp-legend-item">${stampArtHtml("story", "l1", "L1")}<span>L1 Ink</span></span>
        <span class="jp-legend-item">${stampArtHtml("story", "l2", "L2")}<span>L2 Leaf Ring</span></span>
        <span class="jp-legend-item">${stampArtHtml("story", "l3", "L3")}<span>L3 Marigold</span></span>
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
    const th = (ctx.data && ctx.data.treehouse) || null;
    const wordsCount = getWordsExploredCount(profile);
    const marigoldCount = getMarigoldClusters(profile);
    const birdCount = getBirdCount(profile);
    const duck = getDuckStage(profile);
    const earnedScriptsCount = availScripts.filter((s) => isScriptFinished(profile, s.id)).length;

    const thBaseDir = "journey_assets/treehouse/";
    let sceneHtml = "";
    if (th && th.base_image) {
      const marigoldBtns = (th.marigolds || [])
        .slice(0, marigoldCount)
        .map(
          (mg) => `
          <button type="button" class="th-item-btn th-layer-marigold" data-th-tap="marigold"
            style="left:${mg.x}%;top:${mg.y}%;width:${mg.w}%;"
            aria-label="Tap marigold flowers">
            <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + mg.file))}" alt="" draggable="false" />
          </button>`
        )
        .join("");

      const keepsakeBtns = (th.keepsakes || [])
        .filter((k) => isBookFinished(profile, k.book_id))
        .map((k) => {
          const bookMeta = availBooks.find((b) => b.id === k.book_id);
          const bookNum = bookMeta ? bookMeta.book_number : "";
          const ks = keepsakes[k.book_id] || {};
          const lbl = `Book ${bookNum} · ${ks.keepsake_en || k.book_id}`;
          return `
          <button type="button" class="th-item-btn th-layer-prop" data-th-tap="keepsake" data-book-id="${escapeHtml(k.book_id)}"
            style="left:${k.x}%;top:${k.y}%;width:${k.w}%;"
            aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
            <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + k.file))}" alt="" draggable="false" />
          </button>`;
        })
        .join("");

      const lanternBtns = availScripts
        .map((s, idx) => {
          if (!isScriptFinished(profile, s.id)) return "";
          const slot = getLanternSlot(th, idx, availScripts.length);
          const firstLetter = (s.letters && s.letters[0]) || {};
          const glyph = (s.summary_letters && s.summary_letters[0]) || firstLetter.char || String(s.lesson_number);
          const slug = firstLetter.audio_slug || "";
          const lbl = `Lesson ${s.lesson_number} · ${glyph}`;
          return `
          <button type="button" class="th-item-btn th-layer-lantern" data-th-tap="lantern"
            data-script-num="${escapeHtml(s.lesson_number)}"
            data-glyph="${escapeHtml(glyph)}"
            data-audio-slug="${escapeHtml(slug)}"
            style="left:${slot.x}%;top:${slot.y}%;width:${slot.w}%;"
            aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
            <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + (slot.file || "lantern_blank.png")))}" alt="" draggable="false" />
            <span class="th-lantern-glyph" aria-hidden="true">${escapeHtml(glyph)}</span>
          </button>`;
        })
        .join("");

      const birdBtns = (th.birds || [])
        .slice(0, birdCount)
        .map(
          (bd) => `
          <button type="button" class="th-item-btn th-layer-prop" data-th-tap="bird"
            style="left:${bd.x}%;top:${bd.y}%;width:${bd.w}%;"
            aria-label="Tap singing bird">
            <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + bd.file))}" alt="" draggable="false"${bd.flipX ? ' style="transform:scaleX(-1);"' : ""} />
          </button>`
        )
        .join("");

      const duckMeta = th.duck || {};
      const duckFiles = Array.isArray(duckMeta.files) ? duckMeta.files : ["duck_1.png", "duck_2.png", "duck_3.png", "duck_4.png"];
      const duckFile = duckFiles[Math.min(duckFiles.length - 1, Math.max(0, duck.stage - 1))];
      const duckBtn = `
        <button type="button" class="th-item-btn th-layer-duck" data-th-tap="duck"
          style="left:${duckMeta.x || 42.0}%;top:${duckMeta.y || 75.5}%;width:${duckMeta.w || 6.4}%;"
          aria-label="Tap Silly Duck — Stage ${duck.stage}">
          <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + duckFile))}" alt="Silly Duck" draggable="false" />
        </button>`;

      sceneHtml = `
        <div class="th-stage-card">
          <div class="th-scene-stage" role="region" aria-label="Maya and Leo's interactive watercolor Treehouse">
            <img class="th-base-img" src="${escapeHtml(resolveJourneyAsset(th.base_image))}" loading="lazy" alt="Maya and Leo's Treehouse" draggable="false" />
            ${marigoldBtns}
            ${keepsakeBtns}
            ${lanternBtns}
            ${birdBtns}
            ${duckBtn}
          </div>
          <div id="th-caption-bar" class="th-caption-bar" aria-live="polite">${ctx.thCaptionHtml || escapeHtml(DEFAULT_TH_CAPTION)}</div>
        </div>
      `;
    }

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
      ${sceneHtml}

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
            <span class="jp-th-badge">${marigoldCount} / 9 clusters</span>
          </div>
          <p class="jp-th-note">${getEffortCount(profile)} active ${getEffortCount(profile) === 1 ? "try" : "tries"} (blooms at 5, 15, 25&hellip;)</p>
        </div>
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Calling Birds</span>
            <span class="jp-th-badge">${birdCount} / 4 birds</span>
          </div>
          <p class="jp-th-note">${profile.sayItCount || 0} &ldquo;Say It&rdquo; tries (birds arrive at 1, 5, 15, 30)</p>
        </div>
        <div class="jp-th-card">
          <div class="jp-th-card-head">
            <span class="jp-th-card-title">Letter Lanterns</span>
            <span class="jp-th-badge">${earnedScriptsCount} / ${availScripts.length}</span>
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

  function readDisplayPrefs() {
    if (typeof ctx.getDisplayPrefs === "function") {
      const p = ctx.getDisplayPrefs() || {};
      return {
        showPhonetic: p.showPhonetic !== false,
        showEnglish: p.showEnglish !== false,
      };
    }
    const phBtn = document.getElementById("toggle-phonetic");
    const enBtn = document.getElementById("toggle-english");
    return {
      showPhonetic: !phBtn || phBtn.getAttribute("aria-pressed") !== "false",
      showEnglish: !enBtn || enBtn.getAttribute("aria-pressed") !== "false",
    };
  }

  function renderPostcardsPane(profile) {
    const all = (ctx.data && ctx.data.milestones) || [];
    const um = profile.unlockedMilestones || {};
    const unlocked = all.filter((m) => Boolean(um[m.id]));
    const lockedCount = all.length - unlocked.length;
    const prefs = readDisplayPrefs();

    const cardsHtml = unlocked
      .map((m) => {
        const meta = um[m.id];
        const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
        const thumbHtml = m.art_file
          ? `<span class="jp-pc-thumb-wrap"><img class="jp-pc-thumb" src="${escapeHtml(resolveJourneyAsset(m.art_file))}" loading="lazy" alt="${escapeHtml(m.title_en)}" /></span>`
          : "";
        return `
          <button type="button" class="jp-pc-card jp-pc-trigger" data-open-pc="${escapeHtml(m.id)}" aria-label="Open postcard: ${escapeHtml(m.title_en)}">
            ${thumbHtml}
            <span class="jp-pc-top">
              <span class="jp-pc-cast">${escapeHtml(castLabel)}</span>
              <span class="jp-pc-date">${escapeHtml(formatShortDate(meta.unlockedAt))}</span>
            </span>
            <span class="jp-pc-title">${escapeHtml(m.title_en)}</span>
            <span class="jp-pc-mr">${escapeHtml(m.caption_mr)}</span>
            ${prefs.showPhonetic ? `<span class="jp-pc-translit">${escapeHtml(m.caption_translit)}</span>` : ""}
            ${prefs.showEnglish ? `<span class="jp-pc-en">${escapeHtml(m.caption_en)}</span>` : ""}
            <span class="jp-pc-pill">Tap to open &amp; listen</span>
          </button>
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

  function bindTreehouseInteractions(panel) {
    const th = (ctx.data && ctx.data.treehouse) || {};
    const tapAudio = th.tap_audio || {};
    const tapCaptions = th.tap_captions || {};
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const availBooks = getAvailableBooks();

    panel.querySelectorAll("[data-th-tap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.thTap;
        if (kind === "duck" || kind === "bird" || kind === "marigold") {
          const cap = tapCaptions[kind] || {};
          setThCaption(formatThCaption(cap.mr, cap.en));
          playJourneyAudio(resolveJourneyAsset(tapAudio[kind]), btn);
        } else if (kind === "keepsake") {
          const bookId = btn.dataset.bookId || "";
          const ks = keepsakes[bookId] || {};
          const bookMeta = availBooks.find((b) => b.id === bookId);
          const bookNum = bookMeta ? bookMeta.book_number : "";
          const prefix = `Book ${bookNum} · ${ks.keepsake_en || ""}`;
          const mrWord = ks.word_mr || ks.keepsake_mr || "";
          const enWord = ks.word_en ? ` (${ks.word_en})` : "";
          setThCaption(
            `<span class="th-cap-en">${escapeHtml(prefix)} &middot; </span><span class="th-cap-mr">${escapeHtml(mrWord)}</span><span class="th-cap-en">${escapeHtml(enWord)}</span>`
          );
          if (ks.audio_rel) {
            playJourneyAudio(resolveBookAudio(bookId, ks.audio_rel), btn);
          }
        } else if (kind === "lantern") {
          const sNum = btn.dataset.scriptNum || "";
          const glyph = btn.dataset.glyph || "";
          const slug = btn.dataset.audioSlug || "";
          setThCaption(
            `<span class="th-cap-en">Lesson ${escapeHtml(sNum)} &middot; </span><span class="th-cap-mr">${escapeHtml(glyph)}</span>`
          );
          if (slug) {
            playJourneyAudio(resolveScriptAudio(slug), btn);
          }
        }
      });
    });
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
    if (ctx.activeSubTab === "passport") {
      bodyHtml = renderPassportPane(profile);
    } else if (ctx.activeSubTab === "postcards") {
      bodyHtml = renderPostcardsPane(profile);
    } else {
      ctx.activeSubTab = "treehouse";
      bodyHtml = renderTreehousePane(profile);
    }

    panel.innerHTML = `
      <div class="jp-shell">
        <header class="jp-header-card">
          <div class="jp-header-top">
            <div class="jp-reader-title">
              <span class="jp-reader-avatar">${iconSvg(profile.icon, 24)}</span>
              <div>
                <h2 class="jp-title">${escapeHtml(profile.name)}&rsquo;s Marathi Journey</h2>
                <p class="jp-sub-stats">${wordsCount} words &middot; ${booksCount} ${booksCount === 1 ? "book" : "books"} &middot; ${scriptsCount} script &middot; ${daysCount} ${daysCount === 1 ? "day" : "days"}</p>
              </div>
            </div>
            <button type="button" class="jp-switch-btn" id="jp-btn-open-profiles">Switch Reader / Backup</button>
          </div>
          <div class="jp-subtabs" role="tablist" aria-label="Journey sections">
            <button type="button" class="jp-subtab${ctx.activeSubTab === "treehouse" ? " active" : ""}" data-jp-tab="treehouse" role="tab" aria-selected="${ctx.activeSubTab === "treehouse"}">Treehouse</button>
            <button type="button" class="jp-subtab${ctx.activeSubTab === "passport" ? " active" : ""}" data-jp-tab="passport" role="tab" aria-selected="${ctx.activeSubTab === "passport"}">Passport</button>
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
        stopJourneyAudio();
        ctx.activeSubTab = btn.dataset.jpTab || "treehouse";
        if (ctx.activeSubTab === "postcards") {
          markMilestonesSeen();
        }
        renderJourneyPanel();
      });
    });

    if (ctx.activeSubTab === "treehouse") {
      bindTreehouseInteractions(panel);
    }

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

    panel.querySelectorAll("[data-open-pc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const all = (ctx.data && ctx.data.milestones) || [];
        const match = all.find((m) => m.id === btn.dataset.openPc);
        if (match) openPostcardReveal([match], { isNew: false });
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
    stopJourneyAudio();
    ctx.thCaptionHtml = "";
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

  function setProfileCalmPace(profileId, pace) {
    const valid = ["off", "gentle", "full"].includes(String(pace)) ? String(pace) : "off";
    const p = ctx.store.profiles.find((x) => x.id === profileId);
    if (!p) return;
    p.prefs = p.prefs || defaultPrefs();
    p.prefs.calmPace = valid;
    saveStore();
    if (p.id === ctx.store.activeProfileId && typeof ctx.onProfileChange === "function") {
      ctx.onProfileChange(getActiveProfile());
    }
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

        const curPace = (p.prefs && ["off", "gentle", "full"].includes(String(p.prefs.calmPace)) ? String(p.prefs.calmPace) : "off");
        const paceBtn = (val, lbl) =>
          `<button type="button" class="pm-pace-pill${curPace === val ? " active" : ""}" data-set-pace="${escapeHtml(p.id)}" data-pace="${val}" aria-pressed="${curPace === val}">${lbl}</button>`;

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
            <div class="pm-pace-row" role="group" aria-label="Calm Pace for ${escapeHtml(p.name)}">
              <span class="pm-pace-label">Calm Pace</span>
              <div class="pm-pace-pills">
                ${paceBtn("off", "Off")}
                ${paceBtn("gentle", "Gentle")}
                ${paceBtn("full", "Full Calm")}
              </div>
            </div>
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
      <p class="pm-pace-note">Calm Pace waits for words to finish before Next activates. Full Calm adds a 5-second breathing pause on rapid taps.</p>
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

    body.querySelectorAll("[data-set-pace]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setProfileCalmPace(btn.dataset.setPace, btn.dataset.pace);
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

    const emClose = document.getElementById("em-close");
    const emBackdrop = document.getElementById("em-backdrop");
    if (emClose) emClose.addEventListener("click", closeEarnedModal);
    if (emBackdrop) emBackdrop.addEventListener("click", closeEarnedModal);

    const pcClose = document.getElementById("pc-close");
    const pcBackdrop = document.getElementById("pc-backdrop");
    if (pcClose) pcClose.addEventListener("click", closePostcardModal);
    if (pcBackdrop) pcBackdrop.addEventListener("click", closePostcardModal);

    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      const emModal = document.getElementById("earned-modal");
      if (emModal && !emModal.classList.contains("hidden")) {
        closeEarnedModal();
        return;
      }
      const pcModal = document.getElementById("postcard-modal");
      if (pcModal && !pcModal.classList.contains("hidden")) {
        closePostcardModal();
        return;
      }
      const modal = document.getElementById("profile-modal");
      if (modal && !modal.classList.contains("hidden")) {
        closeProfileModal();
      }
    });
  }

  // ---------- Public API ----------
  async function init(opts) {
    ctx.lessonsRegistry = (opts && opts.lessonsRegistry) || null;
    ctx.scriptData = (opts && opts.scriptData) || null;
    ctx.appVer = (opts && opts.appVer) || "3.2.0";
    ctx.onProfileChange = (opts && opts.onProfileChange) || null;
    ctx.onJump = (opts && opts.onJump) || null;
    ctx.getDisplayPrefs = (opts && opts.getDisplayPrefs) || null;
    ctx.stopAppAudio = (opts && opts.stopAppAudio) || null;
    ctx.isVoiceOn = (opts && opts.isVoiceOn) || null;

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
      calmPace: ["off", "gentle", "full"].includes(String(prefs.calmPace)) ? String(prefs.calmPace) : (p.prefs.calmPace || "off"),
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

  function dismissGardenToast() {
    if (ctx.toastTimer) {
      clearTimeout(ctx.toastTimer);
      ctx.toastTimer = null;
    }
    const toast = document.getElementById("journey-garden-toast");
    if (!toast) return;
    toast.classList.remove("is-visible");
    toast.classList.add("hidden");
  }

  function showGardenToast({ img, title, sub, actionLabel, onAction }) {
    const toast = document.getElementById("journey-garden-toast");
    if (!toast) return;
    if (ctx.toastTimer) {
      clearTimeout(ctx.toastTimer);
      ctx.toastTimer = null;
    }
    const actionHtml = actionLabel
      ? `<button type="button" class="jgt-action" id="jgt-action-btn">${escapeHtml(actionLabel)}</button>`
      : "";
    toast.innerHTML = `
      ${img ? `<img class="jgt-img" src="${escapeHtml(img)}" alt="" />` : ""}
      <div class="jgt-text">
        <p class="jgt-title">${escapeHtml(title || "")}</p>
        ${sub ? `<p class="jgt-sub">${escapeHtml(sub)}</p>` : ""}
      </div>
      ${actionHtml}
    `;
    toast.classList.remove("hidden");
    void toast.offsetWidth;
    toast.classList.add("is-visible");

    toast.onclick = (ev) => {
      if (ev.target && ev.target.closest && ev.target.closest("#jgt-action-btn")) return;
      dismissGardenToast();
    };

    const actBtn = document.getElementById("jgt-action-btn");
    if (actBtn && typeof onAction === "function") {
      actBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        dismissGardenToast();
        onAction();
      });
    }

    ctx.toastTimer = setTimeout(() => {
      dismissGardenToast();
    }, 4000);
  }

  function recordEffort(effortKey) {
    if (!effortKey) return false;
    const p = getActiveProfile();
    p.effortKeys = p.effortKeys || {};
    if (p.effortKeys[effortKey]) return false;
    const beforeMarigolds = getMarigoldClusters(p);
    p.effortKeys[effortKey] = true;
    touchActiveDay(p);
    evaluateMilestones(p);
    saveStore();
    updateUnreadDot();
    const afterMarigolds = getMarigoldClusters(p);
    if (afterMarigolds > beforeMarigolds) {
      showGardenToast({
        img: resolveJourneyAsset("journey_assets/treehouse/marigold_1.png"),
        title: "A Marigold bloomed!",
        sub: `${afterMarigolds} / 9 in your Treehouse`,
      });
    }
    return true;
  }

  function recordSayIt(effortKey) {
    const p = getActiveProfile();
    const beforeBirds = getBirdCount(p);
    const beforeMarigolds = getMarigoldClusters(p);
    p.sayItCount = (p.sayItCount || 0) + 1;
    p.effortKeys = p.effortKeys || {};
    if (effortKey && !p.effortKeys[effortKey]) {
      p.effortKeys[effortKey] = true;
    }
    touchActiveDay(p);
    const newlyUnlocked = evaluateMilestones(p);
    saveStore();
    updateUnreadDot();
    const afterBirds = getBirdCount(p);
    const afterMarigolds = getMarigoldClusters(p);
    if (newlyUnlocked.length > 0) {
      showGardenToast({
        img: resolveJourneyAsset(getStampAssetPath("envelope", "journey_assets/stamps/envelope_sealed.png")),
        title: "New Postcard from Silly Duck & Bird!",
        sub: newlyUnlocked[0].title_en,
        actionLabel: "Open \u2709",
        onAction: () => openPostcardReveal(newlyUnlocked, { isNew: true }),
      });
    } else if (afterBirds > beforeBirds) {
      showGardenToast({
        img: resolveJourneyAsset("journey_assets/treehouse/bird_1.png"),
        title: "A Calling Bird arrived!",
        sub: `${afterBirds} / 4 in your Treehouse`,
      });
    } else if (afterMarigolds > beforeMarigolds) {
      showGardenToast({
        img: resolveJourneyAsset("journey_assets/treehouse/marigold_1.png"),
        title: "A Marigold bloomed!",
        sub: `${afterMarigolds} / 9 in your Treehouse`,
      });
    }
    return newlyUnlocked;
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
    let stampKey = "quiz";
    let newlyStamped = false;
    let treehouseHint = "";
    let earnedKeepsake = null;
    let earnedLantern = null;
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const thKeepsakes = (ctx.data && ctx.data.treehouse && Array.isArray(ctx.data.treehouse.keepsakes)
      ? ctx.data.treehouse.keepsakes
      : []);
    const bookMeta = getAvailableBooks().find((b) => b.id === bookId);
    const bookNumLabel = bookMeta ? `Book ${bookMeta.book_number}` : "Book";

    if (mode === "vocab" && bookId) {
      stampKey = "words";
      p.completedModes[bookId] = p.completedModes[bookId] || {};
      newlyStamped = !p.completedModes[bookId].words;
      p.completedModes[bookId].words = true;
      stampLabel = newlyStamped ? `Passport Stamped · ${bookNumLabel} Words` : `${bookNumLabel} Words Stamp Earned`;
      const ec = getEffortCount(p);
      const nextTh = getMarigoldThresholds().find((t) => t > ec);
      if (typeof nextTh === "number") {
        const rem = nextTh - ec;
        treehouseHint = `${rem} more active ${rem === 1 ? "try" : "tries"} to bloom the next marigold!`;
      } else {
        treehouseHint = "";
      }
    } else if (mode === "readaloud" && bookId) {
      const lv = ["1", "2", "3"].includes(String(storyLevel)) ? String(storyLevel) : "1";
      stampKey = lv === "3" ? "story_l3" : lv === "2" ? "story_l2" : "story_l1";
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
        const thKs = thKeepsakes.find((k) => k.book_id === bookId);
        earnedKeepsake = {
          ...ks,
          bookNumber: bookMeta ? bookMeta.book_number : "",
          imgPath: thKs && thKs.file ? `journey_assets/treehouse/${thKs.file}` : "",
        };
        treehouseHint = `Earned for your Treehouse: ${ks.keepsake_en}!`;
      } else if (newlyStamped && lv === "2") {
        treehouseHint = "Your Story stamp grew a leafy Level 2 ring!";
      } else if (newlyStamped && lv === "3") {
        treehouseHint = "Your Story stamp bloomed a golden Level 3 marigold ring!";
      }
    } else if ((mode === "quiz-1" || mode === "quiz-2") && bookId) {
      stampKey = "quiz";
      const lv = mode === "quiz-2" ? "2" : "1";
      p.completedModes[bookId] = p.completedModes[bookId] || {};
      p.completedModes[bookId].quiz = p.completedModes[bookId].quiz || {};
      newlyStamped = !p.completedModes[bookId].quiz[lv];
      p.completedModes[bookId].quiz[lv] = true;
      stampLabel = newlyStamped
        ? `Passport Stamped · ${bookNumLabel} Quiz L${lv}`
        : `${bookNumLabel} Quiz L${lv} Stamp Earned`;
    } else if (mode === "script-build" && scriptId) {
      stampKey = "script";
      const wasDone = isScriptFinished(p, scriptId);
      p.completedScripts[scriptId] = p.completedScripts[scriptId] || {};
      newlyStamped = !p.completedScripts[scriptId].build;
      p.completedScripts[scriptId].build = true;
      const sl = getAvailableScripts().find((s) => s.id === scriptId);
      const ln = sl ? `Lesson ${sl.lesson_number}` : "Script";
      stampLabel = newlyStamped ? `Script Sealed · ${ln} Built` : `${ln} Script Seal Earned`;
      if (!wasDone) {
        const firstLetter = (sl && sl.letters && sl.letters[0]) || {};
        const glyph = (sl && sl.summary_letters && sl.summary_letters[0]) || firstLetter.char || (sl ? String(sl.lesson_number) : "अ");
        earnedLantern = {
          scriptId,
          lessonNumber: sl ? sl.lesson_number : "",
          letter: glyph,
          imgPath: "journey_assets/treehouse/lantern_blank.png",
        };
        treehouseHint = "A new Letter Lantern lit up in your Treehouse!";
      }
    } else if (mode === "quiz-3" && scriptId) {
      stampKey = "script";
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
      if (!wasDone) {
        const firstLetter = (sl && sl.letters && sl.letters[0]) || {};
        const glyph = (sl && sl.summary_letters && sl.summary_letters[0]) || firstLetter.char || (sl ? String(sl.lesson_number) : "अ");
        earnedLantern = {
          scriptId,
          lessonNumber: sl ? sl.lesson_number : "",
          letter: glyph,
          imgPath: "journey_assets/treehouse/lantern_blank.png",
        };
        treehouseHint = "A new Letter Lantern lit up in your Treehouse!";
      }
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
      mode,
      bookId: bookId || "",
      scriptId: scriptId || "",
      storyLevel: ["1", "2", "3"].includes(String(storyLevel)) ? String(storyLevel) : "1",
      stampKey,
      stampLabel,
      newlyStamped,
      treehouseHint,
      earnedKeepsake,
      earnedLantern,
      newMilestones,
    };
  }

  function postageIconForTrack(track) {
    if (track === "words") return "marigold";
    if (track === "rhythm") return "leaf";
    if (track === "script" || track === "all_script") return "moon";
    return "star";
  }

  function markOneMilestoneOpened(milestoneId) {
    if (!milestoneId) return;
    const p = getActiveProfile();
    p.unlockedMilestones = p.unlockedMilestones || {};
    const entry = p.unlockedMilestones[milestoneId];
    if (entry && (!entry.opened || !entry.announced)) {
      entry.opened = true;
      entry.announced = true;
      saveStore();
      updateUnreadDot();
    }
  }

  function hasOpenPostcard() {
    const modal = document.getElementById("postcard-modal");
    return Boolean(modal && !modal.classList.contains("hidden"));
  }

  function hasOpenModal() {
    const em = document.getElementById("earned-modal");
    return Boolean((em && !em.classList.contains("hidden")) || hasOpenPostcard());
  }

  function finishEarnedModal(triggerPostcards) {
    const modal = document.getElementById("earned-modal");
    if (modal) modal.classList.add("hidden");
    const cb = ctx.emOnContinue;
    ctx.emOnContinue = null;
    if (Array.isArray(triggerPostcards) && triggerPostcards.length > 0) {
      openPostcardReveal(triggerPostcards, { isNew: true, onDone: cb });
      return;
    }
    if (typeof cb === "function") cb();
  }

  function closeEarnedModal() {
    finishEarnedModal(null);
  }

  function openEarnedReveal(res, onContinue) {
    const modal = document.getElementById("earned-modal");
    const body = document.getElementById("em-modal-body");
    if (!modal || !body || !res) {
      if (typeof onContinue === "function") onContinue();
      return;
    }
    stopJourneyAudio();
    dismissGardenToast();
    ctx.emOnContinue = typeof onContinue === "function" ? onContinue : null;

    let heroHtml = "";
    let kicker = "PASSPORT STAMP";
    let title = res.stampLabel || "Passport Stamped!";
    let sub = res.treehouseHint || "Checked off in your Marathi Passport!";
    let pill = "";

    if (res.earnedKeepsake && res.earnedKeepsake.imgPath) {
      const ks = res.earnedKeepsake;
      kicker = "TREEHOUSE KEEPSAKE";
      title = "Added to Your Treehouse!";
      sub = `${ks.keepsake_en || ""}${ks.bookNumber ? ` \u00b7 Book ${ks.bookNumber}` : ""}`;
      pill = `<span class="em-quiet-pill">\u2713 Checked off in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img" src="${escapeHtml(resolveJourneyAsset(ks.imgPath))}" alt="${escapeHtml(ks.keepsake_en || "")}" /></div>`;
    } else if (res.earnedLantern) {
      const lt = res.earnedLantern;
      kicker = "TREEHOUSE LANTERN";
      title = "New Letter Lantern!";
      sub = `Lesson ${lt.lessonNumber} lit up in your Treehouse`;
      pill = `<span class="em-quiet-pill">\u2713 Sealed in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap em-lantern-hero"><img class="em-hero-img em-lantern-img" src="${escapeHtml(resolveJourneyAsset(lt.imgPath))}" alt="" /><span class="em-lantern-letter">${escapeHtml(lt.letter)}</span></div>`;
    } else {
      const sk = res.stampKey || "quiz";
      const stampPath = getStampAssetPath(sk, `journey_assets/stamps/stamp_${sk}.png`);
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img em-stamp-hero" src="${escapeHtml(resolveJourneyAsset(stampPath))}" alt="" /></div>`;
    }

    const newMs = Array.isArray(res.newMilestones) ? res.newMilestones : [];
    const hasMs = newMs.length > 0;
    const ctaText = hasMs
      ? `Open New Postcard${newMs.length > 1 ? "s" : ""}! &#9993; &rarr;`
      : "Continue &rarr;";

    body.innerHTML = `
      <p class="em-kicker">${kicker}</p>
      ${heroHtml}
      <h2 id="em-title" class="em-title">${escapeHtml(title)}</h2>
      <p class="em-sub">${escapeHtml(sub)}</p>
      ${pill}
      <button type="button" class="pc-cta-btn em-cta-btn" id="em-btn-cta">${ctaText}</button>
    `;

    const ctaBtn = document.getElementById("em-btn-cta");
    if (ctaBtn) {
      ctaBtn.addEventListener("click", () => {
        if (hasMs) finishEarnedModal(newMs);
        else finishEarnedModal(null);
      });
    }

    modal.classList.remove("hidden");
  }

  function closePostcardModal() {
    stopJourneyAudio();
    const modal = document.getElementById("postcard-modal");
    if (modal) modal.classList.add("hidden");
    const cb = ctx.pcOnDone;
    ctx.pcOnDone = null;
    if (typeof cb === "function") cb();
  }

  function printPostcard(m) {
    const sheet = document.getElementById("postcard-print-sheet");
    if (!sheet || !m) return;
    const profile = getActiveProfile();
    const unlockedMeta = (profile.unlockedMilestones && profile.unlockedMilestones[m.id]) || {};
    const dateStr = formatShortDate(unlockedMeta.unlockedAt) || formatShortDate(localDateStr());
    const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
    const stampIcon = postageIconForTrack(m.track);
    const artSrc = m.art_file ? resolveJourneyAsset(m.art_file) : "";

    sheet.innerHTML = `
      <div class="pps-card">
        <div class="pps-top">
          <div>
            <p class="pps-kicker">MY JOURNEY POSTCARD &middot; ${escapeHtml(castLabel)}</p>
            <h1 class="pps-title">${escapeHtml(m.title_en)}</h1>
          </div>
          <div class="pps-stamp" aria-hidden="true">${iconSvg(stampIcon, 28)}</div>
        </div>
        ${artSrc ? `<div class="pps-art-wrap"><img class="pps-art" src="${escapeHtml(artSrc)}" alt="${escapeHtml(m.title_en)}" /></div>` : ""}
        <div class="pps-body">
          <p class="pps-mr">${escapeHtml(m.caption_mr)}</p>
          <p class="pps-translit">${escapeHtml(m.caption_translit)}</p>
          <p class="pps-en">${escapeHtml(m.caption_en)}</p>
        </div>
        <div class="pps-footer">
          <span class="pps-reader">For <strong>${escapeHtml(profile.name)}</strong> &middot; ${escapeHtml(dateStr)}</span>
          <span class="pps-credit">By Sukhada Fadnavis &middot; Maya and Leo Learn Marathi</span>
        </div>
      </div>
    `;

    const img = sheet.querySelector("img");
    const firePrint = () => {
      try {
        window.print();
      } catch (_) {}
    };
    if (img && !img.complete) {
      img.addEventListener("load", firePrint, { once: true });
      img.addEventListener("error", firePrint, { once: true });
    } else {
      setTimeout(firePrint, 60);
    }
  }

  function applyPostcardFlipState(flipped) {
    ctx.pcFlipped = Boolean(flipped);
    const inner = document.getElementById("pc-flip-inner");
    if (!inner) return;
    inner.classList.toggle("is-flipped", ctx.pcFlipped);
    const front = inner.querySelector(".pc-flip-face-front");
    const back = inner.querySelector(".pc-flip-face-back");
    if (front) front.setAttribute("aria-hidden", String(ctx.pcFlipped));
    if (back) back.setAttribute("aria-hidden", String(!ctx.pcFlipped));
  }

  function renderPostcardModal() {
    const body = document.getElementById("pc-modal-body");
    if (!body || !ctx.pcQueue || !ctx.pcQueue.length) return;
    const m = ctx.pcQueue[ctx.pcIndex] || ctx.pcQueue[0];
    const profile = getActiveProfile();
    const total = ctx.pcQueue.length;
    const hasNext = ctx.pcIndex < total - 1;
    const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
    const prefs = readDisplayPrefs();
    const envSrc = resolveJourneyAsset(getStampAssetPath("envelope", "journey_assets/stamps/envelope_sealed.png"));
    const postageSrc = resolveJourneyAsset(getStampAssetPath("postage", "journey_assets/stamps/postage_stamp.png"));
    const envKicker = `&#10022; NEW MAIL${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const kickerText = `${ctx.pcIsNew ? "&#10022; NEW POSTCARD" : "MY POSTCARD"}${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const ctaText = hasNext ? "Next Postcard &rarr;" : ctx.pcIsNew ? "Keep in My Postcards &#10003;" : "Done";
    const artSrc = m.art_file ? resolveJourneyAsset(m.art_file) : "";
    const audioSrc = m.audio_file ? resolveJourneyAsset(m.audio_file) : "";

    body.innerHTML = `
      <div class="pc-flip-scene">
        <div class="pc-flip-inner${ctx.pcFlipped ? " is-flipped" : ""}" id="pc-flip-inner">
          <div class="pc-flip-face pc-flip-face-front" aria-hidden="${ctx.pcFlipped ? "true" : "false"}">
            <div class="pc-envelope-card" id="pc-envelope-trigger" role="button" tabindex="0" aria-label="Tap to open envelope from ${escapeHtml(castLabel)}">
              <div class="pc-env-art-box">
                <img class="pc-env-img" src="${escapeHtml(envSrc)}" alt="" draggable="false" />
                <img class="pc-env-postage" src="${escapeHtml(postageSrc)}" alt="" draggable="false" />
              </div>
              <div class="pc-env-overlay">
                <span class="pc-env-kicker">${envKicker}</span>
                <div class="pc-env-address">
                  <p class="pc-env-line"><span class="pc-env-lbl">To:</span> <strong>${escapeHtml(profile.name)}</strong></p>
                  <p class="pc-env-line"><span class="pc-env-lbl">From:</span> ${escapeHtml(castLabel)}</p>
                </div>
              </div>
              <span class="pc-env-open-pill">Tap to open envelope &#9993;</span>
            </div>
          </div>
          <div class="pc-flip-face pc-flip-face-back" aria-hidden="${ctx.pcFlipped ? "false" : "true"}">
            <div class="pc-card-frame">
              <div class="pc-top-row">
                <div class="pc-top-left">
                  <p class="pc-kicker">${kickerText}</p>
                  <p class="pc-from">From ${escapeHtml(castLabel)}</p>
                </div>
                <img class="pc-postage-img" src="${escapeHtml(postageSrc)}" alt="" draggable="false" />
              </div>
              ${
                artSrc
                  ? `<div class="pc-art-wrap"><img class="pc-front-art" src="${escapeHtml(artSrc)}" alt="${escapeHtml(m.title_en)}" /></div>`
                  : ""
              }
              <div class="pc-rule"></div>
              <h2 id="pc-modal-title" class="pc-modal-title">${escapeHtml(m.title_en)}</h2>
              <p class="pc-modal-mr">${escapeHtml(m.caption_mr)}</p>
              ${prefs.showPhonetic ? `<p class="pc-modal-translit">${escapeHtml(m.caption_translit)}</p>` : ""}
              ${prefs.showEnglish ? `<p class="pc-modal-en">${escapeHtml(m.caption_en)}</p>` : ""}
              <div class="pc-actions-row">
                ${
                  audioSrc
                    ? `<button type="button" class="speak-btn pc-listen-btn" id="pc-btn-listen"><span aria-hidden="true">&#128266;</span> Listen</button>`
                    : ""
                }
                <button type="button" class="pc-print-btn" id="pc-btn-print"><span aria-hidden="true">&#128424;</span> Print</button>
                <button type="button" class="pc-print-btn pc-flip-btn" id="pc-btn-flip"><span aria-hidden="true">&#8634;</span> Flip</button>
              </div>
            </div>
            <button type="button" class="pc-cta-btn" id="pc-btn-cta">${ctaText}</button>
          </div>
        </div>
      </div>
    `;

    const envTrigger = document.getElementById("pc-envelope-trigger");
    if (envTrigger) {
      const openFlip = () => applyPostcardFlipState(true);
      envTrigger.addEventListener("click", openFlip);
      envTrigger.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          openFlip();
        }
      });
    }

    const flipBtn = document.getElementById("pc-btn-flip");
    if (flipBtn) {
      flipBtn.addEventListener("click", () => {
        stopJourneyAudio();
        applyPostcardFlipState(!ctx.pcFlipped);
      });
    }

    const listenBtn = document.getElementById("pc-btn-listen");
    if (listenBtn && audioSrc) {
      listenBtn.addEventListener("click", () => {
        playJourneyAudio(audioSrc, listenBtn);
      });
    }

    const printBtn = document.getElementById("pc-btn-print");
    if (printBtn) {
      printBtn.addEventListener("click", () => {
        printPostcard(m);
      });
    }

    const ctaBtn = document.getElementById("pc-btn-cta");
    if (ctaBtn) {
      ctaBtn.addEventListener("click", () => {
        stopJourneyAudio();
        if (hasNext) {
          ctx.pcIndex += 1;
          ctx.pcFlipped = !ctx.pcIsNew;
          const nextM = ctx.pcQueue[ctx.pcIndex];
          if (nextM) markOneMilestoneOpened(nextM.id);
          renderPostcardModal();
        } else {
          closePostcardModal();
          if (typeof renderJourneyPanel === "function") renderJourneyPanel();
        }
      });
    }
  }

  function openPostcardReveal(milestonesList, opts) {
    const modal = document.getElementById("postcard-modal");
    if (!modal || !Array.isArray(milestonesList) || milestonesList.length === 0) {
      if (opts && typeof opts.onDone === "function") opts.onDone();
      return;
    }
    stopJourneyAudio();
    dismissGardenToast();
    ctx.pcQueue = milestonesList.slice();
    ctx.pcIndex = 0;
    ctx.pcIsNew = !(opts && opts.isNew === false);
    ctx.pcFlipped = !ctx.pcIsNew;
    ctx.pcOnDone = opts && typeof opts.onDone === "function" ? opts.onDone : null;
    markOneMilestoneOpened(ctx.pcQueue[0].id);
    renderPostcardModal();
    modal.classList.remove("hidden");
  }

  function getActiveSlotForMode(mode) {
    if (mode === "vocab") return "words";
    if (mode === "readaloud") return "story";
    if (mode === "quiz-1" || mode === "quiz-2" || mode === "quiz-3") return "quiz";
    if (mode === "script-build") return "script";
    return "";
  }

  function renderCompleteBanner(result, opts) {
    const el = document.getElementById("complete-journey-banner");
    if (!el) return;
    if (!result) {
      el.classList.add("hidden");
      el.innerHTML = "";
      return;
    }

    const isRerender = Boolean(opts && opts.isRerender);
    const skipModal = Boolean(opts && opts.skipModal);
    const profile = getActiveProfile();
    let stripHtml = "";

    if (result.bookId) {
      const bookMeta = getAvailableBooks().find((b) => b.id === result.bookId);
      const bm = profile.completedModes[result.bookId] || {};
      const wordsDone = Boolean(bm.words);
      const storyMax = getMaxStoryLevel(profile, result.bookId);
      const storyStatus = storyMax === 3 ? "l3" : storyMax === 2 ? "l2" : storyMax === 1 ? "l1" : "off";
      const quizObj = bm.quiz || {};
      const quizLevels = ["1", "2", "3"].filter((lv) => Boolean(quizObj[lv]));
      const quizDone = quizLevels.length > 0;
      const pairedScriptId = pickPairedScriptId(result.bookId);
      const scriptDone = isScriptFinished(profile, pairedScriptId);
      const seenCnt = Object.keys(profile.seenWords[result.bookId] || {}).length;
      const activeSlot = getActiveSlotForMode(result.mode);
      const headLabel = bookMeta ? `BOOK ${bookMeta.book_number} &middot; ${escapeHtml(bookMeta.title_mr)}` : "BOOK PROGRESS";
      const countBadge = bookMeta && seenCnt > 0 ? `<span class="cj-strip-badge">${seenCnt}/${bookMeta.word_count} words</span>` : "";

      const slotHtml = (slotKey, label, kind, status, levelTag) => {
        const isJust = activeSlot === slotKey;
        const cls = [
          "cj-stamp-item",
          status !== "off" ? "is-done" : "",
          isJust && !isRerender ? "is-just-stamped" : "",
        ]
          .filter(Boolean)
          .join(" ");
        const badge = isJust
          ? `<span class="cj-new-tag">${result.newlyStamped ? "&#10003; New!" : "&#10003; Stamped"}</span>`
          : "";
        return `<div class="${cls}">${stampArtHtml(kind, status, levelTag)}<span class="cj-stamp-lbl">${label}</span>${badge}</div>`;
      };

      stripHtml = `
        <div class="cj-book-strip">
          <div class="cj-strip-head">
            <span class="cj-strip-title">${headLabel}</span>
            ${countBadge}
          </div>
          <div class="cj-stamp-row">
            ${slotHtml("words", "Words", "words", wordsDone ? "on" : "off", "")}
            ${slotHtml("story", "Story", "story", storyStatus, storyMax > 0 ? `L${storyMax}` : "")}
            ${slotHtml("quiz", "Quiz", "quiz", quizDone ? "on" : "off", quizDone ? `L${quizLevels[quizLevels.length - 1]}` : "")}
            ${slotHtml("script", "Script", "script", scriptDone ? "on" : "off", "")}
          </div>
          ${result.treehouseHint ? `<p class="cj-th-hint">${escapeHtml(result.treehouseHint)}</p>` : ""}
        </div>
      `;
    } else if (result.scriptId) {
      const sl = getAvailableScripts().find((s) => s.id === result.scriptId);
      const sc = profile.completedScripts[result.scriptId] || {};
      const done = Boolean(sc.build || sc.quiz);
      const letter = (sl && sl.summary_letters && sl.summary_letters[0]) || (sl ? String(sl.lesson_number) : "अ");
      const subMark = sc.build && sc.quiz ? "Build + Quiz" : sc.build ? "Built" : sc.quiz ? "Quiz" : "Script";
      const lessonLbl = sl ? `Lesson ${sl.lesson_number} &middot; ${escapeHtml(subMark)}` : escapeHtml(subMark);
      stripHtml = `
        <div class="cj-script-strip">
          <div class="cj-script-seal-wrap${!isRerender ? " is-just-stamped" : ""}">
            ${scriptSealHtml(letter, done, "cj-seal-lg")}
            <div class="cj-script-seal-info">
              <span class="cj-strip-title">${lessonLbl}</span>
              <span class="cj-new-tag">${result.newlyStamped ? "&#10003; Sealed!" : "&#10003; Script Sealed"}</span>
            </div>
          </div>
          ${result.treehouseHint ? `<p class="cj-th-hint">${escapeHtml(result.treehouseHint)}</p>` : ""}
        </div>
      `;
    } else {
      stripHtml = `
        <div class="cj-stamp-pill${result.newlyStamped && !isRerender ? " is-fresh" : ""}">
          <span class="cj-stamp-icon">${stampArtHtml("quiz", "on")}</span>
          <span class="cj-stamp-text">${escapeHtml(result.stampLabel || "Passport Stamped!")}</span>
        </div>
        ${result.treehouseHint ? `<p class="cj-th-hint">${escapeHtml(result.treehouseHint)}</p>` : ""}
      `;
    }

    const newMs = Array.isArray(result.newMilestones) ? result.newMilestones : [];
    const reopenBtnHtml =
      newMs.length > 0
        ? `<button type="button" class="cj-reopen-pc-btn" id="cj-reopen-pc">&#9993; View Postcard${newMs.length > 1 ? "s" : ""} Again</button>`
        : "";

    el.innerHTML = `${stripHtml}${reopenBtnHtml}`;
    el.classList.remove("hidden");

    const reopenBtn = document.getElementById("cj-reopen-pc");
    if (reopenBtn) {
      reopenBtn.addEventListener("click", () => {
        openPostcardReveal(newMs, { isNew: false });
      });
    }

    if (newMs.length > 0 && !skipModal) {
      if (!isRerender) {
        openPostcardReveal(newMs, { isNew: true });
      } else {
        const pcModal = document.getElementById("postcard-modal");
        if (pcModal && !pcModal.classList.contains("hidden")) {
          renderPostcardModal();
        }
      }
    }
  }

  function refreshDisplayPrefs() {
    const pcModal = document.getElementById("postcard-modal");
    if (pcModal && !pcModal.classList.contains("hidden")) {
      renderPostcardModal();
    }
    if (ctx.activeSubTab === "postcards") {
      renderJourneyPanel();
    }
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
    setProfileCalmPace,
    recordWordSeen,
    recordPageDone,
    recordEffort,
    recordSayIt,
    recordScriptStep,
    recordModeComplete,
    renderCompleteBanner,
    refreshDisplayPrefs,
    openEarnedReveal,
    closeEarnedModal,
    openPostcardReveal,
    closePostcardModal,
    hasOpenPostcard,
    hasOpenModal,
    stopAudio: stopJourneyAudio,
    markMilestonesSeen,
    render: renderJourneyPanel,
    openSubTab,
    openProfileModal,
    closeProfileModal,
    exportBackupCode,
    importBackupCode,
  };
})();
