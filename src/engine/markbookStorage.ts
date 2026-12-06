import {
  DEFAULT_GRADING_BANDS,
  sanitizeGradingBands,
} from './markbookCalc';
import type {
  GradingBands,
  MarkbookClass,
  MarkbookGrade,
  MarkbookStore,
  MarkbookStudent,
  MarkbookTest,
} from './markbookTypes';

export const MARKBOOK_STORAGE_KEY = 'primary-hisaabu:markbook:v1';
export const MARKBOOK_GRADING_BANDS_KEY =
  'primary-hisaabu:markbook-grading:v1';

let idCounter = 0;

export function createMarkbookId(prefix: string): string {
  idCounter += 1;
  const randomPart = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${idCounter}-${randomPart}`;
}

export function createDefaultTests(
  count = 10,
  defaultMaxMarks = 10,
): MarkbookTest[] {
  const safeCount = Math.max(1, Math.min(30, Math.round(count)));
  const safeMax =
    Number.isFinite(defaultMaxMarks) && defaultMaxMarks > 0
      ? defaultMaxMarks
      : 10;
  return Array.from({ length: safeCount }, (_, i) => ({
    id: `t-${i + 1}`,
    label: String(i + 1),
    maxMarks: safeMax,
  }));
}

export function createBlankClass(params: {
  title?: string;
  className: string;
  grade: MarkbookGrade;
  testCount?: number;
  defaultMaxMarks?: number;
}): MarkbookClass {
  const tests = createDefaultTests(
    params.testCount ?? 10,
    params.defaultMaxMarks ?? 10,
  );
  return {
    id: createMarkbookId('cls'),
    title: params.title?.trim() || 'Mental Maths',
    className: params.className.trim() || '4A',
    grade: params.grade,
    tests,
    students: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Realistic sample 4B Mental Maths class using Maldivian student names,
 * mixed Support / Core / Challenge performance, and '-' (null) absences.
 */
export function createSample4BClass(): MarkbookClass {
  const tests = createDefaultTests(10, 10);
  const sampleRows: ReadonlyArray<{
    name: string;
    scores: ReadonlyArray<number | null>;
  }> = [
    { name: 'Aishath Zoya', scores: [9, 10, 9, 10, 8, 10, 9, 10, 9, 10] },
    { name: 'Mariyam Laila', scores: [8, 7, 8, null, 7, 8, 9, 7, 8, 8] },
    { name: 'Ahmed Rayaan', scores: [5, 4, 3, 5, null, 4, 5, 4, 3, 4] },
    { name: 'Ibrahim Zahil', scores: [7, 8, 6, 7, 8, 7, null, 8, 7, 8] },
    { name: 'Fathimath Haifa', scores: [10, 9, 10, 9, 10, 9, 10, 9, 10, 9] },
    { name: 'Ali Nihad', scores: [6, 5, 7, 6, 5, 6, 7, 6, 5, 6] },
    { name: 'Amina Shaffa', scores: [9, 9, 8, 10, 9, null, 9, 8, 9, 10] },
    { name: 'Hassan Yoosuf', scores: [4, 3, null, 5, 4, 4, 3, 5, 4, 4] },
    { name: 'Khadheeja Hana', scores: [7, 7, 8, 6, 7, 8, 7, 7, 8, 7] },
    { name: 'Mohamed Ayan', scores: [8, 9, 7, 8, 8, 9, 8, 7, 8, 9] },
    { name: 'Aminath Reeva', scores: [3, 4, 4, 5, 3, null, 4, 3, 4, 5] },
    { name: 'Hussain Ziyan', scores: [6, 7, 6, 8, 7, 6, 7, 6, null, 7] },
  ];

  const students: MarkbookStudent[] = sampleRows.map((row, idx) => {
    const scores: Record<string, number | null> = {};
    tests.forEach((test, tIdx) => {
      scores[test.id] = row.scores[tIdx] ?? null;
    });
    return {
      id: `sample-4b-s-${idx + 1}`,
      rollNo: idx + 1,
      name: row.name,
      scores,
    };
  });

  return {
    id: 'sample-4b-mental-maths',
    title: 'Mental Maths',
    className: '4B',
    grade: 4,
    tests,
    students,
    updatedAt: new Date().toISOString(),
  };
}

function sanitizeTests(raw: unknown): MarkbookTest[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return createDefaultTests(10, 10);
  }
  const tests: MarkbookTest[] = [];
  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id
        : `t-${idx + 1}`;
    const label =
      typeof obj.label === 'string' && obj.label.trim().length > 0
        ? obj.label.trim()
        : String(idx + 1);
    const maxMarks =
      typeof obj.maxMarks === 'number' &&
      Number.isFinite(obj.maxMarks) &&
      obj.maxMarks > 0
        ? obj.maxMarks
        : 10;
    tests.push({ id, label, maxMarks });
  });
  return tests.length > 0 ? tests : createDefaultTests(10, 10);
}

function sanitizeStudents(
  raw: unknown,
  tests: readonly MarkbookTest[],
): MarkbookStudent[] {
  if (!Array.isArray(raw)) return [];
  const validTestIds = new Set(tests.map((t) => t.id));
  const students: MarkbookStudent[] = [];

  raw.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const obj = item as Record<string, unknown>;
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id
        : createMarkbookId('stu');
    const name = typeof obj.name === 'string' ? obj.name : '';
    const scores: Record<string, number | null> = {};
    const rawScores =
      obj.scores && typeof obj.scores === 'object'
        ? (obj.scores as Record<string, unknown>)
        : {};

    for (const test of tests) {
      const val = rawScores[test.id];
      scores[test.id] =
        typeof val === 'number' && Number.isFinite(val) ? val : null;
    }

    let flagged: Record<string, string> | undefined;
    if (obj.flagged && typeof obj.flagged === 'object') {
      const rawFlagged = obj.flagged as Record<string, unknown>;
      const cleaned: Record<string, string> = {};
      for (const [key, val] of Object.entries(rawFlagged)) {
        if (validTestIds.has(key) && typeof val === 'string' && val.trim()) {
          cleaned[key] = val.trim();
        }
      }
      if (Object.keys(cleaned).length > 0) flagged = cleaned;
    }

    let verified: Record<string, true> | undefined;
    if (obj.verified && typeof obj.verified === 'object') {
      const rawVerified = obj.verified as Record<string, unknown>;
      const cleaned: Record<string, true> = {};
      for (const [key, val] of Object.entries(rawVerified)) {
        if (validTestIds.has(key) && val === true) {
          cleaned[key] = true;
        }
      }
      if (Object.keys(cleaned).length > 0) verified = cleaned;
    }

    students.push({
      id,
      rollNo: idx + 1,
      name,
      scores,
      ...(flagged ? { flagged } : {}),
      ...(verified ? { verified } : {}),
    });
  });

  return students;
}

export function sanitizeMarkbookClass(raw: unknown): MarkbookClass | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const tests = sanitizeTests(obj.tests);
  const students = sanitizeStudents(obj.students, tests);
  const grade: MarkbookGrade = obj.grade === 6 ? 6 : obj.grade === 5 ? 5 : 4;
  return {
    id:
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id
        : createMarkbookId('cls'),
    title:
      typeof obj.title === 'string' && obj.title.trim().length > 0
        ? obj.title.trim()
        : 'Mental Maths',
    className:
      typeof obj.className === 'string' && obj.className.trim().length > 0
        ? obj.className.trim()
        : '4B',
    grade,
    tests,
    students,
    updatedAt:
      typeof obj.updatedAt === 'string'
        ? obj.updatedAt
        : new Date().toISOString(),
  };
}

export function sanitizeMarkbookStore(raw: unknown): MarkbookStore | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.classes)) return null;

  const classes: MarkbookClass[] = [];
  for (const item of obj.classes) {
    const clean = sanitizeMarkbookClass(item);
    if (clean) classes.push(clean);
  }
  if (classes.length === 0) return null;

  const activeExists =
    typeof obj.activeClassId === 'string' &&
    classes.some((c) => c.id === obj.activeClassId);

  return {
    version: 1,
    activeClassId: activeExists ? (obj.activeClassId as string) : classes[0].id,
    classes,
  };
}

export function createInitialMarkbookStore(): MarkbookStore {
  const sample = createSample4BClass();
  return {
    version: 1,
    activeClassId: sample.id,
    classes: [sample],
  };
}

export function loadMarkbookStore(): MarkbookStore {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createInitialMarkbookStore();
  }
  try {
    const raw = window.localStorage.getItem(MARKBOOK_STORAGE_KEY);
    if (!raw) return createInitialMarkbookStore();
    const parsed = sanitizeMarkbookStore(JSON.parse(raw));
    return parsed ?? createInitialMarkbookStore();
  } catch {
    return createInitialMarkbookStore();
  }
}

export function saveMarkbookStore(store: MarkbookStore): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(MARKBOOK_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function loadGradingBands(): GradingBands {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_GRADING_BANDS };
  }
  try {
    const raw = window.localStorage.getItem(MARKBOOK_GRADING_BANDS_KEY);
    if (!raw) return { ...DEFAULT_GRADING_BANDS };
    return sanitizeGradingBands(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_GRADING_BANDS };
  }
}

export function saveGradingBands(bands: GradingBands): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      MARKBOOK_GRADING_BANDS_KEY,
      JSON.stringify(sanitizeGradingBands(bands)),
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}
