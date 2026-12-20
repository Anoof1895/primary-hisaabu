import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { CodebreakerSheet } from '../components/puzzles/CodebreakerSheet';
import { CryptarithmRiddleSheet } from '../components/puzzles/CryptarithmRiddleSheet';
import { LoopCardsSheet } from '../components/puzzles/LoopCardsSheet';
import { MathMazeSheet } from '../components/puzzles/MathMazeSheet';
import { generateCodebreakerPuzzle } from './puzzles/codebreakerGenerator';
import { generateLoopCardsDeck } from './puzzles/loopCardsGenerator';
import { generateMazePuzzle } from './puzzles/mazeGenerator';
import { generateRiddleSheet } from './puzzles/riddleGenerator';
import {
  countActivePuzzlePaperCustomizations,
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  loadPuzzlePaperOptions,
  PUZZLE_PAPER_OPTIONS_STORAGE_KEY,
  sanitizePuzzlePaperOptions,
  savePuzzlePaperOptions,
  type PuzzlePaperOptions,
} from './puzzlePaperOptions';

describe('puzzlePaperOptions & Printable Puzzle Customizability', () => {
  beforeEach(() => {
    localStorage.removeItem(PUZZLE_PAPER_OPTIONS_STORAGE_KEY);
  });

  it('uses clean minimal defaults matching Worksheets mode', () => {
    expect(DEFAULT_PUZZLE_PAPER_OPTIONS).toEqual({
      fontFamily: 'ibm-plex',
      showTitle: true,
      showGradeAndTier: true,
      showNameAndClass: true,
      showDate: false,
      showDirections: true,
      showSchoolHeader: false,
      schoolName: 'FAEC',
      showFooterAndSeed: false,
    });
    expect(countActivePuzzlePaperCustomizations(DEFAULT_PUZZLE_PAPER_OPTIONS)).toBe(0);
  });

  it('sanitizes invalid values and persists cleanly in localStorage', () => {
    expect(sanitizePuzzlePaperOptions(null)).toEqual(DEFAULT_PUZZLE_PAPER_OPTIONS);
    const sanitized = sanitizePuzzlePaperOptions({
      fontFamily: 'times-new-roman',
      showNameAndClass: false,
      showSchoolHeader: true,
      schoolName: 'Male Primary School',
      showDate: 'invalid',
    });

    expect(sanitized).toEqual({
      ...DEFAULT_PUZZLE_PAPER_OPTIONS,
      fontFamily: 'times-new-roman',
      showNameAndClass: false,
      showSchoolHeader: true,
      schoolName: 'Male Primary School',
      showDate: false,
    });
    expect(countActivePuzzlePaperCustomizations(sanitized)).toBe(3);

    savePuzzlePaperOptions(sanitized);
    expect(loadPuzzlePaperOptions()).toEqual(sanitized);
  });

  it('applies Times New Roman font, toggles Name & Class / Footer & Seed OFF, and supports inline title/directions editing on printable sheets', () => {
    const puzzle = generateMazePuzzle({
      unitId: 'G4-U1',
      tier: 'core',
      gridSize: '3x4',
      seed: 'MV-4K9P',
    });

    const customOptions: PuzzlePaperOptions = {
      ...DEFAULT_PUZZLE_PAPER_OPTIONS,
      fontFamily: 'times-new-roman',
      showNameAndClass: false,
      showDate: false,
      showFooterAndSeed: false,
      showSchoolHeader: true,
      schoolName: 'FAEC',
    };

    let latestTitle = '';
    let latestDirections = '';

    render(
      <MathMazeSheet
        puzzle={puzzle}
        includeAnswerKey={false}
        fontFamily="times-new-roman"
        paperOptions={customOptions}
        onEditTitle={(val) => {
          latestTitle = val;
        }}
        onEditDirections={(val) => {
          latestDirections = val;
        }}
      />,
    );

    const studentPage = screen.getByTestId('maze-student-page');
    expect(studentPage).toHaveAttribute('data-font-family', 'times-new-roman');
    expect(studentPage.style.getPropertyValue('--sheet-font-family')).toContain(
      'Times New Roman',
    );
    expect(screen.queryByTestId('puzzle-student-details')).toBeNull();
    expect(screen.queryByTestId('puzzle-sheet-footer')).toBeNull();

    fireEvent.change(screen.getByTestId('puzzle-title-input'), {
      target: { value: 'Grade 4 Place-Value Maze' },
    });
    expect(latestTitle).toBe('Grade 4 Place-Value Maze');

    fireEvent.change(screen.getByTestId('puzzle-directions-input'), {
      target: { value: 'Shade every right answer from START to FINISH.' },
    });
    expect(latestDirections).toBe('Shade every right answer from START to FINISH.');
  });

  it('gates Loop Cards individual card footer metadata behind showFooterAndSeed', () => {
    const deck = generateLoopCardsDeck({
      unitId: 'G4-U1',
      tier: 'core',
      cardCount: 16,
      seed: 'MV-4K9P',
    });

    const { rerender } = render(
      <LoopCardsSheet
        deck={deck}
        includeAnswerKey={false}
        fontFamily="ibm-plex"
        paperOptions={{ ...DEFAULT_PUZZLE_PAPER_OPTIONS, showFooterAndSeed: false }}
      />,
    );
    expect(screen.queryAllByTestId('loop-card-metadata')).toHaveLength(0);

    rerender(
      <LoopCardsSheet
        deck={deck}
        includeAnswerKey={false}
        fontFamily="ibm-plex"
        paperOptions={{ ...DEFAULT_PUZZLE_PAPER_OPTIONS, showFooterAndSeed: true }}
      />,
    );
    expect(screen.getAllByTestId('loop-card-metadata')).toHaveLength(16);
  });

  it('allows click-to-edit clues on Cryptarithms & Riddles and Secret Codebreaker', () => {
    const riddleSheet = generateRiddleSheet({
      unitId: 'G4-U1',
      tier: 'core',
      seed: 'MV-4K9P',
    });

    const edits: Record<string, string> = {};
    const { unmount } = render(
      <CryptarithmRiddleSheet
        sheet={riddleSheet}
        includeAnswerKey={false}
        fontFamily="ibm-plex"
        paperOptions={DEFAULT_PUZZLE_PAPER_OPTIONS}
        onEditTextOverride={(key, val) => {
          edits[key] = val;
        }}
      />,
    );

    fireEvent.click(screen.getByTestId('riddle-0-clue-0'));
    fireEvent.change(screen.getByTestId('riddle-0-clue-0-input'), {
      target: { value: 'I am an even 4-digit number.' },
    });
    fireEvent.blur(screen.getByTestId('riddle-0-clue-0-input'));
    expect(edits['riddle-0-clue-0']).toBe('I am an even 4-digit number.');
    unmount();

    const codebreaker = generateCodebreakerPuzzle({
      unitId: 'G4-U1',
      tier: 'core',
      seed: 'MV-4K9P',
    });

    render(
      <CodebreakerSheet
        puzzle={codebreaker}
        includeAnswerKey={false}
        fontFamily="ibm-plex"
        paperOptions={DEFAULT_PUZZLE_PAPER_OPTIONS}
        onEditTextOverride={(key, val) => {
          edits[key] = val;
        }}
      />,
    );

    fireEvent.click(screen.getByTestId('codebreaker-q-1'));
    fireEvent.change(screen.getByTestId('codebreaker-q-1-input'), {
      target: { value: '500 + 250' },
    });
    fireEvent.blur(screen.getByTestId('codebreaker-q-1-input'));
    expect(edits['codebreaker-q-1']).toBe('500 + 250');
  });
});
