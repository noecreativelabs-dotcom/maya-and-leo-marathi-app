/* ==========================================================================
   Maya and Leo Learn Marathi — My Journey Engine (v2.3.1 · v3.22.3)
   Self-contained module for:
   - Fresh v2 multi-profile localStorage (`maya_leo_marathi_journey_v2`)
   - ZERO inheritance from legacy `maya_leo_marathi_progress_v1`
   - Up to 3 local profiles + UTF-8 safe Backup/Restore (code & JSON file)
   - 9-Color Watercolor + Metallic <canvas> Tinting Engine (masked, cached)
   - Randomized calm 3-color choice pickers + spoken Marathi color words
   - Live interactive 2:3 watercolor Treehouse + Fullscreen Treehouse modal
   - Storybook Passport (watercolor stamp PNGs + Devanagari wax seals + L1→L2→L3 + Paint Colors mode)
   - Effort-gated floating garden toast (`effortKeys`, zero passive-Next farming)
   - Option A "Just Earned!" reveal modal with calm 3-choice color picker
   - Illustrated, voiced & printable Milestone Postcards (pc-01..pc-15) with sealed envelope 3D flip + 9 dynamic themes
   - Single-instance calm Marathi Web Audio API sequence manager synced with app.js
   ========================================================================== */

(function () {
  "use strict";

  const FALLBACK_STORAGE_KEY = "maya_leo_marathi_journey_v2";
  const MAX_PROFILES_FALLBACK = 3;
  const DEFAULT_TH_CAPTION = "Tap the Treehouse to explore full screen, or tap any item to hear Marathi!";
  const DEFAULT_TH_FS_CAPTION = "Tap any keepsake, flower, lantern, bird, or duck to hear its Marathi name!";
  const DEFAULT_MARIGOLD_THRESHOLDS = [5, 15, 25, 35, 45, 55, 65, 75, 90];

  const DEFAULT_COLOR_PALETTE = [
    { id: "red", mr: "लाल", mr_f: "लाल", en: "Red", hex: "#CF5248", h: 4, sTarget: 0.60, vGain: 0.43, vLift: 0.48, contrast: 1.02, letterColor: "#9E3436", pcBorder: "#C9584E", pcTint: "rgba(207, 82, 72, 0.08)", audio_m: "script_assets/audio/w_laal.mp3", audio_f: "script_assets/audio/w_laal.mp3" },
    { id: "orange", mr: "केशरी", mr_f: "केशरी", en: "Orange", hex: "#E68635", h: 26, sTarget: 0.70, vGain: 0.37, vLift: 0.60, contrast: 1.00, letterColor: "#B55315", pcBorder: "#DE8133", pcTint: "rgba(230, 134, 53, 0.09)", audio_m: "journey_assets/audio/color_orange.mp3", audio_f: "journey_assets/audio/color_orange.mp3" },
    { id: "yellow", mr: "पिवळा", mr_f: "पिवळी", en: "Yellow", hex: "#F3CA48", h: 49, sTarget: 0.68, vGain: 0.25, vLift: 0.74, contrast: 0.95, letterColor: "#9A6F0A", pcBorder: "#E0B638", pcTint: "rgba(243, 202, 72, 0.11)", audio_m: "journey_assets/audio/color_yellow_m.mp3", audio_f: { book: "marathi-02-journey-to-school", rel: "assets/audio/sq_pivli.mp3" } },
    { id: "green", mr: "हिरवा", mr_f: "हिरवी", en: "Green", hex: "#5E9C6F", h: 138, sTarget: 0.46, vGain: 0.43, vLift: 0.48, contrast: 1.00, letterColor: "#2F6347", pcBorder: "#5D996D", pcTint: "rgba(94, 156, 111, 0.08)", audio_m: "journey_assets/audio/color_green_m.mp3", audio_f: "journey_assets/audio/color_green_f.mp3" },
    { id: "blue", mr: "निळा", mr_f: "निळी", en: "Blue", hex: "#5690B8", h: 206, sTarget: 0.50, vGain: 0.43, vLift: 0.50, contrast: 1.00, letterColor: "#295472", pcBorder: "#558CB3", pcTint: "rgba(86, 144, 184, 0.08)", audio_m: "journey_assets/audio/color_blue_m.mp3", audio_f: "journey_assets/audio/color_blue_f.mp3" },
    { id: "purple", mr: "जांभळा", mr_f: "जांभळी", en: "Purple", hex: "#976BB0", h: 278, sTarget: 0.44, vGain: 0.44, vLift: 0.48, contrast: 1.02, letterColor: "#62377A", pcBorder: "#9267AB", pcTint: "rgba(151, 107, 176, 0.08)", audio_m: "journey_assets/audio/color_purple_m.mp3", audio_f: "journey_assets/audio/color_purple_f.mp3" },
    { id: "pink", mr: "गुलाबी", mr_f: "गुलाबी", en: "Pink", hex: "#E695A8", h: 344, sTarget: 0.36, vGain: 0.26, vLift: 0.72, contrast: 0.94, letterColor: "#A8425B", pcBorder: "#DF8DA0", pcTint: "rgba(230, 149, 168, 0.09)", audio_m: { book: "marathi-08-disney-world", rel: "assets/audio/mr_07_gulabi.mp3" }, audio_f: { book: "marathi-08-disney-world", rel: "assets/audio/mr_07_gulabi.mp3" } },
    { id: "gold", mr: "सोनेरी", mr_f: "सोनेरी", en: "Gold", hex: "#C99A3B", h: 40, sTarget: 0.60, vGain: 0.55, vLift: 0.44, contrast: 1.45, letterColor: "#855D14", pcBorder: "#C4973A", pcTint: "rgba(201, 154, 59, 0.10)", audio_m: "journey_assets/audio/color_gold.mp3", audio_f: "journey_assets/audio/color_gold.mp3" },
    { id: "silver", mr: "चंदेरी", mr_f: "चंदेरी", en: "Silver", hex: "#A3ADB9", h: 214, sTarget: 0.12, vGain: 0.51, vLift: 0.48, contrast: 1.50, letterColor: "#4F5A66", pcBorder: "#98A2AE", pcTint: "rgba(163, 173, 185, 0.10)", audio_m: "journey_assets/audio/color_silver.mp3", audio_f: "journey_assets/audio/color_silver.mp3" },
  ];

  const imgLoadCache = new Map();
  const tintedCache = new Map();
  const tintedInflight = new Map();
  const audioBufferCache = new Map();
  const audioBufferInflight = new Map();
  let sharedAudioCtx = null;
  let activeWebAudioSources = [];

  const ctx = {
    data: null,
    lessonsRegistry: null,
    scriptData: null,
    appVer: "3.22.3",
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
    audioSeqToken: 0,
    audioSeqTimer: null,
    thCaptionHtml: "",
    thSelected: null,
    thFsOpen: false,
    thFsResizeObserver: null,
    toastTimer: null,
    pcQueue: [],
    pcIndex: 0,
    pcIsNew: true,
    pcFlipped: false,
    pcChoicesMap: {},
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

  function resolveAudioSpec(spec) {
    if (!spec) return "";
    if (typeof spec === "object" && spec.book && spec.rel) {
      return resolveBookAudio(spec.book, spec.rel);
    }
    if (typeof spec === "string") {
      if (spec.startsWith("script_assets/")) {
        const bundle = window.__STANDALONE_BUNDLE__;
        if (bundle && bundle.scriptAssets && bundle.scriptAssets[spec]) {
          return bundle.scriptAssets[spec];
        }
        return withVer(spec);
      }
      return resolveJourneyAsset(spec);
    }
    return "";
  }

  function getOrCreateAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
        sharedAudioCtx = new AudioCtx();
      }
      if (sharedAudioCtx.state === "suspended" && typeof sharedAudioCtx.resume === "function") {
        const res = sharedAudioCtx.resume();
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
      return sharedAudioCtx;
    } catch (_) {
      return null;
    }
  }

  function decodeAudioBufferCompat(audioCtx, arrayBuf) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const onOk = (decoded) => {
        if (!settled) {
          settled = true;
          resolve(decoded);
        }
      };
      const onErr = (err) => {
        if (!settled) {
          settled = true;
          reject(err || new Error("decodeAudioData failed"));
        }
      };
      try {
        const p = audioCtx.decodeAudioData(arrayBuf, onOk, onErr);
        if (p && typeof p.then === "function") {
          p.then(onOk, onErr);
        }
      } catch (err) {
        onErr(err);
      }
    });
  }

  function loadAudioBuffer(audioCtx, url) {
    if (!audioCtx || !url) return Promise.reject(new Error("Missing AudioContext or URL"));
    if (audioBufferCache.has(url)) {
      return Promise.resolve(audioBufferCache.get(url));
    }
    if (audioBufferInflight.has(url)) {
      return audioBufferInflight.get(url);
    }
    const promise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
        return res.arrayBuffer();
      })
      .then((arrBuf) => decodeAudioBufferCompat(audioCtx, arrBuf.slice(0)))
      .then((decoded) => {
        audioBufferInflight.delete(url);
        audioBufferCache.set(url, decoded);
        return decoded;
      })
      .catch((err) => {
        audioBufferInflight.delete(url);
        throw err;
      });
    audioBufferInflight.set(url, promise);
    return promise;
  }

  function computeTrimBounds(buf, item) {
    if (!buf || !buf.duration) return { offset: 0, duration: 0 };
    const tightTrim = Boolean(item && item.tightTrim);
    const trimLeadOnly = Boolean(item && item.trimLeadOnly);
    if (!tightTrim && !trimLeadOnly) {
      return { offset: 0, duration: buf.duration };
    }
    try {
      const data = buf.getChannelData(0);
      const len = data.length;
      const sr = buf.sampleRate || 44100;
      let firstIdx = -1;
      for (let i = 0; i < len; i += 1) {
        if (Math.abs(data[i]) > 0.014) {
          firstIdx = i;
          break;
        }
      }
      if (firstIdx < 0) return { offset: 0, duration: buf.duration };
      const trimStart = Math.max(0, firstIdx / sr - 0.010);
      let trimEnd = buf.duration;
      if (tightTrim) {
        let lastIdx = -1;
        for (let i = len - 1; i >= firstIdx; i -= 1) {
          if (Math.abs(data[i]) > 0.012) {
            lastIdx = i;
            break;
          }
        }
        if (lastIdx >= firstIdx) {
          trimEnd = Math.min(buf.duration, lastIdx / sr + 0.018);
        }
      }
      const dur = trimEnd - trimStart;
      if (!Number.isFinite(dur) || dur <= 0.02) {
        return { offset: 0, duration: buf.duration };
      }
      return { offset: trimStart, duration: dur };
    } catch (_) {
      return { offset: 0, duration: buf.duration };
    }
  }

  function stopJourneyAudio() {
    ctx.audioSeqToken += 1;
    if (ctx.audioSeqTimer) {
      clearTimeout(ctx.audioSeqTimer);
      ctx.audioSeqTimer = null;
    }
    if (activeWebAudioSources.length) {
      const prevSources = activeWebAudioSources;
      activeWebAudioSources = [];
      prevSources.forEach((src) => {
        try {
          src.onended = null;
        } catch (_) {}
        try {
          src.stop(0);
        } catch (_) {}
        try {
          src.disconnect();
        } catch (_) {}
      });
    }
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

  function playAudioSequence(urls, opts) {
    const o = opts && typeof opts === "object" ? opts : {};
    const triggerBtn = o.triggerBtn || null;
    const defaultGapMs = Number.isFinite(Number(o.gapMs)) ? Math.max(0, Number(o.gapMs)) : 20;
    const onFinish = typeof o.onFinish === "function" ? o.onFinish : null;

    stopJourneyAudio();
    if (typeof ctx.stopAppAudio === "function") {
      ctx.stopAppAudio();
    }
    const voiceEnabled = typeof ctx.isVoiceOn === "function" ? ctx.isVoiceOn() : true;
    const rawList = (Array.isArray(urls) ? urls : []).filter((item) => {
      if (typeof item === "string") return Boolean(item);
      return Boolean(item && item.url);
    });
    if (!voiceEnabled || !rawList.length) {
      if (onFinish) onFinish();
      return;
    }

    const isMulti = rawList.length > 1;
    const list = rawList.map((item, idx) => {
      if (typeof item === "string") {
        return {
          url: item,
          gapAfterMs: idx < rawList.length - 1 ? defaultGapMs : 0,
          tightTrim: isMulti,
          trimLeadOnly: false,
        };
      }
      const gapAfterMs =
        idx < rawList.length - 1
          ? Number.isFinite(Number(item.gapAfterMs))
            ? Math.max(0, Number(item.gapAfterMs))
            : defaultGapMs
          : 0;
      const tightTrim =
        typeof item.tightTrim === "boolean" ? item.tightTrim : isMulti;
      return {
        url: item.url,
        gapAfterMs,
        tightTrim,
        trimLeadOnly: Boolean(item.trimLeadOnly),
      };
    });

    const myToken = ctx.audioSeqToken;
    ctx.activeAudioBtn = triggerBtn;
    if (triggerBtn) triggerBtn.classList.add("is-speaking");

    const finish = () => {
      if (ctx.audioSeqToken !== myToken) return;
      ctx.activeAudio = null;
      activeWebAudioSources = [];
      if (ctx.audioSeqTimer) {
        clearTimeout(ctx.audioSeqTimer);
        ctx.audioSeqTimer = null;
      }
      if (ctx.activeAudioBtn) {
        ctx.activeAudioBtn.classList.remove("is-speaking");
        ctx.activeAudioBtn = null;
      }
      if (triggerBtn) triggerBtn.classList.remove("is-speaking");
      if (onFinish) onFinish();
    };

    const playHtmlFallback = () => {
      if (ctx.audioSeqToken !== myToken) return;
      window.__mlJourneyLastAudio = {
        mode: "htmlaudio",
        token: myToken,
        timestamp: Date.now(),
        urls: list.map((it) => it.url),
        gapsMs: list.slice(0, -1).map((it) => it.gapAfterMs),
      };
      const playStep = (idx) => {
        if (ctx.audioSeqToken !== myToken) return;
        if (idx >= list.length) {
          finish();
          return;
        }
        const item = list[idx];
        const audio = new Audio(item.url);
        ctx.activeAudio = audio;
        let advanced = false;
        const next = () => {
          if (advanced || ctx.audioSeqToken !== myToken) return;
          advanced = true;
          if (ctx.activeAudio === audio) ctx.activeAudio = null;
          if (idx + 1 >= list.length) {
            finish();
          } else if (item.gapAfterMs > 0) {
            ctx.audioSeqTimer = setTimeout(() => {
              ctx.audioSeqTimer = null;
              playStep(idx + 1);
            }, item.gapAfterMs);
          } else {
            playStep(idx + 1);
          }
        };
        audio.addEventListener("ended", next, { once: true });
        audio.addEventListener("error", next, { once: true });
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === "function") {
          playPromise.catch(() => next());
        }
      };
      playStep(0);
    };

    // Synchronously create/resume AudioContext inside user gesture (required for iOS Safari)
    const audioCtx = getOrCreateAudioContext();
    if (!audioCtx || typeof window.fetch !== "function") {
      playHtmlFallback();
      return;
    }

    Promise.all(list.map((it) => loadAudioBuffer(audioCtx, it.url)))
      .then((buffers) => {
        if (ctx.audioSeqToken !== myToken) return;
        if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
          audioCtx.resume().catch(() => {});
        }
        const sources = [];
        const scheduledClips = [];
        const startBase = audioCtx.currentTime + 0.012;
        let cursor = startBase;

        for (let i = 0; i < buffers.length; i += 1) {
          const buf = buffers[i];
          const item = list[i];
          const bounds = computeTrimBounds(buf, item);
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          src.connect(audioCtx.destination);
          src.start(cursor, bounds.offset, bounds.duration);
          sources.push(src);
          scheduledClips.push({
            url: item.url,
            startAt: cursor,
            offset: bounds.offset,
            duration: bounds.duration,
            rawDuration: buf.duration,
            gapAfterMs: i < buffers.length - 1 ? item.gapAfterMs : 0,
            tightTrim: item.tightTrim,
            trimLeadOnly: item.trimLeadOnly,
          });
          cursor += bounds.duration + (i < buffers.length - 1 ? item.gapAfterMs / 1000 : 0);
        }

        activeWebAudioSources = sources;
        window.__mlJourneyLastAudio = {
          mode: "webaudio",
          token: myToken,
          timestamp: Date.now(),
          urls: scheduledClips.map((c) => c.url),
          gapsMs: scheduledClips.slice(0, -1).map((c) => c.gapAfterMs),
          clips: scheduledClips,
        };

        const totalMs = Math.max(0, Math.ceil((cursor - audioCtx.currentTime) * 1000));
        const lastSrc = sources[sources.length - 1];
        if (lastSrc) {
          lastSrc.onended = () => finish();
        }
        ctx.audioSeqTimer = setTimeout(() => {
          ctx.audioSeqTimer = null;
          finish();
        }, totalMs + 120);
      })
      .catch(() => {
        if (ctx.audioSeqToken !== myToken) return;
        playHtmlFallback();
      });
  }

  function playJourneyAudio(srcUrl, triggerBtn) {
    if (!srcUrl) {
      stopJourneyAudio();
      return;
    }
    playAudioSequence([{ url: srcUrl, gapAfterMs: 0, tightTrim: false }], { triggerBtn, gapMs: 0 });
  }

  function getLanternSlot(th, idx, total) {
    const arr = (th && Array.isArray(th.lanterns) && th.lanterns) || [];
    if (idx < arr.length && total <= arr.length) return arr[idx];
    const t = total > 1 ? idx / (total - 1) : 0.5;
    return {
      index: idx + 1,
      file: "lantern_blank.png",
      x: Number((40.6 + t * 27.0).toFixed(2)),
      y: Number((44.9 + 4.2 * (1 - Math.pow(2 * t - 1, 2))).toFixed(2)),
      w: Number(Math.max(3.2, Math.min(4.25, 29.75 / Math.max(total, 7))).toFixed(2)),
    };
  }

  function formatThCaption(mrText, enText) {
    if (mrText && enText) {
      return `<span class="th-cap-line"><span class="th-cap-mr">${escapeHtml(mrText)}</span></span><span class="th-cap-line"><span class="th-cap-en">${escapeHtml(enText)}</span></span>`;
    }
    if (mrText) return `<span class="th-cap-line"><span class="th-cap-mr">${escapeHtml(mrText)}</span></span>`;
    return `<span class="th-cap-line"><span class="th-cap-en">${escapeHtml(enText || DEFAULT_TH_CAPTION)}</span></span>`;
  }

  function setThCaption(htmlStr, barEl) {
    ctx.thCaptionHtml = htmlStr;
    const target = barEl || document.getElementById("th-caption-bar");
    if (target) target.innerHTML = htmlStr;
    if (barEl && barEl.id === "th-fs-caption-bar") {
      const inlineBar = document.getElementById("th-caption-bar");
      if (inlineBar) inlineBar.innerHTML = htmlStr;
      requestAnimationFrame(fitThFsStage);
    }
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

  // ---------- 9-Color Master Palette & Legacy Migration ----------
  function getMasterColorPalette() {
    const arr = ctx.data && Array.isArray(ctx.data.color_palette) ? ctx.data.color_palette : null;
    return arr && arr.length ? arr : DEFAULT_COLOR_PALETTE;
  }

  function getColorById(id) {
    const pal = getMasterColorPalette();
    if (id) {
      const hit = pal.find((c) => c && c.id === id);
      if (hit) return hit;
    }
    return pal[0];
  }

  function isValidColorId(id) {
    if (!id) return false;
    return getMasterColorPalette().some((c) => c && c.id === id);
  }

  function colorLabelMr(colorObj, gender) {
    if (!colorObj) return "";
    return gender === "f" ? colorObj.mr_f || colorObj.mr || "" : colorObj.mr || "";
  }

  function colorAudioUrl(colorId, gender) {
    const c = getColorById(colorId);
    if (!c) return "";
    const spec = gender === "f" ? c.audio_f || c.audio_m : c.audio_m || c.audio_f;
    return resolveAudioSpec(spec);
  }

  const LEGACY_KEEPSAKE_COLOR_MAP = {
    "marathi-01-morning-routine": { classic: "orange", alt1: "green", alt2: "blue" },
    "marathi-02-journey-to-school": { classic: "yellow", alt1: "red", alt2: "green" },
    "marathi-03-at-school": { classic: "gold", alt1: "pink", alt2: "blue" },
    "marathi-04-back-home": { classic: "yellow", alt1: "red", alt2: "green" },
    "marathi-05-night-routine": { classic: "blue", alt1: "pink", alt2: "green" },
    "marathi-06-visiting-cousins": { classic: "red", alt1: "green", alt2: "blue" },
    "marathi-07-christmas": { classic: "red", alt1: "green", alt2: "blue" },
    "marathi-08-disney-world": { classic: "pink", alt1: "gold", alt2: "blue" },
    "marathi-09-chandrachi-sobat": { classic: "gold", alt1: "pink", alt2: "silver" },
  };

  function getDefaultColorId(bucket, key, extraHint) {
    const rc = getRewardChoicesRoot();
    if (bucket === "stamps") {
      const ds = rc.default_stamps || {};
      const hint = extraHint || (key && key.includes(":") ? key.split(":")[1] : "");
      if (hint && ds[hint]) return ds[hint];
      if (hint === "story") return ds.story_l1 || "green";
      return "green";
    }
    if (bucket === "seals") return rc.default_seal || "red";
    if (bucket === "garden") return rc.default_garden || "gold";
    if (bucket === "lanterns") return rc.default_lantern || "gold";
    if (bucket === "postcards") return rc.default_postcard || "gold";
    if (bucket === "keepsakes") {
      const dk = rc.default_keepsakes || {};
      if (key && dk[key]) return dk[key];
      const ks = (ctx.data && ctx.data.book_keepsakes && ctx.data.book_keepsakes[key]) || null;
      if (ks && ks.default_color) return ks.default_color;
      return "gold";
    }
    return "gold";
  }

  function normalizeLegacyColorId(bucket, key, rawId, extraHint) {
    if (isValidColorId(rawId)) return rawId;
    if (!rawId) return getDefaultColorId(bucket, key, extraHint);
    const low = String(rawId).toLowerCase();
    if (isValidColorId(low)) return low;
    if (low === "rose") return "pink";
    if (bucket === "keepsakes") {
      const bookMap = LEGACY_KEEPSAKE_COLOR_MAP[key];
      if (bookMap && bookMap[low]) return bookMap[low];
      if (low === "alt1") return "green";
      if (low === "alt2") return "blue";
      return getDefaultColorId("keepsakes", key, extraHint);
    }
    if (low === "classic") {
      return getDefaultColorId(bucket, key, extraHint);
    }
    return getDefaultColorId(bucket, key, extraHint);
  }

  function sampleRandomColors(count, excludeIds) {
    const exclude = new Set(Array.isArray(excludeIds) ? excludeIds : excludeIds ? [excludeIds] : []);
    const pool = getMasterColorPalette().filter((c) => c && !exclude.has(c.id));
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, Math.max(0, count));
  }

  function buildNewRewardChoices() {
    return sampleRandomColors(3);
  }

  function buildRecolorChoices(currentColorId) {
    const cur = getColorById(currentColorId);
    const others = sampleRandomColors(2, [cur.id]);
    return [cur, ...others];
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

  function getResolvedChoiceColor(profile, bucket, key, extraHint) {
    const raw = getChoiceStyle(profile, bucket, key);
    return normalizeLegacyColorId(bucket, key, raw, extraHint);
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

  // ---------- 2-Pass Watercolor + Metallic <canvas> Tint Engine ----------
  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function hsvToRgb(hDeg, s, v) {
    const h = ((hDeg % 360) + 360) % 360;
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0;
    let g = 0;
    let b = 0;
    if (h < 60) {
      r = c;
      g = x;
    } else if (h < 120) {
      r = x;
      g = c;
    } else if (h < 180) {
      g = c;
      b = x;
    } else if (h < 240) {
      g = x;
      b = c;
    } else if (h < 300) {
      r = x;
      b = c;
    } else {
      r = c;
      b = x;
    }
    return [
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255),
    ];
  }

  function tintImageDataWithMask(baseData, maskData, color) {
    const bd = baseData.data;
    const md = maskData.data;
    const len = bd.length;
    const out = new Uint8ClampedArray(bd);

    const h = Number(color.h) || 0;
    const sTarget = Number(color.sTarget);
    const vGain = Number(color.vGain);
    const vLift = Number(color.vLift);
    const contrast = Number(color.contrast) || 1.0;
    const isMetallic = contrast > 1.15;
    const sCurveK = isMetallic ? Math.min(1, (contrast - 1) * 0.9) : 0;

    // Pass 1: luminance distribution over masked opaque pixels
    let count = 0;
    let sumY = 0;
    let sumY2 = 0;
    for (let i = 0; i < len; i += 4) {
      const a = bd[i + 3];
      const mb = md[i];
      if (a >= 16 && mb >= 90) {
        const y = (0.299 * bd[i] + 0.587 * bd[i + 1] + 0.114 * bd[i + 2]) / 255;
        count += 1;
        sumY += y;
        sumY2 += y * y;
      }
    }
    const meanY = count > 0 ? sumY / count : 0.55;
    const varY = count > 0 ? Math.max(0, sumY2 / count - meanY * meanY) : 0.02;
    const stdY = Math.max(0.055, Math.sqrt(varY));
    const invSpan = 1 / (3.4 * stdY);

    // Pass 2: watercolor / metallic recoloring blended by mask alpha
    for (let i = 0; i < len; i += 4) {
      const a = bd[i + 3];
      const mb = md[i];
      if (a >= 6 && mb > 1) {
        const m = mb / 255;
        const r0 = bd[i];
        const g0 = bd[i + 1];
        const b0 = bd[i + 2];
        const y = (0.299 * r0 + 0.587 * g0 + 0.114 * b0) / 255;
        const t = clamp01(0.5 + (y - meanY) * invSpan);
        let tc = clamp01(0.5 + (t - 0.5) * contrast);
        if (isMetallic) {
          const sc = tc * tc * (3 - 2 * tc);
          tc = tc * (1 - sCurveK) + sc * sCurveK;
        }
        const nv = clamp01(vLift + tc * vGain);
        const hiRoll = tc > 0.62 ? (tc - 0.62) / 0.38 : 0;
        const satRoll = isMetallic ? 0.72 : 0.30;
        const ns = clamp01(sTarget * (1 - hiRoll * hiRoll * satRoll));
        const rgb = hsvToRgb(h, ns, nv);
        out[i] = Math.round(r0 * (1 - m) + rgb[0] * m);
        out[i + 1] = Math.round(g0 * (1 - m) + rgb[1] * m);
        out[i + 2] = Math.round(b0 * (1 - m) + rgb[2] * m);
      }
    }
    return new ImageData(out, baseData.width, baseData.height);
  }

  function getMaskPathForBase(basePath) {
    if (!basePath) return "";
    const clean = String(basePath).split("?")[0];
    const parts = clean.split("/");
    const fileName = parts[parts.length - 1] || "";
    const stem = fileName.replace(/\.[^.]+$/, "");
    if (!stem) return "";
    return `journey_assets/masks/${stem}_mask.png`;
  }

  function loadImageCached(relPath) {
    const resolved = resolveJourneyAsset(relPath);
    if (!resolved) return Promise.reject(new Error("Empty image path"));
    if (imgLoadCache.has(resolved)) return imgLoadCache.get(resolved);
    const p = new Promise((resolve, reject) => {
      const im = new Image();
      im.decoding = "async";
      im.onload = () => resolve(im);
      im.onerror = () => {
        imgLoadCache.delete(resolved);
        reject(new Error(`Failed to load ${relPath}`));
      };
      im.src = resolved;
    });
    imgLoadCache.set(resolved, p);
    return p;
  }

  function getTintedDataUrl(basePath, colorId) {
    if (!basePath || !colorId) return Promise.resolve(resolveJourneyAsset(basePath));
    const cacheKey = `${basePath}|${colorId}`;
    if (tintedCache.has(cacheKey)) {
      return Promise.resolve(tintedCache.get(cacheKey));
    }
    if (tintedInflight.has(cacheKey)) {
      return tintedInflight.get(cacheKey);
    }
    const maskPath = getMaskPathForBase(basePath);
    const colorObj = getColorById(colorId);
    if (!maskPath || !colorObj) {
      return Promise.resolve(resolveJourneyAsset(basePath));
    }
    const work = Promise.all([loadImageCached(basePath), loadImageCached(maskPath)])
      .then(([baseImg, maskImg]) => {
        const w = baseImg.naturalWidth || baseImg.width;
        const h = baseImg.naturalHeight || baseImg.height;
        if (!w || !h) return resolveJourneyAsset(basePath);
        const baseCv = document.createElement("canvas");
        baseCv.width = w;
        baseCv.height = h;
        const bCtx = baseCv.getContext("2d", { willReadFrequently: true });
        bCtx.drawImage(baseImg, 0, 0, w, h);
        const baseData = bCtx.getImageData(0, 0, w, h);

        const maskCv = document.createElement("canvas");
        maskCv.width = w;
        maskCv.height = h;
        const mCtx = maskCv.getContext("2d", { willReadFrequently: true });
        mCtx.drawImage(maskImg, 0, 0, w, h);
        const maskData = mCtx.getImageData(0, 0, w, h);

        const tinted = tintImageDataWithMask(baseData, maskData, colorObj);
        bCtx.putImageData(tinted, 0, 0);
        const dataUrl = baseCv.toDataURL("image/png");
        tintedCache.set(cacheKey, dataUrl);
        return dataUrl;
      })
      .catch(() => resolveJourneyAsset(basePath))
      .finally(() => {
        tintedInflight.delete(cacheKey);
      });
    tintedInflight.set(cacheKey, work);
    return work;
  }

  function tintImgAttrs(basePath, colorId) {
    const cacheKey = `${basePath}|${colorId}`;
    const initialSrc = tintedCache.has(cacheKey) ? tintedCache.get(cacheKey) : resolveJourneyAsset(basePath);
    return `src="${escapeHtml(initialSrc)}" data-tint-base="${escapeHtml(basePath)}" data-tint-color="${escapeHtml(colorId)}"`;
  }

  function hydrateTintedImages(root) {
    const container = root || document;
    if (!container || typeof container.querySelectorAll !== "function") return Promise.resolve();
    const imgs = Array.from(container.querySelectorAll("img[data-tint-base][data-tint-color]"));
    if (!imgs.length) return Promise.resolve();
    const tasks = imgs.map((im) => {
      const basePath = im.dataset.tintBase || "";
      const colorId = im.dataset.tintColor || "";
      if (!basePath || !colorId) return Promise.resolve();
      const cacheKey = `${basePath}|${colorId}`;
      if (tintedCache.has(cacheKey)) {
        const cached = tintedCache.get(cacheKey);
        if (im.src !== cached) im.src = cached;
        return Promise.resolve();
      }
      return getTintedDataUrl(basePath, colorId).then((dataUrl) => {
        if (dataUrl && im.dataset.tintBase === basePath && im.dataset.tintColor === colorId) {
          im.src = dataUrl;
        }
      });
    });
    return Promise.all(tasks).then(() => undefined);
  }

  function resolveStampBasePath(stampKey) {
    return getStampAssetPath(stampKey, `journey_assets/stamps/stamp_${stampKey}.png`);
  }

  function resolveSealBasePath() {
    return getStampAssetPath("seal_bg", "journey_assets/stamps/seal_crimson_bg.png");
  }

  function resolvePostageBasePath() {
    return getStampAssetPath("postage", "journey_assets/stamps/postage_stamp.png");
  }

  function resolveEnvelopeBasePath() {
    return getStampAssetPath("envelope", "journey_assets/stamps/envelope_sealed.png");
  }

  function resolveGardenBloomBasePath(slotMeta) {
    const baseFile = (slotMeta && slotMeta.file) || "marigold_1.png";
    return `journey_assets/treehouse/${baseFile}`;
  }

  function resolveLanternBasePath() {
    return "journey_assets/treehouse/lantern_blank.png";
  }

  function resolveKeepsakeBasePath(bookId, fallbackFile) {
    const thKs = ((ctx.data && ctx.data.treehouse && ctx.data.treehouse.keepsakes) || []).find(
      (k) => k.book_id === bookId
    );
    const file = fallbackFile || (thKs && thKs.file) || "ks_01_cup.png";
    return `journey_assets/treehouse/${file}`;
  }

  function resolvePostcardTheme(profile, milestoneId) {
    const colorId = getResolvedChoiceColor(profile, "postcards", milestoneId);
    const c = getColorById(colorId);
    return {
      ...c,
      postage: resolvePostageBasePath(),
      envelope: resolveEnvelopeBasePath(),
    };
  }

  function postcardThemeStyleAttr(colorObj) {
    const c = colorObj || getColorById("gold");
    return `--pc-accent:${c.hex};--pc-border:${c.pcBorder || c.hex};--pc-tint:${c.pcTint || "rgba(201, 154, 59, 0.10)"};--pc-letter:${c.letterColor || c.hex};`;
  }

  function applyPostcardThemeToEl(el, colorObj) {
    if (!el || !colorObj) return;
    el.setAttribute("data-pc-theme", colorObj.id);
    el.style.setProperty("--pc-accent", colorObj.hex);
    el.style.setProperty("--pc-border", colorObj.pcBorder || colorObj.hex);
    el.style.setProperty("--pc-tint", colorObj.pcTint || "rgba(201, 154, 59, 0.10)");
    el.style.setProperty("--pc-letter", colorObj.letterColor || colorObj.hex);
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
    const basePath = resolveStampBasePath(key);
    const colorId = active ? normalizeLegacyColorId("stamps", "", variantId, key) : "";
    const imgAttrs = active
      ? tintImgAttrs(basePath, colorId)
      : `src="${escapeHtml(resolveJourneyAsset(basePath))}"`;
    const tagCls = status === "l3" ? "jp-stamp-level is-l3" : "jp-stamp-level";
    const tagHtml = levelTag ? `<span class="${tagCls}">${escapeHtml(levelTag)}</span>` : "";
    return `<span class="jp-stamp-medallion${active ? " is-stamped" : " is-unstamped"}">
      <img class="jp-stamp-img${active ? "" : " is-unstamped"}" ${imgAttrs} alt="" draggable="false" />
      ${tagHtml}
    </span>`;
  }

  function scriptSealHtml(letter, isDone, extraClass, variantId) {
    const basePath = resolveSealBasePath();
    const colorId = isDone ? normalizeLegacyColorId("seals", "", variantId) : "";
    const colorObj = isDone ? getColorById(colorId) : null;
    const imgAttrs = isDone
      ? tintImgAttrs(basePath, colorId)
      : `src="${escapeHtml(resolveJourneyAsset(basePath))}"`;
    const letterStyle = isDone && colorObj && colorObj.letterColor ? ` style="color:${escapeHtml(colorObj.letterColor)};"` : "";
    const cls = ["jp-seal-watercolor", isDone ? "is-done" : "is-unstamped", extraClass || ""].filter(Boolean).join(" ");
    return `<span class="${cls}">
      <img class="jp-seal-bg-img" ${imgAttrs} alt="" draggable="false" />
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

  function buildTreehouseStageHtml(profile, opts) {
    const isFullscreen = Boolean(opts && opts.isFullscreen);
    const availBooks = getAvailableBooks();
    const availScripts = getAvailableScripts();
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const th = (ctx.data && ctx.data.treehouse) || null;
    if (!th || !th.base_image) return "";

    const marigoldCount = getMarigoldClusters(profile);
    const birdCount = getBirdCount(profile);
    const duck = getDuckStage(profile);
    const rs = ensureRewardStyles(profile);
    const thBaseDir = "journey_assets/treehouse/";

    const marigoldBtns = (th.marigolds || [])
      .slice(0, marigoldCount)
      .map((mg) => {
        const colorId = getResolvedChoiceColor(profile, "garden", String(mg.index));
        const basePath = resolveGardenBloomBasePath(mg);
        const isUnpicked = Boolean(rs.unpickedBlooms[String(mg.index)]);
        return `
        <button type="button" class="th-item-btn th-layer-marigold${isUnpicked ? " is-unpicked" : ""}" data-th-tap="marigold"
          data-bloom-idx="${escapeHtml(mg.index)}"
          data-th-x="${mg.x}"
          style="left:${mg.x}%;top:${mg.y}%;width:${mg.w}%;"
          aria-label="${isUnpicked ? "New garden bloom — tap to pick color" : "Tap garden bloom to hear Marathi or change color"}">
          <img ${tintImgAttrs(basePath, colorId)} alt="" draggable="false" />
        </button>`;
      })
      .join("");

    const keepsakeBtns = (th.keepsakes || [])
      .filter((k) => isBookFinished(profile, k.book_id))
      .map((k) => {
        const bookMeta = availBooks.find((b) => b.id === k.book_id);
        const bookNum = bookMeta ? bookMeta.book_number : "";
        const ks = keepsakes[k.book_id] || {};
        const colorId = getResolvedChoiceColor(profile, "keepsakes", k.book_id);
        const basePath = resolveKeepsakeBasePath(k.book_id, k.file);
        const lbl = `Book ${bookNum} · ${ks.obj_en || ks.keepsake_en || k.book_id}`;
        return `
        <button type="button" class="th-item-btn th-layer-prop" data-th-tap="keepsake" data-book-id="${escapeHtml(k.book_id)}"
          data-th-x="${k.x}"
          style="left:${k.x}%;top:${k.y}%;width:${k.w}%;"
          aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
          <img ${tintImgAttrs(basePath, colorId)} alt="" draggable="false" />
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
        const colorId = getResolvedChoiceColor(profile, "lanterns", s.id);
        const basePath = resolveLanternBasePath();
        const lbl = `Lesson ${s.lesson_number} · ${glyph}`;
        return `
        <button type="button" class="th-item-btn th-layer-lantern" data-th-tap="lantern"
          data-script-id="${escapeHtml(s.id)}"
          data-script-num="${escapeHtml(s.lesson_number)}"
          data-glyph="${escapeHtml(glyph)}"
          data-audio-slug="${escapeHtml(slug)}"
          data-th-x="${slot.x}"
          style="left:${slot.x}%;top:${slot.y}%;width:${slot.w}%;"
          aria-label="${escapeHtml(lbl)}" title="${escapeHtml(lbl)}">
          <img ${tintImgAttrs(basePath, colorId)} alt="" draggable="false" />
          <span class="th-lantern-glyph" aria-hidden="true">${escapeHtml(glyph)}</span>
        </button>`;
      })
      .join("");

    const birdBtns = (th.birds || [])
      .slice(0, birdCount)
      .map(
        (bd, idx) => `
        <button type="button" class="th-item-btn th-layer-prop" data-th-tap="bird" data-bird-idx="${idx}"
          data-th-x="${bd.x}"
          style="left:${bd.x}%;top:${bd.y}%;width:${bd.w}%;"
          aria-label="Tap singing bird">
          <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + bd.file))}" alt="" draggable="false"${bd.flipX ? ' style="transform:scaleX(-1);"' : ""} />
        </button>`
      )
      .join("");

    const duckMeta = th.duck || {};
    const duckFiles = Array.isArray(duckMeta.files) ? duckMeta.files : ["duck_1.png", "duck_2.png", "duck_3.png", "duck_4.png"];
    const duckFile = duckFiles[Math.min(duckFiles.length - 1, Math.max(0, duck.stage - 1))];
    const duckX = duckMeta.x || 42.0;
    const duckBtn = `
      <button type="button" class="th-item-btn th-layer-duck" data-th-tap="duck"
        data-th-x="${duckX}"
        style="left:${duckX}%;top:${duckMeta.y || 75.5}%;width:${duckMeta.w || 6.4}%;"
        aria-label="Tap Silly Duck — Stage ${duck.stage}">
        <img src="${escapeHtml(resolveJourneyAsset(thBaseDir + duckFile))}" alt="Silly Duck" draggable="false" />
      </button>`;

    const expandBadgeHtml = isFullscreen
      ? ""
      : `<button type="button" class="th-expand-btn" data-th-expand="1" aria-label="Open Treehouse full screen" title="Full Screen">&#10530; Full Screen</button>`;

    return `
      <div class="th-scene-stage${isFullscreen ? " is-fullscreen-stage" : " is-inline-stage"}" role="region" aria-label="Maya and Leo's interactive watercolor Treehouse">
        <img class="th-base-img" src="${escapeHtml(resolveJourneyAsset(th.base_image))}" ${isFullscreen ? "" : 'loading="lazy" '}alt="Maya and Leo's Treehouse" draggable="false" />
        ${marigoldBtns}
        ${keepsakeBtns}
        ${lanternBtns}
        ${birdBtns}
        ${duckBtn}
        ${expandBadgeHtml}
      </div>`;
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

    let sceneHtml = "";
    if (th && th.base_image) {
      const defaultCaption = hasUnpickedBloom
        ? "New flower ready! Tap the glowing bloom to pick its color!"
        : DEFAULT_TH_CAPTION;
      sceneHtml = `
        <div class="th-stage-card">
          ${buildTreehouseStageHtml(profile, { isFullscreen: false })}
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
          <span class="jp-ks-text"><strong>${escapeHtml(ks ? ks.obj_en || ks.keepsake_en : b.title_en)}</strong> <small>Book ${b.book_number}</small></span>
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
          <p class="jp-th-note">${getEffortCount(profile)} active ${getEffortCount(profile) === 1 ? "try" : "tries"} (blooms at 5, 15, 25&hellip; &middot; tap to color)</p>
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

    const cardsHtml = unlocked
      .map((m) => {
        const meta = um[m.id];
        const theme = resolvePostcardTheme(profile, m.id);
        const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
        const thumbHtml = m.art_file
          ? `<span class="jp-pc-thumb-wrap"><img class="jp-pc-thumb" src="${escapeHtml(resolveJourneyAsset(m.art_file))}" loading="lazy" alt="${escapeHtml(m.title_en)}" /></span>`
          : "";
        return `
          <button type="button" class="jp-pc-card jp-pc-trigger" data-open-pc="${escapeHtml(m.id)}" data-pc-theme="${escapeHtml(theme.id)}" style="${escapeHtml(postcardThemeStyleAttr(theme))}" aria-label="Open postcard: ${escapeHtml(m.title_en)}">
            ${thumbHtml}
            <span class="jp-pc-top">
              <span class="jp-pc-cast">${escapeHtml(castLabel)}</span>
              <span class="jp-pc-top-right">
                <img class="jp-pc-stamp-mini" ${tintImgAttrs(theme.postage, theme.id)} alt="" draggable="false" />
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

  function buildThRecolorBarHtml(bucket, key, choices, activeId) {
    if (!Array.isArray(choices) || choices.length < 2) return "";
    const cur = activeId || choices[0].id;
    const btns = choices
      .map((opt) => {
        const mrLbl = opt.mr || colorLabelMr(opt, "m");
        return `<button type="button" class="th-recolor-btn${opt.id === cur ? " is-selected" : ""}"
          data-th-recolor-bucket="${escapeHtml(bucket)}"
          data-th-recolor-key="${escapeHtml(key)}"
          data-th-recolor-id="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === cur}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(mrLbl)})">
          <span class="th-rc-dot" data-color-id="${escapeHtml(opt.id)}" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="th-rc-mr">${escapeHtml(mrLbl)}</span>
        </button>`;
      })
      .join("");
    return `<div class="th-recolor-bar" role="group" aria-label="Choose color">${btns}</div>`;
  }

  function buildThCaptionHtmlForSelection(sel) {
    if (!sel) return "";
    const color = getColorById(sel.colorId);
    const colorMr = colorLabelMr(color, sel.gender);
    const colorEn = color ? color.en : "";
    const recolorHtml = buildThRecolorBarHtml(sel.bucket, sel.key, sel.choices, sel.colorId);

    if (sel.kind === "keepsake") {
      const m = sel.meta || {};
      const mrLine = `${colorMr} ${m.objMr || ""}`.trim();
      const enLine = `${colorEn} ${m.objEn || ""}`.trim();
      const bookSub = m.bookNum ? `Book ${m.bookNum}${m.bookTitle ? ` · ${m.bookTitle}` : ""}` : m.bookTitle || "";
      return `
        <span class="th-cap-line">
          <span class="th-cap-mr">${escapeHtml(mrLine)}</span>
          <span class="th-cap-sep"> &middot; </span>
          <span class="th-cap-en">${escapeHtml(enLine)}</span>
        </span>
        ${bookSub ? `<span class="th-cap-line th-cap-book-sub">${escapeHtml(bookSub)}</span>` : ""}
        ${recolorHtml}
      `;
    }
    if (sel.kind === "marigold") {
      const m = sel.meta || {};
      const mrLine = `${colorMr} ${m.objMr || "झेंडूची फुलं"} — ${m.sentMr || "बघ, झेंडूची छान फुलं उमलली आहेत!"}`;
      const enLine = `${colorEn} ${m.objEn || "Marigolds"} — ${m.sentEn || "Look, lovely marigolds have bloomed!"}`;
      return `${formatThCaption(mrLine, enLine)}${recolorHtml}`;
    }
    if (sel.kind === "lantern") {
      const m = sel.meta || {};
      const mrLine = `${colorMr} ${m.objMr || "कंदील"} · ${m.glyph || ""}`;
      const enLine = `${colorEn} ${m.objEn || "Lantern"}${m.scriptNum ? ` · Lesson ${m.scriptNum}` : ""}`;
      return `${formatThCaption(mrLine, enLine)}${recolorHtml}`;
    }
    return "";
  }

  function updateTreehouseItemTintInDom(bucket, key, colorId) {
    const safeKey = window.CSS && typeof window.CSS.escape === "function" ? window.CSS.escape(String(key)) : String(key);
    let selector = "";
    if (bucket === "garden") selector = `[data-th-tap="marigold"][data-bloom-idx="${safeKey}"]`;
    else if (bucket === "keepsakes") selector = `[data-th-tap="keepsake"][data-book-id="${safeKey}"]`;
    else if (bucket === "lanterns") selector = `[data-th-tap="lantern"][data-script-id="${safeKey}"]`;
    if (!selector) return;

    const scopes = [document.getElementById("th-fs-stage-mount"), document.getElementById("home-panel-journey")].filter(Boolean);
    scopes.forEach((scope) => {
      scope.querySelectorAll(selector).forEach((itemBtn) => {
        if (bucket === "garden") itemBtn.classList.remove("is-unpicked");
        const img = itemBtn.querySelector("img");
        if (img && img.dataset.tintBase) {
          img.dataset.tintColor = colorId;
        }
      });
      hydrateTintedImages(scope);
    });
  }

  function bindThRecolorButtons(barEl) {
    const bar = barEl || document.getElementById("th-caption-bar");
    if (!bar) return;
    bar.querySelectorAll(".th-recolor-btn").forEach((swBtn) => {
      swBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const bucket = swBtn.dataset.thRecolorBucket || "";
        const key = swBtn.dataset.thRecolorKey || "";
        const optId = swBtn.dataset.thRecolorId || "";
        if (!bucket || !key || !optId) return;

        setChoiceStyle(bucket, key, optId);
        updateTreehouseItemTintInDom(bucket, key, optId);

        if (ctx.thSelected && ctx.thSelected.bucket === bucket && String(ctx.thSelected.key) === String(key)) {
          ctx.thSelected.colorId = optId;
          const updatedHtml = buildThCaptionHtmlForSelection(ctx.thSelected);
          setThCaption(updatedHtml, bar);
          bindThRecolorButtons(bar);
          if (bar.id === "th-fs-caption-bar") {
            const inlineBar = document.getElementById("th-caption-bar");
            if (inlineBar) bindThRecolorButtons(inlineBar);
          }
        } else {
          bar.querySelectorAll(".th-recolor-btn").forEach((b) => {
            const on = b === swBtn;
            b.classList.toggle("is-selected", on);
            b.setAttribute("aria-pressed", String(on));
          });
          ctx.thCaptionHtml = bar.innerHTML;
        }

        // Color swatch clicks ALWAYS speak the citation masculine Marathi color name (audio_m)
        const cAudio = colorAudioUrl(optId, "m");
        if (cAudio) playJourneyAudio(cAudio, swBtn);
      });
    });
  }

  function triggerTreehouseItemTap(btn, captionBarEl) {
    if (!btn) return;
    const th = (ctx.data && ctx.data.treehouse) || {};
    const thObjs = th.objects || {};
    const tapAudio = th.tap_audio || {};
    const tapCaptions = th.tap_captions || {};
    const keepsakes = (ctx.data && ctx.data.book_keepsakes) || {};
    const availBooks = getAvailableBooks();
    const kind = btn.dataset.thTap || "";
    const profile = getActiveProfile();
    const bar = captionBarEl || document.getElementById("th-caption-bar");

    if (kind === "duck" || kind === "bird") {
      ctx.thSelected = null;
      const cap = tapCaptions[kind] || {};
      setThCaption(formatThCaption(cap.mr, cap.en), bar);
      playJourneyAudio(resolveJourneyAsset(tapAudio[kind]), btn);
      return;
    }

    if (kind === "marigold") {
      const bloomIdx = btn.dataset.bloomIdx || "1";
      const mgObj = thObjs.marigold || {
        obj_mr: "झेंडूची फुलं",
        obj_en: "Marigolds",
        gender: "f",
        obj_audio: "journey_assets/audio/th_obj_jhendu_fula.mp3",
        sentence_audio: tapAudio.marigold || "journey_assets/audio/th_marigold.mp3",
      };
      const cap = tapCaptions.marigold || {};
      const rs = ensureRewardStyles(profile);
      const isUnpicked = Boolean(rs.unpickedBlooms[String(bloomIdx)]);
      let curId;
      let choices;
      if (isUnpicked && !rs.garden[String(bloomIdx)]) {
        choices = buildNewRewardChoices();
        curId = choices[0].id;
        setChoiceStyle("garden", String(bloomIdx), curId);
        updateTreehouseItemTintInDom("garden", bloomIdx, curId);
      } else {
        curId = getResolvedChoiceColor(profile, "garden", String(bloomIdx));
        if (isUnpicked) {
          delete rs.unpickedBlooms[String(bloomIdx)];
          saveStore();
          btn.classList.remove("is-unpicked");
        }
        choices = buildRecolorChoices(curId);
      }

      ctx.thSelected = {
        kind: "marigold",
        bucket: "garden",
        key: String(bloomIdx),
        colorId: curId,
        gender: mgObj.gender || "f",
        choices,
        meta: {
          objMr: mgObj.obj_mr || "झेंडूची फुलं",
          objEn: mgObj.obj_en || "Marigolds",
          sentMr: cap.mr || "बघ, झेंडूची छान फुलं उमलली आहेत!",
          sentEn: cap.en || "Look, lovely marigolds have bloomed!",
        },
      };
      setThCaption(buildThCaptionHtmlForSelection(ctx.thSelected), bar);
      bindThRecolorButtons(bar);
      if (bar && bar.id === "th-fs-caption-bar") {
        const inlineBar = document.getElementById("th-caption-bar");
        if (inlineBar) bindThRecolorButtons(inlineBar);
      }

      playAudioSequence(
        [
          { url: colorAudioUrl(curId, mgObj.gender || "f"), gapAfterMs: 20, tightTrim: true },
          { url: resolveAudioSpec(mgObj.obj_audio), gapAfterMs: 220, tightTrim: true },
          { url: resolveAudioSpec(mgObj.sentence_audio || tapAudio.marigold), gapAfterMs: 0, tightTrim: false, trimLeadOnly: true },
        ],
        { triggerBtn: btn }
      );
      return;
    }

    if (kind === "keepsake") {
      const bookId = btn.dataset.bookId || "";
      const ks = keepsakes[bookId] || {};
      const bookMeta = availBooks.find((b) => b.id === bookId);
      const bookNum = bookMeta ? bookMeta.book_number : "";
      const gender = ks.gender || "m";
      const curId = getResolvedChoiceColor(profile, "keepsakes", bookId);
      const choices = buildRecolorChoices(curId);

      ctx.thSelected = {
        kind: "keepsake",
        bucket: "keepsakes",
        key: bookId,
        colorId: curId,
        gender,
        choices,
        meta: {
          objMr: ks.obj_mr || ks.keepsake_mr || ks.word_mr || "",
          objEn: ks.obj_en || ks.keepsake_en || ks.word_en || "",
          bookNum,
          bookTitle: (bookMeta && bookMeta.title_en) || ks.title_en || "",
        },
      };
      setThCaption(buildThCaptionHtmlForSelection(ctx.thSelected), bar);
      bindThRecolorButtons(bar);
      if (bar && bar.id === "th-fs-caption-bar") {
        const inlineBar = document.getElementById("th-caption-bar");
        if (inlineBar) bindThRecolorButtons(inlineBar);
      }

      const objUrl = ks.obj_audio ? resolveAudioSpec(ks.obj_audio) : ks.audio_rel ? resolveBookAudio(bookId, ks.audio_rel) : "";
      playAudioSequence(
        [
          { url: colorAudioUrl(curId, gender), gapAfterMs: 20, tightTrim: true },
          { url: objUrl, gapAfterMs: 0, tightTrim: true },
        ],
        { triggerBtn: btn }
      );
      return;
    }

    if (kind === "lantern") {
      const scriptId = btn.dataset.scriptId || "";
      const sNum = btn.dataset.scriptNum || "";
      const glyph = btn.dataset.glyph || "";
      const slug = btn.dataset.audioSlug || "";
      const ltObj = thObjs.lantern || {
        obj_mr: "कंदील",
        obj_en: "Lantern",
        gender: "m",
        obj_audio: { book: "marathi-09-chandrachi-sobat", rel: "assets/audio/play_item_kandil.mp3" },
      };
      const gender = ltObj.gender || "m";
      const curId = getResolvedChoiceColor(profile, "lanterns", scriptId);
      const choices = buildRecolorChoices(curId);

      ctx.thSelected = {
        kind: "lantern",
        bucket: "lanterns",
        key: scriptId,
        colorId: curId,
        gender,
        choices,
        meta: {
          objMr: ltObj.obj_mr || "कंदील",
          objEn: ltObj.obj_en || "Lantern",
          glyph,
          scriptNum: sNum,
        },
      };
      setThCaption(buildThCaptionHtmlForSelection(ctx.thSelected), bar);
      bindThRecolorButtons(bar);
      if (bar && bar.id === "th-fs-caption-bar") {
        const inlineBar = document.getElementById("th-caption-bar");
        if (inlineBar) bindThRecolorButtons(inlineBar);
      }

      playAudioSequence(
        [
          { url: colorAudioUrl(curId, gender), gapAfterMs: 20, tightTrim: true },
          { url: resolveAudioSpec(ltObj.obj_audio), gapAfterMs: 180, tightTrim: true },
          { url: slug ? resolveScriptAudio(slug) : "", gapAfterMs: 0, tightTrim: false, trimLeadOnly: true },
        ],
        { triggerBtn: btn }
      );
    }
  }

  function fitThFsStage() {
    if (!ctx.thFsOpen) return;
    const vp = document.getElementById("th-fs-viewport");
    const mount = document.getElementById("th-fs-stage-mount");
    const stage = mount && mount.querySelector(".th-scene-stage.is-fullscreen-stage");
    if (!vp || !stage) return;
    const cs = window.getComputedStyle(vp);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const availW = Math.max(120, vp.clientWidth - padX);
    const availH = Math.max(180, vp.clientHeight - padY);
    const fitW = Math.floor(Math.min(availW, (availH * 2) / 3));
    const fitH = Math.floor((fitW * 3) / 2);
    stage.style.width = `${fitW}px`;
    stage.style.height = `${fitH}px`;
  }

  function openTreehouseFullscreen(opts) {
    const modal = document.getElementById("th-fullscreen-modal");
    const vp = document.getElementById("th-fs-viewport");
    const mount = document.getElementById("th-fs-stage-mount");
    const capBar = document.getElementById("th-fs-caption-bar");
    if (!modal || !mount || !capBar) return;

    const o = opts && typeof opts === "object" ? opts : {};
    const profile = getActiveProfile();
    const th = (ctx.data && ctx.data.treehouse) || {};
    const marigoldCount = getMarigoldClusters(profile);
    const rs = ensureRewardStyles(profile);
    const hasUnpickedBloom = (Array.isArray(th.marigolds) ? th.marigolds.slice(0, marigoldCount) : []).some(
      (mg) => Boolean(rs.unpickedBlooms[String(mg.index)])
    );

    mount.innerHTML = buildTreehouseStageHtml(profile, { isFullscreen: true });
    hydrateTintedImages(mount);

    mount.querySelectorAll("[data-th-tap]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        triggerTreehouseItemTap(btn, capBar);
      });
    });

    ctx.thFsOpen = true;
    modal.classList.remove("hidden");
    document.body.classList.add("th-fs-open");

    if (typeof window.ResizeObserver === "function" && vp) {
      if (ctx.thFsResizeObserver) {
        try {
          ctx.thFsResizeObserver.disconnect();
        } catch (_) {}
      }
      ctx.thFsResizeObserver = new ResizeObserver(() => fitThFsStage());
      ctx.thFsResizeObserver.observe(vp);
    }

    if (o.tapSelector) {
      const targetBtn = mount.querySelector(o.tapSelector);
      if (targetBtn) {
        triggerTreehouseItemTap(targetBtn, capBar);
        fitThFsStage();
        requestAnimationFrame(fitThFsStage);
        return;
      }
    }

    const hintText = hasUnpickedBloom
      ? "New flower ready! Tap the glowing bloom to pick its color!"
      : DEFAULT_TH_FS_CAPTION;
    capBar.innerHTML = `<span class="th-cap-line"><span class="th-cap-en">${escapeHtml(hintText)}</span></span>`;
    fitThFsStage();
    requestAnimationFrame(fitThFsStage);
  }

  function closeTreehouseFullscreen() {
    const modal = document.getElementById("th-fullscreen-modal");
    if (!modal || modal.classList.contains("hidden")) return;
    stopJourneyAudio();
    ctx.thFsOpen = false;
    if (ctx.thFsResizeObserver) {
      try {
        ctx.thFsResizeObserver.disconnect();
      } catch (_) {}
      ctx.thFsResizeObserver = null;
    }
    modal.classList.add("hidden");
    document.body.classList.remove("th-fs-open");
    if (ctx.activeSubTab === "treehouse") {
      renderJourneyPanel();
    }
  }

  function buildTapSelectorForBtn(btn) {
    const kind = btn.dataset.thTap || "";
    const esc = (v) => (window.CSS && typeof window.CSS.escape === "function" ? window.CSS.escape(String(v)) : String(v));
    if (kind === "keepsake" && btn.dataset.bookId) {
      return `[data-th-tap="keepsake"][data-book-id="${esc(btn.dataset.bookId)}"]`;
    }
    if (kind === "marigold" && btn.dataset.bloomIdx) {
      return `[data-th-tap="marigold"][data-bloom-idx="${esc(btn.dataset.bloomIdx)}"]`;
    }
    if (kind === "lantern" && btn.dataset.scriptId) {
      return `[data-th-tap="lantern"][data-script-id="${esc(btn.dataset.scriptId)}"]`;
    }
    if (kind === "bird" && btn.dataset.birdIdx != null) {
      return `[data-th-tap="bird"][data-bird-idx="${esc(btn.dataset.birdIdx)}"]`;
    }
    if (kind === "duck") {
      return `[data-th-tap="duck"]`;
    }
    return "";
  }

  function bindTreehouseInteractions(panel) {
    // Wire inline caption recolor buttons if a previous selection caption is visible
    bindThRecolorButtons(document.getElementById("th-caption-bar"));

    const stage = panel.querySelector(".th-scene-stage.is-inline-stage");
    if (stage) {
      stage.addEventListener("click", (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest("[data-th-tap]")) return;
        openTreehouseFullscreen();
      });
    }

    const expandBtn = panel.querySelector("[data-th-expand]");
    if (expandBtn) {
      expandBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openTreehouseFullscreen();
      });
    }

    panel.querySelectorAll("[data-th-tap]").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const tapSelector = buildTapSelectorForBtn(btn);
        const focusXPct = btn.dataset.thX ? Number(btn.dataset.thX) : undefined;
        openTreehouseFullscreen({ tapSelector, focusXPct });
      });
    });
  }

  // ---------- Word Tree (शब्दवृक्ष) ----------
  const WT_LEAF_COLORS = ["#7FA36B", "#6B945A", "#8EB277", "#5C834F", "#9AB882"];
  const WT_BACK_LEAF_COLORS = ["#648853", "#587B49", "#6F945E", "#527444"];
  const WT_BRANCH_COLORS = {
    1: "#76573E",
    2: "#856549",
    3: "#947458",
  };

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

  function evalQuadBezier(p0, p1, p2, t) {
    const ct = Math.max(0, Math.min(1, Number(t) || 0));
    const u = 1 - ct;
    const x = u * u * p0[0] + 2 * u * ct * p1[0] + ct * ct * p2[0];
    const y = u * u * p0[1] + 2 * u * ct * p1[1] + ct * ct * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * ct * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * ct * (p2[1] - p1[1]);
    const mag = Math.hypot(dx, dy) || 1;
    return {
      x,
      y,
      tx: dx / mag,
      ty: dy / mag,
      angleDeg: (Math.atan2(dy, dx) * 180) / Math.PI,
    };
  }

  function wtQuadLength(p0, p1, p2) {
    let total = 0;
    let prev = p0;
    for (let i = 1; i <= 6; i += 1) {
      const pt = evalQuadBezier(p0, p1, p2, i / 6);
      total += Math.hypot(pt.x - prev[0], pt.y - prev[1]);
      prev = [pt.x, pt.y];
    }
    return total;
  }

  function renderTaperedQuadBranch(p0, p1, p2, w0, w1, fill) {
    const steps = 6;
    const left = [];
    const right = [];
    let firstPt = null;
    let lastPt = null;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const pt = evalQuadBezier(p0, p1, p2, t);
      if (i === 0) firstPt = pt;
      if (i === steps) lastPt = pt;
      const hw = (w0 * (1 - t) + w1 * t) * 0.5;
      const nx = -pt.ty;
      const ny = pt.tx;
      left.push(`${(pt.x + nx * hw).toFixed(1)} ${(pt.y + ny * hw).toFixed(1)}`);
      right.push(`${(pt.x - nx * hw).toFixed(1)} ${(pt.y - ny * hw).toFixed(1)}`);
    }
    const hwStart = w0 * 0.5;
    const hwEnd = w1 * 0.5;
    const tipCx = (lastPt.x + lastPt.tx * hwEnd * 1.25).toFixed(1);
    const tipCy = (lastPt.y + lastPt.ty * hwEnd * 1.25).toFixed(1);
    const baseCx = (firstPt.x - firstPt.tx * hwStart * 0.85).toFixed(1);
    const baseCy = (firstPt.y - firstPt.ty * hwStart * 0.85).toFixed(1);
    const d =
      `M${left[0]} L${left.slice(1).join(" L")} ` +
      `Q${tipCx} ${tipCy} ${right[steps]} ` +
      `L${right.slice(0, steps).reverse().join(" L")} ` +
      `Q${baseCx} ${baseCy} ${left[0]} Z`;
    return `<path d="${d}" fill="${fill}" />`;
  }

  // Unified parametric branch + sub-twig skeletons per stage (viewBox 0 0 560 360).
  // Child twigs reference { parent, at } so every twig attaches cleanly to its parent curve.
  const WT_STAGE_SKELETONS = {
    1: {
      baseScale: 1.28,
      canopyWash: (wash, wash2) => `
        <ellipse cx="280" cy="182" rx="88" ry="64" fill="${wash}" />
        <ellipse cx="244" cy="194" rx="52" ry="40" fill="${wash2}" opacity="0.58" />
        <ellipse cx="316" cy="188" rx="52" ry="38" fill="${wash2}" opacity="0.54" />`,
      trunkHtml: (bark) => `
        <path d="M270 316 Q276 284 277 248 Q277 216 280 186 Q282 216 284 248 Q286 284 291 316 Z" fill="${bark}" />`,
      branches: [
        // 6 graceful asymmetric sapling shoots ordered for balanced 1..6 leaf sprouting
        { id: "s1_top", tier: 2, p0: [280, 192], p1: [276, 162], p2: [281, 134], w0: 3.8, w1: 1.6, color: "#846448" },
        { id: "s1_ul", tier: 3, p0: [278.5, 204], p1: [256, 194], p2: [232, 168], w0: 3.5, w1: 1.5, color: "#87674B" },
        { id: "s1_ur", tier: 3, p0: [281.5, 196], p1: [305, 186], p2: [328, 160], w0: 3.5, w1: 1.5, color: "#87674B" },
        { id: "s1_ll", tier: 3, p0: [278, 238], p1: [250, 232], p2: [224, 210], w0: 3.3, w1: 1.4, color: "#8D6D51" },
        { id: "s1_lr", tier: 3, p0: [282.5, 230], p1: [310, 224], p2: [336, 202], w0: 3.3, w1: 1.4, color: "#8D6D51" },
        { id: "s1_mr", tier: 3, parent: "s1_top", at: 0.44, dir: -38, len: 30, lift: 6, w0: 2.4, w1: 1.3, color: "#947458" },
      ],
    },
    2: {
      baseScale: 1.12,
      canopyWash: (wash, wash2) => `
        <ellipse cx="280" cy="160" rx="134" ry="86" fill="${wash}" />
        <ellipse cx="206" cy="176" rx="82" ry="56" fill="${wash2}" opacity="0.68" />
        <ellipse cx="354" cy="172" rx="82" ry="56" fill="${wash2}" opacity="0.64" />
        <ellipse cx="280" cy="110" rx="88" ry="52" fill="${wash}" opacity="0.78" />`,
      trunkHtml: (bark) => `
        <path d="M260 316 Q270 292 272 246 Q274 214 275 184 Q280 192 285 184 Q286 214 288 246 Q290 292 300 316 Z" fill="${bark}" />
        <path d="M276 292 Q278 266 277 242" fill="none" stroke="#624630" stroke-width="1.6" opacity="0.32" />`,
      branches: [
        // 5 organically curved primary limbs (subtle natural asymmetry)
        { id: "c1", tier: 1, p0: [280, 190], p1: [275, 138], p2: [282, 86], w0: 6.4, w1: 2.0, color: "#806045" },
        { id: "l1", tier: 1, p0: [275, 224], p1: [224, 210], p2: [172, 174], w0: 7.6, w1: 2.2, color: "#7B5C42" },
        { id: "r1", tier: 1, p0: [285, 218], p1: [336, 204], p2: [388, 170], w0: 7.6, w1: 2.2, color: "#7B5C42" },
        { id: "l2", tier: 1, p0: [276, 196], p1: [236, 162], p2: [204, 112], w0: 6.5, w1: 2.0, color: "#826246" },
        { id: "r2", tier: 1, p0: [284, 194], p1: [324, 158], p2: [358, 110], w0: 6.5, w1: 2.0, color: "#826246" },
        // 9 graceful curving sub-twigs = 14 tips total (lush & full by 10–20 words!)
        { id: "c1_l", tier: 3, parent: "c1", at: 0.48, dir: -132, len: 38, lift: 7, w0: 3.2, w1: 1.4 },
        { id: "c1_r", tier: 3, parent: "c1", at: 0.56, dir: -46, len: 36, lift: 7, w0: 3.2, w1: 1.4 },
        { id: "l1_u", tier: 3, parent: "l1", at: 0.46, dir: -124, len: 44, lift: 8, w0: 3.8, w1: 1.5 },
        { id: "r1_u", tier: 3, parent: "r1", at: 0.48, dir: -54, len: 44, lift: 8, w0: 3.8, w1: 1.5 },
        { id: "l2_o", tier: 3, parent: "l2", at: 0.54, dir: -158, len: 40, lift: 7, w0: 3.4, w1: 1.4 },
        { id: "r2_o", tier: 3, parent: "r2", at: 0.52, dir: -20, len: 40, lift: 7, w0: 3.4, w1: 1.4 },
        { id: "l1_d", tier: 3, parent: "l1", at: 0.62, dir: 174, len: 36, lift: 2, w0: 3.1, w1: 1.4 },
        { id: "r1_d", tier: 3, parent: "r1", at: 0.64, dir: 6, len: 36, lift: 2, w0: 3.1, w1: 1.4 },
        { id: "l2_i", tier: 3, parent: "l2", at: 0.46, dir: -82, len: 38, lift: 5, w0: 3.1, w1: 1.4 },
      ],
    },
    3: {
      baseScale: 0.98,
      canopyWash: (wash, wash2) => `
        <ellipse cx="280" cy="152" rx="156" ry="94" fill="${wash}" />
        <ellipse cx="176" cy="172" rx="98" ry="66" fill="${wash2}" opacity="0.78" />
        <ellipse cx="384" cy="170" rx="98" ry="66" fill="${wash2}" opacity="0.74" />
        <ellipse cx="280" cy="100" rx="108" ry="58" fill="${wash}" opacity="0.86" />`,
      trunkHtml: (bark) => `
        <path d="M246 317 Q264 292 267 244 Q269 208 272 180 Q280 192 288 180 Q291 208 293 244 Q296 292 314 317 Z" fill="${bark}" />
        <path d="M272 290 Q275 262 274 232" fill="none" stroke="#624630" stroke-width="2" opacity="0.36" />
        <path d="M286 288 Q284 264 285 238" fill="none" stroke="#B08E6F" stroke-width="1.6" opacity="0.28" />`,
      branches: [
        // 6 organic curved primary limbs
        { id: "l3", tier: 1, p0: [276, 186], p1: [252, 134], p2: [232, 72], w0: 6.8, w1: 2.0, color: "#826246" },
        { id: "r3", tier: 1, p0: [284, 186], p1: [308, 130], p2: [328, 70], w0: 6.8, w1: 2.0, color: "#826246" },
        { id: "l2", tier: 1, p0: [273, 202], p1: [214, 166], p2: [158, 114], w0: 8.0, w1: 2.2, color: "#7E5F44" },
        { id: "r2", tier: 1, p0: [287, 198], p1: [346, 162], p2: [404, 110], w0: 8.0, w1: 2.2, color: "#7E5F44" },
        { id: "l1", tier: 1, p0: [270, 228], p1: [200, 212], p2: [126, 180], w0: 9.4, w1: 2.4, color: "#795A40" },
        { id: "r1", tier: 1, p0: [290, 224], p1: [360, 208], p2: [434, 176], w0: 9.4, w1: 2.4, color: "#795A40" },
        // Secondary + inner-crown & outer fine sub-twigs (20 sub-twigs = 26 tips!)
        { id: "l3_i", tier: 2, parent: "l3", at: 0.42, dir: -66, len: 48, lift: 6, w0: 3.8, w1: 1.5 },
        { id: "r3_i", tier: 2, parent: "r3", at: 0.46, dir: -112, len: 46, lift: 6, w0: 3.8, w1: 1.5 },
        { id: "l3_o", tier: 3, parent: "l3", at: 0.60, dir: -138, len: 40, lift: 6, w0: 3.4, w1: 1.4 },
        { id: "r3_o", tier: 3, parent: "r3", at: 0.58, dir: -40, len: 40, lift: 6, w0: 3.4, w1: 1.4 },
        { id: "l2_u", tier: 2, parent: "l2", at: 0.46, dir: -108, len: 50, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "r2_u", tier: 2, parent: "r2", at: 0.48, dir: -70, len: 50, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "l2_o", tier: 3, parent: "l2", at: 0.66, dir: -162, len: 42, lift: 6, w0: 3.5, w1: 1.4 },
        { id: "r2_o", tier: 3, parent: "r2", at: 0.66, dir: -16, len: 42, lift: 6, w0: 3.5, w1: 1.4 },
        { id: "l1_u", tier: 2, parent: "l1", at: 0.42, dir: -134, len: 54, lift: 8, w0: 4.8, w1: 1.6 },
        { id: "r1_u", tier: 2, parent: "r1", at: 0.44, dir: -44, len: 54, lift: 8, w0: 4.8, w1: 1.6 },
        { id: "l1_o", tier: 3, parent: "l1", at: 0.70, dir: -160, len: 40, lift: 5, w0: 3.4, w1: 1.4 },
        { id: "r1_o", tier: 3, parent: "r1", at: 0.70, dir: -18, len: 40, lift: 5, w0: 3.4, w1: 1.4 },
        { id: "l1_d", tier: 3, parent: "l1", at: 0.56, dir: 164, len: 40, lift: -2, w0: 3.4, w1: 1.4 },
        { id: "r1_d", tier: 3, parent: "r1", at: 0.58, dir: 16, len: 40, lift: -2, w0: 3.4, w1: 1.4 },
        // Inner-crown heart-filling twigs (keep the upper canopy lush!)
        { id: "l2_in", tier: 3, parent: "l2", at: 0.30, dir: -82, len: 46, lift: 6, w0: 3.6, w1: 1.4 },
        { id: "r2_in", tier: 3, parent: "r2", at: 0.32, dir: -98, len: 46, lift: 6, w0: 3.6, w1: 1.4 },
        { id: "l1_in", tier: 3, parent: "l1", at: 0.30, dir: -116, len: 46, lift: 7, w0: 3.6, w1: 1.4 },
        { id: "r1_in", tier: 3, parent: "r1", at: 0.30, dir: -64, len: 46, lift: 7, w0: 3.6, w1: 1.4 },
        { id: "l1_u2", tier: 3, parent: "l1_u", at: 0.52, dir: -164, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
        { id: "r1_u2", tier: 3, parent: "r1_u", at: 0.52, dir: -14, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
      ],
    },
    4: {
      baseScale: 0.85,
      canopyWash: (wash, wash2) => `
        <ellipse cx="280" cy="148" rx="184" ry="100" fill="${wash}" />
        <ellipse cx="148" cy="170" rx="108" ry="74" fill="${wash2}" opacity="0.86" />
        <ellipse cx="412" cy="168" rx="108" ry="74" fill="${wash2}" opacity="0.82" />
        <ellipse cx="280" cy="92" rx="124" ry="60" fill="${wash}" opacity="0.9" />`,
      trunkHtml: (bark) => `
        <path d="M232 318 Q257 294 261 246 Q264 206 268 178 Q280 192 292 178 Q296 206 299 246 Q303 294 328 318 Z" fill="${bark}" />
        <path d="M266 296 Q272 266 270 228" fill="none" stroke="#5E432E" stroke-width="2.2" opacity="0.38" />
        <path d="M288 294 Q285 266 286 238" fill="none" stroke="#B08E6F" stroke-width="2" opacity="0.3" />`,
      branches: [
        // 6 broad organically sweeping limbs
        { id: "l3", tier: 1, p0: [275, 184], p1: [244, 126], p2: [214, 64], w0: 7.6, w1: 2.1, color: "#826246" },
        { id: "r3", tier: 1, p0: [285, 184], p1: [316, 124], p2: [348, 66], w0: 7.6, w1: 2.1, color: "#826246" },
        { id: "l2", tier: 1, p0: [269, 204], p1: [198, 166], p2: [130, 112], w0: 9.0, w1: 2.3, color: "#7C5D43" },
        { id: "r2", tier: 1, p0: [291, 200], p1: [362, 162], p2: [430, 108], w0: 9.0, w1: 2.3, color: "#7C5D43" },
        { id: "l1", tier: 1, p0: [264, 232], p1: [180, 214], p2: [94, 184], w0: 10.6, w1: 2.5, color: "#77583F" },
        { id: "r1", tier: 1, p0: [296, 228], p1: [380, 210], p2: [466, 180], w0: 10.6, w1: 2.5, color: "#77583F" },
        // Secondary branches (tier 2)
        { id: "l3_i", tier: 2, parent: "l3", at: 0.40, dir: -66, len: 54, lift: 6, w0: 4.6, w1: 1.6 },
        { id: "r3_i", tier: 2, parent: "r3", at: 0.44, dir: -112, len: 52, lift: 6, w0: 4.6, w1: 1.6 },
        { id: "l3_o", tier: 2, parent: "l3", at: 0.54, dir: -136, len: 48, lift: 7, w0: 4.4, w1: 1.6 },
        { id: "r3_o", tier: 2, parent: "r3", at: 0.52, dir: -44, len: 48, lift: 7, w0: 4.4, w1: 1.6 },
        { id: "l2_u", tier: 2, parent: "l2", at: 0.44, dir: -110, len: 56, lift: 8, w0: 5.0, w1: 1.7 },
        { id: "r2_u", tier: 2, parent: "r2", at: 0.46, dir: -68, len: 56, lift: 8, w0: 5.0, w1: 1.7 },
        { id: "l2_o", tier: 2, parent: "l2", at: 0.66, dir: -162, len: 48, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "r2_o", tier: 2, parent: "r2", at: 0.64, dir: -18, len: 48, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "l1_u", tier: 2, parent: "l1", at: 0.40, dir: -134, len: 60, lift: 9, w0: 5.4, w1: 1.7 },
        { id: "r1_u", tier: 2, parent: "r1", at: 0.42, dir: -44, len: 60, lift: 9, w0: 5.4, w1: 1.7 },
        { id: "l1_m", tier: 2, parent: "l1", at: 0.64, dir: -154, len: 50, lift: 7, w0: 4.6, w1: 1.6 },
        { id: "r1_m", tier: 2, parent: "r1", at: 0.64, dir: -24, len: 50, lift: 7, w0: 4.6, w1: 1.6 },
        { id: "l1_d", tier: 2, parent: "l1", at: 0.52, dir: 164, len: 50, lift: -3, w0: 4.4, w1: 1.6 },
        { id: "r1_d", tier: 2, parent: "r1", at: 0.54, dir: 16, len: 50, lift: -3, w0: 4.4, w1: 1.6 },
        // Inner-crown heart-filling twigs (eliminate empty donut center!)
        { id: "l2_in", tier: 2, parent: "l2", at: 0.28, dir: -84, len: 54, lift: 7, w0: 4.2, w1: 1.5 },
        { id: "r2_in", tier: 2, parent: "r2", at: 0.30, dir: -96, len: 54, lift: 7, w0: 4.2, w1: 1.5 },
        { id: "l1_in", tier: 2, parent: "l1", at: 0.26, dir: -116, len: 52, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "r1_in", tier: 2, parent: "r1", at: 0.28, dir: -64, len: 52, lift: 7, w0: 4.4, w1: 1.5 },
        // Fine outer & crown twigs (tier 3)
        { id: "l3_c", tier: 3, parent: "l3_i", at: 0.52, dir: -92, len: 36, lift: 4, w0: 2.9, w1: 1.3 },
        { id: "r3_c", tier: 3, parent: "r3_i", at: 0.54, dir: -86, len: 36, lift: 4, w0: 2.9, w1: 1.3 },
        { id: "l3_t", tier: 3, parent: "l3_o", at: 0.56, dir: -158, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
        { id: "r3_t", tier: 3, parent: "r3_o", at: 0.56, dir: -22, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
        { id: "l2_u1", tier: 3, parent: "l2_u", at: 0.54, dir: -92, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "r2_u1", tier: 3, parent: "r2_u", at: 0.54, dir: -88, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "l2_u2", tier: 3, parent: "l2_u", at: 0.64, dir: -146, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
        { id: "r2_u2", tier: 3, parent: "r2_u", at: 0.64, dir: -34, len: 34, lift: 5, w0: 2.8, w1: 1.3 },
        { id: "l1_u1", tier: 3, parent: "l1_u", at: 0.52, dir: -168, len: 38, lift: 6, w0: 3.1, w1: 1.4 },
        { id: "r1_u1", tier: 3, parent: "r1_u", at: 0.52, dir: -12, len: 38, lift: 6, w0: 3.1, w1: 1.4 },
        { id: "l1_d2", tier: 3, parent: "l1_d", at: 0.56, dir: 176, len: 36, lift: 2, w0: 2.8, w1: 1.3 },
        { id: "r1_d2", tier: 3, parent: "r1_d", at: 0.56, dir: 4, len: 36, lift: 2, w0: 2.8, w1: 1.3 },
      ],
      mangoAnchors: [
        { branch: "l1", at: 0.68 },
        { branch: "r1", at: 0.66 },
        { branch: "l2", at: 0.62 },
        { branch: "r2", at: 0.62 },
        { branch: "l1_d", at: 0.62 },
        { branch: "r1_d", at: 0.62 },
        { branch: "l1_u", at: 0.58 },
        { branch: "r1_u", at: 0.58 },
        { branch: "l2_o", at: 0.58 },
        { branch: "r2_o", at: 0.58 },
      ],
    },
    5: {
      baseScale: 0.74,
      canopyWash: (wash, wash2) => `
        <ellipse cx="280" cy="144" rx="208" ry="108" fill="${wash}" />
        <ellipse cx="122" cy="166" rx="116" ry="76" fill="${wash2}" opacity="0.9" />
        <ellipse cx="438" cy="164" rx="116" ry="76" fill="${wash2}" opacity="0.88" />
        <ellipse cx="204" cy="92" rx="104" ry="58" fill="${wash}" opacity="0.9" />
        <ellipse cx="356" cy="92" rx="104" ry="58" fill="${wash}" opacity="0.9" />`,
      trunkHtml: (bark) => `
        <path d="M212 319 Q248 298 255 246 Q259 208 263 176 Q280 190 297 176 Q301 208 305 246 Q312 298 348 319 Q318 310 296 315 Q280 307 264 315 Q242 310 212 319 Z" fill="${bark}" />
        <path d="M261 298 Q268 262 266 220" fill="none" stroke="#5A3F2B" stroke-width="2.4" opacity="0.38" />
        <path d="M289 300 Q287 266 290 224" fill="none" stroke="#B49272" stroke-width="2.2" opacity="0.32" />
        <ellipse cx="280" cy="264" rx="6" ry="9" fill="#684B35" opacity="0.35" />`,
      branches: [
        // 7 sweeping primary limbs
        { id: "c1", tier: 1, p0: [280, 180], p1: [275, 120], p2: [282, 54], w0: 7.2, w1: 2.0, color: "#846448" },
        { id: "l3", tier: 1, p0: [272, 184], p1: [228, 128], p2: [184, 66], w0: 8.2, w1: 2.1, color: "#806045" },
        { id: "r3", tier: 1, p0: [288, 184], p1: [332, 126], p2: [376, 66], w0: 8.2, w1: 2.1, color: "#806045" },
        { id: "l2", tier: 1, p0: [264, 206], p1: [184, 166], p2: [108, 112], w0: 9.8, w1: 2.3, color: "#7B5C42" },
        { id: "r2", tier: 1, p0: [296, 202], p1: [376, 162], p2: [452, 108], w0: 9.8, w1: 2.3, color: "#7B5C42" },
        { id: "l1", tier: 1, p0: [258, 236], p1: [164, 214], p2: [70, 186], w0: 11.6, w1: 2.5, color: "#76573E" },
        { id: "r1", tier: 1, p0: [302, 232], p1: [396, 210], p2: [490, 182], w0: 11.6, w1: 2.5, color: "#76573E" },
        // Secondary branches (tier 2) + lush inner-crown limbs
        { id: "c1_l", tier: 2, parent: "c1", at: 0.42, dir: -130, len: 50, lift: 6, w0: 4.4, w1: 1.5 },
        { id: "c1_r", tier: 2, parent: "c1", at: 0.46, dir: -50, len: 50, lift: 6, w0: 4.4, w1: 1.5 },
        { id: "l3_i", tier: 2, parent: "l3", at: 0.46, dir: -84, len: 52, lift: 6, w0: 4.6, w1: 1.6 },
        { id: "r3_i", tier: 2, parent: "r3", at: 0.48, dir: -96, len: 52, lift: 6, w0: 4.6, w1: 1.6 },
        { id: "l3_o", tier: 2, parent: "l3", at: 0.56, dir: -148, len: 52, lift: 7, w0: 4.6, w1: 1.6 },
        { id: "r3_o", tier: 2, parent: "r3", at: 0.54, dir: -32, len: 52, lift: 7, w0: 4.6, w1: 1.6 },
        { id: "l2_u", tier: 2, parent: "l2", at: 0.44, dir: -114, len: 58, lift: 8, w0: 5.2, w1: 1.7 },
        { id: "r2_u", tier: 2, parent: "r2", at: 0.44, dir: -66, len: 58, lift: 8, w0: 5.2, w1: 1.7 },
        { id: "l2_o", tier: 2, parent: "l2", at: 0.68, dir: -166, len: 50, lift: 6, w0: 4.5, w1: 1.5 },
        { id: "r2_o", tier: 2, parent: "r2", at: 0.68, dir: -14, len: 50, lift: 6, w0: 4.5, w1: 1.5 },
        { id: "l2_d", tier: 2, parent: "l2", at: 0.56, dir: -176, len: 52, lift: 4, w0: 4.4, w1: 1.5 },
        { id: "r2_d", tier: 2, parent: "r2", at: 0.56, dir: -4, len: 52, lift: 4, w0: 4.4, w1: 1.5 },
        { id: "l1_u", tier: 2, parent: "l1", at: 0.38, dir: -134, len: 62, lift: 9, w0: 5.8, w1: 1.7 },
        { id: "r1_u", tier: 2, parent: "r1", at: 0.38, dir: -46, len: 62, lift: 9, w0: 5.8, w1: 1.7 },
        { id: "l1_m", tier: 2, parent: "l1", at: 0.64, dir: -154, len: 52, lift: 7, w0: 4.8, w1: 1.6 },
        { id: "r1_m", tier: 2, parent: "r1", at: 0.64, dir: -26, len: 52, lift: 7, w0: 4.8, w1: 1.6 },
        { id: "l1_d", tier: 2, parent: "l1", at: 0.52, dir: 162, len: 54, lift: -3, w0: 4.8, w1: 1.6 },
        { id: "r1_d", tier: 2, parent: "r1", at: 0.52, dir: 18, len: 54, lift: -3, w0: 4.8, w1: 1.6 },
        // Inner-crown heart-filling twigs (deep lush canopy heart!)
        { id: "c1_il", tier: 2, parent: "c1", at: 0.24, dir: -136, len: 48, lift: 6, w0: 4.0, w1: 1.5 },
        { id: "c1_ir", tier: 2, parent: "c1", at: 0.26, dir: -44, len: 48, lift: 6, w0: 4.0, w1: 1.5 },
        { id: "l2_in", tier: 2, parent: "l2", at: 0.28, dir: -86, len: 56, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "r2_in", tier: 2, parent: "r2", at: 0.28, dir: -94, len: 56, lift: 7, w0: 4.4, w1: 1.5 },
        { id: "l1_in", tier: 2, parent: "l1", at: 0.24, dir: -116, len: 54, lift: 8, w0: 4.6, w1: 1.5 },
        { id: "r1_in", tier: 2, parent: "r1", at: 0.24, dir: -64, len: 54, lift: 8, w0: 4.6, w1: 1.5 },
        // Fine twigs (tier 3)
        { id: "c1_l1", tier: 3, parent: "c1_l", at: 0.56, dir: -102, len: 32, lift: 4, w0: 2.8, w1: 1.3 },
        { id: "c1_r1", tier: 3, parent: "c1_r", at: 0.56, dir: -78, len: 32, lift: 4, w0: 2.8, w1: 1.3 },
        { id: "l3_o1", tier: 3, parent: "l3_o", at: 0.52, dir: -118, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "r3_o1", tier: 3, parent: "r3_o", at: 0.52, dir: -62, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "l2_u1", tier: 3, parent: "l2_u", at: 0.52, dir: -90, len: 34, lift: 5, w0: 3.0, w1: 1.3 },
        { id: "r2_u1", tier: 3, parent: "r2_u", at: 0.52, dir: -90, len: 34, lift: 5, w0: 3.0, w1: 1.3 },
        { id: "l2_u2", tier: 3, parent: "l2_u", at: 0.62, dir: -148, len: 36, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "r2_u2", tier: 3, parent: "r2_u", at: 0.62, dir: -32, len: 36, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "l1_u1", tier: 3, parent: "l1_u", at: 0.48, dir: -168, len: 42, lift: 6, w0: 3.2, w1: 1.4 },
        { id: "r1_u1", tier: 3, parent: "r1_u", at: 0.48, dir: -12, len: 42, lift: 6, w0: 3.2, w1: 1.4 },
        { id: "l1_m1", tier: 3, parent: "l1_m", at: 0.52, dir: -124, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "r1_m1", tier: 3, parent: "r1_m", at: 0.52, dir: -56, len: 34, lift: 5, w0: 2.9, w1: 1.3 },
        { id: "l1_d1", tier: 3, parent: "l1_d", at: 0.52, dir: 176, len: 40, lift: 2, w0: 3.0, w1: 1.3 },
        { id: "r1_d1", tier: 3, parent: "r1_d", at: 0.52, dir: 4, len: 40, lift: 2, w0: 3.0, w1: 1.3 },
        { id: "l1_tip", tier: 3, parent: "l1", at: 0.80, dir: 162, len: 34, lift: -2, w0: 2.8, w1: 1.3 },
        { id: "r1_tip", tier: 3, parent: "r1", at: 0.80, dir: 18, len: 34, lift: -2, w0: 2.8, w1: 1.3 },
      ],
      vines: [
        { branch: "l1", at: 0.78, len: 48, sway: -5 },
        { branch: "l1_d", at: 0.65, len: 40, sway: 4 },
        { branch: "r1_d", at: 0.65, len: 40, sway: -4 },
        { branch: "r1", at: 0.78, len: 48, sway: 5 },
      ],
      mangoAnchors: [
        { branch: "l1", at: 0.70 },
        { branch: "r1", at: 0.68 },
        { branch: "l2", at: 0.62 },
        { branch: "r2", at: 0.62 },
        { branch: "l1_d", at: 0.58 },
        { branch: "r1_d", at: 0.58 },
        { branch: "l1_u", at: 0.56 },
        { branch: "r1_u", at: 0.56 },
        { branch: "l2_d", at: 0.66 },
        { branch: "r2_d", at: 0.66 },
      ],
    },
  };

  const wtResolvedSkeletonCache = {};

  function resolveWordTreeSkeleton(stageId) {
    const sid = WT_STAGE_SKELETONS[stageId] ? stageId : 5;
    if (wtResolvedSkeletonCache[sid]) return wtResolvedSkeletonCache[sid];
    const spec = WT_STAGE_SKELETONS[sid];
    const byId = {};
    const branches = [];

    spec.branches.forEach((def, idx) => {
      let p0 = def.p0;
      let p1 = def.p1;
      let p2 = def.p2;
      if (def.parent && byId[def.parent]) {
        const parent = byId[def.parent];
        const base = evalQuadBezier(parent.p0, parent.p1, parent.p2, def.at);
        p0 = [base.x, base.y];
        if (!p2) {
          const rad = ((Number(def.dir) || -90) * Math.PI) / 180;
          const dx = Math.cos(rad);
          const dy = Math.sin(rad);
          const len = Number(def.len) || 32;
          p2 = [base.x + dx * len, base.y + dy * len];
          const bx = base.tx * 0.34 + dx * 0.66;
          const by = base.ty * 0.34 + dy * 0.66;
          const bmag = Math.hypot(bx, by) || 1;
          const nx = -dy;
          const ny = dx;
          const lift = Number(def.lift) || 0;
          const bend = Number(def.bend) || 0;
          p1 = [
            base.x + (bx / bmag) * len * 0.46 + nx * bend,
            base.y + (by / bmag) * len * 0.46 + ny * bend - lift,
          ];
        }
      }
      const resolved = {
        id: def.id,
        idx,
        tier: def.tier || 3,
        p0,
        p1,
        p2,
        w0: def.w0 || 3.0,
        w1: def.w1 || 1.4,
        color: def.color || WT_BRANCH_COLORS[def.tier || 3] || "#8D6D51",
        len: wtQuadLength(p0, p1, p2),
      };
      byId[resolved.id] = resolved;
      branches.push(resolved);
    });

    const out = { spec, branches, byId };
    wtResolvedSkeletonCache[sid] = out;
    return out;
  }

  function wtSafeLeafAngle(x, y, rotDeg, reach) {
    let angle = rotDeg;
    const rad = (angle * Math.PI) / 180;
    const tipX = x + Math.cos(rad) * reach;
    const tipY = y + Math.sin(rad) * reach;
    if (tipX >= 34 && tipX <= 526 && tipY >= 26 && tipY <= 278) {
      return Math.round(angle);
    }
    const clampedX = Math.max(36, Math.min(524, tipX));
    const clampedY = Math.max(28, Math.min(274, tipY));
    angle = (Math.atan2(clampedY - y, clampedX - x) * 180) / Math.PI;
    return Math.round(angle);
  }

  const wtSlotsCache = {};

  function getWordTreeSlots(stageId, neededCount) {
    const sid = WT_STAGE_SKELETONS[stageId] ? stageId : 5;
    const target = Math.max(6, Math.floor(Number(neededCount) || 6));
    if (wtSlotsCache[sid] && wtSlotsCache[sid].length >= target) {
      return wtSlotsCache[sid];
    }

    const { spec, branches } = resolveWordTreeSkeleton(sid);
    const reach = 27 * (spec.baseScale || 0.8);
    const slots = [];

    const pushSlot = (branch, t, angleOffset, scaleMul, layer, seedKey) => {
      const pt = evalQuadBezier(branch.p0, branch.p1, branch.p2, t);
      const jitter = (wtSeededRand(seedKey * 13.7 + sid * 31) - 0.5) * 9;
      const rawRot = pt.angleDeg + angleOffset + jitter;
      const rot = wtSafeLeafAngle(pt.x, pt.y, rawRot, reach * scaleMul);
      const sx = Math.max(34, Math.min(526, pt.x));
      const sy = Math.max(26, Math.min(272, pt.y));
      slots.push({
        x: Number(sx.toFixed(1)),
        y: Number(sy.toFixed(1)),
        rot,
        scaleMul: Number((scaleMul * (0.94 + wtSeededRand(seedKey * 7.3 + 19) * 0.12)).toFixed(2)),
        layer: layer || "front",
        branchId: branch.id,
        t,
      });
    };

    // Priority 1: Terminal twig tips (t = 1.0), interleaved across branches so partial trees look balanced.
    branches.forEach((b, i) => {
      pushSlot(b, 1.0, 0, 1.0, "front", i + 1);
    });

    // Priority 2: Outer alternating side nodes (t ~ 0.80, acute forward-outward angle).
    branches.forEach((b, i) => {
      if (b.len < 22) return;
      const side = i % 2 === 0 ? 1 : -1;
      const t = b.tier === 1 ? 0.84 : 0.78;
      pushSlot(b, t, side * 42, 0.96, "front", 100 + i);
    });

    // Priority 3: Opposite outer-mid alternating side nodes (t ~ 0.68).
    branches.forEach((b, i) => {
      if (b.len < 24) return;
      const side = i % 2 === 0 ? -1 : 1;
      const t = b.tier === 1 ? 0.74 : 0.64;
      pushSlot(b, t, side * 45, 0.94, "front", 200 + i);
    });

    // Priority 4: Tip flanking rosettes (t = 0.92, ±34° — natural mango-shoot fan).
    branches.forEach((b, i) => {
      if (b.len < 22) return;
      const side = i % 2 === 0 ? 1 : -1;
      pushSlot(b, 0.92, side * 34, 0.92, "front", 300 + i);
    });
    branches.forEach((b, i) => {
      if (b.len < 22) return;
      const side = i % 2 === 0 ? -1 : 1;
      pushSlot(b, 0.90, side * 36, 0.9, "back", 360 + i);
    });

    // Priority 5: Mid-branch alternating nodes (staying clear of inner bare trunk forks).
    branches.forEach((b, i) => {
      if (b.len < 28) return;
      const t = b.tier === 1 ? 0.62 : 0.48;
      const side = i % 2 === 0 ? 1 : -1;
      pushSlot(b, t, side * 48, 0.92, "front", 420 + i);
    });
    branches.forEach((b, i) => {
      if (b.len < 30) return;
      const t = b.tier === 1 ? 0.56 : 0.42;
      const side = i % 2 === 0 ? -1 : 1;
      pushSlot(b, t, side * 50, 0.9, "back", 500 + i);
    });

    // Priority 6+: Rich clustered twig rosettes for 120–350+ words.
    let clusterRing = 0;
    const ringTs = [0.85, 0.72, 0.96, 0.58, 0.79, 0.66, 0.48];
    const ringAngles = [28, -30, 50, -52, 20, -22, 42];
    while (slots.length < target) {
      const tBase = ringTs[clusterRing % ringTs.length];
      const angBase = ringAngles[clusterRing % ringAngles.length];
      const layer = clusterRing % 2 === 0 ? "back" : "front";
      for (let i = 0; i < branches.length && slots.length < target; i += 1) {
        const b = branches[i];
        if (b.tier === 1 && tBase < 0.58) continue;
        if (b.len < 22) continue;
        const side = (i + clusterRing) % 2 === 0 ? 1 : -1;
        const t = Math.min(0.98, Math.max(0.42, tBase + (wtSeededRand(clusterRing * 97 + i * 7) - 0.5) * 0.06));
        pushSlot(b, t, side * Math.abs(angBase), 0.88, layer, 600 + clusterRing * 100 + i);
      }
      clusterRing += 1;
      if (clusterRing > 24) break;
    }

    wtSlotsCache[sid] = slots;
    return slots;
  }

  function wtToKeySet(val) {
    if (!val) return new Set();
    if (val instanceof Set) return val;
    if (Array.isArray(val)) return new Set(val);
    return new Set();
  }

  function renderWordTreeCanopyWash(stageId, idBase) {
    const { spec, byId } = resolveWordTreeSkeleton(stageId);
    const wash = `url(#${idBase}-wash)`;
    const wash2 = `url(#${idBase}-wash2)`;
    let vinesHtml = "";
    if (Array.isArray(spec.vines) && spec.vines.length) {
      const vParts = spec.vines.map((v) => {
        const b = byId[v.branch];
        if (!b) return "";
        const anchor = evalQuadBezier(b.p0, b.p1, b.p2, v.at);
        const x0 = anchor.x;
        const y0 = anchor.y + 1;
        const x1 = x0 + v.sway;
        const y1 = y0 + v.len * 0.52;
        const x2 = x0 - v.sway * 0.35;
        const y2 = y0 + v.len;
        const lx1 = x0 + v.sway * 0.55 + 2;
        const ly1 = y0 + v.len * 0.32;
        const lx2 = x0 + v.sway * 0.25 - 2;
        const ly2 = y0 + v.len * 0.62;
        const lx3 = x2 + 1.5;
        const ly3 = y0 + v.len * 0.88;
        return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} Q${x1.toFixed(1)} ${y1.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" />` +
          `<ellipse cx="${lx1.toFixed(1)}" cy="${ly1.toFixed(1)}" rx="3.0" ry="1.6" transform="rotate(${v.sway >= 0 ? 30 : -30} ${lx1.toFixed(1)} ${ly1.toFixed(1)})" fill="#83A070" stroke="none" />` +
          `<ellipse cx="${lx2.toFixed(1)}" cy="${ly2.toFixed(1)}" rx="2.8" ry="1.5" transform="rotate(${v.sway >= 0 ? -28 : 28} ${lx2.toFixed(1)} ${ly2.toFixed(1)})" fill="#83A070" stroke="none" />` +
          `<ellipse cx="${lx3.toFixed(1)}" cy="${ly3.toFixed(1)}" rx="2.5" ry="1.4" transform="rotate(${v.sway >= 0 ? 22 : -22} ${lx3.toFixed(1)} ${ly3.toFixed(1)})" fill="#83A070" stroke="none" />`;
      });
      vinesHtml = `<g class="wt-vines" fill="none" stroke="#83A070" stroke-width="1.8" stroke-linecap="round" opacity="0.58">${vParts.join("")}</g>`;
    }
    return `<g class="wt-canopy-wash">${spec.canopyWash(wash, wash2)}</g>${vinesHtml}`;
  }

  function renderWordTreeTrunkAndBranches(stageId, idBase) {
    const { spec, branches } = resolveWordTreeSkeleton(stageId);
    const bark = `url(#${idBase}-bark)`;
    // Render primary limbs first, then secondary, then fine twigs so forks layer cleanly.
    const sorted = [...branches].sort((a, b) => a.tier - b.tier);
    const branchPaths = sorted
      .map((b) => renderTaperedQuadBranch(b.p0, b.p1, b.p2, b.w0, b.w1, b.color))
      .join("");
    return `<g class="wt-trunk" stroke-linecap="round" stroke-linejoin="round">${spec.trunkHtml(bark)}${branchPaths}</g>`;
  }

  function renderWordTreeOrnaments(stageId, count, idBase) {
    const { spec, branches, byId } = resolveWordTreeSkeleton(stageId);
    let out = "";

    if (count >= 25) {
      const blossomCount = Math.min(18, Math.floor((count - 20) / 5) + 4);
      const twigBranches = branches.filter((b) => b.tier >= 2);
      const pool = twigBranches.length ? twigBranches : branches;
      const blossomParts = [];
      const ts = [0.84, 0.62, 0.94, 0.74];
      for (let i = 0; i < blossomCount; i += 1) {
        const b = pool[(i * 3 + 1) % pool.length];
        const t = ts[i % ts.length];
        const pt = evalQuadBezier(b.p0, b.p1, b.p2, t);
        const side = i % 2 === 0 ? 1 : -1;
        const bx = Number(Math.max(46, Math.min(514, pt.x - pt.ty * side * 2.4)).toFixed(1));
        const by = Number(Math.max(36, Math.min(252, pt.y + pt.tx * side * 2.4)).toFixed(1));
        const petal = i % 2 === 0 ? "#FFF8E9" : "#F4CFC7";
        blossomParts.push(
          `<g class="wt-blossom" transform="translate(${bx} ${by})">
            <circle cx="0" cy="-3.6" r="2.8" fill="${petal}" />
            <circle cx="3.4" cy="-1.1" r="2.8" fill="${petal}" />
            <circle cx="2.1" cy="2.9" r="2.8" fill="${petal}" />
            <circle cx="-2.1" cy="2.9" r="2.8" fill="${petal}" />
            <circle cx="-3.4" cy="-1.1" r="2.8" fill="${petal}" />
            <circle cx="0" cy="0" r="1.9" fill="#E8B85C" />
          </g>`
        );
      }
      out += `<g class="wt-blossoms-layer" pointer-events="none">${blossomParts.join("")}</g>`;
    }

    if (count >= 50 && Array.isArray(spec.mangoAnchors) && spec.mangoAnchors.length) {
      const mangoCount = Math.min(spec.mangoAnchors.length, Math.floor((count - 45) / 10) + 2);
      const mangoParts = [];
      for (let i = 0; i < mangoCount; i += 1) {
        const a = spec.mangoAnchors[i];
        const b = byId[a.branch];
        if (!b) continue;
        const pt = evalQuadBezier(b.p0, b.p1, b.p2, a.at);
        const mx = Number(pt.x.toFixed(1));
        const my = Number((pt.y + 1.4).toFixed(1));
        const sway = Math.round((wtSeededRand(i * 11 + 701) - 0.5) * 14);
        mangoParts.push(
          `<g class="wt-mango" transform="translate(${mx} ${my}) rotate(${sway})">
            <path d="M0 0 Q1.3 4.5 0.2 8.8" fill="none" stroke="#6E5238" stroke-width="1.45" stroke-linecap="round" />
            <path d="M0.2 8.2 C6.0 8.4 7.8 15.2 5.2 20.8 C3.3 24.5 -1.8 24.8 -4.0 21.0 C-6.6 16.4 -5.2 8.9 0.2 8.2 Z" fill="url(#${idBase}-mango)" stroke="#B86E2A" stroke-width="0.5" stroke-opacity="0.48" />
            <ellipse cx="-1.7" cy="13.6" rx="1.7" ry="3.0" fill="#FFF3C9" opacity="0.5" />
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

    const { spec } = resolveWordTreeSkeleton(stage.id);
    let leafScale = spec.baseScale || 0.74;
    if (stage.id === 5 && count > 220) leafScale = 0.56;
    else if (stage.id === 5 && count > 160) leafScale = 0.64;

    let sproutCounter = 0;
    const backLeafParts = [];
    const normalLeafParts = [];
    const selectedLeafParts = [];

    if (count === 0) {
      const saplingSlots = getWordTreeSlots(1, 6).slice(0, 6);
      saplingSlots.forEach((slot) => {
        normalLeafParts.push(
          `<g class="wt-bud-slot" transform="translate(${slot.x} ${slot.y}) rotate(${slot.rot})" pointer-events="none">
            <path d="M0 0 Q2.2 -0.35 4.2 0" fill="none" stroke="#7A6145" stroke-width="1.4" stroke-linecap="round" />
            <path d="M3.5 0 C6.6 -5.2 13.8 -4.2 18.0 0 C13.8 4.2 6.6 5.2 3.5 0 Z" fill="#C7DCAC" stroke="#7B9D64" stroke-width="1.15" />
            <path d="M4.8 0 C7.4 -2.2 11.2 -1.9 14.2 0" fill="none" stroke="#FAF5EB" stroke-width="1.0" stroke-linecap="round" opacity="0.68" />
            <path d="M3.4 0 C5.6 -2.6 7.8 -3.2 9.0 -1.8 M3.4 0 C5.6 2.6 7.8 3.2 9.0 1.8" fill="none" stroke="#7A6145" stroke-width="0.95" stroke-linecap="round" opacity="0.7" />
          </g>`
        );
      });
    } else {
      let maxSlotIdx = count - 1;
      leaves.forEach((leaf, idx) => {
        const sIdx = Math.max(0, (Number(leaf.order) || idx + 1) - 1);
        if (sIdx > maxSlotIdx) maxSlotIdx = sIdx;
      });
      const slots = getWordTreeSlots(stage.id, maxSlotIdx + 1);

      leaves.forEach((leaf, idx) => {
        const slotIndex = Math.max(0, (Number(leaf.order) || idx + 1) - 1);
        const pos = slots[slotIndex] || slots[idx % slots.length];
        const isBack = pos.layer === "back" && count > 50;
        const palette = isBack ? WT_BACK_LEAF_COLORS : WT_LEAF_COLORS;
        const fill = palette[slotIndex % palette.length];
        const finalScale = Number((leafScale * (pos.scaleMul || 1)).toFixed(3));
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
          ? `<circle cx="15.6" cy="0" r="14" fill="transparent" />`
          : "";
        const selRing = isSel
          ? `<ellipse class="wt-leaf-ring" cx="15.8" cy="0" rx="14.2" ry="10.2" fill="none" stroke="#E0A84B" stroke-width="2.2" stroke-opacity="0.95" />`
          : "";

        const svgNode = `<g transform="translate(${pos.x} ${pos.y}) rotate(${pos.rot})">
          <g class="${classes.join(" ")}"${delayAttr}${interactiveAttrs}>
            ${titleEl}
            <g transform="scale(${finalScale})">
              ${hitCircle}
              ${selRing}
              <path d="M0 0 Q2.8 -0.5 5.4 0" fill="none" stroke="#6E5A3E" stroke-width="1.4" stroke-linecap="round" />
              <path d="M4.5 0 C8.4 -8.4 19.2 -8.0 27.0 0 C19.2 8.0 8.4 8.4 4.5 0 Z" fill="${fill}" stroke="#4C6E42" stroke-width="0.72" stroke-opacity="0.4" />
              <path d="M7.8 -1.4 Q14.8 -5.2 22.6 -1.6" fill="none" stroke="#F6FBEF" stroke-width="1.1" stroke-linecap="round" opacity="0.3" />
              <path d="M5.4 0 Q15.0 -0.8 24.2 0" fill="none" stroke="#45663C" stroke-width="0.85" stroke-linecap="round" opacity="0.42" />
              <path d="M11.4 -0.3 Q14.4 -3.4 17.4 -4.2 M16.0 -0.3 Q18.8 2.8 21.6 3.6" fill="none" stroke="#45663C" stroke-width="0.6" stroke-linecap="round" opacity="0.3" />
            </g>
          </g>
        </g>`;

        if (isSel) selectedLeafParts.push(svgNode);
        else if (isBack) backLeafParts.push(svgNode);
        else normalLeafParts.push(svgNode);
      });
    }

    const ornamentHtml = renderWordTreeOrnaments(stage.id, count, idBase);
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
          <stop offset="0%" stop-color="#B3CC9B" stop-opacity="0.46" />
          <stop offset="68%" stop-color="#C9DCBA" stop-opacity="0.24" />
          <stop offset="100%" stop-color="#CEDEBC" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="${idBase}-wash2" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#95B47C" stop-opacity="0.34" />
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
      ${renderWordTreeCanopyWash(stage.id, idBase)}
      ${backLeafParts.length ? `<g class="wt-back-leaves-layer">${backLeafParts.join("")}</g>` : ""}
      ${renderWordTreeTrunkAndBranches(stage.id, idBase)}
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
            ring.setAttribute("cx", "15.8");
            ring.setAttribute("cy", "0");
            ring.setAttribute("rx", "14.2");
            ring.setAttribute("ry", "10.2");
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

    hydrateTintedImages(panel);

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
        const storageKey = `${bookId}:${slot}`;
        const curId = getResolvedChoiceColor(getActiveProfile(), "stamps", storageKey, stampKey);
        const basePath = resolveStampBasePath(stampKey);
        const choices = buildRecolorChoices(curId);
        openStylePickerModal({
          kicker: "STAMP INK COLOR",
          title: `Book ${bookNum} · ${slotLabel}`,
          sub: "Pick your favorite watercolor ink!",
          heroHtml: `<div class="em-hero-wrap"><img class="em-hero-img em-stamp-hero" ${tintImgAttrs(basePath, curId)} alt="" /></div>`,
          palette: choices,
          selectedId: curId,
          gender: "m",
          onSelect: (opt) => {
            setChoiceStyle("stamps", storageKey, opt.id);
            const bodyEl = document.getElementById("em-modal-body");
            const heroImg = bodyEl && bodyEl.querySelector(".em-hero-img");
            if (heroImg) {
              heroImg.dataset.tintColor = opt.id;
              hydrateTintedImages(bodyEl);
            }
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
        const curId = getResolvedChoiceColor(getActiveProfile(), "seals", scriptId);
        const choices = buildRecolorChoices(curId);
        openStylePickerModal({
          kicker: "WAX SEAL COLOR",
          title: `Script Lesson ${scriptNum}`,
          sub: "Pick a wax seal color for your letter!",
          heroHtml: `<div class="em-hero-wrap">${scriptSealHtml(glyph, true, "em-seal-hero", curId)}</div>`,
          palette: choices,
          selectedId: curId,
          gender: "m",
          onSelect: (opt) => {
            setChoiceStyle("seals", scriptId, opt.id);
            const bodyEl = document.getElementById("em-modal-body");
            const bgImg = bodyEl && bodyEl.querySelector(".jp-seal-bg-img");
            const ltrEl = bodyEl && bodyEl.querySelector(".jp-seal-letter");
            if (bgImg) {
              bgImg.dataset.tintColor = opt.id;
              hydrateTintedImages(bodyEl);
            }
            if (ltrEl && opt.letterColor) ltrEl.style.color = opt.letterColor;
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
    if (ctx.thFsOpen) closeTreehouseFullscreen();
    ctx.thCaptionHtml = "";
    ctx.thSelected = null;
    ctx.pcChoicesMap = {};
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

    const thFsClose = document.getElementById("th-fs-close");
    if (thFsClose) thFsClose.addEventListener("click", closeTreehouseFullscreen);

    window.addEventListener("resize", () => {
      if (ctx.thFsOpen) fitThFsStage();
    });

    document.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      const thFsModal = document.getElementById("th-fullscreen-modal");
      if (thFsModal && !thFsModal.classList.contains("hidden")) {
        closeTreehouseFullscreen();
        return;
      }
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
    ctx.appVer = (opts && opts.appVer) || "3.22.3";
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

  function recordStreamRoundComplete(bookId) {
    const p = getActiveProfile();
    const curRounds = Number(p.streamRounds);
    p.streamRounds = (Number.isFinite(curRounds) && curRounds >= 0 ? Math.floor(curRounds) : 0) + 1;
    const added = recordEffort(`stream:${bookId || "unknown"}:r${p.streamRounds}`);
    if (!added) {
      touchActiveDay(p);
      saveStore();
    }
    return {
      streamRounds: p.streamRounds,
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
    const thFs = document.getElementById("th-fullscreen-modal");
    return Boolean(
      (em && !em.classList.contains("hidden")) ||
      (thFs && !thFs.classList.contains("hidden")) ||
      hasOpenPostcard()
    );
  }

  function finishEarnedModal(triggerPostcards) {
    stopJourneyAudio();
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
      .map((opt) => {
        const mrLbl = opt.mr || colorLabelMr(opt, "m");
        return `<button type="button" class="em-choice-btn${opt.id === cur ? " is-selected" : ""}"
          data-em-swatch="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === cur}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(mrLbl)})">
          <span class="em-swatch-dot" data-color-id="${escapeHtml(opt.id)}" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="em-swatch-mr">${escapeHtml(mrLbl)}</span>
          <span class="em-swatch-en">${escapeHtml(opt.en)}</span>
        </button>`;
      })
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

    hydrateTintedImages(body);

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
        // Color swatch clicks ALWAYS speak the citation masculine Marathi color name (audio_m)
        const cAudio = colorAudioUrl(opt.id, "m");
        if (cAudio) playJourneyAudio(cAudio, btn);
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
    const profile = getActiveProfile();
    const rs = ensureRewardStyles(profile);
    const isFresh = Boolean(rs.unpickedBlooms[String(idx)]) || !rs.garden[String(idx)];
    let choices;
    let curId;
    if (isFresh) {
      choices = buildNewRewardChoices();
      curId = choices[0].id;
      setChoiceStyle("garden", String(idx), curId);
    } else {
      curId = getResolvedChoiceColor(profile, "garden", String(idx));
      choices = buildRecolorChoices(curId);
    }
    const basePath = resolveGardenBloomBasePath(slotMeta);
    openStylePickerModal({
      kicker: "GARDEN BLOOM",
      title: "Plant Your Flower!",
      sub: `Bloom ${idx} / 9 in your Treehouse garden`,
      pill: `<span class="em-quiet-pill">&#10003; Change anytime in Treehouse</span>`,
      heroHtml: `<div class="em-hero-wrap"><img class="em-hero-img" ${tintImgAttrs(basePath, curId)} alt="" /></div>`,
      palette: choices,
      selectedId: curId,
      gender: "f",
      choiceLabel: "Choose flower color",
      ctaText: "Plant in Treehouse &#10003;",
      onSelect: (opt) => {
        setChoiceStyle("garden", String(idx), opt.id);
        const bodyEl = document.getElementById("em-modal-body");
        const heroImg = bodyEl && bodyEl.querySelector(".em-hero-img");
        if (heroImg) {
          heroImg.dataset.tintColor = opt.id;
          hydrateTintedImages(bodyEl);
        }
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
    let gender = "m";
    let choiceLabel = "Pick your ink color";
    let onSelect = null;

    if (res.earnedKeepsake && res.earnedKeepsake.imgPath && res.bookId) {
      const ks = res.earnedKeepsake;
      const thKs = ((ctx.data && ctx.data.treehouse && ctx.data.treehouse.keepsakes) || []).find((k) => k.book_id === res.bookId);
      const basePath = resolveKeepsakeBasePath(res.bookId, (thKs && thKs.file) || "");
      const savedKs = getChoiceStyle(profile, "keepsakes", res.bookId);
      if (!savedKs) {
        palette = buildNewRewardChoices();
        selectedId = palette[0].id;
        setChoiceStyle("keepsakes", res.bookId, selectedId);
      } else {
        selectedId = normalizeLegacyColorId("keepsakes", res.bookId, savedKs);
        palette = buildRecolorChoices(selectedId);
      }
      gender = ks.gender || "m";
      kicker = "TREEHOUSE KEEPSAKE";
      title = "Added to Your Treehouse!";
      sub = `${ks.obj_en || ks.keepsake_en || ""}${ks.bookNumber ? ` \u00b7 Book ${ks.bookNumber}` : ""}`;
      pill = `<span class="em-quiet-pill">\u2713 Checked off in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img" ${tintImgAttrs(basePath, selectedId)} alt="${escapeHtml(ks.obj_en || ks.keepsake_en || "")}" /></div>`;
      choiceLabel = "Pick your keepsake color";
      onSelect = (opt) => {
        setChoiceStyle("keepsakes", res.bookId, opt.id);
        const bodyEl = document.getElementById("em-modal-body");
        const heroImg = bodyEl && bodyEl.querySelector(".em-hero-img");
        if (heroImg) {
          heroImg.dataset.tintColor = opt.id;
          hydrateTintedImages(bodyEl);
        }
      };
    } else if (res.earnedLantern && res.scriptId) {
      const lt = res.earnedLantern;
      const basePath = resolveLanternBasePath();
      const savedLt = getChoiceStyle(profile, "lanterns", res.scriptId);
      if (!savedLt) {
        palette = buildNewRewardChoices();
        selectedId = palette[0].id;
        setChoiceStyle("lanterns", res.scriptId, selectedId);
      } else {
        selectedId = normalizeLegacyColorId("lanterns", res.scriptId, savedLt);
        palette = buildRecolorChoices(selectedId);
      }
      gender = "m";
      kicker = "TREEHOUSE LANTERN";
      title = "New Letter Lantern!";
      sub = `Lesson ${lt.lessonNumber} lit up in your Treehouse`;
      pill = `<span class="em-quiet-pill">\u2713 Sealed in Passport</span>`;
      heroHtml = `<div class="em-hero-wrap em-lantern-hero"><img class="em-hero-img em-lantern-img" ${tintImgAttrs(basePath, selectedId)} alt="" /><span class="em-lantern-letter">${escapeHtml(lt.letter)}</span></div>`;
      choiceLabel = "Pick lantern glow";
      onSelect = (opt) => {
        setChoiceStyle("lanterns", res.scriptId, opt.id);
        const bodyEl = document.getElementById("em-modal-body");
        const heroImg = bodyEl && bodyEl.querySelector(".em-hero-img");
        if (heroImg) {
          heroImg.dataset.tintColor = opt.id;
          hydrateTintedImages(bodyEl);
        }
      };
    } else if (res.scriptId && !res.bookId) {
      const sl = getAvailableScripts().find((s) => s.id === res.scriptId);
      const firstLetter = (sl && sl.letters && sl.letters[0]) || {};
      const glyph = (sl && sl.summary_letters && sl.summary_letters[0]) || firstLetter.char || (sl ? String(sl.lesson_number) : "अ");
      const savedSeal = getChoiceStyle(profile, "seals", res.scriptId);
      if (res.newlyStamped || !savedSeal) {
        palette = buildNewRewardChoices();
        selectedId = palette[0].id;
        setChoiceStyle("seals", res.scriptId, selectedId);
      } else {
        selectedId = normalizeLegacyColorId("seals", res.scriptId, savedSeal);
        palette = buildRecolorChoices(selectedId);
      }
      gender = "m";
      kicker = "SCRIPT WAX SEAL";
      title = res.stampLabel || "Script Sealed!";
      sub = res.treehouseHint || "Stamped in your Script Passport!";
      heroHtml = `<div class="em-hero-wrap">${scriptSealHtml(glyph, true, "em-seal-hero", selectedId)}</div>`;
      choiceLabel = "Pick wax seal color";
      onSelect = (opt) => {
        setChoiceStyle("seals", res.scriptId, opt.id);
        const bodyEl = document.getElementById("em-modal-body");
        const bgImg = bodyEl && bodyEl.querySelector(".jp-seal-bg-img");
        const ltrEl = bodyEl && bodyEl.querySelector(".jp-seal-letter");
        if (bgImg) {
          bgImg.dataset.tintColor = opt.id;
          hydrateTintedImages(bodyEl);
        }
        if (ltrEl && opt.letterColor) ltrEl.style.color = opt.letterColor;
      };
    } else {
      const sk = res.stampKey || "quiz";
      const slot = getActiveSlotForMode(res.mode) || "quiz";
      const stampStorageKey = res.bookId ? `${res.bookId}:${slot}` : "";
      const basePath = resolveStampBasePath(sk);
      if (stampStorageKey) {
        const savedStamp = getChoiceStyle(profile, "stamps", stampStorageKey);
        if (res.newlyStamped || !savedStamp) {
          palette = buildNewRewardChoices();
          selectedId = palette[0].id;
          setChoiceStyle("stamps", stampStorageKey, selectedId);
        } else {
          selectedId = normalizeLegacyColorId("stamps", stampStorageKey, savedStamp, sk);
          palette = buildRecolorChoices(selectedId);
        }
        choiceLabel = "Pick ink color";
        onSelect = (opt) => {
          setChoiceStyle("stamps", stampStorageKey, opt.id);
          const bodyEl = document.getElementById("em-modal-body");
          const heroImg = bodyEl && bodyEl.querySelector(".em-hero-img");
          if (heroImg) {
            heroImg.dataset.tintColor = opt.id;
            hydrateTintedImages(bodyEl);
          }
        };
      } else {
        selectedId = getDefaultColorId("stamps", "", sk);
      }
      heroHtml = `<div class="em-hero-wrap"><img class="em-hero-img em-stamp-hero" ${tintImgAttrs(basePath, selectedId)} alt="" /></div>`;
    }

    openStylePickerModal({
      kicker,
      title,
      sub,
      pill,
      heroHtml,
      palette,
      selectedId,
      gender,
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
    ctx.pcChoicesMap = {};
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

    sheet.innerHTML = `
      <div class="pps-card" data-pc-theme="${escapeHtml(theme.id)}" style="${escapeHtml(postcardThemeStyleAttr(theme))}">
        <div class="pps-top">
          <div>
            <p class="pps-kicker">MY JOURNEY POSTCARD &middot; ${escapeHtml(castLabel)}</p>
          </div>
          <div class="pps-stamp" aria-hidden="true"><img class="pps-stamp-img" ${tintImgAttrs(theme.postage, theme.id)} alt="" /></div>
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

    hydrateTintedImages(sheet).then(() => {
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
    });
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

  function getPostcardModalChoices(profile, milestoneId) {
    if (ctx.pcChoicesMap && Array.isArray(ctx.pcChoicesMap[milestoneId]) && ctx.pcChoicesMap[milestoneId].length === 3) {
      return ctx.pcChoicesMap[milestoneId];
    }
    const saved = getChoiceStyle(profile, "postcards", milestoneId);
    let choices;
    if (ctx.pcIsNew && !saved) {
      choices = buildNewRewardChoices();
      setChoiceStyle("postcards", milestoneId, choices[0].id);
    } else {
      const curId = getResolvedChoiceColor(profile, "postcards", milestoneId);
      choices = buildRecolorChoices(curId);
    }
    ctx.pcChoicesMap = ctx.pcChoicesMap || {};
    ctx.pcChoicesMap[milestoneId] = choices;
    return choices;
  }

  function renderPostcardModal() {
    const body = document.getElementById("pc-modal-body");
    if (!body || !ctx.pcQueue || !ctx.pcQueue.length) return;
    const m = ctx.pcQueue[ctx.pcIndex] || ctx.pcQueue[0];
    const profile = getActiveProfile();
    const themeChoices = getPostcardModalChoices(profile, m.id);
    const theme = resolvePostcardTheme(profile, m.id);
    const total = ctx.pcQueue.length;
    const hasNext = ctx.pcIndex < total - 1;
    const castLabel = m.cast === "ensemble" ? "Maya, Leo, Duck & Bird" : "Silly Duck & Bird";
    const envKicker = `&#10022; NEW MAIL${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const kickerText = `${ctx.pcIsNew ? "&#10022; NEW POSTCARD" : "MY POSTCARD"}${total > 1 ? ` &middot; ${ctx.pcIndex + 1} of ${total}` : ""}`;
    const ctaText = hasNext ? "Next Postcard &rarr;" : ctx.pcIsNew ? "Keep in My Postcards &#10003;" : "Done";
    const artSrc = m.art_file ? resolveJourneyAsset(m.art_file) : "";
    const audioSrc = m.audio_file ? resolveJourneyAsset(m.audio_file) : "";
    const themeStyleAttr = escapeHtml(postcardThemeStyleAttr(theme));

    const themeBtnsHtml = themeChoices
      .map(
        (opt) => `<button type="button" class="pc-theme-btn${opt.id === theme.id ? " is-selected" : ""}"
          data-pc-pick-theme="${escapeHtml(opt.id)}"
          aria-pressed="${opt.id === theme.id}"
          aria-label="${escapeHtml(opt.en)} (${escapeHtml(opt.mr)})">
          <span class="pc-theme-dot" data-color-id="${escapeHtml(opt.id)}" style="background:${escapeHtml(opt.hex)};" aria-hidden="true"></span>
          <span class="pc-theme-mr">${escapeHtml(opt.mr)}</span>
          <span class="pc-theme-en">${escapeHtml(opt.en)}</span>
        </button>`
      )
      .join("");

    body.innerHTML = `
      <div class="pc-flip-scene">
        <div class="pc-flip-inner${ctx.pcFlipped ? " is-flipped" : ""}" id="pc-flip-inner">
          <div class="pc-flip-face pc-flip-face-front" aria-hidden="${ctx.pcFlipped ? "true" : "false"}">
            <div class="pc-envelope-card" id="pc-envelope-trigger" data-pc-theme="${escapeHtml(theme.id)}" style="${themeStyleAttr}" role="button" tabindex="0" aria-label="Tap to open envelope from ${escapeHtml(castLabel)}">
              <div class="pc-env-art-box">
                <img class="pc-env-img" ${tintImgAttrs(theme.envelope, theme.id)} alt="" draggable="false" />
                <img class="pc-env-postage" ${tintImgAttrs(theme.postage, theme.id)} alt="" draggable="false" />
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
            <div class="pc-card-frame" data-pc-theme="${escapeHtml(theme.id)}" style="${themeStyleAttr}">
              <div class="pc-top-row">
                <div class="pc-top-left">
                  <p class="pc-kicker">${kickerText}</p>
                  <p class="pc-from">From ${escapeHtml(castLabel)}</p>
                </div>
                <img class="pc-postage-img" ${tintImgAttrs(theme.postage, theme.id)} alt="" draggable="false" />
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

    hydrateTintedImages(body);

    body.querySelectorAll("[data-pc-pick-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pickedId = btn.dataset.pcPickTheme || "";
        const opt = pickPaletteOption(themeChoices, pickedId);
        if (!opt) return;
        setChoiceStyle("postcards", m.id, opt.id);

        body.querySelectorAll("[data-pc-pick-theme]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-selected", on);
          b.setAttribute("aria-pressed", String(on));
        });
        const cardFrame = body.querySelector(".pc-card-frame");
        const envCard = body.querySelector(".pc-envelope-card");
        applyPostcardThemeToEl(cardFrame, opt);
        applyPostcardThemeToEl(envCard, opt);
        const envImg = body.querySelector(".pc-env-img");
        const envPost = body.querySelector(".pc-env-postage");
        const backPost = body.querySelector(".pc-postage-img");
        if (envImg) envImg.dataset.tintColor = opt.id;
        if (envPost) envPost.dataset.tintColor = opt.id;
        if (backPost) backPost.dataset.tintColor = opt.id;
        hydrateTintedImages(body);

        const cAudio = colorAudioUrl(opt.id, "m");
        if (cAudio) playJourneyAudio(cAudio, btn);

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
    ctx.pcChoicesMap = {};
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
    hydrateTintedImages(el);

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
    recordStreamRoundComplete,
    renderWordTreeSvg,
    renderCompleteBanner,
    refreshDisplayPrefs,
    openEarnedReveal,
    openGardenBloomPicker,
    closeEarnedModal,
    openPostcardReveal,
    closePostcardModal,
    openTreehouseFullscreen,
    closeTreehouseFullscreen,
    getColorPalette: getMasterColorPalette,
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
