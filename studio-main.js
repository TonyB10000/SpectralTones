/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 7: MASTER COORDINATOR & TRANSPORT LOOP
 * File: studio-main.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Binds top-bar transport controls (Play/Pause, Stop, Loop, Auto-Follow,
 *      Fit-to-View), Preset Selector, File Import/Export, WAV Render, and
 *      window drag-and-drop score loading.
 *   2. Initializes the interactive composing tools, loads the default showcase
 *      composition ("Rhapsody Slide & Yamaha C5 Piano"), and runs a resilient,
 *      anti-starvation 60 fps master animation & conductor synchronization loop.
 * ============================================================================
 */
(function initStudioMainModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  let lastSchedulePumpMs = 0;
  let lastTimeReadoutText = "";
  let yieldNextRenderFrame = false;

  // ==========================================================================
  // 1. TOP HEADER TRANSPORT, PRESET & FILE I/O BINDINGS
  // ==========================================================================
  function bindTransportAndIoEvents() {
    const state = ST.state;

    const btnPlay = document.getElementById("btnPlay");
    if (btnPlay) {
      btnPlay.onclick = () => {
        if (state.isPlaying) {
          try {
            ST.pausePlayback();
          } finally {
            state.isPlaying = false;
            if (typeof ST.updatePlayButtons === "function") ST.updatePlayButtons();
          }
        } else {
          const resumeSec = Number.isFinite(state.currentConductorScoreSec)
            ? state.currentConductorScoreSec
            : 0;
          ST.startPlayback(resumeSec);
        }
      };
    }

    const btnStop = document.getElementById("btnStop");
    if (btnStop) {
      btnStop.onclick = () => {
        try {
          ST.stopPlayback(true);
        } finally {
          state.isPlaying = false;
          state.currentConductorScoreSec = 0;
          if (typeof ST.updatePlayButtons === "function") ST.updatePlayButtons();
        }
      };
    }

    const btnLoop = document.getElementById("btnLoop");
    if (btnLoop) {
      btnLoop.onclick = e => {
        state.loopEnabled = !state.loopEnabled;
        e.currentTarget.textContent = state.loopEnabled ? "🔁 Loop: On" : "🔁 Loop: Off";
        e.currentTarget.classList.toggle("text-cyan-300", state.loopEnabled);
      };
    }

    const btnFollow = document.getElementById("btnFollow");
    if (btnFollow) {
      btnFollow.onclick = e => {
        state.autoFollow = !state.autoFollow;
        e.currentTarget.className = state.autoFollow
          ? "px-2.5 py-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 font-medium text-xs transition"
          : "px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 font-medium text-xs transition";
      };
    }

    const btnFit = document.getElementById("btnFit");
    if (btnFit) {
      btnFit.onclick = () => ST.fitScoreToView();
    }

    const selectPreset = document.getElementById("selectPreset");
    if (selectPreset) {
      selectPreset.onchange = e => ST.loadPreset(e.target.value);
    }

    const btnRenderWav = document.getElementById("btnRenderWav");
    if (btnRenderWav) {
      btnRenderWav.onclick = () => ST.renderWavDownload();
    }

    const btnExport = document.getElementById("btnExport");
    if (btnExport) {
      btnExport.onclick = () => ST.exportScoreJson();
    }

    const btnExportXml = document.getElementById("btnExportXml");
    if (btnExportXml) {
      btnExportXml.onclick = () => ST.exportScoreMusicXml();
    }

    const fileInput = document.getElementById("fileImportInput");
    const btnImport = document.getElementById("btnImport");
    if (btnImport && fileInput) {
      btnImport.onclick = () => fileInput.click();
      fileInput.onchange = e => {
        if (e.target.files && e.target.files[0]) {
          ST.handleImportedFile(e.target.files[0]);
        }
        e.target.value = "";
      };
    }

    // Convenient Drag-and-Drop Score Import (.json, .musicxml, .xml, .mxl)
    window.addEventListener("dragover", e => {
      e.preventDefault();
    });
    window.addEventListener("drop", e => {
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        e.preventDefault();
        ST.handleImportedFile(e.dataTransfer.files[0]);
      }
    });
  }

  // ==========================================================================
  // 2. RESILIENT 60 FPS MASTER CONDUCTOR & VISUAL RENDERING LOOP
  // ==========================================================================
  function studioLoop() {
    const state = ST.state;
    const nowMs = performance.now();

    try {
      // A. Conductor Clock & Lookahead Audio Pump (isolated from rendering errors)
      if (state.isPlaying && ST.liveAudio && ST.liveAudio.ctx) {
        if (nowMs - lastSchedulePumpMs >= 75) {
          lastSchedulePumpMs = nowMs;
          ST.pumpPlaybackSchedule();
        }

        const rawElapsed = ST.liveAudio.ctx.currentTime - state.playStartAudioTime;
        const elapsedReal = Math.max(0, Number.isFinite(rawElapsed) ? rawElapsed : 0) +
          (Number.isFinite(state.playOffsetRealSec) ? state.playOffsetRealSec : 0);
        const activeTimeMap = ST.getActiveTimeMap();
        const mappedScore = activeTimeMap ? activeTimeMap.realToScore(elapsedReal) : elapsedReal;
        const curScore = Number.isFinite(mappedScore)
          ? Math.max(0, mappedScore)
          : state.currentConductorScoreSec;
        state.currentConductorScoreSec = curScore;

        if (state.autoFollow) {
          const sp = Math.max(2.0, state.view.tEnd - state.view.tStart);
          if (curScore > state.view.tStart + sp * 0.82 || curScore < state.view.tStart) {
            state.view.tStart = Math.max(0, curScore - sp * 0.15);
            state.view.tEnd = state.view.tStart + sp;
            if (typeof ST.updateFloatingHudPosition === "function") {
              ST.updateFloatingHudPosition();
            }
          }
        }

        if (curScore >= state.scoreDuration) {
          if (state.loopEnabled) {
            ST.startPlayback(0);
          } else {
            ST.stopPlayback(false);
            state.currentConductorScoreSec = state.scoreDuration;
          }
        }
      }

      if (state.auditionAnim && nowMs - state.auditionAnim.startRealMs > state.auditionAnim.durMs) {
        state.auditionAnim = null;
      }

      // Update header time readout only when the formatted text actually changes
      const timeEl = document.getElementById("timeReadout");
      if (timeEl) {
        const safeCur = Number.isFinite(state.currentConductorScoreSec) ? state.currentConductorScoreSec : 0;
        const safeDur = Number.isFinite(state.scoreDuration) ? state.scoreDuration : 20;
        const nextText = `${safeCur.toFixed(2).padStart(5, "0")}s / ${safeDur.toFixed(1)}s`;
        if (nextText !== lastTimeReadoutText) {
          lastTimeReadoutText = nextText;
          timeEl.textContent = nextText;
        }
      }
    } catch (clockErr) {
      console.error("Conductor clock update error:", clockErr);
    }

    // B. Frame-Budget-Guarded Canvas Redraw (prevents main-thread UI click starvation)
    if (yieldNextRenderFrame) {
      yieldNextRenderFrame = false;
    } else {
      const renderStartMs = performance.now();
      try {
        ST.renderFrame();
      } catch (renderErr) {
        console.error("Canvas frame render error:", renderErr);
      }
      if (performance.now() - renderStartMs > 36) {
        yieldNextRenderFrame = true;
      }
    }

    requestAnimationFrame(studioLoop);
  }

  // ==========================================================================
  // 3. STUDIO BOOTSTRAPPER
  // ==========================================================================
  function bootStudio() {
    if (ST._studioBooted) return;
    const required = [
      "state-and-tunings.js",
      "instruments-dsp.js",
      "presets.js",
      "canvas-renderer.js",
      "composing-tools.js",
      "io-formats.js",
      "harmony-composer.js"
    ];
    if (!required.every(mod => Boolean(ST.loadedModules[mod]))) return;

    ST._studioBooted = true;
    ST.bindComposingToolsEvents();
    if (typeof ST.initHarmonyComposerUI === "function") ST.initHarmonyComposerUI();
    bindTransportAndIoEvents();
    ST.setActiveTool("melodyShape");
    ST.loadPreset("rhapsodyPiano");
    requestAnimationFrame(studioLoop);
  }

  Object.assign(ST, {
    bindTransportAndIoEvents,
    studioLoop,
    bootStudio
  });

  ST.loadedModules["studio-main.js"] = true;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootStudio);
  } else {
    bootStudio();
  }
})();
