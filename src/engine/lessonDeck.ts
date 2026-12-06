import { generateWorksheet, hasGenerator } from './generators/registry';
import { normalizeSeed } from './rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from './types';

export type SlideThemeId =
  | 'maldives-editorial'
  | 'chalkboard-botanical'
  | 'warm-studio'
  | 'midnight-keynote';

export const DEFAULT_SLIDE_THEME_ID: SlideThemeId = 'maldives-editorial';
export const SLIDE_THEME_STORAGE_KEY = 'primary-hisaabu:slide-theme:v1';

export interface SlideThemeSpec {
  id: SlideThemeId;
  label: string;
  shortLabel: string;
  compactLabel: string;
  isDark: boolean;
  swatchBg: string;
  swatchAccent: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentSecondary: string;
  accentSoft: string;
  accentInk: string;
  coverBg: string;
  coverInk: string;
  coverInkMuted: string;
  coverAccent: string;
  coverPatternStroke: string;
  border: string;
  borderStrong: string;
  answerBg: string;
  answerBorder: string;
  answerInk: string;
  diagramBg: string;
  diagramBorder: string;
  tierSupportBg: string;
  tierSupportAccent: string;
  tierCoreBg: string;
  tierCoreAccent: string;
  tierChallengeBg: string;
  tierChallengeAccent: string;
}

export const SLIDE_THEMES: Record<SlideThemeId, SlideThemeSpec> = {
  'maldives-editorial': {
    id: 'maldives-editorial',
    label: 'Maldives Editorial',
    shortLabel: 'Maldives Editorial',
    compactLabel: 'Editorial',
    isDark: false,
    swatchBg: '#FCFBF8',
    swatchAccent: '#0D7C8C',
    bg: '#FCFBF8',
    surface: '#F4F1EA',
    surfaceAlt: '#EDF6F7',
    ink: '#0B1F3A',
    inkMuted: '#475A72',
    accent: '#0D7C8C',
    accentSecondary: '#D97706',
    accentSoft: '#E4F3F5',
    accentInk: '#FFFFFF',
    coverBg: '#0B1F3A',
    coverInk: '#FCFBF8',
    coverInkMuted: '#9FC5D0',
    coverAccent: '#D97706',
    coverPatternStroke: '#1B3B61',
    border: '#E4DFD5',
    borderStrong: '#C8BFB0',
    answerBg: '#E6F4F1',
    answerBorder: '#0D7C8C',
    answerInk: '#084C57',
    diagramBg: '#FFFFFF',
    diagramBorder: '#DFD9CE',
    tierSupportBg: '#EDF5F7',
    tierSupportAccent: '#0D7C8C',
    tierCoreBg: '#F4F1EA',
    tierCoreAccent: '#0B1F3A',
    tierChallengeBg: '#FDF4E7',
    tierChallengeAccent: '#B45309',
  },
  'chalkboard-botanical': {
    id: 'chalkboard-botanical',
    label: 'Chalkboard',
    shortLabel: 'Chalkboard',
    compactLabel: 'Chalkboard',
    isDark: true,
    swatchBg: '#122620',
    swatchAccent: '#F5B942',
    bg: '#122620',
    surface: '#19322A',
    surfaceAlt: '#1F3D33',
    ink: '#F7F9F8',
    inkMuted: '#B8CCC4',
    accent: '#F5B942',
    accentSecondary: '#6EE7B7',
    accentSoft: '#223F35',
    accentInk: '#0F211B',
    coverBg: '#0C1B16',
    coverInk: '#F7F9F8',
    coverInkMuted: '#A3C4B8',
    coverAccent: '#F5B942',
    coverPatternStroke: '#24483D',
    border: '#294A3F',
    borderStrong: '#3D685A',
    answerBg: '#163A2E',
    answerBorder: '#6EE7B7',
    answerInk: '#D1FAE5',
    diagramBg: '#FCFBF8',
    diagramBorder: '#3D685A',
    tierSupportBg: '#17332B',
    tierSupportAccent: '#6EE7B7',
    tierCoreBg: '#1D372F',
    tierCoreAccent: '#F7F9F8',
    tierChallengeBg: '#2B2A1E',
    tierChallengeAccent: '#F5B942',
  },
  'warm-studio': {
    id: 'warm-studio',
    label: 'Studio Paper',
    shortLabel: 'Studio Paper',
    compactLabel: 'Paper',
    isDark: false,
    swatchBg: '#F7F3EA',
    swatchAccent: '#C2410C',
    bg: '#F7F3EA',
    surface: '#EFE8DA',
    surfaceAlt: '#E9F0EA',
    ink: '#1C1917',
    inkMuted: '#57534E',
    accent: '#C2410C',
    accentSecondary: '#166534',
    accentSoft: '#FBECE4',
    accentInk: '#FFFFFF',
    coverBg: '#29221E',
    coverInk: '#F7F3EA',
    coverInkMuted: '#D6C7B8',
    coverAccent: '#EA580C',
    coverPatternStroke: '#443832',
    border: '#DED5C5',
    borderStrong: '#C4B7A1',
    answerBg: '#E6F2EB',
    answerBorder: '#166534',
    answerInk: '#14532D',
    diagramBg: '#FFFDF9',
    diagramBorder: '#D8CEBC',
    tierSupportBg: '#EBF3ED',
    tierSupportAccent: '#166534',
    tierCoreBg: '#EFE8DA',
    tierCoreAccent: '#1C1917',
    tierChallengeBg: '#F9EBE3',
    tierChallengeAccent: '#C2410C',
  },
  'midnight-keynote': {
    id: 'midnight-keynote',
    label: 'Midnight Keynote',
    shortLabel: 'Midnight Keynote',
    compactLabel: 'Midnight',
    isDark: true,
    swatchBg: '#090E1A',
    swatchAccent: '#38BDF8',
    bg: '#090E1A',
    surface: '#111A2E',
    surfaceAlt: '#15243E',
    ink: '#F8FAFC',
    inkMuted: '#9EB0C9',
    accent: '#38BDF8',
    accentSecondary: '#FBBF24',
    accentSoft: '#132A46',
    accentInk: '#090E1A',
    coverBg: '#050811',
    coverInk: '#F8FAFC',
    coverInkMuted: '#94A9C7',
    coverAccent: '#FBBF24',
    coverPatternStroke: '#1E3256',
    border: '#1F2E4D',
    borderStrong: '#334B78',
    answerBg: '#0F2D3A',
    answerBorder: '#38BDF8',
    answerInk: '#E0F2FE',
    diagramBg: '#FCFBF8',
    diagramBorder: '#334B78',
    tierSupportBg: '#10243C',
    tierSupportAccent: '#38BDF8',
    tierCoreBg: '#131F36',
    tierCoreAccent: '#E2E8F0',
    tierChallengeBg: '#262015',
    tierChallengeAccent: '#FBBF24',
  },
};

export const SLIDE_THEME_LIST: readonly SlideThemeSpec[] = [
  SLIDE_THEMES['maldives-editorial'],
  SLIDE_THEMES['chalkboard-botanical'],
  SLIDE_THEMES['warm-studio'],
  SLIDE_THEMES['midnight-keynote'],
];

const LEGACY_THEME_MIGRATION: Record<string, SlideThemeId> = {
  light: 'maldives-editorial',
  warm: 'warm-studio',
  dark: 'midnight-keynote',
  'dark-board': 'midnight-keynote',
};

/**
 * Resolves any stored or legacy slide theme ID (`'light' | 'warm' | 'dark' | 'dark-board'`)
 * safely to one of the 4 curated Studio Themes.
 */
export function migrateSlideThemeId(raw: unknown): SlideThemeId {
  if (typeof raw !== 'string') return DEFAULT_SLIDE_THEME_ID;
  const trimmed = raw.trim();
  if (trimmed in SLIDE_THEMES) {
    return trimmed as SlideThemeId;
  }
  if (trimmed in LEGACY_THEME_MIGRATION) {
    return LEGACY_THEME_MIGRATION[trimmed];
  }
  return DEFAULT_SLIDE_THEME_ID;
}

export function loadSlideThemeId(): SlideThemeId {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_SLIDE_THEME_ID;
  }
  try {
    const stored = window.localStorage.getItem(SLIDE_THEME_STORAGE_KEY);
    if (!stored) return DEFAULT_SLIDE_THEME_ID;
    const migrated = migrateSlideThemeId(stored);
    if (migrated !== stored) {
      window.localStorage.setItem(SLIDE_THEME_STORAGE_KEY, migrated);
    }
    return migrated;
  } catch {
    return DEFAULT_SLIDE_THEME_ID;
  }
}

export function saveSlideThemeId(themeId: SlideThemeId): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SLIDE_THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage quota / privacy mode errors gracefully.
  }
}

export type LessonSlideId =
  | 'slide-1'
  | 'slide-2'
  | 'slide-3'
  | 'slide-4'
  | 'slide-5'
  | 'slide-6';

export interface BaseLessonSlide {
  id: LessonSlideId;
  slideNumber: 1 | 2 | 3 | 4 | 5 | 6;
  navLabel: string;
  phaseLabel: string;
  title: string;
  speakerNotes: string;
}

export interface TitleLessonSlide extends BaseLessonSlide {
  kind: 'title';
  slideNumber: 1;
  subtitle: string;
  schoolName?: string;
  learningIntention: string;
  successCriteria: string[];
}

export interface WarmupLessonSlide extends BaseLessonSlide {
  kind: 'warmup';
  slideNumber: 2;
  prompt: string;
  questions: [QuestionItem, QuestionItem];
}

export interface WorkedExampleLessonSlide extends BaseLessonSlide {
  kind: 'worked-example';
  slideNumber: 3;
  prompt: string;
  question: QuestionItem;
  steps: string[];
}

export interface GuidedPracticeLessonSlide extends BaseLessonSlide {
  kind: 'guided-practice';
  slideNumber: 4;
  prompt: string;
  question: QuestionItem;
  steps: string[];
  manipulativeLabel: string;
  rerollCount: number;
}

export interface WhiteboardChallengeLessonSlide extends BaseLessonSlide {
  kind: 'whiteboard-challenge';
  slideNumber: 5;
  prompt: string;
  tiers: {
    support: QuestionItem;
    core: QuestionItem;
    challenge: QuestionItem;
  };
}

export interface ExitTicketLessonSlide extends BaseLessonSlide {
  kind: 'exit-ticket';
  slideNumber: 6;
  prompt: string;
  exitQuestion: QuestionItem;
  reflectionStarters: readonly [string, string, string];
  mpsPrompt: string;
}

export type LessonSlide =
  | TitleLessonSlide
  | WarmupLessonSlide
  | WorkedExampleLessonSlide
  | GuidedPracticeLessonSlide
  | WhiteboardChallengeLessonSlide
  | ExitTicketLessonSlide;

export interface LessonDeck {
  outcome: SyllabusOutcome;
  seed: string;
  schoolName?: string;
  slides: [
    TitleLessonSlide,
    WarmupLessonSlide,
    WorkedExampleLessonSlide,
    GuidedPracticeLessonSlide,
    WhiteboardChallengeLessonSlide,
    ExitTicketLessonSlide,
  ];
}

export interface LessonDeckEdits {
  titles: Partial<Record<LessonSlideId, string>>;
  prompts: Partial<Record<LessonSlideId, string>>;
}

export const EMPTY_LESSON_DECK_EDITS: LessonDeckEdits = {
  titles: {},
  prompts: {},
};

export const NIE_REFLECTION_STARTERS: readonly [string, string, string] = [
  'Today I learned about...',
  'I can use this in real life when...',
  'One thing I want to practice more is...',
];

const VISUAL_MANIPULATIVE_LABELS: Record<QuestionVisual['type'], string> = {
  'place-value-chart': 'Interactive Place-Value Chart',
  'area-model': 'Interactive Area Model Grid',
  'decimal-grid-100': 'Interactive 100-Square Decimal Grid',
  'part-whole-bond': 'Interactive Part-Whole Number Bond',
  'venn-diagram': 'Interactive Venn Diagram Sorter',
  'integer-counters': 'Interactive Positive & Negative Counters',
  'protractor-angle': 'Interactive 360° Protractor & Angle Rays',
  'number-line': 'Interactive Number Line Explorer',
  'dot-array': 'Interactive Pattern Dot Array',
  'fraction-bar': 'Interactive Fraction Bar Wall',
  'decimal-place-value': 'Interactive Decimal Place-Value Board',
  'composite-grid': 'Interactive Area & Perimeter Grid',
  timeline: 'Interactive Elapsed-Time Line',
  'shape-geometry': 'Interactive 2D Shape & Symmetry Board',
  'compass-grid': 'Interactive Compass & Island Grid',
  'isometric-cubes': 'Interactive 3D Unit Cube Builder',
  'cartesian-q1': 'Interactive First-Quadrant Coordinate Plane',
  'bar-chart': 'Interactive Bar Chart Builder',
  'line-graph': 'Interactive Line Graph Plotter',
  'carroll-diagram': 'Interactive Carroll Diagram Sorter',
  'likelihood-scale': 'Interactive Probability Likelihood Scale',
  'fraction-model': 'Interactive Fraction Bar Wall',
  'mvr-money': 'Interactive Money Counter',
  'cartesian-4q': 'Interactive 4-Quadrant Coordinate Plane',
  'double-number-line': 'Interactive Ratio & Percentage Double Number Line',
  'solid-net': 'Interactive 3D Solid & 2D Net Explorer',
  'prism-3d': 'Interactive 3D Prism Volume Explorer',
  'displacement-cylinder': 'Interactive Water Displacement Cylinder',
  'pie-chart': 'Interactive Pie Chart & Sector Angle Explorer',
};

const IRREGULAR_THIRD_PERSON: Record<string, string> = {
  has: 'have',
  does: 'do',
  goes: 'go',
  is: 'be',
};

const NON_VERB_S_WORDS = new Set([
  'this',
  'its',
  'yes',
  'us',
  'as',
  'plus',
  'less',
  'across',
  'class',
  'process',
  'progress',
  'axis',
  'basis',
]);

export function normalizeQuestionKey(q: QuestionItem): string {
  return JSON.stringify({
    prompt: q.prompt.trim().toLowerCase().replace(/\s+/g, ' '),
    dhivehiText: q.dhivehiText ?? null,
    visual: q.visual ?? null,
  });
}

function toBaseVerbWord(rawWord: string): { word: string; wasThirdPerson: boolean } {
  const match = rawWord.match(/^([A-Za-z]+)([^A-Za-z]*)$/);
  if (!match) {
    return { word: rawWord, wasThirdPerson: false };
  }
  const letters = match[1];
  const trailing = match[2];
  const lower = letters.toLowerCase();

  if (lower in IRREGULAR_THIRD_PERSON) {
    return {
      word: `${IRREGULAR_THIRD_PERSON[lower]}${trailing}`,
      wasThirdPerson: true,
    };
  }

  if (NON_VERB_S_WORDS.has(lower) || lower.length <= 3) {
    return { word: `${lower}${trailing}`, wasThirdPerson: false };
  }

  if (lower.endsWith('ies') && lower.length > 4) {
    return {
      word: `${lower.slice(0, -3)}y${trailing}`,
      wasThirdPerson: true,
    };
  }

  if (
    lower.endsWith('sses') ||
    lower.endsWith('shes') ||
    lower.endsWith('ches') ||
    lower.endsWith('xes')
  ) {
    return {
      word: `${lower.slice(0, -2)}${trailing}`,
      wasThirdPerson: true,
    };
  }

  if (lower.endsWith('s') && !lower.endsWith('ss') && !lower.endsWith('us') && !lower.endsWith('is')) {
    return {
      word: `${lower.slice(0, -1)}${trailing}`,
      wasThirdPerson: true,
    };
  }

  return { word: `${lower}${trailing}`, wasThirdPerson: false };
}

/**
 * Audited map of 3rd-person singular curriculum action verbs that can appear
 * after `"and"` or `","` in NIE outcomes/indicators, ensuring plural nouns
 * (like `procedures`, `solutions`, `triangles`, `decimals`, `words`) are never mutated.
 */
const COORDINATED_THIRD_PERSON_VERBS: Record<string, string> = {
  adds: 'add',
  analyses: 'analyse',
  analyzes: 'analyze',
  applies: 'apply',
  arranges: 'arrange',
  brainstorms: 'brainstorm',
  builds: 'build',
  calculates: 'calculate',
  checks: 'check',
  chooses: 'choose',
  classifies: 'classify',
  collects: 'collect',
  compares: 'compare',
  completes: 'complete',
  considers: 'consider',
  constructs: 'construct',
  continues: 'continue',
  converts: 'convert',
  counts: 'count',
  creates: 'create',
  demonstrates: 'demonstrate',
  describes: 'describe',
  determines: 'determine',
  develops: 'develop',
  discovers: 'discover',
  discusses: 'discuss',
  displays: 'display',
  divides: 'divide',
  draws: 'draw',
  emphasizes: 'emphasize',
  estimates: 'estimate',
  evaluates: 'evaluate',
  explains: 'explain',
  explores: 'explore',
  expresses: 'express',
  extends: 'extend',
  extracts: 'extract',
  finds: 'find',
  follows: 'follow',
  gathers: 'gather',
  gives: 'give',
  groups: 'group',
  identifies: 'identify',
  interprets: 'interpret',
  investigates: 'investigate',
  justifies: 'justify',
  labels: 'label',
  locates: 'locate',
  makes: 'make',
  measures: 'measure',
  multiplies: 'multiply',
  names: 'name',
  orders: 'order',
  organises: 'organise',
  organizes: 'organize',
  performs: 'perform',
  places: 'place',
  plans: 'plan',
  plays: 'play',
  plots: 'plot',
  predicts: 'predict',
  prepares: 'prepare',
  reads: 'read',
  recognises: 'recognise',
  recognizes: 'recognize',
  records: 'record',
  reflects: 'reflect',
  relates: 'relate',
  represents: 'represent',
  rounds: 'round',
  selects: 'select',
  shows: 'show',
  simplifies: 'simplify',
  solves: 'solve',
  sorts: 'sort',
  states: 'state',
  subtracts: 'subtract',
  tells: 'tell',
  uses: 'use',
  verifies: 'verify',
  writes: 'write',
};

function normalizeClauseToInfinitive(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  const tokens = trimmed.split(' ');
  const first = toBaseVerbWord(tokens[0]);
  tokens[0] = first.word;

  // If the syllabus sentence used 3rd-person singular (e.g. "Identifies the patterns of number names and writes..."),
  // convert coordinated curriculum action verbs after "and" or "," across the main clause
  // while leaving plural nouns ("procedures", "triangles", "words") and "Eg:" examples untouched.
  if (first.wasThirdPerson) {
    for (let i = 1; i < tokens.length; i++) {
      const curr = tokens[i];
      if (/^\(?eg[:.]/i.test(curr) || /^e\.g\./i.test(curr)) {
        break;
      }
      const prev = tokens[i - 1];
      const prevLower = prev.toLowerCase();
      if (prev.endsWith(',') || prevLower === 'and' || prevLower === 'or') {
        const match = curr.match(/^([A-Za-z]+)([^A-Za-z]*)$/);
        if (!match) continue;
        const lower = match[1].toLowerCase();
        const trailing = match[2];
        if (lower in COORDINATED_THIRD_PERSON_VERBS) {
          tokens[i] = `${COORDINATED_THIRD_PERSON_VERBS[lower]}${trailing}`;
        } else if (lower === 'models' && i <= 2) {
          // "Represents, models and compares..." / "Expresses and models..." (verb, not "cards, models and number lines")
          tokens[i] = `model${trailing}`;
        }
      }
    }
  }

  return tokens.join(' ').replace(/\.+$/, '');
}

/**
 * Converts an official NIE outcomeText into a student-friendly "We are learning to..." statement.
 */
export function toStudentLearningIntention(outcomeText: string): string {
  const normalized = normalizeClauseToInfinitive(outcomeText);
  if (!normalized) {
    return 'We are learning to apply key mathematical strategies accurately.';
  }
  return `We are learning to ${normalized}.`;
}

/**
 * Converts official NIE syllabus indicators into up to 4 concise "I can..." success criteria bullets.
 */
export function buildSuccessCriteria(outcome: SyllabusOutcome): string[] {
  const source = outcome.indicators.slice(0, 4);
  if (source.length === 0) {
    return [
      `I can explain the key ideas in ${outcome.shortTitle.toLowerCase()}.`,
      'I can show my working steps clearly and check my answer.',
      'I can apply this skill to real-life Maldivian problems.',
    ];
  }

  return source.map((ind) => {
    const normalized = normalizeClauseToInfinitive(ind.text);
    return `I can ${normalized}.`;
  });
}

function buildConfig(
  outcome: SyllabusOutcome,
  tier: DifficultyTier,
  questionCount: 4 | 6,
  seed: string,
  schoolName?: string,
): WorksheetConfig {
  return {
    outcomeCode: outcome.code,
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: schoolName?.trim() || 'FAEC',
  };
}

function generatePool(
  outcome: SyllabusOutcome,
  tier: DifficultyTier,
  questionCount: 4 | 6,
  seed: string,
  schoolName?: string,
): GeneratedWorksheet {
  const ws = generateWorksheet(
    buildConfig(outcome, tier, questionCount, seed, schoolName),
    outcome,
  );
  if (!ws || ws.questions.length === 0) {
    throw new Error(
      `No registered generator found for NIE outcome "${outcome.code}".`,
    );
  }
  return ws;
}

function ensureWorkingSteps(
  question: QuestionItem,
  outcome: SyllabusOutcome,
): string[] {
  if (question.workingSteps && question.workingSteps.length > 0) {
    return question.workingSteps.map((s) => s.trim()).filter(Boolean);
  }
  return [
    `Identify the key numbers and conditions in the ${outcome.shortTitle.toLowerCase()} problem.`,
    `Apply the ${outcome.shortTitle.toLowerCase()} strategy step by step to get ${question.answer}.`,
  ];
}

function inferManipulativeLabel(
  question: QuestionItem,
  outcome: SyllabusOutcome,
): string {
  if (question.visual) {
    return VISUAL_MANIPULATIVE_LABELS[question.visual.type];
  }
  if (outcome.visuals.length > 0) {
    const firstKey = outcome.visuals[0] as QuestionVisual['type'];
    if (firstKey in VISUAL_MANIPULATIVE_LABELS) {
      return VISUAL_MANIPULATIVE_LABELS[firstKey];
    }
  }
  return 'Interactive Whiteboard Manipulative';
}

function pickBestQuestion(
  candidates: readonly QuestionItem[],
  usedKeys: ReadonlySet<string>,
  options: {
    preferVisual?: boolean;
    preferConcise?: boolean;
    preferDhivehi?: boolean;
    preferredVisualType?: QuestionVisual['type'];
    avoidVisualType?: QuestionVisual['type'];
  } = {},
): QuestionItem {
  const scored = candidates.map((q, index) => {
    const key = normalizeQuestionKey(q);
    let score = 0;

    if (!usedKeys.has(key)) score += 100;
    if (options.preferVisual && q.visual) score += 80;
    if (options.preferDhivehi && q.dhivehiText) score += 55;
    if (
      options.preferredVisualType &&
      q.visual?.type === options.preferredVisualType
    ) {
      score += 20;
    }
    if (options.avoidVisualType && q.visual?.type === options.avoidVisualType) {
      score -= 10;
    }
    if (q.workingSteps && q.workingSteps.length >= 2) {
      score += 8;
    }
    if (options.preferConcise) {
      // Favor crisp back-row-readable prompts for multi-card slides
      score -= Math.min(35, Math.floor(q.prompt.length / 12));
    }

    return { q, score, index };
  });

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored[0].q;
}

function formatIndicatorsForNotes(outcome: SyllabusOutcome): string {
  if (outcome.indicators.length === 0) return '';
  return outcome.indicators
    .map((ind) => `- ${ind.code}: ${ind.text}`)
    .join('\n');
}

function buildGuidedPracticeNotes(
  outcome: SyllabusOutcome,
  question: QuestionItem,
  steps: readonly string[],
): string {
  const lines = [
    `WE DO (Guided Practice) - ${outcome.code}: ${outcome.shortTitle}`,
    'Invite students to guide each step aloud before toggling Reveal Solution.',
    '',
    'Problem:',
    question.prompt,
  ];
  if (question.dhivehiText) {
    lines.push(`Dhivehi text: ${question.dhivehiText}`);
  }
  lines.push(
    '',
    'Guided Steps:',
    ...steps.map((s, idx) => `${idx + 1}. ${s}`),
    '',
    `Final Answer: ${question.answer}`,
  );
  return lines.join('\n');
}

function buildPreviewQuestion(
  outcome: SyllabusOutcome,
  tier: DifficultyTier,
  slotId: string,
  prompt: string,
  answer: string,
  workingSteps?: string[],
): QuestionItem {
  return {
    id: `preview-${outcome.code}-${tier}-${slotId}`,
    number: 1,
    prompt,
    answer,
    workingSteps,
  };
}

function buildComingSoonLessonDeck(
  outcome: SyllabusOutcome,
  normSeed: string,
  trimmedSchool?: string,
): LessonDeck {
  const learningIntention = toStudentLearningIntention(outcome.outcomeText);
  const successCriteria = buildSuccessCriteria(outcome);
  const indicatorBlock = formatIndicatorsForNotes(outcome);

  const slide1: TitleLessonSlide = {
    id: 'slide-1',
    slideNumber: 1,
    navLabel: 'Title',
    phaseLabel: 'Launch',
    kind: 'title',
    title: outcome.shortTitle,
    subtitle: `Grade ${outcome.grade} · ${outcome.strandName} · ${outcome.code}`,
    schoolName: trimmedSchool,
    learningIntention,
    successCriteria,
    speakerNotes: [
      `LAUNCH & LEARNING INTENTION - ${outcome.code} (Grade ${outcome.grade}, ${outcome.strandName})`,
      `Sub-strand: ${outcome.subStrand}`,
      '',
      `Learning Intention: ${learningIntention}`,
      '',
      'NIE Curriculum Indicators:',
      indicatorBlock,
      '',
      'Status: Procedural generator coming soon (metadata preview deck).',
    ].join('\n'),
  };

  const warmupQ1 = buildPreviewQuestion(
    outcome,
    'support',
    'w1',
    `Warm-up preview for ${outcome.code}: ${outcome.tierSummary.support}`,
    'Generator coming soon',
  );
  const warmupQ2 = buildPreviewQuestion(
    outcome,
    'support',
    'w2',
    `Discuss with your partner: ${outcome.indicators[0]?.text ?? outcome.outcomeText}`,
    'Generator coming soon',
  );

  const slide2: WarmupLessonSlide = {
    id: 'slide-2',
    slideNumber: 2,
    navLabel: 'Warm-Up',
    phaseLabel: 'Starter',
    kind: 'warmup',
    title: 'Warm-Up Starter',
    prompt: 'Procedural starter questions for this outcome are coming soon.',
    questions: [warmupQ1, warmupQ2],
    speakerNotes: `WARM-UP PREVIEW - ${outcome.code}\nSupport focus: ${outcome.tierSummary.support}`,
  };

  const workedQ = buildPreviewQuestion(
    outcome,
    'core',
    'ido',
    `Core focus for ${outcome.code}: ${outcome.tierSummary.core}`,
    'Generator coming soon',
    [
      `Review key indicator: ${outcome.indicators[0]?.text ?? outcome.outcomeText}`,
      `Apply ${outcome.shortTitle} strategy clearly step by step.`,
    ],
  );

  const slide3: WorkedExampleLessonSlide = {
    id: 'slide-3',
    slideNumber: 3,
    navLabel: 'I Do',
    phaseLabel: 'I Do',
    kind: 'worked-example',
    title: 'Concept & Worked Example (I Do)',
    prompt: workedQ.prompt,
    question: workedQ,
    steps: workedQ.workingSteps ?? [],
    speakerNotes: `I DO PREVIEW - ${outcome.code}: ${outcome.shortTitle}\nCore focus: ${outcome.tierSummary.core}`,
  };

  const guidedQ = buildPreviewQuestion(
    outcome,
    'core',
    'wedo',
    `Guided practice preview for ${outcome.code}: ${outcome.shortTitle}`,
    'Generator coming soon',
    [`Model ${outcome.shortTitle} together as a class.`],
  );

  const slide4: GuidedPracticeLessonSlide = {
    id: 'slide-4',
    slideNumber: 4,
    navLabel: 'We Do',
    phaseLabel: 'We Do',
    kind: 'guided-practice',
    title: 'Guided Practice (We Do)',
    prompt: guidedQ.prompt,
    question: guidedQ,
    steps: guidedQ.workingSteps ?? [],
    manipulativeLabel: inferManipulativeLabel(guidedQ, outcome),
    rerollCount: 0,
    speakerNotes: `WE DO PREVIEW - ${outcome.code}: ${outcome.shortTitle}`,
  };

  const slide5: WhiteboardChallengeLessonSlide = {
    id: 'slide-5',
    slideNumber: 5,
    navLabel: 'You Do',
    phaseLabel: 'You Do',
    kind: 'whiteboard-challenge',
    title: 'Mini-Whiteboard Challenge (You Do)',
    prompt: 'Differentiation tier overview (live generator coming soon).',
    tiers: {
      support: buildPreviewQuestion(
        outcome,
        'support',
        'sup',
        outcome.tierSummary.support,
        'Coming soon',
      ),
      core: buildPreviewQuestion(
        outcome,
        'core',
        'core',
        outcome.tierSummary.core,
        'Coming soon',
      ),
      challenge: buildPreviewQuestion(
        outcome,
        'challenge',
        'chal',
        outcome.tierSummary.challenge,
        'Coming soon',
      ),
    },
    speakerNotes: `YOU DO PREVIEW - ${outcome.code}\nSupport: ${outcome.tierSummary.support}\nCore: ${outcome.tierSummary.core}\nChallenge: ${outcome.tierSummary.challenge}`,
  };

  const exitQ = buildPreviewQuestion(
    outcome,
    'core',
    'exit',
    `Exit reflection for ${outcome.code}: Explain one key idea from ${outcome.shortTitle}.`,
    'Teacher review',
  );

  const slide6: ExitTicketLessonSlide = {
    id: 'slide-6',
    slideNumber: 6,
    navLabel: 'Exit Ticket',
    phaseLabel: 'Reflect',
    kind: 'exit-ticket',
    title: 'Exit Ticket & NIE Reflection',
    prompt: exitQ.prompt,
    exitQuestion: exitQ,
    reflectionStarters: NIE_REFLECTION_STARTERS,
    mpsPrompt:
      'Explain one strategy you used today and how you checked that your answer was reasonable.',
    speakerNotes: `EXIT TICKET PREVIEW - ${outcome.code}: ${outcome.shortTitle}`,
  };

  return {
    outcome,
    seed: normSeed,
    schoolName: trimmedSchool,
    slides: [slide1, slide2, slide3, slide4, slide5, slide6],
  };
}

/**
 * Deterministically generates a fresh Guided Practice (Slide 4) Core question
 * without altering Slides 1, 2, 3, 5, or 6.
 */
export function rerollGuidedPracticeQuestion(
  outcome: SyllabusOutcome,
  seed: string,
  rerollCount: number,
  excludePrompts: ReadonlySet<string>,
  schoolName?: string,
  avoidVisualType?: QuestionVisual['type'],
): {
  question: QuestionItem;
  steps: string[];
  manipulativeLabel: string;
  speakerNotes: string;
} {
  const normSeed = normalizeSeed(seed);
  if (!hasGenerator(outcome.code)) {
    const previewQ = buildPreviewQuestion(
      outcome,
      'core',
      `wedo-${rerollCount}`,
      `Guided practice preview for ${outcome.code}: ${outcome.shortTitle}`,
      'Generator coming soon',
      [`Model ${outcome.shortTitle} together as a class.`],
    );
    const steps = previewQ.workingSteps ?? [];
    return {
      question: previewQ,
      steps,
      manipulativeLabel: inferManipulativeLabel(previewQ, outcome),
      speakerNotes: buildGuidedPracticeNotes(outcome, previewQ, steps),
    };
  }
  const subSeed = `${normSeed}-WEDO-${rerollCount}`;
  const pool = generatePool(outcome, 'core', 6, subSeed, schoolName);

  const chosen = pickBestQuestion(pool.questions, excludePrompts, {
    preferVisual: true,
    avoidVisualType,
  });
  const steps = ensureWorkingSteps(chosen, outcome);

  return {
    question: chosen,
    steps,
    manipulativeLabel: inferManipulativeLabel(chosen, outcome),
    speakerNotes: buildGuidedPracticeNotes(outcome, chosen, steps),
  };
}

/**
 * Deterministically generates a complete 6-slide NIE "I Do, We Do, You Do"
 * interactive Lesson Deck for any of the 68 syllabus outcomes.
 */
export function generateLessonDeck(
  outcome: SyllabusOutcome,
  seed: string,
  schoolName?: string,
): LessonDeck {
  const normSeed = normalizeSeed(seed);
  const trimmedSchool = schoolName?.trim() || undefined;
  if (!hasGenerator(outcome.code)) {
    return buildComingSoonLessonDeck(outcome, normSeed, trimmedSchool);
  }
  const usedPrompts = new Set<string>();
  let hasShownDhivehi = false;

  // -------------------------------------------------------------------------
  // Slide 1: Title & Learning Intention
  // -------------------------------------------------------------------------
  const learningIntention = toStudentLearningIntention(outcome.outcomeText);
  const successCriteria = buildSuccessCriteria(outcome);
  const indicatorBlock = formatIndicatorsForNotes(outcome);

  const slide1: TitleLessonSlide = {
    id: 'slide-1',
    slideNumber: 1,
    navLabel: 'Title',
    phaseLabel: 'Launch',
    kind: 'title',
    title: outcome.shortTitle,
    subtitle: `Grade ${outcome.grade} · ${outcome.strandName} · ${outcome.code}`,
    schoolName: trimmedSchool,
    learningIntention,
    successCriteria,
    speakerNotes: [
      `LAUNCH & LEARNING INTENTION - ${outcome.code} (Grade ${outcome.grade}, ${outcome.strandName})`,
      `Sub-strand: ${outcome.subStrand}`,
      '',
      `Learning Intention: ${learningIntention}`,
      '',
      'NIE Curriculum Indicators:',
      indicatorBlock,
      '',
      'Differentiation Focus:',
      `- Support: ${outcome.tierSummary.support}`,
      `- Core: ${outcome.tierSummary.core}`,
      `- Challenge: ${outcome.tierSummary.challenge}`,
    ].join('\n'),
  };

  // -------------------------------------------------------------------------
  // Slide 2: Warm-Up Starter (2 Support questions)
  // -------------------------------------------------------------------------
  const warmupPool = generatePool(
    outcome,
    'support',
    6,
    `${normSeed}-WARMUP`,
    trimmedSchool,
  );
  const warmupQ1 = pickBestQuestion(warmupPool.questions, usedPrompts, {
    preferConcise: true,
    preferDhivehi: true,
  });
  usedPrompts.add(normalizeQuestionKey(warmupQ1));
  if (warmupQ1.dhivehiText) hasShownDhivehi = true;

  const warmupQ2 = pickBestQuestion(warmupPool.questions, usedPrompts, {
    preferConcise: true,
    preferVisual: !warmupQ1.visual,
  });
  usedPrompts.add(normalizeQuestionKey(warmupQ2));
  if (warmupQ2.dhivehiText) hasShownDhivehi = true;

  const slide2: WarmupLessonSlide = {
    id: 'slide-2',
    slideNumber: 2,
    navLabel: 'Warm-Up',
    phaseLabel: 'Starter',
    kind: 'warmup',
    title: 'Warm-Up Starter',
    prompt: 'Try both starter questions with your partner before we check together.',
    questions: [warmupQ1, warmupQ2],
    speakerNotes: [
      `WARM-UP STARTER (3-5 mins) - ${outcome.code}`,
      'Give pairs 2 minutes on mini-whiteboards or notebooks, then reveal answers one by one.',
      '',
      `Question 1: ${warmupQ1.prompt}`,
      ...(warmupQ1.dhivehiText ? [`Dhivehi: ${warmupQ1.dhivehiText}`] : []),
      `Answer 1: ${warmupQ1.answer}`,
      '',
      `Question 2: ${warmupQ2.prompt}`,
      ...(warmupQ2.dhivehiText ? [`Dhivehi: ${warmupQ2.dhivehiText}`] : []),
      `Answer 2: ${warmupQ2.answer}`,
    ].join('\n'),
  };

  // -------------------------------------------------------------------------
  // Slide 3: Concept & Worked Example ("I Do")
  // -------------------------------------------------------------------------
  const idoPool = generatePool(
    outcome,
    'core',
    6,
    `${normSeed}-IDO`,
    trimmedSchool,
  );
  const workedQ = pickBestQuestion(idoPool.questions, usedPrompts, {
    preferVisual: true,
  });
  usedPrompts.add(normalizeQuestionKey(workedQ));
  if (workedQ.dhivehiText) hasShownDhivehi = true;

  const workedSteps = ensureWorkingSteps(workedQ, outcome);

  const slide3: WorkedExampleLessonSlide = {
    id: 'slide-3',
    slideNumber: 3,
    navLabel: 'I Do',
    phaseLabel: 'I Do',
    kind: 'worked-example',
    title: 'Concept & Worked Example (I Do)',
    prompt: workedQ.prompt,
    question: workedQ,
    steps: workedSteps,
    speakerNotes: [
      `I DO (Teacher Modeling) - ${outcome.code}: ${outcome.shortTitle}`,
      'Press Spacebar or click Next Step to walk through one step at a time while narrating your thinking.',
      '',
      `Worked Problem: ${workedQ.prompt}`,
      ...(workedQ.dhivehiText ? [`Dhivehi: ${workedQ.dhivehiText}`] : []),
      '',
      'Step-by-Step Solution:',
      ...workedSteps.map((s, idx) => `${idx + 1}. ${s}`),
      '',
      `Final Answer: ${workedQ.answer}`,
      '',
      'Aligned Indicators:',
      indicatorBlock,
    ].join('\n'),
  };

  // -------------------------------------------------------------------------
  // Slide 4: Guided Practice ("We Do")
  // -------------------------------------------------------------------------
  const guided = rerollGuidedPracticeQuestion(
    outcome,
    normSeed,
    0,
    usedPrompts,
    trimmedSchool,
    workedQ.visual?.type,
  );
  usedPrompts.add(normalizeQuestionKey(guided.question));
  if (guided.question.dhivehiText) hasShownDhivehi = true;

  const slide4: GuidedPracticeLessonSlide = {
    id: 'slide-4',
    slideNumber: 4,
    navLabel: 'We Do',
    phaseLabel: 'We Do',
    kind: 'guided-practice',
    title: 'Guided Practice (We Do)',
    prompt: guided.question.prompt,
    question: guided.question,
    steps: guided.steps,
    manipulativeLabel: guided.manipulativeLabel,
    rerollCount: 0,
    speakerNotes: guided.speakerNotes,
  };

  // -------------------------------------------------------------------------
  // Slide 5: Mini-Whiteboard Challenge ("You Do" — 3 Differentiated Tiers)
  // -------------------------------------------------------------------------
  const supPool = generatePool(
    outcome,
    'support',
    6,
    `${normSeed}-YOUDO-SUP`,
    trimmedSchool,
  );
  const corePool = generatePool(
    outcome,
    'core',
    6,
    `${normSeed}-YOUDO-CORE`,
    trimmedSchool,
  );
  const chalPool = generatePool(
    outcome,
    'challenge',
    6,
    `${normSeed}-YOUDO-CHAL`,
    trimmedSchool,
  );

  const tierSupport = pickBestQuestion(supPool.questions, usedPrompts, {
    preferConcise: true,
    preferDhivehi: !hasShownDhivehi,
  });
  usedPrompts.add(normalizeQuestionKey(tierSupport));
  if (tierSupport.dhivehiText) hasShownDhivehi = true;

  const tierCore = pickBestQuestion(corePool.questions, usedPrompts, {
    preferConcise: true,
    preferDhivehi: !hasShownDhivehi,
  });
  usedPrompts.add(normalizeQuestionKey(tierCore));
  if (tierCore.dhivehiText) hasShownDhivehi = true;

  const tierChallenge = pickBestQuestion(chalPool.questions, usedPrompts, {
    preferConcise: true,
  });
  usedPrompts.add(normalizeQuestionKey(tierChallenge));

  const slide5: WhiteboardChallengeLessonSlide = {
    id: 'slide-5',
    slideNumber: 5,
    navLabel: 'You Do',
    phaseLabel: 'You Do',
    kind: 'whiteboard-challenge',
    title: 'Mini-Whiteboard Challenge (You Do)',
    prompt: 'Pick your challenge card, solve on your mini-whiteboard, and show on 3-2-1.',
    tiers: {
      support: tierSupport,
      core: tierCore,
      challenge: tierChallenge,
    },
    speakerNotes: [
      `YOU DO (Mini-Whiteboard Challenge) - ${outcome.code}`,
      'Start the 2-minute or 3-minute countdown timer. Ask students to hold boards up together before revealing answers.',
      '',
      `Support Answer: ${tierSupport.answer}`,
      ...(tierSupport.dhivehiText ? [`  Dhivehi: ${tierSupport.dhivehiText}`] : []),
      `Core Answer: ${tierCore.answer}`,
      ...(tierCore.dhivehiText ? [`  Dhivehi: ${tierCore.dhivehiText}`] : []),
      `Challenge Answer: ${tierChallenge.answer}`,
      ...(tierChallenge.dhivehiText ? [`  Dhivehi: ${tierChallenge.dhivehiText}`] : []),
    ].join('\n'),
  };

  // -------------------------------------------------------------------------
  // Slide 6: Exit Ticket & NIE Reflection
  // -------------------------------------------------------------------------
  const exitPool = generatePool(
    outcome,
    'core',
    4,
    `${normSeed}-EXIT`,
    trimmedSchool,
  );
  const exitQ = pickBestQuestion(exitPool.questions, usedPrompts, {
    preferConcise: true,
  });
  const mpsPrompt =
    exitPool.mpsPrompts[0] ??
    'Explain one strategy you used today and how you checked that your answer was reasonable.';

  const slide6: ExitTicketLessonSlide = {
    id: 'slide-6',
    slideNumber: 6,
    navLabel: 'Exit Ticket',
    phaseLabel: 'Reflect',
    kind: 'exit-ticket',
    title: 'Exit Ticket & NIE Reflection',
    prompt: exitQ.prompt,
    exitQuestion: exitQ,
    reflectionStarters: NIE_REFLECTION_STARTERS,
    mpsPrompt,
    speakerNotes: [
      `EXIT TICKET & NIE REFLECTION - ${outcome.code}`,
      'Collect quick exit slips or scan mini-whiteboards to group students for tomorrow.',
      '',
      `Exit Ticket Prompt: ${exitQ.prompt}`,
      ...(exitQ.dhivehiText ? [`Dhivehi: ${exitQ.dhivehiText}`] : []),
      `Expected Answer: ${exitQ.answer}`,
      '',
      `NIE Process Skill Discussion Prompt: ${mpsPrompt}`,
    ].join('\n'),
  };

  return {
    outcome,
    seed: normSeed,
    schoolName: trimmedSchool,
    slides: [slide1, slide2, slide3, slide4, slide5, slide6],
  };
}

/**
 * Applies inline teacher title and prompt edits cleanly across the 6-slide deck,
 * keeping both the live presenter and PowerPoint (.pptx) exporter in sync.
 */
export function applyLessonDeckEdits(
  deck: LessonDeck,
  edits: LessonDeckEdits,
): LessonDeck {
  const hasTitles = Object.keys(edits.titles).length > 0;
  const hasPrompts = Object.keys(edits.prompts).length > 0;
  if (!hasTitles && !hasPrompts) {
    return deck;
  }

  const [s1, s2, s3, s4, s5, s6] = deck.slides;

  const nextS1: TitleLessonSlide = {
    ...s1,
    title: edits.titles['slide-1'] ?? s1.title,
    learningIntention: edits.prompts['slide-1'] ?? s1.learningIntention,
  };

  const nextS2: WarmupLessonSlide = {
    ...s2,
    title: edits.titles['slide-2'] ?? s2.title,
    prompt: edits.prompts['slide-2'] ?? s2.prompt,
  };

  const nextS3Prompt = edits.prompts['slide-3'] ?? s3.prompt;
  const nextS3: WorkedExampleLessonSlide = {
    ...s3,
    title: edits.titles['slide-3'] ?? s3.title,
    prompt: nextS3Prompt,
    question:
      nextS3Prompt !== s3.question.prompt
        ? { ...s3.question, prompt: nextS3Prompt }
        : s3.question,
  };

  const nextS4Prompt = edits.prompts['slide-4'] ?? s4.prompt;
  const nextS4: GuidedPracticeLessonSlide = {
    ...s4,
    title: edits.titles['slide-4'] ?? s4.title,
    prompt: nextS4Prompt,
    question:
      nextS4Prompt !== s4.question.prompt
        ? { ...s4.question, prompt: nextS4Prompt }
        : s4.question,
  };

  const nextS5: WhiteboardChallengeLessonSlide = {
    ...s5,
    title: edits.titles['slide-5'] ?? s5.title,
    prompt: edits.prompts['slide-5'] ?? s5.prompt,
  };

  const nextS6Prompt = edits.prompts['slide-6'] ?? s6.prompt;
  const nextS6: ExitTicketLessonSlide = {
    ...s6,
    title: edits.titles['slide-6'] ?? s6.title,
    prompt: nextS6Prompt,
    exitQuestion:
      nextS6Prompt !== s6.exitQuestion.prompt
        ? { ...s6.exitQuestion, prompt: nextS6Prompt }
        : s6.exitQuestion,
  };

  return {
    ...deck,
    slides: [nextS1, nextS2, nextS3, nextS4, nextS5, nextS6],
  };
}
