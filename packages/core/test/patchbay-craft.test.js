import test from "node:test";
import assert from "node:assert/strict";
import {
  SCHEMA_VERSION,
  BAY_TEMPLATES,
  DB25_AES59_PINOUT,
  DB25_NC_PIN,
  CATEGORIES,
  NORMALING_MODES,
  PRESET_LIST,
  createEmptyBay,
  computeBayGeometry,
  validatePatchbayDoc,
  normalizePatchbayDoc,
  normalizeNormaling,
  normalizeCategory,
  escapeXml,
  wrapLabelText,
  renderCalibrationRulerSvg,
  renderPrintableSheetSvg,
  renderBayStripSvg,
  renderInteractiveBaySvg,
  extractSignalChains,
  extractDb25Looms,
  renderSignalFlowSvg,
  getPreset,
  exportPatchbayCsv,
  importPatchbayCsv,
} from "../src/index.js";

test("schema: validates and normalizes 48-pt TRS, 96-pt TT, and DB25 snake bays", () => {
  const trsBay = createEmptyBay({ id: "bay-trs", template: "trs-48" });
  const ttBay = createEmptyBay({ id: "bay-tt", template: "tt-96" });
  const db25Bay = createEmptyBay({ id: "bay-db25", template: "db25-snake" });

  assert.equal(trsBay.columns.length, 24);
  assert.equal(ttBay.columns.length, 48);
  assert.equal(db25Bay.columns.length, 8);

  const doc = {
    schemaVersion: SCHEMA_VERSION,
    studio: "Test Studio",
    rackName: "Main Rack",
    bays: [trsBay, ttBay, db25Bay],
  };

  const res = validatePatchbayDoc(doc);
  assert.equal(res.valid, true);
  assert.equal(res.errors.length, 0);

  const norm = normalizePatchbayDoc(doc);
  assert.equal(norm.schemaVersion, "1.0");
  assert.equal(norm.bays.length, 3);
  assert.equal(norm.bays[0].pitchMm, 17.5);
  assert.equal(norm.bays[1].pitchMm, 7.874);
  assert.equal(norm.bays[2].template, "db25-snake");
});

test("schema: rejects invalid documents and normalizes aliases safely", () => {
  assert.equal(validatePatchbayDoc(null).valid, false);
  assert.equal(validatePatchbayDoc({ bays: [] }).valid, false);

  const dupRes = validatePatchbayDoc({
    bays: [
      { id: "same", template: "trs-48", columns: [] },
      { id: "same", template: "trs-48", columns: [] },
    ],
  });
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.some((e) => e.includes("Duplicate bay id")));

  const badPitch = validatePatchbayDoc({
    bays: [{ id: "b1", template: "trs-48", pitchMm: 99, columns: [] }],
  });
  assert.equal(badPitch.valid, false);

  assert.equal(normalizeNormaling("HN"), "half-normal");
  assert.equal(normalizeNormaling("FN"), "full-normal");
  assert.equal(normalizeNormaling("TH"), "thru");
  assert.equal(normalizeNormaling("PA"), "parallel");
  assert.equal(normalizeCategory("comp"), "dynamics");
  assert.equal(normalizeCategory("ad/da"), "converter");
});

test("geometry: exact millimeter calculations for TRS-48, TT-96, and custom pitch", () => {
  const trsGeom = computeBayGeometry(createEmptyBay({ template: "trs-48" }));
  assert.equal(trsGeom.stripWidthMm, 432.0);
  assert.equal(trsGeom.halfWidthMm, 216.0);
  assert.equal(trsGeom.pitchMm, 17.5);
  assert.equal(trsGeom.columnCentersMm.length, 24);
  assert.equal(trsGeom.columnCentersMm[1] - trsGeom.columnCentersMm[0], 17.5);

  const ttGeom = computeBayGeometry(createEmptyBay({ template: "tt-96" }));
  assert.equal(ttGeom.stripWidthMm, 432.0);
  assert.equal(ttGeom.halfWidthMm, 216.0);
  assert.equal(ttGeom.pitchMm, 7.874);
  assert.equal(ttGeom.columnCentersMm.length, 48);
  assert.ok(Math.abs(ttGeom.columnCentersMm[1] - ttGeom.columnCentersMm[0] - 7.874) < 0.002);
  // Bank B starts after center gap
  const bankGap = ttGeom.columnCentersMm[24] - ttGeom.columnCentersMm[23];
  assert.ok(Math.abs(bankGap - (7.874 + 16.048)) < 0.005);

  // Custom pitch recalculates exact total and half widths
  const customGeom = computeBayGeometry({ template: "trs-48", pitchMm: 16.0, outerMarginMm: 5.0 });
  assert.equal(customGeom.stripWidthMm, 394.0);
  assert.equal(customGeom.halfWidthMm, 197.0);
});

test("strip-svg: exact millimeter viewport and 100.0 mm calibration ruler dimensions", () => {
  const doc = getPreset("hybrid-mix-48");
  const svgA4 = renderPrintableSheetSvg(doc, { paper: "a4", layout: "split", colorMode: "mono" });

  assert.ok(svgA4.includes('width="297mm"'), "A4 landscape width must be exact 297mm");
  assert.ok(svgA4.includes('height="210mm"'), "A4 landscape height must be exact 210mm");
  assert.ok(svgA4.includes('viewBox="0 0 297 210"'), "viewBox must match mm dimensions 1:1");
  assert.ok(svgA4.includes('data-calibration-mm="100.0"'), "Must include 100.0 mm calibration ruler");

  // Verify exact 100.0 mm span of ruler line
  const ruler = renderCalibrationRulerSvg(14, 180, 100.0);
  assert.ok(ruler.includes('x1="14" y1="180" x2="114" y2="180"'), "Calibration bar must span exact 100.0 mm");
  assert.ok(ruler.includes(">100</text>"));

  const svgLetter = renderPrintableSheetSvg(doc, { paper: "letter", layout: "split" });
  assert.ok(svgLetter.includes('width="279.4mm"'));
  assert.ok(svgLetter.includes('height="215.9mm"'));
});

test("strip-svg: split half-strips include join registration marks, crop marks, and single strip mode expands width", () => {
  const doc = getPreset("tt-studio-96");
  const splitSvg = renderPrintableSheetSvg(doc, { paper: "a4", layout: "split", colorMode: "tint" });
  assert.ok(splitSvg.includes('data-width-mm="216.0"'), "Each TT half-strip must be exact 216.0 mm");
  assert.ok(splitSvg.includes('class="join-mark"'), "Split half-strips must render alignment join marks");
  assert.ok(splitSvg.includes('class="crop-marks"'), "Printable sheet must include corner crop marks");
  assert.ok(splitSvg.includes("LEFT HALF: CH 01-24"));
  assert.ok(splitSvg.includes("RIGHT HALF: CH 25-48"));
  assert.ok(splitSvg.includes('data-color-mode="tint"'));

  const singleSvg = renderPrintableSheetSvg(doc, { paper: "a4", layout: "single", colorMode: "mono" });
  assert.ok(singleSvg.includes('data-width-mm="432.0"'), "Single strip must be exact 432.0 mm");
  // Sheet width must expand beyond A4 297mm to fit 432mm + margins (460mm)
  assert.ok(singleSvg.includes('width="460mm"'));
});

test("strip-svg: safely escapes XML special characters (&, <, >, quotes) and wraps long labels", () => {
  assert.equal(escapeXml(`A & B <C> "D" 'E'`), "A &amp; B &lt;C&gt; &quot;D&quot; &apos;E&apos;");

  const doc = normalizePatchbayDoc({
    studio: `Tape & Tube <A>`,
    rackName: `Mix "Main" & Aux`,
    bays: [
      {
        id: "bay-1",
        name: `Bay <1> & "FX"`,
        template: "trs-48",
        columns: [
          {
            index: 1,
            topLabel: `L&R <OUT> "1"`,
            bottomLabel: `COMP & EQ > IN`,
            category: "dynamics",
            normaling: "half-normal",
            db25Group: `LOOM A & B`,
          },
        ],
      },
    ],
  });

  const stripSvg = renderPrintableSheetSvg(doc);
  assert.ok(stripSvg.includes("Tape &amp; Tube &lt;A&gt;"));
  assert.ok(stripSvg.includes("L&amp;R"));
  assert.ok(!stripSvg.includes("<OUT>"));
  assert.ok(stripSvg.includes("LOOM A &amp; B"));

  const flowSvg = renderSignalFlowSvg(doc);
  assert.ok(flowSvg.includes("L&amp;R &lt;OUT&gt; &quot;1&quot;"));
  assert.ok(!flowSvg.includes("<OUT>"));

  const wrapped = wrapLabelText("SSL G-BUS COMP L IN", 17.5);
  assert.equal(wrapped.lines.length, 2);
  assert.ok(wrapped.fontSizeMm <= 2.35 && wrapped.fontSizeMm >= 1.35);
});

test("strip-svg: interactive preview renders clickable columns for TRS, TT, and DB25", () => {
  const trsDoc = getPreset("hybrid-mix-48");
  const trsPreview = renderInteractiveBaySvg(trsDoc.bays[0], { selectedColumn: 5 });
  assert.ok(trsPreview.includes('data-col="5"'));
  assert.ok(trsPreview.includes("pb-col is-selected"));

  const db25Bay = createEmptyBay({ id: "snake-1", name: "Snake A", template: "db25-snake" });
  const db25Preview = renderInteractiveBaySvg(db25Bay, { selectedColumn: 3 });
  assert.ok(db25Preview.includes("DB25 TASCAM AES59-2012"));
  assert.ok(db25Preview.includes('data-col="3"'));
});

test("flow-svg: extracts signal chains and renders half-normal, full-normal, thru, and parallel connections", () => {
  const doc = normalizePatchbayDoc({
    bays: [
      {
        id: "bay-1",
        name: "Test Flow Bay",
        template: "trs-48",
        columns: [
          { index: 1, topLabel: "MIC 1", bottomLabel: "PRE 1", category: "mic-tie", normaling: "half-normal", db25Group: "LOOM 1" },
          { index: 2, topLabel: "TALKBACK", bottomLabel: "CUE IN", category: "console", normaling: "full-normal", db25Group: "LOOM 1" },
          { index: 3, topLabel: "DELAY OUT", bottomLabel: "DELAY IN", category: "fx", normaling: "thru", db25Group: "LOOM 1" },
          { index: 4, topLabel: "MULT A", bottomLabel: "MULT A", category: "aux", normaling: "parallel", db25Group: "LOOM 1" },
        ],
      },
    ],
  });

  const { stats, groups } = extractSignalChains(doc);
  assert.equal(stats.activeColumns, 4);
  assert.equal(stats.halfNormal, 1);
  assert.equal(stats.fullNormal, 1);
  assert.equal(stats.thru, 1);
  assert.equal(stats.parallel, 1);
  assert.ok(groups.length >= 3);

  const svg = renderSignalFlowSvg(doc);
  assert.ok(svg.includes('data-normaling="half-normal"'));
  assert.ok(svg.includes('data-normaling="full-normal"'));
  assert.ok(svg.includes('data-normaling="thru"'));
  assert.ok(svg.includes('data-normaling="parallel"'));
  assert.ok(svg.includes("DB25 Tascam AES59-2012 Loom Pinout Reference"));
});

test("db25: Tascam AES59 pinout accounts for every pin 1..25 cleanly with Pin 13 N/C", () => {
  assert.equal(DB25_AES59_PINOUT.length, 8);
  assert.equal(DB25_NC_PIN, 13);

  const seenPins = new Set([DB25_NC_PIN]);
  DB25_AES59_PINOUT.forEach((row, idx) => {
    assert.equal(row.channel, idx + 1);
    assert.ok(!seenPins.has(row.hot), `Duplicate pin ${row.hot}`);
    assert.ok(!seenPins.has(row.cold), `Duplicate pin ${row.cold}`);
    assert.ok(!seenPins.has(row.ground), `Duplicate pin ${row.ground}`);
    seenPins.add(row.hot);
    seenPins.add(row.cold);
    seenPins.add(row.ground);
  });
  assert.equal(seenPins.size, 25);
  for (let p = 1; p <= 25; p++) {
    assert.ok(seenPins.has(p), `Missing pin ${p}`);
  }

  // Verify Ch 1 and Ch 8 exact pins
  assert.deepEqual(DB25_AES59_PINOUT[0], { channel: 1, hot: 24, cold: 12, ground: 25 });
  assert.deepEqual(DB25_AES59_PINOUT[7], { channel: 8, hot: 1, cold: 14, ground: 2 });

  // Verify DB25 snake bay card rendering and loom extraction
  const snakeBay = createEmptyBay({ id: "db25-1", name: "DAC Loom A", template: "db25-snake" });
  snakeBay.columns[0].topLabel = "DAC OUT 1";
  const snakeDoc = normalizePatchbayDoc({ bays: [snakeBay] });
  const looms = extractDb25Looms(snakeDoc);
  assert.equal(looms.length, 1);
  assert.equal(looms[0].channels[0].hotPin, 24);
  assert.equal(looms[0].channels[0].coldPin, 12);
  assert.equal(looms[0].channels[0].groundPin, 25);

  const cardSvg = renderBayStripSvg(snakeBay);
  assert.ok(cardSvg.includes("DB25 TASCAM AES59-2012 PINOUT CARD"));
  assert.ok(cardSvg.includes("DAC OUT 1"));
});

test("csv: roundtrip export and import preserves bays, channels, quotes, normaling, categories, and looms", () => {
  const original = getPreset("live-tracking-48");
  original.bays[0].columns[0].topLabel = 'LIVE "A", MIC 1';
  original.bays[0].columns[0].db25Group = "LOOM A, 1-8";

  const csvText = exportPatchbayCsv(original);
  assert.ok(csvText.startsWith("bay,channel,top_label,bottom_label,normaling,category,db25_loom\n"));

  const imported = importPatchbayCsv(csvText);
  assert.equal(imported.bays.length, 2);
  assert.equal(imported.bays[0].columns[0].topLabel, 'LIVE "A", MIC 1');
  assert.equal(imported.bays[0].columns[0].db25Group, "LOOM A, 1-8");
  assert.equal(imported.bays[0].columns[0].normaling, "half-normal");
  assert.equal(imported.bays[0].columns[0].category, "mic-tie");
  assert.equal(imported.bays[1].columns[20].normaling, "full-normal");
  assert.equal(imported.bays[1].columns[22].normaling, "thru");

  // Auto-detects tt-96 when channels > 24
  const ttCsv = exportPatchbayCsv(getPreset("tt-studio-96"));
  const ttImported = importPatchbayCsv(ttCsv);
  assert.equal(ttImported.bays[0].template, "tt-96");
  assert.equal(ttImported.bays[0].columns.length, 48);
});

test("presets: all 3 presets validate, render strips and signal flow cleanly, and obey compliance", () => {
  assert.equal(PRESET_LIST.length, 3);
  const ids = PRESET_LIST.map((p) => p.id);
  assert.deepEqual(ids, ["hybrid-mix-48", "live-tracking-48", "tt-studio-96"]);

  for (const meta of PRESET_LIST) {
    const doc = getPreset(meta.id);
    const check = validatePatchbayDoc(doc);
    assert.equal(check.valid, true, `Preset ${meta.id} failed validation: ${check.errors.join("; ")}`);

    const stripSvg = renderPrintableSheetSvg(doc, { paper: "a4", layout: "split" });
    assert.ok(stripSvg.includes("<svg "));
    assert.ok(stripSvg.includes('data-calibration-mm="100.0"'));

    const flowSvg = renderSignalFlowSvg(doc);
    assert.ok(flowSvg.includes("<svg "));
    assert.ok(flowSvg.includes("Normalled Signal Flow"));

    // Zero em-dashes in serialized presets
    const json = JSON.stringify(doc);
    assert.ok(!json.includes("\u2014"), `Preset ${meta.id} must not contain em-dash`);
  }
});
