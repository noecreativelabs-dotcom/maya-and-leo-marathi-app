/* ==========================================================================
   Maya and Leo Learn Marathi — Calm Interactive Learning Engine
   Drives Library, Stage 1 Single-Image Vocab Cards, and Stage 2 Comedy-Branch
   Story Quizzes directly from `lessons.json` + each book's `book_data.json`.
   Supports BOTH static web hosting AND single-file standalone preview mode
   (via window.__STANDALONE_BUNDLE__).
   ========================================================================== */

(function () {
  "use strict";

  const APP_ASSET_VER = "3.23.1"; // Progress stored in fresh v2 key via journey.js

  function withVer(url) {
    if (!url || /^(data:|blob:)/i.test(url)) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}v=${APP_ASSET_VER}`;
  }

  const ROOM_LABELS = {
    bedroom: "Bedroom · खोली",
    bathroom: "Bathroom · बाथरूम",
    kitchen: "Kitchen · स्वयंपाकघर",
    entryway: "Front Door · दार",
    sidewalk: "Sidewalk · रस्ता",
    crosswalk: "Crosswalk · चौक",
    school_gate: "School Gate · शाळेचे दार",
    bus_stop: "Bus Stop · बस स्टॉप",
    park_path: "Park Path · बाग",
    classroom: "Classroom · वर्ग",
    art_music_corner: "Art & Music · कला आणि संगीत",
    playground: "Playground · मैदान",
    living_room: "Living Room · दिवाणखाना",
    backyard_garden: "Garden · बाग",
    backyard: "Backyard · अंगण",
    backyard_split: "Moonlit Walk · चंद्राची सोबत",
    backyard_tree: "Near the Tree · झाडाजवळ",
    backyard_wide_offscreen_moon: "Same Direction · एकच दिशा",
    porch_lantern: "Porch Steps · पायरीवर",
    backyard_tree_near: "Near Tree Test · जवळचे झाड",
    backyard_closeup: "Honest Questions · काही हरकत नाही",
    backyard_duck_flight: "Duck Tries Flying · उडणे आणि दमणे",
    bedroom_window: "Moonlit Window · चांदण्याची खिडकी",
    airplane_cabin: "Airplane · विमान",
    mama_front_porch: "Mama's Porch · मामाचे घर",
    window_seat: "Window Seat · खिडकीजवळ",
    piano_corner: "Piano Corner · पियानो",
    favorite_store: "Favorite Store · आवडते दुकान",
    night_drive: "Night Drive · रात्रीची सफर",
    snowy_yard: "Snowy Yard · बर्फाचे अंगण",
    christmas_tree: "Christmas Tree · ख्रिसमस झाड",
    castle_plaza: "Magic Park · जादूची बाग",
    park_gate: "Park Entrance · बागेचे दार",
    carousel_ride: "Carousel · सोनेरी चक्र",
    teacup_ride: "Spinning Cups · फिरते कप",
    storybook_canal: "Boat Canal · शांत नदी",
    park_plaza: "Shady Plaza · गार सावली",
    elephant_ride: "Sky Elephants · उडता हत्ती",
    parade_street: "Parade Avenue · मिरवणूक रस्ता",
    sock_shop: "Sock Shop · मोज्यांचे दुकान",
    hallway: "Hallway · हॉल",
    backyard_cafe: "Backyard Cafe · छोटं हॉटेल",
    backyard_lawn: "Backyard Lawn · अंगणातलं गवत",
  };

  const SpeechRecCtor = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  const state = {
    lessonsRegistry: null,
    scriptData: null,
    activeLessonMeta: null,
    bookData: null,
    assetBase: "",
    homeTab: "books", // books | script | journey
    view: "library", // library | vocab | script | story | readaloud | play | complete
    playSubMode: null, // null | helper | memory
    showPhonetic: true,
    showEnglish: true,
    showStoryText: true,
    highlightPrefs: { "1": true, "2": false, "3": false },
    calmPace: "off", // off | gentle | full (per-profile)
    voiceOn: true,
    vocabFilter: "all", // all | routine | comedy
    vocabCards: [],
    vocabIndex: 0,
    vocabAuto: false,
    vocabAutoTimer: null,
    vocabHeardTimer: null,
    vocabActiveSide: 0,
    vocabSeq: 0,
    vocabPairTimer: null,
    vocabRenderedCardKey: "",
    storyIndex: 0,
    storyPickedType: null, // null | 'routine' | 'comedy'
    quizLevel: "1", // "1" Word Choice | "2" Build a Sentence | "3" Marathi Script
    sqState: null, // active sentence-builder state for current spread
    // Marathi Script Lesson state (standalone OR inside a Story Book)
    scriptOrigin: "home", // home | book
    activeScriptId: "script-01",
    scriptStep: "letters", // letters | mixer | build
    scriptLetterIndex: 0,
    mixerConsonant: "",
    mixerMatra: "aa",
    scriptBuildIndex: 0,
    scriptBuildState: null,
    scriptQuizIndex: 0,
    scriptQuizPicked: null,
    storyLevel: "1", // "1" Beginner | "2" Everyday | "3" Rich
    readaloudIndex: 0,
    readaloudAuto: false,
    readaloudFullscreen: false,
    fsHoldTimer: null,
    fsToastTimer: null,
    readaloudBeat: null, // beat object | 'routine' | 'comedy' | null
    readaloudTimer: null,
    readaloudRenderSeq: 0,
    activeAudio: null,
    activeAudioKey: null,
    // Recipe 3: Soft Audio-Gate, Hold-the-Encore & Full Calm 5s Breath Curtain
    calmGate: {
      active: false,
      mode: null, // null | 'short' | 'story' | 'soft'
      token: 0,
      startedAt: 0,
      durationMs: 0,
      targetIds: [],
      dotsContainerId: null,
      rafId: null,
      echoTimerId: null,
      fallbackTimerId: null,
      replayFn: null,
      audioProgress: 0,
    },
    rapidTaps: [],
    calmCurtainActive: false,
    calmCurtainCooldownUntil: 0,
    calmCurtainTimer: null,
    calmCurtainFadeTimer: null,
    calmCurtainFallbackTimer: null,
    calmCurtainAudio: null,
    calmCurtainBound: false,
    // Calm speaking practice state (Option A MediaRecorder + Option B SpeechRecognition)
    mediaRecorder: null,
    mediaStream: null,
    recordStopTimer: null,
    recordChunks: [],
    recordings: { vocab: null, ra: null }, // { url, audio }
    recognition: null,
    activePracticeCtx: null, // 'vocab' | 'ra' | null
    activePracticeSession: null,
    lastCompleteJourneyRes: null,
    progress: makeEmptyFallbackProgress(),
  };

  function makeEmptyFallbackProgress() {
    // Fresh start by design — never reads legacy `maya_leo_marathi_progress_v1`.
    return {
      seenWords: {},
      completedPages: {},
      prefs: {
        storyLevel: "1",
        quizLevel: "1",
        showStoryText: true,
        highlightPrefs: { "1": true, "2": false, "3": false },
        calmPace: "off",
      },
    };
  }

  function syncPrefsFromProfile(prof) {
    const prefs = (prof && prof.prefs) || {};
    state.storyLevel = ["1", "2", "3"].includes(String(prefs.storyLevel)) ? String(prefs.storyLevel) : "1";
    state.quizLevel = ["1", "2", "3"].includes(String(prefs.quizLevel)) ? String(prefs.quizLevel) : "1";
    state.showStoryText = typeof prefs.showStoryText === "boolean" ? prefs.showStoryText : true;
    state.highlightPrefs = { "1": true, "2": false, "3": false };
    if (prefs.highlightPrefs && typeof prefs.highlightPrefs === "object") {
      ["1", "2", "3"].forEach((lvl) => {
        if (typeof prefs.highlightPrefs[lvl] === "boolean") {
          state.highlightPrefs[lvl] = prefs.highlightPrefs[lvl];
        }
      });
    }
    state.calmPace = ["off", "gentle", "full"].includes(String(prefs.calmPace)) ? String(prefs.calmPace) : "off";
    syncCalmPaceBodyClass();
  }

  function saveProgress() {
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.saveActivePrefs === "function") {
      window.MayaLeoJourney.saveActivePrefs({
        storyLevel: state.storyLevel,
        quizLevel: state.quizLevel,
        showStoryText: state.showStoryText,
        highlightPrefs: { ...state.highlightPrefs },
        calmPace: state.calmPace,
      });
    }
  }

  function isHighlightsOn() {
    return Boolean(state.highlightPrefs[String(state.storyLevel || "1")]);
  }

  // ---------- Asset & Audio Resolution (Supports Standalone Bundle OR Relative Files) ----------
  function resolveAsset(relPath) {
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.assets) {
      const lessonId = state.activeLessonMeta && state.activeLessonMeta.id;
      if (lessonId && bundle.assets[`${lessonId}::${relPath}`]) {
        return bundle.assets[`${lessonId}::${relPath}`];
      }
      if (bundle.assets[relPath]) {
        return bundle.assets[relPath];
      }
    }
    return withVer(state.assetBase + relPath);
  }

  function resolveScriptAsset(relPath) {
    if (!relPath) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.scriptAssets && bundle.scriptAssets[relPath]) {
      return bundle.scriptAssets[relPath];
    }
    return withVer(relPath);
  }

  function resolveJourneyAsset(relPath) {
    if (!relPath) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.journeyAssets && bundle.journeyAssets[relPath]) {
      return bundle.journeyAssets[relPath];
    }
    return withVer(relPath);
  }

  function resolveCover(lessonMeta) {
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.covers && bundle.covers[lessonMeta.id]) {
      return bundle.covers[lessonMeta.id];
    }
    return withVer(lessonMeta.cover_image);
  }

  function clearReadaloudTimer() {
    if (state.readaloudTimer) {
      clearTimeout(state.readaloudTimer);
      state.readaloudTimer = null;
    }
  }

  function stopPractice(clearRecordingCtx) {
    if (state.recordStopTimer) {
      clearTimeout(state.recordStopTimer);
      state.recordStopTimer = null;
    }
    if (state.practiceFinalizeTimer) {
      clearTimeout(state.practiceFinalizeTimer);
      state.practiceFinalizeTimer = null;
    }
    if (state.compareTimer) {
      clearTimeout(state.compareTimer);
      state.compareTimer = null;
    }
    state.practiceSessionId = (state.practiceSessionId || 0) + 1;

    if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
      try {
        state.mediaRecorder.onstop = null;
        state.mediaRecorder.stop();
      } catch (_) {}
    }
    if (state.mediaStream) {
      state.mediaStream.getTracks().forEach((t) => t.stop());
      state.mediaStream = null;
    }
    state.mediaRecorder = null;

    if (state.recognition) {
      try {
        state.recognition.onresult = null;
        state.recognition.onerror = null;
        state.recognition.onnomatch = null;
        state.recognition.onend = null;
        state.recognition.abort();
      } catch (_) {}
      state.recognition = null;
    }
    state.activePracticeCtx = null;
    state.activePracticeSession = null;

    ["vocab", "ra"].forEach((ctx) => {
      const btn = document.getElementById(`btn-${ctx}-practice`);
      if (btn) {
        btn.classList.remove("is-recording");
        btn.innerHTML = '<span aria-hidden="true">&#127908;</span> Say It';
      }
      const bar = document.getElementById(`${ctx}-practice-bar`);
      if (bar) bar.classList.remove("state-listening");

      if (clearRecordingCtx === ctx || clearRecordingCtx === "all") {
        if (state.recordings[ctx] && state.recordings[ctx].url) {
          URL.revokeObjectURL(state.recordings[ctx].url);
        }
        state.recordings[ctx] = null;
        if (bar) {
          bar.classList.remove("state-good", "state-retry");
          bar.classList.add("hidden");
        }
        const playBtn = document.getElementById(`btn-${ctx}-play-me`);
        if (playBtn) playBtn.classList.add("hidden");
        const cmpBtn = document.getElementById(`btn-${ctx}-compare`);
        if (cmpBtn) cmpBtn.classList.add("hidden");
        const fbEl = document.getElementById(`${ctx}-practice-feedback`);
        if (fbEl) {
          fbEl.innerHTML = "";
          fbEl.classList.add("hidden");
        }
      }
    });
  }

  // ---------- Screen Wake Lock (Keep Phone Awake During Story Playback) ----------
  const WAKE_FALLBACK_MP4 =
    "data:video/mp4;base64,AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAMwbW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAAAQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAlt0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAABAAAAAQAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAAAAABAAAAAAHTbWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAABAAAAAQABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRlb0hhbmRsZXIAAAABfm1pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAAT5zdGJsAAAAvnN0c2QAAAAAAAAAAQAAAK5hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAABAAEABIAAAASAAAAAAAAAABFExhdmM2My4xLjEwMiBsaWJ4MjY0AAAAAAAAAAAAAAAAGP//AAAANGF2Y0MBZAAK/+EAF2dkAAqs2V7ARAAAAwAEAAADABA8SJZYAQAGaOvgZSyL/fj4AAAAABBwYXNwAAAAAQAAAAEAAAAUYnRydAAAAAAAABYAAAAAAAAAABhzdHRzAAAAAAAAAAEAAAACAAAgAAAAABRzdHNzAAAAAAAAAAEAAAABAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAACAAAAAQAAABxzdHN6AAAAAAAAAAAAAAACAAACtAAAAAwAAAAUc3RjbwAAAAAAAAABAAADYAAAAGF1ZHRhAAAAWW1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBsAAAAAAAAAAAAAAAALGlsc3QAAAAkqXRvbwAAABxkYXRhAAAAAQAAAABMYXZmNjMuMS4xMDIAAAAIZnJlZQAAAshtZGF0AAACnwYF//+b3EXpvebZSLeWLNgg2SPu73gyNjQgLSBjb3JlIDE2NSAtIEguMjY0L01QRUctNCBBVkMgY29kZWMgLSBDb3B5bGVmdCAyMDAzLTIwMjUgLSBodHRwOi8vd3d3LnZpZGVvbGFuLm9yZy94MjY0Lmh0bWwgLSBvcHRpb25zOiBjYWJhYz0xIHJlZj0zIGRlYmxvY2s9MTowOjAgYW5hbHlzZT0weDM6MHgxMTMgbWU9aGV4IHN1Ym1lPTcgcHN5PTEgcHN5X3JkPTEuMDA6MC4wMCBtaXhlZF9yZWY9MSBtZV9yYW5nZT0xNiBjaHJvbWFfbWU9MSB0cmVsbGlzPTEgOHg4ZGN0PTEgY3FtPTAgZGVhZHpvbmU9MjEsMTEgZmFzdF9wc2tpcD0xIGNocm9tYV9xcF9vZmZzZXQ9LTIgdGhyZWFkcz0xIGxvb2thaGVhZF90aHJlYWRzPTEgc2xpY2VkX3RocmVhZHM9MCBucj0wIGRlY2ltYXRlPTEgaW50ZXJsYWNlZD0wIGJsdXJheV9jb21wYXQ9MCBjb25zdHJhaW5lZF9pbnRyYT0wIGJmcmFtZXM9MyBiX3B5cmFtaWQ9MiBiX2FkYXB0PTEgYl9iaWFzPTAgZGlyZWN0PTEgd2VpZ2h0Yj0xIG9wZW5fZ29wPTAgd2VpZ2h0cD0yIGtleWludD0yNTAga2V5aW50X21pbj0yIHNjZW5lY3V0PTQwIGludHJhX3JlZnJlc2g9MCByY19sb29rYWhlYWQ9NDAgcmM9Y3JmIG1idHJlZT0xIGNyZj01MS4wIHFjb21wPTAuNjAgcXBtaW49MCBxcG1heD02OSBxcHN0ZXA9NCBpcF9yYXRpbz0xLjQwIGFxPTE6MS4wMACAAAAADWWIhAAU//0HnMsEpeEAAAAIQZohbEEvyoA=";

  let wakeLockSentinel = null;
  let wakeVideoEl = null;

  function ensureWakeVideo() {
    if (wakeVideoEl) return wakeVideoEl;
    const v = document.createElement("video");
    v.src = WAKE_FALLBACK_MP4;
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute("playsinline", "");
    v.setAttribute("webkit-playsinline", "");
    v.setAttribute("aria-hidden", "true");
    v.tabIndex = -1;
    v.style.cssText =
      "position:fixed;width:1px;height:1px;opacity:0.001;pointer-events:none;bottom:0;right:0;z-index:-1;";
    document.body.appendChild(v);
    wakeVideoEl = v;
    return v;
  }

  async function acquireWakeLock() {
    if (navigator.wakeLock && typeof navigator.wakeLock.request === "function") {
      if (wakeLockSentinel && !wakeLockSentinel.released) return;
      try {
        wakeLockSentinel = await navigator.wakeLock.request("screen");
        wakeLockSentinel.addEventListener("release", () => {
          wakeLockSentinel = null;
        });
        return;
      } catch (_) {
        // Fall through to tiny silent inline video fallback (e.g. older iOS / in-app webviews)
      }
    }
    try {
      const v = ensureWakeVideo();
      if (v.paused) {
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (_) {}
  }

  function releaseWakeLock() {
    if (wakeLockSentinel) {
      const s = wakeLockSentinel;
      wakeLockSentinel = null;
      try {
        s.release().catch(() => {});
      } catch (_) {}
    }
    if (wakeVideoEl && !wakeVideoEl.paused) {
      try {
        wakeVideoEl.pause();
      } catch (_) {}
    }
  }

  function syncWakeLock() {
    const keepAwake =
      (state.view === "readaloud" &&
        (state.readaloudAuto || state.readaloudFullscreen || Boolean(state.activeAudio))) ||
      (state.view === "vocab" && state.vocabAuto);
    if (keepAwake) acquireWakeLock();
    else releaseWakeLock();
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      syncWakeLock();
    }
  });

  // ---------- Recipe 3: Calm Pace, Hold-the-Encore, 5s Breath Curtain & Words Auto-Listen ----------
  function isCalmPaceOn() {
    return state.calmPace === "gentle" || state.calmPace === "full";
  }

  function isAudioPlaying() {
    return Boolean(
      state.activeAudio &&
        !state.activeAudio.paused &&
        !state.activeAudio.ended &&
        !state.activeAudio._cancelled
    );
  }

  let calmImgPreloaded = false;
  function syncCalmPaceBodyClass() {
    document.body.classList.toggle("calm-pace-on", isCalmPaceOn());
    if (state.calmPace === "full" && !calmImgPreloaded) {
      calmImgPreloaded = true;
      const pre = new Image();
      pre.src = resolveJourneyAsset("journey_assets/calm_breath.jpg");
    }
  }

  function anyOverlayModalOpen() {
    return ["level-picker-modal", "profile-modal", "earned-modal", "postcard-modal"].some((id) => {
      const el = document.getElementById(id);
      return Boolean(el && !el.classList.contains("hidden"));
    });
  }

  function pulseCalmRipple(el) {
    if (!el || !el.classList) return;
    el.classList.remove("calm-ripple");
    void el.offsetWidth;
    el.classList.add("calm-ripple");
    setTimeout(() => el.classList.remove("calm-ripple"), 360);
  }

  function triggerCalmCardEnter(elOrId) {
    if (!isCalmPaceOn()) return;
    const el = typeof elOrId === "string" ? document.getElementById(elOrId) : elOrId;
    if (!el) return;
    el.classList.remove("calm-card-enter");
    void el.offsetWidth;
    el.classList.add("calm-card-enter");
  }

  function setCalmGateProgress(frac) {
    const clamped = Math.max(0, Math.min(1, Number(frac) || 0));
    state.calmGate.audioProgress = clamped;
    (state.calmGate.targetIds || []).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.style.setProperty("--calm-progress", clamped.toFixed(3));
    });
  }

  function clearCalmGate(opts) {
    const bloom = Boolean(opts && opts.bloom);
    const keepReplay = Boolean(opts && opts.keepReplay);
    const g = state.calmGate;
    g.token += 1;
    if (g.rafId) {
      cancelAnimationFrame(g.rafId);
      g.rafId = null;
    }
    if (g.echoTimerId) {
      clearTimeout(g.echoTimerId);
      g.echoTimerId = null;
    }
    if (g.fallbackTimerId) {
      clearTimeout(g.fallbackTimerId);
      g.fallbackTimerId = null;
    }
    const prevIds = (g.targetIds || []).slice();
    prevIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.remove("calm-gating");
      el.style.removeProperty("--calm-progress");
      if (!el.disabled) el.removeAttribute("aria-disabled");
    });
    if (bloom && prevIds.length > 0) {
      const nextBtn = document.getElementById(prevIds[0]);
      if (nextBtn && !nextBtn.disabled) {
        nextBtn.classList.remove("calm-bloom");
        void nextBtn.offsetWidth;
        nextBtn.classList.add("calm-bloom");
        setTimeout(() => nextBtn.classList.remove("calm-bloom"), 460);
      }
    }
    if (g.dotsContainerId) {
      const dots = document.getElementById(g.dotsContainerId);
      if (dots) dots.classList.remove("calm-gating-dots");
    }
    g.active = false;
    g.mode = null;
    g.targetIds = [];
    g.dotsContainerId = null;
    g.audioProgress = 0;
    if (!keepReplay) g.replayFn = null;
  }

  function completeCalmAudioGate(immediate) {
    const g = state.calmGate;
    if (!g.active || (g.mode !== "short" && g.mode !== "story")) return;
    if (g.echoTimerId) return; // already finishing echo beat
    if (g.rafId) {
      cancelAnimationFrame(g.rafId);
      g.rafId = null;
    }
    if (g.fallbackTimerId) {
      clearTimeout(g.fallbackTimerId);
      g.fallbackTimerId = null;
    }
    const tok = g.token;
    const elapsed = performance.now() - g.startedAt;
    const echoMs = immediate || g.mode !== "short" ? 300 : Math.max(300, 1400 - elapsed);
    const startProg = g.audioProgress;
    const echoStart = performance.now();
    const tickEcho = (now) => {
      if (state.calmGate.token !== tok || !state.calmGate.active) return;
      const t = Math.min(1, (now - echoStart) / echoMs);
      setCalmGateProgress(startProg + (1 - startProg) * t);
      if (t < 1) {
        g.rafId = requestAnimationFrame(tickEcho);
      } else {
        g.rafId = null;
      }
    };
    g.rafId = requestAnimationFrame(tickEcho);
    g.echoTimerId = setTimeout(() => {
      if (state.calmGate.token !== tok) return;
      state.calmGate.echoTimerId = null;
      clearCalmGate({ bloom: true, keepReplay: true });
    }, echoMs);
  }

  function updateCalmGateFromAudio(frac) {
    const g = state.calmGate;
    if (!g.active || g.mode !== "short" || g.echoTimerId) return;
    const mapped = 0.12 + Math.max(0, Math.min(1, Number(frac) || 0)) * 0.76;
    if (mapped > g.audioProgress) {
      setCalmGateProgress(mapped);
    }
  }

  function armCalmGate({ kind, buttonIds, dotsContainerId, replayFn }) {
    clearCalmGate({ bloom: false });
    const g = state.calmGate;
    g.replayFn = typeof replayFn === "function" ? replayFn : null;
    if (!isCalmPaceOn()) return;

    const effectiveKind = !state.voiceOn ? "soft" : kind || "short";
    const activeIds = (buttonIds || []).filter((id) => {
      const el = document.getElementById(id);
      return Boolean(el && !el.disabled);
    });
    if (!activeIds.length && !dotsContainerId) return;

    g.active = true;
    g.mode = effectiveKind;
    g.startedAt = performance.now();
    g.targetIds = activeIds;
    g.dotsContainerId = dotsContainerId || null;
    const tok = g.token;

    activeIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.add("calm-gating");
      el.style.setProperty("--calm-progress", "0");
      el.setAttribute("aria-disabled", "true");
    });
    if (dotsContainerId) {
      const dots = document.getElementById(dotsContainerId);
      if (dots) dots.classList.add("calm-gating-dots");
    }

    if (effectiveKind === "soft" || effectiveKind === "story") {
      const dur = effectiveKind === "story" ? 2500 : 1200;
      g.durationMs = dur;
      const tick = (now) => {
        if (state.calmGate.token !== tok || !state.calmGate.active) return;
        const frac = Math.min(1, (now - g.startedAt) / dur);
        setCalmGateProgress(frac);
        if (frac >= 1) {
          clearCalmGate({ bloom: true, keepReplay: true });
        } else {
          g.rafId = requestAnimationFrame(tick);
        }
      };
      g.rafId = requestAnimationFrame(tick);
      g.fallbackTimerId = setTimeout(() => {
        if (state.calmGate.token !== tok) return;
        clearCalmGate({ bloom: true, keepReplay: true });
      }, dur + 700);
      return;
    }

    // Short clip mode: gentle initial buffering sweep + audio timeupdate tracking + safety cap
    const ramp = (now) => {
      if (state.calmGate.token !== tok || !state.calmGate.active || state.calmGate.echoTimerId) return;
      const elapsed = now - g.startedAt;
      if (elapsed < 500) {
        const frac = (elapsed / 500) * 0.14;
        if (frac > g.audioProgress) setCalmGateProgress(frac);
        g.rafId = requestAnimationFrame(ramp);
      } else {
        g.rafId = null;
      }
    };
    g.rafId = requestAnimationFrame(ramp);
    g.fallbackTimerId = setTimeout(() => {
      if (state.calmGate.token !== tok) return;
      completeCalmAudioGate(true);
    }, 6500);
  }

  function handleCalmGateTap(targetEl) {
    if (state.calmCurtainActive) return true;
    if (!isCalmPaceOn() || !state.calmGate.active) return false;
    pulseCalmRipple(targetEl);
    recordCalmTap();
    return true;
  }

  function buildDefaultReplayForCurrentView() {
    if (state.view === "vocab") {
      const card = state.vocabCards[state.vocabIndex];
      if (!card) return null;
      return Array.isArray(card.pairSides) && card.pairSides.length >= 2
        ? () => speakVocabCard(card, true, state.vocabActiveSide)
        : () => speakVocabCard(card, true);
    }
    if (state.view === "script") {
      const sl = getActiveScriptLesson();
      if (!sl) return null;
      if (state.scriptStep === "letters") {
        const item = sl.letters && sl.letters[state.scriptLetterIndex];
        return item ? () => playScriptWithGate(item.audio_slug, item.char, document.getElementById("btn-script-letter-speak"), ["btn-script-let-next", "btn-script-let-prev"]) : null;
      }
      if (state.scriptStep === "mixer") {
        const form = sl.mixer && sl.mixer.forms && sl.mixer.forms[`${state.mixerConsonant}+${state.mixerMatra}`];
        return form ? () => playScriptWithGate(form.audio_slug, form.text, document.getElementById("btn-mixer-result"), ["btn-mixer-next", "btn-mixer-back"]) : null;
      }
      if (state.scriptStep === "build") {
        const w = sl.words && sl.words[state.scriptBuildIndex];
        return w ? () => playScriptWithGate(w.audio_slug, w.mr, document.getElementById("btn-build-hear"), ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]) : null;
      }
    }
    if (state.view === "story") {
      if (state.quizLevel === "3") {
        const sl = getActiveScriptLesson();
        const q = sl && sl.quiz && sl.quiz[state.scriptQuizIndex];
        return q ? () => playQuizScriptWithGate(q.target_audio_slug, q.target_mr, document.getElementById("btn-scrq-speak"), { forceRestart: true }) : null;
      }
      const sp = state.bookData && state.bookData.spreads && state.bookData.spreads[state.storyIndex];
      if (!sp) return null;
      if (state.quizLevel === "2" && sp.sentence_quiz) {
        return state.sqState && state.sqState.status === "good"
          ? () => playQuizMarathiWithGate(sp.sentence_quiz.audio_slug || "ui_shabbas", sp.sentence_quiz.target_mr, document.getElementById("btn-sq-hear"), { forceRestart: true })
          : null;
      }
      return () => playQuizMarathiWithGate(sp.interactive_quiz.question_audio_slug, sp.interactive_quiz.question_mr, document.getElementById("btn-question-speak"), { forceRestart: true });
    }
    if (state.view === "readaloud") {
      return () => playCurrentReadaloudPage(false);
    }
    return null;
  }

  function recordCalmTap() {
    if (state.calmPace !== "full") return;
    if (state.calmCurtainActive) return;
    if (Date.now() < state.calmCurtainCooldownUntil) return;
    if (!["vocab", "script", "story", "readaloud"].includes(state.view)) return;
    if (anyOverlayModalOpen()) return;

    const now = Date.now();
    state.rapidTaps = state.rapidTaps.filter((t) => now - t <= 2500);
    state.rapidTaps.push(now);
    if (state.rapidTaps.length >= 4) {
      state.rapidTaps = [];
      triggerCalmBreathCurtain();
    }
  }

  function stopCalmCurtainAudio() {
    if (state.calmCurtainAudio) {
      try {
        state.calmCurtainAudio.pause();
      } catch (_) {}
      state.calmCurtainAudio = null;
    }
  }

  function closeCalmCurtainImmediate() {
    if (state.calmCurtainTimer) {
      clearTimeout(state.calmCurtainTimer);
      state.calmCurtainTimer = null;
    }
    if (state.calmCurtainFadeTimer) {
      clearTimeout(state.calmCurtainFadeTimer);
      state.calmCurtainFadeTimer = null;
    }
    if (state.calmCurtainFallbackTimer) {
      clearTimeout(state.calmCurtainFallbackTimer);
      state.calmCurtainFallbackTimer = null;
    }
    stopCalmCurtainAudio();
    const curtain = document.getElementById("calm-breath-curtain");
    if (curtain) {
      curtain.classList.remove("is-active", "is-fading");
      curtain.classList.add("hidden");
    }
    state.calmCurtainActive = false;
  }

  function bindCalmCurtainAbsorption() {
    if (state.calmCurtainBound) return;
    const curtain = document.getElementById("calm-breath-curtain");
    if (!curtain) return;
    state.calmCurtainBound = true;
    const absorb = (ev) => {
      if (!state.calmCurtainActive) return;
      ev.preventDefault();
      ev.stopPropagation();
    };
    ["click", "pointerdown", "touchstart", "touchend"].forEach((evt) => {
      curtain.addEventListener(evt, absorb, { passive: false });
    });
  }

  function triggerCalmBreathCurtain() {
    const curtain = document.getElementById("calm-breath-curtain");
    if (!curtain || state.calmCurtainActive) return;
    bindCalmCurtainAbsorption();

    const originView = state.view;
    const replayFn = state.calmGate.replayFn || buildDefaultReplayForCurrentView();

    stopVocabAutoplay(true);
    clearCalmGate({ bloom: false });
    stopAudio();
    state.calmCurtainActive = true;

    const imgEl = document.getElementById("calm-breath-img");
    if (imgEl) imgEl.src = resolveJourneyAsset("journey_assets/calm_breath.jpg");
    const phEl = document.getElementById("calm-caption-ph");
    const enEl = document.getElementById("calm-caption-en");
    if (phEl) phEl.classList.toggle("hidden", !state.showPhonetic);
    if (enEl) enEl.classList.toggle("hidden", !state.showEnglish);

    curtain.classList.remove("hidden", "is-active", "is-fading");
    void curtain.offsetWidth;
    curtain.classList.add("is-active");

    let closeScheduled = false;
    const scheduleCurtainClose = (delayMs) => {
      if (!state.calmCurtainActive || closeScheduled) return;
      closeScheduled = true;
      if (state.calmCurtainFallbackTimer) {
        clearTimeout(state.calmCurtainFallbackTimer);
        state.calmCurtainFallbackTimer = null;
      }
      state.calmCurtainTimer = setTimeout(() => {
        state.calmCurtainTimer = null;
        curtain.classList.add("is-fading");
        state.calmCurtainFadeTimer = setTimeout(() => {
          state.calmCurtainFadeTimer = null;
          closeCalmCurtainImmediate();
          state.calmCurtainCooldownUntil = Date.now() + 15000;
          state.rapidTaps = [];
          if (state.view === originView && typeof replayFn === "function") {
            replayFn();
          }
        }, 450);
      }, delayMs);
    };

    if (state.voiceOn) {
      try {
        const audio = new Audio(resolveJourneyAsset("journey_assets/audio/calm_breath.mp3"));
        state.calmCurtainAudio = audio;
        audio.addEventListener("ended", () => {
          if (state.calmCurtainAudio === audio) scheduleCurtainClose(5000);
        });
        audio.addEventListener("error", () => {
          if (state.calmCurtainAudio === audio) scheduleCurtainClose(5000);
        });
        state.calmCurtainFallbackTimer = setTimeout(() => {
          state.calmCurtainFallbackTimer = null;
          scheduleCurtainClose(0);
        }, 11500);
        const p = audio.play();
        if (p && p.catch) {
          p.catch(() => {
            if (state.calmCurtainAudio === audio) scheduleCurtainClose(5000);
          });
        }
      } catch (_) {
        scheduleCurtainClose(5000);
      }
    } else {
      scheduleCurtainClose(5000);
    }
  }

  function markVocabWordHeard(lessonId, audioSlug) {
    if (!lessonId || !audioSlug) return;
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordWordSeen === "function") {
      window.MayaLeoJourney.recordWordSeen(lessonId, audioSlug);
    } else {
      state.progress.seenWords[lessonId] = state.progress.seenWords[lessonId] || {};
      state.progress.seenWords[lessonId][audioSlug] = true;
      saveProgress();
    }
  }

  function markVocabCardHeard(lessonId, card) {
    if (!lessonId || !card) return;
    const slugs = Array.isArray(card.bookSlugs) && card.bookSlugs.length ? card.bookSlugs : [card.audio_slug];
    slugs.forEach((slug) => markVocabWordHeard(lessonId, slug));
  }

  function getActiveVocabTarget(card) {
    if (!card) return null;
    if (Array.isArray(card.pairSides) && card.pairSides.length) {
      return card.pairSides[state.vocabActiveSide] || card.pairSides[card.defaultSideIdx || 0] || card.pairSides[0];
    }
    return card;
  }

  function clearVocabPairTimer() {
    if (state.vocabPairTimer) {
      clearTimeout(state.vocabPairTimer);
      state.vocabPairTimer = null;
    }
  }

  function highlightPairTile(sideIdx) {
    document.querySelectorAll("#vocab-pair-grid .vocab-pair-tile").forEach((el, idx) => {
      el.classList.toggle("is-speaking", sideIdx === idx);
    });
  }

  function syncVocabPairSelection(card) {
    if (!card || !Array.isArray(card.pairSides)) return;
    document.querySelectorAll("#vocab-pair-grid .vocab-pair-tile").forEach((el, idx) => {
      const selected = idx === state.vocabActiveSide;
      el.classList.toggle("is-selected", selected);
      el.setAttribute("aria-pressed", String(selected));
    });
    const practiceBtn = document.getElementById("btn-vocab-practice");
    const active = getActiveVocabTarget(card);
    if (practiceBtn && active) {
      practiceBtn.innerHTML = `<span aria-hidden="true">&#127908;</span> Say It &middot; ${escapeHtml(active.mr)}`;
    }
  }

  function syncVocabAutoBtn() {
    const btn = document.getElementById("btn-vocab-autoplay");
    if (!btn) return;
    btn.classList.toggle("is-playing", state.vocabAuto);
    btn.setAttribute("aria-pressed", String(state.vocabAuto));
    btn.innerHTML = state.vocabAuto
      ? '<span aria-hidden="true">&#10074;&#10074;</span> Pause'
      : '<span aria-hidden="true">&#9654;</span> Auto-Listen';
    const cardEl = document.getElementById("vocab-card");
    if (cardEl && !state.vocabAuto) cardEl.classList.remove("is-echo-pause");
    syncWakeLock();
  }

  function stopVocabAutoplay(silent) {
    state.vocabSeq += 1;
    clearVocabPairTimer();
    highlightPairTile(-1);
    if (state.vocabAutoTimer) {
      clearTimeout(state.vocabAutoTimer);
      state.vocabAutoTimer = null;
    }
    const cardEl = document.getElementById("vocab-card");
    if (cardEl) cardEl.classList.remove("is-echo-pause");
    if (state.vocabAuto) {
      state.vocabAuto = false;
      syncVocabAutoBtn();
    } else if (!silent) {
      syncVocabAutoBtn();
    }
  }

  function playVocabAutoStep() {
    if (!state.vocabAuto || state.view !== "vocab") return;
    const card = state.vocabCards[state.vocabIndex];
    if (!card) {
      stopVocabAutoplay();
      return;
    }
    const lessonId = state.activeLessonMeta && state.activeLessonMeta.id;
    const cardEl = document.getElementById("vocab-card");
    if (cardEl) cardEl.classList.remove("is-echo-pause");
    const stepIdx = state.vocabIndex;
    state.onAudioPlayBlocked = () => {
      if (state.vocabAuto) stopVocabAutoplay();
    };
    const afterCardDone = () => {
      if (!state.vocabAuto || state.view !== "vocab" || state.vocabIndex !== stepIdx) return;
      markVocabCardHeard(lessonId, card);
      if (cardEl) cardEl.classList.add("is-echo-pause");
      if (state.vocabAutoTimer) clearTimeout(state.vocabAutoTimer);
      state.vocabAutoTimer = setTimeout(() => {
        state.vocabAutoTimer = null;
        if (cardEl) cardEl.classList.remove("is-echo-pause");
        if (!state.vocabAuto || state.view !== "vocab") return;
        if (state.vocabIndex < state.vocabCards.length - 1) {
          state.vocabIndex += 1;
          renderVocabCard(false, true);
          playVocabAutoStep();
        } else {
          stopVocabAutoplay();
          finishActivityWithReveal({ mode: "vocab" });
        }
      }, 1600);
    };
    if (Array.isArray(card.pairSides) && card.pairSides.length >= 2) {
      speakVocabCard(card, true, null, afterCardDone);
      return;
    }
    playMarathiAudio(
      card.audio_slug,
      card.mr,
      document.getElementById("btn-vocab-speak"),
      afterCardDone,
      null,
      { forceRestart: true }
    );
  }

  function toggleVocabAutoplay() {
    if (state.vocabAuto) {
      stopVocabAutoplay();
      stopAudio();
      return;
    }
    stopPractice("vocab");
    if (!state.voiceOn) {
      state.voiceOn = true;
      const toggleSound = document.getElementById("toggle-sound");
      if (toggleSound) {
        toggleSound.classList.add("active");
        toggleSound.setAttribute("aria-pressed", "true");
        toggleSound.innerHTML = '<span class="icon-vol" aria-hidden="true">&#128266;</span><span class="lbl-full"> Voice</span>';
      }
    }
    clearCalmGate({ bloom: false });
    state.vocabAuto = true;
    syncVocabAutoBtn();
    playVocabAutoStep();
  }

  function speakVocabCard(card, forceRestart, singleSideIdx, onSequenceDone) {
    if (!card) return;
    const lessonId = state.activeLessonMeta && state.activeLessonMeta.id;
    const speakBtn = document.getElementById("btn-vocab-speak");
    clearVocabPairTimer();
    highlightPairTile(-1);

    if (Array.isArray(card.pairSides) && card.pairSides.length >= 2) {
      const mySeq = (state.vocabSeq += 1);
      const hasSingleSide = singleSideIdx === 0 || singleSideIdx === 1;
      if (hasSingleSide) {
        const side = card.pairSides[singleSideIdx];
        highlightPairTile(singleSideIdx);
        const started = playMarathiAudio(
          side.audio_slug,
          side.mr,
          speakBtn,
          () => {
            if (state.vocabSeq !== mySeq) return;
            highlightPairTile(-1);
            if (state.view === "vocab" && state.vocabCards[state.vocabIndex] === card) {
              markVocabCardHeard(lessonId, card);
            }
            if (typeof onSequenceDone === "function") onSequenceDone();
          },
          null,
          { forceRestart: Boolean(forceRestart) }
        );
        if (started && !onSequenceDone) {
          armCalmGate({
            kind: "short",
            buttonIds: ["btn-vocab-next", "btn-vocab-prev"],
            replayFn: () => speakVocabCard(card, true, singleSideIdx),
          });
        }
        return;
      }

      const side0 = card.pairSides[0];
      const side1 = card.pairSides[1];
      highlightPairTile(0);
      const started = playMarathiAudio(
        side0.audio_slug,
        side0.mr,
        speakBtn,
        () => {
          if (state.vocabSeq !== mySeq || state.view !== "vocab" || state.vocabCards[state.vocabIndex] !== card) {
            highlightPairTile(-1);
            return;
          }
          highlightPairTile(-1);
          state.vocabPairTimer = setTimeout(() => {
            state.vocabPairTimer = null;
            if (state.vocabSeq !== mySeq || state.view !== "vocab" || state.vocabCards[state.vocabIndex] !== card) {
              highlightPairTile(-1);
              return;
            }
            highlightPairTile(1);
            playMarathiAudio(
              side1.audio_slug,
              side1.mr,
              speakBtn,
              () => {
                if (state.vocabSeq !== mySeq) return;
                highlightPairTile(-1);
                if (state.view === "vocab" && state.vocabCards[state.vocabIndex] === card) {
                  markVocabCardHeard(lessonId, card);
                }
                if (typeof onSequenceDone === "function") onSequenceDone();
              },
              null,
              { forceRestart: true }
            );
          }, 500);
        },
        null,
        { forceRestart: Boolean(forceRestart) }
      );
      if (started && !onSequenceDone) {
        armCalmGate({
          kind: "short",
          buttonIds: ["btn-vocab-next", "btn-vocab-prev"],
          replayFn: () => speakVocabCard(card, true),
        });
      }
      return;
    }

    const started = playMarathiAudio(
      card.audio_slug,
      card.mr,
      speakBtn,
      () => {
        if (state.view === "vocab" && state.vocabCards[state.vocabIndex] === card) {
          markVocabCardHeard(lessonId, card);
        }
        if (typeof onSequenceDone === "function") onSequenceDone();
      },
      null,
      { forceRestart: Boolean(forceRestart) }
    );
    if (started && !onSequenceDone) {
      armCalmGate({
        kind: "short",
        buttonIds: ["btn-vocab-next", "btn-vocab-prev"],
        replayFn: () => speakVocabCard(card, true),
      });
    }
  }

  function playScriptWithGate(audioSlug, text, triggerEl, buttonIds) {
    const started = playScriptAudio(audioSlug, text, triggerEl);
    if (started) {
      armCalmGate({
        kind: "short",
        buttonIds,
        replayFn: () => playScriptAudio(audioSlug, text, triggerEl, null, { forceRestart: true }),
      });
    }
    return started;
  }

  function playQuizMarathiWithGate(audioSlug, text, triggerEl, opts) {
    const started = playMarathiAudio(audioSlug, text, triggerEl, null, null, opts);
    if (started) {
      armCalmGate({
        kind: "short",
        buttonIds: ["btn-story-next", "btn-story-prev"],
        dotsContainerId: "story-dots",
        replayFn: () => playQuizMarathiWithGate(audioSlug, text, triggerEl, { forceRestart: true }),
      });
    }
    return started;
  }

  function playQuizScriptWithGate(audioSlug, text, triggerEl, opts) {
    const started = playScriptAudio(audioSlug, text, triggerEl, null, opts);
    if (started) {
      armCalmGate({
        kind: "short",
        buttonIds: ["btn-story-next", "btn-story-prev"],
        dotsContainerId: "story-dots",
        replayFn: () => playQuizScriptWithGate(audioSlug, text, triggerEl, { forceRestart: true }),
      });
    }
    return started;
  }

  function stopAppAudioOnly() {
    clearReadaloudTimer();
    state.activeAudioKey = null;
    if (state.activeAudio) {
      const prev = state.activeAudio;
      prev._cancelled = true;
      if (prev._progressTimer) {
        clearInterval(prev._progressTimer);
        prev._progressTimer = null;
      }
      state.activeAudio = null;
      try {
        prev.pause();
      } catch (_) {}
    }
    document.querySelectorAll(".speaking").forEach((el) => el.classList.remove("speaking"));
    syncWakeLock();
  }

  function stopAudio() {
    stopAppAudioOnly();
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.stopAudio === "function") {
      window.MayaLeoJourney.stopAudio();
    }
    if (window.MayaLeoPlay && typeof window.MayaLeoPlay.stopAudio === "function") {
      window.MayaLeoPlay.stopAudio();
    }
    if (window.MayaLeoMemory && typeof window.MayaLeoMemory.stopAudio === "function") {
      window.MayaLeoMemory.stopAudio();
    }
    if (window.MayaLeoStream && typeof window.MayaLeoStream.stopAudio === "function") {
      window.MayaLeoStream.stopAudio();
    }
  }

  function playMarathiAudio(audioSlug, fallbackMrText, triggerEl, onEndedCallback, onProgressCallback, opts) {
    const audioKey = `mr:${audioSlug}`;
    const forceRestart = Boolean(opts && opts.forceRestart);
    if (!forceRestart && isCalmPaceOn() && isAudioPlaying() && state.activeAudioKey === audioKey) {
      pulseCalmRipple(triggerEl);
      recordCalmTap();
      return false;
    }

    stopAudio();
    if (!state.voiceOn) {
      if (onEndedCallback) onEndedCallback();
      return false;
    }

    const relPath = `assets/audio/${audioSlug}.mp3`;
    const src = resolveAsset(relPath);
    const audio = new Audio(src);
    audio._cancelled = false;
    audio._progressTimer = null;
    state.activeAudio = audio;
    state.activeAudioKey = audioKey;
    syncWakeLock();

    if (triggerEl) triggerEl.classList.add("speaking");
    const clearRing = () => {
      if (audio._progressTimer) {
        clearInterval(audio._progressTimer);
        audio._progressTimer = null;
      }
      if (triggerEl) triggerEl.classList.remove("speaking");
      if (state.activeAudio === audio) {
        state.activeAudio = null;
        state.activeAudioKey = null;
      }
      syncWakeLock();
    };

    const emitProgress = () => {
      if (audio._cancelled || state.activeAudio !== audio || audio.ended || audio.paused) return;
      if (audio.duration && isFinite(audio.duration) && audio.duration > 0) {
        const frac = audio.currentTime / audio.duration;
        updateCalmGateFromAudio(frac);
        if (onProgressCallback) onProgressCallback(frac);
      }
    };
    audio.addEventListener("timeupdate", emitProgress);
    audio._progressTimer = setInterval(emitProgress, onProgressCallback ? 65 : 100);

    audio.addEventListener("ended", () => {
      if (audio._cancelled) return;
      if (state.activeAudio === audio) completeCalmAudioGate();
      clearRing();
      if (onEndedCallback) onEndedCallback();
    });
    audio.addEventListener("error", () => {
      if (audio._cancelled) return;
      const isCurrent = state.activeAudio === audio;
      clearRing();
      if ("speechSynthesis" in window && fallbackMrText) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackMrText);
          u.lang = "mr-IN";
          u.rate = 0.88;
          u.onend = () => {
            if (isCurrent) completeCalmAudioGate(true);
            if (onEndedCallback) onEndedCallback();
          };
          window.speechSynthesis.speak(u);
        } catch (_) {
          if (isCurrent) completeCalmAudioGate(true);
          if (onEndedCallback) onEndedCallback();
        }
      } else {
        if (isCurrent) completeCalmAudioGate(true);
        if (onEndedCallback) onEndedCallback();
      }
    });
    audio.play().then(
      () => {
        if (state.activeAudio === audio) state.onAudioPlayBlocked = null;
      },
      () => {
        if (state.activeAudio === audio) completeCalmAudioGate(true);
        clearRing();
        if (typeof state.onAudioPlayBlocked === "function") {
          const onBlocked = state.onAudioPlayBlocked;
          state.onAudioPlayBlocked = null;
          onBlocked();
        }
      }
    );
    return true;
  }

  function playScriptAudio(audioSlug, fallbackMrText, triggerEl, onEndedCallback, opts) {
    const audioKey = `sc:${audioSlug}`;
    const forceRestart = Boolean(opts && opts.forceRestart);
    if (!forceRestart && isCalmPaceOn() && isAudioPlaying() && state.activeAudioKey === audioKey) {
      pulseCalmRipple(triggerEl);
      recordCalmTap();
      return false;
    }

    stopAudio();
    if (!state.voiceOn) {
      if (onEndedCallback) onEndedCallback();
      return false;
    }
    const src = resolveScriptAsset(`script_assets/audio/${audioSlug}.mp3`);
    const audio = new Audio(src);
    audio._cancelled = false;
    audio._progressTimer = null;
    state.activeAudio = audio;
    state.activeAudioKey = audioKey;
    if (triggerEl) triggerEl.classList.add("speaking");
    const clearRing = () => {
      if (audio._progressTimer) {
        clearInterval(audio._progressTimer);
        audio._progressTimer = null;
      }
      if (triggerEl) triggerEl.classList.remove("speaking");
      if (state.activeAudio === audio) {
        state.activeAudio = null;
        state.activeAudioKey = null;
      }
    };
    const emitGate = () => {
      if (audio._cancelled || state.activeAudio !== audio || audio.ended || audio.paused) return;
      if (audio.duration && isFinite(audio.duration) && audio.duration > 0) {
        updateCalmGateFromAudio(audio.currentTime / audio.duration);
      }
    };
    audio.addEventListener("timeupdate", emitGate);
    audio._progressTimer = setInterval(emitGate, 100);

    audio.addEventListener("ended", () => {
      if (audio._cancelled) return;
      if (state.activeAudio === audio) completeCalmAudioGate();
      clearRing();
      if (onEndedCallback) onEndedCallback();
    });
    audio.addEventListener("error", () => {
      if (audio._cancelled) return;
      const isCurrent = state.activeAudio === audio;
      clearRing();
      if ("speechSynthesis" in window && fallbackMrText) {
        try {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(fallbackMrText);
          u.lang = "mr-IN";
          u.rate = 0.85;
          u.onend = () => {
            if (isCurrent) completeCalmAudioGate(true);
            if (onEndedCallback) onEndedCallback();
          };
          window.speechSynthesis.speak(u);
        } catch (_) {
          if (isCurrent) completeCalmAudioGate(true);
          if (onEndedCallback) onEndedCallback();
        }
      } else {
        if (isCurrent) completeCalmAudioGate(true);
        if (onEndedCallback) onEndedCallback();
      }
    });
    audio.play().catch(() => {
      if (state.activeAudio === audio) completeCalmAudioGate(true);
      clearRing();
    });
    return true;
  }

  function getAvailableScriptLessons() {
    if (!state.scriptData || !state.scriptData.lessons) return [];
    return state.scriptData.lessons.filter((l) => l.status === "available");
  }

  function getActiveScriptLesson() {
    const avail = getAvailableScriptLessons();
    return avail.find((l) => l.id === state.activeScriptId) || avail[0] || null;
  }

  function pickPairedScriptForBook(bookId) {
    const avail = getAvailableScriptLessons();
    const match = avail.find((l) => l.paired_book_id === bookId);
    return (match && match.id) || (avail.length && avail[avail.length - 1].id) || "script-01";
  }

  function lessonHasHelperGame(lesson) {
    return Boolean(lesson && lesson.game_path);
  }

  function lessonHasMemoryGame(lesson) {
    return Boolean(lesson && lesson.memory_enabled);
  }

  function lessonHasStreamGame(lesson) {
    return Boolean(lesson && lesson.stream_enabled);
  }

  function lessonHasAnyPlay(lesson) {
    return lessonHasHelperGame(lesson) || lessonHasMemoryGame(lesson) || lessonHasStreamGame(lesson);
  }

  // ---------- View Switching ----------
  function syncModeBar(viewName) {
    const modeBar = document.getElementById("book-mode-bar");
    const isStandaloneScript =
      state.scriptOrigin === "home" && (viewName === "script" || (viewName === "story" && state.quizLevel === "3"));
    const inBookMode =
      !isStandaloneScript && Boolean(state.bookData) && ["vocab", "script", "story", "readaloud", "play"].includes(viewName);
    const hasPlayGame = lessonHasAnyPlay(state.activeLessonMeta);
    const playTab = document.getElementById("mode-tab-play");
    if (playTab) {
      playTab.classList.toggle("hidden", !hasPlayGame);
    }
    if (modeBar) {
      modeBar.classList.toggle("hidden", !inBookMode);
      modeBar.classList.toggle("has-play-tab", hasPlayGame);
      modeBar.querySelectorAll(".mode-tab-btn").forEach((btn) => {
        const active = btn.dataset.mode === viewName;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", String(active));
      });
    }
    const brand = document.getElementById("brand-lockup");
    const backBtn = document.getElementById("btn-back-library");
    const bookTitleEl = document.getElementById("active-book-title");
    const isLibrary = viewName === "library";
    if (brand) brand.classList.toggle("hidden", !isLibrary);
    if (backBtn) backBtn.classList.toggle("hidden", isLibrary);
    if (bookTitleEl) {
      let label = "";
      if (!isLibrary) {
        if (isStandaloneScript) {
          const sl = getActiveScriptLesson();
          label = sl ? sl.title_mr : "मराठी अक्षरगट";
        } else if (state.activeLessonMeta) {
          label = state.activeLessonMeta.title_mr;
        }
      }
      bookTitleEl.classList.toggle("hidden", !label);
      if (label) bookTitleEl.textContent = label;
    }
  }

  function setHomeTab(tabName) {
    state.homeTab = tabName === "script" || tabName === "journey" ? tabName : "books";
    document.querySelectorAll("#home-tab-bar .home-tab-btn").forEach((btn) => {
      const active = btn.dataset.homeTab === state.homeTab;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    const booksPane = document.getElementById("home-panel-books");
    const scriptPane = document.getElementById("home-panel-script");
    const journeyPane = document.getElementById("home-panel-journey");
    if (booksPane) booksPane.classList.toggle("hidden", state.homeTab !== "books");
    if (scriptPane) scriptPane.classList.toggle("hidden", state.homeTab !== "script");
    if (journeyPane) journeyPane.classList.toggle("hidden", state.homeTab !== "journey");
    if (state.homeTab === "journey" && window.MayaLeoJourney && typeof window.MayaLeoJourney.render === "function") {
      window.MayaLeoJourney.render();
    }
  }

  function showFsHoldToast() {
    const toast = document.getElementById("ra-fs-toast");
    if (!toast) return;
    toast.classList.remove("hidden");
    if (state.fsToastTimer) clearTimeout(state.fsToastTimer);
    state.fsToastTimer = setTimeout(() => {
      toast.classList.add("hidden");
      state.fsToastTimer = null;
    }, 1600);
  }

  function syncStoryTextToggle() {
    document.body.classList.toggle("story-text-hidden", !state.showStoryText);
    ["btn-ra-text", "btn-ra-fs-text"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle("active", state.showStoryText);
      el.setAttribute("aria-pressed", String(state.showStoryText));
      el.textContent = state.showStoryText ? "Text On" : "Text Off";
    });
  }

  function syncHighlightsToggle() {
    const on = isHighlightsOn();
    document.body.classList.toggle("highlights-off", !on);
    ["btn-ra-highlights", "btn-ra-fs-highlights"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.classList.toggle("active", on);
      el.setAttribute("aria-pressed", String(on));
      el.textContent = on ? "Highlights On" : "Highlights Off";
    });
    if (state.view === "readaloud" && state.bookData && state.bookData.spreads) {
      const sp = state.bookData.spreads[state.readaloudIndex];
      if (sp) {
        const activeId =
          on && state.readaloudBeat && typeof state.readaloudBeat === "object"
            ? state.readaloudBeat.id
            : null;
        document.querySelectorAll("#readaloud-mr .beat-phrase").forEach((el) => {
          el.classList.toggle("active-phrase", Boolean(activeId && el.dataset.beatId === activeId));
        });
        renderVisualOverlays("readaloud", sp, on ? state.readaloudBeat : null);
      }
    }
  }

  function enterReadaloudFullscreen() {
    if (state.view !== "readaloud") return;
    state.readaloudFullscreen = true;
    document.body.classList.add("story-fullscreen");
    const fsBar = document.getElementById("ra-fs-bar");
    if (fsBar) fsBar.classList.remove("hidden");
    syncAutoplayBtn();
    syncStoryTextToggle();
    syncHighlightsToggle();
    syncWakeLock();
    const el = document.documentElement;
    if (el && el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {
        /* CSS full-viewport wide mode works seamlessly even on iOS Safari */
      });
    }
  }

  function exitReadaloudFullscreen(skipNativeExit) {
    if (state.fsHoldTimer) {
      clearTimeout(state.fsHoldTimer);
      state.fsHoldTimer = null;
    }
    if (state.fsToastTimer) {
      clearTimeout(state.fsToastTimer);
      state.fsToastTimer = null;
    }
    state.readaloudFullscreen = false;
    document.body.classList.remove("story-fullscreen");
    const fsBar = document.getElementById("ra-fs-bar");
    if (fsBar) fsBar.classList.add("hidden");
    const toast = document.getElementById("ra-fs-toast");
    if (toast) toast.classList.add("hidden");
    const exitBtn = document.getElementById("btn-ra-fs-exit");
    if (exitBtn) exitBtn.classList.remove("is-holding");
    if (!skipNativeExit && document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    syncWakeLock();
  }

  function setView(viewName) {
    if (viewName !== "readaloud" && state.readaloudFullscreen) {
      exitReadaloudFullscreen();
    }
    if (viewName !== "play") {
      if (window.MayaLeoPlay && typeof window.MayaLeoPlay.close === "function") {
        window.MayaLeoPlay.close();
      }
      if (window.MayaLeoMemory && typeof window.MayaLeoMemory.close === "function") {
        window.MayaLeoMemory.close();
      }
      if (window.MayaLeoStream && typeof window.MayaLeoStream.close === "function") {
        window.MayaLeoStream.close();
      }
    }
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.closePostcardModal === "function") {
      window.MayaLeoJourney.closePostcardModal();
    }
    if (state.vocabHeardTimer) {
      clearTimeout(state.vocabHeardTimer);
      state.vocabHeardTimer = null;
    }
    stopVocabAutoplay();
    closeCalmCurtainImmediate();
    clearCalmGate({ bloom: false });
    state.rapidTaps = [];
    state.readaloudAuto = false;
    stopPractice("all");
    stopAudio();
    state.view = viewName;
    ["library", "book-hub", "vocab", "script", "story", "readaloud", "play", "complete"].forEach((v) => {
      const el = document.getElementById(`view-${v}`);
      if (!el) return;
      el.classList.toggle("hidden", v !== viewName);
      el.classList.toggle("active", v === viewName);
    });
    syncModeBar(viewName);
    syncWakeLock();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncPlaySwitcher(targetMode, hasHelper, hasMemory, hasStream) {
    const enabledCount = (hasHelper ? 1 : 0) + (hasMemory ? 1 : 0) + (hasStream ? 1 : 0);
    const switcher = document.getElementById("play-game-switcher");
    if (switcher) {
      switcher.classList.toggle("hidden", enabledCount < 2);
      switcher.classList.toggle("has-three", enabledCount >= 3);
    }
    const helperBtn = document.getElementById("btn-play-mode-helper");
    const memoryBtn = document.getElementById("btn-play-mode-memory");
    const streamBtn = document.getElementById("btn-play-mode-stream");
    if (helperBtn) {
      const active = targetMode === "helper";
      helperBtn.classList.toggle("hidden", !hasHelper);
      helperBtn.classList.toggle("active", active);
      helperBtn.setAttribute("aria-selected", String(active));
    }
    if (memoryBtn) {
      const active = targetMode === "memory";
      memoryBtn.classList.toggle("hidden", !hasMemory);
      memoryBtn.classList.toggle("active", active);
      memoryBtn.setAttribute("aria-selected", String(active));
    }
    if (streamBtn) {
      const active = targetMode === "stream";
      streamBtn.classList.toggle("hidden", !hasStream);
      streamBtn.classList.toggle("active", active);
      streamBtn.setAttribute("aria-selected", String(active));
    }
  }

  function switchPlaySubMode(subMode) {
    if (subMode !== "helper" && subMode !== "memory" && subMode !== "stream") return;
    if (state.view === "play" && state.playSubMode === subMode) return;
    openPlayGame(subMode);
  }

  function openPlayGame(preferredSubMode) {
    const lesson = state.activeLessonMeta;
    const hasHelper = lessonHasHelperGame(lesson) && Boolean(window.MayaLeoPlay && typeof window.MayaLeoPlay.open === "function");
    const hasMemory = lessonHasMemoryGame(lesson) && Boolean(window.MayaLeoMemory && typeof window.MayaLeoMemory.open === "function");
    const hasStream = lessonHasStreamGame(lesson) && Boolean(window.MayaLeoStream && typeof window.MayaLeoStream.open === "function");
    if (!hasHelper && !hasMemory && !hasStream) return;

    let targetMode = null;
    if (preferredSubMode === "helper" && hasHelper) {
      targetMode = "helper";
    } else if (preferredSubMode === "memory" && hasMemory) {
      targetMode = "memory";
    } else if (preferredSubMode === "stream" && hasStream) {
      targetMode = "stream";
    } else if (state.playSubMode === "helper" && hasHelper) {
      targetMode = "helper";
    } else if (state.playSubMode === "memory" && hasMemory) {
      targetMode = "memory";
    } else if (state.playSubMode === "stream" && hasStream) {
      targetMode = "stream";
    } else {
      targetMode = hasMemory ? "memory" : hasStream ? "stream" : "helper";
    }

    state.playSubMode = targetMode;
    syncPlaySwitcher(targetMode, hasHelper, hasMemory, hasStream);

    if (state.view !== "play") {
      setView("play");
    } else {
      stopAudio();
    }

    const playStage = document.getElementById("play-stage");
    const memoryStage = document.getElementById("memory-stage");
    const streamStage = document.getElementById("stream-stage");

    const closePlay = () => {
      if (window.MayaLeoPlay && typeof window.MayaLeoPlay.close === "function") {
        window.MayaLeoPlay.close();
      }
      if (playStage) playStage.classList.add("hidden");
    };
    const closeMemory = () => {
      if (window.MayaLeoMemory && typeof window.MayaLeoMemory.close === "function") {
        window.MayaLeoMemory.close();
      }
      if (memoryStage) memoryStage.classList.add("hidden");
    };
    const closeStream = () => {
      if (window.MayaLeoStream && typeof window.MayaLeoStream.close === "function") {
        window.MayaLeoStream.close();
      }
      if (streamStage) streamStage.classList.add("hidden");
    };

    const onOpenWordTree = () => {
      setView("library");
      setHomeTab("journey");
      if (window.MayaLeoJourney && typeof window.MayaLeoJourney.openSubTab === "function") {
        window.MayaLeoJourney.openSubTab("wordtree");
      }
    };

    if (targetMode === "stream") {
      closePlay();
      closeMemory();
      if (streamStage) streamStage.classList.remove("hidden");
      window.MayaLeoStream.open({
        lesson,
        bookData: state.bookData,
        allLessons: (state.lessonsRegistry && state.lessonsRegistry.lessons) || [],
        assetBase: state.assetBase,
        appVersion: APP_ASSET_VER,
        isSoundOn: () => state.voiceOn,
        isCalmPaceOn: () => isCalmPaceOn(),
        getDisplayPrefs: () => ({
          showPhonetic: state.showPhonetic,
          showEnglish: state.showEnglish,
        }),
        stopMainAudio: () => stopAppAudioOnly(),
        onBackToBook: () => {
          if (state.activeLessonMeta) openBookHub(state.activeLessonMeta);
        },
        onOpenWordTree,
      });
    } else if (targetMode === "memory") {
      closePlay();
      closeStream();
      if (memoryStage) memoryStage.classList.remove("hidden");
      window.MayaLeoMemory.open({
        lesson,
        bookData: state.bookData,
        allLessons: (state.lessonsRegistry && state.lessonsRegistry.lessons) || [],
        assetBase: state.assetBase,
        appVersion: APP_ASSET_VER,
        isSoundOn: () => state.voiceOn,
        getDisplayPrefs: () => ({
          showPhonetic: state.showPhonetic,
          showEnglish: state.showEnglish,
        }),
        stopMainAudio: () => stopAppAudioOnly(),
        onBackToBook: () => {
          if (state.activeLessonMeta) openBookHub(state.activeLessonMeta);
        },
        onOpenWordTree,
      });
    } else {
      closeMemory();
      closeStream();
      if (playStage) playStage.classList.remove("hidden");
      window.MayaLeoPlay.open({
        lesson,
        allLessons: (state.lessonsRegistry && state.lessonsRegistry.lessons) || [],
        assetBase: state.assetBase,
        appVersion: APP_ASSET_VER,
        isSoundOn: () => state.voiceOn,
        getDisplayPrefs: () => ({
          showPhonetic: state.showPhonetic,
          showEnglish: state.showEnglish,
        }),
        stopMainAudio: () => stopAppAudioOnly(),
        onBackToBook: () => {
          if (state.activeLessonMeta) openBookHub(state.activeLessonMeta);
        },
      });
    }
  }

  async function openBookHub(lesson) {
    await loadLesson(lesson);
    const seenCount = Object.keys(state.progress.seenWords[lesson.id] || {}).length;
    const donePages = Object.keys(state.progress.completedPages[lesson.id] || {}).length;
    const metaText =
      seenCount > 0 || donePages > 0
        ? `${seenCount}/${lesson.word_count} words · ${donePages}/${lesson.spread_count} pages`
        : `${lesson.word_count} words · ${lesson.spread_count} pages`;

    const imgEl = document.getElementById("hub-cover-img");
    if (imgEl) {
      imgEl.src = resolveCover(lesson);
      imgEl.alt = lesson.title_en;
    }
    const badgeEl = document.getElementById("hub-book-badge");
    if (badgeEl) badgeEl.textContent = `Book ${lesson.book_number}`;
    const mrEl = document.getElementById("hub-title-mr");
    if (mrEl) mrEl.textContent = lesson.title_mr;
    const enEl = document.getElementById("hub-title-en");
    if (enEl) enEl.textContent = lesson.title_en;
    const metaEl = document.getElementById("hub-meta");
    if (metaEl) metaEl.textContent = metaText;
    const wordsSubEl = document.querySelector("#hub-btn-words .hub-opt-sub");
    if (wordsSubEl) wordsSubEl.textContent = `Meet ${lesson.word_count || 20} Marathi words`;
    const scriptSubEl = document.getElementById("hub-script-sub");
    if (scriptSubEl) {
      const pairedId = pickPairedScriptForBook(lesson.id);
      const sl = getAvailableScriptLessons().find((x) => x.id === pairedId);
      const labelPrefix = sl && sl.paired_book_id === lesson.id ? "Lesson" : "Practice Lesson";
      scriptSubEl.textContent = sl ? `${labelPrefix} ${sl.lesson_number} · ${(sl.summary_letters || []).join(" ")}` : "Letters, Mixer & Words";
    }
    const hubPlayBtn = document.getElementById("hub-btn-play");
    if (hubPlayBtn) {
      const hasHelper = lessonHasHelperGame(lesson);
      const hasMemory = lessonHasMemoryGame(lesson);
      const hasStream = lessonHasStreamGame(lesson);
      hubPlayBtn.classList.toggle("hidden", !(hasHelper || hasMemory || hasStream));
      const playSubEl = hubPlayBtn.querySelector(".hub-opt-sub");
      if (playSubEl) {
        if (hasHelper && hasMemory && hasStream) {
          const rawSub = String(lesson.game_subtitle || "");
          const helperShort = rawSub.includes("·")
            ? rawSub.split("·")[0].trim()
            : rawSub.trim();
          playSubEl.textContent = `${helperShort || "Helper"}, Memory & Stream`;
        } else if (hasHelper && hasMemory) {
          const rawSub = String(lesson.game_subtitle || "");
          const helperShort = rawSub.includes("·")
            ? rawSub.split("·")[0].trim()
            : rawSub.trim();
          playSubEl.textContent = `${helperShort || "Helper"} & Word Memory`;
        } else if (hasMemory && hasStream) {
          playSubEl.textContent = "Word Memory & Word Stream";
        } else if (hasStream) {
          playSubEl.textContent = "Word Stream · शब्द नदी";
        } else if (hasMemory) {
          playSubEl.textContent = "Word Memory · शब्द जोडी";
        } else {
          playSubEl.textContent = lesson.game_subtitle || "Play & Help";
        }
      }
    }
    setView("book-hub");
  }

  // ---------- Calm Progressive-Disclosure Level Picker (Story & Quiz) ----------
  function closeLevelPicker() {
    const modal = document.getElementById("level-picker-modal");
    if (modal) modal.classList.add("hidden");
  }

  function startStoryAtLevel(levelStr) {
    state.storyLevel = String(levelStr || "1");
    saveProgress();
    syncLevelButtons();
    syncHighlightsToggle();
    state.readaloudIndex = 0;
    state.readaloudBeat = null;
    setView("readaloud");
    state.readaloudAuto = true;
    renderReadaloudPage(true);
  }

  function startQuizAtLevel(levelStr) {
    state.quizLevel = String(levelStr || "1");
    saveProgress();
    state.scriptOrigin = "book";
    if (state.activeLessonMeta) {
      state.activeScriptId = pickPairedScriptForBook(state.activeLessonMeta.id);
    }
    state.storyIndex = 0;
    state.storyPickedType = null;
    state.sqState = null;
    state.scriptQuizIndex = 0;
    state.scriptQuizPicked = null;
    setView("story");
    renderStoryPage(true);
  }

  function openLevelPicker(kind) {
    const modal = document.getElementById("level-picker-modal");
    const kickerEl = document.getElementById("lp-kicker");
    const titleEl = document.getElementById("lp-title");
    const optsEl = document.getElementById("lp-options");
    const remEl = document.getElementById("lp-reminder");
    if (!modal || !optsEl) return;

    const meta = state.activeLessonMeta;
    const bookLabel = meta ? `Book ${meta.book_number} · ${meta.title_en}` : "Maya & Leo Learn Marathi";
    if (kickerEl) kickerEl.textContent = bookLabel;

    optsEl.innerHTML = "";

    if (kind === "story") {
      if (titleEl) titleEl.textContent = "Choose Story Level";
      if (remEl) remEl.textContent = "You can switch levels anytime while reading.";
      const cur = String(state.storyLevel || "1");
      const items = [
        { id: "1", name: "Level 1 · Beginner", desc: "Short, simple sentences for new Marathi learners" },
        { id: "2", name: "Level 2 · Everyday", desc: "Natural daily Marathi with describing words" },
        { id: "3", name: "Level 3 · Rich Story", desc: "Expressive picture-book Marathi narration" },
      ];
      items.forEach((it) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `lp-opt-card${it.id === cur ? " is-current" : ""}`;
        btn.dataset.pickLevel = it.id;
        btn.innerHTML = `
          <span class="lp-opt-main">
            <span class="lp-opt-name">${it.name}</span>
            <span class="lp-opt-desc">${it.desc}</span>
          </span>
          ${it.id === cur ? '<span class="lp-opt-tag">Current</span>' : '<span class="lp-opt-arrow" aria-hidden="true">&rarr;</span>'}
        `;
        btn.addEventListener("click", () => {
          closeLevelPicker();
          startStoryAtLevel(it.id);
        });
        optsEl.appendChild(btn);
      });
    } else {
      if (titleEl) titleEl.textContent = "Choose Quiz Level";
      if (remEl) remEl.textContent = "Focused on this book — switch levels anytime.";
      const cur = String(state.quizLevel || "1");
      const pairedId = meta ? pickPairedScriptForBook(meta.id) : "script-01";
      const pairedSl = getAvailableScriptLessons().find((s) => s.id === pairedId);
      const scriptDesc = pairedSl
        ? `Read words from Lesson ${pairedSl.lesson_number} (${(pairedSl.summary_letters || []).join(" ")})`
        : "Read Marathi words from this book's script lesson";
      const items = [
        { id: "1", name: "Level 1 · Word Quiz", desc: "Pick the right Marathi word from this story" },
        { id: "2", name: "Level 2 · Build a Sentence", desc: "Arrange Marathi words into story sentences" },
        { id: "3", name: "Level 3 · Script Quiz", desc: scriptDesc },
      ];
      items.forEach((it) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `lp-opt-card${it.id === cur ? " is-current" : ""}`;
        btn.dataset.pickLevel = it.id;
        btn.innerHTML = `
          <span class="lp-opt-main">
            <span class="lp-opt-name">${it.name}</span>
            <span class="lp-opt-desc">${it.desc}</span>
          </span>
          ${it.id === cur ? '<span class="lp-opt-tag">Current</span>' : '<span class="lp-opt-arrow" aria-hidden="true">&rarr;</span>'}
        `;
        btn.addEventListener("click", () => {
          closeLevelPicker();
          startQuizAtLevel(it.id);
        });
        optsEl.appendChild(btn);
      });
    }

    modal.classList.remove("hidden");
  }

  // ---------- Load Data ----------
  async function init() {
    bindGlobalControls();
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.lessonsRegistry) {
      state.lessonsRegistry = bundle.lessonsRegistry;
    } else {
      const resp = await fetch(withVer("lessons.json"));
      state.lessonsRegistry = await resp.json();
    }
    if (bundle && bundle.scriptData) {
      state.scriptData = bundle.scriptData;
    } else {
      try {
        const sresp = await fetch(withVer("script_lessons.json"));
        if (sresp.ok) state.scriptData = await sresp.json();
      } catch (_) {
        state.scriptData = { lessons: [] };
      }
    }
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.init === "function") {
      const prof = await window.MayaLeoJourney.init({
        lessonsRegistry: state.lessonsRegistry,
        scriptData: state.scriptData,
        appVer: APP_ASSET_VER,
        stopAppAudio: stopAppAudioOnly,
        isVoiceOn: () => state.voiceOn,
        getDisplayPrefs: () => ({
          showPhonetic: state.showPhonetic,
          showEnglish: state.showEnglish,
        }),
        onProfileChange: (nextProf) => {
          state.progress = nextProf || makeEmptyFallbackProgress();
          syncPrefsFromProfile(state.progress);
          if (state.calmPace === "off") {
            clearCalmGate({ bloom: false });
            closeCalmCurtainImmediate();
            state.rapidTaps = [];
          }
          syncLevelButtons();
          syncStoryTextToggle();
          syncHighlightsToggle();
          renderLibrary();
          renderScriptHome();
          if (state.view === "book-hub" && state.activeLessonMeta) {
            openBookHub(state.activeLessonMeta);
          } else if (state.view === "complete") {
            state.lastCompleteJourneyRes = null;
            window.MayaLeoJourney.renderCompleteBanner(null);
          }
        },
        onJump: async (req) => {
          if (!req || !req.action) return;
          if (req.action === "journey") {
            setHomeTab("journey");
            renderLibrary();
            renderScriptHome();
            setView("library");
            if (req.subTab && typeof window.MayaLeoJourney.openSubTab === "function") {
              window.MayaLeoJourney.openSubTab(req.subTab);
            }
            return;
          }
          if (req.action === "script") {
            openScriptLesson(req.scriptId || "script-01", "home", "letters");
            return;
          }
          const lessons = (state.lessonsRegistry && state.lessonsRegistry.lessons) || [];
          const lesson = lessons.find((l) => l.id === req.bookId);
          if (!lesson) return;
          await loadLesson(lesson);
          if (req.action === "vocab") {
            state.vocabFilter = "all";
            state.vocabIndex = 0;
            buildVocabDeck();
            syncFilterButtons();
            setView("vocab");
            renderVocabCard(true);
          } else if (req.action === "story") {
            openLevelPicker("story");
          } else if (req.action === "quiz") {
            openLevelPicker("quiz");
          } else if (req.action === "book-script") {
            openScriptLesson(req.scriptId || pickPairedScriptForBook(lesson.id), "book", "letters");
          } else if (req.action === "memory") {
            openPlayGame("memory");
          } else if (req.action === "stream") {
            openPlayGame("stream");
          }
        },
      });
      state.progress = prof || makeEmptyFallbackProgress();
      syncPrefsFromProfile(state.progress);
      syncLevelButtons();
      syncStoryTextToggle();
      syncHighlightsToggle();
    }
    renderLibrary();
    renderScriptHome();
    setHomeTab(state.homeTab);
  }

  async function loadLesson(lessonMeta) {
    state.activeLessonMeta = lessonMeta;
    state.assetBase = lessonMeta.asset_base || "";
    state.scriptOrigin = "book";
    state.activeScriptId = pickPairedScriptForBook(lessonMeta.id);
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.books && bundle.books[lessonMeta.id]) {
      state.bookData = bundle.books[lessonMeta.id];
    } else {
      const resp = await fetch(withVer(lessonMeta.data_path));
      state.bookData = await resp.json();
    }
    buildVocabDeck();
  }

  function renderScriptHome() {
    const grid = document.getElementById("script-lessons-grid");
    const upShelf = document.getElementById("script-upcoming-shelf");
    const upSec = document.getElementById("script-upcoming-section");
    if (!grid || !state.scriptData) return;

    const all = state.scriptData.lessons || [];
    const avail = all.filter((l) => l.status === "available");
    const upcoming = all.filter((l) => l.status !== "available");

    grid.innerHTML = "";
    avail.forEach((sl) => {
      const lettersHtml = (sl.summary_letters || [])
        .map((ch) => `<span class="letter-chip-preview">${escapeHtml(ch)}</span>`)
        .join("");
      const matraChip =
        sl.new_matra && sl.new_matra.sign
          ? `<span class="letter-chip-preview matra-chip">+ ${escapeHtml(sl.new_matra.sign)}</span>`
          : "";
      const wordsLine = (sl.words || []).map((w) => w.mr).join(" · ");

      const card = document.createElement("article");
      card.className = "script-home-card";
      card.innerHTML = `
        <div class="script-card-top">
          <span class="word-badge badge-routine">Lesson ${sl.lesson_number}</span>
          <span class="book-meta-quiet">${escapeHtml(sl.paired_book_label || "")}</span>
        </div>
        <div class="script-letter-strip">${lettersHtml}${matraChip}</div>
        <h2 class="script-home-mr">${escapeHtml(sl.title_mr)}</h2>
        <p class="script-home-words">${escapeHtml(wordsLine)}</p>
        <div class="script-card-actions">
          <button class="card-mode-btn btn-words" data-script-open="lesson" type="button">Learn Letters</button>
          <button class="card-mode-btn btn-quiz" data-script-open="quiz" type="button">Script Quiz</button>
        </div>
      `;

      card.querySelector('[data-script-open="lesson"]').addEventListener("click", () => {
        openScriptLesson(sl.id, "home", "letters");
      });
      card.querySelector('[data-script-open="quiz"]').addEventListener("click", () => {
        openScriptQuizStandalone(sl.id);
      });
      grid.appendChild(card);
    });

    if (upSec) upSec.classList.toggle("hidden", upcoming.length === 0);
    if (upShelf) {
      upShelf.innerHTML = "";
      upcoming.forEach((sl) => {
        const div = document.createElement("div");
        div.className = "upcoming-card";
        div.innerHTML = `
          <div class="upcoming-left">
            <div class="upcoming-mr">${escapeHtml(sl.title_mr)}</div>
            <div class="upcoming-en">${escapeHtml(sl.title_en)}</div>
          </div>
          <span class="upcoming-num">Lesson ${sl.lesson_number}</span>
        `;
        upShelf.appendChild(div);
      });
    }
  }

  // ---------- View 1: Library ----------
  function renderLibrary() {
    const lessons = state.lessonsRegistry.lessons || [];
    const available = lessons.filter((l) => l.status === "available");
    const upcoming = lessons.filter((l) => l.status !== "available");

    const featuredSlot = document.getElementById("featured-lesson-slot");
    featuredSlot.innerHTML = "";

    available.forEach((lesson) => {
      const seenCount = Object.keys(state.progress.seenWords[lesson.id] || {}).length;
      const donePages = Object.keys(state.progress.completedPages[lesson.id] || {}).length;
      const metaText =
        seenCount > 0 || donePages > 0
          ? `${seenCount}/${lesson.word_count} words · ${donePages}/${lesson.spread_count} pages`
          : `${lesson.word_count} words · ${lesson.spread_count} pages`;

      const card = document.createElement("article");
      card.className = "book-card";
      card.innerHTML = `
        <button class="book-cover-wrap book-cover-trigger" data-action="open-hub" type="button" aria-label="Open ${escapeHtml(lesson.title_en)} options">
          <img class="book-cover" src="${resolveCover(lesson)}" alt="${escapeHtml(lesson.title_en)}" />
          <span class="book-badge-pill">Book ${lesson.book_number}</span>
        </button>
        <div class="book-body">
          <button class="book-titles book-titles-trigger" data-action="open-hub" type="button" aria-label="Open ${escapeHtml(lesson.title_en)} options">
            <h2 class="book-title-mr">${lesson.title_mr}</h2>
            <span class="book-title-en">${lesson.title_en}</span>
          </button>
          <p class="book-meta-quiet">${metaText}</p>
          <div class="book-actions-row">
            <button class="card-mode-btn btn-words" data-action="start-vocab" type="button">Words</button>
            <button class="card-mode-btn btn-story" data-action="start-readaloud" type="button">Story</button>
            <button class="card-mode-btn btn-quiz" data-action="start-story" type="button">Quiz</button>
            <button class="card-mode-btn btn-script" data-action="start-script" type="button">Script</button>
          </div>
        </div>
      `;

      card.querySelectorAll('[data-action="open-hub"]').forEach((el) => {
        el.addEventListener("click", () => openBookHub(lesson));
      });

      card.querySelector('[data-action="start-vocab"]').addEventListener("click", async () => {
        await loadLesson(lesson);
        state.vocabFilter = "all";
        state.vocabIndex = 0;
        buildVocabDeck();
        syncFilterButtons();
        setView("vocab");
        renderVocabCard(true);
      });

      card.querySelector('[data-action="start-readaloud"]').addEventListener("click", async () => {
        await loadLesson(lesson);
        openLevelPicker("story");
      });

      card.querySelector('[data-action="start-story"]').addEventListener("click", async () => {
        await loadLesson(lesson);
        openLevelPicker("quiz");
      });

      card.querySelector('[data-action="start-script"]').addEventListener("click", async () => {
        await loadLesson(lesson);
        openScriptLesson(pickPairedScriptForBook(lesson.id), "book", "letters");
      });

      featuredSlot.appendChild(card);
    });

    const upcomingSec = document.getElementById("upcoming-section");
    const shelf = document.getElementById("upcoming-shelf");
    if (upcomingSec) upcomingSec.classList.toggle("hidden", upcoming.length === 0);
    shelf.innerHTML = "";
    upcoming.forEach((lesson) => {
      const div = document.createElement("div");
      div.className = "upcoming-card";
      div.innerHTML = `
        <div class="upcoming-left">
          <div class="upcoming-mr">${lesson.title_mr}</div>
          <div class="upcoming-en">${lesson.title_en}</div>
        </div>
        <span class="upcoming-num">Book ${lesson.book_number}</span>
      `;
      shelf.appendChild(div);
    });
  }

  // ---------- View 2: Stage 1 Single-Image & Opposite-Pair Vocab Cards ----------
  function buildVocabDeck() {
    if (!state.bookData) return;
    const bySlug = {};
    state.bookData.spreads.forEach((sp) => {
      if (sp.routine_word && sp.routine_word.audio_slug) {
        bySlug[sp.routine_word.audio_slug] = {
          type: "routine",
          pageNumber: sp.page_number,
          ...sp.routine_word,
        };
      }
      if (sp.comedy_word && sp.comedy_word.audio_slug) {
        bySlug[sp.comedy_word.audio_slug] = {
          type: "comedy",
          pageNumber: sp.page_number,
          ...sp.comedy_word,
        };
      }
    });

    const all = [];
    state.bookData.spreads.forEach((sp) => {
      [
        { type: "routine", w: sp.routine_word },
        { type: "comedy", w: sp.comedy_word },
      ].forEach(({ type, w }) => {
        if (!w || w.skip_vocab === true) return;
        const entry = { type, pageNumber: sp.page_number, ...w };
        if (w.paired_into_slug && state.vocabFilter === "all") {
          return;
        }
        if (w.opposite_word && typeof w.opposite_word === "object") {
          const opp = { type: "opposite", pageNumber: sp.page_number, ...w.opposite_word };
          const oppLeft = opp.position === "left";
          const pairSides = oppLeft ? [opp, entry] : [entry, opp];
          all.push({
            ...entry,
            pairSides,
            defaultSideIdx: oppLeft ? 1 : 0,
            bookSlugs: [entry.audio_slug],
          });
        } else if (w.pair_with_slug && bySlug[w.pair_with_slug]) {
          const partner = bySlug[w.pair_with_slug];
          all.push({
            ...entry,
            pairSides: [entry, partner],
            defaultSideIdx: 0,
            bookSlugs: [entry.audio_slug, partner.audio_slug],
          });
        } else if (w.paired_into_slug && bySlug[w.paired_into_slug]) {
          const owner = bySlug[w.paired_into_slug];
          all.push({
            ...entry,
            pairSides: [owner, entry],
            defaultSideIdx: 1,
            bookSlugs: [owner.audio_slug, entry.audio_slug],
          });
        } else {
          all.push({
            ...entry,
            bookSlugs: [entry.audio_slug],
          });
        }
      });
    });

    if (state.vocabFilter === "routine") {
      state.vocabCards = all.filter((c) => c.type === "routine");
    } else if (state.vocabFilter === "comedy") {
      state.vocabCards = all.filter((c) => c.type === "comedy");
    } else {
      state.vocabCards = all;
    }

    if (state.vocabIndex >= state.vocabCards.length) {
      state.vocabIndex = 0;
    }
  }

  function syncFilterButtons() {
    const totalWords =
      state.bookData && state.bookData.spreads
        ? state.bookData.spreads.reduce((sum, sp) => {
            let n = 0;
            if (sp.routine_word && sp.routine_word.skip_vocab !== true) n += 1;
            if (sp.comedy_word && sp.comedy_word.skip_vocab !== true) n += 1;
            return sum + n;
          }, 0)
        : 20;
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      if (btn.dataset.filter === "all") btn.textContent = `All ${totalWords}`;
      const active = btn.dataset.filter === state.vocabFilter;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function renderVocabCard(autoSpeak, fromAutoListen, opts) {
    const card = state.vocabCards[state.vocabIndex];
    if (!card) return;
    const preserveSide = Boolean(opts && opts.preserveSide);
    state.vocabSeq += 1;
    clearVocabPairTimer();
    highlightPairTile(-1);
    stopPractice("vocab");
    if (state.vocabHeardTimer) {
      clearTimeout(state.vocabHeardTimer);
      state.vocabHeardTimer = null;
    }

    const lessonId = state.activeLessonMeta.id;
    const isPair = Array.isArray(card.pairSides) && card.pairSides.length >= 2;
    const cardKey = `${lessonId}::${state.vocabFilter}::${card.audio_slug}`;
    if (!preserveSide || state.vocabRenderedCardKey !== cardKey) {
      state.vocabActiveSide = isPair ? (typeof card.defaultSideIdx === "number" ? card.defaultSideIdx : 0) : 0;
      state.vocabRenderedCardKey = cardKey;
    }

    if (state.calmPace === "off" && !fromAutoListen) {
      markVocabCardHeard(lessonId, card);
    }

    const stageEl = document.querySelector("#view-vocab .vocab-stage");
    if (stageEl) stageEl.classList.toggle("is-pair-card", isPair);

    const badge = document.getElementById("vocab-badge");
    badge.textContent = card.type === "routine" ? "Routine" : "Silly Duck";
    badge.className = `word-badge ${card.type === "routine" ? "badge-routine" : "badge-comedy"}`;

    const pairBadge = document.getElementById("vocab-pair-badge");
    if (pairBadge) pairBadge.classList.toggle("hidden", !isPair);

    document.getElementById("vocab-counter").textContent = `${state.vocabIndex + 1} / ${state.vocabCards.length}`;

    const singleWrap = document.getElementById("vocab-single-wrap");
    const pairWrap = document.getElementById("vocab-pair-wrap");
    const pairGrid = document.getElementById("vocab-pair-grid");
    const practiceBtn = document.getElementById("btn-vocab-practice");

    if (isPair) {
      if (singleWrap) singleWrap.classList.add("hidden");
      if (pairWrap) pairWrap.classList.remove("hidden");
      if (pairGrid) {
        pairGrid.innerHTML = "";
        card.pairSides.forEach((side, idx) => {
          const tile = document.createElement("div");
          const isSelected = idx === state.vocabActiveSide;
          tile.className = `vocab-pair-tile pair-side-${side.type || "routine"}${isSelected ? " is-selected" : ""}`;
          tile.setAttribute("role", "button");
          tile.setAttribute("tabindex", "0");
          tile.setAttribute("aria-pressed", String(isSelected));
          tile.setAttribute("aria-label", `${side.en} — ${side.mr}`);

          const imgWrap = document.createElement("div");
          imgWrap.className = "vocab-pair-img-wrap";
          const imgEl = document.createElement("img");
          imgEl.className = "vocab-pair-img";
          imgEl.src = resolveAsset(side.vocab_card_image);
          imgEl.alt = side.en;
          imgWrap.appendChild(imgEl);

          const wordEl = document.createElement("div");
          wordEl.className = "vocab-pair-word";
          wordEl.textContent = side.mr;

          const metaEl = document.createElement("div");
          metaEl.className = "vocab-pair-meta";
          const phEl = document.createElement("span");
          phEl.className = `vocab-pair-ph${state.showPhonetic ? "" : " hidden"}`;
          phEl.textContent = side.phonetic;
          const dotEl = document.createElement("span");
          dotEl.className = `vocab-pair-dot${state.showPhonetic && state.showEnglish ? "" : " hidden"}`;
          dotEl.textContent = "·";
          const enEl = document.createElement("span");
          enEl.className = `vocab-pair-en${state.showEnglish ? "" : " hidden"}`;
          enEl.textContent = side.en;
          metaEl.append(phEl, dotEl, enEl);

          const miniSpeak = document.createElement("button");
          miniSpeak.type = "button";
          miniSpeak.className = "vocab-pair-speak-btn";
          miniSpeak.setAttribute("aria-label", `Listen to ${side.en}`);
          miniSpeak.innerHTML = '<span aria-hidden="true">&#128266;</span>';

          const selectAndPlaySide = () => {
            stopVocabAutoplay();
            state.vocabActiveSide = idx;
            syncVocabPairSelection(card);
            speakVocabCard(card, true, idx);
            if (state.activeLessonMeta && window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
              window.MayaLeoJourney.recordEffort(`vw:${state.activeLessonMeta.id}:${side.audio_slug}`);
            }
          };

          miniSpeak.addEventListener("click", (ev) => {
            ev.stopPropagation();
            selectAndPlaySide();
          });
          tile.addEventListener("click", selectAndPlaySide);
          tile.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
              ev.preventDefault();
              selectAndPlaySide();
            }
          });

          tile.append(imgWrap, wordEl, metaEl, miniSpeak);
          pairGrid.appendChild(tile);
        });
      }
      syncVocabPairSelection(card);
    } else {
      if (singleWrap) singleWrap.classList.remove("hidden");
      if (pairWrap) pairWrap.classList.add("hidden");
      if (pairGrid) pairGrid.innerHTML = "";
      if (practiceBtn) practiceBtn.innerHTML = '<span aria-hidden="true">&#127908;</span> Say It';

      const img = document.getElementById("vocab-img");
      img.src = resolveAsset(card.vocab_card_image);
      img.alt = card.en;

      const mrEl = document.getElementById("vocab-mr");
      mrEl.textContent = card.mr;
      mrEl.classList.toggle("comedy-ink", card.type === "comedy");

      const phEl = document.getElementById("vocab-phonetic");
      const enEl = document.getElementById("vocab-en");
      const sepEl = document.getElementById("vocab-meta-sep");
      phEl.textContent = card.phonetic;
      enEl.textContent = card.en;
      phEl.classList.toggle("hidden", !state.showPhonetic);
      enEl.classList.toggle("hidden", !state.showEnglish);
      sepEl.classList.toggle("hidden", !(state.showPhonetic && state.showEnglish));
    }

    document.getElementById("btn-vocab-prev").disabled = state.vocabIndex === 0;
    const isLast = state.vocabIndex === state.vocabCards.length - 1;
    const nextBtn = document.getElementById("btn-vocab-next");
    nextBtn.textContent = isLast ? "Finish Words →" : "Next →";

    if (fromAutoListen || isCalmPaceOn()) {
      triggerCalmCardEnter("vocab-card");
    }
    syncVocabAutoBtn();

    if (autoSpeak) {
      if (state.voiceOn) {
        speakVocabCard(card, true);
      } else {
        if (isCalmPaceOn()) {
          armCalmGate({
            kind: "soft",
            buttonIds: ["btn-vocab-next", "btn-vocab-prev"],
            replayFn: () => speakVocabCard(card, true),
          });
          state.vocabHeardTimer = setTimeout(() => {
            state.vocabHeardTimer = null;
            if (state.view === "vocab" && state.vocabCards[state.vocabIndex] === card) {
              markVocabCardHeard(lessonId, card);
            }
          }, 1500);
        } else {
          markVocabCardHeard(lessonId, card);
        }
      }
    } else if (!fromAutoListen && isCalmPaceOn()) {
      state.vocabHeardTimer = setTimeout(() => {
        state.vocabHeardTimer = null;
        if (state.view === "vocab" && state.vocabCards[state.vocabIndex] === card) {
          markVocabCardHeard(lessonId, card);
        }
      }, 1500);
    }
  }

  // ---------- View 3: Stage 2 Interactive Quiz (Level 1 Word Choice + Level 2 Build a Sentence) ----------
  function syncQuizLevelButtons() {
    document.querySelectorAll(".quiz-level-btn").forEach((btn) => {
      const active = btn.dataset.quizLevel === state.quizLevel;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function shuffleDeterministic(list, seed) {
    const arr = list.slice();
    let s = seed >>> 0;
    for (let i = arr.length - 1; i > 0; i -= 1) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function ensureSentenceQuizState(sp, forceReset) {
    const sq = sp && sp.sentence_quiz;
    if (!sq) {
      state.sqState = null;
      return null;
    }
    const pageKey = `${state.activeLessonMeta ? state.activeLessonMeta.id : "book"}::${sp.id}`;
    if (!forceReset && state.sqState && state.sqState.pageKey === pageKey) {
      return state.sqState;
    }
    const pool = [];
    sq.tokens.forEach((t, idx) => {
      pool.push({ ...t, id: `tok_${idx}`, isTarget: true });
    });
    (sq.distractors || []).forEach((d, idx) => {
      pool.push({ ...d, id: `dis_${idx}`, isTarget: false });
    });
    const seed = sp.page_number * 97 + (sp.id ? sp.id.length * 13 : 7);
    let shuffled = shuffleDeterministic(pool, seed);
    // Avoid starting already in exact target order in the tray
    if (shuffled.slice(0, sq.tokens.length).every((item, idx) => item.mr === sq.tokens[idx].mr) && shuffled.length > 1) {
      const first = shuffled.shift();
      shuffled.push(first);
    }
    state.sqState = {
      pageKey,
      pool: shuffled,
      pickedIds: [], // ordered array of pool item ids
      status: null, // null | 'good' | 'duck' | 'order'
      slotHints: [], // per-slot 'ok' | 'swap' | ''
    };
    return state.sqState;
  }

  function renderSentenceQuiz(sp) {
    const sq = sp && sp.sentence_quiz;
    const body2 = document.getElementById("quiz-level2-body");
    if (!sq || !body2) return;

    const sqSt = ensureSentenceQuizState(sp, false);
    const promptEl = document.getElementById("sq-prompt-en");
    promptEl.textContent = `"${sq.prompt_en}"`;

    // Show gentle spotlight on the target scene part once solved, or clear while building
    renderVisualOverlays("story", sp, sqSt.status === "good" ? (sq.spotlight_type || "routine") : null);

    const slotsEl = document.getElementById("sentence-slots");
    slotsEl.innerHTML = "";
    slotsEl.classList.toggle("strip-solved", sqSt.status === "good");

    const targetLen = sq.tokens.length;
    for (let i = 0; i < targetLen; i += 1) {
      const pid = sqSt.pickedIds[i];
      const item = pid ? sqSt.pool.find((p) => p.id === pid) : null;
      const slotBtn = document.createElement("button");
      slotBtn.type = "button";
      slotBtn.className = "sentence-slot";
      if (item) {
        slotBtn.classList.add("filled");
        if (sqSt.slotHints[i] === "ok") slotBtn.classList.add("slot-ok");
        else if (sqSt.slotHints[i] === "swap") slotBtn.classList.add("slot-swap");
        slotBtn.setAttribute("aria-label", `Remove ${item.mr}`);
        slotBtn.innerHTML = `
          <span class="slot-mr">${escapeHtml(item.mr)}</span>
          ${state.showPhonetic ? `<span class="slot-sub">${escapeHtml(item.phonetic)}</span>` : ""}
        `;
        slotBtn.addEventListener("click", () => {
          sqSt.pickedIds.splice(i, 1);
          sqSt.status = null;
          sqSt.slotHints = [];
          renderSentenceQuiz(sp);
        });
      } else {
        slotBtn.disabled = true;
        slotBtn.textContent = `${i + 1}`;
      }
      slotsEl.appendChild(slotBtn);
    }

    const isSolved = sqSt.status === "good";
    const hintBtn = document.getElementById("btn-sq-hint");
    if (hintBtn) hintBtn.classList.toggle("hidden", isSolved);

    const trayEl = document.getElementById("sentence-tray");
    trayEl.classList.toggle("hidden", isSolved);
    trayEl.innerHTML = "";
    if (!isSolved) {
      sqSt.pool.forEach((item) => {
        const used = sqSt.pickedIds.includes(item.id);
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = `word-tile${used ? " is-used" : ""}`;
        tile.disabled = used || sqSt.pickedIds.length >= targetLen;
        const metaParts = [];
        if (state.showPhonetic) metaParts.push(`<span class="tile-ph">${escapeHtml(item.phonetic)}</span>`);
        if (state.showEnglish) metaParts.push(`<span>${escapeHtml(item.en)}</span>`);
        tile.innerHTML = `
          <span class="tile-mr">${escapeHtml(item.mr)}</span>
          ${metaParts.length ? `<span class="tile-meta">${metaParts.join(" · ")}</span>` : ""}
        `;
        tile.addEventListener("click", () => {
          if (sqSt.pickedIds.includes(item.id) || sqSt.pickedIds.length >= targetLen) return;
          sqSt.pickedIds.push(item.id);
          sqSt.status = null;
          sqSt.slotHints = [];
          renderSentenceQuiz(sp);
          if (state.voiceOn) {
            if (item.audio_slug) {
              playQuizMarathiWithGate(item.audio_slug, item.mr, null);
            } else if ("speechSynthesis" in window && item.mr) {
              try {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(item.mr);
                u.lang = "mr-IN";
                u.rate = 0.88;
                window.speechSynthesis.speak(u);
              } catch (_) {}
            }
          }
        });
        trayEl.appendChild(tile);
      });
    }

    const actionsEl = document.getElementById("sentence-actions");
    if (actionsEl) actionsEl.classList.toggle("hidden", isSolved);
    const checkBtn = document.getElementById("btn-sq-check");
    checkBtn.disabled = sqSt.pickedIds.length < targetLen;

    const fbEl = document.getElementById("sentence-feedback");
    if (!sqSt.status) {
      fbEl.className = "sentence-feedback hidden";
      fbEl.innerHTML = "";
    } else if (sqSt.status === "good") {
      fbEl.className = "sentence-feedback state-good";
      fbEl.innerHTML = `
        <div class="sq-fb-head">
          <span class="sq-fb-tag">&#10003; शाब्बास!</span>
          <button id="btn-sq-hear" class="mini-speak-btn" type="button">&#128266; Hear</button>
        </div>
      `;
      const hearBtn = document.getElementById("btn-sq-hear");
      if (hearBtn) {
        hearBtn.addEventListener("click", () => {
          playQuizMarathiWithGate(sq.audio_slug || "ui_shabbas", sq.target_mr, hearBtn);
        });
      }
    } else if (sqSt.status === "duck") {
      fbEl.className = "sentence-feedback state-duck";
      fbEl.innerHTML = `<p class="sq-fb-msg">&#129414; One word doesn&rsquo;t fit &mdash; tap a yellow tile to swap it.</p>`;
    } else if (sqSt.status === "order") {
      fbEl.className = "sentence-feedback state-order";
      fbEl.innerHTML = `<p class="sq-fb-msg">${escapeHtml(sq.sov_hint_en || "Almost! Try putting the action word at the end.")}</p>`;
    }
  }

  function checkSentenceQuiz() {
    const sp = state.bookData && state.bookData.spreads[state.storyIndex];
    if (!sp || !sp.sentence_quiz || !state.sqState) return;
    const sq = sp.sentence_quiz;
    const sqSt = state.sqState;
    if (sqSt.pickedIds.length < sq.tokens.length) return;

    const pickedItems = sqSt.pickedIds.map((id) => sqSt.pool.find((p) => p.id === id));
    const exactMatch = pickedItems.every((item, idx) => item && item.mr === sq.tokens[idx].mr);

    if (exactMatch) {
      sqSt.status = "good";
      sqSt.slotHints = sq.tokens.map(() => "ok");
      const lessonId = state.activeLessonMeta.id;
      if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordPageDone === "function") {
        window.MayaLeoJourney.recordPageDone(lessonId, sp.id);
      } else {
        state.progress.completedPages[lessonId] = state.progress.completedPages[lessonId] || {};
        state.progress.completedPages[lessonId][sp.id] = true;
        saveProgress();
      }
      if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
        window.MayaLeoJourney.recordEffort(`q2:${lessonId}:${sp.id}`);
      }
      renderSentenceQuiz(sp);
      if (state.voiceOn) {
        playQuizMarathiWithGate("ui_shabbas", "शाब्बास!", null);
      }
      const fbEl = document.getElementById("sentence-feedback");
      if (fbEl && fbEl.scrollIntoView) {
        setTimeout(() => fbEl.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
      }
      return;
    }

    const hasDistractor = pickedItems.some((item) => !item || !item.isTarget);
    sqSt.slotHints = pickedItems.map((item, idx) => (item && item.mr === sq.tokens[idx].mr ? "ok" : "swap"));
    sqSt.status = hasDistractor ? "duck" : "order";
    renderSentenceQuiz(sp);
  }

  function giveSentenceHint() {
    const sp = state.bookData && state.bookData.spreads[state.storyIndex];
    if (!sp || !sp.sentence_quiz) return;
    const sq = sp.sentence_quiz;
    const sqSt = ensureSentenceQuizState(sp, false);
    if (!sqSt) return;

    // Keep any leading prefix that is already exact; fill the very next right word!
    let matchLen = 0;
    while (matchLen < sqSt.pickedIds.length && matchLen < sq.tokens.length) {
      const item = sqSt.pool.find((p) => p.id === sqSt.pickedIds[matchLen]);
      if (item && item.mr === sq.tokens[matchLen].mr) matchLen += 1;
      else break;
    }
    if (matchLen >= sq.tokens.length) {
      checkSentenceQuiz();
      return;
    }
    const nextExpectedMr = sq.tokens[matchLen].mr;
    const nextItem = sqSt.pool.find((p) => p.isTarget && p.mr === nextExpectedMr);
    if (!nextItem) return;

    const newPicked = sqSt.pickedIds.slice(0, matchLen);
    newPicked.push(nextItem.id);
    sqSt.pickedIds = newPicked;
    sqSt.status = null;
    sqSt.slotHints = newPicked.map(() => "ok");
    if (nextItem.audio_slug && state.voiceOn) {
      playQuizMarathiWithGate(nextItem.audio_slug, nextItem.mr, null);
    }
    renderSentenceQuiz(sp);
  }

  function clearSentenceQuiz() {
    const sp = state.bookData && state.bookData.spreads[state.storyIndex];
    if (!sp || !sp.sentence_quiz) return;
    ensureSentenceQuizState(sp, true);
    renderSentenceQuiz(sp);
  }

  // ---------- View 2B: Marathi Script Lessons (1. Letters, 2. Sound Mixer, 3. Build Words) ----------
  function openScriptLesson(scriptId, origin, step) {
    state.activeScriptId = scriptId || "script-01";
    state.scriptOrigin = origin || "home";
    state.scriptStep = step || "letters";
    state.scriptLetterIndex = 0;
    state.scriptBuildIndex = 0;
    state.scriptBuildState = null;
    const sl = getActiveScriptLesson();
    if (sl && sl.mixer && sl.mixer.consonants && sl.mixer.consonants.length) {
      state.mixerConsonant = sl.mixer.consonants[0].base;
      state.mixerMatra = sl.mixer.matras[sl.mixer.matras.length - 1].id;
    }
    setView("script");
    renderScriptView(true);
  }

  function openScriptQuizStandalone(scriptId) {
    state.activeScriptId = scriptId || "script-01";
    state.scriptOrigin = "home";
    state.quizLevel = "3";
    state.scriptQuizIndex = 0;
    state.scriptQuizPicked = null;
    setView("story");
    renderStoryPage(true);
  }

  function renderScriptLessonPills(containerId, onSelect) {
    const wrap = document.getElementById(containerId);
    if (!wrap) return;
    const avail = getAvailableScriptLessons();
    wrap.innerHTML = "";
    if (avail.length <= 1) return;
    avail.forEach((sl) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `script-lpill${sl.id === state.activeScriptId ? " active" : ""}`;
      btn.textContent = `L${sl.lesson_number}`;
      btn.title = sl.title_en;
      btn.addEventListener("click", () => {
        if (sl.id === state.activeScriptId) return;
        onSelect(sl.id);
      });
      wrap.appendChild(btn);
    });
  }

  function renderScriptView(autoSpeak) {
    const sl = getActiveScriptLesson();
    if (!sl) return;

    const titleEl = document.getElementById("script-lesson-title");
    if (titleEl) titleEl.textContent = sl.title_mr;

    const pillsEl = document.getElementById("script-lesson-pills");
    const isBookScoped = state.scriptOrigin === "book";
    if (pillsEl) pillsEl.classList.toggle("hidden", isBookScoped);
    if (!isBookScoped) {
      renderScriptLessonPills("script-lesson-pills", (newId) => {
        state.activeScriptId = newId;
        state.scriptLetterIndex = 0;
        state.scriptBuildIndex = 0;
        state.scriptBuildState = null;
        const nextSl = getActiveScriptLesson();
        if (nextSl && nextSl.mixer && nextSl.mixer.consonants.length) {
          state.mixerConsonant = nextSl.mixer.consonants[0].base;
          state.mixerMatra = nextSl.mixer.matras[nextSl.mixer.matras.length - 1].id;
        }
        syncModeBar("script");
        renderScriptView(true);
      });
    }

    document.querySelectorAll(".script-step-btn").forEach((btn) => {
      const active = btn.dataset.scriptStep === state.scriptStep;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    ["letters", "mixer", "build"].forEach((s) => {
      const pane = document.getElementById(`script-pane-${s}`);
      if (pane) pane.classList.toggle("hidden", s !== state.scriptStep);
    });

    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordScriptStep === "function") {
      window.MayaLeoJourney.recordScriptStep(sl.id, state.scriptStep);
    }

    if (state.scriptStep === "letters") {
      renderScriptLetters(sl, autoSpeak);
    } else if (state.scriptStep === "mixer") {
      renderScriptMixer(sl, autoSpeak);
    } else {
      renderScriptBuild(sl, autoSpeak);
    }
  }

  function renderScriptLetters(sl, autoSpeak) {
    const letters = sl.letters || [];
    if (!letters.length) return;
    if (state.scriptLetterIndex >= letters.length) state.scriptLetterIndex = 0;
    const item = letters[state.scriptLetterIndex];

    const cnt = document.getElementById("script-step-counter");
    if (cnt) cnt.textContent = `${state.scriptLetterIndex + 1} / ${letters.length}`;

    const kindEl = document.getElementById("script-letter-kind");
    if (kindEl) {
      kindEl.textContent =
        item.kind === "vowel"
          ? "Vowel · स्वर"
          : item.kind === "matra"
            ? "Vowel Mark · स्वरचिन्ह"
            : "Consonant · व्यंजन";
      kindEl.className = `word-badge ${item.kind === "vowel" || item.kind === "matra" ? "badge-comedy" : "badge-routine"}`;
    }
    document.getElementById("script-letter-char").textContent = item.char;

    const picWrap = document.getElementById("script-letter-pic-wrap");
    const imgEl = document.getElementById("script-letter-img");
    if (item.image) {
      picWrap.classList.remove("hidden");
      imgEl.src = resolveScriptAsset(item.image);
      imgEl.alt = item.sample_word_en || item.char;
      document.getElementById("script-letter-sample-mr").textContent = item.sample_word_mr || "";
      const sEn = document.getElementById("script-letter-sample-en");
      sEn.textContent = item.sample_word_en || "";
      sEn.classList.toggle("hidden", !state.showEnglish);
    } else {
      picWrap.classList.add("hidden");
    }

    const phEl = document.getElementById("script-letter-ph");
    const hintEl = document.getElementById("script-letter-hint");
    const sepEl = document.getElementById("script-letter-sep");
    phEl.textContent = item.phonetic;
    hintEl.textContent = item.hint_en;
    phEl.classList.toggle("hidden", !state.showPhonetic);
    hintEl.classList.toggle("hidden", !state.showEnglish);
    sepEl.classList.toggle("hidden", !(state.showPhonetic && state.showEnglish));

    document.getElementById("btn-script-let-prev").disabled = state.scriptLetterIndex === 0;
    const isLast = state.scriptLetterIndex === letters.length - 1;
    document.getElementById("btn-script-let-next").textContent = isLast ? "Sound Mixer →" : "Next →";

    if (isCalmPaceOn()) {
      triggerCalmCardEnter("script-pane-letters");
    }

    if (autoSpeak) {
      if (state.voiceOn) {
        playScriptWithGate(item.audio_slug, item.char, document.getElementById("btn-script-letter-speak"), ["btn-script-let-next", "btn-script-let-prev"]);
      } else if (isCalmPaceOn()) {
        armCalmGate({
          kind: "soft",
          buttonIds: ["btn-script-let-next", "btn-script-let-prev"],
          replayFn: () => playScriptWithGate(item.audio_slug, item.char, document.getElementById("btn-script-letter-speak"), ["btn-script-let-next", "btn-script-let-prev"]),
        });
      }
    }
  }

  function renderScriptMixer(sl, autoSpeak) {
    const mx = sl.mixer;
    if (!mx) return;
    const cnt = document.getElementById("script-step-counter");
    if (cnt) cnt.textContent = sl.new_matra ? sl.new_matra.name_mr : "Barakhadi";

    if (!mx.consonants.some((c) => c.base === state.mixerConsonant)) {
      state.mixerConsonant = mx.consonants[0].base;
    }
    if (!mx.matras.some((m) => m.id === state.mixerMatra)) {
      state.mixerMatra = mx.matras[mx.matras.length - 1].id;
    }

    const activeMatraObj = mx.matras.find((m) => m.id === state.mixerMatra) || mx.matras[0];
    const formKey = `${state.mixerConsonant}+${state.mixerMatra}`;
    const form = (mx.forms && mx.forms[formKey]) || { text: state.mixerConsonant, phonetic: "", audio_slug: "" };

    document.getElementById("mixer-eq-base").textContent = state.mixerConsonant;
    document.getElementById("mixer-eq-sign").textContent = activeMatraObj.sign || "अ";
    document.getElementById("mixer-eq-out").textContent = form.text;
    const eqPh = document.getElementById("mixer-eq-ph");
    eqPh.textContent = form.phonetic;
    eqPh.classList.toggle("hidden", !state.showPhonetic);

    const consWrap = document.getElementById("mixer-consonants");
    consWrap.innerHTML = "";
    mx.consonants.forEach((c) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mixer-tile${c.base === state.mixerConsonant ? " active" : ""}`;
      btn.textContent = c.base;
      btn.addEventListener("click", () => {
        if (isCalmPaceOn() && isAudioPlaying() && c.base !== state.mixerConsonant) {
          if (handleCalmGateTap(btn)) return;
        }
        state.mixerConsonant = c.base;
        renderScriptMixer(sl, true);
      });
      consWrap.appendChild(btn);
    });

    const matraWrap = document.getElementById("mixer-matras");
    matraWrap.innerHTML = "";
    mx.matras.forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `mixer-tile matra-tile${m.id === state.mixerMatra ? " active" : ""}`;
      btn.textContent = `${m.label}${m.desc ? " · " + m.desc : ""}`;
      btn.addEventListener("click", () => {
        if (isCalmPaceOn() && isAudioPlaying() && m.id !== state.mixerMatra) {
          if (handleCalmGateTap(btn)) return;
        }
        state.mixerMatra = m.id;
        renderScriptMixer(sl, true);
      });
      matraWrap.appendChild(btn);
    });

    if (autoSpeak && form.audio_slug) {
      playScriptWithGate(form.audio_slug, form.text, document.getElementById("btn-mixer-result"), ["btn-mixer-next", "btn-mixer-back"]);
    }
  }

  function ensureScriptBuildState(sl, w, forceReset) {
    const key = `${sl.id}::${w.mr}`;
    if (!forceReset && state.scriptBuildState && state.scriptBuildState.key === key) {
      return state.scriptBuildState;
    }
    const pool = [];
    w.parts.forEach((p, idx) => pool.push({ ...p, id: `sp_${idx}`, isTarget: true }));
    (w.distractors || []).forEach((d, idx) => pool.push({ ...d, id: `sd_${idx}`, isTarget: false }));
    const seed = key.split("").reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
    let shuffled = shuffleDeterministic(pool, seed);
    if (shuffled.slice(0, w.parts.length).every((it, i) => it.mr === w.parts[i].mr) && shuffled.length > 1) {
      shuffled.push(shuffled.shift());
    }
    state.scriptBuildState = { key, pool: shuffled, pickedIds: [], solved: false };
    return state.scriptBuildState;
  }

  function renderScriptBuild(sl, autoSpeak) {
    const words = sl.words || [];
    if (!words.length) return;
    if (state.scriptBuildIndex >= words.length) state.scriptBuildIndex = 0;
    const w = words[state.scriptBuildIndex];
    const bSt = ensureScriptBuildState(sl, w, false);

    const cnt = document.getElementById("script-step-counter");
    if (cnt) cnt.textContent = `${state.scriptBuildIndex + 1} / ${words.length}`;

    const imgEl = document.getElementById("build-word-img");
    if (w.image) {
      imgEl.src = resolveScriptAsset(w.image);
      imgEl.alt = w.en;
      imgEl.classList.remove("hidden");
    } else {
      imgEl.classList.add("hidden");
    }
    document.getElementById("build-word-en").textContent = w.en;
    const phEl = document.getElementById("build-word-ph");
    phEl.textContent = w.phonetic;
    phEl.classList.toggle("hidden", !state.showPhonetic);

    const slotsEl = document.getElementById("build-slots");
    slotsEl.innerHTML = "";
    slotsEl.classList.toggle("strip-solved", bSt.solved);
    for (let i = 0; i < w.parts.length; i += 1) {
      const pid = bSt.pickedIds[i];
      const item = pid ? bSt.pool.find((p) => p.id === pid) : null;
      const slot = document.createElement("button");
      slot.type = "button";
      slot.className = "sentence-slot";
      if (item) {
        slot.classList.add("filled");
        if (bSt.solved) slot.classList.add("slot-ok");
        else if (bSt.pickedIds.length === w.parts.length) {
          slot.classList.add(item.mr === w.parts[i].mr ? "slot-ok" : "slot-swap");
        }
        slot.innerHTML = `<span class="slot-mr">${escapeHtml(item.mr)}</span>`;
        slot.addEventListener("click", () => {
          bSt.pickedIds.splice(i, 1);
          bSt.solved = false;
          renderScriptBuild(sl, false);
        });
      } else {
        slot.disabled = true;
        slot.textContent = `${i + 1}`;
      }
      slotsEl.appendChild(slot);
    }

    const trayEl = document.getElementById("build-tray");
    trayEl.innerHTML = "";
    bSt.pool.forEach((item) => {
      const used = bSt.pickedIds.includes(item.id);
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = `word-tile${used ? " is-used" : ""}`;
      tile.disabled = used || bSt.pickedIds.length >= w.parts.length;
      tile.innerHTML = `
        <span class="tile-mr">${escapeHtml(item.mr)}</span>
        ${state.showPhonetic ? `<span class="tile-meta"><span class="tile-ph">${escapeHtml(item.phonetic)}</span></span>` : ""}
      `;
      tile.addEventListener("click", () => {
        if (used || bSt.pickedIds.length >= w.parts.length) return;
        bSt.pickedIds.push(item.id);
        const picked = bSt.pickedIds.map((id) => bSt.pool.find((p) => p.id === id));
        const isFull = picked.length === w.parts.length;
        const exact = isFull && picked.every((it, idx) => it && it.mr === w.parts[idx].mr);
        bSt.solved = exact;
        if (exact && window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
          window.MayaLeoJourney.recordEffort(`sb:${sl.id}:${w.mr}`);
        }
        renderScriptBuild(sl, false);
        if (exact) {
          playScriptWithGate(w.audio_slug, w.mr, document.getElementById("btn-build-hear"), ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]);
        } else if (item.audio_slug) {
          playScriptWithGate(item.audio_slug, item.mr, null, ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]);
        }
      });
      trayEl.appendChild(tile);
    });

    const fbEl = document.getElementById("build-feedback");
    if (bSt.solved) {
      fbEl.className = "sentence-feedback state-good";
      fbEl.innerHTML = `
        <div class="sq-fb-head">
          <span class="sq-fb-tag">&#10003; शाब्बास! You read ${escapeHtml(w.mr)}!</span>
        </div>
        <p class="sq-fb-mr">${escapeHtml(w.mr)} &middot; ${escapeHtml(w.en)}</p>
      `;
    } else if (bSt.pickedIds.length === w.parts.length) {
      fbEl.className = "sentence-feedback state-order";
      fbEl.innerHTML = `
        <p class="sq-fb-msg">Almost! Tap any highlighted tile above to swap it and listen to the word again.</p>
      `;
    } else {
      fbEl.className = "sentence-feedback hidden";
      fbEl.innerHTML = "";
    }

    document.getElementById("btn-build-prev").disabled = state.scriptBuildIndex === 0;
    const isLast = state.scriptBuildIndex === words.length - 1;
    document.getElementById("btn-build-next").textContent = isLast ? "Finish Script →" : "Next →";

    if (autoSpeak) {
      triggerCalmCardEnter("script-pane-build");
      if (state.voiceOn) {
        playScriptWithGate(w.audio_slug, w.mr, document.getElementById("btn-build-hear"), ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]);
      } else if (isCalmPaceOn()) {
        armCalmGate({
          kind: "soft",
          buttonIds: ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"],
          replayFn: () => playScriptWithGate(w.audio_slug, w.mr, document.getElementById("btn-build-hear"), ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]),
        });
      }
    }
  }

  function renderScriptQuiz(autoSpeak) {
    const sl = getActiveScriptLesson();
    if (!sl || !sl.quiz || !sl.quiz.length) return;
    if (state.scriptQuizIndex >= sl.quiz.length) state.scriptQuizIndex = 0;
    const q = sl.quiz[state.scriptQuizIndex];

    const pageNumEl = document.getElementById("story-page-num");
    if (pageNumEl) pageNumEl.textContent = `${state.scriptQuizIndex + 1} / ${sl.quiz.length}`;

    const isBookScoped = state.scriptOrigin === "book";
    const topBar = document.getElementById("scrq-top-bar");
    if (topBar) topBar.classList.toggle("hidden", isBookScoped);

    const badge = document.getElementById("scrq-lesson-badge");
    if (badge) badge.textContent = `Lesson ${sl.lesson_number} · ${sl.title_en}`;

    const scrqPills = document.getElementById("scrq-lesson-pills");
    if (scrqPills) scrqPills.classList.toggle("hidden", isBookScoped);
    if (!isBookScoped) {
      renderScriptLessonPills("scrq-lesson-pills", (newId) => {
        state.activeScriptId = newId;
        state.scriptQuizIndex = 0;
        state.scriptQuizPicked = null;
        syncModeBar("story");
        renderScriptQuiz(true);
      });
    }

    const imgEl = document.getElementById("scrq-img");
    if (q.image) {
      imgEl.src = resolveScriptAsset(q.image);
      imgEl.alt = q.prompt_en;
      imgEl.classList.remove("hidden");
    } else {
      imgEl.classList.add("hidden");
    }

    document.getElementById("scrq-prompt-en").textContent = q.prompt_en;

    const optsWrap = document.getElementById("scrq-options");
    optsWrap.innerHTML = "";
    q.options.forEach((opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "scrq-card";
      const isPicked = state.scriptQuizPicked === opt.mr;
      const isRight = opt.mr === q.target_mr;
      if (isPicked) btn.classList.add(isRight ? "is-right" : "is-other");
      const showSub = isPicked && (state.showPhonetic || state.showEnglish);
      btn.innerHTML = `
        <span class="scrq-mr">${escapeHtml(opt.mr)}</span>
        ${showSub ? `<span class="scrq-sub">${escapeHtml(opt.en)}</span>` : ""}
      `;
      btn.addEventListener("click", () => {
        state.scriptQuizPicked = opt.mr;
        if (opt.mr === q.target_mr && window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
          window.MayaLeoJourney.recordEffort(`q3:${sl.id}:${state.scriptQuizIndex}`);
        }
        renderScriptQuiz(false);
        playQuizScriptWithGate(opt.audio_slug, opt.mr, null);
      });
      optsWrap.appendChild(btn);
    });

    const fbEl = document.getElementById("scrq-feedback");
    if (!state.scriptQuizPicked) {
      fbEl.className = "sentence-feedback hidden";
      fbEl.innerHTML = "";
    } else if (state.scriptQuizPicked === q.target_mr) {
      fbEl.className = "sentence-feedback state-good";
      fbEl.innerHTML = `
        <div class="sq-fb-head">
          <span class="sq-fb-tag">&#10003; शाब्बास!</span>
          <span class="sq-fb-mr">${escapeHtml(q.target_mr)}${state.showPhonetic ? ` &middot; ${escapeHtml(q.target_phonetic)}` : ""}</span>
        </div>
      `;
    } else {
      const pickedOpt = q.options.find((o) => o.mr === state.scriptQuizPicked);
      fbEl.className = "sentence-feedback state-order";
      fbEl.innerHTML = `<p class="sq-fb-msg">That says <strong>${escapeHtml(pickedOpt ? pickedOpt.mr : "")}</strong> (${escapeHtml(pickedOpt ? pickedOpt.en : "")}) &mdash; try another!</p>`;
    }

    document.getElementById("btn-story-prev").disabled = state.scriptQuizIndex === 0;
    const isLast = state.scriptQuizIndex === sl.quiz.length - 1;
    document.getElementById("btn-story-next").textContent = isLast ? "Finish Quiz →" : "Next →";

    const dotsWrap = document.getElementById("story-dots");
    dotsWrap.innerHTML = "";
    sl.quiz.forEach((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "story-dot";
      dot.setAttribute("aria-label", `Question ${idx + 1}`);
      if (idx < state.scriptQuizIndex) dot.classList.add("done");
      if (idx === state.scriptQuizIndex) dot.classList.add("current");
      dot.addEventListener("click", () => {
        if (idx === state.scriptQuizIndex) return;
        if (handleCalmGateTap(dot)) return;
        stopAudio();
        state.scriptQuizIndex = idx;
        state.scriptQuizPicked = null;
        renderScriptQuiz(true);
      });
      dotsWrap.appendChild(dot);
    });

    if (autoSpeak) {
      if (state.voiceOn && q.target_audio_slug) {
        playQuizScriptWithGate(q.target_audio_slug, q.target_mr, document.getElementById("btn-scrq-speak"), { forceRestart: true });
      } else if (isCalmPaceOn()) {
        armCalmGate({
          kind: "soft",
          buttonIds: ["btn-story-next", "btn-story-prev"],
          dotsContainerId: "story-dots",
          replayFn: buildDefaultReplayForCurrentView(),
        });
      }
    }
  }

  function renderStoryPage(autoSpeak) {
    syncQuizLevelButtons();

    const isStandaloneScriptQuiz = state.scriptOrigin === "home" && state.quizLevel === "3";
    // Show/hide Words & Sentence tabs when viewing standalone Script Quiz from Home
    document.querySelectorAll(".quiz-level-btn").forEach((btn) => {
      const lvl = btn.dataset.quizLevel;
      btn.classList.toggle("hidden", isStandaloneScriptQuiz && lvl !== "3");
    });

    const hasScriptQuiz = Boolean(getActiveScriptLesson());
    const spreads = (state.bookData && state.bookData.spreads) || [];
    const sp = spreads[state.storyIndex] || null;
    const hasLevel2 = Boolean(sp && sp.sentence_quiz);

    let activeQuizLevel = "1";
    if (state.quizLevel === "3" && hasScriptQuiz) activeQuizLevel = "3";
    else if (state.quizLevel === "2" && hasLevel2) activeQuizLevel = "2";
    else if (!sp && hasScriptQuiz) activeQuizLevel = "3";

    const storyFrame = document.getElementById("story-frame");
    const body1 = document.getElementById("quiz-level1-body");
    const body2 = document.getElementById("quiz-level2-body");
    const body3 = document.getElementById("quiz-level3-body");
    if (storyFrame) storyFrame.classList.toggle("hidden", activeQuizLevel === "3");
    if (body1) body1.classList.toggle("hidden", activeQuizLevel !== "1");
    if (body2) body2.classList.toggle("hidden", activeQuizLevel !== "2");
    if (body3) body3.classList.toggle("hidden", activeQuizLevel !== "3");

    if (activeQuizLevel === "3") {
      renderScriptQuiz(autoSpeak);
      return;
    }
    if (!sp) return;

    const qz = sp.interactive_quiz;
    const roomTitleEl = document.getElementById("story-room-title");
    if (roomTitleEl) roomTitleEl.textContent = ROOM_LABELS[sp.setting] || sp.setting;
    const pageNumEl = document.getElementById("story-page-num");
    if (pageNumEl) pageNumEl.textContent = `${sp.page_number} / ${spreads.length}`;

    const storyImg = document.getElementById("story-img");
    storyImg.src = resolveAsset(sp.image);
    storyImg.alt = sp.visual_summary;

    if (activeQuizLevel === "2") {
      renderSentenceQuiz(sp);
    } else {
      const qEn = document.getElementById("question-en");
      const qMr = document.getElementById("question-mr");
      qEn.textContent = qz.question_en;
      qMr.textContent = qz.question_mr;
      qEn.classList.toggle("hidden", !state.showEnglish);

      // Deterministic balanced ordering so Routine isn't always on the left
      const swapOrder = sp.page_number % 2 === 0;
      const routineChoice = qz.routine_choice || sp.routine_word;
      const comedyChoice = qz.comedy_choice || sp.comedy_word;
      const choices = swapOrder
        ? [
            { type: "comedy", word: comedyChoice },
            { type: "routine", word: routineChoice },
          ]
        : [
            { type: "routine", word: routineChoice },
            { type: "comedy", word: comedyChoice },
          ];

      const grid = document.getElementById("choices-grid");
      grid.innerHTML = "";
      choices.forEach((choice) => {
        const card = document.createElement("div");
        card.className = "choice-card";
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");
        card.dataset.choiceType = choice.type;

        if (state.storyPickedType === choice.type) {
          card.classList.add(choice.type === "routine" ? "picked-routine" : "picked-comedy");
        }

        const subParts = [];
        if (state.showPhonetic) subParts.push(`<span class="choice-ph">${choice.word.phonetic}</span>`);
        const statusHtml =
          state.storyPickedType === choice.type
            ? choice.type === "routine"
              ? '<span class="choice-status-pill status-routine">&#10003; शाब्बास!</span>'
              : '<span class="choice-status-pill status-comedy">&#129414; Silly Duck</span>'
            : "";
        if (state.storyPickedType && state.storyPickedType !== choice.type) {
          card.classList.add("not-picked");
        }
        card.innerHTML = `
          <div class="choice-main">
            <div class="choice-mr">${choice.word.mr}</div>
            <div class="choice-sub">${subParts.join("")}</div>
            <div class="choice-status-slot">${statusHtml}</div>
          </div>
          <button class="choice-sound-btn" type="button" aria-label="Preview word ${choice.word.mr}" title="Hear word">
            &#128266;
          </button>
        `;

        const soundBtn = card.querySelector(".choice-sound-btn");
        soundBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          playQuizMarathiWithGate(choice.word.audio_slug, choice.word.mr, soundBtn);
        });

        const handlePick = () => selectStoryChoice(choice.type);
        card.addEventListener("click", handlePick);
        card.addEventListener("keydown", (ev) => {
          if (ev.key === "Enter" || ev.key === " ") {
            ev.preventDefault();
            handlePick();
          }
        });

        grid.appendChild(card);
      });

      renderOutcomeBox();
    }

    document.getElementById("btn-story-prev").disabled = state.storyIndex === 0;
    document.getElementById("btn-story-next").textContent =
      state.storyIndex === spreads.length - 1 ? "Finish →" : "Next →";

    // Clickable calm progress dots
    const dotsWrap = document.getElementById("story-dots");
    dotsWrap.innerHTML = "";
    const doneMap = state.progress.completedPages[state.activeLessonMeta.id] || {};
    spreads.forEach((item, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = "story-dot";
      dot.setAttribute("aria-label", `Go to page ${idx + 1}`);
      if (doneMap[item.id]) dot.classList.add("done");
      if (idx === state.storyIndex) dot.classList.add("current");
      dot.addEventListener("click", () => {
        if (idx === state.storyIndex) return;
        if (handleCalmGateTap(dot)) return;
        stopAudio();
        state.storyIndex = idx;
        state.storyPickedType = null;
        state.sqState = null;
        renderStoryPage(true);
      });
      dotsWrap.appendChild(dot);
    });

    if (autoSpeak) {
      if (activeQuizLevel === "1" && state.voiceOn && qz && qz.question_audio_slug) {
        playQuizMarathiWithGate(
          qz.question_audio_slug,
          qz.question_mr,
          document.getElementById("btn-question-speak"),
          { forceRestart: true }
        );
      } else if (isCalmPaceOn()) {
        armCalmGate({
          kind: "soft",
          buttonIds: ["btn-story-next", "btn-story-prev"],
          dotsContainerId: "story-dots",
          replayFn: buildDefaultReplayForCurrentView(),
        });
      }
    }
  }

  // ---------- Soft Watercolor Spotlight & Dialogue Speech Bubbles ----------
  function renderVisualOverlays(prefix, sp, beatOrKey) {
    const spotEl = document.getElementById(`${prefix}-spotlight`);
    const bubbleEl = document.getElementById(`${prefix}-bubbles`);
    if (!spotEl || !bubbleEl || !sp) return;

    if (prefix === "readaloud" && !isHighlightsOn()) {
      spotEl.classList.remove("active");
      spotEl.innerHTML = "";
      bubbleEl.innerHTML = "";
      return;
    }

    const isObj = beatOrKey && typeof beatOrKey === "object";
    const beatType = isObj ? beatOrKey.type : beatOrKey;
    const regions = sp.image_regions || {};
    const region = isObj
      ? beatOrKey.region || null
      : beatType && regions[beatType]
        ? regions[beatType]
        : null;

    if (region) {
      const maskId = `spot-mask-${prefix}`;
      const blurId = `spot-blur-${prefix}`;
      const strokeColor = beatType === "comedy" ? "#B84442" : "#3B6E52";
      spotEl.innerHTML = `
        <svg class="spotlight-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <filter id="${blurId}" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.5" />
            </filter>
            <mask id="${maskId}">
              <rect x="0" y="0" width="100" height="100" fill="white" />
              <ellipse cx="${region.cx}" cy="${region.cy}" rx="${region.rx}" ry="${region.ry}" fill="black" filter="url(#${blurId})" />
            </mask>
          </defs>
          <rect x="0" y="0" width="100" height="100" fill="rgba(42, 33, 25, 0.11)" mask="url(#${maskId})" />
          <ellipse cx="${region.cx}" cy="${region.cy}" rx="${region.rx}" ry="${region.ry}"
            fill="none" stroke="rgba(255, 251, 240, 0.88)" stroke-width="1.35" />
          <ellipse cx="${region.cx}" cy="${region.cy}" rx="${region.rx}" ry="${region.ry}"
            fill="none" stroke="${strokeColor}" stroke-width="0.78" stroke-dasharray="2.2 1.3" opacity="0.92" />
        </svg>
      `;
      spotEl.classList.add("active");
    } else {
      spotEl.classList.remove("active");
      spotEl.innerHTML = "";
    }

    bubbleEl.innerHTML = "";
    if (isObj) {
      if (beatOrKey.bubble) {
        const b = beatOrKey.bubble;
        const div = document.createElement("div");
        div.className = `speech-bubble bubble-${beatType} visible`;
        div.style.left = `${b.x}%`;
        div.style.top = `${b.y}%`;
        div.innerHTML = `
          <span class="bubble-mr">&ldquo;${escapeHtml(b.mr)}&rdquo;</span>
          ${state.showEnglish ? `<span class="bubble-en">${escapeHtml(b.en)}</span>` : ""}
        `;
        bubbleEl.appendChild(div);
      }
    } else {
      const bubbles = sp.speech_bubbles || [];
      bubbles.forEach((b) => {
        const show = beatType === "all" || (beatType && b.beat === beatType);
        const div = document.createElement("div");
        div.className = `speech-bubble bubble-${b.beat}${show ? " visible" : ""}`;
        div.style.left = `${b.x}%`;
        div.style.top = `${b.y}%`;
        div.innerHTML = `
          <span class="bubble-mr">&ldquo;${escapeHtml(b.mr)}&rdquo;</span>
          ${state.showEnglish ? `<span class="bubble-en">${escapeHtml(b.en)}</span>` : ""}
        `;
        bubbleEl.appendChild(div);
      });
    }
  }

  function selectStoryChoice(choiceType) {
    const sp = state.bookData.spreads[state.storyIndex];
    const qz = sp.interactive_quiz;
    state.storyPickedType = choiceType;

    // Record page explored
    const lessonId = state.activeLessonMeta.id;
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordPageDone === "function") {
      window.MayaLeoJourney.recordPageDone(lessonId, sp.id);
    } else {
      state.progress.completedPages[lessonId] = state.progress.completedPages[lessonId] || {};
      state.progress.completedPages[lessonId][sp.id] = true;
      saveProgress();
    }
    if (choiceType === "routine" && window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
      window.MayaLeoJourney.recordEffort(`q1:${lessonId}:${sp.id}`);
    }

    // Update highlight states + inline status badges cleanly without abrupt flashes
    document.querySelectorAll(".choice-card").forEach((el) => {
      el.classList.remove("picked-routine", "picked-comedy", "not-picked");
      const slot = el.querySelector(".choice-status-slot");
      if (el.dataset.choiceType === choiceType) {
        el.classList.add(choiceType === "routine" ? "picked-routine" : "picked-comedy");
        if (slot) {
          slot.innerHTML =
            choiceType === "routine"
              ? '<span class="choice-status-pill status-routine">&#10003; शाब्बास!</span>'
              : '<span class="choice-status-pill status-comedy">&#129414; Silly Duck</span>';
        }
      } else {
        el.classList.add("not-picked");
        if (slot) slot.innerHTML = "";
      }
    });

    const overlayType = choiceType === "routine" && qz.spotlight_type ? qz.spotlight_type : choiceType;
    renderVisualOverlays("story", sp, overlayType);
    renderOutcomeBox();

    const replayBtn = document.getElementById("btn-outcome-replay");
    if (choiceType === "routine") {
      playQuizMarathiWithGate(qz.correct_audio_slug, qz.correct_sentence_mr, replayBtn);
    } else {
      playQuizMarathiWithGate(qz.comedy_audio_slug, qz.comedy_sentence_mr, replayBtn);
    }
  }

  function renderOutcomeBox() {
    const box = document.getElementById("outcome-box");
    const sp = state.bookData.spreads[state.storyIndex];
    if (!state.storyPickedType) {
      box.classList.add("hidden");
      renderVisualOverlays("story", sp, null);
      return;
    }

    const qz = sp.interactive_quiz;
    const isRoutine = state.storyPickedType === "routine";
    const overlayType = isRoutine && qz.spotlight_type ? qz.spotlight_type : state.storyPickedType;
    renderVisualOverlays("story", sp, overlayType);

    box.classList.remove("hidden", "outcome-routine", "outcome-comedy");
    box.classList.add(isRoutine ? "outcome-routine" : "outcome-comedy");

    document.getElementById("outcome-mr").textContent = isRoutine
      ? qz.correct_sentence_mr
      : qz.comedy_sentence_mr;

    const enEl = document.getElementById("outcome-en");
    enEl.textContent = isRoutine ? qz.correct_sentence_en : qz.comedy_sentence_en;
    enEl.classList.toggle("hidden", !state.showEnglish);
  }

  // ---------- View 3B: Full Story Read-Aloud (3 Levels + Multi-Beat Spotlights + Speech Bubbles) ----------
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlightStoryWords(rawMr, routineWord, comedyWord) {
    let out = escapeHtml(rawMr);
    const wrapToken = (text, word, cls) => {
      const root = (word || "").replace(/[!?.]+$/g, "").trim();
      if (!root) return text;
      const candidates = [root];
      if (root.endsWith("णे") && root.length >= 4) {
        candidates.push(root.slice(0, -2));
      }
      if (root.endsWith("सा") && root.length >= 3) {
        candidates.push(`${root.slice(0, -2)}श`);
      }
      if (root.endsWith("रा") && root.length >= 3) {
        candidates.push(`${root.slice(0, -2)}ऱ्या`);
        candidates.push(`${root.slice(0, -2)}\u0931\u094d\u092f\u093e`);
      }
      if (root.length >= 3) {
        candidates.push(root.slice(0, -1));
      }
      const parts = text.split(/(<span\b[^>]*>.*?<\/span>)/g);
      for (const cand of candidates) {
        if (!cand) continue;
        const esc = cand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`([\\u0900-\\u097F]*${esc}[\\u0900-\\u097F]*)`);
        let replaced = false;
        const nextParts = parts.map((seg) => {
          if (replaced || seg.startsWith("<span")) return seg;
          if (re.test(seg)) {
            replaced = true;
            return seg.replace(re, `<span class="${cls}">$1</span>`);
          }
          return seg;
        });
        if (replaced) return nextParts.join("");
      }
      return text;
    };
    const rootLen = (w) => (w || "").replace(/[!?.]+$/g, "").trim().length;
    const pairs = [
      [routineWord, "hl-routine"],
      [comedyWord, "hl-comedy"],
    ].sort((a, b) => rootLen(b[0]) - rootLen(a[0]));
    for (const [w, cls] of pairs) {
      out = wrapToken(out, w, cls);
    }
    return out;
  }

  function getLevelStory(sp) {
    const fs = sp.full_story || {};
    if (fs.levels) {
      return fs.levels[state.storyLevel] || fs.levels["1"] || fs.levels["3"];
    }
    return fs;
  }

  function computeSpokenTimeline(storyMr) {
    const text = storyMr || "";
    const cum = [0];
    let total = 0;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      let w = 1.0;
      if (/["'“”]/.test(ch)) {
        w = 0;
      } else if (/[.।!?—]/.test(ch)) {
        w = 4.5;
      } else if (/[,;:]/.test(ch)) {
        w = 2.2;
      } else if (/\s/.test(ch)) {
        w = 0.6;
      } else if (/[\u0901-\u0903\u093C\u093E-\u094D\u0951-\u0954]/.test(ch)) {
        w = 0.35;
      }
      total += w;
      cum.push(total);
    }
    return { cum, totalWeight: Math.max(total, 1) };
  }

  function getResolvedBeats(sp) {
    const lvl = getLevelStory(sp);
    const storyMr = (lvl && lvl.story_mr) || "";
    if (!Array.isArray(sp.story_beats)) {
      const splitAt = typeof sp.full_story.comedy_split === "number" ? sp.full_story.comedy_split : 0.5;
      const regions = sp.image_regions || {};
      return [
        { id: "routine", type: "routine", region: regions.routine, startFrac: 0, endFrac: splitAt, startIdx: -1, endIdx: -1 },
        { id: "comedy", type: "comedy", region: regions.comedy, startFrac: splitAt, endFrac: 1.0, startIdx: -1, endIdx: -1 },
      ];
    }
    const rawBeats = sp.story_beats;
    if (!rawBeats.length) return [];

    const totalLen = Math.max(storyMr.length, 1);
    const timeline = computeSpokenTimeline(storyMr);
    const resolved = [];
    rawBeats.forEach((b) => {
      const m = b.match && b.match[state.storyLevel];
      if (!m) return;
      const idx = storyMr.indexOf(m);
      if (idx === -1) return;
      resolved.push({
        ...b,
        matchText: m,
        startIdx: idx,
        endIdx: idx + m.length,
        rawStartFrac: idx / totalLen,
      });
    });

    resolved.sort((a, b) => a.startIdx - b.startIdx);
    resolved.forEach((b, i) => {
      const wStart = timeline.cum[b.startIdx] / timeline.totalWeight;
      const wEnd = timeline.cum[b.endIdx] / timeline.totalWeight;
      if (b.scoped === "handoff") {
        b.startFrac = b.startIdx === 0 ? 0 : Math.max(0.015, wStart - 0.015);
        b.endFrac = Math.min(1.0, Math.max(wEnd + 0.08, b.startFrac + 0.16));
      } else if (b.scoped === true) {
        b.startFrac = Math.max(0, wStart - 0.03);
        b.endFrac = Math.min(1.0, Math.max(wEnd + 0.06, b.startFrac + 0.18));
      } else {
        b.startFrac = i === 0 ? 0 : Math.max(0.02, b.rawStartFrac - 0.018);
        b.endFrac = 1.0;
      }
    });
    resolved.forEach((b, i) => {
      if (i + 1 < resolved.length) {
        const nextStart = resolved[i + 1].startFrac;
        if (b.scoped === "handoff" && resolved[i + 1].startIdx - b.endIdx <= 18) {
          b.endFrac = Math.max(b.startFrac, nextStart);
        } else {
          b.endFrac = Math.max(b.startFrac, Math.min(b.endFrac, nextStart));
        }
      } else if (b.scoped === "handoff") {
        b.endFrac = 1.0;
      }
    });
    return resolved;
  }

  function buildReadaloudTextHtml(sp, beats) {
    const lvl = getLevelStory(sp);
    const storyMr = lvl.story_mr || "";
    const hasSpans = beats.length && beats[0].startIdx >= 0;
    if (!hasSpans) {
      return highlightStoryWords(storyMr, sp.routine_word.mr, sp.comedy_word.mr);
    }

    let cursor = 0;
    let html = "";
    beats.forEach((b) => {
      if (b.startIdx > cursor) {
        html += highlightStoryWords(storyMr.slice(cursor, b.startIdx), sp.routine_word.mr, sp.comedy_word.mr);
      }
      const chunk = storyMr.slice(b.startIdx, b.endIdx);
      const inner = highlightStoryWords(chunk, sp.routine_word.mr, sp.comedy_word.mr);
      html += `<span class="beat-phrase beat-${b.type}" data-beat-id="${escapeHtml(b.id)}" role="button" tabindex="0" title="${escapeHtml(b.label_en || "Spotlight this moment")}">${inner}</span>`;
      cursor = b.endIdx;
    });
    if (cursor < storyMr.length) {
      html += highlightStoryWords(storyMr.slice(cursor), sp.routine_word.mr, sp.comedy_word.mr);
    }
    return html;
  }

  function syncLevelButtons() {
    document.querySelectorAll(".level-btn").forEach((btn) => {
      const active = btn.dataset.level === state.storyLevel;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function syncAutoplayBtn() {
    const label = state.readaloudAuto
      ? '<span aria-hidden="true">&#10074;&#10074;</span> Pause'
      : '<span aria-hidden="true">&#9654;</span> Play';
    ["btn-readaloud-autoplay", "btn-ra-fs-autoplay"].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = label;
      el.classList.toggle("is-playing", state.readaloudAuto);
      el.setAttribute("aria-pressed", String(state.readaloudAuto));
    });
    const frame = document.getElementById("readaloud-frame");
    if (frame) frame.classList.toggle("is-playing", state.readaloudAuto);
    syncWakeLock();
  }

  function setReadaloudBeat(sp, beatOrKey) {
    state.readaloudBeat = beatOrKey;
    const isObj = beatOrKey && typeof beatOrKey === "object";
    const beatType = isObj ? beatOrKey.type : beatOrKey;
    const beatId = isObj ? beatOrKey.id : null;
    const showHl = isHighlightsOn();

    const rPill = document.getElementById("ra-pill-routine");
    const cPill = document.getElementById("ra-pill-comedy");
    if (rPill) rPill.classList.toggle("active-beat", showHl && beatType === "routine");
    if (cPill) cPill.classList.toggle("active-beat", showHl && beatType === "comedy");

    document.querySelectorAll("#readaloud-mr .beat-phrase").forEach((el) => {
      el.classList.toggle("active-phrase", Boolean(showHl && beatId && el.dataset.beatId === beatId));
    });

    renderVisualOverlays("readaloud", sp, beatOrKey);
  }

  function playCurrentReadaloudPage(advanceAfter) {
    const spreads = state.bookData.spreads;
    const sp = spreads[state.readaloudIndex];
    if (!sp || !sp.full_story) return;
    const lvl = getLevelStory(sp);
    const beats = getResolvedBeats(sp);
    const hasScoped = beats.some((b) => b.scoped);
    const hearBtn =
      state.readaloudFullscreen && !state.showStoryText
        ? document.getElementById("btn-ra-fs-listen")
        : document.getElementById("btn-readaloud-hear-page");
    let maxBeatIdx = 0;

    if (!beats.length) {
      setReadaloudBeat(sp, null);
    } else if (hasScoped) {
      setReadaloudBeat(sp, beats[0].startFrac <= 0.01 ? beats[0] : null);
    } else {
      setReadaloudBeat(sp, beats[0]);
    }

    const started = playMarathiAudio(
      lvl.story_audio_slug,
      lvl.story_mr,
      hearBtn,
      () => {
        if (state.view === "readaloud") {
          if (hasScoped || !beats.length) {
            setReadaloudBeat(sp, null);
          }
          if (advanceAfter && state.readaloudAuto) {
            clearReadaloudTimer();
            state.readaloudTimer = setTimeout(() => {
              if (state.view !== "readaloud" || !state.readaloudAuto) return;
              if (state.readaloudIndex < spreads.length - 1) {
                state.readaloudIndex += 1;
                state.readaloudBeat = null;
                renderReadaloudPage(true);
              } else {
                state.readaloudAuto = false;
                syncAutoplayBtn();
                finishActivityWithReveal({ mode: "readaloud" });
              }
            }, 1400);
          }
        }
      },
      (progress) => {
        if (state.view !== "readaloud" || !beats.length) return;
        if (hasScoped) {
          let activeBeat = null;
          for (let i = 0; i < beats.length; i += 1) {
            if (progress >= beats[i].startFrac && progress < beats[i].endFrac) {
              activeBeat = beats[i];
              break;
            }
          }
          if (activeBeat !== state.readaloudBeat) {
            setReadaloudBeat(sp, activeBeat);
          }
          return;
        }
        let targetIdx = 0;
        for (let i = 0; i < beats.length; i += 1) {
          if (progress >= beats[i].startFrac) targetIdx = i;
        }
        // Strictly monotonic forward progression so highlights never jump back to beat 0 at clip end
        if (targetIdx > maxBeatIdx) {
          maxBeatIdx = targetIdx;
          setReadaloudBeat(sp, beats[maxBeatIdx]);
        }
      }
    );
    if (started) {
      armCalmGate({
        kind: "story",
        buttonIds: ["btn-ra-next", "btn-ra-prev"],
        dotsContainerId: "readaloud-dots",
        replayFn: () => playCurrentReadaloudPage(state.readaloudAuto),
      });
    }
  }

  function renderReadaloudPage(autoSpeak) {
    const spreads = state.bookData.spreads;
    const sp = spreads[state.readaloudIndex];
    if (!sp || !sp.full_story) return;
    stopPractice("ra");
    stopAudio();

    const seq = (state.readaloudRenderSeq = (state.readaloudRenderSeq || 0) + 1);

    syncLevelButtons();
    syncHighlightsToggle();
    const lvl = getLevelStory(sp);
    const beats = getResolvedBeats(sp);
    const roomEl = document.getElementById("readaloud-room-title");
    if (roomEl) roomEl.textContent = ROOM_LABELS[sp.setting] || sp.setting;
    const raPageNum = document.getElementById("readaloud-page-num");
    if (raPageNum) raPageNum.textContent = `${sp.page_number} / ${spreads.length}`;

    const img = document.getElementById("readaloud-img");
    const nextSrc = resolveAsset(sp.image);
    const isNewImage = img.dataset.loadedSrc !== nextSrc;
    if (isNewImage) {
      // Clear previous spotlight immediately so the old image never displays the new page's first beat
      renderVisualOverlays("readaloud", sp, null);
      img.src = nextSrc;
    }
    img.alt = sp.visual_summary;

    // Quietly preload the upcoming spread so mobile page turns are instant
    if (state.readaloudIndex + 1 < spreads.length) {
      const pre = new Image();
      pre.src = resolveAsset(spreads[state.readaloudIndex + 1].image);
    }

    const rPill = document.getElementById("ra-pill-routine");
    const cPill = document.getElementById("ra-pill-comedy");
    if (rPill) rPill.textContent = `${sp.routine_word.mr}${state.showEnglish ? " · " + sp.routine_word.en : ""}`;
    if (cPill) cPill.textContent = `${sp.comedy_word.mr}${state.showEnglish ? " · " + sp.comedy_word.en : ""}`;

    const mrEl = document.getElementById("readaloud-mr");
    mrEl.innerHTML = buildReadaloudTextHtml(sp, beats);
    mrEl.querySelectorAll(".beat-phrase").forEach((el) => {
      const focusBeat = () => {
        if (!isHighlightsOn()) return;
        const found = beats.find((b) => b.id === el.dataset.beatId);
        if (found) {
          state.readaloudAuto = false;
          syncAutoplayBtn();
          stopAudio();
          const isSame =
            state.readaloudBeat &&
            typeof state.readaloudBeat === "object" &&
            state.readaloudBeat.id === found.id;
          setReadaloudBeat(sp, isSame ? null : found);
        }
      };
      el.addEventListener("click", focusBeat);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          focusBeat();
        }
      });
    });

    const phEl = document.getElementById("readaloud-phonetic");
    const enEl = document.getElementById("readaloud-en");
    phEl.textContent = lvl.story_phonetic;
    enEl.textContent = lvl.story_en;
    phEl.classList.toggle("hidden", !state.showPhonetic);
    enEl.classList.toggle("hidden", !state.showEnglish);

    const isFirstRa = state.readaloudIndex === 0;
    const isLastRa = state.readaloudIndex === spreads.length - 1;
    document.getElementById("btn-ra-prev").disabled = isFirstRa;
    document.getElementById("btn-ra-next").textContent = isLastRa ? "Finish →" : "Next →";

    const quickPage = document.getElementById("ra-quick-page");
    if (quickPage) quickPage.textContent = `${sp.page_number} / ${spreads.length}`;
    const fsPage = document.getElementById("ra-fs-page");
    if (fsPage) fsPage.textContent = `${sp.page_number} / ${spreads.length}`;

    const dotsWrap = document.getElementById("readaloud-dots");
    if (dotsWrap) {
      dotsWrap.innerHTML = "";
      spreads.forEach((_, idx) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "story-dot";
        dot.setAttribute("aria-label", `Go to page ${idx + 1}`);
        if (idx < state.readaloudIndex) dot.classList.add("done");
        if (idx === state.readaloudIndex) dot.classList.add("current");
        dot.addEventListener("click", () => {
          if (idx === state.readaloudIndex) return;
          if (handleCalmGateTap(dot)) return;
          stopAudio();
          state.readaloudIndex = idx;
          state.readaloudBeat = null;
          renderReadaloudPage(state.readaloudAuto);
          if (!state.readaloudAuto && isCalmPaceOn()) {
            armCalmGate({ kind: "soft", buttonIds: ["btn-ra-next", "btn-ra-prev"], dotsContainerId: "readaloud-dots", replayFn: () => playCurrentReadaloudPage(false) });
          }
        });
        dotsWrap.appendChild(dot);
      });
    }

    syncAutoplayBtn();
    syncStoryTextToggle();
    syncHighlightsToggle();

    if (!isNewImage || (img.complete && img.naturalWidth > 0)) {
      img.dataset.loadedSrc = nextSrc;
    } else {
      const markLoaded = () => {
        if (state.readaloudRenderSeq === seq) {
          img.dataset.loadedSrc = nextSrc;
        }
      };
      img.addEventListener("load", markLoaded, { once: true });
      img.addEventListener("error", markLoaded, { once: true });
    }

    if (autoSpeak && state.readaloudAuto) {
      state.onAudioPlayBlocked = () => {
        if (!state.readaloudAuto || state.readaloudRenderSeq !== seq || state.view !== "readaloud") return;
        state.readaloudAuto = false;
        stopAudio();
        syncAutoplayBtn();
        if (beats.length && isHighlightsOn()) {
          setReadaloudBeat(sp, beats[0]);
        } else {
          setReadaloudBeat(sp, null);
        }
      };
      playCurrentReadaloudPage(true);
      if (!state.activeAudio) state.onAudioPlayBlocked = null;
    } else {
      state.onAudioPlayBlocked = null;
      if (!beats.length || !isHighlightsOn()) {
        setReadaloudBeat(sp, null);
      } else {
        const initialBeat =
          state.readaloudBeat && typeof state.readaloudBeat === "object"
            ? beats.find((b) => b.id === state.readaloudBeat.id) || beats[0]
            : beats[0];
        setReadaloudBeat(sp, initialBeat);
      }
    }
  }

  // ---------- Unified Calm Speaking Practice (Record + Check + Phonetic Breakdown + Compare) ----------
  function devanagariToPhonetic(text) {
    const raw = (text || "").trim();
    if (!raw) return "";
    // If browser recognized English/Latin characters directly, return as-is
    if (!/[\u0900-\u097F]/.test(raw)) return raw;

    const VOWELS = {
      "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "oo", "ऊ": "oo",
      "ऋ": "ru", "ए": "ay", "ऐ": "ai", "ओ": "o", "औ": "au", "अं": "am", "ऑ": "aw", "ॲ": "ae",
    };
    const MATRAS = {
      "ा": "aa", "ि": "i", "ी": "ee", "ु": "oo", "ू": "oo", "ृ": "ru",
      "े": "ay", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "aw", "ॅ": "ae",
    };
    const CONS = {
      "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "ng",
      "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "ny",
      "ट": "ṭ", "ठ": "ṭh", "ड": "ḍ", "ढ": "ḍh", "ण": "ṇ",
      "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
      "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
      "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
      "ष": "sh", "स": "s", "ह": "h", "ळ": "ḷ",
    };

    const convertWord = (w) => {
      const syls = [];
      let i = 0;
      while (i < w.length) {
        const ch = w[i];
        if (VOWELS[ch]) {
          let v = VOWELS[ch];
          if (w[i + 1] === "ं" || w[i + 1] === "ँ") {
            v += "n";
            i += 1;
          }
          syls.push(v);
          i += 1;
          continue;
        }
        if (CONS[ch]) {
          // Handle conjuncts (consonant + halant + consonant)
          let onset = CONS[ch];
          let j = i;
          while (w[j + 1] === "्" && CONS[w[j + 2]]) {
            if (w[j] === "क" && w[j + 2] === "ष") onset = onset.slice(0, -1) + "ksh";
            else if (w[j] === "ज" && w[j + 2] === "ञ") onset = onset.slice(0, -1) + "dny";
            else onset += CONS[w[j + 2]];
            j += 2;
          }
          const next = w[j + 1];
          let coda = "";
          if (next === "्") {
            // Trailing halant
            syls.push(onset);
            i = j + 2;
            continue;
          }
          if (MATRAS[next]) {
            coda = MATRAS[next];
            j += 1;
          } else {
            // Marathi word-final schwa deletion when word has >1 syllable
            const isWordEnd = j + 1 >= w.length || !/[\u0900-\u097F]/.test(w[j + 1]);
            coda = isWordEnd && syls.length > 0 ? "" : "a";
          }
          if (w[j + 1] === "ं" || w[j + 1] === "ँ") {
            coda += "n";
            j += 1;
          }
          if (coda === "" && syls.length > 0) {
            syls[syls.length - 1] += onset;
          } else {
            syls.push(onset + coda);
          }
          i = j + 1;
          continue;
        }
        i += 1;
      }
      return syls.join("-");
    };

    return raw
      .split(/\s+/)
      .map((tok) => (/[\u0900-\u097F]/.test(tok) ? convertWord(tok) : tok))
      .filter(Boolean)
      .join(" ");
  }

  function normalizeMarathi(str) {
    return (str || "")
      .replace(/[^\u0900-\u097F\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function checkMarathiMatch(spoken, target) {
    const s = normalizeMarathi(spoken);
    const t = normalizeMarathi(target);
    if (!s || !t) return { matched: false, ratio: 0 };
    if (s.includes(t) || t.includes(s)) return { matched: true, ratio: 1 };
    const tWords = t.split(" ").filter(Boolean);
    const sWords = s.split(" ").filter(Boolean);
    let hits = 0;
    tWords.forEach((tw) => {
      const stem = tw.length >= 3 ? tw.slice(0, -1) : tw;
      if (sWords.some((sw) => sw === tw || sw.startsWith(stem) || tw.startsWith(sw))) {
        hits += 1;
      }
    });
    const ratio = hits / Math.max(tWords.length, 1);
    return { matched: ratio >= 0.45, ratio };
  }

  function setPracticeBarVisual(ctx, visualState, htmlContent) {
    const bar = document.getElementById(`${ctx}-practice-bar`);
    const fb = document.getElementById(`${ctx}-practice-feedback`);
    if (bar) {
      bar.classList.remove("hidden", "state-listening", "state-good", "state-retry");
      if (visualState) bar.classList.add(`state-${visualState}`);
    }
    if (fb) {
      if (htmlContent) {
        fb.innerHTML = htmlContent;
        fb.classList.remove("hidden");
      } else {
        fb.innerHTML = "";
        fb.classList.add("hidden");
      }
    }
  }

  function finalizeUnifiedPractice(ctx, session, target) {
    if (session.finalized || session.id !== state.practiceSessionId) return;
    session.finalized = true;

    if (state.recordStopTimer) {
      clearTimeout(state.recordStopTimer);
      state.recordStopTimer = null;
    }
    if (state.practiceFinalizeTimer) {
      clearTimeout(state.practiceFinalizeTimer);
      state.practiceFinalizeTimer = null;
    }

    const btn = document.getElementById(`btn-${ctx}-practice`);
    if (btn) {
      btn.classList.remove("is-recording");
      btn.innerHTML = '<span aria-hidden="true">&#127908;</span> Try Again';
    }
    const playBtn = document.getElementById(`btn-${ctx}-play-me`);
    const cmpBtn = document.getElementById(`btn-${ctx}-compare`);
    const hasRec = Boolean(state.recordings[ctx] && state.recordings[ctx].url);
    const hasNarrator = Boolean(target && target.audio_slug);
    if (cmpBtn) cmpBtn.classList.toggle("hidden", !(hasRec && hasNarrator));
    if (playBtn) playBtn.classList.toggle("hidden", !(hasRec && !hasNarrator));

    state.activePracticeCtx = null;
    state.activePracticeSession = null;

    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordSayIt === "function") {
      const saySlug = target && target.audio_slug ? target.audio_slug : state.vocabIndex;
      window.MayaLeoJourney.recordSayIt(`say:${ctx}:${saySlug}`);
    }

    const targetPh = target.phonetic || devanagariToPhonetic(target.mr);
    const alts = [];
    const pushAlt = (txt) => {
      const clean = (txt || "").trim();
      if (clean && !alts.includes(clean)) alts.push(clean);
    };
    const topFinal = (session.heardAlts && session.heardAlts[0]) || "";
    const topInterim = (session.interimAlts && session.interimAlts[0]) || "";
    if (topInterim.length > topFinal.length) {
      (session.interimAlts || []).forEach(pushAlt);
      (session.heardAlts || []).forEach(pushAlt);
    } else {
      (session.heardAlts || []).forEach(pushAlt);
      (session.interimAlts || []).forEach(pushAlt);
    }

    if (alts.length > 0) {
      const matchedText = alts.find((a) => checkMarathiMatch(a, target.mr).matched);
      if (matchedText) {
        setPracticeBarVisual(
          ctx,
          "good",
          `<div class="pf-headline good">&#10003; शाब्बास!</div>`
        );
        return;
      }

      // Heard speech, but didn't match target -> Clean inline phonetic breakdown only
      const heard = alts[0];
      const heardPh = devanagariToPhonetic(heard) || heard;
      setPracticeBarVisual(
        ctx,
        "retry",
        `
          <div class="pf-headline retry">Almost!</div>
          <div class="pf-diff-line">
            <span class="pf-chip heard"><span class="pf-chip-lbl">Heard</span> ${escapeHtml(heardPh)}</span>
            <span class="pf-arrow" aria-hidden="true">&rarr;</span>
            <span class="pf-chip target"><span class="pf-chip-lbl">Try</span> ${escapeHtml(targetPh)}</span>
          </div>
        `
      );
      return;
    }

    // No transcript arrived (silence/nomatch or iOS dictation unavailable during recording)
    const quietTitle =
      hasRec && (!SpeechRecCtor || session.recError === "audio-capture" || session.recError === "service-not-allowed")
        ? "Listen &amp; compare"
        : "Try speaking a little closer";

    setPracticeBarVisual(
      ctx,
      "retry",
      `
        <div class="pf-headline retry">${quietTitle}</div>
        <div class="pf-diff-line">
          <span class="pf-chip target"><span class="pf-chip-lbl">Try</span> ${escapeHtml(targetPh)}</span>
        </div>
      `
    );
  }

  async function toggleUnifiedPractice(ctx, target) {
    // If already listening in this context, user explicitly tapped Done -> finish calmly!
    if (state.activePracticeCtx === ctx) {
      if (state.activePracticeSession && typeof state.activePracticeSession.finishByUser === "function") {
        state.activePracticeSession.finishByUser();
        return;
      }
      if (state.recordStopTimer) {
        clearTimeout(state.recordStopTimer);
        state.recordStopTimer = null;
      }
      if (state.recognition) {
        try {
          state.recognition.stop();
        } catch (_) {}
      }
      if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
        try {
          state.mediaRecorder.stop();
        } catch (_) {}
      }
      return;
    }

    stopAudio();
    stopPractice(null);

    const sessionId = (state.practiceSessionId || 0) + 1;
    state.practiceSessionId = sessionId;
    state.activePracticeCtx = ctx;

    const session = {
      id: sessionId,
      heardAlts: [],
      interimAlts: [],
      recError: null,
      recorderDone: false,
      recDone: !SpeechRecCtor,
      userStopped: false,
      finalized: false,
      finishByUser: null,
    };
    state.activePracticeSession = session;

    const btn = document.getElementById(`btn-${ctx}-practice`);
    const playBtn = document.getElementById(`btn-${ctx}-play-me`);
    const cmpBtn = document.getElementById(`btn-${ctx}-compare`);
    if (playBtn) playBtn.classList.add("hidden");
    if (cmpBtn) cmpBtn.classList.add("hidden");

    if (btn) {
      btn.classList.add("is-recording");
      btn.innerHTML = '<span aria-hidden="true">&#9632;</span> Done';
    }
    setPracticeBarVisual(
      ctx,
      "listening",
      `<div class="pf-status">Listening&hellip; tap <strong>Done</strong></div>`
    );

    const maybeFinish = () => {
      // Strictly wait until the user taps Done (or generous safety cap fires)
      if (session.id !== state.practiceSessionId || session.finalized || !session.userStopped) return;
      if (session.recorderDone && session.recDone) {
        finalizeUnifiedPractice(ctx, session, target);
      } else if (session.recorderDone && !session.recDone) {
        // Safety cap so UI never stalls waiting for speech engine after Done is tapped
        if (!state.practiceFinalizeTimer) {
          state.practiceFinalizeTimer = setTimeout(() => {
            session.recDone = true;
            finalizeUnifiedPractice(ctx, session, target);
          }, 1200);
        }
      }
    };

    const finishByUser = () => {
      if (session.id !== state.practiceSessionId || session.userStopped || session.finalized) return;
      session.userStopped = true;

      if (state.recordStopTimer) {
        clearTimeout(state.recordStopTimer);
        state.recordStopTimer = null;
      }

      setPracticeBarVisual(
        ctx,
        "listening",
        `<div class="pf-status">Checking&hellip;</div>`
      );

      if (state.recognition) {
        try {
          state.recognition.stop();
        } catch (_) {
          session.recDone = true;
        }
      } else {
        session.recDone = true;
      }

      if (state.mediaRecorder && state.mediaRecorder.state === "recording") {
        try {
          state.mediaRecorder.stop();
        } catch (_) {
          session.recorderDone = true;
        }
      } else {
        session.recorderDone = true;
      }

      maybeFinish();
    };
    session.finishByUser = finishByUser;

    // 1) Start MediaRecorder so the child can always hear themselves + compare with narrator
    const canRecord =
      Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== "undefined");

    if (canRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (session.id !== state.practiceSessionId || session.userStopped) {
          stream.getTracks().forEach((t) => t.stop());
          session.recorderDone = true;
          maybeFinish();
          return;
        }
        state.mediaStream = stream;
        state.recordChunks = [];

        const mimeCandidates = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg"];
        const supportedMime = mimeCandidates.find(
          (m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)
        );
        const recorder = supportedMime
          ? new MediaRecorder(stream, { mimeType: supportedMime })
          : new MediaRecorder(stream);

        state.mediaRecorder = recorder;
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) state.recordChunks.push(ev.data);
        };
        recorder.onstop = () => {
          if (state.mediaStream) {
            state.mediaStream.getTracks().forEach((t) => t.stop());
            state.mediaStream = null;
          }
          state.mediaRecorder = null;
          if (session.id !== state.practiceSessionId) return;
          if (state.recordChunks.length > 0) {
            const blob = new Blob(state.recordChunks, { type: recorder.mimeType || "audio/webm" });
            if (state.recordings[ctx] && state.recordings[ctx].url) {
              URL.revokeObjectURL(state.recordings[ctx].url);
            }
            state.recordings[ctx] = {
              url: URL.createObjectURL(blob),
              target,
            };
          }
          session.recorderDone = true;
          maybeFinish();
        };

        recorder.start();
      } catch (_) {
        session.recorderDone = true;
        if (!SpeechRecCtor) {
          session.userStopped = true;
          finalizeUnifiedPractice(ctx, session, target);
          return;
        }
      }
    } else {
      session.recorderDone = true;
      if (!SpeechRecCtor) {
        session.userStopped = true;
        finalizeUnifiedPractice(ctx, session, target);
        return;
      }
    }

    // Generous safety ceiling only so an accidentally forgotten open mic won't run forever
    const maxMs = ctx === "vocab" ? 25000 : 45000;
    state.recordStopTimer = setTimeout(() => {
      if (session.id !== state.practiceSessionId) return;
      finishByUser();
    }, maxMs);

    // 2) Start continuous Marathi SpeechRecognition (mr-IN) alongside recording; never auto-stops recording!
    if (SpeechRecCtor) {
      try {
        const rec = new SpeechRecCtor();
        rec.lang = "mr-IN";
        rec.continuous = true;
        rec.interimResults = true;
        rec.maxAlternatives = 4;
        state.recognition = rec;

        rec.onresult = (ev) => {
          if (session.id !== state.practiceSessionId) return;
          const finalSegs = [];
          const allSegs = [];
          for (let rIdx = 0; rIdx < ev.results.length; rIdx += 1) {
            const res = ev.results[rIdx];
            if (!res || res.length === 0) continue;
            const segAlts = [];
            for (let aIdx = 0; aIdx < res.length; aIdx += 1) {
              const tr = (res[aIdx].transcript || "").trim();
              if (tr && !segAlts.includes(tr)) segAlts.push(tr);
            }
            if (segAlts.length === 0) continue;
            allSegs.push(segAlts);
            if (res.isFinal) finalSegs.push(segAlts);
          }

          const buildAlts = (segs) => {
            if (segs.length === 0) return [];
            const out = [];
            const add = (txt) => {
              const clean = (txt || "").trim();
              if (clean && !out.includes(clean)) out.push(clean);
            };
            // Primary: full joined spoken phrase across all segments
            add(segs.map((s) => s[0]).join(" "));
            // Preserve all alternatives on the last segment (and single-segment utterances)
            const prefix = segs.length > 1 ? segs.slice(0, -1).map((s) => s[0]).join(" ") + " " : "";
            segs[segs.length - 1].forEach((alt) => add(prefix + alt));
            // Also include individual segment alternatives in case a child retried a single word before tapping Done
            if (segs.length > 1) {
              segs.forEach((s) => s.forEach((alt) => add(alt)));
            }
            return out;
          };

          const finalAlts = buildAlts(finalSegs);
          const interimAlts = buildAlts(allSegs);
          if (finalAlts.length > 0) session.heardAlts = finalAlts;
          if (interimAlts.length > 0) session.interimAlts = interimAlts;
          // Do NOT stop MediaRecorder or finalize here — wait calmly for the user to tap Done!
        };

        rec.onnomatch = () => {
          if (session.id !== state.practiceSessionId) return;
          session.recError = "no-match";
        };

        rec.onerror = (ev) => {
          if (session.id !== state.practiceSessionId) return;
          session.recError = (ev && ev.error) || "error";
          if (["not-allowed", "service-not-allowed", "audio-capture"].includes(session.recError)) {
            session.recDone = true;
            maybeFinish();
          }
        };

        rec.onend = () => {
          state.recognition = null;
          if (session.id !== state.practiceSessionId) return;
          session.recDone = true;
          // Never auto-stop MediaRecorder here; only finalize once the user has tapped Done!
          maybeFinish();
        };

        rec.start();
      } catch (_) {
        session.recError = "start-failed";
        session.recDone = true;
        maybeFinish();
      }
    }
  }

  function playOwnRecording(ctx, afterCallback) {
    const rec = state.recordings[ctx];
    if (!rec || !rec.url) {
      if (afterCallback) afterCallback();
      return;
    }
    stopAudio();
    const btn = document.getElementById(afterCallback ? `btn-${ctx}-compare` : `btn-${ctx}-play-me`);
    const audio = new Audio(rec.url);
    state.activeAudio = audio;
    if (btn) btn.classList.add("speaking");
    const done = () => {
      if (btn) btn.classList.remove("speaking");
      if (state.activeAudio === audio) state.activeAudio = null;
      if (afterCallback) afterCallback();
    };
    audio.addEventListener("ended", done);
    audio.addEventListener("error", done);
    audio.play().catch(done);
  }

  function playCompareMeThenNarrator(ctx) {
    const rec = state.recordings[ctx];
    if (!rec || !rec.target) return;
    const cmpBtn = document.getElementById(`btn-${ctx}-compare`);
    playOwnRecording(ctx, () => {
      state.compareTimer = setTimeout(() => {
        state.compareTimer = null;
        playMarathiAudio(rec.target.audio_slug, rec.target.mr, cmpBtn);
      }, 360);
    });
  }

  // ---------- View 4: Context-Aware Completion (Bounded + Optional "Do More") ----------
  function finishActivityWithReveal(summary) {
    const cleanSummary = summary ? { ...summary } : { mode: "story" };
    const mode = cleanSummary.mode || "story";
    const isScriptOnly = mode === "script-build" || (mode === "quiz-3" && state.scriptOrigin === "home");
    const meta = state.activeLessonMeta;
    const sl = getActiveScriptLesson();
    let res = null;
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordModeComplete === "function") {
      const includeBookId = !isScriptOnly || (mode === "script-build" && state.scriptOrigin === "book");
      res = window.MayaLeoJourney.recordModeComplete({
        mode,
        bookId: includeBookId && meta ? meta.id : "",
        storyLevel: state.storyLevel,
        scriptId: mode === "quiz-3" || mode === "script-build" ? (sl ? sl.id : state.activeScriptId) : "",
      });
    }
    const goComplete = () => {
      setView("complete");
      renderComplete({ ...cleanSummary, preRecordedRes: res });
    };
    if (res && window.MayaLeoJourney && typeof window.MayaLeoJourney.openEarnedReveal === "function") {
      window.MayaLeoJourney.openEarnedReveal(res, goComplete);
    } else {
      goComplete();
    }
  }

  function renderComplete(summary) {
    const isRerender = Boolean(summary && summary.isRerender);
    const hasPreRecorded = Boolean(summary && Object.prototype.hasOwnProperty.call(summary, "preRecordedRes"));
    const preRes = hasPreRecorded ? summary.preRecordedRes : null;
    const cleanSummary = summary ? { ...summary } : { mode: "story" };
    delete cleanSummary.isRerender;
    delete cleanSummary.preRecordedRes;
    state.lastCompleteSummary = cleanSummary;
    const mode = cleanSummary.mode || "story";
    const isScriptOnly = mode === "script-build" || (mode === "quiz-3" && state.scriptOrigin === "home");
    const artWrap = document.getElementById("complete-art-wrap");
    const imgEl = document.getElementById("complete-img");
    const kickerEl = document.getElementById("complete-kicker");
    const subEl = document.getElementById("complete-sub");
    const wall = document.getElementById("complete-word-wall");
    const actionsEl = document.getElementById("complete-actions");

    const meta = state.activeLessonMeta;
    const bookNum = (state.bookData && state.bookData.series && state.bookData.series.book_number) || (meta && meta.book_number) || 1;
    const bookTitleEn = (state.bookData && state.bookData.book && state.bookData.book.title_en) || (meta && meta.title_en) || "this Marathi book";
    const sl = getActiveScriptLesson();

    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordModeComplete === "function") {
      if (hasPreRecorded) {
        state.lastCompleteJourneyRes = preRes;
      } else if (!isRerender) {
        const includeBookId = !isScriptOnly || (mode === "script-build" && state.scriptOrigin === "book");
        state.lastCompleteJourneyRes = window.MayaLeoJourney.recordModeComplete({
          mode,
          bookId: includeBookId && meta ? meta.id : "",
          storyLevel: state.storyLevel,
          scriptId: mode === "quiz-3" || mode === "script-build" ? (sl ? sl.id : state.activeScriptId) : "",
        });
      }
      if (typeof window.MayaLeoJourney.renderCompleteBanner === "function") {
        window.MayaLeoJourney.renderCompleteBanner(state.lastCompleteJourneyRes, {
          isRerender,
          skipModal: hasPreRecorded || isRerender,
        });
      }
    }

    if (artWrap) artWrap.classList.toggle("hidden", isScriptOnly || !state.bookData);
    if (!isScriptOnly && state.bookData && state.bookData.spreads && state.bookData.spreads.length) {
      const lastSpread = state.bookData.spreads[state.bookData.spreads.length - 1];
      if (imgEl) imgEl.src = resolveAsset(lastSpread.image);
    }

    const storyLvlNames = { "1": "Level 1 · Beginner", "2": "Level 2 · Everyday", "3": "Level 3 · Rich" };
    if (mode === "vocab") {
      if (kickerEl) kickerEl.textContent = `BOOK ${bookNum} · WORDS COMPLETE`;
      if (subEl) subEl.textContent = `You explored all words in ${bookTitleEn}! Tap any word below to hear it again:`;
    } else if (mode === "readaloud") {
      const lvlName = storyLvlNames[String(state.storyLevel)] || "Level 1 · Beginner";
      if (kickerEl) kickerEl.textContent = `BOOK ${bookNum} · ${lvlName.toUpperCase()} COMPLETE`;
      if (subEl) subEl.textContent = `You finished ${bookTitleEn} (${lvlName})! Tap any word below to hear it again:`;
    } else if (mode === "quiz-1") {
      if (kickerEl) kickerEl.textContent = `BOOK ${bookNum} · WORD QUIZ COMPLETE`;
      if (subEl) subEl.textContent = `Great work on the ${bookTitleEn} Word Quiz! Tap any word below to hear it again:`;
    } else if (mode === "quiz-2") {
      if (kickerEl) kickerEl.textContent = `BOOK ${bookNum} · SENTENCE QUIZ COMPLETE`;
      if (subEl) subEl.textContent = `Wonderful sentences for ${bookTitleEn}! Tap any word below to hear it again:`;
    } else if (mode === "quiz-3") {
      const prefix = state.scriptOrigin === "book" ? `BOOK ${bookNum} · ` : "";
      if (kickerEl) kickerEl.textContent = `${prefix}LESSON ${sl ? sl.lesson_number : 1} SCRIPT QUIZ COMPLETE`;
      if (subEl) subEl.textContent = `You read the Marathi words from ${sl ? sl.title_mr : "this lesson"}! Tap any word below to hear it:`;
    } else if (mode === "script-build") {
      const prefix = state.scriptOrigin === "book" ? `BOOK ${bookNum} · ` : "";
      if (kickerEl) kickerEl.textContent = `${prefix}LESSON ${sl ? sl.lesson_number : 1} SCRIPT COMPLETE`;
      if (subEl) subEl.textContent = `You built all the Marathi words in ${sl ? sl.title_mr : "this lesson"}! Tap any word to hear it:`;
    }

    // Word Wall: script words for Script completions, book words for Book completions
    if (wall) {
      wall.innerHTML = "";
      if ((mode === "quiz-3" || mode === "script-build") && sl && sl.words) {
        sl.words.forEach((w) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "wall-chip routine";
          btn.innerHTML = `
            <span class="wall-mr">${escapeHtml(w.mr)}</span>
            <span class="wall-en">${escapeHtml(state.showEnglish ? w.en : w.phonetic)}</span>
          `;
          btn.addEventListener("click", () => playScriptAudio(w.audio_slug, w.mr, btn));
          wall.appendChild(btn);
        });
      } else if (state.bookData && state.bookData.spreads) {
        state.bookData.spreads.forEach((sp) => {
          [
            { type: "routine", w: sp.routine_word },
            { type: "comedy", w: sp.comedy_word },
          ].forEach(({ type, w }) => {
            if (!w || w.skip_vocab === true) return;
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `wall-chip ${type}`;
            btn.innerHTML = `
              <span class="wall-mr">${w.mr}</span>
              <span class="wall-en">${state.showEnglish ? w.en : w.phonetic}</span>
            `;
            btn.addEventListener("click", () => playMarathiAudio(w.audio_slug, w.mr, btn));
            wall.appendChild(btn);
          });
        });
      }
    }

    // Dynamic, Optional "Want to keep going?" buttons (zero forced looping!)
    if (actionsEl) {
      actionsEl.innerHTML = "";
      const addAction = (label, cls, handler) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = cls;
        b.textContent = label;
        b.addEventListener("click", handler);
        actionsEl.appendChild(b);
      };

      const availScripts = getAvailableScriptLessons();
      const curScriptIdx = sl ? availScripts.findIndex((x) => x.id === sl.id) : -1;
      const nextScript = curScriptIdx >= 0 && curScriptIdx + 1 < availScripts.length ? availScripts[curScriptIdx + 1] : null;

      if (mode === "vocab") {
        addAction("Read Story", "primary-btn", () => openLevelPicker("story"));
        addAction("Play Quiz", "secondary-btn", () => openLevelPicker("quiz"));
        if (meta) addAction("Back to Book", "nav-btn", () => openBookHub(meta));
      } else if (mode === "readaloud") {
        if (String(state.storyLevel) === "1") {
          addAction("Try Level 2 · Everyday", "primary-btn", () => startStoryAtLevel("2"));
        } else if (String(state.storyLevel) === "2") {
          addAction("Try Level 3 · Rich", "primary-btn", () => startStoryAtLevel("3"));
        }
        addAction("Play Quiz", "secondary-btn", () => openLevelPicker("quiz"));
        if (meta) addAction("Back to Book", "nav-btn", () => openBookHub(meta));
      } else if (mode === "quiz-1") {
        addAction("Try Level 2 · Sentence Quiz", "primary-btn", () => startQuizAtLevel("2"));
        addAction("Read Story", "secondary-btn", () => openLevelPicker("story"));
        if (meta) addAction("Back to Book", "nav-btn", () => openBookHub(meta));
      } else if (mode === "quiz-2") {
        addAction("Try Level 3 · Script Quiz", "primary-btn", () => startQuizAtLevel("3"));
        addAction("Read Story", "secondary-btn", () => openLevelPicker("story"));
        if (meta) addAction("Back to Book", "nav-btn", () => openBookHub(meta));
      } else if (mode === "script-build") {
        addAction("Take Script Quiz", "primary-btn", () => {
          state.quizLevel = "3";
          state.scriptQuizIndex = 0;
          state.scriptQuizPicked = null;
          setView("story");
          renderStoryPage(true);
        });
        if (nextScript) {
          addAction(`Try Next Script (Lesson ${nextScript.lesson_number})`, "secondary-btn", () => {
            openScriptLesson(nextScript.id, state.scriptOrigin, "letters");
          });
        }
        if (state.scriptOrigin === "book" && meta) {
          addAction("Back to Book", "nav-btn", () => openBookHub(meta));
        }
      } else if (mode === "quiz-3") {
        if (nextScript) {
          addAction(`Try Next Script (Lesson ${nextScript.lesson_number})`, "primary-btn", () => {
            if (state.scriptOrigin === "home") {
              openScriptQuizStandalone(nextScript.id);
            } else {
              state.activeScriptId = nextScript.id;
              state.scriptQuizIndex = 0;
              state.scriptQuizPicked = null;
              setView("story");
              renderStoryPage(true);
            }
          });
        }
        if (state.scriptOrigin === "book") {
          addAction("Try Another Quiz Level", "secondary-btn", () => openLevelPicker("quiz"));
          if (meta) addAction("Back to Book", "nav-btn", () => openBookHub(meta));
        } else if (sl) {
          addAction("Review Letters", "secondary-btn", () => openScriptLesson(sl.id, "home", "letters"));
        }
      }

      addAction(state.scriptOrigin === "home" && isScriptOnly ? "All Script Lessons" : "All Books", "back-btn", () => {
        setHomeTab(state.scriptOrigin === "home" && isScriptOnly ? "script" : "books");
        renderLibrary();
        renderScriptHome();
        setView("library");
      });
    }

    const modalOpen = Boolean(
      window.MayaLeoJourney &&
      ((typeof window.MayaLeoJourney.hasOpenModal === "function" && window.MayaLeoJourney.hasOpenModal()) ||
        (typeof window.MayaLeoJourney.hasOpenPostcard === "function" && window.MayaLeoJourney.hasOpenPostcard()))
    );
    if (!modalOpen) {
      if (mode === "quiz-3" || mode === "script-build") {
        playScriptAudio("ui_shabbas", "शाब्बास!", null);
      } else {
        playMarathiAudio("ui_shabbas", "शाब्बास!", null);
      }
    }
  }

  // ---------- Bindings ----------
  function bindGlobalControls() {
    document.getElementById("btn-back-library").addEventListener("click", () => {
      closeLevelPicker();
      renderLibrary();
      renderScriptHome();
      setView("library");
    });

    // Calm Level Picker modal close triggers
    const lpClose = document.getElementById("lp-close");
    const lpBackdrop = document.getElementById("lp-backdrop");
    if (lpClose) lpClose.addEventListener("click", closeLevelPicker);
    if (lpBackdrop) lpBackdrop.addEventListener("click", closeLevelPicker);

    // Home tabs: Story Books | Learn Script
    document.querySelectorAll("#home-tab-bar .home-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        setHomeTab(btn.dataset.homeTab);
      });
    });

    // 1-tap in-book mode switcher (Words | Story | Quiz | Script | optional Play)
    document.querySelectorAll("#book-mode-bar .mode-tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!state.bookData) return;
        const target = btn.dataset.mode;
        if (target === state.view) return;
        state.scriptOrigin = "book";
        if (target === "vocab") {
          setView("vocab");
          renderVocabCard(false);
        } else if (target === "readaloud") {
          openLevelPicker("story");
        } else if (target === "story") {
          openLevelPicker("quiz");
        } else if (target === "script") {
          openScriptLesson(pickPairedScriptForBook(state.activeLessonMeta.id), "book", "letters");
        } else if (target === "play") {
          openPlayGame();
        }
      });
    });

    // Script Lesson step tabs & controls
    document.querySelectorAll(".script-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.scriptStep = btn.dataset.scriptStep;
        renderScriptView(false);
      });
    });

    const speakActiveLetter = () => {
      const sl = getActiveScriptLesson();
      const item = sl && sl.letters && sl.letters[state.scriptLetterIndex];
      if (item) {
        playScriptWithGate(item.audio_slug, item.char, document.getElementById("btn-script-letter-speak"), ["btn-script-let-next", "btn-script-let-prev"]);
      }
    };
    const bigLetBtn = document.getElementById("btn-script-letter-big");
    const letSpkBtn = document.getElementById("btn-script-letter-speak");
    if (bigLetBtn) bigLetBtn.addEventListener("click", speakActiveLetter);
    if (letSpkBtn) letSpkBtn.addEventListener("click", speakActiveLetter);

    const letPrev = document.getElementById("btn-script-let-prev");
    const letNext = document.getElementById("btn-script-let-next");
    if (letPrev) {
      letPrev.addEventListener("click", () => {
        if (handleCalmGateTap(letPrev)) return;
        if (state.scriptLetterIndex > 0) {
          state.scriptLetterIndex -= 1;
          renderScriptView(true);
        }
      });
    }
    if (letNext) {
      letNext.addEventListener("click", () => {
        if (handleCalmGateTap(letNext)) return;
        const sl = getActiveScriptLesson();
        if (!sl) return;
        if (state.scriptLetterIndex < sl.letters.length - 1) {
          state.scriptLetterIndex += 1;
          renderScriptView(true);
        } else {
          state.scriptStep = "mixer";
          renderScriptView(true);
        }
      });
    }

    const mixResBtn = document.getElementById("btn-mixer-result");
    if (mixResBtn) {
      mixResBtn.addEventListener("click", () => {
        const sl = getActiveScriptLesson();
        const form = sl && sl.mixer && sl.mixer.forms[`${state.mixerConsonant}+${state.mixerMatra}`];
        if (form) {
          playScriptWithGate(form.audio_slug, form.text, mixResBtn, ["btn-mixer-next", "btn-mixer-back"]);
        }
      });
    }
    const mixBack = document.getElementById("btn-mixer-back");
    const mixNext = document.getElementById("btn-mixer-next");
    if (mixBack) {
      mixBack.addEventListener("click", () => {
        if (handleCalmGateTap(mixBack)) return;
        state.scriptStep = "letters";
        renderScriptView(false);
      });
    }
    if (mixNext) {
      mixNext.addEventListener("click", () => {
        if (handleCalmGateTap(mixNext)) return;
        state.scriptStep = "build";
        state.scriptBuildIndex = 0;
        state.scriptBuildState = null;
        renderScriptView(true);
      });
    }

    const buildHear = document.getElementById("btn-build-hear");
    if (buildHear) {
      buildHear.addEventListener("click", () => {
        const sl = getActiveScriptLesson();
        const w = sl && sl.words && sl.words[state.scriptBuildIndex];
        if (w) {
          playScriptWithGate(w.audio_slug, w.mr, buildHear, ["btn-build-next", "btn-build-prev", "btn-build-to-quiz"]);
        }
      });
    }
    const buildPrev = document.getElementById("btn-build-prev");
    const buildNext = document.getElementById("btn-build-next");
    const buildToQuiz = document.getElementById("btn-build-to-quiz");
    if (buildPrev) {
      buildPrev.addEventListener("click", () => {
        if (handleCalmGateTap(buildPrev)) return;
        if (state.scriptBuildIndex > 0) {
          state.scriptBuildIndex -= 1;
          state.scriptBuildState = null;
          renderScriptView(true);
        }
      });
    }
    if (buildNext) {
      buildNext.addEventListener("click", () => {
        if (handleCalmGateTap(buildNext)) return;
        const sl = getActiveScriptLesson();
        if (!sl) return;
        if (state.scriptBuildIndex < sl.words.length - 1) {
          state.scriptBuildIndex += 1;
          state.scriptBuildState = null;
          renderScriptView(true);
        } else {
          finishActivityWithReveal({ mode: "script-build" });
        }
      });
    }
    if (buildToQuiz) {
      buildToQuiz.addEventListener("click", () => {
        if (handleCalmGateTap(buildToQuiz)) return;
        state.quizLevel = "3";
        state.scriptQuizIndex = 0;
        state.scriptQuizPicked = null;
        setView("story");
        renderStoryPage(true);
      });
    }

    const togglePh = document.getElementById("toggle-phonetic");
    togglePh.addEventListener("click", () => {
      state.showPhonetic = !state.showPhonetic;
      document.body.classList.toggle("hide-phonetic", !state.showPhonetic);
      togglePh.classList.toggle("active", state.showPhonetic);
      togglePh.setAttribute("aria-pressed", String(state.showPhonetic));
      refreshCurrentView();
    });

    const toggleEn = document.getElementById("toggle-english");
    toggleEn.addEventListener("click", () => {
      state.showEnglish = !state.showEnglish;
      document.body.classList.toggle("hide-english", !state.showEnglish);
      toggleEn.classList.toggle("active", state.showEnglish);
      toggleEn.setAttribute("aria-pressed", String(state.showEnglish));
      refreshCurrentView();
    });

    const toggleSound = document.getElementById("toggle-sound");
    toggleSound.addEventListener("click", () => {
      state.voiceOn = !state.voiceOn;
      if (!state.voiceOn) {
        state.readaloudAuto = false;
        syncAutoplayBtn();
        stopVocabAutoplay();
        stopAudio();
      }
      toggleSound.classList.toggle("active", state.voiceOn);
      toggleSound.setAttribute("aria-pressed", String(state.voiceOn));
      toggleSound.innerHTML = state.voiceOn
        ? '<span class="icon-vol" aria-hidden="true">&#128266;</span><span class="lbl-full"> Voice</span>'
        : '<span class="icon-vol" aria-hidden="true">&#128263;</span><span class="lbl-full"> Muted</span>';
      if (window.MayaLeoPlay && typeof window.MayaLeoPlay.refreshDisplayPrefs === "function") {
        window.MayaLeoPlay.refreshDisplayPrefs();
      }
      if (window.MayaLeoMemory && typeof window.MayaLeoMemory.refreshDisplayPrefs === "function") {
        window.MayaLeoMemory.refreshDisplayPrefs();
      }
      if (window.MayaLeoStream && typeof window.MayaLeoStream.refreshDisplayPrefs === "function") {
        window.MayaLeoStream.refreshDisplayPrefs();
      }
    });

    // Stage 1 controls
    const vocabAutoBtn = document.getElementById("btn-vocab-autoplay");
    if (vocabAutoBtn) {
      vocabAutoBtn.addEventListener("click", toggleVocabAutoplay);
    }

    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        stopVocabAutoplay();
        clearCalmGate({ bloom: false });
        state.vocabFilter = btn.dataset.filter;
        state.vocabIndex = 0;
        buildVocabDeck();
        syncFilterButtons();
        renderVocabCard(false);
      });
    });

    const speakVocab = () => {
      stopVocabAutoplay();
      const card = state.vocabCards[state.vocabIndex];
      if (card) {
        const target = getActiveVocabTarget(card) || card;
        speakVocabCard(card, false);
        if (state.activeLessonMeta && window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
          window.MayaLeoJourney.recordEffort(`vw:${state.activeLessonMeta.id}:${target.audio_slug}`);
        }
      }
    };
    document.getElementById("vocab-art-trigger").addEventListener("click", speakVocab);
    document.getElementById("btn-vocab-speak").addEventListener("click", speakVocab);

    const vocabPrevBtn = document.getElementById("btn-vocab-prev");
    vocabPrevBtn.addEventListener("click", () => {
      if (handleCalmGateTap(vocabPrevBtn)) return;
      stopVocabAutoplay();
      if (state.vocabIndex > 0) {
        state.vocabIndex -= 1;
        renderVocabCard(true);
      }
    });

    const vocabNextBtn = document.getElementById("btn-vocab-next");
    vocabNextBtn.addEventListener("click", () => {
      if (handleCalmGateTap(vocabNextBtn)) return;
      stopVocabAutoplay();
      if (state.vocabIndex < state.vocabCards.length - 1) {
        state.vocabIndex += 1;
        renderVocabCard(true);
      } else {
        finishActivityWithReveal({ mode: "vocab" });
      }
    });

    const toStoryBtn = document.getElementById("btn-vocab-to-story");
    if (toStoryBtn) {
      toStoryBtn.addEventListener("click", () => {
        state.storyIndex = 0;
        state.storyPickedType = null;
        setView("story");
        renderStoryPage(true);
      });
    }

    // Stage 2 controls (Level 1 Word Quiz + Level 2 Build a Sentence)
    document.querySelectorAll(".quiz-level-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        clearCalmGate({ bloom: false });
        stopAudio();
        state.quizLevel = btn.dataset.quizLevel;
        saveProgress();
        syncQuizLevelButtons();
        renderStoryPage(true);
      });
    });

    const sqCheckBtn = document.getElementById("btn-sq-check");
    const sqHintBtn = document.getElementById("btn-sq-hint");
    const sqClearBtn = document.getElementById("btn-sq-clear");
    if (sqCheckBtn) sqCheckBtn.addEventListener("click", checkSentenceQuiz);
    if (sqHintBtn) sqHintBtn.addEventListener("click", giveSentenceHint);
    if (sqClearBtn) sqClearBtn.addEventListener("click", clearSentenceQuiz);

    document.getElementById("story-frame").addEventListener("click", () => {
      const sp = state.bookData && state.bookData.spreads[state.storyIndex];
      if (!sp) return;
      const spotEl = document.getElementById("story-spotlight");
      if (spotEl.classList.contains("active")) {
        renderVisualOverlays("story", sp, null);
      } else if (state.quizLevel === "2" && state.sqState && state.sqState.status === "good" && sp.sentence_quiz) {
        renderVisualOverlays("story", sp, sp.sentence_quiz.spotlight_type || "routine");
      } else if (state.storyPickedType) {
        renderVisualOverlays("story", sp, state.storyPickedType);
      }
    });

    const reviewWordsBtn = document.getElementById("btn-review-words");
    if (reviewWordsBtn) {
      reviewWordsBtn.addEventListener("click", () => {
        setView("vocab");
        renderVocabCard(false);
      });
    }

    document.getElementById("btn-question-speak").addEventListener("click", () => {
      const sp = state.bookData.spreads[state.storyIndex];
      if (sp) {
        playQuizMarathiWithGate(
          sp.interactive_quiz.question_audio_slug,
          sp.interactive_quiz.question_mr,
          document.getElementById("btn-question-speak")
        );
      }
    });

    document.getElementById("btn-outcome-replay").addEventListener("click", () => {
      const sp = state.bookData.spreads[state.storyIndex];
      if (!sp || !state.storyPickedType) return;
      const qz = sp.interactive_quiz;
      const btn = document.getElementById("btn-outcome-replay");
      if (state.storyPickedType === "routine") {
        playQuizMarathiWithGate(qz.correct_audio_slug, qz.correct_sentence_mr, btn);
      } else {
        playQuizMarathiWithGate(qz.comedy_audio_slug, qz.comedy_sentence_mr, btn);
      }
    });

    const scrqSpeak = document.getElementById("btn-scrq-speak");
    if (scrqSpeak) {
      scrqSpeak.addEventListener("click", () => {
        const sl = getActiveScriptLesson();
        const q = sl && sl.quiz && sl.quiz[state.scriptQuizIndex];
        if (q) playQuizScriptWithGate(q.target_audio_slug, q.target_mr, scrqSpeak);
      });
    }

    const storyPrevBtn = document.getElementById("btn-story-prev");
    storyPrevBtn.addEventListener("click", () => {
      if (handleCalmGateTap(storyPrevBtn)) return;
      if (state.quizLevel === "3") {
        if (state.scriptQuizIndex > 0) {
          stopAudio();
          state.scriptQuizIndex -= 1;
          state.scriptQuizPicked = null;
          renderScriptQuiz(true);
        }
        return;
      }
      if (state.storyIndex > 0) {
        stopAudio();
        state.storyIndex -= 1;
        state.storyPickedType = null;
        state.sqState = null;
        renderStoryPage(true);
      }
    });

    const storyNextBtn = document.getElementById("btn-story-next");
    storyNextBtn.addEventListener("click", () => {
      if (handleCalmGateTap(storyNextBtn)) return;
      if (state.quizLevel === "3") {
        const sl = getActiveScriptLesson();
        if (!sl || !sl.quiz) return;
        stopAudio();
        if (state.scriptQuizIndex < sl.quiz.length - 1) {
          state.scriptQuizIndex += 1;
          state.scriptQuizPicked = null;
          renderScriptQuiz(true);
        } else {
          finishActivityWithReveal({ mode: "quiz-3" });
        }
        return;
      }
      if (state.storyIndex < state.bookData.spreads.length - 1) {
        stopAudio();
        state.storyIndex += 1;
        state.storyPickedType = null;
        state.sqState = null;
        renderStoryPage(true);
      } else {
        finishActivityWithReveal({ mode: `quiz-${state.quizLevel || "1"}` });
      }
    });

    // Stage 3B Full Story Read-Aloud controls (3 Reading Levels + Multi-Beat Spotlights + Bubbles)
    document.querySelectorAll(".level-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.storyLevel = btn.dataset.level;
        saveProgress();
        syncLevelButtons();
        syncHighlightsToggle();
        state.readaloudBeat = null;
        renderReadaloudPage(state.readaloudAuto);
      });
    });

    let raDidSwipe = false;
    let raSwipeResetTimer = null;

    const toggleAutoplay = (ev) => {
      if (ev) ev.stopPropagation();
      state.readaloudAuto = !state.readaloudAuto;
      syncAutoplayBtn();
      if (state.readaloudAuto) {
        playCurrentReadaloudPage(true);
      } else {
        stopAudio();
        const sp = state.bookData?.spreads?.[state.readaloudIndex];
        if (sp && !state.readaloudBeat && isHighlightsOn()) {
          const beats = getResolvedBeats(sp);
          if (beats.length) setReadaloudBeat(sp, beats[0]);
        }
      }
    };

    document.getElementById("readaloud-frame").addEventListener("click", (ev) => {
      if (raDidSwipe) {
        raDidSwipe = false;
        return;
      }
      toggleAutoplay(ev);
    });

    const raRoutinePill = document.getElementById("ra-pill-routine");
    if (raRoutinePill) {
      raRoutinePill.addEventListener("click", () => {
        state.readaloudAuto = false;
        syncAutoplayBtn();
        const sp = state.bookData.spreads[state.readaloudIndex];
        if (sp) {
          const beats = getResolvedBeats(sp);
          const firstRoutine = beats.find((b) => b.type === "routine") || "routine";
          setReadaloudBeat(sp, firstRoutine);
          const started = playMarathiAudio(sp.routine_word.audio_slug, sp.routine_word.mr, raRoutinePill);
          if (started) {
            armCalmGate({ kind: "short", buttonIds: ["btn-ra-next", "btn-ra-prev"], dotsContainerId: "readaloud-dots", replayFn: () => playMarathiAudio(sp.routine_word.audio_slug, sp.routine_word.mr, raRoutinePill, null, null, { forceRestart: true }) });
          }
        }
      });
    }

    const raComedyPill = document.getElementById("ra-pill-comedy");
    if (raComedyPill) {
      raComedyPill.addEventListener("click", () => {
        state.readaloudAuto = false;
        syncAutoplayBtn();
        const sp = state.bookData.spreads[state.readaloudIndex];
        if (sp) {
          const beats = getResolvedBeats(sp);
          const firstComedy = beats.find((b) => b.type === "comedy") || "comedy";
          setReadaloudBeat(sp, firstComedy);
          const started = playMarathiAudio(sp.comedy_word.audio_slug, sp.comedy_word.mr, raComedyPill);
          if (started) {
            armCalmGate({ kind: "short", buttonIds: ["btn-ra-next", "btn-ra-prev"], dotsContainerId: "readaloud-dots", replayFn: () => playMarathiAudio(sp.comedy_word.audio_slug, sp.comedy_word.mr, raComedyPill, null, null, { forceRestart: true }) });
          }
        }
      });
    }

    const hearCurrentPage = () => {
      playCurrentReadaloudPage(false);
    };
    document.getElementById("btn-readaloud-hear-page").addEventListener("click", hearCurrentPage);
    const fsListenBtn = document.getElementById("btn-ra-fs-listen");
    if (fsListenBtn) fsListenBtn.addEventListener("click", hearCurrentPage);

    const toggleHighlights = (ev) => {
      if (ev) ev.stopPropagation();
      const lvl = String(state.storyLevel || "1");
      state.highlightPrefs[lvl] = !isHighlightsOn();
      saveProgress();
      syncHighlightsToggle();
    };
    const raHlBtn = document.getElementById("btn-ra-highlights");
    const raFsHlBtn = document.getElementById("btn-ra-fs-highlights");
    if (raHlBtn) raHlBtn.addEventListener("click", toggleHighlights);
    if (raFsHlBtn) raFsHlBtn.addEventListener("click", toggleHighlights);

    const toggleStoryText = (ev) => {
      if (ev) ev.stopPropagation();
      state.showStoryText = !state.showStoryText;
      saveProgress();
      syncStoryTextToggle();
    };
    const raTextBtn = document.getElementById("btn-ra-text");
    const raFsTextBtn = document.getElementById("btn-ra-fs-text");
    if (raTextBtn) raTextBtn.addEventListener("click", toggleStoryText);
    if (raFsTextBtn) raFsTextBtn.addEventListener("click", toggleStoryText);

    document.getElementById("btn-readaloud-autoplay").addEventListener("click", toggleAutoplay);
    const fsAutoBtn = document.getElementById("btn-ra-fs-autoplay");
    if (fsAutoBtn) fsAutoBtn.addEventListener("click", toggleAutoplay);

    const fsEnterBtn = document.getElementById("btn-ra-fullscreen");
    if (fsEnterBtn) {
      fsEnterBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        enterReadaloudFullscreen();
      });
    }

    // Child-safe Hold-to-Exit (prevents accidental exits from laughing hands!)
    const fsExitBtn = document.getElementById("btn-ra-fs-exit");
    if (fsExitBtn) {
      let holdCompleted = false;
      const startHold = (ev) => {
        if (!state.readaloudFullscreen) return;
        if (ev.pointerType === "mouse" && ev.button !== 0) return;
        ev.preventDefault();
        holdCompleted = false;
        fsExitBtn.classList.add("is-holding");
        if (state.fsHoldTimer) clearTimeout(state.fsHoldTimer);
        state.fsHoldTimer = setTimeout(() => {
          holdCompleted = true;
          state.fsHoldTimer = null;
          exitReadaloudFullscreen();
        }, 700);
      };
      const cancelHold = (showHint) => {
        if (state.fsHoldTimer) {
          clearTimeout(state.fsHoldTimer);
          state.fsHoldTimer = null;
        }
        const wasHolding = fsExitBtn.classList.contains("is-holding");
        fsExitBtn.classList.remove("is-holding");
        if (showHint && wasHolding && !holdCompleted && state.readaloudFullscreen) {
          showFsHoldToast();
        }
      };
      fsExitBtn.addEventListener("pointerdown", startHold);
      fsExitBtn.addEventListener("pointerup", () => cancelHold(true));
      fsExitBtn.addEventListener("pointerleave", () => cancelHold(false));
      fsExitBtn.addEventListener("pointercancel", () => cancelHold(false));
      fsExitBtn.addEventListener("contextmenu", (ev) => ev.preventDefault());
    }

    document.addEventListener("fullscreenchange", () => {
      if (state.readaloudFullscreen && !document.fullscreenElement) {
        exitReadaloudFullscreen(true);
      }
    });

    const goRaPrev = (ev) => {
      const targetBtn = (ev && ev.currentTarget && ev.currentTarget.classList) ? ev.currentTarget : document.getElementById("btn-ra-prev");
      if (handleCalmGateTap(targetBtn)) return;
      if (state.readaloudIndex > 0) {
        stopAudio();
        state.readaloudIndex -= 1;
        state.readaloudBeat = null;
        renderReadaloudPage(state.readaloudAuto);
        if (!state.readaloudAuto && isCalmPaceOn()) {
          armCalmGate({ kind: "soft", buttonIds: ["btn-ra-next", "btn-ra-prev"], dotsContainerId: "readaloud-dots", replayFn: () => playCurrentReadaloudPage(false) });
        }
      }
    };
    const goRaNext = (ev) => {
      const targetBtn = (ev && ev.currentTarget && ev.currentTarget.classList) ? ev.currentTarget : document.getElementById("btn-ra-next");
      if (handleCalmGateTap(targetBtn)) return;
      stopAudio();
      if (state.readaloudIndex < state.bookData.spreads.length - 1) {
        state.readaloudIndex += 1;
        state.readaloudBeat = null;
        renderReadaloudPage(state.readaloudAuto);
        if (!state.readaloudAuto && isCalmPaceOn()) {
          armCalmGate({ kind: "soft", buttonIds: ["btn-ra-next", "btn-ra-prev"], dotsContainerId: "readaloud-dots", replayFn: () => playCurrentReadaloudPage(false) });
        }
      } else {
        state.readaloudAuto = false;
        finishActivityWithReveal({ mode: "readaloud" });
      }
    };

    document.getElementById("btn-ra-prev").addEventListener("click", goRaPrev);
    document.getElementById("btn-ra-next").addEventListener("click", goRaNext);
    const topPrevBtn = document.getElementById("btn-ra-prev-top");
    const topNextBtn = document.getElementById("btn-ra-next-top");
    if (topPrevBtn) topPrevBtn.addEventListener("click", goRaPrev);
    if (topNextBtn) topNextBtn.addEventListener("click", goRaNext);

    // Gentle left/right finger swipe on Full Story picture frame
    let raTouchX = null;
    const raFrame = document.getElementById("readaloud-frame");
    raFrame.addEventListener(
      "touchstart",
      (ev) => {
        raDidSwipe = false;
        if (ev.touches && ev.touches.length === 1) raTouchX = ev.touches[0].clientX;
      },
      { passive: true }
    );
    raFrame.addEventListener(
      "touchend",
      (ev) => {
        if (raTouchX === null || !ev.changedTouches || !ev.changedTouches.length) return;
        const dx = ev.changedTouches[0].clientX - raTouchX;
        raTouchX = null;
        if (Math.abs(dx) >= 48) {
          raDidSwipe = true;
          if (raSwipeResetTimer) clearTimeout(raSwipeResetTimer);
          raSwipeResetTimer = setTimeout(() => {
            raDidSwipe = false;
            raSwipeResetTimer = null;
          }, 400);
          if (dx < 0) goRaNext();
          else goRaPrev();
        }
      },
      { passive: true }
    );

    // Unified Calm Speaking Practice bindings (Record + Check + Compare Me -> Narrator)
    document.getElementById("btn-vocab-practice").addEventListener("click", () => {
      stopVocabAutoplay();
      const card = state.vocabCards[state.vocabIndex];
      if (!card) return;
      const target = getActiveVocabTarget(card) || card;
      toggleUnifiedPractice("vocab", {
        mr: target.mr,
        phonetic: target.phonetic,
        audio_slug: target.audio_slug,
      });
    });
    document.getElementById("btn-vocab-compare").addEventListener("click", () => playCompareMeThenNarrator("vocab"));
    document.getElementById("btn-vocab-play-me").addEventListener("click", () => playOwnRecording("vocab"));
    const vocabClose = document.getElementById("btn-vocab-practice-close");
    if (vocabClose) vocabClose.addEventListener("click", () => stopPractice("vocab"));

    document.getElementById("btn-ra-practice").addEventListener("click", () => {
      state.readaloudAuto = false;
      syncAutoplayBtn();
      const sp = state.bookData && state.bookData.spreads[state.readaloudIndex];
      if (!sp) return;
      const lvl = getLevelStory(sp);
      toggleUnifiedPractice("ra", {
        mr: lvl.story_mr,
        phonetic: lvl.story_phonetic,
        audio_slug: lvl.story_audio_slug,
      });
    });
    document.getElementById("btn-ra-compare").addEventListener("click", () => playCompareMeThenNarrator("ra"));
    document.getElementById("btn-ra-play-me").addEventListener("click", () => playOwnRecording("ra"));
    const raClose = document.getElementById("btn-ra-practice-close");
    if (raClose) raClose.addEventListener("click", () => stopPractice("ra"));

    // Book Options Hub buttons (Words | Story | Quiz | Script)
    const hubWords = document.getElementById("hub-btn-words");
    if (hubWords) {
      hubWords.addEventListener("click", () => {
        if (!state.bookData) return;
        state.vocabFilter = "all";
        state.vocabIndex = 0;
        buildVocabDeck();
        syncFilterButtons();
        setView("vocab");
        renderVocabCard(true);
      });
    }
    const hubStory = document.getElementById("hub-btn-story");
    if (hubStory) {
      hubStory.addEventListener("click", () => {
        if (!state.bookData) return;
        openLevelPicker("story");
      });
    }
    const hubQuiz = document.getElementById("hub-btn-quiz");
    if (hubQuiz) {
      hubQuiz.addEventListener("click", () => {
        if (!state.bookData) return;
        openLevelPicker("quiz");
      });
    }
    const hubScript = document.getElementById("hub-btn-script");
    if (hubScript) {
      hubScript.addEventListener("click", () => {
        if (!state.activeLessonMeta) return;
        openScriptLesson(pickPairedScriptForBook(state.activeLessonMeta.id), "book", "letters");
      });
    }
    const hubPlay = document.getElementById("hub-btn-play");
    if (hubPlay) {
      hubPlay.addEventListener("click", () => {
        if (!lessonHasAnyPlay(state.activeLessonMeta)) return;
        openPlayGame();
      });
    }
    const playModeHelperBtn = document.getElementById("btn-play-mode-helper");
    if (playModeHelperBtn) {
      playModeHelperBtn.addEventListener("click", () => switchPlaySubMode("helper"));
    }
    const playModeMemoryBtn = document.getElementById("btn-play-mode-memory");
    if (playModeMemoryBtn) {
      playModeMemoryBtn.addEventListener("click", () => switchPlaySubMode("memory"));
    }
    const playModeStreamBtn = document.getElementById("btn-play-mode-stream");
    if (playModeStreamBtn) {
      playModeStreamBtn.addEventListener("click", () => switchPlaySubMode("stream"));
    }

    // Calm keyboard navigation
    document.addEventListener("keydown", (ev) => {
      if (state.calmCurtainActive) {
        ev.preventDefault();
        return;
      }
      const lpModal = document.getElementById("level-picker-modal");
      if (ev.key === "Escape" && lpModal && !lpModal.classList.contains("hidden")) {
        closeLevelPicker();
        return;
      }
      if (ev.key === "Escape" && state.readaloudFullscreen) {
        exitReadaloudFullscreen();
        return;
      }
      if (
        window.MayaLeoJourney &&
        typeof window.MayaLeoJourney.hasOpenModal === "function" &&
        window.MayaLeoJourney.hasOpenModal()
      ) {
        return;
      }
      if (state.view === "vocab") {
        if (ev.key === "ArrowRight") document.getElementById("btn-vocab-next").click();
        if (ev.key === "ArrowLeft") document.getElementById("btn-vocab-prev").click();
      } else if (state.view === "story") {
        if (ev.key === "ArrowRight") document.getElementById("btn-story-next").click();
        if (ev.key === "ArrowLeft") document.getElementById("btn-story-prev").click();
      } else if (state.view === "readaloud") {
        if (ev.key === "ArrowRight") document.getElementById("btn-ra-next").click();
        if (ev.key === "ArrowLeft") document.getElementById("btn-ra-prev").click();
      }
    });
  }

  function refreshCurrentView() {
    document.body.classList.toggle("hide-phonetic", !state.showPhonetic);
    document.body.classList.toggle("hide-english", !state.showEnglish);
    if (state.view === "vocab") renderVocabCard(false, false, { preserveSide: true });
    else if (state.view === "script") renderScriptView(false);
    else if (state.view === "story") renderStoryPage(false);
    else if (state.view === "readaloud") renderReadaloudPage(false);
    else if (state.view === "complete") renderComplete({ ...(state.lastCompleteSummary || {}), isRerender: true });
    if (window.MayaLeoPlay && typeof window.MayaLeoPlay.refreshDisplayPrefs === "function") {
      window.MayaLeoPlay.refreshDisplayPrefs();
    }
    if (window.MayaLeoMemory && typeof window.MayaLeoMemory.refreshDisplayPrefs === "function") {
      window.MayaLeoMemory.refreshDisplayPrefs();
    }
    if (window.MayaLeoStream && typeof window.MayaLeoStream.refreshDisplayPrefs === "function") {
      window.MayaLeoStream.refreshDisplayPrefs();
    }
    if (window.MayaLeoJourney && typeof window.MayaLeoJourney.refreshDisplayPrefs === "function") {
      window.MayaLeoJourney.refreshDisplayPrefs();
    }
  }

  init();
})();
