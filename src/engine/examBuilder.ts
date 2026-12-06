import { generateWorksheet } from './generators/registry';
import { generateReplacementQuestion } from './questionCustomization';
import type {
  DifficultyTier,
  ExamBlueprint,
  ExamBlueprintItem,
  GeneratedWorksheet,
  Grade,
  QuestionCount,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from './types';

export const EXAM_BLUEPRINTS_STORAGE_KEY = 'primary-hisaabu:exam-blueprints:v1';
export const MIN_TOPIC_QUESTIONS = 1;
export const MAX_TOPIC_QUESTIONS = 6;
export const DEFAULT_TOPIC_QUESTIONS = 2;

export const UNIT_TEST_PRESETS: readonly ExamBlueprint[] = [
  {
    id: 'preset-g4-number-ops',
    title: 'Grade 4 Number & Operations Unit Test',
    grade: 4,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'NAN404', count: 3 },
      { outcomeCode: 'NAN405', count: 2 },
      { outcomeCode: 'NAO409', count: 3 },
      { outcomeCode: 'NAO410', count: 2 },
    ],
  },
  {
    id: 'preset-g4-fractions-decimals-money',
    title: 'Grade 4 Fractions, Decimals & Money Quiz',
    grade: 4,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'NAF414', count: 3 },
      { outcomeCode: 'NAF416', count: 2 },
      { outcomeCode: 'NAF418', count: 3 },
      { outcomeCode: 'NAF421', count: 2 },
    ],
  },
  {
    id: 'preset-g5-number-ops',
    title: 'Grade 5 Number & Operations Unit Test',
    grade: 5,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'NAN504', count: 2 },
      { outcomeCode: 'NAN511', count: 3 },
      { outcomeCode: 'NAO512', count: 2 },
      { outcomeCode: 'NAO514', count: 3 },
    ],
  },
  {
    id: 'preset-g5-geometry-volume-data',
    title: 'Grade 5 Geometry, Volume & Data Assessment',
    grade: 5,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'MGM526', count: 3 },
      { outcomeCode: 'MGP531', count: 2 },
      { outcomeCode: 'MGP532', count: 3 },
      { outcomeCode: 'CDH535', count: 2 },
    ],
  },
  {
    id: 'preset-g6-algebra-integers-fractions',
    title: 'G6 Algebra, Integers & Fractions Unit Test',
    grade: 6,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'NAN604', count: 2 },
      { outcomeCode: 'NAA606', count: 2 },
      { outcomeCode: 'NAA608', count: 2 },
      { outcomeCode: 'NAO609', count: 2 },
      { outcomeCode: 'NAF612', count: 2 },
      { outcomeCode: 'NAF614', count: 2 },
    ],
  },
  {
    id: 'preset-g6-percentages-ratios-geometry-data',
    title: 'G6 Percentages, Ratios, Geometry & Data Assessment',
    grade: 6,
    showSectionHeaders: true,
    items: [
      { outcomeCode: 'NAF617', count: 2 },
      { outcomeCode: 'NAR620', count: 2 },
      { outcomeCode: 'MGS621', count: 2 },
      { outcomeCode: 'MGP624', count: 2 },
      { outcomeCode: 'MGM626', count: 2 },
      { outcomeCode: 'MGM627', count: 2 },
      { outcomeCode: 'CDH631', count: 2 },
    ],
  },
];

export function cloneBlueprint(blueprint: ExamBlueprint): ExamBlueprint {
  return {
    ...blueprint,
    items: blueprint.items.map((item) => ({ ...item })),
  };
}

export function getPresetsForGrade(grade: Grade): ExamBlueprint[] {
  return UNIT_TEST_PRESETS.filter((p) => p.grade === grade).map(cloneBlueprint);
}

export function createDefaultBlueprintForGrade(grade: Grade): ExamBlueprint {
  const presets = getPresetsForGrade(grade);
  if (presets.length > 0) {
    return presets[0];
  }
  return {
    id: `custom-g${grade}`,
    title: `Grade ${grade} Unit Test`,
    grade,
    showSectionHeaders: true,
    items: [],
  };
}

export function clampTopicQuestionCount(count: number): number {
  if (!Number.isFinite(count)) return DEFAULT_TOPIC_QUESTIONS;
  return Math.max(
    MIN_TOPIC_QUESTIONS,
    Math.min(MAX_TOPIC_QUESTIONS, Math.round(count)),
  );
}

/**
 * Converts 0-based section index into exam section letters: 0 -> "A", 1 -> "B", ..., 26 -> "AA".
 */
export function getSectionLetter(index: number): string {
  let n = Math.max(0, Math.floor(index));
  let result = '';
  do {
    result = String.fromCharCode(65 + (n % 26)) + result;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return result;
}

function toGeneratorQuestionCount(count: number): QuestionCount {
  if (count <= 4) return 4;
  if (count <= 6) return 6;
  if (count <= 8) return 8;
  return 10;
}

/**
 * Deterministically generates a Multi-Topic Unit Test / Exam Paper by calling
 * each selected outcome's registered generator with a derived sub-seed
 * (`${config.seed}-${outcomeCode}`) and merging all questions into a standard
 * `GeneratedWorksheet` compatible with inline editing, single-question swaps,
 * Teacher Answer Keys, and all Sheet Options.
 */
export function generateMultiTopicWorksheet(
  blueprint: ExamBlueprint,
  config: WorksheetConfig,
  outcomes: readonly SyllabusOutcome[],
): GeneratedWorksheet | null {
  if (!blueprint.items || blueprint.items.length === 0) {
    return null;
  }

  const outcomeMap = new Map<string, SyllabusOutcome>();
  for (const o of outcomes) {
    outcomeMap.set(o.code.toUpperCase(), o);
  }

  const mergedQuestions: QuestionItem[] = [];
  const includedOutcomes: SyllabusOutcome[] = [];
  const seenStrands = new Set<string>();
  const collectedMpsPrompts: string[] = [];
  let singleColumnTopics = 0;

  let sectionIdx = 0;

  for (const item of blueprint.items) {
    const outcome = outcomeMap.get(item.outcomeCode.toUpperCase());
    if (!outcome) continue;

    const desiredCount = clampTopicQuestionCount(item.count);
    const effectiveTier: DifficultyTier = item.tier ?? config.tier;
    const derivedSeed = `${config.seed}-${outcome.code}`;

    const topicSheet = generateWorksheet(
      {
        ...config,
        outcomeCode: outcome.code,
        tier: effectiveTier,
        questionCount: toGeneratorQuestionCount(desiredCount),
        seed: derivedSeed,
      },
      outcome,
    );

    if (!topicSheet || topicSheet.questions.length === 0) {
      continue;
    }

    const partLetter = getSectionLetter(sectionIdx);
    const sectionTitle = blueprint.showSectionHeaders
      ? `Part ${partLetter}: ${outcome.shortTitle}`
      : undefined;

    const sliced = topicSheet.questions.slice(0, desiredCount);
    for (let qIdx = 0; qIdx < sliced.length; qIdx += 1) {
      const q = sliced[qIdx];
      const globalNumber = mergedQuestions.length + 1;
      mergedQuestions.push({
        ...q,
        id: `exam-${outcome.code}-${derivedSeed}-${qIdx}-${globalNumber}`,
        number: globalNumber,
        sectionTitle,
        sectionCode: outcome.code,
        sectionTier: effectiveTier,
      });
    }

    includedOutcomes.push(outcome);
    seenStrands.add(outcome.strandName);
    if (topicSheet.layout === 'single-column') {
      singleColumnTopics += 1;
    }
    for (const prompt of topicSheet.mpsPrompts) {
      if (prompt && !collectedMpsPrompts.includes(prompt)) {
        collectedMpsPrompts.push(prompt);
      }
    }
    sectionIdx += 1;
  }

  if (mergedQuestions.length === 0 || includedOutcomes.length === 0) {
    return null;
  }

  const firstOutcome = includedOutcomes[0];
  const codesLabel =
    includedOutcomes.length <= 4
      ? includedOutcomes.map((o) => o.code).join(', ')
      : `${includedOutcomes
          .slice(0, 3)
          .map((o) => o.code)
          .join(', ')} +${includedOutcomes.length - 3} more`;

  const syntheticOutcome: SyllabusOutcome = {
    ...firstOutcome,
    code: codesLabel,
    grade: blueprint.grade,
    strandName: Array.from(seenStrands).join(' · '),
    subStrand: `${includedOutcomes.length} ${includedOutcomes.length === 1 ? 'Topic' : 'Topics'}`,
    shortTitle: blueprint.title.trim() || `Grade ${blueprint.grade} Unit Test`,
  };

  const layout =
    singleColumnTopics === includedOutcomes.length
      ? 'single-column'
      : 'two-column';

  const mpsPrompts =
    collectedMpsPrompts.length >= 2
      ? collectedMpsPrompts.slice(0, 2)
      : [
          'Which section of this unit test did you feel most confident solving, and why?',
          'Choose one challenging question and explain how you checked your final answer.',
        ];

  return {
    config: {
      ...config,
      outcomeCode: `EXAM-${blueprint.id}`,
    },
    outcome: syntheticOutcome,
    title: blueprint.title.trim() || `Grade ${blueprint.grade} Unit Test`,
    instructions:
      'Answer all questions carefully across each section. Show all your working clearly in the space provided.',
    layout,
    questions: mergedQuestions,
    mpsPrompts,
    isMultiTopic: true,
    includedOutcomes,
  };
}

/**
 * Deterministically swaps a single question inside a Multi-Topic Exam Paper
 * using that question's own `sectionCode` outcome generator while preserving
 * its `sectionTitle`, `sectionCode`, and `sectionTier`.
 */
export function generateMultiTopicReplacementQuestion(
  worksheet: GeneratedWorksheet,
  config: WorksheetConfig,
  questionIndex: number,
  swapCount: number,
  existingPrompts: ReadonlySet<string>,
  outcomes: readonly SyllabusOutcome[],
): QuestionItem | null {
  const target = worksheet.questions[questionIndex];
  if (!target || !target.sectionCode) return null;

  const outcome = outcomes.find(
    (o) => o.code.toUpperCase() === target.sectionCode!.toUpperCase(),
  );
  if (!outcome) return null;

  const topicConfig: WorksheetConfig = {
    ...config,
    outcomeCode: outcome.code,
    tier: target.sectionTier ?? config.tier,
    questionCount: 6,
    seed: `${config.seed}-${outcome.code}`,
  };

  const replacement = generateReplacementQuestion(
    topicConfig,
    outcome,
    questionIndex,
    swapCount,
    existingPrompts,
  );
  if (!replacement) return null;

  return {
    ...replacement,
    id: `exam-${outcome.code}-${config.seed}-swap-${questionIndex}-${swapCount}`,
    number: questionIndex + 1,
    sectionTitle: target.sectionTitle,
    sectionCode: target.sectionCode,
    sectionTier: target.sectionTier,
  };
}

function sanitizeBlueprint(raw: unknown): ExamBlueprint | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
  const title =
    typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
  const grade =
    obj.grade === 6 ? 6 : obj.grade === 5 ? 5 : obj.grade === 4 ? 4 : null;
  if (!id || !title || !grade) return null;

  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: ExamBlueprintItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    if (typeof e.outcomeCode !== 'string' || !e.outcomeCode.trim()) continue;
    const tier =
      e.tier === 'support' || e.tier === 'core' || e.tier === 'challenge'
        ? e.tier
        : undefined;
    items.push({
      outcomeCode: e.outcomeCode.trim().toUpperCase(),
      count: clampTopicQuestionCount(Number(e.count)),
      ...(tier ? { tier } : {}),
    });
  }

  return {
    id,
    title,
    grade,
    items,
    showSectionHeaders:
      typeof obj.showSectionHeaders === 'boolean' ? obj.showSectionHeaders : true,
  };
}

export function loadSavedBlueprints(): ExamBlueprint[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(EXAM_BLUEPRINTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(sanitizeBlueprint)
      .filter((bp): bp is ExamBlueprint => bp !== null);
  } catch {
    return [];
  }
}

export function persistSavedBlueprints(blueprints: readonly ExamBlueprint[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      EXAM_BLUEPRINTS_STORAGE_KEY,
      JSON.stringify(blueprints),
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function saveBlueprint(blueprint: ExamBlueprint): ExamBlueprint[] {
  const existing = loadSavedBlueprints();
  const normalized: ExamBlueprint = {
    ...cloneBlueprint(blueprint),
    title: blueprint.title.trim() || `Grade ${blueprint.grade} Unit Test`,
  };
  const idx = existing.findIndex((b) => b.id === normalized.id);
  const next =
    idx >= 0
      ? existing.map((b, i) => (i === idx ? normalized : b))
      : [normalized, ...existing];
  persistSavedBlueprints(next);
  return next;
}

export function deleteSavedBlueprint(id: string): ExamBlueprint[] {
  const next = loadSavedBlueprints().filter((b) => b.id !== id);
  persistSavedBlueprints(next);
  return next;
}
