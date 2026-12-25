/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 1: STATE, INSTRUMENTS & MICROTONAL CALCULUS
 * File: state-and-tunings.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Initializes the shared global studio namespace (`window.ST`).
 *   2. Defines the 30-instrument catalog + dynamic plug-in registration helper.
 *   3. Defines all 20 Xenharmonic, Non-Octave (3/1), JI Polytope, MOS, and
 *      World microtonal tuning systems + dynamic tuning registration helper.
 *   4. Computes Regular Temperament Theory (RTT) Patent Vals, prime errors,
 *      comma pump/loop dot products, and Tenney Harmonic Distance telemetry.
 *   5. Houses central `state`, continuous pitch/time evaluation functions,
 *      scale-aware microtonal ornament neighbor stepping (`stepPitchOnGrid`),
 *      and high-resolution (5 ms) Rubato time-map integration so rapid
 *      Baroque mordents, acciaccaturas, trills, and tremolos stay razor-sharp.
 * ============================================================================
 */
(function initStateAndTuningsModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  // ==========================================================================
  // 1. INSTRUMENT CATALOG & EXTENSIBLE REGISTRY
  // ==========================================================================
  const INSTRUMENTS = [
    // Keyboards & Mallets
    { id: 100, family: "Keyboards & Mallets", name: "100 — Yamaha C5 Grand Piano", short: "Yamaha C5 Piano" },
    { id: 130, family: "Keyboards & Mallets", name: "130 — Harpsichord (Baroque Quill HD)", short: "Harpsichord" },
    { id: 150, family: "Keyboards & Mallets", name: "150 — Pipe Organ (Cathedral HD)", short: "Pipe Organ" },
    { id: 400, family: "Keyboards & Mallets", name: "400 — Celesta (Bell-Plate HD)", short: "Celesta" },
    { id: 410, family: "Keyboards & Mallets", name: "410 — Glockenspiel (Orchestral Bells HD)", short: "Glockenspiel" },
    { id: 415, family: "Keyboards & Mallets", name: "415 — Xylophone (Rosewood Mallets HD)", short: "Xylophone" },
    { id: 420, family: "Keyboards & Mallets", name: "420 — Tubular Bells (Cathedral Chimes HD)", short: "Tubular Bells" },
    // Woodwinds & Saxophones
    { id: 102, family: "Woodwinds & Saxophones", name: "102 — Piccolo (Sparkling Air)", short: "Piccolo" },
    { id: 101, family: "Woodwinds & Saxophones", name: "101 — Flute (Breath Chiff)", short: "Flute" },
    { id: 110, family: "Woodwinds & Saxophones", name: "110 — Oboe (Double Reed)", short: "Oboe" },
    { id: 115, family: "Woodwinds & Saxophones", name: "115 — English Horn (Cor Anglais)", short: "English Horn" },
    { id: 254, family: "Woodwinds & Saxophones", name: "254 — Clarinet (Woody Reed)", short: "Clarinet" },
    { id: 120, family: "Woodwinds & Saxophones", name: "120 — Bassoon (Double-Reed Bass)", short: "Bassoon" },
    { id: 260, family: "Woodwinds & Saxophones", name: "260 — Alto Saxophone (Expressive Reed)", short: "Alto Sax" },
    { id: 265, family: "Woodwinds & Saxophones", name: "265 — Tenor Saxophone (Smoky Conical)", short: "Tenor Sax" },
    // Brass Section
    { id: 310, family: "Brass Section", name: "310 — Trumpet (Brilliant Orchestral)", short: "Trumpet" },
    { id: 300, family: "Brass Section", name: "300 — French Horn (Warm Noble)", short: "French Horn" },
    { id: 320, family: "Brass Section", name: "320 — Trombone (Tenor/Bass Brass)", short: "Trombone" },
    { id: 330, family: "Brass Section", name: "330 — Concert Tuba (Deep Contrabass)", short: "Tuba" },
    // Strings & Percussion
    { id: 220, family: "Strings & Percussion", name: "220 — Concert Harp (Orchestral HD)", short: "Concert Harp" },
    { id: 230, family: "Strings & Percussion", name: "230 — Classical Guitar (Nylon HD)", short: "Classical Guitar" },
    { id: 200, family: "Strings & Percussion", name: "200 — Symphonic Strings Ensemble", short: "Symphonic Strings" },
    { id: 205, family: "Strings & Percussion", name: "205 — Violin (Orchestral HD)", short: "Violin" },
    { id: 206, family: "Strings & Percussion", name: "206 — Viola (Orchestral HD)", short: "Viola" },
    { id: 207, family: "Strings & Percussion", name: "207 — Cello (Orchestral HD)", short: "Cello" },
    { id: 208, family: "Strings & Percussion", name: "208 — Contrabass (Orchestral HD)", short: "Contrabass" },
    { id: 210, family: "Strings & Percussion", name: "210 — Pizzicato Strings (Plucked HD)", short: "Pizzicato" },
    { id: 910, family: "Strings & Percussion", name: "910 — Orchestral Timpani (Kettle Drums HD)", short: "Timpani HD" },
    { id: 900, family: "Strings & Percussion", name: "900 — Orchestral Percussion", short: "Percussion" },
    // Choir & Voices
    { id: 500, family: "Choir & Voices", name: "500 — Symphonic Choir (Concert Aahs HD)", short: "Symphonic Choir" }
  ];

  const VALID_INST_IDS = new Set(INSTRUMENTS.map(i => i.id));

  /**
   * Plug-in hook allowing future instrument expansion modules to register
   * new instruments into all dropdown menus automatically.
   */
  function registerInstrumentMeta(instDef) {
    if (!instDef || typeof instDef.id !== "number") return;
    const existingIdx = INSTRUMENTS.findIndex(item => item.id === instDef.id);
    const normalized = {
      id: instDef.id,
      family: instDef.family || "Custom Instruments",
      name: instDef.name || `${instDef.id} — Custom Instrument`,
      short: instDef.short || `Inst ${instDef.id}`
    };
    if (existingIdx >= 0) {
      INSTRUMENTS[existingIdx] = normalized;
    } else {
      INSTRUMENTS.push(normalized);
    }
    VALID_INST_IDS.add(normalized.id);
  }

  /**
   * Normalizes legacy or out-of-range instrument codes to valid catalog IDs.
   */
  function normalizeInstId(raw) {
    const id = Number(raw);
    if (VALID_INST_IDS.has(id)) return id;
    if (id === 202) return 300;
    if (id === 303) return 200;
    if (id === 404) return 400;
    return 254;
  }

  /**
   * Builds grouped <optgroup> HTML options for instrument <select> menus.
   */
  function buildInstOptionsHtml(selectedId = 100, shortLabels = false) {
    const groups = new Map();
    for (const inst of INSTRUMENTS) {
      if (!groups.has(inst.family)) groups.set(inst.family, []);
      groups.get(inst.family).push(inst);
    }
    let html = "";
    for (const [fam, list] of groups.entries()) {
      html += `<optgroup label="${fam}">`;
      for (const i of list) {
        const sel = i.id === Number(selectedId) ? "selected" : "";
        const label = shortLabels ? `${i.id} ${i.short}` : i.name;
        html += `<option value="${i.id}" ${sel}>${label}</option>`;
      }
      html += `</optgroup>`;
    }
    return html;
  }

  // ==========================================================================
  // 2. 20 XENHARMONIC, NON-OCTAVE & WORLD MICROTONAL TUNING SYSTEMS
  // ==========================================================================
  const NOTE_NAMES_12 = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
  const TRITAVE_LOG2 = Math.log2(3); // 1901.9550008653875 cents

  const PARTCH_43_RATIOS = [
    [1, 1], [81, 80], [33, 32], [21, 20], [16, 15], [12, 11], [11, 10], [10, 9], [9, 8], [8, 7],
    [7, 6], [32, 27], [6, 5], [11, 9], [5, 4], [14, 11], [9, 7], [21, 16], [4, 3], [27, 20],
    [11, 8], [7, 5], [10, 7], [16, 11], [40, 27], [3, 2], [32, 21], [14, 9], [11, 7], [8, 5],
    [18, 11], [5, 3], [27, 16], [12, 7], [7, 4], [16, 9], [9, 5], [20, 11], [11, 6], [15, 8],
    [40, 21], [64, 33], [160, 81]
  ].map(([n, d]) => ({
    ratio: `${n}/${d}`,
    offset: Math.log2(n / d),
    isLandmark: (d <= 8 && n <= 15) || (n === 11 && d === 8)
  }));

  const WILSON_HEXANY_RATIOS = [[1, 1], [7, 6], [5, 4], [35, 24], [5, 3], [7, 4]]
    .map(([n, d]) => ({ ratio: `${n}/${d}`, offset: Math.log2(n / d), isLandmark: true }));

  const MAQAM_RAST_RATIOS = [[1, 1], [9, 8], [11, 9], [4, 3], [3, 2], [27, 16], [11, 6]]
    .map(([n, d]) => ({ ratio: `${n}/${d}`, offset: Math.log2(n / d), isLandmark: true }));

  const SHRUTI_22_RATIOS = [
    [1, 1], [256, 243], [16, 15], [10, 9], [9, 8], [32, 27], [6, 5], [5, 4], [81, 64], [4, 3], [27, 20],
    [45, 32], [729, 512], [3, 2], [128, 81], [8, 5], [5, 3], [27, 16], [16, 9], [9, 5], [15, 8], [243, 128]
  ].map(([n, d]) => ({
    ratio: `${n}/${d}`,
    offset: Math.log2(n / d),
    isLandmark: [1, 8, 5, 4, 3, 6].includes(d) && n <= 16
  }));

  const PERSIAN_DASTGAH_CENTS = [0, 135, 300, 498, 633, 702, 837, 1002]
    .map(c => ({ ratio: `${c}¢`, offset: c / 1200, isLandmark: [0, 135, 498, 702].includes(c) }));

  const GAMELAN_SLENDRO_CENTS = [0, 236, 476, 722, 962]
    .map((c, i) => ({ ratio: `S${i + 1}`, offset: c / 1200, isLandmark: true }));

  const GAMELAN_PELOG_CENTS = [0, 125, 275, 545, 675, 800, 965]
    .map((c, i) => ({ ratio: `P${i + 1}`, offset: c / 1200, isLandmark: [0, 2, 4, 5].includes(i) }));

  const TUNING_SYSTEMS = {
    "12-EDO": {
      name: "12-EDO", kind: "edo", edo: 12, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "100¢ semitones. Good 3/2 fifths (-2.0¢), sharp 5/4 thirds (+13.7¢), and +31.2¢ error on harmonic 7/4."
    },
    "19-EDO": {
      name: "19-EDO", kind: "edo", edo: 19, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "63.16¢ 1/3-comma meantone. Closes 81/80 syntonic comma, nails 6/5 (+0.1¢), and splits C♯ from D♭."
    },
    "22-EDO": {
      name: "22-EDO", kind: "edo", edo: 22, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "54.55¢ Pajara / Porcupine hub. Consistent 11-limit consonances (5/4 -4.5¢, 11/8 -5.9¢). Pumps 81/80 by +1 step!"
    },
    "24-EDO": {
      name: "24-EDO", kind: "edo", edo: 24, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "50.0¢ quarter-tones (Hába / Wyschnegradsky). Exact 350¢ neutral & cocytic triads while keeping 12-EDO fifths."
    },
    "31-EDO": {
      name: "31-EDO", kind: "edo", edo: 31, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "38.71¢ 1/4-comma meantone (Vicentino / Fokker). Nails 5/4 (+0.8¢) & 7/4 (-1.1¢); hosts all 5 tertian triads."
    },
    "53-EDO": {
      name: "53-EDO", kind: "edo", edo: 53, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "22.64¢ Holderian commas. Near-pure 3-, 5-, and 13-limit JI (3/2 -0.1¢, 5/4 -1.4¢) and Turkish Makam AEU grid."
    },
    "72-EDO": {
      name: "72-EDO", kind: "edo", edo: 72, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "16.67¢ twelfth-tones (Haas / Grisey). Approximates extended harmonic overtones within ±5¢."
    },
    "13-ED3": {
      name: "13-ED3 (BP)", kind: "ed3", edo: 13, periodLog2: TRITAVE_LOG2, periodLabel: "3/1 Tritave (1902¢)",
      desc: "146.30¢ steps dividing the 3/1 tritave (no octaves!). Built on odd ratios 3:5:7:9; shines on Clarinet (254)."
    },
    "BP-Lambda": {
      name: "BP Lambda", kind: "ed3Subset", edo: 13, steps: [0, 2, 3, 4, 6, 7, 9, 10, 12], periodLog2: TRITAVE_LOG2, periodLabel: "3/1 Tritave (1902¢)",
      desc: "9-note Bohlen-Pierce Lambda mode built from overlapping 3:5:7 chords (steps 0-6-10 in 13-ED3)."
    },
    "43-Partch": {
      name: "43-Partch JI", kind: "customOct", list: PARTCH_43_RATIOS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Harry Partch's 6×6 11-limit Tonality Diamond (29 otonal/utonal ratios) + 14 melodic ratios."
    },
    "Wilson-Hexany": {
      name: "Wilson Hexany", kind: "customOct", list: WILSON_HEXANY_RATIOS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Erv Wilson's centerless {1,3,5,7} 6-note octahedron {1/1, 7/6, 5/4, 35/24, 5/3, 7/4}: 4 otonal + 4 utonal faces."
    },
    "Erlich-Decatonic": {
      name: "Erlich Decatonic", kind: "edoSubset", edo: 22, steps: [0, 2, 4, 7, 9, 11, 13, 15, 18, 20], periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Paul Erlich's 10-note Pajara MOS (2L 8s in 22-EDO) yielding 4:5:6:7 & utonal tetrads on 8 of 10 degrees."
    },
    "Porcupine-7": {
      name: "Porcupine MOS", kind: "edoSubset", edo: 22, steps: [0, 3, 6, 9, 12, 15, 18], periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Splits the 4/3 fourth into three equal ~163.6¢ steps (1L 6s in 22-EDO), supporting 8:9:10:11:12 pentads."
    },
    "Miracle-10": {
      name: "Miracle 10", kind: "edoSubset", edo: 31, steps: [0, 3, 6, 9, 12, 15, 18, 21, 24, 27], periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "George Secor's Miracle scale in 31-EDO stacking ~116.1¢ neutral semitone 'secors' (1/6 of a fifth)."
    },
    "Maqam-Rast": {
      name: "Maqam Rast", kind: "customOct", list: MAQAM_RAST_RATIOS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Arabic Maqam Rast featuring undecimal neutral 3rd Sikah (11/9, 347.4¢) and neutral 7th Awj (11/6, 1049.4¢)."
    },
    "Persian-Dastgah": {
      name: "Dastgah Shur", kind: "customOct", list: PERSIAN_DASTGAH_CENTS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Hormoz Farhat's Persian intonation with 135¢ lesser neutral 2nd (koron) & 165¢ greater neutral 2nd."
    },
    "Shruti-22": {
      name: "22 Shrutis", kind: "customOct", list: SHRUTI_22_RATIOS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "Bharata Natyashastra 22 shrutis separating pramana (81/80, 21.5¢), nyuna (25/24) & purna (256/243)."
    },
    "Gamelan-Slendro": {
      name: "Gamelan Slendro", kind: "customOct", list: GAMELAN_SLENDRO_CENTS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "5-step Indonesian bronze scale (~236–246¢). Pair with 5–7 Hz Balinese Ombak Shimmer in Timbre tab!"
    },
    "Gamelan-Pelog": {
      name: "Gamelan Pelog", kind: "customOct", list: GAMELAN_PELOG_CENTS, periodLog2: 1, periodLabel: "2/1 (1200¢)",
      desc: "7-step unequal Pelog scale matched to inharmonic bronze idiophone spectra."
    },
    "free": {
      name: "Continuous ℝ", kind: "free", periodLog2: 1, periodLabel: "Continuous ℝ",
      desc: "Unquantized real-number pitch continuum f = 440 · 2^(p − 4.75) for free glissandi and spectral morphing."
    }
  };

  /**
   * Plug-in hook allowing custom Scala (.scl) or user-defined tunings to be added.
   */
  function registerTuningSystem(key, config) {
    if (!key || !config) return;
    TUNING_SYSTEMS[key] = config;
  }

  // ==========================================================================
  // 3. REGULAR TEMPERAMENT THEORY (RTT) & JUST INTONATION TELEMETRY
  // ==========================================================================
  const RTT_PRIMES = [2, 3, 5, 7, 11, 13];

  const RTT_BENCHMARKS = [
    { label: "3/2",  cents: 1200 * Math.log2(3 / 2),  monzo: [-1, 1, 0, 0, 0, 0] },
    { label: "5/4",  cents: 1200 * Math.log2(5 / 4),  monzo: [-2, 0, 1, 0, 0, 0] },
    { label: "6/5",  cents: 1200 * Math.log2(6 / 5),  monzo: [1, 1, -1, 0, 0, 0] },
    { label: "7/4",  cents: 1200 * Math.log2(7 / 4),  monzo: [-2, 0, 0, 1, 0, 0] },
    { label: "11/8", cents: 1200 * Math.log2(11 / 8), monzo: [-3, 0, 0, 0, 1, 0] },
    { label: "13/8", cents: 1200 * Math.log2(13 / 8), monzo: [-3, 0, 0, 0, 0, 1] }
  ];

  const RTT_COMMAS = [
    { name: "Syntonic",  ratio: "81/80",       monzo: [-4, 4, -1, 0, 0, 0] },
    { name: "Diesis",    ratio: "128/125",     monzo: [7, 0, -3, 0, 0, 0] },
    { name: "Archytas",  ratio: "64/63",       monzo: [6, -2, 0, -1, 0, 0] },
    { name: "Kleisma",   ratio: "15625/15552", monzo: [-6, -5, 6, 0, 0, 0] },
    { name: "Marvel",    ratio: "225/224",     monzo: [-5, 2, 2, -1, 0, 0] },
    { name: "Pajara",    ratio: "50/49",       monzo: [1, 0, 2, -2, 0, 0] },
    { name: "Porcupine", ratio: "250/243",     monzo: [1, -5, 3, 0, 0, 0] },
    { name: "Miracle",   ratio: "1029/1024",   monzo: [-10, 1, 0, 3, 0, 0] }
  ];

  const JI_CATALOG = [
    [1, 1, 3], [81, 80, 5], [33, 32, 11], [27, 26, 13], [16, 15, 5], [12, 11, 11],
    [11, 10, 11], [10, 9, 5], [9, 8, 3], [8, 7, 7], [7, 6, 7], [6, 5, 5],
    [11, 9, 11], [5, 4, 5], [9, 7, 7], [13, 10, 13], [4, 3, 3], [11, 8, 11],
    [7, 5, 7], [3, 2, 3], [8, 5, 5], [13, 8, 13], [5, 3, 5], [12, 7, 7],
    [7, 4, 7], [11, 6, 11], [15, 8, 5], [2, 1, 2], [7, 3, 7], [3, 1, 3]
  ].map(([n, d, limit]) => ({
    ratio: `${n}/${d}`,
    limit,
    cents: 1200 * Math.log2(n / d),
    hd: Math.log2(n * d)
  }));

  /**
   * Computes Patent Val, prime errors, and comma closure for any EDO/ED3 system.
   */
  function computeRttTelemetry(gridMode) {
    const sys = TUNING_SYSTEMS[gridMode] || TUNING_SYSTEMS["12-EDO"];
    if (!sys.edo) {
      return { sys, hasVal: false, val: null, primeErrors: [], commaResults: [] };
    }
    const pLog2 = sys.periodLog2 || 1.0;
    const val = RTT_PRIMES.map(pr => Math.round(sys.edo * (Math.log2(pr) / pLog2)));
    const stepCents = (1200 * pLog2) / sys.edo;

    const primeErrors = RTT_BENCHMARKS.map(b => {
      const steps = b.monzo.reduce((acc, m, i) => acc + m * val[i], 0);
      const err = steps * stepCents - b.cents;
      return { label: b.label, steps, err };
    });

    const commaResults = RTT_COMMAS.map(c => {
      const dot = c.monzo.reduce((acc, m, i) => acc + m * val[i], 0);
      return { name: c.name, ratio: c.ratio, dot };
    });

    return { sys, hasVal: true, val, primeErrors, commaResults };
  }

  // ==========================================================================
  // 4. APPLICATION STATE & VOICE STREAM METADATA
  // ==========================================================================
  const VOICE_META = [
    { id: 0, code: "V1", color: "#22d3ee", fill: "rgba(34,211,238,0.25)", pan: -0.32 },
    { id: 1, code: "V2", color: "#fbbf24", fill: "rgba(251,191,36,0.25)", pan:  0.32 },
    { id: 2, code: "V3", color: "#a78bfa", fill: "rgba(167,139,250,0.25)", pan: -0.15 },
    { id: 3, code: "V4", color: "#34d399", fill: "rgba(52,211,153,0.25)", pan:  0.15 }
  ];

  const state = {
    tool: "melodyShape",
    activeVoice: 0,
    activeInst: 100,
    pitchGrid: "12-EDO",
    rootSemi: 0,
    sidebarTab: "compose",
    sidebarCollapsed: false,
    scoreDuration: 20.0,
    loopEnabled: false,
    autoFollow: true,
    masterVol: 0.82,
    hallReverb: 0.34,
    view: { tStart: 0.0, tEnd: 14.0, pMin: 2.3, pMax: 6.1 },
    voices: [
      { defaultInst: 254, lambda: 1.0, muted: false, solo: false },
      { defaultInst: 100, lambda: 1.0, muted: false, solo: false },
      { defaultInst: 200, lambda: 1.0, muted: false, solo: false },
      { defaultInst: 900, lambda: 1.0, muted: false, solo: false }
    ],
    tempoPoints: [
      { t: 0.0, mult: 1.0 },
      { t: 20.0, mult: 1.0 }
    ],
    mutation: { skew: 0.0, detune: 0.0, formant: 0.0, ombakHz: 0.0 },
    vectors: [],
    _lastVectorsRef: null,
    nextId: 1,
    nextGroupId: 1,
    selectedId: null,
    selectedIds: [],
    marqueeRect: null,
    shaperMode: null,
    hoverScorePos: null,
    isPlaying: false,
    playStartAudioTime: 0,
    playOffsetRealSec: 0,
    currentConductorScoreSec: 0,
    auditionAnim: null
  };

  /**
   * Factory helper creating a complete Melody Shape vector with safe defaults.
   */
  function makeShape(id, overrides = {}) {
    return {
      id,
      type: "melodyShape",
      voice: 0,
      inst: 100,
      isPoint: false,
      noteDur: 0.30,
      t0: 0,
      t1: 1,
      p0: 4.0,
      p1: 4.0,
      a0: 82,
      a1: 76,
      hasBezier: false,
      bezierT: 0.5,
      bezierP: 4.2,
      hasWarble: false,
      warbleDepth: 0.0,
      warbleRate: 5.6,
      warbleSign: 1,
      quantizeGrain: 0.065,
      legato: true,
      ...overrides
    };
  }

  function getSelectedVector() {
    if (state.selectedId == null) return null;
    return state.vectors.find(v => v.id === state.selectedId) || null;
  }

  /**
   * Synchronizes multi-note group selection (`state.selectedIds`) with `state.vectors`
   * and legacy single-selection (`state.selectedId`) across presets and imports.
   */
  function getSelectedVectors() {
    if (state._lastVectorsRef !== state.vectors) {
      state._lastVectorsRef = state.vectors;
      state.selectedIds = state.selectedId != null ? [state.selectedId] : [];
    }
    if (state.selectedIds && state.selectedIds.length > 0) {
      const idSet = new Set(state.selectedIds);
      const found = state.vectors.filter(v => idSet.has(v.id));
      if (found.length > 0) return found;
      state.selectedIds = [];
    }
    const single = getSelectedVector();
    if (single) {
      state.selectedIds = [single.id];
      return [single];
    }
    return [];
  }

  function setSelection(idsArray) {
    state._lastVectorsRef = state.vectors;
    const validIds = new Set(state.vectors.map(v => v.id));
    const unique = [];
    for (const rawId of (idsArray || [])) {
      const id = Number(rawId);
      if (validIds.has(id) && !unique.includes(id)) unique.push(id);
    }
    state.selectedIds = unique;
    state.selectedId = unique.length > 0 ? unique[0] : null;
  }

  function isVectorSelected(vecId) {
    const sel = getSelectedVectors();
    for (let i = 0; i < sel.length; i++) {
      if (sel[i].id === vecId) return true;
    }
    return false;
  }

  function isVoiceAudible(vIdx) {
    const anySolo = state.voices.some(v => v.solo);
    const v = state.voices[vIdx] || state.voices[0];
    return anySolo ? Boolean(v.solo) : !v.muted;
  }

  // ==========================================================================
  // 5. CONTINUOUS PITCH (p ∈ ℝ), SCALE STEPPING & RUBATO TIME-MAP CALCULUS
  // ==========================================================================
  function pitchToFreq(p) {
    return 440 * Math.pow(2, p - 4.75);
  }

  function freqToPitch(freq) {
    return 4.75 + Math.log2(Math.max(8, freq) / 440);
  }

  function p12(oct, semi) {
    return oct + semi / 12;
  }

  function getRootOffsetP() {
    return (Number(state.rootSemi || 0) % 12) / 12;
  }

  /**
   * Snaps any real-number pitch coordinate p ∈ [1.0, 7.5] to the active tuning grid.
   */
  function snapPitchToGrid(p, gridMode = state.pitchGrid) {
    const clamped = Math.max(1.0, Math.min(7.5, p));
    const sys = TUNING_SYSTEMS[gridMode];
    if (!sys || sys.kind === "free") return clamped;

    const rootOff = getRootOffsetP();

    if (sys.kind === "edo") {
      return Math.max(1.0, Math.min(7.5, rootOff + Math.round((clamped - rootOff) * sys.edo) / sys.edo));
    }
    if (sys.kind === "ed3") {
      const anchor = 4.0 + rootOff;
      const stepP = TRITAVE_LOG2 / sys.edo;
      return Math.max(1.0, Math.min(7.5, anchor + Math.round((clamped - anchor) / stepP) * stepP));
    }
    if (sys.kind === "ed3Subset") {
      const anchor = 4.0 + rootOff;
      let best = clamped, minD = Infinity;
      for (let tc = -3; tc <= 3; tc++) {
        for (const st of sys.steps) {
          const cand = anchor + (tc + st / sys.edo) * TRITAVE_LOG2;
          const d = Math.abs(clamped - cand);
          if (d < minD) { minD = d; best = cand; }
        }
      }
      return Math.max(1.0, Math.min(7.5, best));
    }
    if (sys.kind === "edoSubset") {
      const baseOct = Math.floor(clamped - rootOff);
      let best = clamped, minD = Infinity;
      for (let oct = baseOct - 1; oct <= baseOct + 1; oct++) {
        for (const st of sys.steps) {
          const cand = rootOff + oct + st / sys.edo;
          const d = Math.abs(clamped - cand);
          if (d < minD) { minD = d; best = cand; }
        }
      }
      return Math.max(1.0, Math.min(7.5, best));
    }
    if (sys.kind === "customOct") {
      const baseOct = Math.floor(clamped - rootOff);
      let best = clamped, minD = Infinity;
      for (let oct = baseOct - 1; oct <= baseOct + 1; oct++) {
        for (const item of sys.list) {
          const cand = rootOff + oct + item.offset;
          const d = Math.abs(clamped - cand);
          if (d < minD) { minD = d; best = cand; }
        }
      }
      return Math.max(1.0, Math.min(7.5, best));
    }
    return clamped;
  }

  /**
   * Steps a pitch `p` up or down by `stepDelta` scale degrees within ANY of the
   * 20 microtonal tuning systems (EDO, 13-ED3 Bohlen-Pierce, MOS subsets, JI
   * diamonds, Maqam/Shruti/Gamelan scales, or 100¢ semitones in Continuous ℝ).
   * Enables authentic microtonal mordents, trills, and turns on any grid.
   */
  function stepPitchOnGrid(p, stepDelta, gridMode = state.pitchGrid) {
    const delta = Math.round(Number(stepDelta) || 0);
    const clamped = Math.max(1.0, Math.min(7.5, Number(p) || 4.0));
    if (delta === 0) return snapPitchToGrid(clamped, gridMode);

    const sys = TUNING_SYSTEMS[gridMode];
    if (!sys || sys.kind === "free") {
      return Math.max(1.0, Math.min(7.5, clamped + delta / 12));
    }

    const rootOff = getRootOffsetP();
    if (sys.kind === "edo") {
      const snapped = snapPitchToGrid(clamped, gridMode);
      return Math.max(1.0, Math.min(7.5, snapped + delta / sys.edo));
    }
    if (sys.kind === "ed3") {
      const snapped = snapPitchToGrid(clamped, gridMode);
      return Math.max(1.0, Math.min(7.5, snapped + delta * (TRITAVE_LOG2 / sys.edo)));
    }

    // Build sorted scale ladder across [1.0, 7.5] for MOS subsets & custom JI/World scales
    const ladder = [];
    if (sys.kind === "ed3Subset") {
      const anchor = 4.0 + rootOff;
      for (let tc = -3; tc <= 3; tc++) {
        for (const st of sys.steps) {
          const cand = anchor + (tc + st / sys.edo) * TRITAVE_LOG2;
          if (cand >= 0.999 && cand <= 7.501) ladder.push(Math.max(1.0, Math.min(7.5, cand)));
        }
      }
    } else if (sys.kind === "edoSubset") {
      for (let oct = 0; oct <= 8; oct++) {
        for (const st of sys.steps) {
          const cand = rootOff + oct + st / sys.edo;
          if (cand >= 0.999 && cand <= 7.501) ladder.push(Math.max(1.0, Math.min(7.5, cand)));
        }
      }
    } else if (sys.kind === "customOct") {
      for (let oct = 0; oct <= 8; oct++) {
        for (const item of sys.list) {
          const cand = rootOff + oct + item.offset;
          if (cand >= 0.999 && cand <= 7.501) ladder.push(Math.max(1.0, Math.min(7.5, cand)));
        }
      }
    }

    if (!ladder.length) return Math.max(1.0, Math.min(7.5, clamped + delta / 12));
    ladder.sort((a, b) => a - b);

    // Deduplicate near-identical boundary pitches
    const unique = [ladder[0]];
    for (let i = 1; i < ladder.length; i++) {
      if (ladder[i] - unique[unique.length - 1] > 1e-4) unique.push(ladder[i]);
    }

    let bestIdx = 0;
    let minD = Infinity;
    for (let i = 0; i < unique.length; i++) {
      const d = Math.abs(clamped - unique[i]);
      if (d < minD) {
        minD = d;
        bestIdx = i;
      }
    }
    const targetIdx = Math.max(0, Math.min(unique.length - 1, bestIdx + delta));
    return unique[targetIdx];
  }

  /**
   * Formats a continuous pitch coordinate p into a microtonal note/ratio label.
   */
  function formatPitchLabel(p, gridMode = state.pitchGrid) {
    const sys = TUNING_SYSTEMS[gridMode];
    const rootSemi = Number(state.rootSemi || 0);
    const rootOff = rootSemi / 12;

    if (sys && sys.kind === "customOct") {
      const rel = p - rootOff;
      const oct = Math.floor(rel + 0.0002);
      const frac = ((rel - oct) % 1 + 1) % 1;
      let best = sys.list[0], minD = Infinity;
      for (const item of sys.list) {
        const d = Math.abs(frac - item.offset);
        if (d < minD) { minD = d; best = item; }
      }
      return `${NOTE_NAMES_12[rootSemi]}${Math.floor(p + 0.0002)}·${best.ratio}`;
    }

    if (sys && (sys.kind === "ed3" || sys.kind === "ed3Subset")) {
      const anchor = 4.0 + rootOff;
      const stepP = TRITAVE_LOG2 / 13;
      const total = Math.round((p - anchor) / stepP);
      const tc = Math.floor(total / 13);
      const st = ((total % 13) + 13) % 13;
      const bpMap = { 0: "1/1", 3: "9/7", 5: "7/5", 6: "5/3", 10: "7/3" };
      return `BP${tc >= 0 ? "+" + tc : tc}:${st}${bpMap[st] ? "(" + bpMap[st] + ")" : ""}`;
    }

    const totalSemis = Math.round(p * 12);
    const oct = Math.floor(totalSemis / 12);
    const semi = ((totalSemis % 12) + 12) % 12;
    const cents = Math.round((p * 12 - totalSemis) * 100);
    let kite = "";
    if (sys && sys.edo && sys.edo !== 12) {
      if (Math.abs(Math.abs(cents) - 50) <= 6) kite = "~";
      else if (cents >= 12) kite = "^";
      else if (cents <= -12) kite = "v";
    }
    const centSuffix = cents === 0 ? "" : (cents > 0 ? `+${cents}¢` : `${cents}¢`);
    return `${kite}${NOTE_NAMES_12[semi]}${oct}${centSuffix}`;
  }

  /**
   * Matches any continuous pitch p against the closest 13-limit JI ratio
   * weighted by Tenney Harmonic Distance HD(n/d) = log2(n * d).
   */
  function identifyJiTelemetry(p) {
    const isBP = state.pitchGrid === "13-ED3" || state.pitchGrid === "BP-Lambda";
    const period = isBP ? 1901.955 : 1200.0;
    const relCents = (((p - (4.0 + getRootOffsetP())) * 1200) % period + period) % period;
    let best = JI_CATALOG[0], bestScore = Infinity;
    for (const item of JI_CATALOG) {
      if (!isBP && item.cents > 1210) continue;
      const diff = Math.abs(relCents - item.cents);
      if (diff <= 26 && diff + item.hd * 1.1 < bestScore) {
        bestScore = diff + item.hd * 1.1;
        best = item;
      }
    }
    return { ...best, wrappedCents: relCents };
  }

  /**
   * Evaluates unmodulated base trajectory (constant step, linear ramp, or quadratic Bézier).
   */
  function evalBaseCurvePitch(vec, s) {
    const t0 = Number(vec.t0 ?? 0);
    const t1 = Number(vec.t1 ?? t0);
    const p0 = Number(vec.p0 ?? 4);
    const p1 = Number(vec.p1 ?? p0);
    if (t1 <= t0 + 1e-5 || vec.isPoint) return p0;

    const u = Math.max(0, Math.min(1, (s - t0) / (t1 - t0)));
    if (vec.type === "melodyShape" && vec.hasBezier) {
      const pc = Number(vec.bezierP ?? (p0 + p1) * 0.5);
      return (1 - u) * (1 - u) * p0 + 2 * (1 - u) * u * pc + u * u * p1;
    }
    if (vec.type === "step" || vec.type === "point" || vec.type === "delta") {
      return p0;
    }
    return p0 + (p1 - p0) * u;
  }

  /**
   * Evaluates full vector pitch including expressive delayed vibrato or Melody Shaper warble.
   */
  function evalVectorPitch(vec, s) {
    const t0 = Number(vec.t0 ?? 0);
    const baseP = evalBaseCurvePitch(vec, s);
    const el = Math.max(0, s - t0);

    if (vec.type === "melodyShape" && vec.hasWarble && Number(vec.warbleDepth) > 0) {
      const sign = Number(vec.warbleSign ?? 1);
      const depth = Number(vec.warbleDepth);
      const rate = Number(vec.warbleRate ?? 5.8);
      return baseP + sign * depth * Math.min(1, el / 0.06) * Math.sin(2 * Math.PI * rate * el);
    }
    if (vec.type === "wave" || Number(vec.modDepth) > 0) {
      const delay = Number(vec.modDelay ?? 0.14);
      const bloom = el < delay ? 0 : Math.min(1, (el - delay) / 0.18);
      return baseP + Number(vec.modDepth ?? 0.008) * bloom * Math.sin(2 * Math.PI * Number(vec.modRate ?? 5.3) * el);
    }
    return baseP;
  }

  function evalVectorAmp(vec, s) {
    const t0 = Number(vec.t0 ?? 0);
    const t1 = Number(vec.t1 ?? t0 + 0.25);
    const a0 = Number(vec.a0 ?? 80);
    const a1 = Number(vec.a1 ?? a0);
    if (t1 <= t0 + 1e-5 || vec.isPoint) return a0;
    return a0 + (a1 - a0) * Math.max(0, Math.min(1, (s - t0) / (t1 - t0)));
  }

  /**
   * Computes the 2D handle coordinates for Melody Shaper warble depth & rate.
   */
  function getWarbleHandlePos(vec) {
    const t0 = Number(vec.t0 ?? 0);
    const t1 = Math.max(t0 + 0.05, Number(vec.t1 ?? t0 + 0.5));
    const rate = Math.max(1, Math.min(16, Number(vec.warbleRate ?? 5.6)));
    const frac = Math.max(0.15, Math.min(0.85, (rate - 1) / 15));
    const tw = t0 + frac * (t1 - t0);
    const baseP = evalBaseCurvePitch(vec, tw);
    const sign = Number(vec.warbleSign ?? 1) >= 0 ? 1 : -1;
    const depth = Math.max(0.02, Number(vec.warbleDepth ?? 0.04));
    return { t: tw, p: baseP + sign * depth, baseP };
  }

  /**
   * Realizes an optional symbolic ornament (`vec.ornament = "mordent" |
   * "inverted-mordent" | "trill" | "turn" | "inverted-turn"`) on a native
   * studio vector using the active microtonal tuning grid (`stepPitchOnGrid`).
   */
  function realizeVectorOrnament(vec, gridMode = state.pitchGrid) {
    const t0 = Number(vec.t0 ?? 0);
    const t1 = Number(vec.t1 ?? t0 + 0.30);
    const span = t1 - t0;
    const mainP = Boolean(vec.exactPitch) ? Number(vec.p0 ?? 4) : snapPitchToGrid(Number(vec.p0 ?? 4), gridMode);
    const kind = typeof vec.ornament === "string" ? vec.ornament : (vec.ornament && vec.ornament.kind);
    if (!kind || span < 0.065) return [{ t0, t1, p: mainP }];

    const sys = TUNING_SYSTEMS[gridMode];
    // Choose a whole-step / scale-degree neighbor interval appropriate for the tuning density
    const degStep = (sys && sys.kind === "edo" && sys.edo >= 19) ? Math.max(1, Math.round(sys.edo / 12) * 2) : (sys && sys.kind === "edo" && sys.edo === 12 ? 2 : 1);
    const upperP = stepPitchOnGrid(mainP, degStep, gridMode);
    const lowerP = stepPitchOnGrid(mainP, -degStep, gridMode);

    if (kind === "mordent" || kind === "inverted-mordent") {
      const auxP = kind === "mordent" ? lowerP : upperP;
      const flick = Math.min(0.045, Math.max(0.024, span * 0.22));
      if (2 * flick < span - 0.02) {
        return [
          { t0, t1: t0 + flick, p: mainP },
          { t0: t0 + flick, t1: t0 + 2 * flick, p: auxP },
          { t0: t0 + 2 * flick, t1, p: mainP }
        ];
      }
    } else if (kind === "turn" || kind === "inverted-turn") {
      const seq = kind === "inverted-turn"
        ? [lowerP, mainP, upperP, mainP]
        : [upperP, mainP, lowerP, mainP];
      const d = Math.min(0.050, Math.max(0.024, (span * 0.60) / 3));
      if (3 * d < span - 0.02) {
        return [
          { t0, t1: t0 + d, p: seq[0] },
          { t0: t0 + d, t1: t0 + 2 * d, p: seq[1] },
          { t0: t0 + 2 * d, t1: t0 + 3 * d, p: seq[2] },
          { t0: t0 + 3 * d, t1, p: seq[3] }
        ];
      }
    } else if (kind === "trill") {
      const stepDur = 0.062;
      const count = Math.max(3, Math.floor(span / stepDur));
      const dt = span / count;
      const steps = [];
      for (let i = 0; i < count; i++) {
        const p = (i === count - 1) ? mainP : ((i % 2 === 0) ? mainP : upperP);
        steps.push({ t0: t0 + i * dt, t1: i === count - 1 ? t1 : t0 + (i + 1) * dt, p });
      }
      return steps;
    }

    return [{ t0, t1, p: mainP }];
  }

  /**
   * Discretizes a continuous Melody Shape trajectory into tuning-quantized steps,
   * supporting rapid 16ms+ trills, warbles, and symbolic ornaments.
   */
  function quantizeMelodyShape(vec, gridMode = state.pitchGrid) {
    const t0 = Number(vec.t0 ?? 0);
    const lock = Boolean(vec.exactPitch);
    if (vec.isPoint || Number(vec.t1 ?? t0) <= t0 + 0.015) {
      const pVal = lock ? Number(vec.p0 ?? 4) : snapPitchToGrid(Number(vec.p0 ?? 4), gridMode);
      const minPointDur = vec.isOrnament ? 0.018 : 0.14;
      return [{ t0, t1: t0 + Math.max(minPointDur, Number(vec.noteDur ?? 0.3)), p: pVal }];
    }

    if (vec.ornament && !vec.hasBezier && !vec.hasWarble && Math.abs(Number(vec.p1 ?? vec.p0) - Number(vec.p0 ?? 4)) < 1e-4) {
      return realizeVectorOrnament(vec, gridMode);
    }

    const t1 = Number(vec.t1);
    const span = t1 - t0;
    if (gridMode === "free" || lock) {
      const n = Math.max(12, Math.min(360, Math.ceil(span / 0.018)));
      const out = [];
      for (let i = 0; i < n; i++) {
        const sa = t0 + (i / n) * span;
        const sb = t0 + ((i + 1) / n) * span;
        out.push({ t0: sa, t1: sb, p: evalVectorPitch(vec, (sa + sb) * 0.5) });
      }
      return out;
    }

    const grain = Math.max(0.016, Number(vec.quantizeGrain ?? 0.065));
    const slices = Math.max(1, Math.min(640, Math.round(span / grain)));
    const dt = span / slices;
    const steps = [];
    for (let i = 0; i < slices; i++) {
      const sa = t0 + i * dt;
      const sb = i === slices - 1 ? t1 : t0 + (i + 1) * dt;
      const qP = snapPitchToGrid(evalVectorPitch(vec, (sa + sb) * 0.5), gridMode);
      if (steps.length > 0 && Math.abs(steps[steps.length - 1].p - qP) < 1e-5) {
        steps[steps.length - 1].t1 = sb;
      } else {
        steps.push({ t0: sa, t1: sb, p: qP });
      }
    }
    return steps;
  }

  /**
   * Evaluates global Rubato / Accelerando multiplier τ(s) at score time s.
   */
  function evalTempoMultiplier(scoreSec) {
    const pts = state.tempoPoints;
    if (!pts || !pts.length) return 1.0;
    if (scoreSec <= pts[0].t) return pts[0].mult;
    if (scoreSec >= pts[pts.length - 1].t) return pts[pts.length - 1].mult;
    for (let i = 0; i < pts.length - 1; i++) {
      if (scoreSec >= pts[i].t && scoreSec <= pts[i + 1].t) {
        const u = (scoreSec - pts[i].t) / Math.max(1e-5, pts[i + 1].t - pts[i].t);
        return pts[i].mult + (pts[i + 1].mult - pts[i].mult) * u;
      }
    }
    return 1.0;
  }

  /**
   * Integrates 1 / τ(s) across the score duration at 5 ms resolution (10 ms on
   * marathon >5-min scores) to build a bidirectional Score-Time <-> Real-Seconds
   * lookup map that preserves rapid 24–45 ms mordents, acciaccaturas, and tremolos.
   */
  function buildTempoTimeMap(maxScoreSec) {
    const safeMax = Math.max(1.0, Number(maxScoreSec) || 20.0);
    const step = safeMax > 300 ? 0.01 : 0.005;
    const n = Math.max(2, Math.ceil(safeMax / step) + 1);
    const scoreArr = new Float32Array(n);
    const realArr = new Float32Array(n);
    let acc = 0;

    for (let i = 0; i < n; i++) {
      const s = i * step;
      scoreArr[i] = s;
      realArr[i] = acc;
      const m0 = Math.max(0.25, evalTempoMultiplier(s));
      const m1 = Math.max(0.25, evalTempoMultiplier(s + step));
      acc += step / ((m0 + m1) * 0.5);
    }

    const tailSlope = (realArr[n - 1] - realArr[n - 2]) / step;

    return {
      totalRealSec: realArr[n - 1],
      scoreToReal(s) {
        if (s <= 0) return 0;
        if (s >= scoreArr[n - 1]) {
          return realArr[n - 1] + (s - scoreArr[n - 1]) * tailSlope;
        }
        const idx = Math.min(n - 2, Math.floor(s / step));
        const frac = (s - scoreArr[idx]) / step;
        return realArr[idx] + frac * (realArr[idx + 1] - realArr[idx]);
      },
      realToScore(r) {
        if (r <= 0) return 0;
        if (r >= realArr[n - 1]) return scoreArr[n - 1];
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) {
          const mid = (lo + hi) >> 1;
          if (realArr[mid] <= r) lo = mid;
          else hi = mid;
        }
        const span = Math.max(1e-6, realArr[hi] - realArr[lo]);
        return scoreArr[lo] + ((r - realArr[lo]) / span) * step;
      }
    };
  }

  // ==========================================================================
  // 6. EXPORT PUBLIC API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    INSTRUMENTS,
    VALID_INST_IDS,
    registerInstrumentMeta,
    normalizeInstId,
    buildInstOptionsHtml,

    NOTE_NAMES_12,
    TRITAVE_LOG2,
    VOICE_META,
    TUNING_SYSTEMS,
    registerTuningSystem,
    RTT_PRIMES,
    RTT_BENCHMARKS,
    RTT_COMMAS,
    JI_CATALOG,
    computeRttTelemetry,

    state,
    makeShape,
    getSelectedVector,
    getSelectedVectors,
    setSelection,
    isVectorSelected,
    isVoiceAudible,
    getWarbleHandlePos,

    pitchToFreq,
    freqToPitch,
    p12,
    getRootOffsetP,
    snapPitchToGrid,
    stepPitchOnGrid,
    realizeVectorOrnament,
    formatPitchLabel,
    identifyJiTelemetry,
    evalBaseCurvePitch,
    evalVectorPitch,
    evalVectorAmp,
    quantizeMelodyShape,
    evalTempoMultiplier,
    buildTempoTimeMap
  });

  ST.loadedModules["state-and-tunings.js"] = true;
})();
