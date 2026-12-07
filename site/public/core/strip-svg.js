/**
 * @tapetown-audio/patchbay-craft: Pure JS 1:1 exact-millimeter SVG generator
 * for printable 19" rack patchbay label strips (TRS-48, TT-96, DB25 AES59),
 * interactive rack preview SVGs, crop/cut marks, and 100.0 mm calibration ruler.
 * Zero external dependencies. MIT License.
 */

import {
  BAY_TEMPLATES,
  CATEGORIES,
  DB25_AES59_PINOUT,
  DB25_NC_PIN,
  NORMALING_MODES,
  computeBayGeometry,
  normalizePatchbayDoc,
  roundMm,
} from "./schema.js";

export const PAPER_SIZES_MM = Object.freeze({
  a4: Object.freeze({ id: "a4", name: "A4 Landscape (297 x 210 mm)", widthMm: 297.0, heightMm: 210.0 }),
  letter: Object.freeze({ id: "letter", name: "US Letter Landscape (279.4 x 215.9 mm)", widthMm: 279.4, heightMm: 215.9 }),
  a3: Object.freeze({ id: "a3", name: "A3 Landscape (420 x 297 mm)", widthMm: 420.0, heightMm: 297.0 }),
});

/**
 * Safely escape special XML/SVG characters.
 */
export function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Format 2-digit column index (01..48).
 */
export function padIndex(n) {
  return String(n).padStart(2, "0");
}

/**
 * Wrap and auto-fit a jack label into 1 or 2 lines inside a physical cell width (in mm).
 */
export function wrapLabelText(rawText, cellWidthMm) {
  const text = String(rawText ?? "").trim();
  if (!text) {
    return { lines: [""], fontSizeMm: roundMm(Math.min(2.2, cellWidthMm * 0.16)) };
  }

  const usableW = Math.max(4.5, cellWidthMm - 1.1);
  // Monospace char width is roughly 0.60 * fontSize
  const charAspect = 0.61;
  const maxFont = cellWidthMm >= 14 ? 2.35 : cellWidthMm >= 10 ? 1.85 : 1.5;
  const minFont = cellWidthMm >= 14 ? 1.35 : 0.95;

  // Try single line first if short enough at comfortable font size
  const singleLineFitFont = usableW / (text.length * charAspect);
  if (singleLineFitFont >= maxFont * 0.85) {
    return { lines: [text], fontSizeMm: roundMm(Math.min(maxFont, singleLineFitFont)) };
  }

  // Try wrapping into 2 balanced lines
  const words = text.split(/\s+/).filter(Boolean);
  let line1 = "";
  let line2 = "";

  if (words.length >= 2) {
    let bestSplit = 1;
    let bestMaxLen = Infinity;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(" ");
      const b = words.slice(i).join(" ");
      const m = Math.max(a.length, b.length);
      if (m < bestMaxLen) {
        bestMaxLen = m;
        bestSplit = i;
      }
    }
    line1 = words.slice(0, bestSplit).join(" ");
    line2 = words.slice(bestSplit).join(" ");
  } else {
    const mid = Math.ceil(text.length / 2);
    line1 = text.slice(0, mid);
    line2 = text.slice(mid);
  }

  const longest = Math.max(line1.length, line2.length, 1);
  const twoLineFont = Math.min(maxFont * 0.9, usableW / (longest * charAspect));
  const clampedFont = Math.max(minFont, twoLineFont);

  // If still too wide even at minFont, truncate cleanly with ellipsis char limit
  const maxChars = Math.max(3, Math.floor(usableW / (clampedFont * charAspect)));
  const trim = (s) => (s.length > maxChars ? `${s.slice(0, Math.max(2, maxChars - 1))}.` : s);

  return {
    lines: [trim(line1), trim(line2)].filter((l) => l.length > 0),
    fontSizeMm: roundMm(clampedFont),
  };
}

/**
 * Draw crisp studio normaling schematic symbol centered at (cx, cy).
 */
export function renderNormalingGlyphSvg(normaling, cx, cy, sizeMm = 2.0, strokeColor = "#000000") {
  const half = sizeMm / 2;
  const sw = roundMm(Math.max(0.18, sizeMm * 0.11));
  const topY = roundMm(cy - half);
  const botY = roundMm(cy + half);
  const r = roundMm(sizeMm * 0.14);

  if (normaling === "half-normal") {
    // Down arrow with top tap dot: top feeds bottom, top taps cleanly, bottom breaks
    return [
      `<g class="norm-glyph" data-normaling="half-normal" stroke="${strokeColor}" fill="none" stroke-width="${sw}">`,
      `<line x1="${roundMm(cx)}" y1="${topY}" x2="${roundMm(cx)}" y2="${roundMm(botY - sw)}"/>`,
      `<polyline points="${roundMm(cx - half * 0.55)},${roundMm(botY - half * 0.55)} ${roundMm(cx)},${botY} ${roundMm(cx + half * 0.55)},${roundMm(botY - half * 0.55)}"/>`,
      `<circle cx="${roundMm(cx)}" cy="${topY}" r="${r}" fill="${strokeColor}"/>`,
      `</g>`,
    ].join("");
  }

  if (normaling === "full-normal") {
    // Down arrow with open break circle at top and arrow with crossbar at bottom
    return [
      `<g class="norm-glyph" data-normaling="full-normal" stroke="${strokeColor}" fill="none" stroke-width="${sw}">`,
      `<line x1="${roundMm(cx)}" y1="${roundMm(topY + r)}" x2="${roundMm(cx)}" y2="${roundMm(botY - sw)}"/>`,
      `<circle cx="${roundMm(cx)}" cy="${topY}" r="${r}" fill="#ffffff"/>`,
      `<line x1="${roundMm(cx - half * 0.5)}" y1="${roundMm(cy)}" x2="${roundMm(cx + half * 0.5)}" y2="${roundMm(cy)}"/>`,
      `<polyline points="${roundMm(cx - half * 0.5)},${roundMm(botY - half * 0.5)} ${roundMm(cx)},${botY} ${roundMm(cx + half * 0.5)},${roundMm(botY - half * 0.5)}"/>`,
      `</g>`,
    ].join("");
  }

  if (normaling === "parallel") {
    // Solid double tie / parallel bus
    const dx = roundMm(half * 0.45);
    return [
      `<g class="norm-glyph" data-normaling="parallel" stroke="${strokeColor}" fill="none" stroke-width="${sw}">`,
      `<line x1="${roundMm(cx - dx)}" y1="${topY}" x2="${roundMm(cx - dx)}" y2="${botY}"/>`,
      `<line x1="${roundMm(cx + dx)}" y1="${topY}" x2="${roundMm(cx + dx)}" y2="${botY}"/>`,
      `<line x1="${roundMm(cx - dx)}" y1="${roundMm(cy)}" x2="${roundMm(cx + dx)}" y2="${roundMm(cy)}"/>`,
      `</g>`,
    ].join("");
  }

  // "thru": separated top & bottom jacks with open gap
  return [
    `<g class="norm-glyph" data-normaling="thru" stroke="${strokeColor}" fill="none" stroke-width="${sw}">`,
    `<line x1="${roundMm(cx - half * 0.55)}" y1="${roundMm(cy - half * 0.35)}" x2="${roundMm(cx + half * 0.55)}" y2="${roundMm(cy - half * 0.35)}"/>`,
    `<line x1="${roundMm(cx - half * 0.55)}" y1="${roundMm(cy + half * 0.35)}" x2="${roundMm(cx + half * 0.55)}" y2="${roundMm(cy + half * 0.35)}"/>`,
    `</g>`,
  ].join("");
}

/**
 * Draw hairline corner crop/cut marks around a strip box (in mm).
 */
export function renderCropMarksSvg(x, y, w, h, len = 3.2, offset = 1.0) {
  const x1 = roundMm(x);
  const y1 = roundMm(y);
  const x2 = roundMm(x + w);
  const y2 = roundMm(y + h);
  const lines = [
    // Top-left
    `<line x1="${roundMm(x1 - offset - len)}" y1="${y1}" x2="${roundMm(x1 - offset)}" y2="${y1}"/>`,
    `<line x1="${x1}" y1="${roundMm(y1 - offset - len)}" x2="${x1}" y2="${roundMm(y1 - offset)}"/>`,
    // Top-right
    `<line x1="${roundMm(x2 + offset)}" y1="${y1}" x2="${roundMm(x2 + offset + len)}" y2="${y1}"/>`,
    `<line x1="${x2}" y1="${roundMm(y1 - offset - len)}" x2="${x2}" y2="${roundMm(y1 - offset)}"/>`,
    // Bottom-left
    `<line x1="${roundMm(x1 - offset - len)}" y1="${y2}" x2="${roundMm(x1 - offset)}" y2="${y2}"/>`,
    `<line x1="${x1}" y1="${roundMm(y2 + offset)}" x2="${x1}" y2="${roundMm(y2 + offset + len)}"/>`,
    // Bottom-right
    `<line x1="${roundMm(x2 + offset)}" y1="${y2}" x2="${roundMm(x2 + offset + len)}" y2="${y2}"/>`,
    `<line x1="${x2}" y1="${roundMm(y2 + offset)}" x2="${x2}" y2="${roundMm(y2 + offset + len)}"/>`,
  ];
  return `<g class="crop-marks" stroke="#000000" stroke-width="0.2">${lines.join("")}</g>`;
}

/**
 * Draw an exact 100.0 mm physical calibration ruler in mm coordinates.
 */
export function renderCalibrationRulerSvg(xMm, yMm, lengthMm = 100.0) {
  const x0 = roundMm(xMm);
  const y0 = roundMm(yMm);
  const len = roundMm(lengthMm);
  const ticks = [];

  for (let mm = 0; mm <= len; mm += 1) {
    const tx = roundMm(x0 + mm);
    const isMajor = mm % 10 === 0;
    const isMid = !isMajor && mm % 5 === 0;
    const tickH = isMajor ? 4.2 : isMid ? 2.8 : 1.7;
    const sw = isMajor ? 0.3 : 0.16;
    ticks.push(`<line x1="${tx}" y1="${y0}" x2="${tx}" y2="${roundMm(y0 + tickH)}" stroke="#000000" stroke-width="${sw}"/>`);
    if (isMajor) {
      ticks.push(
        `<text x="${tx}" y="${roundMm(y0 + 7.2)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="2.1" fill="#000000">${mm}</text>`
      );
    }
  }

  return [
    `<g class="calibration-ruler" data-calibration-mm="${len.toFixed(1)}">`,
    `<line x1="${x0}" y1="${y0}" x2="${roundMm(x0 + len)}" y2="${y0}" stroke="#000000" stroke-width="0.35"/>`,
    ...ticks,
    `<text x="${roundMm(x0 + len + 4)}" y="${roundMm(y0 + 2.6)}" font-family="'IBM Plex Mono', monospace" font-size="2.2" font-weight="600" fill="#000000">${len.toFixed(1)} mm CALIBRATION RULER</text>`,
    `<text x="${roundMm(x0 + len + 4)}" y="${roundMm(y0 + 6.2)}" font-family="'IBM Plex Mono', monospace" font-size="1.8" fill="#444444">Measure with a physical ruler after printing. Must equal exact ${len.toFixed(1)} mm (Print at 100% scale, disable Fit to Page).</text>`,
    `</g>`,
  ].join("");
}

/**
 * Find contiguous DB25 loom groups within a slice of columns for header bracket rendering.
 */
function findDb25Brackets(columnsSlice) {
  const groups = [];
  let current = null;
  columnsSlice.forEach((col, localIdx) => {
    const g = (col.db25Group || "").trim();
    if (!g) {
      current = null;
      return;
    }
    if (current && current.label === g && current.endLocal === localIdx - 1) {
      current.endLocal = localIdx;
    } else {
      current = { label: g, startLocal: localIdx, endLocal: localIdx };
      groups.push(current);
    }
  });
  return groups;
}

/**
 * Render one strip segment (either a half-strip or full continuous strip) at (originX, originY) in mm.
 */
function renderStripSegmentSvg(bay, geom, segment, originX, originY, options = {}) {
  const colorMode = options.colorMode === "tint" ? "tint" : "mono";
  const includeCropMarks = options.includeCropMarks !== false;
  const showDb25Brackets = options.showDb25Brackets !== false;

  const { cols, segmentWidthMm, xOffsetMm, tag, joinSide } = segment;
  const stripH = geom.stripHeightMm;
  const gutterH = roundMm(Math.max(3.0, Math.min(3.8, stripH * 0.22)));
  const rowH = roundMm((stripH - gutterH) / 2);
  const topRowY = originY;
  const gutterY = roundMm(originY + rowH);
  const botRowY = roundMm(originY + rowH + gutterH);

  const parts = [];

  // Optional DB25 loom brackets above the strip
  if (showDb25Brackets) {
    const brackets = findDb25Brackets(cols);
    brackets.forEach((b) => {
      const firstCol = cols[b.startLocal];
      const lastCol = cols[b.endLocal];
      const cxStart = geom.columnCentersMm[firstCol.index - 1] - xOffsetMm;
      const cxEnd = geom.columnCentersMm[lastCol.index - 1] - xOffsetMm;
      const bx1 = roundMm(originX + cxStart - geom.pitchMm / 2 + 0.5);
      const bx2 = roundMm(originX + cxEnd + geom.pitchMm / 2 - 0.5);
      const by = roundMm(originY - 1.3);
      parts.push(
        `<g class="db25-bracket">`,
        `<path d="M ${bx1} ${roundMm(by + 0.9)} L ${bx1} ${by} L ${bx2} ${by} L ${bx2} ${roundMm(by + 0.9)}" fill="none" stroke="#000000" stroke-width="0.22"/>`,
        `<text x="${roundMm((bx1 + bx2) / 2)}" y="${roundMm(by - 0.7)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.75" font-weight="600" fill="#000000">${escapeXml(b.label)}</text>`,
        `</g>`
      );
    });
  }

  // Outer strip box
  parts.push(
    `<rect x="${roundMm(originX)}" y="${roundMm(originY)}" width="${roundMm(segmentWidthMm)}" height="${stripH}" fill="#ffffff" stroke="#000000" stroke-width="0.35"/>`
  );

  // Center gutter band
  parts.push(
    `<rect x="${roundMm(originX)}" y="${gutterY}" width="${roundMm(segmentWidthMm)}" height="${gutterH}" fill="#f4f4f4" stroke="#000000" stroke-width="0.2"/>`
  );

  // Render each jack column
  const isNarrow = geom.pitchMm < 10.5;
  cols.forEach((col) => {
    const centerInSegment = geom.columnCentersMm[col.index - 1] - xOffsetMm;
    const cellX = roundMm(originX + centerInSegment - geom.pitchMm / 2);
    const cellW = geom.pitchMm;
    const cx = roundMm(originX + centerInSegment);
    const cat = CATEGORIES[col.category] || CATEGORIES.spare;
    const norm = NORMALING_MODES[col.normaling] || NORMALING_MODES["half-normal"];

    const fill = colorMode === "tint" ? cat.tint : col.category === "spare" ? "#ffffff" : cat.monoShade;

    // Top cell (Output / Send)
    parts.push(
      `<rect x="${cellX}" y="${roundMm(topRowY)}" width="${cellW}" height="${rowH}" fill="${fill}" stroke="#000000" stroke-width="0.18"/>`
    );
    // Subtle top category bar in monochrome & tint mode
    if (col.category !== "spare") {
      parts.push(
        `<rect x="${cellX}" y="${roundMm(topRowY)}" width="${cellW}" height="0.7" fill="${cat.accentStripe}"/>`
      );
    }

    // Bottom cell (Input / Return)
    parts.push(
      `<rect x="${cellX}" y="${botRowY}" width="${cellW}" height="${rowH}" fill="${fill}" stroke="#000000" stroke-width="0.18"/>`
    );

    // Top label text
    const topWrap = wrapLabelText(col.topLabel, cellW);
    const topMidY = topRowY + rowH / 2 + 0.3;
    if (topWrap.lines.length === 1) {
      parts.push(
        `<text x="${cx}" y="${roundMm(topMidY + topWrap.fontSizeMm * 0.34)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${topWrap.fontSizeMm}" font-weight="600" fill="#000000">${escapeXml(topWrap.lines[0])}</text>`
      );
    } else {
      const lineGap = roundMm(topWrap.fontSizeMm * 1.15);
      parts.push(
        `<text x="${cx}" y="${roundMm(topMidY - lineGap * 0.18)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${topWrap.fontSizeMm}" font-weight="600" fill="#000000">${escapeXml(topWrap.lines[0])}</text>`,
        `<text x="${cx}" y="${roundMm(topMidY + lineGap * 0.82)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${topWrap.fontSizeMm}" font-weight="600" fill="#000000">${escapeXml(topWrap.lines[1])}</text>`
      );
    }

    // Bottom label text
    const botWrap = wrapLabelText(col.bottomLabel, cellW);
    const botMidY = botRowY + rowH / 2;
    if (botWrap.lines.length === 1) {
      parts.push(
        `<text x="${cx}" y="${roundMm(botMidY + botWrap.fontSizeMm * 0.34)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${botWrap.fontSizeMm}" font-weight="400" fill="#000000">${escapeXml(botWrap.lines[0])}</text>`
      );
    } else {
      const lineGap = roundMm(botWrap.fontSizeMm * 1.15);
      parts.push(
        `<text x="${cx}" y="${roundMm(botMidY - lineGap * 0.18)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${botWrap.fontSizeMm}" font-weight="400" fill="#000000">${escapeXml(botWrap.lines[0])}</text>`,
        `<text x="${cx}" y="${roundMm(botMidY + lineGap * 0.82)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${botWrap.fontSizeMm}" font-weight="400" fill="#000000">${escapeXml(botWrap.lines[1])}</text>`
      );
    }

    // Center gutter: column divider, index, normaling glyph & code
    parts.push(
      `<line x1="${cellX}" y1="${gutterY}" x2="${cellX}" y2="${roundMm(gutterY + gutterH)}" stroke="#888888" stroke-width="0.14"/>`
    );
    const gutterMidY = roundMm(gutterY + gutterH / 2);
    if (isNarrow) {
      // Narrow TT pitch: index left, glyph right
      parts.push(
        `<text x="${roundMm(cx - cellW * 0.16)}" y="${roundMm(gutterMidY + 0.65)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.55" font-weight="600" fill="#000000">${padIndex(col.index)}</text>`,
        renderNormalingGlyphSvg(col.normaling, roundMm(cx + cellW * 0.25), gutterMidY, 1.85, "#000000")
      );
    } else {
      // Standard TRS pitch: index left, normaling glyph center, code right
      parts.push(
        `<text x="${roundMm(cellX + 2.8)}" y="${roundMm(gutterMidY + 0.75)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.9" font-weight="600" fill="#000000">${padIndex(col.index)}</text>`,
        renderNormalingGlyphSvg(col.normaling, cx, gutterMidY, 2.2, "#000000"),
        `<text x="${roundMm(cellX + cellW - 2.9)}" y="${roundMm(gutterMidY + 0.72)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.6" fill="#222222">${norm.code}</text>`
      );
    }
  });

  // Alignment join registration mark if split half-strip
  if (joinSide === "right") {
    const jx = roundMm(originX + segmentWidthMm);
    const jy = roundMm(originY + stripH / 2);
    parts.push(
      `<g class="join-mark" stroke="#000000" stroke-width="0.22" fill="none">`,
      `<line x1="${jx}" y1="${roundMm(originY - 2.2)}" x2="${jx}" y2="${roundMm(originY + stripH + 2.2)}" stroke-dasharray="1.0 0.8"/>`,
      `<circle cx="${jx}" cy="${jy}" r="1.1"/>`,
      `</g>`
    );
  } else if (joinSide === "left") {
    const jx = roundMm(originX);
    const jy = roundMm(originY + stripH / 2);
    parts.push(
      `<g class="join-mark" stroke="#000000" stroke-width="0.22" fill="none">`,
      `<line x1="${jx}" y1="${roundMm(originY - 2.2)}" x2="${jx}" y2="${roundMm(originY + stripH + 2.2)}" stroke-dasharray="1.0 0.8"/>`,
      `<circle cx="${jx}" cy="${jy}" r="1.1"/>`,
      `</g>`
    );
  }

  // Crop / cut marks
  if (includeCropMarks) {
    parts.push(renderCropMarksSvg(originX, originY, segmentWidthMm, stripH));
  }

  // Small caption below strip outside cut boundary
  parts.push(
    `<text x="${roundMm(originX)}" y="${roundMm(originY + stripH + 4.2)}" font-family="'IBM Plex Mono', monospace" font-size="1.85" fill="#444444">${escapeXml(tag)} | Width: ${segmentWidthMm.toFixed(1)} mm | Pitch: ${geom.pitchMm} mm | Top = Output / Bottom = Input</text>`
  );

  return `<g class="strip-segment" data-bay-id="${escapeXml(bay.id)}" data-width-mm="${segmentWidthMm.toFixed(1)}">${parts.join("")}</g>`;
}

/**
 * Render an exact-mm DB25 Tascam AES59 8-Channel Snake Pinout Card at (originX, originY).
 */
export function renderDb25SnakeCardSvg(bay, originX, originY, options = {}) {
  const includeCropMarks = options.includeCropMarks !== false;
  const colorMode = options.colorMode === "tint" ? "tint" : "mono";
  const cardW = 180.0;
  const cardH = 44.0;
  const x0 = roundMm(originX);
  const y0 = roundMm(originY);
  const parts = [];

  parts.push(
    `<rect x="${x0}" y="${y0}" width="${cardW}" height="${cardH}" fill="#ffffff" stroke="#000000" stroke-width="0.35"/>`,
    `<rect x="${x0}" y="${y0}" width="${cardW}" height="6.2" fill="#000000"/>`,
    `<text x="${roundMm(x0 + 3)}" y="${roundMm(y0 + 4.2)}" font-family="'IBM Plex Mono', monospace" font-size="2.4" font-weight="600" fill="#ffffff">${escapeXml(bay.name)} | DB25 TASCAM AES59-2012 PINOUT CARD</text>`,
    `<text x="${roundMm(x0 + cardW - 3)}" y="${roundMm(y0 + 4.2)}" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="1.9" fill="#d4d4d4">Pin 13 = N/C</text>`
  );

  // 8-channel table inside card
  const tableX = roundMm(x0 + 3);
  const tableY = roundMm(y0 + 8.0);
  const colW = roundMm((cardW - 6) / 8);

  DB25_AES59_PINOUT.forEach((pin, idx) => {
    const col = bay.columns[idx] || { index: idx + 1, topLabel: `CH ${idx + 1}`, bottomLabel: "", category: "converter" };
    const cx = roundMm(tableX + idx * colW);
    const cat = CATEGORIES[col.category] || CATEGORIES.spare;
    const fill = colorMode === "tint" ? cat.tint : idx % 2 === 0 ? "#ffffff" : "#f7f7f7";
    const label = col.topLabel || col.bottomLabel || `CH ${pin.channel}`;
    const wrap = wrapLabelText(label, colW);

    parts.push(
      `<rect x="${cx}" y="${tableY}" width="${colW}" height="24.5" fill="${fill}" stroke="#000000" stroke-width="0.2"/>`,
      `<rect x="${cx}" y="${tableY}" width="${colW}" height="4.4" fill="#f0f0f0" stroke="#000000" stroke-width="0.2"/>`,
      `<text x="${roundMm(cx + colW / 2)}" y="${roundMm(tableY + 3.1)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="2.1" font-weight="600" fill="#000000">CH ${pin.channel}</text>`
    );

    if (wrap.lines.length === 1) {
      parts.push(
        `<text x="${roundMm(cx + colW / 2)}" y="${roundMm(tableY + 8.7)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${Math.min(1.9, wrap.fontSizeMm)}" font-weight="600" fill="#000000">${escapeXml(wrap.lines[0])}</text>`
      );
    } else {
      parts.push(
        `<text x="${roundMm(cx + colW / 2)}" y="${roundMm(tableY + 7.5)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${Math.min(1.65, wrap.fontSizeMm)}" font-weight="600" fill="#000000">${escapeXml(wrap.lines[0])}</text>`,
        `<text x="${roundMm(cx + colW / 2)}" y="${roundMm(tableY + 9.8)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${Math.min(1.65, wrap.fontSizeMm)}" font-weight="600" fill="#000000">${escapeXml(wrap.lines[1])}</text>`
      );
    }

    parts.push(
      `<line x1="${cx}" y1="${roundMm(tableY + 11.4)}" x2="${roundMm(cx + colW)}" y2="${roundMm(tableY + 11.4)}" stroke="#000000" stroke-width="0.18"/>`,
      `<text x="${roundMm(cx + 1.4)}" y="${roundMm(tableY + 15.0)}" font-family="'IBM Plex Mono', monospace" font-size="1.85" fill="#000000">HOT (+): <tspan font-weight="600">${pin.hot}</tspan></text>`,
      `<text x="${roundMm(cx + 1.4)}" y="${roundMm(tableY + 18.8)}" font-family="'IBM Plex Mono', monospace" font-size="1.85" fill="#000000">CLD (-): <tspan font-weight="600">${pin.cold}</tspan></text>`,
      `<text x="${roundMm(cx + 1.4)}" y="${roundMm(tableY + 22.6)}" font-family="'IBM Plex Mono', monospace" font-size="1.85" fill="#333333">GND (S): <tspan font-weight="600">${pin.ground}</tspan></text>`
    );
  });

  // Compact visual D-Sub 25-pin map at bottom of card
  const dsubY = roundMm(y0 + 35.0);
  const dsubX = roundMm(x0 + 32.0);
  const pinPitch = 9.0;
  parts.push(
    `<text x="${roundMm(x0 + 3)}" y="${roundMm(dsubY + 2.5)}" font-family="'IBM Plex Mono', monospace" font-size="1.7" font-weight="600" fill="#000000">DB25 PINS</text>`,
    `<text x="${roundMm(x0 + 3)}" y="${roundMm(dsubY + 5.6)}" font-family="'IBM Plex Mono', monospace" font-size="1.5" fill="#555555">(Face View)</text>`
  );
  // Top row: Pins 1..13
  for (let p = 1; p <= 13; p++) {
    const px = roundMm(dsubX + (p - 1) * pinPitch);
    const isNc = p === DB25_NC_PIN;
    parts.push(
      `<circle cx="${px}" cy="${roundMm(dsubY + 1.4)}" r="1.45" fill="${isNc ? "#e5e5e5" : "#ffffff"}" stroke="#000000" stroke-width="0.22"/>`,
      `<text x="${px}" y="${roundMm(dsubY + 2.0)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.45" fill="#000000">${p}</text>`
    );
  }
  // Bottom row: Pins 14..25
  for (let p = 14; p <= 25; p++) {
    const px = roundMm(dsubX + (p - 14 + 0.5) * pinPitch);
    parts.push(
      `<circle cx="${px}" cy="${roundMm(dsubY + 5.6)}" r="1.45" fill="#ffffff" stroke="#000000" stroke-width="0.22"/>`,
      `<text x="${px}" y="${roundMm(dsubY + 6.2)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="1.45" fill="#000000">${p}</text>`
    );
  }

  if (includeCropMarks) {
    parts.push(renderCropMarksSvg(x0, y0, cardW, cardH));
  }

  return {
    svg: `<g class="db25-snake-card" data-bay-id="${escapeXml(bay.id)}">${parts.join("")}</g>`,
    widthMm: cardW,
    heightMm: cardH,
  };
}

/**
 * Render a single bay strip SVG standalone (exact mm).
 */
export function renderBayStripSvg(bay, options = {}) {
  const doc = normalizePatchbayDoc({ bays: [bay] });
  return renderPrintableSheetSvg(doc, options);
}

/**
 * Render a full 1:1 exact-millimeter printable SVG sheet for all bays in a .patchbay.json document.
 */
export function renderPrintableSheetSvg(rawDoc, options = {}) {
  const doc = normalizePatchbayDoc(rawDoc);
  const paper = PAPER_SIZES_MM[options.paper] || PAPER_SIZES_MM.a4;
  const layout = options.layout === "single" ? "single" : "split";
  const colorMode = options.colorMode === "tint" ? "tint" : "mono";
  const includeRuler = options.includeRuler !== false;
  const includeCropMarks = options.includeCropMarks !== false;
  const showDb25Brackets = options.showDb25Brackets !== false;

  const marginX = 14.0;
  const marginTop = 12.0;
  const marginBottom = 14.0;

  let maxContentW = 180.0;
  const bayBlocks = [];
  let cursorY = marginTop + 15.0; // space for header

  doc.bays.forEach((bay) => {
    const geom = computeBayGeometry(bay);

    if (bay.template === "db25-snake") {
      const card = renderDb25SnakeCardSvg(bay, marginX, cursorY, { includeCropMarks, colorMode });
      maxContentW = Math.max(maxContentW, card.widthMm);
      bayBlocks.push(card.svg);
      cursorY = roundMm(cursorY + card.heightMm + 12.0);
      return;
    }

    // Bay title row
    bayBlocks.push(
      `<text x="${marginX}" y="${roundMm(cursorY)}" font-family="'Hanken Grotesk', Helvetica, sans-serif" font-size="3.4" font-weight="600" fill="#000000">${escapeXml(bay.name)}</text>`,
      `<text x="${marginX}" y="${roundMm(cursorY + 3.4)}" font-family="'IBM Plex Mono', monospace" font-size="1.95" fill="#444444">${escapeXml(BAY_TEMPLATES[bay.template].name)} | Total: ${geom.stripWidthMm.toFixed(1)} mm | Pitch: ${geom.pitchMm} mm | Mode: ${layout === "split" ? "Split Half-Strips" : "Single Continuous Strip"}</text>`
    );
    cursorY = roundMm(cursorY + 10.5);

    if (layout === "split" && geom.isSplittable) {
      const leftCols = bay.columns.slice(0, geom.leftCount);
      const rightCols = bay.columns.slice(geom.leftCount);
      const halfW = geom.halfWidthMm;
      maxContentW = Math.max(maxContentW, halfW);

      bayBlocks.push(
        renderStripSegmentSvg(
          bay,
          geom,
          {
            cols: leftCols,
            segmentWidthMm: halfW,
            xOffsetMm: 0,
            tag: `${bay.name} [LEFT HALF: CH 01-${padIndex(geom.leftCount)}]`,
            joinSide: "right",
          },
          marginX,
          cursorY,
          { colorMode, includeCropMarks, showDb25Brackets }
        )
      );
      cursorY = roundMm(cursorY + geom.stripHeightMm + 15.5);

      bayBlocks.push(
        renderStripSegmentSvg(
          bay,
          geom,
          {
            cols: rightCols,
            segmentWidthMm: halfW,
            xOffsetMm: halfW,
            tag: `${bay.name} [RIGHT HALF: CH ${padIndex(geom.leftCount + 1)}-${padIndex(geom.columns)}]`,
            joinSide: "left",
          },
          marginX,
          cursorY,
          { colorMode, includeCropMarks, showDb25Brackets }
        )
      );
      cursorY = roundMm(cursorY + geom.stripHeightMm + 16.0);
    } else {
      maxContentW = Math.max(maxContentW, geom.stripWidthMm);
      bayBlocks.push(
        renderStripSegmentSvg(
          bay,
          geom,
          {
            cols: bay.columns,
            segmentWidthMm: geom.stripWidthMm,
            xOffsetMm: 0,
            tag: `${bay.name} [FULL STRIP: CH 01-${padIndex(geom.columns)}]`,
            joinSide: null,
          },
          marginX,
          cursorY,
          { colorMode, includeCropMarks, showDb25Brackets }
        )
      );
      cursorY = roundMm(cursorY + geom.stripHeightMm + 16.0);
    }
  });

  const rulerBlockH = includeRuler ? 16.0 : 0;
  const sheetW = roundMm(Math.max(paper.widthMm, maxContentW + marginX * 2));
  const sheetH = roundMm(Math.max(paper.heightMm, cursorY + rulerBlockH + marginBottom));

  const rulerY = roundMm(sheetH - marginBottom - 9.0);
  const headerSvg = [
    `<g class="sheet-header">`,
    `<text x="${marginX}" y="${roundMm(marginTop + 3.2)}" font-family="'Hanken Grotesk', Helvetica, sans-serif" font-size="4.4" font-weight="600" fill="#000000">${escapeXml(doc.studio)} / ${escapeXml(doc.rackName)}</text>`,
    `<text x="${roundMm(sheetW - marginX)}" y="${roundMm(marginTop + 3.0)}" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="2.2" font-weight="600" fill="#000000">SCALE 1:1 (100%) | ${escapeXml(doc.revision)} | ${escapeXml(doc.updatedAt)}</text>`,
    `<line x1="${marginX}" y1="${roundMm(marginTop + 6.2)}" x2="${roundMm(sheetW - marginX)}" y2="${roundMm(marginTop + 6.2)}" stroke="#000000" stroke-width="0.3" stroke-dasharray="1.5 1.0"/>`,
    `<text x="${marginX}" y="${roundMm(marginTop + 9.4)}" font-family="'IBM Plex Mono', monospace" font-size="1.9" fill="#444444">Normaling Key: HN = Half-Normal | FN = Full-Normal | TH = Thru (Open) | PA = Parallel (Mult) | Generated by Patchbay Craft (patchbay.tapetownstudio.com)</text>`,
    `</g>`,
  ].join("");

  const rulerSvg = includeRuler
    ? [
        `<line x1="${marginX}" y1="${roundMm(rulerY - 3.5)}" x2="${roundMm(sheetW - marginX)}" y2="${roundMm(rulerY - 3.5)}" stroke="#777777" stroke-width="0.22" stroke-dasharray="1.2 1.0"/>`,
        renderCalibrationRulerSvg(marginX, rulerY, 100.0),
      ].join("")
    : "";

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${sheetW}mm" height="${sheetH}mm" viewBox="0 0 ${sheetW} ${sheetH}" data-paper="${escapeXml(paper.id)}" data-layout="${escapeXml(layout)}" data-color-mode="${escapeXml(colorMode)}">`,
    `<rect x="0" y="0" width="${sheetW}" height="${sheetH}" fill="#ffffff"/>`,
    headerSvg,
    ...bayBlocks,
    rulerSvg,
    `</svg>`,
  ].join("\n");
}

/**
 * Render an interactive full-rack visual preview SVG for the browser workbench.
 * Every column is wrapped in <g class="pb-col" data-bay-id="..." data-col="..."> for click-to-edit.
 */
export function renderInteractiveBaySvg(bay, options = {}) {
  const geom = computeBayGeometry(bay);
  const selectedCol = Number(options.selectedColumn || 1);
  const colorMode = options.colorMode === "tint" ? "tint" : "mono";

  if (bay.template === "db25-snake") {
    const w = 960;
    const h = 212;
    const padX = 20;
    const colW = (w - padX * 2) / 8;
    const parts = [
      `<rect x="0" y="0" width="${w}" height="${h}" fill="#ffffff"/>`,
      `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" fill="#ffffff" stroke="#000000" stroke-width="1.5"/>`,
      `<rect x="1" y="1" width="${w - 2}" height="30" fill="#000000"/>`,
      `<text x="16" y="21" font-family="'IBM Plex Mono', monospace" font-size="12" font-weight="600" fill="#ffffff">${escapeXml(bay.name)} | DB25 TASCAM AES59-2012 (CLICK ANY CHANNEL TO EDIT)</text>`,
      `<text x="${w - 16}" y="21" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="11" fill="#cccccc">PIN 13 = N/C</text>`,
    ];

    DB25_AES59_PINOUT.forEach((pin, idx) => {
      const col = bay.columns[idx] || { index: idx + 1, topLabel: "", bottomLabel: "", category: "spare" };
      const x = padX + idx * colW;
      const isSelected = col.index === selectedCol;
      const cat = CATEGORIES[col.category] || CATEGORIES.spare;
      const fill = isSelected ? "#000000" : colorMode === "tint" ? cat.tint : "#fafafa";
      const fg = isSelected ? "#ffffff" : "#000000";
      const muted = isSelected ? "#d4d4d4" : "#525252";

      parts.push(
        `<g class="pb-col${isSelected ? " is-selected" : ""}" data-bay-id="${escapeXml(bay.id)}" data-col="${col.index}" tabindex="0" role="button" aria-label="Edit DB25 channel ${col.index}" style="cursor:pointer;">`,
        `<rect x="${x + 2}" y="44" width="${colW - 4}" height="150" fill="${fill}" stroke="#000000" stroke-width="${isSelected ? 2.2 : 1}"/>`,
        `<text x="${x + colW / 2}" y="66" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="12" font-weight="600" fill="${fg}">CH ${pin.channel}</text>`,
        `<line x1="${x + 2}" y1="74" x2="${x + colW - 2}" y2="74" stroke="${isSelected ? "#555555" : "#cccccc"}" stroke-width="1"/>`,
        `<text x="${x + colW / 2}" y="96" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="11" font-weight="600" fill="${fg}">${escapeXml((col.topLabel || `CH ${pin.channel}`).slice(0, 13))}</text>`,
        `<text x="${x + colW / 2}" y="114" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10" fill="${muted}">${escapeXml((col.bottomLabel || cat.label).slice(0, 13))}</text>`,
        `<line x1="${x + 2}" y1="126" x2="${x + colW - 2}" y2="126" stroke="${isSelected ? "#555555" : "#cccccc"}" stroke-width="1" stroke-dasharray="3 2"/>`,
        `<text x="${x + 12}" y="146" font-family="'IBM Plex Mono', monospace" font-size="11" fill="${fg}">HOT (+): <tspan font-weight="600">${pin.hot}</tspan></text>`,
        `<text x="${x + 12}" y="165" font-family="'IBM Plex Mono', monospace" font-size="11" fill="${fg}">CLD (-): <tspan font-weight="600">${pin.cold}</tspan></text>`,
        `<text x="${x + 12}" y="184" font-family="'IBM Plex Mono', monospace" font-size="11" fill="${muted}">GND (S): <tspan font-weight="600">${pin.ground}</tspan></text>`,
        `</g>`
      );
    });

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" class="rack-preview-svg" data-bay-id="${escapeXml(bay.id)}">${parts.join("")}</svg>`;
  }

  // 19" Rack Panel Preview for trs-48 or tt-96
  const scale = 2.25; // 432 mm -> 972 px
  const panelW = Math.round(geom.stripWidthMm * scale + 56);
  const panelH = 228;
  const rackX = 28;
  const stripY = 66;
  const stripH = 96;
  const rowH = 36;
  const gutterH = 24;

  const parts = [
    `<rect x="0" y="0" width="${panelW}" height="${panelH}" fill="#ffffff"/>`,
    // Rack panel faceplate outline with ear mounting slots
    `<rect x="2" y="8" width="${panelW - 4}" height="${panelH - 16}" fill="#ffffff" stroke="#000000" stroke-width="1.6"/>`,
    // Left & right rack ear mounting ovals
    `<rect x="9" y="34" width="10" height="22" fill="#ffffff" stroke="#000000" stroke-width="1.4"/>`,
    `<rect x="9" y="172" width="10" height="22" fill="#ffffff" stroke="#000000" stroke-width="1.4"/>`,
    `<rect x="${panelW - 19}" y="34" width="10" height="22" fill="#ffffff" stroke="#000000" stroke-width="1.4"/>`,
    `<rect x="${panelW - 19}" y="172" width="10" height="22" fill="#ffffff" stroke="#000000" stroke-width="1.4"/>`,
    // Row tags on left
    `<text x="${rackX + 4}" y="26" font-family="'IBM Plex Mono', monospace" font-size="10.5" font-weight="600" fill="#000000">${escapeXml(bay.name)} | ${geom.columns}x2 (${geom.stripWidthMm.toFixed(1)} mm, ${geom.pitchMm} mm pitch)</text>`,
    `<text x="${panelW - rackX - 4}" y="26" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="10" fill="#525252">TOP = OUTPUTS (SEND) / BOTTOM = INPUTS (RETURN)</text>`,
  ];

  // Center split divider for TT-96 banks
  if (geom.banks === 2) {
    const midX = Math.round(rackX + geom.halfWidthMm * scale);
    parts.push(
      `<line x1="${midX}" y1="36" x2="${midX}" y2="${panelH - 18}" stroke="#000000" stroke-width="1" stroke-dasharray="4 3"/>`,
      `<text x="${midX}" y="52" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="9" fill="#525252">A | B</text>`
    );
  }

  const isTT = geom.columns === 48;
  const jackR = isTT ? 5.2 : 9.0;

  bay.columns.forEach((col) => {
    const cx = roundMm(rackX + geom.columnCentersMm[col.index - 1] * scale);
    const cellW = roundMm(geom.pitchMm * scale);
    const cellX = roundMm(cx - cellW / 2);
    const isSelected = col.index === selectedCol;
    const cat = CATEGORIES[col.category] || CATEGORIES.spare;
    const norm = NORMALING_MODES[col.normaling] || NORMALING_MODES["half-normal"];

    const cellFill = isSelected
      ? "#000000"
      : colorMode === "tint"
        ? cat.tint
        : col.category === "spare"
          ? "#ffffff"
          : cat.monoShade;
    const fg = isSelected ? "#ffffff" : "#000000";
    const gutterFill = isSelected ? "#222222" : "#f2f2f2";

    const topShort = (col.topLabel || "").trim();
    const botShort = (col.bottomLabel || "").trim();
    const maxCh = isTT ? 5 : 9;
    const clip = (s) => (s.length > maxCh ? s.slice(0, maxCh) : s);

    parts.push(
      `<g class="pb-col${isSelected ? " is-selected" : ""}" data-bay-id="${escapeXml(bay.id)}" data-col="${col.index}" tabindex="0" role="button" aria-label="Column ${col.index}: ${escapeXml(topShort || "Empty")} to ${escapeXml(botShort || "Empty")}" style="cursor:pointer;">`,
      // Top Jack (Output)
      `<circle cx="${cx}" cy="46" r="${jackR}" fill="${isSelected ? "#000000" : "#ffffff"}" stroke="#000000" stroke-width="1.4"/>`,
      `<circle cx="${cx}" cy="46" r="${roundMm(jackR * 0.44)}" fill="${isSelected ? "#ffffff" : "#000000"}"/>`,
      // Label strip cells
      `<rect x="${cellX}" y="${stripY}" width="${cellW}" height="${rowH}" fill="${cellFill}" stroke="#000000" stroke-width="${isSelected ? 1.8 : 0.8}"/>`,
      `<rect x="${cellX}" y="${stripY + rowH}" width="${cellW}" height="${gutterH}" fill="${gutterFill}" stroke="#000000" stroke-width="${isSelected ? 1.8 : 0.8}"/>`,
      `<rect x="${cellX}" y="${stripY + rowH + gutterH}" width="${cellW}" height="${rowH}" fill="${cellFill}" stroke="#000000" stroke-width="${isSelected ? 1.8 : 0.8}"/>`,
      // Top label
      `<text x="${cx}" y="${stripY + 22}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${isTT ? 6.5 : 8.5}" font-weight="600" fill="${fg}">${escapeXml(clip(topShort))}</text>`,
      // Gutter index + normaling code
      `<text x="${cx}" y="${stripY + rowH + (isTT ? 11 : 10)}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${isTT ? 7 : 8.5}" font-weight="600" fill="${fg}">${padIndex(col.index)}</text>`,
      `<text x="${cx}" y="${stripY + rowH + 20}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${isTT ? 6 : 7.5}" fill="${isSelected ? "#dddddd" : "#444444"}">${norm.code}</text>`,
      // Bottom label
      `<text x="${cx}" y="${stripY + rowH + gutterH + 22}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="${isTT ? 6.5 : 8.5}" fill="${fg}">${escapeXml(clip(botShort))}</text>`,
      // Bottom Jack (Input)
      `<circle cx="${cx}" cy="184" r="${jackR}" fill="${isSelected ? "#000000" : "#ffffff"}" stroke="#000000" stroke-width="1.4"/>`,
      `<circle cx="${cx}" cy="184" r="${roundMm(jackR * 0.44)}" fill="${isSelected ? "#ffffff" : "#000000"}"/>`,
      `</g>`
    );
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${panelW} ${panelH}" class="rack-preview-svg" data-bay-id="${escapeXml(bay.id)}">${parts.join("")}</svg>`;
}
