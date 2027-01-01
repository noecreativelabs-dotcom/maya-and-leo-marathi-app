/* ==========================================================================
   Maya and Leo Learn Marathi — Calm Word Stream (शब्द नदी) Game Engine
   Watercolor picture at the riverbank + one origami paper boat word card
   gliding gently across the stream at a time (Marathi script + audio).
   $0 client-side engine reusing each book's existing book_data.json,
   vocab card watercolor artwork, and Marathi word MP3 narration.
   Supports BOTH static web hosting AND single-file standalone preview mode
   (via window.__STANDALONE_BUNDLE__).
   ========================================================================== */

(function () {
  "use strict";

  const PREFS_STORAGE_KEY = "maya_leo_marathi_stream_prefs_v1";
  const WORDS_PER_ROUND = 6;
  const REVIEW_COUNT_PER_ROUND = 2;
  const PACE_PRESETS = {
    slow: 5600,   // Gentle 5.6s glide
    normal: 4200, // Default steady 4.2s glide (-1.4s vs 5.6s)
    fast: 3400,   // Lively 3.4s glide (-2.2s vs 5.6s)
  };
  const WORD_REPEAT_GAP_MS = 2000; // Repeat boat word once after 2s
  const INTER_BOAT_BREATH_MS = 450; // Quiet water pause between boats
  const CATCH_CELEBRATE_MS = 1150; // Warm golden pause before next picture
  const FINISH_DELAY_MS = 1000;
  const WRONG_EXIT_BOOST = 1.5; // Gently drifts faded wrong boat onward
  const PULSE_MS = 550;

  // Calm storybook paper-boat tints (all high-contrast with warm dark ink)
  const BOAT_PALETTES = [
    {
      name: "cream-gold",
      sailBg: "#FFFDF7",
      sailBorder: "#D9AD5B",
      hullTop: "#F8E9C8",
      hullBottom: "#E7C582",
      hullStroke: "#B98839",
      trim: "#C9933B",
    },
    {
      name: "sage-mist",
      sailBg: "#F9FCF7",
      sailBorder: "#8CB39A",
      hullTop: "#E2EFE2",
      hullBottom: "#BDD6BF",
      hullStroke: "#5E8664",
      trim: "#6B9471",
    },
    {
      name: "warm-petal",
      sailBg: "#FFFBF8",
      sailBorder: "#DDA186",
      hullTop: "#F7E2D6",
      hullBottom: "#E4BAA5",
      hullStroke: "#B57357",
      trim: "#C38064",
    },
    {
      name: "soft-sky",
      sailBg: "#F8FCFD",
      sailBorder: "#8EB4C2",
      hullTop: "#DFEEF3",
      hullBottom: "#BBD5DF",
      hullStroke: "#5C8594",
      trim: "#6B96A6",
    },
  ];

  const SVG_RIVER_SCENE =
    '<svg class="stream-river-svg" viewBox="0 0 600 180" preserveAspectRatio="none" aria-hidden="true">' +
    "<defs>" +
    '<linearGradient id="sn-water-grad" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#E7F1ED" stop-opacity="0.95"/>' +
    '<stop offset="32%" stop-color="#D4E8E5" stop-opacity="0.98"/>' +
    '<stop offset="72%" stop-color="#C8E1DF" stop-opacity="0.98"/>' +
    '<stop offset="100%" stop-color="#DCEBE6" stop-opacity="0.95"/>' +
    "</linearGradient>" +
    '<linearGradient id="sn-bank-top" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#FAF4E6"/>' +
    '<stop offset="100%" stop-color="#EDE6D3"/>' +
    "</linearGradient>" +
    '<linearGradient id="sn-bank-bot" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0%" stop-color="#EAE3CF"/>' +
    '<stop offset="100%" stop-color="#F8F1E3"/>' +
    "</linearGradient>" +
    "</defs>" +
    '<rect x="0" y="0" width="600" height="180" fill="url(#sn-water-grad)"/>' +
    // Soft top bank curve
    '<path d="M0 0 H600 V24 Q480 34 360 22 T120 26 Q55 29 0 21 Z" fill="url(#sn-bank-top)"/>' +
    '<path d="M0 21 Q55 29 120 26 T360 22 Q480 34 600 24" fill="none" stroke="#C9D6BF" stroke-width="2" opacity="0.7"/>' +
    // Soft bottom bank curve
    '<path d="M0 158 Q110 148 240 159 T480 154 Q545 151 600 158 V180 H0 Z" fill="url(#sn-bank-bot)"/>' +
    '<path d="M0 158 Q110 148 240 159 T480 154 Q545 151 600 158" fill="none" stroke="#C9D6BF" stroke-width="2" opacity="0.7"/>' +
    // Gentle watercolor water shimmer lines
    '<g class="stream-ripples" fill="none" stroke="#FFFFFF" stroke-linecap="round" opacity="0.55">' +
    '<path d="M36 58 Q74 52 112 58" stroke-width="2.2"/>' +
    '<path d="M210 48 Q254 43 298 48" stroke-width="1.8"/>' +
    '<path d="M415 62 Q465 56 515 62" stroke-width="2"/>' +
    '<path d="M95 108 Q145 102 195 108" stroke-width="2.2"/>' +
    '<path d="M315 118 Q368 112 420 118" stroke-width="1.9"/>' +
    '<path d="M485 104 Q530 99 572 104" stroke-width="1.8"/>' +
    '<path d="M165 138 Q210 133 255 138" stroke-width="1.6"/>' +
    '<path d="M392 140 Q435 135 478 140" stroke-width="1.6"/>' +
    "</g>" +
    // Tiny calm riverbank reeds & lotus pads (quiet corners)
    '<g opacity="0.75">' +
    '<ellipse cx="42" cy="154" rx="14" ry="5.5" fill="#9BB998"/>' +
    '<path d="M42 154 L53 151" stroke="#D4E8E5" stroke-width="1.5"/>' +
    '<circle cx="28" cy="150" r="3.4" fill="#E8B8A4"/>' +
    '<ellipse cx="556" cy="27" rx="13" ry="5" fill="#9BB998"/>' +
    '<path d="M556 27 L546 25" stroke="#D4E8E5" stroke-width="1.4"/>' +
    '<path d="M565 162 Q568 145 574 139" stroke="#7E9E7A" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M572 164 Q578 148 585 144" stroke="#93B28E" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
    '<path d="M22 24 Q26 11 32 7" stroke="#7E9E7A" stroke-width="1.8" fill="none" stroke-linecap="round"/>' +
    "</g>" +
    "</svg>";

  const SVG_SPEAKER_ICON =
    '<svg class="stream-spk-svg" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">' +
    '<path d="M4.5 9.5H8.5L13.5 5.2V18.8L8.5 14.5H4.5C3.7 14.5 3 13.8 3 13V11C3 10.2 3.7 9.5 4.5 9.5Z" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M16.4 8.8C18.1 10.4 18.1 13.6 16.4 15.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>' +
    '<path d="M19 6.4C21.8 9.2 21.8 14.8 19 17.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.72"/>' +
    "</svg>";

  function buildPaperBoatSvg(pal) {
    return (
      '<svg class="stream-boat-svg" viewBox="0 0 180 62" preserveAspectRatio="none" fill="none" aria-hidden="true">' +
      // Soft water shadow / wake ripple under hull
      '<ellipse cx="90" cy="54" rx="64" ry="5.5" fill="#89B3B2" opacity="0.28"/>' +
      '<path d="M22 53 Q56 58 90 54 T158 53" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity="0.65"/>' +
      // Origami paper boat mast/peak peeking cleanly behind card
      `<path d="M90 4 L112 24 H68 Z" fill="${pal.hullTop}" stroke="${pal.hullStroke}" stroke-width="1.6" stroke-linejoin="round"/>` +
      // Origami folded hull (left & right bow facets)
      `<path d="M12 24 H168 L142 50 H38 L12 24 Z" fill="${pal.hullTop}" stroke="${pal.hullStroke}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<path d="M90 24 H168 L142 50 H90 V24 Z" fill="${pal.hullBottom}" opacity="0.72"/>` +
      // Center origami fold triangle
      `<path d="M62 24 L90 48 L118 24" fill="${pal.sailBg}" opacity="0.65" stroke="${pal.hullStroke}" stroke-width="1.4" stroke-linejoin="round"/>` +
      // Outer hull rim highlight
      `<path d="M14 25 H166" stroke="#FFFFFF" stroke-width="1.2" opacity="0.75"/>` +
      "</svg>"
    );
  }

  const streamState = {
    open: false,
    ctx: null,
    lessonId: null,
    seenLessonId: null,
    lessonBookNumber: 0,
    assetBase: "",
    appVersion: "3.24.0",
    pace: "normal", // "slow" (5.6s) | "normal" (4.2s) | "fast" (3.4s)
    currentWords: [],
    previousWordsCache: {}, // { [bookId]: word[] }
    previousBooks: [], // [{ bookId, bookNumber, words }]
    previousBooksLoaded: false,
    loadToken: 0,
    seenCurrentNorms: new Set(),
    seenReviewUids: new Set(),
    lastRoundCurrentNorms: new Set(),
    lastRoundReviewUids: new Set(),
    roundNum: 1,
    roundWords: [],
    targetIndex: 0,
    caughtCount: 0,
    totalTargets: 0,
    phase: "play", // "play" | "caught" | "finish"
    paused: false,
    boatQueue: [],
    activeBoat: null, // { id, word, isTarget, paletteIdx, t, durationMs, spoken, speakCount, elapsedSinceSpeakMs, repeatDone, missed, caught, el }
    boatCounter: 0,
    rafId: null,
    lastRafTs: 0,
    reducedMotion: false,
    roundNewLeafKeys: [],
    roundShimmerKeys: [],
    lastKnownTreeTotal: null,
    audio: null,
    audioToken: 0,
    timers: [],
    visHandlerBound: false,
  };

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeMrKey(mr) {
    return String(mr == null ? "" : mr)
      .replace(/[!?.।,;:"'“”‘’]+/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function withVer(url) {
    if (!url || /^(data:|blob:)/i.test(url)) return url;
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}v=${streamState.appVersion}`;
  }

  function joinAssetPath(base, relPath) {
    if (!relPath) return "";
    if (/^(data:|blob:|https?:|\/)/i.test(relPath)) return relPath;
    if (!base) return relPath;
    return base.endsWith("/") ? `${base}${relPath}` : `${base}/${relPath}`;
  }

  function resolveWordAsset(word, relPath) {
    if (!word || !relPath) return "";
    const bundle = window.__STANDALONE_BUNDLE__;
    const key = `${word.bookId}::${relPath}`;
    if (bundle && bundle.assets && bundle.assets[key]) {
      return bundle.assets[key];
    }
    return withVer(joinAssetPath(word.assetBase, relPath));
  }

  function resolveBookPraiseAudio() {
    const relPath = "assets/audio/ui_shabbas.mp3";
    const bundle = window.__STANDALONE_BUNDLE__;
    const key = `${streamState.lessonId}::${relPath}`;
    if (bundle && bundle.assets && bundle.assets[key]) {
      return bundle.assets[key];
    }
    return withVer(joinAssetPath(streamState.assetBase, relPath));
  }

  function loadPacePref() {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Object.prototype.hasOwnProperty.call(PACE_PRESETS, parsed.pace)) {
          return parsed.pace;
        }
      }
    } catch (_) {}
    return isCalmPaceOn() ? "slow" : "normal";
  }

  function savePacePref(pace) {
    const valid = Object.prototype.hasOwnProperty.call(PACE_PRESETS, pace) ? pace : "normal";
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify({ pace: valid }));
    } catch (_) {}
  }

  function addTimer(fn, ms) {
    const id = setTimeout(() => {
      streamState.timers = streamState.timers.filter((t) => t !== id);
      fn();
    }, ms);
    streamState.timers.push(id);
    return id;
  }

  function clearTimers() {
    streamState.timers.forEach((id) => clearTimeout(id));
    streamState.timers = [];
  }

  function stopRaf() {
    if (streamState.rafId !== null) {
      cancelAnimationFrame(streamState.rafId);
      streamState.rafId = null;
    }
    streamState.lastRafTs = 0;
  }

  function isSoundOn() {
    if (streamState.ctx && typeof streamState.ctx.isSoundOn === "function") {
      return Boolean(streamState.ctx.isSoundOn());
    }
    return true;
  }

  function isCalmPaceOn() {
    try {
      if (streamState.ctx && typeof streamState.ctx.isCalmPaceOn === "function") {
        return Boolean(streamState.ctx.isCalmPaceOn());
      }
      const p = window.MayaLeoJourney?.getActiveProfile?.();
      const pace = p && p.prefs && p.prefs.calmPace;
      return pace === "gentle" || pace === "full";
    } catch (_) {
      return false;
    }
  }

  function getGlideDurationMs() {
    return PACE_PRESETS[streamState.pace] || PACE_PRESETS.normal;
  }

  function stopMainAudio() {
    try {
      if (streamState.ctx && typeof streamState.ctx.stopMainAudio === "function") {
        streamState.ctx.stopMainAudio();
      }
    } catch (_) {}
  }

  function stopAudio() {
    streamState.audioToken += 1;
    if (streamState.audio) {
      const a = streamState.audio;
      streamState.audio = null;
      a._cancelled = true;
      try {
        a.pause();
        a.currentTime = 0;
      } catch (_) {}
    }
    const stage = document.getElementById("stream-stage");
    if (stage) {
      stage.querySelectorAll(".is-speaking").forEach((el) => el.classList.remove("is-speaking"));
    }
  }

  function playAudioUrl(src, triggerEl) {
    stopMainAudio();
    stopAudio();
    if (!src || !isSoundOn()) return false;

    const tok = streamState.audioToken;
    const audio = new Audio(src);
    audio._cancelled = false;
    streamState.audio = audio;
    if (triggerEl) triggerEl.classList.add("is-speaking");

    const cleanup = () => {
      if (audio._cancelled || streamState.audioToken !== tok) return;
      if (triggerEl) triggerEl.classList.remove("is-speaking");
      if (streamState.audio === audio) streamState.audio = null;
    };

    audio.addEventListener("ended", cleanup);
    audio.addEventListener("error", cleanup);

    try {
      const p = audio.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          cleanup();
        });
      }
    } catch (_) {
      cleanup();
    }
    return true;
  }

  function playWordAudio(word, triggerEl) {
    if (!word) return false;
    return playAudioUrl(resolveWordAsset(word, word.audioRel), triggerEl);
  }

  function syncBodyDisplayVisibility() {
    if (!streamState.ctx || typeof streamState.ctx.getDisplayPrefs !== "function") return;
    const prefs = streamState.ctx.getDisplayPrefs() || {};
    document.body.classList.toggle("hide-phonetic", prefs.showPhonetic === false);
    document.body.classList.toggle("hide-english", prefs.showEnglish === false);
  }

  function shuffleCopy(list) {
    const arr = (list || []).slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function pulseElement(el) {
    if (!el) return;
    el.classList.remove("is-pulse");
    void el.offsetWidth;
    el.classList.add("is-pulse");
    addTimer(() => el.classList.remove("is-pulse"), PULSE_MS);
  }

  function extractStreamWords(bookData, lessonMeta) {
    const meta = lessonMeta || {};
    const bookId = meta.id || "";
    const bookNumber = Number(meta.book_number || 0);
    const bookTitleMr = meta.title_mr || "";
    const assetBase = meta.asset_base || (bookId ? `../projects/${bookId}/` : "");
    const allowList = Array.isArray(meta.stream_word_slugs)
      ? meta.stream_word_slugs
      : Array.isArray(meta.memory_word_slugs)
        ? meta.memory_word_slugs
        : null;
    const allowSlugs = allowList ? new Set(allowList) : null;
    const skipSlugs = new Set(
      Array.isArray(meta.memory_skip_slugs) ? meta.memory_skip_slugs : []
    );
    const seenNorms = new Set();
    const out = [];

    const addCandidate = (w) => {
      if (
        !w ||
        typeof w !== "object" ||
        w.skip_vocab === true ||
        !w.mr ||
        !w.audio_slug ||
        !w.vocab_card_image ||
        skipSlugs.has(w.audio_slug) ||
        (allowSlugs && !allowSlugs.has(w.audio_slug))
      ) {
        return;
      }
      const normMr = normalizeMrKey(w.mr);
      if (!normMr || seenNorms.has(normMr)) return;
      seenNorms.add(normMr);
      out.push({
        uid: `${bookId}::${w.audio_slug}`,
        bookId,
        bookNumber,
        bookTitleMr,
        assetBase,
        audioSlug: w.audio_slug,
        audioRel: `assets/audio/${w.audio_slug}.mp3`,
        imageRel: w.vocab_card_image,
        mr: w.mr,
        normMr,
        phonetic: w.phonetic || "",
        en: w.en || "",
      });
    };

    const spreads = Array.isArray(bookData && bookData.spreads) ? bookData.spreads : [];
    spreads.forEach((sp) => {
      if (!sp || typeof sp !== "object") return;
      if (sp.routine_word && typeof sp.routine_word === "object") {
        addCandidate(sp.routine_word);
        if (sp.routine_word.opposite_word && typeof sp.routine_word.opposite_word === "object") {
          addCandidate(sp.routine_word.opposite_word);
        }
      }
      if (sp.comedy_word && typeof sp.comedy_word === "object") {
        addCandidate(sp.comedy_word);
        if (sp.comedy_word.opposite_word && typeof sp.comedy_word.opposite_word === "object") {
          addCandidate(sp.comedy_word.opposite_word);
        }
      }
    });

    return out;
  }

  function pickUniqueFromPool(pool, count, seenSet, keyFn, avoidKeysSet, excludeNormsSet) {
    if (count <= 0 || !Array.isArray(pool) || !pool.length) return [];

    // Deduplicate eligible entries by normMr after shuffling for cross-book fairness.
    const eligible = [];
    const seenEligibleNorms = new Set();
    shuffleCopy(pool).forEach((w) => {
      if (!w || excludeNormsSet.has(w.normMr) || seenEligibleNorms.has(w.normMr)) return;
      seenEligibleNorms.add(w.normMr);
      eligible.push(w);
    });

    if (!eligible.length) return [];
    const need = Math.min(count, eligible.length);
    const unseen = eligible.filter((w) => !seenSet.has(keyFn(w)));
    const picked = [];
    const pickedNorms = new Set();

    const take = (w) => {
      if (picked.length >= need || pickedNorms.has(w.normMr)) return;
      picked.push(w);
      pickedNorms.add(w.normMr);
    };

    if (unseen.length >= need) {
      unseen.forEach(take);
    } else {
      unseen.forEach(take);
      seenSet.clear();

      const fresh = eligible.filter((w) => !pickedNorms.has(w.normMr) && !avoidKeysSet.has(keyFn(w)));
      fresh.forEach(take);

      if (picked.length < need) {
        const fallback = eligible.filter((w) => !pickedNorms.has(w.normMr));
        fallback.forEach(take);
      }
    }

    picked.forEach((w) => {
      seenSet.add(keyFn(w));
    });
    return picked;
  }

  function selectRoundWords(roundNum) {
    const rNum = Number(roundNum) || 1;
    const currentPool = streamState.currentWords;

    const needsFill = currentPool.length < WORDS_PER_ROUND;
    const reviewCandidates = [];
    if ((rNum >= 2 || needsFill) && streamState.previousBooks.length > 0) {
      streamState.previousBooks.forEach((b) => {
        if (b.bookNumber < streamState.lessonBookNumber && Array.isArray(b.words)) {
          b.words.forEach((w) => reviewCandidates.push(w));
        }
      });
    }

    const totalTarget = Math.min(WORDS_PER_ROUND, currentPool.length + reviewCandidates.length);
    if (totalTarget === 0) return [];
    let currentPicked = [];
    let reviewPicked = [];
    const usedNorms = new Set();

    if (needsFill) {
      const currentCap =
        rNum === 1
          ? currentPool.length
          : Math.min(WORDS_PER_ROUND - REVIEW_COUNT_PER_ROUND, currentPool.length);

      currentPicked = pickUniqueFromPool(
        currentPool,
        currentCap,
        streamState.seenCurrentNorms,
        (w) => w.normMr,
        streamState.lastRoundCurrentNorms,
        usedNorms
      );
      currentPicked.forEach((w) => usedNorms.add(w.normMr));

      const reviewNeed = Math.max(0, totalTarget - currentPicked.length);
      if (reviewNeed > 0 && reviewCandidates.length > 0) {
        reviewPicked = pickUniqueFromPool(
          reviewCandidates,
          reviewNeed,
          streamState.seenReviewUids,
          (w) => w.uid,
          streamState.lastRoundReviewUids,
          usedNorms
        );
        reviewPicked.forEach((w) => usedNorms.add(w.normMr));
      }

      if (currentPicked.length + reviewPicked.length < totalTarget) {
        const deficit = totalTarget - (currentPicked.length + reviewPicked.length);
        const filler = pickUniqueFromPool(
          currentPool,
          deficit,
          streamState.seenCurrentNorms,
          (w) => w.normMr,
          streamState.lastRoundCurrentNorms,
          usedNorms
        );
        filler.forEach((w) => {
          usedNorms.add(w.normMr);
          currentPicked.push(w);
        });
      }
    } else if (rNum >= 2 && reviewCandidates.length > 0) {
      const initialCurrentTarget = Math.max(0, totalTarget - REVIEW_COUNT_PER_ROUND);
      currentPicked = pickUniqueFromPool(
        currentPool,
        Math.min(initialCurrentTarget, currentPool.length),
        streamState.seenCurrentNorms,
        (w) => w.normMr,
        streamState.lastRoundCurrentNorms,
        usedNorms
      );
      currentPicked.forEach((w) => usedNorms.add(w.normMr));

      const maxReview = Math.min(REVIEW_COUNT_PER_ROUND, Math.max(0, totalTarget - currentPicked.length));
      reviewPicked = pickUniqueFromPool(
        reviewCandidates,
        maxReview,
        streamState.seenReviewUids,
        (w) => w.uid,
        streamState.lastRoundReviewUids,
        usedNorms
      );
      reviewPicked.forEach((w) => usedNorms.add(w.normMr));

      if (currentPicked.length + reviewPicked.length < totalTarget) {
        const deficit = totalTarget - (currentPicked.length + reviewPicked.length);
        const filler = pickUniqueFromPool(
          currentPool,
          deficit,
          streamState.seenCurrentNorms,
          (w) => w.normMr,
          streamState.lastRoundCurrentNorms,
          usedNorms
        );
        filler.forEach((w) => {
          usedNorms.add(w.normMr);
          currentPicked.push(w);
        });
      }
    } else {
      currentPicked = pickUniqueFromPool(
        currentPool,
        Math.min(WORDS_PER_ROUND, currentPool.length),
        streamState.seenCurrentNorms,
        (w) => w.normMr,
        streamState.lastRoundCurrentNorms,
        usedNorms
      );
    }

    streamState.lastRoundCurrentNorms = new Set(currentPicked.map((w) => w.normMr));
    streamState.lastRoundReviewUids = new Set(reviewPicked.map((w) => w.uid));

    const taggedCurrent = currentPicked.map((w) => Object.assign({}, w, { isReview: false }));
    const taggedReview = reviewPicked.map((w) => Object.assign({}, w, { isReview: true }));
    return shuffleCopy(taggedCurrent.concat(taggedReview));
  }

  async function loadPreviousBooks(currentLesson, allLessons, tok) {
    const curBookNum = Number(currentLesson && currentLesson.book_number) || 0;
    const earlier = (Array.isArray(allLessons) ? allLessons : [])
      .filter(
        (other) =>
          other &&
          other.status === "available" &&
          other.id !== currentLesson.id &&
          Number(other.book_number) > 0 &&
          Number(other.book_number) < curBookNum &&
          !(Array.isArray(other.memory_word_slugs) && other.memory_word_slugs.length === 0) &&
          !(Array.isArray(other.stream_word_slugs) && other.stream_word_slugs.length === 0) &&
          (other.stream_enabled === true ||
            other.memory_enabled === true ||
            (Array.isArray(other.memory_word_slugs) && other.memory_word_slugs.length > 0))
      )
      .sort((a, b) => Number(a.book_number) - Number(b.book_number));

    if (!earlier.length) {
      if (streamState.lessonId === currentLesson.id && streamState.loadToken === tok) {
        streamState.previousBooks = [];
        streamState.previousBooksLoaded = true;
      }
      return [];
    }

    const bundle = window.__STANDALONE_BUNDLE__;
    const results = await Promise.allSettled(
      earlier.map(async (other) => {
        if (streamState.previousWordsCache[other.id]) {
          return {
            bookId: other.id,
            bookNumber: Number(other.book_number) || 0,
            words: streamState.previousWordsCache[other.id],
          };
        }

        let data = null;
        if (bundle && bundle.books && bundle.books[other.id]) {
          data = bundle.books[other.id];
        } else if (other.data_path) {
          const resp = await fetch(withVer(other.data_path));
          if (!resp.ok) throw new Error(`Failed to fetch ${other.id} (${resp.status})`);
          data = await resp.json();
        } else {
          return null;
        }

        const words = extractStreamWords(data, other);
        streamState.previousWordsCache[other.id] = words;
        return {
          bookId: other.id,
          bookNumber: Number(other.book_number) || 0,
          words,
        };
      })
    );

    const loaded = results
      .filter((r) => r.status === "fulfilled" && r.value && Array.isArray(r.value.words))
      .map((r) => r.value);

    if (streamState.lessonId === currentLesson.id && streamState.loadToken === tok) {
      streamState.previousBooks = loaded;
      streamState.previousBooksLoaded = true;
    }
    return loaded;
  }

  function getDistractorPool(targetWord) {
    const combined = streamState.currentWords.slice();
    if (
      streamState.currentWords.length < 8 ||
      streamState.roundNum >= 2 ||
      (targetWord && targetWord.isReview)
    ) {
      streamState.previousBooks.forEach((b) => {
        if (b.bookNumber < streamState.lessonBookNumber && Array.isArray(b.words)) {
          b.words.forEach((w) => combined.push(w));
        }
      });
    }

    const seenNorms = new Set();
    const out = [];
    combined.forEach((w) => {
      if (!w || !w.normMr) return;
      if (targetWord && w.normMr === targetWord.normMr) return;
      if (seenNorms.has(w.normMr)) return;
      seenNorms.add(w.normMr);
      out.push(w);
    });
    return out;
  }

  function buildBoatQueueForTarget(targetWord) {
    const distractorsPool = shuffleCopy(getDistractorPool(targetWord));
    // Mix 2 or 3 distractors so the child practices waiting and listening without fatigue
    const distractorCount = Math.min(
      distractorsPool.length,
      Math.random() < 0.55 ? 2 : 3
    );
    const chosenDistractors = distractorsPool.slice(0, distractorCount);

    // Weighted slot so target isn't always first or always last
    const totalSlots = chosenDistractors.length + 1;
    let targetSlot = 0;
    const r = Math.random();
    if (totalSlots === 4) {
      if (r < 0.18) targetSlot = 0;
      else if (r < 0.56) targetSlot = 1;
      else if (r < 0.86) targetSlot = 2;
      else targetSlot = 3;
    } else if (totalSlots === 3) {
      if (r < 0.22) targetSlot = 0;
      else if (r < 0.68) targetSlot = 1;
      else targetSlot = 2;
    } else {
      targetSlot = Math.floor(Math.random() * totalSlots);
    }

    const queue = [];
    let dIdx = 0;
    for (let i = 0; i < totalSlots; i += 1) {
      if (i === targetSlot) {
        queue.push({ word: targetWord, isTarget: true });
      } else if (dIdx < chosenDistractors.length) {
        queue.push({ word: chosenDistractors[dIdx], isTarget: false });
        dIdx += 1;
      }
    }
    return queue;
  }

  function pickFreshDistractor(targetWord, avoidNorm) {
    const pool = getDistractorPool(targetWord);
    const candidates = shuffleCopy(pool.filter((w) => w.normMr !== avoidNorm));
    if (candidates.length) return candidates[0];
    return pool[0] || targetWord;
  }

  function getTotalWordTreeLeaves() {
    try {
      const j = window.MayaLeoJourney;
      if (j && typeof j.getWordTreeStats === "function") {
        const st = j.getWordTreeStats();
        if (st && typeof st.totalLeaves === "number") return st.totalLeaves;
        if (st && typeof st.total === "number") return st.total;
      }
      if (j && typeof j.getWordTreeLeaves === "function") {
        const arr = j.getWordTreeLeaves();
        if (Array.isArray(arr)) return arr.length;
        if (arr && typeof arr === "object") return Object.keys(arr).length;
      }
      if (j && typeof j.getWordTreeCount === "function") {
        const c = j.getWordTreeCount();
        if (typeof c === "number") return c;
      }
    } catch (_) {}
    if (typeof streamState.lastKnownTreeTotal === "number") {
      return streamState.lastKnownTreeTotal;
    }
    return streamState.roundNewLeafKeys.length + streamState.roundShimmerKeys.length;
  }

  function renderTopBarHtml() {
    const pauseLabel = streamState.paused ? "Resume" : "Pause";
    const pauseAria = streamState.paused ? "Resume Word Stream" : "Pause Word Stream";
    const pauseIcon = streamState.paused ? "&#9654;" : "&#10074;&#10074;";
    const paceButtons = [
      { id: "slow", label: "Slow" },
      { id: "normal", label: "Normal" },
      { id: "fast", label: "Fast" },
    ]
      .map((opt) => {
        const active = streamState.pace === opt.id;
        return (
          `<button type="button" class="stream-pace-btn${active ? " is-active" : ""}" data-stream-pace="${opt.id}" aria-pressed="${active ? "true" : "false"}">` +
          `${opt.label}</button>`
        );
      })
      .join("");
    return (
      '<div class="stream-topbar">' +
      `<span class="stream-counter" id="stream-counter">${streamState.caughtCount} / ${streamState.totalTargets} <span class="stream-counter-lbl">शब्द</span></span>` +
      `<div class="stream-pace-toggle" role="group" aria-label="Boat speed">${paceButtons}</div>` +
      '<button type="button" class="stream-pause-btn" id="stream-pause-btn" aria-label="' +
      pauseAria +
      '" aria-pressed="' +
      (streamState.paused ? "true" : "false") +
      '">' +
      `<span class="stream-pause-ico" aria-hidden="true">${pauseIcon}</span>` +
      `<span class="stream-pause-txt">${pauseLabel}</span>` +
      "</button>" +
      "</div>"
    );
  }

  function updateCounterAndDots() {
    const counter = document.getElementById("stream-counter");
    if (counter) {
      counter.innerHTML = `${streamState.caughtCount} / ${streamState.totalTargets} <span class="stream-counter-lbl">शब्द</span>`;
    }
    const dotsWrap = document.getElementById("stream-dots");
    if (dotsWrap) {
      dotsWrap.querySelectorAll(".stream-dot").forEach((dot, i) => {
        dot.classList.toggle("is-done", i < streamState.caughtCount);
        dot.classList.toggle("is-current", i === streamState.targetIndex && streamState.phase !== "finish");
      });
    }
  }

  function syncPauseButton() {
    const btn = document.getElementById("stream-pause-btn");
    if (!btn) return;
    btn.classList.toggle("is-paused", streamState.paused);
    btn.setAttribute("aria-pressed", streamState.paused ? "true" : "false");
    btn.setAttribute("aria-label", streamState.paused ? "Resume Word Stream" : "Pause Word Stream");
    const ico = btn.querySelector(".stream-pause-ico");
    const txt = btn.querySelector(".stream-pause-txt");
    if (ico) ico.innerHTML = streamState.paused ? "&#9654;" : "&#10074;&#10074;";
    if (txt) txt.textContent = streamState.paused ? "Resume" : "Pause";
  }

  function setStreamPace(nextPace) {
    if (!Object.prototype.hasOwnProperty.call(PACE_PRESETS, nextPace)) return;
    streamState.pace = nextPace;
    savePacePref(nextPace);
    if (streamState.activeBoat) {
      streamState.activeBoat.durationMs = getGlideDurationMs();
    }
    const stage = document.getElementById("stream-stage");
    if (stage) {
      stage.querySelectorAll("[data-stream-pace]").forEach((btn) => {
        const active = btn.dataset.streamPace === nextPace;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }
  }

  function renderPlayShell() {
    const stage = document.getElementById("stream-stage");
    if (!stage) return;

    syncBodyDisplayVisibility();

    if (!streamState.roundWords.length) {
      stage.innerHTML =
        '<div class="stream-empty">No Word Stream cards are ready for this book yet.</div>';
      return;
    }

    const dotsHtml = streamState.roundWords
      .map((_, i) => {
        const cls =
          i < streamState.caughtCount
            ? "stream-dot is-done"
            : i === streamState.targetIndex
              ? "stream-dot is-current"
              : "stream-dot";
        return `<span class="${cls}" aria-hidden="true"></span>`;
      })
      .join("");

    stage.innerHTML =
      renderTopBarHtml() +
      '<div class="stream-bank-zone">' +
      '<p class="stream-prompt-line"><span class="mr-serif">योग्य शब्दाची नाव पकडा!</span> <span class="stream-prompt-en">&middot; Catch the matching boat</span></p>' +
      '<button type="button" class="stream-target-card" id="stream-target-card" aria-label="Tap to hear the target Marathi word">' +
      '<span class="stream-target-img-wrap">' +
      '<img class="stream-target-img" id="stream-target-img" src="" alt="" draggable="false" />' +
      "</span>" +
      '<span class="stream-review-pill hidden" id="stream-review-pill"></span>' +
      `<span class="stream-target-hear-pill" aria-hidden="true">${SVG_SPEAKER_ICON} <span class="mr-serif">ऐका</span> &middot; Hear</span>` +
      '<span class="stream-caught-badge hidden" id="stream-caught-badge" aria-live="polite"></span>' +
      "</button>" +
      `<div class="stream-dots" id="stream-dots" aria-hidden="true">${dotsHtml}</div>` +
      "</div>" +
      '<div class="stream-river-zone" id="stream-river-zone">' +
      SVG_RIVER_SCENE +
      '<div class="stream-water-track" id="stream-water-track" aria-live="polite"></div>' +
      "</div>";

    const targetBtn = document.getElementById("stream-target-card");
    if (targetBtn) {
      targetBtn.addEventListener("click", () => {
        const target = streamState.roundWords[streamState.targetIndex];
        if (!target) return;
        if (streamState.activeBoat) {
          streamState.activeBoat.repeatDone = true;
        }
        pulseElement(targetBtn);
        playWordAudio(target, targetBtn);
      });
    }

    stage.querySelectorAll("[data-stream-pace]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setStreamPace(btn.dataset.streamPace);
      });
    });

    const pauseBtn = document.getElementById("stream-pause-btn");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        if (!streamState.open || streamState.phase === "finish") return;
        togglePaused(!streamState.paused);
      });
    }
  }

  function updateTargetDisplay(targetWord) {
    const cardBtn = document.getElementById("stream-target-card");
    const imgEl = document.getElementById("stream-target-img");
    const badgeEl = document.getElementById("stream-caught-badge");
    const reviewEl = document.getElementById("stream-review-pill");
    if (cardBtn) {
      cardBtn.classList.remove("is-caught", "is-speaking", "is-pulse");
      cardBtn.classList.add("is-fresh");
      addTimer(() => cardBtn.classList.remove("is-fresh"), 360);
    }
    if (imgEl && targetWord) {
      imgEl.src = resolveWordAsset(targetWord, targetWord.imageRel);
      imgEl.alt = "";
    }
    if (reviewEl) {
      if (targetWord && targetWord.isReview && targetWord.bookNumber) {
        reviewEl.textContent = `Book ${targetWord.bookNumber}`;
        reviewEl.classList.remove("hidden");
      } else {
        reviewEl.textContent = "";
        reviewEl.classList.add("hidden");
      }
    }
    if (badgeEl) {
      badgeEl.classList.add("hidden");
      badgeEl.innerHTML = "";
    }
    updateCounterAndDots();
  }

  function clearActiveBoatDom() {
    const track = document.getElementById("stream-water-track");
    if (track) track.innerHTML = "";
    streamState.activeBoat = null;
  }

  function createBoatElement(boat) {
    const pal = BOAT_PALETTES[boat.paletteIdx % BOAT_PALETTES.length];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "stream-boat-btn";
    btn.dataset.boatId = String(boat.id);
    btn.dataset.audioSlug = boat.word.audioSlug;
    btn.dataset.isTarget = boat.isTarget ? "true" : "false";
    btn.setAttribute("aria-label", boat.word.mr || "Marathi word boat");
    btn.style.setProperty("--boat-sail-bg", pal.sailBg);
    btn.style.setProperty("--boat-sail-border", pal.sailBorder);
    btn.style.setProperty("--boat-trim", pal.trim);

    btn.innerHTML =
      '<span class="stream-boat-sail">' +
      `<span class="stream-boat-word mr-serif">${escapeHtml(boat.word.mr)}</span>` +
      `<span class="stream-boat-vol" aria-hidden="true">${SVG_SPEAKER_ICON}</span>` +
      "</span>" +
      buildPaperBoatSvg(pal);

    let handledByPointer = false;
    btn.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType === "mouse" && ev.button !== 0) return;
      handledByPointer = true;
      handleBoatTap(boat, btn);
    });
    btn.addEventListener("click", () => {
      if (handledByPointer) {
        handledByPointer = false;
        return;
      }
      handleBoatTap(boat, btn);
    });
    return btn;
  }

  function positionBoatAt(boat, nowTs) {
    if (!boat || !boat.el) return;
    const track = document.getElementById("stream-water-track");
    if (!track) return;
    const trackW = track.clientWidth || 340;
    const boatW = boat.el.offsetWidth || 168;
    const startX = -boatW - 12;
    const endX = trackW + 18;
    const x = startX + (endX - startX) * boat.t;

    let bobY = 0;
    let tiltDeg = 0;
    if (!streamState.reducedMotion && !boat.caught) {
      const phase = (nowTs || 0) * 0.0028 + boat.id * 1.3;
      bobY = Math.sin(phase) * 3.4;
      tiltDeg = Math.sin(phase * 0.78) * 1.35;
    }
    boat.el.style.transform = `translate3d(${x.toFixed(1)}px, ${bobY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg)`;
  }

  function spawnNextBoat() {
    if (!streamState.open || streamState.phase !== "play") return;
    if (streamState.paused) return;

    const targetWord = streamState.roundWords[streamState.targetIndex];
    if (!targetWord) return;

    if (!streamState.boatQueue.length) {
      streamState.boatQueue = buildBoatQueueForTarget(targetWord);
    }

    const nextItem = streamState.boatQueue.shift();
    if (!nextItem || !nextItem.word) return;

    const track = document.getElementById("stream-water-track");
    if (!track) return;

    track.innerHTML = "";
    streamState.boatCounter += 1;

    const boat = {
      id: streamState.boatCounter,
      word: nextItem.word,
      isTarget: Boolean(nextItem.isTarget),
      paletteIdx: (streamState.boatCounter - 1) % BOAT_PALETTES.length,
      t: 0,
      durationMs: getGlideDurationMs(),
      spoken: false,
      speakCount: 0,
      elapsedSinceSpeakMs: 0,
      repeatDone: false,
      missed: false,
      caught: false,
      el: null,
    };

    const btn = createBoatElement(boat);
    boat.el = btn;
    track.appendChild(btn);
    streamState.activeBoat = boat;

    positionBoatAt(boat, performance.now());
    startRafLoop();
  }

  function startRafLoop() {
    stopRaf();
    if (!streamState.open || streamState.phase !== "play" || streamState.paused) return;

    const tick = (ts) => {
      if (!streamState.open || streamState.phase !== "play" || streamState.paused) {
        streamState.rafId = null;
        return;
      }
      const boat = streamState.activeBoat;
      if (!boat || boat.caught) {
        streamState.rafId = null;
        return;
      }

      if (!streamState.lastRafTs) {
        streamState.lastRafTs = ts;
      }
      const rawDt = Math.max(0, ts - streamState.lastRafTs);
      const dt = Math.min(rawDt, 80); // Never teleport after background pause
      streamState.lastRafTs = ts;

      const speedMul = boat.missed ? WRONG_EXIT_BOOST : 1;
      boat.t += (dt * speedMul) / Math.max(1200, boat.durationMs);

      // Speak the Marathi word twice: once on entry, and once again after a calm 2s gap
      if (!boat.spoken && boat.t >= 0.04) {
        boat.spoken = true;
        boat.speakCount = 1;
        boat.elapsedSinceSpeakMs = 0;
        playWordAudio(boat.word, boat.el);
      } else if (boat.spoken && !boat.repeatDone && !boat.missed && !boat.caught) {
        boat.elapsedSinceSpeakMs += dt;
        if (boat.elapsedSinceSpeakMs >= WORD_REPEAT_GAP_MS && boat.t < 0.88) {
          boat.repeatDone = true;
          boat.speakCount = 2;
          playWordAudio(boat.word, boat.el);
        }
      }

      positionBoatAt(boat, ts);

      if (boat.t >= 1) {
        handleBoatExited(boat);
        return;
      }

      streamState.rafId = requestAnimationFrame(tick);
    };

    streamState.rafId = requestAnimationFrame(tick);
  }

  function handleBoatExited(boat) {
    stopRaf();
    const targetWord = streamState.roundWords[streamState.targetIndex];
    clearActiveBoatDom();

    if (!streamState.open || streamState.phase !== "play" || !targetWord) return;

    // If the right boat drifted past uncaught, calmly loop it back soon — zero penalty!
    if (boat && boat.isTarget) {
      const hasMore = streamState.boatQueue.length > 0;
      if (!hasMore) {
        const d1 = pickFreshDistractor(targetWord, null);
        streamState.boatQueue.push({ word: d1, isTarget: false });
        streamState.boatQueue.push({ word: targetWord, isTarget: true });
      } else {
        // Place target 1 boat later so child gets a gentle reset breath
        const insertAt = Math.min(1, streamState.boatQueue.length);
        streamState.boatQueue.splice(insertAt, 0, { word: targetWord, isTarget: true });
      }
    } else if (!streamState.boatQueue.some((item) => item.isTarget)) {
      // Safety net: target is always reachable in the queue
      streamState.boatQueue.push({ word: targetWord, isTarget: true });
    }

    addTimer(() => {
      if (!streamState.open || streamState.phase !== "play" || streamState.paused) return;
      spawnNextBoat();
    }, INTER_BOAT_BREATH_MS);
  }

  function handleBoatTap(boat, btnEl) {
    if (!streamState.open || streamState.phase !== "play") return;
    if (!boat || boat.caught || boat.missed) return;

    if (boat.isTarget) {
      boat.caught = true;
      streamState.phase = "caught";
      stopRaf();

      if (btnEl) {
        btnEl.classList.add("is-caught");
        btnEl.disabled = true;
      }

      const targetCard = document.getElementById("stream-target-card");
      const badgeEl = document.getElementById("stream-caught-badge");
      if (targetCard) {
        targetCard.classList.add("is-caught");
      }
      if (badgeEl) {
        badgeEl.innerHTML = `<span class="stream-caught-check" aria-hidden="true">&#10003;</span> <span class="mr-serif">${escapeHtml(boat.word.mr)}</span>`;
        badgeEl.classList.remove("hidden");
      }

      // Warm audio reinforcement on catch
      playWordAudio(boat.word, targetCard || btnEl);

      streamState.caughtCount += 1;
      updateCounterAndDots();

      // Record calm progress & Word Tree leaf in My Journey
      const word = boat.word;
      try {
        const j = window.MayaLeoJourney;
        j?.recordWordSeen?.(word.bookId, word.audioSlug);
        const leafRes = j?.recordWordTreeLeaf?.(word);
        if (leafRes && leafRes.key) {
          if (leafRes.isNew) {
            if (!streamState.roundNewLeafKeys.includes(leafRes.key)) {
              streamState.roundNewLeafKeys.push(leafRes.key);
            }
          } else if (!streamState.roundShimmerKeys.includes(leafRes.key)) {
            streamState.roundShimmerKeys.push(leafRes.key);
          }
        }
        if (leafRes && typeof leafRes.total === "number") {
          streamState.lastKnownTreeTotal = leafRes.total;
        } else if (leafRes && typeof leafRes.totalLeaves === "number") {
          streamState.lastKnownTreeTotal = leafRes.totalLeaves;
        }
        j?.recordEffort?.(`streamword:${word.bookId}:${word.audioSlug}`);
      } catch (_) {}

      const isLast = streamState.targetIndex + 1 >= streamState.totalTargets;
      addTimer(() => {
        if (!streamState.open) return;
        if (isLast) {
          handleRoundComplete();
        } else {
          streamState.targetIndex += 1;
          streamState.phase = "play";
          startCurrentTarget();
        }
      }, isLast ? FINISH_DELAY_MS : CATCH_CELEBRATE_MS);
      return;
    }

    // Wrong boat: gentle rock + soft dim, zero red X or buzzer, calmly drifts onward
    boat.missed = true;
    if (btnEl) {
      btnEl.classList.add("is-missed", "is-miss-rock");
      btnEl.setAttribute("aria-disabled", "true");
      addTimer(() => btnEl.classList.remove("is-miss-rock"), 480);
    }
    if (streamState.paused) {
      togglePaused(false);
    }
  }

  function togglePaused(nextPaused) {
    streamState.paused = Boolean(nextPaused);
    syncPauseButton();
    if (streamState.paused) {
      stopRaf();
    } else if (streamState.open && streamState.phase === "play") {
      if (streamState.activeBoat && !streamState.activeBoat.caught) {
        startRafLoop();
      } else {
        spawnNextBoat();
      }
    }
  }

  function startCurrentTarget() {
    clearTimers();
    stopRaf();
    clearActiveBoatDom();

    const targetWord = streamState.roundWords[streamState.targetIndex];
    if (!targetWord) return;

    streamState.boatQueue = buildBoatQueueForTarget(targetWord);
    updateTargetDisplay(targetWord);

    // Brief gentle beat to look at the picture before the first boat glides in
    addTimer(() => {
      if (!streamState.open || streamState.phase !== "play" || streamState.paused) return;
      spawnNextBoat();
    }, 380);
  }

  function handleRoundComplete() {
    clearTimers();
    stopRaf();
    clearActiveBoatDom();
    streamState.phase = "finish";
    try {
      window.MayaLeoJourney?.recordStreamRoundComplete?.(streamState.lessonId);
    } catch (_) {}
    if (isSoundOn()) {
      playAudioUrl(resolveBookPraiseAudio(), null);
    }
    renderFinishScreen();
  }

  function renderFinishScreen() {
    const stage = document.getElementById("stream-stage");
    if (!stage) return;

    syncBodyDisplayVisibility();

    const newCount = streamState.roundNewLeafKeys.length;
    const totalLeaves = getTotalWordTreeLeaves();
    const growthMr =
      newCount > 0
        ? `तुझ्या शब्दवृक्षावर ${newCount} नवीन ${newCount === 1 ? "पान आले" : "पाने आली"}!`
        : "तुझ्या शब्दवृक्षाची पाने वाऱ्यावर डोलली!";
    const growthEn =
      newCount > 0
        ? `+${newCount} new ${newCount === 1 ? "leaf" : "leaves"} grew on your Word Tree! (${totalLeaves} total)`
        : `Gentle breeze on your Word Tree! (${totalLeaves} leaves total)`;

    let treeSvg = "";
    try {
      treeSvg =
        window.MayaLeoJourney?.renderWordTreeSvg?.({
          newLeafKeys: streamState.roundNewLeafKeys,
          shimmerLeafKeys: streamState.roundShimmerKeys,
          interactive: false,
        }) || "";
    } catch (_) {}

    const chipsHtml = streamState.roundWords
      .map(
        (w, i) =>
          `<button type="button" class="mem-finish-chip" data-word-idx="${i}">` +
          `<span class="mem-chip-mr mr-serif"><span aria-hidden="true">&#128266;</span> ${escapeHtml(w.mr)}</span>` +
          (w.phonetic
            ? `<span class="mem-chip-ph">${escapeHtml(w.phonetic)}</span>`
            : "") +
          "</button>"
      )
      .join("");

    stage.innerHTML =
      '<div class="mem-finish-card stream-finish-card">' +
      '<h2 class="mem-finish-title"><span class="mr-serif">शाब्बास!</span> &middot; Well Done!</h2>' +
      `<p class="mem-finish-growth-mr mr-serif">${escapeHtml(growthMr)}</p>` +
      `<p class="mem-finish-growth-en mem-english">${escapeHtml(growthEn)}</p>` +
      `<div class="mem-finish-tree">${treeSvg}</div>` +
      `<div class="mem-finish-chips" role="group" aria-label="Round words">${chipsHtml}</div>` +
      '<div class="mem-finish-actions">' +
      '<button type="button" class="primary-btn mem-btn-play-again" id="stream-btn-play-again">Play Again &middot; <span class="mr-serif">पुन्हा खेळूया</span></button>' +
      '<button type="button" class="nav-btn mem-btn-word-tree" id="stream-btn-word-tree">Visit Word Tree &middot; <span class="mr-serif">शब्दवृक्ष पहा</span></button>' +
      "</div>" +
      "</div>";

    stage.querySelectorAll(".mem-finish-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.wordIdx);
        const word = streamState.roundWords[idx];
        if (!word) return;
        pulseElement(btn);
        playWordAudio(word, btn);
      });
    });

    const playAgainBtn = document.getElementById("stream-btn-play-again");
    if (playAgainBtn) {
      playAgainBtn.addEventListener("click", () => {
        startRound(streamState.roundNum + 1);
      });
    }

    const treeBtn = document.getElementById("stream-btn-word-tree");
    if (treeBtn) {
      treeBtn.addEventListener("click", () => {
        const cb = streamState.ctx && streamState.ctx.onOpenWordTree;
        close();
        if (typeof cb === "function") cb();
      });
    }
  }

  function startRound(roundNum) {
    clearTimers();
    stopRaf();
    stopAudio();

    streamState.roundNum = Number(roundNum) || 1;
    streamState.phase = "play";
    streamState.paused = false;
    streamState.targetIndex = 0;
    streamState.caughtCount = 0;
    streamState.activeBoat = null;
    streamState.boatQueue = [];
    streamState.roundNewLeafKeys = [];
    streamState.roundShimmerKeys = [];
    streamState.lastKnownTreeTotal = null;

    const chosen = selectRoundWords(streamState.roundNum);
    streamState.roundWords = chosen;
    streamState.totalTargets = chosen.length;

    renderPlayShell();
    if (chosen.length) {
      startCurrentTarget();
    }
  }

  function handleVisibilityChange() {
    if (!streamState.open || streamState.phase !== "play") return;
    if (document.hidden) {
      stopRaf();
    } else if (!streamState.paused && streamState.activeBoat && !streamState.activeBoat.caught) {
      startRafLoop();
    }
  }

  function open(opts) {
    close();
    if (!opts || !opts.lesson) return;

    const lesson = opts.lesson;
    const isNewLesson = streamState.seenLessonId !== lesson.id;

    streamState.open = true;
    streamState.ctx = opts;
    streamState.lessonId = lesson.id;
    streamState.lessonBookNumber = Number(lesson.book_number || 0);
    streamState.assetBase = opts.assetBase || lesson.asset_base || `../projects/${lesson.id}/`;
    streamState.appVersion = opts.appVersion || "3.24.0";
    streamState.pace = loadPacePref();
    streamState.previousBooks = [];
    streamState.previousBooksLoaded = false;
    streamState.loadToken += 1;
    const tok = streamState.loadToken;
    streamState.reducedMotion = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );

    if (isNewLesson) {
      streamState.seenLessonId = lesson.id;
      streamState.seenCurrentNorms = new Set();
      streamState.seenReviewUids = new Set();
      streamState.lastRoundCurrentNorms = new Set();
      streamState.lastRoundReviewUids = new Set();
    }

    if (!streamState.visHandlerBound) {
      document.addEventListener("visibilitychange", handleVisibilityChange);
      streamState.visHandlerBound = true;
    }

    syncBodyDisplayVisibility();

    const currentMeta = Object.assign({}, lesson, {
      asset_base: streamState.assetBase,
    });
    streamState.currentWords = opts.bookData
      ? extractStreamWords(opts.bookData, currentMeta)
      : [];

    if (streamState.currentWords.length < WORDS_PER_ROUND) {
      const stage = document.getElementById("stream-stage");
      if (stage) {
        stage.innerHTML = '<div class="stream-empty">Preparing boats&hellip;</div>';
      }
      loadPreviousBooks(lesson, opts.allLessons || [], tok)
        .catch(() => {
          if (streamState.lessonId === lesson.id && streamState.loadToken === tok) {
            streamState.previousBooks = [];
            streamState.previousBooksLoaded = true;
          }
        })
        .then(() => {
          if (!streamState.open || streamState.lessonId !== lesson.id || streamState.loadToken !== tok) {
            return;
          }
          startRound(1);
        });
      return;
    }

    loadPreviousBooks(lesson, opts.allLessons || [], tok).catch(() => {
      if (streamState.lessonId === lesson.id && streamState.loadToken === tok) {
        streamState.previousBooks = [];
        streamState.previousBooksLoaded = true;
      }
    });

    startRound(1);
  }

  function close() {
    streamState.open = false;
    streamState.paused = false;
    clearTimers();
    stopRaf();
    stopAudio();
    clearActiveBoatDom();
  }

  function refreshDisplayPrefs() {
    syncBodyDisplayVisibility();
    if (!isSoundOn()) {
      stopAudio();
    }
  }

  function getDebugState() {
    const target = streamState.roundWords[streamState.targetIndex] || null;
    const boat = streamState.activeBoat;
    return {
      open: streamState.open,
      lessonId: streamState.lessonId,
      roundNum: streamState.roundNum,
      pace: streamState.pace,
      durationMs: getGlideDurationMs(),
      phase: streamState.phase,
      paused: streamState.paused,
      targetIndex: streamState.targetIndex,
      caughtCount: streamState.caughtCount,
      totalTargets: streamState.totalTargets,
      previousBooksLoaded: streamState.previousBooksLoaded,
      previousBookIds: streamState.previousBooks.map((b) => b.bookId),
      currentTarget: target
        ? {
            mr: target.mr,
            audioSlug: target.audioSlug,
            bookId: target.bookId,
            bookNumber: target.bookNumber,
            isReview: Boolean(target.isReview),
          }
        : null,
      roundWords: streamState.roundWords.map((w) => ({
        mr: w.mr,
        audioSlug: w.audioSlug,
        bookNumber: w.bookNumber,
        isReview: Boolean(w.isReview),
      })),
      activeBoat: boat
        ? {
            id: boat.id,
            mr: boat.word.mr,
            audioSlug: boat.word.audioSlug,
            isTarget: boat.isTarget,
            t: Number(boat.t.toFixed(3)),
            durationMs: boat.durationMs,
            spoken: boat.spoken,
            speakCount: boat.speakCount,
            missed: boat.missed,
            caught: boat.caught,
          }
        : null,
      queueLength: streamState.boatQueue.length,
      queueHasTarget: streamState.boatQueue.some((q) => q.isTarget),
      roundWordCount: streamState.roundWords.length,
      roundNewLeafKeys: streamState.roundNewLeafKeys.slice(),
      roundShimmerKeys: streamState.roundShimmerKeys.slice(),
    };
  }

  window.MayaLeoStream = {
    open,
    close,
    stopAudio,
    refreshDisplayPrefs,
    _getDebugState: getDebugState,
  };
})();
