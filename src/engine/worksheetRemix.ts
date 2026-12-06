import { SYLLABUS_OUTCOMES } from '../data/syllabus';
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
  'shape-geometry',
  'fraction-model',
  'fraction-bar',
  'part-whole-bond',
  'area-model',
  'number-line',
  'double-number-line',
  'bar-chart',
  'pie-chart',
  'mvr-money',
] as const;

export type AllowedRemixVisualType =
  (typeof ALLOWED_REMIX_VISUAL_TYPES)[number];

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

const VISUAL_SCHEMA_GUIDE = `ALLOWED "visual" TYPES (ONLY when visualMode === "replace"; otherwise OMIT "visual"):
1. "shape-geometry": { "type": "shape-geometry", "shape": "square"|"rectangle"|"parallelogram"|"rhombus"|"trapezium"|"kite"|"equilateral-triangle"|"isosceles-triangle"|"scalene-triangle"|"right-triangle", "showRightAngles"?: boolean, "showEqualTicks"?: boolean, "showParallelArrows"?: boolean, "showSymmetryLinesInAnswer"?: boolean, "rotationalOrderInAnswer"?: integer 1..8, "angleLabels"?: [{ "label": string, "hiddenInQuestion"?: boolean }] (vertex order: triangles=[bottomLeft,bottomRight,top]; quads=[bottomLeft,bottomRight,topRight,topLeft]; kite=[bottom,right,top,left]), "sideLabels"?: string[], "alt": string }
2. "fraction-model": { "type": "fraction-model", "style": "pizza"|"pie"|"chocolate-bar"|"set-objects", "denominator": integer 2..20, "shaded": integer >=0, "secondShaded"?: integer >=0, "objectIcon"?: "coconut"|"fish"|"star"|"shell"|"bottle", "totalObjects"?: integer 2..24, "label"?: string, "hideLabel"?: boolean, "compareWith"?: { "denominator": integer 2..20, "shaded": integer >=0, "label"?: string, "hideLabel"?: boolean }, "alt": string }
3. "fraction-bar": { "type": "fraction-bar", "bars": [{ "denominator": integer 1..20, "shaded": integer >=0, "secondShaded"?: integer >=0, "label"?: string, "hideLabel"?: boolean }] (1..6 bars), "totalBracketLabel"?: string, "alt": string }
4. "part-whole-bond": { "type": "part-whole-bond", "whole": string, "leftPart": string, "rightPart": string, "missingSlot": "whole"|"left"|"right"|"none", "alt": string }
5. "area-model": { "type": "area-model", "topParts": number[] (1..4 positive numbers), "leftParts": number[] (1..4 positive numbers), "showPartialProducts"?: boolean, "alt": string }
6. "number-line": { "type": "number-line", "min": number, "max": number (>min), "step": number (>0, <=100 ticks), "markers"?: [{ "value": number, "label"?: string, "hidden"?: boolean }], "jumps"?: [{ "from": number, "to": number, "label"?: string }], "alt": string }
7. "double-number-line": { "type": "double-number-line", "variant": "ratio"|"percent-bar", "topLabel": string, "bottomLabel": string, "ticks": [{ "topValue": string, "bottomValue": string, "hideTopInQuestion"?: boolean, "hideBottomInQuestion"?: boolean, "highlight"?: boolean }] (2..11 ticks), "shadedPercent"?: number 0..100, "bracketLabel"?: string, "bracketHiddenInQuestion"?: boolean, "alt": string }
8. "bar-chart": { "type": "bar-chart", "title": string, "yLabel": string, "xLabel"?: string, "yMax": number (>0), "yStep": number (>0, yMax/yStep<=20), "bars": [{ "label": string, "value": number >=0 }] (2..8 bars), "blankBarsInQuestion"?: boolean, "alt": string }
9. "pie-chart": { "type": "pie-chart", "title"?: string, "totalLabel"?: string, "sectors": [{ "label": string, "value": number (>0), "hideValueInQuestion"?: boolean }] (2..6 sectors), "showDegreesInAnswer"?: boolean, "showPercentInAnswer"?: boolean, "showLegend"?: boolean, "alt": string }
10. "mvr-money": { "type": "mvr-money", "items": [{ "kind": "note"|"coin", "label": string, "count": integer 1..20 }] (1..8 items), "alt": string }`;

function buildSystemInstruction(grade: number, isMultiTopic: boolean): string {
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
    '5. VISUAL CONTRACT: Each returned question MUST set "visualMode" to "none", "keep", or "replace". Use "keep" ONLY if the original question already has a diagram AND your remixed prompt still matches that exact diagram. Use "replace" ONLY with one of the 10 allowed visual types below and ensure every number in the visual matches the prompt and workingSteps. Use "none" for text-only questions.',
    '',
    VISUAL_SCHEMA_GUIDE,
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
    '      "visual": { ...only when visualMode is "replace"... }',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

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

  const systemInstruction = buildSystemInstruction(
    grade,
    Boolean(worksheet.isMultiTopic),
  );

  const serializedTargets = targetQuestions.map(({ question }) => ({
    number: question.number,
    ...(question.sectionCode ? { sectionCode: question.sectionCode } : {}),
    ...(question.sectionTitle ? { sectionTitle: question.sectionTitle } : {}),
    prompt: question.prompt,
    answer: question.answer,
    workingSteps: question.workingSteps ?? [],
    marks: question.marks ?? 1,
    workspace: question.workspace ?? 'lines',
    answerLines: question.answerLines ?? 2,
    existingVisual: summarizeVisualForPrompt(question.visual),
  }));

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
    ? 'VISUAL PREFERENCE: Keep existing diagrams where possible (visualMode: "keep") when the remixed prompt still aligns cleanly with the diagram; otherwise use visualMode: "replace" with a valid print-safe visual or "none".'
    : 'VISUAL PREFERENCE: You are free to switch question formats away from existing diagrams (visualMode: "none") or create a fresh valid diagram (visualMode: "replace") when it strengthens the new question style.';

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

  const systemInstruction = buildSystemInstruction(
    grade,
    Boolean(worksheet.isMultiTopic),
  );

  const serializedProposal = currentProposal.map((p) => ({
    number: p.original.number,
    ...(p.original.sectionCode ? { sectionCode: p.original.sectionCode } : {}),
    ...(p.original.sectionTitle
      ? { sectionTitle: p.original.sectionTitle }
      : {}),
    prompt: p.proposed.prompt,
    workingSteps: p.proposed.workingSteps ?? [],
    answer: p.proposed.answer,
    marks: p.proposed.marks ?? 1,
    workspace: p.proposed.workspace ?? 'lines',
    answerLines: p.proposed.answerLines ?? 2,
    visualMode: p.visualMode,
    proposedVisual: summarizeVisualForPrompt(p.proposed.visual),
    originalVisualAvailable: Boolean(p.original.visual),
  }));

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
    priorHistoryBlock,
    '',
    'CURRENT AI PROPOSAL DRAFT:',
    JSON.stringify(serializedProposal, null, 2),
    '',
    'NEW TEACHER FOLLOW-UP TWEAK INSTRUCTION:',
    followUpInstruction.trim(),
    '',
    'Remember: If keeping a diagram that already exists on the original question, set visualMode: "keep". If keeping or updating a newly generated diagram from the draft, set visualMode: "replace" and include the complete valid "visual" object. Return ONLY valid JSON.',
  ]
    .filter((section) => section !== '')
    .join('\n');

  return {
    systemInstruction,
    prompt,
    temperature: 0.65,
    outcomes,
    targetQuestions,
  };
}

// ---------------------------------------------------------------------------
// STRICT RUNTIME SANITIZER (10 WHITELISTED VISUALS + QUESTION ITEMS)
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
 * Strictly validates a proposed AI `QuestionVisual` against the 10 whitelisted
 * print-safe SVG primitives. Returns `undefined` if ANY required field is
 * missing, out of bounds, or malformed so AI output can never crash rendering.
 */
export function sanitizeProposedVisual(
  raw: unknown,
): QuestionVisual | undefined {
  if (!isRecord(raw) || typeof raw.type !== 'string') return undefined;

  const alt = asCleanString(raw.alt, 220) ?? 'Mathematics diagram';

  switch (raw.type) {
    case 'shape-geometry': {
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
    }

    case 'fraction-model': {
      const style = raw.style;
      if (
        typeof style !== 'string' ||
        !ALLOWED_FRACTION_STYLES.has(style)
      ) {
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
    }

    case 'fraction-bar': {
      if (
        !Array.isArray(raw.bars) ||
        raw.bars.length === 0 ||
        raw.bars.length > 6
      ) {
        return undefined;
      }
      const bars: Extract<QuestionVisual, { type: 'fraction-bar' }>['bars'] =
        [];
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
    }

    case 'part-whole-bond': {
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
    }

    case 'area-model': {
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
    }

    case 'number-line': {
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
          const valStr = asCleanString(v, 20);
          if (!valStr) return undefined;
          cleaned[k.trim().slice(0, 20)] = valStr;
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
    }

    case 'double-number-line': {
      const variant = raw.variant;
      if (variant !== 'ratio' && variant !== 'percent-bar') return undefined;
      const topLabel = typeof raw.topLabel === 'string' ? raw.topLabel.trim().slice(0, 32) : '';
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
    }

    case 'bar-chart': {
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
    }

    case 'pie-chart': {
      if (
        !Array.isArray(raw.sectors) ||
        raw.sectors.length < 2 ||
        raw.sectors.length > 6
      ) {
        return undefined;
      }
      const sectors: Extract<
        QuestionVisual,
        { type: 'pie-chart' }
      >['sectors'] = [];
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
    }

    case 'mvr-money': {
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
    }

    default:
      return undefined;
  }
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
 *  - Strictly validates replacement visuals against the 10-type allowlist,
 *    falling back cleanly to `undefined` if malformed
 */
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

    const prompt = asPromptString(rawItem.prompt);
    const answer = asCleanString(rawItem.answer, 600);
    if (!prompt || !answer) return;

    const workingSteps = sanitizeWorkingSteps(rawItem.workingSteps);
    const marks = clampMarks(rawItem.marks, original.marks ?? 1);
    const workspace = sanitizeWorkspace(rawItem.workspace, original.workspace);
    const answerLines = sanitizeAnswerLines(
      rawItem.answerLines,
      original.answerLines,
    );
    const dhivehiText = asCleanString(rawItem.dhivehiText, 300);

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
