import { Packer } from 'docx';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import {
  buildLessonPlanDocxFilename,
  buildLessonPlanDocument,
} from './lessonPlanDocx';
import { generateWeeklyLessonPlan } from './lessonPlanGenerator';
import { createDefaultTeacherProfile } from './lessonPlanTypes';

describe('lessonPlanDocx (genuine editable FAEC A4 Landscape Word .docx export)', () => {
  it('builds expected sanitized filename', () => {
    const plan = generateWeeklyLessonPlan({
      grade: 5,
      primaryOutcomeCode: 'MGP531',
      weekNumber: 15,
    });
    expect(buildLessonPlanDocxFilename(plan)).toBe('Week_15_Gr5_Maths_Plan.docx');
  });

  it('generates a valid .docx ZIP archive matching FAEC A4 Landscape template XML', async () => {
    const profile = {
      ...createDefaultTeacherProfile(),
      teacherName: 'Rugiyya Ahmed',
      supervisorName: 'Ismail Naseer',
      supervisorDesignation: 'Leading Teacher',
      year: 2026,
      semester: 2 as const,
    };

    const plan = generateWeeklyLessonPlan({
      grade: 5,
      primaryOutcomeCode: 'MGP531',
      weekNumber: 15,
      dateRange: '15th – 19th November',
      profile,
    });

    plan.days[0].mainBodyActivities =
      'Demonstrate protractor alignment at 60° and 120° on the board.\nPair practice measuring angle cards.';

    const doc = buildLessonPlanDocument(plan);
    const buffer = await Packer.toBuffer(doc);

    // Valid PK ZIP signature
    expect(buffer[0]).toBe(0x50);
    expect(buffer[1]).toBe(0x4b);

    const zip = await JSZip.loadAsync(buffer);
    const docXml = await zip.file('word/document.xml')?.async('string');
    expect(docXml).toBeDefined();

    // A4 Landscape page size (16838 x 11906 twips)
    expect(docXml).toMatch(/w:w="16838"/);
    expect(docXml).toMatch(/w:h="11906"/);
    expect(docXml).toMatch(/w:orient="landscape"/);

    // Typography & standardized FAEC colors
    expect(docXml).toContain('Times New Roman');
    expect(docXml).toContain('D9E2F3');
    expect(docXml).toContain('1F3864');
    expect(docXml).toContain('000000');
    expect(docXml).toContain('D9D9D9');

    // Centered header lines
    expect(docXml).toContain('WEEKLY PLAN 2026');
    expect(docXml).toContain('WEEK 15 (15th – 19th November)');
    expect(docXml).toContain('Semester 2');

    // Metadata & 3-day FAEC schedule headers
    expect(docXml).toContain('Grade: 5');
    expect(docXml).toContain('Subject: Maths');
    expect(docXml).toContain('Teacher: Rugiyya Ahmed');
    expect(docXml).toContain('Supervisor: Ismail Naseer');
    expect(docXml).toContain('Day 1 (period 1&amp;2)');
    expect(docXml).toContain('Day 2 (period 3&amp;4)');
    expect(docXml).toContain('Day 3 (period 5)');

    // Strand / Sub-strand / Outcomes / Activities bold headings
    expect(docXml).toContain('Measurement and Geometry (MG)');
    expect(docXml).toContain('Positions &amp; directions (P)');
    expect(docXml).toContain('MGP531');
    expect(docXml).toContain('We are learning:');
    expect(docXml).toContain('I will be successful if I can:');
    expect(docXml).toContain('Starter (3 minutes)');
    expect(docXml).toContain('Main body (65 minutes)');
    expect(docXml).toContain('Closure (2 minutes)');
    expect(docXml).toContain('Main body (30 minutes)');
    expect(docXml).toContain('Closure (3 minutes)');
    expect(docXml).toContain('Demonstrate protractor alignment at 60°');

    // All 4 Reflection rows
    expect(docXml).toContain('Reflection');
    expect(docXml).toContain('Objectives achieved');
    expect(docXml).toContain('Learning activities effective');
    expect(docXml).toContain('Implemented as per lesson plan');
    expect(docXml).toContain('Strengths and areas for improvement');

    // Bottom FOR SUPERVISORS USE ONLY table
    expect(docXml).toContain('FOR SUPERVISORS USE ONLY');
    expect(docXml).toContain('Ismail Naseer');
    expect(docXml).toContain('Leading Teacher');
    expect(docXml).toContain('Checked Date:');
    expect(docXml).toContain('SUPERVISORS COMMENT');
  });
});
