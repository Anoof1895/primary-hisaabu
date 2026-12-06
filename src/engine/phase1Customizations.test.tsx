import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AnswerKeyPage } from '../components/AnswerKeyPage';
import { StudentWorksheetPage } from '../components/StudentWorksheetPage';
import { TeachWorkspace } from '../components/teach/TeachWorkspace';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../data/syllabus';
import { generateWorksheet } from './generators/registry';
import {
  computeClassSummary,
  DEFAULT_GRADING_BANDS,
  getTierForPercentage,
  sanitizeGradingBands,
} from './markbookCalc';
import { buildMarkbookCsv, buildMarkbookWorkbook } from './markbookExport';
import { createSample4BClass } from './markbookStorage';
import {
  countActivePaperCustomizations,
  DEFAULT_PAPER_OPTIONS,
  sanitizePaperOptions,
} from './paperOptions';
import { finalizeQuestionList } from './questionCustomization';

describe('Phase 1 Customizability & Laptop UX', () => {
  it('sanitizes new PaperOptions fields, clamps startNumber 1..50, and counts customizations', () => {
    const cleanLow = sanitizePaperOptions({
      showTopicTitle: false,
      showGradeLabel: false,
      showNameAndClass: false,
      startNumber: 0,
    });
    expect(cleanLow.showTopicTitle).toBe(false);
    expect(cleanLow.showGradeLabel).toBe(false);
    expect(cleanLow.showNameAndClass).toBe(false);
    expect(cleanLow.startNumber).toBe(1);
    expect(countActivePaperCustomizations(cleanLow)).toBe(3);

    const cleanHigh = sanitizePaperOptions({ startNumber: 99 });
    expect(cleanHigh.startNumber).toBe(50);
    expect(countActivePaperCustomizations(cleanHigh)).toBe(1);
  });

  it('hides Student Sheet header elements when OFF, keeps Answer Key header intact, and syncs Remove Question + startNumber', () => {
    const outcome = getOutcomeByCode('NAN404')!;
    const base = generateWorksheet(
      {
        outcomeCode: 'NAN404',
        tier: 'core',
        questionCount: 4,
        seed: 'MV-4K9P',
        includeAnswerKey: true,
        includeMpsReflection: false,
        schoolName: 'FAEC',
      },
      outcome,
    )!;

    const { worksheet: trimmed } = finalizeQuestionList(
      base,
      new Set([1]),
      7,
    );
    expect(trimmed.questions.map((q) => q.number)).toEqual([7, 8, 9]);

    const options = {
      ...DEFAULT_PAPER_OPTIONS,
      showTopicTitle: false,
      showGradeLabel: false,
      showNameAndClass: false,
      startNumber: 7,
    };

    const { container } = render(
      <div>
        <StudentWorksheetPage
          worksheet={trimmed}
          paperOptions={options}
          onRemoveQuestion={() => {}}
          canRemoveQuestion={true}
        />
        <AnswerKeyPage worksheet={trimmed} paperOptions={options} />
      </div>,
    );

    const studentSheet = container.querySelector(
      `article[aria-label="Student Worksheet ${outcome.code}"]`,
    )!;
    // Student sheet has no header when title, grade, and name/class are all OFF
    expect(studentSheet.querySelector('header')).toBeNull();
    expect(studentSheet.textContent).not.toContain('Name:');
    expect(studentSheet.textContent).toContain('7.');
    expect(studentSheet.textContent).toContain('9.');

    // Answer Key keeps its full header and synced question numbers (7, 8, 9)
    const answerSheet = container.querySelector(
      `article[aria-label="Teacher Answer Key ${outcome.code}"]`,
    )!;
    expect(answerSheet.querySelector('header')).not.toBeNull();
    expect(answerSheet.textContent).toContain('Teacher Answer Key');
    expect(answerSheet.textContent).toContain('Question 7');
    expect(answerSheet.textContent).toContain('Question 9');
    expect(answerSheet.textContent).toContain('3 questions');
  });

  it('disables Remove Question button when only 1 question remains', () => {
    const outcome = getOutcomeByCode('NAN404')!;
    const base = generateWorksheet(
      {
        outcomeCode: 'NAN404',
        tier: 'core',
        questionCount: 4,
        seed: 'MV-4K9P',
        includeAnswerKey: false,
        includeMpsReflection: false,
        schoolName: 'FAEC',
      },
      outcome,
    )!;
    const { worksheet: oneLeft } = finalizeQuestionList(
      base,
      new Set([1, 2, 3]),
      1,
    );
    expect(oneLeft.questions).toHaveLength(1);

    render(
      <StudentWorksheetPage
        worksheet={oneLeft}
        onRemoveQuestion={() => {}}
        canRemoveQuestion={false}
      />,
    );
    const removeBtn = screen.getByRole('button', { name: 'Remove question 1' });
    expect(removeBtn).toBeDisabled();
  });

  it('applies custom Markbook GradingBands and hides Tier column in CSV & Excel Summary when OFF', () => {
    expect(sanitizeGradingBands({ supportMaxPct: 90, challengeMinPct: 40 })).toEqual({
      supportMaxPct: 90,
      challengeMinPct: 91,
      showTierColumn: true,
    });

    const customBands = {
      supportMaxPct: 40,
      challengeMinPct: 90,
      showTierColumn: true,
    };
    expect(getTierForPercentage(39, customBands)).toBe('Support');
    expect(getTierForPercentage(40, customBands)).toBe('Core');
    expect(getTierForPercentage(89, customBands)).toBe('Core');
    expect(getTierForPercentage(90, customBands)).toBe('Challenge');

    const cls = createSample4BClass();
    const summaryDefault = computeClassSummary(cls, DEFAULT_GRADING_BANDS);
    const summaryCustom = computeClassSummary(cls, customBands);
    expect(
      summaryDefault.tierCounts.Support +
        summaryDefault.tierCounts.Core +
        summaryDefault.tierCounts.Challenge +
        summaryDefault.tierCounts.Unassessed,
    ).toBe(cls.students.length);
    expect(
      summaryCustom.tierCounts.Support +
        summaryCustom.tierCounts.Core +
        summaryCustom.tierCounts.Challenge +
        summaryCustom.tierCounts.Unassessed,
    ).toBe(cls.students.length);

    // Tier hidden in both CSV and Excel Summary when showTierColumn is false
    const hiddenTierBands = { ...customBands, showTierColumn: false };
    const csv = buildMarkbookCsv(cls, hiddenTierBands);
    expect(csv.split('\r\n')[0]).not.toContain('Tier');

    const wb = buildMarkbookWorkbook(cls, hiddenTierBands);
    const summaryVals = Object.values(wb.Sheets['Summary'])
      .filter((c) => c && typeof c === 'object' && 'v' in c)
      .map((c) => String((c as { v: unknown }).v));
    expect(summaryVals).not.toContain('Tier Breakdown');
  });

  it('hides Speaker Notes and Filmstrip when a Manipulative Lab is open in TeachWorkspace and restores them on Back to Slide', () => {
    const outcome = getOutcomeByCode('NAF414')!;
    render(
      <TeachWorkspace
        grade={4}
        onGradeChange={() => {}}
        strandId="ALL"
        onStrandChange={() => {}}
        searchQuery=""
        onSearchChange={() => {}}
        outcomes={SYLLABUS_OUTCOMES.filter((o) => o.grade === 4)}
        selectedOutcome={outcome}
        onSelectOutcome={() => {}}
        seed="MV-4K9P"
        onSeedChange={() => {}}
        onRegenerateSeed={() => {}}
        schoolName="FAEC"
        initialLabId="fraction-wall"
      />,
    );

    // Lab is open -> Filmstrip & Speaker Notes are hidden
    expect(screen.queryByTestId('slide-filmstrip')).toBeNull();
    expect(screen.queryByTestId('teacher-speaker-notes-bar')).toBeNull();
    expect(screen.getByTestId('manipulative-host')).toBeInTheDocument();

    // Clicking Back to Slide restores both immediately
    fireEvent.click(screen.getByTestId('manipulative-back-to-slide'));
    expect(screen.getByTestId('slide-filmstrip')).toBeInTheDocument();
    expect(screen.getByTestId('teacher-speaker-notes-bar')).toBeInTheDocument();
  });
});
