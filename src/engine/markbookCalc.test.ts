import { describe, expect, it } from 'vitest';
import {
  computeClassSummary,
  computeStudentStats,
  computeTestStats,
  getEffectiveCellFlag,
  getScoreAnomaly,
  getTierForPercentage,
  parseBulkStudentNames,
  parseScoreInput,
} from './markbookCalc';
import type { MarkbookClass, MarkbookStudent, MarkbookTest } from './markbookTypes';

const sampleTests: MarkbookTest[] = [
  { id: 't1', label: '1', maxMarks: 10 },
  { id: 't2', label: '2', maxMarks: 10 },
  { id: 't3', label: '3', maxMarks: 20 },
];

describe('markbookCalc', () => {
  it('computes exact totals, absence (null) handling, attended averages, percentages, and tiers', () => {
    const student: MarkbookStudent = {
      id: 's1',
      rollNo: 1,
      name: 'Aishath',
      scores: { t1: 8, t2: null, t3: 17 },
    };

    const stats = computeStudentStats(student, sampleTests);
    expect(stats.totalMarks).toBe(25);
    expect(stats.testsAttempted).toBe(2);
    expect(stats.maxPossibleAttended).toBe(30); // 10 + 20 (t2 absent excluded)
    expect(stats.avgAttended).toBe(12.5); // 25 / 2
    expect(stats.percentage).toBe(83.3); // 25 / 30 * 100 rounded to 1 decimal
    expect(stats.tier).toBe('Core');
  });

  it('handles all-absent student cleanly without NaN or divide-by-zero', () => {
    const student: MarkbookStudent = {
      id: 's-empty',
      rollNo: 2,
      name: 'Ahmed',
      scores: { t1: null, t2: null, t3: null },
    };

    const stats = computeStudentStats(student, sampleTests);
    expect(stats.totalMarks).toBe(0);
    expect(stats.testsAttempted).toBe(0);
    expect(stats.maxPossibleAttended).toBe(0);
    expect(stats.avgAttended).toBeNull();
    expect(stats.percentage).toBeNull();
    expect(stats.tier).toBeNull();
  });

  it('enforces exact tier cutoffs (<50% Support, 50%-84.9% Core, >=85% Challenge)', () => {
    expect(getTierForPercentage(null)).toBeNull();
    expect(getTierForPercentage(0)).toBe('Support');
    expect(getTierForPercentage(49.9)).toBe('Support');
    expect(getTierForPercentage(50)).toBe('Core');
    expect(getTierForPercentage(84.9)).toBe('Core');
    expect(getTierForPercentage(85)).toBe('Challenge');
    expect(getTierForPercentage(100)).toBe('Challenge');
  });

  it('computes per-test attendedCount, classAvg, highest, and lowest ignoring null absences', () => {
    const students: MarkbookStudent[] = [
      { id: 's1', rollNo: 1, name: 'Aishath', scores: { t1: 10, t2: null, t3: 18 } },
      { id: 's2', rollNo: 2, name: 'Mariyam', scores: { t1: 7, t2: 6, t3: null } },
      { id: 's3', rollNo: 3, name: 'Ahmed', scores: { t1: 4, t2: null, t3: 11 } },
    ];

    const t1Stats = computeTestStats(students, sampleTests[0]);
    expect(t1Stats).toEqual({
      attendedCount: 3,
      classAvg: 7,
      highest: 10,
      lowest: 4,
    });

    const t2Stats = computeTestStats(students, sampleTests[1]);
    expect(t2Stats).toEqual({
      attendedCount: 1,
      classAvg: 6,
      highest: 6,
      lowest: 6,
    });
  });

  it('detects out-of-range anomalies (< 0 or > maxMarks) and honors Mark Verified overrides', () => {
    expect(getScoreAnomaly(null, 10)).toBeNull();
    expect(getScoreAnomaly(0, 10)).toBeNull();
    expect(getScoreAnomaly(10, 10)).toBeNull();
    expect(getScoreAnomaly(-1, 10)).toMatch(/below 0/i);
    expect(getScoreAnomaly(12, 10)).toMatch(/exceeds max marks \(10\)/i);

    const student: MarkbookStudent = {
      id: 's1',
      rollNo: 1,
      name: 'Ibrahim',
      scores: { t1: 12, t2: 8, t3: 15 },
    };

    const flagBefore = getEffectiveCellFlag(student, sampleTests[0]);
    expect(flagBefore).not.toBeNull();
    expect(flagBefore?.source).toBe('anomaly');

    const verifiedStudent: MarkbookStudent = {
      ...student,
      verified: { t1: true },
    };
    expect(getEffectiveCellFlag(verifiedStudent, sampleTests[0])).toBeNull();
  });

  it('aggregates class summary tier counts, flagged counts, and parses score/bulk inputs', () => {
    const cls: MarkbookClass = {
      id: 'c1',
      title: 'Mental Maths',
      className: '4B',
      grade: 4,
      tests: sampleTests,
      students: [
        { id: 's1', rollNo: 1, name: 'Aishath', scores: { t1: 10, t2: 9, t3: 19 } }, // 95% Challenge
        { id: 's2', rollNo: 2, name: 'Mariyam', scores: { t1: 7, t2: 6, t3: 13 } }, // 65% Core
        {
          id: 's3',
          rollNo: 3,
          name: 'Ahmed',
          scores: { t1: 12, t2: 2, t3: 4 }, // 45% Support + 1 out-of-range cell (12 > 10)
        },
      ],
      updatedAt: '2026-01-01T00:00:00Z',
    };

    const summary = computeClassSummary(cls);
    expect(summary.tierCounts).toEqual({
      Support: 1,
      Core: 1,
      Challenge: 1,
      Unassessed: 0,
    });
    expect(summary.flaggedCount).toBe(1);

    expect(parseScoreInput('')).toBeNull();
    expect(parseScoreInput('-')).toBeNull();
    expect(parseScoreInput('8.5')).toBe(8.5);
    expect(parseScoreInput('abc')).toBe('invalid');

    expect(
      parseBulkStudentNames('1. Aishath Zoya\n02) Mariyam Laila\n  \n3 - Ahmed Rayaan'),
    ).toEqual(['Aishath Zoya', 'Mariyam Laila', 'Ahmed Rayaan']);
  });
});
