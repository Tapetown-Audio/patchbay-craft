export type TemplateId = "trs-48" | "tt-96" | "db25-snake";
export type CategoryId =
  | "mic-tie"
  | "preamp"
  | "dynamics"
  | "eq"
  | "tape"
  | "converter"
  | "fx"
  | "console"
  | "aux"
  | "spare";
export type NormalingMode = "half-normal" | "full-normal" | "thru" | "parallel";
export type PaperSizeId = "a4" | "letter" | "a3";
export type StripLayoutMode = "split" | "single";
export type ColorMode = "mono" | "tint";

export interface BayTemplateSpec {
  readonly id: TemplateId;
  readonly name: string;
  readonly shortName: string;
  readonly examples: string;
  readonly connectorType: string;
  readonly columns: number;
  readonly banks: number;
  readonly splitColumn: number;
  readonly pitchMm: number;
  readonly outerMarginMm: number;
  readonly centerGapMm: number;
  readonly stripWidthMm: number;
  readonly stripHeightMm: number;
}

export interface Db25PinRow {
  readonly channel: number;
  readonly hot: number;
  readonly cold: number;
  readonly ground: number;
}

export interface CategorySpec {
  readonly id: CategoryId;
  readonly label: string;
  readonly code: string;
  readonly tint: string;
  readonly monoShade: string;
  readonly accentStripe: string;
}

export interface NormalingSpec {
  readonly id: NormalingMode;
  readonly code: "HN" | "FN" | "TH" | "PA";
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export interface PatchbayColumn {
  index: number;
  topLabel: string;
  bottomLabel: string;
  category: CategoryId;
  normaling: NormalingMode;
  db25Group: string;
}

export interface PatchbayBay {
  id: string;
  name: string;
  template: TemplateId;
  pitchMm: number;
  stripHeightMm: number;
  outerMarginMm: number;
  centerGapMm: number;
  columns: PatchbayColumn[];
}

export interface PatchbayDocument {
  schemaVersion: "1.0";
  studio: string;
  rackName: string;
  revision: string;
  updatedAt: string;
  notes: string;
  bays: PatchbayBay[];
}

export interface BayGeometry {
  template: TemplateId;
  columns: number;
  banks: number;
  splitColumn: number;
  isSplittable: boolean;
  leftCount: number;
  rightCount: number;
  pitchMm: number;
  stripHeightMm: number;
  outerMarginMm: number;
  centerGapMm: number;
  stripWidthMm: number;
  halfWidthMm: number;
  columnCentersMm: number[];
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface PrintableSheetOptions {
  paper?: PaperSizeId;
  layout?: StripLayoutMode;
  colorMode?: ColorMode;
  includeRuler?: boolean;
  includeCropMarks?: boolean;
  showDb25Brackets?: boolean;
}

export interface InteractiveBayOptions {
  selectedColumn?: number;
  colorMode?: ColorMode;
}

export interface SignalFlowOptions {
  colorMode?: ColorMode;
  includeDb25?: boolean;
}

export interface SignalConnection {
  bayId: string;
  bayName: string;
  template: TemplateId;
  index: number;
  topLabel: string;
  bottomLabel: string;
  normaling: NormalingMode;
  normalingCode: string;
  category: CategoryId;
  categoryLabel: string;
  db25Group: string;
}

export interface SignalChainGroup {
  id: string;
  title: string;
  connections: SignalConnection[];
}

export interface SignalFlowStats {
  totalBays: number;
  totalColumns: number;
  activeColumns: number;
  spareColumns: number;
  halfNormal: number;
  fullNormal: number;
  thru: number;
  parallel: number;
}

export interface Db25LoomChannel {
  channel: number;
  hotPin: number;
  coldPin: number;
  groundPin: number;
  bayName: string;
  bayIndex: number | null;
  topLabel: string;
  bottomLabel: string;
  category: CategoryId;
}

export interface Db25Loom {
  name: string;
  bayName: string;
  bayId: string;
  ncPin: number;
  channels: Db25LoomChannel[];
}

export interface PresetMeta {
  readonly id: string;
  readonly name: string;
  readonly summary: string;
}

export interface CsvImportOptions {
  studio?: string;
  rackName?: string;
  revision?: string;
  notes?: string;
  defaultTemplate?: TemplateId;
}

export declare const SCHEMA_VERSION: "1.0";
export declare const BAY_TEMPLATES: Readonly<Record<TemplateId, BayTemplateSpec>>;
export declare const TEMPLATE_IDS: readonly TemplateId[];
export declare const DB25_AES59_PINOUT: readonly Db25PinRow[];
export declare const DB25_NC_PIN: 13;
export declare const CATEGORIES: Readonly<Record<CategoryId, CategorySpec>>;
export declare const CATEGORY_IDS: readonly CategoryId[];
export declare const NORMALING_MODES: Readonly<Record<NormalingMode, NormalingSpec>>;
export declare const NORMALING_IDS: readonly NormalingMode[];
export declare const PAPER_SIZES_MM: Readonly<
  Record<PaperSizeId, { readonly id: PaperSizeId; readonly name: string; readonly widthMm: number; readonly heightMm: number }>
>;
export declare const PRESET_LIST: readonly PresetMeta[];
export declare const CSV_HEADERS: readonly string[];

export declare function normalizeNormaling(value: unknown, fallback?: NormalingMode): NormalingMode;
export declare function normalizeCategory(value: unknown, fallback?: CategoryId): CategoryId;
export declare function normalizeTemplateId(value: unknown, fallback?: TemplateId): TemplateId;
export declare function createEmptyColumn(index: number, defaults?: Partial<PatchbayColumn>): PatchbayColumn;
export declare function createEmptyBay(options?: Partial<PatchbayBay>): PatchbayBay;
export declare function computeBayGeometry(bay: Partial<PatchbayBay>): BayGeometry;
export declare function roundMm(val: number): number;
export declare function validatePatchbayDoc(raw: unknown): ValidationResult;
export declare function normalizePatchbayDoc(raw: unknown): PatchbayDocument;

export declare function escapeXml(value: unknown): string;
export declare function padIndex(n: number): string;
export declare function wrapLabelText(rawText: string, cellWidthMm: number): { lines: string[]; fontSizeMm: number };
export declare function renderNormalingGlyphSvg(
  normaling: NormalingMode,
  cx: number,
  cy: number,
  sizeMm?: number,
  strokeColor?: string
): string;
export declare function renderCropMarksSvg(
  x: number,
  y: number,
  w: number,
  h: number,
  len?: number,
  offset?: number
): string;
export declare function renderCalibrationRulerSvg(xMm: number, yMm: number, lengthMm?: number): string;
export declare function renderDb25SnakeCardSvg(
  bay: PatchbayBay,
  originX: number,
  originY: number,
  options?: { includeCropMarks?: boolean; colorMode?: ColorMode }
): { svg: string; widthMm: number; heightMm: number };
export declare function renderBayStripSvg(bay: PatchbayBay, options?: PrintableSheetOptions): string;
export declare function renderPrintableSheetSvg(rawDoc: unknown, options?: PrintableSheetOptions): string;
export declare function renderInteractiveBaySvg(bay: PatchbayBay, options?: InteractiveBayOptions): string;

export declare function extractSignalChains(rawDoc: unknown): {
  doc: PatchbayDocument;
  stats: SignalFlowStats;
  groups: SignalChainGroup[];
};
export declare function extractDb25Looms(rawDoc: unknown): Db25Loom[];
export declare function renderSignalFlowSvg(rawDoc: unknown, options?: SignalFlowOptions): string;

export declare function getPreset(id?: string): PatchbayDocument;

export declare function parseCsvRows(csvText: string): string[][];
export declare function exportPatchbayCsv(rawDoc: unknown): string;
export declare function importPatchbayCsv(csvText: string, options?: CsvImportOptions): PatchbayDocument;
