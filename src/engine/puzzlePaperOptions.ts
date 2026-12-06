import type { SheetFontFamily } from './types';

export interface PuzzlePaperOptions {
  fontFamily: SheetFontFamily;
  showTitle: boolean;
  showGradeAndTier: boolean;
  showNameAndClass: boolean;
  showDate: boolean;
  showDirections: boolean;
  showSchoolHeader: boolean;
  schoolName: string;
  showFooterAndSeed: boolean;
}

export const PUZZLE_PAPER_OPTIONS_STORAGE_KEY =
  'primary-hisaabu:puzzle-paper-options:v1';

export const DEFAULT_PUZZLE_PAPER_OPTIONS: PuzzlePaperOptions = {
  fontFamily: 'ibm-plex',
  showTitle: true,
  showGradeAndTier: true,
  showNameAndClass: true,
  showDate: false,
  showDirections: true,
  showSchoolHeader: false,
  schoolName: 'FAEC',
  showFooterAndSeed: false,
};

const VALID_FONT_FAMILIES: readonly SheetFontFamily[] = [
  'ibm-plex',
  'andika',
  'lexend',
  'nunito',
  'arial',
  'times-new-roman',
  'source-serif',
];

function isSheetFontFamily(value: unknown): value is SheetFontFamily {
  return (
    typeof value === 'string' &&
    VALID_FONT_FAMILIES.includes(value as SheetFontFamily)
  );
}

export function sanitizePuzzlePaperOptions(raw: unknown): PuzzlePaperOptions {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_PUZZLE_PAPER_OPTIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    fontFamily: isSheetFontFamily(obj.fontFamily)
      ? obj.fontFamily
      : DEFAULT_PUZZLE_PAPER_OPTIONS.fontFamily,
    showTitle:
      typeof obj.showTitle === 'boolean'
        ? obj.showTitle
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showTitle,
    showGradeAndTier:
      typeof obj.showGradeAndTier === 'boolean'
        ? obj.showGradeAndTier
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showGradeAndTier,
    showNameAndClass:
      typeof obj.showNameAndClass === 'boolean'
        ? obj.showNameAndClass
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showNameAndClass,
    showDate:
      typeof obj.showDate === 'boolean'
        ? obj.showDate
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showDate,
    showDirections:
      typeof obj.showDirections === 'boolean'
        ? obj.showDirections
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showDirections,
    showSchoolHeader:
      typeof obj.showSchoolHeader === 'boolean'
        ? obj.showSchoolHeader
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showSchoolHeader,
    schoolName:
      typeof obj.schoolName === 'string'
        ? obj.schoolName
        : DEFAULT_PUZZLE_PAPER_OPTIONS.schoolName,
    showFooterAndSeed:
      typeof obj.showFooterAndSeed === 'boolean'
        ? obj.showFooterAndSeed
        : DEFAULT_PUZZLE_PAPER_OPTIONS.showFooterAndSeed,
  };
}

export function loadPuzzlePaperOptions(): PuzzlePaperOptions {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_PUZZLE_PAPER_OPTIONS };
  }
  try {
    const stored = window.localStorage.getItem(PUZZLE_PAPER_OPTIONS_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_PUZZLE_PAPER_OPTIONS };
    return sanitizePuzzlePaperOptions(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_PUZZLE_PAPER_OPTIONS };
  }
}

export function savePuzzlePaperOptions(options: PuzzlePaperOptions): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      PUZZLE_PAPER_OPTIONS_STORAGE_KEY,
      JSON.stringify(options),
    );
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export function countActivePuzzlePaperCustomizations(
  options: PuzzlePaperOptions,
): number {
  let count = 0;
  if (options.fontFamily !== DEFAULT_PUZZLE_PAPER_OPTIONS.fontFamily) count += 1;
  if (!options.showTitle) count += 1;
  if (!options.showGradeAndTier) count += 1;
  if (!options.showNameAndClass) count += 1;
  if (options.showDate) count += 1;
  if (!options.showDirections) count += 1;
  if (options.showSchoolHeader) count += 1;
  if (options.showFooterAndSeed) count += 1;
  return count;
}
