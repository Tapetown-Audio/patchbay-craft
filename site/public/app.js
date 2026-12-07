/**
 * Patchbay Craft interactive browser workbench.
 * Imports zero-dependency ESM modules from ./core/ (synced via site/build.mjs).
 * Runs 100% locally in the browser. Zero uploads, zero accounts.
 */

import {
  BAY_TEMPLATES,
  CATEGORIES,
  CATEGORY_IDS,
  DB25_AES59_PINOUT,
  NORMALING_MODES,
  computeBayGeometry,
  createEmptyBay,
  exportPatchbayCsv,
  extractDb25Looms,
  extractSignalChains,
  getPreset,
  importPatchbayCsv,
  normalizePatchbayDoc,
  padIndex,
  renderInteractiveBaySvg,
  renderPrintableSheetSvg,
  renderSignalFlowSvg,
  validatePatchbayDoc,
} from "./core/index.js";

const state = {
  doc: getPreset("hybrid-mix-48"),
  activePreset: "hybrid-mix-48",
  activeBayIndex: 0,
  selectedCol: 1,
  activeView: "table", // "table" | "flow" | "sheet"
  printOptions: {
    paper: "a4",
    layout: "split",
    colorMode: "mono",
  },
};

const $ = (id) => document.getElementById(id);

function getActiveBay() {
  if (state.activeBayIndex >= state.doc.bays.length) {
    state.activeBayIndex = Math.max(0, state.doc.bays.length - 1);
  }
  return state.doc.bays[state.activeBayIndex];
}

function getSelectedColumn() {
  const bay = getActiveBay();
  if (state.selectedCol < 1 || state.selectedCol > bay.columns.length) {
    state.selectedCol = 1;
  }
  return bay.columns[state.selectedCol - 1];
}

function setStatus(msg) {
  const el = $("status-message");
  if (el) el.textContent = msg;
}

function showError(msg) {
  const box = $("error-box");
  const txt = $("error-text");
  if (!box || !txt) return;
  if (!msg) {
    box.hidden = true;
    txt.textContent = "";
  } else {
    txt.textContent = msg;
    box.hidden = false;
  }
}

function slugify(str) {
  return (
    String(str || "patchbay")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "patchbay"
  );
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function populateCategorySelects() {
  const colCat = $("col-cat-select");
  const bulkCat = $("bulk-cat");
  colCat.innerHTML = "";
  bulkCat.innerHTML = '<option value="">Keep Category</option>';
  CATEGORY_IDS.forEach((id) => {
    const c = CATEGORIES[id];
    const opt1 = document.createElement("option");
    opt1.value = id;
    opt1.textContent = `${c.code}: ${c.label}`;
    colCat.appendChild(opt1);

    const opt2 = document.createElement("option");
    opt2.value = id;
    opt2.textContent = `Set ${c.label}`;
    bulkCat.appendChild(opt2);
  });
}

function syncMetaInputs() {
  $("meta-studio").value = state.doc.studio;
  $("meta-rack").value = state.doc.rackName;
  $("meta-rev").value = state.doc.revision;
  $("meta-date").value = state.doc.updatedAt;
}

function renderBayTabs() {
  const container = $("bay-tabs");
  container.innerHTML = "";
  state.doc.bays.forEach((bay, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab-btn";
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", idx === state.activeBayIndex ? "true" : "false");
    const tpl = BAY_TEMPLATES[bay.template];
    btn.textContent = `${idx + 1}. ${bay.name} (${tpl.shortName})`;
    btn.addEventListener("click", () => {
      state.activeBayIndex = idx;
      state.selectedCol = 1;
      renderAll();
    });
    container.appendChild(btn);
  });

  $("remove-bay-btn").disabled = state.doc.bays.length <= 1;
}

function syncBayConfigInputs() {
  const bay = getActiveBay();
  const geom = computeBayGeometry(bay);
  $("bay-name-input").value = bay.name;
  $("bay-template-select").value = bay.template;
  $("bay-pitch-input").value = bay.pitchMm;
  $("bay-height-input").value = bay.stripHeightMm;

  const splitNote = geom.isSplittable
    ? `2x ${geom.halfWidthMm.toFixed(1)} mm half-strips`
    : `8-channel AES59 card`;
  $("geom-readout").textContent = `${geom.stripWidthMm.toFixed(1)} mm total | ${splitNote} | ${geom.pitchMm} mm pitch | ${geom.columns} cols`;

  // Keep bulk range max accurate
  $("bulk-from").max = String(bay.columns.length);
  $("bulk-to").max = String(bay.columns.length);
  if (Number($("bulk-to").value) > bay.columns.length) {
    $("bulk-to").value = String(bay.columns.length);
  }
}

function renderRackPreview() {
  const bay = getActiveBay();
  const mount = $("rack-preview-mount");
  mount.innerHTML = renderInteractiveBaySvg(bay, {
    selectedColumn: state.selectedCol,
    colorMode: state.printOptions.colorMode,
  });

  mount.querySelectorAll(".pb-col").forEach((el) => {
    const selectThis = () => {
      const colNum = Number.parseInt(el.getAttribute("data-col") || "1", 10);
      if (Number.isInteger(colNum)) {
        state.selectedCol = colNum;
        renderRackPreview();
        syncInspectorInputs();
        highlightTableRow();
      }
    };
    el.addEventListener("click", selectThis);
    el.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        selectThis();
      }
    });
  });
}

function syncInspectorInputs() {
  const bay = getActiveBay();
  const col = getSelectedColumn();
  const pinInfo = bay.template === "db25-snake" ? DB25_AES59_PINOUT[col.index - 1] : null;
  const extra = pinInfo ? ` (DB25 Hot: Pin ${pinInfo.hot}, Cold: Pin ${pinInfo.cold}, Gnd: Pin ${pinInfo.ground})` : "";
  $("inspector-title").textContent = `Selected Jack Column #${padIndex(col.index)} of ${bay.columns.length}${extra}`;
  $("col-top-input").value = col.topLabel;
  $("col-bottom-input").value = col.bottomLabel;
  $("col-norm-select").value = col.normaling;
  $("col-cat-select").value = col.category;
  $("col-db25-input").value = col.db25Group;
}

function highlightTableRow() {
  const tbody = $("channel-tbody");
  tbody.querySelectorAll("tr").forEach((tr) => {
    const c = Number.parseInt(tr.getAttribute("data-col") || "0", 10);
    tr.classList.toggle("is-selected", c === state.selectedCol);
  });
}

function renderChannelTable() {
  const bay = getActiveBay();
  const tbody = $("channel-tbody");
  tbody.innerHTML = "";

  const normOptionsHtml = Object.values(NORMALING_MODES)
    .map((m) => `<option value="${m.id}">${m.code}: ${m.shortLabel}</option>`)
    .join("");

  const catOptionsHtml = CATEGORY_IDS.map((id) => {
    const c = CATEGORIES[id];
    return `<option value="${id}">${c.label}</option>`;
  }).join("");

  bay.columns.forEach((col) => {
    const tr = document.createElement("tr");
    tr.setAttribute("data-col", String(col.index));
    if (col.index === state.selectedCol) tr.classList.add("is-selected");

    // Col index
    const tdIdx = document.createElement("td");
    tdIdx.className = "idx-cell num";
    tdIdx.textContent = padIndex(col.index);
    tdIdx.title = "Select column";
    tdIdx.addEventListener("click", () => {
      state.selectedCol = col.index;
      renderRackPreview();
      syncInspectorInputs();
      highlightTableRow();
    });
    tr.appendChild(tdIdx);

    // Top label
    const tdTop = document.createElement("td");
    const inTop = document.createElement("input");
    inTop.type = "text";
    inTop.className = "cell-input";
    inTop.maxLength = 48;
    inTop.value = col.topLabel;
    inTop.setAttribute("aria-label", `Channel ${col.index} Top Output label`);
    inTop.addEventListener("focus", () => selectColumnQuietly(col.index));
    inTop.addEventListener("input", () => {
      col.topLabel = inTop.value;
      onCellEdited(col.index);
    });
    tdTop.appendChild(inTop);
    tr.appendChild(tdTop);

    // Bottom label
    const tdBot = document.createElement("td");
    const inBot = document.createElement("input");
    inBot.type = "text";
    inBot.className = "cell-input";
    inBot.maxLength = 48;
    inBot.value = col.bottomLabel;
    inBot.setAttribute("aria-label", `Channel ${col.index} Bottom Input label`);
    inBot.addEventListener("focus", () => selectColumnQuietly(col.index));
    inBot.addEventListener("input", () => {
      col.bottomLabel = inBot.value;
      onCellEdited(col.index);
    });
    tdBot.appendChild(inBot);
    tr.appendChild(tdBot);

    // Normaling
    const tdNorm = document.createElement("td");
    const selNorm = document.createElement("select");
    selNorm.className = "cell-select";
    selNorm.innerHTML = normOptionsHtml;
    selNorm.value = col.normaling;
    selNorm.setAttribute("aria-label", `Channel ${col.index} Normaling mode`);
    selNorm.addEventListener("focus", () => selectColumnQuietly(col.index));
    selNorm.addEventListener("change", () => {
      col.normaling = selNorm.value;
      onCellEdited(col.index);
    });
    tdNorm.appendChild(selNorm);
    tr.appendChild(tdNorm);

    // Category
    const tdCat = document.createElement("td");
    const selCat = document.createElement("select");
    selCat.className = "cell-select";
    selCat.innerHTML = catOptionsHtml;
    selCat.value = col.category;
    selCat.setAttribute("aria-label", `Channel ${col.index} Category`);
    selCat.addEventListener("focus", () => selectColumnQuietly(col.index));
    selCat.addEventListener("change", () => {
      col.category = selCat.value;
      onCellEdited(col.index);
    });
    tdCat.appendChild(selCat);
    tr.appendChild(tdCat);

    // DB25 Loom
    const tdLoom = document.createElement("td");
    const inLoom = document.createElement("input");
    inLoom.type = "text";
    inLoom.className = "cell-input";
    inLoom.maxLength = 40;
    inLoom.value = col.db25Group;
    inLoom.setAttribute("aria-label", `Channel ${col.index} DB25 Loom`);
    inLoom.addEventListener("focus", () => selectColumnQuietly(col.index));
    inLoom.addEventListener("input", () => {
      col.db25Group = inLoom.value;
      onCellEdited(col.index);
    });
    tdLoom.appendChild(inLoom);
    tr.appendChild(tdLoom);

    tbody.appendChild(tr);
  });
}

function selectColumnQuietly(colIndex) {
  if (state.selectedCol === colIndex) return;
  state.selectedCol = colIndex;
  renderRackPreview();
  syncInspectorInputs();
  highlightTableRow();
}

function onCellEdited(colIndex) {
  state.selectedCol = colIndex;
  renderRackPreview();
  syncInspectorInputs();
  renderStats();
  if (state.activeView === "flow") renderFlowView();
  if (state.activeView === "sheet") renderSheetPreview();
}

function updateRowInTable(colIndex) {
  const bay = getActiveBay();
  const col = bay.columns[colIndex - 1];
  const tr = $("channel-tbody").querySelector(`tr[data-col="${colIndex}"]`);
  if (!tr || !col) return;
  const inputs = tr.querySelectorAll("input");
  const selects = tr.querySelectorAll("select");
  if (inputs[0]) inputs[0].value = col.topLabel;
  if (inputs[1]) inputs[1].value = col.bottomLabel;
  if (inputs[2]) inputs[2].value = col.db25Group;
  if (selects[0]) selects[0].value = col.normaling;
  if (selects[1]) selects[1].value = col.category;
}

function renderStats() {
  const { stats } = extractSignalChains(state.doc);
  $("stats-summary").textContent = `${stats.totalBays} bay${stats.totalBays === 1 ? "" : "s"} | ${stats.activeColumns}/${stats.totalColumns} active | HN: ${stats.halfNormal}, FN: ${stats.fullNormal}, TH: ${stats.thru}, PA: ${stats.parallel}`;
}

function renderFlowView() {
  const { stats } = extractSignalChains(state.doc);
  $("flow-stats-strip").innerHTML = [
    `<span>Active Columns: <strong>${stats.activeColumns}</strong> / ${stats.totalColumns}</span>`,
    `<span>Half-Normal (HN): <strong>${stats.halfNormal}</strong></span>`,
    `<span>Full-Normal (FN): <strong>${stats.fullNormal}</strong></span>`,
    `<span>Thru (TH): <strong>${stats.thru}</strong></span>`,
    `<span>Parallel (PA): <strong>${stats.parallel}</strong></span>`,
  ].join("");

  $("flow-svg-mount").innerHTML = renderSignalFlowSvg(state.doc, {
    colorMode: state.printOptions.colorMode,
    includeDb25: false, // Render interactive HTML DB25 table right below for easy reading & copying
  });

  renderDb25Tables();
}

function renderDb25Tables() {
  const looms = extractDb25Looms(state.doc);
  const mount = $("db25-tables-mount");
  mount.innerHTML = "";

  if (looms.length === 0) {
    // Always show the standard 8-channel Tascam AES59 reference card so engineers have the pinout handy
    const note = document.createElement("p");
    note.className = "xs muted";
    note.style.marginBottom = "10px";
    note.textContent = "No DB25 loom labels assigned yet. Standard 8-channel Tascam AES59-2012 pinout reference shown below:";
    mount.appendChild(note);

    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    wrap.innerHTML = `
      <table class="spec-table">
        <thead>
          <tr><th>DB25 Channel</th><th>Hot (+)</th><th>Cold (-)</th><th>Ground / Shield</th></tr>
        </thead>
        <tbody>
          ${DB25_AES59_PINOUT.map(
            (p) =>
              `<tr><td><strong>CH ${p.channel}</strong></td><td class="num">Pin ${p.hot}</td><td class="num">Pin ${p.cold}</td><td class="num">Pin ${p.ground}</td></tr>`
          ).join("")}
        </tbody>
      </table>`;
    mount.appendChild(wrap);
    return;
  }

  looms.forEach((loom) => {
    const title = document.createElement("p");
    title.className = "xs ink";
    title.style.margin = "12px 0 6px";
    title.innerHTML = `<strong>${escapeHtml(loom.name)}</strong> <span class="muted">(${escapeHtml(loom.bayName)})</span>`;
    mount.appendChild(title);

    const wrap = document.createElement("div");
    wrap.className = "table-wrap";
    wrap.innerHTML = `
      <table class="spec-table">
        <thead>
          <tr><th>DB25 Ch</th><th>Bay Jack</th><th>Top (Output)</th><th>Bottom (Input)</th><th>Hot (+)</th><th>Cold (-)</th><th>Gnd (S)</th></tr>
        </thead>
        <tbody>
          ${loom.channels
            .map(
              (ch) => `<tr>
                <td class="num"><strong>CH ${ch.channel}</strong></td>
                <td class="num">${ch.bayIndex ? `#${padIndex(ch.bayIndex)}` : "-"}</td>
                <td>${escapeHtml(ch.topLabel)}</td>
                <td>${escapeHtml(ch.bottomLabel)}</td>
                <td class="num"><strong>Pin ${ch.hotPin}</strong></td>
                <td class="num"><strong>Pin ${ch.coldPin}</strong></td>
                <td class="num">Pin ${ch.groundPin}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
    mount.appendChild(wrap);
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderSheetPreview() {
  const svg = renderPrintableSheetSvg(state.doc, {
    paper: state.printOptions.paper,
    layout: state.printOptions.layout,
    colorMode: state.printOptions.colorMode,
    includeRuler: true,
    includeCropMarks: true,
    showDb25Brackets: true,
  });
  $("sheet-preview-mount").innerHTML = svg;
}

function switchView(viewId) {
  state.activeView = viewId;
  const views = ["table", "flow", "sheet"];
  views.forEach((v) => {
    $(`tab-${v}`).setAttribute("aria-selected", v === viewId ? "true" : "false");
    $(`view-${v}`).hidden = v !== viewId;
  });
  if (viewId === "flow") renderFlowView();
  if (viewId === "sheet") renderSheetPreview();
}

function updatePresetButtons() {
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.setAttribute("aria-pressed", btn.getAttribute("data-preset") === state.activePreset ? "true" : "false");
  });
}

function renderAll() {
  syncMetaInputs();
  updatePresetButtons();
  renderBayTabs();
  syncBayConfigInputs();
  renderRackPreview();
  syncInspectorInputs();
  renderChannelTable();
  renderStats();
  if (state.activeView === "flow") renderFlowView();
  if (state.activeView === "sheet") renderSheetPreview();
}

function bindEvents() {
  // Preset switcher
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-preset");
      state.doc = getPreset(id);
      state.activePreset = id;
      state.activeBayIndex = 0;
      state.selectedCol = 1;
      showError("");
      setStatus(`Loaded ${btn.textContent} preset.`);
      renderAll();
    });
  });

  // Document metadata
  const bindMeta = (elId, key) => {
    $(elId).addEventListener("input", (e) => {
      state.doc[key] = e.target.value;
      if (state.activeView === "flow") renderFlowView();
      if (state.activeView === "sheet") renderSheetPreview();
    });
  };
  bindMeta("meta-studio", "studio");
  bindMeta("meta-rack", "rackName");
  bindMeta("meta-rev", "revision");
  bindMeta("meta-date", "updatedAt");

  // Add / Remove bays
  const addBay = (templateId, label) => {
    const nextNum = state.doc.bays.length + 1;
    const bay = createEmptyBay({
      id: `bay-${Date.now().toString(36)}`,
      name: `Bay ${nextNum}: ${label}`,
      template: templateId,
    });
    state.doc.bays.push(bay);
    state.activeBayIndex = state.doc.bays.length - 1;
    state.selectedCol = 1;
    setStatus(`Added ${bay.name}.`);
    renderAll();
  };
  $("add-trs-btn").addEventListener("click", () => addBay("trs-48", "48-Pt TRS"));
  $("add-tt-btn").addEventListener("click", () => addBay("tt-96", "96-Pt TT"));
  $("add-db25-btn").addEventListener("click", () => addBay("db25-snake", "DB25 AES59 Snake"));

  $("remove-bay-btn").addEventListener("click", () => {
    if (state.doc.bays.length <= 1) return;
    const removed = state.doc.bays.splice(state.activeBayIndex, 1)[0];
    state.activeBayIndex = Math.max(0, state.activeBayIndex - 1);
    state.selectedCol = 1;
    setStatus(`Removed ${removed.name}.`);
    renderAll();
  });

  // Bay config inputs
  $("bay-name-input").addEventListener("input", (e) => {
    getActiveBay().name = e.target.value;
    renderBayTabs();
    renderRackPreview();
    if (state.activeView === "flow") renderFlowView();
    if (state.activeView === "sheet") renderSheetPreview();
  });

  $("bay-template-select").addEventListener("change", (e) => {
    const bay = getActiveBay();
    const newTplId = e.target.value;
    const tpl = BAY_TEMPLATES[newTplId];
    bay.template = newTplId;
    bay.pitchMm = tpl.pitchMm;
    bay.stripHeightMm = tpl.stripHeightMm;
    bay.outerMarginMm = tpl.outerMarginMm;
    bay.centerGapMm = tpl.centerGapMm;
    // Normalize columns length to match template while preserving existing labels
    const normalized = normalizePatchbayDoc(state.doc);
    state.doc = normalized;
    state.selectedCol = 1;
    setStatus(`Switched bay format to ${tpl.name}.`);
    renderAll();
  });

  $("bay-pitch-input").addEventListener("input", (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v >= 5 && v <= 30) {
      getActiveBay().pitchMm = v;
      syncBayConfigInputs();
      renderRackPreview();
      if (state.activeView === "sheet") renderSheetPreview();
    }
  });

  $("bay-height-input").addEventListener("input", (e) => {
    const v = Number(e.target.value);
    if (Number.isFinite(v) && v >= 10 && v <= 40) {
      getActiveBay().stripHeightMm = v;
      if (state.activeView === "sheet") renderSheetPreview();
    }
  });

  $("reset-pitch-btn").addEventListener("click", () => {
    const bay = getActiveBay();
    const tpl = BAY_TEMPLATES[bay.template];
    bay.pitchMm = tpl.pitchMm;
    bay.stripHeightMm = tpl.stripHeightMm;
    bay.outerMarginMm = tpl.outerMarginMm;
    bay.centerGapMm = tpl.centerGapMm;
    setStatus(`Restored standard ${tpl.pitchMm} mm pitch for ${tpl.shortName}.`);
    renderAll();
  });

  // Inspector controls
  $("prev-col-btn").addEventListener("click", () => {
    const bay = getActiveBay();
    state.selectedCol = state.selectedCol > 1 ? state.selectedCol - 1 : bay.columns.length;
    renderRackPreview();
    syncInspectorInputs();
    highlightTableRow();
  });
  $("next-col-btn").addEventListener("click", () => {
    const bay = getActiveBay();
    state.selectedCol = state.selectedCol < bay.columns.length ? state.selectedCol + 1 : 1;
    renderRackPreview();
    syncInspectorInputs();
    highlightTableRow();
  });

  const bindInspectorField = (elId, prop, evName = "input") => {
    $(elId).addEventListener(evName, (e) => {
      const col = getSelectedColumn();
      col[prop] = e.target.value;
      updateRowInTable(col.index);
      renderRackPreview();
      renderStats();
      if (state.activeView === "flow") renderFlowView();
      if (state.activeView === "sheet") renderSheetPreview();
    });
  };
  bindInspectorField("col-top-input", "topLabel");
  bindInspectorField("col-bottom-input", "bottomLabel");
  bindInspectorField("col-norm-select", "normaling", "change");
  bindInspectorField("col-cat-select", "category", "change");
  bindInspectorField("col-db25-input", "db25Group");

  // Bulk helpers
  $("bulk-stereo-btn").addEventListener("click", () => {
    const bay = getActiveBay();
    const idx = state.selectedCol;
    if (idx >= bay.columns.length) {
      setStatus("Select a column before the final jack to fill a stereo L/R pair.");
      return;
    }
    const left = bay.columns[idx - 1];
    const right = bay.columns[idx];
    const makePair = (txt, fallbackBase) => {
      const clean = (txt || fallbackBase).trim().replace(/\s+(L|R|1|2)$/i, "");
      return [`${clean} L`, `${clean} R`];
    };
    const [topL, topR] = makePair(left.topLabel, "STEREO OUT");
    const [botL, botR] = makePair(left.bottomLabel, "STEREO IN");
    left.topLabel = topL;
    left.bottomLabel = botL;
    right.topLabel = topR;
    right.bottomLabel = botR;
    right.normaling = left.normaling;
    right.category = left.category;
    right.db25Group = left.db25Group;
    setStatus(`Filled stereo L/R pair across columns #${padIndex(idx)} and #${padIndex(idx + 1)}.`);
    renderAll();
  });

  $("bulk-apply-btn").addEventListener("click", () => {
    const bay = getActiveBay();
    const a = Math.max(1, Math.min(bay.columns.length, Number.parseInt($("bulk-from").value, 10) || 1));
    const b = Math.max(1, Math.min(bay.columns.length, Number.parseInt($("bulk-to").value, 10) || bay.columns.length));
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    const norm = $("bulk-norm").value;
    const cat = $("bulk-cat").value;
    const loom = $("bulk-loom").value.trim();

    if (!norm && !cat && !loom) {
      setStatus("Choose a normaling mode, category, or DB25 loom label to apply to the range.");
      return;
    }

    for (let i = start; i <= end; i++) {
      const col = bay.columns[i - 1];
      if (norm) col.normaling = norm;
      if (cat) col.category = cat;
      if (loom) col.db25Group = loom;
    }
    setStatus(`Updated columns #${padIndex(start)} to #${padIndex(end)}.`);
    renderAll();
  });

  // View tabs
  $("tab-table").addEventListener("click", () => switchView("table"));
  $("tab-flow").addEventListener("click", () => switchView("flow"));
  $("tab-sheet").addEventListener("click", () => switchView("sheet"));

  // Print options
  const onPrintOptChange = () => {
    state.printOptions.paper = $("opt-paper").value;
    state.printOptions.layout = $("opt-layout").value;
    state.printOptions.colorMode = $("opt-color").value;
    renderRackPreview();
    if (state.activeView === "flow") renderFlowView();
    if (state.activeView === "sheet") renderSheetPreview();
  };
  $("opt-paper").addEventListener("change", onPrintOptChange);
  $("opt-layout").addEventListener("change", onPrintOptChange);
  $("opt-color").addEventListener("change", onPrintOptChange);

  // Print 1:1 Calibrated Strips (Browser Print-to-PDF)
  $("print-strips-btn").addEventListener("click", () => {
    const svg = renderPrintableSheetSvg(state.doc, {
      paper: state.printOptions.paper,
      layout: state.printOptions.layout,
      colorMode: state.printOptions.colorMode,
      includeRuler: true,
      includeCropMarks: true,
      showDb25Brackets: true,
    });
    $("print-sheet-mount").innerHTML = svg;
    setStatus("Opened 1:1 print sheet. Set Print Scale to 100% and verify the 100.0 mm ruler.");
    window.print();
  });

  // Downloads
  $("dl-strips-svg-btn").addEventListener("click", () => {
    const svg = renderPrintableSheetSvg(state.doc, {
      paper: state.printOptions.paper,
      layout: state.printOptions.layout,
      colorMode: state.printOptions.colorMode,
      includeRuler: true,
      includeCropMarks: true,
      showDb25Brackets: true,
    });
    const fname = `${slugify(state.doc.rackName)}-strips-1to1.svg`;
    downloadBlob(svg, fname, "image/svg+xml;charset=utf-8");
    setStatus(`Downloaded ${fname}.`);
  });

  $("dl-flow-svg-btn").addEventListener("click", () => {
    const svg = renderSignalFlowSvg(state.doc, {
      colorMode: state.printOptions.colorMode,
      includeDb25: true,
    });
    const fname = `${slugify(state.doc.rackName)}-signal-flow.svg`;
    downloadBlob(svg, fname, "image/svg+xml;charset=utf-8");
    setStatus(`Downloaded ${fname}.`);
  });

  $("save-json-btn").addEventListener("click", () => {
    const clean = normalizePatchbayDoc(state.doc);
    const fname = `${slugify(clean.rackName)}.patchbay.json`;
    downloadBlob(JSON.stringify(clean, null, 2) + "\n", fname, "application/json;charset=utf-8");
    setStatus(`Saved ${fname}.`);
  });

  $("load-json-btn").addEventListener("click", () => $("json-file-input").click());
  $("json-file-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validatePatchbayDoc(parsed);
      if (!check.valid) {
        showError(`Invalid .patchbay.json: ${check.errors.join(" ")}`);
        return;
      }
      state.doc = normalizePatchbayDoc(parsed);
      state.activePreset = "";
      state.activeBayIndex = 0;
      state.selectedCol = 1;
      showError("");
      setStatus(`Loaded ${file.name} (${state.doc.bays.length} bay${state.doc.bays.length === 1 ? "" : "s"}).`);
      renderAll();
    } catch (err) {
      showError(`Could not parse JSON file: ${err.message}`);
    }
  });

  $("export-csv-btn").addEventListener("click", () => {
    const csv = exportPatchbayCsv(state.doc);
    const fname = `${slugify(state.doc.rackName)}.csv`;
    downloadBlob(csv, fname, "text/csv;charset=utf-8");
    setStatus(`Exported ${fname}.`);
  });

  // CSV Drawer
  $("toggle-csv-btn").addEventListener("click", () => {
    $("csv-drawer").hidden = !$("csv-drawer").hidden;
  });
  $("close-csv-btn").addEventListener("click", () => {
    $("csv-drawer").hidden = true;
  });
  $("pick-csv-file-btn").addEventListener("click", () => $("csv-file-input").click());
  $("csv-file-input").addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    $("csv-paste-input").value = text;
    applyCsvImport(text, file.name);
  });
  $("apply-csv-btn").addEventListener("click", () => {
    applyCsvImport($("csv-paste-input").value, "pasted CSV");
  });
}

function applyCsvImport(csvText, sourceLabel) {
  try {
    const imported = importPatchbayCsv(csvText, {
      studio: state.doc.studio,
      rackName: state.doc.rackName,
      revision: state.doc.revision,
    });
    state.doc = imported;
    state.activePreset = "";
    state.activeBayIndex = 0;
    state.selectedCol = 1;
    $("csv-drawer").hidden = true;
    showError("");
    setStatus(`Imported ${sourceLabel} (${imported.bays.length} bay${imported.bays.length === 1 ? "" : "s"}).`);
    renderAll();
  } catch (err) {
    showError(`CSV import failed: ${err.message}`);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  populateCategorySelects();
  bindEvents();
  renderAll();
});
