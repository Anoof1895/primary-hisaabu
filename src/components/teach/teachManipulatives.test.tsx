import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../../data/syllabus';
import { MANIPULATIVE_CATALOG } from '../../engine/manipulativeRegistry';
import { TeachWorkspace } from './TeachWorkspace';

function renderTeachForOutcome(code: string) {
  const outcome = getOutcomeByCode(code);
  if (!outcome) {
    throw new Error(`Expected syllabus outcome ${code} to exist`);
  }
  const outcomes = SYLLABUS_OUTCOMES.filter((o) => o.grade === outcome.grade);

  return render(
    <TeachWorkspace
      grade={outcome.grade}
      onGradeChange={vi.fn()}
      strandId="ALL"
      onStrandChange={vi.fn()}
      searchQuery=""
      onSearchChange={vi.fn()}
      outcomes={outcomes}
      selectedOutcome={outcome}
      onSelectOutcome={vi.fn()}
      seed="PH2BTEST"
      onSeedChange={vi.fn()}
      onRegenerateSeed={vi.fn()}
      schoolName="Test Primary School"
    />,
  );
}

function goToSlide4() {
  const slide4Tab = screen.getByRole('tab', { name: /Slide 4:/i });
  fireEvent.click(slide4Tab);
}

describe('Teach Mode interactive manipulatives integration', () => {
  it('shows Launch Area Model Multiplication Grid on Slide 4 for NAO410 and opens AreaModelLab', () => {
    renderTeachForOutcome('NAO410');
    goToSlide4();

    const slot = screen.getByTestId('phase-2b-manipulative-slot');
    const launchBtn = within(slot).getByTestId('launch-slide-manipulative');
    expect(launchBtn).toHaveTextContent(
      'Launch Area Model Multiplication Grid',
    );

    fireEvent.click(launchBtn);

    const host = screen.getByTestId('manipulative-host');
    expect(host).toHaveAttribute('data-manipulative-id', 'area-model');
    expect(screen.getByTestId('area-cell-0-0')).toBeInTheDocument();
  });

  it('shows Open Board Tools fallback on Slide 4 for an unmapped outcome (NAN406)', () => {
    renderTeachForOutcome('NAN406');
    goToSlide4();

    const slot = screen.getByTestId('phase-2b-manipulative-slot');
    const fallbackBtn = within(slot).getByTestId('open-board-tools-fallback');
    expect(fallbackBtn).toHaveTextContent('Open Board Tools');
    expect(
      within(slot).queryByTestId('launch-slide-manipulative'),
    ).not.toBeInTheDocument();

    fireEvent.click(fallbackBtn);
    expect(screen.getByTestId('board-tools-picker')).toBeInTheDocument();
  });

  it('opens Board Tools picker with all 8 tools from TeachTopActionBar and launches a lab', () => {
    renderTeachForOutcome('NAO410');

    const topBar = screen.getByRole('banner');
    fireEvent.click(within(topBar).getByRole('button', { name: 'Board Tools' }));

    const picker = screen.getByTestId('board-tools-picker');
    expect(picker).toHaveAttribute('role', 'dialog');

    for (const tool of MANIPULATIVE_CATALOG) {
      expect(
        within(picker).getByTestId(`board-tool-card-${tool.id}`),
      ).toHaveTextContent(tool.title);
    }

    expect(
      within(picker).getByTestId('board-tool-card-area-model'),
    ).toHaveTextContent('Matched to NAO410');

    fireEvent.click(within(picker).getByTestId('board-tool-card-fraction-wall'));

    expect(screen.queryByTestId('board-tools-picker')).not.toBeInTheDocument();
    const host = screen.getByTestId('manipulative-host');
    expect(host).toHaveAttribute('data-manipulative-id', 'fraction-wall');
  });

  it('switches tools via ManipulativeHost dropdown and returns to SlideCanvas on Back to Slide', () => {
    renderTeachForOutcome('NAO410');
    goToSlide4();

    fireEvent.click(screen.getByTestId('launch-slide-manipulative'));
    expect(screen.getByTestId('manipulative-host')).toHaveAttribute(
      'data-manipulative-id',
      'area-model',
    );

    const switcher = screen.getByLabelText('Switch manipulative tool');
    fireEvent.change(switcher, { target: { value: 'cube-volume' } });

    expect(screen.getByTestId('manipulative-host')).toHaveAttribute(
      'data-manipulative-id',
      'cube-volume',
    );

    // Keyboard slide navigation is ignored while manipulative is active
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByTestId('manipulative-host')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('manipulative-back-to-slide'));
    expect(screen.queryByTestId('manipulative-host')).not.toBeInTheDocument();
    const canvas = screen.getByTestId('lesson-slide-canvas');
    expect(canvas).toHaveAttribute('data-slide-number', '4');
  });

  it('opens a manipulative in FullscreenPresenter via Board Tools and closes back to the slide', () => {
    renderTeachForOutcome('NAO410');

    fireEvent.click(
      screen.getByRole('button', { name: 'Present Fullscreen' }),
    );
    const presenter = screen.getByTestId('fullscreen-presenter');
    expect(presenter).toBeInTheDocument();

    // Open Board Tools from the floating bottom bar
    fireEvent.click(
      within(presenter).getByRole('button', { name: 'Board Tools' }),
    );
    const picker = screen.getByTestId('board-tools-picker');
    fireEvent.click(within(picker).getByTestId('board-tool-card-protractor'));

    expect(
      within(presenter).getByTestId('manipulative-host'),
    ).toHaveAttribute('data-manipulative-id', 'protractor');

    // ArrowRight should not advance slides while manipulative is active
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(
      within(presenter).getByTestId('manipulative-host'),
    ).toBeInTheDocument();

    // Escape closes the manipulative back to the slide without exiting fullscreen
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('fullscreen-presenter')).toBeInTheDocument();
    expect(
      within(presenter).queryByTestId('manipulative-host'),
    ).not.toBeInTheDocument();
    expect(
      within(presenter).getByTestId('lesson-slide-canvas'),
    ).toHaveAttribute('data-slide-number', '1');
  });
});
