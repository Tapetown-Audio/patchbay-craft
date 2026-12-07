/**
 * @tapetown-audio/patchbay-craft: Built-in universal pro-studio presets.
 * Clean, neutral studio routing templates with zero proprietary gear leaks.
 * Zero external dependencies. MIT License.
 */

import { SCHEMA_VERSION, normalizePatchbayDoc } from "./schema.js";

function col(index, topLabel, bottomLabel, category, normaling = "half-normal", db25Group = "") {
  return { index, topLabel, bottomLabel, category, normaling, db25Group };
}

const PRESET_DEFINITIONS = [
  {
    id: "hybrid-mix-48",
    name: "Hybrid Mix & Mastering 48-Pt TRS",
    summary: "DAW outputs normalled to Bus Comp, Master EQ, 2-Track Tape, Print ADC, plus stereo hardware inserts and FX.",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      studio: "Studio A",
      rackName: "Hybrid Mix & Mastering Rack",
      revision: "Rev 1",
      updatedAt: "2026-12-07",
      notes: "2-bus chain normalled 1-8 (DAW -> Bus Comp -> Master EQ -> 2-Track Tape -> Print ADC). Channels 9-24 serve stereo hardware inserts and parallel FX.",
      bays: [
        {
          id: "bay-1",
          name: "Bay 1: Mix Bus, Tape & Hardware Inserts",
          template: "trs-48",
          pitchMm: 17.5,
          stripHeightMm: 16.0,
          outerMarginMm: 6.0,
          centerGapMm: 0,
          columns: [
            col(1, "DAW MIX L", "BUS COMP L IN", "dynamics", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(2, "DAW MIX R", "BUS COMP R IN", "dynamics", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(3, "BUS COMP L OUT", "MASTER EQ L IN", "eq", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(4, "BUS COMP R OUT", "MASTER EQ R IN", "eq", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(5, "MASTER EQ L OUT", "2-TRK TAPE L IN", "tape", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(6, "MASTER EQ R OUT", "2-TRK TAPE R IN", "tape", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(7, "2-TRK TAPE L OUT", "PRINT ADC L IN", "converter", "half-normal", "LOOM A (MIX BUS 1-8)"),
            col(8, "2-TRK TAPE R OUT", "PRINT ADC R IN", "converter", "half-normal", "LOOM A (MIX BUS 1-8)"),

            col(9, "DAW OUT 3", "DRUM COMP L IN", "dynamics", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(10, "DAW OUT 4", "DRUM COMP R IN", "dynamics", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(11, "DRUM COMP L OUT", "ADC IN 3", "converter", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(12, "DRUM COMP R OUT", "ADC IN 4", "converter", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(13, "DAW OUT 5", "VOX COMP IN", "dynamics", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(14, "VOX COMP OUT", "VOX EQ IN", "eq", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(15, "VOX EQ OUT", "ADC IN 5", "converter", "half-normal", "LOOM B (INSERTS 1-8)"),
            col(16, "DAW OUT 6", "BASS COMP IN", "dynamics", "half-normal", "LOOM B (INSERTS 1-8)"),

            col(17, "BASS COMP OUT", "ADC IN 6", "converter", "half-normal", "LOOM C (FX & AUX 1-8)"),
            col(18, "DAW OUT 7", "PLATE SEND L", "fx", "half-normal", "LOOM C (FX & AUX 1-8)"),
            col(19, "DAW OUT 8", "PLATE SEND R", "fx", "half-normal", "LOOM C (FX & AUX 1-8)"),
            col(20, "PLATE RET L", "ADC IN 7", "fx", "half-normal", "LOOM C (FX & AUX 1-8)"),
            col(21, "PLATE RET R", "ADC IN 8", "fx", "half-normal", "LOOM C (FX & AUX 1-8)"),
            col(22, "TAPE DELAY OUT", "TAPE DELAY IN", "fx", "thru", "LOOM C (FX & AUX 1-8)"),
            col(23, "SPRING REV OUT", "SPRING REV IN", "fx", "thru", "LOOM C (FX & AUX 1-8)"),
            col(24, "MULT A (SPLIT)", "MULT A (SPLIT)", "spare", "parallel", "LOOM C (FX & AUX 1-8)"),
          ],
        },
      ],
    },
  },
  {
    id: "live-tracking-48",
    name: "Live Room Tracking 48-Pt TRS",
    summary: "24 Live Room mic tie lines half-normalled to preamps (Bay 1), plus preamp direct outs to ADC converters and headphone cues (Bay 2).",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      studio: "Studio A",
      rackName: "Live Room Tracking Rack",
      revision: "Rev 1",
      updatedAt: "2026-12-07",
      notes: "Bay 1 connects 24 wall-panel tie lines to mic preamps (half-normal for clean splits). Bay 2 normals preamp outputs to ADC inputs 1-16 plus headphone cue sends.",
      bays: [
        {
          id: "bay-1",
          name: "Bay 1: Live Tie Lines -> Preamps (1-24)",
          template: "trs-48",
          pitchMm: 17.5,
          stripHeightMm: 16.0,
          outerMarginMm: 6.0,
          centerGapMm: 0,
          columns: Array.from({ length: 24 }, (_, idx) => {
            const ch = idx + 1;
            const n = String(ch).padStart(2, "0");
            const loom =
              ch <= 8
                ? "LOOM A (TIES 01-08)"
                : ch <= 16
                  ? "LOOM B (TIES 09-16)"
                  : "LOOM C (TIES 17-24)";
            return col(ch, `LIVE TIE ${n}`, `PREAMP ${n} IN`, "mic-tie", "half-normal", loom);
          }),
        },
        {
          id: "bay-2",
          name: "Bay 2: Preamp Outs -> ADC & Cue Sends",
          template: "trs-48",
          pitchMm: 17.5,
          stripHeightMm: 16.0,
          outerMarginMm: 6.0,
          centerGapMm: 0,
          columns: [
            ...Array.from({ length: 16 }, (_, idx) => {
              const ch = idx + 1;
              const n = String(ch).padStart(2, "0");
              const loom = ch <= 8 ? "LOOM D (ADC 01-08)" : "LOOM E (ADC 09-16)";
              return col(ch, `PREAMP ${n} OUT`, `ADC IN ${n}`, "converter", "half-normal", loom);
            }),
            col(17, "CUE MIX 1 L", "HP AMP 1 L IN", "aux", "half-normal", "LOOM F (CUES & MON)"),
            col(18, "CUE MIX 1 R", "HP AMP 1 R IN", "aux", "half-normal", "LOOM F (CUES & MON)"),
            col(19, "CUE MIX 2 L", "HP AMP 2 L IN", "aux", "half-normal", "LOOM F (CUES & MON)"),
            col(20, "CUE MIX 2 R", "HP AMP 2 R IN", "aux", "half-normal", "LOOM F (CUES & MON)"),
            col(21, "TALKBACK OUT", "CUE SUM IN", "console", "full-normal", "LOOM F (CUES & MON)"),
            col(22, "CLICK TRACK OUT", "DRUM CUE IN", "aux", "half-normal", "LOOM F (CUES & MON)"),
            col(23, "REAMP SEND OUT", "LIVE REAMP TIE", "fx", "thru", "LOOM F (CUES & MON)"),
            col(24, "ISO ROOM TIE", "SPARE LINE IN", "spare", "thru", "LOOM F (CUES & MON)"),
          ],
        },
      ],
    },
  },
  {
    id: "tt-studio-96",
    name: "96-Pt TT / Bantam Studio Bay",
    summary: "Bank A (1-24): 16 mic tie lines + 8 preamp outs to converters. Bank B (25-48): dynamics, EQ, FX sends, 2-track tape, and parallel mults.",
    doc: {
      schemaVersion: SCHEMA_VERSION,
      studio: "Control Room A",
      rackName: "Main 96-Pt TT / Bantam Bay",
      revision: "Rev 1",
      updatedAt: "2026-12-07",
      notes: "Standard 0.310 inch (7.874 mm) TT/Bantam spacing across two 24-column banks (Bank A: 1-24, Bank B: 25-48). Prints cleanly as two 216.0 mm half-strips on A4 or US Letter.",
      bays: [
        {
          id: "bay-1",
          name: "TT Bay 1: Bank A (Ties/Pres) & Bank B (Outboard/Tape)",
          template: "tt-96",
          pitchMm: 7.874,
          stripHeightMm: 14.0,
          outerMarginMm: 19.0,
          centerGapMm: 16.048,
          columns: [
            // Bank A: 1-16 Mic Tie -> Preamp
            ...Array.from({ length: 16 }, (_, idx) => {
              const ch = idx + 1;
              const n = String(ch).padStart(2, "0");
              const loom = ch <= 8 ? "DB25 A1 (TIES 1-8)" : "DB25 A2 (TIES 9-16)";
              return col(ch, `TIE ${n}`, `PRE ${n} IN`, "mic-tie", "half-normal", loom);
            }),
            // Bank A: 17-24 Preamp Out -> ADC In
            ...Array.from({ length: 8 }, (_, idx) => {
              const ch = 17 + idx;
              const n = String(idx + 1).padStart(2, "0");
              return col(ch, `PRE ${n} OUT`, `ADC ${n} IN`, "preamp", "half-normal", "DB25 A3 (ADC 1-8)");
            }),
            // Bank B: 25-32 Outboard Dynamics
            col(25, "COMP 1 OUT", "COMP 1 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(26, "COMP 2 OUT", "COMP 2 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(27, "COMP 3 OUT", "COMP 3 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(28, "COMP 4 OUT", "COMP 4 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(29, "BUS CMP L OUT", "BUS CMP L IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(30, "BUS CMP R OUT", "BUS CMP R IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(31, "LIM 1 OUT", "LIM 1 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            col(32, "LIM 2 OUT", "LIM 2 IN", "dynamics", "thru", "DB25 B1 (DYN 1-8)"),
            // Bank B: 33-40 Outboard EQ & FX
            col(33, "EQ 1 OUT", "EQ 1 IN", "eq", "thru", "DB25 B2 (EQ & FX)"),
            col(34, "EQ 2 OUT", "EQ 2 IN", "eq", "thru", "DB25 B2 (EQ & FX)"),
            col(35, "EQ 3 OUT", "EQ 3 IN", "eq", "thru", "DB25 B2 (EQ & FX)"),
            col(36, "EQ 4 OUT", "EQ 4 IN", "eq", "thru", "DB25 B2 (EQ & FX)"),
            col(37, "AUX 1 SEND", "PLATE IN L", "fx", "half-normal", "DB25 B2 (EQ & FX)"),
            col(38, "AUX 2 SEND", "PLATE IN R", "fx", "half-normal", "DB25 B2 (EQ & FX)"),
            col(39, "PLATE OUT L", "FX RET L", "fx", "half-normal", "DB25 B2 (EQ & FX)"),
            col(40, "PLATE OUT R", "FX RET R", "fx", "half-normal", "DB25 B2 (EQ & FX)"),
            // Bank B: 41-48 Tape, Converters & Mults
            col(41, "MIX BUS L", "TAPE L IN", "tape", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(42, "MIX BUS R", "TAPE R IN", "tape", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(43, "TAPE L OUT", "PRINT ADC L", "converter", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(44, "TAPE R OUT", "PRINT ADC R", "converter", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(45, "DAW OUT 1", "MON L IN", "console", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(46, "DAW OUT 2", "MON R IN", "console", "half-normal", "DB25 B3 (TAPE/DAW)"),
            col(47, "MULT 1", "MULT 1", "spare", "parallel", "DB25 B3 (TAPE/DAW)"),
            col(48, "MULT 2", "MULT 2", "spare", "parallel", "DB25 B3 (TAPE/DAW)"),
          ],
        },
      ],
    },
  },
];

export const PRESET_LIST = Object.freeze(
  PRESET_DEFINITIONS.map((p) => Object.freeze({ id: p.id, name: p.name, summary: p.summary }))
);

/**
 * Return a deep-cloned, normalized .patchbay.json v1 document for a preset ID.
 */
export function getPreset(id) {
  const found = PRESET_DEFINITIONS.find((p) => p.id === id) || PRESET_DEFINITIONS[0];
  return normalizePatchbayDoc(found.doc);
}
