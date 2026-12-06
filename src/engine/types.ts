import type { Rng } from './rng';

export type Grade = 4 | 5 | 6;

/**
 * Official NIE Revised National Curriculum Mathematics Strand IDs:
 * - MPS: Mathematical Process Skills
 * - NA:  Number and Algebra
 * - MG:  Measurement and Geometry
 * - CD:  Chance and Handling Data
 */
export type StrandId = 'MPS' | 'NA' | 'MG' | 'CD';

export type DifficultyTier = 'support' | 'core' | 'challenge';

export type OutcomeStatus = 'ready' | 'coming_soon';

export type QuestionCount = 4 | 6 | 8 | 10;

export type QuestionLayout = 'two-column' | 'single-column';

export type PaperOrientation = 'portrait' | 'landscape';

export type ColumnLayoutOption = 'auto' | '1-col' | '2-col';

export type PaperSpacing = 'compact' | 'standard' | 'spacious';

export type AnswerLinesOption = 'standard' | 'tight' | 'none';

export type SheetFontFamily =
  | 'ibm-plex'
  | 'andika'
  | 'lexend'
  | 'nunito'
  | 'arial'
  | 'times-new-roman'
  | 'source-serif';

export type SheetFontSizePt = 11 | 12 | 13 | 14 | 16;

export interface PaperOptions {
  orientation: PaperOrientation;
  columnLayout: ColumnLayoutOption;
  spacing: PaperSpacing;
  answerLines: AnswerLinesOption;
  fontFamily: SheetFontFamily;
  fontSizePt: SheetFontSizePt;
  showTopicTitle: boolean;
  showGradeLabel: boolean;
  showNameAndClass: boolean;
  startNumber: number;
  showQuestionMarks: boolean;
  showSchoolHeader: boolean;
  schoolName: string;
  showDateField: boolean;
  showCodeAndDirections: boolean;
  showDifficultyBadge: boolean;
  showFooterAndSeed: boolean;
  showMpsReflection: boolean;
}

export interface SyllabusIndicator {
  code: string;
  text: string;
}

export interface TierSummary {
  support: string;
  core: string;
  challenge: string;
}

export interface SyllabusOutcome {
  code: string;
  grade: Grade;
  strandId: StrandId;
  strandName: string;
  subStrand: string;
  shortTitle: string;
  outcomeText: string;
  indicators: SyllabusIndicator[];
  isProcessSkill: boolean;
  visuals: string[];
  localization: string[];
  tierSummary: TierSummary;
  status: OutcomeStatus;
}

/**
 * Structured visual contract rendered by QuestionVisualRenderer.
 * Designed as an extensible discriminated union so Phase 2 interactive
 * manipulatives reuse the exact same visual specs across question, answer,
 * and interactive modes.
 */
export type QuestionVisual =
  | {
      type: 'place-value-chart';
      digits: number[];
      highlightIndex?: number;
      showLabels?: boolean;
      alt: string;
    }
  | {
      type: 'area-model';
      topParts: number[];
      leftParts: number[];
      showPartialProducts?: boolean;
      alt: string;
    }
  | {
      type: 'decimal-grid-100';
      shadedCount: number;
      gridType: 'tenths' | 'hundredths';
      alt: string;
    }
  | {
      type: 'part-whole-bond';
      whole: string;
      leftPart: string;
      rightPart: string;
      missingSlot: 'whole' | 'left' | 'right' | 'none';
      alt: string;
    }
  | {
      type: 'venn-diagram';
      leftLabel: string;
      rightLabel: string;
      leftOnly: (string | number)[];
      intersection: (string | number)[];
      rightOnly: (string | number)[];
      hideEntries?: boolean;
      alt: string;
    }
  | {
      type: 'integer-counters';
      groups: Array<{ positive: number; negative: number; label?: string }>;
      showZeroPairs?: boolean;
      alt: string;
    }
  | {
      type: 'protractor-angle';
      degrees: number;
      startAngleDeg: number;
      showProtractor?: boolean;
      label?: string;
      vertexLabels?: [string, string, string];
      alt: string;
    }
  | {
      type: 'number-line';
      min: number;
      max: number;
      step: number;
      markers?: Array<{ value: number; label?: string; hidden?: boolean }>;
      jumps?: Array<{ from: number; to: number; label?: string }>;
      tickLabels?: Record<string, string>;
      alt: string;
    }
  /**
   * Dot or grid array for square and triangular number patterns.
   * `terms` are term indices / side lengths `n` (e.g. `[2, 3, 4]` renders
   * 2×2, 3×3, 4×4 squares with totals 4, 9, 16; `[1, 2, 3, 4]` renders
   * triangular dot pyramids with totals 1, 3, 6, 10).
   */
  | {
      type: 'dot-array';
      shape: 'square' | 'triangular';
      terms: number[];
      style?: 'grid' | 'dots';
      hideLastLabel?: boolean;
      alt: string;
    }
  | {
      type: 'fraction-bar';
      bars: Array<{
        denominator: number;
        shaded: number;
        secondShaded?: number;
        label?: string;
        hideLabel?: boolean;
      }>;
      totalBracketLabel?: string;
      alt: string;
    }
  | {
      type: 'decimal-place-value';
      variant: 'comparison-table' | 'counters';
      columns: string[];
      rows: Array<{ values: (string | number)[]; label?: string }>;
      decimalPointAfterIndex: number;
      alt: string;
    }
  | {
      type: 'composite-grid';
      variant: 'unit-grid' | 'dimensioned';
      gridCols?: number;
      gridRows?: number;
      shadedCells?: Array<[number, number]>;
      halfCells?: Array<[number, number, 'tl' | 'tr' | 'bl' | 'br']>;
      shape?: 'rectangle' | 'l-shape' | 'polygon';
      dimensions?: Record<string, string>;
      splitLine?: boolean;
      unitLabel?: string;
      alt: string;
    }
  | {
      type: 'timeline';
      points: Array<{ label: string; hiddenInQuestion?: boolean }>;
      jumps: Array<{
        fromIndex: number;
        toIndex: number;
        label: string;
        hiddenInQuestion?: boolean;
      }>;
      alt: string;
    }
  | {
      type: 'shape-geometry';
      shape:
        | 'square'
        | 'rectangle'
        | 'parallelogram'
        | 'rhombus'
        | 'trapezium'
        | 'kite'
        | 'equilateral-triangle'
        | 'isosceles-triangle'
        | 'scalene-triangle'
        | 'right-triangle';
      showRightAngles?: boolean;
      showEqualTicks?: boolean;
      showParallelArrows?: boolean;
      showSymmetryLinesInAnswer?: boolean;
      rotationalOrderInAnswer?: number;
      angleLabels?: Array<{ label: string; hiddenInQuestion?: boolean }>;
      sideLabels?: string[];
      alt: string;
    }
  | {
      type: 'compass-grid';
      cols: number;
      rows: number;
      landmarks: Array<{
        col: number;
        row: number;
        name: string;
        marker?: 'dot' | 'star';
      }>;
      highlightRoute?: Array<[number, number]>;
      showQiblaArrowInAnswer?: boolean;
      alt: string;
    }
  | {
      type: 'isometric-cubes';
      length: number;
      width: number;
      height: number;
      showDimensions?: boolean;
      unitLabel?: string;
      alt: string;
    }
  | {
      type: 'cartesian-q1';
      maxX: number;
      maxY: number;
      points: Array<{
        x: number;
        y: number;
        label: string;
        plotInAnswerOnly?: boolean;
      }>;
      connectPoints?: boolean;
      alt: string;
    }
  | {
      type: 'bar-chart';
      title: string;
      yLabel: string;
      xLabel?: string;
      yMax: number;
      yStep: number;
      bars: Array<{ label: string; value: number }>;
      blankBarsInQuestion?: boolean;
      alt: string;
    }
  | {
      type: 'line-graph';
      title: string;
      yLabel: string;
      yMin: number;
      yMax: number;
      yStep: number;
      points: Array<{ label: string; value: number }>;
      blankPointsInQuestion?: boolean;
      alt: string;
    }
  | {
      type: 'carroll-diagram';
      title?: string;
      rowHeaders: [string, string];
      colHeaders: [string, string];
      cells: [[string[], string[]], [string[], string[]]];
      hideCellsInQuestion?: boolean;
      alt: string;
    }
  | {
      type: 'likelihood-scale';
      markers: Array<{
        position: number;
        label: string;
        hiddenInQuestion?: boolean;
      }>;
      alt: string;
    }
  | {
      type: 'fraction-model';
      style: 'pizza' | 'pie' | 'chocolate-bar' | 'set-objects';
      denominator: number;
      shaded: number;
      secondShaded?: number;
      objectIcon?: 'coconut' | 'fish' | 'star' | 'shell' | 'bottle';
      totalObjects?: number;
      label?: string;
      hideLabel?: boolean;
      compareWith?: {
        denominator: number;
        shaded: number;
        label?: string;
        hideLabel?: boolean;
      };
      alt: string;
    }
  | {
      type: 'mvr-money';
      items: Array<{
        kind: 'note' | 'coin';
        label: string;
        count: number;
      }>;
      alt: string;
    }
  | {
      type: 'cartesian-4q';
      maxX?: number;
      maxY?: number;
      points: Array<{
        x: number;
        y: number;
        label: string;
        plotInAnswerOnly?: boolean;
      }>;
      connectPoints?: boolean;
      showQuadrantLabels?: boolean;
      alt: string;
    }
  | {
      type: 'double-number-line';
      variant: 'ratio' | 'percent-bar';
      topLabel: string;
      bottomLabel: string;
      ticks: Array<{
        topValue: string;
        bottomValue: string;
        hideTopInQuestion?: boolean;
        hideBottomInQuestion?: boolean;
        highlight?: boolean;
      }>;
      shadedPercent?: number;
      bracketLabel?: string;
      bracketHiddenInQuestion?: boolean;
      alt: string;
    }
  | {
      type: 'solid-net';
      solid:
        | 'cube-cross'
        | 'cube-t'
        | 'cube-invalid'
        | 'cuboid'
        | 'triangular-prism'
        | 'square-pyramid'
        | 'cylinder'
        | 'cone';
      faceLabels?: string[];
      showDimensionLabels?: boolean;
      dimensions?: Record<string, string>;
      showSolidNameInAnswer?: boolean;
      alt: string;
    }
  | {
      type: 'prism-3d';
      shape: 'triangular-prism' | 'rectangular-prism';
      baseLabel?: string;
      heightLabel?: string;
      lengthLabel?: string;
      baseAreaLabel?: string;
      shadeBase?: boolean;
      showRightAngleMark?: boolean;
      answerVolumeLabel?: string;
      alt: string;
    }
  | {
      type: 'displacement-cylinder';
      maxMl: number;
      stepMl: number;
      beforeMl: number;
      afterMl: number;
      objectKind?: 'stone' | 'coral' | 'shell';
      beforeLabel?: string;
      afterLabel?: string;
      hideReadingsInQuestion?: boolean;
      alt: string;
    }
  | {
      type: 'pie-chart';
      title?: string;
      totalLabel?: string;
      sectors: Array<{
        label: string;
        value: number;
        hideValueInQuestion?: boolean;
      }>;
      showDegreesInAnswer?: boolean;
      showPercentInAnswer?: boolean;
      showLegend?: boolean;
      alt: string;
    };

export interface QuestionItem {
  id: string;
  number: number;
  prompt: string;
  /** Optional Dhivehi (Thaana) number phrase or Maldivian context line. */
  dhivehiText?: string;
  visual?: QuestionVisual;
  /** Workspace type rendered below the prompt on the printed student sheet. Defaults to 'lines'. */
  workspace?: 'lines' | 'draw-box' | 'none';
  /** Suggested vertical working/answer lines on the printed A4 worksheet. */
  answerLines?: number;
  /** Answer displayed in the Teacher Answer Key. */
  answer: string;
  /** Optional concise step-by-step notes shown in the Teacher Answer Key. */
  workingSteps?: string[];
  marks?: number;
  /** Optional section heading populated by Multi-Topic Exam Builder (e.g. "Part A: Place Value"). */
  sectionTitle?: string;
  /** Optional NIE outcome code for this question's topic (used by Exam Builder swap & Answer Key). */
  sectionCode?: string;
  /** Optional per-topic difficulty tier override used when swapping questions in Exam Builder. */
  sectionTier?: DifficultyTier;
}

export interface WorksheetConfig {
  outcomeCode: string;
  tier: DifficultyTier;
  questionCount: QuestionCount;
  seed: string;
  includeAnswerKey: boolean;
  includeMpsReflection: boolean;
  schoolName: string;
}

export interface GeneratedWorksheet {
  config: WorksheetConfig;
  outcome: SyllabusOutcome;
  title: string;
  instructions: string;
  layout: QuestionLayout;
  questions: QuestionItem[];
  mpsPrompts: string[];
  /** True when generated by the Multi-Topic Exam Paper Builder. */
  isMultiTopic?: boolean;
  /** Ordered list of included NIE outcomes for Answer Key syllabus references. */
  includedOutcomes?: SyllabusOutcome[];
}

export interface ExamBlueprintItem {
  outcomeCode: string;
  count: number;
  tier?: DifficultyTier;
}

export interface ExamBlueprint {
  id: string;
  title: string;
  grade: Grade;
  items: ExamBlueprintItem[];
  showSectionHeaders: boolean;
}

export interface GeneratorModule {
  outcomeCode: string;
  defaultLayout: QuestionLayout;
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet;
}
