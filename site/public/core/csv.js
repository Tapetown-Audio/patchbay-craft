/**
 * @tapetown-audio/patchbay-craft: RFC-4180 CSV exporter and importer
 * for migrating studio spreadsheets (Redco/Neutrik/Excel) into .patchbay.json.
 * Zero external dependencies. MIT License.
 */

import {
  BAY_TEMPLATES,
  SCHEMA_VERSION,
  normalizeCategory,
  normalizeNormaling,
  normalizePatchbayDoc,
  normalizeTemplateId,
} from "./schema.js";

export const CSV_HEADERS = Object.freeze([
  "bay",
  "channel",
  "top_label",
  "bottom_label",
  "normaling",
  "category",
  "db25_loom",
]);

function escapeCsvField(value) {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Parse RFC-4180 CSV text into an array of row string arrays.
 */
export function parseCsvRows(csvText) {
  const input = String(csvText ?? "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (input[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((cell) => cell.trim().length > 0));
}

/**
 * Export a .patchbay.json document to clean CSV (bay,channel,top_label,bottom_label,normaling,category,db25_loom).
 */
export function exportPatchbayCsv(rawDoc) {
  const doc = normalizePatchbayDoc(rawDoc);
  const lines = [CSV_HEADERS.join(",")];

  doc.bays.forEach((bay) => {
    bay.columns.forEach((col) => {
      lines.push(
        [
          bay.name,
          col.index,
          col.topLabel,
          col.bottomLabel,
          col.normaling,
          col.category,
          col.db25Group,
        ]
          .map(escapeCsvField)
          .join(",")
      );
    });
  });

  return lines.join("\n") + "\n";
}

/**
 * Import CSV text into a normalized .patchbay.json v1 document.
 * Automatically groups rows by `bay` and detects 48-pt TRS vs 96-pt TT vs DB25 Snake.
 */
export function importPatchbayCsv(csvText, options = {}) {
  const rows = parseCsvRows(csvText);
  if (rows.length === 0) {
    throw new Error("CSV input is empty.");
  }

  const firstRowNorm = rows[0].map((c) => c.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const hasHeader =
    firstRowNorm.includes("channel") ||
    firstRowNorm.includes("top_label") ||
    firstRowNorm.includes("top") ||
    firstRowNorm.includes("output") ||
    firstRowNorm.includes("bay");

  const header = hasHeader ? firstRowNorm : CSV_HEADERS;
  const dataRows = hasHeader ? rows.slice(1) : rows;

  const findCol = (aliases, fallbackIdx) => {
    for (const a of aliases) {
      const idx = header.indexOf(a);
      if (idx !== -1) return idx;
    }
    return fallbackIdx;
  };

  const idxBay = findCol(["bay", "bay_name", "rack_bay"], 0);
  const idxCh = findCol(["channel", "ch", "jack", "col", "column", "index", "point"], 1);
  const idxTop = findCol(["top_label", "top", "output", "send", "source", "upper"], 2);
  const idxBot = findCol(["bottom_label", "bottom", "input", "return", "destination", "lower"], 3);
  const idxNorm = findCol(["normaling", "normal", "norm", "mode"], 4);
  const idxCat = findCol(["category", "cat", "group", "type"], 5);
  const idxDb25 = findCol(["db25_loom", "db25", "db25_group", "loom", "snake"], 6);
  const idxTpl = findCol(["template", "format", "bay_type"], -1);

  if (dataRows.length === 0) {
    throw new Error("CSV contains a header row but no channel rows.");
  }

  const bayOrder = [];
  const bayBuckets = new Map();

  dataRows.forEach((r, rowNum) => {
    const bayName = (r[idxBay] || "").trim() || "Bay 1";
    const chParsed = Number.parseInt((r[idxCh] || "").trim(), 10);
    const channel = Number.isInteger(chParsed) && chParsed >= 1 && chParsed <= 48 ? chParsed : rowNum + 1;
    const topLabel = (r[idxTop] || "").trim();
    const bottomLabel = (r[idxBot] || "").trim();
    const normaling = normalizeNormaling(r[idxNorm], "half-normal");
    const category = normalizeCategory(r[idxCat], topLabel || bottomLabel ? "console" : "spare");
    const db25Group = (r[idxDb25] || "").trim();
    const explicitTpl = idxTpl >= 0 && r[idxTpl] ? normalizeTemplateId(r[idxTpl], "") : "";

    if (!bayBuckets.has(bayName)) {
      bayOrder.push(bayName);
      bayBuckets.set(bayName, { name: bayName, explicitTpl, maxCh: 0, columns: [] });
    }
    const bucket = bayBuckets.get(bayName);
    if (explicitTpl && !bucket.explicitTpl) bucket.explicitTpl = explicitTpl;
    if (channel > bucket.maxCh) bucket.maxCh = channel;
    bucket.columns.push({
      index: channel,
      topLabel,
      bottomLabel,
      normaling,
      category,
      db25Group,
    });
  });

  const bays = bayOrder.map((bayName, bIdx) => {
    const bucket = bayBuckets.get(bayName);
    let templateId = bucket.explicitTpl || options.defaultTemplate || "";
    if (!templateId || !(templateId in BAY_TEMPLATES)) {
      if (bucket.maxCh > 24) {
        templateId = "tt-96";
      } else if (bucket.maxCh <= 8 && /db25|aes59|snake/i.test(bayName)) {
        templateId = "db25-snake";
      } else {
        templateId = "trs-48";
      }
    }
    const tpl = BAY_TEMPLATES[templateId];
    return {
      id: `bay-${bIdx + 1}`,
      name: bayName,
      template: templateId,
      pitchMm: tpl.pitchMm,
      stripHeightMm: tpl.stripHeightMm,
      outerMarginMm: tpl.outerMarginMm,
      centerGapMm: tpl.centerGapMm,
      columns: bucket.columns,
    };
  });

  return normalizePatchbayDoc({
    schemaVersion: SCHEMA_VERSION,
    studio: options.studio || "Imported Studio",
    rackName: options.rackName || "Imported Patchbay Rack",
    revision: options.revision || "Rev 1",
    notes: options.notes || "Imported from CSV.",
    bays,
  });
}
