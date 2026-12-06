import type { CSSProperties } from 'react';
import type { SlideThemeSpec } from './lessonDeck';
import type { Grade } from './types';

export type SlideTheme = SlideThemeSpec;

export type ManipulativeId =
  | 'area-model'
  | 'integer-counters'
  | 'protractor'
  | 'fraction-wall'
  | 'place-value'
  | 'cube-volume'
  | 'cartesian-q1'
  | 'carroll-diagram';

export interface ManipulativeLabProps {
  theme: SlideTheme;
  outcomeCode?: string;
  onBackToSlide?: () => void;
}

export interface ManipulativeCatalogEntry {
  id: ManipulativeId;
  title: string;
  shortLabel: string;
  description: string;
  gradeTags: readonly Grade[];
  outcomeCodes: readonly string[];
}

export const MANIPULATIVE_CATALOG: readonly ManipulativeCatalogEntry[] = [
  {
    id: 'place-value',
    title: 'Place-Value & ×10/÷10 Board',
    shortLabel: 'Place Value',
    description:
      'Shift digits across whole-number and decimal columns to demonstrate ×10, ×100, ×1000, ÷10, ÷100, and ÷1000 live on the board.',
    gradeTags: [4, 5, 6],
    outcomeCodes: [
      'NAN404',
      'NAN405',
      'NAN504',
      'NAN505',
      'NAN604',
      'NAF418',
      'NAF521',
      'NAF522',
      'NAF523',
      'NAF615',
      'NAF616',
    ],
  },
  {
    id: 'area-model',
    title: 'Area Model Multiplication Grid',
    shortLabel: 'Area Model',
    description:
      'Partition multi-digit factors into tens and ones to reveal partial products and their total sum.',
    gradeTags: [4, 5],
    outcomeCodes: ['NAO410', 'NAO512'],
  },
  {
    id: 'integer-counters',
    title: 'Integer Counters & Zero Pairs',
    shortLabel: 'Integer Counters',
    description:
      'Combine positive and negative two-colour counters and cancel zero pairs to model integer addition and subtraction.',
    gradeTags: [4, 5, 6],
    outcomeCodes: ['NAN408', 'NAO515', 'NAO609'],
  },
  {
    id: 'fraction-wall',
    title: 'Interactive Fraction Wall',
    shortLabel: 'Fraction Wall',
    description:
      'Compare, shade, and align fraction bars from wholes to twelfths to explore equivalence and ordering.',
    gradeTags: [4, 5, 6],
    outcomeCodes: [
      'NAF414',
      'NAF415',
      'NAF416',
      'NAF417',
      'NAF517',
      'NAF518',
      'NAF519',
      'NAF520',
      'NAF612',
      'NAF613',
      'NAF614',
    ],
  },
  {
    id: 'protractor',
    title: '180° / 360° Virtual Protractor',
    shortLabel: 'Protractor',
    description:
      'Rotate angle rays against a transparent protractor to measure, estimate, and classify acute, obtuse, and reflex angles.',
    gradeTags: [4, 5, 6],
    outcomeCodes: ['MGP430', 'MGP531', 'MGS529', 'MGP623', 'MGP624', 'MGP625'],
  },
  {
    id: 'cube-volume',
    title: '3D Unit-Cube Volume Builder',
    shortLabel: 'Cube Volume',
    description:
      'Stack isometric unit cubes layer by layer to connect counting cubes with the length × width × height formula.',
    gradeTags: [5, 6],
    outcomeCodes: ['MGM526', 'MGM626'],
  },
  {
    id: 'cartesian-q1',
    title: 'Coordinate Plane (Q1 & 4-Quadrant)',
    shortLabel: 'Coordinate Plane',
    description:
      'Plot, label, and connect ordered pairs (x, y) across the First Quadrant (G5) or all 4 Quadrants (G6) on a projector-ready grid.',
    gradeTags: [5, 6],
    outcomeCodes: ['MGP532', 'NAA606'],
  },
  {
    id: 'carroll-diagram',
    title: 'Carroll Diagram Sorting Board',
    shortLabel: 'Carroll Diagram',
    description:
      'Classify numbers and 2D shapes into a two-way yes/no grid using paired mathematical properties.',
    gradeTags: [4, 5],
    outcomeCodes: ['CDH535', 'MGS428'],
  },
];

const CATALOG_BY_ID: Readonly<Record<ManipulativeId, ManipulativeCatalogEntry>> =
  MANIPULATIVE_CATALOG.reduce(
    (acc, entry) => {
      acc[entry.id] = entry;
      return acc;
    },
    {} as Record<ManipulativeId, ManipulativeCatalogEntry>,
  );

const CATALOG_BY_OUTCOME: ReadonlyMap<string, ManipulativeCatalogEntry> = (() => {
  const map = new Map<string, ManipulativeCatalogEntry>();
  for (const entry of MANIPULATIVE_CATALOG) {
    for (const code of entry.outcomeCodes) {
      map.set(code.toUpperCase(), entry);
    }
  }
  return map;
})();

export function getManipulativeForOutcome(code: string): ManipulativeCatalogEntry | undefined {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return undefined;
  return CATALOG_BY_OUTCOME.get(normalized);
}

export function getManipulativeById(id: ManipulativeId): ManipulativeCatalogEntry {
  return CATALOG_BY_ID[id];
}

export interface ManipulativeThemeTokens {
  isDark: boolean;
  canvasBg: string;
  panelBg: string;
  panelAltBg: string;
  cardBg: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentSoft: string;
  accentInk: string;
  answerBg: string;
  answerBorder: string;
  answerInk: string;
  positiveBg: string;
  positiveBorder: string;
  positiveInk: string;
  negativeBg: string;
  negativeBorder: string;
  negativeInk: string;
  highlightBg: string;
  highlightBorder: string;
  highlightInk: string;
  svgBg: string;
  svgGridLine: string;
  svgAxisLine: string;
  svgLabel: string;
  svgSubtleFill: string;
  fractionRows: readonly { bg: string; border: string; ink: string }[];
  cubeFaces: { top: string; left: string; right: string; stroke: string };
  cubeHighlightFaces: { top: string; left: string; right: string; stroke: string };
}

const DARK_FRACTION_ROWS: readonly { bg: string; border: string; ink: string }[] = [
  { bg: '#163B59', border: '#56B4E9', ink: '#E0F2FE' },
  { bg: '#113E30', border: '#34D399', ink: '#D1FAE5' },
  { bg: '#422B0D', border: '#FBBF24', ink: '#FEF3C7' },
  { bg: '#2E1F4F', border: '#A78BFA', ink: '#EDE9FE' },
  { bg: '#4A1829', border: '#FB7185', ink: '#FFE4E6' },
  { bg: '#0E3B49', border: '#22D3EE', ink: '#CFFAFE' },
  { bg: '#452312', border: '#FB923C', ink: '#FFEDD5' },
  { bg: '#253D13', border: '#A3E635', ink: '#ECFCCB' },
  { bg: '#431A47', border: '#E879F9', ink: '#FAE8FF' },
];

const LIGHT_FRACTION_ROWS: readonly { bg: string; border: string; ink: string }[] = [
  { bg: '#DBEAFE', border: '#1D4ED8', ink: '#1E3A8A' },
  { bg: '#D1FAE5', border: '#047857', ink: '#064E3B' },
  { bg: '#FEF3C7', border: '#B45309', ink: '#78350F' },
  { bg: '#EDE9FE', border: '#6D28D9', ink: '#4C1D95' },
  { bg: '#FFE4E6', border: '#BE123C', ink: '#881337' },
  { bg: '#CFFAFE', border: '#0E7490', ink: '#164E63' },
  { bg: '#FFEDD5', border: '#C2410C', ink: '#7C2D12' },
  { bg: '#ECFCCB', border: '#4D7C0F', ink: '#365314' },
  { bg: '#FAE8FF', border: '#A21CAF', ink: '#701A75' },
];

export function getManipulativeThemeTokens(theme: SlideTheme): ManipulativeThemeTokens {
  const isDark = theme.isDark;
  const isWarm = theme.id === 'warm-studio';
  const isChalk = theme.id === 'chalkboard-botanical';

  if (isDark) {
    return {
      isDark: true,
      canvasBg: theme.bg,
      panelBg: theme.surface,
      panelAltBg: theme.surfaceAlt,
      cardBg: isChalk ? '#152C25' : '#0E1627',
      border: theme.border,
      borderStrong: theme.borderStrong,
      ink: theme.ink,
      inkMuted: theme.inkMuted,
      accent: theme.accent,
      accentSoft: theme.accentSoft,
      accentInk: theme.accentInk,
      answerBg: theme.answerBg,
      answerBorder: theme.answerBorder,
      answerInk: theme.answerInk,
      positiveBg: '#103B2C',
      positiveBorder: '#34D399',
      positiveInk: '#A7F3D0',
      negativeBg: '#431822',
      negativeBorder: '#F87171',
      negativeInk: '#FECACA',
      highlightBg: '#3D2B10',
      highlightBorder: '#FBBF24',
      highlightInk: '#FDE68A',
      svgBg: isChalk ? '#10241E' : '#0B1324',
      svgGridLine: theme.border,
      svgAxisLine: theme.inkMuted,
      svgLabel: theme.ink,
      svgSubtleFill: theme.surfaceAlt,
      fractionRows: DARK_FRACTION_ROWS,
      cubeFaces: {
        top: isChalk ? '#6EE7B7' : '#38BDF8',
        left: isChalk ? '#10B981' : '#0284C7',
        right: isChalk ? '#047857' : '#0369A1',
        stroke: theme.bg,
      },
      cubeHighlightFaces: {
        top: '#FCD34D',
        left: '#D97706',
        right: '#B45309',
        stroke: theme.bg,
      },
    };
  }

  return {
    isDark: false,
    canvasBg: theme.bg,
    panelBg: theme.surface,
    panelAltBg: theme.surfaceAlt,
    cardBg: isWarm ? '#FFFDF8' : '#FFFFFF',
    border: theme.border,
    borderStrong: theme.borderStrong,
    ink: theme.ink,
    inkMuted: theme.inkMuted,
    accent: theme.accent,
    accentSoft: theme.accentSoft,
    accentInk: theme.accentInk,
    answerBg: theme.answerBg,
    answerBorder: theme.answerBorder,
    answerInk: theme.answerInk,
    positiveBg: '#E6F5EE',
    positiveBorder: '#15803D',
    positiveInk: '#14532D',
    negativeBg: '#FDECEC',
    negativeBorder: '#B91C1C',
    negativeInk: '#7F1D1D',
    highlightBg: '#FEF3C7',
    highlightBorder: '#B45309',
    highlightInk: '#78350F',
    svgBg: isWarm ? '#FFFDF8' : '#FFFFFF',
    svgGridLine: isWarm ? '#E2D8C7' : '#E2DDD3',
    svgAxisLine: theme.ink,
    svgLabel: theme.ink,
    svgSubtleFill: isWarm ? '#F3EDE1' : '#F4F1EA',
    fractionRows: LIGHT_FRACTION_ROWS,
    cubeFaces: {
      top: isWarm ? '#FDBA74' : '#67E8F9',
      left: isWarm ? '#EA580C' : '#0D7C8C',
      right: isWarm ? '#9A3412' : '#084C57',
      stroke: theme.ink,
    },
    cubeHighlightFaces: {
      top: '#FDE68A',
      left: '#F59E0B',
      right: '#B45309',
      stroke: '#451A03',
    },
  };
}

export type LabButtonVariant = 'primary' | 'secondary' | 'active' | 'answer' | 'danger';

export function getLabButtonStyle(theme: SlideTheme, variant: LabButtonVariant): CSSProperties {
  const tokens = getManipulativeThemeTokens(theme);
  const base: CSSProperties = {
    borderStyle: 'solid',
    borderWidth: '1.5px',
    cursor: 'pointer',
    fontWeight: 600,
  };

  switch (variant) {
    case 'primary':
      return {
        ...base,
        backgroundColor: tokens.accent,
        borderColor: tokens.accent,
        color: tokens.accentInk,
      };
    case 'secondary':
      return {
        ...base,
        backgroundColor: tokens.cardBg,
        borderColor: tokens.borderStrong,
        color: tokens.ink,
      };
    case 'active':
      return {
        ...base,
        backgroundColor: tokens.accentSoft,
        borderColor: tokens.accent,
        color: tokens.isDark ? tokens.ink : tokens.accent,
      };
    case 'answer':
      return {
        ...base,
        backgroundColor: tokens.answerBg,
        borderColor: tokens.answerBorder,
        color: tokens.answerInk,
      };
    case 'danger':
      return {
        ...base,
        backgroundColor: tokens.negativeBg,
        borderColor: tokens.negativeBorder,
        color: tokens.negativeInk,
      };
  }
}
