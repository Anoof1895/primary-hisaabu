import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as lessonPlanAi from '../../engine/lessonPlanAi';
import * as lessonPlanDocx from '../../engine/lessonPlanDocx';
import { generateWeeklyLessonPlan } from '../../engine/lessonPlanGenerator';
import { loadSavedLessonPlans } from '../../engine/lessonPlanStorage';
import { LessonPlanAiModal } from './LessonPlanAiModal';
import { LessonPlanWorkspace } from './LessonPlanWorkspace';

vi.mock('../../engine/lessonPlanDocx', () => ({
  exportLessonPlanDocx: vi.fn(),
}));

vi.mock('../../engine/lessonPlanAi', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../engine/lessonPlanAi')>();
  return {
    ...actual,
    requestLessonPlanEnhancement: vi.fn(),
  };
});

describe('Lesson Plan UI/UX polish regressions', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderWorkspace() {
    return render(
      <LessonPlanWorkspace
        initialGrade={4}
        initialOutcomeCode="NAN404"
        sidebarCollapsed={false}
        onToggleSidebar={vi.fn()}
        onOpenMatchingWorksheet={vi.fn()}
        onOpenMatchingTeach={vi.fn()}
        onOpenMatchingPuzzle={vi.fn()}
      />,
    );
  }

  it('preserves custom inline starter and schedule when only Teacher Name is edited in Profile modal', () => {
    renderWorkspace();

    const starterDay1 = screen.getByTestId('plan-day-starter-1');
    fireEvent.change(starterDay1, {
      target: { value: 'Custom warm-up flashcard race.' },
    });

    fireEvent.click(screen.getByTestId('plan-profile-btn'));
    fireEvent.change(screen.getByTestId('profile-teacher-name'), {
      target: { value: 'Aishath Teacher' },
    });
    fireEvent.click(screen.getByTestId('profile-modal-done-btn'));

    expect(starterDay1).toHaveValue('Custom warm-up flashcard race.');
  });

  it('creates a new saved plan ID when switching Grade instead of overwriting the previous saved plan', () => {
    renderWorkspace();

    // Save Grade 4 plan
    fireEvent.click(screen.getByTestId('plan-saved-popover-btn'));
    fireEvent.click(screen.getByTestId('plan-save-week-btn'));
    expect(loadSavedLessonPlans()).toHaveLength(1);

    // Switch to Grade 5 and save
    fireEvent.click(screen.getByTestId('plan-grade-5'));
    fireEvent.click(screen.getByTestId('plan-save-week-btn'));

    const saved = loadSavedLessonPlans();
    expect(saved).toHaveLength(2);
    expect(saved.map((p) => p.grade).sort()).toEqual([4, 5]);

    // Deleting a saved plan shows Undo inside Saved popover
    fireEvent.click(
      screen.getAllByRole('button', { name: /Delete Week 1 plan/i })[0],
    );
    expect(loadSavedLessonPlans()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(loadSavedLessonPlans()).toHaveLength(2);
  });

  it('allows clearing Profile Year & Sidebar Week inputs without snapping mid-edit, and reverts EditableMinutesHeader on Escape', () => {
    renderWorkspace();

    const weekInput = screen.getByTestId('plan-week-number');
    fireEvent.focus(weekInput);
    fireEvent.change(weekInput, { target: { value: '' } });
    expect(weekInput).toHaveValue(null);
    fireEvent.change(weekInput, { target: { value: '5' } });
    fireEvent.blur(weekInput);
    expect(weekInput).toHaveValue(5);

    fireEvent.click(screen.getByTestId('plan-profile-btn'));
    const yearInput = screen.getByTestId('profile-year');
    fireEvent.focus(yearInput);
    fireEvent.change(yearInput, { target: { value: '202' } });
    expect(yearInput).toHaveValue(202);
    fireEvent.change(yearInput, { target: { value: '2027' } });
    fireEvent.blur(yearInput);
    expect(yearInput).toHaveValue(2027);
    fireEvent.click(screen.getByTestId('profile-modal-done-btn'));

    // EditableMinutesHeader reverts on Escape
    const starterBtn = screen.getAllByRole('button', {
      name: /Day 1 starter minutes: 3 minutes/i,
    })[0];
    fireEvent.click(starterBtn);
    const minInput = screen.getByRole('spinbutton', { name: /Day 1 starter/i });
    fireEvent.change(minInput, { target: { value: '' } });
    expect(minInput).toHaveValue(null);
    fireEvent.change(minInput, { target: { value: '12' } });
    fireEvent.keyDown(minInput, { key: 'Escape' });
    expect(
      screen.getAllByRole('button', { name: /Day 1 starter minutes: 3 minutes/i }).length,
    ).toBeGreaterThan(0);
  });

  it('keeps date input outside button, shows pending indicator cue, resets secondary picker on grade switch, and uses overflow-x-clip', () => {
    const { container } = renderWorkspace();

    // P1.10: date input must not be nested inside a <button>
    const dateInput = screen.getByLabelText('Pick week start date');
    expect(dateInput.closest('button')).toBeNull();

    // #9.2: overflow-x-clip on A4 scale containers
    expect(container.querySelector('.a4-preview-stage')?.className).toContain(
      'overflow-x-clip',
    );
    expect(container.querySelector('.a4-scale-container')?.className).toContain(
      'overflow-x-clip',
    );

    // P2.2: toggling indicator shows pending cue until Auto-Fill
    const firstCheckbox = container.querySelector(
      '[data-testid="plan-indicator-list"] input[type="checkbox"]',
    ) as HTMLInputElement;
    fireEvent.click(firstCheckbox);
    expect(
      screen.getByTestId('plan-pending-indicators-cue'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('plan-sidebar-autofill-btn'));
    expect(
      screen.queryByTestId('plan-pending-indicators-cue'),
    ).not.toBeInTheDocument();

    // P2.9: secondary picker closes when switching Grade
    fireEvent.click(screen.getByTestId('plan-add-secondary-toggle'));
    expect(
      screen.getByTestId('plan-secondary-outcome-select'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('plan-grade-5'));
    expect(
      screen.queryByTestId('plan-secondary-outcome-select'),
    ).not.toBeInTheDocument();
  });

  it('closes mobile sidebar drawer on Escape and shows visible error if DOCX export fails', async () => {
    vi.mocked(lessonPlanDocx.exportLessonPlanDocx).mockRejectedValue(
      new Error('Disk full'),
    );

    renderWorkspace();

    fireEvent.click(screen.getByRole('button', { name: 'Open lesson plan menu' }));
    expect(
      screen.getByRole('dialog', { name: 'Weekly Lesson Plan Setup' }),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Weekly Lesson Plan Setup' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('plan-export-docx-btn'));
    const alert = await screen.findByTestId('plan-export-error');
    expect(alert).toHaveTextContent(/Disk full/i);
  });

  it('shows successCriteria & closureActivities, keeps Scanner Settings accessible in preview, and closes on backdrop click', async () => {
    const plan = generateWeeklyLessonPlan({
      grade: 4,
      primaryOutcomeCode: 'NAN404',
    });
    vi.mocked(lessonPlanAi.requestLessonPlanEnhancement).mockResolvedValue({
      modelUsed: 'gemini-helium',
      usedModel: 'gemini-helium',
      transport: 'byok',
      keyIndexUsed: 0,
      proposal: {
        priorKnowledge: 'Enhanced prior knowledge',
        targetedVocabulary: 'Enhanced vocab',
        days: [0, 1, 2].map((idx) => ({
          dayNumber: (idx + 1) as 1 | 2 | 3,
          learningIntention: `Enhanced LI ${idx + 1}`,
          successCriteria: [`Unique SC ${idx + 1}`],
          resources: 'Place-value chart',
          mainBodyActivities: `Enhanced activity ${idx + 1}`,
          closureActivities: `Unique closure ${idx + 1}`,
          assessment: `Check ${idx + 1}`,
        })) as lessonPlanAi.AiPlanEnhancementProposal['days'],
      },
    });

    const onCancel = vi.fn();
    render(
      <LessonPlanAiModal
        plan={plan}
        proxyStatus={{
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    // Add key so Generate Enhancement is enabled
    window.localStorage.setItem(
      'primary-hisaabu:scanner-settings:v1',
      JSON.stringify({ apiKeys: ['AIzaKey123'], model: 'gemini-helium' }),
    );
    cleanup();

    render(
      <LessonPlanAiModal
        plan={plan}
        proxyStatus={{
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    fireEvent.click(screen.getByTestId('plan-ai-generate-btn'));
    await waitFor(() => {
      expect(screen.getByText('Unique SC 1')).toBeInTheDocument();
    });
    expect(screen.getByText(/Unique closure 1/i)).toBeInTheDocument();
    expect(
      screen.getByTestId('plan-ai-scanner-settings-btn'),
    ).toBeInTheDocument();

    // Backdrop click closes modal when not loading
    fireEvent.click(
      screen.getByRole('dialog', { name: 'AI Enhance Weekly Lesson Plan' }),
    );
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('toggles mobile Fit / 100% Scroll sheet zoom and removes ignored minHeight from td cells', () => {
    const { container } = renderWorkspace();

    const fitRadio = screen.getByRole('radio', { name: 'Fit' });
    const scrollRadio = screen.getByRole('radio', { name: '100% Scroll' });
    const toggleWrapper = fitRadio.closest('.no-print');
    expect(toggleWrapper?.className).toContain('md:hidden');
    expect(fitRadio).toHaveAttribute('aria-checked', 'true');

    const scaleContainer = container.querySelector('.a4-scale-container');
    expect(scaleContainer?.className).toContain('overflow-x-clip');

    fireEvent.click(scrollRadio);
    expect(scrollRadio).toHaveAttribute('aria-checked', 'true');
    expect(scaleContainer?.className).toContain('overflow-x-auto');
    expect(scaleContainer?.className).toContain('justify-start');
    const scaleWrapper = container.querySelector(
      '.a4-scale-wrapper',
    ) as HTMLElement;
    expect(scaleWrapper.style.transform).toBe('');

    fireEvent.click(fitRadio);
    expect(scaleContainer?.className).toContain('overflow-x-clip');

    // No <td> cells use ignored CSS minHeight
    const reflectionCell = screen
      .getByTestId('plan-reflection-objectivesAchieved-1')
      .closest('td') as HTMLElement;
    expect(reflectionCell.style.minHeight).toBe('');

    const supervisorComment = screen.getByTestId(
      'plan-supervisor-comment',
    ) as HTMLTextAreaElement;
    expect(supervisorComment.rows).toBe(3);
    expect((supervisorComment.closest('td') as HTMLElement).style.minHeight).toBe(
      '',
    );
  });
});
