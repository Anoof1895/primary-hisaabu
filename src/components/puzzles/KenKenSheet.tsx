import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type {
  GeneratedKenKenSheet,
  KenKenGridPuzzle,
} from '../../engine/puzzles/kenkenGenerator';
import type { SheetFontFamily } from '../../engine/types';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface KenKenSheetProps extends PuzzleSheetEditCallbacks {
  sheet: GeneratedKenKenSheet;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

function KenKenGridSvg({
  puzzle,
  showSolution,
  compact = false,
}: {
  puzzle: KenKenGridPuzzle;
  showSolution: boolean;
  compact?: boolean;
}) {
  const n = puzzle.size;
  const cellPx = compact ? (n === 3 ? 82 : n === 4 ? 72 : 64) : n === 3 ? 98 : n === 4 ? 106 : 92;
  const pad = 8;
  const gridPx = n * cellPx;
  const svgSize = gridPx + pad * 2;

  const anchorMap = new Map<string, string>();
  for (const cage of puzzle.cages) {
    anchorMap.set(`${cage.anchorCell.row},${cage.anchorCell.col}`, cage.clueLabel);
  }

  const clueFontSize = compact ? (n === 5 ? 12.5 : 14) : n === 5 ? 16 : 18;
  const digitFontSize = compact ? (n === 5 ? 25 : 30) : n === 5 ? 36 : 42;

  // Build crisp internal gridlines (thin 0.75px intra-cage vs thick 2.5px cage walls)
  const thinLines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const thickLines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const cid = puzzle.cageIdGrid[r][c];
      // Vertical divider on right edge of (r, c)
      if (c < n - 1) {
        const x = pad + (c + 1) * cellPx;
        const y1 = pad + r * cellPx;
        const y2 = y1 + cellPx;
        if (puzzle.cageIdGrid[r][c + 1] !== cid) {
          thickLines.push({ x1: x, y1, x2: x, y2 });
        } else {
          thinLines.push({ x1: x, y1, x2: x, y2 });
        }
      }
      // Horizontal divider on bottom edge of (r, c)
      if (r < n - 1) {
        const y = pad + (r + 1) * cellPx;
        const x1 = pad + c * cellPx;
        const x2 = x1 + cellPx;
        if (puzzle.cageIdGrid[r + 1][c] !== cid) {
          thickLines.push({ x1, y1: y, x2, y2: y });
        } else {
          thinLines.push({ x1, y1: y, x2, y2: y });
        }
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${svgSize} ${svgSize}`}
      width={svgSize}
      height={svgSize}
      className={
        compact
          ? 'mx-auto block max-h-[96mm] w-auto max-w-full'
          : n === 3
            ? 'mx-auto block max-h-[88mm] w-auto max-w-full'
            : 'mx-auto block max-h-[148mm] w-auto max-w-full'
      }
      role="img"
      aria-label={`${puzzle.label}${showSolution ? ' Solution' : ''}`}
    >
      {/* White grid backdrop */}
      <rect
        x={pad}
        y={pad}
        width={gridPx}
        height={gridPx}
        fill="#ffffff"
      />

      {/* Thin intra-cage gridlines (0.75px) */}
      {thinLines.map((line, idx) => (
        <line
          key={`thin-${idx}`}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          stroke="#999999"
          strokeWidth={0.75}
        />
      ))}

      {/* Thick cage boundary walls (2.5px) */}
      {thickLines.map((line, idx) => (
        <line
          key={`thick-${idx}`}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          stroke="#111111"
          strokeWidth={2.5}
          strokeLinecap="square"
        />
      ))}

      {/* Crisp outer border frame */}
      <rect
        x={pad}
        y={pad}
        width={gridPx}
        height={gridPx}
        fill="none"
        stroke="#111111"
        strokeWidth={3}
      />

      {/* Top-left cage clues & optional solved digits */}
      {Array.from({ length: n }).map((_, r) =>
        Array.from({ length: n }).map((__, c) => {
          const x = pad + c * cellPx;
          const y = pad + r * cellPx;
          const clue = anchorMap.get(`${r},${c}`);
          return (
            <g key={`cell-${r}-${c}`}>
              {clue && (
                <text
                  x={x + 6}
                  y={y + clueFontSize + 2}
                  fontSize={clueFontSize}
                  fontWeight={700}
                  fill="#111111"
                  style={{ fontFamily: 'inherit' }}
                >
                  {clue}
                </text>
              )}
              {showSolution && (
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
                  {puzzle.solution[r][c]}
                </text>
              )}
            </g>
          );
        }),
      )}
    </svg>
  );
}

export function KenKenSheet({
  sheet,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: KenKenSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const digitList = Array.from({ length: sheet.size }, (_, i) => i + 1).join(', ');
  const isDual = sheet.puzzles.length === 2;
  const defaultTitle = `KenKen / Calcudoku Logic Grid · ${sheet.size} × ${sheet.size}`;
  const defaultDirections = `Fill every row and every column with the digits ${digitList} (once per row and once per column). Combine the digits in each thick-bordered cage to make the target (+, −, ×, ÷) shown in its top-left corner. A single-square cage with no operation sign is a freebie!`;

  return (
    <>
      {/* PAGE 1: STUDENT KENKEN / CALCUDOKU SHEET (A4 Portrait, Monochrome) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="kenken-student-page"
        data-font-family={effectiveFont}
      >
        <PuzzleSheetHeader
          defaultTitle={defaultTitle}
          gradeAndTierLabel={`Grade ${sheet.grade} · ${TIER_LABEL[sheet.tier]}`}
          options={effectiveOptions}
          customTitle={edits?.title}
          onTitleChange={onEditTitle}
          onSchoolNameChange={onSchoolNameChange}
        />

        {/* Inline-Editable Rules Box */}
        <PuzzleSheetDirections
          defaultDirections={defaultDirections}
          customDirections={edits?.directions}
          onDirectionsChange={onEditDirections}
          options={effectiveOptions}
          label="How to Play:"
          boxed
          className="bg-[#f8f8f8]"
        />

        {/* Main Grid Area */}
        <section
          className={`flex flex-1 flex-col items-center justify-center ${
            isDual ? 'mt-3 gap-4' : 'mt-5'
          }`}
        >
          {sheet.puzzles.map((puzzle) => (
            <div
              key={puzzle.id}
              className="kenken-card flex flex-col items-center"
            >
              <p className="mb-1.5 text-[10.5pt] font-bold text-[#111111]">
                {puzzle.label}
              </p>
              <KenKenGridSvg puzzle={puzzle} showSolution={false} />
            </div>
          ))}
        </section>

        {/* Quick Strategy Tip & Footer */}
        <PuzzleSheetFooter
          leftText="Tip: Start with single-square freebies, then check ÷ and × cages!"
          rightText={`Seed: ${sheet.seed} · ${sheet.size}×${sheet.size} Unique Solution`}
          options={effectiveOptions}
          className="mt-3"
        />
      </article>

      {/* PAGE 2: TEACHER ANSWER KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="kenken-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Answer Key · KenKen / Calcudoku ({sheet.size} × {sheet.size})
              </h2>
              <p className="text-[9pt] text-[#333333]">
                Grade {sheet.grade} ({TIER_LABEL[sheet.tier]}) · Verified Unique Solution
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {sheet.seed}
            </span>
          </header>

          <section
            className={`flex flex-1 flex-col items-center justify-center ${
              isDual ? 'mt-4 gap-6' : 'mt-6'
            }`}
          >
            {sheet.puzzles.map((puzzle) => (
              <div key={puzzle.id} className="kenken-card flex flex-col items-center">
                <p className="mb-2 text-[10.5pt] font-bold text-[#111111]">
                  {puzzle.label} — Solution
                </p>
                <KenKenGridSvg puzzle={puzzle} showSolution compact={isDual} />
              </div>
            ))}
          </section>

          <footer className="mt-3 flex items-center justify-between border-t border-[#cccccc] pt-1.5 text-[8.5pt] text-[#444444]">
            <span>Every row and column contains digits {digitList} exactly once.</span>
            <span className="tabular-nums">Seed: {sheet.seed}</span>
          </footer>
        </article>
      )}
    </>
  );
}
