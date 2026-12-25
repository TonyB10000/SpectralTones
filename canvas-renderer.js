/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 4: 2D VECTOR CANVAS, SCROLLBARS, FFT & XEN UI
 * File: canvas-renderer.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Provides 2D viewport coordinate transforms (Time <-> X, Pitch <-> Y),
 *      HiDPI canvas auto-resizing, Fit-to-View, and Time/Pitch zoom helpers.
 *   2. Computes microtonal pitch grid lines and ruler labels across all 20
 *      EDO, non-octave 3/1 Tritave, Just Intonation, MOS, and World tunings.
 *   3. Renders the 2D Pitch-Time Vector Plane with fast numeric viewport
 *      culling, sub-pixel LOD occupancy batching for 35,000+ note symphonies,
 *      zero-allocation dense staccato tails, quantized Melody Shape steps,
 *      Bezier & Warble handles, live audition tracer, and poly-tempo playheads.
 *   4. Renders an offscreen-cached Horizontal Time Minimap (O(1) per frame),
 *      Vertical Pitch Scrollbar, Global Tempo/Rubato Curve strip τ(t), Live
 *      24-bar FFT Spectrum, and Xen Matrix.
 * ============================================================================
 */
(function initCanvasRendererModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  const RULER_LEFT_W = 58;
  const RULER_TOP_H = 22;
  const fftData = new Uint8Array(128);

  // Offscreen cache for static minimap score overview (reduces 35,000 strokes/frame to 1 drawImage)
  const minimapCache = {
    canvas: null,
    key: "",
    lastBuildMs: 0
  };

  // Reusable screen-space occupancy buffer for zoomed-out orchestral symphonies
  let lodGridBuf = new Uint8Array(0);

  // ==========================================================================
  // 1. CANVAS REFS, HIDPI SIZING & 2D COORDINATE TRANSFORMS
  // ==========================================================================
  function getCanvases() {
    return {
      scoreCanvas: document.getElementById("scoreCanvas"),
      minimapCanvas: document.getElementById("minimapCanvas"),
      pitchScrollCanvas: document.getElementById("pitchScrollCanvas"),
      tempoCanvas: document.getElementById("tempoCanvas"),
      fftCanvas: document.getElementById("fftCanvas")
    };
  }

  /**
   * Resizes a canvas backing store to match its CSS box times devicePixelRatio.
   */
  function resizeCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(10, Number.isFinite(rect.width) && rect.width > 0 ? rect.width : 10);
    const cssH = Math.max(10, Number.isFinite(rect.height) && rect.height > 0 ? rect.height : 10);
    const w = Math.max(10, Math.floor(cssW * dpr));
    const h = Math.max(10, Math.floor(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    return { w: cssW, h: cssH, dpr };
  }

  function timeToX(t, w) {
    const view = ST.state.view;
    const plotW = Math.max(10, w - RULER_LEFT_W);
    return RULER_LEFT_W + ((t - view.tStart) / Math.max(0.2, view.tEnd - view.tStart)) * plotW;
  }

  function xToTime(x, w) {
    const view = ST.state.view;
    const plotW = Math.max(10, w - RULER_LEFT_W);
    return view.tStart + ((x - RULER_LEFT_W) / plotW) * (view.tEnd - view.tStart);
  }

  function pitchToY(p, h) {
    const view = ST.state.view;
    const plotH = Math.max(10, h - RULER_TOP_H);
    return RULER_TOP_H + (1 - (p - view.pMin) / Math.max(0.2, view.pMax - view.pMin)) * plotH;
  }

  function yToPitch(y, h) {
    const view = ST.state.view;
    const plotH = Math.max(10, h - RULER_TOP_H);
    return view.pMin + (1 - (y - RULER_TOP_H) / plotH) * (view.pMax - view.pMin);
  }

  function invalidateMinimapCache() {
    minimapCache.key = "";
  }

  // ==========================================================================
  // 2. VIEWPORT FIT & TIME / PITCH ZOOM HELPERS
  // ==========================================================================
  function fitScoreToView() {
    const state = ST.state;
    invalidateMinimapCache();
    if (!state.vectors.length) {
      state.view = {
        tStart: 0,
        tEnd: Math.max(10, state.scoreDuration),
        pMin: 2.4,
        pMax: 6.0
      };
      if (typeof ST.updateFloatingHudPosition === "function") ST.updateFloatingHudPosition();
      return;
    }

    let maxT = Math.max(4, state.scoreDuration);
    let minP = 3.5;
    let maxP = 5.0;

    for (const v of state.vectors) {
      const t0 = Number(v.t0 ?? 0);
      const dur = (v.isPoint || v.type === "point" || v.type === "delta")
        ? Number(v.noteDur ?? 0.35)
        : Math.max(0.1, Number(v.t1 ?? t0 + 0.3) - t0);
      if (Number.isFinite(t0 + dur)) maxT = Math.max(maxT, t0 + dur + 0.5);

      const p0 = Number(v.p0 ?? 4);
      const p1 = Number(v.p1 ?? p0);
      if (Number.isFinite(p0)) {
        minP = Math.min(minP, p0);
        maxP = Math.max(maxP, p0);
      }
      if (Number.isFinite(p1)) {
        minP = Math.min(minP, p1);
        maxP = Math.max(maxP, p1);
      }

      if (v.hasBezier && v.bezierP != null && Number.isFinite(Number(v.bezierP))) {
        minP = Math.min(minP, Number(v.bezierP));
        maxP = Math.max(maxP, Number(v.bezierP));
      }
    }

    state.scoreDuration = Math.max(state.scoreDuration, Math.ceil(maxT * 2) / 2);
    state.view.tStart = 0;
    state.view.tEnd = Math.min(state.scoreDuration + 0.5, Math.max(8, maxT));
    state.view.pMin = Math.max(1.0, minP - 0.5);
    state.view.pMax = Math.min(7.5, maxP + 0.6);

    if (typeof ST.updateFloatingHudPosition === "function") ST.updateFloatingHudPosition();
  }

  function zoomTime(factor, anchorT) {
    const state = ST.state;
    const centerT = anchorT != null ? anchorT : (state.view.tStart + state.view.tEnd) * 0.5;
    const curSpan = Math.max(0.1, state.view.tEnd - state.view.tStart);
    const newSpan = Math.max(2.0, Math.min(Math.max(24, state.scoreDuration + 4), curSpan * factor));
    const ratio = (centerT - state.view.tStart) / curSpan;
    state.view.tStart = Math.max(0, centerT - ratio * newSpan);
    state.view.tEnd = state.view.tStart + newSpan;
    if (typeof ST.updateFloatingHudPosition === "function") ST.updateFloatingHudPosition();
  }

  function zoomPitch(factor, anchorP) {
    const state = ST.state;
    const centerP = anchorP != null ? anchorP : (state.view.pMin + state.view.pMax) * 0.5;
    const curSpan = Math.max(0.1, state.view.pMax - state.view.pMin);
    const newSpan = Math.max(0.7, Math.min(6.5, curSpan * factor));
    const ratio = (centerP - state.view.pMin) / curSpan;
    state.view.pMin = Math.max(0.9, centerP - ratio * newSpan);
    state.view.pMax = Math.min(7.5, state.view.pMin + newSpan);
    if (typeof ST.updateFloatingHudPosition === "function") ST.updateFloatingHudPosition();
  }

  // ==========================================================================
  // 3. MICROTONAL PITCH GRID LINE GENERATOR
  // ==========================================================================
  function buildVisiblePitchGridLines() {
    const state = ST.state;
    const sys = ST.TUNING_SYSTEMS[state.pitchGrid] || ST.TUNING_SYSTEMS["12-EDO"];
    const pMin = state.view.pMin;
    const pMax = state.view.pMax;
    const pSpan = Math.max(0.2, pMax - pMin);
    const rootSemi = Number(state.rootSemi || 0);
    const rootOff = rootSemi / 12;
    const rootName = ST.NOTE_NAMES_12[rootSemi];
    const lines = [];

    if (sys.kind === "ed3" || sys.kind === "ed3Subset") {
      const anchor = 4.0 + rootOff;
      const allowed = sys.kind === "ed3Subset" ? new Set(sys.steps) : null;
      const bpMap = { 0: "1/1", 3: "9/7", 5: "7/5", 6: "5/3", 10: "7/3" };
      for (let tc = -3; tc <= 3; tc++) {
        for (let st = 0; st < sys.edo; st++) {
          if (allowed && !allowed.has(st)) continue;
          const p = anchor + (tc + st / sys.edo) * ST.TRITAVE_LOG2;
          if (p < pMin || p > pMax) continue;
          const isPeriod = st === 0;
          const isLandmark = isPeriod || Boolean(bpMap[st]);
          const label = isPeriod ? `BP${tc >= 0 ? "+" + tc : tc}` : (bpMap[st] || (pSpan < 2.4 ? `:${st}` : ""));
          const stroke = isPeriod
            ? "rgba(232, 121, 249, 0.38)"
            : isLandmark ? "rgba(56, 189, 248, 0.18)" : "rgba(100, 116, 139, 0.10)";
          lines.push({ p, isPeriod, label, stroke });
        }
      }
    } else if (sys.kind === "customOct") {
      const oct0 = Math.floor(pMin - rootOff) - 1;
      const oct1 = Math.ceil(pMax - rootOff) + 1;
      for (let oct = oct0; oct <= oct1; oct++) {
        for (const item of sys.list) {
          const p = rootOff + oct + item.offset;
          if (p < pMin || p > pMax) continue;
          const isPeriod = Math.abs(item.offset) < 1e-5;
          if (!isPeriod && !item.isLandmark && pSpan > 2.6) continue;
          const dispOct = Math.floor(p + 0.0002);
          const label = isPeriod ? `${rootName}${dispOct}` : (item.isLandmark ? item.ratio : "");
          const stroke = isPeriod
            ? "rgba(56, 189, 248, 0.35)"
            : item.isLandmark ? "rgba(148, 163, 184, 0.17)" : "rgba(100, 116, 139, 0.08)";
          lines.push({ p, isPeriod, label, stroke });
        }
      }
    } else if (sys.kind === "edoSubset") {
      const oct0 = Math.floor(pMin - rootOff) - 1;
      const oct1 = Math.ceil(pMax - rootOff) + 1;
      for (let oct = oct0; oct <= oct1; oct++) {
        for (const st of sys.steps) {
          const p = rootOff + oct + st / sys.edo;
          if (p < pMin || p > pMax) continue;
          const isPeriod = st === 0;
          const dispOct = Math.floor(p + 0.0002);
          const label = isPeriod ? `${rootName}${dispOct}` : `${st}\\${sys.edo}`;
          const stroke = isPeriod ? "rgba(56, 189, 248, 0.35)" : "rgba(168, 85, 247, 0.16)";
          lines.push({ p, isPeriod, label, stroke });
        }
      }
    } else if (sys.kind === "free" || sys.edo === 12) {
      for (let oct = Math.floor(pMin); oct <= Math.ceil(pMax); oct++) {
        for (let s = 0; s < 12; s++) {
          const p = oct + s / 12;
          if (p < pMin || p > pMax) continue;
          if (sys.kind === "free" && s !== 0 && s !== 7) continue;
          const isPeriod = s === rootSemi;
          const isBlack = [1, 3, 6, 8, 10].includes(s);
          const showLbl = [0, 2, 4, 5, 7, 9, 11].includes(s) && (pSpan <= 4.2 || s === 0 || s === 7);
          const label = showLbl ? `${ST.NOTE_NAMES_12[s]}${oct}` : "";
          const stroke = isPeriod
            ? "rgba(56, 189, 248, 0.34)"
            : isBlack ? "rgba(51, 65, 85, 0.32)" : "rgba(100, 116, 139, 0.18)";
          lines.push({ p, isPeriod, label, stroke });
        }
      }
    } else {
      const oct0 = Math.floor(pMin - rootOff) - 1;
      const oct1 = Math.ceil(pMax - rootOff) + 1;
      const fifthSt = Math.round(sys.edo * Math.log2(3 / 2));
      const thirdSt = Math.round(sys.edo * Math.log2(5 / 4));
      const sevSt = Math.round(sys.edo * Math.log2(7 / 4));
      const stride = (sys.edo >= 53 && pSpan > 1.8) ? 3 : (sys.edo >= 31 && pSpan > 2.8) ? 2 : 1;
      for (let oct = oct0; oct <= oct1; oct++) {
        for (let st = 0; st < sys.edo; st++) {
          const p = rootOff + oct + st / sys.edo;
          if (p < pMin || p > pMax) continue;
          const isPeriod = st === 0;
          const isLandmark = isPeriod || st === fifthSt || st === thirdSt || st === sevSt;
          if (!isLandmark && st % stride !== 0) continue;
          const label = isLandmark
            ? ST.formatPitchLabel(p, state.pitchGrid)
            : (pSpan < 1.5 ? `${st}\\${sys.edo}` : "");
          const stroke = isPeriod
            ? "rgba(56, 189, 248, 0.35)"
            : isLandmark ? "rgba(168, 85, 247, 0.20)" : "rgba(100, 116, 139, 0.10)";
          lines.push({ p, isPeriod, label, stroke });
        }
      }
    }

    lines.sort((a, b) => b.p - a.p);
    return lines;
  }

  // ==========================================================================
  // 4. 2D PITCH-TIME VECTOR PLANE RENDERER
  // ==========================================================================
  function drawSingleVector(ctx, vec, w, h, isSelected, nowMs, fastDenseMode = false) {
    const state = ST.state;
    const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
    const meta = ST.VOICE_META[vIdx];
    const alpha = ST.isVoiceAudible(vIdx) ? 1.0 : 0.25;
    const t0 = Number(vec.t0 ?? 0);
    const p0 = Number(vec.p0 ?? 4.0);
    const x0 = timeToX(t0, w);
    const y0 = pitchToY(p0, h);

    if (!Number.isFinite(x0) || !Number.isFinite(y0) || x0 > w + 24) return;
    ctx.save();
    ctx.globalAlpha = alpha;

    // A. Dirac Delta Punch δ(t)
    if (vec.type === "delta") {
      if (x0 < RULER_LEFT_W - 24) {
        ctx.restore();
        return;
      }
      ctx.strokeStyle = isSelected ? "#ffffff" : "#f43f5e";
      ctx.lineWidth = isSelected ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(x0, RULER_TOP_H + 6);
      ctx.lineTo(x0, h - 6);
      ctx.stroke();

      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.moveTo(x0, y0 - 11);
      ctx.lineTo(x0 + 9, y0);
      ctx.lineTo(x0, y0 + 11);
      ctx.lineTo(x0 - 9, y0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // B. Single Clicked Note Point or Pizzicato / Staccato Point
    if (vec.type === "point" || (vec.type === "melodyShape" && vec.isPoint)) {
      const dur = Math.max(0.16, Number(vec.noteDur ?? (vec.t1 > t0 ? vec.t1 - t0 : 0.30)));
      const xEnd = timeToX(t0 + dur, w);
      if (!Number.isFinite(xEnd) || xEnd < RULER_LEFT_W - 20) {
        ctx.restore();
        return;
      }

      if (fastDenseMode && !isSelected) {
        // Zero-allocation fast tail & head for massive 35,000-note orchestral tuttis
        ctx.strokeStyle = meta.color;
        ctx.globalAlpha = alpha * 0.42;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(xEnd, y0);
        ctx.stroke();

        ctx.globalAlpha = alpha;
        ctx.fillStyle = meta.color;
        ctx.beginPath();
        ctx.arc(x0, y0, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return;
      }

      if (Math.abs(xEnd - x0) > 0.5) {
        const grad = ctx.createLinearGradient(x0, y0, xEnd, y0);
        grad.addColorStop(0, meta.color);
        grad.addColorStop(1, "rgba(15,23,42,0.0)");
        ctx.strokeStyle = grad;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(xEnd, y0);
        ctx.stroke();
      }

      ctx.fillStyle = isSelected ? "#ffffff" : meta.color;
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x0, y0, isSelected ? 6.5 : 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isSelected) {
        ctx.fillStyle = "#e2e8f0";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.fillText(ST.formatPitchLabel(p0, state.pitchGrid), x0 + 9, y0 - 7);
      }
      ctx.restore();
      return;
    }

    // C. Stretched Melody Shape OR Continuous Ribbon (Step, Ramp, Wave)
    const t1 = Math.max(t0 + 0.04, Number(vec.t1 ?? t0 + 0.5));
    const x1 = timeToX(t1, w);
    if (!Number.isFinite(x1) || x1 < RULER_LEFT_W - 20 || x0 > w + 20) {
      ctx.restore();
      return;
    }

    // Quantized microtonal step staircase overlay for Melody Shapes
    if (vec.type === "melodyShape" && state.pitchGrid !== "free" && !vec.exactPitch) {
      const qSteps = ST.quantizeMelodyShape(vec, state.pitchGrid);
      ctx.save();
      ctx.strokeStyle = isSelected ? "#fde047" : meta.color;
      ctx.globalAlpha = alpha * (isSelected ? 0.88 : 0.52);
      ctx.lineWidth = isSelected ? 2.6 : 1.8;
      ctx.beginPath();
      for (let i = 0; i < qSteps.length; i++) {
        const st = qSteps[i];
        const sx0 = timeToX(st.t0, w);
        const sx1 = timeToX(st.t1, w);
        const sy = pitchToY(st.p, h);
        if (i === 0) ctx.moveTo(sx0, sy);
        else ctx.lineTo(sx0, sy);
        ctx.lineTo(sx1, sy);
      }
      ctx.stroke();
      ctx.restore();
    }

    const topPts = [];
    const botPts = [];
    const centerPts = [];
    const isSimpleLinear = (vec.type === "step" || vec.type === "ramp") && !(Number(vec.modDepth) > 0);

    if (isSimpleLinear) {
      const p1 = vec.type === "step" ? p0 : Number(vec.p1 ?? p0);
      const y1 = pitchToY(p1, h);
      if (!Number.isFinite(y1)) {
        ctx.restore();
        return;
      }
      const ht0 = 1.6 + (Number(vec.a0 ?? 80) / 100) * 5.2;
      const ht1 = 1.6 + (Number(vec.a1 ?? vec.a0 ?? 80) / 100) * 5.2;
      centerPts.push([x0, y0], [x1, y1]);
      topPts.push([x0, y0 - ht0], [x1, y1 - ht1]);
      botPts.push([x0, y0 + ht0], [x1, y1 + ht1]);
    } else {
      const pixelSpan = Math.max(16, Math.min(260, Math.ceil(Math.abs(x1 - x0) / 3)));
      for (let i = 0; i <= pixelSpan; i++) {
        const s = t0 + (i / pixelSpan) * (t1 - t0);
        const p = ST.evalVectorPitch(vec, s);
        const halfThick = 1.6 + (ST.evalVectorAmp(vec, s) / 100) * 5.2;
        const px = timeToX(s, w);
        const py = pitchToY(p, h);
        if (Number.isFinite(px) && Number.isFinite(py)) {
          centerPts.push([px, py]);
          topPts.push([px, py - halfThick]);
          botPts.push([px, py + halfThick]);
        }
      }
    }

    if (topPts.length >= 2) {
      ctx.fillStyle = meta.fill;
      ctx.beginPath();
      ctx.moveTo(topPts[0][0], topPts[0][1]);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i][0], topPts[i][1]);
      for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i][0], botPts[i][1]);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isSelected ? "#ffffff" : meta.color;
      ctx.lineWidth = isSelected ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(centerPts[0][0], centerPts[0][1]);
      for (let i = 1; i < centerPts.length; i++) ctx.lineTo(centerPts[i][0], centerPts[i][1]);
      ctx.stroke();
    }

    // Live Yellow Audition Tracer Dot
    if (state.auditionAnim && state.auditionAnim.vecId === vec.id) {
      const prog = (nowMs - state.auditionAnim.startRealMs) / Math.max(1, state.auditionAnim.durMs);
      if (prog >= 0 && prog <= 1) {
        const sAud = t0 + prog * (t1 - t0);
        let pAud = ST.evalVectorPitch(vec, sAud);
        if (vec.type === "melodyShape" && state.pitchGrid !== "free" && !vec.exactPitch) {
          pAud = ST.snapPitchToGrid(pAud, state.pitchGrid);
        }
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(timeToX(sAud, w), pitchToY(pAud, h), 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive Selection Handles (Start, End, Bezier Control Polygon, Warble Control Stem)
    if (isSelected) {
      const yEnd = pitchToY(Number(vec.p1 ?? p0), h);
      for (const [hx, hy] of [[x0, y0], [x1, yEnd]]) {
        if (!Number.isFinite(hx) || !Number.isFinite(hy)) continue;
        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      if (vec.type === "melodyShape" && (vec.hasBezier || state.shaperMode === "pickBezier")) {
        const bx = timeToX(Number(vec.bezierT ?? (t0 + t1) * 0.5), w);
        const by = pitchToY(Number(vec.bezierP ?? (p0 + Number(vec.p1 ?? p0)) * 0.5), h);
        if (Number.isFinite(bx) && Number.isFinite(by)) {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = "rgba(232, 121, 249, 0.65)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(bx, by);
          ctx.lineTo(x1, yEnd);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#e879f9";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#f5d0fe";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.fillText("⌒ Bezier", bx + 8, by - 6);
          ctx.restore();
        }
      }

      if (vec.type === "melodyShape" && ((vec.hasWarble && vec.warbleDepth > 0) || state.shaperMode === "pickWarble")) {
        const wh = ST.getWarbleHandlePos(vec);
        const wx = timeToX(wh.t, w);
        const wy = pitchToY(wh.p, h);
        const wBaseY = pitchToY(wh.baseP, h);
        if (Number.isFinite(wx) && Number.isFinite(wy) && Number.isFinite(wBaseY)) {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.strokeStyle = "rgba(167, 139, 250, 0.75)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(wx, wBaseY);
          ctx.lineTo(wx, wy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#a78bfa";
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(wx, wy, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          const cents = Math.round(Number(vec.warbleDepth ?? 0) * 1200);
          ctx.fillStyle = "#ddd6fe";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.fillText(`〰 ±${cents}¢ @ ${Number(vec.warbleRate ?? 5.6).toFixed(1)}Hz`, wx + 8, wy + 4);
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }

  function drawScoreCanvas() {
    const { scoreCanvas } = getCanvases();
    if (!scoreCanvas) return;

    const state = ST.state;
    const { w, h, dpr } = resizeCanvas(scoreCanvas);
    const ctx = scoreCanvas.getContext("2d");
    ctx.save();
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#070b17";
    ctx.fillRect(0, 0, w, h);

    const plotW = Math.max(10, w - RULER_LEFT_W);
    const plotH = Math.max(10, h - RULER_TOP_H);
    const pitchLines = buildVisiblePitchGridLines();

    ctx.save();
    ctx.beginPath();
    ctx.rect(RULER_LEFT_W, RULER_TOP_H, plotW, plotH);
    ctx.clip();

    // Horizontal Microtonal Pitch Grid
    for (const ln of pitchLines) {
      const y = pitchToY(ln.p, h);
      ctx.strokeStyle = ln.stroke;
      ctx.lineWidth = ln.isPeriod ? 1.3 : 1;
      ctx.beginPath();
      ctx.moveTo(RULER_LEFT_W, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Vertical Time Ticks (adaptive stride up to 750s+ symphonies so tick count stays <= ~80)
    const tSpan = Math.max(0.2, state.view.tEnd - state.view.tStart);
    const tStep = tSpan > 400 ? 30.0
      : tSpan > 200 ? 15.0
      : tSpan > 90 ? 10.0
      : tSpan > 45 ? 5.0
      : tSpan > 24 ? 2.0
      : tSpan > 11 ? 1.0
      : tSpan > 5 ? 0.5
      : 0.25;
    const firstTick = Math.floor(state.view.tStart / tStep) * tStep;
    for (let t = firstTick; t <= state.view.tEnd + 0.001; t += tStep) {
      if (t < state.view.tStart) continue;
      const x = timeToX(t, w);
      const isWhole = Math.abs(t - Math.round(t)) < 1e-4;
      ctx.strokeStyle = isWhole ? "rgba(148, 163, 184, 0.20)" : "rgba(71, 85, 105, 0.14)";
      ctx.lineWidth = isWhole ? 1.1 : 1;
      ctx.beginPath();
      ctx.moveTo(x, RULER_TOP_H);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Vector & Melody Shape Layer (with fast numeric viewport culling & zoomed-out LOD batching)
    const nowMs = performance.now();
    const hasAnySelection = state.selectedId != null || (Array.isArray(state.selectedIds) && state.selectedIds.length > 0);
    const selectedVecs = (hasAnySelection && typeof ST.getSelectedVectors === "function")
      ? ST.getSelectedVectors()
      : [];
    const selectedSet = new Set(selectedVecs.map(v => v.id));

    const viewTStart = state.view.tStart;
    const viewTEnd = state.view.tEnd;
    const viewPMin = state.view.pMin;
    const viewPMax = state.view.pMax;
    const pxPerSec = plotW / tSpan;
    const tMargin = 28 / Math.max(0.5, pxPerSec);
    const totalVecCount = state.vectors.length;
    const fastDenseMode = totalVecCount > 1200 || pxPerSec < 22;
    const useLodBatch = totalVecCount > 1500 && pxPerSec < 18;

    let lodCols = 0;
    let lodRows = 0;
    const lodBuckets = useLodBatch ? [[], [], [], []] : null;
    if (useLodBatch) {
      lodCols = Math.max(8, Math.ceil(w / 2) + 2);
      lodRows = Math.max(8, Math.ceil(h / 2) + 2);
      const needed = lodCols * lodRows * 4;
      if (lodGridBuf.length < needed) {
        lodGridBuf = new Uint8Array(needed);
      } else {
        lodGridBuf.subarray(0, needed).fill(0);
      }
    }

    for (let i = 0; i < totalVecCount; i++) {
      const vec = state.vectors[i];
      const t0 = Number(vec.t0 ?? 0);
      if (t0 > viewTEnd + tMargin) continue;

      const isPt = vec.type === "point" || (vec.type === "melodyShape" && vec.isPoint);
      const isDelta = vec.type === "delta";
      const endT = isDelta
        ? t0
        : isPt
        ? (t0 + Math.max(0.16, Number(vec.noteDur ?? (vec.t1 > t0 ? vec.t1 - t0 : 0.30))))
        : Math.max(t0 + 0.04, Number(vec.t1 ?? t0 + 0.5));
      if (endT < viewTStart - tMargin) continue;

      const isSel = selectedSet.has(vec.id);
      const p0 = Number(vec.p0 ?? 4.0);
      const p1 = Number(vec.p1 ?? p0);

      if (!isSel && !isDelta && !vec.hasBezier && !vec.hasWarble && !(Number(vec.modDepth) > 0)) {
        if (Math.max(p0, p1) < viewPMin - 0.35 || Math.min(p0, p1) > viewPMax + 0.35) continue;
      }

      // Sub-pixel LOD batching when zoomed out across massive orchestral scores
      if (useLodBatch && !isSel && !isDelta && (!state.auditionAnim || state.auditionAnim.vecId !== vec.id)) {
        const spanPx = (endT - t0) * pxPerSec;
        if (spanPx < 4.2 && Math.abs(p1 - p0) < 0.05) {
          const x0 = timeToX(t0, w);
          const y0 = pitchToY(p0, h);
          if (x0 >= RULER_LEFT_W - 4 && x0 <= w + 4 && y0 >= RULER_TOP_H - 4 && y0 <= h + 4) {
            const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
            const gx = Math.max(0, Math.min(lodCols - 1, (x0 * 0.5) | 0));
            const gy = Math.max(0, Math.min(lodRows - 1, (y0 * 0.5) | 0));
            const cellIdx = (gy * lodCols + gx) * 4 + vIdx;
            if (!lodGridBuf[cellIdx]) {
              lodGridBuf[cellIdx] = 1;
              lodBuckets[vIdx].push(x0, y0, Math.max(2.4, spanPx));
            }
          }
          continue;
        }
      }

      drawSingleVector(ctx, vec, w, h, isSel, nowMs, fastDenseMode);
    }

    // Flush batched LOD micro-notes in 4 single GPU fill calls (1 per voice stream)
    if (useLodBatch) {
      for (let vIdx = 0; vIdx < 4; vIdx++) {
        const arr = lodBuckets[vIdx];
        if (!arr.length) continue;
        ctx.save();
        ctx.globalAlpha = ST.isVoiceAudible(vIdx) ? 0.90 : 0.24;
        ctx.fillStyle = ST.VOICE_META[vIdx].color;
        ctx.beginPath();
        for (let k = 0; k < arr.length; k += 3) {
          ctx.rect(arr[k], arr[k + 1] - 1.5, arr[k + 2], 3.0);
        }
        ctx.fill();
        ctx.restore();
      }
    }

    // Glowing Bounding Frame around Multi-Note Selected Chord / Pattern Group
    if (selectedVecs.length > 1) {
      let gx0 = Infinity, gx1 = -Infinity, gy0 = Infinity, gy1 = -Infinity;
      for (const v of selectedVecs) {
        const vt0 = Number(v.t0 ?? 0);
        const vDur = (v.isPoint || v.type === "point" || v.type === "delta")
          ? Number(v.noteDur ?? 0.3)
          : Math.max(0.06, Number(v.t1 ?? vt0 + 0.3) - vt0);
        const xA = timeToX(vt0, w);
        const xB = timeToX(vt0 + vDur, w);
        const yA = pitchToY(Number(v.p0 ?? 4), h);
        const yB = pitchToY(Number(v.p1 ?? v.p0 ?? 4), h);
        gx0 = Math.min(gx0, xA, xB);
        gx1 = Math.max(gx1, xA, xB);
        gy0 = Math.min(gy0, yA, yB);
        gy1 = Math.max(gy1, yA, yB);
      }
      if (Number.isFinite(gx0) && gx1 >= RULER_LEFT_W && gx0 <= w) {
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = "rgba(52, 211, 153, 0.75)";
        ctx.fillStyle = "rgba(16, 185, 129, 0.06)";
        ctx.lineWidth = 1.6;
        const pad = 9;
        ctx.fillRect(gx0 - pad, gy0 - pad, (gx1 - gx0) + pad * 2, (gy1 - gy0) + pad * 2);
        ctx.strokeRect(gx0 - pad, gy0 - pad, (gx1 - gx0) + pad * 2, (gy1 - gy0) + pad * 2);
        ctx.restore();
      }
    }

    // Marquee Box-Select Rectangle
    if (state.marqueeRect) {
      const mr = state.marqueeRect;
      const rx = Math.min(mr.x0, mr.x1);
      const ry = Math.min(mr.y0, mr.y1);
      const rw = Math.abs(mr.x1 - mr.x0);
      const rh = Math.abs(mr.y1 - mr.y0);
      ctx.save();
      ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
      ctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    // Live Interactive Preview Line for Melody Shaper Sustain / Angle Sub-modes
    const sel = ST.getSelectedVector();
    if (sel && sel.type === "melodyShape" && (state.shaperMode === "stretchHoriz" || state.shaperMode === "stretchAngle") && state.hoverScorePos) {
      const tT = Math.max(sel.t0 + 0.08, state.hoverScorePos.t);
      const pT = state.shaperMode === "stretchHoriz"
        ? sel.p0
        : ST.snapPitchToGrid(state.hoverScorePos.p, state.pitchGrid);
      const x0 = timeToX(sel.t0, w);
      const y0 = pitchToY(sel.p0, h);
      const x1 = timeToX(tT, w);
      const y1 = pitchToY(pT, h);

      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(x1, y1, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.fillText(
        `${ST.formatPitchLabel(pT, state.pitchGrid)} (Δt=${(tT - sel.t0).toFixed(2)}s)`,
        Math.min(w - 150, x1 + 8),
        Math.max(RULER_TOP_H + 14, y1 - 8)
      );
      ctx.restore();
    }

    // Poly-Tempo Voice Playheads (λ)
    if (state.isPlaying || state.currentConductorScoreSec > 0.001) {
      for (let vIdx = 0; vIdx < 4; vIdx++) {
        if (!ST.isVoiceAudible(vIdx)) continue;
        const lam = Number(state.voices[vIdx].lambda ?? 1.0);
        const vx = timeToX(state.currentConductorScoreSec * lam, w);
        if (vx >= RULER_LEFT_W && vx <= w) {
          ctx.save();
          ctx.strokeStyle = ST.VOICE_META[vIdx].color;
          ctx.lineWidth = Math.abs(lam - 1.0) < 1e-3 ? 1.8 : 1.5;
          if (Math.abs(lam - 1.0) > 1e-3) ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(vx, RULER_TOP_H);
          ctx.lineTo(vx, h);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();

    // Top Time Ruler & Left Microtonal Pitch Ruler
    ctx.fillStyle = "#0b1121";
    ctx.fillRect(RULER_LEFT_W, 0, plotW, RULER_TOP_H);
    ctx.fillRect(0, 0, RULER_LEFT_W, h);
    ctx.strokeStyle = "#1e293b";
    ctx.beginPath();
    ctx.moveTo(RULER_LEFT_W, RULER_TOP_H);
    ctx.lineTo(w, RULER_TOP_H);
    ctx.moveTo(RULER_LEFT_W, 0);
    ctx.lineTo(RULER_LEFT_W, h);
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "500 10px 'JetBrains Mono', monospace";
    const lblStep = tStep < 0.5 ? 0.5 : tStep;
    let lastTimeLblX = -999;
    for (let t = Math.floor(state.view.tStart / lblStep) * lblStep; t <= state.view.tEnd + 0.001; t += lblStep) {
      if (t >= state.view.tStart) {
        const tx = timeToX(t, w);
        if (tx - lastTimeLblX >= 36) {
          ctx.fillText(`${t.toFixed(t % 1 === 0 ? 0 : 1)}s`, tx + 3, 14);
          lastTimeLblX = tx;
        }
      }
    }

    // Conductor Playhead Triangle on Top Ruler
    const cx = timeToX(state.currentConductorScoreSec, w);
    if (cx >= RULER_LEFT_W && cx <= w) {
      ctx.fillStyle = "#22d3ee";
      ctx.beginPath();
      ctx.moveTo(cx - 5, 2);
      ctx.lineTo(cx + 5, 2);
      ctx.lineTo(cx, 11);
      ctx.closePath();
      ctx.fill();
    }

    let lastLabelY = -999;
    for (const ln of pitchLines) {
      if (!ln.label) continue;
      const y = pitchToY(ln.p, h);
      if (y < RULER_TOP_H + 9 || y > h - 5 || Math.abs(y - lastLabelY) < 12) continue;
      lastLabelY = y;
      ctx.fillStyle = ln.isPeriod ? "#e879f9" : "#94a3b8";
      ctx.fillText(ln.label, 5, y + 3);
    }

    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, RULER_LEFT_W - 1, RULER_TOP_H - 1);
    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 9px 'JetBrains Mono', monospace";
    ctx.fillText("p ∈ ℝ", 11, 14);
    ctx.restore();
  }

  // ==========================================================================
  // 5. OFFSCREEN-CACHED HORIZONTAL TIME MINIMAP, PITCH SCROLLBAR, RUBATO & FFT
  // ==========================================================================
  function ensureMinimapBackdrop(w, h, dpr) {
    const state = ST.state;
    const vecs = state.vectors;
    const len = vecs.length;
    const first = len > 0 ? vecs[0] : null;
    const last = len > 0 ? vecs[len - 1] : null;
    const sel = ST.getSelectedVector ? ST.getSelectedVector() : null;

    const pxW = Math.max(10, Math.floor(w * dpr));
    const pxH = Math.max(10, Math.floor(h * dpr));
    const selSig = sel
      ? `${sel.id}:${Number(sel.t0 ?? 0).toFixed(2)}:${Number(sel.t1 ?? 0).toFixed(2)}:${Number(sel.p0 ?? 4).toFixed(2)}`
      : "none";
    const nextKey = `${pxW}x${pxH}|${len}|${state.scoreDuration.toFixed(2)}|${first ? first.id : 0}:${last ? last.id : 0}|${selSig}`;

    if (minimapCache.canvas && minimapCache.key === nextKey) {
      return minimapCache.canvas;
    }

    // Throttle interactive drag rebuilds on massive 10,000+ note scores
    const now = performance.now();
    if (
      minimapCache.canvas &&
      minimapCache.canvas.width === pxW &&
      minimapCache.canvas.height === pxH &&
      len > 4000 &&
      now - minimapCache.lastBuildMs < 140 &&
      minimapCache.key.startsWith(`${pxW}x${pxH}|${len}|`)
    ) {
      return minimapCache.canvas;
    }

    if (!minimapCache.canvas) {
      minimapCache.canvas = document.createElement("canvas");
    }
    minimapCache.canvas.width = pxW;
    minimapCache.canvas.height = pxH;
    minimapCache.key = nextKey;
    minimapCache.lastBuildMs = now;

    const bctx = minimapCache.canvas.getContext("2d");
    bctx.save();
    bctx.scale(dpr, dpr);
    bctx.fillStyle = "#090e1c";
    bctx.fillRect(0, 0, w, h);

    if (len > 0) {
      const maxT = Math.max(4, state.scoreDuration);
      const cols = Math.max(8, Math.ceil(w) + 2);
      const rows = Math.max(4, Math.ceil(h) + 2);
      const seen = new Uint8Array(cols * rows * 4);
      const voiceSegs = [[], [], [], []];

      for (let i = 0; i < len; i++) {
        const vec = vecs[i];
        const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
        const t0 = Number(vec.t0 ?? 0);
        const dur = (vec.isPoint || vec.type === "point" || vec.type === "delta")
          ? 0.28
          : Math.max(0.15, Number(vec.t1 ?? t0 + 0.25) - t0);
        const x0 = (t0 / maxT) * w;
        const x1 = Math.max(x0 + 1.8, ((t0 + dur) / maxT) * w);
        const y = Math.max(2, Math.min(h - 2, (1 - (Number(vec.p0 ?? 4) - 1.0) / 6.5) * h));
        if (!Number.isFinite(x0) || !Number.isFinite(y)) continue;

        if (x1 - x0 < 2.5) {
          const gx = Math.max(0, Math.min(cols - 1, x0 | 0));
          const gy = Math.max(0, Math.min(rows - 1, y | 0));
          const idx = (gy * cols + gx) * 4 + vIdx;
          if (seen[idx]) continue;
          seen[idx] = 1;
        }
        voiceSegs[vIdx].push(x0, y, x1);
      }

      // 4 single batched GPU stroke calls total (even for 45,000 vectors!)
      bctx.lineWidth = 1.8;
      for (let vIdx = 0; vIdx < 4; vIdx++) {
        const segs = voiceSegs[vIdx];
        if (!segs.length) continue;
        bctx.strokeStyle = ST.VOICE_META[vIdx].color;
        bctx.beginPath();
        for (let k = 0; k < segs.length; k += 3) {
          bctx.moveTo(segs[k], segs[k + 1]);
          bctx.lineTo(segs[k + 2], segs[k + 1]);
        }
        bctx.stroke();
      }
    }

    bctx.restore();
    return minimapCache.canvas;
  }

  function drawMinimapAndPitchScroll() {
    const { minimapCanvas, pitchScrollCanvas } = getCanvases();
    const state = ST.state;

    if (minimapCanvas) {
      const { w, h, dpr } = resizeCanvas(minimapCanvas);
      const backdrop = ensureMinimapBackdrop(w, h, dpr);
      const ctx = minimapCanvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.drawImage(backdrop, 0, 0, w, h);

      const maxT = Math.max(4, state.scoreDuration);
      const vx0 = Math.max(0, (state.view.tStart / maxT) * w);
      const vx1 = Math.min(w, (state.view.tEnd / maxT) * w);
      ctx.fillStyle = "rgba(34,211,238,0.16)";
      ctx.fillRect(vx0, 0, Math.max(10, vx1 - vx0), h);
      ctx.strokeStyle = "rgba(34,211,238,0.75)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(vx0, 0.5, Math.max(10, vx1 - vx0), h - 1);

      const px = (state.currentConductorScoreSec / maxT) * w;
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
      ctx.stroke();
      ctx.restore();
    }

    if (pitchScrollCanvas) {
      const ps = resizeCanvas(pitchScrollCanvas);
      const pctx = pitchScrollCanvas.getContext("2d");
      pctx.save();
      pctx.scale(ps.dpr, ps.dpr);
      pctx.fillStyle = "#090e1c";
      pctx.fillRect(0, 0, ps.w, ps.h);

      const topFrac = 1 - (state.view.pMax - 1.0) / 6.5;
      const botFrac = 1 - (state.view.pMin - 1.0) / 6.5;
      const ty = Math.max(0, topFrac * ps.h);
      const th = Math.max(14, (botFrac - topFrac) * ps.h);

      pctx.fillStyle = "rgba(232,121,249,0.35)";
      pctx.fillRect(1, ty, ps.w - 2, th);
      pctx.strokeStyle = "#e879f9";
      pctx.strokeRect(1, ty, ps.w - 2, th);
      pctx.restore();
    }
  }

  function drawTempoAndFft() {
    const { tempoCanvas, fftCanvas } = getCanvases();
    const state = ST.state;

    if (tempoCanvas) {
      const { w, h, dpr } = resizeCanvas(tempoCanvas);
      const ctx = tempoCanvas.getContext("2d");
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#060a15";
      ctx.fillRect(0, 0, w, h);

      const plotW = Math.max(10, w - RULER_LEFT_W);
      const multToY = m => Math.max(4, Math.min(h - 4, (1 - (m - 0.4) / 1.8) * (h - 10) + 5));

      ctx.fillStyle = "#0b1121";
      ctx.fillRect(0, 0, RULER_LEFT_W, h);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.fillText(`${ST.evalTempoMultiplier(state.currentConductorScoreSec).toFixed(2)}×`, 10, h * 0.55);

      const y1 = multToY(1.0);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(RULER_LEFT_W, y1);
      ctx.lineTo(w, y1);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.save();
      ctx.beginPath();
      ctx.rect(RULER_LEFT_W, 0, plotW, h);
      ctx.clip();

      ctx.fillStyle = "rgba(251, 191, 36, 0.13)";
      ctx.beginPath();
      const samples = 100;
      for (let i = 0; i <= samples; i++) {
        const t = state.view.tStart + (i / samples) * (state.view.tEnd - state.view.tStart);
        const x = timeToX(t, w);
        const y = multToY(ST.evalTempoMultiplier(t));
        if (i === 0) {
          ctx.moveTo(x, h);
          ctx.lineTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const t = state.view.tStart + (i / samples) * (state.view.tEnd - state.view.tStart);
        const x = timeToX(t, w);
        const y = multToY(ST.evalTempoMultiplier(t));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      for (const pt of state.tempoPoints) {
        const px = timeToX(pt.t, w);
        const py = multToY(pt.mult);
        if (px < RULER_LEFT_W - 8 || px > w + 8) continue;
        ctx.fillStyle = "#fbbf24";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const cx = timeToX(state.currentConductorScoreSec, w);
      if (cx >= RULER_LEFT_W && cx <= w) {
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    if (fftCanvas) {
      const f = resizeCanvas(fftCanvas);
      const fctx = fftCanvas.getContext("2d");
      fctx.save();
      fctx.scale(f.dpr, f.dpr);
      fctx.fillStyle = "#090f1f";
      fctx.fillRect(0, 0, f.w, f.h);

      if (ST.liveAudio && ST.liveAudio.analyser) {
        ST.liveAudio.analyser.getByteFrequencyData(fftData);
        const bars = 24;
        const barW = f.w / bars;
        for (let i = 0; i < bars; i++) {
          const bh = Math.max(1, (fftData[i * 2] / 255) * (f.h - 2));
          fctx.fillStyle = i < 12 ? "#22d3ee" : "#e879f9";
          fctx.fillRect(i * barW + 0.5, f.h - bh, Math.max(1, barW - 1), bh);
        }
      }
      fctx.restore();
    }
  }

  function renderFrame() {
    drawScoreCanvas();
    drawMinimapAndPitchScroll();
    drawTempoAndFft();
  }

  // ==========================================================================
  // 6. XENHARMONIC TUNING & RTT TEMPERAMENT LAB MATRIX RENDERER
  // ==========================================================================
  function renderXenMatrixUI() {
    const rtt = ST.computeRttTelemetry(ST.state.pitchGrid);
    const sys = rtt.sys;

    const teleName = document.getElementById("teleGridName");
    const periodBadge = document.getElementById("xenPeriodBadge");
    const sysDesc = document.getElementById("xenSystemDesc");
    const valSec = document.getElementById("xenValSection");

    if (teleName) teleName.textContent = sys.name;
    if (periodBadge) periodBadge.textContent = sys.periodLabel;
    if (sysDesc) sysDesc.textContent = sys.desc;
    if (!valSec) return;

    if (!rtt.hasVal) {
      valSec.classList.add("hidden");
      return;
    }
    valSec.classList.remove("hidden");

    const patentEl = document.getElementById("xenPatentVal");
    if (patentEl) patentEl.textContent = `⟨${rtt.val.join(", ")}]`;

    const errorsEl = document.getElementById("xenPrimeErrors");
    if (errorsEl) {
      errorsEl.innerHTML = rtt.primeErrors.map(b => {
        const absE = Math.abs(b.err);
        const col = absE <= 2.5
          ? "text-emerald-300 border-emerald-700/50 bg-emerald-950/60"
          : absE <= 12
          ? "text-cyan-300 border-slate-700 bg-slate-900"
          : "text-rose-300 border-rose-800/50 bg-rose-950/50";
        return `<div class="px-1.5 py-0.5 rounded border ${col} flex justify-between"><span>${b.label}</span><span>${b.err >= 0 ? "+" : ""}${b.err.toFixed(1)}¢</span></div>`;
      }).join("");
    }

    const commasEl = document.getElementById("xenCommaBadges");
    if (commasEl) {
      commasEl.innerHTML = rtt.commaResults.map(c => {
        const cls = c.dot === 0
          ? "bg-emerald-950/80 border-emerald-500/50 text-emerald-300"
          : "bg-slate-900 border-slate-700 text-amber-300";
        const status = c.dot === 0 ? "0 (Loop)" : (c.dot > 0 ? `+${c.dot}` : String(c.dot));
        return `<span class="px-1.5 py-0.5 rounded border ${cls}" title="${c.ratio}">${c.name}: ${status}</span>`;
      }).join("");
    }
  }

  // ==========================================================================
  // 7. EXPORT PUBLIC RENDERING API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    RULER_LEFT_W,
    RULER_TOP_H,
    getCanvases,
    resizeCanvas,
    timeToX,
    xToTime,
    pitchToY,
    yToPitch,
    invalidateMinimapCache,
    fitScoreToView,
    zoomTime,
    zoomPitch,
    buildVisiblePitchGridLines,
    drawSingleVector,
    drawScoreCanvas,
    drawMinimapAndPitchScroll,
    drawTempoAndFft,
    renderFrame,
    renderXenMatrixUI
  });

  ST.loadedModules["canvas-renderer.js"] = true;
})();
