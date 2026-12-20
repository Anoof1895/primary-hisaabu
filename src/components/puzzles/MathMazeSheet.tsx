import { useId, type CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type {
  GeneratedMazePuzzle,
  MazeArrow,
} from '../../engine/puzzles/mazeGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText, SvgMathLabel } from './MathText';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface MathMazeSheetProps extends PuzzleSheetEditCallbacks {
  puzzle: GeneratedMazePuzzle;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

const DIR_ARROW: Record<MazeArrow['direction'], string> = {
  right: '→',
  left: '←',
  down: '↓',
  up: '↑',
};

function MazeDiagramSvg({
  puzzle,
  showSolution,
  compact = false,
}: {
  puzzle: GeneratedMazePuzzle;
  showSolution: boolean;
  compact?: boolean;
}) {
  const markerPrefix = useId().replace(/:/g, '');
  const headMarkerId = `maze-head-${showSolution ? 'sol' : 'std'}-${markerPrefix}`;
  const headDimMarkerId = `maze-head-dim-${markerPrefix}`;

  const is4x4 = puzzle.cols === 4;
  const boxW = is4x4 ? 128 : 168;
  const boxH = is4x4 ? 92 : 104;
  const gapX = is4x4 ? 72 : 84;
  const gapY = is4x4 ? 72 : 80;
  const padX = 20;
  const padY = 26;

  const svgW = padX * 2 + puzzle.cols * boxW + (puzzle.cols - 1) * gapX;
  const svgH = padY * 2 + puzzle.rows * boxH + (puzzle.rows - 1) * gapY;

  const cellOrigin = (r: number, c: number) => ({
    x: padX + c * (boxW + gapX),
    y: padY + r * (boxH + gapY),
  });

  // Collect all arrows cleanly
  const allArrows: MazeArrow[] = [];
  for (const row of puzzle.cells) {
    for (const cell of row) {
      for (const arrow of cell.arrows) {
        allArrows.push(arrow);
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className={compact ? 'max-h-[126mm] w-auto max-w-full' : 'max-h-[212mm] w-auto max-w-full'}
      role="img"
      aria-label={showSolution ? 'Math Path Maze Solution' : 'Math Path Maze Student Grid'}
    >
      <defs>
        <marker
          id={headMarkerId}
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="7"
          markerHeight="7"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.2 L 9.5 5 L 0 8.8 Z" fill="#111111" />
        </marker>
        <marker
          id={headDimMarkerId}
          viewBox="0 0 10 10"
          refX="8.5"
          refY="5"
          markerWidth="6.5"
          markerHeight="6.5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 Z" fill="#888888" />
        </marker>
      </defs>

      {/* Layer 1: Directional Arrows + Answer Candidate Pills */}
      {allArrows.map((arrow, idx) => {
        const from = cellOrigin(arrow.fromRow, arrow.fromCol);
        const to = cellOrigin(arrow.toRow, arrow.toCol);

        let x1 = 0;
        let y1 = 0;
        let x2 = 0;
        let y2 = 0;

        if (arrow.direction === 'right') {
          x1 = from.x + boxW;
          y1 = from.y + boxH / 2;
          x2 = to.x - 2;
          y2 = to.y + boxH / 2;
        } else if (arrow.direction === 'left') {
          x1 = from.x;
          y1 = from.y + boxH / 2;
          x2 = to.x + boxW + 2;
          y2 = to.y + boxH / 2;
        } else if (arrow.direction === 'down') {
          x1 = from.x + boxW / 2;
          y1 = from.y + boxH;
          x2 = to.x + boxW / 2;
          y2 = to.y - 2;
        } else {
          x1 = from.x + boxW / 2;
          y1 = from.y;
          x2 = to.x + boxW / 2;
          y2 = to.y + boxH + 2;
        }

        const midX = (x1 + x2) / 2;
        const midY = (y1 + y2) / 2;
        const isWinning = showSolution && arrow.isCorrect;
        const isDimmed = showSolution && !arrow.isCorrect;

        const isVertical = arrow.direction === 'up' || arrow.direction === 'down';
        const pillW = isVertical ? Math.min(boxW - 12, 92) : gapX - 10;
        const pillH = isVertical ? 28 : 26;

        return (
          <g key={`arr-${idx}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={isDimmed ? '#999999' : '#111111'}
              strokeWidth={isWinning ? 3 : 1.7}
              strokeDasharray={isDimmed ? '4 3' : undefined}
              markerEnd={
                isDimmed
                  ? `url(#${headDimMarkerId})`
                  : `url(#${headMarkerId})`
              }
            />
            {/* Clean white-backed pill for candidate answer */}
            <rect
              x={midX - pillW / 2}
              y={midY - pillH / 2}
              width={pillW}
              height={pillH}
              rx={5}
              fill={isWinning ? '#111111' : '#ffffff'}
              stroke={isDimmed ? '#999999' : '#111111'}
              strokeWidth={isWinning ? 1.8 : 1.2}
            />
            <SvgMathLabel
              text={arrow.label}
              x={midX}
              y={midY}
              maxWidthPx={pillW - 8}
              baseFontSize={is4x4 ? 10.5 : 11.2}
              fontWeight={700}
              fill={isWinning ? '#ffffff' : isDimmed ? '#777777' : '#111111'}
            />
          </g>
        );
      })}

      {/* Layer 2: Maze Question Boxes */}
      {puzzle.cells.flat().map((cell) => {
        const { x, y } = cellOrigin(cell.row, cell.col);
        const shadedSolution = showSolution && cell.onSolutionPath;

        return (
          <g key={cell.id}>
            <rect
              x={x}
              y={y}
              width={boxW}
              height={boxH}
              rx={10}
              fill={shadedSolution ? '#e5e7eb' : '#ffffff'}
              stroke="#111111"
              strokeWidth={cell.isStart || cell.isFinish || shadedSolution ? 2.6 : 1.7}
            />

            {cell.isFinish && (
              <rect
                x={x + 5}
                y={y + 5}
                width={boxW - 10}
                height={boxH - 10}
                rx={7}
                fill="none"
                stroke="#111111"
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            )}

            {/* START Header Tag */}
            {cell.isStart && (
              <g>
                <rect
                  x={x + 12}
                  y={y - 12}
                  width={60}
                  height={20}
                  rx={4}
                  fill="#111111"
                />
                <text
                  x={x + 42}
                  y={y - 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={10}
                  fontWeight={800}
                  fill="#ffffff"
                  letterSpacing="0.06em"
                >
                  START
                </text>
              </g>
            )}

            {/* Solution Step Badge on Answer Key */}
            {showSolution && cell.pathStep !== undefined && !cell.isFinish && (
              <g>
                <circle
                  cx={x + boxW - 14}
                  cy={y + 14}
                  r={10}
                  fill="#111111"
                />
                <text
                  x={x + boxW - 14}
                  y={y + 14.5}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={700}
                  fill="#ffffff"
                >
                  {cell.pathStep}
                </text>
              </g>
            )}

            {cell.isFinish ? (
              <g>
                <text
                  x={x + boxW / 2}
                  y={y + boxH / 2 - 6}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={is4x4 ? 15 : 17}
                  fontWeight={800}
                  fill="#111111"
                  letterSpacing="0.08em"
                >
                  FINISH!
                </text>
                <text
                  x={x + boxW / 2}
                  y={y + boxH / 2 + 14}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={9.5}
                  fontWeight={600}
                  fill="#444444"
                >
                  ★ Well done ★
                </text>
              </g>
            ) : (
              cell.pair && (
                <SvgMathLabel
                  text={cell.pair.prompt}
                  x={x + boxW / 2}
                  y={y + boxH / 2 + (cell.isStart ? 3 : 0)}
                  maxWidthPx={boxW - 18}
                  baseFontSize={is4x4 ? 12 : 13.5}
                  fontWeight={700}
                  fill="#111111"
                />
              )
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function MathMazeSheet({
  puzzle,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: MathMazeSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const defaultTitle = `Math Path Maze · ${puzzle.unitTitle}`;
  const defaultDirections =
    'Begin at START. Solve the question in the box, shade the arrow showing the correct answer, and follow it to the next box. Keep shading your path until you reach FINISH!';

  return (
    <>
      {/* PAGE 1: STUDENT MAZE (A4 Portrait, Zero-Scissors 1-Page Activity!) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="maze-student-page"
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

        <div className="mt-3 flex flex-1 items-center justify-center">
          <MazeDiagramSvg puzzle={puzzle} showSolution={false} />
        </div>

        <PuzzleSheetFooter
          leftText={`Zero-Scissors Classroom Activity · ${puzzle.gridSize} Maze (${puzzle.solutionSteps.length} steps to FINISH)`}
          rightText={`Seed: ${puzzle.seed} · ${puzzle.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: TEACHER SOLUTION KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="maze-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Solution Key · Math Path Maze
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {puzzle.unitTitle} · Grade {puzzle.grade} ({TIER_LABEL[puzzle.tier]}) · Shaded Winning Path &amp; Step List
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {puzzle.seed}
            </span>
          </header>

          <div className="mt-3 flex items-center justify-center">
            <MazeDiagramSvg puzzle={puzzle} showSolution compact />
          </div>

          <div className="mt-4 border-t border-[#111111] pt-2">
            <p className="mb-1.5 text-[9pt] font-bold uppercase tracking-wide text-[#111111]">
              Winning Path Answer Sequence ({puzzle.solutionSteps.length} Steps)
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-[9pt] text-[#111111]">
              {puzzle.solutionSteps.map((s) => (
                <div
                  key={s.step}
                  className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#cccccc] py-0.5"
                >
                  <span>
                    <strong className="tabular-nums mr-1.5">{s.step}.</strong>
                    <MathText text={s.pair.prompt} />
                  </span>
                  <span className="shrink-0 font-bold">
                    = <MathText text={s.pair.answer} />{' '}
                    <span className="text-[#444444]">({DIR_ARROW[s.direction]})</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </article>
      )}
    </>
  );
}
