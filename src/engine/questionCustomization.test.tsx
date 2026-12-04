import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AnswerKeyPage } from '../components/AnswerKeyPage';
import { StudentWorksheetPage } from '../components/StudentWorksheetPage';
import { getOutcomeByCode } from '../data/syllabus';
import { generateWorksheet } from './generators/registry';
import { DEFAULT_PAPER_OPTIONS } from './paperOptions';
import {
  applyQuestionCustomizations,
  generateReplacementQuestion,
} from './questionCustomization';
import type { WorksheetConfig } from './types';

function makeBase(outcomeCode = 'NAN404') {
  const outcome = getOutcomeByCode(outcomeCode);
  if (!outcome) throw new Error(`Missing outcome ${outcomeCode}`);
  const config: WorksheetConfig = {
    outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  const worksheet = generateWorksheet(config, outcome);
  if (!worksheet) throw new Error(`Missing generator ${outcomeCode}`);
  return { outcome, config, worksheet };
}

describe('Per-question swap and inline prompt customization', () => {
  it('swaps a single question deterministically without altering sibling questions and stays synced with Answer Key', () => {
    const { outcome, config, worksheet } = makeBase('NAO409');
    const targetIndex = 2;
    const originalTarget = worksheet.questions[targetIndex];
    const existingPrompts = new Set(
      worksheet.questions.map((q) => q.prompt.trim().replace(/\s+/g, ' ')),
    );

    const replacement = generateReplacementQuestion(
      config,
      outcome,
      targetIndex,
      1,
      existingPrompts,
    );

    expect(replacement).not.toBeNull();
    expect(replacement!.number).toBe(targetIndex + 1);
    expect(replacement!.prompt).not.toBe(originalTarget.prompt);
    expect(existingPrompts.has(replacement!.prompt.trim().replace(/\s+/g, ' '))).toBe(
      false,
    );

    // Deterministic for the same swapCount
    const repeat = generateReplacementQuestion(
      config,
      outcome,
      targetIndex,
      1,
      existingPrompts,
    );
    expect(repeat).toEqual(replacement);

    const customized = applyQuestionCustomizations(
      worksheet,
      { [targetIndex]: replacement! },
      {},
    );

    // Sibling questions are untouched
    for (let i = 0; i < worksheet.questions.length; i += 1) {
      if (i === targetIndex) {
        expect(customized.questions[i].prompt).toBe(replacement!.prompt);
        expect(customized.questions[i].answer).toBe(replacement!.answer);
      } else {
        expect(customized.questions[i]).toEqual(worksheet.questions[i]);
      }
    }

    // AnswerKeyPage renders the updated answer and total marks
    const expectedTotalMarks = customized.questions.reduce(
      (sum, q) => sum + (q.marks ?? 1),
      0,
    );
    render(
      <AnswerKeyPage
        worksheet={customized}
        paperOptions={DEFAULT_PAPER_OPTIONS}
      />,
    );
    expect(screen.getByText(replacement!.answer)).toBeInTheDocument();
    expect(
      screen.getByText(
        `${customized.questions.length} questions · ${expectedTotalMarks} marks`,
      ),
    ).toBeInTheDocument();
  });

  it('supports inline question prompt editing with screen textarea, print mirror, Done, and Reset', () => {
    const { worksheet } = makeBase('NAN404');
    const handleEdit = vi.fn();
    const handleReset = vi.fn();
    const handleSwap = vi.fn();

    const { container } = render(
      <StudentWorksheetPage
        worksheet={worksheet}
        paperOptions={DEFAULT_PAPER_OPTIONS}
        onSwapQuestion={handleSwap}
        onEditQuestionPrompt={handleEdit}
        onResetQuestionPrompt={handleReset}
        editedQuestionIndices={new Set([0])}
      />,
    );

    const editBtn = screen.getByRole('button', { name: 'Edit question 1' });
    const swapBtn = screen.getByRole('button', { name: 'Swap question 1' });
    expect(editBtn.closest('.no-print')).not.toBeNull();
    expect(swapBtn.closest('.no-print')).not.toBeNull();

    // Open inline editor
    fireEvent.click(editBtn);
    const textarea = screen.getByLabelText('Edit question 1 text');
    expect(textarea).toBeInTheDocument();
    expect(textarea.closest('.no-print')).not.toBeNull();

    // Print mirror exists alongside the screen-only textarea
    const printMirror = container.querySelector('.question-card p.print\\:block');
    expect(printMirror).toHaveTextContent(worksheet.questions[0].prompt);

    fireEvent.change(textarea, {
      target: { value: 'Amina counted 4,520 shells on Addu beach.' },
    });
    expect(handleEdit).toHaveBeenCalledWith(
      0,
      'Amina counted 4,520 shells on Addu beach.',
    );

    // Reset button restores original prompt
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(handleReset).toHaveBeenCalledWith(0);

    // Swap triggers callback
    fireEvent.click(screen.getByRole('button', { name: 'Swap question 1' }));
    expect(handleSwap).toHaveBeenCalledWith(0);
  });
});
