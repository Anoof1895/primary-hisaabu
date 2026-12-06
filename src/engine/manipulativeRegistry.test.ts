import { describe, expect, it } from 'vitest';
import { SLIDE_THEMES, SLIDE_THEME_LIST } from './lessonDeck';
import {
  MANIPULATIVE_CATALOG,
  getLabButtonStyle,
  getManipulativeById,
  getManipulativeForOutcome,
  getManipulativeThemeTokens,
  type LabButtonVariant,
  type ManipulativeId,
} from './manipulativeRegistry';

const EXPECTED_OUTCOME_MAP: ReadonlyArray<readonly [ManipulativeId, readonly string[]]> = [
  [
    'place-value',
    ['NAN404', 'NAN405', 'NAN504', 'NAN505', 'NAN604', 'NAF418', 'NAF521', 'NAF522', 'NAF523', 'NAF615', 'NAF616'],
  ],
  ['area-model', ['NAO410', 'NAO512']],
  ['integer-counters', ['NAN408', 'NAO515', 'NAO609']],
  [
    'fraction-wall',
    ['NAF414', 'NAF415', 'NAF416', 'NAF417', 'NAF517', 'NAF518', 'NAF519', 'NAF520', 'NAF612', 'NAF613', 'NAF614'],
  ],
  ['protractor', ['MGP430', 'MGP531', 'MGS529', 'MGP623', 'MGP624', 'MGP625']],
  ['cube-volume', ['MGM526', 'MGM626']],
  ['cartesian-q1', ['MGP532', 'NAA606']],
  ['carroll-diagram', ['CDH535', 'MGS428']],
];

describe('manipulativeRegistry', () => {
  describe('MANIPULATIVE_CATALOG', () => {
    it('contains all 8 interactive manipulatives with unique IDs and metadata', () => {
      expect(MANIPULATIVE_CATALOG).toHaveLength(8);

      const ids = MANIPULATIVE_CATALOG.map((entry) => entry.id);
      expect(new Set(ids).size).toBe(8);
      expect(ids).toEqual([
        'place-value',
        'area-model',
        'integer-counters',
        'fraction-wall',
        'protractor',
        'cube-volume',
        'cartesian-q1',
        'carroll-diagram',
      ]);

      for (const entry of MANIPULATIVE_CATALOG) {
        expect(entry.title.trim().length).toBeGreaterThan(0);
        expect(entry.shortLabel.trim().length).toBeGreaterThan(0);
        expect(entry.description.trim().length).toBeGreaterThan(15);
        expect(entry.gradeTags.length).toBeGreaterThan(0);
        expect(entry.outcomeCodes.length).toBeGreaterThan(0);
      }
    });

    it('has exact titles, shortLabels, gradeTags, and no duplicate outcome codes', () => {
      expect(getManipulativeById('place-value')).toMatchObject({
        title: 'Place-Value & ×10/÷10 Board',
        shortLabel: 'Place Value',
        gradeTags: [4, 5, 6],
      });
      expect(getManipulativeById('area-model')).toMatchObject({
        title: 'Area Model Multiplication Grid',
        shortLabel: 'Area Model',
        gradeTags: [4, 5],
      });
      expect(getManipulativeById('integer-counters')).toMatchObject({
        title: 'Integer Counters & Zero Pairs',
        shortLabel: 'Integer Counters',
        gradeTags: [4, 5, 6],
      });
      expect(getManipulativeById('fraction-wall')).toMatchObject({
        title: 'Interactive Fraction Wall',
        shortLabel: 'Fraction Wall',
        gradeTags: [4, 5, 6],
      });
      expect(getManipulativeById('protractor')).toMatchObject({
        title: '180° / 360° Virtual Protractor',
        shortLabel: 'Protractor',
        gradeTags: [4, 5, 6],
      });
      expect(getManipulativeById('cube-volume')).toMatchObject({
        title: '3D Unit-Cube Volume Builder',
        shortLabel: 'Cube Volume',
        gradeTags: [5, 6],
      });
      expect(getManipulativeById('cartesian-q1')).toMatchObject({
        title: 'Coordinate Plane (Q1 & 4-Quadrant)',
        shortLabel: 'Coordinate Plane',
        gradeTags: [5, 6],
      });
      expect(getManipulativeById('carroll-diagram')).toMatchObject({
        title: 'Carroll Diagram Sorting Board',
        shortLabel: 'Carroll Diagram',
        gradeTags: [4, 5],
      });

      const allCodes = MANIPULATIVE_CATALOG.flatMap((entry) => entry.outcomeCodes);
      expect(new Set(allCodes).size).toBe(allCodes.length);
    });
  });

  describe('getManipulativeForOutcome', () => {
    it('maps every NIE syllabus outcome code to its expected manipulative', () => {
      for (const [expectedId, codes] of EXPECTED_OUTCOME_MAP) {
        for (const code of codes) {
          const match = getManipulativeForOutcome(code);
          expect(match, `Outcome ${code} should map to ${expectedId}`).toBeDefined();
          expect(match?.id).toBe(expectedId);
        }
      }
    });

    it('is case-insensitive and trims surrounding whitespace', () => {
      expect(getManipulativeForOutcome('nan404')?.id).toBe('place-value');
      expect(getManipulativeForOutcome('  nao512  ')?.id).toBe('area-model');
      expect(getManipulativeForOutcome('\tMgP532\n')?.id).toBe('cartesian-q1');
      expect(getManipulativeForOutcome('cdh535')?.id).toBe('carroll-diagram');
    });

    it('returns undefined for unknown or blank outcome codes', () => {
      expect(getManipulativeForOutcome('')).toBeUndefined();
      expect(getManipulativeForOutcome('   ')).toBeUndefined();
      expect(getManipulativeForOutcome('UNKNOWN999')).toBeUndefined();
      expect(getManipulativeForOutcome('NAN999')).toBeUndefined();
    });
  });

  describe('getManipulativeById', () => {
    it('returns the matching catalog entry for every ManipulativeId', () => {
      for (const entry of MANIPULATIVE_CATALOG) {
        expect(getManipulativeById(entry.id)).toBe(entry);
      }
    });
  });

  describe('getManipulativeThemeTokens', () => {
    it('produces valid high-contrast projector tokens for all 4 SLIDE_THEMES', () => {
      expect(SLIDE_THEME_LIST).toHaveLength(4);
      for (const theme of SLIDE_THEME_LIST) {
        const tokens = getManipulativeThemeTokens(theme);

        expect(tokens.isDark).toBe(theme.isDark);
        expect(tokens.canvasBg).toBe(theme.bg);
        expect(tokens.panelBg).toBe(theme.surface);
        expect(tokens.panelAltBg).toBe(theme.surfaceAlt);
        expect(tokens.ink).toBe(theme.ink);
        expect(tokens.inkMuted).toBe(theme.inkMuted);

        // Foreground vs background must never collide
        expect(tokens.ink).not.toBe(tokens.canvasBg);
        expect(tokens.svgLabel).not.toBe(tokens.svgBg);
        expect(tokens.positiveInk).not.toBe(tokens.positiveBg);
        expect(tokens.negativeInk).not.toBe(tokens.negativeBg);
        expect(tokens.highlightInk).not.toBe(tokens.highlightBg);
        expect(tokens.answerInk).not.toBe(tokens.answerBg);

        // 9 distinct fraction row palettes (1, 1/2, 1/3, 1/4, 1/5, 1/6, 1/8, 1/10, 1/12)
        expect(tokens.fractionRows).toHaveLength(9);
        const rowBgs = new Set(tokens.fractionRows.map((row) => row.bg));
        expect(rowBgs.size).toBe(9);
        for (const row of tokens.fractionRows) {
          expect(row.bg).not.toBe(row.ink);
          expect(row.border).not.toBe(row.bg);
        }

        // Cube 3D shading faces must be distinct across top/left/right
        expect(new Set([tokens.cubeFaces.top, tokens.cubeFaces.left, tokens.cubeFaces.right]).size).toBe(3);
        expect(
          new Set([
            tokens.cubeHighlightFaces.top,
            tokens.cubeHighlightFaces.left,
            tokens.cubeHighlightFaces.right,
          ]).size,
        ).toBe(3);
      }
    });

    it('differentiates dark Studio themes from light editorial and warm studio themes', () => {
      const editorial = getManipulativeThemeTokens(SLIDE_THEMES['maldives-editorial']);
      const warm = getManipulativeThemeTokens(SLIDE_THEMES['warm-studio']);
      const chalkboard = getManipulativeThemeTokens(SLIDE_THEMES['chalkboard-botanical']);
      const midnight = getManipulativeThemeTokens(SLIDE_THEMES['midnight-keynote']);

      expect(chalkboard.isDark).toBe(true);
      expect(midnight.isDark).toBe(true);
      expect(editorial.isDark).toBe(false);
      expect(warm.isDark).toBe(false);

      expect(chalkboard.svgBg).not.toBe(editorial.svgBg);
      expect(midnight.svgBg).not.toBe(editorial.svgBg);
      expect(chalkboard.cardBg).not.toBe(editorial.cardBg);
      expect(chalkboard.fractionRows[0].bg).not.toBe(editorial.fractionRows[0].bg);
      expect(warm.cardBg).not.toBe(editorial.cardBg);
    });
  });

  describe('getLabButtonStyle', () => {
    const variants: readonly LabButtonVariant[] = [
      'primary',
      'secondary',
      'active',
      'answer',
      'danger',
    ];

    it('returns non-colliding background, border, and text colors for all variants across all themes', () => {
      for (const theme of SLIDE_THEME_LIST) {
        for (const variant of variants) {
          const style = getLabButtonStyle(theme, variant);
          expect(style.backgroundColor).toBeTruthy();
          expect(style.borderColor).toBeTruthy();
          expect(style.color).toBeTruthy();
          expect(style.color).not.toBe(style.backgroundColor);
          expect(style.cursor).toBe('pointer');
        }
      }
    });
  });
});
