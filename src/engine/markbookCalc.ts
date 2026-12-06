import type {
  CellFlagInfo,
  ClassSummary,
  GradingBands,
  MarkbookClass,
  MarkbookStudent,
  MarkbookTest,
  StudentStats,
  StudentTier,
  TestStats,
} from './markbookTypes';

export const DEFAULT_GRADING_BANDS: GradingBands = {
  supportMaxPct: 50,
  challengeMinPct: 85,
  showTierColumn: true,
};

/**
 * Sanitizes custom grading bands so supportMaxPct and challengeMinPct are valid
 * integers with 1 <= supportMaxPct < challengeMinPct <= 100.
 */
export function sanitizeGradingBands(raw: unknown): GradingBands {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_GRADING_BANDS };
  }
  const obj = raw as Record<string, unknown>;
  const rawSupport =
    typeof obj.supportMaxPct === 'number' && Number.isFinite(obj.supportMaxPct)
      ? Math.round(obj.supportMaxPct)
      : DEFAULT_GRADING_BANDS.supportMaxPct;
  const rawChallenge =
    typeof obj.challengeMinPct === 'number' &&
    Number.isFinite(obj.challengeMinPct)
      ? Math.round(obj.challengeMinPct)
      : DEFAULT_GRADING_BANDS.challengeMinPct;

  const supportMaxPct = Math.min(99, Math.max(1, rawSupport));
  const challengeMinPct = Math.min(
    100,
    Math.max(supportMaxPct + 1, rawChallenge),
  );
  const showTierColumn =
    typeof obj.showTierColumn === 'boolean'
      ? obj.showTierColumn
      : DEFAULT_GRADING_BANDS.showTierColumn;

  return {
    supportMaxPct,
    challengeMinPct,
    showTierColumn,
  };
}

function roundTo1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundTo2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Checks whether an entered or scanned score is outside [0, maxMarks].
 * Returns a human-readable anomaly reason or null if valid / absent.
 */
export function getScoreAnomaly(
  score: number | null | undefined,
  maxMarks: number,
): string | null {
  if (score === null || score === undefined) return null;
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return 'Invalid numeric score';
  }
  if (score < 0) {
    return `Score (${score}) is below 0`;
  }
  if (score > maxMarks) {
    return `Score (${score}) exceeds max marks (${maxMarks})`;
  }
  return null;
}

/**
 * Returns the active flag/warning for a specific student + test cell.
 * AI flags always show until verified or edited; out-of-range anomalies show
 * unless explicitly marked verified by the teacher (e.g., intentional bonus marks).
 */
export function getEffectiveCellFlag(
  student: MarkbookStudent,
  test: MarkbookTest,
): CellFlagInfo | null {
  const aiReason = student.flagged?.[test.id];
  const score = student.scores[test.id] ?? null;
  const anomaly = getScoreAnomaly(score, test.maxMarks);

  if (aiReason) {
    if (anomaly && !aiReason.toLowerCase().includes('exceed')) {
      return {
        source: 'ai',
        reason: `${aiReason} · ${anomaly}`,
      };
    }
    return {
      source: 'ai',
      reason: aiReason,
    };
  }

  if (anomaly && !student.verified?.[test.id]) {
    return {
      source: 'anomaly',
      reason: anomaly,
    };
  }

  return null;
}

/**
 * Suggested NIE differentiation tier based on attended percentage:
 * Default: Support < 50%, Core 50%–84.9%, Challenge >= 85%.
 */
export function getTierForPercentage(
  percentage: number | null,
  bands: Pick<GradingBands, 'supportMaxPct' | 'challengeMinPct'> = DEFAULT_GRADING_BANDS,
): StudentTier | null {
  if (percentage === null || !Number.isFinite(percentage)) return null;
  if (percentage < bands.supportMaxPct) return 'Support';
  if (percentage < bands.challengeMinPct) return 'Core';
  return 'Challenge';
}

export function computeStudentStats(
  student: MarkbookStudent,
  tests: readonly MarkbookTest[],
  bands: Pick<GradingBands, 'supportMaxPct' | 'challengeMinPct'> = DEFAULT_GRADING_BANDS,
): StudentStats {
  let total = 0;
  let attempted = 0;
  let maxPossibleAttended = 0;

  for (const test of tests) {
    const score = student.scores[test.id];
    if (typeof score === 'number' && Number.isFinite(score)) {
      total += score;
      attempted += 1;
      maxPossibleAttended += test.maxMarks;
    }
  }

  const totalMarks = roundTo2(total);
  const avgAttended = attempted > 0 ? roundTo1(totalMarks / attempted) : null;
  const percentage =
    maxPossibleAttended > 0
      ? roundTo1((totalMarks / maxPossibleAttended) * 100)
      : null;

  return {
    totalMarks,
    testsAttempted: attempted,
    maxPossibleAttended,
    avgAttended,
    percentage,
    tier: getTierForPercentage(percentage, bands),
  };
}

export function computeTestStats(
  students: readonly MarkbookStudent[],
  test: MarkbookTest,
): TestStats {
  const scores: number[] = [];

  for (const student of students) {
    const score = student.scores[test.id];
    if (typeof score === 'number' && Number.isFinite(score)) {
      scores.push(score);
    }
  }

  if (scores.length === 0) {
    return {
      attendedCount: 0,
      classAvg: null,
      highest: null,
      lowest: null,
    };
  }

  let sum = 0;
  let highest = scores[0];
  let lowest = scores[0];
  for (const val of scores) {
    sum += val;
    if (val > highest) highest = val;
    if (val < lowest) lowest = val;
  }

  return {
    attendedCount: scores.length,
    classAvg: roundTo1(sum / scores.length),
    highest,
    lowest,
  };
}

export function computeClassSummary(
  cls: MarkbookClass,
  bands: Pick<GradingBands, 'supportMaxPct' | 'challengeMinPct'> = DEFAULT_GRADING_BANDS,
): ClassSummary {
  const studentStatsById: Record<string, StudentStats> = {};
  const testStatsById: Record<string, TestStats> = {};
  const tierCounts = {
    Support: 0,
    Core: 0,
    Challenge: 0,
    Unassessed: 0,
  };
  const tierStudents = {
    Support: [] as string[],
    Core: [] as string[],
    Challenge: [] as string[],
    Unassessed: [] as string[],
  };

  let flaggedCount = 0;
  let pctSum = 0;
  let pctCount = 0;

  for (const student of cls.students) {
    const stats = computeStudentStats(student, cls.tests, bands);
    studentStatsById[student.id] = stats;

    if (stats.tier) {
      tierCounts[stats.tier] += 1;
      tierStudents[stats.tier].push(student.name || `Student ${student.rollNo}`);
    } else {
      tierCounts.Unassessed += 1;
      tierStudents.Unassessed.push(student.name || `Student ${student.rollNo}`);
    }

    if (stats.percentage !== null) {
      pctSum += stats.percentage;
      pctCount += 1;
    }

    for (const test of cls.tests) {
      if (getEffectiveCellFlag(student, test)) {
        flaggedCount += 1;
      }
    }
  }

  for (const test of cls.tests) {
    testStatsById[test.id] = computeTestStats(cls.students, test);
  }

  return {
    studentStatsById,
    testStatsById,
    tierCounts,
    tierStudents,
    flaggedCount,
    overallClassAvgPct: pctCount > 0 ? roundTo1(pctSum / pctCount) : null,
  };
}

/**
 * Parses a teacher's cell input string:
 * '' or '-' or '—' -> null (absent)
 * valid number -> number
 * anything else -> 'invalid'
 */
export function parseScoreInput(raw: string): number | null | 'invalid' {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '—' || trimmed === '–') {
    return null;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return 'invalid';
  }
  return roundTo2(num);
}

/**
 * Parses a newline-separated list of student names, stripping optional
 * roll numbers like "1. Aishath", "02) Mariyam", or "3 - Ahmed".
 */
export function parseBulkStudentNames(rawText: string): string[] {
  return rawText
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\d+\s*[.)\-:]\s*/, '').trim())
    .filter((name) => name.length > 0);
}

/**
 * Re-indexes student roll numbers sequentially starting from 1.
 */
export function renumberStudents(
  students: readonly MarkbookStudent[],
): MarkbookStudent[] {
  return students.map((student, idx) => ({
    ...student,
    rollNo: idx + 1,
  }));
}
