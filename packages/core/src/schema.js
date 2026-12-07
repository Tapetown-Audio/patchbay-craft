/**
 * @tapetown-audio/patchbay-craft: Open .patchbay.json v1 schema,
 * hardware bay templates (mm-calibrated), DB25 AES59 pinout, and normalizer.
 * Zero external dependencies. MIT License.
 */

export const SCHEMA_VERSION = "1.0";

export const BAY_TEMPLATES = Object.freeze({
  "trs-48": Object.freeze({
    id: "trs-48",
    name: '48-Point 1/4" TRS (24x2, 1U)',
    shortName: "48-Pt TRS",
    examples: "Neutrik NYS-SPP-L1, Samson S-Patch Plus, Behringer PX3000",
    connectorType: '1/4" Balanced TRS',
    columns: 24,
    banks: 1,
    splitColumn: 12,
    pitchMm: 17.5,
    outerMarginMm: 6.0,
    centerGapMm: 0,
    stripWidthMm: 432.0,
    stripHeightMm: 16.0,
  }),
  "tt-96": Object.freeze({
    id: "tt-96",
    name: "96-Point TT / Bantam (48x2, 1U)",
    shortName: "96-Pt TT",
    examples: "Switchcraft StudioPatch 9625, Redco, Mosses & Mitchell",
    connectorType: "TT / Bantam (4.4 mm)",
    columns: 48,
    banks: 2,
    splitColumn: 24,
    pitchMm: 7.874,
    outerMarginMm: 19.0,
    centerGapMm: 16.048,
    stripWidthMm: 432.0,
    stripHeightMm: 14.0,
  }),
  "db25-snake": Object.freeze({
    id: "db25-snake",
    name: "DB25 Tascam AES59 8-Channel Snake Card",
    shortName: "DB25 AES59",
    examples: "Tascam / AES59-2012 Analog & AES3 8-Channel DB25 Loom",
    connectorType: "DB25 D-Sub (Tascam AES59)",
    columns: 8,
    banks: 1,
    splitColumn: 8,
    pitchMm: 18.0,
    outerMarginMm: 6.0,
    centerGapMm: 0,
    stripWidthMm: 156.0,
    stripHeightMm: 22.0,
  }),
});

export const TEMPLATE_IDS = Object.freeze(Object.keys(BAY_TEMPLATES));

/**
 * Official Tascam / AES59-2012 8-channel balanced DB25 pinout (Pins 1..25).
 * Pin 13 is Not Connected (N/C).
 */
export const DB25_AES59_PINOUT = Object.freeze([
  Object.freeze({ channel: 1, hot: 24, cold: 12, ground: 25 }),
  Object.freeze({ channel: 2, hot: 10, cold: 23, ground: 11 }),
  Object.freeze({ channel: 3, hot: 21, cold: 9, ground: 22 }),
  Object.freeze({ channel: 4, hot: 7, cold: 20, ground: 8 }),
  Object.freeze({ channel: 5, hot: 18, cold: 6, ground: 19 }),
  Object.freeze({ channel: 6, hot: 4, cold: 17, ground: 5 }),
  Object.freeze({ channel: 7, hot: 15, cold: 3, ground: 16 }),
  Object.freeze({ channel: 8, hot: 1, cold: 14, ground: 2 }),
]);

export const DB25_NC_PIN = 13;

export const CATEGORIES = Object.freeze({
  "mic-tie": Object.freeze({
    id: "mic-tie",
    label: "Mic / Tie",
    code: "MT",
    tint: "#eef2f7",
    monoShade: "#f5f5f5",
    accentStripe: "#111111",
  }),
  preamp: Object.freeze({
    id: "preamp",
    label: "Preamp",
    code: "PRE",
    tint: "#fef5db",
    monoShade: "#efefef",
    accentStripe: "#222222",
  }),
  dynamics: Object.freeze({
    id: "dynamics",
    label: "Dynamics",
    code: "DYN",
    tint: "#fde8e8",
    monoShade: "#e9e9e9",
    accentStripe: "#000000",
  }),
  eq: Object.freeze({
    id: "eq",
    label: "EQ",
    code: "EQ",
    tint: "#e6ecfe",
    monoShade: "#f2f2f2",
    accentStripe: "#333333",
  }),
  tape: Object.freeze({
    id: "tape",
    label: "Tape",
    code: "TPE",
    tint: "#ffeedd",
    monoShade: "#ebebeb",
    accentStripe: "#111111",
  }),
  converter: Object.freeze({
    id: "converter",
    label: "Converter",
    code: "CONV",
    tint: "#e3f6e8",
    monoShade: "#f6f6f6",
    accentStripe: "#444444",
  }),
  fx: Object.freeze({
    id: "fx",
    label: "FX / Reverb",
    code: "FX",
    tint: "#f2e9fe",
    monoShade: "#ededed",
    accentStripe: "#222222",
  }),
  console: Object.freeze({
    id: "console",
    label: "Console / Bus",
    code: "BUS",
    tint: "#e8edf2",
    monoShade: "#e6e6e6",
    accentStripe: "#000000",
  }),
  aux: Object.freeze({
    id: "aux",
    label: "Aux / Cue",
    code: "AUX",
    tint: "#dff5f9",
    monoShade: "#f3f3f3",
    accentStripe: "#555555",
  }),
  spare: Object.freeze({
    id: "spare",
    label: "Spare / Open",
    code: "SPR",
    tint: "#ffffff",
    monoShade: "#ffffff",
    accentStripe: "#999999",
  }),
});

export const CATEGORY_IDS = Object.freeze(Object.keys(CATEGORIES));

export const NORMALING_MODES = Object.freeze({
  "half-normal": Object.freeze({
    id: "half-normal",
    code: "HN",
    label: "Half-Normal",
    shortLabel: "Half-Norm",
    description:
      "Top output feeds bottom input internally. Patching the top jack taps a split without breaking the path; patching the bottom jack breaks the internal link.",
  }),
  "full-normal": Object.freeze({
    id: "full-normal",
    code: "FN",
    label: "Full-Normal",
    shortLabel: "Full-Norm",
    description:
      "Top output feeds bottom input internally. Inserting a plug into either the top jack or the bottom jack breaks the internal connection.",
  }),
  thru: Object.freeze({
    id: "thru",
    code: "TH",
    label: "Thru (De-Normalled)",
    shortLabel: "Thru",
    description:
      "No internal connection between top and bottom jacks. Each jack acts as an isolated straight-through pass to the rear panel.",
  }),
  parallel: Object.freeze({
    id: "parallel",
    code: "PA",
    label: "Parallel (Mult)",
    shortLabel: "Parallel",
    description:
      "Top and bottom jacks stay permanently wired together in parallel even when cables are inserted, useful for passive mults and signal splits.",
  }),
});

export const NORMALING_IDS = Object.freeze(Object.keys(NORMALING_MODES));

/**
 * Clamp a numeric dimension safely.
 */
function clampNumber(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

/**
 * Normalize a normaling mode string (supports aliases like HN, FN, TH, PA).
 */
export function normalizeNormaling(value, fallback = "half-normal") {
  if (typeof value !== "string") return fallback;
  const v = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (v in NORMALING_MODES) return v;
  if (v === "hn" || v === "half" || v === "half-norm" || v === "halfnormal" || v === "half-normalled") {
    return "half-normal";
  }
  if (v === "fn" || v === "full" || v === "full-norm" || v === "fullnormal" || v === "full-normalled") {
    return "full-normal";
  }
  if (v === "th" || v === "through" || v === "open" || v === "non-normal" || v === "de-normalled" || v === "isolated") {
    return "thru";
  }
  if (v === "pa" || v === "mult" || v === "split" || v === "tied") {
    return "parallel";
  }
  return fallback;
}

/**
 * Normalize a category string (supports short codes and common studio synonyms).
 */
export function normalizeCategory(value, fallback = "spare") {
  if (typeof value !== "string") return fallback;
  const v = value.trim().toLowerCase().replace(/[\s_/]+/g, "-");
  if (v in CATEGORIES) return v;
  if (v === "mt" || v === "mic" || v === "tie" || v === "tie-line" || v === "mics") return "mic-tie";
  if (v === "pre" || v === "preamps" || v === "mic-pre") return "preamp";
  if (v === "dyn" || v === "comp" || v === "compressor" || v === "limiter") return "dynamics";
  if (v === "equalizer" || v === "eqs") return "eq";
  if (v === "tpe" || v === "2-track" || v === "2trk" || v === "recorder") return "tape";
  if (v === "conv" || v === "ad" || v === "da" || v === "ad-da" || v === "daw" || v === "io" || v === "interface") {
    return "converter";
  }
  if (v === "reverb" || v === "delay" || v === "effects" || v === "efx") return "fx";
  if (v === "bus" || v === "mix" || v === "mixer" || v === "master") return "console";
  if (v === "cue" || v === "foldback" || v === "headphone" || v === "send" || v === "monitor") return "aux";
  if (v === "spr" || v === "open" || v === "empty" || v === "none" || v === "unused") return "spare";
  return fallback;
}

/**
 * Normalize a template id.
 */
export function normalizeTemplateId(value, fallback = "trs-48") {
  if (typeof value !== "string") return fallback;
  const v = value.trim().toLowerCase().replace(/[\s_]+/g, "-");
  if (v in BAY_TEMPLATES) return v;
  if (v === "trs" || v === "48" || v === "trs48" || v === "48-pt-trs") return "trs-48";
  if (v === "tt" || v === "bantam" || v === "96" || v === "tt96" || v === "96-pt-tt") return "tt-96";
  if (v === "db25" || v === "aes59" || v === "tascam" || v === "snake") return "db25-snake";
  return fallback;
}

/**
 * Create a clean blank column entry.
 */
export function createEmptyColumn(index, defaults = {}) {
  return {
    index,
    topLabel: typeof defaults.topLabel === "string" ? defaults.topLabel : "",
    bottomLabel: typeof defaults.bottomLabel === "string" ? defaults.bottomLabel : "",
    category: normalizeCategory(defaults.category, "spare"),
    normaling: normalizeNormaling(defaults.normaling, "half-normal"),
    db25Group: typeof defaults.db25Group === "string" ? defaults.db25Group : "",
  };
}

/**
 * Create a clean blank bay from a template ID.
 */
export function createEmptyBay(options = {}) {
  const templateId = normalizeTemplateId(options.template, "trs-48");
  const tpl = BAY_TEMPLATES[templateId];
  const columns = [];
  for (let i = 1; i <= tpl.columns; i++) {
    columns.push(
      createEmptyColumn(i, {
        normaling: templateId === "db25-snake" ? "thru" : "half-normal",
        category: "spare",
      })
    );
  }
  return {
    id: typeof options.id === "string" && options.id.trim() ? options.id.trim() : "bay-1",
    name: typeof options.name === "string" && options.name.trim() ? options.name.trim() : `Bay 1: ${tpl.shortName}`,
    template: templateId,
    pitchMm: clampNumber(options.pitchMm, 5.0, 30.0, tpl.pitchMm),
    stripHeightMm: clampNumber(options.stripHeightMm, 10.0, 40.0, tpl.stripHeightMm),
    outerMarginMm: clampNumber(options.outerMarginMm, 2.0, 35.0, tpl.outerMarginMm),
    centerGapMm: clampNumber(options.centerGapMm, 0.0, 40.0, tpl.centerGapMm),
    columns,
  };
}

/**
 * Compute exact physical millimeter geometry for any bay (handles custom pitch cleanly).
 */
export function computeBayGeometry(bay) {
  const tpl = BAY_TEMPLATES[normalizeTemplateId(bay?.template, "trs-48")];
  const columns = tpl.columns;
  const splitColumn = tpl.splitColumn;
  const pitchMm = clampNumber(bay?.pitchMm, 5.0, 30.0, tpl.pitchMm);
  const stripHeightMm = clampNumber(bay?.stripHeightMm, 10.0, 40.0, tpl.stripHeightMm);
  const outerMarginMm = clampNumber(bay?.outerMarginMm, 2.0, 35.0, tpl.outerMarginMm);
  const centerGapMm = clampNumber(bay?.centerGapMm, 0.0, 40.0, tpl.centerGapMm);

  const isSplittable = columns > 8 && splitColumn < columns;
  const leftCount = isSplittable ? splitColumn : columns;
  const rightCount = isSplittable ? columns - splitColumn : 0;

  const columnCentersMm = [];
  for (let i = 0; i < columns; i++) {
    if (i < leftCount) {
      columnCentersMm.push(roundMm(outerMarginMm + (i + 0.5) * pitchMm));
    } else {
      const rightIdx = i - leftCount;
      const bankBStart = outerMarginMm + leftCount * pitchMm + centerGapMm;
      columnCentersMm.push(roundMm(bankBStart + (rightIdx + 0.5) * pitchMm));
    }
  }

  const activeSpanMm = columns * pitchMm + centerGapMm;
  const stripWidthMm = roundMm(outerMarginMm * 2 + activeSpanMm);
  const halfWidthMm = isSplittable
    ? roundMm(outerMarginMm + leftCount * pitchMm + centerGapMm / 2)
    : stripWidthMm;

  return {
    template: tpl.id,
    columns,
    banks: tpl.banks,
    splitColumn,
    isSplittable,
    leftCount,
    rightCount,
    pitchMm: roundMm(pitchMm),
    stripHeightMm: roundMm(stripHeightMm),
    outerMarginMm: roundMm(outerMarginMm),
    centerGapMm: roundMm(centerGapMm),
    stripWidthMm,
    halfWidthMm,
    columnCentersMm,
  };
}

export function roundMm(val) {
  return Math.round(val * 1000) / 1000;
}

/**
 * Validate a raw .patchbay.json document before or after normalization.
 */
export function validatePatchbayDoc(raw) {
  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { valid: false, errors: ["Document must be a JSON object."], warnings };
  }

  if (raw.schemaVersion !== undefined && String(raw.schemaVersion) !== SCHEMA_VERSION) {
    warnings.push(`Unknown schemaVersion "${raw.schemaVersion}"; expected "${SCHEMA_VERSION}".`);
  }

  if (!Array.isArray(raw.bays) || raw.bays.length === 0) {
    errors.push("Document must include at least one bay in the 'bays' array.");
    return { valid: false, errors, warnings };
  }

  const seenBayIds = new Set();
  raw.bays.forEach((bay, bIdx) => {
    const label = `bays[${bIdx}]`;
    if (!bay || typeof bay !== "object") {
      errors.push(`${label} must be an object.`);
      return;
    }
    const id = typeof bay.id === "string" && bay.id.trim() ? bay.id.trim() : "";
    if (!id) {
      warnings.push(`${label} is missing an 'id'; one will be assigned automatically.`);
    } else if (seenBayIds.has(id)) {
      errors.push(`Duplicate bay id "${id}" at ${label}.`);
    } else {
      seenBayIds.add(id);
    }

    if (bay.template !== undefined && !(bay.template in BAY_TEMPLATES)) {
      errors.push(`${label}.template "${bay.template}" is unsupported. Use one of: ${TEMPLATE_IDS.join(", ")}.`);
    }

    const tpl = BAY_TEMPLATES[bay.template in BAY_TEMPLATES ? bay.template : "trs-48"];

    if (bay.pitchMm !== undefined) {
      const p = Number(bay.pitchMm);
      if (!Number.isFinite(p) || p < 5.0 || p > 30.0) {
        errors.push(`${label}.pitchMm must be a finite number between 5.0 and 30.0 mm.`);
      }
    }

    if (bay.columns !== undefined && !Array.isArray(bay.columns)) {
      errors.push(`${label}.columns must be an array.`);
      return;
    }

    if (Array.isArray(bay.columns)) {
      if (bay.columns.length > tpl.columns) {
        warnings.push(`${label} has ${bay.columns.length} columns; template "${tpl.id}" holds ${tpl.columns}. Extra columns will be truncated.`);
      }
      bay.columns.forEach((col, cIdx) => {
        if (!col || typeof col !== "object") {
          errors.push(`${label}.columns[${cIdx}] must be an object.`);
          return;
        }
        if (col.normaling !== undefined && !(col.normaling in NORMALING_MODES)) {
          warnings.push(`${label}.columns[${cIdx}].normaling "${col.normaling}" will be normalized.`);
        }
        if (col.category !== undefined && !(col.category in CATEGORIES)) {
          warnings.push(`${label}.columns[${cIdx}].category "${col.category}" will be normalized.`);
        }
      });
    }
  });

  return { valid: errors.length === 0, errors, warnings };
}

/**
 * Normalize any raw object into a canonical, immutable-ready .patchbay.json v1 document.
 */
export function normalizePatchbayDoc(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const today = new Date().toISOString().slice(0, 10);

  const rawBays = Array.isArray(src.bays) && src.bays.length > 0 ? src.bays : [createEmptyBay()];
  const usedIds = new Set();

  const bays = rawBays.map((b, idx) => {
    const baySrc = b && typeof b === "object" ? b : {};
    const templateId = normalizeTemplateId(baySrc.template, "trs-48");
    const tpl = BAY_TEMPLATES[templateId];

    let id = typeof baySrc.id === "string" && baySrc.id.trim() ? baySrc.id.trim() : `bay-${idx + 1}`;
    if (usedIds.has(id)) {
      let suffix = 2;
      while (usedIds.has(`${id}-${suffix}`)) suffix++;
      id = `${id}-${suffix}`;
    }
    usedIds.add(id);

    const pitchMm = clampNumber(baySrc.pitchMm, 5.0, 30.0, tpl.pitchMm);
    const stripHeightMm = clampNumber(baySrc.stripHeightMm, 10.0, 40.0, tpl.stripHeightMm);
    const outerMarginMm = clampNumber(baySrc.outerMarginMm, 2.0, 35.0, tpl.outerMarginMm);
    const centerGapMm = clampNumber(baySrc.centerGapMm, 0.0, 40.0, tpl.centerGapMm);

    const byIndex = new Map();
    if (Array.isArray(baySrc.columns)) {
      baySrc.columns.forEach((col, cIdx) => {
        if (!col || typeof col !== "object") return;
        const colIndex = Number.isInteger(col.index) ? col.index : cIdx + 1;
        if (colIndex >= 1 && colIndex <= tpl.columns && !byIndex.has(colIndex)) {
          byIndex.set(colIndex, col);
        }
      });
    }

    const columns = [];
    for (let i = 1; i <= tpl.columns; i++) {
      const c = byIndex.get(i);
      const topLabel = typeof c?.topLabel === "string" ? c.topLabel.trim().slice(0, 48) : "";
      const bottomLabel = typeof c?.bottomLabel === "string" ? c.bottomLabel.trim().slice(0, 48) : "";
      const defaultNorm = templateId === "db25-snake" ? "thru" : "half-normal";
      const normaling = normalizeNormaling(c?.normaling, defaultNorm);
      const category = normalizeCategory(c?.category, topLabel || bottomLabel ? "console" : "spare");
      const db25Group = typeof c?.db25Group === "string" ? c.db25Group.trim().slice(0, 40) : "";

      columns.push({
        index: i,
        topLabel,
        bottomLabel,
        category,
        normaling,
        db25Group,
      });
    }

    return {
      id,
      name:
        typeof baySrc.name === "string" && baySrc.name.trim()
          ? baySrc.name.trim().slice(0, 64)
          : `Bay ${idx + 1}: ${tpl.shortName}`,
      template: templateId,
      pitchMm: roundMm(pitchMm),
      stripHeightMm: roundMm(stripHeightMm),
      outerMarginMm: roundMm(outerMarginMm),
      centerGapMm: roundMm(centerGapMm),
      columns,
    };
  });

  return {
    schemaVersion: SCHEMA_VERSION,
    studio: typeof src.studio === "string" && src.studio.trim() ? src.studio.trim().slice(0, 80) : "Studio A",
    rackName:
      typeof src.rackName === "string" && src.rackName.trim()
        ? src.rackName.trim().slice(0, 80)
        : 'Main 19" Patchbay Rack',
    revision: typeof src.revision === "string" && src.revision.trim() ? src.revision.trim().slice(0, 32) : "Rev 1",
    updatedAt: typeof src.updatedAt === "string" && src.updatedAt.trim() ? src.updatedAt.trim().slice(0, 32) : today,
    notes: typeof src.notes === "string" ? src.notes.trim().slice(0, 500) : "",
    bays,
  };
}
