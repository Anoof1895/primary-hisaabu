import {
  getOutcomeByCode,
  STRANDS,
  SYLLABUS_OUTCOMES,
} from '../data/syllabus';
import { createLessonPlanId } from './lessonPlanStorage';
import {
  buildHeaderSemesterLine,
  buildHeaderTitleLine,
  buildHeaderWeekLine,
  createBlankReflectionRows,
  createDefaultTeacherProfile,
  type DayLessonContent,
  type DayScheduleSlot,
  type SemesterNumber,
  type TeacherPlanProfile,
  type WeeklyLessonPlan,
} from './lessonPlanTypes';
import { getManipulativeForOutcome } from './manipulativeRegistry';
import type {
  Grade,
  StrandId,
  SyllabusIndicator,
  SyllabusOutcome,
} from './types';

export interface DayAssignmentOverride {
  outcomeCode: string;
  indicatorCodes: string[];
}

export interface GenerateWeeklyPlanInput {
  grade: Grade;
  primaryOutcomeCode: string;
  secondaryOutcomeCode?: string;
  weekNumber?: number;
  dateRange?: string;
  year?: number;
  semester?: SemesterNumber;
  profile?: TeacherPlanProfile;
  /** Optional explicit per-day outcome & indicator selection */
  dayAssignments?: [
    DayAssignmentOverride | undefined,
    DayAssignmentOverride | undefined,
    DayAssignmentOverride | undefined,
  ];
  /** Optional existing plan id to preserve when regenerating in-place */
  planId?: string;
}

export interface ResolvedDayAssignment {
  outcome: SyllabusOutcome;
  indicators: SyllabusIndicator[];
  /** Used when a single indicator spans multiple days */
  phase: 'introduce' | 'practice' | 'consolidate';
}

/**
 * Fixes common syllabus/template typos (such as "protector" -> "protractor")
 * and normalizes extra whitespace cleanly.
 */
export function sanitizePedagogicalText(raw: string): string {
  return raw
    .replace(/\bprotectors\b/g, 'protractors')
    .replace(/\bProtectors\b/g, 'Protractors')
    .replace(/\bprotector\b/g, 'protractor')
    .replace(/\bProtector\b/g, 'Protractor')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+([,.;:?])/g, '$1')
    .trim();
}

export function formatStrandLabel(outcome: SyllabusOutcome): string {
  const meta = STRANDS.find((s) => s.id === outcome.strandId);
  const name = meta?.name ?? outcome.strandName;
  return `${name} (${outcome.strandId})`;
}

export function getSubStrandsForGradeAndStrand(
  grade: Grade,
  strandId: StrandId,
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const outcome of SYLLABUS_OUTCOMES) {
    if (outcome.grade === grade && outcome.strandId === strandId) {
      if (!seen.has(outcome.subStrand)) {
        seen.add(outcome.subStrand);
        result.push(outcome.subStrand);
      }
    }
  }
  return result;
}

export function getOutcomesForSelection(params: {
  grade: Grade;
  strandId?: StrandId;
  subStrand?: string;
}): SyllabusOutcome[] {
  return SYLLABUS_OUTCOMES.filter((outcome) => {
    if (outcome.grade !== params.grade) return false;
    if (params.strandId && outcome.strandId !== params.strandId) return false;
    if (params.subStrand && outcome.subStrand !== params.subStrand) {
      return false;
    }
    return true;
  });
}

function getIndicatorLetter(
  indicator: SyllabusIndicator,
  fallbackIndex: number,
): string {
  const dotIdx = indicator.code.lastIndexOf('.');
  if (dotIdx >= 0 && dotIdx < indicator.code.length - 1) {
    return indicator.code.slice(dotIdx + 1).toLowerCase();
  }
  return String.fromCharCode(97 + fallbackIndex);
}

export function formatIndicatorsText(
  indicators: readonly SyllabusIndicator[],
): string {
  return indicators
    .map((ind, idx) => {
      const letter = getIndicatorLetter(ind, idx);
      const clean = sanitizePedagogicalText(ind.text);
      return `${letter}. ${clean}`;
    })
    .join('\n');
}

/**
 * Distributes indicators from 1 or 2 NIE outcomes cleanly across FAEC's 3-day week:
 * - Day 1 (70 min double period)
 * - Day 2 (70 min double period)
 * - Day 3 (35 min single period)
 */
export function distributeIndicatorsAcrossDays(
  primaryOutcome: SyllabusOutcome,
  secondaryOutcome?: SyllabusOutcome,
  overrides?: [
    DayAssignmentOverride | undefined,
    DayAssignmentOverride | undefined,
    DayAssignmentOverride | undefined,
  ],
): [ResolvedDayAssignment, ResolvedDayAssignment, ResolvedDayAssignment] {
  const pInds = primaryOutcome.indicators;
  let defaults: [
    ResolvedDayAssignment,
    ResolvedDayAssignment,
    ResolvedDayAssignment,
  ];

  if (secondaryOutcome && secondaryOutcome.code !== primaryOutcome.code) {
    const sInds = secondaryOutcome.indicators;
    const split = Math.max(1, Math.ceil(pInds.length / 2));
    const day1Inds = pInds.slice(0, split);
    const day2Inds = pInds.slice(split).length > 0 ? pInds.slice(split) : pInds;
    defaults = [
      { outcome: primaryOutcome, indicators: day1Inds, phase: 'introduce' },
      { outcome: primaryOutcome, indicators: day2Inds, phase: 'practice' },
      {
        outcome: secondaryOutcome,
        indicators: sInds.length > 0 ? sInds.slice(0, 2) : sInds,
        phase: 'consolidate',
      },
    ];
  } else if (pInds.length <= 1) {
    defaults = [
      { outcome: primaryOutcome, indicators: pInds, phase: 'introduce' },
      { outcome: primaryOutcome, indicators: pInds, phase: 'practice' },
      { outcome: primaryOutcome, indicators: pInds, phase: 'consolidate' },
    ];
  } else if (pInds.length === 2) {
    defaults = [
      { outcome: primaryOutcome, indicators: [pInds[0]], phase: 'introduce' },
      { outcome: primaryOutcome, indicators: [pInds[1]], phase: 'practice' },
      {
        outcome: primaryOutcome,
        indicators: [pInds[0], pInds[1]],
        phase: 'consolidate',
      },
    ];
  } else if (pInds.length === 3) {
    defaults = [
      { outcome: primaryOutcome, indicators: [pInds[0]], phase: 'introduce' },
      { outcome: primaryOutcome, indicators: [pInds[1]], phase: 'practice' },
      { outcome: primaryOutcome, indicators: [pInds[2]], phase: 'consolidate' },
    ];
  } else if (pInds.length === 4) {
    // 4 indicators: Day 1 gets a, Day 2 gets b, Day 3 gets c & d (matches MGP531 neatly)
    defaults = [
      { outcome: primaryOutcome, indicators: [pInds[0]], phase: 'introduce' },
      { outcome: primaryOutcome, indicators: [pInds[1]], phase: 'practice' },
      {
        outcome: primaryOutcome,
        indicators: [pInds[2], pInds[3]],
        phase: 'consolidate',
      },
    ];
  } else {
    // 5+ indicators: give double periods (Days 1 & 2) larger share, Day 3 (35 min) focused wrap-up
    const day3Count = Math.max(1, Math.floor(pInds.length / 4));
    const remaining = pInds.length - day3Count;
    const day1Count = Math.ceil(remaining / 2);
    defaults = [
      {
        outcome: primaryOutcome,
        indicators: pInds.slice(0, day1Count),
        phase: 'introduce',
      },
      {
        outcome: primaryOutcome,
        indicators: pInds.slice(day1Count, remaining),
        phase: 'practice',
      },
      {
        outcome: primaryOutcome,
        indicators: pInds.slice(remaining),
        phase: 'consolidate',
      },
    ];
  }

  if (!overrides) return defaults;

  const resolved = defaults.map((fallback, idx) => {
    const ov = overrides[idx];
    if (!ov) return fallback;
    const matchedOutcome = getOutcomeByCode(ov.outcomeCode) ?? fallback.outcome;
    const wanted = new Set(ov.indicatorCodes.map((c) => c.toUpperCase()));
    const matchedIndicators =
      wanted.size > 0
        ? matchedOutcome.indicators.filter((ind) =>
            wanted.has(ind.code.toUpperCase()),
          )
        : [];
    return {
      outcome: matchedOutcome,
      indicators:
        matchedIndicators.length > 0
          ? matchedIndicators
          : fallback.outcome.code === matchedOutcome.code
            ? fallback.indicators
            : matchedOutcome.indicators.slice(0, 1),
      phase: fallback.phase,
    };
  });

  return [resolved[0], resolved[1], resolved[2]];
}

const VERB_CONVERSION_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/^Identifies\b/i, 'identify'],
  [/^Recognises\b/i, 'recognise'],
  [/^Recognizes\b/i, 'recognize'],
  [/^Measures\b/i, 'measure'],
  [/^Draws\b/i, 'draw'],
  [/^Compares\b/i, 'compare'],
  [/^Orders\b/i, 'order'],
  [/^Solves\b/i, 'solve'],
  [/^Calculates\b/i, 'calculate'],
  [/^Computes\b/i, 'compute'],
  [/^Converts\b/i, 'convert'],
  [/^Classifies\b/i, 'classify'],
  [/^Explores\b/i, 'explore'],
  [/^Explains\b/i, 'explain'],
  [/^Demonstrates\b/i, 'demonstrate'],
  [/^Represents\b/i, 'represent'],
  [/^Records\b/i, 'record'],
  [/^Estimates\b/i, 'estimate'],
  [/^Rounds\b/i, 'round'],
  [/^Reads\b/i, 'read'],
  [/^Writes\b/i, 'write'],
  [/^Uses\b/i, 'use'],
  [/^Applies\b/i, 'apply'],
  [/^Finds\b/i, 'find'],
  [/^Determines\b/i, 'determine'],
  [/^Constructs\b/i, 'construct'],
  [/^Creates\b/i, 'create'],
  [/^Sketches\b/i, 'sketch'],
  [/^Plots\b/i, 'plot'],
  [/^Interprets\b/i, 'interpret'],
  [/^Analyses\b/i, 'analyse'],
  [/^Analyzes\b/i, 'analyze'],
  [/^Reflects\b/i, 'reflect'],
  [/^Describes\b/i, 'describe'],
  [/^Names\b/i, 'name'],
  [/^Lists\b/i, 'list'],
  [/^Counts\b/i, 'count'],
  [/^Adds\b/i, 'add'],
  [/^Subtracts\b/i, 'subtract'],
  [/^Multiplies\b/i, 'multiply'],
  [/^Divides\b/i, 'divide'],
  [/^Simplifies\b/i, 'simplify'],
  [/^Evaluates\b/i, 'evaluate'],
  [/^Expresses\b/i, 'express'],
  [/^Relates\b/i, 'relate'],
  [/^Completes\b/i, 'complete'],
  [/^Extends\b/i, 'extend'],
  [/^Generates\b/i, 'generate'],
  [/^Collects\b/i, 'collect'],
  [/^Organises\b/i, 'organise'],
  [/^Organizes\b/i, 'organize'],
  [/^Displays\b/i, 'display'],
  [/^Predicts\b/i, 'predict'],
  [/^Investigates\b/i, 'investigate'],
  [/^Distinguishes\b/i, 'distinguish'],
  [/^Verifies\b/i, 'verify'],
  [/^Checks\b/i, 'check'],
  [/^Matches\b/i, 'match'],
  [/^Locates\b/i, 'locate'],
  [/^Plays\b/i, 'play'],
  [/^Makes\b/i, 'make'],
  [/^Forms\b/i, 'form'],
  [/^States\b/i, 'state'],
  [/^Sorts\b/i, 'sort'],
  [/^Groups\b/i, 'group'],
  [/^Selects\b/i, 'select'],
  [/^Translates\b/i, 'translate'],
  [/^Rotates\b/i, 'rotate'],
  [/^Substitutes\b/i, 'substitute'],
  [/^Formulates\b/i, 'formulate'],
  [/^Carries\b/i, 'carry'],
  [/^Justifies\b/i, 'justify'],
  [/^Derives\b/i, 'derive'],
  [/^Tests\b/i, 'test'],
];

function toImperativePhrase(rawIndicatorText: string): string {
  let clean = sanitizePedagogicalText(rawIndicatorText)
    .replace(/\s*E\.?g\.?:.*$/i, '')
    .replace(/\.$/, '')
    .trim();

  for (const [pattern, replacement] of VERB_CONVERSION_MAP) {
    if (pattern.test(clean)) {
      clean = clean.replace(pattern, replacement);
      break;
    }
  }

  // Fallback for any other regular 3rd-person verb ending in 's'
  const firstWordMatch = clean.match(/^([A-Z][a-z]{3,}s)\b/);
  if (firstWordMatch) {
    const word = firstWordMatch[1].toLowerCase();
    const base = word.endsWith('ies')
      ? `${word.slice(0, -3)}y`
      : word.endsWith('es') && /(ch|sh|x|z|ss)es$/.test(word)
        ? word.slice(0, -2)
        : word.slice(0, -1);
    clean = `${base}${clean.slice(firstWordMatch[1].length)}`;
  }

  // Lowercase leading capital if it wasn't converted yet
  if (/^[A-Z][a-z]/.test(clean)) {
    clean = clean[0].toLowerCase() + clean.slice(1);
  }

  return clean;
}

function capitalizeSentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const capped = trimmed[0].toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

function buildLearningIntention(assignment: ResolvedDayAssignment): string {
  const { outcome, indicators, phase } = assignment;
  if (indicators.length === 0) {
    return capitalizeSentence(
      `To ${toImperativePhrase(outcome.outcomeText)}`,
    );
  }
  const primaryPhrase = toImperativePhrase(indicators[0].text);
  if (indicators.length === 1) {
    if (phase === 'practice' && outcome.indicators.length <= 1) {
      return capitalizeSentence(
        `To practise and apply how to ${primaryPhrase}`,
      );
    }
    if (phase === 'consolidate' && outcome.indicators.length <= 1) {
      return capitalizeSentence(
        `To solve real-life problems and check accuracy when we ${primaryPhrase}`,
      );
    }
    return capitalizeSentence(`To ${primaryPhrase}`);
  }
  const shortSecond = toImperativePhrase(indicators[1].text)
    .split(',')[0]
    .trim();
  const combined =
    primaryPhrase.length + shortSecond.length <= 135
      ? `To ${primaryPhrase} and ${shortSecond}`
      : `To ${primaryPhrase}`;
  return capitalizeSentence(combined);
}

function buildSuccessCriteria(assignment: ResolvedDayAssignment): string[] {
  const { outcome, indicators } = assignment;
  if (indicators.length >= 2) {
    return indicators
      .slice(0, 2)
      .map((ind) => capitalizeSentence(toImperativePhrase(ind.text)));
  }

  const singlePhrase =
    indicators.length === 1
      ? toImperativePhrase(indicators[0].text)
      : toImperativePhrase(outcome.outcomeText);

  const first = capitalizeSentence(singlePhrase);
  const blob = `${outcome.subStrand} ${outcome.shortTitle} ${singlePhrase}`.toLowerCase();

  let second: string;
  if (outcome.strandId === 'CD') {
    if (/\b(chance|probabilit|likelihood)\b/.test(blob)) {
      second =
        'Use accurate probability vocabulary and justify the likelihood of each outcome.';
    } else {
      second =
        'Interpret data accurately and justify conclusions using the graph or diagram.';
    }
  } else if (/\b(angle|protractor)\b/.test(blob)) {
    second =
      'Label angles accurately with their degree measurements and correct angle type.';
  } else if (/\b(fraction|mixed|improper|equivalent)\b/.test(blob)) {
    second =
      'Show clear steps or bar models and write final fraction answers in simplest form.';
  } else if (/\b(decimal|money|mvr|rufiyaa)\b/.test(blob)) {
    second =
      'Align place-value columns accurately and check answers using estimation.';
  } else if (/\b(percent|discount|ratio|proportion)\b/.test(blob)) {
    second =
      'Explain each step clearly using equivalent ratios or percentage bar models.';
  } else if (/\b(algebra|equation|expression|pattern|sequence)\b/.test(blob)) {
    second =
      'Check the rule or solution by substituting back into the original expression or pattern.';
  } else if (/\b(area|perimeter|volume|capacity|mass|length|metric|units?)\b/.test(blob)) {
    second =
      'Include the correct metric units and verify reasonableness of every measurement.';
  } else if (/\b(time|timetable|calendar|duration)\b/.test(blob)) {
    second =
      'Show clear timeline jumps and state times accurately in 12-hour or 24-hour notation.';
  } else if (/\b(coordinate|compass|bearing|direction|grid)\b/.test(blob)) {
    second =
      'Read and plot coordinates or directions accurately in the correct order.';
  } else if (/\b(graph|chart|data|mean|median|mode|venn|carroll)\b/.test(blob)) {
    second =
      'Interpret data accurately and justify conclusions using the graph or diagram.';
  } else if (/\b(chance|probabilit|likelihood)\b/.test(blob)) {
    second =
      'Use accurate probability vocabulary and justify the likelihood of each outcome.';
  } else {
    second =
      'Show clear working steps and check answers accurately with a partner.';
  }

  return [first, second];
}

function buildPriorKnowledge(
  primary: SyllabusOutcome,
  secondary?: SyllabusOutcome,
): string {
  const grade = primary.grade;
  const prevGrade = grade - 1;
  const blob = `${primary.subStrand} ${primary.shortTitle} ${primary.outcomeText} ${secondary?.shortTitle ?? ''}`.toLowerCase();

  if (/angle|protractor/.test(blob)) {
    return grade === 4
      ? 'Recognise right angles as quarter turns and identify straight lines and corners in 2D shapes.'
      : grade === 5
        ? 'Recognise different types of triangles and quadrilaterals, and identify right, acute, and obtuse angles.'
        : 'Measure and draw angles up to 360° using a protractor and classify acute, right, obtuse, straight, and reflex angles.';
  }
  if (/coordinate|cartesian/.test(blob)) {
    return grade === 6
      ? 'Plot and read ordered pairs (x, y) in the first quadrant and locate negative integers on a number line.'
      : 'Locate positions on simple grid references using rows, columns, and compass directions.';
  }
  if (/compass|direction|bearing|qibla/.test(blob)) {
    return `Identify the four cardinal directions (N, S, E, W) and describe simple turns from Grade ${prevGrade}.`;
  }
  if (/net|3d|solid|prism|volume|displacement/.test(blob)) {
    return grade === 6
      ? 'Calculate the volume of cuboids using unit cubes and length × width × height, and identify faces, edges, and vertices of 3D solids.'
      : 'Identify common 2D shapes and 3D solids and calculate the area of rectangles in square centimetres.';
  }
  if (/shape|triangle|quadrilateral|symmetry|polygon/.test(blob)) {
    return grade === 4
      ? 'Name common 2D shapes and 3D objects and recognise simple lines of symmetry.'
      : `Identify properties of 2D shapes, parallel/perpendicular sides, and lines of symmetry from Grade ${prevGrade}.`;
  }
  if (/area|perimeter|rectilinear/.test(blob)) {
    return grade === 4
      ? 'Measure lengths accurately in centimetres and metres and count unit squares on a grid.'
      : `Calculate perimeter and area of rectangles and squares using standard metric units from Grade ${prevGrade}.`;
  }
  if (/time|timetable|duration|calendar/.test(blob)) {
    return `Tell time on analogue and digital clocks and recall basic time conversions (60 s = 1 min, 60 min = 1 h) from Grade ${prevGrade}.`;
  }
  if (/mass|length|capacity|measurement|metric/.test(blob)) {
    return `Measure and compare length, mass, and capacity using standard metric instruments (ruler, scale, measuring jug) from Grade ${prevGrade}.`;
  }
  if (/percent|discount|gst/.test(blob)) {
    return 'Convert between simple fractions and decimals (tenths and hundredths) and multiply/divide by 10 and 100.';
  }
  if (/ratio|proportion/.test(blob)) {
    return 'Simplify fractions using common factors and recall multiplication and division facts fluently.';
  }
  if (/algebra|equation|variable|expression/.test(blob)) {
    return 'Apply order of operations, identify number sequence rules, and solve missing-number sentences from Grade 5.';
  }
  if (/decimal|money|mvr|rufiyaa/.test(blob)) {
    return grade === 4
      ? 'Recognise place value of whole numbers, simple fractions (tenths), and Maldivian Rufiyaa and Laari notes and coins.'
      : `Read, write, compare, and add/subtract decimals to tenths and hundredths from Grade ${prevGrade}.`;
  }
  if (/fraction|mixed|improper/.test(blob)) {
    return grade === 4
      ? 'Recognise unit fractions, halves, quarters, and thirds of shapes and sets.'
      : `Identify equivalent fractions, compare fractions with related denominators, and add/subtract like fractions from Grade ${prevGrade}.`;
  }
  if (/integer|negative/.test(blob)) {
    return `Order whole numbers on a number line and recognise temperatures or elevations below zero from Grade ${prevGrade}.`;
  }
  if (/factor|multiple|prime|square|triangular|divisib/.test(blob)) {
    return `Recall multiplication and division facts up to 12 × 12 and recognise even, odd, and skip-counting patterns from Grade ${prevGrade}.`;
  }
  if (/round|estimat/.test(blob)) {
    return `Identify place value of digits up to ${grade === 4 ? '10,000' : '1,000,000'} and locate numbers between benchmark multiples on a number line.`;
  }
  if (/place value|digit|roman|dhivehi|number concept/.test(blob)) {
    return grade === 4
      ? 'Read, write, and partition 4-digit numbers into thousands, hundreds, tens, and ones.'
      : `Read, write, compare, and expand multi-digit whole numbers in English and Dhivehi from Grade ${prevGrade}.`;
  }
  if (/add|subtract|multipl|divid|operation|bodmas|order of/.test(blob)) {
    return `Recall basic addition, subtraction, multiplication, and division facts and apply place-value regrouping from Grade ${prevGrade}.`;
  }
  if (/chance|probabilit|likelihood/.test(blob)) {
    return 'Describe everyday events using informal chance words (likely, unlikely, certain, impossible) and express simple fractions.';
  }
  if (/data|graph|chart|venn|carroll|mean|median|mode|pie/.test(blob)) {
    return `Collect, tally, and read information from simple pictographs, tables, and bar charts from Grade ${prevGrade}.`;
  }
  if (primary.strandId === 'MPS') {
    return `Recall core Grade ${grade} number, measurement, and geometry concepts and explain solution steps using mathematical terms.`;
  }

  return `Recall foundational Grade ${prevGrade} concepts in ${primary.subStrand.toLowerCase()} and apply core arithmetic fluency.`;
}

const TOPIC_VOCAB_RULES: ReadonlyArray<{
  pattern: RegExp;
  terms: readonly string[];
}> = [
  {
    pattern: /angle|protractor/i,
    terms: [
      'Angle',
      'Vertex',
      'Protractor',
      'Degree (°)',
      'Acute angle',
      'Right angle',
      'Obtuse angle',
      'Straight angle',
      'Reflex angle',
    ],
  },
  {
    pattern: /coordinate|cartesian/i,
    terms: [
      'Coordinate plane',
      'Ordered pair (x, y)',
      'x-axis',
      'y-axis',
      'Origin',
      'Quadrant',
      'Plot',
    ],
  },
  {
    pattern: /compass|direction|bearing|qibla/i,
    terms: [
      'Compass rose',
      'North / South / East / West',
      'Intercardinal directions',
      'Grid reference',
      'Clockwise',
      'Anticlockwise',
      'Bearing',
    ],
  },
  {
    pattern: /volume|displacement|prism|cuboid|capacity/i,
    terms: [
      'Volume',
      'Capacity',
      'Cubic centimetre (cm³)',
      'Litre (L)',
      'Millilitre (mL)',
      'Prism',
      'Cross-section',
      'Displacement',
    ],
  },
  {
    pattern: /net|3d|solid|polyhedr/i,
    terms: [
      '3D solid',
      'Net',
      'Face',
      'Edge',
      'Vertex',
      'Prism',
      'Pyramid',
      'Cylinder',
    ],
  },
  {
    pattern: /triangle|quadrilateral|polygon|symmetry|shape/i,
    terms: [
      'Polygon',
      'Triangle',
      'Quadrilateral',
      'Parallel',
      'Perpendicular',
      'Line of symmetry',
      'Rotational symmetry',
      'Interior angle',
    ],
  },
  {
    pattern: /area|perimeter|rectilinear|composite/i,
    terms: [
      'Perimeter',
      'Area',
      'Composite shape',
      'Square centimetre (cm²)',
      'Square metre (m²)',
      'Length',
      'Width',
    ],
  },
  {
    pattern: /time|timetable|duration|calendar/i,
    terms: [
      '12-hour clock',
      '24-hour clock',
      'Elapsed time',
      'Duration',
      'Timetable',
      'Timeline',
      'Convert',
    ],
  },
  {
    pattern: /mass|length|metric|scale|measure/i,
    terms: [
      'Metric units',
      'Millimetre (mm)',
      'Centimetre (cm)',
      'Metre (m)',
      'Kilometre (km)',
      'Gram (g)',
      'Kilogram (kg)',
      'Convert',
    ],
  },
  {
    pattern: /percent|discount|gst/i,
    terms: [
      'Percentage (%)',
      'Per hundred',
      'Discount',
      'Original price',
      'Sale price',
      'Equivalent fraction',
      'Decimal',
    ],
  },
  {
    pattern: /ratio|proportion/i,
    terms: [
      'Ratio',
      'Equivalent ratio',
      'Simplest form',
      'Proportion',
      'Part-to-part',
      'Part-to-whole',
      'Scale factor',
    ],
  },
  {
    pattern: /algebra|equation|expression|variable|formula/i,
    terms: [
      'Variable',
      'Expression',
      'Equation',
      'Coefficient',
      'Term',
      'Substitute',
      'Solve',
      'Balance',
    ],
  },
  {
    pattern: /decimal|money|mvr|rufiyaa|laari/i,
    terms: [
      'Decimal point',
      'Tenths',
      'Hundredths',
      'Thousandths',
      'Place value',
      'Rufiyaa (MVR)',
      'Laari',
      'Estimate',
    ],
  },
  {
    pattern: /fraction|mixed|improper|denominator/i,
    terms: [
      'Numerator',
      'Denominator',
      'Equivalent fraction',
      'Improper fraction',
      'Mixed number',
      'Simplest form',
      'Common denominator',
    ],
  },
  {
    pattern: /integer|negative|positive/i,
    terms: [
      'Integer',
      'Positive number',
      'Negative number',
      'Zero pair',
      'Number line',
      'Opposite',
      'Order',
    ],
  },
  {
    pattern: /factor|multiple|prime|composite|square number|triangular|divisib/i,
    terms: [
      'Factor',
      'Multiple',
      'Prime number',
      'Composite number',
      'HCF',
      'LCM',
      'Square number',
      'Divisibility',
    ],
  },
  {
    pattern: /round|estimat/i,
    terms: [
      'Estimate',
      'Round',
      'Nearest ten / hundred / thousand',
      'Place value',
      'Reasonable',
      'Approximate',
    ],
  },
  {
    pattern: /place value|digit|roman|dhivehi|expanded/i,
    terms: [
      'Place value',
      'Digit',
      'Expanded notation',
      'Compare',
      'Ascending',
      'Descending',
      'Numeral',
    ],
  },
  {
    pattern: /add|subtract|multipl|divid|operation|bodmas|order of/i,
    terms: [
      'Sum',
      'Difference',
      'Product',
      'Quotient',
      'Remainder',
      'Regroup',
      'Partial product',
      'Inverse operation',
    ],
  },
  {
    pattern: /chance|probabilit|likelihood/i,
    terms: [
      'Probability',
      'Likelihood',
      'Certain',
      'Likely',
      'Even chance',
      'Unlikely',
      'Impossible',
      'Outcome',
    ],
  },
  {
    pattern: /pie chart|bar chart|line graph|venn|carroll|mean|median|mode|data/i,
    terms: [
      'Data set',
      'Frequency',
      'Scale',
      'Axis',
      'Bar chart / Line graph',
      'Mean / Median / Mode',
      'Range',
      'Interpret',
    ],
  },
  {
    pattern: /problem solving|reasoning|non-routine|process/i,
    terms: [
      'Strategy',
      'Justify',
      'Pattern',
      'Systematic list',
      'Bar model',
      'Reasonable',
      'Conjecture',
    ],
  },
];

function buildTargetedVocabulary(
  primary: SyllabusOutcome,
  secondary?: SyllabusOutcome,
): string {
  const blob = [
    primary.subStrand,
    primary.shortTitle,
    primary.outcomeText,
    secondary?.shortTitle ?? '',
    secondary?.outcomeText ?? '',
  ].join(' ');

  const collected: string[] = [];
  const seen = new Set<string>();
  const addTerm = (term: string) => {
    const key = term.toLowerCase();
    if (!seen.has(key) && collected.length < 8) {
      seen.add(key);
      collected.push(term);
    }
  };

  for (const rule of TOPIC_VOCAB_RULES) {
    if (rule.pattern.test(blob)) {
      for (const term of rule.terms) {
        addTerm(term);
      }
    }
  }

  if (collected.length < 4) {
    addTerm(primary.subStrand.replace(/\s*\([^)]*\)$/, ''));
    addTerm('Strategy');
    addTerm('Calculate');
    addTerm('Explain');
    addTerm('Check');
  }

  return collected.join(', ');
}

function buildResourcesForDay(
  assignment: ResolvedDayAssignment,
  dayIndex: number,
): string {
  const { outcome, indicators } = assignment;
  const items: string[] = [];
  const push = (label: string) => {
    const clean = sanitizePedagogicalText(label);
    if (
      clean &&
      !items.some((existing) => existing.toLowerCase() === clean.toLowerCase())
    ) {
      items.push(clean);
    }
  };

  const indicatorBlob = indicators.map((i) => i.text).join(' ').toLowerCase();
  const fullBlob = `${outcome.shortTitle} ${outcome.outcomeText} ${indicatorBlob}`.toLowerCase();

  push('PPT');

  const manipulative = getManipulativeForOutcome(outcome.code);
  if (manipulative) {
    push(manipulative.shortLabel === 'Protractor' ? 'Protractor' : `${manipulative.shortLabel} board`);
  }

  if (/protractor|angle/.test(fullBlob)) {
    push('Protractor');
    if (dayIndex === 2) push('Angle activity cards');
  }
  if (/ruler|cm|mm|length|perimeter|line segment/.test(fullBlob)) {
    push('Ruler');
  }
  if (/grid|coordinate|area|symmetry/.test(fullBlob)) {
    push('Grid paper');
  }
  if (/compass|bearing|map/.test(fullBlob)) {
    push('Compass rose / grid map');
  }
  if (/fraction/.test(fullBlob)) {
    push('Fraction strips');
  }
  if (/decimal/.test(fullBlob)) {
    push('Decimal place-value chart');
  }
  if (/money|mvr|rufiyaa|laari/.test(fullBlob)) {
    push('MVR play notes & coins');
  }
  if (/net|3d|solid|prism|cube/.test(fullBlob)) {
    push('3D solid models / unit cubes');
  }
  if (/displacement|cylinder|capacity|ml|litre/.test(fullBlob)) {
    push('Measuring cylinder');
  }
  if (/clock|time|timetable/.test(fullBlob)) {
    push('Clock face / ferry timetable cards');
  }
  if (/dice|spinner|coin|chance|probabilit/.test(fullBlob)) {
    push('Dice / spinner / probability scale');
  }
  if (/card|game/.test(indicatorBlob)) {
    push('Number / activity cards');
  }
  if (/chart|graph|data|pie/.test(fullBlob)) {
    push('Data tables / graph paper');
  }

  push(dayIndex === 2 ? 'Practice cards / worksheet' : 'Worksheet');

  return items.slice(0, 4).join(', ');
}

function buildMainBodyActivities(
  assignment: ResolvedDayAssignment,
  schedule: DayScheduleSlot,
): string {
  const { outcome, indicators, phase } = assignment;
  const focusPhrase =
    indicators.length > 0
      ? toImperativePhrase(indicators[0].text)
      : toImperativePhrase(outcome.outcomeText);
  const secondaryPhrase =
    indicators.length > 1 ? toImperativePhrase(indicators[1].text) : '';
  const manipulative = getManipulativeForOutcome(outcome.code);
  const toolHint = manipulative
    ? `using the PPT and ${manipulative.title}`
    : 'using the PPT and whiteboard worked examples';
  const contextHint =
    outcome.localization.length > 0
      ? ` Include a relatable Maldivian example (${outcome.localization[0]}).`
      : '';

  const isDoublePeriod = schedule.mainMin >= 45;

  if (isDoublePeriod) {
    const step1 =
      phase === 'introduce'
        ? `Model step-by-step ${toolHint} how to ${focusPhrase}. Highlight key vocabulary and common misconceptions on the board.${contextHint}`
        : `Recap the previous lesson briefly, then demonstrate ${toolHint} how to ${focusPhrase}.${contextHint}`;

    const step2 = secondaryPhrase
      ? `Work through 2–3 guided examples together on the board, extending to how to ${secondaryPhrase}, checking student understanding with mini-whiteboards or hands-up prompts.`
      : `Work through 2–3 guided examples together as a class, inviting students to explain each step aloud and check reasonableness.`;

    const step3 = `Divide students into pairs for a structured 15-minute hands-on task where partners take turns solving and checking each other's steps.`;

    const step4 = `Distribute an individual differentiated worksheet (Support / Core / Challenge) for independent practice while circulating to give targeted feedback.`;

    return [step1, step2, step3, step4].map(sanitizePedagogicalText).join('\n');
  }

  // Single 35-minute period (mainMin ~30 min)
  const short1 = `Show a quick PPT recap on how to ${focusPhrase} and review key terms together.`;
  const short2 = secondaryPhrase
    ? `Organise students into pairs with practice cards to ${focusPhrase} and ${secondaryPhrase}, with partners checking accuracy after each turn.`
    : `Organise students into pairs with focused activity cards so each student solves a problem and their partner verifies the working and answer.`;
  const short3 = `Complete a brief individual check task to consolidate the week's learning.${contextHint}`;

  return [short1, short2, short3].map(sanitizePedagogicalText).join('\n');
}

function buildClosureActivities(schedule: DayScheduleSlot): string {
  return schedule.mainMin >= 45
    ? 'Discuss and check key worksheet answers together. Ask students to self-assess against the success criteria.'
    : 'Review selected pair responses on the board and summarise the key takeaway for the week.';
}

function buildAssessmentForDay(
  assignment: ResolvedDayAssignment,
  schedule: DayScheduleSlot,
  dayIndex: number,
): string {
  const blob = `${assignment.outcome.shortTitle} ${assignment.indicators.map((i) => i.text).join(' ')}`.toLowerCase();
  if (schedule.mainMin < 45 || dayIndex === 2) {
    if (/angle|protractor/.test(blob)) {
      return 'Assess from pair angle-card checks and exit question accuracy.';
    }
    return 'Assess from pair activity cards, oral questioning, and exit check.';
  }
  if (dayIndex === 0) {
    return 'Assess from pair work, class discussion, and individual worksheets.';
  }
  return 'Assess from guided board responses and individual worksheets.';
}

export function generateWeeklyLessonPlan(
  input: GenerateWeeklyPlanInput,
): WeeklyLessonPlan {
  const profile = input.profile ?? createDefaultTeacherProfile();
  const fallbackForGrade =
    SYLLABUS_OUTCOMES.find((o) => o.grade === input.grade) ??
    SYLLABUS_OUTCOMES[0];
  const primaryOutcome =
    getOutcomeByCode(input.primaryOutcomeCode) ?? fallbackForGrade;
  const secondaryOutcome = input.secondaryOutcomeCode
    ? getOutcomeByCode(input.secondaryOutcomeCode)
    : undefined;

  const year = input.year ?? profile.year;
  const semester: SemesterNumber = input.semester ?? profile.semester;
  const weekNumber = Math.max(1, Math.min(40, Math.round(input.weekNumber ?? 1)));
  const dateRange = (input.dateRange ?? '').trim();

  const assignments = distributeIndicatorsAcrossDays(
    primaryOutcome,
    secondaryOutcome,
    input.dayAssignments,
  );

  const daysTuple = assignments.map((assignment, idx) => {
    const slot = { ...profile.daySchedule[idx] };
    const dayContent: DayLessonContent = {
      dayNumber: slot.dayNumber,
      schedule: slot,
      outcomeCode: assignment.outcome.code,
      outcomeText: sanitizePedagogicalText(assignment.outcome.outcomeText),
      indicatorCodes: assignment.indicators.map((i) => i.code),
      indicatorsText: formatIndicatorsText(assignment.indicators),
      learningIntention: buildLearningIntention(assignment),
      successCriteria: buildSuccessCriteria(assignment),
      resources: buildResourcesForDay(assignment, idx),
      starterActivities: sanitizePedagogicalText(profile.defaultStarterText),
      mainBodyActivities: buildMainBodyActivities(assignment, slot),
      closureActivities: buildClosureActivities(slot),
      assessment: buildAssessmentForDay(assignment, slot, idx),
    };
    return dayContent;
  }) as [DayLessonContent, DayLessonContent, DayLessonContent];

  const uniqueSubStrands = Array.from(
    new Set(
      [
        primaryOutcome.subStrand,
        ...(secondaryOutcome ? [secondaryOutcome.subStrand] : []),
      ].filter(Boolean),
    ),
  );

  return {
    id: input.planId ?? createLessonPlanId(),
    updatedAt: new Date().toISOString(),
    headerTitleLine: buildHeaderTitleLine(year),
    headerWeekLine: buildHeaderWeekLine(weekNumber, dateRange),
    headerSemesterLine: buildHeaderSemesterLine(semester),
    year,
    semester,
    weekNumber,
    dateRange,
    grade: primaryOutcome.grade,
    gradeDisplay: String(primaryOutcome.grade),
    subject: 'Maths',
    teacherName: profile.teacherName,
    supervisorName: profile.supervisorName,
    strandId: primaryOutcome.strandId,
    strandLabel: formatStrandLabel(primaryOutcome),
    subStrandLabel: uniqueSubStrands.join(' / '),
    primaryOutcomeCode: primaryOutcome.code,
    ...(secondaryOutcome && secondaryOutcome.code !== primaryOutcome.code
      ? { secondaryOutcomeCode: secondaryOutcome.code }
      : {}),
    priorKnowledge: buildPriorKnowledge(primaryOutcome, secondaryOutcome),
    targetedVocabulary: buildTargetedVocabulary(
      primaryOutcome,
      secondaryOutcome,
    ),
    days: daysTuple,
    reflection: createBlankReflectionRows(),
    supervisor: {
      name: profile.supervisorName,
      designation: profile.supervisorDesignation || 'Leading Teacher',
      checkedDate: '',
      comment: '',
    },
  };
}
