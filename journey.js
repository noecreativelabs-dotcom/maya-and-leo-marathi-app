/* ==========================================================================
   Maya and Leo Learn Marathi — My Journey Engine (Wave 2.2 · v3.4.1)
   Self-contained module for:
   - Fresh v2 multi-profile localStorage (`maya_leo_marathi_journey_v2`)
   - ZERO inheritance from legacy `maya_leo_marathi_progress_v1`
   - Up to 3 local profiles + UTF-8 safe Backup/Restore (code & JSON file)
   - Live interactive watercolor Treehouse (default tab: Duck, Keepsakes, Lanterns, Garden Blooms, Birds)
   - Storybook Passport (watercolor stamp PNGs + Devanagari wax seals + L1→L2→L3 + Paint Colors mode)
   - Effort-gated floating garden toast (`effortKeys`, zero passive-Next farming)
   - Option A "Just Earned!" reveal modal with calm 3-choice color/style picker
   - Illustrated, voiced & printable Milestone Postcards (pc-01..pc-15) with sealed envelope 3D flip + 3 stamp/frame themes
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
    appVer: "3.4.1",
    storageKey: FALLBACK_STORAGE_KEY,
    maxProfiles: MAX_PROFILES_FALLBACK,
    store: null,
    activeSubTab: "treehouse", // treehouse | wordtree | passport | postcards
    wtSelectedKey: null,
    passportPaintMode: false,
    onProfileChange: null,
    onJump: null,
    getDisplayPrefs: null,
    stopAppAudio: null,
    isVoiceOn: null,
    activeAudio: null,
    activeAudioBtn: null,
    thCaptionHtml: "",
    thSelected: null,
    toastTimer: null,
    pcQueue: [],
    pcIndex: 0,
    pcIsNew: true,
    pcFlipped: false,
    pcOnDone: null,
    emOnContinue: null,
    emOnSwatch: null,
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

  function resolveBookAsset(bookId, relPath) {
    if (!bookId || !relPath) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.assets) {
      const key = `${bookId}::${relPath}`;
      if (bundle.assets[key]) return bundle.assets[key];
      if (bundle.assets[relPath]) return bundle.assets[relPath];
    }
    const lessons = (ctx.lessonsRegistry && ctx.lessonsRegistry.lessons) || [];
    const meta = lessons.find((l) => l.id === bookId);
    const base = meta && meta.asset_base ? meta.asset_base : `../projects/${bookId}/`;
    return withVer(base + relPath);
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

  function defaultRewardStyles() {
    return {
      stamps: {},
      seals: {},
      keepsakes: {},
      lanterns: {},
      garden: {},
      postcards: {},
      unpickedBlooms: {},
    };
  }

  function cleanStringMap(raw) {
    const out = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach((k) => {
        if (typeof raw[k] === "string" && raw[k]) out[k] = raw[k];
      });
    }
    return out;
  }

  function cleanBoolMap(raw) {
    const out = {};
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      Object.keys(raw).forEach((k) => {
        if (raw[k] === true) out[k] = true;
      });
    }
    return out;
  }

  function normalizeWordTreeKey(mr) {
    return String(mr == null ? "" : mr)
      .replace(/[!?.।,;:"'“”‘’]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function cleanWordTreeMap(raw) {
    const out = {};
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
    const entries = [];
    Object.keys(raw).forEach((rawKey) => {
      const val = raw[rawKey];
      if (!val || typeof val !== "object" || Array.isArray(val)) return;
      const mr = String(val.mr == null ? "" : val.mr).trim();
      const key = normalizeWordTreeKey(mr || rawKey);
      const bookId = String(val.bookId == null ? "" : val.bookId).trim();
      const audioSlug = String(val.audioSlug == null ? "" : val.audioSlug).trim();
      if (!key || !mr || !bookId || !audioSlug) return;
      const rawOrder = Number(val.order);
      const hasValidOrder = Number.isFinite(rawOrder) && Math.floor(rawOrder) >= 1;
      const rawBookNum = Number(val.bookNumber);
      const bookNumber = Number.isFinite(rawBookNum) && rawBookNum >= 0 ? Math.floor(rawBookNum) : 0;
      const addedAtRaw = String(val.addedAt == null ? "" : val.addedAt).trim();
      const addedAt = /^\d{4}-\d{2}-\d{2}$/.test(addedAtRaw) ? addedAtRaw : "";
      entries.push({
        key,
        mr,
        phonetic: String(val.phonetic == null ? "" : val.phonetic),
        en: String(val.en == null ? "" : val.en),
        bookId,
        bookNumber,
        audioSlug,
        imageRel: String(val.imageRel == null ? "" : val.imageRel),
        addedAt,
        order: hasValidOrder ? Math.floor(rawOrder) : 0,
      });
    });
    let maxOrder = entries.reduce((m, e) => (e.order > m ? e.order : m), 0);
    entries.forEach((e) => {
      if (out[e.key]) return;
      const finalOrder = e.order > 0 ? e.order : ++maxOrder;
      out[e.key] = {
        mr: e.mr,
        phonetic: e.phonetic,
        en: e.en,
        bookId: e.bookId,
        bookNumber: e.bookNumber,
        audioSlug: e.audioSlug,
        imageRel: e.imageRel,
        addedAt: e.addedAt,
        order: finalOrder,
      };
    });
    return out;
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
      wordTree: {},
      memoryRounds: 0,
      effortKeys: {},
      activeDays: [],
      unlockedMilestones: {},
      rewardStyles: defaultRewardStyles(),
    };
  }

  function normalizeProfile(p) {
    const base = makeEmptyProfile(p || { id: "p1", name: "Reader 1", icon: "marigold" });
    if (!p || typeof p !== "object") return base;
    const rawPrefs = p.prefs && typeof p.prefs === "object" ? p.prefs : {};
    const hp = rawPrefs.highlightPrefs && typeof rawPrefs.highlightPrefs === "object" ? rawPrefs.highlightPrefs : {};
    const rs = p.rewardStyles && typeof p.rewardStyles === "object" && !Array.isArray(p.rewardStyles) ? p.rewardStyles : {};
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
      wordTree: cleanWordTreeMap(p.wordTree),
      memoryRounds: Number.isFinite(Number(p.memoryRounds)) && Number(p.memoryRounds) >= 0 ? Math.floor(Number(p.memoryRounds)) : 0,
      effortKeys: p.effortKeys && typeof p.effortKeys === "object" && !Array.isArray(p.effortKeys) ? p.effortKeys : {},
      activeDays: Array.isArray(p.activeDays)
        ? Array.from(new Set(p.activeDays.filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(String(x))))).sort()
        : [],
      unlockedMilestones: p.unlockedMilestones && typeof p.unlockedMilestones === "object" ? p.unlockedMilestones : {},
      rewardStyles: {
        stamps: cleanStringMap(rs.stamps),
        seals: cleanStringMap(rs.seals),
        keepsakes: cleanStringMap(rs.keepsakes),
        lanterns: cleanStringMap(rs.lanterns),
        garden: cleanStringMap(rs.garden),
        postcards: cleanStringMap(rs.postcards),
        unpickedBlooms: cleanBoolMap(rs.unpickedBlooms),
      },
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

  function ensureRewardStyles(profile) {
    if (!profile.rewardStyles || typeof profile.rewardStyles !== "object") {
      profile.rewardStyles = defaultRewardStyles();
    }
    const rs = profile.rewardStyles;
    ["stamps", "seals", "keepsakes", "lanterns", "garden", "postcards", "unpickedBlooms"].forEach((k) => {
      if (!rs[k] || typeof rs[k] !== "object") rs[k] = {};
    });
    return rs;
  }

  function getRewardChoicesRoot() {
    return (ctx.data && ctx.data.reward_choices) || {};
  }

  function getStampPalette(stampKey) {
    const palettes = getRewardChoicesRoot().stamp_palettes || {};
    const arr = palettes[stampKey];
    if (Array.isArray(arr) && arr.length) return arr;
    return [
      { id: "classic", mr: "पिवळा", en: "Gold", hex: "#D99B32", file: getStampAssetPath(stampKey, `journey_assets/stamps/stamp_${stampKey}.png`) },
    ];
  }

  function getSealPalette() {
    const arr = getRewardChoicesRoot().seal_palette;
    if (Array.isArray(arr) && arr.length) return arr;
    return [
      { id: "classic", mr: "लाल", en: "Red", hex: "#B85545", file: getStampAssetPath("seal_bg", "journey_assets/stamps/seal_crimson_bg.png"), letter_color: "#9E3436" },
    ];
  }

  function getGardenPalette() {
    const arr = getRewardChoicesRoot().garden_palette;
    if (Array.isArray(arr) && arr.length) return arr;
    return [
      { id: "gold", mr: "पिवळा", en: "Marigold", hex: "#E09A2B", files: ["marigold_1.png", "marigold_2.png"] },
    ];
  }

  function getLanternPalette() {
    const arr = getRewardChoicesRoot().lantern_palette;
    if (Array.isArray(arr) && arr.length) return arr;
    return [
      { id: "gold", mr: "पिवळा", en: "Gold", hex: "#E6B452", file: "lantern_blank.png" },
    ];
  }

  function getKeepsakePalette(bookId) {
    const kp = getRewardChoicesRoot().keepsake_palettes || {};
    const arr = kp[bookId];
    return Array.isArray(arr) && arr.length ? arr : [];
  }

  function getPostcardPalette() {
    const arr = getRewardChoicesRoot().postcard_palette;
    if (Array.isArray(arr) && arr.length) return arr;
    return [
      {
        id: "gold",
        mr: "पिवळा",
        en: "Marigold",
        hex: "#D49B35",
        postage: getStampAssetPath("postage", "journey_assets/stamps/postage_stamp.png"),
        envelope: getStampAssetPath("envelope", "journey_assets/stamps/envelope_sealed.png"),
      },
    ];
  }

  function pickPaletteOption(palette, id) {
    if (!Array.isArray(palette) || !palette.length) return null;
    if (id) {
      const hit = palette.find((x) => x && x.id === id);
      if (hit) return hit;
    }
    return palette[0];
  }

  function getChoiceStyle(profile, bucket, key) {
    const rs = ensureRewardStyles(profile || getActiveProfile());
    return (rs[bucket] && rs[bucket][key]) || "";
  }

  function setChoiceStyle(bucket, key, variantId) {
    if (!bucket || !key || !variantId) return;
    const p = getActiveProfile();
    const rs = ensureRewardStyles(p);
    rs[bucket][key] = String(variantId);
    if (bucket === "garden") {
      delete rs.unpickedBlooms[String(key)];
    }
    saveStore();
  }

  function resolveStampAsset(stampKey, variantId) {
    const pal = getStampPalette(stampKey);
    const opt = pickPaletteOption(pal, variantId);
    return (opt && opt.file) || getStampAssetPath(stampKey, `journey_assets/stamps/stamp_${stampKey}.png`);
  }

  function resolveSealVariant(variantId) {
    const pal = getSealPalette();
    return (
      pickPaletteOption(pal, variantId) || {
        id: "classic",
        file: getStampAssetPath("seal_bg", "journey_assets/stamps/seal_crimson_bg.png"),
        letter_color: "#9E3436",
      }
    );
  }

  function resolveGardenBloomAsset(slotMeta, variantId) {
    const baseFile = (slotMeta && slotMeta.file) || "marigold_1.png";
    const isAltTwo = baseFile.includes("_2");
    const pal = getGardenPalette();
    const opt = pickPaletteOption(pal, variantId);
    const files = opt && Array.isArray(opt.files) && opt.files.length ? opt.files : [baseFile];
    return `journey_assets/treehouse/${files[isAltTwo && files.length > 1 ? 1 : 0]}`;
  }

  function resolveLanternAsset(variantId) {
    const pal = getLanternPalette();
    const opt = pickPaletteOption(pal, variantId);
    return `journey_assets/treehouse/${(opt && opt.file) || "lantern_blank.png"}`;
  }

  function resolveKeepsakeAsset(bookId, fallbackFile, variantId) {
    const pal = getKeepsakePalette(bookId);
    const opt = pickPaletteOption(pal, variantId);
    return `journey_assets/treehouse/${(opt && opt.file) || fallbackFile || "ks_01_cup.png"}`;
  }

  function resolvePostcardTheme(profile, milestoneId) {
    const pal = getPostcardPalette();
    const saved = getChoiceStyle(profile, "postcards", milestoneId);
    return pickPaletteOption(pal, saved) || pal[0];
  }

  function hasAnyEarnedPassportItem(profile) {
    const availBooks = getAvailableBooks();
    const availScripts = getAvailableScripts();
    const anyBook = availBooks.some((b) => {
      const bm = (profile.completedModes && profile.completedModes[b.id]) || {};
      const pairedScriptId = pickPairedScriptId(b.id);
      return (
        Boolean(bm.words) ||
        getMaxStoryLevel(profile, b.id) > 0 ||
        Boolean(bm.quiz && (bm.quiz["1"] || bm.quiz["2"] || bm.quiz["3"])) ||
        isScriptFinished(profile, pairedScriptId)
      );
    });
    if (anyBook) return true;
    return availScripts.some((s) => isScriptFinished(profile, s.id));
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

  function stampArtHtml(kind, status, levelTag, variantId) {
    const active = status !== "off";
    const key = stampArtKey(kind, status);
    const rawPath = active
      ? resolveStampAsset(key, variantId)
      : getStampAssetPath(key, `journey_assets/stamps/stamp_${key}.png`);
    const src = resolveJourneyAsset(rawPath);
    const tagCls = status === "l3" ? "jp-stamp-level is-l3" : "jp-stamp-level";
    const tagHtml = levelTag ? `<span class="${tagCls}">${escapeHtml(levelTag)}</span>` : "";
    return `<span class="jp-stamp-medallion${active ? " is-stamped" : " is-unstamped"}">
      <img class="jp-stamp-img${active ? "" : " is-unstamped"}" src="${escapeHtml(src)}" alt="" draggable="false" />
      ${tagHtml}
    </span>`;
  }

  function scriptSealHtml(letter, isDone, extraClass, variantId) {
    const sealVar = isDone
      ? resolveSealVariant(variantId)
      : { file: getStampAssetPath("seal_bg", "journey_assets/stamps/seal_crimson_bg.png"), letter_color: "" };
    const bgSrc = resolveJourneyAsset(sealVar.file);
    const letterStyle = isDone && sealVar.letter_color ? ` style="color:${escapeHtml(sealVar.letter_color)};"` : "";
    const cls = ["jp-seal-watercolor", isDone ? "is-done" : "is-unstamped", extraClass || ""].filter(Boolean).join(" ");
    return `<span class="${cls}">
      <img class="jp-seal-bg-img" src="${escapeHtml(bgSrc)}" alt="" draggable="false" />
      <span class="jp-seal-letter"${letterStyle}>${escapeHtml(letter)}</span>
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
    const rs = ensureRewardStyles(profile);
    const hasAnyEarned = hasAnyEarnedPassportItem(profile);
    if (!hasAnyEarned) ctx.passportPaintMode = false;
    const paintMode = Boolean(ctx.passportPaintMode && hasAnyEarned);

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

        const wordsVar = rs.stamps[`${book.id}:words`] || "";
        const storyVar = rs.stamps[`${book.id}:story`] || "";
        const quizVar = rs.stamps[`${book.id}:quiz`] || "";
        const scriptVar = rs.stamps[`${book.id}:script`] || "";

        const mkBtn = (slot, jump, done, kind, status, levelTag, variantId, lbl, extraAttrs) => {
          const isPaintTarget = paintMode && done;
          const cls = `jp-stamp-btn${done ? " is-done" : ""}${isPaintTarget ? " is-customizing" : ""}`;
          const paintAttr = isPaintTarget
            ? `data-paint-stamp="1" data-book-id="${escapeHtml(book.id)}" data-book-num="${escapeHtml(book.book_number)}" data-slot="${slot}" data-stamp-key="${stampArtKey(kind, status)}"`
            : `data-jump="${jump}" data-book-id="${escapeHtml(book.id)}"${extraAttrs || ""}`;
          const aria = isPaintTarget
            ? `Book ${book.book_number} ${lbl} — change stamp color`
            : `Book ${book.book_number} ${lbl}${done ? " completed" : " — start"}`;
          return `<button type="button" class="${cls}" ${paintAttr} aria-label="${escapeHtml(aria)}">
                ${stampArtHtml(kind, status, levelTag, variantId)}
                <span class="jp-stamp-lbl">${lbl}</span>
              </button>`;
        };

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
              ${mkBtn("words", "vocab", wordsDone, "words", wordsDone ? "on" : "off", "", wordsVar, "Words", "")}
              ${mkBtn("story", "story", storyMax > 0, "story", storyStatus, storyMax > 0 ? `L${storyMax}` : "", storyVar, "Story", "")}
              ${mkBtn("quiz", "quiz", quizDone, "quiz", quizDone ? "on" : "off", quizDone ? `L${quizLevels[quizLevels.length - 1]}` : "", quizVar, "Quiz", "")}
              ${mkBtn("script", "book-script", scriptDone, "script", scriptDone ? "on" : "off", "", scriptVar, "Script", ` data-script-id="${escapeHtml(pairedScriptId)}"`)}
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
        const sealVar = rs.seals[sl.id] || "";
        const isPaintTarget = paintMode && done;
        const attrs = isPaintTarget
          ? `data-paint-seal="1" data-script-id="${escapeHtml(sl.id)}" data-script-num="${escapeHtml(sl.lesson_number)}" data-glyph="${escapeHtml(letter)}"`
          : `data-jump="script" data-script-id="${escapeHtml(sl.id)}"`;
        const aria = isPaintTarget
          ? `Script Lesson ${sl.lesson_number} — change seal color`
          : `Script Lesson ${sl.lesson_number}: ${escapeHtml(sl.title_en)}${done ? " completed" : ""}`;
        return `
          <button type="button" class="jp-script-seal${done ? " is-done" : ""}${isPaintTarget ? " is-customizing" : ""}" ${attrs} aria-label="${aria}">
            ${scriptSealHtml(letter, done, "", sealVar)}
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
    const paintToggleHtml = hasAnyEarned
      ? `<button type="button" class="jp-customize-btn${paintMode ? " is-active" : ""}" id="jp-btn-paint-toggle" aria-pressed="${paintMode}">${paintMode ? "Done Painting" : "Paint Colors"}</button>`
      : "";
    const sectionHint = paintMode
      ? "Tap any earned stamp or wax seal to pick its ink color."
      : "Tap any outline to jump right into that activity.";

    return `
      <div class="jp-legend-row">
        <span class="jp-legend-item">${stampArtHtml("story", "l1", "L1")}<span>L1 Ink</span></span>
        <span class="jp-legend-item">${stampArtHtml("story", "l2", "L2")}<span>L2 Leaf Ring</span></span>
        <span class="jp-legend-item">${stampArtHtml("story", "l3", "L3")}<span>L3 Marigold</span></span>
      </div>

      <section class="jp-section">
        <div class="jp-section-head-row">
          <div>
            <h3 class="jp-section-title">Story Book Stamps</h3>
            <p class="jp-section-hint">${sectionHint}</p>
          </div>
          ${paintToggleHtml}
        </div>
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
    const marigoldCount = getMarigoldClusters(profile);
    const birdCount = getBirdCount(profile);
    const duck = getDuckStage(profile);
    const earnedScriptsCount = availScripts.filter((s) => isScriptFinished(profile, s.id)).length;
    const rs = ensureRewardStyles(profile);
    const hasUnpickedBloom = (th && Array.isArray(th.marigolds) ? th.marigolds.slice(0, marigoldCount) : []).some(
      (mg) => Boolean(rs.unpickedBlooms[String(mg.index)])
    );

    const thBaseDir = "journey_assets/treehouse/";
    let sceneHtml = "";
    if (th && th.base_image) {
      const marigoldBtns = (th.marigolds || [])
        .slice(0, marigoldCount)
        .map((mg) => {
          const bloomId = rs.garden[String(mg.index)] || "";
          const bloomSrc = resolveJourneyAsset(resolveGardenBloomAsset(mg, bloomId));
          const isUnpicked = Boolean(rs.unpickedBlooms[String(mg.index)]);
          return `
          <button type="button" class="th-item-btn th-layer-marigold${isUnpicked ? " is-unpicked" : ""}" data-th-tap="marigold"
            data-bloom-idx="${escapeHtml(mg.index)}"
            style="left:${mg.x}%;top:${mg.y}%;width:${mg.w}%;"
            aria-label="${isUnpicked ? "New garden bloom — tap to pick color" : "Tap garden bloom to hear Marathi or change color"}">
            <img src="${escapeHtml(bloomSrc)}" alt="" draggable="false" />
          </button>`;
        })
        .join("");

      const keepsakeBtns = (th.keepsakes || [])
        .filter((k) => isBookFinished(profile, k.book_id))
        .map((k) => {
          const bookMeta = availBooks.find((b) => b.id === k.book_id);
          const bookNum = bookMeta ? bookMeta.book_number : "";
          const ks = keepsakes[k.book_id] || {};
          const ksVar = rs.keepsakes[k.book_id] || "";
          const ksSrc = resolveJourneyAsset(resolveKeepsakeAsset(k.book_id, k.file, ksVar));
          const lbl = `Book ${bookNum} · ${ks.keepsake_en || k.book_id}`;
          return `
          <button type="button" class="th-item-btn th-layer-prop" data-th-tap="keepsake" data-book-id="${escapeHtml(k.book_id)}"
            style="left:${k.x}%;top:${k.y}%;width:${k.w}%;"
            aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
            <img src="${escapeHtml(ksSrc)}" alt="" draggable="false" />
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
          const ltVar = rs.lanterns[s.id] || "";
          const ltSrc = resolveJourneyAsset(resolveLanternAsset(ltVar));
          const lbl = `Lesson ${s.lesson_number} · ${glyph}`;
          return `
          <button type="button" class="th-item-btn th-layer-lantern" data-th-tap="lantern"
            data-script-id="${escapeHtml(s.id)}"
            data-script-num="${escapeHtml(s.lesson_number)}"
            data-glyph="${escapeHtml(glyph)}"
            data-audio-slug="${escapeHtml(slug)}"
            style="left:${slot.x}%;top:${slot.y}%;width:${slot.w}%;"
            aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
            <img src="${escapeHtml(ltSrc)}" alt="" draggable="false" />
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

      const defaultCaption = hasUnpickedBloom
        ? "New flower ready! Tap the glowing bloom to pick its color!"
        : DEFAULT_TH_CAPTION;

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
          <div id="th-caption-bar" class="th-caption-bar" aria-live="polite">${ctx.thCaptionHtml || escapeHtml(defaultCaption)}</div>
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
            <span class="jp-th-card-title">Garden Blooms</span>
            <span class="jp-th-badge">${marigoldCount} / 9 clusters</span>
          </div>
          <p class="jp-th-note">${getEffortCount(profile)} active ${getEffortCount(profile) === 1 ? "try" : "tries"} (blooms at 5, 15, 25&hellip; · tap to color)</p>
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
        const theme = resolvePostcardTheme(profile, m.id);
        const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
        const thumbHtml = m.art_file
          ? `<span class="jp-pc-thumb-wrap"><img class="jp-pc-thumb" src="${escapeHtml(resolveJourneyAsset(m.art_file))}" loading="lazy" alt="${escapeHtml(m.title_en)}" /></span>`
          : "";
        return `
          <button type="button" class="jp-pc-card jp-pc-trigger" data-open-pc="${escapeHtml(m.id)}" data-pc-theme="${escapeHtml(theme.id)}" aria-label="Open postcard: ${escapeHtml(m.title_en)}">
            ${thumbHtml}
            <span class="jp-pc-top">
              <span class="jp-pc-cast">${escapeHtml(castLabel)}</span>
              <span class="jp-pc-top-right">
                <img class="jp-pc-stamp-mini" src="${escapeHtml(resolveJourneyAsset(theme.postage))}" alt="" draggable="false" />
                <span class="jp-pc-date">${escapeHtml(formatShortDate(meta.unlockedAt))}</span>
              </span>
            </span>
            <span class="jp-pc-mr-title">${escapeHtml(m.title_mr || m.title_en)}</span>
            <span class="jp-pc-en-sub">${escapeHtml(m.title_en)}</span>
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

  function buildThRecolorBarHtml(bucket, key, palette, activeId) {
    if (!Array.isArray(palette) || palette.length < 2) return "";
    const cur = activeId || palette[0].id;
    const btns = palette
      .map(
        (opt) => `<button type="button" class="th-recolor-btn${opt.id === cur ? " is-selected" : ""}"
          data-th-recolor-bucket="${escapeHtml(bucket)}"
          data-th-recolor-key="${escapeHtml(key)}"
          data-th-recolor-id="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === cur}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(opt.mr)})">
          <span class="th-rc-dot" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="th-rc-mr">${escapeHtml(opt.mr)}</span>
        </button>`
      )
      .join("");
    return `<div class="th-recolor-bar" role="group" aria-label="Choose color">${btns}</div>`;
  }

  function bindThRecolorButtons(panel) {
    const th = (ctx.data && ctx.data.treehouse) || {};
    const bar = document.getElementById("th-caption-bar");
    if (!bar) return;
    bar.querySelectorAll(".th-recolor-btn").forEach((swBtn) => {
      swBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const bucket = swBtn.dataset.thRecolorBucket || "";
        const key = swBtn.dataset.thRecolorKey || "";
        const optId = swBtn.dataset.thRecolorId || "";
        if (!bucket || !key || !optId) return;
        setChoiceStyle(bucket, key, optId);

        bar.querySelectorAll(".th-recolor-btn").forEach((b) => {
          const on = b === swBtn;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-pressed", String(on));
        });
        ctx.thCaptionHtml = bar.innerHTML;

        if (bucket === "garden") {
          const mgBtn = panel.querySelector(`[data-th-tap="marigold"][data-bloom-idx="${CSS.escape ? CSS.escape(key) : key}"]`);
          const slotMeta = (th.marigolds || []).find((m) => String(m.index) === String(key));
          if (mgBtn && slotMeta) {
            mgBtn.classList.remove("is-unpicked");
            const img = mgBtn.querySelector("img");
            if (img) img.src = resolveJourneyAsset(resolveGardenBloomAsset(slotMeta, optId));
          }
        } else if (bucket === "keepsakes") {
          const ksBtn = panel.querySelector(`[data-th-tap="keepsake"][data-book-id="${CSS.escape ? CSS.escape(key) : key}"]`);
          const ksMeta = (th.keepsakes || []).find((k) => k.book_id === key);
          if (ksBtn && ksMeta) {
            const img = ksBtn.querySelector("img");
            if (img) img.src = resolveJourneyAsset(resolveKeepsakeAsset(key, ksMeta.file, optId));
          }
        } else if (bucket === "lanterns") {
          const ltBtn = panel.querySelector(`[data-th-tap="lantern"][data-script-id="${CSS.escape ? CSS.escape(key) : key}"]`);
          if (ltBtn) {
            const img = ltBtn.querySelector("img");
            if (img) img.src = resolveJourneyAsset(resolveLanternAsset(optId));
          }
        }
      });
    });
  }

  function bindTreehouseInteractions(panel) {
    const th = (ctx.data && ctx.data.treehouse) || {};
    const tapAudio = th.tap_audio || {};
    const tapCaptions = th.tap_captions || {};
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const availBooks = getAvailableBooks();

    // If a previous caption HTML has inline recolor buttons, wire them up too
    bindThRecolorButtons(panel);

    panel.querySelectorAll("[data-th-tap]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const kind = btn.dataset.thTap;
        const profile = getActiveProfile();
        if (kind === "duck" || kind === "bird") {
          const cap = tapCaptions[kind] || {};
          setThCaption(formatThCaption(cap.mr, cap.en));
          playJourneyAudio(resolveJourneyAsset(tapAudio[kind]), btn);
        } else if (kind === "marigold") {
          const bloomIdx = btn.dataset.bloomIdx || "1";
          const cap = tapCaptions.marigold || {};
          const pal = getGardenPalette();
          const curId = getChoiceStyle(profile, "garden", bloomIdx) || (pal[0] && pal[0].id);
          const recolorHtml = buildThRecolorBarHtml("garden", bloomIdx, pal, curId);
          setThCaption(formatThCaption(cap.mr, cap.en) + recolorHtml);
          bindThRecolorButtons(panel);
          playJourneyAudio(resolveJourneyAsset(tapAudio.marigold), btn);
        } else if (kind === "keepsake") {
          const bookId = btn.dataset.bookId || "";
          const ks = keepsakes[bookId] || {};
          const bookMeta = availBooks.find((b) => b.id === bookId);
          const bookNum = bookMeta ? bookMeta.book_number : "";
          const prefix = `Book ${bookNum} · ${ks.keepsake_en || ""}`;
          const mrWord = ks.word_mr || ks.keepsake_mr || "";
          const enWord = ks.word_en ? ` (${ks.word_en})` : "";
          const pal = getKeepsakePalette(bookId);
          const curId = getChoiceStyle(profile, "keepsakes", bookId) || (pal[0] && pal[0].id);
          const recolorHtml = buildThRecolorBarHtml("keepsakes", bookId, pal, curId);
          setThCaption(
            `<span class="th-cap-line"><span class="th-cap-en">${escapeHtml(prefix)} &middot; </span><span class="th-cap-mr">${escapeHtml(mrWord)}</span><span class="th-cap-en">${escapeHtml(enWord)}</span></span>${recolorHtml}`
          );
          bindThRecolorButtons(panel);
          if (ks.audio_rel) {
            playJourneyAudio(resolveBookAudio(bookId, ks.audio_rel), btn);
          }
        } else if (kind === "lantern") {
          const scriptId = btn.dataset.scriptId || "";
          const sNum = btn.dataset.scriptNum || "";
          const glyph = btn.dataset.glyph || "";
          const slug = btn.dataset.audioSlug || "";
          const pal = getLanternPalette();
          const curId = getChoiceStyle(profile, "lanterns", scriptId) || (pal[0] && pal[0].id);
          const recolorHtml = buildThRecolorBarHtml("lanterns", scriptId, pal, curId);
          setThCaption(
            `<span class="th-cap-line"><span class="th-cap-en">Lesson ${escapeHtml(sNum)} &middot; </span><span class="th-cap-mr">${escapeHtml(glyph)}</span></span>${recolorHtml}`
          );
          bindThRecolorButtons(panel);
          if (slug) {
            playJourneyAudio(resolveScriptAudio(slug), btn);
          }
        }
      });
    });
  }

  // ---------- Word Tree (शब्दवृक्ष) ----------
  const WT_LEAF_COLORS = ["#7FA36B", "#6B945A", "#8EB277", "#5C834F", "#9AB882"];
  const WT_GOLDEN_ANGLE = 2.399963229728653;
  const WT_SAPLING_SLOTS = [
    { x: 280, y: 162, rot: -8 },
    { x: 244, y: 196, rot: -46 },
    { x: 316, y: 192, rot: 44 },
    { x: 256, y: 222, rot: -62 },
    { x: 306, y: 220, rot: 58 },
    { x: 282, y: 194, rot: 12 },
  ];

  function getWordTreeLeaves(profile) {
    const p = profile || getActiveProfile();
    const wt = p && p.wordTree && typeof p.wordTree === "object" && !Array.isArray(p.wordTree) ? p.wordTree : {};
    return Object.keys(wt)
      .filter((k) => wt[k] && typeof wt[k] === "object")
      .map((key) => ({ key, ...wt[key] }))
      .sort((a, b) => {
        const diff = (Number(a.order) || 0) - (Number(b.order) || 0);
        if (diff !== 0) return diff;
        if (a.key < b.key) return -1;
        if (a.key > b.key) return 1;
        return 0;
      });
  }

  function getWordTreeStage(count) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (n <= 6) return { id: 1, title_mr: "छोटे रोप", title_en: "Cozy Sapling", next: 7, nextLabel: "Young Tree" };
    if (n <= 20) return { id: 2, title_mr: "वाढणारे झाड", title_en: "Young Tree", next: 21, nextLabel: "Leafy Canopy" };
    if (n <= 50) return { id: 3, title_mr: "हिरवेगार झाड", title_en: "Leafy Canopy", next: 51, nextLabel: "Blooming Mango Tree" };
    if (n <= 100) return { id: 4, title_mr: "फुललेले झाड", title_en: "Blooming Mango Tree", next: 101, nextLabel: "Grand Word Tree" };
    return { id: 5, title_mr: "मोठा शब्दवृक्ष", title_en: "Grand Word Tree", next: null, nextLabel: "" };
  }

  function wtSeededRand(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
    return x - Math.floor(x);
  }

  function getWordTreeLeafCoords(slotIndex) {
    const s = Math.max(0, Math.floor(Number(slotIndex) || 0));
    if (s < WT_SAPLING_SLOTS.length) {
      return WT_SAPLING_SLOTS[s];
    }
    let theta = 0;
    let rx = 0;
    let ry = 0;
    let cy = 164;
    if (s < 20) {
      const k = s - 6;
      const r = Math.sqrt((k + 1) / 14);
      theta = k * WT_GOLDEN_ANGLE + 0.45;
      rx = 48 + r * 54;
      ry = 34 + r * 36;
      cy = 180;
    } else if (s < 50) {
      const k = s - 20;
      const r = Math.sqrt((k + 1) / 31);
      theta = s * WT_GOLDEN_ANGLE + 0.25;
      rx = 56 + r * 86;
      ry = 38 + r * 50;
      cy = 166;
    } else if (s < 100) {
      const k = s - 50;
      const r = Math.sqrt((k + 1) / 51);
      theta = s * WT_GOLDEN_ANGLE + 0.9;
      rx = 72 + r * 98;
      ry = 46 + r * 54;
      cy = 158;
    } else {
      const local = (s - 100) % 220;
      const layer = Math.floor((s - 100) / 220);
      const r = Math.sqrt((local + 0.5) / 220);
      theta = (s + 1) * WT_GOLDEN_ANGLE + layer * 0.61;
      const lobe = 1 + 0.1 * Math.cos(theta * 3);
      rx = r * 196 * lobe;
      ry = r * 98 * (1 + 0.06 * Math.sin(theta * 2));
      cy = 154;
    }
    const jx = (wtSeededRand(s * 3 + 1) - 0.5) * 8;
    const jy = (wtSeededRand(s * 3 + 2) - 0.5) * 7;
    const x = Math.max(64, Math.min(496, 280 + Math.cos(theta) * rx + jx));
    const y = Math.max(42, Math.min(246, cy + Math.sin(theta) * ry + jy));
    const rot = Math.round(Math.sin(theta) * 58 + (wtSeededRand(s * 7 + 3) - 0.5) * 44);
    return {
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
      rot,
    };
  }

  function wtToKeySet(val) {
    if (!val) return new Set();
    if (val instanceof Set) return val;
    if (Array.isArray(val)) return new Set(val);
    return new Set();
  }

  function renderWordTreeCanopyAndTrunk(stageId, idBase) {
    const bark = `url(#${idBase}-bark)`;
    const wash = `url(#${idBase}-wash)`;
    const wash2 = `url(#${idBase}-wash2)`;
    if (stageId === 1) {
      return `
        <g class="wt-canopy-wash">
          <ellipse cx="280" cy="196" rx="72" ry="52" fill="${wash}" />
          <ellipse cx="258" cy="204" rx="44" ry="34" fill="${wash2}" opacity="0.55" />
          <ellipse cx="304" cy="200" rx="44" ry="32" fill="${wash2}" opacity="0.5" />
        </g>
        <g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">
          <path d="M273 316 Q275 270 278 214 Q279 194 280 166 Q281 194 282 214 Q285 270 287 316 Z" fill="${bark}" />
          <path d="M278 242 Q261 224 244 200" fill="none" stroke="#7E6046" stroke-width="4.2" />
          <path d="M282 238 Q300 220 316 196" fill="none" stroke="#7E6046" stroke-width="4.2" />
          <path d="M277 254 Q266 239 256 224" fill="none" stroke="#8C6B4F" stroke-width="2.8" />
          <path d="M283 252 Q295 238 306 222" fill="none" stroke="#8C6B4F" stroke-width="2.8" />
        </g>`;
    }
    if (stageId === 2) {
      return `
        <g class="wt-canopy-wash">
          <ellipse cx="280" cy="178" rx="116" ry="76" fill="${wash}" />
          <ellipse cx="226" cy="186" rx="68" ry="48" fill="${wash2}" opacity="0.6" />
          <ellipse cx="334" cy="184" rx="70" ry="48" fill="${wash2}" opacity="0.55" />
          <ellipse cx="280" cy="140" rx="72" ry="42" fill="${wash}" opacity="0.7" />
        </g>
        <g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">
          <path d="M262 316 Q271 294 273 246 Q274 214 276 178 L284 178 Q286 214 287 246 Q289 294 298 316 Z" fill="${bark}" />
          <path d="M275 232 Q242 204 204 172" fill="none" stroke="#7D5E44" stroke-width="6" />
          <path d="M285 228 Q322 200 356 168" fill="none" stroke="#7D5E44" stroke-width="6" />
          <path d="M277 204 Q256 168 232 132" fill="none" stroke="#8A694D" stroke-width="4.4" />
          <path d="M283 202 Q306 166 328 130" fill="none" stroke="#8A694D" stroke-width="4.4" />
          <path d="M280 186 Q278 152 280 124" fill="none" stroke="#8A694D" stroke-width="3.6" />
        </g>`;
    }
    if (stageId === 3) {
      return `
        <g class="wt-canopy-wash">
          <ellipse cx="280" cy="164" rx="136" ry="88" fill="${wash}" />
          <ellipse cx="194" cy="182" rx="86" ry="60" fill="${wash2}" opacity="0.72" />
          <ellipse cx="366" cy="180" rx="88" ry="60" fill="${wash2}" opacity="0.68" />
          <ellipse cx="280" cy="118" rx="92" ry="52" fill="${wash}" opacity="0.8" />
        </g>
        <g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">
          <path d="M248 317 Q265 292 267 244 Q269 208 272 178 L288 178 Q291 208 293 244 Q295 292 312 317 Z" fill="${bark}" />
          <path d="M272 288 Q275 262 274 232" fill="none" stroke="#624630" stroke-width="2" opacity="0.35" />
          <path d="M270 232 Q218 206 162 184" fill="none" stroke="#7A5B42" stroke-width="8" />
          <path d="M290 230 Q342 204 398 182" fill="none" stroke="#7A5B42" stroke-width="8" />
          <path d="M273 204 Q236 162 198 126" fill="none" stroke="#856549" stroke-width="6" />
          <path d="M287 202 Q324 160 364 124" fill="none" stroke="#856549" stroke-width="6" />
          <path d="M280 186 Q272 142 264 106" fill="none" stroke="#8A694D" stroke-width="4.5" />
          <path d="M282 186 Q296 144 308 106" fill="none" stroke="#8A694D" stroke-width="4.5" />
        </g>`;
    }
    if (stageId === 4) {
      return `
        <g class="wt-canopy-wash">
          <ellipse cx="280" cy="158" rx="164" ry="96" fill="${wash}" />
          <ellipse cx="164" cy="174" rx="96" ry="68" fill="${wash2}" opacity="0.82" />
          <ellipse cx="396" cy="174" rx="96" ry="68" fill="${wash2}" opacity="0.78" />
          <ellipse cx="280" cy="106" rx="108" ry="56" fill="${wash}" opacity="0.85" />
        </g>
        <g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">
          <path d="M234 318 Q258 294 261 246 Q264 206 268 176 L292 176 Q296 206 299 246 Q302 294 326 318 Z" fill="${bark}" />
          <path d="M266 296 Q272 266 270 228" fill="none" stroke="#5E432E" stroke-width="2.2" opacity="0.38" />
          <path d="M288 294 Q285 266 286 238" fill="none" stroke="#B08E6F" stroke-width="2" opacity="0.3" />
          <path d="M264 236 Q202 208 134 190" fill="none" stroke="#785940" stroke-width="10" />
          <path d="M296 234 Q358 206 426 188" fill="none" stroke="#785940" stroke-width="10" />
          <path d="M269 208 Q218 164 168 126" fill="none" stroke="#826246" stroke-width="7.5" />
          <path d="M291 206 Q342 162 392 124" fill="none" stroke="#826246" stroke-width="7.5" />
          <path d="M276 188 Q252 138 232 96" fill="none" stroke="#8A694D" stroke-width="5.5" />
          <path d="M284 188 Q312 138 332 96" fill="none" stroke="#8A694D" stroke-width="5.5" />
        </g>`;
    }
    return `
      <g class="wt-canopy-wash">
        <ellipse cx="280" cy="152" rx="192" ry="104" fill="${wash}" />
        <ellipse cx="136" cy="170" rx="108" ry="74" fill="${wash2}" opacity="0.86" />
        <ellipse cx="424" cy="170" rx="108" ry="74" fill="${wash2}" opacity="0.84" />
        <ellipse cx="206" cy="104" rx="94" ry="56" fill="${wash}" opacity="0.86" />
        <ellipse cx="354" cy="104" rx="94" ry="56" fill="${wash}" opacity="0.86" />
      </g>
      <g class="wt-vines" fill="none" stroke="#83A070" stroke-width="2" stroke-linecap="round" opacity="0.45">
        <path d="M116 202 Q112 228 118 250" />
        <path d="M144 210 Q148 232 142 252" />
        <path d="M416 208 Q412 232 418 250" />
        <path d="M446 200 Q450 226 444 248" />
      </g>
      <g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">
        <path d="M214 319 Q248 298 255 246 Q259 208 263 174 L297 174 Q301 208 305 246 Q312 298 346 319 Q318 310 296 315 Q280 307 264 315 Q242 310 214 319 Z" fill="${bark}" />
        <path d="M261 298 Q268 262 266 220" fill="none" stroke="#5A3F2B" stroke-width="2.4" opacity="0.38" />
        <path d="M289 300 Q287 266 290 224" fill="none" stroke="#B49272" stroke-width="2.2" opacity="0.32" />
        <ellipse cx="280" cy="264" rx="6" ry="9" fill="#684B35" opacity="0.35" />
        <path d="M258 238 Q186 208 102 194" fill="none" stroke="#76573E" stroke-width="11.5" />
        <path d="M302 236 Q374 206 458 192" fill="none" stroke="#76573E" stroke-width="11.5" />
        <path d="M264 208 Q206 164 148 126" fill="none" stroke="#806045" stroke-width="8.5" />
        <path d="M296 206 Q354 162 412 124" fill="none" stroke="#806045" stroke-width="8.5" />
        <path d="M273 186 Q244 132 214 86" fill="none" stroke="#89684C" stroke-width="6.2" />
        <path d="M287 186 Q316 132 346 86" fill="none" stroke="#89684C" stroke-width="6.2" />
        <path d="M280 176 Q280 124 280 78" fill="none" stroke="#89684C" stroke-width="4.8" />
      </g>`;
  }

  function renderWordTreeOrnaments(count, idBase) {
    let out = "";
    if (count >= 25) {
      const blossomCount = Math.min(18, Math.floor((count - 20) / 5) + 4);
      const blossomParts = [];
      for (let i = 0; i < blossomCount; i += 1) {
        const theta = (i + 1) * WT_GOLDEN_ANGLE + 1.3;
        const r = Math.sqrt((i + 0.6) / blossomCount);
        const rx = 38 + r * (count >= 101 ? 156 : count >= 51 ? 132 : 104);
        const ry = 22 + r * (count >= 101 ? 76 : count >= 51 ? 68 : 54);
        const bx = Number(Math.max(82, Math.min(478, 280 + Math.cos(theta) * rx)).toFixed(1));
        const by = Number(Math.max(58, Math.min(232, 160 + Math.sin(theta) * ry)).toFixed(1));
        const petal = i % 2 === 0 ? "#FFF8E9" : "#F4CFC7";
        blossomParts.push(
          `<g class="wt-blossom" transform="translate(${bx} ${by})">
            <circle cx="0" cy="-3.6" r="2.9" fill="${petal}" />
            <circle cx="3.4" cy="-1.1" r="2.9" fill="${petal}" />
            <circle cx="2.1" cy="2.9" r="2.9" fill="${petal}" />
            <circle cx="-2.1" cy="2.9" r="2.9" fill="${petal}" />
            <circle cx="-3.4" cy="-1.1" r="2.9" fill="${petal}" />
            <circle cx="0" cy="0" r="1.9" fill="#E8B85C" />
          </g>`
        );
      }
      out += `<g class="wt-blossoms-layer" pointer-events="none">${blossomParts.join("")}</g>`;
    }
    if (count >= 50) {
      const mangoCount = Math.min(10, Math.floor((count - 45) / 10) + 2);
      const mangoParts = [];
      for (let i = 0; i < mangoCount; i += 1) {
        const theta = (i + 1) * WT_GOLDEN_ANGLE + 2.4;
        const r = Math.sqrt((i + 0.5) / mangoCount);
        const rx = 34 + r * (count >= 101 ? 146 : 118);
        const ry = 18 + r * 52;
        const mx = Number(Math.max(96, Math.min(464, 280 + Math.cos(theta) * rx)).toFixed(1));
        const my = Number(Math.max(92, Math.min(236, 174 + Math.sin(theta) * ry)).toFixed(1));
        const rot = Math.round((wtSeededRand(i * 11 + 701) - 0.5) * 32);
        mangoParts.push(
          `<g class="wt-mango" transform="translate(${mx} ${my}) rotate(${rot})">
            <path d="M0 -6.5 Q1 -9 2.5 -10" fill="none" stroke="#6E5238" stroke-width="1.3" stroke-linecap="round" />
            <path d="M0 -6.2 C5.2 -6.0 6.8 0.2 4.6 5.2 C2.8 8.6 -1.8 8.8 -3.8 5.4 C-6.2 1.2 -5.0 -5.6 0 -6.2 Z" fill="url(#${idBase}-mango)" />
            <ellipse cx="-1.6" cy="-1.2" rx="1.6" ry="2.6" fill="#FFF3C9" opacity="0.45" />
          </g>`
        );
      }
      out += `<g class="wt-mangoes-layer" pointer-events="none">${mangoParts.join("")}</g>`;
    }
    return out;
  }

  function renderWordTreeSvg(opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const leaves = Array.isArray(o.leaves) ? o.leaves : getWordTreeLeaves(getActiveProfile());
    const count = leaves.length;
    const stage = getWordTreeStage(count);
    const interactive = Boolean(o.interactive);
    const selectedKey = o.selectedKey ? String(o.selectedKey) : "";
    const newSet = wtToKeySet(o.newLeafKeys);
    const shimmerSet = wtToKeySet(o.shimmerLeafKeys);
    const rawPrefix = o.idPrefix ? String(o.idPrefix).replace(/[^a-zA-Z0-9_-]/g, "") : "";
    const idBase = rawPrefix || (interactive ? "wti" : "wtp");

    let leafScale = 0.45;
    if (count <= 12) leafScale = 1.0;
    else if (count <= 30) leafScale = 0.85;
    else if (count <= 70) leafScale = 0.7;
    else if (count <= 140) leafScale = 0.55;

    let sproutCounter = 0;
    const normalLeafParts = [];
    const selectedLeafParts = [];

    if (count === 0) {
      WT_SAPLING_SLOTS.forEach((slot) => {
        normalLeafParts.push(
          `<g class="wt-bud-slot" transform="translate(${slot.x} ${slot.y})" pointer-events="none">
            <circle cx="0" cy="0" r="9.5" fill="#FAF5EB" fill-opacity="0.68" stroke="#8EB277" stroke-width="1.5" stroke-dasharray="3 3" />
            <circle cx="0" cy="0" r="2.2" fill="#9AB882" fill-opacity="0.58" />
          </g>`
        );
      });
    } else {
      leaves.forEach((leaf, idx) => {
        const slotIndex = Math.max(0, (Number(leaf.order) || idx + 1) - 1);
        const pos = getWordTreeLeafCoords(slotIndex);
        const fill = WT_LEAF_COLORS[slotIndex % WT_LEAF_COLORS.length];
        const isNew = newSet.has(leaf.key);
        const isShimmer = shimmerSet.has(leaf.key);
        const isSel = Boolean(selectedKey && leaf.key === selectedKey);
        const classes = ["wt-leaf-node"];
        if (isNew) classes.push("is-sprouting");
        if (isShimmer) classes.push("is-shimmering");
        if (isSel) classes.push("is-selected");
        const delayAttr = isNew ? ` style="animation-delay:${sproutCounter * 180}ms"` : "";
        if (isNew) sproutCounter += 1;

        const safeKey = escapeHtml(leaf.key);
        const safeMr = escapeHtml(leaf.mr || leaf.key);
        const interactiveAttrs = interactive
          ? ` role="button" tabindex="0" data-wt-key="${safeKey}" aria-label="${safeMr}"`
          : "";
        const titleEl = interactive ? `<title>${safeMr}</title>` : "";
        const hitCircle = interactive
          ? `<circle cx="0" cy="0" r="13" fill="transparent" />`
          : "";
        const selRing = isSel
          ? `<ellipse class="wt-leaf-ring" cx="0.5" cy="0" rx="16.5" ry="11.5" fill="none" stroke="#E0A84B" stroke-width="2.2" stroke-opacity="0.95" />`
          : "";

        const svgNode = `<g transform="translate(${pos.x} ${pos.y}) rotate(${pos.rot})">
          <g class="${classes.join(" ")}"${delayAttr}${interactiveAttrs}>
            ${titleEl}
            <g transform="scale(${leafScale})">
              ${hitCircle}
              ${selRing}
              <path d="M-12 0 C-6 -8.5 6 -8.5 13 0 C6 8.5 -6 8.5 -12 0 Z" fill="${fill}" stroke="#4C6E42" stroke-width="0.7" stroke-opacity="0.38" />
              <path d="M-8.5 -0.8 Q-1 -4.2 7.5 -1.4" fill="none" stroke="#F6FBEF" stroke-width="1.1" stroke-linecap="round" opacity="0.28" />
              <path d="M-9.5 0 Q1.5 -0.9 10 0" fill="none" stroke="#45663C" stroke-width="0.85" stroke-linecap="round" opacity="0.42" />
            </g>
          </g>
        </g>`;

        if (isSel) selectedLeafParts.push(svgNode);
        else normalLeafParts.push(svgNode);
      });
    }

    const ornamentHtml = renderWordTreeOrnaments(count, idBase);
    const svgRole = interactive ? "group" : "img";
    const ariaLabel = `Word Tree — ${stage.title_en} with ${count} ${count === 1 ? "leaf" : "leaves"}`;

    return `<svg class="wt-svg" viewBox="0 0 560 360" xmlns="http://www.w3.org/2000/svg" role="${svgRole}" aria-label="${escapeHtml(ariaLabel)}">
      <defs>
        <linearGradient id="${idBase}-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#FFFBF2" />
          <stop offset="60%" stop-color="#FAF5EB" />
          <stop offset="100%" stop-color="#EFE5CF" />
        </linearGradient>
        <radialGradient id="${idBase}-sun" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#F7DFAC" stop-opacity="0.42" />
          <stop offset="100%" stop-color="#FAF5EB" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="${idBase}-bark" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#75563E" />
          <stop offset="44%" stop-color="#967355" />
          <stop offset="100%" stop-color="#705139" />
        </linearGradient>
        <radialGradient id="${idBase}-wash" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="#B9CFA1" stop-opacity="0.38" />
          <stop offset="68%" stop-color="#CEDEBC" stop-opacity="0.2" />
          <stop offset="100%" stop-color="#CEDEBC" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="${idBase}-wash2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#9AB682" stop-opacity="0.3" />
          <stop offset="100%" stop-color="#B8CE9F" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="${idBase}-mango" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stop-color="#FCE292" />
          <stop offset="65%" stop-color="#F0B64F" />
          <stop offset="100%" stop-color="#DA8A3B" />
        </radialGradient>
      </defs>
      <rect width="560" height="360" fill="url(#${idBase}-sky)" />
      <ellipse cx="456" cy="74" rx="108" ry="84" fill="url(#${idBase}-sun)" />
      <ellipse cx="110" cy="86" rx="118" ry="58" fill="#E6EFEA" opacity="0.38" />
      <ellipse cx="448" cy="180" rx="112" ry="62" fill="#F5DFCB" opacity="0.24" />
      <path d="M84 96 Q104 82 128 92 Q146 84 166 96 Z" fill="#FFFDF7" opacity="0.52" />
      <path d="M368 68 Q386 58 404 66 Q420 56 440 68 Z" fill="#FFFDF7" opacity="0.46" />
      <path d="M0 296 Q142 264 288 288 T560 278 L560 360 L0 360 Z" fill="#E3ECD6" />
      <path d="M0 314 Q166 286 280 298 Q402 284 560 316 L560 360 L0 360 Z" fill="#D2DFBE" />
      <ellipse cx="280" cy="316" rx="94" ry="12" fill="#89A074" opacity="0.22" />
      <g class="wt-ground-tufts" stroke="#89A273" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.62">
        <path d="M188 324 Q185 316 181 314 M188 324 Q190 315 194 313" />
        <path d="M366 322 Q364 314 360 312 M366 322 Q369 313 374 312" />
        <circle cx="198" cy="322" r="2" fill="#FFF6DE" stroke="none" />
        <circle cx="352" cy="325" r="2" fill="#F5D3C9" stroke="none" />
      </g>
      ${renderWordTreeCanopyAndTrunk(stage.id, idBase)}
      <g class="wt-leaves-layer">${normalLeafParts.join("")}</g>
      ${ornamentHtml}
      ${selectedLeafParts.length ? `<g class="wt-selected-layer">${selectedLeafParts.join("")}</g>` : ""}
    </svg>`;
  }

  function renderWordTreeCaptionInner(leaf, prefs, showTapHint) {
    if (!leaf) return "";
    const thumbHtml = leaf.imageRel
      ? `<img class="wt-cap-thumb" src="${escapeHtml(resolveBookAsset(leaf.bookId, leaf.imageRel))}" alt="" draggable="false" />`
      : "";
    const bookLabel = Number(leaf.bookNumber) > 0 ? `Book ${leaf.bookNumber}` : "Storybook";
    const phHtml = leaf.phonetic
      ? `<span class="wt-cap-ph${prefs.showPhonetic ? "" : " hidden"}">${escapeHtml(leaf.phonetic)}</span>`
      : "";
    const enHtml = leaf.en
      ? `<span class="wt-cap-en${prefs.showEnglish ? "" : " hidden"}">${escapeHtml(leaf.en)}</span>`
      : "";
    const hintHtml = showTapHint
      ? `<span class="wt-cap-hint">Tap any leaf to hear its Marathi word!</span>`
      : "";
    return `
      <div class="wt-cap-main">
        ${thumbHtml}
        <div class="wt-cap-text">
          <div class="wt-cap-top">
            <span class="wt-cap-mr">${escapeHtml(leaf.mr)}</span>
            <span class="wt-cap-book">${escapeHtml(bookLabel)}</span>
          </div>
          <div class="wt-cap-sub">${phHtml}${enHtml}</div>
          ${hintHtml}
        </div>
      </div>
      <button type="button" class="wt-listen-btn" id="wt-btn-listen" aria-label="Listen to ${escapeHtml(leaf.mr)}">&#128266; Listen</button>
    `;
  }

  function renderWordTreePane(profile) {
    const leaves = getWordTreeLeaves(profile);
    const stage = getWordTreeStage(leaves.length);
    const rounds = Number.isFinite(Number(profile.memoryRounds)) && Number(profile.memoryRounds) >= 0 ? Math.floor(Number(profile.memoryRounds)) : 0;
    const prefs = readDisplayPrefs();

    const matchedLeaf = ctx.wtSelectedKey ? leaves.find((l) => l.key === ctx.wtSelectedKey) : null;
    const activeLeaf = matchedLeaf || (leaves.length > 0 ? leaves[leaves.length - 1] : null);
    const selectedKey = activeLeaf ? activeLeaf.key : "";

    const progressNote =
      stage.next !== null
        ? `${stage.next - leaves.length} more ${stage.next - leaves.length === 1 ? "leaf" : "leaves"} to ${stage.nextLabel}`
        : "All 5 stages bloomed";

    const svgHtml = renderWordTreeSvg({
      leaves,
      selectedKey,
      interactive: true,
      idPrefix: "wt-tab",
    });

    const bottomHtml =
      leaves.length === 0
        ? `
          <div class="wt-empty-card">
            <p class="wt-empty-text">Match words in Word Memory to sprout leaves on your tree!</p>
            <button type="button" class="wt-start-btn" id="wt-btn-start-b1">Play Word Memory in Book 1</button>
          </div>
        `
        : `
          <div class="wt-caption-card" id="wt-caption-card">
            ${renderWordTreeCaptionInner(activeLeaf, prefs, !matchedLeaf)}
          </div>
          <section class="wt-chips-section">
            <h3 class="wt-chips-title">Leaves on Your Tree</h3>
            <div class="wt-chip-list">
              ${leaves
                .map((leaf) => {
                  const isSel = leaf.key === selectedKey;
                  const phSpan = leaf.phonetic
                    ? ` <span class="wt-chip-ph${prefs.showPhonetic ? "" : " hidden"}">${escapeHtml(leaf.phonetic)}</span>`
                    : "";
                  return `<button type="button" class="wt-chip${isSel ? " is-selected" : ""}" data-wt-key="${escapeHtml(leaf.key)}" aria-pressed="${isSel}">&#127807; ${escapeHtml(leaf.mr)}${phSpan}</button>`;
                })
                .join("")}
            </div>
          </section>
        `;

    return `
      <div class="wt-pane">
        <div class="wt-header-card">
          <div class="wt-header-row">
            <h3 class="wt-stage-title">शब्दवृक्ष &middot; ${escapeHtml(stage.title_mr)} &middot; ${escapeHtml(stage.title_en)}</h3>
            <span class="wt-leaf-pill">${leaves.length} ${leaves.length === 1 ? "leaf" : "leaves"}</span>
          </div>
          <p class="wt-stage-meta">${escapeHtml(progressNote)} &middot; ${rounds} Memory ${rounds === 1 ? "round" : "rounds"}</p>
        </div>
        <div class="wt-stage-card">${svgHtml}</div>
        ${bottomHtml}
      </div>
    `;
  }

  function bindWordTreeInteractions(panel) {
    const startBtn = panel.querySelector("#wt-btn-start-b1");
    if (startBtn) {
      startBtn.addEventListener("click", () => {
        if (typeof ctx.onJump === "function") {
          ctx.onJump({ action: "memory", bookId: "marathi-01-morning-routine" });
        }
      });
    }

    const leaves = getWordTreeLeaves(getActiveProfile());
    if (!leaves.length) return;

    const findLeaf = (key) => leaves.find((l) => l.key === key) || null;
    const playLeaf = (leaf, btn) => {
      if (!leaf || !leaf.bookId || !leaf.audioSlug) return;
      playJourneyAudio(resolveBookAudio(leaf.bookId, "assets/audio/" + leaf.audioSlug + ".mp3"), btn);
    };

    const bindListenBtn = () => {
      const listenBtn = panel.querySelector("#wt-btn-listen");
      if (!listenBtn) return;
      listenBtn.addEventListener("click", () => {
        const curLeaf = findLeaf(ctx.wtSelectedKey) || leaves[leaves.length - 1];
        playLeaf(curLeaf, listenBtn);
      });
    };

    const selectLeaf = (key, fallbackBtn) => {
      const leaf = findLeaf(key);
      if (!leaf) return;
      ctx.wtSelectedKey = leaf.key;

      const svg = panel.querySelector(".wt-svg");
      const leavesLayer = svg ? svg.querySelector(".wt-leaves-layer") : null;
      let selLayer = svg ? svg.querySelector(".wt-selected-layer") : null;
      if (svg && !selLayer) {
        selLayer = document.createElementNS("http://www.w3.org/2000/svg", "g");
        selLayer.setAttribute("class", "wt-selected-layer");
        svg.appendChild(selLayer);
      }
      panel.querySelectorAll(".wt-leaf-ring").forEach((r) => r.remove());
      panel.querySelectorAll(".wt-leaf-node[data-wt-key]").forEach((node) => {
        const isSel = node.dataset.wtKey === leaf.key;
        node.classList.toggle("is-selected", isSel);
        const wrapper = node.parentNode;
        if (isSel) {
          const scaleGroup = node.querySelector("g");
          if (scaleGroup) {
            const ring = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
            ring.setAttribute("class", "wt-leaf-ring");
            ring.setAttribute("cx", "0.5");
            ring.setAttribute("cy", "0");
            ring.setAttribute("rx", "16.5");
            ring.setAttribute("ry", "11.5");
            ring.setAttribute("fill", "none");
            ring.setAttribute("stroke", "#E0A84B");
            ring.setAttribute("stroke-width", "2.2");
            ring.setAttribute("stroke-opacity", "0.95");
            scaleGroup.insertBefore(ring, scaleGroup.querySelector("path"));
          }
          if (selLayer && wrapper && wrapper.parentNode !== selLayer) {
            selLayer.appendChild(wrapper);
          }
        } else if (leavesLayer && wrapper && wrapper.parentNode === selLayer) {
          leavesLayer.appendChild(wrapper);
        }
      });
      panel.querySelectorAll(".wt-chip[data-wt-key]").forEach((chip) => {
        const isSel = chip.dataset.wtKey === leaf.key;
        chip.classList.toggle("is-selected", isSel);
        chip.setAttribute("aria-pressed", String(isSel));
      });

      const capCard = panel.querySelector("#wt-caption-card");
      if (capCard) {
        capCard.innerHTML = renderWordTreeCaptionInner(leaf, readDisplayPrefs(), false);
        bindListenBtn();
      }
      const listenBtn = panel.querySelector("#wt-btn-listen");
      playLeaf(leaf, listenBtn || fallbackBtn);
    };

    bindListenBtn();

    panel.querySelectorAll("[data-wt-key]").forEach((el) => {
      const handle = () => selectLeaf(el.dataset.wtKey || "", el);
      el.addEventListener("click", handle);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          handle();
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
    if (ctx.activeSubTab === "wordtree") {
      bodyHtml = renderWordTreePane(profile);
    } else if (ctx.activeSubTab === "passport") {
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
            <button type="button" class="jp-subtab${ctx.activeSubTab === "wordtree" ? " active" : ""}" data-jp-tab="wordtree" role="tab" aria-selected="${ctx.activeSubTab === "wordtree"}">Word Tree</button>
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
        const nextTab = btn.dataset.jpTab || "treehouse";
        if (nextTab !== "passport") ctx.passportPaintMode = false;
        ctx.activeSubTab = nextTab;
        if (ctx.activeSubTab === "postcards") {
          markMilestonesSeen();
        }
        renderJourneyPanel();
      });
    });

    if (ctx.activeSubTab === "treehouse") {
      bindTreehouseInteractions(panel);
    } else if (ctx.activeSubTab === "wordtree") {
      bindWordTreeInteractions(panel);
    }

    const paintBtn = document.getElementById("jp-btn-paint-toggle");
    if (paintBtn) {
      paintBtn.addEventListener("click", () => {
        ctx.passportPaintMode = !ctx.passportPaintMode;
        renderJourneyPanel();
      });
    }

    panel.querySelectorAll("[data-paint-stamp]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const bookId = btn.dataset.bookId || "";
        const bookNum = btn.dataset.bookNum || "";
        const slot = btn.dataset.slot || "words";
        const stampKey = btn.dataset.stampKey || "words";
        const slotLabel = slot.charAt(0).toUpperCase() + slot.slice(1);
        const pal = getStampPalette(stampKey);
        const storageKey = `${bookId}:${slot}`;
        const curId = getChoiceStyle(getActiveProfile(), "stamps", storageKey) || (pal[0] && pal[0].id);
        openStylePickerModal({
          kicker: "STAMP INK COLOR",
          title: `Book ${bookNum} · ${slotLabel}`,
          sub: "Pick your favorite watercolor ink!",
          heroHtml: `<div class="em-hero-wrap"><img class="em-hero-img em-stamp-hero" src="${escapeHtml(resolveJourneyAsset(resolveStampAsset(stampKey, curId)))}" alt="" /></div>`,
          palette: pal,
          selectedId: curId,
          onSelect: (opt) => {
            setChoiceStyle("stamps", storageKey, opt.id);
            const heroImg = document.querySelector("#em-modal-body .em-hero-img");
            if (heroImg && opt.file) heroImg.src = resolveJourneyAsset(opt.file);
            renderJourneyPanel();
          },
          ctaText: "Save Color &#10003;",
          onDone: () => renderJourneyPanel(),
        });
      });
    });

    panel.querySelectorAll("[data-paint-seal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scriptId = btn.dataset.scriptId || "";
        const scriptNum = btn.dataset.scriptNum || "";
        const glyph = btn.dataset.glyph || "अ";
        const pal = getSealPalette();
        const curId = getChoiceStyle(getActiveProfile(), "seals", scriptId) || (pal[0] && pal[0].id);
        openStylePickerModal({
          kicker: "WAX SEAL COLOR",
          title: `Script Lesson ${scriptNum}`,
          sub: "Pick a wax seal color for your letter!",
          heroHtml: `<div class="em-hero-wrap">${scriptSealHtml(glyph, true, "em-seal-hero", curId)}</div>`,
          palette: pal,
          selectedId: curId,
          onSelect: (opt) => {
            setChoiceStyle("seals", scriptId, opt.id);
            const bgImg = document.querySelector("#em-modal-body .jp-seal-bg-img");
            const ltrEl = document.querySelector("#em-modal-body .jp-seal-letter");
            if (bgImg && opt.file) bgImg.src = resolveJourneyAsset(opt.file);
            if (ltrEl && opt.letter_color) ltrEl.style.color = opt.letter_color;
            renderJourneyPanel();
          },
          ctaText: "Save Color &#10003;",
          onDone: () => renderJourneyPanel(),
        });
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
    ctx.wtSelectedKey = null;
    ctx.passportPaintMode = false;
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
      <p class="pm-pace-note">Calm Pace waits for words to finish before Next activates. Full Calm adds a calm breathing pause on rapid taps.</p>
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
    ctx.appVer = (opts && opts.appVer) || "3.4.1";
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

  function markNewUnpickedBlooms(profile, beforeCount, afterCount) {
    if (afterCount <= beforeCount) return;
    const rs = ensureRewardStyles(profile);
    for (let slot = beforeCount + 1; slot <= afterCount; slot += 1) {
      rs.unpickedBlooms[String(slot)] = true;
    }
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
    const afterMarigolds = getMarigoldClusters(p);
    if (afterMarigolds > beforeMarigolds) {
      markNewUnpickedBlooms(p, beforeMarigolds, afterMarigolds);
    }
    saveStore();
    updateUnreadDot();
    if (afterMarigolds > beforeMarigolds) {
      showGardenToast({
        img: resolveJourneyAsset("journey_assets/treehouse/marigold_1.png"),
        title: "A Garden Bloom is ready!",
        sub: `${afterMarigolds} / 9 in your Treehouse`,
        actionLabel: "Pick color",
        onAction: () => openGardenBloomPicker(afterMarigolds),
      });
    }
    return true;
  }

  function recordWordTreeLeaf(wordMeta) {
    const p = getActiveProfile();
    p.wordTree = p.wordTree || {};
    if (!wordMeta || !wordMeta.mr || !wordMeta.bookId || !wordMeta.audioSlug) {
      return { isNew: false, key: "", leaf: null, totalLeaves: Object.keys(p.wordTree).length };
    }
    const key = normalizeWordTreeKey(wordMeta.mr);
    if (!key) {
      return { isNew: false, key: "", leaf: null, totalLeaves: Object.keys(p.wordTree).length };
    }
    if (p.wordTree[key]) {
      return {
        isNew: false,
        key,
        leaf: { key, ...p.wordTree[key] },
        totalLeaves: Object.keys(p.wordTree).length,
      };
    }
    const maxOrder = Object.keys(p.wordTree).reduce((max, k) => {
      const ord = Number(p.wordTree[k] && p.wordTree[k].order) || 0;
      return ord > max ? ord : max;
    }, 0);
    const rawBookNum = Number(wordMeta.bookNumber);
    const entry = {
      mr: String(wordMeta.mr),
      phonetic: String(wordMeta.phonetic || ""),
      en: String(wordMeta.en || ""),
      bookId: String(wordMeta.bookId),
      bookNumber: Number.isFinite(rawBookNum) && rawBookNum >= 0 ? Math.floor(rawBookNum) : 0,
      audioSlug: String(wordMeta.audioSlug),
      imageRel: String(wordMeta.imageRel || ""),
      addedAt: localDateStr(),
      order: maxOrder + 1,
    };
    p.wordTree[key] = entry;
    touchActiveDay(p);
    saveStore();
    return {
      isNew: true,
      key,
      leaf: { key, ...entry },
      totalLeaves: Object.keys(p.wordTree).length,
    };
  }

  function recordMemoryRoundComplete(bookId) {
    const p = getActiveProfile();
    const curRounds = Number(p.memoryRounds);
    p.memoryRounds = (Number.isFinite(curRounds) && curRounds >= 0 ? Math.floor(curRounds) : 0) + 1;
    const added = recordEffort(`memory:${bookId || "unknown"}:r${p.memoryRounds}`);
    if (!added) {
      touchActiveDay(p);
      saveStore();
    }
    return {
      memoryRounds: p.memoryRounds,
      totalLeaves: Object.keys(p.wordTree || {}).length,
    };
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
    const afterBirds = getBirdCount(p);
    const afterMarigolds = getMarigoldClusters(p);
    if (afterMarigolds > beforeMarigolds) {
      markNewUnpickedBlooms(p, beforeMarigolds, afterMarigolds);
    }
    saveStore();
    updateUnreadDot();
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
        title: "A Garden Bloom is ready!",
        sub: `${afterMarigolds} / 9 in your Treehouse`,
        actionLabel: "Pick color",
        onAction: () => openGardenBloomPicker(afterMarigolds),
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
        treehouseHint = `${rem} more active ${rem === 1 ? "try" : "tries"} to bloom the next garden flower!`;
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
    ctx.emOnSwatch = null;
    if (Array.isArray(triggerPostcards) && triggerPostcards.length > 0) {
      openPostcardReveal(triggerPostcards, { isNew: true, onDone: cb });
      return;
    }
    if (typeof cb === "function") cb();
  }

  function closeEarnedModal() {
    finishEarnedModal(null);
  }

  function buildEmChoiceRowHtml(palette, selectedId, labelText) {
    if (!Array.isArray(palette) || palette.length < 2) return "";
    const cur = selectedId || palette[0].id;
    const btns = palette
      .map(
        (opt) => `<button type="button" class="em-choice-btn${opt.id === cur ? " is-selected" : ""}"
          data-em-swatch="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === cur}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(opt.mr)})">
          <span class="em-swatch-dot" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="em-swatch-mr">${escapeHtml(opt.mr)}</span>
          <span class="em-swatch-en">${escapeHtml(opt.en)}</span>
        </button>`
      )
      .join("");
    return `
      <div class="em-choice-wrap" role="group" aria-label="${escapeHtml(labelText || "Choose a color")}">
        <p class="em-choice-label">${escapeHtml(labelText || "Pick your color")}</p>
        <div class="em-choice-row">${btns}</div>
      </div>
    `;
  }

  function openStylePickerModal({ kicker, title, sub, pill, heroHtml, palette, selectedId, choiceLabel, ctaText, onSelect, onDone, nextMilestones }) {
    const modal = document.getElementById("earned-modal");
    const body = document.getElementById("em-modal-body");
    if (!modal || !body) {
      if (typeof onDone === "function") onDone();
      return;
    }
    stopJourneyAudio();
    dismissGardenToast();
    ctx.emOnContinue = typeof onDone === "function" ? onDone : null;
    ctx.emOnSwatch = typeof onSelect === "function" ? onSelect : null;

    const choiceHtml = buildEmChoiceRowHtml(palette, selectedId, choiceLabel || "Pick your color");
    const hasMs = Array.isArray(nextMilestones) && nextMilestones.length > 0;
    body.innerHTML = `
      <p class="em-kicker">${kicker || "REWARD"}</p>
      ${heroHtml || ""}
      <h2 id="em-title" class="em-title">${escapeHtml(title || "")}</h2>
      <p class="em-sub">${escapeHtml(sub || "")}</p>
      ${pill || ""}
      ${choiceHtml}
      <button type="button" class="pc-cta-btn em-cta-btn" id="em-btn-cta">${ctaText || "Continue &rarr;"}</button>
    `;

    body.querySelectorAll("[data-em-swatch]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedId = btn.dataset.emSwatch || "";
        const opt = pickPaletteOption(palette, pickedId);
        if (!opt) return;
        body.querySelectorAll("[data-em-swatch]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-pressed", String(on));
        });
        const heroWrap = body.querySelector(".em-hero-wrap");
        if (heroWrap) {
          heroWrap.classList.remove("is-swatch-pop");
          void heroWrap.offsetWidth;
          heroWrap.classList.add("is-swatch-pop");
        }
        if (typeof ctx.emOnSwatch === "function") {
          ctx.emOnSwatch(opt);
        }
      });
    });

    const ctaBtn = document.getElementById("em-btn-cta");
    if (ctaBtn) {
      ctaBtn.addEventListener("click", () => {
        if (hasMs) finishEarnedModal(nextMilestones);
        else finishEarnedModal(null);
      });
    }

    modal.classList.remove("hidden");
  }

  function openGardenBloomPicker(slotIdx) {
    const idx = Math.max(1, Math.min(9, Number(slotIdx) || 1));
    const th = (ctx.data && ctx.data.treehouse) || {};
    const slotMeta = (th.marigolds || []).find((m) => Number(m.index) === idx) || { index: idx, file: idx % 2 === 0 ? "marigold_2.png" : "marigold_1.png" };
    const pal = getGardenPalette();
    const profile = getActiveProfile();
    const curId = getChoiceStyle(profile, "garden", String(idx)) || (pal[0] && pal[0].id);
    const rs = ensureRewardStyles(profile);
    if (rs.unpickedBlooms[String(idx)]) {
      delete rs.unpickedBlooms[String(idx)];
      saveStore();
    }
    const initSrc = resolveJourneyAsset(resolveGardenBloomAsset(slotMeta, curId));
    openStylePickerModal({
      kicker: "GARDEN BLOOM",
      title: "Plant Your Flower!",
      sub: `Bloom ${idx} / 9 in your Treehouse garden`,
      pill: `<span class="em-quiet-pill">&#10003; Change anytime in Treehouse</span>`,
      heroHtml: `<div class="em-hero-wrap"><img class="em-hero-img" src="${escapeHtml(initSrc)}" alt="" /></div>`,
      palette: pal,
      selectedId: curId,
      choiceLabel: "Choose flower color",
      ctaText: "Plant in Treehouse &#10003;",
      onSelect: (opt) => {
        setChoiceStyle("garden", String(idx), opt.id);
        const heroImg = document.querySelector("#em-modal-body .em-hero-img");
        if (heroImg) heroImg.src = resolveJourneyAsset(resolveGardenBloomAsset(slotMeta, opt.id));
        if (ctx.activeSubTab === "treehouse") renderJourneyPanel();
      },
      onDone: () => {
        if (ctx.activeSubTab === "treehouse") renderJourneyPanel();
      },
    });
  }

  function openEarnedReveal(res, onContinue) {
    if (!res) {
      if (typeof onContinue === "function") onContinue();
      return;
    }
    const profile = getActiveProfile();
    const newMs = Array.isArray(res.newMilestones) ? res.newMilestones : [];
    const hasMs = newMs.length > 0;
    const ctaText = hasMs
      ? `Open New Postcard${newMs.length > 1 ? "s" : ""}! &#9993; &rarr;`
      : "Continue &rarr;";

    let kicker = "PASSPORT STAMP";
    let title = res.stampLabel || "Passport Stamped!";
    let sub = res.treehouseHint || "Checked off in your Marathi Passport!";
    let pill = "";
    let heroHtml = "";
    let palette = [];
    let selectedId = "";
    let choiceLabel = "Pick your ink color";
    let onSelect = null;

    if (res.earnedKeepsake && res.earnedKeepsake.imgPath && res.bookId) {
      const ks = res.earnedKeepsake;
      const ksPal = getKeepsakePalette(res.bookId);
      const curKsId = getChoiceStyle(profile, "keepsakes", res.bookId) || (ksPal[0] && ksPal[0].id) || "classic";
      const thKs = ((ctx.data && ctx.data.treehouse && ctx.data.treehouse.keepsakes) || []).find((k) => k.book_id === res.bookId);
      const fallbackFile = (thKs && thKs.file) || "";
      const ksSrc = ksPal.length
        ? resolveJourneyAsset(resolveKeepsakeAsset(res.bookId, fallbackFile, curKsId))
        : resolveJourneyAsset(ks.imgPath);
      kicker = "TREEHOUSE KEEPSAKE";
      title = "Added to Your Treehouse!";
      sub = `${ks.keepsake_en || ""}${ks.bookNumber ? ` \u00b7 Book ${ks.bookNumber}` : ""}`;
      pill = `<span class="em-quiet-pill">\u2713 Checked off in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img" src="${escapeHtml(ksSrc)}" alt="${escapeHtml(ks.keepsake_en || "")}" /></div>`;
      palette = ksPal;
      selectedId = curKsId;
      choiceLabel = "Pick your keepsake color";
      onSelect = (opt) => {
        setChoiceStyle("keepsakes", res.bookId, opt.id);
        const heroImg = document.querySelector("#em-modal-body .em-hero-img");
        if (heroImg && opt.file) heroImg.src = resolveJourneyAsset(`journey_assets/treehouse/${opt.file}`);
      };
    } else if (res.earnedLantern && res.scriptId) {
      const lt = res.earnedLantern;
      const ltPal = getLanternPalette();
      const curLtId = getChoiceStyle(profile, "lanterns", res.scriptId) || (ltPal[0] && ltPal[0].id) || "gold";
      kicker = "TREEHOUSE LANTERN";
      title = "New Letter Lantern!";
      sub = `Lesson ${lt.lessonNumber} lit up in your Treehouse`;
      pill = `<span class="em-quiet-pill">\u2713 Sealed in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap em-lantern-hero"><img class="em-hero-img em-lantern-img" src="${escapeHtml(resolveJourneyAsset(resolveLanternAsset(curLtId)))}" alt="" /><span class="em-lantern-letter">${escapeHtml(lt.letter)}</span></div>`;
      palette = ltPal;
      selectedId = curLtId;
      choiceLabel = "Pick lantern glow";
      onSelect = (opt) => {
        setChoiceStyle("lanterns", res.scriptId, opt.id);
        const heroImg = document.querySelector("#em-modal-body .em-hero-img");
        if (heroImg && opt.file) heroImg.src = resolveJourneyAsset(`journey_assets/treehouse/${opt.file}`);
      };
    } else if (res.scriptId && !res.bookId) {
      const sl = getAvailableScripts().find((s) => s.id === res.scriptId);
      const firstLetter = (sl && sl.letters && sl.letters[0]) || {};
      const glyph = (sl && sl.summary_letters && sl.summary_letters[0]) || firstLetter.char || (sl ? String(sl.lesson_number) : "अ");
      const sealPal = getSealPalette();
      const curSealId = getChoiceStyle(profile, "seals", res.scriptId) || (sealPal[0] && sealPal[0].id) || "classic";
      kicker = "SCRIPT WAX SEAL";
      title = res.stampLabel || "Script Sealed!";
      sub = res.treehouseHint || "Stamped in your Script Passport!";
      heroHtml = `<div class="em-hero-wrap">${scriptSealHtml(glyph, true, "em-seal-hero", curSealId)}</div>`;
      palette = sealPal;
      selectedId = curSealId;
      choiceLabel = "Pick wax seal color";
      onSelect = (opt) => {
        setChoiceStyle("seals", res.scriptId, opt.id);
        const bgImg = document.querySelector("#em-modal-body .jp-seal-bg-img");
        const ltrEl = document.querySelector("#em-modal-body .jp-seal-letter");
        if (bgImg && opt.file) bgImg.src = resolveJourneyAsset(opt.file);
        if (ltrEl && opt.letter_color) ltrEl.style.color = opt.letter_color;
      };
    } else {
      const sk = res.stampKey || "quiz";
      const slot = getActiveSlotForMode(res.mode) || "quiz";
      const stampStorageKey = res.bookId ? `${res.bookId}:${slot}` : "";
      const sPal = getStampPalette(sk);
      const curStampId = (stampStorageKey && getChoiceStyle(profile, "stamps", stampStorageKey)) || (sPal[0] && sPal[0].id) || "classic";
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img em-stamp-hero" src="${escapeHtml(resolveJourneyAsset(resolveStampAsset(sk, curStampId)))}" alt="" /></div>`;
      if (stampStorageKey) {
        palette = sPal;
        selectedId = curStampId;
        choiceLabel = "Pick ink color";
        onSelect = (opt) => {
          setChoiceStyle("stamps", stampStorageKey, opt.id);
          const heroImg = document.querySelector("#em-modal-body .em-hero-img");
          if (heroImg && opt.file) heroImg.src = resolveJourneyAsset(opt.file);
        };
      }
    }

    openStylePickerModal({
      kicker,
      title,
      sub,
      pill,
      heroHtml,
      palette,
      selectedId,
      choiceLabel,
      ctaText,
      onSelect,
      onDone: onContinue,
      nextMilestones: newMs,
    });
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
    const theme = resolvePostcardTheme(profile, m.id);
    const unlockedMeta = (profile.unlockedMilestones && profile.unlockedMilestones[m.id]) || {};
    const dateStr = formatShortDate(unlockedMeta.unlockedAt) || formatShortDate(localDateStr());
    const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
    const artSrc = m.art_file ? resolveJourneyAsset(m.art_file) : "";
    const stampSrc = resolveJourneyAsset(theme.postage);

    sheet.innerHTML = `
      <div class="pps-card" data-pc-theme="${escapeHtml(theme.id)}">
        <div class="pps-top">
          <div>
            <p class="pps-kicker">MY JOURNEY POSTCARD &middot; ${escapeHtml(castLabel)}</p>
          </div>
          <div class="pps-stamp" aria-hidden="true"><img class="pps-stamp-img" src="${escapeHtml(stampSrc)}" alt="" /></div>
        </div>
        ${artSrc ? `<div class="pps-art-wrap"><img class="pps-art" src="${escapeHtml(artSrc)}" alt="${escapeHtml(m.title_en)}" /></div>` : ""}
        <div class="pps-body">
          <h1 class="pps-mr-title">${escapeHtml(m.title_mr || m.title_en)}</h1>
          <p class="pps-en-sub">${escapeHtml(m.title_en)}</p>
        </div>
        <div class="pps-footer">
          <span class="pps-reader">For <strong>${escapeHtml(profile.name)}</strong> &middot; ${escapeHtml(dateStr)}</span>
          <span class="pps-credit">By Sukhada Fadnavis &middot; Maya and Leo Learn Marathi</span>
        </div>
      </div>
    `;

    const imgs = Array.from(sheet.querySelectorAll("img"));
    const pending = imgs.filter((im) => !im.complete);
    let fired = false;
    const firePrint = () => {
      if (fired) return;
      fired = true;
      try {
        window.print();
      } catch (_) {}
    };
    if (pending.length > 0) {
      let left = pending.length;
      const doneOne = () => {
        left -= 1;
        if (left <= 0) firePrint();
      };
      pending.forEach((im) => {
        im.addEventListener("load", doneOne, { once: true });
        im.addEventListener("error", doneOne, { once: true });
      });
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
    const themePal = getPostcardPalette();
    const theme = resolvePostcardTheme(profile, m.id);
    const total = ctx.pcQueue.length;
    const hasNext = ctx.pcIndex < total - 1;
    const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
    const prefs = readDisplayPrefs();
    const envSrc = resolveJourneyAsset(theme.envelope);
    const postageSrc = resolveJourneyAsset(theme.postage);
    const envKicker = `&#10022; NEW MAIL${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const kickerText = `${ctx.pcIsNew ? "&#10022; NEW POSTCARD" : "MY POSTCARD"}${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const ctaText = hasNext ? "Next Postcard &rarr;" : ctx.pcIsNew ? "Keep in My Postcards &#10003;" : "Done";
    const artSrc = m.art_file ? resolveJourneyAsset(m.art_file) : "";
    const audioSrc = m.audio_file ? resolveJourneyAsset(m.audio_file) : "";

    const themeBtnsHtml = themePal
      .map(
        (opt) => `<button type="button" class="pc-theme-btn${opt.id === theme.id ? " is-selected" : ""}"
          data-pc-pick-theme="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === theme.id}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(opt.mr)})">
          <span class="pc-theme-dot" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="pc-theme-mr">${escapeHtml(opt.mr)}</span>
          <span class="pc-theme-en">${escapeHtml(opt.en)}</span>
        </button>`
      )
      .join("");

    body.innerHTML = `
      <div class="pc-flip-scene">
        <div class="pc-flip-inner${ctx.pcFlipped ? " is-flipped" : ""}" id="pc-flip-inner">
          <div class="pc-flip-face pc-flip-face-front" aria-hidden="${ctx.pcFlipped ? "true" : "false"}">
            <div class="pc-envelope-card" id="pc-envelope-trigger" data-pc-theme="${escapeHtml(theme.id)}" role="button" tabindex="0" aria-label="Tap to open envelope from ${escapeHtml(castLabel)}">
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
            <div class="pc-card-frame" data-pc-theme="${escapeHtml(theme.id)}">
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
              <h2 id="pc-modal-title" class="pc-modal-mr-title">${escapeHtml(m.title_mr || m.title_en)}</h2>
              <p class="pc-modal-en-sub">${escapeHtml(m.title_en)}</p>
              <div class="pc-theme-picker" role="group" aria-label="Postcard stamp and border style">
                <span class="pc-theme-lbl">Style:</span>
                ${themeBtnsHtml}
              </div>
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

    body.querySelectorAll("[data-pc-pick-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedId = btn.dataset.pcPickTheme || "";
        const opt = pickPaletteOption(themePal, pickedId);
        if (!opt) return;
        setChoiceStyle("postcards", m.id, opt.id);

        body.querySelectorAll("[data-pc-pick-theme]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-pressed", String(on));
        });
        const cardFrame = body.querySelector(".pc-card-frame");
        const envCard = body.querySelector(".pc-envelope-card");
        if (cardFrame) cardFrame.setAttribute("data-pc-theme", opt.id);
        if (envCard) envCard.setAttribute("data-pc-theme", opt.id);
        const envImg = body.querySelector(".pc-env-img");
        const envPost = body.querySelector(".pc-env-postage");
        const backPost = body.querySelector(".pc-postage-img");
        if (envImg) envImg.src = resolveJourneyAsset(opt.envelope);
        if (envPost) envPost.src = resolveJourneyAsset(opt.postage);
        if (backPost) backPost.src = resolveJourneyAsset(opt.postage);

        if (ctx.activeSubTab === "postcards") {
          renderJourneyPanel();
        }
      });
    });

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
    const rs = ensureRewardStyles(profile);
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
        const variantId = rs.stamps[`${result.bookId}:${slotKey}`] || "";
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
        return `<div class="${cls}">${stampArtHtml(kind, status, levelTag, variantId)}<span class="cj-stamp-lbl">${label}</span>${badge}</div>`;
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
      const sealVar = rs.seals[result.scriptId] || "";
      stripHtml = `
        <div class="cj-script-strip">
          <div class="cj-script-seal-wrap${!isRerender ? " is-just-stamped" : ""}">
            ${scriptSealHtml(letter, done, "cj-seal-lg", sealVar)}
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
    if (ctx.activeSubTab === "postcards" || ctx.activeSubTab === "wordtree") {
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
    if (subTab && ["passport", "treehouse", "wordtree", "postcards"].includes(subTab)) {
      if (subTab !== "passport") ctx.passportPaintMode = false;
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
    normalizeWordTreeKey,
    getWordTreeLeaves,
    recordWordTreeLeaf,
    recordMemoryRoundComplete,
    renderWordTreeSvg,
    renderCompleteBanner,
    refreshDisplayPrefs,
    openEarnedReveal,
    openGardenBloomPicker,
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
