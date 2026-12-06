import { getSheetFontFamilyCss } from './paperOptions';

export type SlideFontFamily =
  | 'ibm-plex'
  | 'andika'
  | 'lexend'
  | 'nunito'
  | 'times-new-roman';

export interface TeachOptions {
  includeWarmup: boolean;
  includeBoardSlide: boolean;
  includeWhiteboard: boolean;
  includeExitTicket: boolean;
  includeLiveLabLink: boolean;
  slideFont: SlideFontFamily;
}

export const TEACH_OPTIONS_STORAGE_KEY = 'primary-hisaabu:teach-options:v1';

export const SLIDE_FONT_OPTIONS: readonly {
  id: SlideFontFamily;
  label: string;
  pptxFace: string;
}[] = [
  { id: 'ibm-plex', label: 'IBM Plex Sans', pptxFace: 'IBM Plex Sans' },
  { id: 'andika', label: 'Andika', pptxFace: 'Andika' },
  { id: 'lexend', label: 'Lexend', pptxFace: 'Lexend' },
  { id: 'nunito', label: 'Nunito', pptxFace: 'Nunito' },
  {
    id: 'times-new-roman',
    label: 'Times New Roman (Classic)',
    pptxFace: 'Times New Roman',
  },
];

const VALID_SLIDE_FONTS: readonly SlideFontFamily[] = [
  'ibm-plex',
  'andika',
  'lexend',
  'nunito',
  'times-new-roman',
];

export const DEFAULT_TEACH_OPTIONS: TeachOptions = {
  includeWarmup: true,
  includeBoardSlide: true,
  includeWhiteboard: true,
  includeExitTicket: true,
  includeLiveLabLink: true,
  slideFont: 'ibm-plex',
};

function isSlideFontFamily(value: unknown): value is SlideFontFamily {
  return (
    typeof value === 'string' &&
    VALID_SLIDE_FONTS.includes(value as SlideFontFamily)
  );
}

export function getSlideFontFamilyCss(font: SlideFontFamily): string {
  return getSheetFontFamilyCss(font);
}

export function getSlideFontPptxFace(font: SlideFontFamily): string {
  const match = SLIDE_FONT_OPTIONS.find((item) => item.id === font);
  return match?.pptxFace ?? 'IBM Plex Sans';
}

export function sanitizeTeachOptions(raw: unknown): TeachOptions {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_TEACH_OPTIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    includeWarmup:
      typeof obj.includeWarmup === 'boolean'
        ? obj.includeWarmup
        : DEFAULT_TEACH_OPTIONS.includeWarmup,
    includeBoardSlide:
      typeof obj.includeBoardSlide === 'boolean'
        ? obj.includeBoardSlide
        : DEFAULT_TEACH_OPTIONS.includeBoardSlide,
    includeWhiteboard:
      typeof obj.includeWhiteboard === 'boolean'
        ? obj.includeWhiteboard
        : DEFAULT_TEACH_OPTIONS.includeWhiteboard,
    includeExitTicket:
      typeof obj.includeExitTicket === 'boolean'
        ? obj.includeExitTicket
        : DEFAULT_TEACH_OPTIONS.includeExitTicket,
    includeLiveLabLink:
      typeof obj.includeLiveLabLink === 'boolean'
        ? obj.includeLiveLabLink
        : DEFAULT_TEACH_OPTIONS.includeLiveLabLink,
    slideFont: isSlideFontFamily(obj.slideFont)
      ? obj.slideFont
      : DEFAULT_TEACH_OPTIONS.slideFont,
  };
}

export function loadTeachOptions(): TeachOptions {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_TEACH_OPTIONS };
  }
  try {
    const stored = window.localStorage.getItem(TEACH_OPTIONS_STORAGE_KEY);
    if (!stored) return { ...DEFAULT_TEACH_OPTIONS };
    return sanitizeTeachOptions(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_TEACH_OPTIONS };
  }
}

export function saveTeachOptions(options: TeachOptions): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      TEACH_OPTIONS_STORAGE_KEY,
      JSON.stringify(options),
    );
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export function countActiveTeachCustomizations(options: TeachOptions): number {
  let count = 0;
  if (!options.includeWarmup) count += 1;
  if (!options.includeBoardSlide) count += 1;
  if (!options.includeWhiteboard) count += 1;
  if (!options.includeExitTicket) count += 1;
  if (!options.includeLiveLabLink) count += 1;
  if (options.slideFont !== DEFAULT_TEACH_OPTIONS.slideFont) count += 1;
  return count;
}

/**
 * Returns the ordered deck slide indices (0..5) visible in live Teach view.
 * Title (0), Worked Example / I Do (2), and Guided Practice / We Do (3) are always included.
 */
export function getVisibleSlideIndices(options: TeachOptions): number[] {
  const indices: number[] = [0];
  if (options.includeWarmup) indices.push(1);
  indices.push(2, 3);
  if (options.includeWhiteboard) indices.push(4);
  if (options.includeExitTicket) indices.push(5);
  return indices;
}

export type PptxSlidePlanKey =
  | 'title'
  | 'warmup-q'
  | 'warmup-a'
  | 'ido-q'
  | 'ido-a'
  | 'wedo-q'
  | 'wedo-a'
  | 'board'
  | 'youdo-q'
  | 'youdo-a'
  | 'exit';

/**
 * Computes the ordered list of slides to include in an exported `.pptx` deck.
 */
export function buildPptxSlidePlan(
  options: TeachOptions,
  hasMatchedLab: boolean,
): PptxSlidePlanKey[] {
  const plan: PptxSlidePlanKey[] = ['title'];
  if (options.includeWarmup) {
    plan.push('warmup-q', 'warmup-a');
  }
  plan.push('ido-q', 'ido-a', 'wedo-q', 'wedo-a');
  if (hasMatchedLab && options.includeBoardSlide) {
    plan.push('board');
  }
  if (options.includeWhiteboard) {
    plan.push('youdo-q', 'youdo-a');
  }
  if (options.includeExitTicket) {
    plan.push('exit');
  }
  return plan;
}
