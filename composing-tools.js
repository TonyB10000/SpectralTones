/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 5: MELODY SHAPER, INSPECTOR & AUTHORING TOOLS
 * File: composing-tools.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Manages authoring tools (`melodyShape`, `chordSpray`, `select`, `pan`,
 *      `step`, `ramp`, `wave`, `point`, `delta`) and Melody Shaper sub-modes
 *      (`stretchHoriz`, `stretchAngle`, `pickBezier`, `pickWarble`).
 *   2. Provides smooth click-and-drag playhead scrubbing along the Top Time
 *      Ruler (pausing audio rescheduling during the drag and resuming cleanly
 *      on release) plus Shift+Click / Double-Click playhead jumping on the
 *      Horizontal Time Minimap.
 *   3. Performs fast time-culled 2D canvas hit-testing on curve bodies, chord
 *      groups, marquee box selection, and control handles across 40,000+ note
 *      orchestral scores without main-thread stalls.
 *   4. Drives the floating Melody Shaper HUD, floating Group Transform HUD,
 *      Vector & Shape Inspector, 4-stream Poly-Tempo Voice Cards (λ),
 *      Timbre/Ombak Lab sliders, and Global Tempo Curve node editing.
 * ============================================================================
 */
(function initComposingToolsModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  let toastTimer = null;
  let dragAction = null;
  let lastHoverTelemetryMs = 0;

  function notifyMinimapDirty() {
    if (typeof ST.invalidateMinimapCache === "function") {
      ST.invalidateMinimapCache();
    }
  }

  function safeReleasePointer(el, pointerId) {
    if (!el || pointerId == null) return;
    try {
      if (typeof el.hasPointerCapture === "function" && el.hasPointerCapture(pointerId)) {
        el.releasePointerCapture(pointerId);
      }
    } catch (_) {}
  }

  // ==========================================================================
  // 1. STUDIO TOASTS, BADGES, TOOL HINTS & SIDEBAR TABS
  // ==========================================================================
  function showToast(msg) {
    const el = document.getElementById("toastBanner");
    if (!el) return;
    el.textContent = msg;
    el.classList.remove("opacity-0");
    el.classList.add("opacity-100");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove("opacity-100");
      el.classList.add("opacity-0");
    }, 2200);
  }

  function setImportedScoreBadge(label, tooltip = "") {
    const badge = document.getElementById("importedScoreBadge");
    if (!badge) return;
    if (!label) {
      badge.classList.add("hidden");
      badge.textContent = "";
      badge.title = "";
    } else {
      badge.textContent = label;
      badge.title = tooltip || label;
      badge.classList.remove("hidden");
    }
  }

  function updatePlayButtons() {
    const icon = document.getElementById("playIcon");
    const label = document.getElementById("playLabel");
    if (icon) icon.textContent = ST.state.isPlaying ? "⏸" : "▶";
    if (label) label.textContent = ST.state.isPlaying ? "Pause" : "Play";
  }

  function updateToolHint() {
    const banner = document.getElementById("toolHintBanner");
    if (!banner) return;
    const state = ST.state;

    if (state.shaperMode === "stretchHoriz") {
      banner.innerHTML = `<span class="text-cyan-400 font-semibold">↔ Sustain Mode:</span> Move cursor right and click to set horizontal sustain duration.`;
    } else if (state.shaperMode === "stretchAngle") {
      banner.innerHTML = `<span class="text-amber-300 font-semibold">↗ Angle Mode:</span> Move cursor to any duration &amp; pitch and click — endpoint snaps silently to <span class="mono">${state.pitchGrid}</span>.`;
    } else if (state.shaperMode === "pickBezier") {
      banner.innerHTML = `<span class="text-fuchsia-400 font-semibold">⌒ Bezier Mode:</span> Click off the line (or drag the fuchsia handle) to sculpt a Quadratic Bézier arch.`;
    } else if (state.shaperMode === "pickWarble") {
      banner.innerHTML = `<span class="text-violet-300 font-semibold">〰 Warble Mode:</span> Click off the curve &amp; drag vertically for vibrato/tremor depth, horizontally for speed.`;
    } else if (state.tool === "melodyShape") {
      banner.innerHTML = `<span class="text-cyan-400 font-semibold">Melody Shaper:</span> Click for an individual note (or drag to stretch). Use floating HUD for Sustain, Angle, Bezier, Warble &amp; Audition.`;
    } else if (state.tool === "chordSpray") {
      const tplName = (ST.CHORD_TEMPLATES && ST.composerState)
        ? (ST.CHORD_TEMPLATES.find(c => c.id === ST.composerState.chordQualityId)?.name || "Chord")
        : "Chord";
      banner.innerHTML = `<span class="text-amber-300 font-semibold">🎹 Chord Spray (${tplName}):</span> Click (or drag right for length) at any root pitch to spray chord. Group stays selected for <span class="text-emerald-300">Invert [ ]</span> &amp; <span class="text-cyan-300">Transpose ↑ ↓</span>!`;
    } else if (state.tool === "select") {
      banner.innerHTML = `<span class="text-emerald-400 font-semibold">Select / Group Edit:</span> Click a chord to select its group, or drag a box around notes. Use <span class="mono">[ ]</span> to Invert and <span class="mono">↑ ↓</span> to Transpose.`;
    } else if (state.tool === "pan") {
      banner.innerHTML = `<span class="text-emerald-400 font-semibold">✋ Pan Viewport:</span> Drag anywhere across the 2D canvas to scroll smoothly through time and pitch registers.`;
    } else {
      banner.innerHTML = `<span class="text-amber-300 font-semibold">Primitive (${state.tool.toUpperCase()}):</span> Click and drag across the 2D pitch-time plane to place vector.`;
    }
  }

  function setSidebarTab(tab) {
    ST.state.sidebarTab = tab;
    document.querySelectorAll(".stab-btn").forEach(b => {
      const on = b.dataset.stab === tab;
      b.className = on
        ? "stab-btn flex-1 py-1 px-1.5 rounded-lg font-semibold bg-fuchsia-500/20 border border-fuchsia-400/60 text-fuchsia-200 transition"
        : "stab-btn flex-1 py-1 px-1.5 rounded-lg font-medium bg-slate-900 border border-slate-800 text-slate-300 hover:bg-slate-800 transition";
    });
    const pComp = document.getElementById("panelComposer");
    const pXen = document.getElementById("panelXenLab");
    const pInsp = document.getElementById("panelInspector");
    const pTimb = document.getElementById("panelTimbre");
    if (pComp) pComp.classList.toggle("hidden", tab !== "compose" && tab !== "all");
    if (pXen) pXen.classList.toggle("hidden", tab !== "xen" && tab !== "all");
    if (pInsp) pInsp.classList.toggle("hidden", tab !== "inspect" && tab !== "all");
    if (pTimb) pTimb.classList.toggle("hidden", tab !== "timbre" && tab !== "all");
  }

  function setActiveTool(tool) {
    ST.state.tool = tool;
    ST.state.shaperMode = null;
    if (tool === "chordSpray" && ST.state.sidebarTab !== "compose" && ST.state.sidebarTab !== "all") {
      setSidebarTab("compose");
    }
    document.querySelectorAll(".tool-btn").forEach(btn => {
      const active = btn.dataset.tool === tool;
      if (btn.dataset.tool === "melodyShape") {
        btn.className = active
          ? "tool-btn px-2.5 py-1 rounded-md font-semibold bg-cyan-500 text-slate-950 transition"
          : "tool-btn px-2.5 py-1 rounded-md font-medium text-slate-300 hover:bg-slate-800 transition";
      } else if (btn.dataset.tool === "chordSpray") {
        btn.className = active
          ? "tool-btn px-2.5 py-1 rounded-md font-semibold bg-amber-400 text-slate-950 transition"
          : "tool-btn px-2.5 py-1 rounded-md font-medium text-amber-300 hover:bg-slate-800 transition";
      } else if (btn.dataset.tool === "select" || btn.dataset.tool === "pan") {
        btn.className = active
          ? "tool-btn px-2 py-1 rounded-md font-semibold bg-emerald-400 text-slate-950 transition"
          : "tool-btn px-2 py-1 rounded-md font-medium text-slate-300 hover:bg-slate-800 transition";
      } else {
        btn.className = active
          ? "tool-btn px-2 py-1 rounded-md font-semibold bg-amber-400 text-slate-950 transition"
          : "tool-btn px-2 py-1 rounded-md text-slate-300 hover:bg-slate-800 transition";
      }
    });
    updateToolHint();
    updateFloatingHudPosition();
  }

  // ==========================================================================
  // 2. FLOATING MELODY SHAPER HUD, GROUP TRANSFORM HUD, INSPECTOR & VOICES
  // ==========================================================================
  function updateFloatingHudPosition() {
    const hud = document.getElementById("melodyShaperHud");
    const groupHud = document.getElementById("groupTransformHud");
    const scoreCanvas = document.getElementById("scoreCanvas");
    if (!hud || !scoreCanvas) return;

    const state = ST.state;
    const hasSelection = state.selectedId != null || (Array.isArray(state.selectedIds) && state.selectedIds.length > 0);
    if (!hasSelection) {
      hud.classList.add("hidden");
      if (groupHud) groupHud.classList.add("hidden");
      return;
    }

    const selList = typeof ST.getSelectedVectors === "function" ? ST.getSelectedVectors() : [];
    if (selList.length > 1) {
      hud.classList.add("hidden");
      if (groupHud) {
        groupHud.classList.remove("hidden");
        let minT = Infinity;
        let maxT = -Infinity;
        let maxP = -Infinity;
        for (const v of selList) {
          const vt0 = Number(v.t0 ?? 0);
          const vt1 = (v.isPoint || v.type === "point" || v.type === "delta")
            ? vt0 + Number(v.noteDur ?? 0.3)
            : Number(v.t1 ?? vt0 + 0.3);
          minT = Math.min(minT, vt0);
          maxT = Math.max(maxT, vt1);
          maxP = Math.max(maxP, Number(v.p0 ?? 4), Number(v.p1 ?? v.p0 ?? 4));
        }
        const r = scoreCanvas.getBoundingClientRect();
        const ax = ST.timeToX((minT + maxT) * 0.5, r.width);
        const ay = ST.pitchToY(maxP, r.height);
        if (Number.isFinite(ax) && Number.isFinite(ay)) {
          groupHud.style.left = `${Math.max(ST.RULER_LEFT_W + 6, Math.min(Math.max(ST.RULER_LEFT_W + 6, r.width - 390), ax - 160))}px`;
          groupHud.style.top = `${Math.max(ST.RULER_TOP_H + 4, ay > 84 ? ay - 52 : Math.min(Math.max(ST.RULER_TOP_H + 4, r.height - 48), ay + 20))}px`;
        }
      }
      return;
    }

    if (groupHud) groupHud.classList.add("hidden");

    const vec = selList[0] || ST.getSelectedVector();
    if (!vec || vec.type !== "melodyShape") {
      hud.classList.add("hidden");
      return;
    }
    hud.classList.remove("hidden");

    const btnHoriz = document.getElementById("hudBtnHoriz");
    const btnAngle = document.getElementById("hudBtnAngle");
    const btnBez = document.getElementById("hudBtnBezier");
    const btnWar = document.getElementById("hudBtnWarble");

    const stretched = !vec.isPoint && Number(vec.t1 ?? vec.t0) > Number(vec.t0 ?? 0) + 0.02;
    if (btnBez) btnBez.classList.toggle("hidden", !stretched);
    if (btnWar) btnWar.classList.toggle("hidden", !stretched);

    const toggleHudRing = (el, active) => {
      if (!el) return;
      el.classList.toggle("ring-2", active);
      el.classList.toggle("ring-cyan-300", active);
    };
    toggleHudRing(btnHoriz, state.shaperMode === "stretchHoriz");
    toggleHudRing(btnAngle, state.shaperMode === "stretchAngle");
    toggleHudRing(btnBez, state.shaperMode === "pickBezier");
    toggleHudRing(btnWar, state.shaperMode === "pickWarble");

    const r = scoreCanvas.getBoundingClientRect();
    const anchorT = stretched ? (Number(vec.t0) + Number(vec.t1)) * 0.5 : Number(vec.t0);
    const anchorP = stretched ? Math.max(Number(vec.p0), Number(vec.p1 ?? vec.p0)) : Number(vec.p0);
    const ax = ST.timeToX(anchorT, r.width);
    const ay = ST.pitchToY(anchorP, r.height);

    if (Number.isFinite(ax) && Number.isFinite(ay)) {
      hud.style.left = `${Math.max(ST.RULER_LEFT_W + 6, Math.min(Math.max(ST.RULER_LEFT_W + 6, r.width - 305), ax - 85))}px`;
      hud.style.top = `${Math.max(ST.RULER_TOP_H + 4, ay > 86 ? ay - 52 : Math.min(Math.max(ST.RULER_TOP_H + 4, r.height - 48), ay + 20))}px`;
    }
  }

  function syncInspectorFromSelection() {
    const state = ST.state;
    const vec = ST.getSelectedVector();
    const emptyMsg = document.getElementById("inspEmptyMsg");
    const controls = document.getElementById("inspControls");
    const badge = document.getElementById("inspTypeBadge");

    if (emptyMsg) emptyMsg.classList.toggle("hidden", Boolean(vec));
    if (controls) controls.classList.toggle("hidden", !vec);
    if (badge) {
      badge.textContent = !vec
        ? "None"
        : (vec.type === "melodyShape" ? (vec.isPoint ? "Melody Note" : "Melody Curve") : vec.type.toUpperCase());
    }

    if (!vec) {
      if (typeof ST.renderComposerSelectionDeck === "function") ST.renderComposerSelectionDeck();
      updateFloatingHudPosition();
      return;
    }
    if (typeof ST.renderComposerSelectionDeck === "function") ST.renderComposerSelectionDeck();

    const ji = ST.identifyJiTelemetry(vec.p0);
    const microEl = document.getElementById("inspMicroReadout");
    if (microEl) {
      microEl.textContent = `${ST.formatPitchLabel(vec.p0, state.pitchGrid)} • ≈${ji.ratio} (${ji.wrappedCents.toFixed(1)}¢ • HD ${ji.hd.toFixed(2)})`;
    }

    document.getElementById("inspVoice").value = String(vec.voice ?? 0);
    document.getElementById("inspInst").value = String(ST.normalizeInstId(vec.inst));
    document.getElementById("inspT0").value = Number(vec.t0 ?? 0).toFixed(2);
    document.getElementById("inspT1").value = Number(
      vec.isPoint ? (vec.t0 + (vec.noteDur ?? 0.3)) : (vec.t1 ?? vec.t0 + 0.3)
    ).toFixed(2);
    document.getElementById("inspP0").value = Number(vec.p0 ?? 4).toFixed(4);
    document.getElementById("inspP1").value = Number(vec.p1 ?? vec.p0 ?? 4).toFixed(4);

    const a0 = Math.round(Number(vec.a0 ?? 80));
    const a1 = Math.round(Number(vec.a1 ?? a0));
    document.getElementById("inspA0").value = a0;
    document.getElementById("inspA0Val").textContent = a0;
    document.getElementById("inspA1").value = a1;
    document.getElementById("inspA1Val").textContent = a1;

    const rate = Number(vec.type === "melodyShape" ? (vec.warbleRate ?? 5.5) : (vec.modRate ?? 5.3));
    const depth = Number(vec.type === "melodyShape" ? (vec.hasWarble ? vec.warbleDepth : 0) : (vec.modDepth ?? 0));
    document.getElementById("inspWarbleRate").value = rate;
    document.getElementById("inspRateVal").textContent = `${rate.toFixed(1)}Hz`;
    document.getElementById("inspWarbleDepth").value = depth;
    document.getElementById("inspDepthVal").textContent = `±${Math.round(depth * 1200)}¢`;

    const grainWrap = document.getElementById("inspGrainWrap");
    if (vec.type === "melodyShape" && !vec.isPoint) {
      grainWrap.classList.remove("hidden");
      const g = Number(vec.quantizeGrain ?? 0.065);
      document.getElementById("inspGrain").value = g;
      document.getElementById("inspGrainVal").textContent = `${Math.round(g * 1000)} ms`;
    } else {
      grainWrap.classList.add("hidden");
    }

    updateFloatingHudPosition();
  }

  function renderVoiceCards() {
    const container = document.getElementById("voicesContainer");
    if (!container) return;
    const state = ST.state;

    container.innerHTML = state.voices.map((v, idx) => {
      const meta = ST.VOICE_META[idx];
      return `
        <div class="p-2 rounded-lg bg-slate-900/90 border border-slate-800 space-y-1.5 text-xs">
          <div class="flex items-center justify-between gap-1">
            <div class="flex items-center gap-1.5">
              <span class="w-2.5 h-2.5 rounded-full" style="background:${meta.color}"></span>
              <span class="font-bold text-slate-200">${meta.code}</span>
              <span class="mono text-[10px] text-slate-400">λ=${v.lambda.toFixed(3)}×</span>
            </div>
            <div class="flex items-center gap-1">
              <button data-v-mute="${idx}" class="px-1.5 py-0.5 rounded text-[10px] font-bold border ${v.muted ? "bg-rose-600 border-rose-400 text-white" : "bg-slate-800 border-slate-700 text-slate-400"}">M</button>
              <button data-v-solo="${idx}" class="px-1.5 py-0.5 rounded text-[10px] font-bold border ${v.solo ? "bg-amber-400 border-amber-300 text-slate-950" : "bg-slate-800 border-slate-700 text-slate-400"}">S</button>
            </div>
          </div>
          <div class="flex items-center gap-1">
            <select data-v-inst="${idx}" class="flex-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] text-slate-200">
              ${ST.buildInstOptionsHtml(v.defaultInst, true)}
            </select>
            <button data-v-assign="${idx}" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-cyan-300" title="Assign all vectors on ${meta.code} to this instrument">
              All
            </button>
          </div>
          <div class="flex items-center justify-between gap-1">
            <input data-v-lambda="${idx}" type="range" min="0.5" max="2.0" step="0.01" value="${v.lambda}" class="flex-1" />
            <button data-v-ratio="${idx}" data-val="1" class="px-1 py-0.5 rounded bg-slate-800 text-[9px] mono text-slate-300 hover:bg-slate-700">1×</button>
            <button data-v-ratio="${idx}" data-val="1.5" class="px-1 py-0.5 rounded bg-slate-800 text-[9px] mono text-slate-300 hover:bg-slate-700">3/2</button>
            <button data-v-ratio="${idx}" data-val="1.41421" class="px-1 py-0.5 rounded bg-slate-800 text-[9px] mono text-slate-300 hover:bg-slate-700">√2</button>
            <button data-v-ratio="${idx}" data-val="1.61803" class="px-1 py-0.5 rounded bg-slate-800 text-[9px] mono text-slate-300 hover:bg-slate-700">φ</button>
          </div>
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-v-mute]").forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.vMute);
        state.voices[i].muted = !state.voices[i].muted;
        if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        renderVoiceCards();
      };
    });

    container.querySelectorAll("[data-v-solo]").forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.vSolo);
        state.voices[i].solo = !state.voices[i].solo;
        if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        renderVoiceCards();
      };
    });

    container.querySelectorAll("[data-v-inst]").forEach(sel => {
      sel.onchange = () => {
        const i = Number(sel.dataset.vInst);
        state.voices[i].defaultInst = ST.normalizeInstId(sel.value);
        if (state.activeVoice === i) {
          state.activeInst = state.voices[i].defaultInst;
          const actEl = document.getElementById("selectActiveInst");
          if (actEl) actEl.value = String(state.activeInst);
        }
      };
    });

    container.querySelectorAll("[data-v-assign]").forEach(btn => {
      btn.onclick = () => {
        const i = Number(btn.dataset.vAssign);
        const targetInst = state.voices[i].defaultInst;
        let count = 0;
        for (const vec of state.vectors) {
          if (Number(vec.voice ?? 0) === i) {
            vec.inst = targetInst;
            count++;
          }
        }
        syncInspectorFromSelection();
        if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        showToast(`Assigned ${count} vectors on V${i + 1} to ${targetInst}`);
      };
    });

    container.querySelectorAll("[data-v-lambda]").forEach(rng => {
      rng.oninput = () => {
        const idx = Number(rng.dataset.vLambda);
        state.voices[idx].lambda = Number(rng.value);
        const labelSpan = rng.closest(".p-2")?.querySelector(".mono");
        if (labelSpan) labelSpan.textContent = `λ=${state.voices[idx].lambda.toFixed(3)}×`;
      };
      rng.onchange = () => {
        if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        renderVoiceCards();
      };
    });

    container.querySelectorAll("[data-v-ratio]").forEach(btn => {
      btn.onclick = () => {
        state.voices[Number(btn.dataset.vRatio)].lambda = Number(btn.dataset.val);
        if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        renderVoiceCards();
      };
    });
  }

  function deleteSelectedVector() {
    const state = ST.state;
    const selList = typeof ST.getSelectedVectors === "function" ? ST.getSelectedVectors() : [];
    if (!selList.length && state.selectedId == null) return;
    const delSet = new Set(selList.map(v => v.id));
    if (state.selectedId != null) delSet.add(state.selectedId);
    state.vectors = state.vectors.filter(v => !delSet.has(v.id));
    ST.setSelection([]);
    state.shaperMode = null;
    notifyMinimapDirty();
    updateToolHint();
    syncInspectorFromSelection();
  }

  // ==========================================================================
  // 3. FAST TIME-CULLED 2D CANVAS HIT-TESTING & WARBLE HANDLE GEOMETRY
  // ==========================================================================
  function hitTestCanvas(mx, my, w, h) {
    const sel = ST.getSelectedVector();
    if (sel && !sel.isPoint && sel.type !== "point" && sel.type !== "delta") {
      if (sel.type === "melodyShape" && sel.hasBezier) {
        const bx = ST.timeToX(sel.bezierT ?? (sel.t0 + sel.t1) * 0.5, w);
        const by = ST.pitchToY(sel.bezierP ?? (sel.p0 + sel.p1) * 0.5, h);
        if (Math.hypot(mx - bx, my - by) <= 11) return { kind: "bezierHandle", vec: sel };
      }
      if (sel.type === "melodyShape" && sel.hasWarble && sel.warbleDepth > 0) {
        const wh = ST.getWarbleHandlePos(sel);
        if (Math.hypot(mx - ST.timeToX(wh.t, w), my - ST.pitchToY(wh.p, h)) <= 11) {
          return { kind: "warbleHandle", vec: sel };
        }
      }
      if (Math.hypot(mx - ST.timeToX(sel.t1, w), my - ST.pitchToY(sel.p1 ?? sel.p0, h)) <= 10) {
        return { kind: "endHandle", vec: sel };
      }
      if (Math.hypot(mx - ST.timeToX(sel.t0, w), my - ST.pitchToY(sel.p0, h)) <= 10) {
        return { kind: "startHandle", vec: sel };
      }
    }

    const state = ST.state;
    const vecs = state.vectors;
    const plotW = Math.max(10, w - ST.RULER_LEFT_W);
    const tSpan = Math.max(0.2, state.view.tEnd - state.view.tStart);
    const tClick = ST.xToTime(mx, w);
    const tTol = (14 / plotW) * tSpan;

    for (let i = vecs.length - 1; i >= 0; i--) {
      const v = vecs[i];
      const t0 = Number(v.t0 ?? 0);
      if (t0 > tClick + tTol) continue;

      const isInstant = v.type === "point" || v.type === "delta" || (v.type === "melodyShape" && v.isPoint);
      if (isInstant) {
        if (Math.abs(t0 - tClick) > tTol) continue;
        const x0 = ST.timeToX(t0, w);
        const y0 = ST.pitchToY(v.p0, h);
        if (Math.hypot(mx - x0, my - y0) <= 11) return { kind: "body", vec: v };
        continue;
      }

      const t1 = Number(v.t1 ?? t0);
      if (t1 < tClick - tTol) continue;

      const x0 = ST.timeToX(t0, w);
      const x1 = ST.timeToX(t1, w);
      if (mx < Math.min(x0, x1) - 7 || mx > Math.max(x0, x1) + 7) continue;

      const curveY = ST.pitchToY(ST.evalVectorPitch(v, tClick), h);
      if (Math.abs(my - curveY) <= 11) {
        return { kind: "body", vec: v };
      }
    }
    return null;
  }

  function applyWarbleFromPoint(vec, tClick, pClick) {
    const t0 = Number(vec.t0);
    const t1 = Math.max(t0 + 0.05, Number(vec.t1));
    const diff = pClick - ST.evalBaseCurvePitch(vec, tClick);
    vec.hasWarble = true;
    vec.warbleSign = diff >= 0 ? 1 : -1;
    vec.warbleDepth = Math.max(0.005, Math.min(0.25, Math.abs(diff)));
    const frac = Math.max(0, Math.min(1, (tClick - t0) / (t1 - t0)));
    vec.warbleRate = Math.round((1.5 + frac * 13.5) * 10) / 10;
  }

  // ==========================================================================
  // 4. INTERACTIVE EVENT BINDINGS (CANVAS, TOOLBAR, HUD, INSPECTOR, RUBATO)
  // ==========================================================================
  function bindComposingToolsEvents() {
    const state = ST.state;
    const { scoreCanvas, minimapCanvas, pitchScrollCanvas, tempoCanvas } = ST.getCanvases();
    const actInst = document.getElementById("selectActiveInst");
    const inspInst = document.getElementById("inspInst");

    if (actInst) actInst.innerHTML = ST.buildInstOptionsHtml(state.activeInst);
    if (inspInst) inspInst.innerHTML = ST.buildInstOptionsHtml(state.activeInst);

    // Sidebar Tabs & Panel Collapse Toggle
    document.querySelectorAll(".stab-btn").forEach(b => {
      b.onclick = () => setSidebarTab(b.dataset.stab);
    });
    const btnToggleSidebar = document.getElementById("btnToggleSidebar");
    if (btnToggleSidebar) {
      btnToggleSidebar.onclick = () => {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        document.getElementById("studioSidebar").classList.toggle("hidden", state.sidebarCollapsed);
        updateFloatingHudPosition();
      };
    }

    // Authoring Tool Buttons
    document.querySelectorAll(".tool-btn").forEach(btn => {
      btn.onclick = () => setActiveTool(btn.dataset.tool);
    });

    // Active Voice, Active Instrument, Tuning System & 1/1 Root Selectors
    document.getElementById("selectActiveVoice").onchange = e => {
      state.activeVoice = Number(e.target.value);
      state.activeInst = state.voices[state.activeVoice].defaultInst;
      if (actInst) actInst.value = String(state.activeInst);
    };

    if (actInst) {
      actInst.onchange = e => {
        state.activeInst = ST.normalizeInstId(e.target.value);
        state.voices[state.activeVoice].defaultInst = state.activeInst;
        if (state.activeInst === 100) ST.liveAudio.init();
        renderVoiceCards();
      };
    }

    document.getElementById("selectPitchGrid").onchange = e => {
      state.pitchGrid = e.target.value;
      const sel = ST.getSelectedVector();
      if (sel && sel.type === "melodyShape" && !sel.exactPitch) {
        sel.p0 = ST.snapPitchToGrid(sel.p0, state.pitchGrid);
        sel.p1 = sel.isPoint ? sel.p0 : ST.snapPitchToGrid(sel.p1, state.pitchGrid);
      }
      ST.renderXenMatrixUI();
      syncInspectorFromSelection();
      updateToolHint();
      showToast(`Tuning: ${ST.TUNING_SYSTEMS[state.pitchGrid].name}`);
    };

    document.getElementById("selectRootPitch").onchange = e => {
      state.rootSemi = Number(e.target.value);
      ST.renderXenMatrixUI();
      syncInspectorFromSelection();
      showToast(`1/1 Root: ${ST.NOTE_NAMES_12[state.rootSemi]}`);
    };

    // Dedicated Zoom & Scrollbar Controls
    document.getElementById("btnZoomTimeIn").onclick = () => ST.zoomTime(0.78);
    document.getElementById("btnZoomTimeOut").onclick = () => ST.zoomTime(1.28);
    document.getElementById("btnZoomPitchIn").onclick = () => ST.zoomPitch(0.78);
    document.getElementById("btnZoomPitchOut").onclick = () => ST.zoomPitch(1.28);

    if (pitchScrollCanvas) {
      let pScrolling = false;
      const jumpPitchScroll = e => {
        const r = pitchScrollCanvas.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientY - r.top) / Math.max(1, r.height)));
        const span = state.view.pMax - state.view.pMin;
        const centerP = 7.5 - frac * 6.5;
        state.view.pMin = Math.max(1.0, Math.min(7.5 - span, centerP - span * 0.5));
        state.view.pMax = state.view.pMin + span;
        updateFloatingHudPosition();
      };
      pitchScrollCanvas.onpointerdown = e => {
        pScrolling = true;
        pitchScrollCanvas.setPointerCapture(e.pointerId);
        jumpPitchScroll(e);
      };
      pitchScrollCanvas.onpointermove = e => { if (pScrolling) jumpPitchScroll(e); };
      const finishPitchScroll = e => {
        pScrolling = false;
        safeReleasePointer(pitchScrollCanvas, e?.pointerId);
      };
      pitchScrollCanvas.onpointerup = finishPitchScroll;
      pitchScrollCanvas.onpointercancel = finishPitchScroll;
    }

    if (minimapCanvas) {
      if (minimapCanvas.parentElement) {
        minimapCanvas.parentElement.title = "Drag to scroll timeline • Shift+Click or Double-Click to jump playhead here";
      }
      let mDragging = false;
      let mScrubPlayhead = false;
      let mWasPlaying = false;

      const applyMinimapPos = e => {
        const r = minimapCanvas.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        const sp = Math.max(2.0, state.view.tEnd - state.view.tStart);
        const cT = frac * Math.max(4, state.scoreDuration);
        state.view.tStart = Math.max(0, Math.min(Math.max(0, state.scoreDuration - sp * 0.25), cT - sp * 0.5));
        state.view.tEnd = state.view.tStart + sp;
        if (mScrubPlayhead) {
          state.currentConductorScoreSec = Math.max(0, Math.min(state.scoreDuration, cT));
        }
        updateFloatingHudPosition();
      };

      minimapCanvas.onpointerdown = e => {
        mDragging = true;
        mScrubPlayhead = Boolean(e.shiftKey || e.button === 2);
        mWasPlaying = state.isPlaying;
        if (mScrubPlayhead && mWasPlaying) {
          ST.pausePlayback();
        }
        minimapCanvas.setPointerCapture(e.pointerId);
        applyMinimapPos(e);
      };
      minimapCanvas.onpointermove = e => {
        if (mDragging) applyMinimapPos(e);
      };
      const finishMinimapDrag = e => {
        if (!mDragging) return;
        const shouldResume = mScrubPlayhead && mWasPlaying;
        mDragging = false;
        mScrubPlayhead = false;
        mWasPlaying = false;
        safeReleasePointer(minimapCanvas, e?.pointerId);
        if (shouldResume) {
          ST.startPlayback(state.currentConductorScoreSec);
        }
      };
      minimapCanvas.onpointerup = finishMinimapDrag;
      minimapCanvas.onpointercancel = finishMinimapDrag;
      minimapCanvas.oncontextmenu = e => e.preventDefault();
      minimapCanvas.ondblclick = e => {
        const r = minimapCanvas.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / Math.max(1, r.width)));
        const targetSec = Math.max(0, Math.min(state.scoreDuration, frac * Math.max(4, state.scoreDuration)));
        const sp = Math.max(2.0, state.view.tEnd - state.view.tStart);
        state.currentConductorScoreSec = targetSec;
        state.view.tStart = Math.max(0, targetSec - sp * 0.25);
        state.view.tEnd = state.view.tStart + sp;
        updateFloatingHudPosition();
        if (state.isPlaying) ST.startPlayback(targetSec);
      };
    }

    // 2D Pitch-Time Plane Pointer & Wheel Authoring
    if (scoreCanvas) {
      scoreCanvas.oncontextmenu = e => e.preventDefault();

      scoreCanvas.onpointerdown = e => {
        const r = scoreCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;

        // Top Time Ruler Playhead Click & Smooth Drag Scrub
        if (my <= ST.RULER_TOP_H + 3 && mx >= ST.RULER_LEFT_W) {
          const wasPlaying = state.isPlaying;
          if (wasPlaying) {
            ST.pausePlayback();
          }
          state.currentConductorScoreSec = Math.max(0, Math.min(state.scoreDuration, ST.xToTime(mx, r.width)));
          scoreCanvas.setPointerCapture(e.pointerId);
          dragAction = { type: "scrubPlayhead", wasPlaying };
          return;
        }

        // Right-click, Middle-click, or Pan Tool
        if (e.button === 2 || e.button === 1 || state.tool === "pan") {
          scoreCanvas.setPointerCapture(e.pointerId);
          dragAction = {
            type: "pan",
            sx: mx,
            sy: my,
            t0: state.view.tStart,
            t1: state.view.tEnd,
            p0: state.view.pMin,
            p1: state.view.pMax
          };
          return;
        }

        if (mx < ST.RULER_LEFT_W) return;
        scoreCanvas.setPointerCapture(e.pointerId);

        const tClick = Math.max(0, ST.xToTime(mx, r.width));
        const pRaw = ST.yToPitch(my, r.height);
        const pSnap = ST.snapPitchToGrid(pRaw, state.pitchGrid);

        // Active Melody Shaper HUD Sub-Modes
        const sel = ST.getSelectedVector();
        if (sel && sel.type === "melodyShape" && state.shaperMode) {
          if (state.shaperMode === "stretchHoriz" || state.shaperMode === "stretchAngle") {
            sel.isPoint = false;
            sel.exactPitch = false;
            sel.t1 = Math.max(sel.t0 + 0.08, tClick);
            sel.p0 = ST.snapPitchToGrid(sel.p0, state.pitchGrid);
            sel.p1 = state.shaperMode === "stretchHoriz" ? sel.p0 : pSnap;
            state.scoreDuration = Math.max(state.scoreDuration, sel.t1 + 1.0);
            state.shaperMode = null;
            notifyMinimapDirty();
            updateToolHint();
            syncInspectorFromSelection();
            safeReleasePointer(scoreCanvas, e.pointerId);
            ST.auditionShape(sel, true);
            return;
          }
          if (state.shaperMode === "pickBezier") {
            sel.hasBezier = true;
            sel.bezierT = Math.max(sel.t0 + 0.02, Math.min(sel.t1 - 0.02, tClick));
            sel.bezierP = pRaw;
            dragAction = { type: "bezierHandle", vec: sel };
            syncInspectorFromSelection();
            return;
          }
          if (state.shaperMode === "pickWarble") {
            applyWarbleFromPoint(sel, tClick, pRaw);
            dragAction = { type: "warbleHandle", vec: sel };
            syncInspectorFromSelection();
            return;
          }
        }

        // Hit-Test Existing Vector Handles & Bodies
        const hit = hitTestCanvas(mx, my, r.width, r.height);
        if (hit) {
          const curIds = ST.getSelectedVectors().map(v => v.id);
          const groupPeers = (hit.vec.groupId != null && !e.altKey)
            ? state.vectors.filter(v => v.groupId === hit.vec.groupId).map(v => v.id)
            : [hit.vec.id];

          if (e.shiftKey) {
            const merged = new Set(curIds);
            const allPresent = groupPeers.every(id => merged.has(id));
            groupPeers.forEach(id => {
              if (allPresent) merged.delete(id);
              else merged.add(id);
            });
            ST.setSelection(Array.from(merged));
          } else if (!curIds.includes(hit.vec.id) || hit.kind !== "body") {
            ST.setSelection(groupPeers);
          }

          state.shaperMode = null;
          updateToolHint();
          syncInspectorFromSelection();

          const activeGroup = ST.getSelectedVectors();
          if (hit.kind === "body" && activeGroup.length > 1) {
            dragAction = {
              type: "moveGroup",
              st: tClick,
              sp: pRaw,
              snapshots: activeGroup.map(gv => ({
                vec: gv,
                ot0: gv.t0,
                ot1: gv.t1,
                op0: gv.p0,
                op1: gv.p1 ?? gv.p0,
                obT: gv.bezierT,
                obP: gv.bezierP
              }))
            };
          } else if (hit.kind === "body") {
            dragAction = {
              type: "moveVec",
              vec: hit.vec,
              st: tClick,
              sp: pRaw,
              ot0: hit.vec.t0,
              ot1: hit.vec.t1,
              op0: hit.vec.p0,
              op1: hit.vec.p1 ?? hit.vec.p0,
              obT: hit.vec.bezierT,
              obP: hit.vec.bezierP
            };
          } else {
            dragAction = { type: hit.kind, vec: hit.vec };
          }
          return;
        }

        if (state.tool === "select") {
          if (!e.shiftKey) ST.setSelection([]);
          state.shaperMode = null;
          state.marqueeRect = { x0: mx, y0: my, x1: mx, y1: my };
          dragAction = {
            type: "marquee",
            ox: mx,
            oy: my,
            additive: e.shiftKey,
            baseIds: ST.getSelectedVectors().map(v => v.id)
          };
          updateToolHint();
          syncInspectorFromSelection();
          return;
        }

        // Canvas Chord Spray Brush
        if (state.tool === "chordSpray" && typeof ST.sprayChordAt === "function") {
          const defDur = ST.composerState ? ST.composerState.durationSec : 1.0;
          const ids = ST.sprayChordAt(tClick, pSnap, defDur, { silent: false });
          const sprayedVecs = state.vectors.filter(v => ids.includes(v.id));
          notifyMinimapDirty();
          dragAction = { type: "sprayStretch", vecs: sprayedVecs, t0: tClick, ox: mx };
          return;
        }

        // Place New Melody Shape Note (or drag immediately to stretch)
        if (state.tool === "melodyShape") {
          const sh = ST.makeShape(state.nextId++, {
            voice: state.activeVoice,
            inst: state.activeInst,
            isPoint: true,
            noteDur: 0.30,
            t0: tClick,
            t1: tClick,
            p0: pSnap,
            p1: pSnap,
            a0: 82,
            a1: 78
          });
          state.vectors.push(sh);
          ST.setSelection([sh.id]);
          state.shaperMode = null;
          state.scoreDuration = Math.max(state.scoreDuration, tClick + 1.5);
          notifyMinimapDirty();
          ST.previewQuickNote(pSnap, state.activeInst, state.activeVoice);
          updateToolHint();
          syncInspectorFromSelection();
          dragAction = { type: "createStretch", vec: sh, ox: mx, oy: my };
          return;
        }

        // Place Primitive Vector (Step, Ramp, Wave, Point, or Dirac Delta Punch)
        const isInstant = state.tool === "point" || state.tool === "delta";
        const pr = {
          id: state.nextId++,
          type: state.tool,
          voice: state.activeVoice,
          inst: state.activeInst,
          t0: tClick,
          t1: isInstant ? tClick + 0.25 : tClick + 0.4,
          p0: pSnap,
          p1: pSnap,
          a0: state.tool === "delta" ? 100 : 80,
          a1: state.tool === "point" ? 20 : 80,
          modRate: 5.3,
          modDepth: state.tool === "wave" ? 0.010 : 0,
          modDelay: 0.16,
          legato: false
        };
        state.vectors.push(pr);
        ST.setSelection([pr.id]);
        notifyMinimapDirty();
        ST.previewQuickNote(pSnap, state.activeInst, state.activeVoice);
        syncInspectorFromSelection();
        if (!isInstant) {
          dragAction = { type: "endHandle", vec: pr };
        } else {
          safeReleasePointer(scoreCanvas, e.pointerId);
        }
      };

      scoreCanvas.onpointermove = e => {
        const r = scoreCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;

        // Visual cursor cue over Top Time Ruler vs Canvas Plane
        if (!dragAction) {
          const overRuler = my <= ST.RULER_TOP_H + 3 && mx >= ST.RULER_LEFT_W;
          const wantCursor = overRuler ? "ew-resize" : (state.tool === "pan" ? "grab" : "crosshair");
          if (scoreCanvas.style.cursor !== wantCursor) {
            scoreCanvas.style.cursor = wantCursor;
          }
        }

        const tCur = Math.max(0, ST.xToTime(mx, r.width));
        const pCur = Math.max(1.0, Math.min(7.5, ST.yToPitch(my, r.height)));
        state.hoverScorePos = { t: tCur, p: pCur };

        // Throttle hover DOM text telemetry to ~30 Hz so mouse moves never stall orchestral playback
        const nowMs = performance.now();
        const pDisp = ST.snapPitchToGrid(pCur, state.pitchGrid);
        if (nowMs - lastHoverTelemetryMs >= 32) {
          lastHoverTelemetryMs = nowMs;
          const ji = ST.identifyJiTelemetry(pDisp);
          const coordEl = document.getElementById("cursorCoordReadout");
          const ratioEl = document.getElementById("teleRatioInfo");
          if (coordEl) {
            coordEl.textContent = `t=${tCur.toFixed(2)}s • p=${pDisp.toFixed(4)} (${ST.formatPitchLabel(pDisp, state.pitchGrid)} • ${ST.pitchToFreq(pDisp).toFixed(1)}Hz)`;
          }
          if (ratioEl) {
            ratioEl.textContent = `vs 1/1: ≈${ji.ratio} (${ji.wrappedCents.toFixed(1)}¢ • ${ji.limit}-limit • Tenney HD ${ji.hd.toFixed(2)})`;
          }
        }

        if (!dragAction) return;

        // Live Top-Ruler Playhead Scrubbing (with edge auto-scroll when dragging past ruler edges)
        if (dragAction.type === "scrubPlayhead") {
          const clampedT = Math.max(0, Math.min(state.scoreDuration, ST.xToTime(Math.max(ST.RULER_LEFT_W, mx), r.width)));
          state.currentConductorScoreSec = clampedT;
          const sp = Math.max(2.0, state.view.tEnd - state.view.tStart);
          if (mx > r.width - 14 && state.view.tEnd < state.scoreDuration) {
            state.view.tStart = Math.min(Math.max(0, state.scoreDuration - sp), state.view.tStart + sp * 0.025);
            state.view.tEnd = state.view.tStart + sp;
          } else if (mx < ST.RULER_LEFT_W + 10 && state.view.tStart > 0) {
            state.view.tStart = Math.max(0, state.view.tStart - sp * 0.025);
            state.view.tEnd = state.view.tStart + sp;
          }
          return;
        }

        if (dragAction.type === "pan") {
          const dt = -((mx - dragAction.sx) / Math.max(10, r.width - ST.RULER_LEFT_W)) * (dragAction.t1 - dragAction.t0);
          const dp = ((my - dragAction.sy) / Math.max(10, r.height - ST.RULER_TOP_H)) * (dragAction.p1 - dragAction.p0);
          const tsp = dragAction.t1 - dragAction.t0;
          const psp = dragAction.p1 - dragAction.p0;
          state.view.tStart = Math.max(0, dragAction.t0 + dt);
          state.view.tEnd = state.view.tStart + tsp;
          state.view.pMin = Math.max(1.0, Math.min(7.5 - psp, dragAction.p0 + dp));
          state.view.pMax = state.view.pMin + psp;
          updateFloatingHudPosition();
          return;
        }

        if (dragAction.type === "marquee") {
          state.marqueeRect = { x0: dragAction.ox, y0: dragAction.oy, x1: mx, y1: my };
          const tLo = Math.min(ST.xToTime(dragAction.ox, r.width), tCur);
          const tHi = Math.max(ST.xToTime(dragAction.ox, r.width), tCur);
          const pLo = Math.min(ST.yToPitch(dragAction.oy, r.height), pCur);
          const pHi = Math.max(ST.yToPitch(dragAction.oy, r.height), pCur);
          const hitSet = new Set(dragAction.additive ? dragAction.baseIds : []);
          for (let i = 0; i < state.vectors.length; i++) {
            const vec = state.vectors[i];
            const vt0 = Number(vec.t0 ?? 0);
            if (vt0 > tHi) continue;
            const vt1 = (vec.isPoint || vec.type === "point" || vec.type === "delta") ? vt0 + 0.15 : Number(vec.t1 ?? vt0);
            if (vt1 < tLo) continue;
            const vp0 = Number(vec.p0 ?? 4);
            const vp1 = Number(vec.p1 ?? vp0);
            if (Math.max(vp0, vp1) >= pLo && Math.min(vp0, vp1) <= pHi) {
              hitSet.add(vec.id);
              if (hitSet.size >= 512) break;
            }
          }
          ST.setSelection(Array.from(hitSet));
          return;
        }

        if (dragAction.type === "sprayStretch") {
          if (Math.abs(mx - dragAction.ox) > 8 && tCur > dragAction.t0 + 0.12) {
            const newDur = tCur - dragAction.t0;
            for (const sv of dragAction.vecs) {
              const relOff = Math.max(0, Number(sv.t0) - dragAction.t0);
              sv.t1 = Math.max(sv.t0 + 0.08, dragAction.t0 + newDur);
              if (relOff > newDur * 0.8) sv.t0 = dragAction.t0;
            }
            state.scoreDuration = Math.max(state.scoreDuration, tCur + 1.0);
            notifyMinimapDirty();
            updateFloatingHudPosition();
          }
          return;
        }

        if (dragAction.type === "moveGroup") {
          const dt = tCur - dragAction.st;
          const rawDp = pCur - dragAction.sp;
          const refSnap = dragAction.snapshots[0];
          const snappedRefP = ST.snapPitchToGrid(refSnap.op0 + rawDp, state.pitchGrid);
          const actualDp = snappedRefP - refSnap.op0;
          for (const item of dragAction.snapshots) {
            const gv = item.vec;
            const span = (item.ot1 ?? item.ot0) - item.ot0;
            const nt0 = Math.max(0, item.ot0 + dt);
            gv.t0 = nt0;
            gv.t1 = gv.isPoint ? nt0 : nt0 + span;
            gv.p0 = Math.max(1.0, Math.min(7.5, item.op0 + actualDp));
            gv.p1 = Math.max(1.0, Math.min(7.5, item.op1 + actualDp));
            if (gv.hasBezier && item.obT != null) {
              gv.bezierT = item.obT + (nt0 - item.ot0);
              gv.bezierP = item.obP + actualDp;
            }
            state.scoreDuration = Math.max(state.scoreDuration, gv.t1 + 1.0);
          }
          notifyMinimapDirty();
          syncInspectorFromSelection();
          return;
        }

        const v = dragAction.vec;
        if (!v) return;

        if (dragAction.type === "createStretch" && Math.hypot(mx - dragAction.ox, my - dragAction.oy) > 7 && tCur > v.t0 + 0.05) {
          v.isPoint = false;
          v.t1 = tCur;
          v.p1 = e.shiftKey ? v.p0 : pDisp;
          state.scoreDuration = Math.max(state.scoreDuration, v.t1 + 1.0);
          notifyMinimapDirty();
          syncInspectorFromSelection();
        } else if (dragAction.type === "endHandle") {
          v.isPoint = false;
          v.exactPitch = false;
          v.t1 = Math.max(v.t0 + 0.06, tCur);
          if (v.type !== "step") v.p1 = e.shiftKey ? v.p0 : pDisp;
          else { v.p0 = pDisp; v.p1 = pDisp; }
          state.scoreDuration = Math.max(state.scoreDuration, v.t1 + 1.0);
          notifyMinimapDirty();
          syncInspectorFromSelection();
        } else if (dragAction.type === "startHandle") {
          v.exactPitch = false;
          v.t0 = Math.max(0, Math.min(v.t1 - 0.06, tCur));
          v.p0 = pDisp;
          if (v.type === "step") v.p1 = pDisp;
          notifyMinimapDirty();
          syncInspectorFromSelection();
        } else if (dragAction.type === "bezierHandle") {
          v.hasBezier = true;
          v.bezierT = Math.max(v.t0 + 0.02, Math.min(v.t1 - 0.02, tCur));
          v.bezierP = pCur;
          syncInspectorFromSelection();
        } else if (dragAction.type === "warbleHandle") {
          applyWarbleFromPoint(v, tCur, pCur);
          syncInspectorFromSelection();
        } else if (dragAction.type === "moveVec") {
          v.exactPitch = false;
          const dt = tCur - dragAction.st;
          const newT0 = Math.max(0, dragAction.ot0 + dt);
          const newP0 = ST.snapPitchToGrid(dragAction.op0 + (pCur - dragAction.sp), state.pitchGrid);
          const actualDp = newP0 - dragAction.op0;
          const sp = (dragAction.ot1 ?? dragAction.ot0) - dragAction.ot0;
          v.t0 = newT0;
          v.t1 = v.isPoint ? newT0 : newT0 + sp;
          v.p0 = newP0;
          v.p1 = ST.snapPitchToGrid(dragAction.op1 + actualDp, state.pitchGrid);
          if (v.hasBezier && dragAction.obT != null) {
            v.bezierT = dragAction.obT + (newT0 - dragAction.ot0);
            v.bezierP = dragAction.obP + actualDp;
          }
          state.scoreDuration = Math.max(state.scoreDuration, v.t1 + 1.0);
          notifyMinimapDirty();
          syncInspectorFromSelection();
        }
      };

      const finishScoreDrag = e => {
        safeReleasePointer(scoreCanvas, e?.pointerId);
        if (!dragAction) return;

        const finished = dragAction;
        dragAction = null;

        if (finished.type === "scrubPlayhead") {
          if (finished.wasPlaying) {
            ST.startPlayback(state.currentConductorScoreSec);
          }
          return;
        }

        if (finished.type === "marquee") {
          state.marqueeRect = null;
          syncInspectorFromSelection();
          return;
        }

        if (finished.vec && finished.vec.type === "melodyShape" && !finished.vec.exactPitch) {
          const v = finished.vec;
          v.p0 = ST.snapPitchToGrid(v.p0, state.pitchGrid);
          v.p1 = v.isPoint ? v.p0 : ST.snapPitchToGrid(v.p1, state.pitchGrid);
          if (finished.type === "bezierHandle" || finished.type === "warbleHandle") {
            state.shaperMode = null;
            updateToolHint();
          }
          notifyMinimapDirty();
          syncInspectorFromSelection();
        }
      };

      scoreCanvas.onpointerup = finishScoreDrag;
      scoreCanvas.onpointercancel = finishScoreDrag;

      scoreCanvas.addEventListener("wheel", e => {
        e.preventDefault();
        const r = scoreCanvas.getBoundingClientRect();
        const factor = e.deltaY > 0 ? 1.14 : 0.88;
        if (e.shiftKey || e.altKey) {
          ST.zoomPitch(factor, ST.yToPitch(e.clientY - r.top, r.height));
        } else {
          ST.zoomTime(factor, ST.xToTime(Math.max(ST.RULER_LEFT_W, e.clientX - r.left), r.width));
        }
      }, { passive: false });
    }

    // Floating Melody Shaper HUD Buttons
    const hudEl = document.getElementById("melodyShaperHud");
    if (hudEl) hudEl.addEventListener("pointerdown", e => e.stopPropagation());
    document.getElementById("hudBtnHoriz").onclick = () => {
      state.shaperMode = state.shaperMode === "stretchHoriz" ? null : "stretchHoriz";
      updateToolHint();
      updateFloatingHudPosition();
    };
    document.getElementById("hudBtnAngle").onclick = () => {
      state.shaperMode = state.shaperMode === "stretchAngle" ? null : "stretchAngle";
      updateToolHint();
      updateFloatingHudPosition();
    };
    document.getElementById("hudBtnBezier").onclick = () => {
      state.shaperMode = state.shaperMode === "pickBezier" ? null : "pickBezier";
      updateToolHint();
      updateFloatingHudPosition();
    };
    document.getElementById("hudBtnWarble").onclick = () => {
      state.shaperMode = state.shaperMode === "pickWarble" ? null : "pickWarble";
      updateToolHint();
      updateFloatingHudPosition();
    };
    document.getElementById("hudBtnAudition").onclick = () => ST.auditionShape(ST.getSelectedVector());
    document.getElementById("hudBtnDelete").onclick = deleteSelectedVector;

    // Vector & Shape Inspector Bindings
    document.getElementById("inspVoice").onchange = e => {
      const v = ST.getSelectedVector();
      if (v) {
        v.voice = Number(e.target.value);
        notifyMinimapDirty();
      }
    };
    if (inspInst) {
      inspInst.onchange = e => {
        const v = ST.getSelectedVector();
        if (!v) return;
        v.inst = ST.normalizeInstId(e.target.value);
        if (v.inst === 100) ST.liveAudio.init();
      };
    }
    document.getElementById("inspT0").onchange = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      v.t0 = Math.max(0, Number(e.target.value));
      if (!v.isPoint && v.t1 <= v.t0 + 0.04) v.t1 = v.t0 + 0.25;
      notifyMinimapDirty();
      syncInspectorFromSelection();
    };
    document.getElementById("inspT1").onchange = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      const val = Math.max(v.t0 + 0.05, Number(e.target.value));
      if (v.type === "melodyShape" && v.isPoint) v.noteDur = val - v.t0;
      else v.t1 = val;
      state.scoreDuration = Math.max(state.scoreDuration, val + 1.0);
      notifyMinimapDirty();
      syncInspectorFromSelection();
    };
    document.getElementById("inspP0").onchange = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      v.exactPitch = false;
      v.p0 = ST.snapPitchToGrid(Number(e.target.value), state.pitchGrid);
      if (v.isPoint || v.type === "step") v.p1 = v.p0;
      notifyMinimapDirty();
      syncInspectorFromSelection();
    };
    document.getElementById("inspP1").onchange = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      v.isPoint = false;
      v.exactPitch = false;
      v.p1 = ST.snapPitchToGrid(Number(e.target.value), state.pitchGrid);
      notifyMinimapDirty();
      syncInspectorFromSelection();
    };
    document.getElementById("inspA0").oninput = e => {
      const v = ST.getSelectedVector();
      if (v) {
        v.a0 = Number(e.target.value);
        document.getElementById("inspA0Val").textContent = v.a0;
      }
    };
    document.getElementById("inspA1").oninput = e => {
      const v = ST.getSelectedVector();
      if (v) {
        v.a1 = Number(e.target.value);
        document.getElementById("inspA1Val").textContent = v.a1;
      }
    };
    document.getElementById("inspWarbleRate").oninput = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      const r = Number(e.target.value);
      if (v.type === "melodyShape") v.warbleRate = r;
      else v.modRate = r;
      document.getElementById("inspRateVal").textContent = `${r.toFixed(1)}Hz`;
    };
    document.getElementById("inspWarbleDepth").oninput = e => {
      const v = ST.getSelectedVector();
      if (!v) return;
      const d = Number(e.target.value);
      if (v.type === "melodyShape") {
        v.warbleDepth = d;
        v.hasWarble = d > 0.001;
      } else {
        v.modDepth = d;
        if (d > 0.001 && v.type === "step") v.type = "wave";
      }
      document.getElementById("inspDepthVal").textContent = `±${Math.round(d * 1200)}¢`;
    };
    document.getElementById("inspGrain").oninput = e => {
      const v = ST.getSelectedVector();
      if (v) {
        v.quantizeGrain = Number(e.target.value);
        document.getElementById("inspGrainVal").textContent = `${Math.round(v.quantizeGrain * 1000)} ms`;
      }
    };
    document.getElementById("inspBtnAudition").onclick = () => ST.auditionShape(ST.getSelectedVector());
    document.getElementById("inspBtnDup").onclick = () => {
      const v = ST.getSelectedVector();
      if (!v) return;
      const cp = {
        ...v,
        id: state.nextId++,
        groupId: undefined,
        t0: v.t0 + 0.5,
        t1: v.isPoint ? v.t0 + 0.5 : v.t1 + 0.5,
        bezierT: v.bezierT != null ? v.bezierT + 0.5 : undefined
      };
      state.vectors.push(cp);
      ST.setSelection([cp.id]);
      state.scoreDuration = Math.max(state.scoreDuration, cp.t1 + 1.0);
      notifyMinimapDirty();
      syncInspectorFromSelection();
      showToast("Duplicated +0.50s");
    };
    document.getElementById("inspBtnDel").onclick = deleteSelectedVector;

    // Master Volume, Concert Hall Reverb, Balinese Ombak & Timbre Mutation Lab
    document.getElementById("sliderMasterVol").oninput = e => {
      ST.liveAudio.setMasterVolume(Number(e.target.value) / 100);
    };
    document.getElementById("sliderReverb").oninput = e => {
      ST.liveAudio.setHallReverb(Number(e.target.value) / 100);
    };
    document.getElementById("sliderMutOmbak").oninput = e => {
      state.mutation.ombakHz = Number(e.target.value);
      document.getElementById("mutOmbakVal").textContent = `${state.mutation.ombakHz.toFixed(1)} Hz`;
    };
    document.getElementById("sliderMutSkew").oninput = e => {
      state.mutation.skew = Number(e.target.value) / 100;
      document.getElementById("mutSkewVal").textContent = `${e.target.value}%`;
    };
    document.getElementById("sliderMutDetune").oninput = e => {
      state.mutation.detune = Number(e.target.value) / 100;
      document.getElementById("mutDetuneVal").textContent = `${e.target.value}%`;
    };
    document.getElementById("sliderMutFormant").oninput = e => {
      state.mutation.formant = Number(e.target.value) / 100;
      document.getElementById("mutFormantVal").textContent = `${e.target.value}%`;
    };
    document.getElementById("btnResetMutation").onclick = () => {
      state.mutation = { skew: 0, detune: 0, formant: 0, ombakHz: 0 };
      ["sliderMutOmbak", "sliderMutSkew", "sliderMutDetune", "sliderMutFormant"].forEach(id => {
        document.getElementById(id).value = 0;
      });
      document.getElementById("mutOmbakVal").textContent = "0.0 Hz";
      ["mutSkewVal", "mutDetuneVal", "mutFormantVal"].forEach(id => {
        document.getElementById(id).textContent = "0%";
      });
      showToast("Timbre reset to pure acoustic");
    };
    document.getElementById("btnTameVibrato").onclick = () => {
      let count = 0;
      for (const v of state.vectors) {
        if (Number(v.modDepth) > 0.005) {
          v.modDepth = 0.0045;
          v.modDelay = Math.max(0.22, Number(v.modDelay ?? 0.22));
          count++;
        }
        if (v.type === "melodyShape" && v.hasWarble && Number(v.warbleDepth) > 0.02) {
          v.warbleDepth = 0.012;
          count++;
        }
      }
      syncInspectorFromSelection();
      showToast(`Tamed vibrato on ${count} vectors`);
    };

    // Non-Modal Two-Click Score Clear Button
    let clearArm = false;
    let clearTimer = null;
    const btnClear = document.getElementById("btnClearScore");
    btnClear.onclick = () => {
      if (!clearArm) {
        clearArm = true;
        btnClear.textContent = "Confirm Clear?";
        showToast("Click 'Confirm Clear?' again to wipe canvas");
        clearTimer = setTimeout(() => {
          clearArm = false;
          btnClear.textContent = "Clear";
        }, 2600);
        return;
      }
      clearTimeout(clearTimer);
      clearArm = false;
      btnClear.textContent = "Clear";
      ST.stopPlayback(true);
      setImportedScoreBadge("");
      state.vectors = [];
      ST.setSelection([]);
      state.shaperMode = null;
      notifyMinimapDirty();
      syncInspectorFromSelection();
      showToast("Canvas cleared");
    };

    // Global Tempo / Rubato Curve Strip τ(t)
    document.getElementById("btnResetTempo").onclick = () => {
      state.tempoPoints = [{ t: 0, mult: 1.0 }, { t: state.scoreDuration, mult: 1.0 }];
      if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
      showToast("Tempo curve reset to 1.00×");
    };

    if (tempoCanvas) {
      let tNode = null;
      tempoCanvas.onpointerdown = e => {
        const r = tempoCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        if (mx < ST.RULER_LEFT_W) return;
        tempoCanvas.setPointerCapture(e.pointerId);

        const yToM = y => Math.max(0.4, Math.min(2.2, 0.4 + (1 - (y - 5) / Math.max(10, r.height - 10)) * 1.8));
        for (const pt of state.tempoPoints) {
          const py = (1 - (pt.mult - 0.4) / 1.8) * (r.height - 10) + 5;
          if (Math.hypot(mx - ST.timeToX(pt.t, r.width), my - py) <= 10) {
            tNode = pt;
            return;
          }
        }
        tNode = {
          t: Math.max(0, Math.min(state.scoreDuration, ST.xToTime(mx, r.width))),
          mult: yToM(my)
        };
        state.tempoPoints.push(tNode);
        state.tempoPoints.sort((a, b) => a.t - b.t);
      };

      tempoCanvas.onpointermove = e => {
        if (!tNode) return;
        const r = tempoCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        tNode.mult = Math.round(Math.max(0.4, Math.min(2.2, 0.4 + (1 - (my - 5) / Math.max(10, r.height - 10)) * 1.8)) * 100) / 100;
        if (tNode !== state.tempoPoints[0] && tNode !== state.tempoPoints[state.tempoPoints.length - 1]) {
          tNode.t = Math.max(0.05, Math.min(state.scoreDuration - 0.05, ST.xToTime(mx, r.width)));
          state.tempoPoints.sort((a, b) => a.t - b.t);
        }
      };

      const finishTempoDrag = e => {
        safeReleasePointer(tempoCanvas, e?.pointerId);
        if (tNode && state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
        tNode = null;
      };
      tempoCanvas.onpointerup = finishTempoDrag;
      tempoCanvas.onpointercancel = finishTempoDrag;

      tempoCanvas.ondblclick = e => {
        const r = tempoCanvas.getBoundingClientRect();
        const mx = e.clientX - r.left;
        const my = e.clientY - r.top;
        const multToY = m => (1 - (m - 0.4) / 1.8) * (r.height - 10) + 5;
        for (let i = 1; i < state.tempoPoints.length - 1; i++) {
          const pt = state.tempoPoints[i];
          if (Math.hypot(mx - ST.timeToX(pt.t, r.width), my - multToY(pt.mult)) <= 11) {
            state.tempoPoints.splice(i, 1);
            if (state.isPlaying) ST.startPlayback(state.currentConductorScoreSec);
            break;
          }
        }
      };
    }

    // Keyboard Shortcuts (Space = Play/Pause, A = Audition, [ / ] = Invert Group, Arrows = Transpose Group, Del = Delete)
    window.addEventListener("keydown", e => {
      if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        if (state.isPlaying) ST.pausePlayback();
        else ST.startPlayback(state.currentConductorScoreSec);
      } else if (e.key === "[" && typeof ST.invertSelectedGroup === "function") {
        e.preventDefault();
        ST.invertSelectedGroup(-1);
        notifyMinimapDirty();
      } else if (e.key === "]" && typeof ST.invertSelectedGroup === "function") {
        e.preventDefault();
        ST.invertSelectedGroup(1);
        notifyMinimapDirty();
      } else if (e.key === "ArrowUp" && ST.getSelectedVectors().length > 0) {
        e.preventDefault();
        if (e.shiftKey && typeof ST.transposeSelectedGroup === "function") ST.transposeSelectedGroup(1.0, "+1 Oct");
        else if (typeof ST.transposeSelectedByGridStep === "function") ST.transposeSelectedByGridStep(1);
        notifyMinimapDirty();
      } else if (e.key === "ArrowDown" && ST.getSelectedVectors().length > 0) {
        e.preventDefault();
        if (e.shiftKey && typeof ST.transposeSelectedGroup === "function") ST.transposeSelectedGroup(-1.0, "−1 Oct");
        else if (typeof ST.transposeSelectedByGridStep === "function") ST.transposeSelectedByGridStep(-1);
        notifyMinimapDirty();
      } else if (e.key === "a" || e.key === "A") {
        if (ST.getSelectedVectors().length > 1 && typeof ST.auditionSelectedGroup === "function") ST.auditionSelectedGroup(false);
        else if (ST.getSelectedVector()) ST.auditionShape(ST.getSelectedVector());
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (ST.getSelectedVectors().length > 0) deleteSelectedVector();
      } else if (e.key === "Escape") {
        state.shaperMode = null;
        updateToolHint();
        updateFloatingHudPosition();
      }
    });

    window.addEventListener("resize", () => updateFloatingHudPosition());
  }

  // ==========================================================================
  // 5. EXPORT PUBLIC COMPOSING TOOLS API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    showToast,
    setImportedScoreBadge,
    updatePlayButtons,
    updateToolHint,
    setSidebarTab,
    setActiveTool,
    updateFloatingHudPosition,
    syncInspectorFromSelection,
    renderVoiceCards,
    deleteSelectedVector,
    hitTestCanvas,
    applyWarbleFromPoint,
    bindComposingToolsEvents
  });

  ST.loadedModules["composing-tools.js"] = true;
})();
