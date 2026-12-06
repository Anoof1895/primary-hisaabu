import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type { GeneratedCrossNumberPuzzle } from '../../engine/puzzles/crossNumberGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText } from './MathText';
import {
  InlineEditableClue,
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface CrossNumberSheetProps extends PuzzleSheetEditCallbacks {
  puzzle: GeneratedCrossNumberPuzzle;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

function CrossNumberGridSvg({
  puzzle,
  showSolution,
}: {
  puzzle: GeneratedCrossNumberPuzzle;
  showSolution: boolean;
}) {
  const cellPx = puzzle.cols >= 9 ? 40 : puzzle.cols >= 7 ? 48 : 54;
  const pad = 6;
  const gridW = puzzle.cols * cellPx;
  const gridH = puzzle.rows * cellPx;
  const svgW = gridW + pad * 2;
  const svgH = gridH + pad * 2;
  const numFontSize = puzzle.cols >= 9 ? 10 : 11.5;
  const digitFontSize = puzzle.cols >= 9 ? 20 : 24;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      width={svgW}
      height={svgH}
      className="mx-auto block max-h-[108mm] w-auto max-w-full"
      role="img"
      aria-label={
        showSolution
          ? 'Cross-Number Math Crossword Solution Grid'
          : 'Cross-Number Math Crossword Blank Grid'
      }
    >
      {puzzle.grid.map((row, r) =>
        row.map((cell, c) => {
          const x = pad + c * cellPx;
          const y = pad + r * cellPx;
          if (cell.blocked) {
            return (
              <rect
                key={`${r}-${c}`}
                x={x}
                y={y}
                width={cellPx}
                height={cellPx}
                fill="#1F2937"
                stroke="#111111"
                strokeWidth={1.1}
              />
            );
          }
          return (
            <g key={`${r}-${c}`}>
              <rect
                x={x}
                y={y}
                width={cellPx}
                height={cellPx}
                fill="#ffffff"
                stroke="#111111"
                strokeWidth={1.25}
              />
              {cell.clueNumber !== null && (
                <text
                  x={x + 3.5}
                  y={y + numFontSize + 1}
                  fontSize={numFontSize}
                  fontWeight={700}
                  fill="#111111"
                  style={{ fontFamily: 'inherit' }}
                >
                  {cell.clueNumber}
                </text>
              )}
              {showSolution && cell.digit !== null && (
                <text
                  x={x + cellPx / 2}
                  y={y + cellPx * 0.62}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={digitFontSize}
                  fontWeight={700}
                  fill="#111111"
                  style={{ fontFamily: 'inherit' }}
                >
                  {cell.digit}
                </text>
              )}
            </g>
          );
        }),
      )}
      {/* Outer border frame */}
      <rect
        x={pad}
        y={pad}
        width={gridW}
        height={gridH}
        fill="none"
        stroke="#111111"
        strokeWidth={2.2}
      />
    </svg>
  );
}

export function CrossNumberSheet({
  puzzle,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onEditTextOverride,
  onSchoolNameChange,
}: CrossNumberSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const overrides = edits?.textOverrides ?? {};
  const defaultTitle = `Cross-Number Crossword · ${puzzle.unitTitle}`;
  const defaultDirections =
    'Solve each ACROSS and DOWN math clue and write one digit per white box. Crossing answers share the exact same digit — use intersections to check your work!';

  return (
    <>
      {/* PAGE 1: STUDENT CROSS-NUMBER MATH CROSSWORD */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="crossnumber-student-page"
        data-font-family={effectiveFont}
      >
        <PuzzleSheetHeader
          defaultTitle={defaultTitle}
          gradeAndTierLabel={`Grade ${puzzle.grade} · ${TIER_LABEL[puzzle.tier]}`}
          options={effectiveOptions}
          customTitle={edits?.title}
          onTitleChange={onEditTitle}
          onSchoolNameChange={onSchoolNameChange}
        />

        <PuzzleSheetDirections
          defaultDirections={defaultDirections}
          customDirections={edits?.directions}
          onDirectionsChange={onEditDirections}
          options={effectiveOptions}
        />

        {/* Monochrome SVG Grid */}
        <section className="crossnumber-card my-3 flex items-center justify-center">
          <CrossNumberGridSvg puzzle={puzzle} showSolution={false} />
        </section>

        {/* Two-Column Clue Lists */}
        <section className="grid flex-1 grid-cols-2 gap-4 border-t-[1.5px] border-[#111111] pt-3">
          <div>
            <h2 className="mb-1.5 border-b border-[#111111] pb-0.5 text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Across
            </h2>
            <ol className="space-y-1.5 text-[9.5pt] leading-snug text-[#111111]">
              {puzzle.acrossClues.map((clue) => {
                const key = `cross-across-${clue.number}`;
                const displayPrompt = overrides[key] ?? clue.prompt;
                return (
                  <li key={`a-${clue.number}`} className="flex gap-1.5">
                    <span className="tabular-nums w-6 shrink-0 font-bold">
                      {clue.number}.
                    </span>
                    <span className="min-w-0 flex-1">
                      <InlineEditableClue
                        value={displayPrompt}
                        onChange={
                          onEditTextOverride
                            ? (val) => onEditTextOverride(key, val)
                            : undefined
                        }
                        ariaLabel={`Edit Across clue ${clue.number}`}
                        testId={`cross-across-${clue.number}`}
                      />{' '}
                      <span className="text-[8.5pt] text-[#555555]">
                        ({clue.length} digits)
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div>
            <h2 className="mb-1.5 border-b border-[#111111] pb-0.5 text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Down
            </h2>
            <ol className="space-y-1.5 text-[9.5pt] leading-snug text-[#111111]">
              {puzzle.downClues.map((clue) => {
                const key = `cross-down-${clue.number}`;
                const displayPrompt = overrides[key] ?? clue.prompt;
                return (
                  <li key={`d-${clue.number}`} className="flex gap-1.5">
                    <span className="tabular-nums w-6 shrink-0 font-bold">
                      {clue.number}.
                    </span>
                    <span className="min-w-0 flex-1">
                      <InlineEditableClue
                        value={displayPrompt}
                        onChange={
                          onEditTextOverride
                            ? (val) => onEditTextOverride(key, val)
                            : undefined
                        }
                        ariaLabel={`Edit Down clue ${clue.number}`}
                        testId={`cross-down-${clue.number}`}
                      />{' '}
                      <span className="text-[8.5pt] text-[#555555]">
                        ({clue.length} digits)
                      </span>
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </section>

        <PuzzleSheetFooter
          leftText="Self-checking puzzle · Every intersecting box must match both clues"
          rightText={`Seed: ${puzzle.seed} · ${puzzle.rows}×${puzzle.cols} · ${puzzle.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: TEACHER ANSWER KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="crossnumber-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Answer Key · Cross-Number Crossword
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {puzzle.unitTitle} · Grade {puzzle.grade} ({TIER_LABEL[puzzle.tier]})
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {puzzle.seed}
            </span>
          </header>

          <section className="crossnumber-card my-4 flex items-center justify-center">
            <CrossNumberGridSvg puzzle={puzzle} showSolution />
          </section>

          <section className="grid grid-cols-2 gap-4 border-t border-[#111111] pt-3 text-[9.5pt]">
            <div>
              <h3 className="mb-1.5 font-bold uppercase tracking-wide text-[#111111]">
                Across Answers
              </h3>
              <ul className="space-y-1">
                {puzzle.acrossClues.map((clue) => (
                  <li key={`ka-${clue.number}`} className="flex justify-between gap-2 border-b border-dotted border-[#cccccc] pb-0.5">
                    <span>
                      <strong>{clue.number}A.</strong>{' '}
                      <MathText text={overrides[`cross-across-${clue.number}`] ?? clue.prompt} />
                    </span>
                    <span className="tabular-nums shrink-0 font-bold">
                      {clue.answerText}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="mb-1.5 font-bold uppercase tracking-wide text-[#111111]">
                Down Answers
              </h3>
              <ul className="space-y-1">
                {puzzle.downClues.map((clue) => (
                  <li key={`kd-${clue.number}`} className="flex justify-between gap-2 border-b border-dotted border-[#cccccc] pb-0.5">
                    <span>
                      <strong>{clue.number}D.</strong>{' '}
                      <MathText text={overrides[`cross-down-${clue.number}`] ?? clue.prompt} />
                    </span>
                    <span className="tabular-nums shrink-0 font-bold">
                      {clue.answerText}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </article>
      )}
    </>
  );
}
