/* ==========================================================================
   Maya and Leo Learn Marathi — Calm Word Memory Game Engine
   3 × 4 grid (6 pairs: watercolor picture <-> Marathi word).
   $0 client-side engine reusing each book's existing book_data.json,
   vocab card watercolor artwork, and Marathi word MP3 narration.
   Supports BOTH static web hosting AND single-file standalone preview mode
   (via window.__STANDALONE_BUNDLE__).
   ========================================================================== */

(function () {
  "use strict";

  const PREFS_STORAGE_KEY = "maya_leo_marathi_memory_prefs_v1";
  const PAIRS_PER_ROUND = 6;
  const REVIEW_COUNT_PER_ROUND = 2;
  const MISS_FLIP_BACK_MS = 1150;
  const FINISH_DELAY_MS = 950;
  const PULSE_MS = 550;

  const SVG_BACK_IMAGE =
    '<svg viewBox="0 0 64 64" width="44" height="44" fill="none" aria-hidden="true">' +
    '<rect x="10" y="13" width="44" height="38" rx="8" fill="#E6EFE4" stroke="#6F9470" stroke-width="2.2"/>' +
    '<circle cx="24" cy="25" r="4.5" fill="#E8C268"/>' +
    '<path d="M13 43 L25 30 L35 40 L43 32 L51 43 Z" fill="#8FB08C" opacity="0.88"/>' +
    '<path d="M13 43 L25 30 L35 40 L43 32 L51 43" stroke="#5A7E5B" stroke-width="1.6" stroke-linejoin="round" fill="none"/>' +
    "</svg>";

  const SVG_BACK_WORD =
    '<svg viewBox="0 0 64 64" width="44" height="44" fill="none" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="21" fill="#FBF0D9" stroke="#C98D32" stroke-width="1.8" stroke-dasharray="3 3"/>' +
    '<path d="M21 27 H27 L35 20 V44 L27 37 H21 C19.5 37 18.5 36 18.5 34.5 V29.5 C18.5 28 19.5 27 21 27 Z" fill="#DF9F42" stroke="#A3691A" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M40.5 25.5 C44 28.5 44 35.5 40.5 38.5" stroke="#A3691A" stroke-width="2.2" stroke-linecap="round"/>' +
    '<path d="M45 21 C50.5 26 50.5 38 45 43" stroke="#C98D32" stroke-width="1.9" stroke-linecap="round" opacity="0.8"/>' +
    "</svg>";

  const SVG_BACK_SAME =
    '<svg viewBox="0 0 64 64" width="46" height="46" fill="none" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="22" fill="#FAF5EB" stroke="#C9A355" stroke-width="2"/>' +
    '<circle cx="32" cy="32" r="17.5" fill="none" stroke="#E0C37F" stroke-width="1.2" stroke-dasharray="2.5 3"/>' +
    '<path d="M32 45 C32 45 20 38 21 26 C21 20 27 17 32 17 C37 17 43 20 43 26 C44 38 32 45 32 45 Z" fill="#9BB58C" stroke="#5E7B57" stroke-width="1.8" stroke-linejoin="round"/>' +
    '<path d="M32 44 V22" stroke="#FAF5EB" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path d="M32 35 L26.5 30.5 M32 31 L37.5 27 M32 39 L37 35" stroke="#FAF5EB" stroke-width="1.2" stroke-linecap="round" opacity="0.9"/>' +
    "</svg>";

  const memState = {
    open: false,
    ctx: null,
    lessonId: null,
    seenLessonId: null,
    lessonBookNumber: 0,
    assetBase: "",
    appVersion: "3.10.1",
    backMode: "distinct", // "distinct" | "same"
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
    cards: [],
    flippedIndices: [],
    matchedCount: 0,
    totalPairs: 0,
    lockBoard: false,
    phase: "board", // "board" | "finish"
    roundNewLeafKeys: [],
    roundShimmerKeys: [],
    lastKnownTreeTotal: null,
    audio: null,
    audioToken: 0,
    timers: [],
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
    return `${url}${sep}v=${memState.appVersion}`;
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
    const key = `${memState.lessonId}::${relPath}`;
    if (bundle && bundle.assets && bundle.assets[key]) {
      return bundle.assets[key];
    }
    return withVer(joinAssetPath(memState.assetBase, relPath));
  }

  function loadBackModePref() {
    try {
      const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.backMode === "same") return "same";
      }
    } catch (_) {}
    return "distinct";
  }

  function saveBackModePref(mode) {
    try {
      window.localStorage.setItem(
        PREFS_STORAGE_KEY,
        JSON.stringify({ backMode: mode === "same" ? "same" : "distinct" })
      );
    } catch (_) {}
  }

  function addTimer(fn, ms) {
    const id = setTimeout(() => {
      memState.timers = memState.timers.filter((t) => t !== id);
      fn();
    }, ms);
    memState.timers.push(id);
    return id;
  }

  function clearTimers() {
    memState.timers.forEach((id) => clearTimeout(id));
    memState.timers = [];
  }

  function isSoundOn() {
    if (memState.ctx && typeof memState.ctx.isSoundOn === "function") {
      return Boolean(memState.ctx.isSoundOn());
    }
    return true;
  }

  function stopMainAudio() {
    try {
      if (memState.ctx && typeof memState.ctx.stopMainAudio === "function") {
        memState.ctx.stopMainAudio();
      }
    } catch (_) {}
  }

  function stopAudio() {
    memState.audioToken += 1;
    if (memState.audio) {
      const a = memState.audio;
      memState.audio = null;
      a._cancelled = true;
      try {
        a.pause();
        a.currentTime = 0;
      } catch (_) {}
    }
    const stage = document.getElementById("memory-stage");
    if (stage) {
      stage.querySelectorAll(".is-speaking").forEach((el) => el.classList.remove("is-speaking"));
    }
  }

  function playAudioUrl(src, triggerEl) {
    stopMainAudio();
    stopAudio();
    if (!src || !isSoundOn()) return false;

    const tok = memState.audioToken;
    const audio = new Audio(src);
    audio._cancelled = false;
    memState.audio = audio;
    if (triggerEl) triggerEl.classList.add("is-speaking");

    const cleanup = () => {
      if (audio._cancelled || memState.audioToken !== tok) return;
      if (triggerEl) triggerEl.classList.remove("is-speaking");
      if (memState.audio === audio) memState.audio = null;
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
    if (!memState.ctx || typeof memState.ctx.getDisplayPrefs !== "function") return;
    const prefs = memState.ctx.getDisplayPrefs() || {};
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

  function extractMemoryWords(bookData, lessonMeta) {
    const meta = lessonMeta || {};
    const bookId = meta.id || "";
    const bookNumber = Number(meta.book_number || 0);
    const bookTitleMr = meta.title_mr || "";
    const assetBase = meta.asset_base || (bookId ? `../projects/${bookId}/` : "");
    const skipSlugs = new Set(
      Array.isArray(meta.memory_skip_slugs) ? meta.memory_skip_slugs : []
    );
    const allowSlugs = Array.isArray(meta.memory_word_slugs)
      ? new Set(meta.memory_word_slugs)
      : null;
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
    const currentPool = memState.currentWords;

    const needsFill = currentPool.length < PAIRS_PER_ROUND;
    const reviewCandidates = [];
    if ((rNum >= 2 || needsFill) && memState.previousBooks.length > 0) {
      memState.previousBooks.forEach((b) => {
        if (b.bookNumber < memState.lessonBookNumber && Array.isArray(b.words)) {
          b.words.forEach((w) => reviewCandidates.push(w));
        }
      });
    }

    const totalTarget = Math.min(PAIRS_PER_ROUND, currentPool.length + reviewCandidates.length);
    if (totalTarget === 0) return [];
    let currentPicked = [];
    let reviewPicked = [];
    const usedNorms = new Set();

    if (needsFill) {
      const currentCap =
        rNum === 1
          ? currentPool.length
          : Math.min(PAIRS_PER_ROUND - REVIEW_COUNT_PER_ROUND, currentPool.length);

      currentPicked = pickUniqueFromPool(
        currentPool,
        currentCap,
        memState.seenCurrentNorms,
        (w) => w.normMr,
        memState.lastRoundCurrentNorms,
        usedNorms
      );
      currentPicked.forEach((w) => usedNorms.add(w.normMr));

      const reviewNeed = Math.max(0, totalTarget - currentPicked.length);
      if (reviewNeed > 0 && reviewCandidates.length > 0) {
        reviewPicked = pickUniqueFromPool(
          reviewCandidates,
          reviewNeed,
          memState.seenReviewUids,
          (w) => w.uid,
          memState.lastRoundReviewUids,
          usedNorms
        );
        reviewPicked.forEach((w) => usedNorms.add(w.normMr));
      }

      if (currentPicked.length + reviewPicked.length < totalTarget) {
        const deficit = totalTarget - (currentPicked.length + reviewPicked.length);
        const filler = pickUniqueFromPool(
          currentPool,
          deficit,
          memState.seenCurrentNorms,
          (w) => w.normMr,
          memState.lastRoundCurrentNorms,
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
        memState.seenCurrentNorms,
        (w) => w.normMr,
        memState.lastRoundCurrentNorms,
        usedNorms
      );
      currentPicked.forEach((w) => usedNorms.add(w.normMr));

      const maxReview = Math.min(REVIEW_COUNT_PER_ROUND, Math.max(0, totalTarget - currentPicked.length));
      reviewPicked = pickUniqueFromPool(
        reviewCandidates,
        maxReview,
        memState.seenReviewUids,
        (w) => w.uid,
        memState.lastRoundReviewUids,
        usedNorms
      );
      reviewPicked.forEach((w) => usedNorms.add(w.normMr));

      if (currentPicked.length + reviewPicked.length < totalTarget) {
        const deficit = totalTarget - (currentPicked.length + reviewPicked.length);
        const filler = pickUniqueFromPool(
          currentPool,
          deficit,
          memState.seenCurrentNorms,
          (w) => w.normMr,
          memState.lastRoundCurrentNorms,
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
        Math.min(PAIRS_PER_ROUND, currentPool.length),
        memState.seenCurrentNorms,
        (w) => w.normMr,
        memState.lastRoundCurrentNorms,
        usedNorms
      );
    }

    memState.lastRoundCurrentNorms = new Set(currentPicked.map((w) => w.normMr));
    memState.lastRoundReviewUids = new Set(reviewPicked.map((w) => w.uid));

    const taggedCurrent = currentPicked.map((w) => Object.assign({}, w, { isReview: false }));
    const taggedReview = reviewPicked.map((w) => Object.assign({}, w, { isReview: true }));
    return taggedCurrent.concat(taggedReview);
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
          (other.memory_enabled === true ||
            (Array.isArray(other.memory_word_slugs) && other.memory_word_slugs.length > 0))
      )
      .sort((a, b) => Number(a.book_number) - Number(b.book_number));

    if (!earlier.length) {
      if (memState.lessonId === currentLesson.id && memState.loadToken === tok) {
        memState.previousBooks = [];
        memState.previousBooksLoaded = true;
      }
      return [];
    }

    const bundle = window.__STANDALONE_BUNDLE__;
    const results = await Promise.allSettled(
      earlier.map(async (other) => {
        if (memState.previousWordsCache[other.id]) {
          return {
            bookId: other.id,
            bookNumber: Number(other.book_number) || 0,
            words: memState.previousWordsCache[other.id],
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

        const words = extractMemoryWords(data, other);
        memState.previousWordsCache[other.id] = words;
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

    if (memState.lessonId === currentLesson.id && memState.loadToken === tok) {
      memState.previousBooks = loaded;
      memState.previousBooksLoaded = true;
    }
    return loaded;
  }

  function applyBackModeClass(stage) {
    if (!stage) return;
    stage.classList.toggle("mem-backs-distinct", memState.backMode !== "same");
    stage.classList.toggle("mem-backs-same", memState.backMode === "same");
  }

  function updatePairCounter() {
    const el = document.getElementById("mem-pair-counter");
    if (!el) return;
    el.innerHTML = `${memState.matchedCount} / ${memState.totalPairs} <span class="mem-pair-lbl">जोड्या &middot; Pairs</span>`;
  }

  function pulseElement(el) {
    if (!el) return;
    el.classList.remove("is-pulse");
    void el.offsetWidth;
    el.classList.add("is-pulse");
    addTimer(() => el.classList.remove("is-pulse"), PULSE_MS);
  }

  function syncCardDom(cardEl, card) {
    if (!cardEl || !card) return;
    const isUp = Boolean(card.flipped || card.matched);
    cardEl.classList.toggle("is-flipped", isUp);
    cardEl.classList.toggle("is-matched", Boolean(card.matched));
    cardEl.setAttribute("aria-pressed", isUp ? "true" : "false");
    cardEl.setAttribute(
      "aria-label",
      isUp ? card.word.mr || "Memory card" : `Memory card ${card.index + 1}`
    );
    const backEl = cardEl.querySelector(".mem-face-back");
    const frontEl = cardEl.querySelector(".mem-face-front");
    if (backEl) backEl.setAttribute("aria-hidden", isUp ? "true" : "false");
    if (frontEl) frontEl.setAttribute("aria-hidden", isUp ? "false" : "true");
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
    if (typeof memState.lastKnownTreeTotal === "number") {
      return memState.lastKnownTreeTotal;
    }
    return memState.roundNewLeafKeys.length + memState.roundShimmerKeys.length;
  }

  function renderTopBarHtml() {
    const isDistinct = memState.backMode !== "same";
    return (
      '<div class="mem-topbar">' +
      `<span class="mem-pair-counter" id="mem-pair-counter">${memState.matchedCount} / ${memState.totalPairs} <span class="mem-pair-lbl">जोड्या &middot; Pairs</span></span>` +
      '<div class="mem-back-toggle" role="group" aria-label="Card back style">' +
      `<button type="button" class="mem-back-btn${isDistinct ? " is-active" : ""}" data-back-mode="distinct" aria-pressed="${isDistinct ? "true" : "false"}">2 Backs</button>` +
      `<button type="button" class="mem-back-btn${!isDistinct ? " is-active" : ""}" data-back-mode="same" aria-pressed="${!isDistinct ? "true" : "false"}">Same Backs</button>` +
      "</div>" +
      "</div>"
    );
  }

  function renderCardHtml(card) {
    const backArt =
      card.kind === "image"
        ? `<span class="mem-back-img-art">${SVG_BACK_IMAGE}</span>`
        : `<span class="mem-back-word-art">${SVG_BACK_WORD}</span>`;

    let frontHtml = "";
    if (card.kind === "image") {
      const imgUrl = resolveWordAsset(card.word, card.word.imageRel);
      frontHtml =
        `<img class="mem-card-img" src="${escapeHtml(imgUrl)}" alt="" draggable="false" />` +
        '<span class="mem-corner-vol" aria-hidden="true">&#128266;</span>' +
        (card.word.isReview
          ? `<span class="mem-review-pill">Book ${escapeHtml(card.word.bookNumber)}</span>`
          : "");
    } else {
      frontHtml =
        `<span class="mem-word-mr mr-serif">${escapeHtml(card.word.mr)}</span>` +
        `<span class="mem-word-phonetic">${escapeHtml(card.word.phonetic)}</span>` +
        '<span class="mem-word-vol" aria-hidden="true">&#128266;</span>';
    }

    return (
      `<button type="button" class="mem-card" data-card-index="${card.index}" data-kind="${card.kind}" data-pair-uid="${escapeHtml(card.pairUid)}" aria-pressed="false" aria-label="Memory card ${card.index + 1}">` +
      '<span class="mem-card-inner">' +
      `<span class="mem-face mem-face-back" data-kind="${card.kind}" aria-hidden="false">` +
      backArt +
      `<span class="mem-back-same-art">${SVG_BACK_SAME}</span>` +
      "</span>" +
      `<span class="mem-face mem-face-front" data-kind="${card.kind}" aria-hidden="true">` +
      frontHtml +
      "</span>" +
      "</span>" +
      "</button>"
    );
  }

  function renderBoard() {
    const stage = document.getElementById("memory-stage");
    if (!stage) return;

    syncBodyDisplayVisibility();
    applyBackModeClass(stage);

    if (!memState.cards.length) {
      stage.innerHTML =
        renderTopBarHtml() +
        '<div class="mem-empty">No memory cards are ready for this book yet.</div>';
      bindTopBar(stage);
      return;
    }

    stage.innerHTML =
      renderTopBarHtml() +
      '<div class="mem-grid" role="group" aria-label="Marathi word memory cards">' +
      memState.cards.map(renderCardHtml).join("") +
      "</div>";

    bindTopBar(stage);

    stage.querySelectorAll(".mem-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.cardIndex);
        handleCardTap(idx, btn);
      });
    });
  }

  function bindTopBar(stage) {
    stage.querySelectorAll("[data-back-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.backMode === "same" ? "same" : "distinct";
        if (memState.backMode === mode) return;
        memState.backMode = mode;
        saveBackModePref(mode);
        applyBackModeClass(stage);
        stage.querySelectorAll("[data-back-mode]").forEach((b) => {
          const active = b.dataset.backMode === mode;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-pressed", active ? "true" : "false");
        });
      });
    });
  }

  function handleCardTap(index, cardEl) {
    if (!memState.open || memState.phase !== "board") return;
    const card = memState.cards[index];
    if (!card) return;

    if (card.matched) {
      pulseElement(cardEl);
      playWordAudio(card.word, cardEl);
      return;
    }

    if (memState.lockBoard) return;

    if (card.flipped) {
      pulseElement(cardEl);
      playWordAudio(card.word, cardEl);
      return;
    }

    if (memState.flippedIndices.length >= 2) return;

    card.flipped = true;
    memState.flippedIndices.push(index);
    syncCardDom(cardEl, card);
    playWordAudio(card.word, cardEl);

    if (memState.flippedIndices.length < 2) return;

    const idx1 = memState.flippedIndices[0];
    const idx2 = memState.flippedIndices[1];
    const c1 = memState.cards[idx1];
    const c2 = memState.cards[idx2];

    if (c1.pairUid === c2.pairUid) {
      c1.matched = true;
      c2.matched = true;
      memState.flippedIndices = [];
      memState.matchedCount += 1;

      const stage = document.getElementById("memory-stage");
      const el1 = stage ? stage.querySelector(`[data-card-index="${idx1}"]`) : null;
      const el2 = stage ? stage.querySelector(`[data-card-index="${idx2}"]`) : cardEl;
      syncCardDom(el1, c1);
      syncCardDom(el2, c2);
      updatePairCounter();

      const word = c2.word;
      try {
        const j = window.MayaLeoJourney;
        j?.recordWordSeen?.(word.bookId, word.audioSlug);
        const leafRes = j?.recordWordTreeLeaf?.(word);
        if (leafRes && leafRes.key) {
          if (leafRes.isNew) {
            if (!memState.roundNewLeafKeys.includes(leafRes.key)) {
              memState.roundNewLeafKeys.push(leafRes.key);
            }
          } else if (!memState.roundShimmerKeys.includes(leafRes.key)) {
            memState.roundShimmerKeys.push(leafRes.key);
          }
        }
        if (leafRes && typeof leafRes.total === "number") {
          memState.lastKnownTreeTotal = leafRes.total;
        } else if (leafRes && typeof leafRes.totalLeaves === "number") {
          memState.lastKnownTreeTotal = leafRes.totalLeaves;
        }
        j?.recordEffort?.(`memword:${word.bookId}:${word.audioSlug}`);
      } catch (_) {}

      if (memState.matchedCount >= memState.totalPairs) {
        memState.lockBoard = true;
        addTimer(() => {
          if (!memState.open) return;
          handleRoundComplete();
        }, FINISH_DELAY_MS);
      }
      return;
    }

    memState.lockBoard = true;
    addTimer(() => {
      if (!memState.open) return;
      c1.flipped = false;
      c2.flipped = false;
      memState.flippedIndices = [];
      memState.lockBoard = false;

      const stage = document.getElementById("memory-stage");
      if (stage) {
        syncCardDom(stage.querySelector(`[data-card-index="${idx1}"]`), c1);
        syncCardDom(stage.querySelector(`[data-card-index="${idx2}"]`), c2);
      }
    }, MISS_FLIP_BACK_MS);
  }

  function handleRoundComplete() {
    memState.phase = "finish";
    try {
      window.MayaLeoJourney?.recordMemoryRoundComplete?.(memState.lessonId);
    } catch (_) {}
    if (isSoundOn()) {
      playAudioUrl(resolveBookPraiseAudio(), null);
    }
    renderFinishScreen();
  }

  function renderFinishScreen() {
    const stage = document.getElementById("memory-stage");
    if (!stage) return;

    syncBodyDisplayVisibility();
    applyBackModeClass(stage);

    const newCount = memState.roundNewLeafKeys.length;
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
          newLeafKeys: memState.roundNewLeafKeys,
          shimmerLeafKeys: memState.roundShimmerKeys,
          interactive: false,
        }) || "";
    } catch (_) {}

    const chipsHtml = memState.roundWords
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
      '<div class="mem-finish-card">' +
      '<h2 class="mem-finish-title"><span class="mr-serif">शाब्बास!</span> &middot; Well Done!</h2>' +
      `<p class="mem-finish-growth-mr mr-serif">${escapeHtml(growthMr)}</p>` +
      `<p class="mem-finish-growth-en mem-english">${escapeHtml(growthEn)}</p>` +
      `<div class="mem-finish-tree">${treeSvg}</div>` +
      `<div class="mem-finish-chips" role="group" aria-label="Round words">${chipsHtml}</div>` +
      '<div class="mem-finish-actions">' +
      '<button type="button" class="primary-btn mem-btn-play-again" id="mem-btn-play-again">Play Again &middot; <span class="mr-serif">पुन्हा खेळूया</span></button>' +
      '<button type="button" class="nav-btn mem-btn-word-tree" id="mem-btn-word-tree">Visit Word Tree &middot; <span class="mr-serif">शब्दवृक्ष पहा</span></button>' +
      "</div>" +
      "</div>";

    stage.querySelectorAll(".mem-finish-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.wordIdx);
        const word = memState.roundWords[idx];
        if (!word) return;
        pulseElement(btn);
        playWordAudio(word, btn);
      });
    });

    const playAgainBtn = document.getElementById("mem-btn-play-again");
    if (playAgainBtn) {
      playAgainBtn.addEventListener("click", () => {
        startRound(memState.roundNum + 1);
      });
    }

    const treeBtn = document.getElementById("mem-btn-word-tree");
    if (treeBtn) {
      treeBtn.addEventListener("click", () => {
        const cb = memState.ctx && memState.ctx.onOpenWordTree;
        close();
        if (typeof cb === "function") cb();
      });
    }
  }

  function startRound(roundNum) {
    clearTimers();
    stopAudio();

    memState.roundNum = Number(roundNum) || 1;
    memState.phase = "board";
    memState.lockBoard = false;
    memState.flippedIndices = [];
    memState.matchedCount = 0;
    memState.roundNewLeafKeys = [];
    memState.roundShimmerKeys = [];
    memState.lastKnownTreeTotal = null;

    const chosen = selectRoundWords(memState.roundNum);
    memState.roundWords = chosen;
    memState.totalPairs = chosen.length;

    const deck = [];
    chosen.forEach((word) => {
      deck.push({
        index: 0,
        kind: "image",
        pairUid: word.uid,
        normMr: word.normMr,
        word,
        flipped: false,
        matched: false,
      });
      deck.push({
        index: 0,
        kind: "word",
        pairUid: word.uid,
        normMr: word.normMr,
        word,
        flipped: false,
        matched: false,
      });
    });

    const shuffled = shuffleCopy(deck);
    shuffled.forEach((card, i) => {
      card.index = i;
    });
    memState.cards = shuffled;

    renderBoard();
  }

  function open(opts) {
    close();
    if (!opts || !opts.lesson) return;

    const lesson = opts.lesson;
    const isNewLesson = memState.seenLessonId !== lesson.id;

    memState.open = true;
    memState.ctx = opts;
    memState.lessonId = lesson.id;
    memState.lessonBookNumber = Number(lesson.book_number || 0);
    memState.assetBase = opts.assetBase || lesson.asset_base || `../projects/${lesson.id}/`;
    memState.appVersion = opts.appVersion || "3.10.1";
    memState.backMode = loadBackModePref();
    memState.previousBooks = [];
    memState.previousBooksLoaded = false;
    memState.loadToken += 1;
    const tok = memState.loadToken;

    if (isNewLesson) {
      memState.seenLessonId = lesson.id;
      memState.seenCurrentNorms = new Set();
      memState.seenReviewUids = new Set();
      memState.lastRoundCurrentNorms = new Set();
      memState.lastRoundReviewUids = new Set();
    }

    syncBodyDisplayVisibility();

    const currentMeta = Object.assign({}, lesson, {
      asset_base: memState.assetBase,
    });
    memState.currentWords = opts.bookData
      ? extractMemoryWords(opts.bookData, currentMeta)
      : [];

    if (memState.currentWords.length < PAIRS_PER_ROUND) {
      const stage = document.getElementById("memory-stage");
      if (stage) {
        applyBackModeClass(stage);
        stage.innerHTML = '<div class="mem-empty">Preparing cards&hellip;</div>';
      }
      loadPreviousBooks(lesson, opts.allLessons || [], tok)
        .catch(() => {
          if (memState.lessonId === lesson.id && memState.loadToken === tok) {
            memState.previousBooks = [];
            memState.previousBooksLoaded = true;
          }
        })
        .then(() => {
          if (!memState.open || memState.lessonId !== lesson.id || memState.loadToken !== tok) {
            return;
          }
          startRound(1);
        });
      return;
    }

    loadPreviousBooks(lesson, opts.allLessons || [], tok).catch(() => {
      if (memState.lessonId === lesson.id && memState.loadToken === tok) {
        memState.previousBooks = [];
        memState.previousBooksLoaded = true;
      }
    });

    startRound(1);
  }

  function close() {
    memState.open = false;
    clearTimers();
    stopAudio();
  }

  function refreshDisplayPrefs() {
    syncBodyDisplayVisibility();
    if (!isSoundOn()) {
      stopAudio();
    }
  }

  function getDebugState() {
    return {
      open: memState.open,
      lessonId: memState.lessonId,
      lessonBookNumber: memState.lessonBookNumber,
      roundNum: memState.roundNum,
      backMode: memState.backMode,
      lockBoard: memState.lockBoard,
      matchedCount: memState.matchedCount,
      totalPairs: memState.totalPairs,
      flippedIndices: memState.flippedIndices.slice(),
      previousBooksLoaded: memState.previousBooksLoaded,
      previousBookIds: memState.previousBooks.map((b) => b.bookId),
      roundNewLeafKeys: memState.roundNewLeafKeys.slice(),
      roundShimmerKeys: memState.roundShimmerKeys.slice(),
      cards: memState.cards.map((c) => ({
        index: c.index,
        kind: c.kind,
        pairUid: c.pairUid,
        normMr: c.normMr,
        mr: c.word.mr,
        bookId: c.word.bookId,
        bookNumber: c.word.bookNumber,
        audioSlug: c.word.audioSlug,
        isReview: Boolean(c.word.isReview),
        flipped: Boolean(c.flipped),
        matched: Boolean(c.matched),
      })),
    };
  }

  window.MayaLeoMemory = {
    open,
    close,
    stopAudio,
    refreshDisplayPrefs,
    _selectRoundWords: selectRoundWords,
    _getDebugState: getDebugState,
  };
})();
