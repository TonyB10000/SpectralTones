/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 2: FULL ORCHESTRA WEB AUDIO DSP & SCHEDULER
 * File: instruments-dsp.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Manages cached PeriodicWaves, white-noise buffers, brass cuivré
 *      waveshaping curves, and stereo concert-hall impulse responses.
 *   2. Streams & caches 355+ real acoustic multi-samples across 6 HD banks:
 *        • Yamaha C5 Grand Piano HD (13 anchors)
 *        • Symphonic Brass & Cathedral Pipe Organ HD (58 anchors)
 *        • Woodwinds & Saxophones HD (88 anchors)
 *        • Symphonic Strings & Pizzicato HD (87 anchors)
 *        • Concert Harp, Pitched Timpani & Mallets HD (67 anchors)
 *        • Symphonic Choir, Harpsichord, Chimes & Nylon Guitar HD (56 anchors)
 *   3. Calibrates every decoded harmonic sample to concert A=440 Hz (< 2¢)
 *      via multi-window Normalized Difference (YIN/CMNDF) + 3-point parabolic
 *      interpolation, automatically correcting uncalibrated Freesound/VSCO2/
 *      Iowa player intonation drift, stretched piano octaves, and mis-sliced
 *      anchor filenames.
 *   4. Fits sustained orchestral samples with envelope-leveled, integer-period
 *      phase-locked 200 ms sustain loops and equal-loudness register voicing.
 *   5. Synthesizes Percussion, Dirac Delta punches, Timbre Mutation layers,
 *      and Balinese Ombak pengumbang/pengisep acoustic beating shimmer.
 *   6. Runs the lookahead live Web Audio transport scheduler & shape auditioner,
 *      with nimble sub-95 ms Baroque tracker/damper articulation so rapid
 *      mordents, acciaccaturas, trills, turns, and tremolos speak crisply.
 * ============================================================================
 */
(function initInstrumentsDspModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  // ==========================================================================
  // 1. CONTEXT-SCOPED DSP CACHES (WORKS FOR LIVE & OFFLINE .WAV RENDERING)
  // ==========================================================================
  const waveCache = new WeakMap();
  const noiseCache = new WeakMap();
  const impulseCache = new WeakMap();
  const rawNoiseByRate = new Map();
  const rawImpulseByRate = new Map();
  const customInstSynths = new Map();

  /**
   * Generates and caches a 2-second white-noise AudioBuffer for breath chiff,
   * reed/brass attack transients, piano hammer clicks, snare wires, and cymbals.
   */
  function getNoiseBuffer(ctx) {
    if (noiseCache.has(ctx)) return noiseCache.get(ctx);
    const sr = ctx.sampleRate;
    let raw = rawNoiseByRate.get(sr);
    if (!raw) {
      raw = new Float32Array(sr * 2);
      for (let i = 0; i < raw.length; i++) {
        raw[i] = Math.random() * 2 - 1;
      }
      rawNoiseByRate.set(sr, raw);
    }
    const buf = ctx.createBuffer(1, raw.length, sr);
    buf.copyToChannel(raw, 0);
    noiseCache.set(ctx, buf);
    return buf;
  }

  /**
   * Generates and caches a 2.2-second stereo concert-hall impulse response.
   * Reuses identical stereo impulse arrays across chunked WAV renders for exact LTI tail stitching.
   */
  function getHallImpulseBuffer(ctx) {
    if (impulseCache.has(ctx)) return impulseCache.get(ctx);
    const sr = ctx.sampleRate;
    let channels = rawImpulseByRate.get(sr);
    if (!channels) {
      const len = Math.floor(sr * 2.2);
      channels = [new Float32Array(len), new Float32Array(len)];
      for (let c = 0; c < 2; c++) {
        const data = channels[c];
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          const preRamp = t < 0.018 ? t / 0.018 : 1.0;
          data[i] = (Math.random() * 2 - 1) * Math.exp(-2.85 * t) * preRamp * 0.55;
        }
      }
      rawImpulseByRate.set(sr, channels);
    }
    const buf = ctx.createBuffer(2, channels[0].length, sr);
    buf.copyToChannel(channels[0], 0);
    buf.copyToChannel(channels[1], 1);
    impulseCache.set(ctx, buf);
    return buf;
  }

  /**
   * Asymmetric brass & cane-reed waveshaping transfer curve for dynamic
   * cuivré overtone bloom when offline modeled fallback is active.
   */
  const BRASS_DRIVE_CURVE = (() => {
    const n = 512;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      curve[i] = Math.tanh(1.75 * x + 0.22 * x * Math.abs(x)) * 0.94;
    }
    return curve;
  })();

  /**
   * Strictly 1:1 linear unity pass-through up to ±0.92, with a soft asymptotic
   * ceiling at ±0.99 only to guard hardware speakers on extreme tutti spikes.
   */
  const TRANSPARENT_CEILING_CURVE = (() => {
    const n = 4096;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / (n - 1) - 1;
      const ax = Math.abs(x);
      if (ax <= 0.92) {
        curve[i] = x;
      } else {
        const sign = x < 0 ? -1 : 1;
        curve[i] = sign * (0.92 + 0.07 * Math.tanh((ax - 0.92) / 0.07));
      }
    }
    return curve;
  })();

  /**
   * Builds and caches additive harmonic PeriodicWave tables for offline fallbacks
   * and Balinese Ombak shimmer layers.
   */
  function getPeriodicWaves(ctx) {
    if (waveCache.has(ctx)) return waveCache.get(ctx);
    const mk = amps => {
      const real = new Float32Array(amps.length);
      const imag = new Float32Array(amps.length);
      amps.forEach((v, i) => { imag[i] = v; });
      return ctx.createPeriodicWave(real, imag);
    };
    const waves = {
      100: mk([0, 1, 0.7, 0.43, 0.27, 0.17, 0.11, 0.07, 0.045, 0.028, 0.015]),
      101: mk([0, 1, 0.24, 0.07, 0.02]),
      102: mk([0, 1, 0.38, 0.16, 0.06, 0.02]),
      110: mk([0, 0.55, 0.86, 1, 0.72, 0.54, 0.4, 0.28, 0.2, 0.14, 0.09]),
      115: mk([0, 0.68, 0.95, 1, 0.68, 0.46, 0.30, 0.19, 0.11, 0.06]),
      120: mk([0, 0.46, 1, 0.92, 0.74, 0.54, 0.38, 0.25, 0.16, 0.10, 0.06]),
      130: mk([0, 0.78, 1.0, 0.86, 0.72, 0.58, 0.44, 0.34, 0.25, 0.18, 0.12]),
      150: mk([0, 1, 0.88, 0.62, 0.74, 0.32, 0.42, 0.14, 0.36, 0.08, 0.18]),
      200: mk([0, 1, 0.62, 0.40, 0.26, 0.17, 0.11, 0.07, 0.04, 0.02]),
      220: mk([0, 1.0, 0.54, 0.28, 0.14, 0.07, 0.03]),
      230: mk([0, 1.0, 0.68, 0.42, 0.22, 0.12, 0.06, 0.03]),
      254: mk([0, 1, 0.07, 0.7, 0.05, 0.41, 0.03, 0.22, 0.02, 0.11, 0.01, 0.05]),
      260: mk([0, 0.84, 1, 0.78, 0.60, 0.46, 0.35, 0.25, 0.18, 0.12, 0.08, 0.05]),
      265: mk([0, 0.92, 1, 0.82, 0.64, 0.48, 0.35, 0.24, 0.15, 0.09, 0.05]),
      300: mk([0, 1, 0.78, 0.62, 0.48, 0.36, 0.26, 0.19, 0.14, 0.1, 0.07]),
      310: mk([0, 0.72, 1, 0.94, 0.85, 0.72, 0.58, 0.45, 0.34, 0.24, 0.17, 0.11, 0.07]),
      320: mk([0, 0.86, 1, 0.88, 0.74, 0.58, 0.44, 0.32, 0.22, 0.15, 0.09, 0.05]),
      330: mk([0, 1, 0.92, 0.68, 0.45, 0.28, 0.16, 0.09, 0.04]),
      500: mk([0, 1.0, 0.76, 0.52, 0.34, 0.22, 0.14, 0.08, 0.04]),
      tanpura: mk([0, 0.85, 1, 0.78, 0.58, 0.46, 0.36, 0.25, 0.18, 0.13, 0.09])
    };
    waveCache.set(ctx, waves);
    return waves;
  }

  // ==========================================================================
  // 2A. AUTOMATIC SUB-CENT PARABOLIC FUNDAMENTAL PITCH CALIBRATOR
  // ==========================================================================
  function calibrateSampleFundamentalFreq(ch0, sr, trimStartIdx, activeEndIdx, nominalFreq, opts = {}) {
    if (opts.disableCalib || !(nominalFreq >= 24 && nominalFreq <= 4500)) {
      return nominalFreq;
    }

    const maxSemis = Number(opts.maxSemis ?? 3.4);
    const minClarity = Number(opts.minClarity ?? 0.82);

    const fMin = nominalFreq * Math.pow(2, -maxSemis / 12);
    const fMax = nominalFreq * Math.pow(2, maxSemis / 12);
    const tauMin = Math.max(3, Math.floor(sr / fMax) - 1);
    const tauMax = Math.min(Math.floor(sr * 0.055), Math.ceil(sr / fMin) + 1);
    if (tauMax <= tauMin + 2) return nominalFreq;

    const tauNom = sr / nominalFreq;
    const winLen = Math.min(3600, Math.max(960, Math.round(tauMax * 2.2)));
    const neededSpan = winLen + tauMax + 4;

    const bodyStart = Math.min(ch0.length - neededSpan, trimStartIdx + Math.floor(sr * 0.042));
    const bodyLimit = Math.min(
      ch0.length,
      Math.max(bodyStart + neededSpan, Math.min(activeEndIdx, trimStartIdx + Math.floor(sr * 0.95)))
    );
    const availSpan = bodyLimit - bodyStart;
    if (bodyStart < 0 || availSpan < neededSpan) return nominalFreq;

    const maxStart = bodyLimit - neededSpan;
    const numFrames = availSpan >= neededSpan * 2.2 ? 5 : availSpan >= neededSpan * 1.35 ? 3 : 1;
    const stride = tauNom > 320 ? 2 : 1;
    const diffNorm = new Float64Array(tauMax + 2);
    const centered = new Float32Array(neededSpan);
    const estimates = [];

    for (let fIdx = 0; fIdx < numFrames; fIdx++) {
      const frameStart = numFrames === 1
        ? bodyStart
        : Math.round(bodyStart + (fIdx / (numFrames - 1)) * (maxStart - bodyStart));

      let mean = 0;
      for (let k = 0; k < neededSpan; k++) mean += ch0[frameStart + k];
      mean /= neededSpan;

      let frameSq = 0;
      for (let k = 0; k < neededSpan; k++) {
        const v = ch0[frameStart + k] - mean;
        centered[k] = v;
        frameSq += v * v;
      }
      if (frameSq / neededSpan < 1e-5) continue;

      let bestTau = -1;
      let bestVal = Infinity;
      for (let tau = tauMin; tau <= tauMax; tau++) {
        let diff = 0;
        let norm = 0;
        for (let j = 0; j < winLen; j += stride) {
          const a = centered[j];
          const b = centered[j + tau];
          const d = a - b;
          diff += d * d;
          norm += a * a + b * b;
        }
        const val = norm > 1e-9 ? diff / norm : 1.0;
        diffNorm[tau] = val;
        if (val < bestVal) {
          bestVal = val;
          bestTau = tau;
        }
      }

      if (bestTau <= tauMin || bestTau >= tauMax) continue;
      const clarity = 1.0 - bestVal;
      if (clarity < minClarity) continue;

      const yPrev = diffNorm[bestTau - 1];
      const yCurr = diffNorm[bestTau];
      const yNext = diffNorm[bestTau + 1];
      const denom = 2.0 * (yPrev - 2.0 * yCurr + yNext);
      let delta = 0;
      if (Math.abs(denom) > 1e-12) {
        delta = Math.max(-0.5, Math.min(0.5, (yPrev - yNext) / denom));
      }
      const refinedTau = bestTau + delta;
      if (refinedTau > 2) {
        estimates.push(sr / refinedTau);
      }
    }

    if (!estimates.length) return nominalFreq;
    estimates.sort((a, b) => a - b);
    const medianFreq = estimates[Math.floor(estimates.length / 2)];

    const centsOff = 1200 * Math.log2(medianFreq / nominalFreq);
    if (!Number.isFinite(centsOff) || Math.abs(centsOff) > maxSemis * 100) {
      return nominalFreq;
    }
    return medianFreq;
  }

  function getCalibrationPolicyForInst(instId) {
    if (instId === 410 || instId === 415 || instId === 420 || instId === 910) {
      return { disableCalib: true };
    }
    if (instId === 100 || instId === 130 || instId === 150 || instId === 200 || instId === 400 || instId === 500) {
      return {
        maxSemis: instId === 200 ? 0.65 : 0.55,
        minClarity: instId === 150 ? 0.90 : 0.85
      };
    }
    return { maxSemis: 3.4, minClarity: 0.80 };
  }

  // ==========================================================================
  // 2B. SALAMANDER YAMAHA C5 GRAND PIANO STREAMER (13 STEREO ANCHORS)
  // ==========================================================================
  const salamanderPiano = {
    baseUrl: "https://tonejs.github.io/audio/salamander/",
    anchors: [
      { file: "A1.mp3",  p: 1.75 }, { file: "C2.mp3",  p: 2.0 }, { file: "Fs2.mp3", p: 2.5 },
      { file: "C3.mp3",  p: 3.0 },  { file: "Fs3.mp3", p: 3.5 }, { file: "C4.mp3",  p: 4.0 },
      { file: "Fs4.mp3", p: 4.5 },  { file: "A4.mp3",  p: 4.75 },{ file: "C5.mp3",  p: 5.0 },
      { file: "Fs5.mp3", p: 5.5 },  { file: "C6.mp3",  p: 6.0 }, { file: "Fs6.mp3", p: 6.5 },
      { file: "C7.mp3",  p: 7.0 }
    ],
    entries: [],
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = document.getElementById("pianoStatusBadge");
      if (badge) badge.textContent = "🎹 Loading C5...";

      this.loadingPromise = (async () => {
        const loaded = [];
        const calibOpts = getCalibrationPolicyForInst(100);
        await Promise.allSettled(this.anchors.map(async anc => {
          const resp = await fetch(this.baseUrl + anc.file, { mode: "cors" });
          if (!resp.ok) return;
          const ab = await ctxToUse.decodeAudioData(await resp.arrayBuffer());
          const ch = [];
          for (let c = 0; c < ab.numberOfChannels; c++) {
            ch.push(new Float32Array(ab.getChannelData(c)));
          }
          const nominalFreq = ST.pitchToFreq(anc.p);
          const sr = ab.sampleRate;
          let onsetIdx = 0;
          if (ch.length > 0) {
            let peak = 0;
            const scanLen = Math.min(ch[0].length, Math.floor(sr * 0.5));
            for (let i = 0; i < scanLen; i++) {
              const a = Math.abs(ch[0][i]);
              if (a > peak) peak = a;
            }
            const thresh = peak * 0.04;
            while (onsetIdx < scanLen && Math.abs(ch[0][onsetIdx]) < thresh) onsetIdx++;
          }
          const trueFreq = ch.length > 0
            ? calibrateSampleFundamentalFreq(
                ch[0],
                sr,
                onsetIdx,
                Math.min(ab.length, onsetIdx + Math.floor(sr * 0.75)),
                nominalFreq,
                calibOpts
              )
            : nominalFreq;
          const trueP = anc.p + Math.log2(trueFreq / nominalFreq);

          loaded.push({
            file: anc.file,
            pRoot: trueP,
            freqRoot: trueFreq,
            sampleRate: sr,
            length: ab.length,
            channels: ch
          });
        }));

        if (loaded.length) {
          loaded.sort((a, b) => a.pRoot - b.pRoot);
          this.entries = loaded;
          this.ready = true;
          if (badge) {
            badge.textContent = `🎹 Yamaha C5 (${loaded.length})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-emerald-300 mono";
          }
        } else if (badge) {
          badge.textContent = "🎹 C5 (Modeled)";
        }
      })();

      return this.loadingPromise;
    },

    async ensureLoaded(timeoutMs = 3500) {
      if (this.ready) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, targetP) {
      if (!this.ready || !this.entries.length) return null;
      let best = this.entries[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < this.entries.length; i++) {
        const d = Math.abs(targetP - this.entries[i].pRoot);
        if (d < minD) {
          minD = d;
          best = this.entries[i];
        }
      }

      let map = this.ctxBufCache.get(ctx);
      if (!map) {
        map = new Map();
        this.ctxBufCache.set(ctx, map);
      }
      const cacheKey = best.file || best.pRoot.toFixed(5);
      if (!map.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        map.set(cacheKey, buf);
      }
      return { buffer: map.get(cacheKey), freqRoot: best.freqRoot };
    }
  };

  // ==========================================================================
  // 2C. SHARED ACOUSTIC SAMPLE CONDITIONER, AUTO-TUNER & SEAMLESS LOOP FINDER
  // ==========================================================================
  const SAMPLE_SEMI_MAP = {
    C: 0, Cs: 1, Db: 1, D: 2, Ds: 3, Eb: 3, E: 4, F: 5,
    Fs: 6, Gb: 6, G: 7, Gs: 8, Ab: 8, A: 9, As: 10, Bb: 10, B: 11
  };

  function parseSampleFilePitch(filename) {
    const m = /^([A-G](?:s|b)?)(-?\d+)\./i.exec(filename.trim());
    if (!m) return 4.0;
    const rawNote = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
    const oct = parseInt(m[2], 10);
    const semi = SAMPLE_SEMI_MAP[rawNote] ?? 0;
    return oct + semi / 12;
  }

  function prepareSeamlessBrassSample(ab, nominalPRoot, nominalFreqRoot, oneShot = false, meta = {}) {
    const sr = ab.sampleRate;
    const len = ab.length;
    if (len < 1024) return null;

    const numCh = Math.min(2, ab.numberOfChannels);
    const channels = [];
    for (let c = 0; c < numCh; c++) {
      channels.push(new Float32Array(ab.getChannelData(c)));
    }
    const ch0 = channels[0];

    let maxPeak = 0;
    for (let i = 0; i < len; i++) {
      const a = Math.abs(ch0[i]);
      if (a > maxPeak) maxPeak = a;
    }
    if (maxPeak < 1e-4) return null;

    const onsetThresh = maxPeak * 0.035;
    let onsetIdx = 0;
    const maxOnsetScan = Math.min(len - 512, Math.floor(sr * 0.45));
    while (onsetIdx < maxOnsetScan && Math.abs(ch0[onsetIdx]) < onsetThresh) {
      onsetIdx++;
    }
    const trimStartIdx = Math.max(0, onsetIdx - Math.floor(sr * 0.0025));

    const rmsStart = Math.min(len - 256, trimStartIdx + Math.floor(sr * 0.03));
    const rmsEnd = Math.min(len - 64, trimStartIdx + Math.floor(sr * (oneShot ? 0.28 : 0.65)));
    let sumSq = 0;
    let cnt = 0;
    for (let i = rmsStart; i < rmsEnd; i++) {
      sumSq += ch0[i] * ch0[i];
      cnt++;
    }
    const rms = cnt > 0 ? Math.sqrt(sumSq / cnt) : maxPeak * 0.5;
    const targetRms = oneShot ? 0.24 : 0.25;
    const normGain = Math.max(0.28, Math.min(3.0, targetRms / Math.max(0.015, rms)));
    for (let c = 0; c < numCh; c++) {
      const arr = channels[c];
      for (let i = 0; i < len; i++) {
        arr[i] *= normGain;
      }
    }

    let activeEndIdx = len - Math.floor(sr * 0.05);
    const sustainFloor = targetRms * (oneShot ? 0.14 : 0.20);
    for (let i = len - 64; i > trimStartIdx + Math.floor(sr * (oneShot ? 0.18 : 0.35)); i -= 64) {
      let blk = 0;
      for (let k = 0; k < 64 && i - k >= 0; k++) blk += Math.abs(ch0[i - k]);
      if (blk / 64 >= sustainFloor) {
        activeEndIdx = i;
        break;
      }
    }

    const calibOpts = getCalibrationPolicyForInst(meta.instId || 0);
    const freqRoot = calibrateSampleFundamentalFreq(
      ch0,
      sr,
      trimStartIdx,
      activeEndIdx,
      nominalFreqRoot,
      calibOpts
    );
    const pRoot = nominalPRoot + Math.log2(freqRoot / nominalFreqRoot);
    const sampleFileKey = meta.file || nominalPRoot.toFixed(5);

    if (oneShot) {
      return {
        file: sampleFileKey,
        pRoot,
        freqRoot,
        sampleRate: sr,
        length: len,
        channels,
        trimStartSec: trimStartIdx / sr,
        hasLoop: false,
        loopStartSec: 0,
        loopEndSec: len / sr
      };
    }

    const activeSpan = activeEndIdx - trimStartIdx;
    let hasLoop = false;
    let loopStartIdx = trimStartIdx + Math.floor(activeSpan * 0.30);
    let loopEndIdx = trimStartIdx + Math.floor(activeSpan * 0.86);

    if (activeSpan > Math.floor(sr * 0.42)) {
      const envWin = Math.max(256, Math.floor(sr * 0.045));
      const refCenter = Math.min(len - envWin, loopStartIdx);
      let refSq = 0;
      let refN = 0;
      for (let i = Math.max(trimStartIdx, refCenter - envWin); i < Math.min(len, refCenter + envWin); i++) {
        refSq += ch0[i] * ch0[i];
        refN++;
      }
      const refRms = refN > 0 ? Math.sqrt(refSq / refN) : targetRms;

      const bodyStart = Math.max(trimStartIdx + Math.floor(sr * 0.08), loopStartIdx - Math.floor(sr * 0.08));
      const bodyEnd = Math.min(len - 32, loopEndIdx + Math.floor(sr * 0.05));
      if (bodyEnd > bodyStart + envWin && refRms > 0.02) {
        const step = Math.floor(envWin * 0.5);
        const numKnots = Math.max(2, Math.ceil((bodyEnd - bodyStart) / step) + 1);
        const knotGains = new Float32Array(numKnots);
        for (let k = 0; k < numKnots; k++) {
          const center = Math.min(bodyEnd, bodyStart + k * step);
          const w0 = Math.max(trimStartIdx, center - step);
          const w1 = Math.min(len, center + step);
          let sq = 0;
          for (let j = w0; j < w1; j++) sq += ch0[j] * ch0[j];
          const localRms = Math.sqrt(sq / Math.max(1, w1 - w0));
          const rawComp = localRms > 0.008 ? Math.min(2.35, Math.max(0.75, refRms / localRms)) : 1.0;
          const fadeIn = Math.min(1.0, k / 2);
          knotGains[k] = 1.0 + fadeIn * (rawComp - 1.0);
        }
        for (let c = 0; c < numCh; c++) {
          const arr = channels[c];
          for (let i = bodyStart; i < bodyEnd; i++) {
            const pos = (i - bodyStart) / step;
            const k0 = Math.min(numKnots - 2, Math.floor(pos));
            const frac = pos - k0;
            const g = knotGains[k0] + frac * (knotGains[k0 + 1] - knotGains[k0]);
            arr[i] = Math.max(-0.96, Math.min(0.96, arr[i] * g));
          }
        }
      }

      const periodFloat = sr / Math.max(28, freqRoot);
      const periodSamples = Math.max(16, Math.min(2400, Math.round(periodFloat)));
      const searchSpan = Math.min(periodSamples * 4, Math.floor(activeSpan * 0.16));

      let bestStart = loopStartIdx;
      let bestSlope = -1;
      const startScanEnd = Math.min(len - 4, loopStartIdx + Math.max(periodSamples * 2, 32));
      for (let i = loopStartIdx; i < startScanEnd; i++) {
        if (ch0[i] <= 0 && ch0[i + 1] > 0) {
          const slope = ch0[i + 1] - ch0[i];
          if (slope > bestSlope) {
            bestSlope = slope;
            bestStart = i;
          }
        }
      }
      loopStartIdx = bestStart;

      let bestEnd = loopEndIdx;
      let bestErr = Infinity;
      const cmpLen = Math.min(2400, Math.max(128, periodSamples * 2), len - loopStartIdx - 8);
      const minLoopLen = Math.max(Math.floor(sr * 0.22), periodSamples * 4);
      const idealCycles = Math.max(4, Math.round((loopEndIdx - loopStartIdx) / periodFloat));
      const idealEndIdx = loopStartIdx + Math.round(idealCycles * periodFloat);
      const endSearchLo = Math.max(loopStartIdx + minLoopLen, idealEndIdx - searchSpan);
      const endSearchHi = Math.min(len - cmpLen - 4, idealEndIdx + searchSpan);
      const cmpStride = cmpLen > 480 ? 2 : 1;

      for (let i = endSearchLo; i < endSearchHi; i++) {
        if (ch0[i] <= 0 && ch0[i + 1] > 0) {
          let err = 0;
          for (let k = 0; k < cmpLen; k += cmpStride) {
            const diff = ch0[loopStartIdx + k] - ch0[i + k];
            err += diff * diff;
          }
          if (err < bestErr) {
            bestErr = err;
            bestEnd = i;
          }
        }
      }
      loopEndIdx = bestEnd;

      if (loopEndIdx > loopStartIdx + Math.floor(sr * 0.18)) {
        hasLoop = true;
        const xfadeLen = Math.min(
          Math.floor(sr * 0.20),
          Math.floor((loopEndIdx - loopStartIdx) * 0.35),
          loopStartIdx - trimStartIdx
        );
        if (xfadeLen > 32) {
          for (let c = 0; c < numCh; c++) {
            const arr = channels[c];
            for (let k = 0; k < xfadeLen; k++) {
              const theta = (k / xfadeLen) * Math.PI * 0.5;
              const wOut = Math.cos(theta) * Math.cos(theta);
              const wIn = Math.sin(theta) * Math.sin(theta);
              const dstIdx = loopEndIdx - xfadeLen + k;
              const preIdx = loopStartIdx - xfadeLen + k;
              arr[dstIdx] = arr[dstIdx] * wOut + arr[preIdx] * wIn;
            }
          }
        }
      }
    }

    return {
      file: sampleFileKey,
      pRoot,
      freqRoot,
      sampleRate: sr,
      length: len,
      channels,
      trimStartSec: trimStartIdx / sr,
      hasLoop,
      loopStartSec: loopStartIdx / sr,
      loopEndSec: loopEndIdx / sr
    };
  }

  // ==========================================================================
  // 2D. SYMPHONIC BRASS & CATHEDRAL PIPE ORGAN HD STREAMER (58 ANCHORS)
  // ==========================================================================
  const brassSampleBank = {
    cdnBases: [
      "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/",
      "https://nbrosowsky.github.io/tonejs-instruments/samples/"
    ],
    catalog: {
      150: {
        folder: "organ",
        files: ["C1.mp3", "Fs1.mp3", "C2.mp3", "Fs2.mp3", "C3.mp3", "Fs3.mp3", "C4.mp3", "Fs4.mp3", "C5.mp3", "Fs5.mp3", "C6.mp3"]
      },
      310: {
        folder: "trumpet",
        files: ["F3.mp3", "A3.mp3", "C4.mp3", "Ds4.mp3", "F4.mp3", "G4.mp3", "As4.mp3", "D5.mp3", "F5.mp3", "A5.mp3", "C6.mp3"]
      },
      300: {
        folder: "french-horn",
        files: ["A1.mp3", "C2.mp3", "Ds2.mp3", "G2.mp3", "D3.mp3", "F3.mp3", "A3.mp3", "C4.mp3", "D5.mp3", "F5.mp3"]
      },
      320: {
        folder: "trombone",
        files: [
          "As1.mp3", "Cs2.mp3", "Ds2.mp3", "F2.mp3", "Gs2.mp3", "As2.mp3",
          "C3.mp3", "D3.mp3", "Ds3.mp3", "F3.mp3", "Gs3.mp3", "As3.mp3",
          "C4.mp3", "Cs4.mp3", "D4.mp3", "Ds4.mp3", "F4.mp3"
        ]
      },
      330: {
        folder: "tuba",
        files: ["F1.mp3", "As1.mp3", "Ds2.mp3", "F2.mp3", "As2.mp3", "D3.mp3", "F3.mp3", "As3.mp3", "D4.mp3"]
      }
    },
    entriesByInst: { 150: [], 300: [], 310: [], 320: [], 330: [] },
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,
    loadedCount: 0,

    ensureBadge() {
      let badge = document.getElementById("brassStatusBadge");
      if (!badge) {
        const pianoBadge = document.getElementById("pianoStatusBadge");
        if (pianoBadge && pianoBadge.parentElement) {
          badge = document.createElement("span");
          badge.id = "brassStatusBadge";
          badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-amber-300 mono";
          badge.textContent = "🎺 Brass/Org HD";
          pianoBadge.insertAdjacentElement("afterend", badge);
        }
      }
      return badge;
    },

    async fetchAnchorBuffer(decodeCtx, subPath) {
      for (const base of this.cdnBases) {
        try {
          const resp = await fetch(base + subPath, { mode: "cors" });
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          return await decodeCtx.decodeAudioData(arr);
        } catch (_) {}
      }
      return null;
    },

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = this.ensureBadge();
      if (badge) badge.textContent = "🎺 Loading Brass/Org...";

      this.loadingPromise = (async () => {
        let totalLoaded = 0;
        const instIds = [310, 300, 320, 330, 150];
        const jobs = [];
        for (const instId of instIds) {
          const spec = this.catalog[instId];
          for (const file of spec.files) {
            jobs.push({ instId, folder: spec.folder, file });
          }
        }

        let cursor = 0;
        const workerCount = 6;
        await Promise.all(Array.from({ length: workerCount }, async () => {
          while (cursor < jobs.length) {
            const job = jobs[cursor++];
            const pRoot = parseSampleFilePitch(job.file);
            const freqRoot = ST.pitchToFreq(pRoot);
            const ab = await this.fetchAnchorBuffer(ctxToUse, `${job.folder}/${job.file}`);
            if (!ab) continue;
            const prepared = prepareSeamlessBrassSample(ab, pRoot, freqRoot, false, {
              instId: job.instId,
              file: job.file
            });
            if (prepared) {
              this.entriesByInst[job.instId].push(prepared);
              this.entriesByInst[job.instId].sort((a, b) => a.pRoot - b.pRoot);
              totalLoaded++;
              this.loadedCount = totalLoaded;
              this.ready = true;
              if (badge && (totalLoaded % 12 === 0 || totalLoaded === jobs.length)) {
                badge.textContent = `🎺 Brass/Org HD (${totalLoaded})`;
              }
            }
          }
        }));

        this.loadedCount = totalLoaded;
        this.ready = totalLoaded > 0;
        if (badge) {
          if (this.ready) {
            badge.textContent = `🎺 Brass/Org HD (${totalLoaded})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-amber-300 mono";
          } else {
            badge.textContent = "🎺 Brass (Modeled)";
          }
        }
      })();

      return this.loadingPromise;
    },

    isInstReady(instId) {
      const list = this.entriesByInst[instId];
      return Boolean(list && list.length > 0);
    },

    async ensureLoaded(timeoutMs = 7000) {
      if (this.ready && this.loadedCount >= 48) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, instId, targetP) {
      const list = this.entriesByInst[instId];
      if (!list || !list.length) return null;
      let best = list[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetP - list[i].pRoot);
        if (d < minD) {
          minD = d;
          best = list[i];
        }
      }

      let ctxMap = this.ctxBufCache.get(ctx);
      if (!ctxMap) {
        ctxMap = new Map();
        this.ctxBufCache.set(ctx, ctxMap);
      }
      const cacheKey = `br_${instId}_${best.file}`;
      if (!ctxMap.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        ctxMap.set(cacheKey, buf);
      }
      return {
        buffer: ctxMap.get(cacheKey),
        freqRoot: best.freqRoot,
        trimStartSec: best.trimStartSec,
        hasLoop: best.hasLoop,
        loopStartSec: best.loopStartSec,
        loopEndSec: best.loopEndSec
      };
    }
  };

  // ==========================================================================
  // 2E. ORCHESTRAL WOODWINDS & SAXOPHONES HD STREAMER (88 ANCHORS)
  // ==========================================================================
  const woodwindSampleBank = {
    iowaCdnBases: [
      "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/",
      "https://nbrosowsky.github.io/tonejs-instruments/samples/"
    ],
    sfCdnBases: [
      "https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/"
    ],
    catalog: {
      101: {
        source: "iowa",
        folder: "flute",
        files: ["C4.mp3", "E4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "A5.mp3", "C6.mp3", "E6.mp3", "A6.mp3", "C7.mp3"]
      },
      102: {
        source: "sf",
        folder: "piccolo-mp3",
        files: ["C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3", "C6.mp3", "E6.mp3", "G6.mp3", "A6.mp3", "C7.mp3", "E7.mp3", "A7.mp3"]
      },
      110: {
        source: "sf",
        folder: "oboe-mp3",
        files: ["A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3", "C6.mp3", "E6.mp3", "G6.mp3"]
      },
      115: {
        source: "sf",
        folder: "english_horn-mp3",
        files: ["E3.mp3", "G3.mp3", "A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3"]
      },
      254: {
        source: "iowa",
        folder: "clarinet",
        files: ["D3.mp3", "F3.mp3", "As3.mp3", "D4.mp3", "F4.mp3", "As4.mp3", "D5.mp3", "F5.mp3", "As5.mp3", "D6.mp3", "Fs6.mp3"]
      },
      120: {
        source: "iowa",
        folder: "bassoon",
        files: ["G2.mp3", "A2.mp3", "C3.mp3", "G3.mp3", "A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3"]
      },
      260: {
        source: "iowa",
        folder: "saxophone",
        files: ["Cs3.mp3", "E3.mp3", "G3.mp3", "As3.mp3", "Cs4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "Ds5.mp3", "Fs5.mp3", "A5.mp3"]
      },
      265: {
        source: "sf",
        folder: "tenor_sax-mp3",
        files: ["A2.mp3", "C3.mp3", "E3.mp3", "G3.mp3", "A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "F5.mp3"]
      }
    },
    entriesByInst: { 101: [], 102: [], 110: [], 115: [], 120: [], 254: [], 260: [], 265: [] },
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,
    loadedCount: 0,

    ensureBadge() {
      let badge = document.getElementById("windsStatusBadge");
      if (!badge) {
        const anchorEl = document.getElementById("brassStatusBadge") || document.getElementById("pianoStatusBadge");
        if (anchorEl && anchorEl.parentElement) {
          badge = document.createElement("span");
          badge.id = "windsStatusBadge";
          badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-cyan-300 mono";
          badge.textContent = "🪈 Winds HD";
          anchorEl.insertAdjacentElement("afterend", badge);
        }
      }
      return badge;
    },

    async fetchAnchorBuffer(decodeCtx, bases, subPath) {
      for (const base of bases) {
        try {
          const resp = await fetch(base + subPath, { mode: "cors" });
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          return await decodeCtx.decodeAudioData(arr);
        } catch (_) {}
      }
      return null;
    },

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = this.ensureBadge();
      if (badge) badge.textContent = "🪈 Loading Winds...";

      this.loadingPromise = (async () => {
        let totalLoaded = 0;
        const instIds = [101, 254, 110, 260, 120, 115, 102, 265];
        const jobs = [];
        for (const instId of instIds) {
          const spec = this.catalog[instId];
          const bases = spec.source === "sf" ? this.sfCdnBases : this.iowaCdnBases;
          for (const file of spec.files) {
            jobs.push({ instId, bases, folder: spec.folder, file });
          }
        }

        let cursor = 0;
        const workerCount = 8;
        await Promise.all(Array.from({ length: workerCount }, async () => {
          while (cursor < jobs.length) {
            const job = jobs[cursor++];
            const pRoot = parseSampleFilePitch(job.file);
            const freqRoot = ST.pitchToFreq(pRoot);
            const ab = await this.fetchAnchorBuffer(ctxToUse, job.bases, `${job.folder}/${job.file}`);
            if (!ab) continue;
            const prepared = prepareSeamlessBrassSample(ab, pRoot, freqRoot, false, {
              instId: job.instId,
              file: job.file
            });
            if (prepared) {
              this.entriesByInst[job.instId].push(prepared);
              this.entriesByInst[job.instId].sort((a, b) => a.pRoot - b.pRoot);
              totalLoaded++;
              this.loadedCount = totalLoaded;
              this.ready = true;
              if (badge && (totalLoaded % 16 === 0 || totalLoaded === jobs.length)) {
                badge.textContent = `🪈 Winds HD (${totalLoaded})`;
              }
            }
          }
        }));

        this.loadedCount = totalLoaded;
        this.ready = totalLoaded > 0;
        if (badge) {
          if (this.ready) {
            badge.textContent = `🪈 Winds HD (${totalLoaded})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-cyan-300 mono";
          } else {
            badge.textContent = "🪈 Winds (Modeled)";
          }
        }
      })();

      return this.loadingPromise;
    },

    isInstReady(instId) {
      const list = this.entriesByInst[instId];
      return Boolean(list && list.length > 0);
    },

    async ensureLoaded(timeoutMs = 8000) {
      if (this.ready && this.loadedCount >= 80) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, instId, targetP) {
      const list = this.entriesByInst[instId];
      if (!list || !list.length) return null;
      let best = list[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetP - list[i].pRoot);
        if (d < minD) {
          minD = d;
          best = list[i];
        }
      }

      let ctxMap = this.ctxBufCache.get(ctx);
      if (!ctxMap) {
        ctxMap = new Map();
        this.ctxBufCache.set(ctx, ctxMap);
      }
      const cacheKey = `ww_${instId}_${best.file}`;
      if (!ctxMap.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        ctxMap.set(cacheKey, buf);
      }
      return {
        buffer: ctxMap.get(cacheKey),
        freqRoot: best.freqRoot,
        trimStartSec: best.trimStartSec,
        hasLoop: best.hasLoop,
        loopStartSec: best.loopStartSec,
        loopEndSec: best.loopEndSec
      };
    }
  };

  // ==========================================================================
  // 2F. SYMPHONIC STRINGS & PIZZICATO HD STREAMER (87 ANCHORS)
  // ==========================================================================
  const stringSampleBank = {
    iowaCdnBases: [
      "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/",
      "https://nbrosowsky.github.io/tonejs-instruments/samples/"
    ],
    sfCdnBases: [
      "https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/"
    ],
    catalog: {
      200: {
        source: "sf",
        folder: "string_ensemble_1-mp3",
        oneShot: false,
        files: [
          "C1.mp3", "G1.mp3", "C2.mp3", "E2.mp3", "G2.mp3", "C3.mp3", "E3.mp3", "G3.mp3",
          "C4.mp3", "E4.mp3", "G4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3", "E6.mp3", "C7.mp3"
        ]
      },
      205: {
        source: "iowa",
        folder: "violin",
        oneShot: false,
        files: [
          "A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3",
          "G5.mp3", "A5.mp3", "C6.mp3", "E6.mp3", "G6.mp3", "A6.mp3", "C7.mp3"
        ]
      },
      206: {
        source: "sf",
        folder: "viola-mp3",
        oneShot: false,
        files: [
          "C3.mp3", "E3.mp3", "G3.mp3", "A3.mp3", "C4.mp3", "E4.mp3", "G4.mp3",
          "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3", "C6.mp3", "E6.mp3"
        ]
      },
      207: {
        source: "iowa",
        folder: "cello",
        oneShot: false,
        files: [
          "C2.mp3", "Ds2.mp3", "F2.mp3", "Gs2.mp3", "B2.mp3", "D3.mp3", "F3.mp3",
          "Gs3.mp3", "B3.mp3", "D4.mp3", "F4.mp3", "Gs4.mp3", "A4.mp3", "B4.mp3", "C5.mp3"
        ]
      },
      208: {
        source: "iowa",
        folder: "contrabass",
        oneShot: false,
        files: [
          "Fs1.mp3", "G1.mp3", "As1.mp3", "C2.mp3", "D2.mp3", "E2.mp3",
          "Fs2.mp3", "Gs2.mp3", "A2.mp3", "Cs3.mp3", "E3.mp3", "Gs3.mp3", "B3.mp3"
        ]
      },
      210: {
        source: "sf",
        folder: "pizzicato_strings-mp3",
        oneShot: true,
        files: [
          "C2.mp3", "G2.mp3", "C3.mp3", "E3.mp3", "G3.mp3", "A3.mp3",
          "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3"
        ]
      }
    },
    entriesByInst: { 200: [], 205: [], 206: [], 207: [], 208: [], 210: [] },
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,
    loadedCount: 0,

    ensureBadge() {
      let badge = document.getElementById("stringsStatusBadge");
      if (!badge) {
        const anchorEl =
          document.getElementById("windsStatusBadge") ||
          document.getElementById("brassStatusBadge") ||
          document.getElementById("pianoStatusBadge");
        if (anchorEl && anchorEl.parentElement) {
          badge = document.createElement("span");
          badge.id = "stringsStatusBadge";
          badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-violet-300 mono";
          badge.textContent = "🎻 Strings HD";
          anchorEl.insertAdjacentElement("afterend", badge);
        }
      }
      return badge;
    },

    async fetchAnchorBuffer(decodeCtx, bases, subPath) {
      for (const base of bases) {
        try {
          const resp = await fetch(base + subPath, { mode: "cors" });
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          return await decodeCtx.decodeAudioData(arr);
        } catch (_) {}
      }
      return null;
    },

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = this.ensureBadge();
      if (badge) badge.textContent = "🎻 Loading Strings...";

      this.loadingPromise = (async () => {
        let totalLoaded = 0;
        const instIds = [200, 205, 206, 207, 208, 210];
        const jobs = [];
        for (const instId of instIds) {
          const spec = this.catalog[instId];
          const bases = spec.source === "sf" ? this.sfCdnBases : this.iowaCdnBases;
          for (const file of spec.files) {
            jobs.push({ instId, bases, folder: spec.folder, file, oneShot: Boolean(spec.oneShot) });
          }
        }

        let cursor = 0;
        const workerCount = 8;
        await Promise.all(Array.from({ length: workerCount }, async () => {
          while (cursor < jobs.length) {
            const job = jobs[cursor++];
            const pRoot = parseSampleFilePitch(job.file);
            const freqRoot = ST.pitchToFreq(pRoot);
            const ab = await this.fetchAnchorBuffer(ctxToUse, job.bases, `${job.folder}/${job.file}`);
            if (!ab) continue;
            const prepared = prepareSeamlessBrassSample(ab, pRoot, freqRoot, job.oneShot, {
              instId: job.instId,
              file: job.file
            });
            if (prepared) {
              this.entriesByInst[job.instId].push(prepared);
              this.entriesByInst[job.instId].sort((a, b) => a.pRoot - b.pRoot);
              totalLoaded++;
              this.loadedCount = totalLoaded;
              this.ready = true;
              if (badge && (totalLoaded % 16 === 0 || totalLoaded === jobs.length)) {
                badge.textContent = `🎻 Strings HD (${totalLoaded})`;
              }
            }
          }
        }));

        this.loadedCount = totalLoaded;
        this.ready = totalLoaded > 0;
        if (badge) {
          if (this.ready) {
            badge.textContent = `🎻 Strings HD (${totalLoaded})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-violet-300 mono";
          } else {
            badge.textContent = "🎻 Strings (Modeled)";
          }
        }
      })();

      return this.loadingPromise;
    },

    isInstReady(instId) {
      const list = this.entriesByInst[instId];
      return Boolean(list && list.length > 0);
    },

    async ensureLoaded(timeoutMs = 8500) {
      if (this.ready && this.loadedCount >= 80) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, instId, targetP) {
      const list = this.entriesByInst[instId];
      if (!list || !list.length) return null;
      let best = list[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetP - list[i].pRoot);
        if (d < minD) {
          minD = d;
          best = list[i];
        }
      }

      let ctxMap = this.ctxBufCache.get(ctx);
      if (!ctxMap) {
        ctxMap = new Map();
        this.ctxBufCache.set(ctx, ctxMap);
      }
      const cacheKey = `st_${instId}_${best.file}`;
      if (!ctxMap.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        ctxMap.set(cacheKey, buf);
      }
      return {
        buffer: ctxMap.get(cacheKey),
        freqRoot: best.freqRoot,
        trimStartSec: best.trimStartSec,
        hasLoop: best.hasLoop,
        loopStartSec: best.loopStartSec,
        loopEndSec: best.loopEndSec
      };
    }
  };

  // ==========================================================================
  // 2G. BATCH A ROMANTIC ORCHESTRA FINISHERS HD STREAMER (67 ANCHORS)
  // ==========================================================================
  const harpMalletSampleBank = {
    iowaCdnBases: [
      "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/",
      "https://nbrosowsky.github.io/tonejs-instruments/samples/"
    ],
    sfCdnBases: [
      "https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/"
    ],
    catalog: {
      220: {
        source: "iowa",
        folder: "harp",
        files: [
          "E1.mp3", "G1.mp3", "B1.mp3", "D2.mp3", "F2.mp3", "A2.mp3", "C3.mp3", "E3.mp3",
          "G3.mp3", "B3.mp3", "D4.mp3", "F4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3",
          "B5.mp3", "D6.mp3", "F6.mp3", "A6.mp3", "B6.mp3", "D7.mp3", "F7.mp3"
        ]
      },
      910: {
        source: "sf",
        folder: "timpani-mp3",
        files: [
          "C1.mp3", "F1.mp3", "A1.mp3", "C2.mp3", "E2.mp3", "G2.mp3",
          "A2.mp3", "C3.mp3", "E3.mp3", "G3.mp3", "A3.mp3", "C4.mp3"
        ]
      },
      400: {
        source: "sf",
        folder: "celesta-mp3",
        files: [
          "C3.mp3", "G3.mp3", "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3",
          "C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3", "C6.mp3", "E6.mp3", "C7.mp3"
        ]
      },
      410: {
        source: "sf",
        folder: "glockenspiel-mp3",
        files: [
          "C5.mp3", "E5.mp3", "G5.mp3", "A5.mp3", "C6.mp3",
          "E6.mp3", "G6.mp3", "A6.mp3", "C7.mp3", "E7.mp3", "C8.mp3"
        ]
      },
      415: {
        source: "sf",
        folder: "xylophone-mp3",
        lowFolder: "marimba-mp3",
        lowFiles: ["C2.mp3", "F2.mp3", "A2.mp3", "C3.mp3", "E3.mp3", "G3.mp3", "C4.mp3", "E4.mp3"],
        files: ["G4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3", "E6.mp3", "C7.mp3", "G7.mp3"]
      }
    },
    entriesByInst: { 220: [], 400: [], 410: [], 415: [], 910: [] },
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,
    loadedCount: 0,

    ensureBadge() {
      let badge = document.getElementById("harpPercStatusBadge");
      if (!badge) {
        const anchorEl =
          document.getElementById("stringsStatusBadge") ||
          document.getElementById("windsStatusBadge") ||
          document.getElementById("brassStatusBadge") ||
          document.getElementById("pianoStatusBadge");
        if (anchorEl && anchorEl.parentElement) {
          badge = document.createElement("span");
          badge.id = "harpPercStatusBadge";
          badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-rose-200 mono";
          badge.textContent = "🪘 Harp/Perc HD";
          anchorEl.insertAdjacentElement("afterend", badge);
        }
      }
      return badge;
    },

    async fetchAnchorBuffer(decodeCtx, bases, subPath) {
      for (const base of bases) {
        try {
          const resp = await fetch(base + subPath, { mode: "cors" });
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          return await decodeCtx.decodeAudioData(arr);
        } catch (_) {}
      }
      return null;
    },

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = this.ensureBadge();
      if (badge) badge.textContent = "🪘 Loading Harp/Perc...";

      this.loadingPromise = (async () => {
        let totalLoaded = 0;
        const instIds = [220, 910, 400, 410, 415];
        const jobs = [];
        for (const instId of instIds) {
          const spec = this.catalog[instId];
          const bases = spec.source === "sf" ? this.sfCdnBases : this.iowaCdnBases;
          if (spec.lowFolder && Array.isArray(spec.lowFiles)) {
            for (const file of spec.lowFiles) {
              jobs.push({ instId, bases, folder: spec.lowFolder, file });
            }
          }
          for (const file of spec.files) {
            jobs.push({ instId, bases, folder: spec.folder, file });
          }
        }

        let cursor = 0;
        const workerCount = 6;
        await Promise.all(Array.from({ length: workerCount }, async () => {
          while (cursor < jobs.length) {
            const job = jobs[cursor++];
            const pRoot = parseSampleFilePitch(job.file);
            const freqRoot = ST.pitchToFreq(pRoot);
            const ab = await this.fetchAnchorBuffer(ctxToUse, job.bases, `${job.folder}/${job.file}`);
            if (!ab) continue;
            const prepared = prepareSeamlessBrassSample(ab, pRoot, freqRoot, true, {
              instId: job.instId,
              file: job.file
            });
            if (prepared) {
              this.entriesByInst[job.instId].push(prepared);
              this.entriesByInst[job.instId].sort((a, b) => a.pRoot - b.pRoot);
              totalLoaded++;
              this.loadedCount = totalLoaded;
              this.ready = true;
              if (badge && (totalLoaded % 14 === 0 || totalLoaded === jobs.length)) {
                badge.textContent = `🪘 Harp/Perc HD (${totalLoaded})`;
              }
            }
          }
        }));

        this.loadedCount = totalLoaded;
        this.ready = totalLoaded > 0;
        if (badge) {
          if (this.ready) {
            badge.textContent = `🪘 Harp/Perc HD (${totalLoaded})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-rose-200 mono";
          } else {
            badge.textContent = "🪘 Harp/Perc (Modeled)";
          }
        }
      })();

      return this.loadingPromise;
    },

    isInstReady(instId) {
      const list = this.entriesByInst[instId];
      return Boolean(list && list.length > 0);
    },

    async ensureLoaded(timeoutMs = 8000) {
      if (this.ready && this.loadedCount >= 60) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, instId, targetP) {
      const list = this.entriesByInst[instId];
      if (!list || !list.length) return null;
      let best = list[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetP - list[i].pRoot);
        if (d < minD) {
          minD = d;
          best = list[i];
        }
      }

      let ctxMap = this.ctxBufCache.get(ctx);
      if (!ctxMap) {
        ctxMap = new Map();
        this.ctxBufCache.set(ctx, ctxMap);
      }
      const cacheKey = `hm_${instId}_${best.file}`;
      if (!ctxMap.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        ctxMap.set(cacheKey, buf);
      }
      return {
        buffer: ctxMap.get(cacheKey),
        freqRoot: best.freqRoot,
        trimStartSec: best.trimStartSec,
        hasLoop: false,
        loopStartSec: 0,
        loopEndSec: best.loopEndSec
      };
    }
  };

  // ==========================================================================
  // 2H. BATCH B CHORAL, BAROQUE & CEREMONIAL BELLS HD STREAMER (56 ANCHORS)
  // ==========================================================================
  const choirBaroqueSampleBank = {
    iowaCdnBases: [
      "https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples/",
      "https://nbrosowsky.github.io/tonejs-instruments/samples/"
    ],
    sfCdnBases: [
      "https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@gh-pages/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/MusyngKite/",
      "https://gleitz.github.io/midi-js-soundfonts/FluidR3_GM/"
    ],
    catalog: {
      500: {
        source: "sf",
        folder: "choir_aahs-mp3",
        oneShot: false,
        files: [
          "C2.mp3", "E2.mp3", "G2.mp3", "A2.mp3", "C3.mp3", "E3.mp3", "G3.mp3", "A3.mp3",
          "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3"
        ]
      },
      130: {
        source: "sf",
        folder: "harpsichord-mp3",
        oneShot: true,
        files: [
          "C2.mp3", "F2.mp3", "A2.mp3", "C3.mp3", "E3.mp3", "G3.mp3",
          "C4.mp3", "E4.mp3", "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3"
        ]
      },
      420: {
        source: "sf",
        folder: "tubular_bells-mp3",
        oneShot: true,
        files: [
          "C3.mp3", "F3.mp3", "A3.mp3", "C4.mp3", "E4.mp3",
          "G4.mp3", "A4.mp3", "C5.mp3", "E5.mp3", "G5.mp3", "C6.mp3"
        ]
      },
      230: {
        source: "iowa",
        folder: "guitar-nylon",
        oneShot: true,
        files: [
          "B1.mp3", "D2.mp3", "E2.mp3", "Gs2.mp3", "B2.mp3", "D3.mp3", "Fs3.mp3", "A3.mp3",
          "Cs4.mp3", "E4.mp3", "Gs4.mp3", "B4.mp3", "D5.mp3", "Fs5.mp3", "A5.mp3"
        ]
      }
    },
    entriesByInst: { 130: [], 230: [], 420: [], 500: [] },
    ctxBufCache: new WeakMap(),
    loadingPromise: null,
    ready: false,
    loadedCount: 0,

    ensureBadge() {
      let badge = document.getElementById("choirBaroqueStatusBadge");
      if (!badge) {
        const anchorEl =
          document.getElementById("harpPercStatusBadge") ||
          document.getElementById("stringsStatusBadge") ||
          document.getElementById("windsStatusBadge") ||
          document.getElementById("brassStatusBadge") ||
          document.getElementById("pianoStatusBadge");
        if (anchorEl && anchorEl.parentElement) {
          badge = document.createElement("span");
          badge.id = "choirBaroqueStatusBadge";
          badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-indigo-200 mono";
          badge.textContent = "🎭 Choir/Baroque HD";
          anchorEl.insertAdjacentElement("afterend", badge);
        }
      }
      return badge;
    },

    async fetchAnchorBuffer(decodeCtx, bases, subPath) {
      for (const base of bases) {
        try {
          const resp = await fetch(base + subPath, { mode: "cors" });
          if (!resp.ok) continue;
          const arr = await resp.arrayBuffer();
          return await decodeCtx.decodeAudioData(arr);
        } catch (_) {}
      }
      return null;
    },

    startLoading(decodeCtx) {
      if (this.loadingPromise) return this.loadingPromise;
      const ctxToUse = decodeCtx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
      if (!ctxToUse) return null;

      const badge = this.ensureBadge();
      if (badge) badge.textContent = "🎭 Loading Choir/Baroque...";

      this.loadingPromise = (async () => {
        let totalLoaded = 0;
        const instIds = [500, 130, 420, 230];
        const jobs = [];
        for (const instId of instIds) {
          const spec = this.catalog[instId];
          const bases = spec.source === "sf" ? this.sfCdnBases : this.iowaCdnBases;
          for (const file of spec.files) {
            jobs.push({ instId, bases, folder: spec.folder, file, oneShot: Boolean(spec.oneShot) });
          }
        }

        let cursor = 0;
        const workerCount = 6;
        await Promise.all(Array.from({ length: workerCount }, async () => {
          while (cursor < jobs.length) {
            const job = jobs[cursor++];
            const pRoot = parseSampleFilePitch(job.file);
            const freqRoot = ST.pitchToFreq(pRoot);
            const ab = await this.fetchAnchorBuffer(ctxToUse, job.bases, `${job.folder}/${job.file}`);
            if (!ab) continue;
            const prepared = prepareSeamlessBrassSample(ab, pRoot, freqRoot, job.oneShot, {
              instId: job.instId,
              file: job.file
            });
            if (prepared) {
              this.entriesByInst[job.instId].push(prepared);
              this.entriesByInst[job.instId].sort((a, b) => a.pRoot - b.pRoot);
              totalLoaded++;
              this.loadedCount = totalLoaded;
              this.ready = true;
              if (badge && (totalLoaded % 12 === 0 || totalLoaded === jobs.length)) {
                badge.textContent = `🎭 Choir/Baroque HD (${totalLoaded})`;
              }
            }
          }
        }));

        this.loadedCount = totalLoaded;
        this.ready = totalLoaded > 0;
        if (badge) {
          if (this.ready) {
            badge.textContent = `🎭 Choir/Baroque HD (${totalLoaded})`;
            badge.className = "text-[10px] px-1.5 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-600/60 text-indigo-200 mono";
          } else {
            badge.textContent = "🎭 Choir/Baroque (Modeled)";
          }
        }
      })();

      return this.loadingPromise;
    },

    isInstReady(instId) {
      const list = this.entriesByInst[instId];
      return Boolean(list && list.length > 0);
    },

    async ensureLoaded(timeoutMs = 8000) {
      if (this.ready && this.loadedCount >= 50) return true;
      if (!this.loadingPromise) this.startLoading(liveAudio.ctx);
      if (this.loadingPromise) {
        await Promise.race([
          this.loadingPromise,
          new Promise(resolve => setTimeout(resolve, timeoutMs))
        ]);
      }
      return this.ready;
    },

    getNearestBufferForContext(ctx, instId, targetP) {
      const list = this.entriesByInst[instId];
      if (!list || !list.length) return null;
      let best = list[0];
      let minD = Math.abs(targetP - best.pRoot);
      for (let i = 1; i < list.length; i++) {
        const d = Math.abs(targetP - list[i].pRoot);
        if (d < minD) {
          minD = d;
          best = list[i];
        }
      }

      let ctxMap = this.ctxBufCache.get(ctx);
      if (!ctxMap) {
        ctxMap = new Map();
        this.ctxBufCache.set(ctx, ctxMap);
      }
      const cacheKey = `cb_${instId}_${best.file}`;
      if (!ctxMap.has(cacheKey)) {
        const buf = ctx.createBuffer(best.channels.length, best.length, best.sampleRate);
        for (let c = 0; c < best.channels.length; c++) {
          buf.copyToChannel(best.channels[c], c);
        }
        ctxMap.set(cacheKey, buf);
      }
      return {
        buffer: ctxMap.get(cacheKey),
        freqRoot: best.freqRoot,
        trimStartSec: best.trimStartSec,
        hasLoop: best.hasLoop,
        loopStartSec: best.loopStartSec,
        loopEndSec: best.loopEndSec
      };
    }
  };

  /**
   * Ensures all multi-sampled orchestral banks required by `vectors` finish
   * decoding before offline 44.1 kHz .WAV rendering begins.
   */
  async function ensureScoreSamplesLoaded(vectors = ST.state.vectors, timeoutMs = 8500) {
    let needsPiano = false;
    let needsBrass = false;
    let needsWinds = false;
    let needsStrings = false;
    let needsHarpMallets = false;
    let needsChoirBaroque = false;

    for (let i = 0; i < vectors.length; i++) {
      const id = ST.normalizeInstId(vectors[i].inst);
      if (id === 100) needsPiano = true;
      else if (id === 150 || id === 300 || id === 310 || id === 320 || id === 330) needsBrass = true;
      else if (id === 101 || id === 102 || id === 110 || id === 115 || id === 120 || id === 254 || id === 260 || id === 265) needsWinds = true;
      else if (id === 200 || id === 205 || id === 206 || id === 207 || id === 208 || id === 210) needsStrings = true;
      else if (id === 220 || id === 400 || id === 410 || id === 415 || id === 910) needsHarpMallets = true;
      else if (id === 130 || id === 230 || id === 420 || id === 500) needsChoirBaroque = true;
      else if (id === 900 && vectors[i].type !== "delta" && !vectors[i].percType && Number(vectors[i].p0 ?? 4.0) < 3.55) needsHarpMallets = true;
    }

    const decodeCtx = liveAudio.ctx || (typeof OfflineAudioContext !== "undefined" ? new OfflineAudioContext(2, 128, 44100) : null);
    const tasks = [];
    if (needsPiano) {
      salamanderPiano.startLoading(decodeCtx);
      tasks.push(salamanderPiano.ensureLoaded(timeoutMs));
    }
    if (needsBrass) {
      brassSampleBank.startLoading(decodeCtx);
      tasks.push(brassSampleBank.ensureLoaded(timeoutMs));
    }
    if (needsWinds) {
      woodwindSampleBank.startLoading(decodeCtx);
      tasks.push(woodwindSampleBank.ensureLoaded(timeoutMs));
    }
    if (needsStrings) {
      stringSampleBank.startLoading(decodeCtx);
      tasks.push(stringSampleBank.ensureLoaded(timeoutMs));
    }
    if (needsHarpMallets) {
      harpMalletSampleBank.startLoading(decodeCtx);
      tasks.push(harpMalletSampleBank.ensureLoaded(timeoutMs));
    }
    if (needsChoirBaroque) {
      choirBaroqueSampleBank.startLoading(decodeCtx);
      tasks.push(choirBaroqueSampleBank.ensureLoaded(timeoutMs));
    }
    if (tasks.length) await Promise.allSettled(tasks);
  }

  // ==========================================================================
  // 3. MASTER CONCERT HALL REVERB, TUTTI DENSITY & AUTO-HEADROOM SYMPHONIC BUS
  // ==========================================================================
  function computeScoreHeadroomGain(queue, maxRealSec) {
    if (!queue || !queue.length) return 0.96;
    const binSec = 0.05;
    const numBins = Math.max(16, Math.ceil((maxRealSec + 2.5) / binSec) + 2);
    const diff = new Float32Array(numBins + 1);

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      const instId = ST.normalizeInstId(item.vec.inst);
      const isTransientInst =
        instId === 100 || instId === 130 || instId === 210 || instId === 220 ||
        instId === 230 || instId === 400 || instId === 410 || instId === 415 ||
        instId === 420 || instId === 900 || instId === 910;
      const sustainWeight = isTransientInst ? 0.50 : 1.0;
      const ampW = Math.pow(Math.max(0.08, Math.min(1, Number(item.vec.a0 ?? 78) / 100)), 1.15) * sustainWeight;
      const b0 = Math.max(0, Math.min(numBins - 1, Math.floor(item.r0 / binSec)));
      const b1 = Math.max(b0 + 1, Math.min(numBins, Math.ceil((item.r0 + item.realDur) / binSec)));
      diff[b0] += ampW;
      diff[b1] -= ampW;
    }

    let cur = 0;
    let peakLoad = 0;
    for (let b = 0; b < numBins; b++) {
      cur += diff[b];
      if (cur > peakLoad) peakLoad = cur;
    }
    return Math.max(0.52, Math.min(0.98, 3.10 / Math.sqrt(Math.max(10.0, peakLoad))));
  }

  function annotateEnsembleDensity(queue) {
    if (!queue || !queue.length) return;
    for (let i = 0; i < queue.length; i++) {
      queue[i].densityGain = 1.0;
    }
  }

  function createMasterBus(ctx, dest, vol, rev, linearOnly = false) {
    const input = ctx.createGain();
    input.gain.value = 0.96;

    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const conv = ctx.createConvolver();
    conv.buffer = getHallImpulseBuffer(ctx);

    const wetHp = ctx.createBiquadFilter();
    wetHp.type = "highpass";
    wetHp.frequency.value = 85;
    wetHp.Q.value = 0.707;

    const wetLp = ctx.createBiquadFilter();
    wetLp.type = "lowpass";
    wetLp.frequency.value = 12500;
    wetLp.Q.value = 0.707;

    const master = ctx.createGain();
    dry.gain.value = 1 - rev * 0.28;
    wet.gain.value = rev * 0.82;
    master.gain.value = vol;

    input.connect(dry);
    input.connect(conv);
    conv.connect(wetHp);
    wetHp.connect(wetLp);
    wetLp.connect(wet);

    if (linearOnly) {
      dry.connect(master);
      wet.connect(master);
    } else {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -4;
      comp.knee.value = 10;
      comp.ratio.value = 3.5;
      comp.attack.value = 0.015;
      comp.release.value = 0.16;

      const ceilingGuard = ctx.createWaveShaper();
      ceilingGuard.curve = TRANSPARENT_CEILING_CURVE;

      dry.connect(comp);
      wet.connect(comp);
      comp.connect(ceilingGuard);
      ceilingGuard.connect(master);
    }

    master.connect(dest);
    return { input, dry, wet, master };
  }

  function registerInstrument(instMeta, synthCallback) {
    if (!instMeta || typeof instMeta.id !== "number") return;
    ST.registerInstrumentMeta(instMeta);
    if (typeof synthCallback === "function") {
      customInstSynths.set(instMeta.id, synthCallback);
    }
  }

  // ==========================================================================
  // 4. PERCUSSION, DIRAC DELTA PUNCH & FULL ORCHESTRAL VECTOR SYNTHESIZER
  // ==========================================================================
  function synthPercussionOrDelta(ctx, rawOutTarget, panner, vec, startTime, stopperSet) {
    const p = Number(vec.p0 ?? 3.2);
    const amp = Math.pow(Math.max(0.05, Math.min(1, Number(vec.a0 ?? 90) / 100)), 1.18);
    const freq = ST.pitchToFreq(p);
    const isDelta = vec.type === "delta";
    const percType = isDelta ? "" : String(vec.percType || "");
    const nyquistSafe = Math.max(2000, ctx.sampleRate * 0.45);
    const outTarget = ctx.createGain();
    outTarget.gain.value = 1.0;
    outTarget.connect(rawOutTarget);
    const stopNodes = [];

    if (isDelta) {
      const dur = 0.92;
      const cym = ctx.createBufferSource();
      cym.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2600, startTime);
      bp.Q.setValueAtTime(0.75, startTime);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(amp * 0.28, startTime);
      cg.gain.exponentialRampToValueAtTime(0.0006, startTime + dur);
      cym.connect(bp);
      bp.connect(cg);
      cg.connect(outTarget);
      cym.start(startTime);
      cym.stop(startTime + dur + 0.02);
      stopNodes.push(cym);

      [0.5, 1.0, 1.5, 2.0].forEach((rat, i) => {
        const o = ctx.createOscillator();
        o.type = i === 0 ? "triangle" : "sawtooth";
        const f0 = freq * rat;
        o.frequency.setValueAtTime(i === 0 ? f0 * 1.35 : f0, startTime);
        if (i === 0) {
          o.frequency.exponentialRampToValueAtTime(Math.max(30, f0), startTime + 0.08);
        }
        const og = ctx.createGain();
        og.gain.setValueAtTime(amp * 0.18, startTime);
        og.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.48);
        o.connect(og);
        og.connect(outTarget);
        o.start(startTime);
        o.stop(startTime + dur);
        stopNodes.push(o);
      });
    } else if (percType === "bass-drum") {
      const sub = ctx.createOscillator();
      sub.type = "sine";
      sub.frequency.setValueAtTime(64, startTime);
      sub.frequency.exponentialRampToValueAtTime(30, startTime + 0.078);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.001, startTime);
      sg.gain.linearRampToValueAtTime(amp * 0.48, startTime + 0.006);
      sg.gain.exponentialRampToValueAtTime(0.0006, startTime + 0.50);
      sub.connect(sg);
      sg.connect(outTarget);
      sub.start(startTime);
      sub.stop(startTime + 0.53);
      stopNodes.push(sub);

      const shell = ctx.createOscillator();
      shell.type = "triangle";
      shell.frequency.setValueAtTime(98, startTime);
      shell.frequency.exponentialRampToValueAtTime(41, startTime + 0.050);
      const shg = ctx.createGain();
      shg.gain.setValueAtTime(amp * 0.20, startTime);
      shg.gain.exponentialRampToValueAtTime(0.0006, startTime + 0.22);
      shell.connect(shg);
      shg.connect(outTarget);
      shell.start(startTime);
      shell.stop(startTime + 0.25);
      stopNodes.push(shell);

      const beater = ctx.createBufferSource();
      beater.buffer = getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(235, startTime);
      lp.Q.setValueAtTime(0.8, startTime);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(amp * 0.28, startTime);
      bg.gain.exponentialRampToValueAtTime(0.0006, startTime + 0.19);
      beater.connect(lp);
      lp.connect(bg);
      bg.connect(outTarget);
      beater.start(startTime);
      beater.stop(startTime + 0.22);
      stopNodes.push(beater);
    } else if (percType === "triangle") {
      const dur = 0.88;
      const ping = ctx.createBufferSource();
      ping.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(Math.min(nyquistSafe, 8800), startTime);
      bp.Q.setValueAtTime(2.4, startTime);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(amp * 0.11, startTime);
      pg.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.065);
      ping.connect(bp);
      bp.connect(pg);
      pg.connect(outTarget);
      ping.start(startTime);
      ping.stop(startTime + 0.08);
      stopNodes.push(ping);

      [6380, 7895, 9410, 11170, 12640].forEach((fMode, idx) => {
        if (fMode >= ctx.sampleRate * 0.46) return;
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(fMode, startTime);
        const og = ctx.createGain();
        const modeAmp = amp * [0.030, 0.026, 0.022, 0.017, 0.013][idx];
        og.gain.setValueAtTime(0.0005, startTime);
        og.gain.linearRampToValueAtTime(modeAmp, startTime + 0.002);
        og.gain.exponentialRampToValueAtTime(0.0003, startTime + dur * (1 - idx * 0.11));
        o.connect(og);
        og.connect(outTarget);
        o.start(startTime);
        o.stop(startTime + dur + 0.02);
        stopNodes.push(o);
      });
    } else if (percType === "wood") {
      const click = ctx.createBufferSource();
      click.buffer = getNoiseBuffer(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(1850, startTime);
      bp.Q.setValueAtTime(3.4, startTime);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(amp * 0.28, startTime);
      cg.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.048);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(outTarget);
      click.start(startTime);
      click.stop(startTime + 0.06);
      stopNodes.push(click);

      const knock = ctx.createOscillator();
      knock.type = "sine";
      knock.frequency.setValueAtTime(940, startTime);
      knock.frequency.exponentialRampToValueAtTime(640, startTime + 0.018);
      const kg = ctx.createGain();
      kg.gain.setValueAtTime(amp * 0.20, startTime);
      kg.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.028);
      knock.connect(kg);
      kg.connect(outTarget);
      knock.start(startTime);
      knock.stop(startTime + 0.035);
      stopNodes.push(knock);
    } else if (percType === "gong") {
      const dur = 1.95;
      [440, 1520, 3800].forEach((fc, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = getNoiseBuffer(ctx);
        src.loop = true;
        const flt = ctx.createBiquadFilter();
        flt.type = idx === 2 ? "highpass" : "bandpass";
        flt.frequency.setValueAtTime(fc, startTime);
        flt.Q.setValueAtTime(idx === 0 ? 1.1 : 0.75, startTime);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.linearRampToValueAtTime(amp * [0.18, 0.15, 0.11][idx], startTime + 0.065);
        g.gain.exponentialRampToValueAtTime(0.0005, startTime + dur * (idx === 2 ? 0.72 : 1.0));
        src.connect(flt);
        flt.connect(g);
        g.connect(outTarget);
        src.start(startTime);
        src.stop(startTime + dur + 0.03);
        stopNodes.push(src);
      });
    } else if (!percType && p < 3.55) {
      const dur = 1.45;
      [1.0, 1.504, 1.984].forEach((rat, idx) => {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(freq * rat * (idx === 0 ? 1.032 : 1.015), startTime);
        o.frequency.exponentialRampToValueAtTime(Math.max(24, freq * rat), startTime + 0.042);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, startTime);
        g.gain.linearRampToValueAtTime(amp * [0.46, 0.16, 0.07][idx], startTime + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0005, startTime + dur * (idx === 0 ? 1.0 : 0.55));
        o.connect(g);
        g.connect(outTarget);
        o.start(startTime);
        o.stop(startTime + dur + 0.02);
        stopNodes.push(o);
      });

      const mallet = ctx.createBufferSource();
      mallet.buffer = getNoiseBuffer(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(Math.min(900, freq * 4.2), startTime);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(amp * 0.16, startTime);
      mg.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.028);
      mallet.connect(lp);
      lp.connect(mg);
      mg.connect(outTarget);
      mallet.start(startTime);
      mallet.stop(startTime + 0.035);
      stopNodes.push(mallet);
    } else if (percType === "snare" || (!percType && p < 4.85)) {
      const head = ctx.createOscillator();
      head.type = "triangle";
      head.frequency.setValueAtTime(162, startTime);
      head.frequency.exponentialRampToValueAtTime(54, startTime + 0.075);
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(amp * 0.36, startTime);
      hg.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.24);
      head.connect(hg);
      hg.connect(outTarget);
      head.start(startTime);
      head.stop(startTime + 0.27);
      stopNodes.push(head);

      const wires = ctx.createBufferSource();
      wires.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = "bandpass";
      hp.frequency.setValueAtTime(2350, startTime);
      hp.Q.setValueAtTime(0.85, startTime);
      const wg = ctx.createGain();
      wg.gain.setValueAtTime(amp * 0.24, startTime);
      wg.gain.exponentialRampToValueAtTime(0.0007, startTime + 0.22);
      wires.connect(hp);
      hp.connect(wg);
      wg.connect(outTarget);
      wires.start(startTime);
      wires.stop(startTime + 0.25);
      stopNodes.push(wires);
    } else {
      const dur = 1.18;

      const clash = ctx.createBufferSource();
      clash.buffer = getNoiseBuffer(ctx);
      const clashBp = ctx.createBiquadFilter();
      clashBp.type = "bandpass";
      clashBp.frequency.setValueAtTime(3450, startTime);
      clashBp.Q.setValueAtTime(0.65, startTime);
      const clashGain = ctx.createGain();
      clashGain.gain.setValueAtTime(amp * 0.22, startTime);
      clashGain.exponentialRampToValueAtTime(0.0006, startTime + 0.14);
      clash.connect(clashBp);
      clashBp.connect(clashGain);
      clashGain.connect(outTarget);
      clash.start(startTime);
      clash.stop(startTime + 0.16);
      stopNodes.push(clash);

      const body = ctx.createBufferSource();
      body.buffer = getNoiseBuffer(ctx);
      const bodyBp = ctx.createBiquadFilter();
      bodyBp.type = "bandpass";
      bodyBp.frequency.setValueAtTime(2650, startTime);
      bodyBp.Q.setValueAtTime(0.75, startTime);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(amp * 0.12, startTime);
      bodyGain.exponentialRampToValueAtTime(0.0005, startTime + 0.56);
      body.connect(bodyBp);
      bodyBp.connect(bodyGain);
      bodyGain.connect(outTarget);
      body.start(startTime);
      body.stop(startTime + 0.60);
      stopNodes.push(body);

      const sizzle = ctx.createBufferSource();
      sizzle.buffer = getNoiseBuffer(ctx);
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(Math.min(nyquistSafe * 0.75, 4800), startTime);
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(Math.min(nyquistSafe, 13200), startTime);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(amp * 0.18, startTime);
      sg.gain.exponentialRampToValueAtTime(0.0005, startTime + dur);
      sizzle.connect(hp);
      hp.connect(lp);
      lp.connect(sg);
      sg.connect(outTarget);
      sizzle.start(startTime);
      sizzle.stop(startTime + dur + 0.02);
      stopNodes.push(sizzle);
    }

    const cleanupPercGraph = () => {
      try { outTarget.disconnect(); } catch (_) {}
      try { if (panner) panner.disconnect(); } catch (_) {}
    };

    if (stopNodes.length) {
      const tailNode = (percType === "triangle" || percType === "gong" || percType === "cymbal" || (!isDelta && !percType && p >= 4.85))
        ? stopNodes[stopNodes.length - 1]
        : stopNodes[0];
      if (stopperSet) {
        const stopper = () => {
          for (const n of stopNodes) {
            try { n.stop(); n.disconnect(); } catch (_) {}
          }
          cleanupPercGraph();
        };
        stopperSet.add(stopper);
        tailNode.onended = () => {
          stopperSet.delete(stopper);
          cleanupPercGraph();
        };
      } else {
        tailNode.onended = cleanupPercGraph;
      }
    } else {
      cleanupPercGraph();
    }
  }

  /**
   * Synthesizes any single Vector Primitive or Quantized Melody Shape across
   * all 30 orchestral, wind, brass, keyboard, harp, mallet, string, choral,
   * and percussion timbres, automatically engaging nimble Baroque tracker/damper
   * articulation on sub-95 ms ornaments (mordents, trills, turns, grace notes,
   * and tremolos) so adjacent tones never blur together.
   */
  function synthesizeVectorEvent(ctx, targetNode, vec, audioStartTime, realDuration, options = {}) {
    const {
      pan = 0,
      mutation = ST.state.mutation,
      gridMode = ST.state.pitchGrid,
      stopperSet = null,
      densityGain = 1.0
    } = options;

    let instId = ST.normalizeInstId(vec.inst ?? vec.instrument ?? vec.I ?? 254);
    const startTime = Math.max(ctx.currentTime + 0.001, audioStartTime);

    if (instId === 900 && vec.type !== "delta" && !vec.percType && Number(vec.p0 ?? 3.2) < 3.55 && harpMalletSampleBank.isInstReady(910)) {
      instId = 910;
    }

    // 0. Check Custom Plug-In Instrument Registry First
    if (customInstSynths.has(instId) && vec.type !== "delta") {
      const customFn = customInstSynths.get(instId);
      return customFn(ctx, targetNode, vec, startTime, realDuration, options);
    }

    // 1. Unpitched Percussion (900) or Dirac Delta Orchestra Punch
    if (vec.type === "delta" || instId === 900) {
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const outTarget = panner || targetNode;
      if (panner) {
        panner.pan.setValueAtTime(pan, startTime);
        panner.connect(targetNode);
      }
      if (vec.type === "melodyShape" && !vec.isPoint && instId === 900) {
        const qSteps = ST.quantizeMelodyShape(vec, gridMode);
        const sSpan = Math.max(0.02, vec.t1 - vec.t0);
        for (const st of qSteps) {
          const offR = ((st.t0 - vec.t0) / sSpan) * realDuration;
          const stepAmp = ST.evalVectorAmp(vec, st.t0);
          synthPercussionOrDelta(ctx, outTarget, null, { ...vec, p0: st.p, a0: stepAmp }, startTime + offR, stopperSet);
        }
        return;
      }
      return synthPercussionOrDelta(ctx, outTarget, panner, vec, startTime, stopperSet);
    }

    // 2. Multi-step Melody Shapes on Struck / Plucked Instruments
    const isStruckOrPluckedInst =
      instId === 100 || instId === 130 || instId === 220 || instId === 230 ||
      instId === 400 || instId === 410 || instId === 415 || instId === 420 || instId === 910;
    if (
      isStruckOrPluckedInst &&
      vec.type === "melodyShape" &&
      !vec.isPoint &&
      !vec._singleStepStrike &&
      gridMode !== "free" &&
      !vec.exactPitch
    ) {
      const qSteps = ST.quantizeMelodyShape(vec, gridMode);
      if (qSteps.length > 1) {
        const sSpan = Math.max(0.02, vec.t1 - vec.t0);
        for (const st of qSteps) {
          const offR = ((st.t0 - vec.t0) / sSpan) * realDuration;
          const stepDurR = Math.max(0.020, ((st.t1 - st.t0) / sSpan) * realDuration);
          const subVec = {
            ...vec,
            inst: instId,
            _singleStepStrike: true,
            t0: st.t0,
            t1: st.t1,
            p0: st.p,
            p1: st.p,
            a0: ST.evalVectorAmp(vec, st.t0),
            a1: ST.evalVectorAmp(vec, st.t1)
          };
          synthesizeVectorEvent(ctx, targetNode, subVec, startTime + offR, stepDurR, options);
        }
        return;
      }
    }

    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const outTarget = panner || targetNode;
    if (panner) {
      panner.pan.setValueAtTime(pan, startTime);
      panner.connect(targetNode);
    }

    const isHarpOrMalletTarget =
      instId === 220 || instId === 400 || instId === 410 || instId === 415 || instId === 910;
    const isSampledHarpMalletReady = isHarpOrMalletTarget && harpMalletSampleBank.isInstReady(instId);
    const isChoirBaroqueTarget =
      instId === 130 || instId === 230 || instId === 420 || instId === 500;
    const isSampledChoirBaroqueReady = isChoirBaroqueTarget && choirBaroqueSampleBank.isInstReady(instId);
    const isChoir = instId === 500;
    const isSampledPluckedOrChimeReady =
      (instId === 130 || instId === 230 || instId === 420) && isSampledChoirBaroqueReady;
    const isPluck = vec.type === "point" || instId === 130 || instId === 210 || instId === 220 || instId === 230;
    const isPianoOrBell = instId === 100 || instId === 400 || instId === 410 || instId === 415 || instId === 420;
    const isOrgan = instId === 150;
    const isBrass = instId === 300 || instId === 310 || instId === 320 || instId === 330;
    const isSax = instId === 260 || instId === 265;
    const isWindSampleTarget =
      instId === 101 || instId === 102 || instId === 110 || instId === 115 ||
      instId === 120 || instId === 254 || instId === 260 || instId === 265;
    const isBowedString =
      instId === 200 || instId === 205 || instId === 206 || instId === 207 || instId === 208;
    const isShortPoint = vec.type === "point" || (vec.type === "melodyShape" && vec.isPoint);
    const isRapidArticulation = Boolean(vec.isOrnament) || (!isShortPoint && realDuration < 0.095);

    const isSampledPianoReady = (instId === 100) && salamanderPiano.ready;
    const isSampledOrganReady = isOrgan && brassSampleBank.isInstReady(150);
    const isSampledBrassReady = isBrass && brassSampleBank.isInstReady(instId);
    const isSampledWindReady = isWindSampleTarget && woodwindSampleBank.isInstReady(instId);
    const isSampledBowedReady = isBowedString && stringSampleBank.isInstReady(instId);
    const isSampledPizzReady = (instId === 210) && stringSampleBank.isInstReady(210);
    const isSampledStringReady = isSampledBowedReady || isSampledPizzReady;
    const isSampledOneShot =
      isSampledPianoReady || isSampledPizzReady || isSampledHarpMalletReady || isSampledPluckedOrChimeReady;
    const isSampledHornOrWind =
      isSampledBrassReady || isSampledWindReady || isSampledStringReady ||
      isSampledOrganReady || isSampledHarpMalletReady || isSampledChoirBaroqueReady;

    let dur = Math.max(isRapidArticulation ? 0.020 : 0.06, realDuration);
    if (isRapidArticulation) {
      // Nimble Baroque tracker/damper/bow release for rapid mordents, trills, turns, grace notes & tremolos
      if (instId === 100 || instId === 130) {
        dur = Math.max(0.036, realDuration + (instId === 130 ? 0.034 : 0.044));
      } else if (instId === 210 || instId === 230 || instId === 415) {
        dur = Math.max(0.048, realDuration + 0.065);
      } else if (instId === 910 || instId === 420 || instId === 220 || instId === 400 || instId === 410) {
        const ringPad = (instId === 910 || instId === 420) ? 0.24 : instId === 220 ? 0.20 : 0.12;
        dur = Math.max(0.08, realDuration + ringPad);
      } else {
        dur = Math.max(0.020, realDuration + Math.min(0.015, realDuration * 0.36));
      }
    } else if (instId === 420) {
      dur = Math.min(4.2, Math.max(isShortPoint ? 1.35 : 0.75, realDuration + 0.95));
    } else if (instId === 220) {
      dur = Math.min(3.4, Math.max(isShortPoint ? 0.88 : 0.50, realDuration + 0.56));
    } else if (instId === 910) {
      dur = Math.min(3.0, Math.max(0.82, realDuration + 0.48));
    } else if (instId === 230) {
      dur = Math.min(2.8, Math.max(isShortPoint ? 0.68 : 0.38, realDuration + 0.42));
    } else if (instId === 130) {
      dur = Math.min(2.4, Math.max(isShortPoint ? 0.52 : 0.26, realDuration + 0.28));
    } else if (instId === 415) {
      dur = Math.min(1.8, Math.max(0.36, realDuration + 0.24));
    } else if (instId === 400 || instId === 410) {
      dur = Math.max(isShortPoint ? 0.58 : 0.28, realDuration + 0.34);
    } else if (isSampledPizzReady) {
      dur = Math.min(2.2, Math.max(0.42, realDuration + 0.28));
    } else if (isPluck && isShortPoint) {
      dur = Math.min(2.0, Math.max(0.30, realDuration * 1.35));
    } else if (isPianoOrBell) {
      dur = Math.max(isShortPoint ? 0.52 : 0.14, realDuration + 0.26);
    } else if (isChoir) {
      dur = Math.max(0.12, realDuration + (isShortPoint ? 0.085 : 0.125));
    } else if (isOrgan) {
      dur = Math.max(0.10, realDuration + 0.085);
    } else if (isSampledBowedReady) {
      const strTail = (instId === 200 || instId === 207 || instId === 208) ? 0.095 : 0.080;
      dur = Math.max(0.09, realDuration + (isShortPoint ? 0.055 : strTail));
    } else if (isSampledBrassReady) {
      dur = Math.max(0.085, realDuration + (isShortPoint ? 0.065 : 0.055));
    } else if (isSampledWindReady) {
      const windTail = (instId === 120 || instId === 115 || instId === 265) ? 0.060 : (instId === 102 ? 0.040 : 0.048);
      dur = Math.max(0.075, realDuration + (isShortPoint ? windTail + 0.010 : windTail));
    }

    let quantizedSteps = null;
    let scoreT0 = Number(vec.t0 ?? 0);
    let scoreSpan = Math.max(0.001, Number(vec.t1 ?? scoreT0 + 0.28) - scoreT0);
    if (vec.type === "melodyShape" && !vec._singleStepStrike) {
      quantizedSteps = ST.quantizeMelodyShape(vec, gridMode);
      scoreT0 = quantizedSteps[0].t0;
      scoreSpan = Math.max(0.001, quantizedSteps[quantizedSteps.length - 1].t1 - scoreT0);
    }

    const isLegato = !isPluck && !isPianoOrBell && instId !== 910 && (vec.type === "melodyShape" ? (vec.legato !== false) : Boolean(vec.legato));
    let attTime = isSampledPluckedOrChimeReady
      ? 0.002
      : isSampledHarpMalletReady
      ? (instId === 910 ? 0.003 : 0.002)
      : isSampledPizzReady
      ? 0.0025
      : (isPluck || isPianoOrBell)
      ? (isSampledPianoReady ? 0.002 : 0.004)
      : isChoir
      ? (isLegato ? Math.min(0.065, dur * 0.30) : Math.min(0.034, dur * 0.25))
      : isOrgan
      ? Math.min(0.020, dur * 0.22)
      : isSampledBowedReady
      ? (isLegato
          ? Math.min(instId === 200 ? 0.055 : (instId === 207 || instId === 208) ? 0.045 : 0.036, dur * 0.28)
          : Math.min(instId === 200 ? 0.024 : (instId === 207 || instId === 208) ? 0.018 : 0.014, dur * 0.24))
      : isSampledBrassReady
      ? (isLegato ? Math.min(0.036, dur * 0.25) : 0.005)
      : isSampledWindReady
      ? (isLegato
          ? Math.min(instId === 102 ? 0.024 : (instId === 115 || instId === 120 || instId === 265) ? 0.035 : 0.032, dur * 0.24)
          : (instId === 101 ? 0.007 : (instId === 115 || instId === 120 || instId === 265) ? 0.0055 : 0.0045))
      : (instId === 310 || instId === 102)
      ? Math.min(0.024, dur * 0.22)
      : isSax
      ? Math.min(0.032, dur * 0.24)
      : isLegato ? Math.min(0.045, dur * 0.25) : Math.min(0.020, dur * 0.25);

    if (isRapidArticulation) {
      attTime = Math.min(attTime, Math.max(0.0025, realDuration * 0.18));
    }

    let relTime = instId === 420
      ? Math.min(0.42, dur * 0.42)
      : instId === 220
      ? Math.min(0.32, dur * 0.40)
      : instId === 910
      ? Math.min(0.28, dur * 0.38)
      : instId === 230
      ? Math.min(0.24, dur * 0.36)
      : instId === 130
      ? Math.min(0.14, dur * 0.32)
      : isPianoOrBell
      ? Math.min(0.24, dur * 0.34)
      : isChoir
      ? Math.min(0.135, dur * 0.36)
      : isOrgan
      ? Math.min(0.095, dur * 0.32)
      : isSampledPizzReady
      ? Math.min(0.095, dur * 0.30)
      : isSampledBowedReady
      ? Math.min((instId === 200 || instId === 207 || instId === 208) ? 0.115 : 0.090, dur * 0.35)
      : isSampledBrassReady
      ? Math.min(instId === 300 || instId === 330 ? 0.092 : 0.068, dur * 0.34)
      : isSampledWindReady
      ? Math.min((instId === 120 || instId === 115 || instId === 265) ? 0.075 : instId === 102 ? 0.052 : 0.065, dur * 0.32)
      : isPluck ? 0.04 : Math.min(0.042, dur * 0.25);

    if (isRapidArticulation && !isHarpOrMalletTarget && instId !== 210 && instId !== 230 && instId !== 420) {
      relTime = Math.min(relTime, Math.max(0.009, Math.min(0.024, dur * 0.32)));
    }

    const skew = mutation.skew || 0;
    const detuneAmt = mutation.detune || 0;
    const formantAmt = mutation.formant || 0;
    const ombakHz = mutation.ombakHz || 0;

    const baseP0 = Number(vec.p0 ?? 4.0);
    const isRealSampleActive = isSampledPianoReady || isSampledHornOrWind;
    const hasTimbreFilterMod = formantAmt > 0.01 || skew > 0.01;

    const registerGain = isRealSampleActive
      ? (baseP0 < 3.0 ? 1.04 : 1.00)
      : (baseP0 <= 5.2 ? 1.00 : Math.max(0.65, Math.pow(0.86, baseP0 - 5.2)));
    const microSpreadScale = Math.max(0.0, Math.min(1.0, 1.0 - (baseP0 - 4.15) / 0.65));
    const isSimpleConstantNote = !quantizedSteps && (vec.type === "step" || vec.type === "point") && !(Number(vec.modDepth) > 0);

    const waves = getPeriodicWaves(ctx);
    const envGain = ctx.createGain();
    envGain.gain.value = 0.0;

    const bloomFilter = ctx.createBiquadFilter();
    bloomFilter.type = "lowpass";
    bloomFilter.Q.setValueAtTime((isRealSampleActive ? 0.50 : 0.85) + formantAmt * 7.5, startTime);

    let nSamples = 0;
    let freqCurve = null;
    let baseFreq0 = ST.pitchToFreq(baseP0);

    const instBright = instId === 310 ? 3.4 : (isSax || instId === 320 || instId === 102) ? 2.4 : 1.2;
    const minFormantFloor = isRealSampleActive
      ? 6800
      : (instId === 310 ? 2100 : isSax ? 1850 : (instId === 120 || instId === 115 || instId === 320) ? 1350 : 400);
    const nyquistLimit = Math.max(4000, ctx.sampleRate * 0.45);
    const maxAcousticCutoff = Math.min(nyquistLimit, isRealSampleActive ? 19500 : 14500);

    const rawScale = isSampledChoirBaroqueReady
      ? (instId === 230 ? 0.74 : instId === 420 ? 0.50 : instId === 130 ? 0.68 : 0.64)
      : isSampledHarpMalletReady
      ? (instId === 910 ? 0.74 : instId === 220 ? 0.74 : instId === 400 ? 0.64 : instId === 415 ? 0.60 : 0.48)
      : isSampledStringReady
      ? (instId === 200 ? 0.62 : instId === 208 ? 0.74 : instId === 207 ? 0.70 : instId === 210 ? 0.74 : 0.65)
      : isSampledOrganReady
      ? 0.62
      : isSampledBrassReady
      ? (instId === 300 ? 0.68 : instId === 330 ? 0.74 : 0.66)
      : isSampledWindReady
      ? (instId === 120 ? 0.72 : instId === 101 ? 0.68 : instId === 265 ? 0.68 : instId === 115 ? 0.66 : instId === 260 ? 0.66 : instId === 110 ? 0.64 : instId === 102 ? 0.58 : 0.68)
      : isSampledPianoReady ? 0.78 : 0.34;
    const baseScale = rawScale * registerGain * densityGain;
    const velExp = isRealSampleActive ? 1.12 : 1.28;

    if (isSimpleConstantNote) {
      const a0Norm = Math.max(0.001, Math.min(1, Number(vec.a0 ?? 80) / 100));
      const a1Norm = Math.max(0.001, Math.min(1, Number(vec.a1 ?? vec.a0 ?? 80) / 100));
      const gPeak = Math.pow(a0Norm, velExp) * baseScale;
      const gSustain = Math.pow(a1Norm, velExp) * baseScale;
      const tAttEnd = startTime + attTime;
      const tRelStart = Math.max(tAttEnd + 0.002, startTime + dur - relTime);
      const tEnd = Math.max(tRelStart + 0.004, startTime + dur);

      envGain.gain.setValueAtTime(0.0001, startTime);
      envGain.gain.linearRampToValueAtTime(Math.max(0.0002, gPeak), tAttEnd);

      if (isSampledOneShot) {
        envGain.gain.setValueAtTime(Math.max(0.0002, gPeak), tRelStart);
      } else if (isPluck) {
        const gPluckEnd = Math.max(0.0002, gPeak * Math.exp(-4.0 * Math.max(0.01, tRelStart - tAttEnd)));
        envGain.gain.exponentialRampToValueAtTime(gPluckEnd, tRelStart);
      } else if (isPianoOrBell) {
        const decayRate = instId === 100 ? 0.85 : 1.45;
        const gDecayEnd = Math.max(0.0002, gPeak * Math.exp(-decayRate * Math.max(0.01, tRelStart - tAttEnd)));
        envGain.gain.exponentialRampToValueAtTime(gDecayEnd, tRelStart);
      } else {
        envGain.gain.linearRampToValueAtTime(Math.max(0.0002, gSustain), tRelStart);
      }
      envGain.gain.linearRampToValueAtTime(0.0, tEnd);

      let cutPeak;
      if (isRealSampleActive && !hasTimbreFilterMod) {
        cutPeak = Math.min(maxAcousticCutoff, 6800 + 12700 * Math.pow(a0Norm, 0.75));
      } else {
        const cutMult0 = (isSampledOneShot ? 5.0 : 2.0) + instBright + 7.0 * Math.pow(a0Norm, 1.3) + formantAmt * 5.2 + skew * 2.5;
        cutPeak = Math.min(maxAcousticCutoff, Math.max(minFormantFloor, baseFreq0 * cutMult0));
      }

      if (!isRealSampleActive && (isBrass || isSax) && dur > 0.06) {
        bloomFilter.frequency.setValueAtTime(Math.max(minFormantFloor, cutPeak * 0.62), startTime);
        bloomFilter.frequency.linearRampToValueAtTime(cutPeak, startTime + 0.052);
      } else {
        bloomFilter.frequency.setValueAtTime(cutPeak, startTime);
      }
    } else {
      nSamples = Math.max(24, Math.min(4096, Math.ceil(dur * 160)));
      freqCurve = new Float32Array(nSamples);
      const gainCurve = new Float32Array(nSamples);
      const cutoffCurve = new Float32Array(nSamples);

      let stepIdx = 0;
      let prevF = null;

      for (let i = 0; i < nSamples; i++) {
        const u = i / (nSamples - 1);
        const s = scoreT0 + u * scoreSpan;
        const tLocal = u * dur;

        let p;
        let stepArticulation = 1.0;

        if (quantizedSteps) {
          while (stepIdx < quantizedSteps.length - 1 && s > quantizedSteps[stepIdx].t1) {
            stepIdx++;
          }
          const st = quantizedSteps[stepIdx];
          p = st.p;
          if (stepIdx > 0 && gridMode !== "free" && !vec.exactPitch) {
            const sinceStepReal = ((s - st.t0) / scoreSpan) * dur;
            if (sinceStepReal >= 0 && sinceStepReal < 0.014) {
              stepArticulation = 0.84 + 0.16 * (sinceStepReal / 0.014);
            }
          }
        } else {
          p = ST.evalVectorPitch(vec, s);
        }

        let onsetScoop = 0;
        if (!isRealSampleActive && (instId === 310 || isSax) && tLocal < 0.026) {
          const k = 1 - tLocal / 0.026;
          onsetScoop = -(isSax ? 0.013 : 0.008) * k * k;
        }

        let f = ST.pitchToFreq(p + onsetScoop);
        if (prevF !== null && quantizedSteps && gridMode !== "free" && !vec.exactPitch) {
          f = prevF + 0.78 * (f - prevF);
        }
        prevF = f;
        freqCurve[i] = f;

        let ampRaw;
        if (isSampledOneShot) {
          ampRaw = Number(vec.a0 ?? 84);
        } else if (isPluck && (!quantizedSteps || quantizedSteps.length === 1)) {
          ampRaw = Number(vec.a0 ?? 80) * Math.exp(-4.0 * tLocal);
        } else if (isPianoOrBell) {
          const baseVel = Number(vec.a0 ?? 84);
          if (instId === 100) {
            ampRaw = baseVel * (0.76 * Math.exp(-0.92 * tLocal) + 0.24 * Math.exp(-0.22 * tLocal));
          } else {
            ampRaw = baseVel * Math.exp(-1.45 * tLocal);
          }
        } else {
          ampRaw = ST.evalVectorAmp(vec, s);
        }

        const ampNorm = Math.max(0, Math.min(1, ampRaw / 100));
        let g = Math.pow(ampNorm, velExp) * baseScale * stepArticulation;
        if (tLocal < attTime) {
          const x = tLocal / Math.max(0.001, attTime);
          g *= isLegato ? Math.sin(x * Math.PI * 0.5) : x;
        } else if (dur - tLocal < relTime) {
          g *= Math.max(0, (dur - tLocal) / relTime);
        }
        gainCurve[i] = Math.max(0, g);

        if (isRealSampleActive && !hasTimbreFilterMod) {
          cutoffCurve[i] = Math.min(maxAcousticCutoff, 6800 + 12700 * Math.pow(ampNorm, 0.75));
        } else {
          const attackBloom = !isRealSampleActive && (isBrass || isSax) && tLocal < 0.055
            ? (0.58 + 0.42 * (tLocal / 0.055))
            : 1.0;
          const bloomMult = ((isSampledOneShot ? 5.0 : 2.0) + instBright + 7.0 * Math.pow(ampNorm, 1.3) + formantAmt * 5.2 + skew * 2.5) * attackBloom;
          cutoffCurve[i] = Math.min(maxAcousticCutoff, Math.max(minFormantFloor, f * bloomMult));
        }
      }
      gainCurve[nSamples - 1] = 0.0;
      baseFreq0 = freqCurve[0];

      envGain.gain.setValueCurveAtTime(gainCurve, startTime, dur);
      bloomFilter.frequency.setValueCurveAtTime(cutoffCurve, startTime, dur);
    }

    const applyOscFrequency = osc => {
      if (isSimpleConstantNote) {
        if ((instId === 310 || isSax) && dur > 0.04 && !isRapidArticulation) {
          const scoopSemis = isSax ? -0.013 : -0.008;
          osc.frequency.setValueAtTime(ST.pitchToFreq(baseP0 + scoopSemis), startTime);
          osc.frequency.exponentialRampToValueAtTime(baseFreq0, startTime + 0.026);
        } else {
          osc.frequency.setValueAtTime(baseFreq0, startTime);
        }
      } else {
        osc.frequency.setValueCurveAtTime(freqCurve, startTime, dur);
      }
    };

    bloomFilter.connect(envGain);
    envGain.connect(outTarget);

    const stopNodes = [];

    if (instId === 100) {
      const sampleMatch = salamanderPiano.getNearestBufferForContext(ctx, baseP0);
      if (sampleMatch) {
        const src = ctx.createBufferSource();
        src.buffer = sampleMatch.buffer;
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / sampleMatch.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / sampleMatch.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        src.connect(bloomFilter);
        src.start(startTime);
        src.stop(startTime + dur + 0.04);
        stopNodes.push(src);
      } else {
        const spread = 1.9 + detuneAmt * 24;
        const mix = ctx.createGain();
        mix.gain.value = 0.44;
        mix.connect(bloomFilter);
        for (const d of [-spread, 0, spread]) {
          const o = ctx.createOscillator();
          o.setPeriodicWave(waves[100]);
          o.detune.setValueAtTime(d, startTime);
          applyOscFrequency(o);
          o.connect(mix);
          o.start(startTime);
          o.stop(startTime + dur + 0.03);
          stopNodes.push(o);
        }
      }
    } else if (isSampledWindReady) {
      const midPitch = isSimpleConstantNote
        ? baseP0
        : (baseP0 * 0.55 + Number(vec.p1 ?? baseP0) * 0.45);
      const windSample = woodwindSampleBank.getNearestBufferForContext(ctx, instId, midPitch);
      if (windSample) {
        const src = ctx.createBufferSource();
        src.buffer = windSample.buffer;
        if (windSample.hasLoop) {
          src.loop = true;
          src.loopStart = windSample.loopStartSec;
          src.loopEnd = windSample.loopEndSec;
        }
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / windSample.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / windSample.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        const microCents = (((Number(vec.id || 1) * 19) % 7) - 3) * 0.25 * microSpreadScale + detuneAmt * 18;
        if (Math.abs(microCents) > 0.01) {
          src.detune.setValueAtTime(microCents, startTime);
        }
        src.connect(bloomFilter);
        const sampleOffset = (isLegato && windSample.hasLoop)
          ? Math.min(windSample.loopStartSec - 0.01, windSample.trimStartSec + 0.024)
          : windSample.trimStartSec;
        src.start(startTime, Math.max(0, sampleOffset));
        src.stop(startTime + dur + 0.04);
        stopNodes.push(src);
      }
    } else if (isSampledBrassReady || isSampledOrganReady) {
      const midPitch = isSimpleConstantNote
        ? baseP0
        : (baseP0 * 0.55 + Number(vec.p1 ?? baseP0) * 0.45);
      const brassSample = brassSampleBank.getNearestBufferForContext(ctx, instId, midPitch);
      if (brassSample) {
        const src = ctx.createBufferSource();
        src.buffer = brassSample.buffer;
        if (brassSample.hasLoop) {
          src.loop = true;
          src.loopStart = brassSample.loopStartSec;
          src.loopEnd = brassSample.loopEndSec;
        }
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / brassSample.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / brassSample.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        const microCents = isOrgan
          ? (detuneAmt * 14)
          : ((((Number(vec.id || 1) * 17) % 7) - 3) * 0.30 * microSpreadScale + detuneAmt * 18);
        if (Math.abs(microCents) > 0.01) {
          src.detune.setValueAtTime(microCents, startTime);
        }
        src.connect(bloomFilter);
        const sampleOffset = (!isOrgan && isLegato && brassSample.hasLoop)
          ? Math.min(brassSample.loopStartSec - 0.01, brassSample.trimStartSec + 0.028)
          : brassSample.trimStartSec;
        src.start(startTime, Math.max(0, sampleOffset));
        src.stop(startTime + dur + 0.04);
        stopNodes.push(src);
      }
    } else if (isSampledStringReady) {
      const midPitch = isSimpleConstantNote
        ? baseP0
        : (baseP0 * 0.55 + Number(vec.p1 ?? baseP0) * 0.45);
      const strSample = stringSampleBank.getNearestBufferForContext(ctx, instId, midPitch);
      if (strSample) {
        const src = ctx.createBufferSource();
        src.buffer = strSample.buffer;
        if (strSample.hasLoop && instId !== 210) {
          src.loop = true;
          src.loopStart = strSample.loopStartSec;
          src.loopEnd = strSample.loopEndSec;
        }
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / strSample.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / strSample.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        const microCents = instId === 210
          ? 0
          : ((((Number(vec.id || 1) * 13) % 7) - 3) * 0.25 * microSpreadScale + detuneAmt * 18);
        if (Math.abs(microCents) > 0.01) {
          src.detune.setValueAtTime(microCents, startTime);
        }
        src.connect(bloomFilter);
        const sampleOffset = (instId !== 210 && isLegato && strSample.hasLoop)
          ? Math.min(strSample.loopStartSec - 0.01, strSample.trimStartSec + 0.028)
          : strSample.trimStartSec;
        src.start(startTime, Math.max(0, sampleOffset));
        src.stop(startTime + dur + 0.04);
        stopNodes.push(src);
      }
    } else if (isSampledHarpMalletReady) {
      const colorSample = harpMalletSampleBank.getNearestBufferForContext(ctx, instId, baseP0);
      if (colorSample) {
        const src = ctx.createBufferSource();
        src.buffer = colorSample.buffer;
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / colorSample.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / colorSample.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        if (detuneAmt > 0.005) {
          src.detune.setValueAtTime(detuneAmt * 16, startTime);
        }
        src.connect(bloomFilter);
        src.start(startTime, colorSample.trimStartSec);
        src.stop(startTime + dur + 0.04);
        stopNodes.push(src);
      }
    } else if (isSampledChoirBaroqueReady) {
      const midPitch = isSimpleConstantNote
        ? baseP0
        : (baseP0 * 0.55 + Number(vec.p1 ?? baseP0) * 0.45);
      const cbSample = choirBaroqueSampleBank.getNearestBufferForContext(ctx, instId, midPitch);
      if (cbSample) {
        const src = ctx.createBufferSource();
        src.buffer = cbSample.buffer;
        if (cbSample.hasLoop && instId === 500) {
          src.loop = true;
          src.loopStart = cbSample.loopStartSec;
          src.loopEnd = cbSample.loopEndSec;
        }
        if (isSimpleConstantNote) {
          src.playbackRate.setValueAtTime(
            Math.max(0.125, Math.min(8.0, baseFreq0 / cbSample.freqRoot)),
            startTime
          );
        } else {
          const rateCurve = new Float32Array(nSamples);
          for (let i = 0; i < nSamples; i++) {
            rateCurve[i] = Math.max(0.125, Math.min(8.0, freqCurve[i] / cbSample.freqRoot));
          }
          src.playbackRate.setValueCurveAtTime(rateCurve, startTime, dur);
        }
        const microCents = instId === 500
          ? ((((Number(vec.id || 1) * 23) % 9) - 4) * 0.25 * microSpreadScale + detuneAmt * 16)
          : (detuneAmt * 16);
        if (Math.abs(microCents) > 0.01) {
          src.detune.setValueAtTime(microCents, startTime);
        }
        const sampleOffset = (instId === 500 && isLegato && cbSample.hasLoop)
          ? Math.min(cbSample.loopStartSec - 0.01, cbSample.trimStartSec + 0.030)
          : cbSample.trimStartSec;
        if (instId === 420) {
          const chimeHp = ctx.createBiquadFilter();
          chimeHp.type = "highpass";
          chimeHp.frequency.setValueAtTime(Math.min(nyquistLimit, Math.max(65, baseFreq0 * 0.78)), startTime);
          chimeHp.Q.setValueAtTime(0.707, startTime);
          src.connect(chimeHp);
          chimeHp.connect(bloomFilter);
          src.start(startTime, Math.max(0, sampleOffset));
          src.stop(startTime + dur + 0.04);
          stopNodes.push(src);

          const fundOsc = ctx.createOscillator();
          fundOsc.type = "sine";
          applyOscFrequency(fundOsc);
          const fundGain = ctx.createGain();
          fundGain.gain.setValueAtTime(0.14, startTime);
          fundGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(dur, 1.15));
          fundOsc.connect(fundGain);
          fundGain.connect(bloomFilter);
          fundOsc.start(startTime);
          fundOsc.stop(startTime + Math.min(dur, 1.18));
          stopNodes.push(fundOsc);
        } else {
          src.connect(bloomFilter);
          src.start(startTime, Math.max(0, sampleOffset));
          src.stop(startTime + dur + 0.04);
          stopNodes.push(src);
        }
      }
    } else if (instId === 910) {
      return synthPercussionOrDelta(ctx, outTarget, panner, { ...vec, p0: Math.min(3.5, baseP0) }, startTime, stopperSet);
    } else if (instId === 500) {
      const mix = ctx.createGain();
      mix.gain.value = 0.42;
      const f1 = ctx.createBiquadFilter();
      f1.type = "peaking";
      f1.frequency.setValueAtTime(750 + formantAmt * 350, startTime);
      f1.Q.setValueAtTime(2.1, startTime);
      f1.gain.setValueAtTime(6.5, startTime);

      const f2 = ctx.createBiquadFilter();
      f2.type = "peaking";
      f2.frequency.setValueAtTime(1180 + formantAmt * 450, startTime);
      f2.Q.setValueAtTime(2.3, startTime);
      f2.gain.setValueAtTime(4.8, startTime);

      mix.connect(f1);
      f1.connect(f2);
      f2.connect(bloomFilter);
      for (const d of [-1.8, 0, 1.8]) {
        const o = ctx.createOscillator();
        o.setPeriodicWave(waves[500]);
        o.detune.setValueAtTime(d * microSpreadScale + detuneAmt * 16, startTime);
        applyOscFrequency(o);
        o.connect(mix);
        o.start(startTime);
        o.stop(startTime + dur + 0.03);
        stopNodes.push(o);
      }
    } else if (instId === 150) {
      const mix = ctx.createGain();
      mix.gain.value = 0.46;
      mix.connect(bloomFilter);
      for (const d of [-0.6, 0.6]) {
        const o = ctx.createOscillator();
        o.setPeriodicWave(waves[150]);
        o.detune.setValueAtTime(d + detuneAmt * 12, startTime);
        applyOscFrequency(o);
        o.connect(mix);
        o.start(startTime);
        o.stop(startTime + dur + 0.03);
        stopNodes.push(o);
      }
    } else if (instId === 220 || instId === 130 || instId === 230) {
      const mix = ctx.createGain();
      mix.gain.value = instId === 130 ? 0.44 : 0.48;
      mix.connect(bloomFilter);
      const waveTable = waves[instId] || waves[100];
      for (const d of [-1.4, 1.4]) {
        const o = ctx.createOscillator();
        o.setPeriodicWave(waveTable);
        o.detune.setValueAtTime(d + detuneAmt * 14, startTime);
        applyOscFrequency(o);
        o.connect(mix);
        o.start(startTime);
        o.stop(startTime + dur + 0.03);
        stopNodes.push(o);
      }
    } else if (instId === 254 || instId === 101 || instId === 102) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(waves[instId] || waves[254]);
      applyOscFrequency(osc);
      osc.connect(bloomFilter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
      stopNodes.push(osc);
    } else if (instId === 110 || instId === 115 || instId === 120 || instId === 260 || instId === 265) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(waves[instId] || waves[110]);
      applyOscFrequency(osc);
      const form = ctx.createBiquadFilter();
      form.type = "peaking";
      const fFreq = instId === 120 ? 495 : instId === 265 ? 585 : instId === 260 ? 840 : instId === 115 ? 930 : 1450;
      form.frequency.setValueAtTime(fFreq + formantAmt * 600, startTime);
      form.Q.setValueAtTime(2.4, startTime);
      form.gain.setValueAtTime(7.2, startTime);
      osc.connect(form);
      form.connect(bloomFilter);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.03);
      stopNodes.push(osc);
    } else if (isBowedString || instId === 210) {
      const spread = 3.2 + detuneAmt * 20;
      const mix = ctx.createGain();
      mix.gain.value = 0.36;
      mix.connect(bloomFilter);
      for (const d of [-spread, 0, spread]) {
        const o = ctx.createOscillator();
        if (instId === 210) o.type = "triangle";
        else o.setPeriodicWave(waves[200]);
        o.detune.setValueAtTime(d, startTime);
        applyOscFrequency(o);
        o.connect(mix);
        o.start(startTime);
        o.stop(startTime + dur + 0.03);
        stopNodes.push(o);
      }
    } else if (isBrass) {
      const velNorm = Math.max(0.15, Math.min(1.0, Number(vec.a0 ?? 82) / 100));
      const preDrive = ctx.createGain();
      preDrive.gain.value = 0.45 + 0.55 * velNorm;
      const shaper = ctx.createWaveShaper();
      shaper.curve = BRASS_DRIVE_CURVE;
      const bell = ctx.createBiquadFilter();
      bell.type = "peaking";
      const bFreq = instId === 310 ? 1320 : instId === 320 ? 640 : instId === 330 ? 285 : 520;
      bell.frequency.setValueAtTime(bFreq + formantAmt * 600, startTime);
      bell.Q.setValueAtTime(1.8, startTime);
      bell.gain.setValueAtTime(6.0, startTime);
      preDrive.connect(shaper);
      shaper.connect(bell);
      bell.connect(bloomFilter);

      for (const d of [-1.5, 1.5]) {
        const osc = ctx.createOscillator();
        osc.setPeriodicWave(waves[instId] || waves[300]);
        osc.detune.setValueAtTime(d + detuneAmt * 14, startTime);
        applyOscFrequency(osc);
        const og = ctx.createGain();
        og.gain.value = 0.52;
        osc.connect(og);
        og.connect(preDrive);
        osc.start(startTime);
        osc.stop(startTime + dur + 0.03);
        stopNodes.push(osc);
      }
    } else if (instId === 400 || instId === 410 || instId === 415 || instId === 420) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      o1.type = instId === 415 ? "triangle" : "sine";
      o2.type = "sine";
      const overtoneRatio = (instId === 415 ? 3.008 : (instId === 410 || instId === 420) ? 2.756 : 3.998) + detuneAmt * 1.45 + skew * 0.7;
      applyOscFrequency(o1);
      if (isSimpleConstantNote) {
        o2.frequency.setValueAtTime(Math.min(15500, baseFreq0 * overtoneRatio), startTime);
      } else {
        const bellFreq = new Float32Array(nSamples);
        for (let i = 0; i < nSamples; i++) {
          bellFreq[i] = Math.min(15500, freqCurve[i] * overtoneRatio);
        }
        o2.frequency.setValueCurveAtTime(bellFreq, startTime, dur);
      }
      const g1 = ctx.createGain();
      g1.gain.value = 0.82;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(instId === 415 ? 0.24 : 0.30, startTime);
      g2.gain.exponentialRampToValueAtTime(0.002, startTime + Math.min(dur, instId === 415 ? 0.18 : instId === 420 ? 0.85 : 0.45));
      o1.connect(g1);
      g1.connect(bloomFilter);
      o2.connect(g2);
      g2.connect(bloomFilter);
      o1.start(startTime);
      o2.start(startTime);
      o1.stop(startTime + dur + 0.03);
      o2.stop(startTime + dur + 0.03);
      stopNodes.push(o1, o2);
    }

    // Timbre Mutation Inharmonic / Metallic Layer
    if ((skew > 0.02 || detuneAmt > 0.02) && instId !== 400 && instId !== 410 && instId !== 415 && instId !== 420) {
      const mutOsc = ctx.createOscillator();
      mutOsc.type = skew > 0.5 ? "sawtooth" : "sine";
      const ratio = 1.5 + detuneAmt * 1.6415 + skew * 1.236;
      if (isSimpleConstantNote) {
        mutOsc.frequency.setValueAtTime(Math.min(15500, baseFreq0 * ratio), startTime);
      } else {
        const mf = new Float32Array(nSamples);
        for (let i = 0; i < nSamples; i++) mf[i] = Math.min(15500, freqCurve[i] * ratio);
        mutOsc.frequency.setValueCurveAtTime(mf, startTime, dur);
      }
      const mg = ctx.createGain();
      mg.gain.value = Math.min(0.30, (skew + detuneAmt) * 0.20);
      mutOsc.connect(mg);
      mg.connect(bloomFilter);
      mutOsc.start(startTime);
      mutOsc.stop(startTime + dur + 0.03);
      stopNodes.push(mutOsc);
    }

    // Balinese Ombak Shimmer Layer
    if (ombakHz > 0.15) {
      const ombOsc = ctx.createOscillator();
      const ombGain = ctx.createGain();
      if (waves[instId]) ombOsc.setPeriodicWave(waves[instId]);
      else ombOsc.type = "sine";
      if (isSimpleConstantNote) {
        ombOsc.frequency.setValueAtTime(baseFreq0 + ombakHz, startTime);
      } else {
        const ombFreq = new Float32Array(nSamples);
        for (let i = 0; i < nSamples; i++) ombFreq[i] = freqCurve[i] + ombakHz;
        ombOsc.frequency.setValueCurveAtTime(ombFreq, startTime, dur);
      }
      ombGain.gain.value = 0.52;
      ombOsc.connect(ombGain);
      ombGain.connect(bloomFilter);
      ombOsc.start(startTime);
      ombOsc.stop(startTime + dur + 0.03);
      stopNodes.push(ombOsc);
    }

    if (stopNodes.length) {
      const cleanupVoiceGraph = () => {
        try { envGain.disconnect(); } catch (_) {}
        try { if (panner) panner.disconnect(); } catch (_) {}
      };
      if (stopperSet) {
        const stopper = () => {
          for (const n of stopNodes) {
            try { n.stop(); n.disconnect(); } catch (_) {}
          }
          cleanupVoiceGraph();
        };
        stopperSet.add(stopper);
        stopNodes[0].onended = () => {
          stopperSet.delete(stopper);
          cleanupVoiceGraph();
        };
      } else {
        stopNodes[0].onended = cleanupVoiceGraph;
      }
    }
  }

  // ==========================================================================
  // 5. LIVE WEB AUDIO ENGINE, LOOKAHEAD TRANSPORT SCHEDULER & AUDITIONER
  // ==========================================================================
  const liveAudio = {
    ctx: null,
    analyser: null,
    bus: null,
    activeStoppers: new Set(),
    schedQueue: [],
    schedCursor: 0,
    schedTimer: null,

    init() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") this.ctx.resume();
        salamanderPiano.startLoading(this.ctx);
        brassSampleBank.startLoading(this.ctx);
        woodwindSampleBank.startLoading(this.ctx);
        stringSampleBank.startLoading(this.ctx);
        harpMalletSampleBank.startLoading(this.ctx);
        choirBaroqueSampleBank.startLoading(this.ctx);
        return;
      }
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.analyser.smoothingTimeConstant = 0.78;
      this.bus = createMasterBus(this.ctx, this.analyser, ST.state.masterVol, ST.state.hallReverb, false);
      this.analyser.connect(this.ctx.destination);
      salamanderPiano.startLoading(this.ctx);
      brassSampleBank.startLoading(this.ctx);
      woodwindSampleBank.startLoading(this.ctx);
      stringSampleBank.startLoading(this.ctx);
      harpMalletSampleBank.startLoading(this.ctx);
      choirBaroqueSampleBank.startLoading(this.ctx);
    },

    setMasterVolume(vol) {
      ST.state.masterVol = Math.max(0, Math.min(1, Number(vol)));
      if (this.bus) this.bus.master.gain.value = ST.state.masterVol;
    },

    setHallReverb(rev) {
      ST.state.hallReverb = Math.max(0, Math.min(0.95, Number(rev)));
      if (this.bus) {
        this.bus.dry.gain.value = 1 - ST.state.hallReverb * 0.28;
        this.bus.wet.gain.value = ST.state.hallReverb * 0.82;
      }
    },

    stopAllVoices() {
      if (this.schedTimer) {
        clearInterval(this.schedTimer);
        this.schedTimer = null;
      }
      this.schedQueue = [];
      this.schedCursor = 0;
      for (const stopFn of this.activeStoppers) {
        try { stopFn(); } catch (_) {}
      }
      this.activeStoppers.clear();
    }
  };

  let activeTimeMap = ST.buildTempoTimeMap(ST.state.scoreDuration);

  function getActiveTimeMap() {
    return activeTimeMap;
  }

  function pumpPlaybackSchedule() {
    const state = ST.state;
    if (!state.isPlaying || !liveAudio.ctx) return;
    const elapsedReal = Math.max(0, liveAudio.ctx.currentTime - state.playStartAudioTime) + state.playOffsetRealSec;
    const horizonReal = elapsedReal + 1.85;
    const urgentReal = elapsedReal + 0.40;
    const queue = liveAudio.schedQueue;
    let scheduledThisPump = 0;

    while (liveAudio.schedCursor < queue.length) {
      const item = queue[liveAudio.schedCursor];
      if (item.r0 > horizonReal) break;
      if (scheduledThisPump >= 160 && item.r0 > urgentReal) break;
      liveAudio.schedCursor++;

      const audioWhen = state.playStartAudioTime + (item.r0 - state.playOffsetRealSec);
      if (audioWhen + item.realDur < liveAudio.ctx.currentTime - 0.04) continue;

      try {
        synthesizeVectorEvent(liveAudio.ctx, liveAudio.bus.input, item.vec, audioWhen, item.realDur, {
          pan: ST.VOICE_META[item.vIdx].pan,
          mutation: state.mutation,
          gridMode: state.pitchGrid,
          stopperSet: liveAudio.activeStoppers,
          densityGain: item.densityGain ?? 1.0
        });
        scheduledThisPump++;
      } catch (noteErr) {
        console.warn("Skipped live note during playback:", noteErr);
      }
    }
  }

  function startPlayback(fromConductorSec = ST.state.currentConductorScoreSec) {
    const state = ST.state;
    liveAudio.init();
    liveAudio.stopAllVoices();

    activeTimeMap = ST.buildTempoTimeMap(state.scoreDuration);
    const startScore = fromConductorSec >= state.scoreDuration - 0.05 ? 0 : Math.max(0, fromConductorSec);
    const startReal = activeTimeMap.scoreToReal(startScore);
    const now = liveAudio.ctx.currentTime + 0.025;

    state.isPlaying = true;
    state.playStartAudioTime = now;
    state.playOffsetRealSec = startReal;
    state.currentConductorScoreSec = startScore;

    const allAudible = [];
    const queue = [];
    for (const vec of state.vectors) {
      const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
      if (!ST.isVoiceAudible(vIdx)) continue;
      const lambda = Math.max(0.1, Number(state.voices[vIdx].lambda ?? 1.0));

      const durScore = (vec.isPoint || vec.type === "point" || vec.type === "delta")
        ? Math.max(0.14, Number(vec.noteDur ?? 0.28))
        : Math.max(0.018, Number(vec.t1 ?? vec.t0 + 0.25) - Number(vec.t0 ?? 0));

      const condT0 = Number(vec.t0 ?? 0) / lambda;
      const condT1 = (Number(vec.t0 ?? 0) + durScore) / lambda;
      if (condT0 >= state.scoreDuration) continue;

      const r0 = activeTimeMap.scoreToReal(condT0);
      const r1 = activeTimeMap.scoreToReal(Math.min(state.scoreDuration + 2, condT1));
      const item = { vec, vIdx, r0, realDur: Math.max(0.018, r1 - r0) };
      allAudible.push(item);

      if (condT1 > startScore && r0 >= startReal - 0.01) {
        queue.push(item);
      }
    }

    annotateEnsembleDensity(allAudible, activeTimeMap.totalRealSec);
    if (liveAudio.bus) {
      liveAudio.bus.input.gain.value = computeScoreHeadroomGain(allAudible, activeTimeMap.totalRealSec);
    }

    queue.sort((a, b) => a.r0 - b.r0);
    liveAudio.schedQueue = queue;
    liveAudio.schedCursor = 0;
    pumpPlaybackSchedule();
    liveAudio.schedTimer = setInterval(pumpPlaybackSchedule, 90);

    if (typeof ST.updatePlayButtons === "function") ST.updatePlayButtons();
  }

  function pausePlayback() {
    if (!ST.state.isPlaying) return;
    liveAudio.stopAllVoices();
    ST.state.isPlaying = false;
    if (typeof ST.updatePlayButtons === "function") ST.updatePlayButtons();
  }

  function stopPlayback(resetToZero = true) {
    liveAudio.stopAllVoices();
    ST.state.isPlaying = false;
    if (resetToZero) ST.state.currentConductorScoreSec = 0;
    if (typeof ST.updatePlayButtons === "function") ST.updatePlayButtons();
  }

  function auditionShape(vec, silentToast = false) {
    if (!vec) return;
    const state = ST.state;
    liveAudio.init();
    if (!state.isPlaying && liveAudio.bus) {
      liveAudio.bus.input.gain.value = 0.96;
    }

    const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
    const lambda = Math.max(0.1, Number(state.voices[vIdx].lambda ?? 1.0));
    const rawDur = (vec.isPoint || vec.type === "point" || vec.type === "delta")
      ? Math.max(0.18, Number(vec.noteDur ?? 0.32))
      : Math.max(0.12, Number(vec.t1 ?? vec.t0 + 0.3) - Number(vec.t0 ?? 0));
    const realDur = rawDur / lambda;

    synthesizeVectorEvent(liveAudio.ctx, liveAudio.bus.input, vec, liveAudio.ctx.currentTime + 0.015, realDur, {
      pan: ST.VOICE_META[vIdx].pan,
      mutation: state.mutation,
      gridMode: state.pitchGrid,
      stopperSet: liveAudio.activeStoppers
    });

    state.auditionAnim = {
      vecId: vec.id,
      startRealMs: performance.now(),
      durMs: realDur * 1000
    };
    if (!silentToast && typeof ST.showToast === "function") {
      ST.showToast(`Auditioning (${state.pitchGrid}) • ${ST.formatPitchLabel(vec.p0, state.pitchGrid)}`);
    }
  }

  function previewQuickNote(p, instId, vIdx = 0) {
    liveAudio.init();
    if (!ST.state.isPlaying && liveAudio.bus) {
      liveAudio.bus.input.gain.value = 0.96;
    }
    const dummy = ST.makeShape(0, {
      voice: vIdx,
      inst: instId,
      isPoint: true,
      noteDur: 0.22,
      p0: p,
      p1: p,
      a0: 82
    });
    synthesizeVectorEvent(liveAudio.ctx, liveAudio.bus.input, dummy, liveAudio.ctx.currentTime + 0.008, 0.22, {
      pan: ST.VOICE_META[vIdx].pan,
      stopperSet: liveAudio.activeStoppers
    });
  }

  // ==========================================================================
  // 6. EXPORT PUBLIC AUDIO & TRANSPORT API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    getNoiseBuffer,
    getHallImpulseBuffer,
    getPeriodicWaves,
    calibrateSampleFundamentalFreq,
    salamanderPiano,
    brassSampleBank,
    woodwindSampleBank,
    stringSampleBank,
    harpMalletSampleBank,
    choirBaroqueSampleBank,
    ensureScoreSamplesLoaded,
    computeScoreHeadroomGain,
    annotateEnsembleDensity,
    createMasterBus,
    registerInstrument,
    synthPercussionOrDelta,
    synthesizeVectorEvent,
    liveAudio,
    getActiveTimeMap,
    pumpPlaybackSchedule,
    startPlayback,
    pausePlayback,
    stopPlayback,
    auditionShape,
    previewQuickNote
  });

  // Silently pre-stream & decode all 6 HD Orchestral Sample Banks in the background on boot
  setTimeout(() => {
    try {
      if (typeof OfflineAudioContext !== "undefined") {
        const bgDecodeCtx = new OfflineAudioContext(2, 128, 44100);
        salamanderPiano.startLoading(bgDecodeCtx);
        brassSampleBank.startLoading(bgDecodeCtx);
        woodwindSampleBank.startLoading(bgDecodeCtx);
        stringSampleBank.startLoading(bgDecodeCtx);
        harpMalletSampleBank.startLoading(bgDecodeCtx);
        choirBaroqueSampleBank.startLoading(bgDecodeCtx);
      }
    } catch (_) {}
  }, 120);

  ST.loadedModules["instruments-dsp.js"] = true;
})();
