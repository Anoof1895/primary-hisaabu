import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { DEFAULT_PUZZLE_PAPER_OPTIONS } from '../../engine/puzzlePaperOptions';
import { generateMazePuzzle } from '../../engine/puzzles/mazeGenerator';
import { A4PuzzlePreview } from './A4PuzzlePreview';
import { MathMazeSheet } from './MathMazeSheet';
import { ProjectorQuizWorkspace } from './ProjectorQuizWorkspace';
import { InlineEditableClue } from './PuzzleSheetChrome';
import { PuzzlesTopActionBar } from './PuzzlesTopActionBar';
import { PuzzlesWorkspace } from './PuzzlesWorkspace';

const mockExportQuizToPptx = vi.fn();
const mockPlayQuizChime = vi.fn();

vi.mock('../../engine/quizPptxExport', () => ({
  exportQuizToPptx: (...args: unknown[]) => mockExportQuizToPptx(...args),
}));

vi.mock('../../engine/projectorAudio', () => ({
  playQuizChime: (...args: unknown[]) => mockPlayQuizChime(...args),
}));

function renderProjectorQuiz(
  overrides: Partial<React.ComponentProps<typeof ProjectorQuizWorkspace>> = {},
) {
  return render(
    <ProjectorQuizWorkspace
      unitId="G4-U1"
      tier="core"
      seed="MV-4K9P"
      fontFamily="ibm-plex"
      onTierChange={vi.fn()}
      onSeedChange={vi.fn()}
      onRegenerateSeed={vi.fn()}
      onSwitchToPrintable={vi.fn()}
      onOpenMobileSidebar={vi.fn()}
      {...overrides}
    />,
  );
}

describe('Puzzles & Projector Quiz UI/UX fixes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1024,
    });
    Object.defineProperty(window, 'innerHeight', {
      writable: true,
      configurable: true,
      value: 768,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('uses overflow-x-clip on A4PuzzlePreview stage and scale container to avoid phantom inner scrollbars', () => {
    const { container } = render(
      <A4PuzzlePreview orientation="portrait" layoutKey="test">
        <div>Sheet</div>
      </A4PuzzlePreview>,
    );

    const stage = container.querySelector('.a4-preview-stage');
    const scaleContainer = container.querySelector('.a4-scale-container');
    expect(stage).not.toBeNull();
    expect(scaleContainer).not.toBeNull();
    expect(stage?.className).toContain('overflow-x-clip');
    expect(stage?.className).not.toContain('overflow-x-hidden');
    expect(scaleContainer?.className).toContain('overflow-x-clip');
    expect(scaleContainer?.className).not.toContain('overflow-x-hidden');
  });

  it('exposes puzzle seed input from sm:block, relabels reset button, clamps fixed desktop popovers, and provides mobile close buttons', () => {
    render(
      <PuzzlesTopActionBar
        puzzleType="tarsia"
        onPuzzleTypeChange={vi.fn()}
        tier="core"
        onTierChange={vi.fn()}
        tarsiaSize={16}
        onTarsiaSizeChange={vi.fn()}
        tarsiaUnscrambled={false}
        onToggleTarsiaUnscrambled={vi.fn()}
        tarsiaDecoys={false}
        onToggleTarsiaDecoys={vi.fn()}
        mosaicGrid="3x3"
        onMosaicGridChange={vi.fn()}
        mosaicArtwork="auto"
        onMosaicArtworkChange={vi.fn()}
        mazeGrid="3x4"
        onMazeGridChange={vi.fn()}
        kenkenSize={4}
        onKenkenSizeChange={vi.fn()}
        loopCardCount={16}
        onLoopCardCountChange={vi.fn()}
        seed="MV-4K9P"
        onSeedChange={vi.fn()}
        onRegenerateSeed={vi.fn()}
        includeAnswerKey={true}
        onToggleAnswerKey={vi.fn()}
        onPrint={vi.fn()}
        onOpenMobileSidebar={vi.fn()}
        puzzlePaperOptions={DEFAULT_PUZZLE_PAPER_OPTIONS}
      />,
    );

    const seedInput = screen.getByLabelText('Puzzle seed');
    expect(seedInput.className).toContain('sm:block');
    expect(seedInput.className).not.toContain('2xl:block');

    // Open Puzzle Type popover and check mobile close button + fixed clamp
    const typeTrigger = screen.getByTestId('puzzle-type-trigger');
    vi.spyOn(typeTrigger, 'getBoundingClientRect').mockReturnValue({
      left: 900,
      right: 1000,
      top: 10,
      bottom: 46,
      width: 100,
      height: 36,
      x: 900,
      y: 10,
      toJSON: () => ({}),
    });
    fireEvent.click(typeTrigger);
    const typeMenu = screen.getByTestId('puzzle-type-menu');
    expect(typeMenu.className).toContain('sm:fixed');
    // Clamped to 1024 - 308 - 12 = 704px
    expect(typeMenu.style.left).toBe('704px');
    expect(typeMenu.style.top).toBe('54px');
    fireEvent.click(screen.getByRole('button', { name: 'Close puzzle type menu' }));
    expect(screen.queryByTestId('puzzle-type-menu')).toBeNull();

    // Open Puzzle Options popover and verify relabeled Reset Paper Defaults + close button
    fireEvent.click(screen.getByTestId('puzzle-options-btn'));
    expect(
      screen.getByRole('button', { name: /Reset Paper Defaults/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reset to Defaults/i })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close puzzle options' }));
    expect(screen.queryByRole('dialog', { name: 'Puzzle Options' })).toBeNull();
  });

  it('closes mobile curriculum units drawer on Escape in PuzzlesWorkspace', () => {
    render(
      <PuzzlesWorkspace
        grade={4}
        onGradeChange={vi.fn()}
        fontFamily="ibm-plex"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Open curriculum units menu' }),
    );
    expect(
      screen.getByRole('dialog', { name: 'Curriculum units navigation' }),
    ).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Curriculum units navigation' }),
    ).toBeNull();
  });

  it('guards Space on focused buttons and bails out of quiz shortcuts when Options or mobile drawer is open', () => {
    const { rerender } = renderProjectorQuiz({ mobileSidebarOpen: false });

    // Focused button should NOT trigger quiz answer reveal on Space
    const soundBtn = screen.getByTestId('projector-sound-toggle');
    soundBtn.focus();
    fireEvent.keyDown(soundBtn, { key: ' ' });
    expect(screen.queryByTestId('quiz-answer-banner')).toBeNull();

    // Options open -> ArrowRight should NOT navigate from round 1 to round 2
    fireEvent.click(screen.getByTestId('projector-options-btn'));
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('round-pill-1')).toHaveAttribute(
      'class',
      expect.stringContaining('bg-accent'),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close quiz options' }));

    // Mobile drawer open -> ArrowRight should NOT navigate
    rerender(
      <ProjectorQuizWorkspace
        unitId="G4-U1"
        tier="core"
        seed="MV-4K9P"
        fontFamily="ibm-plex"
        onTierChange={vi.fn()}
        onSeedChange={vi.fn()}
        onRegenerateSeed={vi.fn()}
        onSwitchToPrintable={vi.fn()}
        onOpenMobileSidebar={vi.fn()}
        mobileSidebarOpen={true}
      />,
    );
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('round-pill-1')).toHaveAttribute(
      'class',
      expect.stringContaining('bg-accent'),
    );
  });

  it('clamps Projector Options popover horizontally and omits duplicate Classroom Scoreboard selector', () => {
    renderProjectorQuiz();
    const trigger = screen.getByTestId('projector-options-btn');
    vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue({
      left: 16,
      right: 96,
      top: 52,
      bottom: 84,
      width: 80,
      height: 32,
      x: 16,
      y: 52,
      toJSON: () => ({}),
    });

    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Projector quiz options' });
    expect(dialog.className).toContain('sm:fixed');
    // right-aligned preferred left = 96 - 292 = -196 -> clamped to 12px
    expect(dialog.style.left).toBe('12px');
    expect(within(dialog).queryByRole('radiogroup', { name: 'Team count' })).toBeNull();
    expect(
      within(dialog).getByRole('radiogroup', { name: 'Quiz round count' }),
    ).toBeInTheDocument();
  });

  it('disables Export .pptx and hides Unit Quiz Length in Brainteasers mode', () => {
    renderProjectorQuiz();
    fireEvent.click(screen.getByTestId('projector-format-brainteaser'));

    const exportBtn = screen.getByTestId('export-quiz-pptx-btn');
    expect(exportBtn).toBeDisabled();
    expect(exportBtn).toHaveAttribute('title', 'Available in Unit Quiz mode');

    fireEvent.click(screen.getByTestId('projector-options-btn'));
    const dialog = screen.getByRole('dialog', { name: 'Projector quiz options' });
    expect(
      within(dialog).queryByRole('radiogroup', { name: 'Quiz round count' }),
    ).toBeNull();
  });

  it('renders failed .pptx export notices in red alert styling instead of green', async () => {
    mockExportQuizToPptx.mockRejectedValueOnce(new Error('Export boom'));
    renderProjectorQuiz();

    await act(async () => {
      fireEvent.click(screen.getByTestId('export-quiz-pptx-btn'));
    });

    const notice = await screen.findByTestId('quiz-export-notice');
    expect(notice).toHaveAttribute('role', 'alert');
    expect(notice).toHaveAttribute('data-notice-kind', 'error');
    expect(notice.className).toContain('bg-red-50');
    expect(notice.className).not.toContain('bg-ready-bg');
  });

  it('keeps a single mounted canvas across fullscreen, preserves KenKen state, layers Escape for timer, and labels fullscreen -1 buttons', () => {
    renderProjectorQuiz();
    fireEvent.click(screen.getByTestId('projector-format-brainteaser'));
    fireEvent.click(screen.getByTestId('brainteaser-tab-interactive-kenken'));

    // Enter a digit into cell (0,0) before entering fullscreen
    fireEvent.click(screen.getByTestId('kenken-cell-0-0'));
    fireEvent.click(screen.getByTestId('kenken-digit-2'));
    expect(screen.getByTestId('kenken-cell-0-0').textContent).toContain('2');

    // Enter fullscreen
    fireEvent.click(screen.getByTestId('projector-present-btn'));
    const overlay = screen.getByTestId('projector-fullscreen-overlay');
    expect(overlay.className).toContain('pb-20');
    // Only ONE ProjectorQuizCanvas mounted!
    expect(screen.getAllByTestId('projector-quiz-canvas')).toHaveLength(1);
    // KenKen guess survived fullscreen transition!
    expect(screen.getByTestId('kenken-cell-0-0').textContent).toContain('2');

    // Fullscreen team -1 button has accessible aria-label
    expect(
      within(overlay).getByRole('button', {
        name: 'Subtract 1 point from Team Dhoni',
      }),
    ).toBeInTheDocument();

    // Open floating timer via 't' shortcut and confirm non-overlapping container placement
    fireEvent.keyDown(window, { key: 't' });
    const timerEl = screen.getByTestId('fullscreen-quiz-timer');
    expect(timerEl.className).toContain('max-w-[calc(100vw-2rem)]');
    expect(timerEl.closest('main')).not.toBeNull();

    // First Escape closes timer ONLY (stays in fullscreen)
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('fullscreen-quiz-timer')).toBeNull();
    expect(screen.getByTestId('projector-fullscreen-overlay')).toBeInTheDocument();

    // Second Escape exits fullscreen AND preserves KenKen cell guess
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('projector-fullscreen-overlay')).toBeNull();
    expect(screen.getByTestId('kenken-cell-0-0').textContent).toContain('2');

    // Single KenKen keyboard listener check: typing '3' sets cell once and doesn't throw
    fireEvent.keyDown(window, { key: '3' });
    expect(screen.getByTestId('kenken-cell-0-0').textContent).toContain('3');
  });

  it('cycles mobile timer preset button and fires timer-done chime once under StrictMode', () => {
    vi.useFakeTimers();
    render(
      <StrictMode>
        <ProjectorQuizWorkspace
          unitId="G4-U1"
          tier="core"
          seed="MV-4K9P"
          fontFamily="ibm-plex"
          onTierChange={vi.fn()}
          onSeedChange={vi.fn()}
          onRegenerateSeed={vi.fn()}
          onSwitchToPrintable={vi.fn()}
          onOpenMobileSidebar={vi.fn()}
        />
      </StrictMode>,
    );

    const mobilePreset = screen.getByTestId('projector-mobile-timer-preset');
    expect(mobilePreset).toHaveTextContent('60s');
    fireEvent.click(mobilePreset);
    expect(mobilePreset).toHaveTextContent('90s');
    fireEvent.click(mobilePreset);
    expect(mobilePreset).toHaveTextContent('2m');
    fireEvent.click(mobilePreset);
    expect(mobilePreset).toHaveTextContent('30s');

    // Enable sound and run 30s countdown to 0
    fireEvent.click(screen.getByTestId('projector-sound-toggle'));
    fireEvent.click(screen.getByTestId('projector-timer-toggle'));
    act(() => {
      vi.advanceTimersByTime(31_000);
    });
    expect(screen.getByTestId('projector-timer-display')).toHaveTextContent('00:00');
    const timerDoneCalls = mockPlayQuizChime.mock.calls.filter(
      (call) => call[0] === 'timer-done',
    );
    expect(timerDoneCalls).toHaveLength(1);
    expect(timerDoneCalls[0]).toEqual(['timer-done', true]);
  });

  it('reverts InlineEditableClue on Escape without committing on blur and shows clickable placeholder when emptied', () => {
    const onCommit = vi.fn();

    function ControlledClue() {
      const [val, setVal] = useState('12 + 8');
      return (
        <InlineEditableClue
          value={val}
          onChange={(next) => {
            onCommit(next);
            setVal(next);
          }}
          ariaLabel="Clue 1 across"
          testId="clue-1"
        />
      );
    }

    render(<ControlledClue />);

    // Type a draft, press Escape, then fire blur -> must revert and NOT commit
    fireEvent.click(screen.getByTestId('clue-1'));
    const input = screen.getByTestId('clue-1-input');
    fireEvent.change(input, { target: { value: '99 + 1' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    fireEvent.blur(input);

    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByTestId('clue-1')).toHaveTextContent('12 + 8');

    // Clear and commit via Enter -> renders clickable min-width placeholder
    fireEvent.click(screen.getByTestId('clue-1'));
    const input2 = screen.getByTestId('clue-1-input');
    fireEvent.change(input2, { target: { value: '   ' } });
    fireEvent.keyDown(input2, { key: 'Enter' });
    fireEvent.blur(input2);

    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('   ');
    const emptyTarget = screen.getByTestId('clue-1');
    expect(emptyTarget).toHaveTextContent('Click to add…');
    expect(emptyTarget.className).toContain('min-w-[5.5rem]');

    // Clicking the empty placeholder re-opens the input
    fireEvent.click(emptyTarget);
    expect(screen.getByTestId('clue-1-input')).toBeInTheDocument();
  });

  it('scopes MathMazeSheet SVG marker IDs uniquely per page via useId', () => {
    const puzzle = generateMazePuzzle({
      unitId: 'G4-U1',
      tier: 'core',
      gridSize: '3x4',
      seed: 'MV-MAZE1',
    });

    const { container } = render(
      <MathMazeSheet puzzle={puzzle} includeAnswerKey={true} fontFamily="ibm-plex" />,
    );

    const markers = Array.from(container.querySelectorAll('svg marker'));
    expect(markers.length).toBeGreaterThanOrEqual(4);
    const ids = markers.map((m) => m.getAttribute('id') ?? '');
    expect(ids.every((id) => id.length > 0 && !id.includes(':'))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);

    // Every url(#...) marker-end reference resolves to a marker inside the same SVG
    for (const svg of Array.from(container.querySelectorAll('svg'))) {
      const localIds = new Set(
        Array.from(svg.querySelectorAll('marker')).map((m) => m.getAttribute('id')),
      );
      for (const line of Array.from(svg.querySelectorAll('line[marker-end]'))) {
        const ref = line.getAttribute('marker-end') ?? '';
        const match = /^url\(#(.+)\)$/.exec(ref);
        expect(match).not.toBeNull();
        expect(localIds.has(match?.[1] ?? '')).toBe(true);
      }
    }
  });
});
