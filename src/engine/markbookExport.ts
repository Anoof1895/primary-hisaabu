import * as XLSX from 'xlsx';
import {
  computeClassSummary,
  DEFAULT_GRADING_BANDS,
  sanitizeGradingBands,
} from './markbookCalc';
import { sanitizeMarkbookStore } from './markbookStorage';
import type {
  GradingBands,
  MarkbookClass,
  MarkbookStore,
} from './markbookTypes';

/**
 * Converts a 0-based column index into an Excel column letter (0 -> A, 25 -> Z, 26 -> AA).
 */
export function colIndexToExcelLetter(colIdx: number): string {
  let index = colIdx;
  let result = '';
  while (index >= 0) {
    result = String.fromCharCode((index % 26) + 65) + result;
    index = Math.floor(index / 26) - 1;
  }
  return result;
}

export function sanitizeFilenameSegment(raw: string, fallback: string): string {
  const cleaned = raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.length > 0 ? cleaned : fallback;
}

export function buildExportFilename(
  cls: MarkbookClass,
  extension: 'xlsx' | 'csv',
): string {
  const titlePart = sanitizeFilenameSegment(cls.title, 'Markbook');
  const classPart = sanitizeFilenameSegment(cls.className, 'Class');
  return `${titlePart}_${classPart}_Marks.${extension}`;
}

/**
 * Builds a 2-sheet SheetJS workbook:
 * 1. `Marks`: Title, note, headers, `Marks out of` row, student rows with LIVE Excel formulas
 *    (`=SUM(...)`, `=COUNT(...)`, `=IF(..., ROUND(..., 1), 0)`), and bottom `Class Average` row.
 * 2. `Summary`: Per-test statistics (`Attended`, `Class Avg`, `Highest`, `Lowest`) and Tier breakdown.
 */
export function buildMarkbookWorkbook(
  cls: MarkbookClass,
  bands: GradingBands = DEFAULT_GRADING_BANDS,
): XLSX.WorkBook {
  const safeBands = sanitizeGradingBands(bands);
  const summary = computeClassSummary(cls, safeBands);
  const testCount = cls.tests.length;
  const studentCount = cls.students.length;

  // Column indices (0-based):
  // 0: A (No.)
  // 1: B (Student Name)
  // 2 .. 2 + testCount - 1: Tests 1..N
  // 2 + testCount: Total Marks
  // 3 + testCount: Tests Attended
  // 4 + testCount: Avg (Attended)
  // 5 + testCount: %
  const firstTestColIdx = 2;
  const lastTestColIdx = 2 + testCount - 1;
  const totalColIdx = 2 + testCount;
  const attendedColIdx = 3 + testCount;
  const avgColIdx = 4 + testCount;
  const pctColIdx = 5 + testCount;

  const firstTestCol = colIndexToExcelLetter(firstTestColIdx);
  const lastTestCol = colIndexToExcelLetter(lastTestColIdx);
  const totalCol = colIndexToExcelLetter(totalColIdx);
  const attendedCol = colIndexToExcelLetter(attendedColIdx);
  const avgCol = colIndexToExcelLetter(avgColIdx);
  const pctCol = colIndexToExcelLetter(pctColIdx);

  const marksSheet: XLSX.WorkSheet = {};

  const setCell = (
    rowIdx0: number,
    colIdx0: number,
    cell: XLSX.CellObject,
  ) => {
    const addr = `${colIndexToExcelLetter(colIdx0)}${rowIdx0 + 1}`;
    marksSheet[addr] = cell;
  };

  // Row 1 (index 0): Title
  setCell(0, 0, {
    t: 's',
    v: `${cls.title} - Class ${cls.className} (Grade ${cls.grade})`,
  });

  // Row 2 (index 1): Absence note
  setCell(1, 0, {
    t: 's',
    v: "'-' indicates absent / not attempted",
  });

  // Row 3 (index 2): Column headers
  setCell(2, 0, { t: 's', v: 'No.' });
  setCell(2, 1, { t: 's', v: 'Student Name' });
  cls.tests.forEach((test, idx) => {
    setCell(2, firstTestColIdx + idx, { t: 's', v: test.label });
  });
  setCell(2, totalColIdx, { t: 's', v: 'Total Marks' });
  setCell(2, attendedColIdx, { t: 's', v: 'Tests Attended' });
  setCell(2, avgColIdx, { t: 's', v: 'Avg (Attended)' });
  setCell(2, pctColIdx, { t: 's', v: '%' });

  // Row 4 (index 3): Marks out of row
  const totalMaxPossible = cls.tests.reduce((acc, t) => acc + t.maxMarks, 0);
  setCell(3, 0, { t: 's', v: '' });
  setCell(3, 1, { t: 's', v: 'Marks out of' });
  cls.tests.forEach((test, idx) => {
    setCell(3, firstTestColIdx + idx, { t: 'n', v: test.maxMarks });
  });
  setCell(3, totalColIdx, {
    t: 'n',
    f: `SUM(${firstTestCol}4:${lastTestCol}4)`,
    v: totalMaxPossible,
  });
  setCell(3, attendedColIdx, { t: 'n', v: testCount });
  setCell(3, avgColIdx, { t: 's', v: '' });
  setCell(3, pctColIdx, { t: 's', v: '' });

  // Rows 5 .. 4 + studentCount: Student rows with live Excel formulas
  cls.students.forEach((student, idx) => {
    const r0 = 4 + idx; // 0-based row index
    const r = r0 + 1; // 1-based Excel row number
    const stats = summary.studentStatsById[student.id];

    setCell(r0, 0, { t: 'n', v: student.rollNo });
    setCell(r0, 1, { t: 's', v: student.name });

    cls.tests.forEach((test, tIdx) => {
      const score = student.scores[test.id];
      if (typeof score === 'number' && Number.isFinite(score)) {
        setCell(r0, firstTestColIdx + tIdx, { t: 'n', v: score });
      } else {
        setCell(r0, firstTestColIdx + tIdx, { t: 's', v: '-' });
      }
    });

    // Live Total Marks formula: SUM ignores text '-' cells
    setCell(r0, totalColIdx, {
      t: 'n',
      f: `SUM(${firstTestCol}${r}:${lastTestCol}${r})`,
      v: stats?.totalMarks ?? 0,
    });

    // Live Tests Attended formula: COUNT counts numeric cells only
    setCell(r0, attendedColIdx, {
      t: 'n',
      f: `COUNT(${firstTestCol}${r}:${lastTestCol}${r})`,
      v: stats?.testsAttempted ?? 0,
    });

    // Live Avg (Attended) formula
    setCell(r0, avgColIdx, {
      t: 'n',
      f: `IF(${attendedCol}${r}>0, ROUND(${totalCol}${r}/${attendedCol}${r}, 1), 0)`,
      v: stats?.avgAttended ?? 0,
    });

    // Live % formula using SUMIF over attempted tests' max marks in row 4
    setCell(r0, pctColIdx, {
      t: 'n',
      f: `IF(SUMIF(${firstTestCol}${r}:${lastTestCol}${r}, ">=0", $${firstTestCol}$4:$${lastTestCol}$4)>0, ROUND(${totalCol}${r}/SUMIF(${firstTestCol}${r}:${lastTestCol}${r}, ">=0", $${firstTestCol}$4:$${lastTestCol}$4)*100, 1), 0)`,
      v: stats?.percentage ?? 0,
    });
  });

  // Bottom Row: Class Average
  const avgRow0 = 4 + studentCount;
  const firstStudentExcelRow = 5;
  const lastStudentExcelRow = 4 + studentCount;

  setCell(avgRow0, 0, { t: 's', v: '' });
  setCell(avgRow0, 1, { t: 's', v: 'Class Average' });

  cls.tests.forEach((test, tIdx) => {
    const colLetter = colIndexToExcelLetter(firstTestColIdx + tIdx);
    const tStats = summary.testStatsById[test.id];
    if (studentCount > 0) {
      setCell(avgRow0, firstTestColIdx + tIdx, {
        t: 'n',
        f: `IF(COUNT(${colLetter}${firstStudentExcelRow}:${colLetter}${lastStudentExcelRow})>0, ROUND(AVERAGE(${colLetter}${firstStudentExcelRow}:${colLetter}${lastStudentExcelRow}), 1), 0)`,
        v: tStats?.classAvg ?? 0,
      });
    } else {
      setCell(avgRow0, firstTestColIdx + tIdx, { t: 'n', v: 0 });
    }
  });

  if (studentCount > 0) {
    const studentStatsList = Object.values(summary.studentStatsById);
    const avgTotal =
      studentStatsList.length > 0
        ? Math.round(
            (studentStatsList.reduce((acc, s) => acc + s.totalMarks, 0) /
              studentStatsList.length) *
              10,
          ) / 10
        : 0;
    const avgAttendedCount =
      studentStatsList.length > 0
        ? Math.round(
            (studentStatsList.reduce((acc, s) => acc + s.testsAttempted, 0) /
              studentStatsList.length) *
              10,
          ) / 10
        : 0;
    const attendedStudents = studentStatsList.filter(
      (s) => s.avgAttended !== null,
    );
    const avgOfAvgs =
      attendedStudents.length > 0
        ? Math.round(
            (attendedStudents.reduce((acc, s) => acc + (s.avgAttended ?? 0), 0) /
              attendedStudents.length) *
              10,
          ) / 10
        : 0;

    setCell(avgRow0, totalColIdx, {
      t: 'n',
      f: `IF(COUNT(${totalCol}${firstStudentExcelRow}:${totalCol}${lastStudentExcelRow})>0, ROUND(AVERAGE(${totalCol}${firstStudentExcelRow}:${totalCol}${lastStudentExcelRow}), 1), 0)`,
      v: avgTotal,
    });
    setCell(avgRow0, attendedColIdx, {
      t: 'n',
      f: `IF(COUNT(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow})>0, ROUND(AVERAGE(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow}), 1), 0)`,
      v: avgAttendedCount,
    });
    setCell(avgRow0, avgColIdx, {
      t: 'n',
      f: `IF(COUNTIF(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow}, ">0")>0, ROUND(AVERAGEIF(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow}, ">0", ${avgCol}${firstStudentExcelRow}:${avgCol}${lastStudentExcelRow}), 1), 0)`,
      v: avgOfAvgs,
    });
    setCell(avgRow0, pctColIdx, {
      t: 'n',
      f: `IF(COUNTIF(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow}, ">0")>0, ROUND(AVERAGEIF(${attendedCol}${firstStudentExcelRow}:${attendedCol}${lastStudentExcelRow}, ">0", ${pctCol}${firstStudentExcelRow}:${pctCol}${lastStudentExcelRow}), 1), 0)`,
      v: summary.overallClassAvgPct ?? 0,
    });
  } else {
    setCell(avgRow0, totalColIdx, { t: 'n', v: 0 });
    setCell(avgRow0, attendedColIdx, { t: 'n', v: 0 });
    setCell(avgRow0, avgColIdx, { t: 'n', v: 0 });
    setCell(avgRow0, pctColIdx, { t: 'n', v: 0 });
  }

  marksSheet['!ref'] = `A1:${pctCol}${avgRow0 + 1}`;
  marksSheet['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: pctColIdx } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: pctColIdx } },
  ];
  marksSheet['!cols'] = [
    { wch: 6 },
    { wch: 24 },
    ...cls.tests.map(() => ({ wch: 8 })),
    { wch: 13 },
    { wch: 15 },
    { wch: 15 },
    { wch: 9 },
  ];

  // Worksheet 2: Summary
  const summaryRows: Array<Array<string | number>> = [
    [`${cls.title} - Class ${cls.className} Summary (Grade ${cls.grade})`],
    [],
    ['Per-Test Statistics'],
    ['Test', 'Max Marks', 'Attended', 'Class Avg', 'Highest', 'Lowest'],
    ...cls.tests.map((test) => {
      const tStats = summary.testStatsById[test.id];
      return [
        test.label,
        test.maxMarks,
        tStats?.attendedCount ?? 0,
        tStats?.classAvg ?? '-',
        tStats?.highest ?? '-',
        tStats?.lowest ?? '-',
      ];
    }),
  ];

  if (safeBands.showTierColumn) {
    const coreUpper = Math.max(
      safeBands.supportMaxPct,
      safeBands.challengeMinPct - 1,
    );
    summaryRows.push(
      [],
      ['Tier Breakdown'],
      ['Tier', 'Score Range', 'Student Count', 'Students'],
      [
        'Support',
        `< ${safeBands.supportMaxPct}%`,
        summary.tierCounts.Support,
        summary.tierStudents.Support.join(', ') || '-',
      ],
      [
        'Core',
        `${safeBands.supportMaxPct}% - ${coreUpper}%`,
        summary.tierCounts.Core,
        summary.tierStudents.Core.join(', ') || '-',
      ],
      [
        'Challenge',
        `>= ${safeBands.challengeMinPct}%`,
        summary.tierCounts.Challenge,
        summary.tierStudents.Challenge.join(', ') || '-',
      ],
    );

    if (summary.tierCounts.Unassessed > 0) {
      summaryRows.push([
        'Not Yet Assessed',
        '0 tests attended',
        summary.tierCounts.Unassessed,
        summary.tierStudents.Unassessed.join(', '),
      ]);
    }
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summaryRows);
  summarySheet['!cols'] = [
    { wch: 18 },
    { wch: 16 },
    { wch: 14 },
    { wch: 48 },
    { wch: 10 },
    { wch: 10 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, marksSheet, 'Marks');
  XLSX.utils.book_append_sheet(wb, summarySheet, 'Summary');

  return wb;
}

export function downloadMarkbookExcel(
  cls: MarkbookClass,
  bands: GradingBands = DEFAULT_GRADING_BANDS,
): void {
  const wb = buildMarkbookWorkbook(cls, bands);
  XLSX.writeFile(wb, buildExportFilename(cls, 'xlsx'));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildMarkbookCsv(
  cls: MarkbookClass,
  bands: GradingBands = DEFAULT_GRADING_BANDS,
): string {
  const safeBands = sanitizeGradingBands(bands);
  const summary = computeClassSummary(cls, safeBands);
  const includeTier = safeBands.showTierColumn;
  const rows: Array<Array<string | number>> = [
    [
      'No.',
      'Student Name',
      ...cls.tests.map((t) => t.label),
      'Total Marks',
      'Tests Attended',
      'Avg (Attended)',
      '%',
      ...(includeTier ? ['Tier'] : []),
    ],
    [
      '',
      'Marks out of',
      ...cls.tests.map((t) => t.maxMarks),
      cls.tests.reduce((acc, t) => acc + t.maxMarks, 0),
      cls.tests.length,
      '',
      '',
      ...(includeTier ? [''] : []),
    ],
    ...cls.students.map((student) => {
      const stats = summary.studentStatsById[student.id];
      return [
        student.rollNo,
        student.name,
        ...cls.tests.map((t) => {
          const val = student.scores[t.id];
          return typeof val === 'number' ? val : '-';
        }),
        stats?.totalMarks ?? 0,
        stats?.testsAttempted ?? 0,
        stats?.avgAttended ?? '-',
        stats?.percentage ?? '-',
        ...(includeTier ? [stats?.tier ?? '-'] : []),
      ];
    }),
  ];

  return rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

function triggerTextDownload(
  content: string,
  filename: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadMarkbookCsv(
  cls: MarkbookClass,
  bands: GradingBands = DEFAULT_GRADING_BANDS,
): void {
  const csv = buildMarkbookCsv(cls, bands);
  triggerTextDownload(
    csv,
    buildExportFilename(cls, 'csv'),
    'text/csv;charset=utf-8',
  );
}

export function serializeMarkbookBackup(store: MarkbookStore): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Primary Hisaabu Markbook',
      ...store,
    },
    null,
    2,
  );
}

export function downloadMarkbookBackupJson(store: MarkbookStore): void {
  const json = serializeMarkbookBackup(store);
  const stamp = new Date().toISOString().slice(0, 10);
  triggerTextDownload(
    json,
    `PrimaryHisaabu_Markbook_Backup_${stamp}.json`,
    'application/json;charset=utf-8',
  );
}

export function parseMarkbookBackup(jsonText: string): MarkbookStore {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }
  const clean = sanitizeMarkbookStore(parsed);
  if (!clean) {
    throw new Error(
      'Backup file does not contain a valid Primary Hisaabu Markbook structure.',
    );
  }
  return clean;
}
