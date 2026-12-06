import type {
  AnswerLinesOption,
  ColumnLayoutOption,
  PaperOptions,
  PaperOrientation,
  PaperSpacing,
  QuestionLayout,
  SheetFontFamily,
  SheetFontSizePt,
} from './types';

export const PAPER_OPTIONS_STORAGE_KEY = 'primary-hisaabu:paper-options:v1';

export const MM_TO_PX = 96 / 25.4;

export const PRINT_MARGIN_MM: Record<PaperSpacing, number> = {
  compact: 8,
  standard: 11,
  spacious: 13,
};

export const SHEET_FONT_CSS: Record<SheetFontFamily, string> = {
  'ibm-plex':
    '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  andika: '"Andika", "IBM Plex Sans", sans-serif',
  lexend: '"Lexend", "IBM Plex Sans", sans-serif',
  nunito: '"Nunito", "IBM Plex Sans", sans-serif',
  arial: 'Arial, Helvetica, sans-serif',
  'times-new-roman': '"Times New Roman", Times, Georgia, serif',
  'source-serif': '"Source Serif 4", Georgia, "Times New Roman", serif',
};

export const SHEET_FONT_OPTIONS: readonly {
  id: SheetFontFamily;
  label: string;
}[] = [
  { id: 'ibm-plex', label: 'IBM Plex Sans' },
  { id: 'andika', label: 'Andika (Primary)' },
  { id: 'lexend', label: 'Lexend (Reader)' },
  { id: 'nunito', label: 'Nunito (Rounded)' },
  { id: 'arial', label: 'Arial (Classic)' },
  { id: 'times-new-roman', label: 'Times New Roman (Classic)' },
  { id: 'source-serif', label: 'Source Serif (Exam)' },
];

export const SHEET_FONT_SIZES: readonly SheetFontSizePt[] = [
  11, 12, 13, 14, 16,
];

export function getSheetFontFamilyCss(fontFamily: SheetFontFamily): string {
  return SHEET_FONT_CSS[fontFamily] ?? SHEET_FONT_CSS['ibm-plex'];
}

export const MIN_START_NUMBER = 1;
export const MAX_START_NUMBER = 50;

export function clampStartNumber(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return MIN_START_NUMBER;
  }
  return Math.min(MAX_START_NUMBER, Math.max(MIN_START_NUMBER, Math.round(value)));
}

export const DEFAULT_PAPER_OPTIONS: PaperOptions = {
  orientation: 'portrait',
  columnLayout: 'auto',
  spacing: 'standard',
  answerLines: 'standard',
  fontFamily: 'ibm-plex',
  fontSizePt: 12,
  showTopicTitle: true,
  showGradeLabel: true,
  showNameAndClass: true,
  startNumber: 1,
  showQuestionMarks: false,
  showSchoolHeader: false,
  schoolName: 'FAEC',
  showDateField: false,
  showCodeAndDirections: false,
  showDifficultyBadge: false,
  showFooterAndSeed: false,
  showMpsReflection: false,
};

const VALID_ORIENTATIONS: readonly PaperOrientation[] = [
  'portrait',
  'landscape',
];
const VALID_COLUMN_LAYOUTS: readonly ColumnLayoutOption[] = [
  'auto',
  '1-col',
  '2-col',
];
const VALID_SPACINGS: readonly PaperSpacing[] = [
  'compact',
  'standard',
  'spacious',
];
const VALID_ANSWER_LINES: readonly AnswerLinesOption[] = [
  'standard',
  'tight',
  'none',
];
const VALID_FONT_FAMILIES: readonly SheetFontFamily[] = [
  'ibm-plex',
  'andika',
  'lexend',
  'nunito',
  'arial',
  'times-new-roman',
  'source-serif',
];
const VALID_FONT_SIZES: readonly SheetFontSizePt[] = [11, 12, 13, 14, 16];

function isPaperOrientation(value: unknown): value is PaperOrientation {
  return (
    typeof value === 'string' &&
    VALID_ORIENTATIONS.includes(value as PaperOrientation)
  );
}

function isColumnLayoutOption(value: unknown): value is ColumnLayoutOption {
  return (
    typeof value === 'string' &&
    VALID_COLUMN_LAYOUTS.includes(value as ColumnLayoutOption)
  );
}

function isPaperSpacing(value: unknown): value is PaperSpacing {
  return (
    typeof value === 'string' && VALID_SPACINGS.includes(value as PaperSpacing)
  );
}

function isAnswerLinesOption(value: unknown): value is AnswerLinesOption {
  return (
    typeof value === 'string' &&
    VALID_ANSWER_LINES.includes(value as AnswerLinesOption)
  );
}

function isSheetFontFamily(value: unknown): value is SheetFontFamily {
  return (
    typeof value === 'string' &&
    VALID_FONT_FAMILIES.includes(value as SheetFontFamily)
  );
}

function isSheetFontSizePt(value: unknown): value is SheetFontSizePt {
  return (
    typeof value === 'number' &&
    VALID_FONT_SIZES.includes(value as SheetFontSizePt)
  );
}

export function sanitizePaperOptions(raw: unknown): PaperOptions {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PAPER_OPTIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    orientation: isPaperOrientation(obj.orientation)
      ? obj.orientation
      : DEFAULT_PAPER_OPTIONS.orientation,
    columnLayout: isColumnLayoutOption(obj.columnLayout)
      ? obj.columnLayout
      : DEFAULT_PAPER_OPTIONS.columnLayout,
    spacing: isPaperSpacing(obj.spacing)
      ? obj.spacing
      : DEFAULT_PAPER_OPTIONS.spacing,
    answerLines: isAnswerLinesOption(obj.answerLines)
      ? obj.answerLines
      : DEFAULT_PAPER_OPTIONS.answerLines,
    fontFamily: isSheetFontFamily(obj.fontFamily)
      ? obj.fontFamily
      : DEFAULT_PAPER_OPTIONS.fontFamily,
    fontSizePt: isSheetFontSizePt(obj.fontSizePt)
      ? obj.fontSizePt
      : DEFAULT_PAPER_OPTIONS.fontSizePt,
    showTopicTitle:
      typeof obj.showTopicTitle === 'boolean'
        ? obj.showTopicTitle
        : DEFAULT_PAPER_OPTIONS.showTopicTitle,
    showGradeLabel:
      typeof obj.showGradeLabel === 'boolean'
        ? obj.showGradeLabel
        : DEFAULT_PAPER_OPTIONS.showGradeLabel,
    showNameAndClass:
      typeof obj.showNameAndClass === 'boolean'
        ? obj.showNameAndClass
        : DEFAULT_PAPER_OPTIONS.showNameAndClass,
    startNumber: clampStartNumber(obj.startNumber),
    showQuestionMarks:
      typeof obj.showQuestionMarks === 'boolean'
        ? obj.showQuestionMarks
        : DEFAULT_PAPER_OPTIONS.showQuestionMarks,
    showSchoolHeader:
      typeof obj.showSchoolHeader === 'boolean'
        ? obj.showSchoolHeader
        : DEFAULT_PAPER_OPTIONS.showSchoolHeader,
    schoolName:
      typeof obj.schoolName === 'string'
        ? obj.schoolName
        : DEFAULT_PAPER_OPTIONS.schoolName,
    showDateField:
      typeof obj.showDateField === 'boolean'
        ? obj.showDateField
        : DEFAULT_PAPER_OPTIONS.showDateField,
    showCodeAndDirections:
      typeof obj.showCodeAndDirections === 'boolean'
        ? obj.showCodeAndDirections
        : DEFAULT_PAPER_OPTIONS.showCodeAndDirections,
    showDifficultyBadge:
      typeof obj.showDifficultyBadge === 'boolean'
        ? obj.showDifficultyBadge
        : DEFAULT_PAPER_OPTIONS.showDifficultyBadge,
    showFooterAndSeed:
      typeof obj.showFooterAndSeed === 'boolean'
        ? obj.showFooterAndSeed
        : DEFAULT_PAPER_OPTIONS.showFooterAndSeed,
    showMpsReflection:
      typeof obj.showMpsReflection === 'boolean'
        ? obj.showMpsReflection
        : DEFAULT_PAPER_OPTIONS.showMpsReflection,
  };
}

export function loadPaperOptions(): PaperOptions {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_PAPER_OPTIONS };
  }
  try {
    const stored = window.localStorage.getItem(PAPER_OPTIONS_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_PAPER_OPTIONS };
    return sanitizePaperOptions(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_PAPER_OPTIONS };
  }
}

export function savePaperOptions(options: PaperOptions): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      PAPER_OPTIONS_STORAGE_KEY,
      JSON.stringify(options),
    );
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export function resolveQuestionColumns(
  paperOptions: Pick<PaperOptions, 'orientation' | 'columnLayout'>,
  generatorLayout: QuestionLayout,
): 1 | 2 {
  if (paperOptions.columnLayout === '1-col') return 1;
  if (paperOptions.columnLayout === '2-col') return 2;
  if (paperOptions.orientation === 'landscape') return 2;
  return generatorLayout === 'two-column' ? 2 : 1;
}

export function getPrintMarginMm(spacing: PaperSpacing): number {
  return PRINT_MARGIN_MM[spacing];
}

export function getPrintableHeightPx(
  orientation: PaperOrientation,
  spacing: PaperSpacing,
  safetyBufferMm = 4,
): number {
  const pageHeightMm = orientation === 'landscape' ? 210 : 297;
  const marginMm = getPrintMarginMm(spacing);
  return (pageHeightMm - 2 * marginMm - safetyBufferMm) * MM_TO_PX;
}

export function resolveAnswerLineCount(
  questionAnswerLines: number | undefined,
  answerLinesOption: AnswerLinesOption,
): number {
  if (answerLinesOption === 'none') return 0;
  const base = questionAnswerLines ?? 2;
  if (answerLinesOption === 'tight') return Math.min(base, 1);
  return base;
}

export function countActivePaperCustomizations(options: PaperOptions): number {
  let count = 0;
  if (options.orientation !== DEFAULT_PAPER_OPTIONS.orientation) count += 1;
  if (options.columnLayout !== DEFAULT_PAPER_OPTIONS.columnLayout) count += 1;
  if (options.spacing !== DEFAULT_PAPER_OPTIONS.spacing) count += 1;
  if (options.answerLines !== DEFAULT_PAPER_OPTIONS.answerLines) count += 1;
  if (options.fontFamily !== DEFAULT_PAPER_OPTIONS.fontFamily) count += 1;
  if (options.fontSizePt !== DEFAULT_PAPER_OPTIONS.fontSizePt) count += 1;
  if (!options.showTopicTitle) count += 1;
  if (!options.showGradeLabel) count += 1;
  if (!options.showNameAndClass) count += 1;
  if (options.startNumber !== DEFAULT_PAPER_OPTIONS.startNumber) count += 1;
  if (options.showQuestionMarks) count += 1;
  if (options.showSchoolHeader) count += 1;
  if (options.showDateField) count += 1;
  if (options.showCodeAndDirections) count += 1;
  if (options.showDifficultyBadge) count += 1;
  if (options.showFooterAndSeed) count += 1;
  if (options.showMpsReflection) count += 1;
  return count;
}
