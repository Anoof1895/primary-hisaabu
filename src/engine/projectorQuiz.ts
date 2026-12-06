import {
  getOutcomesForUnit,
  getUnitById,
  type CurriculumUnit,
  type CurriculumUnitId,
} from './curriculumUnits';
import { formatDecimal, gcd } from './fractions';
import { generateWorksheet } from './generators/registry';
import {
  generateKenKenSheet,
  type KenKenGridPuzzle,
} from './puzzles/kenkenGenerator';
import {
  generatePyramidBalanceSheet,
  type BalanceScalePuzzle,
  type NumberPyramidPuzzle,
} from './puzzles/pyramidBalanceGenerator';
import {
  generateRiddleSheet,
  type IconCryptarithm,
} from './puzzles/riddleGenerator';
import { canonicalAnswerKey, generateUnitPuzzlePairs } from './puzzlePairs';
import { createRng, normalizeSeed, type Rng } from './rng';
import type {
  DifficultyTier,
  Grade,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
} from './types';

export type ProjectorShowMode = 'unit-quiz' | 'brainteaser';
export type QuizRoundCount = 8 | 12;

export type QuizRoundKind =
  | 'visual-challenge'
  | 'mental-sprint'
  | 'cryptarithm'
  | 'progressive-riddle'
  | 'odd-one-out';

export type BrainteaserBoardKind =
  | 'cryptarithm'
  | 'progressive-riddle'
  | 'odd-one-out'
  | 'interactive-kenken'
  | 'interactive-pyramid-balance';

export interface OddOneOutCard {
  letter: 'A' | 'B' | 'C' | 'D';
  text: string;
  subtext?: string;
  isImpostor: boolean;
}

export interface OddOneOutSpec {
  prompt: string;
  cards: [OddOneOutCard, OddOneOutCard, OddOneOutCard, OddOneOutCard];
  impostorIndex: number;
  ruleSummary: string;
  impostorReason: string;
  bonusDiscussion?: string;
  outcomeCode: string;
}

export interface ProgressiveRiddleSpec {
  title: string;
  clues: [string, string, string];
  pointScale: [3, 2, 1];
  answer: string;
  explanation: string;
  outcomeCode: string;
}

export interface BaseQuizRound {
  id: string;
  roundNumber: number;
  kind: QuizRoundKind;
  badgeLabel: string;
  title: string;
  outcomeCode: string;
  outcomeTitle: string;
  points: number;
}

export interface VisualChallengeRound extends BaseQuizRound {
  kind: 'visual-challenge';
  prompt: string;
  dhivehiText?: string;
  visual: QuestionVisual;
  answer: string;
  workingSteps: string[];
}

export interface MentalSprintRound extends BaseQuizRound {
  kind: 'mental-sprint';
  prompt: string;
  dhivehiText?: string;
  answer: string;
  workingSteps: string[];
}

export interface CryptarithmRound extends BaseQuizRound {
  kind: 'cryptarithm';
  cryptarithm: IconCryptarithm;
}

export interface ProgressiveRiddleRound extends BaseQuizRound {
  kind: 'progressive-riddle';
  riddle: ProgressiveRiddleSpec;
}

export interface OddOneOutRound extends BaseQuizRound {
  kind: 'odd-one-out';
  oddOneOut: OddOneOutSpec;
}

export type ProjectorQuizRound =
  | VisualChallengeRound
  | MentalSprintRound
  | CryptarithmRound
  | ProgressiveRiddleRound
  | OddOneOutRound;

export interface IndicatorCoverageItem {
  outcomeCode: string;
  outcomeTitle: string;
  indicatorCodes: string[];
  roundNumbers: number[];
}

export interface ProjectorQuizSession {
  unit: CurriculumUnit;
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  roundCount: QuizRoundCount;
  seed: string;
  rounds: ProjectorQuizRound[];
  coveredOutcomes: SyllabusOutcome[];
  indicatorCoverage: IndicatorCoverageItem[];
}

export type DailyBrainteaserBoard =
  | {
      id: string;
      kind: 'cryptarithm';
      label: string;
      shortLabel: string;
      outcomeCode: string;
      cryptarithm: IconCryptarithm;
    }
  | {
      id: string;
      kind: 'progressive-riddle';
      label: string;
      shortLabel: string;
      outcomeCode: string;
      riddle: ProgressiveRiddleSpec;
    }
  | {
      id: string;
      kind: 'odd-one-out';
      label: string;
      shortLabel: string;
      outcomeCode: string;
      oddOneOut: OddOneOutSpec;
    }
  | {
      id: string;
      kind: 'interactive-kenken';
      label: string;
      shortLabel: string;
      outcomeCode: string;
      puzzle: KenKenGridPuzzle;
    }
  | {
      id: string;
      kind: 'interactive-pyramid-balance';
      label: string;
      shortLabel: string;
      outcomeCode: string;
      pyramid: NumberPyramidPuzzle;
      balance: BalanceScalePuzzle;
    };

export interface DailyBrainteaserDeck {
  unit: CurriculumUnit;
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  kenkenSize: 3 | 4;
  boards: DailyBrainteaserBoard[];
}

export interface TeamScoreEntry {
  id: string;
  name: string;
  score: number;
  accentHex: string;
}

export const DEFAULT_TEAM_NAMES = [
  'Team Dhoni',
  'Team Coral',
  'Team Palm',
  'Team Reef',
] as const;

export const TEAM_ACCENTS = [
  '#0E6BA8',
  '#136F4A',
  '#B45309',
  '#7C3AED',
] as const;

export function createInitialTeams(count: 2 | 3 | 4): TeamScoreEntry[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `team-${idx + 1}`,
    name: DEFAULT_TEAM_NAMES[idx],
    score: 0,
    accentHex: TEAM_ACCENTS[idx],
  }));
}

// ---------------------------------------------------------------------------
// Helpers for Odd One Out shuffling & formatting
// ---------------------------------------------------------------------------

const LETTERS: readonly ['A', 'B', 'C', 'D'] = ['A', 'B', 'C', 'D'];

interface RawOddOneOutItem {
  text: string;
  subtext?: string;
  isImpostor: boolean;
}

function finalizeOddOneOut(
  prompt: string,
  items: [RawOddOneOutItem, RawOddOneOutItem, RawOddOneOutItem, RawOddOneOutItem],
  ruleSummary: string,
  impostorReason: string,
  outcomeCode: string,
  rng: Rng,
  bonusDiscussion?: string,
): OddOneOutSpec {
  const shuffled = rng.shuffle(items);
  const cards = shuffled.map((item, idx) => ({
    letter: LETTERS[idx],
    text: item.text,
    subtext: item.subtext,
    isImpostor: item.isImpostor,
  })) as [OddOneOutCard, OddOneOutCard, OddOneOutCard, OddOneOutCard];
  const impostorIndex = cards.findIndex((c) => c.isImpostor);
  return {
    prompt,
    cards,
    impostorIndex: impostorIndex >= 0 ? impostorIndex : 0,
    ruleSummary,
    impostorReason,
    bonusDiscussion,
    outcomeCode,
  };
}

// ---------------------------------------------------------------------------
// 24-Unit Procedural "Odd One Out / Spot the Impostor" Reasoning Bank
// (Aligned with NIE Mathematical Process Skills — Reasoning & Justification)
// ---------------------------------------------------------------------------

function buildOddOneOutForUnit(
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
  variantIndex: number,
  rng: Rng,
): OddOneOutSpec {
  const v = variantIndex % 2;

  switch (unitId) {
    case 'G4-U1': {
      if (v === 0) {
        const baseK = rng.int(3, 8);
        const target = baseK * 1000;
        const a = target - rng.int(120, 460);
        const b = target + rng.int(80, 440);
        const c = target + rng.int(15, 290);
        const imp = target + rng.int(540, 890);
        return finalizeOddOneOut(
          'Which number is the Odd One Out when rounding to the nearest 1,000? Justify your choice!',
          [
            { text: a.toLocaleString('en-US'), isImpostor: false },
            { text: b.toLocaleString('en-US'), isImpostor: false },
            { text: c.toLocaleString('en-US'), isImpostor: false },
            { text: imp.toLocaleString('en-US'), isImpostor: true },
          ],
          `Three numbers round to ${target.toLocaleString('en-US')} to the nearest 1,000.`,
          `${imp.toLocaleString('en-US')} has a hundreds digit of 5 or more, so it rounds UP to ${(target + 1000).toLocaleString('en-US')}.`,
          'NAN407',
          rng,
          'Could any other number be the odd one out (e.g., odd vs even)? Ask teams to defend their rule!',
        );
      }
      const mult = rng.pick([4, 6, 7, 8]);
      const m1 = mult * rng.int(3, 6);
      const m2 = mult * rng.int(7, 9);
      const m3 = mult * rng.int(10, 12);
      const imp = mult * rng.int(5, 9) + rng.pick([1, 2, 3]);
      return finalizeOddOneOut(
        'Spot the Impostor! Which number does NOT belong with the other three?',
        [
          { text: String(m1), isImpostor: false },
          { text: String(m2), isImpostor: false },
          { text: String(m3), isImpostor: false },
          { text: String(imp), isImpostor: true },
        ],
        `Three numbers are exact multiples of ${mult}.`,
        `${imp} is NOT a multiple of ${mult} (dividing by ${mult} leaves a remainder).`,
        'NAN408',
        rng,
      );
    }

    case 'G4-U2': {
      if (v === 0) {
        const target = rng.pick([24, 36, 48, 60]);
        const sets: Record<number, [string, string, string, string]> = {
          24: ['4 × 6', '72 ÷ 3', '3 × 8', '5 × 5'],
          36: ['4 × 9', '72 ÷ 2', '6 × 6', '5 × 7'],
          48: ['6 × 8', '96 ÷ 2', '4 × 12', '7 × 7'],
          60: ['5 × 12', '120 ÷ 2', '6 × 10', '8 × 8'],
        };
        const [e1, e2, e3, imp] = sets[target];
        return finalizeOddOneOut(
          'Spot the Impostor! Which expression does NOT have the same value as the other three?',
          [
            { text: e1, isImpostor: false },
            { text: e2, isImpostor: false },
            { text: e3, isImpostor: false },
            { text: imp, isImpostor: true },
          ],
          `Three expressions all evaluate to ${target}.`,
          `${imp} gives a different total, breaking the equal-value group.`,
          'NAO410',
          rng,
        );
      }
      const step = rng.pick([5, 6, 7, 9]);
      const s1 = rng.int(4, 15);
      const s2 = rng.int(16, 25);
      const s3 = rng.int(26, 35);
      const s4 = rng.int(5, 14);
      return finalizeOddOneOut(
        'Spot the Impostor! Look closely at the jump rule in each number pattern.',
        [
          { text: `${s1}, ${s1 + step}, ${s1 + 2 * step}`, isImpostor: false },
          { text: `${s2}, ${s2 + step}, ${s2 + 2 * step}`, isImpostor: false },
          { text: `${s3}, ${s3 + step}, ${s3 + 2 * step}`, isImpostor: false },
          { text: `${s4}, ${s4 + step + 1}, ${s4 + 2 * (step + 1)}`, isImpostor: true },
        ],
        `Three sequences follow the exact same rule: add ${step} (+${step}) each step.`,
        `The impostor sequence jumps by +${step + 1} instead of +${step}.`,
        'NAF413',
        rng,
      );
    }

    case 'G4-U3': {
      if (v === 0) {
        const families = [
          {
            base: '1/2',
            good: ['1/2', '3/6', '4/8'] as const,
            imp: '2/5',
            reason: '2/5 is less than 1/2 (half of 5 is 2.5, not 2).',
          },
          {
            base: '1/3',
            good: ['1/3', '2/6', '4/12'] as const,
            imp: '3/8',
            reason: '3/8 is NOT equivalent to 1/3 (3 × 3 = 9, not 8).',
          },
          {
            base: '3/4',
            good: ['3/4', '6/8', '9/12'] as const,
            imp: '4/6',
            reason: '4/6 simplifies to 2/3, whereas the other three all simplify to 3/4.',
          },
        ];
        const fam = rng.pick(families);
        return finalizeOddOneOut(
          'Spot the Impostor! Which fraction is NOT equivalent to the other three?',
          [
            { text: fam.good[0], isImpostor: false },
            { text: fam.good[1], isImpostor: false },
            { text: fam.good[2], isImpostor: false },
            { text: fam.imp, isImpostor: true },
          ],
          `Three fractions are all equivalent to ${fam.base}.`,
          fam.reason,
          'NAF414',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Compare each fraction to the benchmark 1/2.',
        [
          { text: '5/8', isImpostor: false },
          { text: '4/6', isImpostor: false },
          { text: '7/10', isImpostor: false },
          { text: '3/8', isImpostor: true },
        ],
        'Three fractions are GREATER than 1/2.',
        '3/8 is LESS than 1/2 (4/8 = 1/2).',
        'NAF415',
        rng,
      );
    }

    case 'G4-U4': {
      if (v === 0) {
        const groups = [
          {
            good: ['0.5', '0.50', '5/10'] as const,
            imp: '0.05',
            rule: 'Three cards all equal five tenths (1/2).',
            why: '0.05 equals five hundredths (5/100), ten times smaller than 0.5!',
          },
          {
            good: ['0.4', '0.40', '40/100'] as const,
            imp: '0.04',
            rule: 'Three cards all equal four tenths (0.4).',
            why: '0.04 equals four hundredths (4/100), not four tenths!',
          },
          {
            good: ['0.25', '25/100', '1/4'] as const,
            imp: '2.5',
            rule: 'Three cards all equal one quarter (0.25).',
            why: '2.5 is ten times bigger (2 wholes and 5 tenths)!',
          },
        ];
        const g = rng.pick(groups);
        return finalizeOddOneOut(
          'Spot the Impostor! Three cards show the exact same decimal value. Which one does NOT?',
          [
            { text: g.good[0], isImpostor: false },
            { text: g.good[1], isImpostor: false },
            { text: g.good[2], isImpostor: false },
            { text: g.imp, isImpostor: true },
          ],
          g.rule,
          g.why,
          'NAF418',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Which Maldivian Rufiyaa (MVR) pair does NOT add up to MVR 10.00?',
        [
          { text: 'MVR 6.50 + MVR 3.50', isImpostor: false },
          { text: 'MVR 4.25 + MVR 5.75', isImpostor: false },
          { text: 'MVR 7.80 + MVR 2.20', isImpostor: false },
          { text: 'MVR 6.40 + MVR 3.70', isImpostor: true },
        ],
        'Three pairs sum to exactly MVR 10.00.',
        'MVR 6.40 + MVR 3.70 = MVR 10.10 (10 Laari over MVR 10.00!).',
        'NAF421',
        rng,
      );
    }

    case 'G4-U5': {
      if (v === 0) {
        const m = rng.int(2, 5);
        return finalizeOddOneOut(
          'Spot the Impostor! Three measurements show the exact same length. Which one is different?',
          [
            { text: `${m} m`, isImpostor: false },
            { text: `${m * 100} cm`, isImpostor: false },
            { text: `${(m * 1000).toLocaleString('en-US')} mm`, isImpostor: false },
            { text: `${m * 10} cm`, isImpostor: true },
          ],
          `Three cards are equal to ${m} metres (${m * 100} cm).`,
          `${m * 10} cm is only ${formatDecimal(m / 10, 1)} m — ten times shorter!`,
          'MGM422',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Three clocks show the exact same afternoon time. Which one does NOT?',
        [
          { text: '14:30', isImpostor: false },
          { text: '2:30 pm', isImpostor: false },
          { text: 'Half past 2 pm', isImpostor: false },
          { text: '02:30', isImpostor: true },
        ],
        'Three times all represent 2:30 in the afternoon.',
        '02:30 in 24-hour time is 2:30 am (early morning, not afternoon!).',
        'MGT425',
        rng,
      );
    }

    case 'G4-U6': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Look at the parallel sides of each quadrilateral.',
          [
            { text: 'Square', subtext: '4 equal sides, 4 right angles', isImpostor: false },
            { text: 'Rectangle', subtext: '4 right angles', isImpostor: false },
            { text: 'Rhombus', subtext: '4 equal sides', isImpostor: false },
            { text: 'Trapezium', subtext: 'Only 1 pair of parallel sides', isImpostor: true },
          ],
          'Square, Rectangle, and Rhombus all have TWO pairs of parallel sides (they belong to the parallelogram family).',
          'A Trapezium has only ONE pair of parallel sides!',
          'MGS428',
          rng,
          'Bonus MPS talk: Could Rhombus be the odd one out if we grouped by right angles? Discuss!',
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Classify each angle by size.',
        [
          { text: '35°', isImpostor: false },
          { text: '60°', isImpostor: false },
          { text: '85°', isImpostor: false },
          { text: '115°', isImpostor: true },
        ],
        'Three angles (35°, 60°, 85°) are ACUTE angles (less than 90°).',
        '115° is an OBTUSE angle (between 90° and 180°).',
        'MGP430',
        rng,
      );
    }

    case 'G4-U7': {
      if (v === 0) {
        const s = rng.pick([4, 5, 6]);
        return finalizeOddOneOut(
          `On a bar chart where 1 grid square = ${s} books, which statement is FALSE?`,
          [
            { text: `3 squares = ${3 * s} books`, isImpostor: false },
            { text: `5 squares = ${5 * s} books`, isImpostor: false },
            { text: `8 squares = ${8 * s} books`, isImpostor: false },
            { text: `6 squares = ${6 * s + s} books`, isImpostor: true },
          ],
          `Three statements accurately multiply grid squares by the scale (${s} books per square).`,
          `6 squares represent 6 × ${s} = ${6 * s} books, NOT ${6 * s + s} books.`,
          'CDH432',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Three survey questions fit a bar chart of categories. Which one shows change over TIME (best for a line graph)?',
        [
          { text: 'Favourite reef fish', isImpostor: false },
          { text: 'Modes of island transport', isImpostor: false },
          { text: 'Favourite school sport', isImpostor: false },
          { text: 'Hourly island temperature', isImpostor: true },
        ],
        'Three surveys collect discrete categories ideal for bar charts.',
        'Hourly temperature changes continuously over time, so it is best shown on a line graph.',
        'CDH433',
        rng,
      );
    }

    case 'G4-U8': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Look for a special number pattern shared by three cards.',
          [
            { text: '9', subtext: '3 × 3', isImpostor: false },
            { text: '16', subtext: '4 × 4', isImpostor: false },
            { text: '25', subtext: '5 × 5', isImpostor: false },
            { text: '20', subtext: '4 × 5', isImpostor: true },
          ],
          '9, 16, and 25 are all SQUARE numbers.',
          '20 is NOT a square number (4² = 16 and 5² = 25).',
          'MPS403',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Check the digit sum of each 2-digit number.',
        [
          { text: '27', isImpostor: false },
          { text: '45', isImpostor: false },
          { text: '72', isImpostor: false },
          { text: '53', isImpostor: true },
        ],
        '27, 45, and 72 all have digits that sum to 9 (and are multiples of 9).',
        '53 has digit sum 5 + 3 = 8, so it is NOT a multiple of 9.',
        'MPS401',
        rng,
      );
    }

    case 'G5-U1': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Test each number for primality (exact number of factors).',
          [
            { text: '17', isImpostor: false },
            { text: '23', isImpostor: false },
            { text: '29', isImpostor: false },
            { text: '27', isImpostor: true },
          ],
          '17, 23, and 29 are all PRIME numbers (only 2 factors: 1 and itself).',
          '27 is COMPOSITE because 27 = 3 × 9 (factors: 1, 3, 9, 27)!',
          'NAN510',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Check which numbers are common multiples of BOTH 4 and 6.',
        [
          { text: '12', isImpostor: false },
          { text: '24', isImpostor: false },
          { text: '36', isImpostor: false },
          { text: '18', isImpostor: true },
        ],
        '12, 24, and 36 are all common multiples of 4 and 6 (multiples of LCM 12).',
        '18 is a multiple of 6, but 18 is NOT divisible by 4!',
        'NAN511',
        rng,
      );
    }

    case 'G5-U2': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Apply BODMAS carefully to evaluate all four expressions.',
          [
            { text: '2 + 3 × 6', isImpostor: false },
            { text: '(12 − 7) × 4', isImpostor: false },
            { text: '40 ÷ 2', isImpostor: false },
            { text: '2 × 3 + 6', isImpostor: true },
          ],
          'Three expressions all evaluate to 20 under BODMAS.',
          '2 × 3 + 6 = 6 + 6 = 12 (not 20!).',
          'NAO514',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Compare each freezer temperature to −5°C on a number line.',
        [
          { text: '−8°C', isImpostor: false },
          { text: '−12°C', isImpostor: false },
          { text: '−6°C', isImpostor: false },
          { text: '−2°C', isImpostor: true },
        ],
        '−8°C, −12°C, and −6°C are all COLDER (less) than −5°C.',
        '−2°C is WARMER (greater) than −5°C — closer to zero!',
        'NAO515',
        rng,
      );
    }

    case 'G5-U3': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Convert between mixed numbers and improper fractions to find the mismatch.',
          [
            { text: '1 3/4', isImpostor: false },
            { text: '7/4', isImpostor: false },
            { text: '14/8', isImpostor: false },
            { text: '1 2/3', isImpostor: true },
          ],
          '1 3/4, 7/4, and 14/8 are all equivalent to 1.75 (seven quarters).',
          '1 2/3 equals 5/3, which is less than 7/4.',
          'NAF517',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Check which fraction product does NOT equal 6.',
        [
          { text: '3/4 × 8', isImpostor: false },
          { text: '2/3 × 9', isImpostor: false },
          { text: '3/5 × 10', isImpostor: false },
          { text: '2/5 × 10', isImpostor: true },
        ],
        'Three products all equal 6.',
        '2/5 × 10 = 4, whereas the other three equal 6.',
        'NAF520',
        rng,
      );
    }

    case 'G5-U4': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Compare place value down to thousandths.',
          [
            { text: '0.3', isImpostor: false },
            { text: '0.30', isImpostor: false },
            { text: '0.300', isImpostor: false },
            { text: '0.030', isImpostor: true },
          ],
          '0.3, 0.30, and 0.300 all equal three tenths (3/10).',
          '0.030 equals three hundredths (3/100) — ten times smaller!',
          'NAF521',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Round each decimal to 1 decimal place (nearest tenth).',
        [
          { text: '4.56', isImpostor: false },
          { text: '4.62', isImpostor: false },
          { text: '4.64', isImpostor: false },
          { text: '4.54', isImpostor: true },
        ],
        '4.56, 4.62, and 4.64 all round to 4.6 (to 1 d.p.).',
        '4.54 has hundredths digit 4 (< 5), so it rounds DOWN to 4.5!',
        'NAF523',
        rng,
      );
    }

    case 'G5-U5': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Calculate the volume (L × W × H) of each cuboid tank.',
          [
            { text: '2 cm × 3 cm × 4 cm', isImpostor: false },
            { text: '1 cm × 4 cm × 6 cm', isImpostor: false },
            { text: '2 cm × 2 cm × 6 cm', isImpostor: false },
            { text: '3 cm × 3 cm × 3 cm', isImpostor: true },
          ],
          'Three cuboids all have a volume of exactly 24 cm³.',
          'The 3 × 3 × 3 cube has a volume of 27 cm³ (not 24 cm³!).',
          'MGM526',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Three liquid capacities are equal. Which one is NOT?',
        [
          { text: '1.5 L', isImpostor: false },
          { text: '1,500 ml', isImpostor: false },
          { text: '1 L 500 ml', isImpostor: false },
          { text: '150 ml', isImpostor: true },
        ],
        'Three cards all represent 1.5 litres (1,500 ml).',
        '150 ml is only 0.15 L — ten times smaller!',
        'MGM525',
        rng,
      );
    }

    case 'G5-U6': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Classify these angles up to 360°.',
          [
            { text: '195°', isImpostor: false },
            { text: '240°', isImpostor: false },
            { text: '310°', isImpostor: false },
            { text: '165°', isImpostor: true },
          ],
          '195°, 240°, and 310° are all REFLEX angles (between 180° and 360°).',
          '165° is an OBTUSE angle (less than 180°).',
          'MGP531',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Three coordinate points lie on the same vertical line. Which point does NOT?',
        [
          { text: '(4, 1)', isImpostor: false },
          { text: '(4, 5)', isImpostor: false },
          { text: '(4, 8)', isImpostor: false },
          { text: '(2, 4)', isImpostor: true },
        ],
        '(4, 1), (4, 5), and (4, 8) all share x-coordinate = 4 (vertical line x = 4).',
        '(2, 4) has x = 2 and y = 4 — classic x/y swap!',
        'MGP532',
        rng,
      );
    }

    case 'G5-U7': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Which number does NOT belong in the Carroll box "Even AND Multiple of 3"?',
          [
            { text: '12', isImpostor: false },
            { text: '18', isImpostor: false },
            { text: '24', isImpostor: false },
            { text: '15', isImpostor: true },
          ],
          '12, 18, and 24 are both EVEN and multiples of 3 (multiples of 6).',
          '15 is a multiple of 3, but it is ODD — so it sits in "Not Even"!',
          'CDH535',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Compare the likelihood of each chance event.',
        [
          { text: 'Flipping Heads on a fair coin', isImpostor: false },
          { text: 'Rolling an EVEN number on a 1–6 die', isImpostor: false },
          { text: 'Picking red from 3 red & 3 blue shells', isImpostor: false },
          { text: 'Rolling a 6 on a fair 1–6 die', isImpostor: true },
        ],
        'Three events all have an EVEN CHANCE (probability 1/2).',
        'Rolling a 6 has probability 1/6 — UNLIKELY!',
        'CDH533',
        rng,
      );
    }

    case 'G5-U8': {
      if (v === 0) {
        const diff = tier === 'challenge' ? 8 : 6;
        return finalizeOddOneOut(
          'Spot the Impostor! Find the rule for each number machine (input → output).',
          [
            { text: `3 → ${3 * 2 + diff}`, isImpostor: false },
            { text: `5 → ${5 * 2 + diff}`, isImpostor: false },
            { text: `8 → ${8 * 2 + diff}`, isImpostor: false },
            { text: `6 → ${6 * 2 + diff + 3}`, isImpostor: true },
          ],
          `Three pairs follow the exact rule: multiply by 2, then add ${diff} (2n + ${diff}).`,
          `For input 6, 2(6) + ${diff} = ${12 + diff}, NOT ${12 + diff + 3}!`,
          'MPS501',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Check which pair of numbers does NOT have a sum of 50 and a difference of 10.',
        [
          { text: 'Sum = 50, Diff = 10 → 30 & 20', isImpostor: false },
          { text: 'Sum = 40, Diff = 10 → 25 & 15', isImpostor: false },
          { text: 'Sum = 60, Diff = 10 → 35 & 25', isImpostor: false },
          { text: 'Sum = 50, Diff = 10 → 35 & 15', isImpostor: true },
        ],
        'Three pairs satisfy BOTH their stated sum and difference of 10.',
        '35 + 15 = 50, but 35 − 15 = 20 (NOT 10)!',
        'MPS503',
        rng,
      );
    }

    case 'G6-U1': {
      if (v === 0) {
        const w = rng.int(4, 9);
        const t = rng.int(2, 7);
        const h = rng.int(2, 7);
        return finalizeOddOneOut(
          `Spot the Impostor! Which 3-d.p. decimal does NOT round to ${w}.${t}${h} (to 2 d.p.)?`,
          [
            { text: `${w}.${t}${h - 1}7`, isImpostor: false },
            { text: `${w}.${t}${h}2`, isImpostor: false },
            { text: `${w}.${t}${h}4`, isImpostor: false },
            { text: `${w}.${t}${h}6`, isImpostor: true },
          ],
          `Three decimals all round to ${w}.${t}${h} when rounded to 2 decimal places.`,
          `${w}.${t}${h}6 has thousandths digit 6 (≥ 5), so it rounds UP to ${w}.${t}${h + 1}!`,
          'NAN604',
          rng,
        );
      }
      const step = rng.pick([3, 4, 5]);
      return finalizeOddOneOut(
        'Spot the Impostor! Inspect the constant jump between terms in each integer sequence.',
        [
          { text: `5, ${5 - step}, ${5 - 2 * step}, ${5 - 3 * step}`.replace(/-/g, '−'), isImpostor: false },
          { text: `8, ${8 - step}, ${8 - 2 * step}, ${8 - 3 * step}`.replace(/-/g, '−'), isImpostor: false },
          { text: `2, ${2 - step}, ${2 - 2 * step}, ${2 - 3 * step}`.replace(/-/g, '−'), isImpostor: false },
          { text: `6, ${6 - step}, ${6 - 2 * step - 1}, ${6 - 3 * step - 2}`.replace(/-/g, '−'), isImpostor: true },
        ],
        `Three sequences decrease by a constant step of −${step} each term.`,
        `The impostor sequence changes its jump from −${step} to −${step + 1}!`,
        'NAA605',
        rng,
      );
    }

    case 'G6-U2': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Three points lie in Quadrant II (x < 0, y > 0) of a 4-quadrant plane. Which point does NOT?',
          [
            { text: '(−3, 4)', isImpostor: false },
            { text: '(−5, 2)', isImpostor: false },
            { text: '(−1, 5)', isImpostor: false },
            { text: '(4, −3)', isImpostor: true },
          ],
          '(−3, 4), (−5, 2), and (−1, 5) all have negative x and positive y (Quadrant II).',
          '(4, −3) has positive x and negative y — it lies in Quadrant IV!',
          'NAA606',
          rng,
        );
      }
      const targetX = rng.pick([5, 6, 7]);
      return finalizeOddOneOut(
        `Spot the Impostor! Solve each linear equation — which one does NOT give x = ${targetX}?`,
        [
          { text: `2x + 3 = ${2 * targetX + 3}`, isImpostor: false },
          { text: `4x − 5 = ${4 * targetX - 5}`, isImpostor: false },
          { text: `3(x − 1) = ${3 * (targetX - 1)}`, isImpostor: false },
          { text: `5x + 2 = ${5 * (targetX + 1) + 2}`, isImpostor: true },
        ],
        `Three equations all have the unique solution x = ${targetX}.`,
        `5x + 2 = ${5 * (targetX + 1) + 2} gives 5x = ${5 * (targetX + 1)}, so x = ${targetX + 1}!`,
        'NAA608',
        rng,
      );
    }

    case 'G6-U3': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Evaluate each signed integer calculation carefully.',
          [
            { text: '(−4) × 6', isImpostor: false },
            { text: '48 ÷ (−2)', isImpostor: false },
            { text: '−15 − 9', isImpostor: false },
            { text: '(−4) × (−6)', isImpostor: true },
          ],
          'Three expressions all evaluate to −24.',
          '(−4) × (−6) = +24 because the product of two negative integers is POSITIVE!',
          'NAO609',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Three weekly club budgets leave a surplus of MVR 150. Which one does NOT?',
        [
          { text: 'Income MVR 600, Spend MVR 450', isImpostor: false },
          { text: 'Income MVR 520, Spend MVR 370', isImpostor: false },
          { text: 'Income MVR 800, Spend MVR 650', isImpostor: false },
          { text: 'Income MVR 750, Spend MVR 650', isImpostor: true },
        ],
        'Three budgets each save exactly MVR 150 (Income − Spend = 150).',
        'MVR 750 − MVR 650 = MVR 100 (MVR 50 short of MVR 150!).',
        'NAO611',
        rng,
      );
    }

    case 'G6-U4': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Three fraction operations equal exactly 2. Which one does NOT?',
          [
            { text: '3/4 ÷ 3/8', isImpostor: false },
            { text: '4/5 × 5/2', isImpostor: false },
            { text: '5/6 ÷ 5/12', isImpostor: false },
            { text: '3/4 × 3/8', isImpostor: true },
          ],
          'Three expressions evaluate to exactly 2.',
          '3/4 × 3/8 = 9/32 (multiplying instead of flipping the second fraction!).',
          'NAF614',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Shift the decimal point carefully when multiplying or dividing by 10, 100, and 1,000.',
        [
          { text: '4.5 × 100', isImpostor: false },
          { text: '0.45 × 1,000', isImpostor: false },
          { text: '4,500 ÷ 10', isImpostor: false },
          { text: '45 ÷ 100', isImpostor: true },
        ],
        'Three cards all evaluate to 450.',
        '45 ÷ 100 = 0.45 — a thousand times smaller than 450!',
        'NAF615',
        rng,
      );
    }

    case 'G6-U5': {
      if (v === 0) {
        const groups = [
          {
            good: ['3/5', '0.6', '60%'] as const,
            imp: '6%',
            rule: 'Three cards all represent six tenths (60%).',
            why: '6% equals 0.06 (6/100) — ten times smaller than 60%!',
          },
          {
            good: ['3/4', '0.75', '75%'] as const,
            imp: '7.5%',
            rule: 'Three cards all represent three quarters (75%).',
            why: '7.5% equals 0.075 — ten times smaller than 0.75!',
          },
          {
            good: ['2/5', '0.4', '40%'] as const,
            imp: '0.04',
            rule: 'Three cards all represent two fifths (40%).',
            why: '0.04 is 4% (four hundredths), not 40%!',
          },
        ];
        const g = rng.pick(groups);
        return finalizeOddOneOut(
          'Spot the Impostor! Three cards show equivalent Fraction, Decimal, and Percentage forms. Which one does NOT?',
          [
            { text: g.good[0], isImpostor: false },
            { text: g.good[1], isImpostor: false },
            { text: g.good[2], isImpostor: false },
            { text: g.imp, isImpostor: true },
          ],
          g.rule,
          g.why,
          'NAF617',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Simplify each ratio to its lowest terms to find the mismatch.',
        [
          { text: '6 : 9', isImpostor: false },
          { text: '10 : 15', isImpostor: false },
          { text: '14 : 21', isImpostor: false },
          { text: '12 : 16', isImpostor: true },
        ],
        '6:9, 10:15, and 14:21 all simplify to 2 : 3.',
        '12 : 16 simplifies to 3 : 4 (dividing both terms by 4)!',
        'NAR620',
        rng,
      );
    }

    case 'G6-U6': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Check which set of three angles CANNOT form a valid triangle.',
          [
            { text: '60°, 60°, 60°', isImpostor: false },
            { text: '90°, 45°, 45°', isImpostor: false },
            { text: '110°, 35°, 35°', isImpostor: false },
            { text: '85°, 55°, 50°', isImpostor: true },
          ],
          'Three angle triples each add up to exactly 180° (valid triangles).',
          '85° + 55° + 50° = 190° — 10° too large for any triangle!',
          'MGP624',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Compare the 3D solids and their flat faces (prisms vs pyramids).',
        [
          { text: 'Triangular Prism', subtext: '2 triangles + 3 rectangles', isImpostor: false },
          { text: 'Cuboid', subtext: '6 rectangular faces', isImpostor: false },
          { text: 'Pentagonal Prism', subtext: '2 pentagons + 5 rectangles', isImpostor: false },
          { text: 'Square Pyramid', subtext: '1 square + 4 triangles', isImpostor: true },
        ],
        'Triangular Prism, Cuboid, and Pentagonal Prism are all PRISMS (two parallel congruent bases).',
        'A Square Pyramid has only ONE base and triangular faces meeting at a single apex!',
        'MGS621',
        rng,
      );
    }

    case 'G6-U7': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Calculate the volume of each prism (Cross-Section Area × Length).',
          [
            { text: 'Cuboid: 6 × 4 × 5 cm', isImpostor: false },
            { text: 'Cuboid: 10 × 3 × 4 cm', isImpostor: false },
            { text: 'Tri-Prism: ½(8×5) × 6 cm', isImpostor: false },
            { text: 'Tri-Prism: ½(6×4) × 8 cm', isImpostor: true },
          ],
          'Three prisms all have a volume of exactly 120 cm³.',
          '½(6 × 4) × 8 = 12 × 8 = 96 cm³ (not 120 cm³!).',
          'MGM626',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Check each water-displacement reading in a measuring cylinder.',
        [
          { text: '200 mL → 265 mL', isImpostor: false },
          { text: '310 mL → 375 mL', isImpostor: false },
          { text: '145 mL → 210 mL', isImpostor: false },
          { text: '250 mL → 325 mL', isImpostor: true },
        ],
        'Three submerged solids each displace exactly 65 mL (65 cm³) of water.',
        '325 mL − 250 mL = 75 mL (75 cm³), NOT 65 cm³!',
        'MGM627',
        rng,
      );
    }

    case 'G6-U8': {
      if (v === 0) {
        return finalizeOddOneOut(
          'Spot the Impostor! Three pie-chart descriptions represent the exact same sector size (one quarter). Which one does NOT?',
          [
            { text: '90° sector', isImpostor: false },
            { text: '25% of the pie', isImpostor: false },
            { text: '15 out of 60 students', isImpostor: false },
            { text: '72° sector', isImpostor: true },
          ],
          '90°, 25%, and 15/60 all represent exactly 1/4 of a pie chart.',
          '72° / 360° = 1/5 = 20%, NOT 25%!',
          'CDH631',
          rng,
        );
      }
      return finalizeOddOneOut(
        'Spot the Impostor! Find the MEAN (average) of each 4-number dataset.',
        [
          { text: '10, 14, 16, 20', isImpostor: false },
          { text: '12, 15, 15, 18', isImpostor: false },
          { text: '8, 12, 18, 22', isImpostor: false },
          { text: '10, 14, 18, 26', isImpostor: true },
        ],
        'Three datasets all sum to 60 and have a mean of 60 ÷ 4 = 15.',
        '10 + 14 + 18 + 26 = 68 → mean = 17 (not 15!).',
        'CDH632',
        rng,
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 24-Unit Procedural Progressive-Clue "Who Am I?" Riddle Bank (3 → 2 → 1 pts)
// Every Clue 1 narrows category, Clue 2 narrows sharply, Clue 3 clinches uniquely!
// ---------------------------------------------------------------------------

function buildProgressiveRiddleForUnit(
  unitId: CurriculumUnitId,
  tier: DifficultyTier,
  variantIndex: number,
  rng: Rng,
): ProgressiveRiddleSpec {
  const v = variantIndex % 2;

  switch (unitId) {
    case 'G4-U1': {
      if (v === 0) {
        const th = rng.int(2, 8);
        const h = rng.int(1, 7);
        const t = rng.int(2, 8);
        const o = rng.pick([0, 5]);
        const num = th * 1000 + h * 100 + t * 10 + o;
        return {
          title: 'Who Am I? · Place Value Detective',
          clues: [
            `I am a 4-digit multiple of 5 between ${th},000 and ${th},999.`,
            `My hundreds digit is ${h}, and my tens digit is ${t}.`,
            o === 0
              ? 'I am an EVEN number (my ones digit is 0).'
              : 'I am an ODD number (my ones digit is 5).',
          ],
          pointScale: [3, 2, 1],
          answer: num.toLocaleString('en-US'),
          explanation: `Thousands = ${th}, hundreds = ${h}, tens = ${t}, ones = ${o} → ${num.toLocaleString('en-US')}.`,
          outcomeCode: 'NAN404',
        };
      }
      const n = rng.pick([24, 36, 48, 56, 72]);
      const factorA = n === 56 ? 7 : 6;
      const factorB = n / factorA;
      return {
        title: 'Who Am I? · Number Property Detective',
        clues: [
          `I am an even 2-digit number between ${n - 10} and ${n + 10}.`,
          `I am a multiple of ${factorA}.`,
          `Dividing me by ${factorA} gives exactly ${factorB}.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(n),
        explanation: `${factorA} × ${factorB} = ${n}.`,
        outcomeCode: 'NAN408',
      };
    }

    case 'G4-U2': {
      if (v === 0) {
        const f1 = rng.int(6, 9);
        const f2 = rng.int(4, 9);
        const prod = f1 * f2;
        const sumDigits = String(prod)
          .split('')
          .reduce((s, ch) => s + Number(ch), 0);
        return {
          title: 'Who Am I? · Multiplication Mystery',
          clues: [
            `I am a 2-digit product in the ${f1} times table.`,
            `I am greater than ${f1 * (f2 - 1)} and less than ${f1 * (f2 + 1)}.`,
            `My digits add up to ${sumDigits} (and ${f1} × ${f2} makes me).`,
          ],
          pointScale: [3, 2, 1],
          answer: String(prod),
          explanation: `${f1} × ${f2} = ${prod} (digit sum = ${sumDigits}).`,
          outcomeCode: 'NAO410',
        };
      }
      const q = rng.int(5, 11);
      const d = rng.int(4, 8);
      const rem = rng.int(1, d - 1);
      const dividend = q * d + rem;
      return {
        title: 'Who Am I? · Remainder Riddle',
        clues: [
          `I am a whole number between ${q * d} and ${(q + 1) * d}.`,
          `When you divide me by ${d}, the quotient is ${q}.`,
          `There is a remainder of ${rem} left over.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(dividend),
        explanation: `${q} × ${d} + ${rem} = ${dividend}.`,
        outcomeCode: 'NAO411',
      };
    }

    case 'G4-U3': {
      if (v === 0) {
        const mult = rng.pick([2, 3, 4]);
        const num = 3 * mult;
        const den = 4 * mult;
        return {
          title: 'Who Am I? · Equivalent Fraction Detective',
          clues: [
            'I am a proper fraction equivalent to 3/4.',
            `My denominator is a multiple of 4 between ${den - 3} and ${den + 3}.`,
            `My numerator and denominator add up to ${num + den}.`,
          ],
          pointScale: [3, 2, 1],
          answer: `${num}/${den}`,
          explanation: `3/4 = ${num}/${den}, and ${num} + ${den} = ${num + den}.`,
          outcomeCode: 'NAF414',
        };
      }
      const den = rng.pick([6, 8, 10, 12]);
      const n1 = rng.int(1, Math.floor(den / 2) - 1);
      const n2 = rng.int(2, Math.floor(den / 2));
      const sumN = n1 + n2;
      const g = gcd(sumN, den);
      const simple = g > 1 ? `${sumN / g}/${den / g}` : `${sumN}/${den}`;
      return {
        title: 'Who Am I? · Fraction Sum Mystery',
        clues: [
          `I am a proper fraction with denominator ${den} before simplifying.`,
          `I am bigger than ${n2}/${den} by exactly ${n1}/${den}.`,
          `Add ${n1}/${den} + ${n2}/${den} to reveal me!`,
        ],
        pointScale: [3, 2, 1],
        answer: g > 1 ? `${sumN}/${den} (or ${simple})` : `${sumN}/${den}`,
        explanation: `${n1}/${den} + ${n2}/${den} = ${sumN}/${den}${g > 1 ? ` = ${simple}` : ''}.`,
        outcomeCode: 'NAF416',
      };
    }

    case 'G4-U4': {
      if (v === 0) {
        const tenths = rng.int(2, 8);
        const hundredths = rng.int(1, 9);
        const val = `${tenths}${hundredths}`;
        const dec = `0.${val}`;
        const comp = formatDecimal((100 - Number(val)) / 100, 2);
        return {
          title: 'Who Am I? · Decimal Bond Detective',
          clues: [
            'I am a decimal between 0 and 1 with 2 decimal places.',
            `My tenths digit is ${tenths}, and my hundredths digit is ${hundredths}.`,
            `Together with ${comp}, I make exactly 1 whole.`,
          ],
          pointScale: [3, 2, 1],
          answer: dec,
          explanation: `${tenths} tenths + ${hundredths} hundredths = ${dec} (${dec} + ${comp} = 1).`,
          outcomeCode: 'NAF420',
        };
      }
      const price = rng.pick([12.5, 14.25, 16.75, 18.5]);
      const change = formatDecimal(20 - price, 2);
      return {
        title: 'Who Am I? · Maldivian Rufiyaa Change Riddle',
        clues: [
          'I am an amount of change in MVR from a MVR 20 note.',
          `I am less than MVR 10.00.`,
          `A student buys a school book costing MVR ${formatDecimal(price, 2)} with MVR 20.00.`,
        ],
        pointScale: [3, 2, 1],
        answer: `MVR ${change}`,
        explanation: `MVR 20.00 − MVR ${formatDecimal(price, 2)} = MVR ${change}.`,
        outcomeCode: 'NAF421',
      };
    }

    case 'G4-U5': {
      if (v === 0) {
        const l = rng.int(7, 14);
        const w = rng.int(3, l - 2);
        const perim = 2 * (l + w);
        return {
          title: 'Who Am I? · Perimeter Mystery',
          clues: [
            'I am the perimeter of a rectangular classroom garden measured in metres.',
            `Two of my opposite sides are each ${l} m long.`,
            `My shorter width is ${w} m.`,
          ],
          pointScale: [3, 2, 1],
          answer: `${perim} m`,
          explanation: `Perimeter = ${l} + ${w} + ${l} + ${w} = ${perim} m.`,
          outcomeCode: 'MGM424',
        };
      }
      const h = rng.int(13, 18);
      const m = rng.pick([15, 25, 40, 45]);
      const h12 = h - 12;
      return {
        title: 'Who Am I? · 24-Hour Ferry Clock',
        clues: [
          'I am a 24-hour clock time in the afternoon (pm).',
          `My minutes display is :${String(m).padStart(2, '0')}.`,
          `On a 12-hour clock, I am written as ${h12}:${String(m).padStart(2, '0')} pm.`,
        ],
        pointScale: [3, 2, 1],
        answer: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`,
        explanation: `Add 12 hours to ${h12}:${String(m).padStart(2, '0')} pm → ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}.`,
        outcomeCode: 'MGT425',
      };
    }

    case 'G4-U6': {
      if (v === 0) {
        const shapes = [
          {
            clues: [
              'I am a quadrilateral with 2 pairs of parallel sides.',
              'All 4 of my sides are equal in length.',
              'I have NO right angles and exactly 2 lines of symmetry.',
            ] as [string, string, string],
            answer: 'Rhombus',
            explanation: 'A rhombus has 4 equal sides, 2 pairs of parallel sides, 0 right angles, and 2 diagonal lines of symmetry.',
            code: 'MGS428',
          },
          {
            clues: [
              'I am a quadrilateral with 4 right angles (90°).',
              'My opposite sides are equal, but adjacent sides have DIFFERENT lengths.',
              'I have exactly 2 lines of symmetry (vertical and horizontal, NOT diagonals).',
            ] as [string, string, string],
            answer: 'Rectangle',
            explanation: 'A non-square rectangle has 4 right angles and exactly 2 lines of symmetry.',
            code: 'MGS429',
          },
        ];
        const picked = rng.pick(shapes);
        return {
          title: 'Who Am I? · Geometry Shape Detective',
          clues: picked.clues,
          pointScale: [3, 2, 1],
          answer: picked.answer,
          explanation: picked.explanation,
          outcomeCode: picked.code,
        };
      }
      return {
        title: 'Who Am I? · 8-Point Compass Navigator',
        clues: [
          'I am one of the 8 standard compass directions used by Maldivian dhoni captains.',
          'Start facing North (N) and turn 135° clockwise.',
          'I am directly opposite to North-West (NW).',
        ],
        pointScale: [3, 2, 1],
        answer: 'South-East (SE)',
        explanation: 'Turning 135° clockwise from North passes E (90°) and lands on South-East (SE).',
        outcomeCode: 'MGP431',
      };
    }

    case 'G4-U7': {
      if (v === 1) {
        const scale = rng.pick([4, 5, 6]);
        const icons = rng.int(5, 9);
        const val = scale * icons;
        return {
          title: 'Who Am I? · Pictograph Scale Mystery',
          clues: [
            `I am the number of library books shown by one row of a pictograph.`,
            `Each book symbol on the chart represents ${scale} books.`,
            `There are ${icons} full book symbols in my row!`,
          ],
          pointScale: [3, 2, 1],
          answer: `${val} books`,
          explanation: `${icons} symbols × ${scale} books per symbol = ${val} books.`,
          outcomeCode: 'CDH433',
        };
      }
      const total = rng.pick([32, 36, 40]);
      const b1 = Math.floor(total * 0.35);
      const b2 = Math.floor(total * 0.25);
      const b3 = total - b1 - b2;
      return {
        title: 'Who Am I? · Missing Bar Mystery',
        clues: [
          `I am the height of Bar C on a 3-bar class survey of ${total} students.`,
          `Bar A shows ${b1} students and Bar B shows ${b2} students.`,
          `Together, Bar A + Bar B account for ${b1 + b2} students.`,
        ],
        pointScale: [3, 2, 1],
        answer: `${b3} students`,
        explanation: `${total} − (${b1} + ${b2}) = ${b3} students.`,
        outcomeCode: 'CDH432',
      };
    }

    case 'G4-U8': {
      const x = rng.int(6, 15);
      const m = rng.int(3, 5);
      const add = rng.int(4, 11);
      const result = x * m + add;
      return {
        title: 'Who Am I? · Work-Backwards Mystery',
        clues: [
          `I am a whole number between 5 and 16.`,
          `If you multiply me by ${m}, then add ${add}, you get ${result}.`,
          `Subtracting ${add} from ${result} leaves ${x * m}.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(x),
        explanation: `Work backwards: (${result} − ${add}) ÷ ${m} = ${x * m} ÷ ${m} = ${x}.`,
        outcomeCode: 'MPS403',
      };
    }

    case 'G5-U1': {
      if (v === 0) {
        const cases = [
          {
            answer: '64',
            clues: [
              'I am a 2-digit square number between 20 and 90.',
              'I am an EVEN number.',
              'The sum of my two digits is 10.',
            ] as [string, string, string],
            explanation: '8² = 64 is even and 6 + 4 = 10 (only match!).',
            code: 'NAN508',
          },
          {
            answer: '36',
            clues: [
              'I am a 2-digit number that is BOTH a square number AND a triangular number!',
              'I am an EVEN number less than 50.',
              'My digits add up to 9.',
            ] as [string, string, string],
            explanation: '36 = 6² (square) and 1+2+3+4+5+6+7+8 = 36 (triangular).',
            code: 'NAN509',
          },
        ];
        const c = rng.pick(cases);
        return {
          title: 'Who Am I? · Special Number Detective',
          clues: c.clues,
          pointScale: [3, 2, 1],
          answer: c.answer,
          explanation: c.explanation,
          outcomeCode: c.code,
        };
      }
      const pairs: readonly [number, number, number][] = [
        [6, 8, 24],
        [4, 9, 36],
        [6, 10, 30],
        [8, 12, 24],
      ];
      const [a, b, lcmVal] = rng.pick(pairs);
      return {
        title: 'Who Am I? · LCM Detective',
        clues: [
          `I am a common multiple of ${a} and ${b}.`,
          `I am less than ${a * b}.`,
          `I am the SMALLEST (Least) common multiple of ${a} and ${b}.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(lcmVal),
        explanation: `Multiples of ${a} and ${b} first meet at ${lcmVal}.`,
        outcomeCode: 'NAN511',
      };
    }

    case 'G5-U2': {
      if (v === 0) {
        const a = rng.int(4, 9);
        const b = rng.int(2, 6);
        const c = rng.int(3, 5);
        const ans = (a + b) * c;
        return {
          title: 'Who Am I? · BODMAS Mystery',
          clues: [
            `I am the result of a 3-number expression using brackets and multiplication by ${c}.`,
            `Inside the brackets, two numbers add up to ${a + b}.`,
            `Evaluate (${a} + ${b}) × ${c} to find me!`,
          ],
          pointScale: [3, 2, 1],
          answer: String(ans),
          explanation: `Brackets first: ${a} + ${b} = ${a + b}; then ${a + b} × ${c} = ${ans}.`,
          outcomeCode: 'NAO514',
        };
      }
      const start = rng.int(3, 7);
      const drop = start + rng.int(4, 9);
      const end = start - drop;
      return {
        title: 'Who Am I? · Negative Integer Mystery',
        clues: [
          'I am a negative integer below zero.',
          `Start at +${start} on a number line and move ${drop} steps to the left.`,
          `I am ${Math.abs(end)} units below 0.`,
        ],
        pointScale: [3, 2, 1],
        answer: `−${Math.abs(end)}`,
        explanation: `${start} − ${drop} = −${Math.abs(end)}.`,
        outcomeCode: 'NAO515',
      };
    }

    case 'G5-U3': {
      const den = rng.pick([4, 5, 6]);
      const whole = rng.int(2, 4);
      const rem = rng.int(1, den - 1);
      const impNum = whole * den + rem;
      return {
        title: 'Who Am I? · Mixed Number Detective',
        clues: [
          `I am a mixed number between ${whole} and ${whole + 1}.`,
          `My fractional part has denominator ${den}.`,
          `As an improper fraction, I am written as ${impNum}/${den}.`,
        ],
        pointScale: [3, 2, 1],
        answer: `${whole} ${rem}/${den}`,
        explanation: `${impNum} ÷ ${den} = ${whole} remainder ${rem} → ${whole} ${rem}/${den}.`,
        outcomeCode: 'NAF517',
      };
    }

    case 'G5-U4': {
      const w = rng.int(2, 8);
      const t = rng.int(3, 8);
      return {
        title: 'Who Am I? · Rounding Boundary Detective',
        clues: [
          `I am a decimal with 2 decimal places that rounds to ${w}.${t} (to 1 d.p.).`,
          `I am GREATER than ${w}.${t}.`,
          `I am the LARGEST possible 2-d.p. decimal that still rounds down to ${w}.${t}.`,
        ],
        pointScale: [3, 2, 1],
        answer: `${w}.${t}4`,
        explanation: `${w}.${t}4 rounds down to ${w}.${t}, whereas ${w}.${t}5 would round up to ${w}.${t + 1}.`,
        outcomeCode: 'NAF523',
      };
    }

    case 'G5-U5': {
      const l = rng.int(4, 7);
      const w = rng.int(3, 5);
      const h = rng.int(2, 5);
      const vol = l * w * h;
      return {
        title: 'Who Am I? · Cuboid Tank Height',
        clues: [
          `I am the height (in cm) of a rectangular water tank whose total volume is ${vol} cm³.`,
          `The base of the tank is ${l} cm long and ${w} cm wide.`,
          `The base area is ${l * w} cm² — divide the volume by the base area to find me!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${h} cm`,
        explanation: `Height = ${vol} ÷ (${l} × ${w}) = ${vol} ÷ ${l * w} = ${h} cm.`,
        outcomeCode: 'MGM526',
      };
    }

    case 'G5-U6': {
      if (v === 0) {
        const base = rng.pick([45, 50, 55, 65, 70]);
        const apex = 180 - 2 * base;
        return {
          title: 'Who Am I? · Triangle Angle Mystery',
          clues: [
            'I am one interior angle inside an isosceles triangle.',
            `The two equal base angles each measure ${base}°.`,
            `All three angles in any triangle sum to 180° (base angles total ${2 * base}°).`,
          ],
          pointScale: [3, 2, 1],
          answer: `${apex}°`,
          explanation: `180° − (${base}° + ${base}°) = ${apex}°.`,
          outcomeCode: 'MGS529',
        };
      }
      const acute = rng.pick([50, 65, 80, 110, 125]);
      return {
        title: 'Who Am I? · 360° Full-Turn Detective',
        clues: [
          'I am a reflex angle (greater than 180° and less than 360°).',
          `Together with an angle of ${acute}°, I complete a full turn around a point.`,
          `Subtract ${acute}° from 360° to find me!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${360 - acute}°`,
        explanation: `360° − ${acute}° = ${360 - acute}°.`,
        outcomeCode: 'MGP531',
      };
    }

    case 'G5-U7': {
      const both = rng.int(4, 9);
      const onlyA = rng.int(5, 11);
      const onlyB = rng.int(5, 10);
      const total = onlyA + both + onlyB;
      return {
        title: 'Who Am I? · Venn Overlap Detective',
        clues: [
          `In a class of ${total} students, every student plays Football, Swimming, or both.`,
          `${onlyA + both} students play Football and ${onlyB + both} students do Swimming.`,
          `Adding both circles gives ${onlyA + onlyB + 2 * both}, which is ${both} more than ${total}!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${both} students`,
        explanation: `Overlap = (${onlyA + both} + ${onlyB + both}) − ${total} = ${both} students play both.`,
        outcomeCode: 'CDH534',
      };
    }

    case 'G5-U8': {
      const mid = rng.int(12, tier === 'challenge' ? 35 : 24);
      const sum = mid * 3;
      return {
        title: 'Who Am I? · Consecutive Number Riddle',
        clues: [
          `I am the LARGEST of three consecutive whole numbers.`,
          `All three consecutive numbers add up to ${sum}.`,
          `The middle number is ${sum} ÷ 3 = ${mid}.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(mid + 1),
        explanation: `The three consecutive numbers are ${mid - 1}, ${mid}, ${mid + 1}, so the largest is ${mid + 1}.`,
        outcomeCode: 'MPS502',
      };
    }

    case 'G6-U1': {
      if (v === 0) {
        const w = rng.int(3, 8);
        const t = rng.int(2, 7);
        const h = rng.int(2, 7);
        return {
          title: 'Who Am I? · 2-d.p. Rounding Boundary',
          clues: [
            `I am a 3-decimal-place number that rounds to ${w}.${t}${h} (to 2 d.p.).`,
            `I am GREATER than ${w}.${t}${h}.`,
            `I am the LARGEST possible 3-d.p. number that still rounds down to ${w}.${t}${h}.`,
          ],
          pointScale: [3, 2, 1],
          answer: `${w}.${t}${h}4`,
          explanation: `${w}.${t}${h}4 rounds down to ${w}.${t}${h}, while ${w}.${t}${h}5 would round up to ${w}.${t}${h + 1}.`,
          outcomeCode: 'NAN604',
        };
      }
      const m = rng.int(3, 6);
      const c = rng.int(2, 9);
      const n = rng.int(9, 14);
      const val = m * n + c;
      return {
        title: 'Who Am I? · Linear Pattern Term',
        clues: [
          `I am a term in a linear sequence that increases by +${m} each step.`,
          `The sequence starts at ${m + c}, ${2 * m + c}, ${3 * m + c}, ... (rule ${m}n + ${c}).`,
          `I am the ${n}th term of this sequence!`,
        ],
        pointScale: [3, 2, 1],
        answer: String(val),
        explanation: `Substitute n = ${n}: (${m} × ${n}) + ${c} = ${val}.`,
        outcomeCode: 'NAA605',
      };
    }

    case 'G6-U2': {
      if (v === 0) {
        const x = rng.int(2, 5);
        const y = rng.int(1, 5);
        return {
          title: 'Who Am I? · 4-Quadrant Reflection',
          clues: [
            'I am a coordinate point (x, y) in Quadrant III (both x and y are negative).',
            `Start from (${x}, −${y}) in Quadrant IV.`,
            'Reflect across the y-axis to land right on me!',
          ],
          pointScale: [3, 2, 1],
          answer: `(−${x}, −${y})`,
          explanation: `Reflecting across the y-axis negates x while keeping y unchanged → (−${x}, −${y}).`,
          outcomeCode: 'NAA606',
        };
      }
      const sol = rng.int(6, 15);
      const m = rng.int(3, 6);
      const b = rng.int(4, 13);
      const rhs = m * sol + b;
      return {
        title: 'Who Am I? · Linear Equation Mystery',
        clues: [
          'I am a whole-number solution x to a two-step algebraic equation.',
          `Multiplying me by ${m} and then adding ${b} gives ${rhs}.`,
          `Solve ${m}x + ${b} = ${rhs} to reveal me!`,
        ],
        pointScale: [3, 2, 1],
        answer: `x = ${sol}`,
        explanation: `Subtract ${b}: ${m}x = ${m * sol}; divide by ${m} → x = ${sol}.`,
        outcomeCode: 'NAA608',
      };
    }

    case 'G6-U3': {
      if (v === 0) {
        const a = rng.int(4, 8);
        const b = rng.int(3, 7);
        const prod = -(a * b);
        return {
          title: 'Who Am I? · Signed Integer Product',
          clues: [
            'I am a negative integer formed by multiplying two integers with opposite signs.',
            `My absolute value is between ${a * b - 5} and ${a * b + 5}.`,
            `Compute (−${a}) × ${b} to find me!`,
          ],
          pointScale: [3, 2, 1],
          answer: `−${Math.abs(prod)}`,
          explanation: `Negative × Positive = Negative: (−${a}) × ${b} = −${Math.abs(prod)}.`,
          outcomeCode: 'NAO609',
        };
      }
      const savePerWk = rng.pick([40, 50, 60, 75]);
      const weeks = rng.int(5, 9);
      const goal = savePerWk * weeks;
      return {
        title: 'Who Am I? · Island Savings Budget',
        clues: [
          `I am a number of full weeks needed to reach a class savings goal of MVR ${goal}.`,
          `Every week the class earns MVR ${savePerWk + 80} and spends MVR 80 on craft supplies.`,
          `Divide the goal (MVR ${goal}) by the weekly net saving (MVR ${savePerWk})!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${weeks} weeks`,
        explanation: `Net weekly saving = MVR ${savePerWk}; MVR ${goal} ÷ MVR ${savePerWk} = ${weeks} weeks.`,
        outcomeCode: 'NAO611',
      };
    }

    case 'G6-U4': {
      if (v === 0) {
        const cases: readonly [string, string, string, string][] = [
          ['3/4', '3/8', '2', '3/4 × 8/3 = 24/12 = 2'],
          ['4/5', '2/15', '6', '4/5 × 15/2 = 60/10 = 6'],
          ['7/8', '7/24', '3', '7/8 × 24/7 = 24/8 = 3'],
        ];
        const [f1, f2, ans, exp] = rng.pick(cases);
        return {
          title: 'Who Am I? · Reciprocal Division Mystery',
          clues: [
            'I am a whole number obtained by dividing two proper fractions.',
            `Divide ${f1} by ${f2} using Keep–Change–Flip.`,
            `Multiply ${f1} by the reciprocal of ${f2}!`,
          ],
          pointScale: [3, 2, 1],
          answer: ans,
          explanation: `${f1} ÷ ${f2} = ${exp}.`,
          outcomeCode: 'NAF614',
        };
      }
      const dec = rng.int(14, 48) / 10;
      const mult = rng.pick([100, 1000]);
      const ans = Math.round(dec * mult);
      return {
        title: 'Who Am I? · Power-of-10 Decimal Shift',
        clues: [
          `I am the result of multiplying a 1-d.p. decimal by ${mult.toLocaleString('en-US')}.`,
          `My digits shift ${mult === 100 ? '2' : '3'} places to the left across the place-value chart.`,
          `Compute ${formatDecimal(dec, 1)} × ${mult.toLocaleString('en-US')} to find me!`,
        ],
        pointScale: [3, 2, 1],
        answer: ans.toLocaleString('en-US'),
        explanation: `${formatDecimal(dec, 1)} × ${mult.toLocaleString('en-US')} = ${ans.toLocaleString('en-US')}.`,
        outcomeCode: 'NAF615',
      };
    }

    case 'G6-U5': {
      if (v === 0) {
        const orig = rng.pick([160, 200, 240, 300]);
        const disc = rng.pick([15, 20, 25]);
        const off = (orig * disc) / 100;
        const sale = orig - off;
        return {
          title: 'Who Am I? · Malé Sale Price Detective',
          clues: [
            `I am the discounted MVR sale price of an item originally priced at MVR ${orig}.`,
            `The shop takes ${disc}% off the original price.`,
            `The discount is MVR ${off} — subtract it from MVR ${orig}!`,
          ],
          pointScale: [3, 2, 1],
          answer: `MVR ${sale}`,
          explanation: `${disc}% of MVR ${orig} = MVR ${off}; MVR ${orig} − MVR ${off} = MVR ${sale}.`,
          outcomeCode: 'NAF618',
        };
      }
      const ra = rng.pick([2, 3, 4]);
      const rb = ra + rng.pick([1, 2, 3]);
      const k = rng.int(5, 11);
      const total = (ra + rb) * k;
      return {
        title: 'Who Am I? · Ratio Share Mystery',
        clues: [
          `A jar of ${total} shells is shared in the ratio ${ra} : ${rb}.`,
          `There are ${ra + rb} equal ratio parts in total (each part = ${k} shells).`,
          `I am the LARGER share (${rb} parts)!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${rb * k} shells`,
        explanation: `1 part = ${total} ÷ ${ra + rb} = ${k}; larger share = ${rb} × ${k} = ${rb * k} shells.`,
        outcomeCode: 'NAR620',
      };
    }

    case 'G6-U6': {
      if (v === 0) {
        return {
          title: 'Who Am I? · 3D Solid Net Detective',
          clues: [
            'I am a 3D prism with 5 flat faces and 9 straight edges.',
            'My 2D net is made from 2 congruent triangles and 3 rectangles.',
            'I have 6 vertices and a uniform triangular cross-section.',
          ],
          pointScale: [3, 2, 1],
          answer: 'Triangular Prism',
          explanation: 'A Triangular Prism has 2 triangular bases + 3 rectangular faces (5 faces, 9 edges, 6 vertices).',
          outcomeCode: 'MGS621',
        };
      }
      const q1 = rng.int(70, 95);
      const q2 = rng.int(80, 105);
      const q3 = rng.int(75, 100);
      const q4 = 360 - q1 - q2 - q3;
      return {
        title: 'Who Am I? · Quadrilateral Angle Detective',
        clues: [
          'I am the fourth interior angle of a quadrilateral.',
          `The other three angles measure ${q1}°, ${q2}°, and ${q3}°.`,
          `Subtract their sum (${q1 + q2 + q3}°) from 360° to find me!`,
        ],
        pointScale: [3, 2, 1],
        answer: `${q4}°`,
        explanation: `Angles in a quadrilateral sum to 360°: 360° − ${q1 + q2 + q3}° = ${q4}°.`,
        outcomeCode: 'MGP625',
      };
    }

    case 'G6-U7': {
      if (v === 0) {
        const b = rng.pick([6, 8, 10]);
        const h = rng.int(4, 7);
        const len = rng.int(6, 11);
        const vol = (b * h * len) / 2;
        return {
          title: 'Who Am I? · Triangular Prism Volume',
          clues: [
            'I am the volume (in cm³) of a triangular prism.',
            `My triangular cross-section has base ${b} cm and height ${h} cm (area = ${(b * h) / 2} cm²).`,
            `My prism length is ${len} cm — multiply cross-section area by ${len}!`,
          ],
          pointScale: [3, 2, 1],
          answer: `${vol} cm³`,
          explanation: `Volume = ½ × ${b} × ${h} × ${len} = ${(b * h) / 2} × ${len} = ${vol} cm³.`,
          outcomeCode: 'MGM626',
        };
      }
      const startH = rng.int(8, 13);
      const startM = rng.pick([15, 25, 40]);
      const dur = rng.pick([85, 95, 105]);
      const endTotal = startH * 60 + startM + dur;
      const eh = Math.floor(endTotal / 60);
      const em = endTotal % 60;
      return {
        title: 'Who Am I? · RTL Ferry Timetable Arrival',
        clues: [
          'I am a 24-hour arrival time on an inter-island ferry schedule.',
          `The ferry leaves at ${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}.`,
          `The crossing takes ${Math.floor(dur / 60)} h ${dur % 60} min.`,
        ],
        pointScale: [3, 2, 1],
        answer: `${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}`,
        explanation: `${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')} + ${Math.floor(dur / 60)} h ${dur % 60} min = ${String(eh).padStart(2, '0')}:${String(em).padStart(2, '0')}.`,
        outcomeCode: 'MGM629',
      };
    }

    case 'G6-U8': {
      if (v === 0) {
        const total = rng.pick([36, 40, 60, 72]);
        const fracDen = rng.pick([4, 6, 9, 10]);
        const validDen = total % fracDen === 0 ? fracDen : 4;
        const count = total / validDen;
        const deg = 360 / validDen;
        return {
          title: 'Who Am I? · Pie Chart Sector Angle',
          clues: [
            'I am a sector angle (in degrees) on a 360° pie chart.',
            `In a survey of ${total} students, ${count} chose Coral Reef Ecology.`,
            `That group is 1/${validDen} of the whole circle (360° ÷ ${validDen})!`,
          ],
          pointScale: [3, 2, 1],
          answer: `${deg}°`,
          explanation: `(${count} / ${total}) × 360° = 360° ÷ ${validDen} = ${deg}°.`,
          outcomeCode: 'CDH631',
        };
      }
      const mid = rng.int(16, tier === 'challenge' ? 38 : 26);
      const sum5 = mid * 5;
      return {
        title: 'Who Am I? · Mean & Consecutive Numbers',
        clues: [
          'I am the LARGEST of five consecutive whole numbers.',
          `The sum of all five consecutive numbers is ${sum5}.`,
          `Their mean (middle number) is ${sum5} ÷ 5 = ${mid}.`,
        ],
        pointScale: [3, 2, 1],
        answer: String(mid + 2),
        explanation: `The five numbers are ${mid - 2}, ${mid - 1}, ${mid}, ${mid + 1}, ${mid + 2}, so the largest is ${mid + 2}.`,
        outcomeCode: 'MPS603',
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Outcome Question Harvesting (Visual Challenges & Mental Sprints)
// ---------------------------------------------------------------------------

interface HarvestedOutcomePool {
  outcome: SyllabusOutcome;
  visualItems: QuestionItem[];
  mentalItems: QuestionItem[];
}

function harvestOutcomePools(
  outcomes: readonly SyllabusOutcome[],
  tier: DifficultyTier,
  seed: string,
): HarvestedOutcomePool[] {
  return outcomes.map((outcome) => {
    const ws = generateWorksheet(
      {
        outcomeCode: outcome.code,
        tier,
        questionCount: 8,
        seed: `${seed}-PQ-${outcome.code}`,
        includeAnswerKey: true,
        includeMpsReflection: false,
        schoolName: '',
      },
      outcome,
    );

    const all = ws?.questions ?? [];
    // Prefer concrete non-draw-box items for whole-class projector reveal
    const concrete = all.filter((q) => q.workspace !== 'draw-box');
    const source = concrete.length >= 2 ? concrete : all;

    const visualItems = source.filter((q) => Boolean(q.visual));
    const mentalItems = source.filter((q) => !q.visual);

    return {
      outcome,
      visualItems,
      mentalItems: mentalItems.length > 0 ? mentalItems : source,
    };
  });
}

// ---------------------------------------------------------------------------
// Main Public API: Full-Unit Quiz Show (8 or 12 Rounds)
// ---------------------------------------------------------------------------

/**
 * Generates a deterministic, indicator-complete whole-class Projector Quiz Show
 * mapped to all outcomes of the chosen NIE Curriculum Unit.
 */
export function generateProjectorQuiz(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  roundCount: QuizRoundCount;
  seed: string;
}): ProjectorQuizSession {
  const unit = getUnitById(options.unitId);
  const outcomes = getOutcomesForUnit(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-PQUIZ-${options.unitId}-${options.tier}-${options.roundCount}`,
  );

  const pools = harvestOutcomePools(outcomes, options.tier, normalizedSeed);
  const poolByCode = new Map<string, HarvestedOutcomePool>(
    pools.map((p) => [p.outcome.code, p]),
  );
  const outcomeByCode = new Map<string, SyllabusOutcome>(
    outcomes.map((o) => [o.code, o]),
  );

  const riddleSheet = generateRiddleSheet({
    unitId: options.unitId,
    tier: options.tier,
    seed: `${normalizedSeed}-QUIZ`,
  });

  // Also grab quick-fire mental pairs for snappy Mental Sprint fallbacks
  const quickPairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    10,
    createRng(`${normalizedSeed}-MENTAL-${options.unitId}-${options.tier}`),
  );
  let pairCursor = 0;

  // Build specialty rounds first so we know which outcomes they already cover
  const odd1 = buildOddOneOutForUnit(options.unitId, options.tier, 0, rng);
  const odd2 = buildOddOneOutForUnit(options.unitId, options.tier, 1, rng);
  const rid1 = buildProgressiveRiddleForUnit(options.unitId, options.tier, 0, rng);
  let rid2 = buildProgressiveRiddleForUnit(options.unitId, options.tier, 1, rng);
  const cryptAnsKey = canonicalAnswerKey(riddleSheet.iconCryptarithm.answer);
  for (
    let tries = 0;
    tries < 12 &&
    (canonicalAnswerKey(rid2.answer) === canonicalAnswerKey(rid1.answer) ||
      canonicalAnswerKey(rid2.answer) === cryptAnsKey);
    tries++
  ) {
    rid2 = buildProgressiveRiddleForUnit(options.unitId, options.tier, 1, rng);
  }

  // Track which outcomes have been assigned so 100% of unit outcomes are covered
  const coveredSet = new Set<string>();
  const visualCursor = new Map<string, number>();
  const mentalCursor = new Map<string, number>();
  const usedPrompts = new Set<string>();
  const usedAnswerKeys = new Set<string>([
    canonicalAnswerKey(rid1.answer),
    canonicalAnswerKey(riddleSheet.iconCryptarithm.answer),
    ...(options.roundCount === 12 ? [canonicalAnswerKey(rid2.answer)] : []),
  ]);

  // Helper to assign the next uncovered outcome (preferring one with visuals when requested)
  const pickOutcomeForSlot = (preferVisual: boolean): SyllabusOutcome => {
    const uncovered = outcomes.filter((o) => !coveredSet.has(o.code));
    if (uncovered.length > 0) {
      if (preferVisual) {
        const withVis = uncovered.find((o) => {
          const p = poolByCode.get(o.code);
          const idx = visualCursor.get(o.code) ?? 0;
          return p && idx < p.visualItems.length;
        });
        if (withVis) return withVis;
      }
      return uncovered[0];
    }

    // All outcomes already covered — pick one with remaining visual/mental items
    if (preferVisual) {
      const candidates = outcomes.filter((o) => {
        const p = poolByCode.get(o.code);
        const idx = visualCursor.get(o.code) ?? 0;
        return p && idx < p.visualItems.length;
      });
      if (candidates.length > 0) {
        return rng.pick(candidates);
      }
    }
    return rng.pick(outcomes);
  };

  // Pre-mark specialty outcome codes (only if they belong to this unit)
  const specialtyCodes =
    options.roundCount === 12
      ? [odd1.outcomeCode, odd2.outcomeCode, rid1.outcomeCode, rid2.outcomeCode]
      : [odd1.outcomeCode, rid1.outcomeCode];
  for (const code of specialtyCodes) {
    if (outcomeByCode.has(code)) {
      coveredSet.add(code);
    }
  }

  // Assign the Cryptarithm round to an uncovered outcome (so even 8-outcome G5-U1 hits 8/8!)
  const cryptOutcome =
    outcomes.find((o) => !coveredSet.has(o.code)) ?? outcomes[outcomes.length - 1];
  coveredSet.add(cryptOutcome.code);

  const makeVisualOrMentalRound = (
    roundNum: number,
    preferVisual: boolean,
  ): VisualChallengeRound | MentalSprintRound => {
    const outcome = pickOutcomeForSlot(preferVisual);
    coveredSet.add(outcome.code);
    const pool = poolByCode.get(outcome.code);

    if (preferVisual && pool && pool.visualItems.length > 0) {
      let idx = visualCursor.get(outcome.code) ?? 0;
      let picked: QuestionItem | null = null;
      while (idx < pool.visualItems.length) {
        const cand = pool.visualItems[idx];
        idx += 1;
        const ansKey = canonicalAnswerKey(cand.answer);
        if (cand.visual && !usedPrompts.has(cand.prompt) && !usedAnswerKeys.has(ansKey)) {
          picked = cand;
          break;
        }
      }
      visualCursor.set(outcome.code, idx);
      if (picked && picked.visual) {
        usedPrompts.add(picked.prompt);
        usedAnswerKeys.add(canonicalAnswerKey(picked.answer));
        return {
          id: `round-${roundNum}`,
          roundNumber: roundNum,
          kind: 'visual-challenge',
          badgeLabel: 'Visual Challenge',
          title: outcome.shortTitle,
          outcomeCode: outcome.code,
          outcomeTitle: outcome.shortTitle,
          points: 2,
          prompt: picked.prompt,
          dhivehiText: picked.dhivehiText,
          visual: picked.visual,
          answer: picked.answer,
          workingSteps:
            picked.workingSteps && picked.workingSteps.length > 0
              ? picked.workingSteps
              : [`Final Answer: ${picked.answer}`],
        };
      }
    }

    // Mental Sprint: pick concise non-visual item from outcome pool, or fall back to quickPair
    if (pool && pool.mentalItems.length > 0) {
      let idx = mentalCursor.get(outcome.code) ?? 0;
      let picked: QuestionItem | null = null;
      while (idx < pool.mentalItems.length) {
        const cand = pool.mentalItems[idx];
        idx += 1;
        const ansKey = canonicalAnswerKey(cand.answer);
        if (
          !usedPrompts.has(cand.prompt) &&
          !usedAnswerKeys.has(ansKey) &&
          cand.prompt.length <= 210
        ) {
          picked = cand;
          break;
        }
      }
      mentalCursor.set(outcome.code, idx);
      if (picked) {
        usedPrompts.add(picked.prompt);
        usedAnswerKeys.add(canonicalAnswerKey(picked.answer));
        if (picked.visual) {
          return {
            id: `round-${roundNum}`,
            roundNumber: roundNum,
            kind: 'visual-challenge',
            badgeLabel: 'Visual Challenge',
            title: outcome.shortTitle,
            outcomeCode: outcome.code,
            outcomeTitle: outcome.shortTitle,
            points: 2,
            prompt: picked.prompt,
            dhivehiText: picked.dhivehiText,
            visual: picked.visual,
            answer: picked.answer,
            workingSteps:
              picked.workingSteps && picked.workingSteps.length > 0
                ? picked.workingSteps
                : [`Final Answer: ${picked.answer}`],
          };
        }
        return {
          id: `round-${roundNum}`,
          roundNumber: roundNum,
          kind: 'mental-sprint',
          badgeLabel: 'Mental Sprint',
          title: outcome.shortTitle,
          outcomeCode: outcome.code,
          outcomeTitle: outcome.shortTitle,
          points: 1,
          prompt: picked.prompt,
          dhivehiText: picked.dhivehiText,
          answer: picked.answer,
          workingSteps:
            picked.workingSteps && picked.workingSteps.length > 0
              ? picked.workingSteps
              : [`Answer: ${picked.answer}`],
        };
      }
    }

    let pair = quickPairs[pairCursor % quickPairs.length];
    pairCursor += 1;
    for (let tries = 0; tries < quickPairs.length; tries++) {
      if (!usedAnswerKeys.has(canonicalAnswerKey(pair.answer))) break;
      pair = quickPairs[pairCursor % quickPairs.length];
      pairCursor += 1;
    }
    usedAnswerKeys.add(canonicalAnswerKey(pair.answer));
    return {
      id: `round-${roundNum}`,
      roundNumber: roundNum,
      kind: 'mental-sprint',
      badgeLabel: 'Mental Sprint',
      title: outcome.shortTitle,
      outcomeCode: outcome.code,
      outcomeTitle: outcome.shortTitle,
      points: 1,
      prompt: `Solve quickly on your mini-whiteboard: ${pair.prompt}`,
      answer: pair.answer,
      workingSteps: [`Quick check: ${pair.prompt} → ${pair.answer}`],
    };
  };

  const makeOddRound = (roundNum: number, spec: OddOneOutSpec): OddOneOutRound => {
    const out = outcomeByCode.get(spec.outcomeCode) ?? outcomes[0];
    return {
      id: `round-${roundNum}`,
      roundNumber: roundNum,
      kind: 'odd-one-out',
      badgeLabel: 'Odd One Out',
      title: 'Spot the Impostor',
      outcomeCode: out.code,
      outcomeTitle: out.shortTitle,
      points: 2,
      oddOneOut: { ...spec, outcomeCode: out.code },
    };
  };

  const makeRiddleRound = (
    roundNum: number,
    spec: ProgressiveRiddleSpec,
  ): ProgressiveRiddleRound => {
    const out = outcomeByCode.get(spec.outcomeCode) ?? outcomes[0];
    return {
      id: `round-${roundNum}`,
      roundNumber: roundNum,
      kind: 'progressive-riddle',
      badgeLabel: 'Who Am I? (3–2–1 pts)',
      title: spec.title,
      outcomeCode: out.code,
      outcomeTitle: out.shortTitle,
      points: 3,
      riddle: { ...spec, outcomeCode: out.code },
    };
  };

  const makeCryptarithmRound = (roundNum: number): CryptarithmRound => ({
    id: `round-${roundNum}`,
    roundNumber: roundNum,
    kind: 'cryptarithm',
    badgeLabel: 'Island Cryptarithm',
    title: riddleSheet.iconCryptarithm.title,
    outcomeCode: cryptOutcome.code,
    outcomeTitle: cryptOutcome.shortTitle,
    points: 3,
    cryptarithm: riddleSheet.iconCryptarithm,
  });

  // Carefully paced classroom game-show template (8 or 12 rounds)
  type SlotTemplate =
    | 'mental'
    | 'visual'
    | 'odd1'
    | 'odd2'
    | 'rid1'
    | 'rid2'
    | 'crypt';

  const template: SlotTemplate[] =
    options.roundCount === 8
      ? [
          'mental',
          'visual',
          'odd1',
          'visual',
          'rid1',
          'mental',
          'visual',
          'crypt',
        ]
      : [
          'mental',
          'visual',
          'odd1',
          'visual',
          'rid1',
          'mental',
          'visual',
          'odd2',
          'mental',
          'visual',
          'rid2',
          'crypt',
        ];

  const rounds: ProjectorQuizRound[] = template.map((slot, idx) => {
    const num = idx + 1;
    switch (slot) {
      case 'mental':
        return makeVisualOrMentalRound(num, false);
      case 'visual':
        return makeVisualOrMentalRound(num, true);
      case 'odd1':
        return makeOddRound(num, odd1);
      case 'odd2':
        return makeOddRound(num, odd2);
      case 'rid1':
        return makeRiddleRound(num, rid1);
      case 'rid2':
        return makeRiddleRound(num, rid2);
      case 'crypt':
        return makeCryptarithmRound(num);
    }
  });

  // Build NIE Outcome & Indicator coverage table
  const roundMap = new Map<string, number[]>();
  for (const r of rounds) {
    const arr = roundMap.get(r.outcomeCode) ?? [];
    arr.push(r.roundNumber);
    roundMap.set(r.outcomeCode, arr);
  }

  const coveredOutcomes = outcomes.filter((o) => roundMap.has(o.code));
  const indicatorCoverage: IndicatorCoverageItem[] = coveredOutcomes.map(
    (outcome) => ({
      outcomeCode: outcome.code,
      outcomeTitle: outcome.shortTitle,
      indicatorCodes: outcome.indicators.map((ind) => ind.code),
      roundNumbers: roundMap.get(outcome.code) ?? [],
    }),
  );

  return {
    unit,
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    roundCount: options.roundCount,
    seed: normalizedSeed,
    rounds,
    coveredOutcomes,
    indicatorCoverage,
  };
}

// ---------------------------------------------------------------------------
// Daily Brainteaser Board (Quick 5-Min Starter Cycle)
// ---------------------------------------------------------------------------

export function generateDailyBrainteasers(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  kenkenSize?: 3 | 4;
  seed: string;
}): DailyBrainteaserDeck {
  const unit = getUnitById(options.unitId);
  const outcomes = getOutcomesForUnit(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const kenkenSize: 3 | 4 =
    options.kenkenSize ?? (options.tier === 'support' ? 3 : 4);
  const rng = createRng(
    `${normalizedSeed}-BRAIN-${options.unitId}-${options.tier}-${kenkenSize}`,
  );

  const riddleSheet = generateRiddleSheet({
    unitId: options.unitId,
    tier: options.tier,
    seed: `${normalizedSeed}-BT`,
  });
  const kenkenSheet = generateKenKenSheet({
    unitId: options.unitId,
    tier: options.tier,
    size: kenkenSize,
    seed: `${normalizedSeed}-BT`,
  });
  const pyramidSheet = generatePyramidBalanceSheet({
    unitId: options.unitId,
    tier: options.tier,
    seed: `${normalizedSeed}-BT`,
  });

  const progressiveRiddle = buildProgressiveRiddleForUnit(
    options.unitId,
    options.tier,
    0,
    rng,
  );
  const oddOneOut = buildOddOneOutForUnit(
    options.unitId,
    options.tier,
    0,
    rng,
  );

  const fallbackCode = outcomes[0]?.code ?? unit.outcomeCodes[0];

  const boards: DailyBrainteaserBoard[] = [
    {
      id: 'bt-cryptarithm',
      kind: 'cryptarithm',
      label: '3-Term Island Cryptarithm',
      shortLabel: 'Cryptarithm',
      outcomeCode: fallbackCode,
      cryptarithm: riddleSheet.iconCryptarithm,
    },
    {
      id: 'bt-riddle',
      kind: 'progressive-riddle',
      label: 'Progressive-Clue "Who Am I?"',
      shortLabel: 'Who Am I?',
      outcomeCode: progressiveRiddle.outcomeCode,
      riddle: progressiveRiddle,
    },
    {
      id: 'bt-odd-one-out',
      kind: 'odd-one-out',
      label: 'Odd One Out Reasoning',
      shortLabel: 'Odd One Out',
      outcomeCode: oddOneOut.outcomeCode,
      oddOneOut,
    },
    {
      id: 'bt-kenken',
      kind: 'interactive-kenken',
      label: `Interactive Projector KenKen (${kenkenSize}×${kenkenSize})`,
      shortLabel: `KenKen ${kenkenSize}×${kenkenSize}`,
      outcomeCode: fallbackCode,
      puzzle: kenkenSheet.puzzles[0],
    },
    {
      id: 'bt-pyramid-balance',
      kind: 'interactive-pyramid-balance',
      label: 'Number Pyramid & Balance Scale',
      shortLabel: 'Pyramid & Scale',
      outcomeCode: fallbackCode,
      pyramid: pyramidSheet.pyramids[0],
      balance: pyramidSheet.balances[0],
    },
  ];

  return {
    unit,
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    kenkenSize,
    boards,
  };
}

export interface ProjectorQuizEdits {
  roundTitles: Record<string, string>;
  roundPrompts: Record<string, string>;
}

export const EMPTY_PROJECTOR_QUIZ_EDITS: ProjectorQuizEdits = {
  roundTitles: {},
  roundPrompts: {},
};

/**
 * Applies session-scoped inline teacher edits (round titles & question prompts)
 * immutably so both the live Projector Quiz canvas and Export Quiz (.pptx) stay in sync.
 */
export function applyProjectorQuizEdits(
  session: ProjectorQuizSession,
  edits: ProjectorQuizEdits,
): ProjectorQuizSession {
  const hasTitles = Object.keys(edits.roundTitles).length > 0;
  const hasPrompts = Object.keys(edits.roundPrompts).length > 0;
  if (!hasTitles && !hasPrompts) return session;

  const nextRounds: ProjectorQuizRound[] = session.rounds.map((round) => {
    const editedTitle = edits.roundTitles[round.id];
    const editedPrompt = edits.roundPrompts[round.id];
    if (editedTitle === undefined && editedPrompt === undefined) {
      return round;
    }
    const nextTitle = editedTitle ?? round.title;
    switch (round.kind) {
      case 'visual-challenge':
      case 'mental-sprint':
        return {
          ...round,
          title: nextTitle,
          prompt: editedPrompt ?? round.prompt,
        };
      case 'odd-one-out':
        return {
          ...round,
          title: nextTitle,
          oddOneOut:
            editedPrompt !== undefined
              ? { ...round.oddOneOut, prompt: editedPrompt }
              : round.oddOneOut,
        };
      case 'cryptarithm':
        return {
          ...round,
          title: nextTitle,
          cryptarithm: {
            ...round.cryptarithm,
            title: nextTitle,
            instructions: editedPrompt ?? round.cryptarithm.instructions,
          },
        };
      case 'progressive-riddle':
        return {
          ...round,
          title: nextTitle,
          riddle: {
            ...round.riddle,
            title: nextTitle,
            clues:
              editedPrompt !== undefined
                ? [editedPrompt, round.riddle.clues[1], round.riddle.clues[2]]
                : round.riddle.clues,
          },
        };
    }
  });

  return {
    ...session,
    rounds: nextRounds,
  };
}
