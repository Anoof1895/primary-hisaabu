export type MarkbookGrade = 4 | 5;

export type StudentTier = 'Support' | 'Core' | 'Challenge';

export interface MarkbookTest {
  id: string;
  label: string;
  maxMarks: number;
}

export interface MarkbookStudent {
  id: string;
  rollNo: number;
  name: string;
  /** Map of testId -> numeric score, or null for absent / not attempted ('-') */
  scores: Record<string, number | null>;
  /** Map of testId -> flag reason (e.g. AI OCR uncertainty note) */
  flagged?: Record<string, string>;
  /** Map of testId -> true once teacher clicks "Mark Verified" on an out-of-range score */
  verified?: Record<string, true>;
}

export interface MarkbookClass {
  id: string;
  title: string;
  className: string;
  grade: MarkbookGrade;
  tests: MarkbookTest[];
  students: MarkbookStudent[];
  updatedAt: string;
}

export interface MarkbookStore {
  version: 1;
  activeClassId: string | null;
  classes: MarkbookClass[];
}

export interface CellFlagInfo {
  reason: string;
  source: 'ai' | 'anomaly';
}

export interface StudentStats {
  totalMarks: number;
  testsAttempted: number;
  maxPossibleAttended: number;
  avgAttended: number | null;
  percentage: number | null;
  tier: StudentTier | null;
}

export interface TestStats {
  attendedCount: number;
  classAvg: number | null;
  highest: number | null;
  lowest: number | null;
}

export interface ClassSummary {
  studentStatsById: Record<string, StudentStats>;
  testStatsById: Record<string, TestStats>;
  tierCounts: {
    Support: number;
    Core: number;
    Challenge: number;
    Unassessed: number;
  };
  tierStudents: {
    Support: string[];
    Core: string[];
    Challenge: string[];
    Unassessed: string[];
  };
  flaggedCount: number;
  overallClassAvgPct: number | null;
}
