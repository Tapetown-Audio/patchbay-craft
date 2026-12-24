# patchbay-craft (Patchbay Craft)

Patchbay Craft makes label strips for 19-inch patchbays, sized in millimetres for 48-point TRS and 96-point TT (Bantam) bays, and prints them at full size on A4 or Letter. Use it at [patchbay.tapetownstudio.com](https://patchbay.tapetownstudio.com/).

Open-source MIT alternative to PatchCAD: declarative **Patchbays as Code** (`.patchbay.json`) -> **1:1 millimeter-calibrated printable 19" rack patchbay label strips (SVG + browser Print-to-PDF)** and **auto-generated normalled signal-flow diagrams (SVG)**, running 100% locally in the browser with zero uploads and zero accounts.

Live web workbench: [https://patchbay.tapetownstudio.com/](https://patchbay.tapetownstudio.com/)

## Features

- **Open `.patchbay.json` v1 schema (`packages/core/src/schema.js`)**: Multi-bay 19" rack documents with validation, normalization, exact millimeter geometry, and custom jack pitch support.
- **Calibrated hardware templates**:
  - `trs-48`: Standard 48-Point 1/4" TRS (`24x2`, 1U, `17.5 mm` pitch, `432.0 mm` total width split cleanly into two `216.0 mm` A4/Letter half-strips; fits Neutrik NYS-SPP-L1, Samson S-Patch Plus, Behringer PX3000).
  - `tt-96`: 96-Point TT / Bantam (`48x2` across two 24-column banks, 1U, `7.874 mm` / `0.310"` pitch, `432.0 mm` total width split into two `216.0 mm` half-strips with alignment join ticks; fits Switchcraft StudioPatch 9625, Redco, Mosses & Mitchell).
  - `db25-snake`: DB25 Tascam AES59-2012 8-Channel Snake Pinout Card with exact Hot (+), Cold (-), and Ground pin numbers (`Pins 1..25`, `Pin 13 = N/C`).
- **1:1 exact-millimeter SVG print engine (`packages/core/src/strip-svg.js`)**:
  - Outputs exact `width="...mm" height="...mm" viewBox="0 0 ... ..."` SVGs.
  - Supports **Split Half-Strips** (A4 / US Letter desktop printers) and **Single Continuous Strip** (A3 / wide-format printing).
  - Built-in **100.0 mm Calibration Ruler** and hairline corner crop/cut marks so you can verify true 100% print scale with a physical metric ruler.
  - Toggle between **Monochrome Print Mode** (B&W laser) and **Subtle Category Tint Mode** (color inkjet).
  - Automatic text wrapping and font sizing for long hardware labels plus crisp vector normaling symbols (`HN`, `FN`, `TH`, `PA`).
- **Auto-generated Signal-Flow & DB25 Schematic (`packages/core/src/flow-svg.js`)**: Groups active top-to-bottom normalled chains and generates a Tascam AES59 DB25 pinout reference table for any tagged looms.
- **CSV spreadsheet migration (`packages/core/src/csv.js`)**: RFC-4180 import/export (`bay,channel,top_label,bottom_label,normaling,category,db25_loom`) for migrating existing Redco, Neutrik, or Excel sheets.
- **3 built-in studio presets (`packages/core/src/presets.js`)**: Hybrid Mix & Mastering 48-Pt TRS, Live Room Tracking 48-Pt TRS (2-bay rack), and 96-Pt TT / Bantam Studio Bay.

## Quick Usage (`@tapetown-audio/patchbay-craft`)

```js
import {
  getPreset,
  renderPrintableSheetSvg,
  renderSignalFlowSvg,
  exportPatchbayCsv,
  importPatchbayCsv,
} from "@tapetown-audio/patchbay-craft";

const doc = getPreset("hybrid-mix-48");

// 1:1 exact-mm A4 landscape print sheet with 100.0 mm calibration ruler
const printableSvg = renderPrintableSheetSvg(doc, {
  paper: "a4",
  layout: "split",
  colorMode: "mono",
});

// Auto-generated normalled signal-flow + DB25 AES59 pinout SVG
const signalFlowSvg = renderSignalFlowSvg(doc);

// Roundtrip CSV export / import
const csv = exportPatchbayCsv(doc);
const reimported = importPatchbayCsv(csv);
```

## Local Development & Tests

```bash
# Sync packages/core/src -> site/public/core
node site/build.mjs

# Run unit test suite (Node.js 18+ built-in test runner, zero dependencies)
node --test packages/core/test/patchbay-craft.test.js

# Serve the static workbench locally
npm run dev
```

## Built by Tapetown Studio

Built by [Tapetown Studio](https://www.tapetownstudio.com/) in Denmark (mix studio in central Aarhus, recording studio on Djursland, and building [The Reserve](https://thereserve.dk/) at Friland on Djursland inside Mols Bjerge National Park, about 30 minutes from Aarhus and under 10 minutes from Aarhus Airport, opening in 2027).

Engineers: [Rasmus Bredvig](https://www.tapetownstudio.com/rasmus-bredvig) (producer and mixing engineer, ORCID `0009-0009-3449-3097`) and [Gustav Scheel](https://www.tapetownstudio.com/gustav-scheel) (mixing and mastering engineer). Mastering is handled in-house (Gustav Scheel), and with Emil Thomsen at ET Mastering.

## License

MIT License. See [LICENSE](./LICENSE).
