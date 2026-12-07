/**
 * @tapetown-audio/patchbay-craft: Declarative Patchbays as Code (.patchbay.json)
 * -> 1:1 exact-millimeter printable SVG rack label strips, normalled signal-flow
 * schematics, DB25 AES59 pinout reference cards, and CSV import/export.
 * Zero external dependencies. MIT License.
 */

export {
  SCHEMA_VERSION,
  BAY_TEMPLATES,
  TEMPLATE_IDS,
  DB25_AES59_PINOUT,
  DB25_NC_PIN,
  CATEGORIES,
  CATEGORY_IDS,
  NORMALING_MODES,
  NORMALING_IDS,
  normalizeNormaling,
  normalizeCategory,
  normalizeTemplateId,
  createEmptyColumn,
  createEmptyBay,
  computeBayGeometry,
  roundMm,
  validatePatchbayDoc,
  normalizePatchbayDoc,
} from "./schema.js";

export {
  PAPER_SIZES_MM,
  escapeXml,
  padIndex,
  wrapLabelText,
  renderNormalingGlyphSvg,
  renderCropMarksSvg,
  renderCalibrationRulerSvg,
  renderDb25SnakeCardSvg,
  renderBayStripSvg,
  renderPrintableSheetSvg,
  renderInteractiveBaySvg,
} from "./strip-svg.js";

export {
  extractSignalChains,
  extractDb25Looms,
  renderSignalFlowSvg,
} from "./flow-svg.js";

export {
  PRESET_LIST,
  getPreset,
} from "./presets.js";

export {
  CSV_HEADERS,
  parseCsvRows,
  exportPatchbayCsv,
  importPatchbayCsv,
} from "./csv.js";
