/* ==========================================================================
   Maya and Leo Learn Marathi — Calm Data-Driven Mini-Game Engine
   Drives Book 1 ("Morning Helper" · सकाळची मदत!) and future calm picture-book
   mini-games directly from each book's `game_data.json`.
   Supports BOTH static web hosting AND single-file standalone preview mode
   (via window.__STANDALONE_BUNDLE__).
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "maya_leo_marathi_play_v1";

  const playState = {
    open: false,
    ctx: null,
    lessonId: null,
    lessonBookNumber: 1,
    lessonTitleMr: "",
    assetBase: "",
    appVersion: "3.16.0",
    dataCache: {},
    data: null,
    previousGames: [],
    previousGamesLoaded: false,
    previousGamesPromise: null,
    reviewSeenKeys: new Set(),
    roundNum: 1,
    prevRoundVariants: {},
    turns: [],
    turnIndex: 0,
    phase: "turn", // "turn" | "gift-parcel" | "gift-shelf" | "shelf-peek"
    turnSolved: false,
    wakeTaps: 0,
    pullTaps: 0,
    actionTaps: 0,
    selectedItemId: null,
    placeSelected: false,
    charPills: {}, // { [charId]: { mr, en, tone: 'ok' | 'calm' } }
    stageWhisper: null, // { mr, en }
    lastUnlockedGift: null,
    activeAudio: null,
    audioToken: 0,
    timers: [],
    dragSession: null,
    shelfReturnPhase: "turn",
  };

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
    const sep = url.includes("?") ? "&" : "?";
    return `${url}${sep}v=${playState.appVersion}`;
  }

  function resolveAsset(relPath, assetBaseOverride, bookIdOverride) {
    if (!relPath) return "";
    const bid = bookIdOverride || playState.lessonId;
    const base = assetBaseOverride != null ? assetBaseOverride : playState.assetBase;
    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.assets) {
      if (bid && bundle.assets[`${bid}::${relPath}`]) {
        return bundle.assets[`${bid}::${relPath}`];
      }
      if (!bookIdOverride && bundle.assets[relPath]) {
        return bundle.assets[relPath];
      }
      if (bundle.assets[relPath]) {
        return bundle.assets[relPath];
      }
    }
    return withVer(base + relPath);
  }

  function getTurnData(turn) {
    return (turn && turn.sourceData) || playState.data || {};
  }

  function getTurnAssetOpts(turn) {
    return {
      sourceAssetBase: turn && turn.sourceAssetBase != null ? turn.sourceAssetBase : playState.assetBase,
      sourceBookId: (turn && turn.sourceBookId) || playState.lessonId,
    };
  }

  function resolveTurnAsset(relPath, turn) {
    return resolveAsset(
      relPath,
      turn && turn.sourceAssetBase != null ? turn.sourceAssetBase : undefined,
      (turn && turn.sourceBookId) || undefined
    );
  }

  function getActiveProfileId() {
    try {
      if (window.MayaLeoJourney && typeof window.MayaLeoJourney.getActiveProfile === "function") {
        const prof = window.MayaLeoJourney.getActiveProfile();
        if (prof && prof.id) return String(prof.id);
      }
    } catch (_) {}
    return "default";
  }

  function loadStorageRoot() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (_) {}
    return {};
  }

  function saveStorageRoot(root) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(root));
    } catch (_) {}
  }

  function getBookProgress() {
    const root = loadStorageRoot();
    const pid = getActiveProfileId();
    const bid = playState.lessonId || "marathi-01-morning-routine";
    const entry = (root[pid] && root[pid][bid]) || {};
    const unlocked = Array.isArray(entry.unlocked) ? entry.unlocked.slice() : [];
    const roundsCompleted = Number(entry.roundsCompleted) || 0;
    return { unlocked, roundsCompleted };
  }

  function saveBookProgress(unlocked, roundsCompleted) {
    const root = loadStorageRoot();
    const pid = getActiveProfileId();
    const bid = playState.lessonId || "marathi-01-morning-routine";
    if (!root[pid] || typeof root[pid] !== "object") root[pid] = {};
    root[pid][bid] = {
      unlocked: Array.from(new Set(unlocked)),
      roundsCompleted: Number(roundsCompleted) || 0,
    };
    saveStorageRoot(root);
  }

  function addTimer(fn, ms) {
    const id = setTimeout(() => {
      playState.timers = playState.timers.filter((t) => t !== id);
      fn();
    }, ms);
    playState.timers.push(id);
    return id;
  }

  function clearTimers() {
    playState.timers.forEach((id) => clearTimeout(id));
    playState.timers = [];
  }

  function stopAudio() {
    playState.audioToken += 1;
    if (playState.activeAudio) {
      const a = playState.activeAudio;
      playState.activeAudio = null;
      a._cancelled = true;
      try {
        a.pause();
        a.currentTime = 0;
      } catch (_) {}
    }
    const stage = document.getElementById("play-stage");
    if (stage) {
      stage.querySelectorAll(".speaking").forEach((el) => el.classList.remove("speaking"));
    }
  }

  function isSoundOn() {
    if (playState.ctx && typeof playState.ctx.isSoundOn === "function") {
      return Boolean(playState.ctx.isSoundOn());
    }
    return true;
  }

  function playClip(audioSlug, opts) {
    const options = opts || {};
    const onDone = typeof options.onDone === "function" ? options.onDone : null;
    const triggerEl = options.triggerEl || null;
    const mutedDelayMs = typeof options.mutedDelayMs === "number" ? options.mutedDelayMs : 0;
    const sourceAssetBase = options.sourceAssetBase != null ? options.sourceAssetBase : undefined;
    const sourceBookId = options.sourceBookId || undefined;

    stopAudio();
    if (playState.ctx && typeof playState.ctx.stopMainAudio === "function") {
      playState.ctx.stopMainAudio();
    }

    const tok = playState.audioToken;

    if (!audioSlug || !isSoundOn()) {
      if (onDone) {
        if (mutedDelayMs > 0) {
          addTimer(() => {
            if (playState.open && playState.audioToken === tok) onDone();
          }, mutedDelayMs);
        } else {
          onDone();
        }
      }
      return false;
    }

    const src = resolveAsset(`assets/audio/${audioSlug}.mp3`, sourceAssetBase, sourceBookId);
    const audio = new Audio(src);
    audio._cancelled = false;
    playState.activeAudio = audio;
    if (triggerEl) triggerEl.classList.add("speaking");

    let settled = false;
    const finish = (useFallbackDelay) => {
      if (settled || audio._cancelled || playState.audioToken !== tok) return;
      settled = true;
      if (triggerEl) triggerEl.classList.remove("speaking");
      if (playState.activeAudio === audio) playState.activeAudio = null;
      if (onDone) {
        if (useFallbackDelay && mutedDelayMs > 0) {
          addTimer(() => {
            if (playState.open && playState.audioToken === tok) onDone();
          }, mutedDelayMs);
        } else {
          onDone();
        }
      }
    };

    audio.addEventListener("ended", () => finish(false));
    audio.addEventListener("error", () => finish(true));

    // Safety cap in case audio stalls on a mobile browser
    if (onDone) {
      addTimer(() => {
        if (!settled && playState.open && playState.audioToken === tok) {
          finish(false);
        }
      }, 6000);
    }

    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {
        finish(true);
      });
    }
    return true;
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

  function getShelfTitleEn() {
    const data = playState.data || {};
    const ui = data.ui_text || {};
    return data.shelf_title_en || ui.shelf_title_en || "Morning Shelf";
  }

  function getShelfTitleMr() {
    const data = playState.data || {};
    const ui = data.ui_text || {};
    return data.shelf_title_mr || ui.shelf_title_mr || "सकाळचे शेल्फ";
  }

  function pickReviewReplaceIndices(turnCount, reviewCount) {
    if (reviewCount <= 0 || turnCount <= 1) return [];
    if (turnCount >= 8 && reviewCount === 3) {
      const spreads = [
        [1, 3, 5],
        [1, 3, 6],
        [1, 4, 6],
        [2, 4, 6],
      ];
      return spreads[Math.floor(Math.random() * spreads.length)].slice();
    }
    const candidates = [];
    const start = turnCount >= 4 ? 1 : 0;
    const end = turnCount - 2; // always preserve final slot (Slot 8 finale)
    for (let i = start; i <= end; i += 1) candidates.push(i);
    return shuffleCopy(candidates).slice(0, reviewCount).sort((a, b) => a - b);
  }

  function selectRoundTurns(data, roundNum, prevRoundVariants, mixOpts) {
    const opts = mixOpts || {};
    const currentMeta = opts.currentMeta || {
      bookId: playState.lessonId || (data && data.book_id) || "",
      bookNumber: Number(playState.lessonBookNumber) || 1,
      titleMr: playState.lessonTitleMr || (data && data.title_mr) || "",
      assetBase: playState.assetBase || "",
    };
    const previousGames = Array.isArray(opts.previousGames) ? opts.previousGames : [];
    const reviewSeenKeys = opts.reviewSeenKeys instanceof Set ? opts.reviewSeenKeys : null;

    const turns = [];
    const nextPrev = {};
    const prevMap = prevRoundVariants || {};
    const usedVariantIds = new Set();
    const usedGiveKeys = new Set();

    const giveKeyOf = (slotType, variant) =>
      slotType === "give" && variant && variant.item && variant.target
        ? `${variant.item}::${variant.target}`
        : null;

    ((data && data.chapters) || []).forEach((chapter) => {
      (chapter.slots || []).forEach((slot) => {
        const variants = slot.variants || [];
        let chosen = variants[0];
        if (roundNum === 1) {
          chosen = variants.find((v) => v.id === slot.default_variant) || variants[0];
        } else if (variants.length > 1) {
          const prevId = prevMap[slot.id];
          const isFreshInRound = (v) => {
            if (usedVariantIds.has(v.id)) return false;
            const gk = giveKeyOf((v && v.type) || slot.type, v);
            if (gk && usedGiveKeys.has(gk)) return false;
            return true;
          };
          const freshAndNew = variants.filter((v) => v.id !== prevId && isFreshInRound(v));
          const freshAny = variants.filter((v) => isFreshInRound(v));
          const notPrev = variants.filter((v) => v.id !== prevId);
          const pickFrom = freshAndNew.length
            ? freshAndNew
            : freshAny.length
              ? freshAny
              : notPrev.length
                ? notPrev
                : variants;
          chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
        }
        const chosenType = (chosen && chosen.type) || slot.type;
        if (chosen) {
          usedVariantIds.add(chosen.id);
          const gk = giveKeyOf(chosenType, chosen);
          if (gk) usedGiveKeys.add(gk);
        }
        nextPrev[slot.id] = chosen ? chosen.id : "";
        turns.push({
          chapter,
          slot,
          type: chosenType,
          variant: chosen,
          trayOrder: chosenType === "give" ? shuffleCopy((chosen && chosen.tray) || []) : [],
          sourceBookId: currentMeta.bookId,
          sourceBookNumber: currentMeta.bookNumber,
          sourceTitleMr: currentMeta.titleMr,
          sourceAssetBase: currentMeta.assetBase,
          sourceData: data,
          isReviewTurn: false,
        });
      });
    });

    // Round 2+: mix up to 3 non-repeating surprise review turns from earlier books
    if (roundNum >= 2 && previousGames.length > 0 && turns.length >= 2) {
      const reviewPool = [];
      previousGames.forEach((pg) => {
        if (!pg || !pg.data || !Array.isArray(pg.data.chapters)) return;
        pg.data.chapters.forEach((chapter) => {
          (chapter.slots || []).forEach((slot) => {
            (slot.variants || []).forEach((variant) => {
              const candType = (variant && variant.type) || slot.type;
              reviewPool.push({
                key: `${pg.bookId}::${slot.id}::${variant.id}`,
                slotKey: `${pg.bookId}::${slot.id}`,
                chapter,
                slot,
                type: candType,
                variant,
                sourceBookId: pg.bookId,
                sourceBookNumber: pg.bookNumber,
                sourceTitleMr: pg.titleMr,
                sourceAssetBase: pg.assetBase,
                sourceData: pg.data,
              });
            });
          });
        });
      });

      const maxEligibleSlots = Math.max(0, turns.length >= 4 ? turns.length - 2 : turns.length - 1);
      const targetReviewCount = Math.min(3, reviewPool.length, maxEligibleSlots);
      const replaceIndices = pickReviewReplaceIndices(turns.length, targetReviewCount);

      if (replaceIndices.length > 0) {
        const replaceSet = new Set(replaceIndices);
        const activeVariantIds = new Set();
        const activeGiveKeys = new Set();
        turns.forEach((t, idx) => {
          if (replaceSet.has(idx)) return;
          if (t.variant && t.variant.id) activeVariantIds.add(t.variant.id);
          const gk = giveKeyOf(t.type, t.variant);
          if (gk) activeGiveKeys.add(gk);
        });

        const seen = reviewSeenKeys || new Set();
        const picked = [];
        const pickedKeys = new Set();
        const usedReviewSlots = new Set();

        const canPick = (cand, preferDistinctSlots) => {
          if (!cand || !cand.variant) return false;
          if (pickedKeys.has(cand.key)) return false;
          if (activeVariantIds.has(cand.variant.id)) return false;
          const gk = giveKeyOf(cand.type, cand.variant);
          if (gk && activeGiveKeys.has(gk)) return false;
          if (preferDistinctSlots && usedReviewSlots.has(cand.slotKey)) return false;
          return true;
        };

        const commitPick = (cand) => {
          picked.push(cand);
          pickedKeys.add(cand.key);
          usedReviewSlots.add(cand.slotKey);
          if (cand.variant && cand.variant.id) activeVariantIds.add(cand.variant.id);
          const gk = giveKeyOf(cand.type, cand.variant);
          if (gk) activeGiveKeys.add(gk);
          seen.add(cand.key);
        };

        const drawFrom = (candidates, preferDistinctSlots) => {
          for (let i = 0; i < candidates.length && picked.length < replaceIndices.length; i += 1) {
            if (canPick(candidates[i], preferDistinctSlots)) {
              commitPick(candidates[i]);
            }
          }
        };

        let unseen = reviewPool.filter((c) => !seen.has(c.key));
        if (unseen.length === 0) {
          reviewPool.forEach((c) => seen.delete(c.key));
          unseen = reviewPool.slice();
        }
        const shuffledUnseen = shuffleCopy(unseen);
        drawFrom(shuffledUnseen, true);
        if (picked.length < replaceIndices.length) {
          drawFrom(shuffledUnseen, false);
        }

        // If fewer unseen remained than needed, reset deck (keeping already-picked keys marked seen)
        if (picked.length < replaceIndices.length) {
          reviewPool.forEach((c) => {
            if (!pickedKeys.has(c.key)) seen.delete(c.key);
          });
          const refreshed = shuffleCopy(reviewPool);
          drawFrom(refreshed, true);
          if (picked.length < replaceIndices.length) {
            drawFrom(refreshed, false);
          }
        }

        picked.forEach((cand, i) => {
          const replaceIdx = replaceIndices[i];
          const replacedTurn = turns[replaceIdx];
          if (replacedTurn && replacedTurn.slot) {
            if (prevMap[replacedTurn.slot.id]) {
              nextPrev[replacedTurn.slot.id] = prevMap[replacedTurn.slot.id];
            } else {
              delete nextPrev[replacedTurn.slot.id];
            }
          }
          turns[replaceIdx] = {
            chapter: cand.chapter,
            slot: cand.slot,
            type: cand.type,
            variant: cand.variant,
            trayOrder: cand.type === "give" ? shuffleCopy((cand.variant && cand.variant.tray) || []) : [],
            sourceBookId: cand.sourceBookId,
            sourceBookNumber: cand.sourceBookNumber,
            sourceTitleMr: cand.sourceTitleMr,
            sourceAssetBase: cand.sourceAssetBase,
            sourceData: cand.sourceData,
            isReviewTurn: true,
          };
        });
      }
    }

    return { turns, nextPrev };
  }

  function buildRoundTurns() {
    const { turns, nextPrev } = selectRoundTurns(
      playState.data,
      playState.roundNum,
      playState.prevRoundVariants,
      {
        currentMeta: {
          bookId: playState.lessonId || (playState.data && playState.data.book_id) || "",
          bookNumber: Number(playState.lessonBookNumber) || 1,
          titleMr: playState.lessonTitleMr || (playState.data && playState.data.title_mr) || "",
          assetBase: playState.assetBase || "",
        },
        previousGames: playState.previousGames,
        reviewSeenKeys: playState.reviewSeenKeys,
      }
    );
    playState.prevRoundVariants = nextPrev;
    playState.turns = turns;
  }

  function getCharacterById(charId, dataOverride) {
    const data = dataOverride || playState.data;
    const chars = (data && data.characters) || [];
    return chars.find((c) => c.id === charId) || null;
  }

  function cleanupDrag() {
    const d = playState.dragSession;
    if (!d) return;
    playState.dragSession = null;
    window.removeEventListener("pointermove", d.onMove);
    window.removeEventListener("pointerup", d.onUp);
    window.removeEventListener("pointercancel", d.onCancel);
    if (d.ghostEl && d.ghostEl.parentNode) {
      d.ghostEl.parentNode.removeChild(d.ghostEl);
    }
    if (d.sourceEl) {
      d.sourceEl.classList.remove("is-dragging-source");
    }
    const stage = document.getElementById("play-stage");
    if (stage) {
      stage.querySelectorAll(".is-drop-hover").forEach((el) => el.classList.remove("is-drop-hover"));
      stage.querySelectorAll(".is-drop-ready").forEach((el) => el.classList.remove("is-drop-ready"));
    }
  }

  function resetTurnTransientState() {
    clearTimers();
    cleanupDrag();
    playState.turnSolved = false;
    playState.wakeTaps = 0;
    playState.pullTaps = 0;
    playState.actionTaps = 0;
    playState.selectedItemId = null;
    playState.placeSelected = false;
    playState.charPills = {};
    playState.stageWhisper = null;
  }

  function startRound(roundNum) {
    playState.roundNum = roundNum;
    playState.turnIndex = 0;
    playState.phase = "turn";
    playState.lastUnlockedGift = null;
    buildRoundTurns();
    resetTurnTransientState();
    renderStage(true);
  }

  function advanceTurn() {
    clearTimers();
    cleanupDrag();
    stopAudio();
    if (playState.turnIndex < playState.turns.length - 1) {
      playState.turnIndex += 1;
      playState.phase = "turn";
      resetTurnTransientState();
      renderStage(true);
    } else {
      enterGiftParcelPhase();
    }
  }

  function enterGiftParcelPhase() {
    clearTimers();
    cleanupDrag();
    stopAudio();
    playState.phase = "gift-parcel";
    playState.lastUnlockedGift = null;
    renderStage(false);
    const uiAudio = (playState.data && playState.data.ui_audio) || {};
    addTimer(() => {
      if (playState.open && playState.phase === "gift-parcel") {
        playClip(uiAudio.gift_ready || "play_gift_ready");
      }
    }, 180);
  }

  function unwrapGiftParcel() {
    if (playState.phase !== "gift-parcel") return;
    clearTimers();
    stopAudio();

    const gifts = (playState.data && playState.data.gifts) || [];
    const prog = getBookProgress();
    const nextUncollected = gifts.find((g) => !prog.unlocked.includes(g.id));
    let revealed = nextUncollected;
    const isNew = Boolean(nextUncollected);
    if (!revealed && gifts.length) {
      revealed = gifts[prog.roundsCompleted % gifts.length];
    }

    const updatedUnlocked = revealed ? Array.from(new Set(prog.unlocked.concat([revealed.id]))) : prog.unlocked;
    const updatedRounds = prog.roundsCompleted + 1;
    saveBookProgress(updatedUnlocked, updatedRounds);

    // Record gentle effort in My Journey without disturbing calm pacing
    try {
      if (window.MayaLeoJourney && typeof window.MayaLeoJourney.recordEffort === "function") {
        const bid = playState.lessonId || "marathi-01-morning-routine";
        window.MayaLeoJourney.recordEffort(`play:${bid}:r${updatedRounds}`);
        if (revealed) {
          window.MayaLeoJourney.recordEffort(`play:${bid}:gift:${revealed.id}`);
        }
      }
    } catch (_) {}

    playState.lastUnlockedGift = revealed ? { ...revealed, isNew } : null;
    playState.phase = "gift-shelf";
    renderStage(false);

    const uiAudio = (playState.data && playState.data.ui_audio) || {};
    const doneSlug = uiAudio.morning_done || "play_morning_done";
    if (revealed && revealed.audio) {
      playClip(revealed.audio, {
        mutedDelayMs: 0,
        onDone: () => {
          addTimer(() => {
            if (playState.open && playState.phase === "gift-shelf") {
              playClip(doneSlug);
            }
          }, 280);
        },
      });
    } else {
      playClip(doneSlug);
    }
  }

  function syncBodyDisplayVisibility() {
    if (!playState.ctx || typeof playState.ctx.getDisplayPrefs !== "function") return;
    const prefs = playState.ctx.getDisplayPrefs() || {};
    document.body.classList.toggle("hide-phonetic", prefs.showPhonetic === false);
    document.body.classList.toggle("hide-english", prefs.showEnglish === false);
  }

  function getChapterThemeClass() {
    if (playState.phase === "gift-parcel" || playState.phase === "gift-shelf") {
      return "play-theme-doorway";
    }
    const turn = playState.turns[playState.turnIndex];
    const theme = turn && turn.chapter && turn.chapter.theme_class;
    return theme ? `play-theme-${theme}` : "play-theme-dawn";
  }

  function renderTopBar(prog) {
    const giftsTotal = ((playState.data && playState.data.gifts) || []).length || 6;
    const giftsFound = prog.unlocked.length;
    const turn = playState.turns[playState.turnIndex];
    const isShelfPeek = playState.phase === "shelf-peek";
    const isGift = playState.phase === "gift-parcel" || playState.phase === "gift-shelf";
    const isReview = Boolean(turn && turn.isReviewTurn && !isGift && !isShelfPeek);

    let chapterMr = (playState.data && playState.data.title_mr) || "सकाळची मदत!";
    let chapterEn = (playState.data && playState.data.title_en) || "Morning Helper";
    if (isReview) {
      chapterMr = "आठवण!";
      chapterEn = (turn.chapter && turn.chapter.title_en) || "Remember!";
    } else if (turn && !isGift && !isShelfPeek) {
      chapterMr = turn.chapter.title_mr;
      chapterEn = turn.chapter.title_en;
    } else if (isGift) {
      chapterMr = "छोटी भेट";
      chapterEn = "Tiny Gift";
    } else if (isShelfPeek) {
      chapterMr = getShelfTitleMr();
      chapterEn = getShelfTitleEn();
    }

    const dotsHtml = playState.turns
      .map((_, i) => {
        const cls = isGift || i < playState.turnIndex
          ? "is-done"
          : i === playState.turnIndex && !isShelfPeek
            ? "is-current"
            : "";
        return `<span class="play-dot ${cls}" aria-hidden="true"></span>`;
      })
      .join("");

    const stepLabel = isGift
      ? `${playState.turns.length} / ${playState.turns.length}`
      : `${playState.turnIndex + 1} / ${playState.turns.length}`;

    return `
      <div class="play-top-bar">
        <div class="play-chapter-pill${isReview ? " is-review" : ""}"${isReview ? ` data-review-book="${escapeHtml(turn.sourceBookNumber)}"` : ""}>
          ${isReview ? `<span class="play-review-book">Book ${escapeHtml(turn.sourceBookNumber)}</span><span class="play-review-sep" aria-hidden="true">&middot;</span>` : ""}
          <span class="play-chapter-mr mr-serif">${escapeHtml(chapterMr)}</span>
          <span class="play-chapter-sep play-english" aria-hidden="true">&middot;</span>
          <span class="play-chapter-en play-english">${escapeHtml(chapterEn)}</span>
        </div>
        <div class="play-progress-wrap" aria-label="Progress ${escapeHtml(stepLabel)}">
          <div class="play-dots">${dotsHtml}</div>
          <span class="play-step-num">${escapeHtml(stepLabel)}</span>
        </div>
        <button type="button" class="play-gifts-pill${isShelfPeek ? " is-active" : ""}" data-play-toggle-shelf aria-pressed="${isShelfPeek ? "true" : "false"}">
          <span aria-hidden="true">&#127873;</span>
          <span>Gifts (${giftsFound}/${giftsTotal})</span>
        </button>
      </div>
    `;
  }

  function renderPromptCard(turn) {
    const v = turn.variant;
    return `
      <div class="play-prompt-card">
        <div class="play-prompt-texts">
          <p class="play-prompt-mr mr-serif">${escapeHtml(v.prompt_mr)}</p>
          <p class="play-prompt-ph play-phonetic">${escapeHtml(v.prompt_phonetic)}</p>
          <p class="play-prompt-en play-english">${escapeHtml(v.prompt_en)}</p>
        </div>
        <button type="button" id="play-btn-replay" class="round-speak-btn play-replay-btn" data-play-replay aria-label="Hear Marathi instruction again" title="Listen again">
          <span aria-hidden="true">&#128266;</span>
        </button>
      </div>
    `;
  }

  function renderStatusBar(turn) {
    if (playState.turnSolved) {
      const nextLabel = playState.turnIndex === playState.turns.length - 1 ? "Open Gift →" : "Next →";
      return `
        <div class="play-status-row is-solved">
          <span class="play-cue-text is-warm">शाब्बास! <span class="play-english">&middot; Lovely!</span></span>
          <button type="button" class="play-next-pill" data-play-next>${escapeHtml(nextLabel)}</button>
        </div>
      `;
    }

    if (playState.stageWhisper) {
      return `
        <div class="play-status-row">
          <span class="play-whisper-pill">
            <span class="mr-serif">${escapeHtml(playState.stageWhisper.mr)}</span>
            ${playState.stageWhisper.en ? `<span class="play-english"> &middot; ${escapeHtml(playState.stageWhisper.en)}</span>` : ""}
          </span>
        </div>
      `;
    }

    let cue = "";
    const v = (turn && turn.variant) || {};
    if (turn.type === "wake") {
      cue = playState.wakeTaps === 1
        ? "Almost awake… tap once more gently"
        : "Tap twice gently to wake";
    } else if (turn.type === "give") {
      cue = playState.selectedItemId
        ? "Now tap who should get it"
        : "Drag an item up, or tap item then friend";
    } else if (turn.type === "pull") {
      cue = v.hint_en || "Pull up or tap gently";
    } else if (turn.type === "action") {
      const allowSwipe = v.gesture === "swipe_or_tap";
      cue = v.hint_en || (allowSwipe ? "Swipe or tap gently" : "Tap gently");
    } else if (turn.type === "place") {
      cue = playState.placeSelected
        ? "Now tap above to place it"
        : v.hint_en || "Drag up to place, or tap item then picture";
    }
    return `
      <div class="play-status-row">
        <span class="play-cue-text">${escapeHtml(cue)}</span>
      </div>
    `;
  }

  function renderCharacterCard(ch, turn) {
    const turnData = getTurnData(turn);
    const isWake = turn.type === "wake";
    const isTarget = ch.id === turn.variant.target;
    const isSleeping = isWake && isTarget && !playState.turnSolved;
    const imgRel = isSleeping ? ch.sleepy_img : ch.awake_img;
    const pill = playState.charPills[ch.id];

    const classes = ["play-char-card"];
    if (isSleeping) classes.push("is-sleepy");
    if (isSleeping && playState.wakeTaps === 1) classes.push("is-stirring");
    if (playState.turnSolved && isTarget) classes.push("is-happy");
    if (turn.type === "give" && playState.selectedItemId && !playState.turnSolved) classes.push("is-drop-ready");

    const givenItem = playState.turnSolved && turn.type === "give" && isTarget
      ? (turnData.items || {})[turn.variant.item]
      : null;

    return `
      <button type="button" class="${classes.join(" ")}" data-char-id="${escapeHtml(ch.id)}" aria-label="${escapeHtml(ch.name_en)}">
        <div class="play-char-art-wrap">
          <img class="play-char-img" src="${escapeHtml(resolveTurnAsset(imgRel, turn))}" alt="${escapeHtml(ch.name_en)}" draggable="false" />
          ${isSleeping ? `<span class="play-sleepy-tag" aria-hidden="true">${playState.wakeTaps === 1 ? "✨" : "💤"}</span>` : ""}
          ${givenItem ? `<img class="play-given-badge" src="${escapeHtml(resolveTurnAsset(givenItem.img, turn))}" alt="" draggable="false" />` : ""}
          ${pill ? `
            <div class="play-speech-pill is-${escapeHtml(pill.tone || "calm")}" role="status">
              <span class="play-speech-mr mr-serif">${escapeHtml(pill.mr)}</span>
              ${pill.en ? `<span class="play-speech-en play-english">${escapeHtml(pill.en)}</span>` : ""}
            </div>
          ` : ""}
        </div>
        <div class="play-char-labels">
          <span class="play-char-mr mr-serif">${escapeHtml(ch.name_mr)}</span>
          <span class="play-char-sub">
            <span class="play-phonetic">${escapeHtml(ch.name_phonetic)}</span>
            <span class="play-char-dot play-phonetic play-english" aria-hidden="true">&middot;</span>
            <span class="play-english">${escapeHtml(ch.name_en)}</span>
          </span>
        </div>
      </button>
    `;
  }

  function renderGiveTray(turn) {
    const itemsMap = getTurnData(turn).items || {};
    const cardsHtml = (turn.trayOrder || []).map((itemId) => {
      const it = itemsMap[itemId];
      if (!it) return "";
      const selected = playState.selectedItemId === itemId;
      const solvedItem = playState.turnSolved && turn.variant.item === itemId;
      return `
        <button type="button"
          class="play-tray-card${selected ? " is-selected" : ""}${solvedItem ? " is-delivered" : ""}"
          data-item-id="${escapeHtml(itemId)}"
          aria-pressed="${selected ? "true" : "false"}"
          aria-label="${escapeHtml(it.en)}">
          <div class="play-tray-img-wrap">
            <img class="play-tray-img" src="${escapeHtml(resolveTurnAsset(it.img, turn))}" alt="${escapeHtml(it.en)}" draggable="false" />
          </div>
          <span class="play-tray-mr mr-serif">${escapeHtml(it.mr)}</span>
          <span class="play-tray-sub">
            <span class="play-phonetic">${escapeHtml(it.phonetic)}</span>
            <span class="play-tray-dot play-phonetic play-english" aria-hidden="true">&middot;</span>
            <span class="play-english">${escapeHtml(it.en)}</span>
          </span>
        </button>
      `;
    }).join("");

    return `
      <div class="play-tray-wrap" id="play-tray-wrap">
        <div class="play-tray-grid" role="group" aria-label="Helper items tray">
          ${cardsHtml}
        </div>
      </div>
    `;
  }

  function renderDirArrow(dir) {
    const d = dir || "";
    if (d !== "up" && d !== "right" && d !== "down" && d !== "flip") return "";
    let svgPath = "";
    if (d === "up") {
      svgPath = `<path d="M12 19V5M6 11l6-6 6 6"/>`;
    } else if (d === "right") {
      svgPath = `<path d="M5 12h14M13 6l6 6-6 6"/>`;
    } else if (d === "down") {
      svgPath = `<path d="M12 5v14M6 13l6 6 6-6"/>`;
    } else if (d === "flip") {
      svgPath = `<path d="M20 11a8 8 0 1 0 2 5.3"/><path d="M20 4v7h-7"/>`;
    }
    return `
      <span class="play-dir-arrow is-dir-${d}" data-arrow-dir="${d}" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${svgPath}</svg>
      </span>
    `;
  }

  function renderPullScene(turn) {
    const v = (turn && turn.variant) || {};
    const turnData = getTurnData(turn);
    const pull = turnData.pull_scene || {};
    const duckChar = getCharacterById(v.target || "duck", turnData) || getCharacterById("duck", turnData);

    const beforeImg = v.before_img || pull.daptar_duck_img;
    const afterLeftImg = v.after_left_img || pull.daptar_open_img;
    const afterRightImg = v.after_right_img || pull.duck_img;
    const beforeAlt = v.before_alt || "Duck peeking out of school bag";
    const afterLeftAlt = v.after_left_alt || "Open school bag";
    const afterRightAlt = v.after_right_alt || "Happy Duck";
    const successMr = v.success_mr || (duckChar && duckChar.thanks_mr) || "क्वॅक, धन्यवाद!";
    const successEn = v.success_en || (duckChar && duckChar.thanks_en) || "Quack, thank you!";
    const arrowDir = v.arrow_dir || "up";

    if (playState.turnSolved) {
      return `
        <div class="play-pull-stage is-rescued">
          <div class="play-pull-rescued-pair">
            <div class="play-pull-bag-open">
              <img src="${escapeHtml(resolveTurnAsset(afterLeftImg, turn))}" alt="${escapeHtml(afterLeftAlt)}" draggable="false" />
            </div>
            <div class="play-pull-duck-pop">
              <img src="${escapeHtml(resolveTurnAsset(afterRightImg, turn))}" alt="${escapeHtml(afterRightAlt)}" draggable="false" />
              <div class="play-speech-pill is-ok" role="status">
                <span class="play-speech-mr mr-serif">${escapeHtml(successMr)}</span>
                ${successEn ? `<span class="play-speech-en play-english">${escapeHtml(successEn)}</span>` : ""}
              </div>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="play-pull-stage">
        <button type="button" id="play-pull-target" class="play-pull-card" data-play-pull aria-label="${escapeHtml(v.prompt_en || beforeAlt)}">
          ${renderDirArrow(arrowDir)}
          <img class="play-pull-img" src="${escapeHtml(resolveTurnAsset(beforeImg, turn))}" alt="${escapeHtml(beforeAlt)}" draggable="false" />
        </button>
      </div>
    `;
  }

  function renderActionScene(turn) {
    const v = (turn && turn.variant) || {};
    const allowSwipe = v.gesture === "swipe_or_tap";
    const beforeAlt = v.before_alt || v.prompt_en || "Interactive scene";
    const afterAlt = v.after_alt || beforeAlt;

    if (playState.turnSolved) {
      return `
        <div class="play-action-stage is-done">
          <div class="play-action-card is-done">
            <div class="play-action-img-wrap">
              <img class="play-action-img is-revealed" src="${escapeHtml(resolveTurnAsset(v.after_img || v.before_img, turn))}" alt="${escapeHtml(afterAlt)}" draggable="false" />
            </div>
            ${v.success_mr ? `
              <div class="play-speech-pill is-ok" role="status">
                <span class="play-speech-mr mr-serif">${escapeHtml(v.success_mr)}</span>
                ${v.success_en ? `<span class="play-speech-en play-english">${escapeHtml(v.success_en)}</span>` : ""}
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    return `
      <div class="play-action-stage">
        <button type="button"
          id="play-action-target"
          class="play-action-card${allowSwipe ? " is-swipeable" : ""}"
          data-play-action
          aria-label="${escapeHtml(v.prompt_en || beforeAlt)}">
          ${renderDirArrow(v.arrow_dir)}
          <div class="play-action-img-wrap">
            <img class="play-action-img" src="${escapeHtml(resolveTurnAsset(v.before_img, turn))}" alt="${escapeHtml(beforeAlt)}" draggable="false" />
          </div>
        </button>
      </div>
    `;
  }

  function renderPlaceScene(turn) {
    const v = (turn && turn.variant) || {};
    const targetImg = v.target_img || v.before_img;
    const targetAlt = v.target_alt || v.before_alt || v.prompt_en || "Target scene";
    const afterImg = v.after_img || targetImg;
    const afterAlt = v.after_alt || targetAlt;
    const objAlt = v.object_alt || v.object_en || v.object_mr || "Item to place";

    if (playState.turnSolved) {
      return `
        <div class="play-place-stage is-done">
          <div class="play-place-target is-done" id="play-place-target">
            <div class="play-place-target-wrap">
              <img class="play-place-target-img is-revealed" src="${escapeHtml(resolveTurnAsset(afterImg, turn))}" alt="${escapeHtml(afterAlt)}" draggable="false" />
            </div>
            ${v.success_mr ? `
              <div class="play-speech-pill is-ok" role="status">
                <span class="play-speech-mr mr-serif">${escapeHtml(v.success_mr)}</span>
                ${v.success_en ? `<span class="play-speech-en play-english">${escapeHtml(v.success_en)}</span>` : ""}
              </div>
            ` : ""}
          </div>
        </div>
      `;
    }

    const sel = Boolean(playState.placeSelected);
    return `
      <div class="play-place-stage">
        <button type="button"
          id="play-place-target"
          class="play-place-target${sel ? " is-drop-ready" : ""}"
          data-play-place-target
          aria-label="${escapeHtml(targetAlt)}">
          <div class="play-place-target-wrap">
            <img class="play-place-target-img" src="${escapeHtml(resolveTurnAsset(targetImg, turn))}" alt="${escapeHtml(targetAlt)}" draggable="false" />
          </div>
        </button>
        <div class="play-place-cue-arrow${sel ? " is-active" : ""}" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>
        </div>
        <button type="button"
          id="play-place-object"
          class="play-place-object${sel ? " is-selected" : ""}"
          data-play-place-object
          aria-pressed="${sel ? "true" : "false"}"
          aria-label="${escapeHtml(objAlt)}">
          <div class="play-place-object-img-wrap">
            <img class="play-place-object-img" src="${escapeHtml(resolveTurnAsset(v.object_img, turn))}" alt="${escapeHtml(objAlt)}" draggable="false" />
          </div>
          <div class="play-place-object-labels">
            <span class="play-place-object-mr mr-serif">${escapeHtml(v.object_mr || "")}</span>
            ${v.object_en ? `<span class="play-place-object-en play-english">${escapeHtml(v.object_en)}</span>` : ""}
          </div>
        </button>
      </div>
    `;
  }

  function renderGiftParcelView() {
    const ui = (playState.data && playState.data.ui_text) || {};
    const parcelImg = resolveAsset(playState.data.gift_parcel_img);
    return `
      <div class="play-gift-stage">
        <p class="play-gift-mr mr-serif">${escapeHtml(ui.gift_ready_mr || "शाब्बास! तुझ्यासाठी एक छोटी भेट आहे!")}</p>
        <p class="play-gift-en play-english">${escapeHtml(ui.gift_ready_en || "Well done! Here is a tiny gift for you!")}</p>
        <button type="button" class="play-parcel-btn" data-play-unwrap aria-label="Open your tiny gift">
          <img class="play-parcel-img" src="${escapeHtml(parcelImg)}" alt="Wrapped kraft-paper gift parcel" draggable="false" />
          <span class="play-parcel-cta">Tap gently to open</span>
        </button>
      </div>
    `;
  }

  function renderMorningShelfGrid(prog, highlightId) {
    const gifts = (playState.data && playState.data.gifts) || [];
    const shelfTitleEn = getShelfTitleEn();
    return `
      <div class="play-shelf-grid" role="group" aria-label="${escapeHtml(shelfTitleEn)}">
        ${gifts.map((g) => {
          const unlocked = prog.unlocked.includes(g.id);
          const isJust = highlightId && highlightId === g.id;
          if (!unlocked) {
            return `
              <div class="play-shelf-slot is-locked" aria-label="Locked keepsake">
                <div class="play-shelf-silhouette" aria-hidden="true">?</div>
                <span class="play-shelf-lock-lbl">Locked</span>
              </div>
            `;
          }
          return `
            <button type="button" class="play-shelf-slot is-unlocked${isJust ? " is-just-unlocked" : ""}" data-shelf-gift="${escapeHtml(g.id)}" aria-label="${escapeHtml(g.title_en)}">
              <img class="play-shelf-img" src="${escapeHtml(resolveAsset(g.img))}" alt="${escapeHtml(g.title_en)}" draggable="false" />
              <span class="play-shelf-mr mr-serif">${escapeHtml(g.title_mr)}</span>
              <span class="play-shelf-sub">
                <span class="play-phonetic">${escapeHtml(g.title_phonetic)}</span>
                <span class="play-tray-dot play-phonetic play-english" aria-hidden="true">&middot;</span>
                <span class="play-english">${escapeHtml(g.title_en)}</span>
              </span>
            </button>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderGiftShelfView(prog) {
    const ui = (playState.data && playState.data.ui_text) || {};
    const rev = playState.lastUnlockedGift;
    const total = ((playState.data && playState.data.gifts) || []).length || 6;
    const shelfTitleEn = getShelfTitleEn();

    return `
      <div class="play-shelf-view">
        ${rev ? `
          <div class="play-reveal-banner">
            <img class="play-reveal-img" src="${escapeHtml(resolveAsset(rev.img))}" alt="${escapeHtml(rev.title_en)}" draggable="false" />
            <div class="play-reveal-texts">
              <span class="play-reveal-kicker">${rev.isNew ? "NEW KEEPSAKE" : "KEEPSAKE"} &middot; ${prog.unlocked.length} / ${total}</span>
              <p class="play-reveal-title mr-serif">${escapeHtml(rev.title_mr)} <span class="play-english play-reveal-en">&middot; ${escapeHtml(rev.title_en)}</span></p>
              <p class="play-reveal-note mr-serif">${escapeHtml(rev.note_mr)} <span class="play-english">&middot; ${escapeHtml(rev.note_en)}</span></p>
            </div>
          </div>
        ` : ""}
        <div class="play-done-copy">
          <p class="play-done-mr mr-serif">${escapeHtml(ui.morning_done_mr || "मस्त मदत केलीस! सगळे शाळेला तयार झाले!")}</p>
          <p class="play-done-en play-english">${escapeHtml(ui.morning_done_en || "You helped so well! Everyone is ready for school!")}</p>
        </div>
        <div class="play-shelf-header-line">
          <span class="play-shelf-label">${escapeHtml(shelfTitleEn)} &middot; Tap a keepsake to listen</span>
        </div>
        ${renderMorningShelfGrid(prog, rev && rev.id)}
        <div class="play-end-actions">
          <button type="button" class="primary-btn play-again-btn" data-play-again>
            <span class="mr-serif">पुन्हा खेळूया!</span> &middot; Play Again
          </button>
          <button type="button" class="nav-btn play-back-book-btn" data-play-back-book>
            Back to Book
          </button>
        </div>
      </div>
    `;
  }

  function renderShelfPeekView(prog) {
    const total = ((playState.data && playState.data.gifts) || []).length || 6;
    const shelfTitleMr = getShelfTitleMr();
    const shelfTitleEn = getShelfTitleEn();
    return `
      <div class="play-shelf-view is-peek">
        <div class="play-shelf-peek-head">
          <div>
            <h3 class="play-peek-title mr-serif">${escapeHtml(shelfTitleMr)} <span class="play-english">&middot; ${escapeHtml(shelfTitleEn)}</span></h3>
            <p class="play-peek-sub">${prog.unlocked.length} of ${total} keepsakes collected &middot; Tap any unlocked piece to listen</p>
          </div>
          <button type="button" class="nav-btn" data-play-close-shelf>&larr; Back to Game</button>
        </div>
        ${renderMorningShelfGrid(prog, null)}
      </div>
    `;
  }

  function renderStage(autoPlayPrompt) {
    const stage = document.getElementById("play-stage");
    if (!stage || !playState.data) return;

    syncBodyDisplayVisibility();
    const prog = getBookProgress();
    const themeClass = getChapterThemeClass();
    stage.className = `play-stage ${themeClass}`;

    let bodyHtml = "";
    if (playState.phase === "shelf-peek") {
      stage.dataset.reviewTurn = "false";
      stage.dataset.sourceBook = playState.lessonId || "";
      bodyHtml = renderShelfPeekView(prog);
    } else if (playState.phase === "gift-parcel") {
      stage.dataset.reviewTurn = "false";
      stage.dataset.sourceBook = playState.lessonId || "";
      bodyHtml = renderGiftParcelView();
    } else if (playState.phase === "gift-shelf") {
      stage.dataset.reviewTurn = "false";
      stage.dataset.sourceBook = playState.lessonId || "";
      bodyHtml = renderGiftShelfView(prog);
    } else {
      const turn = playState.turns[playState.turnIndex];
      const chars = getTurnData(turn).characters || [];
      stage.dataset.reviewTurn = turn && turn.isReviewTurn ? "true" : "false";
      stage.dataset.sourceBook = (turn && turn.sourceBookId) || playState.lessonId || "";
      let interactiveHtml = "";
      if (turn.type === "wake") {
        interactiveHtml = `
          <div class="play-chars-grid" role="group" aria-label="Maya, Leo, and Duck">
            ${chars.map((ch) => renderCharacterCard(ch, turn)).join("")}
          </div>
        `;
      } else if (turn.type === "give") {
        interactiveHtml = `
          <div class="play-chars-grid" role="group" aria-label="Maya, Leo, and Duck">
            ${chars.map((ch) => renderCharacterCard(ch, turn)).join("")}
          </div>
          ${renderGiveTray(turn)}
        `;
      } else if (turn.type === "pull") {
        interactiveHtml = renderPullScene(turn);
      } else if (turn.type === "action") {
        interactiveHtml = renderActionScene(turn);
      } else if (turn.type === "place") {
        interactiveHtml = renderPlaceScene(turn);
      }

      bodyHtml = `
        ${renderPromptCard(turn)}
        ${renderStatusBar(turn)}
        <div class="play-arena play-arena-${escapeHtml(turn.type)}">
          ${interactiveHtml}
        </div>
      `;
    }

    stage.innerHTML = `
      ${renderTopBar(prog)}
      <div class="play-board">
        ${bodyHtml}
      </div>
    `;

    bindStageEvents(stage);

    if (autoPlayPrompt && playState.phase === "turn") {
      const turn = playState.turns[playState.turnIndex];
      const scheduledIdx = playState.turnIndex;
      const replayBtn = stage.querySelector("[data-play-replay]");
      addTimer(() => {
        if (playState.open && playState.phase === "turn" && !playState.turnSolved && playState.turnIndex === scheduledIdx) {
          playClip(turn.variant.audio, { triggerEl: replayBtn, ...getTurnAssetOpts(turn) });
        }
      }, 160);
    }
  }

  function handleWakeTap(charId) {
    if (playState.turnSolved) return;
    const turn = playState.turns[playState.turnIndex];
    const turnData = getTurnData(turn);
    const turnAssetOpts = getTurnAssetOpts(turn);
    const targetId = turn.variant.target;
    const uiAudio = turnData.ui_audio || {};
    const uiText = turnData.ui_text || {};

    if (charId !== targetId) {
      playState.charPills = {
        [charId]: {
          mr: uiText.try_again_mr || "पुन्हा ऐकून बघ.",
          en: uiText.try_again_en || "Listen again and try.",
          tone: "calm",
        },
      };
      playState.stageWhisper = null;
      renderStage(false);
      pulseElement(`.play-char-card[data-char-id="${charId}"]`, "is-gentle-wiggle");
      playClip(uiAudio.try_again || "play_try_again", turnAssetOpts);
      return;
    }

    playState.charPills = {};
    playState.stageWhisper = null;

    if (playState.wakeTaps === 0) {
      const wakeAgainMr = uiText.wake_again_mr || "परत उठव!";
      const wakeAgainEn = uiText.wake_again_en || "Wake again!";
      playState.wakeTaps = 1;
      playState.charPills = {
        [charId]: { mr: "हं…", en: "Stirring…", tone: "calm" },
      };
      playState.stageWhisper = {
        mr: wakeAgainMr,
        en: wakeAgainEn,
      };
      renderStage(false);
      pulseElement(`.play-char-card[data-char-id="${charId}"]`, "is-gentle-wiggle");
      playClip(uiAudio.wake_again || "play_wake_again", turnAssetOpts);
      return;
    }

    // Tap 2 -> Wake up!
    playState.wakeTaps = 2;
    playState.turnSolved = true;
    const targetChar = getCharacterById(targetId, turnData);
    playState.charPills = {
      [targetId]: {
        mr: (targetChar && targetChar.wake_ok_mr) || "सुप्रभात! धन्यवाद!",
        en: (targetChar && targetChar.wake_ok_en) || "Good morning! Thank you!",
        tone: "ok",
      },
    };
    renderStage(false);

    const solvedIndex = playState.turnIndex;
    playClip(targetChar && targetChar.wake_ok_audio, {
      ...turnAssetOpts,
      mutedDelayMs: 1400,
      onDone: () => {
        addTimer(() => {
          if (playState.open && playState.phase === "turn" && playState.turnIndex === solvedIndex) {
            advanceTurn();
          }
        }, 420);
      },
    });
  }

  function evaluateGive(itemId, charId) {
    if (playState.turnSolved || !itemId || !charId) return;
    const turn = playState.turns[playState.turnIndex];
    const turnData = getTurnData(turn);
    const turnAssetOpts = getTurnAssetOpts(turn);
    const targetItem = turn.variant.item;
    const targetCharId = turn.variant.target;
    const uiAudio = turnData.ui_audio || {};
    const uiText = turnData.ui_text || {};

    playState.selectedItemId = null;

    // 1. Right item + right character
    if (itemId === targetItem && charId === targetCharId) {
      playState.turnSolved = true;
      playState.stageWhisper = null;
      const targetChar = getCharacterById(targetCharId, turnData);
      playState.charPills = {
        [targetCharId]: {
          mr: (targetChar && targetChar.thanks_mr) || "धन्यवाद!",
          en: (targetChar && targetChar.thanks_en) || "Thank you!",
          tone: "ok",
        },
      };
      renderStage(false);

      const solvedIndex = playState.turnIndex;
      playClip(targetChar && targetChar.thanks_audio, {
        ...turnAssetOpts,
        mutedDelayMs: 1400,
        onDone: () => {
          addTimer(() => {
            if (playState.open && playState.phase === "turn" && playState.turnIndex === solvedIndex) {
              advanceTurn();
            }
          }, 420);
        },
      });
      return;
    }

    // 2. Right item + wrong character
    if (itemId === targetItem && charId !== targetCharId) {
      const wrongChar = getCharacterById(charId, turnData);
      playState.stageWhisper = null;
      playState.charPills = {
        [charId]: {
          mr: (wrongChar && wrongChar.wrong_mr) || "अरे, हे माझ्यासाठी नाही!",
          en: (wrongChar && wrongChar.wrong_en) || "Oh, this isn't for me!",
          tone: "calm",
        },
      };
      renderStage(false);
      pulseElement(`.play-char-card[data-char-id="${charId}"]`, "is-gentle-wiggle");
      playClip((wrongChar && wrongChar.wrong_audio) || "play_wrong_char", turnAssetOpts);
      return;
    }

    // 3. Wrong item (dropped on any character)
    playState.charPills = {};
    playState.stageWhisper = {
      mr: uiText.try_again_mr || "पुन्हा ऐकून बघ.",
      en: uiText.try_again_en || "Listen again and try.",
    };
    renderStage(false);
    pulseElement(`.play-tray-card[data-item-id="${itemId}"]`, "is-gentle-wiggle");
    const curIdx = playState.turnIndex;
    playClip(uiAudio.try_again || "play_try_again", {
      ...turnAssetOpts,
      mutedDelayMs: 0,
      onDone: () => {
        addTimer(() => {
          if (playState.open && playState.phase === "turn" && !playState.turnSolved && playState.turnIndex === curIdx) {
            const replayBtn = document.getElementById("play-btn-replay");
            playClip(turn.variant.audio, { triggerEl: replayBtn, ...turnAssetOpts });
          }
        }, 260);
      },
    });
  }

  function triggerPullRescue() {
    if (playState.turnSolved) return;
    playState.turnSolved = true;
    playState.pullTaps = 2;
    playState.stageWhisper = null;
    renderStage(false);

    const turn = playState.turns[playState.turnIndex];
    const turnData = getTurnData(turn);
    const turnAssetOpts = getTurnAssetOpts(turn);
    const v = (turn && turn.variant) || {};
    const duckChar = getCharacterById(v.target || "duck", turnData) || getCharacterById("duck", turnData);
    const solvedIndex = playState.turnIndex;
    const successAudio = v.success_audio || (duckChar && duckChar.thanks_audio) || "play_thanks_duck";
    playClip(successAudio, {
      ...turnAssetOpts,
      mutedDelayMs: 1500,
      onDone: () => {
        addTimer(() => {
          if (playState.open && playState.phase === "turn" && playState.turnIndex === solvedIndex) {
            advanceTurn();
          }
        }, 520);
      },
    });
  }

  function triggerActionComplete() {
    if (playState.turnSolved) return;
    playState.turnSolved = true;
    playState.actionTaps = 2;
    playState.stageWhisper = null;
    renderStage(false);

    const turn = playState.turns[playState.turnIndex];
    const turnAssetOpts = getTurnAssetOpts(turn);
    const v = (turn && turn.variant) || {};
    const solvedIndex = playState.turnIndex;
    playClip(v.success_audio || "", {
      ...turnAssetOpts,
      mutedDelayMs: 1450,
      onDone: () => {
        addTimer(() => {
          if (playState.open && playState.phase === "turn" && playState.turnIndex === solvedIndex) {
            advanceTurn();
          }
        }, 460);
      },
    });
  }

  function triggerPlaceComplete() {
    if (playState.turnSolved) return;
    playState.turnSolved = true;
    playState.placeSelected = false;
    playState.stageWhisper = null;
    renderStage(false);

    const turn = playState.turns[playState.turnIndex];
    const turnAssetOpts = getTurnAssetOpts(turn);
    const v = (turn && turn.variant) || {};
    const solvedIndex = playState.turnIndex;
    playClip(v.success_audio || "", {
      ...turnAssetOpts,
      mutedDelayMs: 1450,
      onDone: () => {
        addTimer(() => {
          if (playState.open && playState.phase === "turn" && playState.turnIndex === solvedIndex) {
            advanceTurn();
          }
        }, 460);
      },
    });
  }

  function pulseElement(selector, cls) {
    const stage = document.getElementById("play-stage");
    if (!stage) return;
    const el = stage.querySelector(selector);
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    addTimer(() => {
      if (el) el.classList.remove(cls);
    }, 520);
  }

  function findCharCardAtPoint(clientX, clientY) {
    const stage = document.getElementById("play-stage");
    if (!stage) return null;
    const cards = Array.from(stage.querySelectorAll(".play-char-card"));
    const pad = 12;
    for (let i = 0; i < cards.length; i += 1) {
      const r = cards[i].getBoundingClientRect();
      if (
        clientX >= r.left - pad &&
        clientX <= r.right + pad &&
        clientY >= r.top - pad &&
        clientY <= r.bottom + pad
      ) {
        return cards[i];
      }
    }
    return null;
  }

  function bindGiveTrayPointer(stage, turn) {
    const trayCards = stage.querySelectorAll(".play-tray-card");
    const itemsMap = getTurnData(turn).items || {};
    trayCards.forEach((card) => {
      card.addEventListener("pointerdown", (ev) => {
        if (playState.turnSolved) return;
        if (ev.pointerType === "mouse" && ev.button !== 0) return;

        cleanupDrag();
        const itemId = card.dataset.itemId;
        const startX = ev.clientX;
        const startY = ev.clientY;
        const pointerId = ev.pointerId;
        let isDragging = false;
        let hoveredCharEl = null;
        let ghostEl = null;

        const createGhost = (x, y) => {
          const it = itemsMap[itemId];
          if (!it) return null;
          const g = document.createElement("div");
          g.className = "play-drag-ghost";
          g.innerHTML = `
            <img src="${escapeHtml(resolveTurnAsset(it.img, turn))}" alt="" draggable="false" />
            <span class="mr-serif">${escapeHtml(it.mr)}</span>
          `;
          g.style.left = `${x}px`;
          g.style.top = `${y}px`;
          document.body.appendChild(g);
          return g;
        };

        const onMove = (moveEv) => {
          if (moveEv.pointerId !== pointerId) return;
          const dx = moveEv.clientX - startX;
          const dy = moveEv.clientY - startY;
          if (!isDragging && Math.hypot(dx, dy) > 10) {
            isDragging = true;
            ghostEl = createGhost(moveEv.clientX, moveEv.clientY);
            if (playState.dragSession) playState.dragSession.ghostEl = ghostEl;
            card.classList.add("is-dragging-source");
            stage.querySelectorAll(".play-char-card").forEach((c) => c.classList.add("is-drop-ready"));
          }
          if (isDragging && ghostEl) {
            ghostEl.style.left = `${moveEv.clientX}px`;
            ghostEl.style.top = `${moveEv.clientY}px`;
            const targetCard = findCharCardAtPoint(moveEv.clientX, moveEv.clientY);
            if (hoveredCharEl && hoveredCharEl !== targetCard) {
              hoveredCharEl.classList.remove("is-drop-hover");
            }
            hoveredCharEl = targetCard;
            if (hoveredCharEl) hoveredCharEl.classList.add("is-drop-hover");
          }
        };

        const onUp = (upEv) => {
          if (upEv.pointerId !== pointerId) return;
          const dropCard = isDragging ? findCharCardAtPoint(upEv.clientX, upEv.clientY) : null;
          const wasDragging = isDragging;
          cleanupDrag();

          if (wasDragging) {
            if (dropCard && dropCard.dataset.charId) {
              evaluateGive(itemId, dropCard.dataset.charId);
            }
            return;
          }

          // Tap-to-select toggle
          playState.selectedItemId = playState.selectedItemId === itemId ? null : itemId;
          playState.charPills = {};
          playState.stageWhisper = null;
          renderStage(false);
        };

        const onCancel = (cancelEv) => {
          if (cancelEv.pointerId !== pointerId) return;
          cleanupDrag();
        };

        playState.dragSession = {
          sourceEl: card,
          ghostEl: null,
          onMove,
          onUp,
          onCancel,
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
        window.addEventListener("pointercancel", onCancel);
      });
    });
  }

  function bindPullPointer(stage, turn) {
    const pullBtn = stage.querySelector("[data-play-pull]");
    if (!pullBtn) return;

    const v = (turn && turn.variant) || {};
    const arrowDir = v.arrow_dir || "up";

    pullBtn.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        triggerPullRescue();
      }
    });

    pullBtn.addEventListener("pointerdown", (ev) => {
      if (playState.turnSolved) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;

      cleanupDrag();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const pointerId = ev.pointerId;
      let pulled = false;

      const onMove = (moveEv) => {
        if (moveEv.pointerId !== pointerId || pulled) return;
        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;
        const dist = Math.hypot(dx, dy);
        if (arrowDir === "right") {
          if (dx > 0) {
            const shift = Math.min(48, dx * 0.65);
            pullBtn.style.transform = `translateX(${shift}px)`;
          }
          if (dx > 34 || dist > 42) {
            pulled = true;
            pullBtn.style.transform = "";
            cleanupDrag();
            triggerPullRescue();
          }
        } else if (arrowDir === "down") {
          if (dy > 0) {
            const shift = Math.min(48, dy * 0.65);
            pullBtn.style.transform = `translateY(${shift}px)`;
          }
          if (dy > 34 || dist > 42) {
            pulled = true;
            pullBtn.style.transform = "";
            cleanupDrag();
            triggerPullRescue();
          }
        } else {
          if (dy < 0) {
            const shift = Math.max(-52, dy * 0.65);
            pullBtn.style.transform = `translateY(${shift}px)`;
          }
          if (dy < -34 || dist > 42) {
            pulled = true;
            pullBtn.style.transform = "";
            cleanupDrag();
            triggerPullRescue();
          }
        }
      };

      const onUp = (upEv) => {
        if (upEv.pointerId !== pointerId) return;
        pullBtn.style.transform = "";
        cleanupDrag();
        if (pulled) return;
        // Instant 1-tap or pull completion
        triggerPullRescue();
      };

      const onCancel = (cancelEv) => {
        if (cancelEv.pointerId !== pointerId) return;
        pullBtn.style.transform = "";
        cleanupDrag();
      };

      playState.dragSession = {
        sourceEl: pullBtn,
        ghostEl: null,
        onMove,
        onUp,
        onCancel,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });
  }

  function bindActionPointer(stage, turn) {
    const actionBtn = stage.querySelector("[data-play-action]");
    if (!actionBtn) return;

    const v = (turn && turn.variant) || {};
    const allowSwipe = v.gesture === "swipe_or_tap" || Boolean(v.arrow_dir);

    actionBtn.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        triggerActionComplete();
      }
    });

    actionBtn.addEventListener("pointerdown", (ev) => {
      if (playState.turnSolved) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;

      cleanupDrag();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const pointerId = ev.pointerId;
      const imgEl = actionBtn.querySelector(".play-action-img");
      let completed = false;

      const resetImgShift = () => {
        if (imgEl) imgEl.style.transform = "";
      };

      const onMove = (moveEv) => {
        if (moveEv.pointerId !== pointerId || completed || !allowSwipe) return;
        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;
        const dist = Math.hypot(dx, dy);
        if (imgEl) {
          const sx = Math.max(-22, Math.min(22, dx * 0.42));
          const sy = Math.max(-22, Math.min(22, dy * 0.42));
          imgEl.style.transform = `translate(${sx}px, ${sy}px)`;
        }
        if (dist > 34) {
          completed = true;
          resetImgShift();
          cleanupDrag();
          triggerActionComplete();
        }
      };

      const onUp = (upEv) => {
        if (upEv.pointerId !== pointerId) return;
        resetImgShift();
        cleanupDrag();
        if (completed) return;
        // Instant 1-tap or 1-swipe completion
        triggerActionComplete();
      };

      const onCancel = (cancelEv) => {
        if (cancelEv.pointerId !== pointerId) return;
        resetImgShift();
        cleanupDrag();
      };

      playState.dragSession = {
        sourceEl: actionBtn,
        ghostEl: null,
        onMove,
        onUp,
        onCancel,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });
  }

  function isPointOverPlaceTarget(stage, clientX, clientY) {
    const targetEl = stage.querySelector("[data-play-place-target]");
    if (!targetEl) return false;
    const r = targetEl.getBoundingClientRect();
    const pad = 18;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  }

  function bindPlacePointer(stage, turn) {
    const objBtn = stage.querySelector("[data-play-place-object]");
    const targetBtn = stage.querySelector("[data-play-place-target]");
    if (!objBtn || !targetBtn) return;

    const v = (turn && turn.variant) || {};

    objBtn.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        if (playState.turnSolved) return;
        playState.placeSelected = !playState.placeSelected;
        renderStage(false);
      }
    });

    targetBtn.addEventListener("click", () => {
      if (playState.turnSolved) return;
      if (playState.placeSelected) {
        triggerPlaceComplete();
      } else {
        pulseElement("#play-place-object", "is-tray-nudge");
      }
    });

    objBtn.addEventListener("pointerdown", (ev) => {
      if (playState.turnSolved) return;
      if (ev.pointerType === "mouse" && ev.button !== 0) return;

      cleanupDrag();
      const startX = ev.clientX;
      const startY = ev.clientY;
      const pointerId = ev.pointerId;
      let isDragging = false;
      let ghostEl = null;

      const createGhost = (x, y) => {
        const g = document.createElement("div");
        g.className = "play-drag-ghost";
        g.innerHTML = `
          <img src="${escapeHtml(resolveTurnAsset(v.object_img, turn))}" alt="" draggable="false" />
          <span class="mr-serif">${escapeHtml(v.object_mr || "")}</span>
        `;
        g.style.left = `${x}px`;
        g.style.top = `${y}px`;
        document.body.appendChild(g);
        return g;
      };

      const onMove = (moveEv) => {
        if (moveEv.pointerId !== pointerId) return;
        const dx = moveEv.clientX - startX;
        const dy = moveEv.clientY - startY;
        if (!isDragging && Math.hypot(dx, dy) > 10) {
          isDragging = true;
          ghostEl = createGhost(moveEv.clientX, moveEv.clientY);
          if (playState.dragSession) playState.dragSession.ghostEl = ghostEl;
          objBtn.classList.add("is-dragging-source");
          targetBtn.classList.add("is-drop-ready");
        }
        if (isDragging && ghostEl) {
          ghostEl.style.left = `${moveEv.clientX}px`;
          ghostEl.style.top = `${moveEv.clientY}px`;
          const over = isPointOverPlaceTarget(stage, moveEv.clientX, moveEv.clientY);
          targetBtn.classList.toggle("is-drop-hover", over);
        }
      };

      const onUp = (upEv) => {
        if (upEv.pointerId !== pointerId) return;
        const droppedOnTarget = isDragging && isPointOverPlaceTarget(stage, upEv.clientX, upEv.clientY);
        const wasDragging = isDragging;
        cleanupDrag();

        if (wasDragging) {
          if (droppedOnTarget) {
            triggerPlaceComplete();
          }
          return;
        }

        // Tap-to-select toggle for tap-object-then-tap-target flow
        playState.placeSelected = !playState.placeSelected;
        playState.stageWhisper = null;
        renderStage(false);
      };

      const onCancel = (cancelEv) => {
        if (cancelEv.pointerId !== pointerId) return;
        cleanupDrag();
      };

      playState.dragSession = {
        sourceEl: objBtn,
        ghostEl: null,
        onMove,
        onUp,
        onCancel,
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
    });
  }

  function bindStageEvents(stage) {
    const toggleShelfBtn = stage.querySelector("[data-play-toggle-shelf]");
    if (toggleShelfBtn) {
      toggleShelfBtn.addEventListener("click", () => {
        stopAudio();
        cleanupDrag();
        if (playState.phase === "shelf-peek") {
          playState.phase = playState.shelfReturnPhase || "turn";
          renderStage(false);
        } else {
          playState.shelfReturnPhase = playState.phase;
          playState.phase = "shelf-peek";
          renderStage(false);
        }
      });
    }

    const closeShelfBtn = stage.querySelector("[data-play-close-shelf]");
    if (closeShelfBtn) {
      closeShelfBtn.addEventListener("click", () => {
        stopAudio();
        playState.phase = playState.shelfReturnPhase || "turn";
        renderStage(false);
      });
    }

    const replayBtn = stage.querySelector("[data-play-replay]");
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        const turn = playState.turns[playState.turnIndex];
        if (turn && turn.variant) {
          playClip(turn.variant.audio, { triggerEl: replayBtn, ...getTurnAssetOpts(turn) });
        }
      });
    }

    const nextBtn = stage.querySelector("[data-play-next]");
    if (nextBtn) {
      nextBtn.addEventListener("click", () => advanceTurn());
    }

    const unwrapBtn = stage.querySelector("[data-play-unwrap]");
    if (unwrapBtn) {
      unwrapBtn.addEventListener("click", () => unwrapGiftParcel());
    }

    const againBtn = stage.querySelector("[data-play-again]");
    if (againBtn) {
      let startingNext = false;
      againBtn.addEventListener("click", () => {
        if (startingNext) return;
        const launch = () => {
          if (!playState.open) return;
          startRound(playState.roundNum + 1);
        };
        if (!playState.previousGamesLoaded && playState.previousGamesPromise) {
          startingNext = true;
          playState.previousGamesPromise.finally(() => {
            startingNext = false;
            launch();
          });
        } else {
          launch();
        }
      });
    }

    const backBookBtn = stage.querySelector("[data-play-back-book]");
    if (backBookBtn) {
      backBookBtn.addEventListener("click", () => {
        close();
        if (playState.ctx && typeof playState.ctx.onBackToBook === "function") {
          playState.ctx.onBackToBook();
        }
      });
    }

    stage.querySelectorAll("[data-shelf-gift]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const gid = btn.dataset.shelfGift;
        const g = (playState.data.gifts || []).find((x) => x.id === gid);
        if (!g) return;
        btn.classList.remove("is-glow-tap");
        void btn.offsetWidth;
        btn.classList.add("is-glow-tap");
        addTimer(() => btn.classList.remove("is-glow-tap"), 700);
        playClip(g.audio, { triggerEl: btn });
      });
    });

    if (playState.phase === "turn") {
      const turn = playState.turns[playState.turnIndex];
      if (turn.type === "wake") {
        stage.querySelectorAll(".play-char-card").forEach((card) => {
          card.addEventListener("click", () => handleWakeTap(card.dataset.charId));
        });
      } else if (turn.type === "give") {
        bindGiveTrayPointer(stage, turn);
        stage.querySelectorAll(".play-char-card").forEach((card) => {
          card.addEventListener("click", () => {
            if (playState.turnSolved) return;
            if (playState.selectedItemId) {
              evaluateGive(playState.selectedItemId, card.dataset.charId);
            } else {
              pulseElement("#play-tray-wrap", "is-tray-nudge");
            }
          });
        });
      } else if (turn.type === "pull") {
        bindPullPointer(stage, turn);
      } else if (turn.type === "action") {
        bindActionPointer(stage, turn);
      } else if (turn.type === "place") {
        bindPlacePointer(stage, turn);
      }
    }
  }

  async function loadGameData(lesson) {
    const id = lesson.id;
    if (playState.dataCache[id]) return playState.dataCache[id];

    const bundle = window.__STANDALONE_BUNDLE__;
    if (bundle && bundle.games && bundle.games[id]) {
      playState.dataCache[id] = bundle.games[id];
      return bundle.games[id];
    }

    const resp = await fetch(withVer(lesson.game_path));
    if (!resp.ok) throw new Error(`Failed to load game data (${resp.status})`);
    const json = await resp.json();
    playState.dataCache[id] = json;
    return json;
  }

  async function loadPreviousGames(currentLesson, allLessons) {
    const curBookNum = Number(currentLesson && currentLesson.book_number) || 0;
    const earlierLessons = (Array.isArray(allLessons) ? allLessons : [])
      .filter((l) => (
        l &&
        l.status === "available" &&
        Boolean(l.game_path) &&
        l.id !== currentLesson.id &&
        Number(l.book_number) > 0 &&
        Number(l.book_number) < curBookNum
      ))
      .sort((a, b) => Number(a.book_number) - Number(b.book_number));

    if (!earlierLessons.length) {
      if (playState.lessonId === currentLesson.id) {
        playState.previousGames = [];
        playState.previousGamesLoaded = true;
      }
      return [];
    }

    const results = await Promise.allSettled(
      earlierLessons.map(async (l) => {
        const data = await loadGameData(l);
        const assetBase = l.asset_base || (l.game_path ? l.game_path.replace(/[^/]+$/, "") : "");
        return {
          lesson: l,
          bookId: l.id,
          bookNumber: Number(l.book_number) || 1,
          titleMr: l.title_mr || (data && data.title_mr) || "",
          assetBase,
          data,
        };
      })
    );

    const loaded = results
      .filter((r) => r.status === "fulfilled" && r.value && r.value.data)
      .map((r) => r.value);

    if (playState.lessonId === currentLesson.id) {
      playState.previousGames = loaded;
      playState.previousGamesLoaded = true;
    }
    return loaded;
  }

  async function open(ctx) {
    close();
    if (!ctx || !ctx.lesson || !ctx.lesson.game_path) return;

    playState.open = true;
    playState.ctx = ctx;
    playState.lessonId = ctx.lesson.id;
    playState.lessonBookNumber = Number(ctx.lesson.book_number) || 1;
    playState.lessonTitleMr = ctx.lesson.title_mr || "";
    playState.assetBase = ctx.assetBase || ctx.lesson.asset_base || "";
    playState.appVersion = ctx.appVersion || "3.16.0";
    playState.previousGames = [];
    playState.previousGamesLoaded = false;
    playState.previousGamesPromise = loadPreviousGames(ctx.lesson, ctx.allLessons || []).catch(() => {
      if (playState.lessonId === ctx.lesson.id) {
        playState.previousGames = [];
        playState.previousGamesLoaded = true;
      }
      return [];
    });

    const stage = document.getElementById("play-stage");
    if (stage) {
      stage.className = "play-stage play-theme-dawn";
      stage.innerHTML = `<div class="play-loading">Preparing scene&hellip;</div>`;
    }

    try {
      const data = await loadGameData(ctx.lesson);
      if (!playState.open || playState.lessonId !== ctx.lesson.id) return;
      playState.data = data;
      playState.prevRoundVariants = {};
      startRound(1);
    } catch (err) {
      if (stage) {
        stage.innerHTML = `<div class="play-loading">Could not load Play right now.</div>`;
      }
      // eslint-disable-next-line no-console
      console.error("MayaLeoPlay load error:", err);
    }
  }

  function close() {
    playState.open = false;
    clearTimers();
    cleanupDrag();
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
      open: playState.open,
      lessonId: playState.lessonId,
      lessonBookNumber: playState.lessonBookNumber,
      roundNum: playState.roundNum,
      turnIndex: playState.turnIndex,
      phase: playState.phase,
      previousGamesLoaded: playState.previousGamesLoaded,
      previousBookIds: playState.previousGames.map((g) => g.bookId),
      reviewSeenKeys: Array.from(playState.reviewSeenKeys),
      turns: playState.turns.map((t) => ({
        type: t.type,
        slotId: t.slot && t.slot.id,
        variantId: t.variant && t.variant.id,
        item: t.variant && t.variant.item,
        target: t.variant && t.variant.target,
        audio: t.variant && t.variant.audio,
        sourceBookId: t.sourceBookId,
        sourceBookNumber: t.sourceBookNumber,
        sourceAssetBase: t.sourceAssetBase,
        isReviewTurn: Boolean(t.isReviewTurn),
      })),
    };
  }

  window.MayaLeoPlay = {
    open,
    close,
    stopAudio,
    refreshDisplayPrefs,
    _selectRoundTurns: selectRoundTurns,
    _getDebugState: getDebugState,
  };
})();
