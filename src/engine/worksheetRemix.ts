import { SYLLABUS_OUTCOMES } from '../data/syllabus';
import { numberToDhivehiWords } from './dhivehi';
import {
  DEFAULT_SCANNER_MODEL,
  getModelFallbackChain,
  loadScannerSettings,
  SCAN_PROXY_ENDPOINT,
  type ProxyStatus,
  type ScannerSettings,
} from './marksheetScanner';
import type {
  GeneratedWorksheet,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
} from './types';

export type RemixPresetId =
  | 'fresh-styles'
  | 'make-harder'
  | 'simpler-language'
  | 'maldives-stories'
  | 'spot-the-mistake'
  | 'exam-style';

export interface RemixPreset {
  id: RemixPresetId;
  label: string;
  shortHint: string;
  defaultKeepVisuals: boolean;
  promptDirective: string;
}

export const MAX_SELECTED_PRESETS = 2;

export const REMIX_PRESETS: readonly RemixPreset[] = [
  {
    id: 'fresh-styles',
    label: 'Fresh Question Styles',
    shortHint: 'True/False + justify, compare methods, missing-info & multi-part',
    defaultKeepVisuals: false,
    promptDirective:
      'Deliberately avoid repeating the current question templates and phrasing. Vary formats genuinely across the items: e.g., True/False with a mandatory justification, comparing two students’ methods, missing-information or inverse reasoning, structured (a)/(b) multi-part tasks, and counterexample/classification prompts. Spread coverage across ALL listed official NIE outcome indicators (a, b, c...).',
  },
  {
    id: 'make-harder',
    label: 'Make Harder',
    shortHint: 'Multi-step reasoning, inverse unknowns & justification within grade ceiling',
    defaultKeepVisuals: true,
    promptDirective:
      'Elevate cognitive depth using multi-step reasoning, working backwards from an answer to an unknown, non-routine combinations, and explicit "Explain how you know" justification. Stay STRICTLY within the active Grade 4/5/6 NIE syllabus ceiling and listed indicators — never jump to secondary-school topics outside the syllabus.',
  },
  {
    id: 'simpler-language',
    label: 'Simpler Language',
    shortHint: 'Clear, concise sentences for struggling & EAL learners (same math standard)',
    defaultKeepVisuals: true,
    promptDirective:
      'Rewrite prompts into short, clear, plain-English sentences ideal for struggling or EAL primary learners in the Maldives. Use everyday words and one clear action per sentence WITHOUT lowering the mathematical rigor, number range, or NIE indicator alignment.',
  },
  {
    id: 'maldives-stories',
    label: 'Maldives Real-Life',
    shortHint: 'MVR Rufiyaa/Laari, atolls, dhoni/ferry times, markets & coral reefs',
    defaultKeepVisuals: true,
    promptDirective:
      'Ground every question in varied, authentic Maldivian real-life contexts: MVR Rufiyaa and Laari (e.g. MVR 45.50, 50 Laari), real islands and atolls (Malé, Addu, Fuvahmulah, Kulhudhuffushi, Eydhafushi, Naifaru, Hithadhoo, Thinadhoo), inter-island dhoni or speedboat ferry timetables, local fish/produce markets (kurumba, tuna, mango juice), school clubs, and coral reef conservation. Vary contexts and authentic Maldivian student names (Aishath, Ibrahim, Mariyam, Ahmed, Haifa, Zahil, Fathimath, Yoosuf, Zoya, Rayaan) so no two questions repeat the same story or name.',
  },
  {
    id: 'spot-the-mistake',
    label: 'Spot the Mistake',
    shortHint: 'Error-analysis tasks with realistic student misconceptions to fix',
    defaultKeepVisuals: false,
    promptDirective:
      'Turn each question into an engaging error-analysis task where a named Maldivian student (use a different name per question) attempted a problem and made a plausible, realistic Grade-level misconception error. Students must (a) identify and explain the mistake clearly and (b) show the correct working and final answer.',
  },
  {
    id: 'exam-style',
    label: 'Formal Exam Style',
    shortHint: 'Crisp NIE / Cambridge phrasing with (a)/(b) parts & balanced marks',
    defaultKeepVisuals: true,
    promptDirective:
      'Rewrite items in crisp, formal NIE / Cambridge Primary Checkpoint assessment phrasing using clear command words ("Calculate", "Find the value of", "Show that", "Give a reason for your answer"). Use structured (a) and (b) sub-parts where appropriate, balanced mark allocations (1–4 marks), and concise mark-scheme working steps.',
  },
] as const;

export const ALLOWED_REMIX_VISUAL_TYPES = [
  'place-value-chart',
  'area-model',
  'decimal-grid-100',
  'part-whole-bond',
  'venn-diagram',
  'integer-counters',
  'protractor-angle',
  'number-line',
  'dot-array',
  'fraction-bar',
  'decimal-place-value',
  'composite-grid',
  'timeline',
  'shape-geometry',
  'compass-grid',
  'isometric-cubes',
  'cartesian-q1',
  'bar-chart',
  'line-graph',
  'carroll-diagram',
  'likelihood-scale',
  'fraction-model',
  'mvr-money',
  'cartesian-4q',
  'double-number-line',
  'solid-net',
  'prism-3d',
  'displacement-cylinder',
  'pie-chart',
] as const satisfies readonly QuestionVisual['type'][];

export type AllowedRemixVisualType = QuestionVisual['type'];

export type RemixScope =
  | { kind: 'worksheet' }
  | { kind: 'single'; questionIndex: number };

export type VisualMode = 'none' | 'keep' | 'replace';

export interface RemixedQuestionProposal {
  /** 0-based index into the displayed worksheet.questions array */
  displayIndex: number;
  /** Original QuestionItem before remix */
  original: QuestionItem;
  /** Strictly sanitized QuestionItem ready for preview & live application */
  proposed: QuestionItem;
  /** Resolved visual handling mode */
  visualMode: VisualMode;
  /** True when the model proposed a replacement visual that failed validation and fell back cleanly to undefined */
  visualRejected?: boolean;
}

export interface RemixContextSummary {
  grade: number;
  outcomes: SyllabusOutcome[];
  indicatorCount: number;
  targetCount: number;
  badgeText: string;
}

export interface RemixPromptInput {
  worksheet: GeneratedWorksheet;
  scope: RemixScope;
  presetIds: readonly RemixPresetId[];
  customInstruction: string;
  keepExistingVisuals: boolean;
  syllabusOutcomes?: readonly SyllabusOutcome[];
}

export interface RefinePromptInput {
  worksheet: GeneratedWorksheet;
  scope: RemixScope;
  presetIds: readonly RemixPresetId[];
  originalCustomInstruction: string;
  keepExistingVisuals: boolean;
  currentProposal: readonly RemixedQuestionProposal[];
  followUpInstruction: string;
  priorRefinements?: readonly string[];
  syllabusOutcomes?: readonly SyllabusOutcome[];
}

export interface BuiltRemixPromptPayload {
  systemInstruction: string;
  prompt: string;
  temperature: number;
  outcomes: SyllabusOutcome[];
  targetQuestions: Array<{ displayIndex: number; question: QuestionItem }>;
  selectedVisualTypes: QuestionVisual['type'][];
}

export interface RemixRequestResult {
  proposals: RemixedQuestionProposal[];
  modelUsed: string;
  usedModel: string;
  fallbackFrom?: string;
  transport: 'proxy' | 'byok';
  keyIndexUsed: number;
}

export interface RemixTransportOptions {
  proxyStatus?: ProxyStatus;
  scannerSettings?: ScannerSettings;
  /** Session-only model override (never persisted as default). */
  modelOverride?: string;
  endpoint?: string;
  fetchFn?: typeof fetch;
  signal?: AbortSignal;
  remixNonce?: number;
}

export function getPresetById(id: RemixPresetId): RemixPreset | undefined {
  return REMIX_PRESETS.find((preset) => preset.id === id);
}

/**
 * Auto-unchecks "Keep existing diagrams where possible" when presets that
 * intentionally reshape question formats (`fresh-styles`, `spot-the-mistake`)
 * are selected.
 */
export function shouldAutoKeepVisuals(
  presetIds: readonly RemixPresetId[],
): boolean {
  if (presetIds.length === 0) return true;
  return presetIds.every((id) => {
    const preset = getPresetById(id);
    return preset ? preset.defaultKeepVisuals : true;
  });
}

function getTargetQuestions(
  worksheet: GeneratedWorksheet,
  scope: RemixScope,
): Array<{ displayIndex: number; question: QuestionItem }> {
  if (scope.kind === 'single') {
    const q = worksheet.questions[scope.questionIndex];
    if (!q) return [];
    return [{ displayIndex: scope.questionIndex, question: q }];
  }
  return worksheet.questions.map((question, displayIndex) => ({
    displayIndex,
    question,
  }));
}

/**
 * Resolves the exact NIE SyllabusOutcome objects relevant to the current scope
 * (Single Topic OR Multi-Topic Exam Builder, including single-question scope
 * resolving that question's own `sectionCode`).
 */
export function resolveRelevantOutcomes(
  worksheet: GeneratedWorksheet,
  scope: RemixScope,
  syllabusOutcomes: readonly SyllabusOutcome[] = SYLLABUS_OUTCOMES,
): SyllabusOutcome[] {
  const catalog = new Map<string, SyllabusOutcome>();
  for (const outcome of syllabusOutcomes) {
    catalog.set(outcome.code.toUpperCase(), outcome);
  }
  if (worksheet.includedOutcomes) {
    for (const outcome of worksheet.includedOutcomes) {
      catalog.set(outcome.code.toUpperCase(), outcome);
    }
  }

  const targets = getTargetQuestions(worksheet, scope);

  if (worksheet.isMultiTopic) {
    const resolved: SyllabusOutcome[] = [];
    const seen = new Set<string>();
    for (const { question } of targets) {
      const code = question.sectionCode?.trim().toUpperCase();
      if (!code || seen.has(code)) continue;
      const found = catalog.get(code);
      if (found) {
        seen.add(code);
        resolved.push(found);
      }
    }
    if (resolved.length > 0) {
      return resolved;
    }
    if (worksheet.includedOutcomes && worksheet.includedOutcomes.length > 0) {
      return [...worksheet.includedOutcomes];
    }
  }

  const primary = catalog.get(worksheet.outcome.code.toUpperCase());
  return [primary ?? worksheet.outcome];
}

export function getRemixContextSummary(
  worksheet: GeneratedWorksheet,
  scope: RemixScope,
  syllabusOutcomes: readonly SyllabusOutcome[] = SYLLABUS_OUTCOMES,
): RemixContextSummary {
  const outcomes = resolveRelevantOutcomes(worksheet, scope, syllabusOutcomes);
  const indicatorCount = outcomes.reduce(
    (sum, o) => sum + o.indicators.length,
    0,
  );
  const targets = getTargetQuestions(worksheet, scope);
  const grade = outcomes[0]?.grade ?? worksheet.outcome.grade;

  const outcomePart =
    outcomes.length === 1
      ? outcomes[0].code
      : `${outcomes.length} outcomes`;
  const indicatorPart = `${indicatorCount} official ${indicatorCount === 1 ? 'indicator' : 'indicators'}`;

  return {
    grade,
    outcomes,
    indicatorCount,
    targetCount: targets.length,
    badgeText: `Grade ${grade} · ${outcomePart} · ${indicatorPart}`,
  };
}

const ALLOWED_SHAPES = new Set([
  'square',
  'rectangle',
  'parallelogram',
  'rhombus',
  'trapezium',
  'kite',
  'equilateral-triangle',
  'isosceles-triangle',
  'scalene-triangle',
  'right-triangle',
] as const);

const TRIANGLE_SHAPES = new Set([
  'equilateral-triangle',
  'isosceles-triangle',
  'scalene-triangle',
  'right-triangle',
]);

const ALLOWED_FRACTION_STYLES = new Set([
  'pizza',
  'pie',
  'chocolate-bar',
  'set-objects',
]);

const ALLOWED_FRACTION_ICONS = new Set([
  'coconut',
  'fish',
  'star',
  'shell',
  'bottle',
]);

const ALLOWED_BOND_SLOTS = new Set(['whole', 'left', 'right', 'none']);

const ALLOWED_SOLID_NETS = new Set([
  'cube-cross',
  'cube-t',
  'cube-invalid',
  'cuboid',
  'triangular-prism',
  'square-pyramid',
  'cylinder',
  'cone',
] as const);

const ALLOWED_HALF_CELL_CORNERS = new Set(['tl', 'tr', 'bl', 'br'] as const);

const ALLOWED_DISPLACEMENT_OBJECTS = new Set([
  'stone',
  'coral',
  'shell',
] as const);

const ALLOWED_PRISM_SHAPES = new Set([
  'triangular-prism',
  'rectangular-prism',
] as const);

const ALLOWED_COMPOSITE_SHAPES = new Set([
  'rectangle',
  'l-shape',
  'polygon',
] as const);

/**
 * Compact JSON schema documentation for 100% of `QuestionVisual` union members.
 * Typed as `Record<QuestionVisual['type'], string>` so TypeScript guarantees
 * compile-time exhaustiveness whenever a new visual primitive is added.
 */
export const VISUAL_SCHEMA_DOCS: Record<QuestionVisual['type'], string> = {
  'place-value-chart':
    '"place-value-chart": { "type": "place-value-chart", "digits": integer[] (1..8 digits each 0..9), "highlightIndex"?: integer (0..digits.length-1), "showLabels"?: boolean, "alt": string }',
  'area-model':
    '"area-model": { "type": "area-model", "topParts": number[] (1..4 positive numbers), "leftParts": number[] (1..4 positive numbers), "showPartialProducts"?: boolean, "alt": string }',
  'decimal-grid-100':
    '"decimal-grid-100": { "type": "decimal-grid-100", "gridType": "tenths"|"hundredths", "shadedCount": integer (0..10 for tenths, 0..100 for hundredths), "alt": string }',
  'part-whole-bond':
    '"part-whole-bond": { "type": "part-whole-bond", "whole": string, "leftPart": string, "rightPart": string, "missingSlot": "whole"|"left"|"right"|"none", "alt": string }',
  'venn-diagram':
    '"venn-diagram": { "type": "venn-diagram", "leftLabel": string, "rightLabel": string, "leftOnly": (string|number)[], "intersection": (string|number)[], "rightOnly": (string|number)[], "hideEntries"?: boolean, "alt": string }',
  'integer-counters':
    '"integer-counters": { "type": "integer-counters", "groups": [{ "positive": integer 0..20, "negative": integer 0..20, "label"?: string }] (1..4 groups), "showZeroPairs"?: boolean, "alt": string }',
  'protractor-angle':
    '"protractor-angle": { "type": "protractor-angle", "degrees": number (1..359), "startAngleDeg": number (-360..360), "showProtractor"?: boolean, "label"?: string, "vertexLabels"?: [string, string, string], "alt": string }',
  'number-line':
    '"number-line": { "type": "number-line", "min": number, "max": number (>min), "step": number (>0, <=100 ticks), "markers"?: [{ "value": number, "label"?: string, "hidden"?: boolean }], "jumps"?: [{ "from": number, "to": number, "label"?: string }], "tickLabels"?: Record<string,string>, "alt": string }',
  'dot-array':
    '"dot-array": { "type": "dot-array", "shape": "square"|"triangular", "terms": integer[] (1..6 terms each 1..10), "style"?: "grid"|"dots", "hideLastLabel"?: boolean, "alt": string }',
  'fraction-bar':
    '"fraction-bar": { "type": "fraction-bar", "bars": [{ "denominator": integer 1..20, "shaded": integer >=0, "secondShaded"?: integer >=0, "label"?: string, "hideLabel"?: boolean }] (1..6 bars), "totalBracketLabel"?: string, "alt": string }',
  'decimal-place-value':
    '"decimal-place-value": { "type": "decimal-place-value", "variant": "comparison-table"|"counters", "columns": string[] (2..8 headers), "rows": [{ "values": (string|number)[] (length === columns.length), "label"?: string }] (1..8 rows), "decimalPointAfterIndex": integer (0..columns.length-2), "alt": string }',
  'composite-grid':
    '"composite-grid": { "type": "composite-grid", "variant": "unit-grid"|"dimensioned", "gridCols"?: integer 1..14, "gridRows"?: integer 1..12, "shadedCells"?: [col,row][], "halfCells"?: [col,row,"tl"|"tr"|"bl"|"br"][], "shape"?: "rectangle"|"l-shape"|"polygon", "dimensions"?: Record<string,string>, "splitLine"?: boolean, "unitLabel"?: string, "alt": string }',
  timeline:
    '"timeline": { "type": "timeline", "points": [{ "label": string, "hiddenInQuestion"?: boolean }] (2..8 points), "jumps": [{ "fromIndex": integer, "toIndex": integer, "label": string, "hiddenInQuestion"?: boolean }] (distinct indices in 0..points.length-1), "alt": string }',
  'shape-geometry':
    '"shape-geometry": { "type": "shape-geometry", "shape": "square"|"rectangle"|"parallelogram"|"rhombus"|"trapezium"|"kite"|"equilateral-triangle"|"isosceles-triangle"|"scalene-triangle"|"right-triangle", "showRightAngles"?: boolean, "showEqualTicks"?: boolean, "showParallelArrows"?: boolean, "showSymmetryLinesInAnswer"?: boolean, "rotationalOrderInAnswer"?: integer 1..8, "angleLabels"?: [{ "label": string, "hiddenInQuestion"?: boolean }] (triangles=[bottomLeft,bottomRight,top]; quads=[bottomLeft,bottomRight,topRight,topLeft]; kite=[bottom,right,top,left]), "sideLabels"?: string[], "alt": string }',
  'compass-grid':
    '"compass-grid": { "type": "compass-grid", "cols": integer 2..10, "rows": integer 2..10, "landmarks": [{ "col": integer 1..cols, "row": integer 1..rows, "name": string, "marker"?: "dot"|"star" }] (1..10), "highlightRoute"?: [col,row][], "showQiblaArrowInAnswer"?: boolean, "alt": string }',
  'isometric-cubes':
    '"isometric-cubes": { "type": "isometric-cubes", "length": integer 1..6, "width": integer 1..6, "height": integer 1..6, "showDimensions"?: boolean, "unitLabel"?: string, "alt": string }',
  'cartesian-q1':
    '"cartesian-q1": { "type": "cartesian-q1", "maxX": integer 2..12, "maxY": integer 2..12, "points": [{ "x": number 0..maxX, "y": number 0..maxY, "label": string, "plotInAnswerOnly"?: boolean }], "connectPoints"?: boolean, "alt": string }',
  'bar-chart':
    '"bar-chart": { "type": "bar-chart", "title": string, "yLabel": string, "xLabel"?: string, "yMax": number (>0), "yStep": number (>0, yMax/yStep<=20), "bars": [{ "label": string, "value": number >=0 }] (2..8 bars), "blankBarsInQuestion"?: boolean, "alt": string }',
  'line-graph':
    '"line-graph": { "type": "line-graph", "title": string, "yLabel": string, "yMin": number, "yMax": number (>yMin), "yStep": number (>0, (yMax-yMin)/yStep<=20), "points": [{ "label": string, "value": number in [yMin,yMax] }] (2..12), "blankPointsInQuestion"?: boolean, "alt": string }',
  'carroll-diagram':
    '"carroll-diagram": { "type": "carroll-diagram", "title"?: string, "rowHeaders": [string, string], "colHeaders": [string, string], "cells": [[string[], string[]], [string[], string[]]], "hideCellsInQuestion"?: boolean, "alt": string }',
  'likelihood-scale':
    '"likelihood-scale": { "type": "likelihood-scale", "markers": [{ "position": number 0..1, "label": string, "hiddenInQuestion"?: boolean }] (0..8), "alt": string }',
  'fraction-model':
    '"fraction-model": { "type": "fraction-model", "style": "pizza"|"pie"|"chocolate-bar"|"set-objects", "denominator": integer 2..20, "shaded": integer >=0, "secondShaded"?: integer >=0, "objectIcon"?: "coconut"|"fish"|"star"|"shell"|"bottle", "totalObjects"?: integer 2..24, "label"?: string, "hideLabel"?: boolean, "compareWith"?: { "denominator": integer 2..20, "shaded": integer >=0, "label"?: string, "hideLabel"?: boolean }, "alt": string }',
  'mvr-money':
    '"mvr-money": { "type": "mvr-money", "items": [{ "kind": "note"|"coin", "label": string, "count": integer 1..20 }] (1..8 items), "alt": string }',
  'cartesian-4q':
    '"cartesian-4q": { "type": "cartesian-4q", "maxX"?: integer 2..8 (default 5), "maxY"?: integer 2..8 (default 5), "points": [{ "x": number -maxX..maxX, "y": number -maxY..maxY, "label": string, "plotInAnswerOnly"?: boolean }], "connectPoints"?: boolean, "showQuadrantLabels"?: boolean, "alt": string }',
  'double-number-line':
    '"double-number-line": { "type": "double-number-line", "variant": "ratio"|"percent-bar", "topLabel": string, "bottomLabel": string, "ticks": [{ "topValue": string, "bottomValue": string, "hideTopInQuestion"?: boolean, "hideBottomInQuestion"?: boolean, "highlight"?: boolean }] (2..11 ticks), "shadedPercent"?: number 0..100, "bracketLabel"?: string, "bracketHiddenInQuestion"?: boolean, "alt": string }',
  'solid-net':
    '"solid-net": { "type": "solid-net", "solid": "cube-cross"|"cube-t"|"cube-invalid"|"cuboid"|"triangular-prism"|"square-pyramid"|"cylinder"|"cone", "faceLabels"?: string[] (1..6), "showDimensionLabels"?: boolean, "dimensions"?: Record<string,string>, "showSolidNameInAnswer"?: boolean, "alt": string }',
  'prism-3d':
    '"prism-3d": { "type": "prism-3d", "shape": "triangular-prism"|"rectangular-prism", "baseLabel"?: string, "heightLabel"?: string, "lengthLabel"?: string, "baseAreaLabel"?: string, "shadeBase"?: boolean, "showRightAngleMark"?: boolean, "answerVolumeLabel"?: string, "alt": string }',
  'displacement-cylinder':
    '"displacement-cylinder": { "type": "displacement-cylinder", "maxMl": number (10..10000), "stepMl": number (>0, maxMl/stepMl<=25), "beforeMl": number (0 < beforeMl < afterMl), "afterMl": number (beforeMl < afterMl <= maxMl), "objectKind"?: "stone"|"coral"|"shell", "beforeLabel"?: string, "afterLabel"?: string, "hideReadingsInQuestion"?: boolean, "alt": string }',
  'pie-chart':
    '"pie-chart": { "type": "pie-chart", "title"?: string, "totalLabel"?: string, "sectors": [{ "label": string, "value": number (>0), "hideValueInQuestion"?: boolean }] (2..6 sectors), "showDegreesInAnswer"?: boolean, "showPercentInAnswer"?: boolean, "showLegend"?: boolean, "alt": string }',
};

const SYLLABUS_VISUAL_ALIAS_MAP: Record<string, QuestionVisual['type']> = {
  'bar-model': 'fraction-bar',
  'cartesian-grid': 'cartesian-q1',
  'centimetre-grid': 'composite-grid',
  'compass-grid-map': 'compass-grid',
  'composite-rectilinear': 'composite-grid',
  'fraction-strip': 'fraction-bar',
  'integer-number-line': 'number-line',
  'isometric-cube-prism': 'isometric-cubes',
  'probability-scale': 'likelihood-scale',
  'quadrilateral-diagram': 'shape-geometry',
  'ruler-diagram': 'number-line',
  'sea-level-scale': 'number-line',
  'symmetry-grid': 'shape-geometry',
  'thermometer-scale': 'number-line',
  'timeline-bar': 'timeline',
  'triangle-angle-diagram': 'shape-geometry',
};

const PROMPT_VISUAL_KEYWORD_RULES: ReadonlyArray<{
  pattern: RegExp;
  types: readonly QuestionVisual['type'][];
}> = [
  {
    pattern:
      /\b(displacement|measuring cylinder|graduated cylinder|water level|submerg)/i,
    types: ['displacement-cylinder'],
  },
  {
    pattern: /\b(solid net|3d net|cube net|pyramid net|unfold|\bnets?\b)/i,
    types: ['solid-net'],
  },
  {
    pattern: /\bcylinder\b/i,
    types: ['displacement-cylinder', 'solid-net'],
  },
  {
    pattern: /\b(prism|cuboid|triangular prism|rectangular prism)\b/i,
    types: ['prism-3d'],
  },
  {
    pattern: /\b(pizza|chocolate bar|fraction model|fraction circle)\b/i,
    types: ['fraction-model'],
  },
  {
    pattern: /\b(fraction bar|bar model|tape diagram|fraction strip)\b/i,
    types: ['fraction-bar'],
  },
  {
    pattern: /\b(bar chart|bar graph|column chart)\b/i,
    types: ['bar-chart'],
  },
  {
    pattern: /\b(pie chart|pie graph|circle graph|sector angle)\b/i,
    types: ['pie-chart'],
  },
  {
    pattern: /\b(line graph|trend graph|temperature graph|time series)\b/i,
    types: ['line-graph'],
  },
  {
    pattern: /\b(timeline|time line|timetable|elapsed time|schedule)\b/i,
    types: ['timeline'],
  },
  {
    pattern: /\b(protractor|measure angle|reflex angle|obtuse angle|acute angle)\b/i,
    types: ['protractor-angle'],
  },
  {
    pattern: /\b(4[\s-]?quadrant|four[\s-]?quadrant|negative coordinate|cartesian[\s-]?4q)\b/i,
    types: ['cartesian-4q'],
  },
  {
    pattern: /\b(coordinate|cartesian|ordered pair|plot point|quadrant)\b/i,
    types: ['cartesian-q1', 'cartesian-4q'],
  },
  {
    pattern: /\bvenn\b/i,
    types: ['venn-diagram'],
  },
  {
    pattern: /\b(carroll|two[\s-]?way table|sorting table)\b/i,
    types: ['carroll-diagram'],
  },
  {
    pattern: /\b(double number line|ratio line|percent bar|percentage bar)\b/i,
    types: ['double-number-line'],
  },
  {
    pattern: /\b(number line|numberline)\b/i,
    types: ['number-line'],
  },
  {
    pattern: /\b(isometric|unit cubes?|cubes?|cube stack)\b/i,
    types: ['isometric-cubes'],
  },
  {
    pattern: /\b(likelihood|probability scale|chance scale)\b/i,
    types: ['likelihood-scale'],
  },
  {
    pattern: /\b(decimal place value|decimal table|decimal counter)\b/i,
    types: ['decimal-place-value'],
  },
  {
    pattern: /\b(decimal grid|hundredths grid|tenths grid|10\s*[x×]\s*10)\b/i,
    types: ['decimal-grid-100'],
  },
  {
    pattern: /\b(place[\s-]?value chart|place[\s-]?value)\b/i,
    types: ['place-value-chart'],
  },
  {
    pattern: /\b(dot array|square number|triangular number|dot pattern)\b/i,
    types: ['dot-array'],
  },
  {
    pattern: /\b(integer counter|zero pair|signed counter)\b/i,
    types: ['integer-counters'],
  },
  {
    pattern: /\b(composite|l[\s-]?shape|rectilinear|unit grid|centimetre grid)\b/i,
    types: ['composite-grid'],
  },
  {
    pattern: /\b(compass|qibla|bearing|island map|grid map)\b/i,
    types: ['compass-grid'],
  },
  {
    pattern: /\b(area model|box method|partial product)\b/i,
    types: ['area-model'],
  },
  {
    pattern: /\b(part[\s-]?whole|number bond)\b/i,
    types: ['part-whole-bond'],
  },
  {
    pattern: /\b(money|rufiyaa|laari|mvr|coins?|banknotes?)\b/i,
    types: ['mvr-money'],
  },
  {
    pattern:
      /\b(parallelogram|rhombus|trapezium|kite|symmetry|quadrilateral|triangle)\b/i,
    types: ['shape-geometry'],
  },
];

const MAX_FALLBACK_VISUAL_SCHEMAS = 8;

function mapSyllabusVisualName(rawName: string): QuestionVisual['type'] | undefined {
  const key = rawName.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(VISUAL_SCHEMA_DOCS, key)) {
    return key as QuestionVisual['type'];
  }
  return SYLLABUS_VISUAL_ALIAS_MAP[key];
}

function getStrandFallbackVisuals(
  outcomes: readonly SyllabusOutcome[],
): QuestionVisual['type'][] {
  const result: QuestionVisual['type'][] = [];
  const push = (t: QuestionVisual['type']) => {
    if (!result.includes(t)) result.push(t);
  };

  for (const o of outcomes) {
    const text = `${o.subStrand} ${o.shortTitle} ${o.outcomeText}`.toLowerCase();
    if (/fraction|ratio|percent|proportion/.test(text)) {
      push('fraction-model');
      push('fraction-bar');
      push('double-number-line');
    }
    if (/decimal/.test(text)) {
      push('decimal-grid-100');
      push('decimal-place-value');
      push('number-line');
    }
    if (/money|mvr|rufiyaa|budget|discount|cost/.test(text)) {
      push('mvr-money');
      push('part-whole-bond');
    }
    if (/time|timetable|duration|calendar/.test(text)) {
      push('timeline');
    }
    if (/angle|triangle|quadrilateral|symmetry|polygon|shape/.test(text)) {
      push('shape-geometry');
      push('protractor-angle');
    }
    if (/volume|capacity|prism|net|3d|solid|displacement/.test(text)) {
      push('prism-3d');
      push('isometric-cubes');
      push('displacement-cylinder');
      push('solid-net');
    }
    if (/area|perimeter|rectilinear/.test(text)) {
      push('composite-grid');
      push('shape-geometry');
    }
    if (/coordinate|compass|direction|position|grid/.test(text)) {
      push('cartesian-q1');
      push('cartesian-4q');
      push('compass-grid');
    }
    if (/chance|probabilit|likelihood/.test(text)) {
      push('likelihood-scale');
    }
    if (/integer|negative/.test(text)) {
      push('integer-counters');
      push('number-line');
    }
    if (/pattern|square number|triangular number/.test(text)) {
      push('dot-array');
    }

    switch (o.strandId) {
      case 'NA':
        push('number-line');
        push('part-whole-bond');
        push('area-model');
        push('fraction-model');
        push('mvr-money');
        break;
      case 'MG':
        push('shape-geometry');
        push('protractor-angle');
        push('composite-grid');
        push('timeline');
        push('prism-3d');
        break;
      case 'CD':
        push('bar-chart');
        push('pie-chart');
        push('line-graph');
        push('venn-diagram');
        push('carroll-diagram');
        push('likelihood-scale');
        break;
      case 'MPS':
        push('double-number-line');
        push('part-whole-bond');
        push('mvr-money');
        push('bar-chart');
        push('timeline');
        push('prism-3d');
        break;
    }
  }

  return result;
}

export interface SelectRelevantVisualTypesInput {
  worksheet: GeneratedWorksheet;
  targetQuestions: ReadonlyArray<{ displayIndex: number; question: QuestionItem }>;
  outcomes: readonly SyllabusOutcome[];
  teacherText: string;
  extraVisuals?: ReadonlyArray<QuestionVisual | undefined>;
}

/**
 * Dynamically selects only the relevant `QuestionVisual` schemas (~6–10 per call)
 * so Gemini prompts stay fast, focused, and accurate across all 29 visual types:
 *  1. Every visual type currently present on the target/active questions,
 *  2. Any visual type explicitly matched by keywords in the teacher's instructions,
 *  3. Every visual primitive listed in `outcome.visuals` for the active outcome(s),
 *  4. Other visuals already present on the active worksheet + strand-appropriate fallbacks
 *     filled up to a compact cap (~6–10).
 */
export function selectRelevantVisualTypes(
  input: SelectRelevantVisualTypesInput,
): QuestionVisual['type'][] {
  const selected: QuestionVisual['type'][] = [];
  const seen = new Set<QuestionVisual['type']>();

  const add = (type: QuestionVisual['type'] | undefined) => {
    if (!type || seen.has(type)) return;
    seen.add(type);
    selected.push(type);
  };

  // Priority 1: Visual types present on the target questions (and draft visuals in refine mode)
  for (const { question } of input.targetQuestions) {
    add(question.visual?.type);
  }
  if (input.extraVisuals) {
    for (const v of input.extraVisuals) {
      add(v?.type);
    }
  }

  // Priority 2: Explicit keyword matches from teacher's custom / follow-up instructions
  const trimmedTeacher = input.teacherText.trim();
  if (trimmedTeacher.length > 0) {
    for (const rule of PROMPT_VISUAL_KEYWORD_RULES) {
      if (rule.pattern.test(trimmedTeacher)) {
        for (const t of rule.types) {
          add(t);
        }
      }
    }
  }

  // Priority 3: Visual primitives declared in syllabus.json outcome.visuals
  const softCap = Math.max(10, selected.length);
  for (const outcome of input.outcomes) {
    for (const rawVisual of outcome.visuals) {
      if (selected.length >= softCap) break;
      add(mapSyllabusVisualName(rawVisual));
    }
  }

  // Priority 4: Any other visual types present on the active worksheet (single-question scope)
  for (const q of input.worksheet.questions) {
    if (selected.length >= softCap) break;
    add(q.visual?.type);
  }

  // Priority 5: Tiny set of strand/topic-appropriate fallback visuals up to compact cap
  const fallbackCap = Math.min(softCap, MAX_FALLBACK_VISUAL_SCHEMAS);
  for (const fallback of getStrandFallbackVisuals(input.outcomes)) {
    if (selected.length >= fallbackCap) break;
    add(fallback);
  }

  return selected;
}

function buildVisualSchemaGuide(
  selectedTypes: readonly QuestionVisual['type'][],
): string {
  const lines = selectedTypes.map(
    (type, idx) => `${idx + 1}. ${VISUAL_SCHEMA_DOCS[type]}`,
  );
  return [
    `ALLOWED "visual" SCHEMAS FOR THIS REQUEST (ONLY when visualMode === "replace"; otherwise OMIT "visual"):`,
    ...lines,
  ].join('\n');
}

function buildSystemInstruction(
  grade: number,
  isMultiTopic: boolean,
  selectedVisualTypes: readonly QuestionVisual['type'][],
): string {
  return [
    `You are an expert Maldives National Institute of Education (NIE) Key Stage 2 Primary Mathematics assessment designer for Grade ${grade}.`,
    'Your task is to remix classroom worksheet questions so teachers receive genuinely fresh, mathematically verified, classroom-ready questions strictly aligned to the provided official NIE syllabus outcome(s) and ALL listed indicators.',
    '',
    'CRITICAL MATHEMATICAL & PEDAGOGICAL RULES:',
    `1. STRICT GRADE ${grade} CEILING: Every question MUST match the exact NIE outcome and listed indicators. Never introduce concepts above Grade ${grade}.`,
    isMultiTopic
      ? '2. MULTI-TOPIC EXAM ALIGNMENT: Each question belongs to a specific NIE sectionCode. Keep EVERY question strictly aligned to its own sectionCode outcome and indicators.'
      : '2. INDICATOR COVERAGE: When remixing multiple questions for a topic, distribute question styles across ALL listed lettered indicators (a, b, c...).',
    '3. VERIFY MATH FIRST: For every question, derive "workingSteps" FIRST step-by-step and double-check every arithmetic calculation before emitting "answer". Verify: triangle angles sum to 180°, quadrilateral angles sum to 360° (and opposite/adjacent properties match the named shape!), fractions are simplified to lowest terms, MVR/Laari arithmetic is exact to 2 decimal places, and any diagram values match the prompt text 100%.',
    '4. CLEAN PRINT-READY TEXT: Write prompts, answers, and workingSteps in clean plain text using standard Unicode math symbols (×, ÷, −, °, cm², cm³, 1/2, 3/4). NEVER use Markdown formatting (**, *, #, backticks) and NEVER use raw LaTeX (\\frac, $...$).',
    '5. VISUAL CONTRACT & STRICT ANTI-MISMATCH GUARDRAIL: Each returned question MUST set "visualMode" to "none", "keep", or "replace".',
    '   - Use "keep" ONLY if the original question already has an "existingVisual" AND EVERY SINGLE number, angle, time, label, category, unit, and dimension shown on that existing diagram remains 100% IDENTICAL in your remixed prompt, workingSteps, and answer.',
    '   - STRICT ANTI-MISMATCH RULE: If you change ANY number, angle, time, label, or dimension shown on an existing diagram, you MUST NOT use "visualMode": "keep" — you MUST emit "visualMode": "replace" with a complete, matching updated "visual" JSON object (matching one of the schemas below), OR emit "visualMode": "none" for a pure text-only question.',
    '   - Inspect the serialized "existingVisual" JSON provided for each question before deciding whether to keep, replace, or remove its diagram.',
    '',
    buildVisualSchemaGuide(selectedVisualTypes),
    '',
    'REQUIRED JSON OUTPUT FORMAT (return ONLY valid JSON, no prose outside JSON):',
    '{',
    '  "questions": [',
    '    {',
    '      "number": 1,',
    '      "prompt": "Clean student-facing question text",',
    '      "workingSteps": ["Step 1: ...", "Step 2: ...", "Check: ..."],',
    '      "answer": "Concise final answer matching workingSteps",',
    '      "marks": 2,',
    '      "answerLines": 3,',
    '      "workspace": "lines",',
    '      "visualMode": "none" | "keep" | "replace",',
    '      "visual": { ...only when visualMode is "replace"... },',
    '      "dhivehiNumber": 843215 // optional integer 0..99999999 ONLY for Dhivehi number-reading questions',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

function hasDhivehiNumberContext(
  outcomes: readonly SyllabusOutcome[],
  questions: ReadonlyArray<{ dhivehiText?: string }>,
): boolean {
  if (
    outcomes.some((o) => {
      const code = o.code.toUpperCase();
      return code === 'NAN404' || code === 'NAN504';
    })
  ) {
    return true;
  }
  return questions.some(
    (q) => typeof q.dhivehiText === 'string' && q.dhivehiText.trim().length > 0,
  );
}

const DHIVEHI_NUMBER_GUIDANCE =
  'DHIVEHI NUMBER READING RULE: For questions where students must read a number written in Dhivehi, do NOT write the numeral inside `prompt` and do NOT try to spell Thaana yourself—write a clean prompt like "Read the number written in Dhivehi below. Write it in numerals and in English words." and set `dhivehiNumber` to the exact integer (e.g. `843215`). Our app will automatically render the exact Faruma Thaana text.';

function summarizeVisualForPrompt(visual: QuestionVisual | undefined): unknown {
  if (!visual) return 'none';
  return visual;
}

function formatOutcomesSection(
  outcomes: readonly SyllabusOutcome[],
  activeTier: GeneratedWorksheet['config']['tier'],
): string {
  return outcomes
    .map((o) => {
      const indicatorsText =
        o.indicators.length > 0
          ? o.indicators.map((ind) => `  - ${ind.code}: ${ind.text}`).join('\n')
          : '  - (No sub-indicators listed)';
      return [
        `Outcome ${o.code} (Grade ${o.grade} · ${o.strandName} · ${o.subStrand})`,
        `Title: ${o.shortTitle}`,
        `Official Outcome: ${o.outcomeText}`,
        `Active Tier (${activeTier}) Guidance: ${o.tierSummary[activeTier]}`,
        `Official Indicators (${o.indicators.length}):`,
        indicatorsText,
      ].join('\n');
    })
    .join('\n\n');
}

function formatPresetsSection(
  presetIds: readonly RemixPresetId[],
  customInstruction: string,
): string {
  const lines: string[] = [];
  const validPresets = presetIds
    .map(getPresetById)
    .filter((p): p is RemixPreset => p !== undefined);

  if (validPresets.length > 0) {
    lines.push('Selected Teacher Remix Presets:');
    for (const preset of validPresets) {
      lines.push(`- ${preset.label}: ${preset.promptDirective}`);
    }
  }

  const trimmedCustom = customInstruction.trim();
  if (trimmedCustom.length > 0) {
    lines.push(`Teacher Custom Instruction:\n${trimmedCustom}`);
  }

  if (lines.length === 0) {
    lines.push(
      'Goal: Create fresh, engaging question variations grounded in the exact NIE outcome and indicators above.',
    );
  }

  return lines.join('\n\n');
}

/**
 * Builds the syllabus-grounded hidden prompt + system instruction for an initial
 * whole-worksheet or single-question AI Remix.
 */
export function buildRemixPromptPayload(
  input: RemixPromptInput,
): BuiltRemixPromptPayload {
  const {
    worksheet,
    scope,
    presetIds,
    customInstruction,
    keepExistingVisuals,
    syllabusOutcomes = SYLLABUS_OUTCOMES,
  } = input;

  const targetQuestions = getTargetQuestions(worksheet, scope);
  const outcomes = resolveRelevantOutcomes(worksheet, scope, syllabusOutcomes);
  const grade = outcomes[0]?.grade ?? worksheet.outcome.grade;

  const selectedVisualTypes = selectRelevantVisualTypes({
    worksheet,
    targetQuestions,
    outcomes,
    teacherText: customInstruction,
  });

  const systemInstruction = buildSystemInstruction(
    grade,
    Boolean(worksheet.isMultiTopic),
    selectedVisualTypes,
  );

  const serializedTargets = targetQuestions.map(({ question }) => ({
    number: question.number,
    ...(question.sectionCode ? { sectionCode: question.sectionCode } : {}),
    ...(question.sectionTitle ? { sectionTitle: question.sectionTitle } : {}),
    prompt: question.prompt,
    ...(question.dhivehiText ? { dhivehiText: question.dhivehiText } : {}),
    answer: question.answer,
    workingSteps: question.workingSteps ?? [],
    marks: question.marks ?? 1,
    workspace: question.workspace ?? 'lines',
    answerLines: question.answerLines ?? 2,
    existingVisual: summarizeVisualForPrompt(question.visual),
  }));

  const dhivehiGuidance = hasDhivehiNumberContext(
    outcomes,
    targetQuestions.map(({ question }) => question),
  )
    ? DHIVEHI_NUMBER_GUIDANCE
    : '';

  const siblingContext =
    scope.kind === 'single' && worksheet.questions.length > 1
      ? [
          '',
          'OTHER QUESTIONS ALREADY ON THIS WORKSHEET (do NOT duplicate these):',
          ...worksheet.questions
            .filter((_, idx) => idx !== scope.questionIndex)
            .map((q) => `- Q${q.number}: ${q.prompt}`),
        ].join('\n')
      : '';

  const visualGuidance = keepExistingVisuals
    ? 'VISUAL PREFERENCE: Keep existing diagrams where possible (visualMode: "keep") ONLY when every number, angle, time, label, and dimension on "existingVisual" stays identical; if you change ANY value shown on the diagram, you MUST use visualMode: "replace" with a matching updated "visual" object (or "none" for pure text).'
    : 'VISUAL PREFERENCE: You are free to switch question formats away from existing diagrams (visualMode: "none") or create a fresh matching diagram (visualMode: "replace") when it strengthens the new question style. Never use visualMode: "keep" if any number, label, time, or dimension changed.';

  const scopeLine =
    scope.kind === 'single'
      ? `SCOPE: Remix ONLY the single target question below (return a "questions" array of length 1 with "number": ${targetQuestions[0]?.question.number ?? 1}).`
      : `SCOPE: Remix ALL ${targetQuestions.length} questions below (return a "questions" array of exact length ${targetQuestions.length} preserving each question's "number"${worksheet.isMultiTopic ? ' and sectionCode alignment' : ''}).`;

  const prompt = [
    `WORKSHEET CONTEXT: Grade ${grade} · Tier: ${worksheet.config.tier} · Mode: ${worksheet.isMultiTopic ? 'Multi-Topic Exam Paper' : 'Single Topic Worksheet'}`,
    scopeLine,
    '',
    'OFFICIAL NIE SYLLABUS OUTCOME(S) & INDICATORS:',
    formatOutcomesSection(outcomes, worksheet.config.tier),
    '',
    formatPresetsSection(presetIds, customInstruction),
    '',
    visualGuidance,
    dhivehiGuidance,
    '',
    'CURRENT QUESTION(S) TO REMIX:',
    JSON.stringify(serializedTargets, null, 2),
    siblingContext,
    '',
    'Return ONLY valid JSON with the top-level "questions" array.',
  ]
    .filter((section) => section !== '')
    .join('\n');

  return {
    systemInstruction,
    prompt,
    temperature: 0.75,
    outcomes,
    targetQuestions,
    selectedVisualTypes,
  };
}

/**
 * Builds the syllabus-grounded prompt for iterative Stage B follow-up refinements,
 * passing the current AI proposal alongside the teacher's follow-up tweak instruction
 * while preserving all NIE syllabus guardrails.
 */
export function buildRefinePromptPayload(
  input: RefinePromptInput,
): BuiltRemixPromptPayload {
  const {
    worksheet,
    scope,
    presetIds,
    originalCustomInstruction,
    keepExistingVisuals,
    currentProposal,
    followUpInstruction,
    priorRefinements = [],
    syllabusOutcomes = SYLLABUS_OUTCOMES,
  } = input;

  const targetQuestions = currentProposal.map((p) => ({
    displayIndex: p.displayIndex,
    question: p.original,
  }));
  const outcomes = resolveRelevantOutcomes(worksheet, scope, syllabusOutcomes);
  const grade = outcomes[0]?.grade ?? worksheet.outcome.grade;

  const combinedTeacherText = [
    originalCustomInstruction,
    ...priorRefinements,
    followUpInstruction,
  ]
    .filter((s) => s.trim().length > 0)
    .join('\n');

  const selectedVisualTypes = selectRelevantVisualTypes({
    worksheet,
    targetQuestions,
    outcomes,
    teacherText: combinedTeacherText,
    extraVisuals: currentProposal.map((p) => p.proposed.visual),
  });

  const systemInstruction = buildSystemInstruction(
    grade,
    Boolean(worksheet.isMultiTopic),
    selectedVisualTypes,
  );

  const serializedProposal = currentProposal.map((p) => ({
    number: p.original.number,
    ...(p.original.sectionCode ? { sectionCode: p.original.sectionCode } : {}),
    ...(p.original.sectionTitle
      ? { sectionTitle: p.original.sectionTitle }
      : {}),
    prompt: p.proposed.prompt,
    ...(p.proposed.dhivehiText ? { dhivehiText: p.proposed.dhivehiText } : {}),
    workingSteps: p.proposed.workingSteps ?? [],
    answer: p.proposed.answer,
    marks: p.proposed.marks ?? 1,
    workspace: p.proposed.workspace ?? 'lines',
    answerLines: p.proposed.answerLines ?? 2,
    visualMode: p.visualMode,
    proposedVisual: summarizeVisualForPrompt(p.proposed.visual),
    existingVisual: summarizeVisualForPrompt(p.original.visual),
    originalVisualAvailable: Boolean(p.original.visual),
  }));

  const dhivehiGuidance = hasDhivehiNumberContext(outcomes, [
    ...currentProposal.map((p) => p.original),
    ...currentProposal.map((p) => p.proposed),
  ])
    ? DHIVEHI_NUMBER_GUIDANCE
    : '';

  const priorHistoryBlock =
    priorRefinements.length > 0
      ? [
          'EARLIER REFINEMENT REQUESTS ALREADY APPLIED:',
          ...priorRefinements.map((item, idx) => `${idx + 1}. ${item}`),
        ].join('\n')
      : '';

  const prompt = [
    `ITERATIVE REFINEMENT MODE: Grade ${grade} · Tier: ${worksheet.config.tier} · Mode: ${worksheet.isMultiTopic ? 'Multi-Topic Exam Paper' : 'Single Topic Worksheet'}`,
    `Return a "questions" array of EXACT length ${currentProposal.length} preserving every question's "number"${worksheet.isMultiTopic ? ' and sectionCode alignment' : ''}.`,
    'Keep questions that the teacher did NOT ask to change intact (you may return them unchanged), and carefully apply the teacher’s follow-up tweak below while re-verifying workingSteps and answer for every changed item.',
    '',
    'OFFICIAL NIE SYLLABUS GUARDRAILS (MUST STILL BE OBEYED):',
    formatOutcomesSection(outcomes, worksheet.config.tier),
    '',
    'ORIGINAL REMIX DIRECTION:',
    formatPresetsSection(presetIds, originalCustomInstruction),
    keepExistingVisuals
      ? 'Original visual preference: keep existing diagrams where possible.'
      : 'Original visual preference: fresh visuals or text-only allowed.',
    dhivehiGuidance,
    priorHistoryBlock,
    '',
    'CURRENT AI PROPOSAL DRAFT:',
    JSON.stringify(serializedProposal, null, 2),
    '',
    'NEW TEACHER FOLLOW-UP TWEAK INSTRUCTION:',
    followUpInstruction.trim(),
    '',
    'Remember: Set visualMode: "keep" ONLY if keeping "existingVisual" with zero changes to any number, angle, time, label, or dimension on it. If ANY diagram value changed (or if keeping/updating a newly generated "proposedVisual"), you MUST set visualMode: "replace" and include the complete valid matching "visual" object (or visualMode: "none" for pure text). Return ONLY valid JSON.',
  ]
    .filter((section) => section !== '')
    .join('\n');

  return {
    systemInstruction,
    prompt,
    temperature: 0.65,
    outcomes,
    targetQuestions,
    selectedVisualTypes,
  };
}

// ---------------------------------------------------------------------------
// STRICT EXHAUSTIVE RUNTIME SANITIZER (100% OF ALL 29 QUESTIONVISUAL TYPES)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asCleanString(
  value: unknown,
  maxLen = 300,
): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim().replace(/\s+/g, ' ');
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, maxLen);
}

function asPromptString(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, 2000);
}

function asFiniteNumber(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return value;
}

function asBoundedInt(
  value: unknown,
  min: number,
  max: number,
): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  if (!Number.isInteger(value)) return undefined;
  if (value < min || value > max) return undefined;
  return value;
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined;
}

/**
 * Validates a geometric dimension label string (e.g. "20 cm", "Base Area = ? cm²",
 * "12.5 m") while strictly rejecting negative numbers, zero dimensions, NaN, or Infinity.
 */
function asPositiveDimensionLabel(
  value: unknown,
  maxLen = 36,
): string | undefined {
  const cleaned = asCleanString(value, maxLen);
  if (!cleaned) return undefined;
  if (/\b(?:nan|infinity)\b/i.test(cleaned)) return undefined;
  if (/(?:^|[\s=(:×*/+])[-−]\s*\d/.test(cleaned)) return undefined;
  const numericMatches = cleaned.match(/\d[\d,]*(?:\.\d+)?/g);
  if (numericMatches) {
    for (const token of numericMatches) {
      const parsed = Number(token.replace(/,/g, ''));
      if (!Number.isFinite(parsed) || parsed <= 0) return undefined;
    }
  }
  return cleaned;
}

function parseOptionalStringRecord(
  raw: unknown,
  maxEntries: number,
  maxKeyLen = 20,
  maxValLen = 24,
): { ok: true; value?: Record<string, string> } | { ok: false } {
  if (raw === undefined) return { ok: true };
  if (!isRecord(raw)) return { ok: false };
  const entries = Object.entries(raw);
  if (entries.length === 0 || entries.length > maxEntries) {
    return { ok: false };
  }
  const cleaned: Record<string, string> = {};
  for (const [k, v] of entries) {
    const cleanKey = asCleanString(k, maxKeyLen);
    const cleanVal = asCleanString(v, maxValLen);
    if (!cleanKey || !cleanVal) return { ok: false };
    cleaned[cleanKey] = cleanVal;
  }
  return { ok: true, value: cleaned };
}

type VisualSanitizerMap = {
  [K in QuestionVisual['type']]: (
    raw: Record<string, unknown>,
    alt: string,
  ) => Extract<QuestionVisual, { type: K }> | undefined;
};

const VISUAL_SANITIZERS: VisualSanitizerMap = {
  'place-value-chart': (raw, alt) => {
    if (
      !Array.isArray(raw.digits) ||
      raw.digits.length === 0 ||
      raw.digits.length > 8
    ) {
      return undefined;
    }
    const digits: number[] = [];
    for (const d of raw.digits) {
      const val = asBoundedInt(d, 0, 9);
      if (val === undefined) return undefined;
      digits.push(val);
    }
    let highlightIndex: number | undefined;
    if (raw.highlightIndex !== undefined) {
      highlightIndex = asBoundedInt(raw.highlightIndex, 0, digits.length - 1);
      if (highlightIndex === undefined) return undefined;
    }
    const showLabels = asBoolean(raw.showLabels);
    return {
      type: 'place-value-chart',
      digits,
      ...(highlightIndex !== undefined ? { highlightIndex } : {}),
      ...(showLabels !== undefined ? { showLabels } : {}),
      alt,
    };
  },

  'area-model': (raw, alt) => {
    if (
      !Array.isArray(raw.topParts) ||
      !Array.isArray(raw.leftParts) ||
      raw.topParts.length === 0 ||
      raw.topParts.length > 4 ||
      raw.leftParts.length === 0 ||
      raw.leftParts.length > 4
    ) {
      return undefined;
    }
    const topParts: number[] = [];
    for (const n of raw.topParts) {
      const val = asFiniteNumber(n);
      if (val === undefined || val <= 0) return undefined;
      topParts.push(val);
    }
    const leftParts: number[] = [];
    for (const n of raw.leftParts) {
      const val = asFiniteNumber(n);
      if (val === undefined || val <= 0) return undefined;
      leftParts.push(val);
    }
    const showPartialProducts = asBoolean(raw.showPartialProducts);
    return {
      type: 'area-model',
      topParts,
      leftParts,
      ...(showPartialProducts !== undefined ? { showPartialProducts } : {}),
      alt,
    };
  },

  'decimal-grid-100': (raw, alt) => {
    const gridType = raw.gridType;
    if (gridType !== 'tenths' && gridType !== 'hundredths') return undefined;
    const maxCells = gridType === 'tenths' ? 10 : 100;
    const shadedCount = asBoundedInt(raw.shadedCount, 0, maxCells);
    if (shadedCount === undefined) return undefined;
    return {
      type: 'decimal-grid-100',
      shadedCount,
      gridType,
      alt,
    };
  },

  'part-whole-bond': (raw, alt) => {
    const whole = asCleanString(raw.whole, 32);
    const leftPart = asCleanString(raw.leftPart, 32);
    const rightPart = asCleanString(raw.rightPart, 32);
    const missingSlot = raw.missingSlot;
    if (
      !whole ||
      !leftPart ||
      !rightPart ||
      typeof missingSlot !== 'string' ||
      !ALLOWED_BOND_SLOTS.has(missingSlot)
    ) {
      return undefined;
    }
    return {
      type: 'part-whole-bond',
      whole,
      leftPart,
      rightPart,
      missingSlot: missingSlot as 'whole' | 'left' | 'right' | 'none',
      alt,
    };
  },

  'venn-diagram': (raw, alt) => {
    const leftLabel = asCleanString(raw.leftLabel, 32);
    const rightLabel = asCleanString(raw.rightLabel, 32);
    if (!leftLabel || !rightLabel) return undefined;

    const parseEntries = (arr: unknown): (string | number)[] | undefined => {
      if (!Array.isArray(arr) || arr.length > 12) return undefined;
      const out: (string | number)[] = [];
      for (const item of arr) {
        if (typeof item === 'number') {
          if (!Number.isFinite(item)) return undefined;
          out.push(item);
        } else {
          const s = asCleanString(item, 20);
          if (!s) return undefined;
          out.push(s);
        }
      }
      return out;
    };

    const leftOnly = parseEntries(raw.leftOnly);
    const intersection = parseEntries(raw.intersection);
    const rightOnly = parseEntries(raw.rightOnly);
    if (!leftOnly || !intersection || !rightOnly) return undefined;

    const hideEntries = asBoolean(raw.hideEntries);
    return {
      type: 'venn-diagram',
      leftLabel,
      rightLabel,
      leftOnly,
      intersection,
      rightOnly,
      ...(hideEntries !== undefined ? { hideEntries } : {}),
      alt,
    };
  },

  'integer-counters': (raw, alt) => {
    if (
      !Array.isArray(raw.groups) ||
      raw.groups.length === 0 ||
      raw.groups.length > 4
    ) {
      return undefined;
    }
    const groups: Array<{ positive: number; negative: number; label?: string }> =
      [];
    for (const item of raw.groups) {
      if (!isRecord(item)) return undefined;
      const positive = asBoundedInt(item.positive, 0, 20);
      const negative = asBoundedInt(item.negative, 0, 20);
      if (positive === undefined || negative === undefined) return undefined;
      let label: string | undefined;
      if (item.label !== undefined) {
        label = asCleanString(item.label, 24);
        if (!label) return undefined;
      }
      groups.push({
        positive,
        negative,
        ...(label ? { label } : {}),
      });
    }
    const showZeroPairs = asBoolean(raw.showZeroPairs);
    return {
      type: 'integer-counters',
      groups,
      ...(showZeroPairs !== undefined ? { showZeroPairs } : {}),
      alt,
    };
  },

  'protractor-angle': (raw, alt) => {
    const degrees = asFiniteNumber(raw.degrees);
    const startAngleDeg = asFiniteNumber(raw.startAngleDeg);
    if (
      degrees === undefined ||
      degrees < 1 ||
      degrees > 359 ||
      startAngleDeg === undefined ||
      startAngleDeg < -360 ||
      startAngleDeg > 360
    ) {
      return undefined;
    }
    const showProtractor = asBoolean(raw.showProtractor);
    let label: string | undefined;
    if (raw.label !== undefined) {
      label = asCleanString(raw.label, 20);
      if (!label) return undefined;
    }
    let vertexLabels: [string, string, string] | undefined;
    if (raw.vertexLabels !== undefined) {
      if (!Array.isArray(raw.vertexLabels) || raw.vertexLabels.length !== 3) {
        return undefined;
      }
      const v0 = asCleanString(raw.vertexLabels[0], 6);
      const v1 = asCleanString(raw.vertexLabels[1], 6);
      const v2 = asCleanString(raw.vertexLabels[2], 6);
      if (!v0 || !v1 || !v2) return undefined;
      vertexLabels = [v0, v1, v2];
    }
    return {
      type: 'protractor-angle',
      degrees,
      startAngleDeg,
      ...(showProtractor !== undefined ? { showProtractor } : {}),
      ...(label ? { label } : {}),
      ...(vertexLabels ? { vertexLabels } : {}),
      alt,
    };
  },

  'number-line': (raw, alt) => {
    const min = asFiniteNumber(raw.min);
    const max = asFiniteNumber(raw.max);
    const step = asFiniteNumber(raw.step);
    if (
      min === undefined ||
      max === undefined ||
      step === undefined ||
      max <= min ||
      step <= 0
    ) {
      return undefined;
    }
    const tickCount = Math.floor((max - min) / step + 1e-9) + 1;
    if (tickCount < 2 || tickCount > 100) return undefined;

    let markers:
      | Array<{ value: number; label?: string; hidden?: boolean }>
      | undefined;
    if (raw.markers !== undefined) {
      if (!Array.isArray(raw.markers) || raw.markers.length > 8) {
        return undefined;
      }
      const parsed: Array<{
        value: number;
        label?: string;
        hidden?: boolean;
      }> = [];
      for (const m of raw.markers) {
        if (!isRecord(m)) return undefined;
        const value = asFiniteNumber(m.value);
        if (value === undefined || value < min || value > max) {
          return undefined;
        }
        const label = asCleanString(m.label, 20);
        const hidden = asBoolean(m.hidden);
        parsed.push({
          value,
          ...(label ? { label } : {}),
          ...(hidden !== undefined ? { hidden } : {}),
        });
      }
      if (parsed.length > 0) markers = parsed;
    }

    let jumps:
      | Array<{ from: number; to: number; label?: string }>
      | undefined;
    if (raw.jumps !== undefined) {
      if (!Array.isArray(raw.jumps) || raw.jumps.length > 8) {
        return undefined;
      }
      const parsed: Array<{ from: number; to: number; label?: string }> = [];
      for (const j of raw.jumps) {
        if (!isRecord(j)) return undefined;
        const from = asFiniteNumber(j.from);
        const to = asFiniteNumber(j.to);
        if (
          from === undefined ||
          to === undefined ||
          from < min ||
          from > max ||
          to < min ||
          to > max
        ) {
          return undefined;
        }
        const label = asCleanString(j.label, 20);
        parsed.push({ from, to, ...(label ? { label } : {}) });
      }
      if (parsed.length > 0) jumps = parsed;
    }

    let tickLabels: Record<string, string> | undefined;
    if (raw.tickLabels !== undefined) {
      if (!isRecord(raw.tickLabels)) return undefined;
      const entries = Object.entries(raw.tickLabels);
      if (entries.length > 30) return undefined;
      const cleaned: Record<string, string> = {};
      for (const [k, v] of entries) {
        if (typeof v !== 'string') return undefined;
        cleaned[k.trim().slice(0, 20)] = v.trim().replace(/\s+/g, ' ').slice(0, 20);
      }
      if (Object.keys(cleaned).length > 0) tickLabels = cleaned;
    }

    return {
      type: 'number-line',
      min,
      max,
      step,
      ...(markers ? { markers } : {}),
      ...(jumps ? { jumps } : {}),
      ...(tickLabels ? { tickLabels } : {}),
      alt,
    };
  },

  'dot-array': (raw, alt) => {
    const shape = raw.shape;
    if (shape !== 'square' && shape !== 'triangular') return undefined;
    if (
      !Array.isArray(raw.terms) ||
      raw.terms.length === 0 ||
      raw.terms.length > 6
    ) {
      return undefined;
    }
    const terms: number[] = [];
    for (const t of raw.terms) {
      const val = asBoundedInt(t, 1, 10);
      if (val === undefined) return undefined;
      terms.push(val);
    }
    let style: 'grid' | 'dots' | undefined;
    if (raw.style !== undefined) {
      if (raw.style !== 'grid' && raw.style !== 'dots') return undefined;
      style = raw.style;
    }
    const hideLastLabel = asBoolean(raw.hideLastLabel);
    return {
      type: 'dot-array',
      shape,
      terms,
      ...(style ? { style } : {}),
      ...(hideLastLabel !== undefined ? { hideLastLabel } : {}),
      alt,
    };
  },

  'fraction-bar': (raw, alt) => {
    if (
      !Array.isArray(raw.bars) ||
      raw.bars.length === 0 ||
      raw.bars.length > 6
    ) {
      return undefined;
    }
    const bars: Extract<QuestionVisual, { type: 'fraction-bar' }>['bars'] = [];
    for (const item of raw.bars) {
      if (!isRecord(item)) return undefined;
      const denominator = asBoundedInt(item.denominator, 1, 20);
      if (denominator === undefined) return undefined;
      const shaded = asBoundedInt(item.shaded, 0, denominator * 4);
      if (shaded === undefined) return undefined;
      let secondShaded: number | undefined;
      if (item.secondShaded !== undefined) {
        secondShaded = asBoundedInt(item.secondShaded, 0, denominator * 4);
        if (secondShaded === undefined) return undefined;
      }
      const label = asCleanString(item.label, 24);
      const hideLabel = asBoolean(item.hideLabel);
      bars.push({
        denominator,
        shaded,
        ...(secondShaded !== undefined ? { secondShaded } : {}),
        ...(label ? { label } : {}),
        ...(hideLabel !== undefined ? { hideLabel } : {}),
      });
    }
    const totalBracketLabel = asCleanString(raw.totalBracketLabel, 36);
    return {
      type: 'fraction-bar',
      bars,
      ...(totalBracketLabel ? { totalBracketLabel } : {}),
      alt,
    };
  },

  'decimal-place-value': (raw, alt) => {
    const variant = raw.variant;
    if (variant !== 'comparison-table' && variant !== 'counters') {
      return undefined;
    }
    if (
      !Array.isArray(raw.columns) ||
      raw.columns.length < 2 ||
      raw.columns.length > 8
    ) {
      return undefined;
    }
    const columns: string[] = [];
    for (const col of raw.columns) {
      const cleaned = asCleanString(col, 16);
      if (!cleaned) return undefined;
      columns.push(cleaned);
    }

    const decimalPointAfterIndex = asBoundedInt(
      raw.decimalPointAfterIndex,
      0,
      columns.length - 2,
    );
    if (decimalPointAfterIndex === undefined) return undefined;

    if (
      !Array.isArray(raw.rows) ||
      raw.rows.length === 0 ||
      raw.rows.length > 8
    ) {
      return undefined;
    }
    const rows: Array<{ values: (string | number)[]; label?: string }> = [];
    for (const row of raw.rows) {
      if (!isRecord(row) || !Array.isArray(row.values)) return undefined;
      if (row.values.length !== columns.length) return undefined;

      const values: (string | number)[] = [];
      for (const cell of row.values) {
        if (variant === 'counters') {
          if (typeof cell === 'number') {
            const count = asBoundedInt(cell, 0, 9);
            if (count === undefined) return undefined;
            values.push(count);
          } else if (typeof cell === 'string') {
            const trimmed = cell.trim();
            if (trimmed === '') {
              values.push('');
            } else if (/^[0-9]$/.test(trimmed)) {
              values.push(trimmed);
            } else {
              return undefined;
            }
          } else {
            return undefined;
          }
        } else if (typeof cell === 'number') {
          if (!Number.isFinite(cell)) return undefined;
          values.push(cell);
        } else if (typeof cell === 'string') {
          values.push(cell.trim().replace(/\s+/g, ' ').slice(0, 16));
        } else {
          return undefined;
        }
      }

      let label: string | undefined;
      if (row.label !== undefined) {
        label = asCleanString(row.label, 24);
        if (!label) return undefined;
      }
      rows.push({
        values,
        ...(label ? { label } : {}),
      });
    }

    return {
      type: 'decimal-place-value',
      variant,
      columns,
      rows,
      decimalPointAfterIndex,
      alt,
    };
  },

  'composite-grid': (raw, alt) => {
    const variant = raw.variant;
    if (variant !== 'unit-grid' && variant !== 'dimensioned') return undefined;

    let gridCols: number | undefined;
    if (raw.gridCols !== undefined) {
      gridCols = asBoundedInt(raw.gridCols, 1, 14);
      if (gridCols === undefined) return undefined;
    }
    let gridRows: number | undefined;
    if (raw.gridRows !== undefined) {
      gridRows = asBoundedInt(raw.gridRows, 1, 12);
      if (gridRows === undefined) return undefined;
    }

    const effCols = gridCols ?? 6;
    const effRows = gridRows ?? 4;
    const maxCells = effCols * effRows;

    let shadedCells: Array<[number, number]> | undefined;
    if (raw.shadedCells !== undefined) {
      if (
        !Array.isArray(raw.shadedCells) ||
        raw.shadedCells.length > maxCells
      ) {
        return undefined;
      }
      const parsed: Array<[number, number]> = [];
      for (const entry of raw.shadedCells) {
        if (!Array.isArray(entry) || entry.length !== 2) return undefined;
        const c = asBoundedInt(entry[0], 0, effCols - 1);
        const r = asBoundedInt(entry[1], 0, effRows - 1);
        if (c === undefined || r === undefined) return undefined;
        parsed.push([c, r]);
      }
      shadedCells = parsed;
    }

    let halfCells: Array<[number, number, 'tl' | 'tr' | 'bl' | 'br']> | undefined;
    if (raw.halfCells !== undefined) {
      if (!Array.isArray(raw.halfCells) || raw.halfCells.length > maxCells) {
        return undefined;
      }
      const parsed: Array<[number, number, 'tl' | 'tr' | 'bl' | 'br']> = [];
      for (const entry of raw.halfCells) {
        if (!Array.isArray(entry) || entry.length !== 3) return undefined;
        const c = asBoundedInt(entry[0], 0, effCols - 1);
        const r = asBoundedInt(entry[1], 0, effRows - 1);
        const corner = entry[2];
        if (
          c === undefined ||
          r === undefined ||
          typeof corner !== 'string' ||
          !ALLOWED_HALF_CELL_CORNERS.has(corner as never)
        ) {
          return undefined;
        }
        parsed.push([c, r, corner as 'tl' | 'tr' | 'bl' | 'br']);
      }
      halfCells = parsed;
    }

    let shape: 'rectangle' | 'l-shape' | 'polygon' | undefined;
    if (raw.shape !== undefined) {
      if (
        typeof raw.shape !== 'string' ||
        !ALLOWED_COMPOSITE_SHAPES.has(raw.shape as never)
      ) {
        return undefined;
      }
      shape = raw.shape as 'rectangle' | 'l-shape' | 'polygon';
    }

    const dimsParsed = parseOptionalStringRecord(raw.dimensions, 10, 20, 24);
    if (!dimsParsed.ok) return undefined;
    if (variant === 'dimensioned' && !dimsParsed.value) return undefined;

    const splitLine = asBoolean(raw.splitLine);
    let unitLabel: string | undefined;
    if (raw.unitLabel !== undefined) {
      unitLabel = asCleanString(raw.unitLabel, 32);
      if (!unitLabel) return undefined;
    }

    return {
      type: 'composite-grid',
      variant,
      ...(gridCols !== undefined ? { gridCols } : {}),
      ...(gridRows !== undefined ? { gridRows } : {}),
      ...(shadedCells !== undefined ? { shadedCells } : {}),
      ...(halfCells !== undefined ? { halfCells } : {}),
      ...(shape ? { shape } : {}),
      ...(dimsParsed.value ? { dimensions: dimsParsed.value } : {}),
      ...(splitLine !== undefined ? { splitLine } : {}),
      ...(unitLabel ? { unitLabel } : {}),
      alt,
    };
  },

  timeline: (raw, alt) => {
    if (
      !Array.isArray(raw.points) ||
      raw.points.length < 2 ||
      raw.points.length > 8
    ) {
      return undefined;
    }
    const points: Array<{ label: string; hiddenInQuestion?: boolean }> = [];
    for (const pt of raw.points) {
      if (!isRecord(pt)) return undefined;
      const label = asCleanString(pt.label, 24);
      if (!label) return undefined;
      const hiddenInQuestion = asBoolean(pt.hiddenInQuestion);
      points.push({
        label,
        ...(hiddenInQuestion !== undefined ? { hiddenInQuestion } : {}),
      });
    }

    if (!Array.isArray(raw.jumps) || raw.jumps.length > 8) {
      return undefined;
    }
    const jumps: Array<{
      fromIndex: number;
      toIndex: number;
      label: string;
      hiddenInQuestion?: boolean;
    }> = [];
    for (const j of raw.jumps) {
      if (!isRecord(j)) return undefined;
      const fromIndex = asBoundedInt(j.fromIndex, 0, points.length - 1);
      const toIndex = asBoundedInt(j.toIndex, 0, points.length - 1);
      const label = asCleanString(j.label, 24);
      if (
        fromIndex === undefined ||
        toIndex === undefined ||
        fromIndex === toIndex ||
        !label
      ) {
        return undefined;
      }
      const hiddenInQuestion = asBoolean(j.hiddenInQuestion);
      jumps.push({
        fromIndex,
        toIndex,
        label,
        ...(hiddenInQuestion !== undefined ? { hiddenInQuestion } : {}),
      });
    }

    return {
      type: 'timeline',
      points,
      jumps,
      alt,
    };
  },

  'shape-geometry': (raw, alt) => {
    const shape = raw.shape;
    if (typeof shape !== 'string' || !ALLOWED_SHAPES.has(shape as never)) {
      return undefined;
    }
    const typedShape = shape as Extract<
      QuestionVisual,
      { type: 'shape-geometry' }
    >['shape'];
    const maxVertices = TRIANGLE_SHAPES.has(typedShape) ? 3 : 4;

    let angleLabels:
      | Array<{ label: string; hiddenInQuestion?: boolean }>
      | undefined;
    if (raw.angleLabels !== undefined) {
      if (
        !Array.isArray(raw.angleLabels) ||
        raw.angleLabels.length > maxVertices
      ) {
        return undefined;
      }
      const parsed: Array<{ label: string; hiddenInQuestion?: boolean }> = [];
      for (const item of raw.angleLabels) {
        if (!isRecord(item)) return undefined;
        const label = asCleanString(item.label, 24);
        if (!label) return undefined;
        const hiddenInQuestion = asBoolean(item.hiddenInQuestion);
        parsed.push(
          hiddenInQuestion !== undefined
            ? { label, hiddenInQuestion }
            : { label },
        );
      }
      if (parsed.length > 0) angleLabels = parsed;
    }

    let sideLabels: string[] | undefined;
    if (raw.sideLabels !== undefined) {
      if (
        !Array.isArray(raw.sideLabels) ||
        raw.sideLabels.length > maxVertices
      ) {
        return undefined;
      }
      const parsed: string[] = [];
      for (const item of raw.sideLabels) {
        if (typeof item !== 'string') return undefined;
        parsed.push(item.trim().slice(0, 24));
      }
      if (parsed.some((s) => s.length > 0)) sideLabels = parsed;
    }

    let rotationalOrderInAnswer: number | undefined;
    if (raw.rotationalOrderInAnswer !== undefined) {
      rotationalOrderInAnswer = asBoundedInt(
        raw.rotationalOrderInAnswer,
        1,
        8,
      );
      if (rotationalOrderInAnswer === undefined) return undefined;
    }

    return {
      type: 'shape-geometry',
      shape: typedShape,
      ...(asBoolean(raw.showRightAngles) !== undefined
        ? { showRightAngles: raw.showRightAngles as boolean }
        : {}),
      ...(asBoolean(raw.showEqualTicks) !== undefined
        ? { showEqualTicks: raw.showEqualTicks as boolean }
        : {}),
      ...(asBoolean(raw.showParallelArrows) !== undefined
        ? { showParallelArrows: raw.showParallelArrows as boolean }
        : {}),
      ...(asBoolean(raw.showSymmetryLinesInAnswer) !== undefined
        ? {
            showSymmetryLinesInAnswer:
              raw.showSymmetryLinesInAnswer as boolean,
          }
        : {}),
      ...(rotationalOrderInAnswer !== undefined
        ? { rotationalOrderInAnswer }
        : {}),
      ...(angleLabels ? { angleLabels } : {}),
      ...(sideLabels ? { sideLabels } : {}),
      alt,
    };
  },

  'compass-grid': (raw, alt) => {
    const cols = asBoundedInt(raw.cols, 2, 10);
    const rows = asBoundedInt(raw.rows, 2, 10);
    if (cols === undefined || rows === undefined) return undefined;

    if (
      !Array.isArray(raw.landmarks) ||
      raw.landmarks.length === 0 ||
      raw.landmarks.length > 10
    ) {
      return undefined;
    }
    const landmarks: Array<{
      col: number;
      row: number;
      name: string;
      marker?: 'dot' | 'star';
    }> = [];
    for (const lm of raw.landmarks) {
      if (!isRecord(lm)) return undefined;
      const col = asBoundedInt(lm.col, 1, cols);
      const row = asBoundedInt(lm.row, 1, rows);
      const name = asCleanString(lm.name, 24);
      if (col === undefined || row === undefined || !name) return undefined;
      let marker: 'dot' | 'star' | undefined;
      if (lm.marker !== undefined) {
        if (lm.marker !== 'dot' && lm.marker !== 'star') return undefined;
        marker = lm.marker;
      }
      landmarks.push({
        col,
        row,
        name,
        ...(marker ? { marker } : {}),
      });
    }

    let highlightRoute: Array<[number, number]> | undefined;
    if (raw.highlightRoute !== undefined) {
      if (
        !Array.isArray(raw.highlightRoute) ||
        raw.highlightRoute.length > 20
      ) {
        return undefined;
      }
      const parsed: Array<[number, number]> = [];
      for (const step of raw.highlightRoute) {
        if (!Array.isArray(step) || step.length !== 2) return undefined;
        const c = asBoundedInt(step[0], 1, cols);
        const r = asBoundedInt(step[1], 1, rows);
        if (c === undefined || r === undefined) return undefined;
        parsed.push([c, r]);
      }
      highlightRoute = parsed;
    }

    const showQiblaArrowInAnswer = asBoolean(raw.showQiblaArrowInAnswer);
    return {
      type: 'compass-grid',
      cols,
      rows,
      landmarks,
      ...(highlightRoute !== undefined ? { highlightRoute } : {}),
      ...(showQiblaArrowInAnswer !== undefined
        ? { showQiblaArrowInAnswer }
        : {}),
      alt,
    };
  },

  'isometric-cubes': (raw, alt) => {
    const length = asBoundedInt(raw.length, 1, 6);
    const width = asBoundedInt(raw.width, 1, 6);
    const height = asBoundedInt(raw.height, 1, 6);
    if (length === undefined || width === undefined || height === undefined) {
      return undefined;
    }
    const showDimensions = asBoolean(raw.showDimensions);
    let unitLabel: string | undefined;
    if (raw.unitLabel !== undefined) {
      unitLabel = asCleanString(raw.unitLabel, 16);
      if (!unitLabel) return undefined;
    }
    return {
      type: 'isometric-cubes',
      length,
      width,
      height,
      ...(showDimensions !== undefined ? { showDimensions } : {}),
      ...(unitLabel ? { unitLabel } : {}),
      alt,
    };
  },

  'cartesian-q1': (raw, alt) => {
    const maxX = asBoundedInt(raw.maxX, 2, 12);
    const maxY = asBoundedInt(raw.maxY, 2, 12);
    if (maxX === undefined || maxY === undefined) return undefined;
    if (!Array.isArray(raw.points) || raw.points.length > 12) return undefined;

    const points: Array<{
      x: number;
      y: number;
      label: string;
      plotInAnswerOnly?: boolean;
    }> = [];
    for (const pt of raw.points) {
      if (!isRecord(pt)) return undefined;
      const x = asFiniteNumber(pt.x);
      const y = asFiniteNumber(pt.y);
      if (
        x === undefined ||
        y === undefined ||
        x < 0 ||
        x > maxX ||
        y < 0 ||
        y > maxY ||
        typeof pt.label !== 'string'
      ) {
        return undefined;
      }
      const label = pt.label.trim().replace(/\s+/g, ' ').slice(0, 20);
      const plotInAnswerOnly = asBoolean(pt.plotInAnswerOnly);
      points.push({
        x,
        y,
        label,
        ...(plotInAnswerOnly !== undefined ? { plotInAnswerOnly } : {}),
      });
    }

    const connectPoints = asBoolean(raw.connectPoints);
    return {
      type: 'cartesian-q1',
      maxX,
      maxY,
      points,
      ...(connectPoints !== undefined ? { connectPoints } : {}),
      alt,
    };
  },

  'bar-chart': (raw, alt) => {
    const title = asCleanString(raw.title, 72);
    const yLabel = asCleanString(raw.yLabel, 36);
    const yMax = asFiniteNumber(raw.yMax);
    const yStep = asFiniteNumber(raw.yStep);
    if (
      !title ||
      !yLabel ||
      yMax === undefined ||
      yStep === undefined ||
      yMax <= 0 ||
      yStep <= 0
    ) {
      return undefined;
    }
    if (Math.ceil(yMax / yStep) > 20) return undefined;
    if (
      !Array.isArray(raw.bars) ||
      raw.bars.length < 2 ||
      raw.bars.length > 8
    ) {
      return undefined;
    }
    const bars: Array<{ label: string; value: number }> = [];
    for (const b of raw.bars) {
      if (!isRecord(b)) return undefined;
      const label = asCleanString(b.label, 28);
      const value = asFiniteNumber(b.value);
      if (!label || value === undefined || value < 0 || value > yMax * 1.1) {
        return undefined;
      }
      bars.push({ label, value });
    }
    const xLabel = asCleanString(raw.xLabel, 36);
    const blankBarsInQuestion = asBoolean(raw.blankBarsInQuestion);

    return {
      type: 'bar-chart',
      title,
      yLabel,
      ...(xLabel ? { xLabel } : {}),
      yMax,
      yStep,
      bars,
      ...(blankBarsInQuestion !== undefined ? { blankBarsInQuestion } : {}),
      alt,
    };
  },

  'line-graph': (raw, alt) => {
    const title = asCleanString(raw.title, 72);
    const yLabel = asCleanString(raw.yLabel, 36);
    const yMin = asFiniteNumber(raw.yMin);
    const yMax = asFiniteNumber(raw.yMax);
    const yStep = asFiniteNumber(raw.yStep);
    if (
      !title ||
      !yLabel ||
      yMin === undefined ||
      yMax === undefined ||
      yStep === undefined ||
      yMax <= yMin ||
      yStep <= 0
    ) {
      return undefined;
    }
    if (Math.ceil((yMax - yMin) / yStep) > 20) return undefined;
    if (
      !Array.isArray(raw.points) ||
      raw.points.length < 2 ||
      raw.points.length > 12
    ) {
      return undefined;
    }
    const points: Array<{ label: string; value: number }> = [];
    for (const pt of raw.points) {
      if (!isRecord(pt)) return undefined;
      const label = asCleanString(pt.label, 20);
      const value = asFiniteNumber(pt.value);
      if (!label || value === undefined || value < yMin || value > yMax) {
        return undefined;
      }
      points.push({ label, value });
    }
    const blankPointsInQuestion = asBoolean(raw.blankPointsInQuestion);
    return {
      type: 'line-graph',
      title,
      yLabel,
      yMin,
      yMax,
      yStep,
      points,
      ...(blankPointsInQuestion !== undefined ? { blankPointsInQuestion } : {}),
      alt,
    };
  },

  'carroll-diagram': (raw, alt) => {
    let title: string | undefined;
    if (raw.title !== undefined) {
      title = asCleanString(raw.title, 72);
      if (!title) return undefined;
    }
    if (!Array.isArray(raw.rowHeaders) || raw.rowHeaders.length !== 2) {
      return undefined;
    }
    const r0 = asCleanString(raw.rowHeaders[0], 32);
    const r1 = asCleanString(raw.rowHeaders[1], 32);
    if (!r0 || !r1) return undefined;

    if (!Array.isArray(raw.colHeaders) || raw.colHeaders.length !== 2) {
      return undefined;
    }
    const c0 = asCleanString(raw.colHeaders[0], 32);
    const c1 = asCleanString(raw.colHeaders[1], 32);
    if (!c0 || !c1) return undefined;

    if (!Array.isArray(raw.cells) || raw.cells.length !== 2) return undefined;
    const parseCell = (cell: unknown): string[] | undefined => {
      if (!Array.isArray(cell) || cell.length > 12) return undefined;
      const out: string[] = [];
      for (const entry of cell) {
        const s = asCleanString(entry, 24);
        if (!s) return undefined;
        out.push(s);
      }
      return out;
    };

    const row0 = raw.cells[0];
    const row1 = raw.cells[1];
    if (
      !Array.isArray(row0) ||
      row0.length !== 2 ||
      !Array.isArray(row1) ||
      row1.length !== 2
    ) {
      return undefined;
    }
    const cell00 = parseCell(row0[0]);
    const cell01 = parseCell(row0[1]);
    const cell10 = parseCell(row1[0]);
    const cell11 = parseCell(row1[1]);
    if (!cell00 || !cell01 || !cell10 || !cell11) return undefined;

    const hideCellsInQuestion = asBoolean(raw.hideCellsInQuestion);
    return {
      type: 'carroll-diagram',
      ...(title ? { title } : {}),
      rowHeaders: [r0, r1],
      colHeaders: [c0, c1],
      cells: [
        [cell00, cell01],
        [cell10, cell11],
      ],
      ...(hideCellsInQuestion !== undefined ? { hideCellsInQuestion } : {}),
      alt,
    };
  },

  'likelihood-scale': (raw, alt) => {
    if (!Array.isArray(raw.markers) || raw.markers.length > 8) return undefined;
    const markers: Array<{
      position: number;
      label: string;
      hiddenInQuestion?: boolean;
    }> = [];
    for (const m of raw.markers) {
      if (!isRecord(m)) return undefined;
      const position = asFiniteNumber(m.position);
      const label = asCleanString(m.label, 24);
      if (
        position === undefined ||
        position < 0 ||
        position > 1 ||
        !label
      ) {
        return undefined;
      }
      const hiddenInQuestion = asBoolean(m.hiddenInQuestion);
      markers.push({
        position,
        label,
        ...(hiddenInQuestion !== undefined ? { hiddenInQuestion } : {}),
      });
    }
    return {
      type: 'likelihood-scale',
      markers,
      alt,
    };
  },

  'fraction-model': (raw, alt) => {
    const style = raw.style;
    if (typeof style !== 'string' || !ALLOWED_FRACTION_STYLES.has(style)) {
      return undefined;
    }
    const typedStyle = style as Extract<
      QuestionVisual,
      { type: 'fraction-model' }
    >['style'];
    const denominator = asBoundedInt(raw.denominator, 2, 20);
    if (denominator === undefined) return undefined;

    const maxShaded =
      typedStyle === 'chocolate-bar' ? denominator : denominator * 4;
    const shaded = asBoundedInt(raw.shaded, 0, maxShaded);
    if (shaded === undefined) return undefined;

    let secondShaded: number | undefined;
    if (raw.secondShaded !== undefined) {
      secondShaded = asBoundedInt(raw.secondShaded, 0, maxShaded);
      if (secondShaded === undefined) return undefined;
      if (
        typedStyle === 'chocolate-bar' &&
        shaded + secondShaded > denominator
      ) {
        return undefined;
      }
    }

    let objectIcon:
      | 'coconut'
      | 'fish'
      | 'star'
      | 'shell'
      | 'bottle'
      | undefined;
    if (raw.objectIcon !== undefined) {
      if (
        typeof raw.objectIcon !== 'string' ||
        !ALLOWED_FRACTION_ICONS.has(raw.objectIcon)
      ) {
        return undefined;
      }
      objectIcon = raw.objectIcon as typeof objectIcon;
    }

    let totalObjects: number | undefined;
    if (raw.totalObjects !== undefined) {
      totalObjects = asBoundedInt(raw.totalObjects, 2, 24);
      if (totalObjects === undefined) return undefined;
    }

    let compareWith:
      | {
          denominator: number;
          shaded: number;
          label?: string;
          hideLabel?: boolean;
        }
      | undefined;
    if (raw.compareWith !== undefined) {
      if (!isRecord(raw.compareWith)) return undefined;
      const cDen = asBoundedInt(raw.compareWith.denominator, 2, 20);
      if (cDen === undefined) return undefined;
      const cShaded = asBoundedInt(raw.compareWith.shaded, 0, cDen);
      if (cShaded === undefined) return undefined;
      const cLabel = asCleanString(raw.compareWith.label, 32);
      const cHide = asBoolean(raw.compareWith.hideLabel);
      compareWith = {
        denominator: cDen,
        shaded: cShaded,
        ...(cLabel ? { label: cLabel } : {}),
        ...(cHide !== undefined ? { hideLabel: cHide } : {}),
      };
    }

    const label = asCleanString(raw.label, 36);
    const hideLabel = asBoolean(raw.hideLabel);

    return {
      type: 'fraction-model',
      style: typedStyle,
      denominator,
      shaded,
      ...(secondShaded !== undefined ? { secondShaded } : {}),
      ...(objectIcon ? { objectIcon } : {}),
      ...(totalObjects !== undefined ? { totalObjects } : {}),
      ...(label ? { label } : {}),
      ...(hideLabel !== undefined ? { hideLabel } : {}),
      ...(compareWith ? { compareWith } : {}),
      alt,
    };
  },

  'mvr-money': (raw, alt) => {
    if (
      !Array.isArray(raw.items) ||
      raw.items.length === 0 ||
      raw.items.length > 8
    ) {
      return undefined;
    }
    const items: Extract<QuestionVisual, { type: 'mvr-money' }>['items'] = [];
    for (const item of raw.items) {
      if (!isRecord(item)) return undefined;
      if (item.kind !== 'note' && item.kind !== 'coin') return undefined;
      const label = asCleanString(item.label, 24);
      const count = asBoundedInt(item.count, 1, 20);
      if (!label || count === undefined) return undefined;
      items.push({ kind: item.kind, label, count });
    }
    return {
      type: 'mvr-money',
      items,
      alt,
    };
  },

  'cartesian-4q': (raw, alt) => {
    let maxX: number | undefined;
    if (raw.maxX !== undefined) {
      maxX = asBoundedInt(raw.maxX, 2, 8);
      if (maxX === undefined) return undefined;
    }
    let maxY: number | undefined;
    if (raw.maxY !== undefined) {
      maxY = asBoundedInt(raw.maxY, 2, 8);
      if (maxY === undefined) return undefined;
    }
    const effMaxX = maxX ?? 5;
    const effMaxY = maxY ?? 5;

    if (!Array.isArray(raw.points) || raw.points.length > 12) return undefined;
    const points: Array<{
      x: number;
      y: number;
      label: string;
      plotInAnswerOnly?: boolean;
    }> = [];
    for (const pt of raw.points) {
      if (!isRecord(pt)) return undefined;
      const x = asFiniteNumber(pt.x);
      const y = asFiniteNumber(pt.y);
      if (
        x === undefined ||
        y === undefined ||
        x < -effMaxX ||
        x > effMaxX ||
        y < -effMaxY ||
        y > effMaxY ||
        typeof pt.label !== 'string'
      ) {
        return undefined;
      }
      const label = pt.label.trim().replace(/\s+/g, ' ').slice(0, 20);
      const plotInAnswerOnly = asBoolean(pt.plotInAnswerOnly);
      points.push({
        x,
        y,
        label,
        ...(plotInAnswerOnly !== undefined ? { plotInAnswerOnly } : {}),
      });
    }

    const connectPoints = asBoolean(raw.connectPoints);
    const showQuadrantLabels = asBoolean(raw.showQuadrantLabels);
    return {
      type: 'cartesian-4q',
      ...(maxX !== undefined ? { maxX } : {}),
      ...(maxY !== undefined ? { maxY } : {}),
      points,
      ...(connectPoints !== undefined ? { connectPoints } : {}),
      ...(showQuadrantLabels !== undefined ? { showQuadrantLabels } : {}),
      alt,
    };
  },

  'double-number-line': (raw, alt) => {
    const variant = raw.variant;
    if (variant !== 'ratio' && variant !== 'percent-bar') return undefined;
    const topLabel =
      typeof raw.topLabel === 'string' ? raw.topLabel.trim().slice(0, 32) : '';
    const bottomLabel =
      typeof raw.bottomLabel === 'string'
        ? raw.bottomLabel.trim().slice(0, 32)
        : '';
    if (variant === 'ratio' && (!topLabel || !bottomLabel)) return undefined;

    if (
      !Array.isArray(raw.ticks) ||
      raw.ticks.length < 2 ||
      raw.ticks.length > 11
    ) {
      return undefined;
    }
    const ticks: Extract<
      QuestionVisual,
      { type: 'double-number-line' }
    >['ticks'] = [];
    for (const t of raw.ticks) {
      if (!isRecord(t)) return undefined;
      if (typeof t.topValue !== 'string' || typeof t.bottomValue !== 'string') {
        return undefined;
      }
      const topValue = t.topValue.trim().slice(0, 20);
      const bottomValue = t.bottomValue.trim().slice(0, 20);
      if (!topValue && !bottomValue) return undefined;
      const hideTop = asBoolean(t.hideTopInQuestion);
      const hideBot = asBoolean(t.hideBottomInQuestion);
      const highlight = asBoolean(t.highlight);
      ticks.push({
        topValue,
        bottomValue,
        ...(hideTop !== undefined ? { hideTopInQuestion: hideTop } : {}),
        ...(hideBot !== undefined ? { hideBottomInQuestion: hideBot } : {}),
        ...(highlight !== undefined ? { highlight } : {}),
      });
    }

    let shadedPercent: number | undefined;
    if (raw.shadedPercent !== undefined) {
      const sp = asFiniteNumber(raw.shadedPercent);
      if (sp === undefined || sp < 0 || sp > 100) return undefined;
      shadedPercent = sp;
    }
    const bracketLabel = asCleanString(raw.bracketLabel, 24);
    const bracketHiddenInQuestion = asBoolean(raw.bracketHiddenInQuestion);

    return {
      type: 'double-number-line',
      variant,
      topLabel,
      bottomLabel,
      ticks,
      ...(shadedPercent !== undefined ? { shadedPercent } : {}),
      ...(bracketLabel ? { bracketLabel } : {}),
      ...(bracketHiddenInQuestion !== undefined
        ? { bracketHiddenInQuestion }
        : {}),
      alt,
    };
  },

  'solid-net': (raw, alt) => {
    const solid = raw.solid;
    if (typeof solid !== 'string' || !ALLOWED_SOLID_NETS.has(solid as never)) {
      return undefined;
    }
    const typedSolid = solid as Extract<
      QuestionVisual,
      { type: 'solid-net' }
    >['solid'];

    let faceLabels: string[] | undefined;
    if (raw.faceLabels !== undefined) {
      if (
        !Array.isArray(raw.faceLabels) ||
        raw.faceLabels.length === 0 ||
        raw.faceLabels.length > 6
      ) {
        return undefined;
      }
      const parsed: string[] = [];
      for (const item of raw.faceLabels) {
        if (typeof item !== 'string') return undefined;
        parsed.push(item.trim().slice(0, 12));
      }
      faceLabels = parsed;
    }

    const showDimensionLabels = asBoolean(raw.showDimensionLabels);
    const dimsParsed = parseOptionalStringRecord(raw.dimensions, 8, 20, 24);
    if (!dimsParsed.ok) return undefined;
    const showSolidNameInAnswer = asBoolean(raw.showSolidNameInAnswer);

    return {
      type: 'solid-net',
      solid: typedSolid,
      ...(faceLabels ? { faceLabels } : {}),
      ...(showDimensionLabels !== undefined ? { showDimensionLabels } : {}),
      ...(dimsParsed.value ? { dimensions: dimsParsed.value } : {}),
      ...(showSolidNameInAnswer !== undefined ? { showSolidNameInAnswer } : {}),
      alt,
    };
  },

  'prism-3d': (raw, alt) => {
    const shape = raw.shape;
    if (
      typeof shape !== 'string' ||
      !ALLOWED_PRISM_SHAPES.has(shape as never)
    ) {
      return undefined;
    }
    const typedShape = shape as Extract<
      QuestionVisual,
      { type: 'prism-3d' }
    >['shape'];

    const parseDim = (
      val: unknown,
      maxLen = 36,
    ): { ok: true; value?: string } | { ok: false } => {
      if (val === undefined) return { ok: true };
      const cleaned = asPositiveDimensionLabel(val, maxLen);
      if (!cleaned) return { ok: false };
      return { ok: true, value: cleaned };
    };

    const baseLabel = parseDim(raw.baseLabel);
    const heightLabel = parseDim(raw.heightLabel);
    const lengthLabel = parseDim(raw.lengthLabel);
    const baseAreaLabel = parseDim(raw.baseAreaLabel);
    const answerVolumeLabel = parseDim(raw.answerVolumeLabel, 40);

    if (
      !baseLabel.ok ||
      !heightLabel.ok ||
      !lengthLabel.ok ||
      !baseAreaLabel.ok ||
      !answerVolumeLabel.ok
    ) {
      return undefined;
    }

    if (
      !baseLabel.value &&
      !heightLabel.value &&
      !lengthLabel.value &&
      !baseAreaLabel.value
    ) {
      return undefined;
    }

    const shadeBase = asBoolean(raw.shadeBase);
    const showRightAngleMark = asBoolean(raw.showRightAngleMark);

    return {
      type: 'prism-3d',
      shape: typedShape,
      ...(baseLabel.value ? { baseLabel: baseLabel.value } : {}),
      ...(heightLabel.value ? { heightLabel: heightLabel.value } : {}),
      ...(lengthLabel.value ? { lengthLabel: lengthLabel.value } : {}),
      ...(baseAreaLabel.value ? { baseAreaLabel: baseAreaLabel.value } : {}),
      ...(shadeBase !== undefined ? { shadeBase } : {}),
      ...(showRightAngleMark !== undefined ? { showRightAngleMark } : {}),
      ...(answerVolumeLabel.value
        ? { answerVolumeLabel: answerVolumeLabel.value }
        : {}),
      alt,
    };
  },

  'displacement-cylinder': (raw, alt) => {
    const maxMl = asFiniteNumber(raw.maxMl);
    const stepMl = asFiniteNumber(raw.stepMl);
    const beforeMl = asFiniteNumber(raw.beforeMl);
    const afterMl = asFiniteNumber(raw.afterMl);

    if (
      maxMl === undefined ||
      stepMl === undefined ||
      beforeMl === undefined ||
      afterMl === undefined ||
      maxMl < 10 ||
      maxMl > 10000 ||
      stepMl <= 0 ||
      stepMl > maxMl ||
      maxMl / stepMl > 25 ||
      !(0 < beforeMl && beforeMl < afterMl && afterMl <= maxMl)
    ) {
      return undefined;
    }

    let objectKind: 'stone' | 'coral' | 'shell' | undefined;
    if (raw.objectKind !== undefined) {
      if (
        typeof raw.objectKind !== 'string' ||
        !ALLOWED_DISPLACEMENT_OBJECTS.has(raw.objectKind as never)
      ) {
        return undefined;
      }
      objectKind = raw.objectKind as 'stone' | 'coral' | 'shell';
    }

    let beforeLabel: string | undefined;
    if (raw.beforeLabel !== undefined) {
      beforeLabel = asCleanString(raw.beforeLabel, 24);
      if (!beforeLabel) return undefined;
    }
    let afterLabel: string | undefined;
    if (raw.afterLabel !== undefined) {
      afterLabel = asCleanString(raw.afterLabel, 24);
      if (!afterLabel) return undefined;
    }
    const hideReadingsInQuestion = asBoolean(raw.hideReadingsInQuestion);

    return {
      type: 'displacement-cylinder',
      maxMl,
      stepMl,
      beforeMl,
      afterMl,
      ...(objectKind ? { objectKind } : {}),
      ...(beforeLabel ? { beforeLabel } : {}),
      ...(afterLabel ? { afterLabel } : {}),
      ...(hideReadingsInQuestion !== undefined
        ? { hideReadingsInQuestion }
        : {}),
      alt,
    };
  },

  'pie-chart': (raw, alt) => {
    if (
      !Array.isArray(raw.sectors) ||
      raw.sectors.length < 2 ||
      raw.sectors.length > 6
    ) {
      return undefined;
    }
    const sectors: Extract<QuestionVisual, { type: 'pie-chart' }>['sectors'] =
      [];
    for (const s of raw.sectors) {
      if (!isRecord(s)) return undefined;
      const label = asCleanString(s.label, 28);
      const value = asFiniteNumber(s.value);
      if (!label || value === undefined || value <= 0) return undefined;
      const hideValue = asBoolean(s.hideValueInQuestion);
      sectors.push({
        label,
        value,
        ...(hideValue !== undefined ? { hideValueInQuestion: hideValue } : {}),
      });
    }
    const title = asCleanString(raw.title, 72);
    const totalLabel = asCleanString(raw.totalLabel, 40);
    const showDegreesInAnswer = asBoolean(raw.showDegreesInAnswer);
    const showPercentInAnswer = asBoolean(raw.showPercentInAnswer);
    const showLegend = asBoolean(raw.showLegend);

    return {
      type: 'pie-chart',
      ...(title ? { title } : {}),
      ...(totalLabel ? { totalLabel } : {}),
      sectors,
      ...(showDegreesInAnswer !== undefined ? { showDegreesInAnswer } : {}),
      ...(showPercentInAnswer !== undefined ? { showPercentInAnswer } : {}),
      ...(showLegend !== undefined ? { showLegend } : {}),
      alt,
    };
  },
};

/**
 * Strictly validates a proposed AI `QuestionVisual` across 100% of all 29
 * `QuestionVisual` discriminated-union primitives using an exhaustive sanitizer
 * registry. Returns `undefined` if ANY required field is missing, out of bounds,
 * or malformed so AI output can never crash rendering.
 */
export function sanitizeProposedVisual(
  raw: unknown,
): QuestionVisual | undefined {
  if (!isRecord(raw) || typeof raw.type !== 'string') return undefined;
  if (!Object.prototype.hasOwnProperty.call(VISUAL_SANITIZERS, raw.type)) {
    return undefined;
  }

  const alt = asCleanString(raw.alt, 220) ?? 'Mathematics diagram';
  const visualType = raw.type as QuestionVisual['type'];
  return VISUAL_SANITIZERS[visualType](raw, alt);
}

function clampMarks(rawMarks: unknown, fallback: number): number {
  if (typeof rawMarks !== 'number' || !Number.isFinite(rawMarks)) {
    return Math.max(1, Math.min(6, Math.round(fallback)));
  }
  return Math.max(1, Math.min(6, Math.round(rawMarks)));
}

function sanitizeWorkingSteps(raw: unknown): string[] | undefined {
  if (typeof raw === 'string') {
    const cleaned = asCleanString(raw, 400);
    return cleaned ? [cleaned] : undefined;
  }
  if (!Array.isArray(raw)) return undefined;
  const steps: string[] = [];
  for (const entry of raw) {
    const cleaned = asCleanString(entry, 400);
    if (cleaned) steps.push(cleaned);
    if (steps.length >= 8) break;
  }
  return steps.length > 0 ? steps : undefined;
}

function sanitizeWorkspace(
  raw: unknown,
  fallback: QuestionItem['workspace'],
): QuestionItem['workspace'] {
  if (raw === 'lines' || raw === 'draw-box' || raw === 'none') {
    return raw;
  }
  return fallback ?? 'lines';
}

function sanitizeAnswerLines(
  raw: unknown,
  fallback: number | undefined,
): number | undefined {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.min(6, Math.round(raw)));
  }
  return fallback;
}

export interface SanitizeRemixedQuestionsOptions {
  keepExistingVisuals?: boolean;
  remixNonce?: number;
}

/**
 * Strictly validates and sanitizes raw JSON output from Gemini into safe
 * `RemixedQuestionProposal` entries matching each target question:
 *  - Strips all unexpected fields
 *  - Clamps `marks` (1–6) and `answerLines` (1–6)
 *  - Preserves original `number`, `sectionTitle`, `sectionCode`, and `sectionTier`
 *  - Preserves existing `visual` when `visualMode === 'keep'`
 *  - Strictly validates replacement visuals across all 29 `QuestionVisual`
 *    primitives, falling back cleanly to `undefined` if malformed
 */
const LEAKED_DHIVEHI_NUMERAL_RE =
  /(?:\s*:\s*|\s+)(?:(\d{1,3}(?:,\d{3}){1,2})|(\d{5,8}))(?=\b|[^0-9,])/;

function resolveRemixedDhivehi(
  rawItem: Record<string, unknown>,
  rawPrompt: string,
  original: QuestionItem,
): { prompt: string; dhivehiText?: string } {
  const dhivehiNumber = asBoundedInt(rawItem.dhivehiNumber, 0, 99_999_999);
  if (dhivehiNumber !== undefined) {
    return {
      prompt: rawPrompt,
      dhivehiText: numberToDhivehiWords(dhivehiNumber),
    };
  }

  const rawDhivehiText = asCleanString(rawItem.dhivehiText, 300);

  if (original.dhivehiText && /\bdhivehi\b/i.test(rawPrompt)) {
    const match = rawPrompt.match(LEAKED_DHIVEHI_NUMERAL_RE);
    if (match) {
      const digitsStr = (match[1] ?? match[2] ?? '').replace(/,/g, '');
      const parsed = Number.parseInt(digitsStr, 10);
      if (
        Number.isInteger(parsed) &&
        parsed >= 10_000 &&
        parsed <= 99_999_999
      ) {
        const cleanedPrompt = rawPrompt
          .replace(LEAKED_DHIVEHI_NUMERAL_RE, '')
          .replace(/\s{2,}/g, ' ')
          .replace(/\s+([.?!,])/g, '$1')
          .replace(/:\s*$/, '.')
          .trim();
        return {
          prompt: cleanedPrompt || rawPrompt,
          dhivehiText: numberToDhivehiWords(parsed),
        };
      }
    }
    return {
      prompt: rawPrompt,
      dhivehiText: rawDhivehiText ?? original.dhivehiText,
    };
  }

  return {
    prompt: rawPrompt,
    ...(rawDhivehiText ? { dhivehiText: rawDhivehiText } : {}),
  };
}

export function sanitizeRemixedQuestions(
  rawJson: unknown,
  targetQuestions: ReadonlyArray<{
    displayIndex: number;
    question: QuestionItem;
  }>,
  options: SanitizeRemixedQuestionsOptions = {},
): RemixedQuestionProposal[] {
  if (targetQuestions.length === 0) {
    return [];
  }

  let rawList: unknown[];
  if (Array.isArray(rawJson)) {
    rawList = rawJson;
  } else if (isRecord(rawJson) && Array.isArray(rawJson.questions)) {
    rawList = rawJson.questions;
  } else {
    throw new Error(
      'AI response did not include a valid "questions" array. Please try generating again.',
    );
  }

  const nonce = options.remixNonce ?? Date.now();
  const usedRawIndices = new Set<number>();

  const findMatch = (
    targetNumber: number,
    posIdx: number,
  ): Record<string, unknown> | undefined => {
    // 1. Prefer matching by explicit question number
    for (let i = 0; i < rawList.length; i += 1) {
      if (usedRawIndices.has(i)) continue;
      const item = rawList[i];
      if (isRecord(item) && item.number === targetNumber) {
        usedRawIndices.add(i);
        return item;
      }
    }
    // 2. Fallback to positional match
    const positional = rawList[posIdx];
    if (!usedRawIndices.has(posIdx) && isRecord(positional)) {
      usedRawIndices.add(posIdx);
      return positional;
    }
    // 3. Single-question tolerance: pick first unused object
    if (targetQuestions.length === 1) {
      for (let i = 0; i < rawList.length; i += 1) {
        if (!usedRawIndices.has(i) && isRecord(rawList[i])) {
          usedRawIndices.add(i);
          return rawList[i] as Record<string, unknown>;
        }
      }
    }
    return undefined;
  };

  const proposals: RemixedQuestionProposal[] = [];

  targetQuestions.forEach(({ displayIndex, question: original }, posIdx) => {
    const rawItem = findMatch(original.number, posIdx);
    if (!rawItem) return;

    const rawPrompt = asPromptString(rawItem.prompt);
    const answer = asCleanString(rawItem.answer, 600);
    if (!rawPrompt || !answer) return;

    const { prompt, dhivehiText } = resolveRemixedDhivehi(
      rawItem,
      rawPrompt,
      original,
    );

    const workingSteps = sanitizeWorkingSteps(rawItem.workingSteps);
    const marks = clampMarks(rawItem.marks, original.marks ?? 1);
    const workspace = sanitizeWorkspace(rawItem.workspace, original.workspace);
    const answerLines = sanitizeAnswerLines(
      rawItem.answerLines,
      original.answerLines,
    );

    let visualMode: VisualMode;
    let visual: QuestionVisual | undefined;
    let visualRejected = false;

    const rawVisualMode = rawItem.visualMode;
    if (rawVisualMode === 'keep') {
      visualMode = original.visual ? 'keep' : 'none';
      visual = original.visual;
    } else if (rawVisualMode === 'replace') {
      const sanitizedVisual = sanitizeProposedVisual(rawItem.visual);
      if (sanitizedVisual) {
        visualMode = 'replace';
        visual = sanitizedVisual;
      } else {
        visualMode = 'none';
        visual = undefined;
        visualRejected = true;
      }
    } else if (rawVisualMode === 'none') {
      visualMode = 'none';
      visual = undefined;
    } else if (rawItem.visual !== undefined && rawItem.visual !== null) {
      const sanitizedVisual = sanitizeProposedVisual(rawItem.visual);
      if (sanitizedVisual) {
        visualMode = 'replace';
        visual = sanitizedVisual;
      } else {
        visualMode = 'none';
        visual = undefined;
        visualRejected = true;
      }
    } else if (options.keepExistingVisuals && original.visual) {
      visualMode = 'keep';
      visual = original.visual;
    } else {
      visualMode = 'none';
      visual = undefined;
    }

    const baseId = original.id.replace(/-remix-\d+$/, '');
    const proposed: QuestionItem = {
      id: `${baseId}-remix-${nonce}`,
      number: original.number,
      prompt,
      ...(dhivehiText ? { dhivehiText } : {}),
      ...(visual ? { visual } : {}),
      workspace,
      ...(answerLines !== undefined ? { answerLines } : {}),
      answer,
      ...(workingSteps ? { workingSteps } : {}),
      marks,
      ...(original.sectionTitle !== undefined
        ? { sectionTitle: original.sectionTitle }
        : {}),
      ...(original.sectionCode !== undefined
        ? { sectionCode: original.sectionCode }
        : {}),
      ...(original.sectionTier !== undefined
        ? { sectionTier: original.sectionTier }
        : {}),
    };

    proposals.push({
      displayIndex,
      original,
      proposed,
      visualMode,
      ...(visualRejected ? { visualRejected: true } : {}),
    });
  });

  if (proposals.length === 0) {
    throw new Error(
      'AI returned questions that were incomplete or malformed. Please try generating again.',
    );
  }

  return proposals;
}

/**
 * Pure helper that selectively merges ONLY the teacher-checked proposals onto a
 * worksheet, leaving unchecked questions untouched and keeping Page 2 Answer Key
 * entries automatically synced.
 */
export function applySelectedRemixes(
  worksheet: GeneratedWorksheet,
  proposals: readonly RemixedQuestionProposal[],
  selectedDisplayIndices: ReadonlySet<number>,
): GeneratedWorksheet {
  if (proposals.length === 0 || selectedDisplayIndices.size === 0) {
    return worksheet;
  }

  const byDisplayIndex = new Map<number, QuestionItem>();
  for (const p of proposals) {
    if (selectedDisplayIndices.has(p.displayIndex)) {
      byDisplayIndex.set(p.displayIndex, p.proposed);
    }
  }

  if (byDisplayIndex.size === 0) {
    return worksheet;
  }

  return {
    ...worksheet,
    questions: worksheet.questions.map((question, idx) => {
      const replacement = byDisplayIndex.get(idx);
      if (!replacement) return question;
      return {
        ...replacement,
        number: question.number,
        ...(question.sectionTitle !== undefined
          ? { sectionTitle: question.sectionTitle }
          : {}),
        ...(question.sectionCode !== undefined
          ? { sectionCode: question.sectionCode }
          : {}),
        ...(question.sectionTier !== undefined
          ? { sectionTier: question.sectionTier }
          : {}),
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// CLIENT TRANSPORT (SERVER PROXY FIRST, BYOK FALLBACK FOR STATIC HOSTING)
// ---------------------------------------------------------------------------

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

let byokRoundRobinPointer = 0;

export function resetRemixByokRotationIndex(): void {
  byokRoundRobinPointer = 0;
}

function isModelOverloadStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

async function callGeminiText(
  payload: BuiltRemixPromptPayload,
  options: RemixTransportOptions = {},
): Promise<{
  parsedJson: unknown;
  modelUsed: string;
  usedModel: string;
  fallbackFrom?: string;
  transport: 'proxy' | 'byok';
  keyIndexUsed: number;
}> {
  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  const settings = options.scannerSettings ?? loadScannerSettings();
  const proxyStatus = options.proxyStatus;
  const isProxyActive = Boolean(
    proxyStatus?.configured && proxyStatus.keyCount > 0,
  );
  const model =
    options.modelOverride?.trim() ||
    settings.model?.trim() ||
    proxyStatus?.defaultModel?.trim() ||
    DEFAULT_SCANNER_MODEL;

  if (isProxyActive) {
    const endpoint = options.endpoint ?? SCAN_PROXY_ENDPOINT;
    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'text',
          prompt: payload.prompt,
          systemInstruction: payload.systemInstruction,
          model,
          temperature: payload.temperature,
        }),
        signal: options.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const msg = err instanceof Error ? err.message : 'Network error';
      throw new Error(
        `Could not reach the AI Remix server proxy (${msg}). Check your connection and try again.`,
      );
    }

    let data: {
      text?: string;
      modelUsed?: string;
      usedModel?: string;
      fallbackFrom?: string;
      keyIndexUsed?: number;
      error?: string;
    };
    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new Error(
        `AI Remix server proxy returned an invalid response (HTTP ${response.status}).`,
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error || `AI Remix request failed (HTTP ${response.status}).`,
      );
    }

    const rawText = typeof data.text === 'string' ? data.text.trim() : '';
    if (!rawText) {
      throw new Error(
        'Gemini returned an empty response. Try adjusting your instruction and generating again.',
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripCodeFences(rawText));
    } catch {
      throw new Error(
        'Could not parse structured JSON from the AI response. Please try generating again.',
      );
    }

    const resolvedModel =
      data.usedModel?.trim() || data.modelUsed?.trim() || model;
    const fallbackFrom =
      typeof data.fallbackFrom === 'string' &&
      data.fallbackFrom.trim().length > 0 &&
      data.fallbackFrom.trim() !== resolvedModel
        ? data.fallbackFrom.trim()
        : undefined;

    return {
      parsedJson,
      modelUsed: resolvedModel,
      usedModel: resolvedModel,
      ...(fallbackFrom ? { fallbackFrom } : {}),
      transport: 'proxy',
      keyIndexUsed:
        typeof data.keyIndexUsed === 'number' &&
        Number.isInteger(data.keyIndexUsed)
          ? data.keyIndexUsed
          : 0,
    };
  }

  // Static-hosting BYOK fallback (locally saved Scanner Settings keys)
  const localKeys = settings.apiKeys
    .map((k) => k.trim())
    .filter((k) => k.length > 0);

  if (localKeys.length === 0) {
    throw new Error(
      'AI Remix requires Gemini API keys. Configure GEMINI_API_KEYS on the server or add local keys in Markbook → Scanner Settings.',
    );
  }

  const modelChain = getModelFallbackChain(model);

  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: payload.systemInstruction }],
    },
    contents: [
      {
        parts: [{ text: payload.prompt }],
      },
    ],
    generationConfig: {
      temperature: payload.temperature,
      responseMimeType: 'application/json',
    },
  });

  const failoverErrors: string[] = [];
  let sawOverload = false;
  let sawQuotaOrAuth = false;

  for (const currentModel of modelChain) {
    const startIdx = byokRoundRobinPointer % localKeys.length;
    byokRoundRobinPointer = (startIdx + 1) % localKeys.length;

    for (let attempt = 0; attempt < localKeys.length; attempt += 1) {
      const keyIdx = (startIdx + attempt) % localKeys.length;
      const apiKey = localKeys[keyIdx];
      const keyNumber = keyIdx + 1;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: options.signal,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        const msg = err instanceof Error ? err.message : 'Network error';
        throw new Error(
          `Could not reach Google Gemini API (${msg}). Check your internet connection and try again.`,
        );
      }

      if (response.status === 429 || response.status === 403) {
        sawQuotaOrAuth = true;
        failoverErrors.push(
          `${currentModel} Key ${keyNumber}: HTTP ${response.status}`,
        );
        byokRoundRobinPointer = (keyIdx + 1) % localKeys.length;
        continue;
      }

      if (isModelOverloadStatus(response.status)) {
        sawOverload = true;
        failoverErrors.push(`${currentModel}: HTTP ${response.status}`);
        break;
      }

      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as {
            error?: { message?: string };
          };
          if (errJson.error?.message) {
            detail = `${detail}: ${errJson.error.message}`;
          }
        } catch {
          // Ignore error body parse failures
        }
        throw new Error(`Gemini API request failed (${detail}).`);
      }

      const body = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = body.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim();

      if (!rawText) {
        throw new Error(
          'Gemini returned an empty response. Try adjusting your instruction and generating again.',
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripCodeFences(rawText));
      } catch {
        throw new Error(
          'Could not parse structured JSON from the AI response. Please try generating again.',
        );
      }

      return {
        parsedJson,
        modelUsed: currentModel,
        usedModel: currentModel,
        ...(currentModel !== model ? { fallbackFrom: model } : {}),
        transport: 'byok',
        keyIndexUsed: keyIdx,
      };
    }
  }

  if (sawOverload && !sawQuotaOrAuth) {
    throw new Error(
      `Gemini models are temporarily busy (${failoverErrors.join(', ')}). Wait a moment and try again.`,
    );
  }

  throw new Error(
    `All ${localKeys.length} configured Gemini API ${localKeys.length === 1 ? 'key' : 'keys'} failed due to rate limits or service demand (${failoverErrors.join(', ')}). Wait a moment and try again.`,
  );
}

/**
 * Generates an initial AI Remix preview (never mutates the live worksheet).
 */
export async function requestWorksheetRemix(
  input: RemixPromptInput,
  options: RemixTransportOptions = {},
): Promise<RemixRequestResult> {
  const payload = buildRemixPromptPayload(input);
  const { parsedJson, modelUsed, usedModel, fallbackFrom, transport, keyIndexUsed } =
    await callGeminiText(payload, options);

  const proposals = sanitizeRemixedQuestions(
    parsedJson,
    payload.targetQuestions,
    {
      keepExistingVisuals: input.keepExistingVisuals,
      remixNonce: options.remixNonce,
    },
  );

  return {
    proposals,
    modelUsed,
    usedModel,
    ...(fallbackFrom ? { fallbackFrom } : {}),
    transport,
    keyIndexUsed,
  };
}

/**
 * Iteratively refines an existing Stage B AI proposal using a teacher's follow-up
 * instruction while preserving NIE syllabus guardrails.
 */
export async function requestWorksheetRefine(
  input: RefinePromptInput,
  options: RemixTransportOptions = {},
): Promise<RemixRequestResult> {
  const payload = buildRefinePromptPayload(input);
  const { parsedJson, modelUsed, usedModel, fallbackFrom, transport, keyIndexUsed } =
    await callGeminiText(payload, options);

  const proposals = sanitizeRemixedQuestions(
    parsedJson,
    payload.targetQuestions,
    {
      keepExistingVisuals: input.keepExistingVisuals,
      remixNonce: options.remixNonce,
    },
  );

  return {
    proposals,
    modelUsed,
    usedModel,
    ...(fallbackFrom ? { fallbackFrom } : {}),
    transport,
    keyIndexUsed,
  };
}
