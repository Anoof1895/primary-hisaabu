import { describe, expect, it } from 'vitest';
import {
  buildExportFilename,
  buildMarkbookCsv,
  buildMarkbookWorkbook,
  colIndexToExcelLetter,
  parseMarkbookBackup,
  serializeMarkbookBackup,
} from './markbookExport';
import { createSample4BClass } from './markbookStorage';
import type { MarkbookClass, MarkbookStore } from './markbookTypes';

describe('markbookExport', () => {
  it('converts 0-based column indices to Excel letters accurately', () => {
    expect(colIndexToExcelLetter(0)).toBe('A');
    expect(colIndexToExcelLetter(2)).toBe('C');
    expect(colIndexToExcelLetter(11)).toBe('L');
    expect(colIndexToExcelLetter(25)).toBe('Z');
    expect(colIndexToExcelLetter(26)).toBe('AA');
  });

  it('produces Marks and Summary sheets with live SUM, COUNT, ROUND, and AVERAGE Excel formulas', () => {
    const cls: MarkbookClass = {
      id: 'cls-4b',
      title: 'Mental Maths',
      className: '4B',
      grade: 4,
      tests: [
        { id: 't1', label: '1', maxMarks: 10 },
        { id: 't2', label: '2', maxMarks: 10 },
        { id: 't3', label: '3', maxMarks: 10 },
      ],
      students: [
        { id: 's1', rollNo: 1, name: 'Aishath Zoya', scores: { t1: 10, t2: 9, t3: 10 } },
        { id: 's2', rollNo: 2, name: 'Mariyam Laila', scores: { t1: 8, t2: null, t3: 7 } },
        { id: 's3', rollNo: 3, name: 'Ahmed Rayaan', scores: { t1: 4, t2: 3, t3: 4 } },
      ],
      updatedAt: '2026-01-01T00:00:00Z',
    };

    expect(buildExportFilename(cls, 'xlsx')).toBe('Mental_Maths_4B_Marks.xlsx');

    const wb = buildMarkbookWorkbook(cls);
    expect(wb.SheetNames).toEqual(['Marks', 'Summary']);

    const marks = wb.Sheets['Marks'];
    // Headers on Row 3
    expect(marks['A3']?.v).toBe('No.');
    expect(marks['B3']?.v).toBe('Student Name');
    expect(marks['C3']?.v).toBe('1');
    expect(marks['F3']?.v).toBe('Total Marks');
    expect(marks['G3']?.v).toBe('Tests Attended');
    expect(marks['H3']?.v).toBe('Avg (Attended)');
    expect(marks['I3']?.v).toBe('%');

    // Marks out of row on Row 4
    expect(marks['B4']?.v).toBe('Marks out of');
    expect(marks['C4']?.v).toBe(10);
    expect(marks['F4']?.f).toBe('SUM(C4:E4)');

    // Student 2 (Row 6) has an absence '-' in Test 2 (D6)
    expect(marks['D6']?.v).toBe('-');
    expect(marks['F6']?.f).toBe('SUM(C6:E6)');
    expect(marks['F6']?.v).toBe(15);
    expect(marks['G6']?.f).toBe('COUNT(C6:E6)');
    expect(marks['G6']?.v).toBe(2);
    expect(marks['H6']?.f).toBe('IF(G6>0, ROUND(F6/G6, 1), 0)');
    expect(marks['H6']?.v).toBe(7.5);
    expect(marks['I6']?.f).toContain('SUMIF(C6:E6');

    // Bottom Class Average row (Row 8)
    expect(marks['B8']?.v).toBe('Class Average');
    expect(marks['C8']?.f).toBe('IF(COUNT(C5:C7)>0, ROUND(AVERAGE(C5:C7), 1), 0)');

    // Summary sheet includes Per-Test Statistics and Tier Breakdown
    const summary = wb.Sheets['Summary'];
    const summaryValues = Object.values(summary)
      .filter((cell) => cell && typeof cell === 'object' && 'v' in cell)
      .map((cell) => String((cell as { v: unknown }).v));
    expect(summaryValues).toContain('Per-Test Statistics');
    expect(summaryValues).toContain('Tier Breakdown');
    expect(summaryValues).toContain('Support');
    expect(summaryValues).toContain('Core');
    expect(summaryValues).toContain('Challenge');
  });

  it('builds valid CSV and round-trips JSON backups cleanly', () => {
    const sample = createSample4BClass();
    const csv = buildMarkbookCsv(sample);
    expect(csv).toContain('Student Name');
    expect(csv).toContain('Marks out of');
    expect(csv).toContain('Aishath Zoya');
    expect(csv).toContain(',-,');

    const store: MarkbookStore = {
      version: 1,
      activeClassId: sample.id,
      classes: [sample],
    };
    const json = serializeMarkbookBackup(store);
    const restored = parseMarkbookBackup(json);
    expect(restored.classes).toHaveLength(1);
    expect(restored.classes[0].className).toBe('4B');
    expect(restored.classes[0].students).toHaveLength(sample.students.length);

    expect(() => parseMarkbookBackup('{bad json')).toThrow(/not valid JSON/i);
  });
});
