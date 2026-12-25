/**
 * ============================================================================
 * SPECTRAL TONES STUDIO — MODULE 6: JSON I/O, STEREO .WAV & MUSICXML IMPORTER
 * File: io-formats.js (Place in the same folder as index.html)
 *
 * Responsibilities:
 *   1. Exports and imports native `.json` Spectral Tones vector scores.
 *   2. Renders offline 44.1 kHz 16-bit stereo `.WAV` masters (automatically
 *      ensuring streamed Salamander Yamaha C5 Piano & orchestral anchors load).
 *   3. Decompresses `.mxl` ZIP archives in-browser using `DecompressionStream`
 *      and parses `.musicxml` / `.xml` scores, featuring:
 *        - Full Baroque, Classical & Romantic Ornament Realization:
 *            * Lower Mordents (`<mordent/>`, standard & `long="yes"`) — e.g.
 *              the opening mordent of Bach's Toccata & Fugue in D minor!
 *            * Upper Mordents / Pralltriller (`<inverted-mordent/>`, standard & long)
 *            * Trills (`<trill-mark/>`, `<wavy-line/>`, `<shake/>`) with
 *              key-signature, active measure accidental & `<accidental-mark>`
 *              neighbor resolution, `start-note`, `accelerate`, `trill-step`,
 *              Nachschlag `two-note-turn`, and drum/timpani roll protection.
 *            * Turns (`<turn/>`, `<delayed-turn/>`, `<inverted-turn/>`,
 *              `<delayed-inverted-turn/>`, `<vertical-turn/>`), `<schleifer/>`,
 *              and `<haydn/>` ornaments.
 *        - Authentic Grace-Note Distinction:
 *            * Acciaccaturas (`<grace slash="yes"/>` & multi-grace runs) —
 *              pre-beat crushed notes with preceding-note tail trimming and
 *              Beat-1 (`t = 0`) spillover protection.
 *            * Appoggiaturas (`<grace/>` / `slash="no"` / `steal-time-following`)
 *              — on-beat melodic leaning notes stealing proportional duration
 *              from the matched principal voice/chord tone.
 *        - Single-Note & Two-Note / Two-Chord Tremolos (`<tremolo type="single|
 *          start|stop|unmeasured">N</tremolo>`).
 *        - Rolled Arpeggiated Chords (`<arpeggiate direction="up|down"/>`),
 *          including cross-staff keyboard & harp sweeps.
 *        - Synchronized Multi-Part Fermata Time-Dilation (`<fermata/>`) across
 *          sustained notes, dramatic rests, and barlines.
 *        - Per-staff transpositions, octave-preserving register folding into
 *          [1.0, 7.5], discrete scale `<glissando>` vs. `<slide>` portamento,
 *          contiguous `<tie>` merging, and 128-program GM classification.
 * ============================================================================
 */
(function initIoFormatsModule() {
  "use strict";

  const ST = (window.ST = window.ST || {});
  ST.loadedModules = ST.loadedModules || {};

  // ==========================================================================
  // 1. NATIVE .JSON VECTOR SCORE EXPORT & IMPORT
  // ==========================================================================
  function exportScoreJson() {
    const state = ST.state;
    const payload = {
      app: "Spectral Tones — Harmonic Calculus & Microtonal Studio",
      version: "4.4-modular",
      exportedAt: new Date().toISOString(),
      scoreDuration: state.scoreDuration,
      pitchGrid: state.pitchGrid,
      rootSemi: state.rootSemi,
      loopEnabled: state.loopEnabled,
      hallReverb: state.hallReverb,
      mutation: state.mutation,
      voices: state.voices,
      tempoPoints: state.tempoPoints,
      vectors: state.vectors
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spectral_tones_score.json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    ST.showToast("Saved spectral_tones_score.json");
  }

  function applyImportedJsonData(data) {
    const state = ST.state;
    ST.stopPlayback(true);

    const rawList = data.vectors || data.events || data.primitives || [];
    state.scoreDuration = Number(data.scoreDuration ?? data.duration ?? data.totalTime ?? 20);

    const grid = data.pitchGrid || data.grid || data.snapGrid || "12-EDO";
    state.pitchGrid = ST.TUNING_SYSTEMS[grid] ? grid : "12-EDO";
    const pitchGridEl = document.getElementById("selectPitchGrid");
    if (pitchGridEl) pitchGridEl.value = state.pitchGrid;

    if (data.rootSemi != null) {
      state.rootSemi = Number(data.rootSemi) % 12;
      const rootEl = document.getElementById("selectRootPitch");
      if (rootEl) rootEl.value = String(state.rootSemi);
    }

    if (Array.isArray(data.voices) && data.voices.length) {
      state.voices = [0, 1, 2, 3].map(i => {
        const src = data.voices[i] || {};
        return {
          defaultInst: ST.normalizeInstId(src.defaultInst ?? src.inst ?? 254),
          lambda: Number(src.lambda ?? src.speed ?? (data.voiceSpeeds ? data.voiceSpeeds[i] : 1.0) ?? 1.0),
          muted: Boolean(src.muted ?? src.mute ?? false),
          solo: Boolean(src.solo ?? false)
        };
      });
    }

    state.tempoPoints = Array.isArray(data.tempoPoints) && data.tempoPoints.length >= 2
      ? data.tempoPoints.map(p => ({ t: Number(p.t), mult: Number(p.mult) }))
      : [{ t: 0, mult: 1.0 }, { t: state.scoreDuration, mult: 1.0 }];

    state.vectors = rawList.map((ev, idx) => {
      const t0 = Number(ev.t0 ?? ev.start ?? 0);
      const t1 = Number(ev.t1 ?? ev.end ?? (t0 + Number(ev.duration ?? 0.35)));
      const p0 = Number(ev.p0 ?? ev.p ?? 4.0);
      const p1 = Number(ev.p1 ?? p0);
      return {
        ...ev,
        id: idx + 1,
        type: ev.type || "step",
        voice: Math.max(0, Math.min(3, Number(ev.voice ?? 0))),
        inst: ST.normalizeInstId(ev.inst ?? ev.instrument ?? ev.I ?? 254),
        t0,
        t1,
        p0,
        p1,
        a0: Number(ev.a0 ?? ev.A ?? 75),
        a1: Number(ev.a1 ?? ev.a0 ?? ev.A ?? 75),
        modDelay: ev.modDelay ?? 0.18
      };
    });
    state.nextId = state.vectors.length + 1;
    state.selectedId = state.vectors[0] ? state.vectors[0].id : null;

    if (state.vectors.some(v => v.inst !== 900 || Number(v.p0 ?? 4.0) < 3.55)) {
      ST.liveAudio.init();
    }
    ST.setImportedScoreBadge(data.title ? `📄 ${data.title}` : "");
    ST.renderVoiceCards();
    ST.renderXenMatrixUI();
    ST.fitScoreToView();
    ST.syncInspectorFromSelection();
    ST.showToast(`Imported ${state.vectors.length} vectors!`);
  }

  // ==========================================================================
  // 2. ZERO-DEPENDENCY MUSICXML (.musicxml, .xml, .mxl) DECOMPRESSOR & PARSER
  // ==========================================================================
  function decodeXmlBytes(uint8) {
    if (uint8.length >= 2) {
      if (uint8[0] === 0xFF && uint8[1] === 0xFE) return new TextDecoder("utf-16le").decode(uint8);
      if (uint8[0] === 0xFE && uint8[1] === 0xFF) return new TextDecoder("utf-16be").decode(uint8);
    }
    return new TextDecoder("utf-8").decode(uint8);
  }

  async function extractXmlFromMxlBuffer(arrayBuffer) {
    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);
    const len = bytes.length;

    let eocdOffset = -1;
    const minSearch = Math.max(0, len - 65557);
    for (let i = len - 22; i >= minSearch; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error("Invalid .mxl archive (missing ZIP directory)");

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);

    const entries = [];
    let ptr = cdOffset;
    for (let i = 0; i < totalEntries && ptr + 46 <= len; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const nameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localOffset = view.getUint32(ptr + 42, true);
      const name = new TextDecoder("utf-8").decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
      entries.push({ name, method, compSize, localOffset });
      ptr += 46 + nameLen + extraLen + commentLen;
    }

    async function decompressEntry(entry) {
      if (entry.localOffset + 30 > len || view.getUint32(entry.localOffset, true) !== 0x04034b50) {
        throw new Error(`Corrupt .mxl entry: ${entry.name}`);
      }
      const lNameLen = view.getUint16(entry.localOffset + 26, true);
      const lExtraLen = view.getUint16(entry.localOffset + 28, true);
      const dataStart = entry.localOffset + 30 + lNameLen + lExtraLen;
      const slice = bytes.subarray(dataStart, dataStart + entry.compSize);

      if (entry.method === 0) return slice;
      if (entry.method === 8) {
        if (typeof DecompressionStream === "undefined") {
          throw new Error("Browser lacks DecompressionStream — please unzip .mxl to .musicxml");
        }
        const stream = new Blob([slice]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
        const ab = await new Response(stream).arrayBuffer();
        return new Uint8Array(ab);
      }
      throw new Error(`Unsupported .mxl compression method (${entry.method})`);
    }

    let targetPath = null;
    const containerEntry = entries.find(e => e.name.toLowerCase() === "meta-inf/container.xml");
    if (containerEntry) {
      try {
        const cText = decodeXmlBytes(await decompressEntry(containerEntry));
        const cDoc = new DOMParser().parseFromString(cText, "application/xml");
        const rootFiles = Array.from(cDoc.getElementsByTagName("*")).filter(n => n.localName === "rootfile");
        for (const rf of rootFiles) {
          const fp = rf.getAttribute("full-path") || "";
          const mt = (rf.getAttribute("media-type") || "").toLowerCase();
          if (fp && (fp.toLowerCase().endsWith(".xml") || fp.toLowerCase().endsWith(".musicxml") || mt.includes("musicxml"))) {
            targetPath = fp.replace(/^\/+/, "");
            break;
          }
        }
      } catch (_) {}
    }

    let scoreEntry = targetPath ? entries.find(e => e.name.replace(/^\/+/, "") === targetPath) : null;
    if (!scoreEntry) {
      scoreEntry = entries.find(e => {
        const low = e.name.toLowerCase();
        return !low.startsWith("meta-inf/") &&
               !low.startsWith("__macosx/") &&
               !low.endsWith("container.xml") &&
               (low.endsWith(".musicxml") || low.endsWith(".xml"));
      });
    }
    if (!scoreEntry) throw new Error("No MusicXML score found inside .mxl archive");
    return decodeXmlBytes(await decompressEntry(scoreEntry));
  }

  /**
   * Maps MusicXML `<score-part>` / `<score-instrument>` / `<midi-instrument>`
   * metadata to Spectral Tones HD orchestral instrument IDs.
   */
  function approximateMusicXmlInstrument(meta = {}) {
    const midiCh = Number(meta.midiChannel || 0);
    const midiProg = Number(meta.midiProgram || 0);
    const sound = String(meta.instSound || "").toLowerCase();
    const instSpecific = String(meta.instName || "").toLowerCase();
    const label = `${meta.instName || ""} ${meta.partName || ""} ${meta.abbrev || ""}`.toLowerCase();

    // 1. Pitched Orchestral Kettle Drums -> Timpani HD (910)
    if (
      midiCh !== 10 && (
        sound.includes("timpani") ||
        /(timpani|pauken|kesselpauken|timbales|kettle\s*drums?|kettledrums?|\btimp\.?|\bpk\.?)/.test(label)
      )
    ) return 910;

    // 2. Rosewood Mallets (Xylophone & Marimba) -> Xylophone HD (415)
    if (
      midiCh !== 10 && (
        sound.includes("xylophone") || sound.includes("marimba") ||
        /(xylophone|xylophon|xilofono|marimba|\bxyl\.?)/.test(label)
      )
    ) return 415;

    // 3. Ceremonial Tubular Bells & Cathedral Chimes -> Tubular Bells HD (420)
    if (
      midiCh !== 10 && (
        sound.includes("tubular") || sound.includes("chimes") || sound.includes("carillon") ||
        (sound.startsWith("metal.bells") && !/(sleigh|cowbell|agogo|handbell|jingle)/.test(`${sound} ${label}`)) ||
        (!/(glockenspiel|sleigh|cowbell|agogo|jingle)/.test(label) &&
          /(tubular\s*bells?|röhrenglocken|roehrenglocken|\bchimes\b|\bcampane\b|\bcloches?\b|\bglocken\b|almglocken|plate\s*bells?|carillon|church\s*bells?|cathedral\s*bells?)/.test(label))
      )
    ) return 420;

    // 4. Metallic Orchestral Mallets & Bells -> Glockenspiel HD (410)
    if (
      midiCh !== 10 && (
        sound.includes("glockenspiel") || sound.includes("vibraphone") || sound.includes("crotale") ||
        sound.includes("pitched-percussion.bells") || sound.includes("handbell") ||
        /(glockenspiel|orchestral\s*bells?|bell\s*lyra|campanelli|vibraphone|vibraphon|vibrafono|\bvibes\b|music\s*box|crotales?|handbells?|\bglock\.?)/.test(label) ||
        (!/(sleigh|cowbell|agogo|jingle|tubular|church|cathedral)/.test(label) && !sound.startsWith("rattle.") && /\bbells\b/.test(label))
      )
    ) return 410;

    // 5. Felt-Hammer Bell-Plates -> Celesta HD (400)
    if (
      midiCh !== 10 && (
        sound.includes("celesta") ||
        /(celesta|\bceleste\b|célesta|kalimba)/.test(label)
      )
    ) return 400;

    // 6. Unpitched Orchestral Percussion -> Percussion (900)
    const percTarget = instSpecific || label;
    const EXPLICIT_UNPITCHED_RE =
      /(\bsnare\b|gran\s*cassa|grancassa|\bcassa\b|grosse\s*caisse|bass\s*drum|side\s*drum|kleine\s*trommel|große\s*trommel|grosse\s*trommel|\bgr\.?\s*tr\.?(?=\s|$)|\bkl\.?\s*tr\.?(?=\s|$)|cymbals?|\bcrash\b|piatti|\bpiatto\b|cinelli|becken|\bbck\.?(?=\s|$)|triangle|triangolo|triangel|\btrgl\.?(?=\s|$)|tambourine|tamburo|tamburin|sleigh\s*bells?|jingle\s*bells?|schellen|\bgong\b|tam-tam|wood\s*block|woodblock|temple\s*block|claves|castanets?|kastagnetten|cowbell|agogo|hi-hat|\bbongos?\b|\bcongas?\b|\btaiko\b|\bdrums?\b)/;
    if (
      midiCh === 10 ||
      sound.startsWith("drum.") ||
      sound.startsWith("metal.") ||
      sound.startsWith("wood.") ||
      sound.startsWith("rattle.") ||
      EXPLICIT_UNPITCHED_RE.test(percTarget) ||
      (!instSpecific && /(percussion|percussioni|schlagzeug|batterie|\bperc\.?(?=\s|$))/.test(label))
    ) return 900;

    // 7. Orchestral Concert Harp -> Concert Harp HD (220)
    if (
      (sound.includes("harp") && !sound.includes("harpsichord")) ||
      (!/harpsichord/.test(label) && /(\bharp\b|\barpa\b|harfe|\bharpe\b|\barp\.?(?=\s|$)|\bhrp\.?(?=\s|$))/.test(label))
    ) return 220;

    // 8. Baroque Harpsichord / Cembalo / Clavecin / Clavichord -> Harpsichord HD (130)
    if (
      sound.startsWith("keyboard.harpsichord") || sound.startsWith("keyboard.clavichord") ||
      /(harpsichord|cembalo|clavicembalo|clavecin|clavichord|virginal|spinet)/.test(label)
    ) return 130;

    // 9. Classical Nylon & Acoustic Guitar / Lute / Mandolin -> Classical Guitar HD (230)
    if (
      sound.includes("guitar") || sound.includes("lute") || sound.includes("mandolin") ||
      /(guitar|gitarre|chitarra|guitarra|guitare|\blute\b|\blaute\b|\bliuto\b|mandolin|mandoline|vihuela|theorbo|zither)/.test(label)
    ) return 230;

    // 10. Grand Piano / Fortepiano -> Yamaha C5 Grand Piano (100)
    if (
      sound.startsWith("keyboard.piano") ||
      /(\bpiano\b|pianoforte|klavier|fortepiano|clavinet|\bpno\.?(?=\s|$)|\bpf\.?(?=\s|$))/.test(label)
    ) return 100;

    // 11. Brass: Trumpets, Trombones/Euphonium, Tuba, Horns
    if (
      sound.includes("trumpet") || sound.includes("cornet") || sound.includes("flugelhorn") ||
      /(trumpets?|trompeten?|piccolotrompete|tromba|trombe|trompette|cornets?|flugelhorn|flügelhorn|fluegelhorn|flicorno\s*soprano|\bbugle\b|clarino|\btpt\.?(?=\s|$)|\btrp\.?(?=\s|$))/.test(label)
    ) return 310;

    if (
      sound.includes("trombone") || sound.includes("euphonium") ||
      /(trombones?|posaunen?|tromboni|euphonium|eufonio|bombardino|flicorno\s*baritono|baritone\s*horn|baritonhorn|tenorhorn|sackbut|cimbasso|\btbn\.?(?=\s|$)|\btrb\.?(?=\s|$)|\bpos\.?(?=\s|$))/.test(label)
    ) return 320;

    if (
      sound.includes("tuba") ||
      /(tubas?|sousaphone|helicon|ophicleide|\btb\.?(?=\s|$)|\btba\.?(?=\s|$))/.test(label)
    ) return 330;

    // 12. Woodwinds: Saxophones, Clarinets, Piccolo, Flutes, Bassoon, English Horn, Oboe
    const isSaxPart =
      sound.includes("saxophone") ||
      /(saxophones?|saxophon|saxofono|sassofono|\bsax\.?(?=\s|$))/.test(label);
    if (isSaxPart) {
      if (
        sound.includes("tenor") || sound.includes("baritone") || sound.includes("bass") ||
        /(tenor|tenore|bariton|baritono|baritone|\bbari\b|\bbass\b|\bbasso\b|\bsax\.?\s*t\.?|\bsass\.?\s*t\.?)/.test(label)
      ) return 265;
      return 260;
    }

    if (
      sound.includes("clarinet") ||
      /(clarinets?|klarinetten?|klarinette|clarinetto|clarinetti|basset|chalumeau|\bcl\.?(?=\s|$)|\bkl\.?(?=\s|$)|\bbkl\.?(?=\s|$))/.test(label)
    ) return 254;

    if (
      sound.includes("piccolo") ||
      /(piccolo|piccoloflöte|piccolofloete|ottavino|\bfife\b|\bpicc\.?(?=\s|$)|\bott\.?(?=\s|$))/.test(label)
    ) return 102;

    if (
      sound.startsWith("wind.flutes") ||
      /(flutes?|flöten?|flöte|floete|flauto|flauti|recorder|ocarina|whistle|shakuhachi|traverso|\bfl\.?(?=\s|$))/.test(label)
    ) return 101;

    if (
      sound.includes("bassoon") || sound.includes("contrabassoon") ||
      /(bassoons?|fagott|fagotti|fagotte|contrabassoon|controfagotto|\bbsn\.?(?=\s|$)|\bfg\.?(?=\s|$)|\bfag\.?(?=\s|$)|\bcfag\.?(?=\s|$)|\bkfg\.?(?=\s|$))/.test(label)
    ) return 120;

    if (
      sound.includes("english-horn") ||
      /(english\s*horn|cor\s*anglais|englischhorn|corno\s*inglese|duduk|\bc\.?\s*i\.?(?=\s|$)|\beh\.?(?=\s|$))/.test(label)
    ) return 115;

    if (
      sound.startsWith("wind.reed") ||
      /(oboes?|\boboi\b|hautbois|shawm|bagpipe|harmonica|accordion|bandoneon|melodica|\bob\.?(?=\s|$))/.test(label)
    ) return 110;

    if (
      sound.startsWith("brass.") ||
      /(\bhorns?\b|hörner|hoerner|\bcorno\b|\bcorni\b|\bcors?\b|waldhorn|waldhörner|\bbrass\b|\bhn\.?(?=\s|$)|\bhrn\.?(?=\s|$)|\bcor\.?(?=\s|$))/.test(label)
    ) return 300;

    // 13. Plucked / Pizzicato Basses
    if (/(pizzicato|\bpizz\.?(?=\s|$)|plucked\s*bass|acoustic\s*bass|upright\s*bass|electric\s*bass|fretless\s*bass|slap\s*bass)/.test(label)) {
      return 210;
    }

    // 14. Cathedral Pipe Organ / Reed Organ / Harmonium -> Pipe Organ HD (150)
    if (
      sound.startsWith("keyboard.organ") ||
      /(pipe\s*organ|church\s*organ|\borgan\b|\borgel\b|\borgue\b|\borgano\b|harmonium|reed\s*organ|\borg\.?(?=\s|$))/.test(label)
    ) return 150;

    // 15. Individual Symphonic String Sections -> Contrabass (208), Cello (207), Viola (206), Violin (205)
    if (
      sound.includes("contrabass") || sound.includes("double-bass") ||
      /(contrabass|contrabbasso|contrabbassi|kontrabass|kontrabässe|kontrabaesse|double\s*bass|string\s*bass|\bbasses\b|\bbassi\b|bässe|violone|\bcb\.?(?=\s|$)|\bkb\.?(?=\s|$))/.test(label)
    ) return 208;

    if (
      sound.includes("cello") ||
      /(violoncellos?|violoncelli|cellos?|\bcelli\b|violoncelle|\bgamba\b|\bvc\.?(?=\s|$)|\bvcl\.?(?=\s|$))/.test(label)
    ) return 207;

    if (
      sound.includes("viola") ||
      /(violas?|\bviole\b|bratschen?|bratsche|altgeige|\bvla\.?(?=\s|$)|\bvle\.?(?=\s|$))/.test(label) ||
      (sound.startsWith("strings.") && /\balto\b/.test(label))
    ) return 206;

    if (
      sound.includes("violin") ||
      /(violins?|violinen?|violine|violino|violini|violons?|fiddle|\bvln\.?(?=\s|$)|\bvl\.?(?=\s|$)|\bvni\.?(?=\s|$))/.test(label)
    ) return 205;

    if (
      sound.startsWith("strings.") ||
      /(strings|streicher|archi|\bcordes\b|string\s*ensemble|strings\s*group)/.test(label)
    ) return 200;

    // 16. Symphonic Choir & Vocal SATB Parts -> Symphonic Choir HD (500)
    if (
      sound.startsWith("voice.") ||
      /(\bchoir\b|\bchorus\b|\bchor\b|chœur|\bcoro\b|\bvocal\b|\bvoices?\b|gesang|singstimme|\bcanto\b|\bvoci\b|\bsoprano\b|\bsopran\b|\bmezzo\b|\bcontralto\b|\balto\b|\btenor\b|\btenore\b|\bbaritone\b|\bbariton\b|\bbaritono\b|\bbass\b|\bbasso\b)/.test(label)
    ) return 500;

    // 17. Complete 1–128 General MIDI Program Fallback Table
    if (midiProg >= 1 && midiProg <= 128) {
      if (midiProg <= 6) return 100;
      if (midiProg === 7 || midiProg === 8) return 130;
      if (midiProg === 9 || midiProg === 16) return 400;
      if (midiProg >= 10 && midiProg <= 12) return 410;
      if (midiProg === 13 || midiProg === 14) return 415;
      if (midiProg === 15) return 420;
      if (midiProg >= 17 && midiProg <= 21) return 150;
      if (midiProg >= 22 && midiProg <= 24) return 110;
      if (midiProg >= 25 && midiProg <= 32) return 230;
      if (midiProg >= 33 && midiProg <= 40) return 210;
      if (midiProg === 41 || midiProg === 111) return 205;
      if (midiProg === 42) return 206;
      if (midiProg === 43) return 207;
      if (midiProg === 44) return 208;
      if (midiProg === 46) return 210;
      if (midiProg === 47) return 220;
      if (midiProg === 48) return 910;
      if (midiProg === 45 || (midiProg >= 49 && midiProg <= 52) || midiProg === 56) return 200;
      if (midiProg >= 53 && midiProg <= 55) return 500;
      if (midiProg === 57 || midiProg === 60) return 310;
      if (midiProg === 58) return 320;
      if (midiProg === 59) return 330;
      if (midiProg >= 61 && midiProg <= 64) return 300;
      if (midiProg === 65 || midiProg === 66) return 260;
      if (midiProg === 67 || midiProg === 68) return 265;
      if (midiProg === 69) return 110;
      if (midiProg === 70) return 115;
      if (midiProg === 71) return 120;
      if (midiProg === 72) return 254;
      if (midiProg === 73) return 102;
      if (midiProg >= 74 && midiProg <= 80) return 101;
      if (midiProg >= 105 && midiProg <= 108) return 230;
      if (midiProg === 109) return 400;
      if (midiProg === 110 || midiProg === 112) return 110;
      if (midiProg === 113 || midiProg === 115) return 410;
      if (midiProg >= 114) return 900;
    }

    if (sound.startsWith("pluck.")) return 230;
    return 100;
  }

  /**
   * Resolves unpitched percussion display coordinates or MIDI Channel 10 drum
   * notes into both a canvas lane pitch `p0` and an explicit `percType` tag.
   */
  function resolveUnpitchedPercussion(stepLetter, octaveNum, instLabel = "", isMidiDrumNote = false, alterNum = 0) {
    const lbl = instLabel.toLowerCase();
    if (/(triangle|triangolo|triangel|\btrgl\.?|tambourine|tamburin|sleigh|jingle|schellen|shaker|maraca|cabasa|mark\s*tree|wind\s*chime)/.test(lbl)) {
      return { pitch: 5.65, percType: "triangle" };
    }
    if (/(\bgong\b|tam-tam|\btam\b)/.test(lbl)) {
      return { pitch: 4.90, percType: "gong" };
    }
    if (/(cymbal|piatti|piatto|cinelli|becken|\bbck\.?|crash|ride|splash|hi-hat|\bhat\b)/.test(lbl)) {
      return { pitch: 5.25, percType: "cymbal" };
    }
    if (/(wood\s*block|woodblock|temple\s*block|castanet|kastagnetten|claves|cowbell|agogo|\brim\b|side\s*stick|clap)/.test(lbl)) {
      return { pitch: 4.55, percType: "wood" };
    }
    if (/(bass\s*drum|gran\s*cassa|grancassa|\bcassa\b|grosse\s*caisse|große\s*trommel|grosse\s*trommel|\bgr\.?\s*tr\.?|kick|floor\s*tom|low\s*tom|taiko)/.test(lbl)) {
      return { pitch: 3.60, percType: "bass-drum" };
    }
    if (/(snare|side\s*drum|kleine\s*trommel|\bkl\.?\s*tr\.?|caisse\s*claire|tamburo|\btom\b|timbale|conga|bongo|\bdrum\b)/.test(lbl)) {
      return { pitch: 4.15, percType: "snare" };
    }

    const stepMap = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const semi = (stepMap[stepLetter] ?? 5) + Number(alterNum || 0);
    if (isMidiDrumNote && Number.isFinite(octaveNum)) {
      const gmNote = Math.round((octaveNum + 1) * 12 + semi);
      if (gmNote === 35 || gmNote === 36 || gmNote === 41 || gmNote === 43 || gmNote === 45) {
        return { pitch: 3.60, percType: "bass-drum" };
      }
      if (gmNote === 37 || gmNote === 39 || gmNote === 56 || (gmNote >= 75 && gmNote <= 77)) {
        return { pitch: 4.55, percType: "wood" };
      }
      if (gmNote === 54 || gmNote === 69 || gmNote === 70 || gmNote >= 80) {
        return { pitch: 5.65, percType: "triangle" };
      }
      if (gmNote === 52) {
        return { pitch: 4.90, percType: "gong" };
      }
      if (gmNote === 42 || gmNote === 44 || gmNote === 46 || (gmNote >= 49 && gmNote <= 59)) {
        return { pitch: 5.25, percType: "cymbal" };
      }
      return { pitch: 4.15, percType: "snare" };
    }

    const dispP = (Number.isFinite(octaveNum) ? octaveNum : 4) + semi / 12;
    if (dispP >= 5.45) return { pitch: 5.65, percType: "triangle" };
    if (dispP >= 5.05) return { pitch: 5.25, percType: "cymbal" };
    if (dispP < 3.55) return { pitch: 3.60, percType: "bass-drum" };
    return { pitch: 4.15, percType: "snare" };
  }

  function foldPitchToStudioRange(rawPitch) {
    let p = Number(rawPitch);
    if (!Number.isFinite(p)) return 4.0;
    while (p < 1.0) p += 1.0;
    while (p > 7.5) p -= 1.0;
    return p;
  }

  function round4(v) {
    return Math.round(v * 10000) / 10000;
  }

  function round5(v) {
    return Math.round(v * 100000) / 100000;
  }

  function clampAmp(v) {
    return Math.max(18, Math.min(100, Math.round(v)));
  }

  function buildConcertDiatonicPitchClasses(writtenFifths, transposeSemis) {
    const f = Math.max(-7, Math.min(7, Math.round(Number(writtenFifths) || 0)));
    const tr = Math.round(Number(transposeSemis) || 0);
    const pcs = new Set();
    for (let k = 0; k < 7; k++) {
      const writtenPc = ((5 + 7 * (k + f)) % 12 + 12) % 12;
      const concertPc = ((writtenPc + tr) % 12 + 12) % 12;
      pcs.add(concertPc);
    }
    return pcs;
  }

  // ==========================================================================
  // 2B. DIATONIC KEY, ACCIDENTAL-MARK & ORNAMENT NEIGHBOR CALCULUS
  // ==========================================================================
  const STEP_ORDER = ["C", "D", "E", "F", "G", "A", "B"];
  const STEP_SEMITONES = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const SHARP_ORDER = ["F", "C", "G", "D", "A", "E", "B"];
  const FLAT_ORDER = ["B", "E", "A", "D", "G", "C", "F"];
  const UNIT_TO_QUARTERS = {
    maxima: 32, long: 16, breve: 8, whole: 4, half: 2, quarter: 1,
    eighth: 0.5, "16th": 0.25, "32nd": 0.125, "64th": 0.0625, "128th": 0.03125, "256th": 0.015625
  };

  function accidentalNameToAlter(rawName) {
    const name = String(rawName || "").trim().toLowerCase();
    if (!name) return null;
    const TABLE = {
      "sharp": 1,
      "natural": 0,
      "flat": -1,
      "double-sharp": 2,
      "sharp-sharp": 2,
      "flat-flat": -2,
      "double-flat": -2,
      "natural-sharp": 1,
      "natural-flat": -1,
      "quarter-sharp": 0.5,
      "quarter-flat": -0.5,
      "three-quarters-sharp": 1.5,
      "three-quarters-flat": -1.5,
      "triple-sharp": 3,
      "triple-flat": -3
    };
    return Object.prototype.hasOwnProperty.call(TABLE, name) ? TABLE[name] : null;
  }

  function buildWrittenKeyStepAlters(writtenFifths, customKeyAlters = null) {
    const alters = { C: 0, D: 0, E: 0, F: 0, G: 0, A: 0, B: 0 };
    const f = Math.round(Number(writtenFifths) || 0);
    if (f > 0) {
      for (let i = 0; i < f; i++) alters[SHARP_ORDER[i % 7]] += 1;
    } else if (f < 0) {
      for (let i = 0; i < -f; i++) alters[FLAT_ORDER[i % 7]] -= 1;
    }
    if (customKeyAlters) {
      for (const st of STEP_ORDER) {
        if (Object.prototype.hasOwnProperty.call(customKeyAlters, st)) {
          alters[st] = Number(customKeyAlters[st]) || 0;
        }
      }
    }
    return alters;
  }

  /**
   * Computes a diatonic or chromatic ornament neighbor pitch in folded studio
   * coordinates [1.0, 7.5], honoring `<accidental-mark>`, active measure
   * accidentals on the staff, written key signature, and staff transposition.
   */
  function computeOrnamentNeighborPitch(
    writtenPitch,
    diatonicOffset,
    explicitAlter,
    keyAlters,
    measureStepAlters,
    staffNum,
    transposeSemis,
    fixedSemiStep = null
  ) {
    const { stepL, alter, oct } = writtenPitch;
    const principalWrittenSemi = oct * 12 + (STEP_SEMITONES[stepL] ?? 0) + alter;

    if (fixedSemiStep !== null && Number.isFinite(fixedSemiStep)) {
      const rawP = (principalWrittenSemi + fixedSemiStep + transposeSemis) / 12;
      return round5(foldPitchToStudioRange(rawP));
    }

    const baseIdx = Math.max(0, STEP_ORDER.indexOf(stepL));
    const totalStep = baseIdx + diatonicOffset;
    const octShift = Math.floor(totalStep / 7);
    const targetIdx = ((totalStep % 7) + 7) % 7;
    const targetStep = STEP_ORDER[targetIdx];
    const targetOct = oct + octShift;

    let targetAlter = 0;
    if (explicitAlter !== null && Number.isFinite(explicitAlter)) {
      targetAlter = explicitAlter;
    } else if (measureStepAlters && measureStepAlters.has(`${staffNum}_${targetOct}_${targetStep}`)) {
      targetAlter = measureStepAlters.get(`${staffNum}_${targetOct}_${targetStep}`);
    } else if (measureStepAlters && measureStepAlters.has(`${staffNum}_any_${targetStep}`)) {
      targetAlter = measureStepAlters.get(`${staffNum}_any_${targetStep}`);
    } else if (keyAlters) {
      targetAlter = Number(keyAlters[targetStep] || 0);
    }

    let neighborWrittenSemi = targetOct * 12 + (STEP_SEMITONES[targetStep] ?? 0) + targetAlter;

    if (diatonicOffset > 0) {
      const minDiff = diatonicOffset === 1 ? 0.5 : 1.5;
      const maxDiff = diatonicOffset === 1 ? 3.0 : 5.0;
      while (neighborWrittenSemi < principalWrittenSemi + minDiff) neighborWrittenSemi += 1;
      if (neighborWrittenSemi > principalWrittenSemi + maxDiff) {
        neighborWrittenSemi = principalWrittenSemi + (diatonicOffset === 1 ? 2 : 4);
      }
    } else if (diatonicOffset < 0) {
      const minDiff = diatonicOffset === -1 ? 0.5 : 1.5;
      const maxDiff = diatonicOffset === -1 ? 3.0 : 5.0;
      while (neighborWrittenSemi > principalWrittenSemi - minDiff) neighborWrittenSemi -= 1;
      if (neighborWrittenSemi < principalWrittenSemi - maxDiff) {
        neighborWrittenSemi = principalWrittenSemi - (diatonicOffset === -1 ? 2 : 4);
      }
    }

    const rawConcertPitch = (neighborWrittenSemi + transposeSemis) / 12;
    return round5(foldPitchToStudioRange(rawConcertPitch));
  }

  function xmlChild(parent, localName) {
    if (!parent || !parent.children) return null;
    for (let i = 0; i < parent.children.length; i++) {
      if (parent.children[i].localName === localName) return parent.children[i];
    }
    return null;
  }

  function xmlChildren(parent, localName) {
    const out = [];
    if (!parent || !parent.children) return out;
    for (let i = 0; i < parent.children.length; i++) {
      if (parent.children[i].localName === localName) out.push(parent.children[i]);
    }
    return out;
  }

  function xmlChildText(parent, localName) {
    const c = xmlChild(parent, localName);
    return c && c.textContent ? c.textContent.trim() : "";
  }

  function applyMusicXmlAttributes(attrEl, attrState, isConcertScore = false) {
    const divTxt = xmlChildText(attrEl, "divisions");
    if (divTxt && Number(divTxt) > 0) {
      attrState.divisions = Number(divTxt);
    }

    const timeEl = xmlChild(attrEl, "time");
    if (timeEl) {
      const beats = Number(xmlChildText(timeEl, "beats") || 4);
      const beatType = Number(xmlChildText(timeEl, "beat-type") || 4);
      if (beats > 0 && beatType > 0) {
        attrState.beatsPerMeasureQ = (beats * 4) / beatType;
      }
    }

    let keyChanged = false;
    for (const keyEl of xmlChildren(attrEl, "key")) {
      keyChanged = true;
      const kNum = Number(keyEl.getAttribute("number") || 0);
      const fifthsTxt = xmlChildText(keyEl, "fifths");
      if (fifthsTxt !== "" && Number.isFinite(Number(fifthsTxt))) {
        if (kNum > 0) {
          attrState.keyFifthsByStaff[kNum] = Number(fifthsTxt);
        } else {
          attrState.defaultKeyFifths = Number(fifthsTxt);
          attrState.keyFifthsByStaff = {};
        }
      }

      const keySteps = xmlChildren(keyEl, "key-step");
      const keyAlters = xmlChildren(keyEl, "key-alter");
      if (keySteps.length > 0 && keySteps.length === keyAlters.length) {
        const customMap = {};
        for (let i = 0; i < keySteps.length; i++) {
          const st = (keySteps[i].textContent || "").trim().toUpperCase();
          const al = Number((keyAlters[i].textContent || "0").trim());
          if (STEP_ORDER.includes(st) && Number.isFinite(al)) customMap[st] = al;
        }
        if (kNum > 0) {
          attrState.customKeyByStaff[kNum] = customMap;
        } else {
          attrState.defaultCustomKey = customMap;
          attrState.customKeyByStaff = {};
        }
      } else if (fifthsTxt !== "") {
        if (kNum > 0) delete attrState.customKeyByStaff[kNum];
        else {
          attrState.defaultCustomKey = null;
          attrState.customKeyByStaff = {};
        }
      }
    }

    const DIAT_TO_SEMI = [0, 2, 4, 5, 7, 9, 11];
    for (const trEl of xmlChildren(attrEl, "transpose")) {
      const chromEl = xmlChild(trEl, "chromatic");
      const diatEl = xmlChild(trEl, "diatonic");
      const octEl = xmlChild(trEl, "octave-change");

      let chrom = 0;
      if (chromEl && chromEl.textContent.trim() !== "") {
        chrom = Number(chromEl.textContent.trim()) || 0;
      } else if (diatEl && diatEl.textContent.trim() !== "") {
        const d = Number(diatEl.textContent.trim()) || 0;
        const octD = Math.floor(d / 7);
        const stepD = ((d % 7) + 7) % 7;
        chrom = octD * 12 + DIAT_TO_SEMI[stepD];
      }
      const octChange = octEl && octEl.textContent.trim() !== ""
        ? (Number(octEl.textContent.trim()) || 0)
        : 0;
      const semis = (isConcertScore && chrom !== 0) ? 0 : (chrom + octChange * 12);

      const staffAttr = trEl.getAttribute("number");
      if (staffAttr && Number(staffAttr) > 0) {
        attrState.transposeByStaff[Number(staffAttr)] = semis;
      } else {
        attrState.defaultTranspose = semis;
        attrState.transposeByStaff = {};
      }
    }
    return keyChanged;
  }

  function cloneAttrState(src) {
    const customByStaffCopy = {};
    if (src.customKeyByStaff) {
      for (const k of Object.keys(src.customKeyByStaff)) {
        customByStaffCopy[k] = Object.assign({}, src.customKeyByStaff[k]);
      }
    }
    return {
      divisions: src.divisions,
      beatsPerMeasureQ: src.beatsPerMeasureQ,
      defaultKeyFifths: src.defaultKeyFifths,
      keyFifthsByStaff: Object.assign({}, src.keyFifthsByStaff),
      defaultCustomKey: src.defaultCustomKey ? Object.assign({}, src.defaultCustomKey) : null,
      customKeyByStaff: customByStaffCopy,
      defaultTranspose: src.defaultTranspose,
      transposeByStaff: Object.assign({}, src.transposeByStaff)
    };
  }

  function getStaffTranspose(attrState, staffNum) {
    return Object.prototype.hasOwnProperty.call(attrState.transposeByStaff, staffNum)
      ? attrState.transposeByStaff[staffNum]
      : attrState.defaultTranspose;
  }

  function getStaffKeyFifths(attrState, staffNum) {
    return Object.prototype.hasOwnProperty.call(attrState.keyFifthsByStaff, staffNum)
      ? attrState.keyFifthsByStaff[staffNum]
      : attrState.defaultKeyFifths;
  }

  function getStaffCustomKey(attrState, staffNum) {
    return Object.prototype.hasOwnProperty.call(attrState.customKeyByStaff, staffNum)
      ? attrState.customKeyByStaff[staffNum]
      : attrState.defaultCustomKey;
  }

  /**
   * Unrolls MusicXML repeat barlines and 1st/2nd volta ending brackets
   * into a linear playback sequence of measure indices.
   */
  function buildUnrolledMeasureSequence(partMeasuresList, maxMeasureCount) {
    const repeatStart = new Uint8Array(maxMeasureCount);
    const repeatBackTimes = new Uint8Array(maxMeasureCount);
    const measureEndings = new Array(maxMeasureCount).fill(null);

    let activeEndingNums = null;
    for (let m = 0; m < maxMeasureCount; m++) {
      let stopEndingAfterMeasure = false;
      for (let p = 0; p < partMeasuresList.length; p++) {
        const mEl = partMeasuresList[p].measures[m];
        if (!mEl) continue;
        for (const bl of xmlChildren(mEl, "barline")) {
          const rep = xmlChild(bl, "repeat");
          if (rep) {
            const dir = (rep.getAttribute("direction") || "").toLowerCase();
            if (dir === "forward") repeatStart[m] = 1;
            else if (dir === "backward") {
              const times = Math.max(2, Math.min(8, Number(rep.getAttribute("times") || 2)));
              if (times > repeatBackTimes[m]) repeatBackTimes[m] = times;
            }
          }
          const endEl = xmlChild(bl, "ending");
          if (endEl) {
            const eType = (endEl.getAttribute("type") || "").toLowerCase();
            if (eType === "start") {
              const nums = (endEl.getAttribute("number") || "")
                .split(/[\s,]+/)
                .map(s => parseInt(s, 10))
                .filter(n => Number.isFinite(n) && n > 0);
              if (nums.length) activeEndingNums = nums;
            } else if (eType === "stop" || eType === "discontinue") {
              stopEndingAfterMeasure = true;
            }
          }
        }
      }
      if (activeEndingNums) measureEndings[m] = activeEndingNums;
      if (stopEndingAfterMeasure) activeEndingNums = null;
    }

    const sequence = [];
    const jumpsUsed = new Map();
    const safetyLimit = Math.max(4096, maxMeasureCount * 5);

    let m = 0;
    let lastForward = 0;
    let currentPass = 1;

    while (m < maxMeasureCount && sequence.length < safetyLimit) {
      if (repeatStart[m] && m > lastForward) {
        lastForward = m;
        currentPass = 1;
      }

      const allowedPasses = measureEndings[m];
      if (allowedPasses && !allowedPasses.includes(currentPass)) {
        m++;
        continue;
      }

      sequence.push({ mIdx: m, jumpedBack: false });

      if (repeatBackTimes[m] > 0) {
        const used = jumpsUsed.get(m) || 0;
        if (used < repeatBackTimes[m] - 1) {
          jumpsUsed.set(m, used + 1);
          currentPass = used + 2;
          sequence[sequence.length - 1].jumpedBack = true;
          m = lastForward;
          continue;
        } else {
          currentPass = 1;
        }
      }
      m++;
    }

    return sequence;
  }

  /**
   * Builds a synchronized global Quarter-Note -> Real-Seconds mapper that
   * smoothly integrates tempo changes AND `<fermata/>` holds (on notes,
   * dramatic rests, and barlines) across all parts & staves simultaneously.
   */
  function buildFermataAwareTimeMapper(cleanTempos, rawFermatas, totalQuarters) {
    function baseSecPerQuarter(q) {
      let bpm = cleanTempos[0].bpm;
      for (let i = 1; i < cleanTempos.length; i++) {
        if (cleanTempos[i].q <= q + 1e-6) bpm = cleanTempos[i].bpm;
        else break;
      }
      return 60 / bpm;
    }

    // Normalize and merge overlapping fermata spans so multi-staff chords stretch once
    const spans = [];
    for (const f of rawFermatas) {
      const q0 = Math.max(0, Number(f.q0) || 0);
      const dur = Math.max(0.125, Number(f.q1) - q0);
      const q1 = q0 + dur;
      const mult = Number(f.mult) || 1.85;
      // Short fermatas (e.g. BWV 565's opening 8th/16th note & fermata rest) need at least ~0.75–1.15 extra quarters
      const extraQ = Math.max(0.65, Math.min(3.2, dur * (mult - 1.0) + 0.45));
      spans.push({ q0, q1, extraQ });
    }
    spans.sort((a, b) => a.q0 - b.q0 || a.q1 - b.q1);

    const mergedFermatas = [];
    for (const sp of spans) {
      if (mergedFermatas.length > 0) {
        const prev = mergedFermatas[mergedFermatas.length - 1];
        if (sp.q0 < prev.q1 - 0.01) {
          prev.q1 = Math.max(prev.q1, sp.q1);
          prev.extraQ = Math.max(prev.extraQ, sp.extraQ);
          continue;
        }
      }
      mergedFermatas.push({ ...sp });
    }

    // Collect all piecewise break-points from tempo changes and fermata boundaries
    const breakSet = new Set([0, Math.max(1, totalQuarters + 16)]);
    for (const tc of cleanTempos) breakSet.add(Math.max(0, round5(tc.q)));
    for (const fm of mergedFermatas) {
      breakSet.add(round5(fm.q0));
      breakSet.add(round5(fm.q1));
    }
    const pts = Array.from(breakSet).sort((a, b) => a - b);

    const segs = [];
    let accSec = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const qa = pts[i];
      const qb = pts[i + 1];
      const dq = qb - qa;
      if (dq <= 1e-7) continue;

      const midQ = (qa + qb) * 0.5;
      const spq = baseSecPerQuarter(midQ);
      let stretchMult = 1.0;
      for (const fm of mergedFermatas) {
        if (midQ >= fm.q0 && midQ <= fm.q1) {
          stretchMult = 1.0 + fm.extraQ / Math.max(0.125, fm.q1 - fm.q0);
          break;
        }
      }
      const effSecPerQ = spq * stretchMult;
      segs.push({ q0: qa, q1: qb, sec0: accSec, effSecPerQ });
      accSec += dq * effSecPerQ;
    }

    function quarterToSec(q) {
      if (q <= 0 || !segs.length) return 0;
      let lo = 0;
      let hi = segs.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (segs[mid].q0 <= q) lo = mid;
        else hi = mid;
      }
      const seg = (hi > lo && segs[hi].q0 <= q) ? segs[hi] : segs[lo];
      return seg.sec0 + (q - seg.q0) * seg.effSecPerQ;
    }

    return { quarterToSec, baseSecPerQuarter };
  }

  /**
   * Parses `<notations><ornaments>` and `<notations><tremolo>` on a MusicXML
   * `<note>`, returning structured ornament, wavy-line, and tremolo metadata.
   */
  function extractNoteOrnamentAndTremolo(notationsEl) {
    const res = {
      ornament: null,
      wavyStarts: [],
      wavyStops: [],
      tremolo: null,
      arpeggio: null
    };
    if (!notationsEl) return res;

    const arpEl = xmlChild(notationsEl, "arpeggiate");
    if (arpEl && !xmlChild(notationsEl, "non-arpeggiate")) {
      res.arpeggio = {
        num: arpEl.getAttribute("number") || "1",
        dir: (arpEl.getAttribute("direction") || "up").toLowerCase()
      };
    }

    const directTrem = xmlChild(notationsEl, "tremolo");
    if (directTrem) {
      const tp = (directTrem.getAttribute("type") || "single").toLowerCase();
      const marks = Math.max(1, Math.min(5, Number((directTrem.textContent || "3").trim()) || 3));
      res.tremolo = { kind: tp, marks };
    }

    const ornContainer = xmlChild(notationsEl, "ornaments");
    if (!ornContainer) return res;

    let upperExplicitAlter = null;
    let lowerExplicitAlter = null;
    const unplacedAlters = [];

    for (let i = 0; i < ornContainer.children.length; i++) {
      const el = ornContainer.children[i];
      const tag = el.localName;

      if (tag === "accidental-mark") {
        const alt = accidentalNameToAlter(el.textContent);
        if (alt !== null) {
          const pl = (el.getAttribute("placement") || "").toLowerCase();
          if (pl === "above") upperExplicitAlter = alt;
          else if (pl === "below") lowerExplicitAlter = alt;
          else unplacedAlters.push(alt);
        }
        continue;
      }

      // Also check nested <accidental-mark> inside an ornament element
      const nestedAcc = xmlChild(el, "accidental-mark");
      if (nestedAcc) {
        const alt = accidentalNameToAlter(nestedAcc.textContent);
        if (alt !== null) {
          const pl = (nestedAcc.getAttribute("placement") || "").toLowerCase();
          if (pl === "below") lowerExplicitAlter = alt;
          else if (pl === "above") upperExplicitAlter = alt;
          else unplacedAlters.push(alt);
        }
      }

      if (tag === "tremolo") {
        const tp = (el.getAttribute("type") || "single").toLowerCase();
        const marks = tp === "unmeasured"
          ? 4
          : Math.max(1, Math.min(5, Number((el.textContent || "3").trim()) || 3));
        res.tremolo = { kind: tp, marks };
      } else if (tag === "wavy-line") {
        const tp = (el.getAttribute("type") || "start").toLowerCase();
        const num = el.getAttribute("number") || "1";
        if (tp === "start") res.wavyStarts.push(num);
        else if (tp === "stop") res.wavyStops.push(num);
      } else if (tag === "mordent" || tag === "inverted-mordent") {
        const isLong = (el.getAttribute("long") || "").toLowerCase() === "yes";
        res.ornament = {
          kind: tag,
          isLong
        };
      } else if (tag === "trill-mark" || tag === "shake") {
        const startNote = (el.getAttribute("start-note") || "main").toLowerCase();
        const trillStepAttr = (el.getAttribute("trill-step") || "").toLowerCase();
        const twoNoteTurn = (el.getAttribute("two-note-turn") || "none").toLowerCase();
        const accelerate = (el.getAttribute("accelerate") || "").toLowerCase() === "yes";
        const fixedSemi = trillStepAttr === "half" ? 1 : trillStepAttr === "whole" ? 2 : trillStepAttr === "unison" ? 0 : null;
        res.ornament = {
          kind: "trill",
          startNote,
          fixedSemi,
          twoNoteTurn,
          accelerate
        };
      } else if (
        tag === "turn" ||
        tag === "delayed-turn" ||
        tag === "inverted-turn" ||
        tag === "delayed-inverted-turn" ||
        tag === "vertical-turn"
      ) {
        const hasSlash = (el.getAttribute("slash") || "").toLowerCase() === "yes";
        const isInverted = tag.includes("inverted") || hasSlash;
        const isDelayed = tag.includes("delayed");
        res.ornament = {
          kind: isInverted
            ? (isDelayed ? "delayed-inverted-turn" : "inverted-turn")
            : (isDelayed ? "delayed-turn" : "turn")
        };
      } else if (tag === "schleifer") {
        res.ornament = { kind: "schleifer" };
      } else if (tag === "haydn") {
        res.ornament = { kind: "haydn" };
      }
    }

    // Standalone Baroque <wavy-line type="start"/> without explicit <trill-mark/> or <mordent/>
    if (!res.ornament && res.wavyStarts.length > 0) {
      res.ornament = {
        kind: "wavy-trill",
        startNote: "main",
        fixedSemi: null,
        twoNoteTurn: "none",
        accelerate: false
      };
    }

    if (res.ornament) {
      if (unplacedAlters.length > 0) {
        if (res.ornament.kind === "mordent") {
          if (lowerExplicitAlter === null) lowerExplicitAlter = unplacedAlters[0];
        } else if (res.ornament.kind.includes("inverted-turn")) {
          if (lowerExplicitAlter === null) lowerExplicitAlter = unplacedAlters[0];
          if (unplacedAlters.length > 1 && upperExplicitAlter === null) upperExplicitAlter = unplacedAlters[1];
        } else {
          if (upperExplicitAlter === null) upperExplicitAlter = unplacedAlters[0];
          if (unplacedAlters.length > 1 && lowerExplicitAlter === null) lowerExplicitAlter = unplacedAlters[1];
        }
      }
      res.ornament.upperExplicitAlter = upperExplicitAlter;
      res.ornament.lowerExplicitAlter = lowerExplicitAlter;
    }

    return res;
  }

  /**
   * Expands a MusicXML `<glissando>` between `prevNote` and a destination note
   * into a cascade of discrete scale steps in the active concert key signature.
   */
  function expandDiscreteGlissando(prevNote, targetPitch, targetT0, targetAmp, writtenFifths, transposeSemis, forceChromatic, rawNotesOut) {
    const totalSpan = targetT0 - prevNote.t0;
    if (totalSpan <= 0.035) return;

    // Clear any ornament on a note consumed by a glissando run
    prevNote.ornament = null;
    prevNote.tremolo = null;

    const startMidi = Math.round(prevNote.p0 * 12);
    const endMidi = Math.round(targetPitch * 12);
    const diff = endMidi - startMidi;
    if (Math.abs(diff) <= 1) {
      prevNote.t1 = round4(Math.max(prevNote.t0 + 0.03, targetT0 - 0.005));
      prevNote.legato = true;
      return;
    }

    const dir = diff > 0 ? 1 : -1;
    const scalePcs = buildConcertDiatonicPitchClasses(writtenFifths, transposeSemis);
    scalePcs.add(((startMidi % 12) + 12) % 12);
    scalePcs.add(((endMidi % 12) + 12) % 12);

    let midiSteps = [startMidi];
    const useChromatic = Boolean(forceChromatic) || Math.abs(diff) <= 3;
    for (let m = startMidi + dir; dir > 0 ? m < endMidi : m > endMidi; m += dir) {
      const pc = ((m % 12) + 12) % 12;
      if (useChromatic || scalePcs.has(pc)) midiSteps.push(m);
    }

    if (midiSteps.length < 2) {
      midiSteps = [startMidi];
      for (let m = startMidi + dir; dir > 0 ? m < endMidi : m > endMidi; m += dir) {
        midiSteps.push(m);
      }
    }

    const maxSteps = Math.max(2, Math.min(28, Math.floor(totalSpan / 0.018)));
    if (midiSteps.length > maxSteps) {
      const sampled = [midiSteps[0]];
      for (let i = 1; i < maxSteps; i++) {
        const idx = Math.min(midiSteps.length - 1, Math.round((i / (maxSteps - 1)) * (midiSteps.length - 1)));
        if (midiSteps[idx] !== sampled[sampled.length - 1]) sampled.push(midiSteps[idx]);
      }
      midiSteps = sampled;
    }

    const count = midiSteps.length;
    if (count < 2) return;

    let runStart = prevNote.t0;
    let stepDur = totalSpan / count;
    if (totalSpan > 0.55 && (count - 1) * 0.044 < totalSpan * 0.58) {
      const runDur = Math.max(0.18, (count - 1) * 0.044);
      runStart = targetT0 - runDur;
      stepDur = runDur / (count - 1);
      prevNote.type = "step";
      prevNote.p1 = prevNote.p0;
      prevNote.t1 = round4(Math.max(prevNote.t0 + 0.03, runStart - 0.002));
      prevNote.legato = true;

      for (let i = 1; i < count; i++) {
        const st0 = runStart + (i - 1) * stepDur;
        const st1 = st0 + Math.max(0.016, stepDur * 0.97);
        const frac = i / count;
        const amp = Math.round(prevNote.a0 + (targetAmp - prevNote.a0) * frac);
        const pVal = round5(foldPitchToStudioRange(midiSteps[i] / 12));
        rawNotesOut.push({
          partIdx: prevNote.partIdx,
          staffNum: prevNote.staffNum,
          voiceStr: prevNote.voiceStr,
          type: "step",
          inst: prevNote.inst,
          t0: round4(st0),
          t1: round4(st1),
          rawT1: st0 + stepDur,
          p0: pVal,
          p1: pVal,
          a0: clampAmp(amp),
          a1: clampAmp(amp * 0.95),
          legato: true
        });
      }
      return;
    }

    prevNote.type = "step";
    prevNote.p1 = prevNote.p0;
    prevNote.t1 = round4(prevNote.t0 + Math.max(0.016, stepDur * 0.97));
    prevNote.legato = true;

    for (let i = 1; i < count; i++) {
      const st0 = prevNote.t0 + i * stepDur;
      const st1 = st0 + Math.max(0.016, stepDur * 0.97);
      const frac = i / count;
      const amp = Math.round(prevNote.a0 + (targetAmp - prevNote.a0) * frac);
      const pVal = round5(foldPitchToStudioRange(midiSteps[i] / 12));
      rawNotesOut.push({
        partIdx: prevNote.partIdx,
        staffNum: prevNote.staffNum,
        voiceStr: prevNote.voiceStr,
        type: "step",
        inst: prevNote.inst,
        t0: round4(st0),
        t1: round4(st1),
        rawT1: st0 + stepDur,
        p0: pVal,
        p1: pVal,
        a0: clampAmp(amp),
        a1: clampAmp(amp * 0.95),
        legato: true
      });
    }
  }

  /**
   * Realizes buffered grace-note slots leading into `principalNotes` (or a
   * rest/barline when `principalNotes` is empty), distinguishing:
   *   - Acciaccaturas (`slash="yes"`, `steal-time-previous`, or multi-note
   *     grace flourishes) -> crisp pre-beat ornamental notes with preceding-note
   *     tail trimming and `t = 0` spillover protection.
   *   - Appoggiaturas (single unslashed `<grace/>` or `steal-time-following`) ->
   *     expressive on-beat leaning note stealing proportional time from the
   *     closest voice-led principal note(s).
   */
  function realizeGraceSlots(slots, anchorSec, principalNotes, prevVoiceNotes, secPerQ, rawNotesOut) {
    const K = slots.length;
    if (!K) return;

    const firstGrace = slots[0][0];
    const hasPrincipals = Array.isArray(principalNotes) && principalNotes.length > 0;
    const isAppoggiatura = hasPrincipals && (
      firstGrace.stealFollow > 0 ||
      (K === 1 && !firstGrace.hasSlash && !(firstGrace.stealPrev > 0))
    );

    if (isAppoggiatura) {
      const pSpan = Math.max(0.06, principalNotes[0].t1 - anchorSec);
      if (pSpan >= 0.075) {
        let stealDur = 0;
        if (firstGrace.stealFollow > 0) {
          stealDur = pSpan * Math.max(0.12, Math.min(0.75, firstGrace.stealFollow / 100));
        } else {
          const writtenGraceSec = firstGrace.writtenTypeQ * secPerQ;
          const maxRatio = principalNotes[0].isDotted ? 0.66 : 0.50;
          stealDur = Math.min(pSpan * maxRatio, Math.max(0.045, writtenGraceSec));
        }
        stealDur = Math.min(pSpan - 0.032, Math.max(0.038, stealDur));

        const stepDur = stealDur / K;
        for (let i = 0; i < K; i++) {
          const gT0 = anchorSec + i * stepDur;
          const gT1 = gT0 + stepDur * 0.98;
          for (const gn of slots[i]) {
            rawNotesOut.push({
              partIdx: gn.partIdx,
              staffNum: gn.staffNum,
              voiceStr: gn.voiceStr,
              type: gn.resolvedInst === 210 ? "point" : "step",
              inst: gn.resolvedInst,
              t0: round4(gT0),
              t1: round4(gT1),
              rawT1: gT0 + stepDur,
              p0: round5(gn.pitchCoord),
              p1: round5(gn.pitchCoord),
              a0: clampAmp(gn.a0 + 4),
              a1: clampAmp(gn.a1),
              legato: true,
              percType: gn.percType || undefined
            });
          }
        }

        // Shift the voice-led principal note(s) to resolve right after the appoggiatura
        const newPStart = round4(anchorSec + stealDur);
        const lastSlot = slots[K - 1];
        if (principalNotes.length === 1 || lastSlot.length >= principalNotes.length) {
          for (const pn of principalNotes) {
            pn.t0 = newPStart;
            pn.a0 = clampAmp(pn.a0 * 0.94);
          }
        } else {
          // Single appoggiatura resolving into one member of a block chord: delay only the closest chord tone
          const usedSet = new Set();
          for (const gn of lastSlot) {
            let bestPn = null;
            let bestDist = Infinity;
            for (const pn of principalNotes) {
              if (usedSet.has(pn)) continue;
              const d = Math.abs(pn.p0 - gn.pitchCoord);
              if (d < bestDist) {
                bestDist = d;
                bestPn = pn;
              }
            }
            if (bestPn) {
              usedSet.add(bestPn);
              bestPn.t0 = newPStart;
              bestPn.a0 = clampAmp(bestPn.a0 * 0.94);
            }
          }
        }
        return;
      }
    }

    // Acciaccatura / Pre-beat grace flourish
    let stepDur = Math.min(0.046, Math.max(0.026, Math.min(0.16 / K, secPerQ * 0.095)));
    if (firstGrace.stealPrev > 0 && K === 1) {
      stepDur = Math.min(0.14, Math.max(0.028, secPerQ * (firstGrace.stealPrev / 100)));
    }
    const totalGraceDur = K * stepDur;
    const baseSec = Math.max(0, anchorSec - totalGraceDur);
    const spillover = Math.max(0, totalGraceDur - anchorSec);

    // Trim any preceding note in the same voice that would overlap the pre-beat grace run
    if (Array.isArray(prevVoiceNotes) && baseSec > 0.004) {
      for (const prev of prevVoiceNotes) {
        if (prev.t1 > baseSec - 0.002 && prev.t0 < baseSec - 0.025) {
          prev.t1 = round4(Math.max(prev.t0 + 0.025, baseSec - 0.003));
        }
      }
    }

    // If on Beat 1 of Measure 1 (t = 0), push principal note onset after the grace run so they never collide!
    if (spillover > 0.001 && hasPrincipals) {
      for (const pn of principalNotes) {
        if (pn.t1 - (pn.t0 + spillover) >= 0.03) {
          pn.t0 = round4(pn.t0 + spillover);
        }
      }
    }

    for (let i = 0; i < K; i++) {
      const gT0 = baseSec + i * stepDur;
      const gT1 = gT0 + stepDur * 0.95;
      for (const gn of slots[i]) {
        rawNotesOut.push({
          partIdx: gn.partIdx,
          staffNum: gn.staffNum,
          voiceStr: gn.voiceStr,
          type: gn.resolvedInst === 210 ? "point" : "step",
          inst: gn.resolvedInst,
          t0: round4(gT0),
          t1: round4(gT1),
          rawT1: gT0 + stepDur,
          p0: round5(gn.pitchCoord),
          p1: round5(gn.pitchCoord),
          a0: gn.a0,
          a1: gn.a1,
          legato: true,
          percType: gn.percType || undefined
        });
      }
    }
  }

  /**
   * Post-pass 1: Expands two-note / two-chord fingered & octave tremolos
   * (`<tremolo type="start">N</tremolo>` ... `<tremolo type="stop">N</tremolo>`).
   */
  function realizeTwoNoteTremolos(rawNotes) {
    const groupsByVoice = new Map();
    for (let idx = 0; idx < rawNotes.length; idx++) {
      const n = rawNotes[idx];
      if (!n.tremolo || (n.tremolo.kind !== "start" && n.tremolo.kind !== "stop")) continue;
      const vKey = `${n.partIdx}_${n.staffNum}_${n.voiceStr}`;
      if (!groupsByVoice.has(vKey)) groupsByVoice.set(vKey, []);
      groupsByVoice.get(vKey).push({ idx, note: n });
    }

    const indicesToRemove = new Set();
    const generated = [];

    for (const list of groupsByVoice.values()) {
      list.sort((a, b) => a.note.t0 - b.note.t0);
      // Group simultaneous chord notes sharing the same onset & tremolo kind
      const chordEvents = [];
      for (const item of list) {
        const last = chordEvents[chordEvents.length - 1];
        if (
          last &&
          last.kind === item.note.tremolo.kind &&
          Math.abs(last.t0 - item.note.t0) <= 0.015
        ) {
          last.items.push(item);
          last.rawT1 = Math.max(last.rawT1, item.note.rawT1);
        } else {
          chordEvents.push({
            kind: item.note.tremolo.kind,
            marks: item.note.tremolo.marks || 3,
            t0: item.note.t0,
            rawT1: item.note.rawT1,
            secPerQ: item.note.secPerQ || 0.5,
            items: [item]
          });
        }
      }

      for (let e = 0; e < chordEvents.length; e++) {
        const cur = chordEvents[e];
        if (cur.kind !== "start") continue;
        const nxt = chordEvents[e + 1];
        if (!nxt || nxt.kind !== "stop" || nxt.t0 > cur.rawT1 + 0.12) {
          // Orphaned start -> fall back to single-note tremolo
          for (const it of cur.items) it.note.tremolo = { kind: "single", marks: cur.marks };
          continue;
        }

        const totalStart = cur.t0;
        const totalEnd = Math.max(cur.rawT1, nxt.rawT1);
        const span = totalEnd - totalStart;
        if (span <= 0.05) {
          e++;
          continue;
        }

        const marks = Math.max(cur.marks, nxt.marks);
        const subdivQ = marks === 1 ? 0.5 : marks === 2 ? 0.25 : marks === 3 ? 0.125 : 0.075;
        let stepDur = marks >= 4 ? 0.038 : cur.secPerQ * subdivQ;
        stepDur = Math.max(0.028, Math.min(0.20, stepDur));
        const numSlices = Math.max(2, Math.round(span / stepDur));
        const actualStep = span / numSlices;

        for (const it of cur.items) indicesToRemove.add(it.idx);
        for (const it of nxt.items) indicesToRemove.add(it.idx);

        for (let s = 0; s < numSlices; s++) {
          const srcItems = (s % 2 === 0) ? cur.items : nxt.items;
          const st0 = totalStart + s * actualStep;
          const st1 = st0 + Math.max(0.018, actualStep * 0.94);
          const pulse = (s % 2 === 0) ? 1.0 : 0.92;
          for (const it of srcItems) {
            const base = it.note;
            generated.push({
              partIdx: base.partIdx,
              staffNum: base.staffNum,
              voiceStr: base.voiceStr,
              type: base.inst === 210 ? "point" : "step",
              inst: base.inst,
              t0: round4(st0),
              t1: round4(st1),
              rawT1: st0 + actualStep,
              p0: base.p0,
              p1: base.p0,
              a0: clampAmp(base.a0 * pulse),
              a1: clampAmp(base.a1 * pulse),
              legato: true,
              percType: base.percType
            });
          }
        }
        e++;
      }
    }

    if (!indicesToRemove.size) return rawNotes;
    const out = [];
    for (let i = 0; i < rawNotes.length; i++) {
      if (!indicesToRemove.has(i)) out.push(rawNotes[i]);
    }
    for (const g of generated) out.push(g);
    return out;
  }

  /**
   * Post-pass 2: Rolls `<arpeggiate/>` chords upward or downward (including
   * cross-staff grand-staff harp, piano, harpsichord & organ chords).
   */
  function realizeArpeggios(rawNotes) {
    const buckets = [];
    for (const n of rawNotes) {
      if (!n.arpeggio) continue;
      let placed = false;
      for (const b of buckets) {
        if (
          b.partIdx === n.partIdx &&
          b.num === n.arpeggio.num &&
          Math.abs(b.t0 - n.t0) <= 0.015
        ) {
          b.notes.push(n);
          placed = true;
          break;
        }
      }
      if (!placed) {
        buckets.push({
          partIdx: n.partIdx,
          num: n.arpeggio.num,
          dir: n.arpeggio.dir,
          t0: n.t0,
          notes: [n]
        });
      }
    }

    for (const b of buckets) {
      if (b.notes.length < 2) continue;
      const isDown = b.dir === "down";
      b.notes.sort((a, c) => isDown ? (c.p0 - a.p0) : (a.p0 - c.p0));
      const minSpan = Math.min(...b.notes.map(n => Math.max(0.05, n.t1 - n.t0)));
      const maxRoll = Math.min(0.24, minSpan * 0.45);
      const rollStep = Math.min(0.034, Math.max(0.016, maxRoll / (b.notes.length - 1)));
      for (let i = 1; i < b.notes.length; i++) {
        const note = b.notes[i];
        const shifted = note.t0 + i * rollStep;
        if (note.t1 - shifted >= 0.032) {
          note.t0 = round4(shifted);
        }
      }
    }
  }

  /**
   * Post-pass 3: Expands single-note Baroque/Classical ornaments (`mordent`,
   * `inverted-mordent`, `trill`, `wavy-trill`, `turn`, `delayed-turn`,
   * `inverted-turn`, `delayed-inverted-turn`, `schleifer`, `haydn`) and
   * single-note `<tremolo type="single|unmeasured">` across the note's full
   * (even tied!) duration.
   */
  function realizeSingleNoteOrnamentsAndTremolos(rawNotes) {
    const out = [];

    const pushSeg = (base, st0, st1, pitch, ampScale = 1.0, forceLegato = true) => {
      if (st1 - st0 < 0.012) return;
      out.push({
        partIdx: base.partIdx,
        staffNum: base.staffNum,
        voiceStr: base.voiceStr,
        type: base.inst === 210 ? "point" : "step",
        inst: base.inst,
        t0: round4(st0),
        t1: round4(st1),
        rawT1: st1,
        p0: round5(pitch),
        p1: round5(pitch),
        a0: clampAmp(base.a0 * ampScale),
        a1: clampAmp(base.a1 * ampScale),
        legato: forceLegato,
        percType: base.percType
      });
    };

    for (const n of rawNotes) {
      // Skip notes converted into continuous portamento ramps
      if (n.type === "ramp" || (!n.ornament && (!n.tremolo || (n.tremolo.kind !== "single" && n.tremolo.kind !== "unmeasured")))) {
        out.push(n);
        continue;
      }

      const t0 = n.t0;
      const t1 = n.t1;
      const span = t1 - t0;
      const secPerQ = n.secPerQ || 0.5;

      // 1. Single-Note Tremolo (or unpitched percussion / single-drum timpani trill roll)
      const isPercRollOrnament = Boolean(
        n.ornament &&
        (n.ornament.kind === "trill" || n.ornament.kind === "wavy-trill") &&
        (n.inst === 900 || (n.inst === 910 && n.ornament.fixedSemi === null))
      );

      if ((n.tremolo && (n.tremolo.kind === "single" || n.tremolo.kind === "unmeasured")) || isPercRollOrnament) {
        const marks = isPercRollOrnament ? 4 : (n.tremolo.kind === "unmeasured" ? 4 : (n.tremolo.marks || 3));
        const subdivQ = marks === 1 ? 0.5 : marks === 2 ? 0.25 : marks === 3 ? 0.125 : 0.07;
        let strokeDur = marks >= 4 ? 0.034 : secPerQ * subdivQ;
        strokeDur = Math.max(0.026, Math.min(0.20, strokeDur));

        const count = Math.floor(span / strokeDur);
        if (count < 2) {
          out.push(n);
          continue;
        }
        const actualDur = span / count;
        const gate = marks >= 3 ? 0.94 : 0.87;
        for (let i = 0; i < count; i++) {
          const st0 = t0 + i * actualDur;
          const st1 = st0 + Math.max(0.016, actualDur * gate);
          const pulse = i === 0 ? 1.0 : (i % 2 === 1 ? 0.90 : 0.96);
          pushSeg(n, st0, st1, n.p0, pulse, marks >= 3);
        }
        continue;
      }

      const orn = n.ornament;
      if (!orn || span < 0.065 || n.inst === 900) {
        out.push(n);
        continue;
      }

      const upperP = orn.upperPitch ?? n.p0;
      const lowerP = orn.lowerPitch ?? n.p0;

      // 2. Lower Mordent (<mordent/>) & Upper Mordent / Pralltriller (<inverted-mordent/>)
      if (orn.kind === "mordent" || orn.kind === "inverted-mordent") {
        const auxP = orn.kind === "mordent" ? lowerP : upperP;
        const seq = orn.isLong ? [n.p0, auxP, n.p0, auxP, n.p0] : [n.p0, auxP, n.p0];
        const flickCount = seq.length - 1;
        // Crisp Baroque keyboard/orchestral snap (~32–48ms per quick alternation), independent of fermata stretch!
        const flickDur = Math.min(0.046, Math.max(0.026, Math.min(secPerQ * 0.095, (span * 0.58) / flickCount)));
        if (flickCount * flickDur >= span - 0.022) {
          out.push(n);
          continue;
        }
        for (let i = 0; i < flickCount; i++) {
          const st0 = t0 + i * flickDur;
          const st1 = st0 + flickDur * 0.97;
          const ampS = i === 0 ? 1.03 : (i % 2 === 1 ? 0.91 : 0.98);
          pushSeg(n, st0, st1, seq[i], ampS, true);
        }
        pushSeg(n, t0 + flickCount * flickDur, t1, n.p0, 0.98, n.legato);
        continue;
      }

      // 3. Trills (<trill-mark/>, <wavy-line/>, <shake/>)
      if (orn.kind === "trill" || orn.kind === "wavy-trill") {
        // Ultra-short wavy-line/trill (< 165ms) behaves as a crisp 3-note upper Pralltriller
        if (span < 0.165) {
          const d = span / 3;
          pushSeg(n, t0, t0 + d * 0.96, n.p0, 1.02, true);
          pushSeg(n, t0 + d, t0 + 2 * d * 0.98, upperP, 0.92, true);
          pushSeg(n, t0 + 2 * d, t1, n.p0, 0.98, n.legato);
          continue;
        }

        const startUpper = orn.startNote === "upper";
        const startBelow = orn.startNote === "below";
        const hasTurnEnd = (orn.twoNoteTurn === "whole" || orn.twoNoteTurn === "half") && span >= 0.34;
        const baseTrillStep = Math.min(0.084, Math.max(0.048, secPerQ * 0.145));

        const times = [t0];
        let cursor = t0;
        let idx = 0;
        while (cursor < t1 - 0.028) {
          let dt = baseTrillStep;
          if (orn.accelerate) {
            const prog = Math.min(1, (cursor - t0) / Math.max(0.2, span));
            dt = baseTrillStep * (1.24 - 0.44 * prog);
          }
          if (cursor + dt > t1 - 0.024) {
            times.push(t1);
            break;
          }
          cursor += dt;
          times.push(cursor);
          idx++;
          if (idx > 240) {
            times.push(t1);
            break;
          }
        }
        if (times[times.length - 1] < t1 - 0.005) times.push(t1);

        let numSteps = times.length - 1;
        if (numSteps < 3) {
          out.push(n);
          continue;
        }

        // Ensure the final sustained/closing note lands cleanly on the principal pitch
        const pitches = new Array(numSteps);
        for (let i = 0; i < numSteps; i++) {
          if (startBelow && i === 0) {
            pitches[i] = lowerP;
          } else if (startUpper) {
            pitches[i] = (i % 2 === 0) ? upperP : n.p0;
          } else {
            pitches[i] = (i % 2 === 0) ? n.p0 : upperP;
          }
        }

        if (hasTurnEnd && numSteps >= 5) {
          const nacLowerP = orn.twoNoteTurn === "half"
            ? round5(foldPitchToStudioRange(n.p0 - 1 / 12))
            : lowerP;
          pitches[numSteps - 3] = n.p0;
          pitches[numSteps - 2] = nacLowerP;
          pitches[numSteps - 1] = n.p0;
        } else if (Math.abs(pitches[numSteps - 1] - n.p0) > 1e-4 && numSteps >= 4) {
          // Merge last two slices so the trill terminates on the principal tone
          times.splice(numSteps - 1, 1);
          numSteps--;
          pitches.length = numSteps;
          pitches[numSteps - 1] = n.p0;
        }

        for (let i = 0; i < numSteps; i++) {
          const st0 = times[i];
          const rawNext = times[i + 1];
          const st1 = (i === numSteps - 1) ? rawNext : (st0 + (rawNext - st0) * 0.96);
          const ampS = i === 0 ? 1.02 : (Math.abs(pitches[i] - n.p0) < 1e-4 ? 0.97 : 0.91);
          pushSeg(n, st0, st1, pitches[i], ampS, true);
        }
        continue;
      }

      // 4. Turns (<turn/>, <delayed-turn/>, <inverted-turn/>, <delayed-inverted-turn/>)
      if (
        orn.kind === "turn" ||
        orn.kind === "inverted-turn" ||
        orn.kind === "delayed-turn" ||
        orn.kind === "delayed-inverted-turn"
      ) {
        const isInv = orn.kind.includes("inverted");
        const isDelayed = orn.kind.includes("delayed");
        const seq = isInv
          ? [lowerP, n.p0, upperP, n.p0]
          : [upperP, n.p0, lowerP, n.p0];

        if (isDelayed && span >= 0.22) {
          const turnStep = Math.min(0.056, Math.max(0.030, Math.min(secPerQ * 0.11, (span * 0.48) / 4)));
          const holdEnd = t1 - 4 * turnStep;
          pushSeg(n, t0, holdEnd - 0.002, n.p0, 1.0, true);
          for (let i = 0; i < 4; i++) {
            const st0 = holdEnd + i * turnStep;
            const st1 = i === 3 ? t1 : (st0 + turnStep * 0.96);
            pushSeg(n, st0, st1, seq[i], i === 3 ? 0.97 : 0.92, true);
          }
        } else {
          const turnStep = Math.min(0.052, Math.max(0.026, Math.min(secPerQ * 0.105, (span * 0.62) / 3)));
          if (3 * turnStep >= span - 0.02) {
            const d = span / 4;
            for (let i = 0; i < 4; i++) {
              pushSeg(n, t0 + i * d, i === 3 ? t1 : (t0 + (i + 0.96) * d), seq[i], 0.96, true);
            }
          } else {
            for (let i = 0; i < 3; i++) {
              const st0 = t0 + i * turnStep;
              pushSeg(n, st0, st0 + turnStep * 0.96, seq[i], i === 0 ? 1.02 : 0.92, true);
            }
            pushSeg(n, t0 + 3 * turnStep, t1, seq[3], 0.98, n.legato);
          }
        }
        continue;
      }

      // 5. Schleifer (Baroque 2-note ascending slide from a 3rd below into the principal)
      if (orn.kind === "schleifer" && orn.lowerThirdPitch != null) {
        const stepDur = Math.min(0.045, Math.max(0.026, Math.min(secPerQ * 0.095, span * 0.25)));
        if (2 * stepDur < span - 0.025) {
          pushSeg(n, t0, t0 + stepDur * 0.96, orn.lowerThirdPitch, 0.92, true);
          pushSeg(n, t0 + stepDur, t0 + 2 * stepDur * 0.98, lowerP, 0.96, true);
          pushSeg(n, t0 + 2 * stepDur, t1, n.p0, 1.02, n.legato);
          continue;
        }
      }

      // 6. Haydn Ornament (5-note turn-mordent)
      if (orn.kind === "haydn") {
        const seq = [n.p0, upperP, n.p0, lowerP, n.p0];
        const stepDur = Math.min(0.044, Math.max(0.024, Math.min(secPerQ * 0.09, (span * 0.62) / 4)));
        if (4 * stepDur < span - 0.022) {
          for (let i = 0; i < 4; i++) {
            const st0 = t0 + i * stepDur;
            pushSeg(n, st0, st0 + stepDur * 0.96, seq[i], i === 0 ? 1.02 : 0.92, true);
          }
          pushSeg(n, t0 + 4 * stepDur, t1, n.p0, 0.98, n.legato);
          continue;
        }
      }

      out.push(n);
    }

    return out;
  }

  function parseMusicXmlToScore(xmlText, fallbackFilename = "MusicXML Score") {
    const cleanXml = xmlText.replace(/^[\uFEFF\s]+/, "");
    const doc = new DOMParser().parseFromString(cleanXml, "application/xml");
    if (doc.getElementsByTagName("parsererror")[0]) throw new Error("Malformed XML syntax in score file");

    const root = doc.documentElement;
    if (!root) throw new Error("Empty XML document");
    const rootName = root.localName;
    if (rootName !== "score-partwise" && rootName !== "score-timewise") {
      throw new Error(`Unsupported XML root <${rootName}> (expected MusicXML)`);
    }

    const defaultsEl = xmlChild(root, "defaults");
    const isConcertScore = Boolean(defaultsEl && xmlChild(defaultsEl, "concert-score"));

    const workEl = xmlChild(root, "work");
    let scoreTitle = (workEl && xmlChildText(workEl, "work-title")) || xmlChildText(root, "movement-title");
    if (!scoreTitle) {
      for (const cred of xmlChildren(root, "credit")) {
        const cw = xmlChildText(cred, "credit-words");
        if (cw && cw.length < 80) {
          scoreTitle = cw.split(/\r?\n/)[0].trim();
          break;
        }
      }
    }
    if (!scoreTitle) scoreTitle = fallbackFilename.replace(/\.(musicxml|mxl|xml)$/i, "");

    const partMetaMap = new Map();
    const partListEl = xmlChild(root, "part-list");
    if (partListEl) {
      for (const sp of xmlChildren(partListEl, "score-part")) {
        const pid = sp.getAttribute("id") || `P${partMetaMap.size + 1}`;
        const partName = xmlChildText(sp, "part-name");
        const abbrev = xmlChildText(sp, "part-abbreviation");

        const subInstMap = new Map();
        for (const si of xmlChildren(sp, "score-instrument")) {
          const iid = si.getAttribute("id") || "";
          subInstMap.set(iid, {
            instName: xmlChildText(si, "instrument-name"),
            instSound: xmlChildText(si, "instrument-sound"),
            midiChannel: 0,
            midiProgram: 0
          });
        }
        for (const mi of xmlChildren(sp, "midi-instrument")) {
          const iid = mi.getAttribute("id") || "";
          const target = subInstMap.get(iid) || { instName: "", instSound: "", midiChannel: 0, midiProgram: 0 };
          target.midiChannel = Number(xmlChildText(mi, "midi-channel") || 0);
          target.midiProgram = Number(xmlChildText(mi, "midi-program") || 0);
          subInstMap.set(iid, target);
        }

        const firstSub = subInstMap.values().next().value || {};
        const approxInst = approximateMusicXmlInstrument({
          partName,
          abbrev,
          instName: firstSub.instName,
          instSound: firstSub.instSound,
          midiChannel: firstSub.midiChannel,
          midiProgram: firstSub.midiProgram
        });

        const subResolved = new Map();
        for (const [iid, sMeta] of subInstMap.entries()) {
          subResolved.set(iid, {
            instId: approximateMusicXmlInstrument({ partName, abbrev, ...sMeta }),
            label: sMeta.instName || partName,
            midiChannel: Number(sMeta.midiChannel || 0)
          });
        }
        partMetaMap.set(pid, {
          id: pid,
          partName: partName || pid,
          approxInst,
          midiChannel: Number(firstSub.midiChannel || 0),
          subResolved
        });
      }
    }

    const partMeasuresList = [];
    if (rootName === "score-partwise") {
      for (const partEl of xmlChildren(root, "part")) {
        const pid = partEl.getAttribute("id") || `P${partMeasuresList.length + 1}`;
        partMeasuresList.push({ pid, measures: xmlChildren(partEl, "measure") });
      }
    } else {
      const byPart = new Map();
      xmlChildren(root, "measure").forEach((mEl, mIdx) => {
        for (const pEl of xmlChildren(mEl, "part")) {
          const pid = pEl.getAttribute("id") || "P1";
          if (!byPart.has(pid)) byPart.set(pid, []);
          byPart.get(pid)[mIdx] = pEl;
        }
      });
      for (const [pid, measures] of byPart.entries()) partMeasuresList.push({ pid, measures });
    }
    if (!partMeasuresList.length) throw new Error("MusicXML contains no <part> elements");

    for (const pm of partMeasuresList) {
      if (!partMetaMap.has(pm.pid)) {
        partMetaMap.set(pm.pid, { id: pm.pid, partName: pm.pid, approxInst: 100, midiChannel: 0, subResolved: new Map() });
      }
    }

    const maxMeasureCount = Math.max(...partMeasuresList.map(p => p.measures.length));
    const playSequence = buildUnrolledMeasureSequence(partMeasuresList, maxMeasureCount);
    const totalSteps = playSequence.length;

    const stepSpanQuarters = new Float64Array(totalSteps);
    const stepTimeSigQuarters = new Float64Array(totalSteps);
    const rawTempoEvents = [];
    const rawMeasureFermatas = [];

    const partEnterAttrs = partMeasuresList.map(pm => {
      const runningState = {
        divisions: 1,
        beatsPerMeasureQ: 4.0,
        defaultKeyFifths: 0,
        keyFifthsByStaff: {},
        defaultCustomKey: null,
        customKeyByStaff: {},
        defaultTranspose: 0,
        transposeByStaff: {}
      };
      const enterByM = new Array(maxMeasureCount);
      for (let mIdx = 0; mIdx < maxMeasureCount; mIdx++) {
        enterByM[mIdx] = cloneAttrState(runningState);
        const mEl = pm.measures[mIdx];
        if (mEl) {
          for (let c = 0; c < mEl.children.length; c++) {
            if (mEl.children[c].localName === "attributes") {
              applyMusicXmlAttributes(mEl.children[c], runningState, isConcertScore);
            }
          }
        }
      }
      return enterByM;
    });

    const fermataShapeMult = fEl => {
      const shp = (fEl.textContent || fEl.getAttribute("type") || "").trim().toLowerCase();
      if (shp === "angled" || shp === "short") return 1.48;
      if (shp === "square" || shp === "long") return 2.25;
      return 1.85;
    };

    // Pass 1: Compute quarter-note spans, tempo changes, and <fermata/> holds across the timeline
    for (let pIdx = 0; pIdx < partMeasuresList.length; pIdx++) {
      const pm = partMeasuresList[pIdx];
      const enterByM = partEnterAttrs[pIdx];

      for (let sIdx = 0; sIdx < totalSteps; sIdx++) {
        const mIdx = playSequence[sIdx].mIdx;
        const mEl = pm.measures[mIdx];
        if (!mEl) continue;

        const curAttr = cloneAttrState(enterByM[mIdx]);
        let cursorQ = 0;
        let maxQInMeasure = 0;
        let lastNonChordStartQ = 0;

        for (let c = 0; c < mEl.children.length; c++) {
          const child = mEl.children[c];
          const tag = child.localName;
          if (tag === "attributes") {
            applyMusicXmlAttributes(child, curAttr, isConcertScore);
          } else if (tag === "backup") {
            const dQ = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            cursorQ = Math.max(0, cursorQ - dQ);
          } else if (tag === "forward") {
            const dQ = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            cursorQ += dQ;
            if (cursorQ > maxQInMeasure) maxQInMeasure = cursorQ;
          } else if (tag === "barline") {
            const fEl = xmlChild(child, "fermata");
            if (fEl) {
              const barQ = Math.max(0, cursorQ - 0.25);
              rawMeasureFermatas.push({ sIdx, offsetQ0: barQ, offsetQ1: barQ + 0.25, mult: fermataShapeMult(fEl) });
            }
          } else if (tag === "note") {
            if (xmlChild(child, "grace")) continue;
            const dQ = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            const isChord = Boolean(xmlChild(child, "chord"));
            const startQ = isChord ? lastNonChordStartQ : cursorQ;
            if (!isChord) {
              lastNonChordStartQ = cursorQ;
              cursorQ += dQ;
            }
            if (startQ + dQ > maxQInMeasure) maxQInMeasure = startQ + dQ;

            // Detect <fermata/> on both sustained notes AND dramatic rests (e.g. BWV 565 opening!)
            const notEl = xmlChild(child, "notations");
            const fEl = (notEl && xmlChild(notEl, "fermata")) || xmlChild(child, "fermata");
            if (fEl && dQ > 0) {
              rawMeasureFermatas.push({
                sIdx,
                offsetQ0: startQ,
                offsetQ1: startQ + dQ,
                mult: fermataShapeMult(fEl)
              });
            }
          } else if (tag === "direction" || tag === "sound") {
            const offsetQ = cursorQ;
            const soundEl = tag === "sound" ? child : xmlChild(child, "sound");
            let bpm = soundEl ? Number(soundEl.getAttribute("tempo") || 0) : 0;
            if (!(bpm > 0) && tag === "direction") {
              for (const dt of xmlChildren(child, "direction-type")) {
                const met = xmlChild(dt, "metronome");
                if (met) {
                  const unit = xmlChildText(met, "beat-unit") || "quarter";
                  const dots = xmlChildren(met, "beat-unit-dot").length;
                  const perMin = Number(xmlChildText(met, "per-minute").replace(/[^0-9.]/g, ""));
                  if (perMin > 0) {
                    const dotMult = dots === 1 ? 1.5 : dots >= 2 ? 1.75 : 1.0;
                    bpm = perMin * (UNIT_TO_QUARTERS[unit] || 1.0) * dotMult;
                    break;
                  }
                }
              }
            }
            if (bpm >= 15 && bpm <= 420) rawTempoEvents.push({ sIdx, offsetQ, bpm });
          }
        }

        if (maxQInMeasure > stepSpanQuarters[sIdx]) stepSpanQuarters[sIdx] = maxQInMeasure;
        if (curAttr.beatsPerMeasureQ > stepTimeSigQuarters[sIdx]) stepTimeSigQuarters[sIdx] = curAttr.beatsPerMeasureQ;
      }
    }

    const stepStartQuarters = new Float64Array(totalSteps + 1);
    let runningQ = 0;
    for (let s = 0; s < totalSteps; s++) {
      stepStartQuarters[s] = runningQ;
      const nominal = stepTimeSigQuarters[s] || 4.0;
      const actual = stepSpanQuarters[s];
      runningQ += actual > 0.001 ? actual : nominal;
    }
    stepStartQuarters[totalSteps] = runningQ;

    const tempoChanges = rawTempoEvents
      .map(ev => ({ q: stepStartQuarters[ev.sIdx] + ev.offsetQ, bpm: ev.bpm }))
      .sort((a, b) => a.q - b.q);
    const cleanTempos = [];
    for (const tc of tempoChanges) {
      if (cleanTempos.length && Math.abs(cleanTempos[cleanTempos.length - 1].q - tc.q) < 0.01) {
        cleanTempos[cleanTempos.length - 1].bpm = tc.bpm;
      } else {
        cleanTempos.push(tc);
      }
    }
    if (!cleanTempos.length || cleanTempos[0].q > 0.01) {
      cleanTempos.unshift({ q: 0, bpm: cleanTempos.length ? cleanTempos[0].bpm : 112 });
    }

    const globalFermatas = rawMeasureFermatas.map(fm => ({
      q0: stepStartQuarters[fm.sIdx] + fm.offsetQ0,
      q1: stepStartQuarters[fm.sIdx] + fm.offsetQ1,
      mult: fm.mult
    }));

    const { quarterToSec, baseSecPerQuarter } = buildFermataAwareTimeMapper(
      cleanTempos,
      globalFermatas,
      runningQ
    );

    const DYN_TABLE = {
      ppp: 24, pp: 36, p: 48, mp: 60, mf: 73, f: 85, ff: 94, fff: 100,
      sf: 95, sfz: 98, sffz: 100, fp: 84, rfz: 92, fz: 92
    };
    const BOWED_STRING_IDS = new Set([200, 205, 206, 207, 208]);
    const CONTINUOUS_SLIDE_IDS = new Set([200, 205, 206, 207, 208, 320]);

    let rawNotes = [];
    let hasQuarterToneMicrotones = false;
    let hasNonQuarterMicrotones = false;

    // Pass 2: Parse notes, transpositions, ties, slides, glissandi, grace runs, ornaments & tremolos
    partMeasuresList.forEach((pm, partIdx) => {
      const pMeta = partMetaMap.get(pm.pid);
      const enterByM = partEnterAttrs[partIdx];
      const baseInst = pMeta.approxInst;
      let defaultPartInst = baseInst;
      const instByStaff = new Map();
      let activeSubInst = null;
      let dynamicAmp = 76;

      const setStaffOrPartInst = (targetStaff, nextInst) => {
        if (targetStaff > 0) instByStaff.set(targetStaff, nextInst);
        else {
          defaultPartInst = nextInst;
          instByStaff.clear();
        }
      };

      const openTies = new Map();
      const openSlides = new Map();
      const openGliss = new Map();
      const openWavyTrills = new Map();
      const lastVoiceChordNotes = new Map();

      for (let sIdx = 0; sIdx < totalSteps; sIdx++) {
        const { mIdx, jumpedBack } = playSequence[sIdx];
        const mEl = pm.measures[mIdx];
        if (!mEl) {
          if (jumpedBack) {
            openTies.clear();
            openSlides.clear();
            openGliss.clear();
            openWavyTrills.clear();
          }
          continue;
        }

        const curAttr = cloneAttrState(enterByM[mIdx]);
        const measureStepAlters = new Map();
        const mStartQ = stepStartQuarters[sIdx];
        let cursorQ = 0;
        let lastNonChordStartQ = 0;

        // Pending grace runs awaiting their target principal chord, plus active principal chord awaiting chord members
        const pendingGraces = new Map();
        const activeGraceTargets = new Map();

        const finalizeGraceTarget = gKey => {
          if (!activeGraceTargets.has(gKey)) return;
          const ctx = activeGraceTargets.get(gKey);
          activeGraceTargets.delete(gKey);
          realizeGraceSlots(ctx.slots, ctx.anchorSec, ctx.principals, ctx.prevVoiceNotes, ctx.secPerQ, rawNotes);
        };

        for (let c = 0; c < mEl.children.length; c++) {
          const child = mEl.children[c];
          const tag = child.localName;
          if (tag === "attributes") {
            if (applyMusicXmlAttributes(child, curAttr, isConcertScore)) {
              measureStepAlters.clear();
            }
          } else if (tag === "backup") {
            for (const gk of Array.from(activeGraceTargets.keys())) finalizeGraceTarget(gk);
            const dQ = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            cursorQ = Math.max(0, cursorQ - dQ);
          } else if (tag === "forward") {
            for (const gk of Array.from(activeGraceTargets.keys())) finalizeGraceTarget(gk);
            const dQ = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            cursorQ += dQ;
          } else if (tag === "direction" || tag === "sound") {
            const dirStaff = tag === "direction" ? Number(xmlChildText(child, "staff") || 0) : 0;
            const soundEl = tag === "sound" ? child : xmlChild(child, "sound");
            if (soundEl) {
              if (soundEl.getAttribute("dynamics")) {
                const dynVal = Number(soundEl.getAttribute("dynamics"));
                if (dynVal > 0) dynamicAmp = clampAmp(dynVal * 0.78);
              }
              const pizzAttr = (soundEl.getAttribute("pizzicato") || "").toLowerCase();
              if ((pizzAttr === "yes" || pizzAttr === "true") && BOWED_STRING_IDS.has(baseInst)) {
                setStaffOrPartInst(dirStaff, 210);
              } else if ((pizzAttr === "no" || pizzAttr === "false") && BOWED_STRING_IDS.has(baseInst)) {
                setStaffOrPartInst(dirStaff, baseInst);
              }
              const miEl = xmlChild(soundEl, "midi-instrument");
              if (miEl) {
                const miId = miEl.getAttribute("id") || "";
                if (miId && pMeta.subResolved.has(miId)) {
                  activeSubInst = pMeta.subResolved.get(miId);
                  setStaffOrPartInst(dirStaff, activeSubInst.instId);
                } else {
                  const prog = Number(xmlChildText(miEl, "midi-program") || 0);
                  const ch = Number(xmlChildText(miEl, "midi-channel") || pMeta.midiChannel || 0);
                  if (prog > 0 || ch === 10) {
                    const mapped = approximateMusicXmlInstrument({
                      partName: pMeta.partName,
                      midiChannel: ch,
                      midiProgram: prog
                    });
                    setStaffOrPartInst(dirStaff, mapped);
                  }
                }
              }
            }
            if (tag === "direction") {
              for (const dt of xmlChildren(child, "direction-type")) {
                const dynEl = xmlChild(dt, "dynamics");
                if (dynEl && dynEl.children.length) {
                  const mark = dynEl.children[0].localName;
                  if (DYN_TABLE[mark]) dynamicAmp = DYN_TABLE[mark];
                }
                for (const wEl of xmlChildren(dt, "words")) {
                  const words = (wEl.textContent || "").trim().toLowerCase();
                  if (!words) continue;
                  if (/\bpizz(?:icato)?\b/.test(words) && BOWED_STRING_IDS.has(baseInst)) {
                    setStaffOrPartInst(dirStaff, 210);
                  } else if (/\barco\b/.test(words) && BOWED_STRING_IDS.has(baseInst)) {
                    setStaffOrPartInst(dirStaff, baseInst);
                  }
                }
              }
            }
          } else if (tag === "note") {
            const graceEl = xmlChild(child, "grace");
            const isGrace = Boolean(graceEl);
            const isChord = Boolean(xmlChild(child, "chord"));
            const durQRaw = Number(xmlChildText(child, "duration") || 0) / curAttr.divisions;
            const startLocalQ = (!isGrace && isChord) ? lastNonChordStartQ : cursorQ;

            if (!isGrace && !isChord) {
              lastNonChordStartQ = cursorQ;
              cursorQ += durQRaw;
            }

            const staffNum = Number(xmlChildText(child, "staff") || 1);
            const voiceStr = xmlChildText(child, "voice") || "1";
            const gKey = `${staffNum}_${voiceStr}`;

            // Finalize any prior principal chord's grace resolution once a new non-chord event arrives
            if (!isChord && activeGraceTargets.has(gKey)) {
              finalizeGraceTarget(gKey);
            }

            if (xmlChild(child, "rest")) {
              if (pendingGraces.has(gKey)) {
                const restQ = mStartQ + startLocalQ;
                realizeGraceSlots(
                  pendingGraces.get(gKey),
                  quarterToSec(restQ),
                  [],
                  lastVoiceChordNotes.get(gKey) || [],
                  baseSecPerQuarter(restQ),
                  rawNotes
                );
                pendingGraces.delete(gKey);
              }
              continue;
            }

            const noteInstEl = xmlChild(child, "instrument");
            const noteInstRef = noteInstEl ? (noteInstEl.getAttribute("id") || "") : "";
            let resolvedInst = instByStaff.has(staffNum) ? instByStaff.get(staffNum) : defaultPartInst;
            let subLabel = activeSubInst ? activeSubInst.label : pMeta.partName;
            let subMidiCh = (activeSubInst ? activeSubInst.midiChannel : 0) || pMeta.midiChannel || 0;
            if (noteInstRef && pMeta.subResolved.has(noteInstRef)) {
              const sub = pMeta.subResolved.get(noteInstRef);
              resolvedInst = sub.instId;
              subLabel = sub.label;
              subMidiCh = sub.midiChannel || subMidiCh;
            }

            const transposeSemis = getStaffTranspose(curAttr, staffNum);
            const writtenFifths = getStaffKeyFifths(curAttr, staffNum);
            const customKeyAlters = getStaffCustomKey(curAttr, staffNum);

            let pitchCoord = 4.0;
            let notePercType = "";
            let writtenPitchObj = null;
            const pitchEl = xmlChild(child, "pitch");
            const unpitchedEl = xmlChild(child, "unpitched");
            const NAMED_UNPITCHED_RE =
              /(\bsnare\b|gran\s*cassa|grancassa|\bcassa\b|grosse\s*caisse|bass\s*drum|side\s*drum|kleine\s*trommel|große\s*trommel|grosse\s*trommel|\bgr\.?\s*tr\.?|\bkl\.?\s*tr\.?|cymbals?|\bcrash\b|piatti|\bpiatto\b|cinelli|becken|\bbck\.?|triangle|triangolo|triangel|\btrgl\.?|tambourine|tamburo|tamburin|sleigh|jingle|schellen|\bgong\b|tam-tam|wood\s*block|woodblock|temple\s*block|claves|castanets?|kastagnetten|cowbell|agogo|hi-hat|\bbongos?\b|\bcongas?\b|\btaiko\b|\bdrums?\b)/i;

            if (pitchEl) {
              const stepL = (xmlChildText(pitchEl, "step") || "C").toUpperCase();
              const alter = Number(xmlChildText(pitchEl, "alter") || 0);
              const oct = Number(xmlChildText(pitchEl, "octave") || 4);

              if (subMidiCh === 10 || (resolvedInst === 900 && NAMED_UNPITCHED_RE.test(subLabel))) {
                resolvedInst = 900;
                const percInfo = resolveUnpitchedPercussion(stepL, oct, subLabel, subMidiCh === 10, alter);
                pitchCoord = percInfo.pitch;
                notePercType = percInfo.percType;
              } else {
                const fracAlter = Math.abs(alter - Math.round(alter));
                if (fracAlter > 0.02) {
                  if (Math.abs(fracAlter - 0.5) < 0.04) hasQuarterToneMicrotones = true;
                  else hasNonQuarterMicrotones = true;
                }
                const rawPitch = oct + ((STEP_SEMITONES[stepL] ?? 0) + alter + transposeSemis) / 12;
                pitchCoord = foldPitchToStudioRange(rawPitch);
                if (resolvedInst === 900) {
                  resolvedInst = rawPitch < 3.65 ? 910 : rawPitch >= 5.35 ? 410 : 420;
                }
                writtenPitchObj = { stepL, alter, oct };
                measureStepAlters.set(`${staffNum}_${oct}_${stepL}`, alter);
                measureStepAlters.set(`${staffNum}_any_${stepL}`, alter);
              }
            } else if (unpitchedEl) {
              resolvedInst = 900;
              const percInfo = resolveUnpitchedPercussion(
                xmlChildText(unpitchedEl, "display-step") || "F",
                Number(xmlChildText(unpitchedEl, "display-octave") || 4),
                subLabel,
                false,
                0
              );
              pitchCoord = percInfo.pitch;
              notePercType = percInfo.percType;
            } else {
              continue;
            }

            let isStaccato = false;
            let isAccent = false;
            let isTenutoOrSlur = false;
            let tieStart = false;
            let tieStop = false;
            const slideStarts = [];
            const slideStops = [];
            const glissStarts = [];
            const glissStops = [];

            for (const tEl of xmlChildren(child, "tie")) {
              const tp = tEl.getAttribute("type");
              if (tp === "start") tieStart = true;
              if (tp === "stop") tieStop = true;
            }

            const notationsEl = xmlChild(child, "notations");
            const ornAndTrem = extractNoteOrnamentAndTremolo(notationsEl);

            if (notationsEl) {
              for (const tdEl of xmlChildren(notationsEl, "tied")) {
                const tp = tdEl.getAttribute("type");
                if (tp === "start") tieStart = true;
                if (tp === "stop") tieStop = true;
              }
              for (const sl of xmlChildren(notationsEl, "slur")) {
                if (sl.getAttribute("type") === "start") isTenutoOrSlur = true;
              }
              for (const sEl of xmlChildren(notationsEl, "slide")) {
                const tp = sEl.getAttribute("type");
                const num = sEl.getAttribute("number") || "1";
                if (tp === "start") slideStarts.push(num);
                if (tp === "stop") slideStops.push(num);
              }
              for (const gEl of xmlChildren(notationsEl, "glissando")) {
                const tp = gEl.getAttribute("type");
                const num = gEl.getAttribute("number") || "1";
                const gTxt = (gEl.textContent || "").toLowerCase();
                const isChrom = gTxt.includes("chrom");
                if (tp === "start") glissStarts.push({ num, isChrom });
                if (tp === "stop") glissStops.push({ num, isChrom });
              }
              const artEl = xmlChild(notationsEl, "articulations");
              if (artEl) {
                if (xmlChild(artEl, "staccato") || xmlChild(artEl, "staccatissimo") || xmlChild(artEl, "spiccato")) isStaccato = true;
                if (xmlChild(artEl, "accent") || xmlChild(artEl, "strong-accent")) isAccent = true;
                if (xmlChild(artEl, "tenuto")) isTenutoOrSlur = true;
              }
            }

            const a0 = Math.min(100, dynamicAmp + (isAccent ? 14 : 0));
            const a1 = isAccent ? Math.max(25, dynamicAmp - 4) : Math.max(20, Math.round(dynamicAmp * 0.92));

            const noteTypeStr = xmlChildText(child, "type").toLowerCase();
            const dotCount = xmlChildren(child, "dot").length;
            const dotFactor = dotCount === 1 ? 1.5 : dotCount >= 2 ? 1.75 : 1.0;
            const writtenTypeQ = (UNIT_TO_QUARTERS[noteTypeStr] || 0.25) * dotFactor;

            // Buffer grace notes (preserving slash / steal-time attributes & simultaneous grace chords)
            if (isGrace) {
              if (!pendingGraces.has(gKey)) pendingGraces.set(gKey, []);
              const slots = pendingGraces.get(gKey);
              const slashAttr = (graceEl.getAttribute("slash") || "").toLowerCase();
              const hasSlash = slashAttr === "yes" || slashAttr === "true";
              const stealPrev = Number(graceEl.getAttribute("steal-time-previous") || 0);
              const stealFollow = Number(graceEl.getAttribute("steal-time-following") || 0);
              const gDesc = {
                partIdx,
                staffNum,
                voiceStr,
                resolvedInst,
                pitchCoord,
                a0,
                a1,
                percType: notePercType,
                hasSlash,
                stealPrev,
                stealFollow,
                writtenTypeQ
              };
              if (isChord && slots.length > 0) {
                slots[slots.length - 1].push(gDesc);
              } else {
                slots.push([gDesc]);
              }
              continue;
            }

            // Compute diatonic/chromatic upper & lower neighbor pitches for any attached ornament
            if (ornAndTrem.ornament && writtenPitchObj) {
              const keyAlters = buildWrittenKeyStepAlters(writtenFifths, customKeyAlters);
              ornAndTrem.ornament.upperPitch = computeOrnamentNeighborPitch(
                writtenPitchObj,
                1,
                ornAndTrem.ornament.upperExplicitAlter,
                keyAlters,
                measureStepAlters,
                staffNum,
                transposeSemis,
                ornAndTrem.ornament.fixedSemi ?? null
              );
              ornAndTrem.ornament.lowerPitch = computeOrnamentNeighborPitch(
                writtenPitchObj,
                -1,
                ornAndTrem.ornament.lowerExplicitAlter,
                keyAlters,
                measureStepAlters,
                staffNum,
                transposeSemis,
                null
              );
              if (ornAndTrem.ornament.kind === "schleifer") {
                ornAndTrem.ornament.lowerThirdPitch = computeOrnamentNeighborPitch(
                  writtenPitchObj,
                  -2,
                  null,
                  keyAlters,
                  measureStepAlters,
                  staffNum,
                  transposeSemis,
                  null
                );
              }
            }

            const startQ = mStartQ + startLocalQ;
            const durQ = Math.max(0.03, durQRaw);
            const t0 = quarterToSec(startQ);
            const rawT1 = quarterToSec(startQ + durQ);
            const localSecPerQ = baseSecPerQuarter(startQ);

            for (const [k, prev] of openTies.entries()) {
              if (t0 > prev.rawT1 + 0.20) openTies.delete(k);
            }
            for (const [k, prev] of openSlides.entries()) {
              if (t0 > prev.note.rawT1 + 0.28) openSlides.delete(k);
            }
            for (const [k, prev] of openGliss.entries()) {
              if (t0 > prev.note.rawT1 + 0.28) openGliss.delete(k);
            }
            for (const [k, prev] of openWavyTrills.entries()) {
              if (t0 > prev.rawT1 + 0.35) openWavyTrills.delete(k);
            }

            // Inherit active multi-note <wavy-line> trill span if continuing across untied notes
            if (!ornAndTrem.ornament && writtenPitchObj) {
              for (const [wKey, prevTrillNote] of openWavyTrills.entries()) {
                if (wKey.startsWith(`${staffNum}_${voiceStr}_`) && Math.abs(t0 - prevTrillNote.rawT1) <= 0.12) {
                  const keyAlters = buildWrittenKeyStepAlters(writtenFifths, customKeyAlters);
                  ornAndTrem.ornament = {
                    kind: "wavy-trill",
                    startNote: "main",
                    fixedSemi: null,
                    twoNoteTurn: "none",
                    accelerate: false,
                    upperPitch: computeOrnamentNeighborPitch(
                      writtenPitchObj, 1, null, keyAlters, measureStepAlters, staffNum, transposeSemis, null
                    ),
                    lowerPitch: computeOrnamentNeighborPitch(
                      writtenPitchObj, -1, null, keyAlters, measureStepAlters, staffNum, transposeSemis, null
                    )
                  };
                  break;
                }
              }
            }
            for (const wNum of ornAndTrem.wavyStops) {
              openWavyTrills.delete(`${staffNum}_${voiceStr}_${wNum}`);
            }

            // Resolve incoming <slide type="stop"/>
            for (const num of slideStops) {
              const exactKey = `${staffNum}_${voiceStr}_${num}`;
              let entry = openSlides.get(exactKey);
              let matchedKey = exactKey;
              if (!entry) {
                for (const [k, cand] of openSlides.entries()) {
                  if (cand.num === num && Math.abs(t0 - cand.note.rawT1) <= 0.25) {
                    entry = cand;
                    matchedKey = k;
                    break;
                  }
                }
              }
              if (entry) {
                openSlides.delete(matchedKey);
                const prevSlide = entry.note;
                if (t0 > prevSlide.t0 + 0.015 && t0 <= prevSlide.rawT1 + 0.25) {
                  const semiDiff = Math.abs(Math.round((pitchCoord - prevSlide.p0) * 12));
                  if (CONTINUOUS_SLIDE_IDS.has(prevSlide.inst) && semiDiff <= 12) {
                    prevSlide.type = "ramp";
                    prevSlide.ornament = null;
                    prevSlide.t1 = round4(Math.max(prevSlide.t0 + 0.04, t0));
                    prevSlide.p1 = round5(pitchCoord);
                  } else {
                    expandDiscreteGlissando(prevSlide, pitchCoord, t0, a0, writtenFifths, transposeSemis, false, rawNotes);
                  }
                }
              }
            }

            // Resolve incoming <glissando type="stop"/>
            for (const gStop of glissStops) {
              const exactKey = `${staffNum}_${voiceStr}_${gStop.num}`;
              let entry = openGliss.get(exactKey);
              let matchedKey = exactKey;
              if (!entry) {
                for (const [k, cand] of openGliss.entries()) {
                  if (cand.num === gStop.num && Math.abs(t0 - cand.note.rawT1) <= 0.25) {
                    entry = cand;
                    matchedKey = k;
                    break;
                  }
                }
              }
              if (entry) {
                openGliss.delete(matchedKey);
                const prevGliss = entry.note;
                if (t0 > prevGliss.t0 + 0.015 && t0 <= prevGliss.rawT1 + 0.25) {
                  expandDiscreteGlissando(
                    prevGliss,
                    pitchCoord,
                    t0,
                    a0,
                    entry.writtenFifths,
                    entry.transposeSemis,
                    entry.isChrom || gStop.isChrom,
                    rawNotes
                  );
                }
              }
            }

            // Resolve incoming <tie type="stop"/>
            const pitchCents = Math.round(pitchCoord * 1200);
            const tieKey = `${staffNum}_${voiceStr}_${pitchCents}`;
            let matchedTieKey = null;
            if (tieStop) {
              if (openTies.has(tieKey)) {
                const cand = openTies.get(tieKey);
                if (t0 >= cand.t0 && Math.abs(t0 - cand.rawT1) <= 0.14) matchedTieKey = tieKey;
                else openTies.delete(tieKey);
              } else {
                for (const [k, cand] of openTies.entries()) {
                  if (cand.staffNum === staffNum && Math.round(cand.p0 * 1200) === pitchCents && Math.abs(t0 - cand.rawT1) <= 0.03) {
                    matchedTieKey = k;
                    break;
                  }
                }
              }
            }

            if (matchedTieKey) {
              const prevNote = openTies.get(matchedTieKey);
              prevNote.rawT1 = Math.max(prevNote.rawT1, rawT1);
              prevNote.t1 = round4(tieStart ? rawT1 : Math.max(prevNote.t0 + 0.04, rawT1 - 0.012));
              if (!prevNote.tremolo && ornAndTrem.tremolo) prevNote.tremolo = ornAndTrem.tremolo;
              if (!tieStart) openTies.delete(matchedTieKey);
              for (const num of slideStarts) {
                openSlides.set(`${staffNum}_${voiceStr}_${num}`, { num, note: prevNote });
              }
              for (const gs of glissStarts) {
                openGliss.set(`${staffNum}_${voiceStr}_${gs.num}`, {
                  num: gs.num,
                  isChrom: gs.isChrom,
                  writtenFifths,
                  transposeSemis,
                  note: prevNote
                });
              }
              continue;
            }

            const spanSec = Math.max(0.04, rawT1 - t0);
            const hasSustainedOrn = Boolean(ornAndTrem.ornament || ornAndTrem.tremolo);
            const gateRatio = (tieStart || slideStarts.length || glissStarts.length)
              ? 1.0
              : (isStaccato && !hasSustainedOrn) ? 0.48 : (isTenutoOrSlur || hasSustainedOrn) ? 0.99 : 0.94;
            const gatedT1 = t0 + Math.max(0.04, spanSec * gateRatio);

            const noteEntry = {
              partIdx,
              staffNum,
              voiceStr,
              type: ((isStaccato && !hasSustainedOrn && resolvedInst !== 100) || resolvedInst === 210) ? "point" : "step",
              inst: resolvedInst,
              t0: round4(t0),
              t1: round4(gatedT1),
              rawT1,
              p0: round5(pitchCoord),
              p1: round5(pitchCoord),
              a0,
              a1,
              legato: isTenutoOrSlur || hasSustainedOrn,
              percType: notePercType || undefined,
              isDotted: dotCount > 0,
              secPerQ: localSecPerQ,
              ornament: ornAndTrem.ornament,
              tremolo: ornAndTrem.tremolo,
              arpeggio: ornAndTrem.arpeggio
            };
            rawNotes.push(noteEntry);

            // Attach pending grace notes to this principal note / chord
            if (!isChord && pendingGraces.has(gKey)) {
              activeGraceTargets.set(gKey, {
                slots: pendingGraces.get(gKey),
                anchorSec: t0,
                principals: [noteEntry],
                prevVoiceNotes: (lastVoiceChordNotes.get(gKey) || []).slice(),
                secPerQ: localSecPerQ
              });
              pendingGraces.delete(gKey);
            } else if (isChord && activeGraceTargets.has(gKey)) {
              activeGraceTargets.get(gKey).principals.push(noteEntry);
            }

            if (!isChord) lastVoiceChordNotes.set(gKey, [noteEntry]);
            else {
              const arr = lastVoiceChordNotes.get(gKey) || [];
              arr.push(noteEntry);
              lastVoiceChordNotes.set(gKey, arr);
            }

            if (tieStart) openTies.set(tieKey, noteEntry);
            for (const wNum of ornAndTrem.wavyStarts) {
              if (!ornAndTrem.wavyStops.includes(wNum)) {
                openWavyTrills.set(`${staffNum}_${voiceStr}_${wNum}`, noteEntry);
              }
            }
            for (const num of slideStarts) {
              openSlides.set(`${staffNum}_${voiceStr}_${num}`, { num, note: noteEntry });
            }
            for (const gs of glissStarts) {
              openGliss.set(`${staffNum}_${voiceStr}_${gs.num}`, {
                num: gs.num,
                isChrom: gs.isChrom,
                writtenFifths,
                transposeSemis,
                note: noteEntry
              });
            }
          }
        }

        for (const gk of Array.from(activeGraceTargets.keys())) finalizeGraceTarget(gk);

        // Flush any trailing after-beat grace notes at the end of the measure
        if (pendingGraces.size > 0) {
          const endQ = mStartQ + cursorQ;
          const endSec = quarterToSec(endQ);
          const endSpq = baseSecPerQuarter(endQ);
          for (const [gKey, slots] of pendingGraces.entries()) {
            realizeGraceSlots(slots, endSec, [], lastVoiceChordNotes.get(gKey) || [], endSpq, rawNotes);
          }
          pendingGraces.clear();
        }

        if (jumpedBack) {
          openTies.clear();
          openSlides.clear();
          openGliss.clear();
          openWavyTrills.clear();
        }
      }
    });

    if (!rawNotes.length) throw new Error("No playable notes found in MusicXML file");

    // Post-Pass Ornament, Tremolo & Arpeggio Realization (after full tie & timeline resolution!)
    rawNotes = realizeTwoNoteTremolos(rawNotes);
    realizeArpeggios(rawNotes);
    rawNotes = realizeSingleNoteOrnamentsAndTremolos(rawNotes);

    const numParts = partMeasuresList.length;
    if (numParts === 1) {
      const staves = Array.from(new Set(rawNotes.map(n => n.staffNum))).sort((a, b) => a - b);
      const voicesByStaff = new Map();
      for (const n of rawNotes) {
        if (!voicesByStaff.has(n.staffNum)) voicesByStaff.set(n.staffNum, []);
        const arr = voicesByStaff.get(n.staffNum);
        if (!arr.includes(n.voiceStr)) arr.push(n.voiceStr);
      }
      for (const n of rawNotes) {
        if (staves.length >= 2) {
          const isUpper = n.staffNum === staves[0];
          const vRank = voicesByStaff.get(n.staffNum).indexOf(n.voiceStr);
          n.voice = isUpper ? (vRank === 0 ? 0 : 2) : (vRank === 0 ? 1 : 3);
        } else {
          n.voice = voicesByStaff.get(n.staffNum).indexOf(n.voiceStr) % 4;
        }
      }
    } else if (numParts === 2) {
      const p1Staves = Array.from(new Set(rawNotes.filter(n => n.partIdx === 1).map(n => n.staffNum))).sort((a, b) => a - b);
      for (const n of rawNotes) {
        if (n.partIdx === 0) n.voice = 0;
        else if (p1Staves.length >= 2 && n.staffNum !== p1Staves[0]) n.voice = 2;
        else n.voice = 1;
      }
    } else if (numParts <= 4) {
      for (const n of rawNotes) n.voice = Math.min(3, n.partIdx);
    } else {
      const partStats = partMeasuresList.map((_, idx) => {
        const pNotes = rawNotes.filter(n => n.partIdx === idx);
        const isPerc = pNotes.length > 0 && pNotes.every(n => n.inst === 900);
        const avgP = pNotes.length ? pNotes.reduce((s, n) => s + n.p0, 0) / pNotes.length : 4.0;
        return { idx, isPerc, avgP };
      });
      const hasPercPart = partStats.some(s => s.isPerc);
      const pitched = partStats.filter(s => !s.isPerc).sort((a, b) => b.avgP - a.avgP);
      const partToVoice = new Map();
      for (const s of partStats) if (s.isPerc) partToVoice.set(s.idx, 3);
      const lanes = hasPercPart ? 3 : 4;
      pitched.forEach((s, rank) => {
        partToVoice.set(s.idx, Math.min(lanes - 1, Math.floor((rank / Math.max(1, pitched.length)) * lanes)));
      });
      for (const n of rawNotes) n.voice = partToVoice.get(n.partIdx) ?? (n.partIdx % 4);
    }

    rawNotes.sort((a, b) => a.t0 - b.t0 || b.p0 - a.p0);

    let maxEndSec = 4.0;
    const vectors = rawNotes.map((n, idx) => {
      if (n.t1 > maxEndSec) maxEndSec = n.t1;
      return {
        id: idx + 1,
        type: n.type,
        voice: n.voice,
        inst: n.inst,
        t0: n.t0,
        t1: n.t1,
        p0: n.p0,
        p1: n.p1,
        a0: n.a0,
        a1: n.a1,
        legato: n.legato,
        percType: n.percType,
        modRate: 5.2,
        modDepth: 0,
        modDelay: 0.20
      };
    });

    const fallbackInst = vectors[0] ? vectors[0].inst : 100;
    const voices = [0, 1, 2, 3].map(vIdx => {
      const counts = new Map();
      for (const vec of vectors) {
        if (vec.voice === vIdx) counts.set(vec.inst, (counts.get(vec.inst) || 0) + 1);
      }
      let bestInst = fallbackInst;
      let bestCnt = -1;
      for (const [instId, cnt] of counts.entries()) {
        if (cnt > bestCnt) {
          bestCnt = cnt;
          bestInst = instId;
        }
      }
      return { defaultInst: bestInst, lambda: 1.0, muted: false, solo: false };
    });

    const detectedGrid = hasNonQuarterMicrotones ? "free" : hasQuarterToneMicrotones ? "24-EDO" : "12-EDO";
    const usedInstNames = Array.from(new Set(vectors.map(v => v.inst)))
      .map(id => ST.INSTRUMENTS.find(i => i.id === id)?.short || String(id));

    return {
      title: scoreTitle,
      scoreDuration: Math.ceil((maxEndSec + 1.0) * 2) / 2,
      pitchGrid: detectedGrid,
      voices,
      vectors,
      mappingSummary: usedInstNames.join(", ")
    };
  }

  function applyImportedMusicXml(xmlText, filename) {
    const state = ST.state;
    const parsed = parseMusicXmlToScore(xmlText, filename);
    ST.stopPlayback(true);

    state.scoreDuration = parsed.scoreDuration;
    state.pitchGrid = parsed.pitchGrid;
    const pitchGridEl = document.getElementById("selectPitchGrid");
    if (pitchGridEl) pitchGridEl.value = state.pitchGrid;

    state.rootSemi = 0;
    const rootEl = document.getElementById("selectRootPitch");
    if (rootEl) rootEl.value = "0";

    state.mutation = { skew: 0, detune: 0, formant: 0, ombakHz: 0 };
    const resetSliders = [
      ["sliderMutOmbak", "mutOmbakVal", "0.0 Hz"],
      ["sliderMutSkew", "mutSkewVal", "0%"],
      ["sliderMutDetune", "mutDetuneVal", "0%"],
      ["sliderMutFormant", "mutFormantVal", "0%"]
    ];
    for (const [sId, vId, txt] of resetSliders) {
      const sEl = document.getElementById(sId);
      const vEl = document.getElementById(vId);
      if (sEl) sEl.value = "0";
      if (vEl) vEl.textContent = txt;
    }

    state.voices = parsed.voices;
    state.tempoPoints = [{ t: 0, mult: 1.0 }, { t: state.scoreDuration, mult: 1.0 }];
    state.vectors = parsed.vectors;
    state.nextId = state.vectors.length + 1;
    state.selectedId = state.vectors[0] ? state.vectors[0].id : null;
    state.shaperMode = null;

    state.activeInst = state.voices[state.activeVoice].defaultInst;
    const actInstEl = document.getElementById("selectActiveInst");
    if (actInstEl) actInstEl.value = String(state.activeInst);
    if (state.vectors.some(v => v.inst !== 900 || Number(v.p0 ?? 4.0) < 3.55)) {
      ST.liveAudio.init();
    }

    ST.setImportedScoreBadge(
      `🎼 ${parsed.title}`,
      `${parsed.title} • ${parsed.vectors.length} notes • Instruments: ${parsed.mappingSummary}`
    );
    ST.renderVoiceCards();
    ST.renderXenMatrixUI();
    ST.fitScoreToView();
    ST.syncInspectorFromSelection();
    ST.updateToolHint();
    ST.showToast(`MusicXML: "${parsed.title}" (${parsed.vectors.length} notes → ${parsed.mappingSummary})`);
  }

  async function handleImportedFile(file) {
    try {
      const nameLow = (file.name || "").toLowerCase();
      const arrayBuf = await file.arrayBuffer();
      const bytes = new Uint8Array(arrayBuf);
      const isZipMxl = nameLow.endsWith(".mxl") ||
        (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4B && bytes[2] === 0x03 && bytes[3] === 0x04);

      if (isZipMxl) {
        const xmlText = await extractXmlFromMxlBuffer(arrayBuf);
        applyImportedMusicXml(xmlText, file.name);
        return;
      }

      const text = decodeXmlBytes(bytes).trim();
      if (text.startsWith("{") || text.startsWith("[")) {
        applyImportedJsonData(JSON.parse(text));
        return;
      }
      if (text.startsWith("<") || nameLow.endsWith(".musicxml") || nameLow.endsWith(".xml")) {
        applyImportedMusicXml(text, file.name);
        return;
      }
      ST.showToast("Unrecognized file — choose .json, .musicxml, .xml, or .mxl");
    } catch (err) {
      console.error(err);
      ST.showToast(err?.message || "Failed to import score file");
    }
  }

  // ==========================================================================
  // 3. CHUNKED OVERLAP-ADD 44.1 KHZ 16-BIT STEREO .WAV RENDERER
  // ==========================================================================
  const wavRenderJob = {
    active: false,
    cancelRequested: false
  };

  async function renderWavDownload() {
    const state = ST.state;
    const lbl = document.getElementById("wavBtnLabel");

    if (wavRenderJob.active) {
      wavRenderJob.cancelRequested = true;
      if (lbl) lbl.textContent = "⏳ Stopping...";
      return;
    }

    wavRenderJob.active = true;
    wavRenderJob.cancelRequested = false;
    if (lbl) lbl.textContent = "⏳ 0% (✕)";

    try {
      if (typeof ST.ensureScoreSamplesLoaded === "function") {
        await ST.ensureScoreSamplesLoaded(state.vectors, 6500);
      } else if (state.vectors.some(v => ST.normalizeInstId(v.inst) === 100)) {
        ST.liveAudio.init();
        await ST.salamanderPiano.ensureLoaded(2800);
      }

      const tMap = ST.buildTempoTimeMap(state.scoreDuration);
      const totalAudioSec = Math.min(1800, Math.max(2.0, tMap.totalRealSec + 2.4));
      const sr = 44100;
      const CHUNK_SEC = 5.0;
      const REVERB_TAIL_SEC = 2.35;

      // Preserve fast 18ms+ ornament, mordent, trill & 32nd-note tremolo durations cleanly
      const events = [];
      for (const vec of state.vectors) {
        const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
        if (!ST.isVoiceAudible(vIdx)) continue;
        const lam = Math.max(0.1, Number(state.voices[vIdx].lambda ?? 1));
        const durS = (vec.isPoint || vec.type === "point" || vec.type === "delta")
          ? Math.max(0.14, Number(vec.noteDur ?? 0.28))
          : Math.max(0.018, Number(vec.t1 ?? vec.t0 + 0.25) - Number(vec.t0 ?? 0));
        const condT0 = Number(vec.t0 ?? 0) / lam;
        const condT1 = (Number(vec.t0 ?? 0) + durS) / lam;
        if (condT0 >= state.scoreDuration) continue;

        const r0 = tMap.scoreToReal(condT0) + 0.04;
        if (r0 >= totalAudioSec) continue;
        const r1 = tMap.scoreToReal(Math.min(state.scoreDuration + 2, condT1)) + 0.04;
        events.push({
          vec,
          vIdx,
          r0,
          realDur: Math.max(0.018, r1 - r0)
        });
      }
      events.sort((a, b) => a.r0 - b.r0);
      if (typeof ST.annotateEnsembleDensity === "function") {
        ST.annotateEnsembleDensity(events, totalAudioSec);
      }

      const totalFrames = Math.ceil(totalAudioSec * sr);
      const chunkNomFrames = Math.round(CHUNK_SEC * sr);
      const headroomGain = typeof ST.computeScoreHeadroomGain === "function"
        ? ST.computeScoreHeadroomGain(events, totalAudioSec)
        : 0.55;

      const floatBlocks = [];
      let globalMaxPeak = 0.0;

      let carryL = new Float32Array(0);
      let carryR = new Float32Array(0);
      let framesEmitted = 0;
      let evCursor = 0;

      while (framesEmitted < totalFrames) {
        if (wavRenderJob.cancelRequested) {
          ST.showToast("WAV render cancelled");
          return;
        }

        const emitFrames = Math.min(chunkNomFrames, totalFrames - framesEmitted);
        const chunkStartSec = framesEmitted / sr;
        const chunkEndSec = (framesEmitted + emitFrames) / sr;

        const bucket = [];
        let maxLocalEndSec = emitFrames / sr;
        while (evCursor < events.length && events[evCursor].r0 < chunkEndSec) {
          const ev = events[evCursor++];
          const localStart = Math.max(0.001, ev.r0 - chunkStartSec);
          const estDryEnd = localStart + Math.max(1.45, ev.realDur + 0.35);
          if (estDryEnd > maxLocalEndSec) maxLocalEndSec = estDryEnd;
          bucket.push({ ev, localStart });
        }

        if (bucket.length > 0) {
          const renderFrames = Math.ceil((maxLocalEndSec + REVERB_TAIL_SEC) * sr);
          const offline = new OfflineAudioContext(2, renderFrames, sr);
          const bus = ST.createMasterBus(offline, offline.destination, 1.0, state.hallReverb, true);
          bus.input.gain.value = headroomGain;

          for (let i = 0; i < bucket.length; i++) {
            const { ev, localStart } = bucket[i];
            try {
              ST.synthesizeVectorEvent(offline, bus.input, ev.vec, localStart, ev.realDur, {
                pan: ST.VOICE_META[ev.vIdx].pan,
                mutation: state.mutation,
                gridMode: state.pitchGrid,
                densityGain: ev.densityGain ?? 1.0
              });
            } catch (noteErr) {
              console.warn("Skipped note during WAV chunk render:", noteErr);
            }
          }

          const ab = await offline.startRendering();
          const neededLen = Math.max(carryL.length, ab.length, emitFrames);
          if (carryL.length < neededLen) {
            const nextL = new Float32Array(neededLen);
            const nextR = new Float32Array(neededLen);
            nextL.set(carryL);
            nextR.set(carryR);
            carryL = nextL;
            carryR = nextR;
          }

          const abL = ab.getChannelData(0);
          const abR = ab.getChannelData(1);
          for (let i = 0; i < ab.length; i++) {
            carryL[i] += abL[i];
            carryR[i] += abR[i];
          }
        } else if (carryL.length < emitFrames) {
          const nextL = new Float32Array(emitFrames);
          const nextR = new Float32Array(emitFrames);
          nextL.set(carryL);
          nextR.set(carryR);
          carryL = nextL;
          carryR = nextR;
        }

        const sliceL = carryL.slice(0, emitFrames);
        const sliceR = carryR.slice(0, emitFrames);
        for (let i = 0; i < emitFrames; i++) {
          const aL = sliceL[i] < 0 ? -sliceL[i] : sliceL[i];
          const aR = sliceR[i] < 0 ? -sliceR[i] : sliceR[i];
          if (aL > globalMaxPeak) globalMaxPeak = aL;
          if (aR > globalMaxPeak) globalMaxPeak = aR;
        }
        floatBlocks.push({ sliceL, sliceR, emitFrames });
        framesEmitted += emitFrames;

        if (carryL.length > emitFrames) {
          carryL = carryL.slice(emitFrames);
          carryR = carryR.slice(emitFrames);
        } else {
          carryL = new Float32Array(0);
          carryR = new Float32Array(0);
        }

        const pct = Math.min(98, Math.round((framesEmitted / totalFrames) * 96));
        if (lbl) lbl.textContent = `⏳ ${pct}% (✕)`;
        await new Promise(resolve => setTimeout(resolve, 0));
      }

      if (wavRenderJob.cancelRequested) {
        ST.showToast("WAV render cancelled");
        return;
      }

      const desiredPeak = Math.min(0.96, 0.94 * Math.max(0.25, state.masterVol / 0.82));
      let finalLinearGain = 1.0;
      if (globalMaxPeak > 1e-5) {
        if (globalMaxPeak > desiredPeak) {
          finalLinearGain = desiredPeak / globalMaxPeak;
        } else {
          finalLinearGain = Math.min(3.50, desiredPeak / globalMaxPeak);
        }
      }

      const pcmByteChunks = [];
      for (let b = 0; b < floatBlocks.length; b++) {
        const { sliceL, sliceR, emitFrames } = floatBlocks[b];
        const pcmBlock = new Uint8Array(emitFrames * 4);
        const pcmView = new DataView(pcmBlock.buffer);
        let byteOff = 0;
        for (let i = 0; i < emitFrames; i++) {
          const sL = Math.max(-0.98, Math.min(0.98, sliceL[i] * finalLinearGain));
          const sR = Math.max(-0.98, Math.min(0.98, sliceR[i] * finalLinearGain));
          pcmView.setInt16(byteOff, sL < 0 ? sL * 0x8000 : sL * 0x7FFF, true);
          pcmView.setInt16(byteOff + 2, sR < 0 ? sR * 0x8000 : sR * 0x7FFF, true);
          byteOff += 4;
        }
        pcmByteChunks.push(pcmBlock);
        floatBlocks[b] = null;
      }

      const dataBytes = framesEmitted * 4;
      const headerBuf = new ArrayBuffer(44);
      const view = new DataView(headerBuf);
      const writeAscii = (offset, str) => {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      };

      writeAscii(0, "RIFF");
      view.setUint32(4, 36 + dataBytes, true);
      writeAscii(8, "WAVEfmt ");
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true);
      view.setUint16(22, 2, true);
      view.setUint32(24, sr, true);
      view.setUint32(28, sr * 4, true);
      view.setUint16(32, 4, true);
      view.setUint16(34, 16, true);
      writeAscii(36, "data");
      view.setUint32(40, dataBytes, true);

      const url = URL.createObjectURL(new Blob([headerBuf, ...pcmByteChunks], { type: "audio/wav" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "spectral_tones_render.wav";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      ST.showToast("Rendered 44.1 kHz Stereo .WAV!");
    } catch (err) {
      console.error(err);
      ST.showToast("WAV Render Error");
    } finally {
      wavRenderJob.active = false;
      wavRenderJob.cancelRequested = false;
      if (lbl) lbl.textContent = "⬇ .WAV";
    }
  }

  // ==========================================================================
  // 3B. MUSICXML (.musicxml) SCORE EXPORTER (WITH 24-EDO QUARTER-TONE SUPPORT)
  // ==========================================================================
  function pitchToMusicXmlData(p) {
    const total24 = Math.round(Number(p) * 24);
    const oct = Math.floor(total24 / 24);
    const qStep = ((total24 % 24) + 24) % 24;
    const TABLE_24 = [
      ["C", 0,    ""],
      ["C", 0.5,  "quarter-sharp"],
      ["C", 1,    "sharp"],
      ["D", -0.5, "quarter-flat"],
      ["D", 0,    ""],
      ["D", 0.5,  "quarter-sharp"],
      ["E", -1,   "flat"],
      ["E", -0.5, "quarter-flat"],
      ["E", 0,    ""],
      ["E", 0.5,  "quarter-sharp"],
      ["F", 0,    ""],
      ["F", 0.5,  "quarter-sharp"],
      ["F", 1,    "sharp"],
      ["G", -0.5, "quarter-flat"],
      ["G", 0,    ""],
      ["G", 0.5,  "quarter-sharp"],
      ["A", -1,   "flat"],
      ["A", -0.5, "quarter-flat"],
      ["A", 0,    ""],
      ["A", 0.5,  "quarter-sharp"],
      ["B", -1,   "flat"],
      ["B", -0.5, "quarter-flat"],
      ["B", 0,    ""],
      ["B", 0.5,  "quarter-sharp"]
    ];
    const [step, alter, acc] = TABLE_24[qStep];
    return { step, octave: oct, alter, accidental: acc };
  }

  function ticksToNoteType(ticks) {
    if (ticks >= 72) return "whole";
    if (ticks >= 36) return "half";
    if (ticks >= 18) return "quarter";
    if (ticks >= 9) return "eighth";
    if (ticks >= 5) return "16th";
    return "32nd";
  }

  function exportScoreMusicXml() {
    const state = ST.state;
    if (!state.vectors.length) {
      ST.showToast("Score is empty — compose or import notes first");
      return;
    }

    const DIVS = 24;
    const SEC_PER_Q = 0.5;
    const MEAS_TICKS = DIVS * 4;

    const voiceBuckets = [[], [], [], []];
    let maxTick = MEAS_TICKS;

    for (const vec of state.vectors) {
      const vIdx = Math.max(0, Math.min(3, Number(vec.voice ?? 0)));
      if (vec.type === "melodyShape" && !vec.isPoint) {
        const steps = ST.quantizeMelodyShape(vec, state.pitchGrid);
        for (const st of steps) {
          const tk0 = Math.max(0, Math.round((st.t0 / SEC_PER_Q) * DIVS));
          const durTk = Math.max(2, Math.round(((st.t1 - st.t0) / SEC_PER_Q) * DIVS));
          voiceBuckets[vIdx].push({ tk0, tk1: tk0 + durTk, p: st.p });
          if (tk0 + durTk > maxTick) maxTick = tk0 + durTk;
        }
      } else {
        const t0 = Number(vec.t0 ?? 0);
        const durSec = (vec.isPoint || vec.type === "point" || vec.type === "delta")
          ? Math.max(0.15, Number(vec.noteDur ?? 0.30))
          : Math.max(0.04, Number(vec.t1 ?? t0 + 0.30) - t0);
        const tk0 = Math.max(0, Math.round((t0 / SEC_PER_Q) * DIVS));
        const durTk = Math.max(2, Math.round((durSec / SEC_PER_Q) * DIVS));
        voiceBuckets[vIdx].push({ tk0, tk1: tk0 + durTk, p: Number(vec.p0 ?? 4.0) });
        if (tk0 + durTk > maxTick) maxTick = tk0 + durTk;
      }
    }

    const totalMeasures = Math.max(1, Math.ceil(maxTick / MEAS_TICKS));
    const activeVoices = [0, 1, 2, 3].filter(v => voiceBuckets[v].length > 0);
    if (!activeVoices.length) activeVoices.push(0);

    const escXml = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const badgeEl = document.getElementById("importedScoreBadge");
    const rawTitle = badgeEl && badgeEl.textContent ? badgeEl.textContent.replace(/^🎼\s*/, "").trim() : "Spectral Tones Composition";

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`;
    xml += `<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">\n`;
    xml += `<score-partwise version="3.1">\n`;
    xml += `  <work><work-title>${escXml(rawTitle)}</work-title></work>\n`;
    xml += `  <part-list>\n`;

    for (const vIdx of activeVoices) {
      const instId = state.voices[vIdx].defaultInst;
      const instMeta = ST.INSTRUMENTS.find(i => i.id === instId);
      const partName = instMeta ? instMeta.short : `Voice ${vIdx + 1}`;
      xml += `    <score-part id="P${vIdx + 1}">\n`;
      xml += `      <part-name>${escXml(partName)}</part-name>\n`;
      xml += `    </score-part>\n`;
    }
    xml += `  </part-list>\n`;

    for (let pRank = 0; pRank < activeVoices.length; pRank++) {
      const vIdx = activeVoices[pRank];
      const notes = voiceBuckets[vIdx].sort((a, b) => a.tk0 - b.tk0 || a.p - b.p);
      xml += `  <part id="P${vIdx + 1}">\n`;

      for (let m = 0; m < totalMeasures; m++) {
        const mStart = m * MEAS_TICKS;
        const mEnd = mStart + MEAS_TICKS;
        xml += `    <measure number="${m + 1}">\n`;
        if (m === 0) {
          xml += `      <attributes>\n`;
          xml += `        <divisions>${DIVS}</divisions>\n`;
          xml += `        <key><fifths>0</fifths></key>\n`;
          xml += `        <time><beats>4</beats><beat-type>4</beat-type></time>\n`;
          xml += `      </attributes>\n`;
          if (pRank === 0) {
            xml += `      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>120</per-minute></metronome></direction-type><sound tempo="120"/></direction>\n`;
          }
        }

        const mNotes = [];
        for (const n of notes) {
          if (n.tk1 <= mStart || n.tk0 >= mEnd) continue;
          const c0 = Math.max(mStart, n.tk0) - mStart;
          const c1 = Math.min(mEnd, n.tk1) - mStart;
          if (c1 > c0) mNotes.push({ c0, dur: c1 - c0, p: n.p });
        }

        const lanes = [];
        for (const mn of mNotes) {
          let placed = false;
          for (const lane of lanes) {
            const last = lane[lane.length - 1];
            if (last.c0 === mn.c0 && last.dur === mn.dur) {
              lane.push({ ...mn, isChord: true });
              placed = true;
              break;
            }
            if (last.c0 + last.dur <= mn.c0) {
              lane.push({ ...mn, isChord: false });
              placed = true;
              break;
            }
          }
          if (!placed) lanes.push([{ ...mn, isChord: false }]);
        }

        if (!lanes.length) {
          xml += `      <note><rest/><duration>${MEAS_TICKS}</duration><voice>1</voice><type>whole</type></note>\n`;
        } else {
          lanes.slice(0, 4).forEach((lane, lIdx) => {
            if (lIdx > 0) {
              xml += `      <backup><duration>${MEAS_TICKS}</duration></backup>\n`;
            }
            let cur = 0;
            const xmlVoice = lIdx + 1;
            for (const ev of lane) {
              if (!ev.isChord && ev.c0 > cur) {
                const gap = ev.c0 - cur;
                xml += `      <note><rest/><duration>${gap}</duration><voice>${xmlVoice}</voice><type>${ticksToNoteType(gap)}</type></note>\n`;
                cur = ev.c0;
              }
              const pd = pitchToMusicXmlData(ev.p);
              xml += `      <note>\n`;
              if (ev.isChord) xml += `        <chord/>\n`;
              xml += `        <pitch><step>${pd.step}</step>${pd.alter !== 0 ? `<alter>${pd.alter}</alter>` : ""}<octave>${pd.octave}</octave></pitch>\n`;
              xml += `        <duration>${ev.dur}</duration>\n`;
              xml += `        <voice>${xmlVoice}</voice>\n`;
              xml += `        <type>${ticksToNoteType(ev.dur)}</type>\n`;
              if (pd.accidental) xml += `        <accidental>${pd.accidental}</accidental>\n`;
              xml += `      </note>\n`;
              if (!ev.isChord) cur = ev.c0 + ev.dur;
            }
            if (cur < MEAS_TICKS) {
              const rem = MEAS_TICKS - cur;
              xml += `      <note><rest/><duration>${rem}</duration><voice>${xmlVoice}</voice><type>${ticksToNoteType(rem)}</type></note>\n`;
            }
          });
        }

        xml += `    </measure>\n`;
      }
      xml += `  </part>\n`;
    }
    xml += `</score-partwise>\n`;

    const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spectral_tones_score.musicxml";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3500);
    ST.showToast("Exported spectral_tones_score.musicxml!");
  }

  // ==========================================================================
  // 4. EXPORT PUBLIC I/O FORMATS API ON `window.ST`
  // ==========================================================================
  Object.assign(ST, {
    exportScoreJson,
    exportScoreMusicXml,
    applyImportedJsonData,
    decodeXmlBytes,
    extractXmlFromMxlBuffer,
    approximateMusicXmlInstrument,
    parseMusicXmlToScore,
    applyImportedMusicXml,
    handleImportedFile,
    renderWavDownload
  });

  ST.loadedModules["io-formats.js"] = true;
})();
