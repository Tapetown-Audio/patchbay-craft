/**
 * @tapetown-audio/patchbay-craft: Pure JS Signal-Flow & Normaling Diagram SVG
 * generator and DB25 Tascam AES59 Pinout Reference extractor/renderer.
 * Zero external dependencies. MIT License.
 */

import {
  CATEGORIES,
  DB25_AES59_PINOUT,
  DB25_NC_PIN,
  NORMALING_MODES,
  normalizePatchbayDoc,
} from "./schema.js";
import { escapeXml, padIndex } from "./strip-svg.js";

const CHAIN_GROUPS = Object.freeze([
  { id: "tracking", title: "Tie Lines & Preamps", categories: ["mic-tie", "preamp"] },
  { id: "mix-bus", title: "Analog Bus, Dynamics, EQ & Tape", categories: ["console", "dynamics", "eq", "tape"] },
  { id: "converters", title: "Converters & DAW I/O", categories: ["converter"] },
  { id: "fx-aux", title: "FX Sends, Reverb, Delay & Aux / Cue", categories: ["fx", "aux"] },
  { id: "other", title: "Utility, Mults & Unassigned", categories: ["spare"] },
]);

/**
 * Extract grouped normalled signal chains and summary statistics from a patchbay document.
 */
export function extractSignalChains(rawDoc) {
  const doc = normalizePatchbayDoc(rawDoc);
  const stats = {
    totalBays: doc.bays.length,
    totalColumns: 0,
    activeColumns: 0,
    spareColumns: 0,
    halfNormal: 0,
    fullNormal: 0,
    thru: 0,
    parallel: 0,
  };

  const groupsMap = new Map();
  CHAIN_GROUPS.forEach((g) => {
    groupsMap.set(g.id, {
      id: g.id,
      title: g.title,
      connections: [],
    });
  });

  doc.bays.forEach((bay) => {
    bay.columns.forEach((col) => {
      stats.totalColumns++;
      const top = col.topLabel.trim();
      const bottom = col.bottomLabel.trim();
      const hasSignal = top.length > 0 || bottom.length > 0;

      if (!hasSignal && col.category === "spare") {
        stats.spareColumns++;
        return;
      }

      stats.activeColumns++;
      if (col.normaling === "half-normal") stats.halfNormal++;
      else if (col.normaling === "full-normal") stats.fullNormal++;
      else if (col.normaling === "thru") stats.thru++;
      else if (col.normaling === "parallel") stats.parallel++;

      const targetGroup =
        CHAIN_GROUPS.find((g) => g.categories.includes(col.category)) || CHAIN_GROUPS[CHAIN_GROUPS.length - 1];

      groupsMap.get(targetGroup.id).connections.push({
        bayId: bay.id,
        bayName: bay.name,
        template: bay.template,
        index: col.index,
        topLabel: top || "(Unlabeled Out)",
        bottomLabel: bottom || "(Unlabeled In)",
        normaling: col.normaling,
        normalingCode: (NORMALING_MODES[col.normaling] || NORMALING_MODES["half-normal"]).code,
        category: col.category,
        categoryLabel: (CATEGORIES[col.category] || CATEGORIES.spare).label,
        db25Group: col.db25Group,
      });
    });
  });

  const groups = Array.from(groupsMap.values()).filter((g) => g.connections.length > 0);
  return { doc, stats, groups };
}

/**
 * Extract all DB25 looms referenced across bays (both db25Group tags and db25-snake bays)
 * and bind each channel 1..8 to exact Tascam AES59 pins.
 */
export function extractDb25Looms(rawDoc) {
  const doc = normalizePatchbayDoc(rawDoc);
  const loomsMap = new Map();

  doc.bays.forEach((bay) => {
    if (bay.template === "db25-snake") {
      const key = `${bay.id}::${bay.name}`;
      const channels = DB25_AES59_PINOUT.map((pin, idx) => {
        const col = bay.columns[idx] || { index: idx + 1, topLabel: "", bottomLabel: "", category: "spare" };
        return {
          channel: pin.channel,
          hotPin: pin.hot,
          coldPin: pin.cold,
          groundPin: pin.ground,
          bayName: bay.name,
          bayIndex: col.index,
          topLabel: col.topLabel || `CH ${pin.channel}`,
          bottomLabel: col.bottomLabel || "",
          category: col.category,
        };
      });
      loomsMap.set(key, {
        name: bay.name,
        bayName: bay.name,
        bayId: bay.id,
        ncPin: DB25_NC_PIN,
        channels,
      });
      return;
    }

    // Group columns that share a non-empty db25Group label within this bay
    const byGroup = new Map();
    bay.columns.forEach((col) => {
      const g = (col.db25Group || "").trim();
      if (!g) return;
      if (!byGroup.has(g)) byGroup.set(g, []);
      byGroup.get(g).push(col);
    });

    byGroup.forEach((cols, groupName) => {
      // Chunk into 8-channel DB25 connectors if more than 8 jacks share one name
      for (let offset = 0; offset < cols.length; offset += 8) {
        const chunk = cols.slice(offset, offset + 8);
        const suffix = cols.length > 8 ? ` (Part ${Math.floor(offset / 8) + 1})` : "";
        const loomTitle = `${groupName}${suffix}`;
        const key = `${bay.id}::${loomTitle}`;
        const channels = DB25_AES59_PINOUT.map((pin, idx) => {
          const col = chunk[idx];
          return {
            channel: pin.channel,
            hotPin: pin.hot,
            coldPin: pin.cold,
            groundPin: pin.ground,
            bayName: bay.name,
            bayIndex: col ? col.index : null,
            topLabel: col ? col.topLabel || "(Open)" : "(Unused)",
            bottomLabel: col ? col.bottomLabel || "(Open)" : "(Unused)",
            category: col ? col.category : "spare",
          };
        });
        loomsMap.set(key, {
          name: loomTitle,
          bayName: bay.name,
          bayId: bay.id,
          ncPin: DB25_NC_PIN,
          channels,
        });
      }
    });
  });

  return Array.from(loomsMap.values());
}

/**
 * Draw horizontal normaling connector graphic between source box and destination box in the flow diagram.
 */
function renderFlowConnectorSvg(normaling, x1, x2, y) {
  const midX = (x1 + x2) / 2;
  const parts = [];

  if (normaling === "half-normal") {
    // Solid line from Source -> Destination, with tap node & upward jack branch showing non-breaking split
    parts.push(
      `<line x1="${x1}" y1="${y}" x2="${x2 - 5}" y2="${y}" stroke="#000000" stroke-width="1.5"/>`,
      `<polygon points="${x2},${y} ${x2 - 7},${y - 4} ${x2 - 7},${y + 4}" fill="#000000"/>`,
      `<circle cx="${midX - 24}" cy="${y}" r="3" fill="#000000"/>`,
      `<line x1="${midX - 24}" y1="${y}" x2="${midX - 24}" y2="${y - 9}" stroke="#000000" stroke-width="1.2"/>`,
      `<rect x="${midX - 10}" y="${y - 9}" width="32" height="18" fill="#ffffff" stroke="#000000" stroke-width="1"/>`,
      `<text x="${midX + 6}" y="${y + 4}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">HN</text>`
    );
  } else if (normaling === "full-normal") {
    // Solid line with switch break bar & badge FN
    parts.push(
      `<line x1="${x1}" y1="${y}" x2="${x2 - 5}" y2="${y}" stroke="#000000" stroke-width="1.5"/>`,
      `<polygon points="${x2},${y} ${x2 - 7},${y - 4} ${x2 - 7},${y + 4}" fill="#000000"/>`,
      `<circle cx="${midX - 28}" cy="${y}" r="3" fill="#ffffff" stroke="#000000" stroke-width="1.3"/>`,
      `<circle cx="${midX + 28}" cy="${y}" r="3" fill="#ffffff" stroke="#000000" stroke-width="1.3"/>`,
      `<rect x="${midX - 16}" y="${y - 9}" width="32" height="18" fill="#000000" stroke="#000000" stroke-width="1"/>`,
      `<text x="${midX}" y="${y + 4}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#ffffff">FN</text>`
    );
  } else if (normaling === "parallel") {
    // Double parallel line & badge PA
    parts.push(
      `<line x1="${x1}" y1="${y - 2}" x2="${x2}" y2="${y - 2}" stroke="#000000" stroke-width="1.2"/>`,
      `<line x1="${x1}" y1="${y + 2}" x2="${x2}" y2="${y + 2}" stroke="#000000" stroke-width="1.2"/>`,
      `<rect x="${midX - 16}" y="${y - 9}" width="32" height="18" fill="#f2f2f2" stroke="#000000" stroke-width="1"/>`,
      `<text x="${midX}" y="${y + 4}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">PA</text>`
    );
  } else {
    // Thru (broken dashed line with open switch gap)
    parts.push(
      `<line x1="${x1}" y1="${y}" x2="${midX - 22}" y2="${y}" stroke="#737373" stroke-width="1.2" stroke-dasharray="4 3"/>`,
      `<line x1="${midX + 22}" y1="${y}" x2="${x2}" y2="${y}" stroke="#737373" stroke-width="1.2" stroke-dasharray="4 3"/>`,
      `<rect x="${midX - 16}" y="${y - 9}" width="32" height="18" fill="#ffffff" stroke="#737373" stroke-width="1" stroke-dasharray="3 2"/>`,
      `<text x="${midX}" y="${y + 4}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10" fill="#525252">TH</text>`
    );
  }

  return `<g class="flow-link" data-normaling="${escapeXml(normaling)}">${parts.join("")}</g>`;
}

/**
 * Render the complete Signal-Flow & Normaling Diagram SVG (plus optional embedded DB25 pinout reference).
 */
export function renderSignalFlowSvg(rawDoc, options = {}) {
  const { doc, stats, groups } = extractSignalChains(rawDoc);
  const looms = extractDb25Looms(doc);
  const colorMode = options.colorMode === "tint" ? "tint" : "mono";
  const includeDb25 = options.includeDb25 !== false && looms.length > 0;

  const width = 940;
  const padX = 24;
  const rowH = 30;
  const groupHeaderH = 30;
  const groupGap = 16;

  // Compute total height
  let y = 96; // Header + legend
  groups.forEach((g) => {
    y += groupHeaderH + g.connections.length * rowH + groupGap;
  });
  if (groups.length === 0) {
    y += 60;
  }

  const db25StartY = y + 10;
  if (includeDb25) {
    y += 42; // DB25 section title
    looms.forEach(() => {
      y += 28 + 24 + 8 * 22 + 18;
    });
  }
  const height = Math.max(240, y + 24);

  const parts = [
    `<rect x="0" y="0" width="${width}" height="${height}" fill="#ffffff"/>`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="#000000" stroke-width="1.2"/>`,
    // Header
    `<text x="${padX}" y="30" font-family="'Hanken Grotesk', Helvetica, sans-serif" font-size="20" font-weight="600" fill="#000000">${escapeXml(doc.studio)} / ${escapeXml(doc.rackName)}: Normalled Signal Flow</text>`,
    `<text x="${width - padX}" y="28" text-anchor="end" font-family="'IBM Plex Mono', monospace" font-size="11" fill="#525252">${escapeXml(doc.revision)} | ${escapeXml(doc.updatedAt)}</text>`,
    `<line x1="${padX}" y1="42" x2="${width - padX}" y2="42" stroke="#737373" stroke-width="1" stroke-dasharray="4 3"/>`,
    // Stats + Legend bar
    `<text x="${padX}" y="62" font-family="'IBM Plex Mono', monospace" font-size="11" fill="#000000">ACTIVE: <tspan font-weight="600">${stats.activeColumns}</tspan> | HN (Half-Norm): <tspan font-weight="600">${stats.halfNormal}</tspan> | FN (Full-Norm): <tspan font-weight="600">${stats.fullNormal}</tspan> | TH (Thru): <tspan font-weight="600">${stats.thru}</tspan> | PA (Parallel): <tspan font-weight="600">${stats.parallel}</tspan></text>`,
    `<text x="${padX}" y="80" font-family="'IBM Plex Mono', monospace" font-size="10.5" fill="#525252">LEFT: TOP ROW (OUTPUT / SEND)  --->  CENTER: NORMALING SWITCH  --->  RIGHT: BOTTOM ROW (INPUT / RETURN)</text>`,
  ];

  let curY = 96;
  const colLeftX = padX;
  const idxColW = 54;
  const srcX = colLeftX + idxColW + 8;
  const boxW = 290;
  const linkX1 = srcX + boxW;
  const linkX2 = linkX1 + 148;
  const dstX = linkX2;
  const loomTagX = dstX + boxW + 10;

  if (groups.length === 0) {
    parts.push(
      `<text x="${padX}" y="${curY + 24}" font-family="'IBM Plex Mono', monospace" font-size="12" fill="#525252">No active labeled channels yet. Edit top/bottom jack labels to generate the signal-flow schematic.</text>`
    );
  } else {
    groups.forEach((group) => {
      parts.push(
        `<g class="flow-group" data-group="${escapeXml(group.id)}">`,
        `<rect x="${padX}" y="${curY}" width="${width - padX * 2}" height="24" fill="#000000"/>`,
        `<text x="${padX + 10}" y="${curY + 16}" font-family="'IBM Plex Mono', monospace" font-size="11" font-weight="600" fill="#ffffff">${escapeXml(group.title.toUpperCase())} (${group.connections.length})</text>`
      );
      curY += groupHeaderH;

      group.connections.forEach((conn) => {
        const cat = CATEGORIES[conn.category] || CATEGORIES.spare;
        const fill = colorMode === "tint" ? cat.tint : "#fafafa";
        const cy = curY + 11;

        parts.push(
          `<g class="flow-row" data-bay-id="${escapeXml(conn.bayId)}" data-col="${conn.index}">`,
          // Channel tag
          `<rect x="${colLeftX}" y="${curY}" width="${idxColW}" height="22" fill="#f2f2f2" stroke="#000000" stroke-width="0.9"/>`,
          `<text x="${colLeftX + idxColW / 2}" y="${curY + 15}" text-anchor="middle" font-family="'IBM Plex Mono', monospace" font-size="10.5" font-weight="600" fill="#000000">#${padIndex(conn.index)}</text>`,
          // Source box (Top Row)
          `<rect x="${srcX}" y="${curY}" width="${boxW}" height="22" fill="${fill}" stroke="#000000" stroke-width="0.9"/>`,
          `<text x="${srcX + 8}" y="${curY + 15}" font-family="'IBM Plex Mono', monospace" font-size="11" font-weight="600" fill="#000000">${escapeXml(conn.topLabel)}</text>`,
          // Normaling link
          renderFlowConnectorSvg(conn.normaling, linkX1, linkX2, cy),
          // Destination box (Bottom Row)
          `<rect x="${dstX}" y="${curY}" width="${boxW}" height="22" fill="${fill}" stroke="#000000" stroke-width="0.9"/>`,
          `<text x="${dstX + 8}" y="${curY + 15}" font-family="'IBM Plex Mono', monospace" font-size="11" fill="#000000">${escapeXml(conn.bottomLabel)}</text>`,
          // Optional DB25 loom tag or category badge
          `<text x="${loomTagX}" y="${curY + 15}" font-family="'IBM Plex Mono', monospace" font-size="9.5" fill="#525252">${escapeXml((conn.db25Group || cat.code).slice(0, 18))}</text>`,
          `</g>`
        );
        curY += rowH;
      });

      parts.push(`</g>`);
      curY += groupGap;
    });
  }

  // DB25 AES59 Pinout Reference Section
  if (includeDb25) {
    let py = db25StartY;
    parts.push(
      `<line x1="${padX}" y1="${py}" x2="${width - padX}" y2="${py}" stroke="#000000" stroke-width="1" stroke-dasharray="4 3"/>`,
      `<text x="${padX}" y="${py + 24}" font-family="'Hanken Grotesk', Helvetica, sans-serif" font-size="16" font-weight="600" fill="#000000">DB25 Tascam AES59-2012 Loom Pinout Reference (Pin 13 = N/C)</text>`
    );
    py += 38;

    looms.forEach((loom) => {
      parts.push(
        `<g class="db25-loom-table" data-loom="${escapeXml(loom.name)}">`,
        `<rect x="${padX}" y="${py}" width="${width - padX * 2}" height="24" fill="#000000"/>`,
        `<text x="${padX + 10}" y="${py + 16}" font-family="'IBM Plex Mono', monospace" font-size="11" font-weight="600" fill="#ffffff">${escapeXml(loom.name)} (${escapeXml(loom.bayName)})</text>`
      );
      py += 24;

      // Table column headers
      parts.push(
        `<rect x="${padX}" y="${py}" width="${width - padX * 2}" height="22" fill="#f2f2f2" stroke="#000000" stroke-width="0.9"/>`,
        `<text x="${padX + 10}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">DB25 CH</text>`,
        `<text x="${padX + 86}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">BAY JACK</text>`,
        `<text x="${padX + 174}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">TOP (OUTPUT)</text>`,
        `<text x="${padX + 414}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">BOTTOM (INPUT)</text>`,
        `<text x="${padX + 662}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">HOT (+)</text>`,
        `<text x="${padX + 738}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">COLD (-)</text>`,
        `<text x="${padX + 816}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10" font-weight="600" fill="#000000">GND (S)</text>`
      );
      py += 22;

      loom.channels.forEach((ch, idx) => {
        const bg = idx % 2 === 0 ? "#ffffff" : "#fafafa";
        parts.push(
          `<rect x="${padX}" y="${py}" width="${width - padX * 2}" height="22" fill="${bg}" stroke="#d4d4d4" stroke-width="0.8"/>`,
          `<text x="${padX + 10}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" font-weight="600" fill="#000000">CH ${ch.channel}</text>`,
          `<text x="${padX + 86}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" fill="#525252">${ch.bayIndex ? `#${padIndex(ch.bayIndex)}` : "-"}</text>`,
          `<text x="${padX + 174}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" fill="#000000">${escapeXml(ch.topLabel.slice(0, 26))}</text>`,
          `<text x="${padX + 414}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" fill="#000000">${escapeXml(ch.bottomLabel.slice(0, 26))}</text>`,
          `<text x="${padX + 662}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" font-weight="600" fill="#000000">Pin ${ch.hotPin}</text>`,
          `<text x="${padX + 738}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" font-weight="600" fill="#000000">Pin ${ch.coldPin}</text>`,
          `<text x="${padX + 816}" y="${py + 15}" font-family="'IBM Plex Mono', monospace" font-size="10.5" fill="#525252">Pin ${ch.groundPin}</text>`
        );
        py += 22;
      });
      parts.push(`</g>`);
      py += 18;
    });
  }

  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="signal-flow-svg">`,
    ...parts,
    `</svg>`,
  ].join("\n");
}
