/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 3: SHOWCASE COMPOSITIONS & PRESET LIBRARY
 * File: presets.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Houses all 8 orchestral, Melody Shaper, rubato/accelerando, and
 *      xenharmonic/non-octave showcase compositions outside the core UI/DSP.
 *   2. Provides `loadPreset(key)` to populate studio state, tuning grid,
 *      reverb, poly-tempo voices, rubato curve, and vectors cleanly.
 *   3. Provides `registerPreset(key, builderFn)` so future preset packs can
 *      plug in without modifying core studio code.
 * ============================================================================
 */
(function initPresetsModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  const { p12, makeShape, TRITAVE_LOG2 } = ST;

  // ==========================================================================
  // 1. ORIGINAL STUDIO SHOWCASES (1–6)
  // ==========================================================================
  function buildRhapsodyPianoPreset() {
    const vecs = [];
    let id = 1;

    // 1. Opening Low Chalumeau Clarinet Trill (0.0s -> 0.90s)
    vecs.push(makeShape(id++, {
      voice: 0, inst: 254,
      t0: 0.0, t1: 0.90,
      p0: p12(3, 5), p1: p12(3, 5),
      a0: 50, a1: 68,
      hasWarble: true, warbleDepth: 0.075, warbleRate: 10.2, warbleSign: 1,
      quantizeGrain: 0.032
    }));

    // 2. Iconic Sweeping Clarinet Ramp Slide (F3 -> Bb5, 0.90s -> 2.65s)
    vecs.push({
      id: id++, type: "ramp", voice: 0, inst: 254,
      t0: 0.90, t1: 2.65,
      p0: p12(3, 5), p1: p12(5, 10),
      a0: 68, a1: 98, legato: true
    });

    // 3. Crown Bb5 -> F5 Bezier Sigh on Clarinet (2.65s -> 4.10s)
    vecs.push(makeShape(id++, {
      voice: 0, inst: 254,
      t0: 2.65, t1: 4.10,
      p0: p12(5, 10), p1: p12(5, 5),
      a0: 96, a1: 70,
      hasBezier: true, bezierT: 3.25, bezierP: p12(5, 11),
      hasWarble: true, warbleDepth: 0.018, warbleRate: 5.2, warbleSign: 1
    }));

    // 4. Yamaha C5 Grand Piano (100) Solo Jazz-Concert Chords & Bezier Arches (4.2s -> 17.7s)
    const chordProg = [
      [4.2,  1.6, [p12(2, 10), p12(3, 10), p12(4, 2), p12(4, 5), p12(4, 9)]],
      [6.0,  1.6, [p12(2, 10), p12(3, 10), p12(4, 1), p12(4, 5), p12(4, 8)]],
      [7.8,  1.6, [p12(2, 5),  p12(3, 5),  p12(3, 9), p12(4, 3), p12(4, 7)]],
      [9.6,  1.8, [p12(2, 10), p12(3, 10), p12(4, 2), p12(4, 7), p12(4, 9)]],
      [11.6, 1.6, [p12(2, 3),  p12(3, 3),  p12(3, 10), p12(4, 3), p12(4, 7)]],
      [13.4, 1.6, [p12(2, 5),  p12(3, 5),  p12(4, 0), p12(4, 3), p12(4, 9)]],
      [15.2, 2.5, [p12(1, 10), p12(2, 10), p12(3, 5), p12(4, 2), p12(4, 5), p12(4, 10)]]
    ];

    for (const [t, dur, notes] of chordProg) {
      notes.forEach((pVal, idx) => {
        const roll = idx * 0.022;
        vecs.push(makeShape(id++, {
          voice: 1, inst: 100,
          t0: t + roll, t1: t + dur,
          p0: pVal, p1: pVal,
          a0: idx === notes.length - 1 ? 88 : 76,
          a1: 52
        }));
      });
    }

    vecs.push(makeShape(id++, {
      voice: 1, inst: 100,
      t0: 4.55, t1: 5.85,
      p0: p12(4, 10), p1: p12(5, 10),
      a0: 78, a1: 92,
      hasBezier: true, bezierT: 5.15, bezierP: p12(5, 14),
      quantizeGrain: 0.11
    }));

    vecs.push(makeShape(id++, {
      voice: 1, inst: 100,
      t0: 8.05, t1: 9.45,
      p0: p12(5, 9), p1: p12(4, 10),
      a0: 88, a1: 74,
      hasBezier: true, bezierT: 8.70, bezierP: p12(5, 3),
      quantizeGrain: 0.105
    }));

    // Clarinet & Warm Strings rejoinder over Piano finale (11.6s -> 17.6s)
    vecs.push(makeShape(id++, {
      voice: 0, inst: 254,
      t0: 11.6, t1: 15.0,
      p0: p12(4, 7), p1: p12(5, 2),
      a0: 72, a1: 90,
      hasBezier: true, bezierT: 13.3, bezierP: p12(5, 6),
      quantizeGrain: 0.18
    }));
    vecs.push(makeShape(id++, {
      voice: 2, inst: 200,
      t0: 11.6, t1: 17.6,
      p0: p12(3, 10), p1: p12(4, 5),
      a0: 48, a1: 82,
      hasBezier: true, bezierT: 14.5, bezierP: p12(4, 2),
      quantizeGrain: 0.25
    }));
    vecs.push({
      id: id++, type: "point", voice: 3, inst: 900,
      t0: 15.2, t1: 15.5, p0: p12(2, 10), p1: p12(2, 10), a0: 88, a1: 30
    });

    return {
      scoreDuration: 18.5,
      pitchGrid: "12-EDO",
      hallReverb: 0.36,
      voices: [
        { defaultInst: 254, lambda: 1.0 },
        { defaultInst: 100, lambda: 1.0 },
        { defaultInst: 200, lambda: 1.0 },
        { defaultInst: 900, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.86 },
        { t: 2.6, mult: 0.96 },
        { t: 4.2, mult: 1.02 },
        { t: 14.5, mult: 0.95 },
        { t: 18.5, mult: 0.80 }
      ],
      vectors: vecs
    };
  }

  function buildSpectralDawnPreset() {
    const vecs = [];
    let id = 1;

    vecs.push(makeShape(id++, {
      voice: 0, inst: 101,
      t0: 0.4, t1: 4.2,
      p0: p12(4, 2), p1: p12(4, 9),
      a0: 56, a1: 88,
      hasBezier: true, bezierT: 2.2, bezierP: p12(5, 4),
      hasWarble: true, warbleDepth: 0.018, warbleRate: 5.4,
      quantizeGrain: 0.14
    }));

    vecs.push(makeShape(id++, {
      voice: 0, inst: 110,
      t0: 4.5, t1: 8.4,
      p0: p12(4, 11), p1: p12(4, 2),
      a0: 82, a1: 60,
      hasBezier: true, bezierT: 6.4, bezierP: p12(5, 2),
      hasWarble: true, warbleDepth: 0.015, warbleRate: 5.2,
      quantizeGrain: 0.15
    }));

    for (const [t, s] of [[0.4, 2], [1.2, 9], [2.0, 14], [2.8, 18], [4.5, 7], [5.3, 11], [6.1, 14], [6.9, 21]]) {
      vecs.push(makeShape(id++, {
        voice: 1, inst: 100, isPoint: true, noteDur: 0.75,
        t0: t, t1: t, p0: p12(3, s), p1: p12(3, s), a0: 76
      }));
    }

    vecs.push(makeShape(id++, {
      voice: 2, inst: 200,
      t0: 0.4, t1: 8.6,
      p0: p12(3, 2), p1: p12(3, 9),
      a0: 46, a1: 74,
      hasBezier: true, bezierT: 4.5, bezierP: p12(3, 7),
      quantizeGrain: 0.35
    }));

    for (const s of [2, 9, 14, 18, 21]) {
      vecs.push(makeShape(id++, {
        voice: 1, inst: 100,
        t0: 8.8, t1: 11.5,
        p0: p12(3, s), p1: p12(3, s), a0: 86, a1: 48
      }));
    }

    return {
      scoreDuration: 12.5,
      pitchGrid: "12-EDO",
      hallReverb: 0.42,
      voices: [
        { defaultInst: 101, lambda: 1.0 },
        { defaultInst: 100, lambda: 1.0 },
        { defaultInst: 200, lambda: 1.0 },
        { defaultInst: 900, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.90 },
        { t: 4.5, mult: 1.05 },
        { t: 12.5, mult: 0.82 }
      ],
      vectors: vecs
    };
  }

  function buildMountainKingPreset() {
    const motif = [
      [0.0, 0.45, -1], [0.5, 0.45, 1], [1.0, 0.45, 2], [1.5, 0.45, 4],
      [2.0, 0.45, 6],  [2.5, 0.45, 2], [3.0, 0.90, 6],
      [4.0, 0.45, 5],  [4.5, 0.45, 1], [5.0, 0.90, 5],
      [6.0, 0.45, 4],  [6.5, 0.45, 0], [7.0, 0.90, 4],
      [8.0, 0.45, -1], [8.5, 0.45, 1], [9.0, 0.45, 2], [9.5, 0.45, 4],
      [10.0, 0.45, 6], [10.5, 0.45, 2], [11.0, 0.45, 6], [11.5, 0.45, 11],
      [12.0, 0.45, 9], [12.5, 0.45, 6], [13.0, 0.45, 2], [13.5, 0.45, 6],
      [14.0, 1.60, 9]
    ];
    const vecs = [];
    let id = 1;

    for (const [bt, dur, semi] of motif) {
      const t = bt * 0.5;
      vecs.push({
        id: id++, type: "point", voice: 0, inst: 210,
        t0: t, t1: t + dur * 0.48, p0: p12(3, semi), p1: p12(3, semi), a0: 54, a1: 20
      });
      if (bt % 2 === 0) {
        vecs.push({
          id: id++, type: "point", voice: 3, inst: 900,
          t0: t, t1: t + 0.3, p0: p12(2, -1), p1: p12(2, -1), a0: 48, a1: 15
        });
      }
    }

    for (const [bt, dur, semi] of motif) {
      const t = 8.2 + bt * 0.5;
      vecs.push({
        id: id++, type: "step", voice: 0, inst: 254,
        t0: t, t1: t + dur * 0.46, p0: p12(4, semi), p1: p12(4, semi), a0: 88, a1: 84
      });
      vecs.push(makeShape(id++, {
        voice: 1, inst: 100, isPoint: true, noteDur: dur * 0.5,
        t0: t, t1: t, p0: p12(3, semi), p1: p12(3, semi), a0: 92
      }));
      if (bt % 2 === 0) {
        vecs.push({
          id: id++, type: "step", voice: 2, inst: 300,
          t0: t, t1: t + 0.44, p0: p12(3, bt % 4 === 0 ? -1 : 6), p1: p12(3, bt % 4 === 0 ? -1 : 6), a0: 86, a1: 80
        });
        vecs.push({
          id: id++, type: "point", voice: 3, inst: 900,
          t0: t, t1: t + 0.35, p0: p12(2, 11), p1: p12(2, 11), a0: 92, a1: 30
        });
      }
    }

    vecs.push({
      id: id++, type: "delta", voice: 3, inst: 900,
      t0: 15.2, t1: 15.4, p0: p12(4, 11), p1: p12(4, 11), a0: 100, a1: 100
    });

    return {
      scoreDuration: 17.0,
      pitchGrid: "12-EDO",
      hallReverb: 0.38,
      voices: [
        { defaultInst: 254, lambda: 1.0 },
        { defaultInst: 100, lambda: 1.0 },
        { defaultInst: 300, lambda: 1.0 },
        { defaultInst: 900, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.72 },
        { t: 8.0, mult: 1.12 },
        { t: 14.5, mult: 1.72 },
        { t: 17.0, mult: 1.85 }
      ],
      vectors: vecs
    };
  }

  function buildMorningMoodPreset() {
    const phrase = [
      [0.0, 0.55, 11], [0.6, 0.55, 9], [1.2, 0.55, 7], [1.8, 0.55, 6],
      [2.4, 0.55, 4],  [3.0, 0.55, 6], [3.6, 0.55, 7], [4.2, 0.55, 9],
      [4.8, 0.55, 7],  [5.4, 0.55, 9], [6.0, 1.35, 11]
    ];
    const vecs = [];
    let id = 1;

    for (const [t, d, s] of phrase) {
      vecs.push({
        id: id++, type: d > 1 ? "wave" : "step", voice: 0, inst: 101,
        t0: t, t1: t + d, p0: p12(4, s), p1: p12(4, s),
        a0: 62, a1: 68, legato: true, modRate: 5.1, modDepth: 0.006, modDelay: 0.22
      });
    }

    for (const [t, d, s] of phrase) {
      const t2 = 7.6 + t;
      vecs.push({
        id: id++, type: d > 1 ? "wave" : "step", voice: 1, inst: 110,
        t0: t2, t1: t2 + d, p0: p12(4, s + 3), p1: p12(4, s + 3),
        a0: 66, a1: 72, legato: true, modRate: 5.2, modDepth: 0.006, modDelay: 0.22
      });
    }

    vecs.push({
      id: id++, type: "step", voice: 2, inst: 200,
      t0: 0.0, t1: 7.4, p0: p12(3, 4), p1: p12(3, 4), a0: 38, a1: 56, legato: true
    });
    vecs.push({
      id: id++, type: "step", voice: 2, inst: 200,
      t0: 7.6, t1: 15.2, p0: p12(3, 7), p1: p12(3, 7), a0: 44, a1: 62, legato: true
    });

    for (const [ct, baseS] of [[0.0, 4], [3.6, 4], [7.6, 7], [11.2, 7]]) {
      for (const off of [0, 4, 7, 12]) {
        vecs.push(makeShape(id++, {
          voice: 3, inst: 100, isPoint: true, noteDur: 1.4,
          t0: ct + off * 0.03, t1: ct + off * 0.03,
          p0: p12(3, baseS + off), p1: p12(3, baseS + off), a0: 56
        }));
      }
    }

    return {
      scoreDuration: 16.0,
      pitchGrid: "12-EDO",
      hallReverb: 0.48,
      voices: [
        { defaultInst: 101, lambda: 1.0 },
        { defaultInst: 110, lambda: 1.0 },
        { defaultInst: 200, lambda: 1.0 },
        { defaultInst: 100, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.88 },
        { t: 3.6, mult: 1.04 },
        { t: 7.4, mult: 0.86 },
        { t: 11.5, mult: 1.06 },
        { t: 16.0, mult: 0.82 }
      ],
      vectors: vecs
    };
  }

  function buildExpressiveOdeToJoyPreset() {
    const mel = [
      [0.0, 0.48, 6, 60], [0.5, 0.48, 6, 63], [1.0, 0.48, 7, 67], [1.5, 0.48, 9, 72],
      [2.0, 0.48, 9, 74], [2.5, 0.48, 7, 70], [3.0, 0.48, 6, 66], [3.5, 0.48, 4, 62],
      [4.0, 0.48, 2, 60], [4.5, 0.48, 2, 63], [5.0, 0.48, 4, 67], [5.5, 0.48, 6, 72],
      [6.0, 0.72, 6, 76], [6.75, 0.23, 4, 64], [7.0, 0.94, 4, 70],
      [8.0, 0.48, 6, 68], [8.5, 0.48, 6, 72], [9.0, 0.48, 7, 76], [9.5, 0.48, 9, 82],
      [10.0, 0.48, 9, 86], [10.5, 0.48, 7, 82], [11.0, 0.48, 6, 78], [11.5, 0.48, 4, 74],
      [12.0, 0.48, 2, 74], [12.5, 0.48, 2, 78], [13.0, 0.48, 4, 82], [13.5, 0.48, 6, 86],
      [14.0, 0.72, 4, 88], [14.75, 0.23, 2, 78], [15.0, 0.95, 2, 92]
    ];
    const vecs = [];
    let id = 1;

    for (const [t, d, s, amp] of mel) {
      const isCadence = d > 0.85;
      vecs.push({
        id: id++,
        type: isCadence ? "wave" : "step",
        voice: 0,
        inst: 110,
        t0: t,
        t1: t + d,
        p0: p12(4, s),
        p1: p12(4, s),
        a0: amp,
        a1: isCadence ? amp * 0.72 : amp,
        legato: true,
        modRate: 5.2,
        modDepth: isCadence ? 0.005 : 0,
        modDelay: 0.26
      });
    }

    const bass = [
      [0, 2], [2, 9], [4, 11], [6, 9],
      [8, 2], [10, 9], [12, 11], [14, 9], [15, 2]
    ];
    for (const [bt, bs] of bass) {
      const dur = bt === 14 ? 0.95 : (bt === 15 ? 1.0 : 1.9);
      vecs.push({
        id: id++, type: "step", voice: 2, inst: 200,
        t0: bt, t1: bt + dur, p0: p12(2, bs), p1: p12(2, bs), a0: 58, a1: 52, legato: true
      });
      for (const chordOff of [0, 4, 7]) {
        vecs.push(makeShape(id++, {
          voice: 1, inst: 100,
          t0: bt + chordOff * 0.015, t1: bt + dur * 0.85,
          p0: p12(3, bs + chordOff > 12 ? bs + chordOff - 12 : bs + chordOff),
          p1: p12(3, bs + chordOff > 12 ? bs + chordOff - 12 : bs + chordOff),
          a0: 66, a1: 44
        }));
      }
    }

    return {
      scoreDuration: 16.5,
      pitchGrid: "12-EDO",
      hallReverb: 0.40,
      voices: [
        { defaultInst: 110, lambda: 1.0 },
        { defaultInst: 100, lambda: 1.0 },
        { defaultInst: 200, lambda: 1.0 },
        { defaultInst: 900, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.94 },
        { t: 3.5, mult: 1.04 },
        { t: 7.2, mult: 0.88 },
        { t: 11.5, mult: 1.06 },
        { t: 16.5, mult: 0.84 }
      ],
      vectors: vecs
    };
  }

  function buildBrassWindsPreset() {
    const vecs = [];
    let id = 1;

    // 1. Heroic Orchestral Trumpet Fanfare Call (0.0s -> 4.2s on V1)
    const fanfare = [
      [0.00, 0.28, p12(4, 5), 86],
      [0.30, 0.28, p12(4, 9), 88],
      [0.60, 0.55, p12(5, 0), 92],
      [1.20, 0.26, p12(5, 2), 90],
      [1.50, 1.05, p12(5, 5), 96],
      [2.65, 0.42, p12(5, 4), 86],
      [3.10, 1.05, p12(5, 2), 90]
    ];
    for (const [t, dur, p, amp] of fanfare) {
      vecs.push(makeShape(id++, {
        voice: 0, inst: 310,
        t0: t, t1: t + dur, p0: p, p1: p,
        a0: amp, a1: dur > 0.8 ? amp * 0.88 : amp,
        hasWarble: dur > 0.8, warbleDepth: 0.009, warbleRate: 5.4
      }));
    }

    // 2. Soulful Alto Saxophone Counter-Line & Expressive Bezier Solo (4.2s -> 9.6s on V2)
    vecs.push(makeShape(id++, {
      voice: 1, inst: 260,
      t0: 4.25, t1: 5.75,
      p0: p12(4, 2), p1: p12(4, 9),
      a0: 76, a1: 92,
      hasBezier: true, bezierT: 4.95, bezierP: p12(5, 0),
      hasWarble: true, warbleDepth: 0.015, warbleRate: 5.3,
      quantizeGrain: 0.13
    }));
    vecs.push(makeShape(id++, {
      voice: 1, inst: 260,
      t0: 5.85, t1: 7.45,
      p0: p12(4, 10), p1: p12(4, 5),
      a0: 90, a1: 74,
      hasBezier: true, bezierT: 6.50, bezierP: p12(5, 1),
      hasWarble: true, warbleDepth: 0.018, warbleRate: 5.2,
      quantizeGrain: 0.14
    }));
    vecs.push(makeShape(id++, {
      voice: 1, inst: 260,
      t0: 7.60, t1: 9.50,
      p0: p12(4, 4), p1: p12(4, 7),
      a0: 78, a1: 88,
      hasBezier: true, bezierT: 8.45, bezierP: p12(4, 9),
      hasWarble: true, warbleDepth: 0.016, warbleRate: 5.5,
      quantizeGrain: 0.16
    }));

    // 3. Trombone & French Horn Rich Brass Chorale Pads (V3)
    const brassPads = [
      [0.0,  2.55, [p12(3, 5), p12(3, 9), p12(4, 0)], 320],
      [2.65, 1.55, [p12(3, 7), p12(3, 10), p12(4, 2)], 320],
      [4.25, 3.20, [p12(3, 2), p12(3, 9), p12(4, 0)], 300],
      [7.60, 1.95, [p12(3, 0), p12(3, 7), p12(3, 10)], 320],
      [9.70, 3.80, [p12(3, 5), p12(3, 9), p12(4, 2), p12(4, 5)], 320]
    ];
    for (const [t, dur, notes, inst] of brassPads) {
      for (const p of notes) {
        vecs.push(makeShape(id++, {
          voice: 2, inst,
          t0: t, t1: t + dur, p0: p, p1: p,
          a0: 66, a1: 78
        }));
      }
    }

    // 4. Bassoon Walking Line & Concert Tuba Pedals (V4)
    const bassWalk = [
      [0.0,  2.55, p12(2, 5), 330, 84],
      [2.65, 1.55, p12(2, 7), 330, 82],
      [4.25, 0.80, p12(2, 2), 120, 78],
      [5.10, 0.80, p12(2, 5), 120, 78],
      [5.95, 0.80, p12(2, 9), 120, 80],
      [6.80, 0.75, p12(2, 7), 120, 78],
      [7.60, 1.95, p12(2, 0), 330, 84],
      [9.70, 3.80, p12(1, 5), 330, 90]
    ];
    for (const [t, dur, p, inst, amp] of bassWalk) {
      vecs.push(makeShape(id++, {
        voice: 3, inst,
        t0: t, t1: t + dur, p0: p, p1: p,
        a0: amp, a1: amp * 0.85
      }));
    }

    // 5. Duet Finale: Trumpet & Alto Sax soar together in 6ths/10ths (9.7s -> 13.5s)
    vecs.push(makeShape(id++, {
      voice: 0, inst: 310,
      t0: 9.70, t1: 13.50,
      p0: p12(5, 0), p1: p12(5, 5),
      a0: 84, a1: 96,
      hasBezier: true, bezierT: 11.4, bezierP: p12(5, 7),
      hasWarble: true, warbleDepth: 0.011, warbleRate: 5.5,
      quantizeGrain: 0.22
    }));
    vecs.push(makeShape(id++, {
      voice: 1, inst: 260,
      t0: 9.70, t1: 13.50,
      p0: p12(4, 5), p1: p12(4, 9),
      a0: 82, a1: 92,
      hasBezier: true, bezierT: 11.4, bezierP: p12(5, 0),
      hasWarble: true, warbleDepth: 0.015, warbleRate: 5.3,
      quantizeGrain: 0.22
    }));

    return {
      scoreDuration: 14.5,
      pitchGrid: "12-EDO",
      hallReverb: 0.38,
      voices: [
        { defaultInst: 310, lambda: 1.0 },
        { defaultInst: 260, lambda: 1.0 },
        { defaultInst: 320, lambda: 1.0 },
        { defaultInst: 330, lambda: 1.0 }
      ],
      tempoPoints: [
        { t: 0.0, mult: 0.96 },
        { t: 4.2, mult: 0.92 },
        { t: 9.7, mult: 1.00 },
        { t: 14.5, mult: 0.82 }
      ],
      vectors: vecs
    };
  }

  // ==========================================================================
  // 2. XENHARMONIC & NON-OCTAVE SHOWCASES (7–8)
  // ==========================================================================
  function buildWilsonHexanyPreset() {
    const vecs = [];
    let id = 1;
    const faces = [
      [0.0, 2.2, [[1, 1], [5, 4], [7, 4]]],
      [2.3, 2.2, [[1, 1], [5, 4], [5, 3]]],
      [4.6, 2.2, [[7, 6], [5, 3], [7, 4]]],
      [6.9, 2.2, [[7, 6], [35, 24], [5, 3]]],
      [9.2, 3.0, [[1, 1], [7, 6], [5, 4], [7, 4]]]
    ];
    faces.forEach(([t, dur, rats], fIdx) => {
      rats.forEach(([n, d], i) => {
        const p = 3.0 + (i === rats.length - 1 ? 1 : 0) + Math.log2(n / d);
        vecs.push(makeShape(id++, {
          voice: i % 3,
          inst: i === 0 ? 200 : (fIdx % 2 === 0 ? 100 : 110),
          exactPitch: true,
          t0: t, t1: t + dur,
          p0: p, p1: p,
          a0: 78, a1: 68
        }));
      });
    });

    vecs.push(makeShape(id++, {
      voice: 0, inst: 101,
      t0: 0.4, t1: 8.8,
      p0: 4.0, p1: 4.0 + Math.log2(7 / 4),
      a0: 72, a1: 86,
      hasBezier: true, bezierT: 4.5, bezierP: 5.1,
      quantizeGrain: 0.28
    }));

    return {
      scoreDuration: 13.0,
      pitchGrid: "Wilson-Hexany",
      hallReverb: 0.44,
      voices: [
        { defaultInst: 101, lambda: 1 },
        { defaultInst: 100, lambda: 1 },
        { defaultInst: 200, lambda: 1 },
        { defaultInst: 110, lambda: 1 }
      ],
      tempoPoints: [
        { t: 0, mult: 0.92 },
        { t: 6.5, mult: 1.04 },
        { t: 13.0, mult: 0.84 }
      ],
      vectors: vecs
    };
  }

  function buildBohlenPiercePreset() {
    const vecs = [];
    let id = 1;
    const stepP = TRITAVE_LOG2 / 13;
    const bpChords = [[0, 6, 10], [3, 9, 13], [4, 10, 15], [0, 6, 10, 13]];

    bpChords.forEach((steps, idx) => {
      const t = idx * 2.5;
      steps.forEach((st, j) => {
        const p = 3.4 + st * stepP;
        vecs.push(makeShape(id++, {
          voice: j % 2, inst: 254,
          t0: t, t1: t + 2.3,
          p0: p, p1: p,
          a0: 78, a1: 66
        }));
      });
      vecs.push(makeShape(id++, {
        voice: 2, inst: 400,
        t0: t + 0.2, t1: t + 2.1,
        p0: 4.0 + steps[0] * stepP, p1: 4.0 + steps[steps.length - 1] * stepP,
        a0: 74, a1: 84,
        hasBezier: true, bezierT: t + 1.1, bezierP: 5.3,
        quantizeGrain: 0.16
      }));
    });

    return {
      scoreDuration: 11.0,
      pitchGrid: "BP-Lambda",
      hallReverb: 0.42,
      voices: [
        { defaultInst: 254, lambda: 1 },
        { defaultInst: 254, lambda: 1 },
        { defaultInst: 400, lambda: 1 },
        { defaultInst: 900, lambda: 1 }
      ],
      tempoPoints: [
        { t: 0, mult: 0.95 },
        { t: 11.0, mult: 0.88 }
      ],
      vectors: vecs
    };
  }

  // ==========================================================================
  // 3. PRESET REGISTRY & LOADER
  // ==========================================================================
  const PRESET_BUILDERS = {
    rhapsodyPiano: buildRhapsodyPianoPreset,
    spectralDawn:  buildSpectralDawnPreset,
    mountainKing:  buildMountainKingPreset,
    morningMood:   buildMorningMoodPreset,
    odeToJoy:      buildExpressiveOdeToJoyPreset,
    brassWinds:    buildBrassWindsPreset,
    wilsonHexany:  buildWilsonHexanyPreset,
    bohlenPierce:  buildBohlenPiercePreset
  };

  /**
   * Registers an additional showcase preset dynamically.
   */
  function registerPreset(key, builderFn) {
    if (!key || typeof builderFn !== "function") return;
    PRESET_BUILDERS[key] = builderFn;
  }

  /**
   * Loads a named preset into central `ST.state` and refreshes all active views.
   */
  function loadPreset(key) {
    const state = ST.state;
    if (typeof ST.stopPlayback === "function") ST.stopPlayback(true);
    if (typeof ST.setImportedScoreBadge === "function") ST.setImportedScoreBadge("");

    const builder = PRESET_BUILDERS[key] || buildRhapsodyPianoPreset;
    const data = builder();

    state.scoreDuration = data.scoreDuration || 18.0;
    state.pitchGrid = ST.TUNING_SYSTEMS[data.pitchGrid] ? data.pitchGrid : "12-EDO";
    const pitchGridEl = document.getElementById("selectPitchGrid");
    if (pitchGridEl) pitchGridEl.value = state.pitchGrid;

    if (data.hallReverb != null) {
      state.hallReverb = data.hallReverb;
      const revSlider = document.getElementById("sliderReverb");
      if (revSlider) revSlider.value = Math.round(state.hallReverb * 100);
      if (ST.liveAudio && typeof ST.liveAudio.setHallReverb === "function") {
        ST.liveAudio.setHallReverb(state.hallReverb);
      }
    }

    state.voices = (data.voices || []).map((v, idx) => ({
      defaultInst: ST.normalizeInstId(v.defaultInst ?? (idx === 1 ? 100 : 254)),
      lambda: Number(v.lambda ?? 1.0),
      muted: false,
      solo: false
    }));
    while (state.voices.length < 4) {
      state.voices.push({ defaultInst: 100, lambda: 1.0, muted: false, solo: false });
    }

    state.tempoPoints = (data.tempoPoints || [{ t: 0, mult: 1 }, { t: state.scoreDuration, mult: 1 }])
      .map(p => ({ t: Number(p.t), mult: Number(p.mult) }));

    state.vectors = (data.vectors || []).map((v, idx) => ({
      ...v,
      id: idx + 1,
      inst: ST.normalizeInstId(v.inst ?? v.instrument ?? 100)
    }));
    state.nextId = state.vectors.length + 1;
    state.selectedId = state.vectors[0] ? state.vectors[0].id : null;
    state.shaperMode = null;

    state.activeInst = state.voices[state.activeVoice].defaultInst;
    const activeInstEl = document.getElementById("selectActiveInst");
    if (activeInstEl) activeInstEl.value = String(state.activeInst);

    if (typeof ST.renderVoiceCards === "function") ST.renderVoiceCards();
    if (typeof ST.renderXenMatrixUI === "function") ST.renderXenMatrixUI();
    if (typeof ST.fitScoreToView === "function") ST.fitScoreToView();
    if (typeof ST.syncInspectorFromSelection === "function") ST.syncInspectorFromSelection();
    if (typeof ST.updateToolHint === "function") ST.updateToolHint();
  }

  Object.assign(ST, {
    PRESET_BUILDERS,
    registerPreset,
    loadPreset,
    buildRhapsodyPianoPreset,
    buildSpectralDawnPreset,
    buildMountainKingPreset,
    buildMorningMoodPreset,
    buildExpressiveOdeToJoyPreset,
    buildBrassWindsPreset,
    buildWilsonHexanyPreset,
    buildBohlenPiercePreset
  });

  ST.loadedModules["presets.js"] = true;
})();
