/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 8: HARMONY COMPOSER, CHORD SPRAYER & TREATISE
 * File: harmony-composer.js (Place in the same folder as index.html)
 *
 * Merges the 24-EDO Microtonal Harmony, Voice Leading, Melodic Systems,
 * Reimagined Alberti / Cross-Grid Discordant Bass Lab, Etude Blueprints,
 * and Printable Conservatory Research Paper directly into Spectral Tones:
 *   1. Chord Sprayer Template (12 native 24-EDO & classical qualities, 24
 *      quarter-tone roots, Block / Strum / Arpeggio / SATB 4-Voice voicings)
 *      with persistent multi-note group selection.
 *   2. Live Group Transform Engine: Invert Up/Down (voice-order preserving
 *      pitch-class rotation), Transpose (±50¢, ±100¢, ±Grid Step, ±Octave),
 *      In-Place Chord Quality Morphing, and 1-Click Progression Cloning.
 *   3. Plomp-Levelt 6-Harmonic Sensory Roughness & Partial Beating (Hz) meter
 *      plus live Cross-Grid Bass Waveform Interferometer canvas.
 *   4. Alberti Bass & Discordant Pedal Generator, 4-Voice Parsimonious
 *      Progression Stamper, Melodic Scale / Wyschnegradsky 13-Tone Cycle
 *      Phrase Generator, and 4 Playable Etude Blueprints (with score-overwrite
 *      confirmation guard).
 *   5. Publication-Formatted Conservatory Research Paper Modal with `@media print`
 *      1-Click "Print / Save as PDF" support.
 * ============================================================================
 */
(function initHarmonyComposerModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  // ==========================================================================
  // 1. 24-EDO PITCH NAMES, INTERVAL REFERENCE & ACOUSTIC ROUGHNESS PHYSICS
  // ==========================================================================
  const NOTE_NAMES_24 = [
    "C",  "C↑", "C♯", "D↓", "D",  "D↑", "E♭", "E↓",
    "E",  "E↑", "F",  "F↑", "F♯", "G↓", "G",  "G↑",
    "A♭", "A↓", "A",  "A↑", "B♭", "B↓", "B",  "B↑"
  ];

  const INTERVAL_DATA_24 = [
    { steps: 0,  name: "Unison",                  ratio: "1:1",   ratioVal: 1,       cat: "shared",  role: "Complete fusion, zero beating; baseline anchor." },
    { steps: 1,  name: "Quarter-Tone",            ratio: "36:35", ratioVal: 36 / 35, cat: "cross",   role: "Biting 50¢ magnetic edge; leading tone and cross-grid tension." },
    { steps: 2,  name: "Minor Second",            ratio: "16:15", ratioVal: 16 / 15, cat: "shared",  role: "Classic sharp dissonance inherited from 12-EDO." },
    { steps: 3,  name: "Neutral Second",          ratio: "12:11", ratioVal: 12 / 11, cat: "neutral", role: "Fluid undecimal step (0.64¢ error); signature Maqam sigh." },
    { steps: 4,  name: "Major Second",            ratio: "9:8",   ratioVal: 9 / 8,   cat: "shared",  role: "Whole-tone step anchoring diatonic skeletons." },
    { steps: 5,  name: "Subminor Third",          ratio: "7:6",   ratioVal: 7 / 6,   cat: "cross",   role: "250¢ darker than minor; brooding septimal shadow." },
    { steps: 6,  name: "Minor Third",             ratio: "6:5",   ratioVal: 6 / 5,   cat: "shared",  role: "Familiar 300¢ minor third (15.6¢ narrow vs. just)." },
    { steps: 7,  name: "Neutral Third",           ratio: "11:9",  ratioVal: 11 / 9,  cat: "neutral", role: "350¢ bisector of the 5th; luminous, ambiguous weightlessness." },
    { steps: 8,  name: "Major Third",             ratio: "5:4",   ratioVal: 5 / 4,   cat: "shared",  role: "Classic bright 400¢ 12-EDO third (13.7¢ wide vs. just)." },
    { steps: 9,  name: "Supermajor Third",        ratio: "9:7",   ratioVal: 9 / 7,   cat: "cross",   role: "450¢ taut, radiant lift pushing forward beyond major." },
    { steps: 10, name: "Perfect Fourth",          ratio: "4:3",   ratioVal: 4 / 3,   cat: "shared",  role: "Solid 500¢ structural pillar bridging tetrachords." },
    { steps: 11, name: "Undecimal Major Fourth",  ratio: "11:8",  ratioVal: 11 / 8,  cat: "cross",   role: "Crown jewel of 24-EDO: 11th harmonic (550¢) within 1.32¢!" },
    { steps: 12, name: "Tritone",                 ratio: "7:5",   ratioVal: 7 / 5,   cat: "shared",  role: "Symmetrical 600¢ axis bisecting the octave." },
    { steps: 13, name: "Narrow Fifth (Undecimal)",ratio: "16:11", ratioVal: 16 / 11, cat: "cross",   role: "650¢ contracted fifth; eerie forward gravitational pull." },
    { steps: 14, name: "Perfect Fifth",           ratio: "3:2",   ratioVal: 3 / 2,   cat: "shared",  role: "Rock-solid 700¢ tonal frame (1.96¢ narrow vs. just)." },
    { steps: 15, name: "Wide Fifth",              ratio: "14:9",  ratioVal: 14 / 9,  cat: "cross",   role: "750¢ expansive flare opening wide above the root." },
    { steps: 16, name: "Minor Sixth",             ratio: "8:5",   ratioVal: 8 / 5,   cat: "shared",  role: "Lyrical bittersweet 800¢ 12-EDO sixth." },
    { steps: 17, name: "Neutral Sixth",           ratio: "13:8",  ratioVal: 13 / 8,  cat: "neutral", role: "850¢ open tridecimal color; inversion of neutral third." },
    { steps: 18, name: "Major Sixth",             ratio: "5:3",   ratioVal: 5 / 3,   cat: "shared",  role: "Warm 900¢ pastoral consonance." },
    { steps: 19, name: "Harmonic Seventh",        ratio: "7:4",   ratioVal: 7 / 4,   cat: "cross",   role: "950¢ bluesy leaning seventh (18.8¢ flat of 7:4)." },
    { steps: 20, name: "Minor Seventh",           ratio: "16:9",  ratioVal: 16 / 9,   cat: "shared",  role: "Standard 1000¢ dominant/modal seventh." },
    { steps: 21, name: "Neutral Seventh",         ratio: "11:6",  ratioVal: 11 / 6,  cat: "neutral", role: "1050¢ undecimal seventh (0.64¢ error!); liquid resolution." },
    { steps: 22, name: "Major Seventh",           ratio: "15:8",  ratioVal: 15 / 8,  cat: "shared",  role: "Classical 1100¢ leading tone." },
    { steps: 23, name: "Sub-Octave Leading Tone", ratio: "35:18", ratioVal: 35 / 18, cat: "cross",   role: "1150¢ (50¢ below octave) cliff edge snapping to tonic." },
    { steps: 24, name: "Octave",                  ratio: "2:1",   ratioVal: 2,       cat: "shared",  role: "Exact 1200¢ frequency doubling." }
  ];

  // 12 Chord Templates (8 Native 24-EDO / Xenharmonic + 4 Classical 12-EDO)
  const CHORD_TEMPLATES = [
    {
      id: "neutral", name: "Neutral Triad", short: "Neutral", family: "24-EDO Native",
      steps24: [0, 7, 14], ratioFeel: "9 : 11 : 13.5",
      desc: "Splits the perfect fifth evenly at 350¢. Neither major nor minor—floats in weightless symmetry."
    },
    {
      id: "major", name: "Major Triad", short: "Major", family: "Classical",
      steps24: [0, 8, 14], ratioFeel: "4 : 5 : 6",
      desc: "Luminous 400¢/700¢ triad; contrasts powerfully against neutral and cross-grid sonorities."
    },
    {
      id: "minor", name: "Minor Triad", short: "Minor", family: "Classical",
      steps24: [0, 6, 14], ratioFeel: "10 : 12 : 15",
      desc: "Classic 300¢/700¢ minor frame; brighter than subminor, darker than neutral."
    },
    {
      id: "subminor", name: "Subminor Triad", short: "Subminor", family: "24-EDO Native",
      steps24: [0, 5, 14], ratioFeel: "6 : 7 : 9",
      desc: "Pulls the third down to 250¢ for brooding septimal darkness below conventional minor."
    },
    {
      id: "supermajor", name: "Supermajor Triad", short: "Supermajor", family: "24-EDO Native",
      steps24: [0, 9, 14], ratioFeel: "7 : 9 : 10.5",
      desc: "Lifts the third to 450¢—radiant, taut, and leaning upward with athletic kinetic energy."
    },
    {
      id: "narrow5", name: "Narrow-5th Neutral", short: "Narrow 5th", family: "24-EDO Native",
      steps24: [0, 7, 13], ratioFeel: "11 : 13.5 : 16",
      desc: "Pairs a 350¢ neutral third with a contracted 650¢ fifth—a coiled undecimal spring."
    },
    {
      id: "wide5", name: "Wide-5th Neutral", short: "Wide 5th", family: "24-EDO Native",
      steps24: [0, 7, 15], ratioFeel: "9 : 11 : 14",
      desc: "Expands the fifth to 750¢ for vast, unmoored climactic suspension."
    },
    {
      id: "neut7", name: "Undecimal Neutral 7th", short: "Neutral 7th", family: "24-EDO Native",
      steps24: [0, 7, 14, 21], ratioFeel: "18 : 22 : 27 : 33",
      desc: "Adds the razor-accurate 1050¢ neutral seventh (11:6, 0.64¢ error)—glowing non-dominant tetrad."
    },
    {
      id: "splitbass", name: "Cross-Grid Split Bass", short: "Split Bass", family: "24-EDO Native",
      steps24: [-1, 0, 8, 14], ratioFeel: "Beating −50¢",
      desc: "Clean upper Major triad over a bass root 50¢ flat—ignites physical acoustic shimmer."
    },
    {
      id: "harm7", name: "Harmonic 7th (950¢)", short: "Harm 7th", family: "24-EDO Native",
      steps24: [0, 8, 14, 19], ratioFeel: "4 : 5 : 6 : 7",
      desc: "Approximates the overtone 7th (950¢) for resonant barbershop/spectral lock."
    },
    {
      id: "dom7", name: "Dominant 7th", short: "Dom 7th", family: "Classical",
      steps24: [0, 8, 14, 20], ratioFeel: "4 : 5 : 6 : 7.1",
      desc: "Classic 12-EDO V7 sonority (400¢ / 700¢ / 1000¢)."
    },
    {
      id: "dim7", name: "Diminished 7th", short: "Dim 7th", family: "Classical",
      steps24: [0, 6, 12, 18], ratioFeel: "Symmetric 300¢",
      desc: "Symmetrical 300¢ minor-third stack dividing the octave into 4 equal pillars."
    }
  ];

  const ALBERTI_PATTERNS = [
    {
      id: "neutralalb", name: "Neutral-Third Alberti", badge: "Signature 24-EDO",
      pattern24: [-24, -10, -17, -10], upper24: [0, 7, 14],
      desc: "Shifts the middle Alberti tone down 50¢ (350¢ neutral 3rd), dissolving major/minor predictability into liquid buoyancy."
    },
    {
      id: "classic12", name: "12-EDO Classical Alberti", badge: "Classical Baseline",
      pattern24: [-24, -10, -16, -10], upper24: [0, 8, 14],
      desc: "Traditional tonic–dominant–mediant–dominant figure (Low–High–Mid–High) with zero cross-grid beating."
    },
    {
      id: "narrowalb", name: "Undecimal Narrow-5th Alberti", badge: "Coiled 650¢",
      pattern24: [-24, -11, -17, -11], upper24: [0, 7, 13],
      desc: "Contracts the upper rocking fifth from 700¢ to 650¢ (16:11), leaning forward with restless urgency."
    },
    {
      id: "discordpedal", name: "Cross-Grid Bass Pulse (±50¢)", badge: "Electric Beating",
      pattern24: [-25, -24, -23, -24], upper24: [0, 8, 14],
      desc: "Rocks the bass ±50¢ across Grid B and Grid A beneath a pure upper Major triad for slow physical throbbing."
    },
    {
      id: "splitpend", name: "Split-Grid Pendulum", badge: "Dual-Plane",
      pattern24: [-25, -10, -17, -23], upper24: [0, 14],
      desc: "Alternates Grid B microtonal bass anchors (−50¢ / +50¢) against open fifths and neutral thirds."
    }
  ];

  const VOICE_LEADING_PROGS = [
    {
      id: "drift", name: "Neutral Drift Cadence", subtitle: "50¢ parsimonious glide",
      chords: [
        { label: "I Neut",   notes24: [-24, 0, 7, 14] },
        { label: "I↑ Neut",  notes24: [-23, 1, 8, 15] },
        { label: "♯I Neut",  notes24: [-22, 2, 9, 16] },
        { label: "I Neut",   notes24: [-24, 0, 7, 14] }
      ],
      rationale: "Every SATB voice glides in parallel by +50¢ steps before settling back—pure atmospheric breath with zero V–I cliché."
    },
    {
      id: "undecimal", name: "Undecimal Pillar Shift", subtitle: "11:8 (550¢) root motion",
      chords: [
        { label: "I Neut",     notes24: [-24, 0, 7, 14] },
        { label: "IV↑ Neut",   notes24: [-13, 4, 11, 18] },
        { label: "V↓ Wide5",   notes24: [-11, 4, 13, 20] },
        { label: "I Neut",     notes24: [-24, 0, 7, 14] }
      ],
      rationale: "Anchors bass pillars on step 11 (550¢ = 11:8) and step 13 (650¢ = 16:11) with smooth quarter-tone inner voices."
    },
    {
      id: "splitcollapse", name: "Cross-Grid Bass Collapse", subtitle: "Steady triad vs −50¢ bass",
      chords: [
        { label: "I Maj",        notes24: [-24, 0, 8, 14] },
        { label: "VII↑ / I Maj", notes24: [-25, 0, 8, 14] },
        { label: "II↓ Subm",     notes24: [-21, 3, 8, 17] },
        { label: "I Neut",       notes24: [-24, 0, 7, 14] }
      ],
      rationale: "Holds the upper triad steady while the bass drops −50¢ to ignite electric partial beating, then resolves to Neutral."
    },
    {
      id: "wyschlink", name: "Major-Fourth Pivot", subtitle: "Wyschnegradsky +11-step cycle",
      chords: [
        { label: "I Neut",      notes24: [-24, 0, 7, 14] },
        { label: "IV↑ Neut7",   notes24: [-13, 1, 8, 18] },
        { label: "♭VII↓ Nar5",  notes24: [-2,  5, 11, 18] },
        { label: "I Neut",      notes24: [-24, 0, 7, 14] }
      ],
      rationale: "Steps along 550¢ major fourths—the exact generator of Wyschnegradsky's 24 Quarter-Tone Preludes, Op. 22."
    }
  ];

  const MELODIC_SCALES = [
    { id: "rast",         name: "Maqam Rast (24-EDO)",     steps24: [0, 4, 7, 10, 14, 18, 21, 24], desc: "Whole steps framing luminous 350¢ neutral 3rds and 1050¢ neutral 7ths." },
    { id: "bayati",       name: "Maqam Bayati",            steps24: [0, 3, 6, 10, 14, 16, 20, 24], desc: "Opens with an intimate 150¢ neutral-second vocal sigh (0 → 150¢ → 300¢)." },
    { id: "neutdiatonic", name: "Neutral Diatonic",        steps24: [0, 4, 7, 10, 14, 17, 21, 24], desc: "Zalzalian 7-note balance: every 3rd, 6th, and 7th sits at the neutral midpoint." },
    { id: "octneut",      name: "Neutral-Second Chain",    steps24: [0, 3, 6, 9, 12, 15, 18, 21, 24], desc: "Symmetric 150¢ steps (8-EDO inside 24-EDO) suspending tonal gravity." },
    { id: "dualweave",    name: "Cross-Grid Lyrical",      steps24: [0, 2, 3, 7, 10, 11, 14, 17, 19, 23, 24], desc: "Blends 50¢ leading tones, 550¢ 11th harmonic, and smooth 150¢ turns." },
    { id: "wyschbase",    name: "Wyschnegradsky 13-Tone",  steps24: [0, 1, 3, 5, 7, 9, 11, 12, 14, 16, 18, 20, 22, 24], desc: "13 stacked major fourths (+550¢): eleven 100¢ steps + two crisp 50¢ seams." }
  ];

  const ETUDE_BLUEPRINTS = [
    {
      id: "etude1", num: "I", title: "Weightless Pendulum", engine: "Neutral Alberti & Rast Melody",
      voices: [101, 100, 200, 207],
      desc: "Flute Maqam Rast cantilena floating over Yamaha C5 Neutral-Third Alberti piano and Cello pedal.",
      buildEvents(rootP) {
        const evs = [];
        // 4 bars of Neutral Alberti on V2 (Piano) + Cello Pedal on V4 + Flute Rast Arch on V1
        const bars = [0, 0, 3, 0]; // root shifts: I -> I -> II↓ (+150¢) -> I
        bars.forEach((bOff, barIdx) => {
          const tBar = barIdx * 2.0;
          const base = rootP + bOff / 24;
          [-24, -10, -17, -10, -24, -10, -17, -10].forEach((st, i) => {
            evs.push({ voice: 1, inst: 100, t0: tBar + i * 0.25, t1: tBar + i * 0.25 + 0.23, p: base + st / 24, a: i % 4 === 0 ? 74 : 62 });
          });
          evs.push({ voice: 3, inst: 207, t0: tBar, t1: tBar + 1.95, p: base - 1.0, a: 64 });
        });
        const melody = [
          [0.0, 0.75, 7, 78], [0.75, 0.5, 10, 80], [1.25, 0.75, 14, 84],
          [2.0, 0.5, 18, 82], [2.5, 0.5, 21, 86], [3.0, 1.0, 14, 80],
          [4.0, 0.75, 17, 84], [4.75, 0.5, 13, 78], [5.25, 0.75, 10, 76],
          [6.0, 0.75, 7, 80], [6.75, 0.5, 4, 74], [7.25, 1.1, 7, 82]
        ];
        melody.forEach(([t, d, st, a]) => {
          evs.push({ voice: 0, inst: 101, t0: t, t1: t + d - 0.03, p: rootP + st / 24, a });
        });
        return evs;
      }
    },
    {
      id: "etude2", num: "II", title: "The 50¢ Magnetic Edge", engine: "Cross-Grid Discordant Bass",
      voices: [310, 300, 320, 330],
      desc: "Brass Quartet holding a spotless upper triad while the Tuba slips ±50¢ across grids before snapping home.",
      buildEvents(rootP) {
        const evs = [];
        const stages = [
          [0.0, 1.8, -24, [0, 8, 14], 76],
          [1.85, 2.0, -25, [0, 8, 14], 84],
          [3.90, 2.0, -23, [0, 8, 14], 86],
          [5.95, 1.6, -25, [0, 7, 14], 82],
          [7.60, 2.2, -24, [0, 8, 14], 90]
        ];
        stages.forEach(([t0, dur, bSt, up, a]) => {
          evs.push({ voice: 3, inst: 330, t0, t1: t0 + dur, p: rootP + bSt / 24, a: a + 4 });
          evs.push({ voice: 2, inst: 320, t0, t1: t0 + dur, p: rootP + up[0] / 24, a });
          evs.push({ voice: 1, inst: 300, t0, t1: t0 + dur, p: rootP + up[1] / 24, a });
          evs.push({ voice: 0, inst: 310, t0, t1: t0 + dur, p: rootP + up[2] / 24, a });
        });
        return evs;
      }
    },
    {
      id: "etude3", num: "III", title: "Undecimal Architecture", engine: "11:8 Fourths & 650¢/750¢ Fifths",
      voices: [205, 206, 207, 220],
      desc: "String Trio & Concert Harp exploring 550¢ undecimal pillars and contracting/expanding fifths.",
      buildEvents(rootP) {
        const evs = [];
        const chords = [
          [0.0, 1.6, [-24, 0, 7, 14]],
          [1.65, 1.6, [-13, 4, 11, 18]],
          [3.30, 1.6, [-11, 7, 13, 22]],
          [4.95, 1.6, [-24, 0, 7, 15]],
          [6.60, 2.2, [-24, 0, 7, 14]]
        ];
        chords.forEach(([t0, dur, notes]) => {
          evs.push({ voice: 2, inst: 207, t0, t1: t0 + dur, p: rootP + notes[0] / 24, a: 76 });
          evs.push({ voice: 1, inst: 206, t0, t1: t0 + dur, p: rootP + notes[1] / 24, a: 74 });
          evs.push({ voice: 0, inst: 205, t0, t1: t0 + dur, p: rootP + notes[2] / 24, a: 80 });
          notes.forEach((st, idx) => {
            evs.push({ voice: 3, inst: 220, t0: t0 + idx * 0.14, t1: t0 + dur, p: rootP + (st + 12) / 24, a: 72 });
          });
        });
        return evs;
      }
    },
    {
      id: "etude4", num: "IV", title: "One Breath, 24 Keys", engine: "Wyschnegradsky 13-Tone Line",
      voices: [115, 220, 200, 208],
      desc: "Unaccompanied English Horn solo weaving across both quarter-tone grids with sparse Harp & String echoes.",
      buildEvents(rootP) {
        const evs = [];
        const line = [
          [0.0, 0.55, 0, 78], [0.55, 0.45, 3, 80], [1.0, 0.65, 7, 84], [1.65, 0.45, 9, 82],
          [2.1, 0.6, 11, 86], [2.7, 0.45, 12, 84], [3.15, 0.85, 14, 88],
          [4.1, 0.5, 11, 82], [4.6, 0.5, 7, 78], [5.1, 0.45, 1, 76], [5.55, 1.4, 0, 84]
        ];
        line.forEach(([t, d, st, a]) => {
          evs.push({ voice: 0, inst: 115, t0: t, t1: t + d - 0.02, p: rootP + st / 24, a });
        });
        evs.push({ voice: 1, inst: 220, t0: 2.1, t1: 3.8, p: rootP + 11 / 24 - 1, a: 68 });
        evs.push({ voice: 2, inst: 200, t0: 3.15, t1: 6.9, p: rootP - 1, a: 58 });
        evs.push({ voice: 3, inst: 208, t0: 5.55, t1: 7.0, p: rootP - 2, a: 66 });
        return evs;
      }
    }
  ];

  // ==========================================================================
  // 2. COMPOSER WORKBENCH STATE & PLOMP-LEVELT ACOUSTIC ANALYZER
  // ==========================================================================
  const composerState = {
    subTab: "chords",          // "chords" | "bass" | "progs"
    rootStep24: 0,             // 0..23 (0 = C, 1 = C↑, 2 = C♯, ...)
    octave: 4,                 // 2..5
    durationSec: 1.0,          // default sprayed chord duration
    voicingStyle: "block",     // "block" | "strum" | "arpUp" | "arpDown" | "satb"
    chordQualityId: "neutral", // active CHORD_TEMPLATES id
    autoAdvanceCursor: true,   // advance playhead after button spray
    morphOnClick: false,       // if true, clicking a chord card morphs active group

    albertiId: "neutralalb",
    albertiRepeats: 2,
    albertiUpperHold: true,
    discordUpper: "major",
    discordOffset24: -1,

    progId: "drift",
    scaleId: "rast",
    wyschPos: 0,
    etudeId: "etude1",
    pendingEtudeId: null
  };

  /**
   * Computes Plomp-Levelt critical-bandwidth sensory roughness across harmonics 1–6
   * for any array of continuous pitch coordinates `pList` (p ∈ ℝ).
   */
  function computeChordRoughnessP(pList) {
    if (!pList || pList.length < 2) return 0;
    const partials = [];
    for (let i = 0; i < pList.length; i++) {
      const baseF = ST.pitchToFreq(pList[i]);
      for (let h = 1; h <= 6; h++) {
        partials.push({ f: baseF * h, a: 1 / h });
      }
    }
    let sum = 0;
    for (let i = 0; i < partials.length; i++) {
      for (let j = i + 1; j < partials.length; j++) {
        const p1 = partials[i];
        const p2 = partials[j];
        const fmin = Math.min(p1.f, p2.f);
        const diff = Math.abs(p2.f - p1.f);
        if (diff < 0.05) continue;
        const s = 0.24 / (0.021 * fmin + 19);
        const x = s * diff;
        const d = p1.a * p2.a * (Math.exp(-3.51 * x) - Math.exp(-5.75 * x));
        if (d > 0) sum += d;
      }
    }
    return Number((sum * 10).toFixed(2));
  }

  /**
   * Finds the strongest audible inter-note harmonic beating rate (0.8 – 48 Hz).
   */
  function findDominantBeatingHzP(pList) {
    if (!pList || pList.length < 2) return 0;
    const partials = [];
    for (let i = 0; i < pList.length; i++) {
      const baseF = ST.pitchToFreq(pList[i]);
      for (let h = 1; h <= 4; h++) {
        partials.push({ f: baseF * h, a: 1 / h, src: i });
      }
    }
    let best = { diff: 0, weight: 0 };
    for (let i = 0; i < partials.length; i++) {
      for (let j = i + 1; j < partials.length; j++) {
        const p1 = partials[i];
        const p2 = partials[j];
        if (p1.src === p2.src) continue;
        const diff = Math.abs(p1.f - p2.f);
        if (diff >= 0.8 && diff <= 48) {
          const w = p1.a * p2.a;
          if (w > best.weight) best = { diff, weight: w };
        }
      }
    }
    return best.diff;
  }

  function format24NameFromP(p) {
    const total24 = Math.round(p * 24);
    const oct = Math.floor(total24 / 24);
    const idx = ((total24 % 24) + 24) % 24;
    return `${NOTE_NAMES_24[idx]}${oct}`;
  }

  /**
   * Ensures 24-EDO quarter-tone chords aren't accidentally quantized away to 12-EDO.
   * If the user is on 12-EDO and sprays a chord/scale containing odd 50¢ steps,
   * switches the active tuning grid cleanly to 24-EDO.
   */
  function ensureQuarterToneGridIfNeeded(steps24Array) {
    const hasQuarterStep = steps24Array.some(st => ((Math.round(st) % 2) + 2) % 2 === 1);
    if (hasQuarterStep && ST.state.pitchGrid === "12-EDO") {
      ST.state.pitchGrid = "24-EDO";
      const gridSel = document.getElementById("selectPitchGrid");
      if (gridSel) gridSel.value = "24-EDO";
      if (typeof ST.renderXenMatrixUI === "function") ST.renderXenMatrixUI();
    }
  }

  function resolvePitchForActiveGrid(rawP, hasQuarterStep) {
    const grid = ST.state.pitchGrid;
    if (grid === "24-EDO" || grid === "free" || (grid === "12-EDO" && !hasQuarterStep)) {
      return Math.max(1.0, Math.min(7.5, rawP));
    }
    return ST.snapPitchToGrid(rawP, grid);
  }

  // ==========================================================================
  // 3. CHORD SPRAYER, PERSISTENT GROUP SELECTION & GROUP TRANSFORM ENGINE
  // ==========================================================================
  /**
   * Auditions all currently selected vectors simultaneously in real time.
   */
  function auditionSelectedGroup(silentToast = false) {
    const sel = ST.getSelectedVectors();
    if (!sel.length) return;
    if (sel.length === 1) {
      ST.auditionShape(sel[0], silentToast);
      return;
    }

    const state = ST.state;
    ST.liveAudio.init();
    if (!state.isPlaying && ST.liveAudio.bus) {
      ST.liveAudio.bus.input.gain.value = Math.min(0.96, 1.35 / Math.sqrt(Math.max(2, sel.length)));
    }

    let minT0 = Infinity;
    for (const v of sel) {
      if (Number(v.t0 ?? 0) < minT0) minT0 = Number(v.t0 ?? 0);
    }

    const baseAudioNow = ST.liveAudio.ctx.currentTime + 0.018;
    const toAudition = sel.slice(0, 36);
    for (const vec of toAudition) {
      const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
      const lambda = Math.max(0.1, Number(state.voices[vIdx].lambda ?? 1.0));
      const relStart = Math.max(0, (Number(vec.t0 ?? 0) - minT0) / lambda);
      if (relStart > 6.5) continue;
      const rawDur = (vec.isPoint || vec.type === "point" || vec.type === "delta")
        ? Math.max(0.18, Number(vec.noteDur ?? 0.32))
        : Math.max(0.12, Number(vec.t1 ?? vec.t0 + 0.3) - Number(vec.t0 ?? 0));
      const realDur = Math.min(3.2, rawDur / lambda);

      ST.synthesizeVectorEvent(ST.liveAudio.ctx, ST.liveAudio.bus.input, vec, baseAudioNow + relStart, realDur, {
        pan: ST.VOICE_META[vIdx].pan,
        mutation: state.mutation,
        gridMode: state.pitchGrid,
        stopperSet: ST.liveAudio.activeStoppers
      });
    }
  }

  /**
   * Sprays a Chord Group onto the 2D canvas at `(t0, rootPitchP)` over `durationSec`,
   * assigns a shared `groupId`, keeps the entire group selected, and auditions it!
   */
  function sprayChordAt(t0, rootPitchP, durationSec = composerState.durationSec, opts = {}) {
    const state = ST.state;
    const qualityId = opts.qualityId || composerState.chordQualityId;
    const style = opts.voicingStyle || composerState.voicingStyle;
    const tpl = CHORD_TEMPLATES.find(c => c.id === qualityId) || CHORD_TEMPLATES[0];

    const rootStep24FromC0 = Math.round(rootPitchP * 24);
    const absSteps24 = tpl.steps24.map(st => rootStep24FromC0 + st);
    ensureQuarterToneGridIfNeeded(absSteps24);
    const hasQuarter = absSteps24.some(st => ((st % 2) + 2) % 2 === 1);

    const dur = Math.max(0.15, Number(durationSec || 1.0));
    const groupId = state.nextGroupId++;
    const groupLabel = `${format24NameFromP(rootPitchP)} ${tpl.short}`;
    const createdIds = [];

    // Build voicing pitch list & per-note timing/voice routing
    let noteSpecs = [];
    if (style === "satb") {
      // 4-Voice Orchestral SATB spread across V1(Soprano), V2(Alto), V3(Tenor), V4(Bass)
      const s = tpl.steps24;
      const satbSteps = s.length >= 4
        ? [s[0] - 24, s[1], s[2], s[3]]
        : [s[0] - 24, s[0], s[1], s[2]];
      const voiceOrder = [3, 2, 1, 0]; // Bass->V4, Tenor->V3, Alto->V2, Soprano->V1
      satbSteps.forEach((stOff, idx) => {
        const vIdx = voiceOrder[idx] ?? state.activeVoice;
        const pVal = resolvePitchForActiveGrid(rootPitchP + stOff / 24, hasQuarter);
        noteSpecs.push({
          voice: vIdx,
          inst: state.voices[vIdx].defaultInst,
          t0,
          t1: t0 + dur,
          p: pVal,
          a0: idx === 3 ? 86 : 78
        });
      });
    } else if (style === "arpUp" || style === "arpDown") {
      const ordered = style === "arpDown" ? [...tpl.steps24].reverse() : [...tpl.steps24];
      const sliceDur = Math.max(0.10, dur / ordered.length);
      ordered.forEach((stOff, idx) => {
        const nt0 = t0 + idx * sliceDur;
        const pVal = resolvePitchForActiveGrid(rootPitchP + stOff / 24, hasQuarter);
        noteSpecs.push({
          voice: state.activeVoice,
          inst: state.activeInst,
          t0: nt0,
          t1: nt0 + sliceDur * 0.96,
          p: pVal,
          a0: idx === 0 ? 86 : 78
        });
      });
    } else {
      // "block" or "strum" (gentle 28ms harp/piano roll)
      const rollStep = style === "strum" ? Math.min(0.035, dur * 0.12) : 0;
      tpl.steps24.forEach((stOff, idx) => {
        const nt0 = t0 + idx * rollStep;
        const pVal = resolvePitchForActiveGrid(rootPitchP + stOff / 24, hasQuarter);
        noteSpecs.push({
          voice: state.activeVoice,
          inst: state.activeInst,
          t0: nt0,
          t1: Math.max(nt0 + 0.10, t0 + dur),
          p: pVal,
          a0: idx === tpl.steps24.length - 1 ? 86 : 78
        });
      });
    }

    for (const ns of noteSpecs) {
      const vec = {
        id: state.nextId++,
        type: "step",
        groupId,
        groupLabel,
        chordQualityId: tpl.id,
        chordRootP: rootPitchP,
        chordInversion: 0,
        voice: ns.voice,
        inst: ns.inst,
        t0: Math.round(ns.t0 * 1000) / 1000,
        t1: Math.round(ns.t1 * 1000) / 1000,
        p0: ns.p,
        p1: ns.p,
        a0: ns.a0,
        a1: Math.max(40, Math.round(ns.a0 * 0.88)),
        legato: false,
        modRate: 5.2,
        modDepth: 0,
        modDelay: 0.2
      };
      state.vectors.push(vec);
      createdIds.push(vec.id);
      if (vec.t1 + 1.0 > state.scoreDuration) {
        state.scoreDuration = Math.ceil((vec.t1 + 1.5) * 2) / 2;
      }
    }

    ST.setSelection(createdIds);
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    if (!opts.silent) {
      auditionSelectedGroup(true);
      ST.showToast(`Sprayed ${groupLabel} (${createdIds.length} notes selected)`);
    }
    return createdIds;
  }

  /**
   * Inverts the currently selected group Up (`direction = +1`) or Down (`direction = -1`)
   * using pitch-class voice-order rotation so Block Chords, Strums, Arpeggios,
   * 4-Voice SATB spreads, and Alberti Bass patterns all invert musically and reversibly!
   */
  function invertSelectedGroup(direction = 1) {
    const sel = ST.getSelectedVectors();
    if (sel.length < 2) {
      ST.showToast("Select or spray a chord group (2+ notes) to invert");
      return;
    }

    const isBP = ST.state.pitchGrid === "13-ED3" || ST.state.pitchGrid === "BP-Lambda";
    const period = isBP ? ST.TRITAVE_LOG2 : 1.0;

    // Extract sorted distinct pitch classes modulo `period`
    const rawClasses = sel.map(v => {
      let c = ((Number(v.p0 ?? 4.0) % period) + period) % period;
      if (period - c < 0.0008) c = 0;
      return c;
    }).sort((a, b) => a - b);

    const classes = [];
    for (const c of rawClasses) {
      if (!classes.length || Math.abs(c - classes[classes.length - 1]) > 0.0018) {
        classes.push(c);
      }
    }

    const nextPitches = [];
    if (classes.length <= 1) {
      // Pure octave/unison group: shift lowest note up or highest note down by 1 period
      const sortedByP = [...sel].sort((a, b) => a.p0 - b.p0);
      const targetVec = direction > 0 ? sortedByP[0] : sortedByP[sortedByP.length - 1];
      for (const v of sel) {
        const dp = v.id === targetVec.id ? (direction > 0 ? period : -period) : 0;
        nextPitches.push({ v, dp });
      }
    } else {
      const k = classes.length;
      for (const v of sel) {
        const p0 = Number(v.p0 ?? 4.0);
        let c = ((p0 % period) + period) % period;
        if (period - c < 0.0008) c = 0;

        // Find matching pitch-class index
        let bestIdx = 0;
        let minD = Infinity;
        for (let i = 0; i < k; i++) {
          const d = Math.min(Math.abs(c - classes[i]), period - Math.abs(c - classes[i]));
          if (d < minD) {
            minD = d;
            bestIdx = i;
          }
        }

        let dp;
        if (direction > 0) {
          dp = bestIdx < k - 1
            ? (classes[bestIdx + 1] - classes[bestIdx])
            : (classes[0] + period - classes[k - 1]);
        } else {
          dp = bestIdx > 0
            ? (classes[bestIdx - 1] - classes[bestIdx])
            : (classes[k - 1] - period - classes[0]);
        }
        nextPitches.push({ v, dp });
      }
    }

    // Verify register bounds [1.0, 7.5] before committing
    for (const item of nextPitches) {
      const cand = Number(item.v.p0) + item.dp;
      if (cand < 0.98 || cand > 7.52) {
        ST.showToast("Reached instrument register boundary");
        return;
      }
    }

    for (const { v, dp } of nextPitches) {
      v.p0 = Math.max(1.0, Math.min(7.5, Number(v.p0) + dp));
      v.p1 = Math.max(1.0, Math.min(7.5, Number(v.p1 ?? v.p0) + dp));
      if (v.hasBezier && v.bezierP != null) v.bezierP = Number(v.bezierP) + dp;
      v.chordInversion = Number(v.chordInversion || 0) + (direction > 0 ? 1 : -1);
    }

    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    const lowVec = [...sel].sort((a, b) => a.p0 - b.p0)[0];
    ST.showToast(`Inverted ${direction > 0 ? "Up ▲" : "Down ▼"} (Bass: ${format24NameFromP(lowVec.p0)})`);
  }

  /**
   * Transposes all selected vectors by `deltaP` (in octave units: e.g. 1/24 = 50¢,
   * 1/12 = 100¢, 1.0 = Octave) while keeping the entire group selected!
   */
  function transposeSelectedGroup(deltaP, labelText = "") {
    const sel = ST.getSelectedVectors();
    if (!sel.length) {
      ST.showToast("Select or spray notes first to transpose");
      return;
    }

    for (const v of sel) {
      const np0 = Number(v.p0 ?? 4.0) + deltaP;
      const np1 = Number(v.p1 ?? v.p0 ?? 4.0) + deltaP;
      if (np0 < 0.98 || np0 > 7.52 || np1 < 0.98 || np1 > 7.52) {
        ST.showToast("Reached pitch register limit (C1 – F♯7)");
        return;
      }
    }

    // Auto-upgrade 12-EDO grid to 24-EDO if transposing by ±50¢ quarter-tones
    const cents = Math.round(deltaP * 1200);
    if (Math.abs(cents) % 100 === 50 && ST.state.pitchGrid === "12-EDO") {
      ST.state.pitchGrid = "24-EDO";
      const gridSel = document.getElementById("selectPitchGrid");
      if (gridSel) gridSel.value = "24-EDO";
      if (typeof ST.renderXenMatrixUI === "function") ST.renderXenMatrixUI();
    }

    for (const v of sel) {
      v.p0 = Math.max(1.0, Math.min(7.5, Number(v.p0 ?? 4.0) + deltaP));
      v.p1 = Math.max(1.0, Math.min(7.5, Number(v.p1 ?? v.p0) + deltaP));
      if (v.hasBezier && v.bezierP != null) v.bezierP = Number(v.bezierP) + deltaP;
      if (v.chordRootP != null) v.chordRootP += deltaP;
    }

    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    const sign = cents >= 0 ? "+" : "";
    ST.showToast(`Transposed ${labelText || `${sign}${cents}¢`} (${sel.length} note${sel.length > 1 ? "s" : ""})`);
  }

  /**
   * Transposes the selected group by ±1 step of the active tuning system.
   */
  function transposeSelectedByGridStep(dir = 1) {
    const sel = ST.getSelectedVectors();
    if (!sel.length) return;
    const sys = ST.TUNING_SYSTEMS[ST.state.pitchGrid] || ST.TUNING_SYSTEMS["12-EDO"];
    if (sys.edo && (sys.kind === "edo" || sys.kind === "ed3")) {
      const stepP = (sys.periodLog2 || 1.0) / sys.edo;
      const stepCents = Math.round(stepP * 1200 * 10) / 10;
      transposeSelectedGroup(dir * stepP, `${dir > 0 ? "+" : "−"}${stepCents}¢`);
      return;
    }
    // For non-equal custom JI / MOS scales, step each note along snapped grid neighbors
    const probeDelta = dir * (1 / 24);
    for (const v of sel) {
      let cand = Number(v.p0);
      for (let k = 1; k <= 12; k++) {
        const snapped = ST.snapPitchToGrid(Number(v.p0) + probeDelta * k, ST.state.pitchGrid);
        if (Math.abs(snapped - Number(v.p0)) > 0.002) {
          cand = snapped;
          break;
        }
      }
      const dp = cand - Number(v.p0);
      v.p0 = cand;
      v.p1 = Math.max(1.0, Math.min(7.5, Number(v.p1 ?? cand) + dp));
    }
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
  }

  /**
   * Morphs an existing selected chord group in-place to a new Chord Quality
   * while preserving its start time, duration, voicing style, and group selection!
   */
  function morphSelectedGroupQuality(newQualityId) {
    const sel = ST.getSelectedVectors();
    if (sel.length < 2) return false;

    let minT0 = Infinity;
    let maxT1 = 0;
    let minP = Infinity;
    for (const v of sel) {
      const t0 = Number(v.t0 ?? 0);
      const t1 = Number(v.t1 ?? t0 + 0.4);
      if (t0 < minT0) minT0 = t0;
      if (t1 > maxT1) maxT1 = t1;
      if (Number(v.p0) < minP) minP = Number(v.p0);
    }
    const rootP = sel[0].chordRootP != null ? Number(sel[0].chordRootP) : minP;
    const oldInversion = Number(sel[0].chordInversion || 0);
    const dur = Math.max(0.18, maxT1 - minT0);

    // Remove old chord notes and spray new quality in the exact same time slot
    const selSet = new Set(sel.map(v => v.id));
    ST.state.vectors = ST.state.vectors.filter(v => !selSet.has(v.id));
    sprayChordAt(minT0, rootP, dur, { qualityId: newQualityId, silent: true });

    // Re-apply previous inversion steps if the chord had been inverted
    const invCount = Math.max(-3, Math.min(3, oldInversion));
    if (invCount !== 0) {
      const stepDir = invCount > 0 ? 1 : -1;
      for (let i = 0; i < Math.abs(invCount); i++) {
        invertSelectedGroup(stepDir);
      }
    } else {
      auditionSelectedGroup(true);
      const tpl = CHORD_TEMPLATES.find(c => c.id === newQualityId);
      ST.showToast(`Morphed chord → ${tpl ? tpl.name : newQualityId}`);
    }
    return true;
  }

  /**
   * Clones the currently selected group immediately after its end time (`+span`)
   * and shifts selection to the new copy so users can build chord progressions rapidly!
   */
  function duplicateSelectedGroupNext() {
    const sel = ST.getSelectedVectors();
    if (!sel.length) return;
    const state = ST.state;

    let minT0 = Infinity;
    let maxT1 = 0;
    for (const v of sel) {
      const t0 = Number(v.t0 ?? 0);
      const dur = (v.isPoint || v.type === "point" || v.type === "delta")
        ? Number(v.noteDur ?? 0.3)
        : Math.max(0.08, Number(v.t1 ?? t0 + 0.3) - t0);
      if (t0 < minT0) minT0 = t0;
      if (t0 + dur > maxT1) maxT1 = t0 + dur;
    }
    const shiftSec = Math.max(0.25, Math.round((maxT1 - minT0 + 0.04) * 100) / 100);
    const newGroupId = sel.length > 1 ? state.nextGroupId++ : undefined;
    const newIds = [];

    for (const v of sel) {
      const copy = {
        ...v,
        id: state.nextId++,
        groupId: newGroupId,
        t0: Math.round((Number(v.t0) + shiftSec) * 1000) / 1000,
        t1: v.isPoint ? Math.round((Number(v.t0) + shiftSec) * 1000) / 1000 : Math.round((Number(v.t1) + shiftSec) * 1000) / 1000,
        bezierT: v.bezierT != null ? Number(v.bezierT) + shiftSec : undefined
      };
      state.vectors.push(copy);
      newIds.push(copy.id);
      if (copy.t1 + 1.0 > state.scoreDuration) {
        state.scoreDuration = Math.ceil((copy.t1 + 1.5) * 2) / 2;
      }
    }

    ST.setSelection(newIds);
    state.currentConductorScoreSec = Math.min(state.scoreDuration, minT0 + shiftSec);
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    ST.showToast(`Cloned group +${shiftSec.toFixed(2)}s → ready to transpose or invert!`);
  }

  // ==========================================================================
  // 4. ALBERTI BASS, VOICE-LEADING PROGRESSIONS, SCALES & ETUDE STAMPERS
  // ==========================================================================
  function sprayAlbertiPatternAtPlayhead() {
    const state = ST.state;
    const preset = ALBERTI_PATTERNS.find(p => p.id === composerState.albertiId) || ALBERTI_PATTERNS[0];
    const rootP = 4.0 + composerState.rootStep24 / 24;
    ensureQuarterToneGridIfNeeded([...preset.pattern24, ...preset.upper24].map(s => composerState.rootStep24 + s));

    const tStart = state.currentConductorScoreSec;
    const noteStepSec = 0.28;
    const repeats = Math.max(1, Math.min(8, composerState.albertiRepeats));
    const groupId = state.nextGroupId++;
    const createdIds = [];

    const bassVoice = state.activeVoice;
    const bassInst = state.activeInst;
    const upperVoice = (bassVoice + 1) % 4;
    const upperInst = state.voices[upperVoice].defaultInst;

    for (let r = 0; r < repeats; r++) {
      const barT0 = tStart + r * 4 * noteStepSec;
      preset.pattern24.forEach((st24, i) => {
        const nt0 = barT0 + i * noteStepSec;
        const pVal = Math.max(1.0, Math.min(7.5, rootP + st24 / 24));
        const vec = {
          id: state.nextId++,
          type: "step",
          groupId,
          groupLabel: `${NOTE_NAMES_24[composerState.rootStep24]} ${preset.name}`,
          voice: bassVoice,
          inst: bassInst,
          t0: Math.round(nt0 * 1000) / 1000,
          t1: Math.round((nt0 + noteStepSec * 0.92) * 1000) / 1000,
          p0: pVal,
          p1: pVal,
          a0: i === 0 ? 82 : 70,
          a1: 62,
          legato: false
        };
        state.vectors.push(vec);
        createdIds.push(vec.id);
      });
    }

    const totalDur = repeats * 4 * noteStepSec;
    if (composerState.albertiUpperHold) {
      preset.upper24.forEach(st24 => {
        const pVal = Math.max(1.0, Math.min(7.5, rootP + st24 / 24));
        const vec = {
          id: state.nextId++,
          type: "step",
          groupId,
          groupLabel: `${NOTE_NAMES_24[composerState.rootStep24]} ${preset.name}`,
          voice: upperVoice,
          inst: upperInst,
          t0: Math.round(tStart * 1000) / 1000,
          t1: Math.round((tStart + totalDur - 0.03) * 1000) / 1000,
          p0: pVal,
          p1: pVal,
          a0: 66,
          a1: 60,
          legato: true
        };
        state.vectors.push(vec);
        createdIds.push(vec.id);
      });
    }

    state.scoreDuration = Math.max(state.scoreDuration, Math.ceil((tStart + totalDur + 1.5) * 2) / 2);
    if (composerState.autoAdvanceCursor) {
      state.currentConductorScoreSec = Math.round((tStart + totalDur) * 100) / 100;
    }
    ST.setSelection(createdIds);
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    ST.showToast(`Sprayed ${preset.name} (${createdIds.length} notes selected)`);
  }

  function sprayVoiceLeadingProgressionAtPlayhead() {
    const state = ST.state;
    const prog = VOICE_LEADING_PROGS.find(p => p.id === composerState.progId) || VOICE_LEADING_PROGS[0];
    const rootP = 4.0 + composerState.rootStep24 / 24;
    const allSteps = prog.chords.flatMap(ch => ch.notes24.map(n => composerState.rootStep24 + n));
    ensureQuarterToneGridIfNeeded(allSteps);

    const tStart = state.currentConductorScoreSec;
    const chordDur = Math.max(0.4, composerState.durationSec);
    const groupId = state.nextGroupId++;
    const createdIds = [];
    // Route Bass->V4(3), Tenor->V3(2), Alto->V2(1), Soprano->V1(0)
    const voiceMap = [3, 2, 1, 0];

    prog.chords.forEach((ch, cIdx) => {
      const ct0 = tStart + cIdx * chordDur;
      ch.notes24.forEach((st24, nIdx) => {
        const vIdx = voiceMap[nIdx] ?? 0;
        const pVal = Math.max(1.0, Math.min(7.5, rootP + st24 / 24));
        const vec = {
          id: state.nextId++,
          type: "step",
          groupId,
          groupLabel: prog.name,
          voice: vIdx,
          inst: state.voices[vIdx].defaultInst,
          t0: Math.round(ct0 * 1000) / 1000,
          t1: Math.round((ct0 + chordDur * 0.96) * 1000) / 1000,
          p0: pVal,
          p1: pVal,
          a0: nIdx === 3 ? 84 : 76,
          a1: 70,
          legato: true
        };
        state.vectors.push(vec);
        createdIds.push(vec.id);
      });
    });

    const totalSpan = prog.chords.length * chordDur;
    state.scoreDuration = Math.max(state.scoreDuration, Math.ceil((tStart + totalSpan + 1.5) * 2) / 2);
    if (composerState.autoAdvanceCursor) {
      state.currentConductorScoreSec = Math.round((tStart + totalSpan) * 100) / 100;
    }
    ST.setSelection(createdIds);
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    ST.showToast(`Sprayed 4-Voice "${prog.name}" across V1–V4!`);
  }

  function getWyschnegradskyPitchClasses(cyclePos) {
    const rootOff = (cyclePos * 11) % 24;
    const set = new Set();
    for (let i = 0; i < 13; i++) {
      set.add((rootOff + i * 11) % 24);
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  function sprayLyricalPhraseAtPlayhead(useWysch = false) {
    const state = ST.state;
    const degs = useWysch
      ? (() => {
          const pcs = getWyschnegradskyPitchClasses(composerState.wyschPos);
          return [...pcs, pcs[0] + 24];
        })()
      : (MELODIC_SCALES.find(s => s.id === composerState.scaleId) || MELODIC_SCALES[0]).steps24;

    const rootStep = useWysch ? 0 : composerState.rootStep24;
    ensureQuarterToneGridIfNeeded(degs.map(d => rootStep + d));

    const baseP = composerState.octave + rootStep / 24;
    let idx = 0;
    const chosenSteps = [degs[0]];
    for (let k = 0; k < 7; k++) {
      const stepMove = Math.random() < 0.74 ? (Math.random() < 0.56 ? 1 : -1) : (Math.random() < 0.5 ? 2 : -2);
      idx = Math.max(0, Math.min(degs.length - 1, idx + stepMove));
      chosenSteps.push(degs[idx]);
    }
    chosenSteps[chosenSteps.length - 1] = Math.random() < 0.6 ? degs[0] : degs[Math.min(degs.length - 1, 4)];

    let cursor = state.currentConductorScoreSec;
    const groupId = state.nextGroupId++;
    const createdIds = [];

    chosenSteps.forEach((st24, i) => {
      const dur = i === chosenSteps.length - 1 ? 0.75 : (i % 3 === 1 ? 0.42 : 0.30);
      const pVal = Math.max(1.0, Math.min(7.5, baseP + st24 / 24));
      const vec = {
        id: state.nextId++,
        type: "step",
        groupId,
        groupLabel: useWysch ? `Wyschnegradsky Key ${composerState.wyschPos + 1}` : "Lyrical Phrase",
        voice: state.activeVoice,
        inst: state.activeInst,
        t0: Math.round(cursor * 1000) / 1000,
        t1: Math.round((cursor + dur * 0.95) * 1000) / 1000,
        p0: pVal,
        p1: pVal,
        a0: 74 + Math.min(18, i * 2),
        a1: 70,
        legato: true
      };
      state.vectors.push(vec);
      createdIds.push(vec.id);
      cursor += dur;
    });

    state.scoreDuration = Math.max(state.scoreDuration, Math.ceil((cursor + 1.5) * 2) / 2);
    if (composerState.autoAdvanceCursor) {
      state.currentConductorScoreSec = Math.round(cursor * 100) / 100;
    }
    ST.setSelection(createdIds);
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    auditionSelectedGroup(true);
    ST.showToast(`Sprayed 8-note lyrical phrase (${createdIds.length} notes selected)`);
  }

  /**
   * Updates the inline Etude overwrite-confirmation card and highlights any
   * queued Etude button so accidental clicks cannot wipe an existing score.
   */
  function renderEtudeConfirmUI() {
    const box = document.getElementById("compEtudeConfirmBox");
    const titleEl = document.getElementById("compEtudeConfirmTitle");
    const msgEl = document.getElementById("compEtudeConfirmMsg");
    const pendingId = composerState.pendingEtudeId;

    document.querySelectorAll("[data-comp-etude]").forEach(btn => {
      const isPending = Boolean(pendingId && btn.dataset.compEtude === pendingId);
      btn.className = isPending
        ? "text-left p-1.5 rounded-lg bg-rose-950/60 border border-rose-400 ring-1 ring-rose-400/60 transition"
        : "text-left p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 transition";
    });

    if (!box) return;
    if (!pendingId) {
      box.classList.add("hidden");
      return;
    }

    const et = ETUDE_BLUEPRINTS.find(e => e.id === pendingId) || ETUDE_BLUEPRINTS[0];
    const noteCount = Array.isArray(ST.state.vectors) ? ST.state.vectors.length : 0;
    if (titleEl) {
      titleEl.textContent = `⚠️ Replace current score (${noteCount} note${noteCount === 1 ? "" : "s"})?`;
    }
    if (msgEl) {
      msgEl.textContent = `Loading Etude ${et.num} ("${et.title}") clears all current notes on the canvas.`;
    }
    box.classList.remove("hidden");
    try {
      box.scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (_) {}
  }

  function cancelPendingEtudeLoad(showMsg = false) {
    if (!composerState.pendingEtudeId) return;
    composerState.pendingEtudeId = null;
    renderEtudeConfirmUI();
    if (showMsg && typeof ST.showToast === "function") {
      ST.showToast("Cancelled — current score kept intact");
    }
  }

  function requestLoadEtudeBlueprint(etudeId) {
    const noteCount = Array.isArray(ST.state.vectors) ? ST.state.vectors.length : 0;
    if (noteCount === 0) {
      loadEtudeBlueprintToCanvas(etudeId);
      return;
    }
    composerState.pendingEtudeId = etudeId;
    renderEtudeConfirmUI();
    const et = ETUDE_BLUEPRINTS.find(e => e.id === etudeId) || ETUDE_BLUEPRINTS[0];
    if (typeof ST.showToast === "function") {
      ST.showToast(`Confirm below to replace ${noteCount} note${noteCount === 1 ? "" : "s"} with Etude ${et.num}`);
    }
  }

  function loadEtudeBlueprintToCanvas(etudeId = composerState.etudeId) {
    const et = ETUDE_BLUEPRINTS.find(e => e.id === etudeId) || ETUDE_BLUEPRINTS[0];
    const state = ST.state;
    composerState.etudeId = et.id;
    composerState.pendingEtudeId = null;
    renderEtudeConfirmUI();

    ST.stopPlayback(true);

    state.pitchGrid = "24-EDO";
    const gridSel = document.getElementById("selectPitchGrid");
    if (gridSel) gridSel.value = "24-EDO";

    et.voices.forEach((instId, vIdx) => {
      state.voices[vIdx].defaultInst = instId;
      state.voices[vIdx].muted = false;
      state.voices[vIdx].solo = false;
    });
    state.activeInst = state.voices[state.activeVoice].defaultInst;
    const actInst = document.getElementById("selectActiveInst");
    if (actInst) actInst.value = String(state.activeInst);

    const rootP = 4.0 + composerState.rootStep24 / 24;
    const events = et.buildEvents(rootP);
    const groupId = state.nextGroupId++;
    state.vectors = [];
    let maxT = 8.0;

    events.forEach(ev => {
      if (ev.t1 > maxT) maxT = ev.t1;
      state.vectors.push({
        id: state.nextId++,
        type: "step",
        groupId,
        groupLabel: `Etude ${et.num}: ${et.title}`,
        voice: ev.voice,
        inst: ev.inst,
        t0: ev.t0,
        t1: ev.t1,
        p0: Math.max(1.0, Math.min(7.5, ev.p)),
        p1: Math.max(1.0, Math.min(7.5, ev.p)),
        a0: ev.a,
        a1: Math.round(ev.a * 0.9),
        legato: true
      });
    });

    state.scoreDuration = Math.ceil((maxT + 1.0) * 2) / 2;
    state.tempoPoints = [{ t: 0, mult: 1.0 }, { t: state.scoreDuration, mult: 1.0 }];
    if (typeof ST.invalidateMinimapCache === "function") {
      ST.invalidateMinimapCache();
    }
    ST.setImportedScoreBadge(`🎼 Etude ${et.num}: ${et.title}`, et.desc);
    ST.setSelection(state.vectors.map(v => v.id));
    ST.renderVoiceCards();
    ST.renderXenMatrixUI();
    ST.fitScoreToView();
    ST.syncInspectorFromSelection();
    renderComposerSelectionDeck();
    ST.showToast(`Loaded Etude ${et.num}: "${et.title}" — press Play!`);
  }

  // ==========================================================================
  // 5. SIDEBAR COMPOSER PANEL UI & LIVE INTERFERENCE WAVEFORM RENDERER
  // ==========================================================================
  function drawDiscordantBassWave() {
    const canvas = document.getElementById("compBeatWaveCanvas");
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(220, rect.width || 300);
    const h = Math.max(76, rect.height || 86);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = "#060a15";
    ctx.fillRect(0, 0, w, h);

    const rootP = 4.0 + composerState.rootStep24 / 24;
    const upperSteps = composerState.discordUpper === "major"
      ? [0, 8, 14]
      : composerState.discordUpper === "neutral"
      ? [0, 7, 14]
      : [0, 6, 14];
    const bassP = rootP - 1.0 + composerState.discordOffset24 / 24;
    const pList = [bassP, ...upperSteps.map(s => rootP + s / 24)];

    const fBass2 = ST.pitchToFreq(bassP) * 2;
    const fRoot = ST.pitchToFreq(pList[1]);
    const fThird = ST.pitchToFreq(pList[2]);
    const beatHz = findDominantBeatingHzP(pList);
    const rough = computeChordRoughnessP(pList);

    ctx.strokeStyle = "rgba(148,163,184,0.18)";
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    ctx.beginPath();
    const durSec = 0.28;
    const samples = 280;
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * durSec;
      const val = 0.45 * Math.sin(2 * Math.PI * fBass2 * t) +
                  0.45 * Math.sin(2 * Math.PI * fRoot * t) +
                  0.12 * Math.sin(2 * Math.PI * fThird * t);
      const x = (i / samples) * w;
      const y = h / 2 - val * (h * 0.39);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = composerState.discordOffset24 === 0 ? "#34d399" : "#f43f5e";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const badge = document.getElementById("compBeatHzReadout");
    if (badge) {
      badge.textContent = composerState.discordOffset24 === 0
        ? `0.0 Hz Lock • Rough ${rough}`
        : `${beatHz.toFixed(1)} Hz Beat • Rough ${rough}`;
      badge.className = composerState.discordOffset24 === 0
        ? "mono text-[10px] text-emerald-300 font-semibold"
        : "mono text-[10px] text-rose-300 font-semibold";
    }
  }

  function renderComposerSelectionDeck() {
    const sel = ST.getSelectedVectors();
    const statusEl = document.getElementById("compGroupStatus");
    const notesEl = document.getElementById("compGroupNotes");
    const hudBadge = document.getElementById("groupHudCountBadge");

    if (!sel.length) {
      if (statusEl) statusEl.textContent = "No Notes Selected";
      if (notesEl) notesEl.textContent = "Spray a chord or drag-select notes on the canvas to invert or transpose.";
      return;
    }

    const sortedP = [...sel].sort((a, b) => a.p0 - b.p0);
    const label = sel[0].groupLabel && sel.length > 1
      ? `${sel[0].groupLabel} (${sel.length})`
      : `${sel.length} Note${sel.length > 1 ? "s" : ""} Selected`;
    if (statusEl) statusEl.textContent = label;
    if (hudBadge) hudBadge.textContent = label;

    if (notesEl) {
      const previewNames = sortedP.slice(0, 6).map(v => format24NameFromP(v.p0));
      const extra = sortedP.length > 6 ? ` +${sortedP.length - 6}` : "";
      const rough = sel.length >= 2 ? ` • Rough ${computeChordRoughnessP(sortedP.slice(0, 6).map(v => v.p0))}` : "";
      notesEl.textContent = `${previewNames.join(" – ")}${extra}${rough}`;
    }
  }

  function renderChordTemplateDetails() {
    const tpl = CHORD_TEMPLATES.find(c => c.id === composerState.chordQualityId) || CHORD_TEMPLATES[0];
    const rootP = composerState.octave + composerState.rootStep24 / 24;
    const absP = tpl.steps24.map(st => rootP + st / 24);
    const rough = computeChordRoughnessP(absP);
    const beatHz = findDominantBeatingHzP(absP);

    document.querySelectorAll("[data-comp-chord]").forEach(btn => {
      const active = btn.dataset.compChord === tpl.id;
      const isNative = btn.dataset.compFam === "24-EDO Native";
      btn.className = active
        ? "text-left px-2 py-1.5 rounded-lg border border-cyan-400 bg-cyan-500/20 text-white transition"
        : isNative
        ? "text-left px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-900/90 hover:border-amber-500/40 text-slate-200 transition"
        : "text-left px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-900/60 hover:border-slate-700 text-slate-300 transition";
    });

    const titleEl = document.getElementById("compChordTitle");
    const descEl = document.getElementById("compChordDesc");
    const metricsEl = document.getElementById("compChordMetrics");
    if (titleEl) {
      titleEl.textContent = `${NOTE_NAMES_24[composerState.rootStep24]}${composerState.octave} ${tpl.name}`;
    }
    if (descEl) descEl.textContent = tpl.desc;
    if (metricsEl) {
      const centsStr = tpl.steps24.map(s => `${s * 50}¢`).join("/");
      const beatStr = beatHz > 0.8 ? `${beatHz.toFixed(1)}Hz beat` : "Pure lock";
      metricsEl.textContent = `[${centsStr}] • Roughness ${rough} • ${beatStr}`;
    }
  }

  function renderProgressionPreview() {
    const prog = VOICE_LEADING_PROGS.find(p => p.id === composerState.progId) || VOICE_LEADING_PROGS[0];
    const box = document.getElementById("compProgMatrix");
    const desc = document.getElementById("compProgDesc");
    if (desc) desc.textContent = prog.rationale;
    if (!box) return;

    const rootStep = composerState.rootStep24;
    const voices = ["S", "A", "T", "B"];
    let html = `<div class="grid grid-cols-5 gap-1 text-[10px] mono">`;
    html += `<div class="text-slate-500 py-1">SATB</div>`;
    prog.chords.forEach(ch => {
      html += `<div class="text-center py-1 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-semibold truncate px-0.5">${ch.label}</div>`;
    });
    for (let v = 3; v >= 0; v--) {
      html += `<div class="text-slate-400 font-bold py-1">${voices[3 - v]}</div>`;
      prog.chords.forEach((ch, ci) => {
        const st = rootStep + ch.notes24[v];
        const p = 4.0 + st / 24;
        let delta = "";
        if (ci > 0) {
          const d = ch.notes24[v] - prog.chords[ci - 1].notes24[v];
          delta = d === 0
            ? `<span class="text-slate-500">•</span>`
            : `<span class="${Math.abs(d) === 1 ? "text-amber-300" : "text-cyan-300"}">${d > 0 ? "+" : ""}${d * 50}¢</span>`;
        }
        html += `<div class="px-1 py-1 rounded bg-slate-950 border border-slate-800/80 flex items-center justify-between"><span>${format24NameFromP(p)}</span>${delta}</div>`;
      });
    }
    html += `</div>`;
    box.innerHTML = html;
  }

  function renderWyschCyclePreview() {
    const pos = composerState.wyschPos;
    const curr = new Set(getWyschnegradskyPitchClasses(pos));
    const prev = new Set(getWyschnegradskyPitchClasses((pos + 23) % 24));
    let added = 0;
    let dropped = 0;
    curr.forEach(x => { if (!prev.has(x)) added = x; });
    prev.forEach(x => { if (!curr.has(x)) dropped = x; });

    const rootIdx = (pos * 11) % 24;
    const lbl = document.getElementById("compWyschLabel");
    if (lbl) {
      lbl.textContent = `Key ${pos + 1}/24 (${NOTE_NAMES_24[rootIdx]}) • +${NOTE_NAMES_24[added]} / −${NOTE_NAMES_24[dropped]}`;
    }
  }

  function setComposerSubTab(sub) {
    composerState.subTab = sub;
    if (sub !== "progs" && composerState.pendingEtudeId) {
      cancelPendingEtudeLoad(false);
    }
    document.querySelectorAll("[data-csub]").forEach(b => {
      const on = b.dataset.csub === sub;
      b.className = on
        ? "flex-1 py-1 px-2 rounded-md text-[11px] font-semibold bg-cyan-500 text-slate-950 transition"
        : "flex-1 py-1 px-2 rounded-md text-[11px] font-medium text-slate-300 hover:bg-slate-800 transition";
    });
    const secChords = document.getElementById("compSecChords");
    const secBass = document.getElementById("compSecBass");
    const secProgs = document.getElementById("compSecProgs");
    if (secChords) secChords.classList.toggle("hidden", sub !== "chords");
    if (secBass) secBass.classList.toggle("hidden", sub !== "bass");
    if (secProgs) secProgs.classList.toggle("hidden", sub !== "progs");
    if (sub === "bass") requestAnimationFrame(drawDiscordantBassWave);
  }

  // ==========================================================================
  // 6. PUBLICATION-READY CONSERVATORY RESEARCH PAPER & PDF PRINT ENGINE
  // ==========================================================================
  function calcEdoErrorCents(edo, ratio) {
    const target = 1200 * Math.log2(ratio);
    const step = 1200 / edo;
    return Math.abs(Math.round(target / step) * step - target).toFixed(2);
  }

  function buildResearchPaperHtml() {
    const edoBench = [
      ["3:2 Perfect Fifth", 1.5],
      ["5:4 Major Third", 1.25],
      ["6:5 Minor Third", 1.2],
      ["7:4 Harmonic Seventh", 1.75],
      ["11:8 Undecimal Major Fourth", 11 / 8],
      ["11:9 Neutral Third", 11 / 9],
      ["12:11 Neutral Second", 12 / 11],
      ["11:6 Neutral Seventh", 11 / 6]
    ];

    const edoRowsHtml = edoBench.map(([name, rat]) => `
      <tr>
        <td class="py-1.5 px-3 font-semibold">${name}</td>
        <td class="py-1.5 px-3 mono">${(1200 * Math.log2(rat)).toFixed(2)}¢</td>
        <td class="py-1.5 px-3 mono">${calcEdoErrorCents(12, rat)}¢</td>
        <td class="py-1.5 px-3 mono font-bold text-teal-800">${calcEdoErrorCents(24, rat)}¢</td>
        <td class="py-1.5 px-3 mono">${calcEdoErrorCents(31, rat)}¢</td>
        <td class="py-1.5 px-3 mono">${calcEdoErrorCents(53, rat)}¢</td>
      </tr>
    `).join("");

    const intervalRowsHtml = INTERVAL_DATA_24.map(row => {
      const err = Math.abs(row.steps * 50 - 1200 * Math.log2(row.ratioVal)).toFixed(2);
      return `
        <tr>
          <td class="py-1 px-2.5 mono font-semibold">${row.steps}</td>
          <td class="py-1 px-2.5 mono">${row.steps * 50}¢</td>
          <td class="py-1 px-2.5 font-semibold">${row.name}</td>
          <td class="py-1 px-2.5 mono">${row.ratio} (${err}¢)</td>
          <td class="py-1 px-2.5">${row.role}</td>
        </tr>
      `;
    }).join("");

    const chordRowsHtml = CHORD_TEMPLATES.map(c => {
      const pList = c.steps24.map(s => 4.0 + s / 24);
      const rough = computeChordRoughnessP(pList);
      return `
        <tr>
          <td class="py-1.5 px-2.5 font-semibold">${c.name}</td>
          <td class="py-1.5 px-2.5 mono">[${c.steps24.join(", ")}] (${c.steps24.map(s => s * 50 + "¢").join(" / ")})</td>
          <td class="py-1.5 px-2.5 mono">${c.ratioFeel}</td>
          <td class="py-1.5 px-2.5 mono">${rough}</td>
          <td class="py-1.5 px-2.5">${c.desc}</td>
        </tr>
      `;
    }).join("");

    const progCardsHtml = VOICE_LEADING_PROGS.map(p => `
      <div class="paper-avoid-break border border-stone-300 rounded-lg p-3 space-y-1.5">
        <div class="flex justify-between items-baseline">
          <h4 class="font-bold text-sm text-stone-900">${p.name}</h4>
          <span class="text-xs italic text-stone-600">${p.subtitle}</span>
        </div>
        <div class="mono text-xs text-teal-900 bg-stone-100 px-2.5 py-1.5 rounded">
          ${p.chords.map(ch => `${ch.label} [${ch.notes24.map(st => format24NameFromP(4 + st / 24)).join("-")}]`).join("  →  ")}
        </div>
        <p class="text-xs text-stone-700 leading-relaxed">${p.rationale}</p>
      </div>
    `).join("");

    return `
      <article class="space-y-6 text-stone-900 leading-relaxed">
        <header class="border-b-2 border-stone-800 pb-4">
          <p class="text-xs uppercase tracking-widest text-teal-800 font-semibold">Spectral Tones Conservatory Monograph • Microtonal Composition Treatise</p>
          <h1 class="text-2xl sm:text-3xl font-bold mt-1 text-stone-950">Unified 24-EDO Composition: Quarter-Tone Harmony, Parsimonious Voice Leading, Lyrical Scales &amp; Reimagined Alberti Bass</h1>
          <p class="text-xs text-stone-600 mt-1.5">Reference Standard: A4 = 440 Hz • 24 Equal Divisions of the Octave (50.0¢ per step) • Shorthand: ↑ (+50¢), ↓ (−50¢)</p>
        </header>

        <section class="space-y-2.5">
          <h2 class="text-lg font-bold text-stone-950 border-b border-stone-300 pb-1">1. Why 24-EDO Refuses to Orbit 12-EDO: Hardware History &amp; 11-Limit Acoustics</h2>
          <p class="text-sm">For over a century, quarter-tone composition lived along a physical fault line: placing two standard 12-EDO pianos side by side tuned 50 cents apart fractured the composer's mental model into two separate 12-tone planes ("Piano A" and "Piano B"). Unified digital notation and multi-sampled spectral playback dissolve that barrier permanently, revealing 24-EDO as a single contiguous pitch continuum.</p>
          <p class="text-sm">Acoustically, higher divisions such as 31-EDO and 53-EDO sweeten 5-limit major (5:4) and minor (6:5) thirds, pulling composers back into polished Western diatonic habits. <strong>24-EDO deliberately refuses to sweeten 5-limit thirds</strong> (retaining 12-EDO's 13.7¢ and 15.6¢ edges) while locking onto the <strong>11th harmonic (11:8 ≈ 550¢, 1.32¢ error)</strong> and undecimal neutral intervals (<strong>12:11 ≈ 150¢</strong> and <strong>11:6 ≈ 1050¢</strong>, both within 0.64¢).</p>
          <div class="paper-avoid-break overflow-x-auto pt-1">
            <table class="w-full text-xs border border-stone-300 border-collapse">
              <thead class="bg-stone-200 text-stone-800">
                <tr>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">Harmonic Ratio</th>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">Just Cents</th>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">12-EDO Err</th>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">24-EDO Err</th>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">31-EDO Err</th>
                  <th class="py-1.5 px-3 text-left border-b border-stone-300">53-EDO Err</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-200">${edoRowsHtml}</tbody>
            </table>
          </div>
        </section>

        <section class="space-y-2.5">
          <h2 class="text-lg font-bold text-stone-950 border-b border-stone-300 pb-1">2. Native Sonorities, Sensory Roughness &amp; 50¢ Parsimonious Voice Leading</h2>
          <p class="text-sm">Splitting every semitone in half expands the binary of major versus minor into a continuous expressive spectrum: <strong>Neutral Triads</strong> [0, 7, 14] bisect the fifth at 350¢ in weightless equilibrium; <strong>Subminor</strong> (250¢) and <strong>Supermajor</strong> (450¢) triads darken or brighten interior drive; <strong>Narrow (650¢)</strong> and <strong>Wide (750¢)</strong> fifths replace static consonance with directional tension; and <strong>Cross-Grid Split Bass</strong> voicings pit pure upper triads against a ±50¢ detuned bass fundamental.</p>
          <div class="paper-avoid-break overflow-x-auto pt-1">
            <table class="w-full text-xs border border-stone-300 border-collapse">
              <thead class="bg-stone-200 text-stone-800">
                <tr>
                  <th class="py-1.5 px-2.5 text-left border-b border-stone-300">Sonority</th>
                  <th class="py-1.5 px-2.5 text-left border-b border-stone-300">24-EDO Steps &amp; Cents</th>
                  <th class="py-1.5 px-2.5 text-left border-b border-stone-300">Ratio Feel</th>
                  <th class="py-1.5 px-2.5 text-left border-b border-stone-300">Roughness</th>
                  <th class="py-1.5 px-2.5 text-left border-b border-stone-300">Compositional Role</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stone-200">${chordRowsHtml}</tbody>
            </table>
          </div>
          <h3 class="text-sm font-bold text-stone-900 pt-2">Four Non-Diatonic SATB Voice-Leading Sentences</h3>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">${progCardsHtml}</div>
        </section>

        <section class="space-y-2.5">
          <h2 class="text-lg font-bold text-stone-950 border-b border-stone-300 pb-1">3. Lyrical Melodic Scales &amp; Wyschnegradsky's 13-Tone Circle of Major Fourths</h2>
          <p class="text-sm">Memorable microtonal melody derives tonal gravity from <em>asymmetrical</em> consecutive step widths—contrasting 50¢ leading edges, 100¢ semitones, 150¢ neutral seconds, and 200¢ whole tones (as in <strong>Maqam Rast</strong> [200–150–150–200–200–150–150¢] and <strong>Maqam Bayati</strong> [150–150–200–200–100–200–200¢]).</p>
          <p class="text-sm">In his <em>24 Quarter-Tone Preludes, Op. 22</em> (1934), Ivan Wyschnegradsky constructed the structural counterpart to Bach's <em>Well-Tempered Clavier</em> by stacking 13 consecutive major fourths (+11 steps = 550¢). The resulting 13-tone scale contains eleven 100¢ steps and two 50¢ seams; each modulation by +550¢ around the 24-key cycle retains <strong>12 of 13 common tones</strong>, dropping only one pitch and introducing one new pitch.</p>
        </section>

        <section class="space-y-2.5">
          <h2 class="text-lg font-bold text-stone-950 border-b border-stone-300 pb-1">4. Reimagined Alberti Bass &amp; Cross-Grid Discordant Pedals</h2>
          <p class="text-sm">Classical Alberti accompaniment transforms inside 24-EDO along two axes: (1) <strong>Neutral-Third Alberti</strong> (C3–G3–E↓3–G3) and <strong>Narrow-Fifth Alberti</strong> (C3–G↓3–E↓3–G↓3) replace predictable tonic/dominant rocking with luminous suspension or coiled forward lean; and (2) <strong>Cross-Grid Discordant Pedals</strong> place B↑2 (−50¢) or C↑3 (+50¢) beneath a spotless C4–E4–G4 upper triad. Because the bass note's 2nd harmonic collides 50 cents against C4 (261.6 Hz vs. 254.2 Hz), it generates an unmistakable <strong>~7.4 Hz physical acoustic pulse</strong> whose eventual snap onto C3 delivers hard-earned harmonic release.</p>
        </section>

        <section class="paper-avoid-break space-y-2">
          <h2 class="text-lg font-bold text-stone-950 border-b border-stone-300 pb-1">5. Complete 24-EDO Interval Resolution Reference (0¢ – 1200¢)</h2>
          <table class="w-full text-[11px] border border-stone-300 border-collapse">
            <thead class="bg-stone-200 text-stone-800">
              <tr>
                <th class="py-1 px-2.5 text-left border-b border-stone-300">Steps</th>
                <th class="py-1 px-2.5 text-left border-b border-stone-300">Cents</th>
                <th class="py-1 px-2.5 text-left border-b border-stone-300">Interval</th>
                <th class="py-1 px-2.5 text-left border-b border-stone-300">Ratio (Error)</th>
                <th class="py-1 px-2.5 text-left border-b border-stone-300">Expressive Function</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stone-200">${intervalRowsHtml}</tbody>
          </table>
        </section>
      </article>
    `;
  }

  function openResearchPaperModal() {
    const modal = document.getElementById("researchPaperModal");
    const content = document.getElementById("researchPaperPrintRoot");
    if (!modal || !content) return;
    if (!content.dataset.rendered) {
      content.innerHTML = buildResearchPaperHtml();
      content.dataset.rendered = "1";
    }
    modal.classList.remove("hidden");
  }

  // ==========================================================================
  // 7. INITIALIZE COMPOSER PANEL DOM & BINDINGS
  // ==========================================================================
  function initHarmonyComposerUI() {
    const panel = document.getElementById("panelComposer");
    if (!panel) return;

    const rootOptionsHtml = NOTE_NAMES_24.map((nm, idx) => {
      const tag = idx % 2 === 1 ? "Grid B (+50¢)" : "12-EDO";
      return `<option value="${idx}">${nm} (${idx * 50}¢ • ${tag})</option>`;
    }).join("");

    panel.innerHTML = `
      <div class="bg-slate-950/90 border border-cyan-500/35 rounded-xl p-2.5 space-y-2.5">
        <div class="flex items-center justify-between gap-1.5">
          <div>
            <h2 class="text-xs font-bold uppercase tracking-wider text-cyan-300">Harmony &amp; Chord Sprayer</h2>
            <p class="text-[10px] text-slate-400">Spray chords, Alberti bass &amp; progressions — stays selected!</p>
          </div>
          <button id="btnSidebarOpenPaper" class="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[10px] font-semibold shrink-0" title="Open Printable 24-EDO Research Paper & Save as PDF">
            📖 Paper / PDF
          </button>
        </div>

        <!-- Sub-navigation pills -->
        <div class="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-lg p-0.5">
          <button data-csub="chords" class="flex-1 py-1 px-2 rounded-md text-[11px] font-semibold bg-cyan-500 text-slate-950 transition">🎹 Chords</button>
          <button data-csub="bass" class="flex-1 py-1 px-2 rounded-md text-[11px] font-medium text-slate-300 hover:bg-slate-800 transition">🎸 Alberti/Bass</button>
          <button data-csub="progs" class="flex-1 py-1 px-2 rounded-md text-[11px] font-medium text-slate-300 hover:bg-slate-800 transition">🎼 Progs/Melody</button>
        </div>

        <!-- Shared Root & Register Bar -->
        <div class="grid grid-cols-3 gap-1.5 text-xs">
          <div class="col-span-2">
            <label class="text-[10px] text-slate-400 block mb-0.5">Root Note (24-EDO / 12-EDO)</label>
            <select id="compRootSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs font-semibold text-amber-300 mono">
              ${rootOptionsHtml}
            </select>
          </div>
          <div>
            <label class="text-[10px] text-slate-400 block mb-0.5">Octave</label>
            <select id="compOctSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs mono text-slate-200">
              <option value="2">Oct 2</option>
              <option value="3">Oct 3</option>
              <option value="4" selected>Oct 4</option>
              <option value="5">Oct 5</option>
            </select>
          </div>
        </div>

        <!-- SUB-TAB 1: CHORD SPRAYER -->
        <div id="compSecChords" class="space-y-2">
          <div class="grid grid-cols-2 gap-1.5 text-xs">
            <div>
              <label class="text-[10px] text-slate-400 block mb-0.5">Spray Style</label>
              <select id="compVoicingSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-cyan-200">
                <option value="block" selected>Block Chord</option>
                <option value="strum">Rolled Strum (Harp/Piano)</option>
                <option value="arpUp">Arpeggio Up ↑</option>
                <option value="arpDown">Arpeggio Down ↓</option>
                <option value="satb">4-Voice SATB (V1–V4)</option>
              </select>
            </div>
            <div>
              <label class="text-[10px] text-slate-400 block mb-0.5">Duration</label>
              <select id="compDurSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs mono text-slate-200">
                <option value="0.5">0.50s (Beat)</option>
                <option value="1.0" selected>1.00s (Half)</option>
                <option value="1.6">1.60s (Bar)</option>
                <option value="2.4">2.40s (Hold)</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-1 text-[11px]">
            ${CHORD_TEMPLATES.map(c => `
              <button type="button" data-comp-chord="${c.id}" data-comp-fam="${c.family}" class="text-left px-2 py-1.5 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-200 transition">
                <div class="font-semibold leading-tight truncate">${c.short}</div>
                <div class="text-[9.5px] mono text-slate-400">[${c.steps24.join(",")}]</div>
              </button>
            `).join("")}
          </div>

          <div class="bg-slate-900/90 border border-slate-800 rounded-lg p-2 space-y-1">
            <div class="flex items-center justify-between gap-1">
              <span id="compChordTitle" class="text-xs font-bold text-white">C4 Neutral Triad</span>
              <button id="btnCompMorphSelected" class="px-1.5 py-0.5 rounded bg-fuchsia-950/90 hover:bg-fuchsia-900 border border-fuchsia-500/40 text-[10px] text-fuchsia-200 font-semibold" title="Morph currently selected chord group into this chord quality">
                ↻ Morph Group
              </button>
            </div>
            <div id="compChordMetrics" class="text-[10px] mono text-cyan-300">[0¢/350¢/700¢] • Roughness 1.50</div>
            <p id="compChordDesc" class="text-[10.5px] text-slate-400 leading-snug"></p>
          </div>

          <div class="flex items-center gap-1.5">
            <button id="btnSprayChordNow" class="flex-1 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow shadow-cyan-500/20 transition">
              ✦ Spray Chord @ Playhead
            </button>
            <button id="btnArmCanvasSpray" class="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-300 font-semibold text-xs transition" title="Activate Canvas Chord Brush — click or drag anywhere on the 2D canvas to spray!">
              🎹 Brush
            </button>
          </div>

          <label class="flex items-center gap-1.5 text-[10.5px] text-slate-400 cursor-pointer">
            <input id="chkAutoAdvance" type="checkbox" checked class="accent-cyan-400" />
            <span>Auto-advance playhead after spraying (fast progression building)</span>
          </label>
        </div>

        <!-- SUB-TAB 2: ALBERTI BASS & CROSS-GRID DISCORDANT LAB -->
        <div id="compSecBass" class="hidden space-y-2">
          <div class="space-y-1">
            ${ALBERTI_PATTERNS.map(p => `
              <button type="button" data-comp-alb="${p.id}" class="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/90 hover:border-cyan-500/40 transition flex items-center justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-[11px] font-semibold text-slate-100 truncate">${p.name}</div>
                  <div class="text-[9.5px] mono text-slate-400">${p.pattern24.map(s => s * 50 + "¢").join(" → ")}</div>
                </div>
                <span class="text-[9.5px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 shrink-0">${p.badge}</span>
              </button>
            `).join("")}
          </div>

          <div class="flex items-center justify-between gap-2 text-[11px] bg-slate-900/80 border border-slate-800 rounded-lg px-2.5 py-1.5">
            <label class="flex items-center gap-1 text-slate-300">
              <span>Bars:</span>
              <select id="compAlbRepeats" class="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 mono text-xs">
                <option value="1">1×</option>
                <option value="2" selected>2×</option>
                <option value="4">4×</option>
              </select>
            </label>
            <label class="flex items-center gap-1.5 text-slate-300 cursor-pointer">
              <input id="chkAlbUpper" type="checkbox" checked class="accent-cyan-400" />
              <span>Upper Triad Hold</span>
            </label>
          </div>

          <button id="btnSprayAlberti" class="w-full py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition">
            ✦ Spray Alberti / Bass Pattern
          </button>

          <!-- Cross-Grid Discordant Bass Waveform Interferometer -->
          <div class="pt-1.5 border-t border-slate-800 space-y-1.5">
            <div class="flex items-center justify-between">
              <span class="text-[10.5px] font-semibold text-rose-300">Cross-Grid Bass Beating Lab</span>
              <span id="compBeatHzReadout" class="mono text-[10px] text-rose-300 font-semibold">7.4 Hz Beat</span>
            </div>
            <div class="flex items-center gap-1.5 text-[10.5px]">
              <span class="text-slate-400">Bass Offset:</span>
              <input id="compDiscordSlider" type="range" min="-2" max="2" step="1" value="-1" class="flex-1" />
              <span id="compDiscordVal" class="mono text-amber-300 w-12 text-right">−50¢</span>
            </div>
            <canvas id="compBeatWaveCanvas" class="w-full h-20 rounded-lg border border-slate-800 bg-slate-950"></canvas>
            <button id="btnSprayDiscordantPedal" class="w-full py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 font-semibold text-[11px] transition">
              ✦ Spray Split-Bass Swell @ Playhead
            </button>
          </div>
        </div>

        <!-- SUB-TAB 3: VOICE-LEADING PROGRESSIONS, SCALES & ETUDES -->
        <div id="compSecProgs" class="hidden space-y-2.5">
          <div class="space-y-1.5">
            <label class="text-[10px] uppercase tracking-wider text-cyan-300 font-bold block">4-Voice Quarter-Tone Progressions (V1–V4)</label>
            <select id="compProgSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-semibold text-slate-100">
              ${VOICE_LEADING_PROGS.map(p => `<option value="${p.id}">${p.name} (${p.subtitle})</option>`).join("")}
            </select>
            <div id="compProgMatrix" class="pt-0.5"></div>
            <p id="compProgDesc" class="text-[10px] text-slate-400 leading-snug"></p>
            <button id="btnSprayProg" class="w-full py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs transition">
              ✦ Spray 4-Voice Progression (V1–V4)
            </button>
          </div>

          <div class="pt-2 border-t border-slate-800 space-y-1.5">
            <label class="text-[10px] uppercase tracking-wider text-amber-300 font-bold block">Melodic Scales &amp; Wyschnegradsky 13-Tone Cycle</label>
            <select id="compScaleSelect" class="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs text-slate-200">
              ${MELODIC_SCALES.map(s => `<option value="${s.id}">${s.name}</option>`).join("")}
            </select>
            <button id="btnSprayScalePhrase" class="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-amber-400/40 text-amber-200 font-semibold text-[11px] transition">
              ✦ Spray Lyrical Scale Phrase
            </button>

            <div class="bg-slate-900/80 border border-slate-800 rounded-lg p-2 space-y-1">
              <div class="flex items-center justify-between text-[10px]">
                <span class="text-slate-400">Op. 22 Circle of Major 4ths:</span>
                <span id="compWyschLabel" class="mono text-fuchsia-300 font-semibold">Key 1/24 (C)</span>
              </div>
              <input id="compWyschSlider" type="range" min="0" max="23" value="0" class="w-full" />
              <button id="btnSprayWyschPhrase" class="w-full py-1 rounded bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/50 text-fuchsia-200 text-[10.5px] font-semibold transition">
                ✦ Spray 13-Tone Field Phrase
              </button>
            </div>
          </div>

          <div class="pt-2 border-t border-slate-800 space-y-1.5">
            <label class="text-[10px] uppercase tracking-wider text-emerald-300 font-bold block">4 Native 24-EDO Etude Blueprints</label>
            <div class="grid grid-cols-2 gap-1">
              ${ETUDE_BLUEPRINTS.map(et => `
                <button type="button" data-comp-etude="${et.id}" class="text-left p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 transition">
                  <div class="text-[10px] mono text-emerald-300 font-bold">Etude ${et.num}</div>
                  <div class="text-[11px] font-semibold text-slate-100 truncate">${et.title}</div>
                </button>
              `).join("")}
            </div>
            <div id="compEtudeConfirmBox" class="hidden rounded-lg bg-rose-950/90 border border-rose-500/70 p-2 space-y-1.5 shadow-lg">
              <div id="compEtudeConfirmTitle" class="text-[11px] font-bold text-rose-200">⚠️ Replace current score?</div>
              <p id="compEtudeConfirmMsg" class="text-[10px] text-rose-100/90 leading-snug">Loading this Etude clears all current notes on the canvas.</p>
              <div class="flex items-center gap-1 pt-0.5">
                <button type="button" id="btnConfirmEtudeLoad" class="flex-1 py-1 px-2 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold text-[10.5px] transition">
                  Confirm &amp; Replace
                </button>
                <button type="button" id="btnSaveBeforeEtude" class="py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-amber-400/50 text-amber-200 font-semibold text-[10.5px] transition" title="Download current score as .JSON before replacing">
                  💾 .JSON
                </button>
                <button type="button" id="btnCancelEtudeLoad" class="py-1 px-2 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 font-semibold text-[10.5px] transition">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- PERSISTENT SELECTED GROUP TRANSFORM DECK (INVERT / TRANSPOSE / CLONE) -->
      <div class="bg-slate-950/95 border border-emerald-500/40 rounded-xl p-2.5 space-y-2">
        <div class="flex items-center justify-between gap-1">
          <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Selected Group Transform</span>
          <span id="compGroupStatus" class="text-[10px] mono px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-600/50 text-emerald-200 truncate max-w-[175px]">No Notes Selected</span>
        </div>
        <p id="compGroupNotes" class="text-[10.5px] mono text-slate-300 bg-slate-900/90 border border-slate-800 rounded-lg px-2 py-1 truncate">
          Spray a chord or drag-select notes on the canvas.
        </p>

        <div class="grid grid-cols-2 gap-1.5 text-xs">
          <button id="btnGroupInvDown" class="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-semibold transition">
            ▾ Invert Down
          </button>
          <button id="btnGroupInvUp" class="py-1.5 px-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-semibold transition">
            ▴ Invert Up
          </button>
        </div>

        <div class="grid grid-cols-6 gap-1 text-[10.5px] mono">
          <button id="btnTransOctDown" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200" title="Transpose Down 1 Octave (−1200¢)">−Oct</button>
          <button id="btnTransSemiDown" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-200" title="Transpose Down Semitone (−100¢)">−100¢</button>
          <button id="btnTransQtrDown" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-fuchsia-500/40 text-fuchsia-200" title="Transpose Down Quarter-Tone (−50¢)">−50¢</button>
          <button id="btnTransQtrUp" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-fuchsia-500/40 text-fuchsia-200" title="Transpose Up Quarter-Tone (+50¢)">+50¢</button>
          <button id="btnTransSemiUp" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-200" title="Transpose Up Semitone (+100¢)">+100¢</button>
          <button id="btnTransOctUp" class="py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200" title="Transpose Up 1 Octave (+1200¢)">+Oct</button>
        </div>

        <div class="flex items-center gap-1.5 text-xs">
          <button id="btnGroupAudition" class="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold transition">
            ▶ Audition
          </button>
          <button id="btnGroupCloneNext" class="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-semibold transition" title="Clone selected group to the next beat and keep new copy selected">
            ⧉ Next →
          </button>
          <button id="btnGroupDelete" class="px-2.5 py-1.5 rounded-lg bg-rose-950 hover:bg-rose-800 border border-rose-800 text-rose-200 font-semibold transition" title="Delete selected group">
            🗑
          </button>
        </div>
      </div>
    `;

    // Bind Sub-Tabs
    panel.querySelectorAll("[data-csub]").forEach(b => {
      b.onclick = () => setComposerSubTab(b.dataset.csub);
    });

    // Root, Octave, Voicing & Duration selectors
    document.getElementById("compRootSelect").onchange = e => {
      composerState.rootStep24 = Number(e.target.value);
      renderChordTemplateDetails();
      renderProgressionPreview();
      drawDiscordantBassWave();
    };
    document.getElementById("compOctSelect").onchange = e => {
      composerState.octave = Number(e.target.value);
      renderChordTemplateDetails();
    };
    document.getElementById("compVoicingSelect").onchange = e => {
      composerState.voicingStyle = e.target.value;
    };
    document.getElementById("compDurSelect").onchange = e => {
      composerState.durationSec = Number(e.target.value);
    };
    document.getElementById("chkAutoAdvance").onchange = e => {
      composerState.autoAdvanceCursor = e.target.checked;
    };

    // Chord Quality Cards
    panel.querySelectorAll("[data-comp-chord]").forEach(btn => {
      btn.onclick = () => {
        composerState.chordQualityId = btn.dataset.compChord;
        renderChordTemplateDetails();
        // Quick acoustic preview of the selected template
        const tpl = CHORD_TEMPLATES.find(c => c.id === composerState.chordQualityId);
        if (tpl) {
          ST.liveAudio.init();
          const rootP = composerState.octave + composerState.rootStep24 / 24;
          tpl.steps24.forEach((st, idx) => {
            const dummy = ST.makeShape(0, {
              voice: ST.state.activeVoice,
              inst: ST.state.activeInst,
              isPoint: true,
              noteDur: 0.45,
              p0: Math.max(1.0, Math.min(7.5, rootP + st / 24)),
              p1: Math.max(1.0, Math.min(7.5, rootP + st / 24)),
              a0: 76
            });
            ST.synthesizeVectorEvent(
              ST.liveAudio.ctx,
              ST.liveAudio.bus.input,
              dummy,
              ST.liveAudio.ctx.currentTime + 0.01 + (composerState.voicingStyle === "strum" ? idx * 0.025 : 0),
              0.45,
              { pan: ST.VOICE_META[ST.state.activeVoice].pan, stopperSet: ST.liveAudio.activeStoppers }
            );
          });
        }
      };
    });

    document.getElementById("btnCompMorphSelected").onclick = () => {
      if (!morphSelectedGroupQuality(composerState.chordQualityId)) {
        ST.showToast("Select or spray a chord group first to morph its quality");
      }
    };

    document.getElementById("btnSprayChordNow").onclick = () => {
      const t0 = ST.state.currentConductorScoreSec;
      const rootP = composerState.octave + composerState.rootStep24 / 24;
      sprayChordAt(t0, rootP, composerState.durationSec);
      if (composerState.autoAdvanceCursor) {
        ST.state.currentConductorScoreSec = Math.round((t0 + composerState.durationSec + 0.04) * 100) / 100;
      }
    };

    document.getElementById("btnArmCanvasSpray").onclick = () => {
      ST.setActiveTool("chordSpray");
      ST.showToast("Canvas Chord Brush active — click or drag on the 2D plane!");
    };

    // Alberti & Cross-Grid Discordant Bass Controls
    const refreshAlbertiSelectionUI = () => {
      panel.querySelectorAll("[data-comp-alb]").forEach(b => {
        const on = b.dataset.compAlb === composerState.albertiId;
        b.className = on
          ? "w-full text-left px-2.5 py-1.5 rounded-lg border border-amber-400 bg-amber-500/15 transition flex items-center justify-between gap-2"
          : "w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/90 hover:border-cyan-500/40 transition flex items-center justify-between gap-2";
      });
    };
    panel.querySelectorAll("[data-comp-alb]").forEach(b => {
      b.onclick = () => {
        composerState.albertiId = b.dataset.compAlb;
        refreshAlbertiSelectionUI();
      };
    });
    refreshAlbertiSelectionUI();

    document.getElementById("compAlbRepeats").onchange = e => {
      composerState.albertiRepeats = Number(e.target.value);
    };
    document.getElementById("chkAlbUpper").onchange = e => {
      composerState.albertiUpperHold = e.target.checked;
    };
    document.getElementById("btnSprayAlberti").onclick = sprayAlbertiPatternAtPlayhead;

    document.getElementById("compDiscordSlider").oninput = e => {
      composerState.discordOffset24 = Number(e.target.value);
      const cents = composerState.discordOffset24 * 50;
      document.getElementById("compDiscordVal").textContent = `${cents > 0 ? "+" : ""}${cents}¢`;
      drawDiscordantBassWave();
    };
    document.getElementById("btnSprayDiscordantPedal").onclick = () => {
      const state = ST.state;
      const t0 = state.currentConductorScoreSec;
      const dur = Math.max(1.2, composerState.durationSec * 1.6);
      const rootP = 4.0 + composerState.rootStep24 / 24;
      const bassStep = -24 + composerState.discordOffset24;
      ensureQuarterToneGridIfNeeded([composerState.rootStep24 + bassStep]);

      const groupId = state.nextGroupId++;
      const ids = [];
      const notes = [bassStep, 0, 8, 14];
      notes.forEach((st, idx) => {
        const vIdx = idx === 0 ? 3 : (idx - 1) % 3;
        const pVal = Math.max(1.0, Math.min(7.5, rootP + st / 24));
        const vec = {
          id: state.nextId++,
          type: "step",
          groupId,
          groupLabel: `Split-Bass (${composerState.discordOffset24 * 50}¢)`,
          voice: vIdx,
          inst: state.voices[vIdx].defaultInst,
          t0,
          t1: t0 + dur,
          p0: pVal,
          p1: pVal,
          a0: idx === 0 ? 86 : 76,
          a1: 72,
          legato: true
        };
        state.vectors.push(vec);
        ids.push(vec.id);
      });
      state.scoreDuration = Math.max(state.scoreDuration, Math.ceil((t0 + dur + 1.5) * 2) / 2);
      if (composerState.autoAdvanceCursor) state.currentConductorScoreSec = Math.round((t0 + dur + 0.05) * 100) / 100;
      ST.setSelection(ids);
      ST.syncInspectorFromSelection();
      renderComposerSelectionDeck();
      auditionSelectedGroup(true);
      ST.showToast(`Sprayed Cross-Grid Split-Bass Swell (${composerState.discordOffset24 * 50}¢)`);
    };

    // Progressions, Melodic Scales, Wyschnegradsky & Etudes (with Overwrite Confirmation)
    document.getElementById("compProgSelect").onchange = e => {
      composerState.progId = e.target.value;
      renderProgressionPreview();
    };
    document.getElementById("btnSprayProg").onclick = sprayVoiceLeadingProgressionAtPlayhead;

    document.getElementById("compScaleSelect").onchange = e => {
      composerState.scaleId = e.target.value;
    };
    document.getElementById("btnSprayScalePhrase").onclick = () => sprayLyricalPhraseAtPlayhead(false);

    document.getElementById("compWyschSlider").oninput = e => {
      composerState.wyschPos = Number(e.target.value);
      renderWyschCyclePreview();
    };
    document.getElementById("btnSprayWyschPhrase").onclick = () => sprayLyricalPhraseAtPlayhead(true);

    panel.querySelectorAll("[data-comp-etude]").forEach(b => {
      b.onclick = () => requestLoadEtudeBlueprint(b.dataset.compEtude);
    });
    document.getElementById("btnConfirmEtudeLoad").onclick = () => {
      if (composerState.pendingEtudeId) {
        loadEtudeBlueprintToCanvas(composerState.pendingEtudeId);
      }
    };
    document.getElementById("btnSaveBeforeEtude").onclick = () => {
      if (typeof ST.exportScoreJson === "function") {
        ST.exportScoreJson();
      }
    };
    document.getElementById("btnCancelEtudeLoad").onclick = () => {
      cancelPendingEtudeLoad(true);
    };
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && composerState.pendingEtudeId) {
        cancelPendingEtudeLoad(true);
      }
    });

    // Persistent Group Transform Deck & Floating Canvas Group HUD Bindings
    document.getElementById("btnGroupInvDown").onclick = () => invertSelectedGroup(-1);
    document.getElementById("btnGroupInvUp").onclick = () => invertSelectedGroup(1);
    document.getElementById("btnTransOctDown").onclick = () => transposeSelectedGroup(-1.0, "−1 Oct");
    document.getElementById("btnTransOctUp").onclick = () => transposeSelectedGroup(1.0, "+1 Oct");
    document.getElementById("btnTransSemiDown").onclick = () => transposeSelectedGroup(-1 / 12, "−100¢");
    document.getElementById("btnTransSemiUp").onclick = () => transposeSelectedGroup(1 / 12, "+100¢");
    document.getElementById("btnTransQtrDown").onclick = () => transposeSelectedGroup(-1 / 24, "−50¢");
    document.getElementById("btnTransQtrUp").onclick = () => transposeSelectedGroup(1 / 24, "+50¢");
    document.getElementById("btnGroupAudition").onclick = () => auditionSelectedGroup(false);
    document.getElementById("btnGroupCloneNext").onclick = duplicateSelectedGroupNext;
    document.getElementById("btnGroupDelete").onclick = () => ST.deleteSelectedVector();

    const gHud = document.getElementById("groupTransformHud");
    if (gHud) {
      gHud.addEventListener("pointerdown", e => e.stopPropagation());
      document.getElementById("ghudInvDown").onclick = () => invertSelectedGroup(-1);
      document.getElementById("ghudInvUp").onclick = () => invertSelectedGroup(1);
      document.getElementById("ghudOctDown").onclick = () => transposeSelectedGroup(-1.0, "−1 Oct");
      document.getElementById("ghudStepDown").onclick = () => transposeSelectedByGridStep(-1);
      document.getElementById("ghudStepUp").onclick = () => transposeSelectedByGridStep(1);
      document.getElementById("ghudOctUp").onclick = () => transposeSelectedGroup(1.0, "+1 Oct");
      document.getElementById("ghudCloneNext").onclick = duplicateSelectedGroupNext;
      document.getElementById("ghudAudition").onclick = () => auditionSelectedGroup(false);
      document.getElementById("ghudDelete").onclick = () => ST.deleteSelectedVector();
    }

    // Printable Research Paper Modal Bindings
    document.getElementById("btnSidebarOpenPaper").onclick = openResearchPaperModal;
    const hdrPaperBtn = document.getElementById("btnOpenPaper");
    if (hdrPaperBtn) hdrPaperBtn.onclick = openResearchPaperModal;
    const closePaperBtn = document.getElementById("btnClosePaperModal");
    if (closePaperBtn) {
      closePaperBtn.onclick = () => document.getElementById("researchPaperModal").classList.add("hidden");
    }
    const printPaperBtn = document.getElementById("btnPrintResearchPdf");
    if (printPaperBtn) {
      printPaperBtn.onclick = () => window.print();
    }

    renderChordTemplateDetails();
    renderProgressionPreview();
    renderWyschCyclePreview();
    renderComposerSelectionDeck();
  }

  // ==========================================================================
  // 8. EXPORT PUBLIC COMPOSER API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    NOTE_NAMES_24,
    INTERVAL_DATA_24,
    CHORD_TEMPLATES,
    ALBERTI_PATTERNS,
    VOICE_LEADING_PROGS,
    MELODIC_SCALES,
    ETUDE_BLUEPRINTS,
    composerState,
    computeChordRoughnessP,
    findDominantBeatingHzP,
    auditionSelectedGroup,
    sprayChordAt,
    invertSelectedGroup,
    transposeSelectedGroup,
    transposeSelectedByGridStep,
    morphSelectedGroupQuality,
    duplicateSelectedGroupNext,
    sprayAlbertiPatternAtPlayhead,
    sprayVoiceLeadingProgressionAtPlayhead,
    sprayLyricalPhraseAtPlayhead,
    requestLoadEtudeBlueprint,
    cancelPendingEtudeLoad,
    loadEtudeBlueprintToCanvas,
    renderComposerSelectionDeck,
    openResearchPaperModal,
    initHarmonyComposerUI
  });

  ST.loadedModules["harmony-composer.js"] = true;
})();
