import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type {
  GeneratedTarsiaPuzzle,
  TarsiaEdgeSlot,
  TarsiaTrianglePiece,
} from '../../engine/puzzles/tarsiaGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText, SvgMathLabel } from './MathText';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface TarsiaJigsawSheetProps extends PuzzleSheetEditCallbacks {
  puzzle: GeneratedTarsiaPuzzle;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  schoolName?: string;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

/**
 * Renders a single right-isosceles Tarsia triangle piece inside a unit square of size `S`
 * positioned at `(originX, originY)` with `half === 'TL'` (0°) or `'BR'` (180°).
 *
 * Every edge label is strictly inset along its inward normal toward the triangle's center
 * and rotated cleanly (0°, 90°, ±45° / 135° / 180°), guaranteeing zero overlap at acute corners.
 */
function TarsiaTriangleSvg({
  piece,
  originX,
  originY,
  squareSize,
  half,
  showPairNumbers = false,
}: {
  piece: TarsiaTrianglePiece;
  originX: number;
  originY: number;
  squareSize: number;
  half: 'TL' | 'BR';
  showPairNumbers?: boolean;
}) {
  const s = squareSize;
  const isBr = half === 'BR';
  const cx = originX + s / 2;
  const cy = originY + s / 2;

  // Local canonical triangle vertices (right angle at 0,0) rotated 180° around square center for BR
  const transform = isBr
    ? `translate(${cx}, ${cy}) rotate(180) translate(${-s / 2}, ${-s / 2})`
    : `translate(${originX}, ${originY})`;

  // Edge label anchors in local canonical TL coordinates (0..s, 0..s):
  // - legTop (0,0)->(s,0):     center (0.42s, 0.118s), angle 180° (faces inward!)
  // - legLeft (0,s)->(0,0):    center (0.118s, 0.42s), angle 90°  (faces inward!)
  // - hypotenuse (s,0)->(0,s): center (0.415s, 0.415s), angle -45° (faces inward!)
  const edgeSpecs: Array<{
    slot: TarsiaEdgeSlot;
    x: number;
    y: number;
    angleDeg: number;
    maxW: number;
  }> = [
    {
      slot: 'legTop',
      x: s * 0.42,
      y: s * 0.12,
      angleDeg: 180,
      maxW: s * 0.66,
    },
    {
      slot: 'legLeft',
      x: s * 0.12,
      y: s * 0.42,
      angleDeg: 90,
      maxW: s * 0.66,
    },
    {
      slot: 'hypotenuse',
      x: s * 0.415,
      y: s * 0.415,
      angleDeg: -45,
      maxW: s * 0.88,
    },
  ];

  const baseFont = s >= 230 ? 13 : 11.2;

  return (
    <g transform={transform}>
      {/* Triangle body */}
      <polygon
        points={`0,0 ${s},0 0,${s}`}
        fill="#ffffff"
        stroke="#111111"
        strokeWidth={1.6}
        strokeLinejoin="miter"
      />

      {/* Subtle corner orientation dot in right-angle corner on Answer Key only */}
      {showPairNumbers && (
        <text
          x={s * 0.25}
          y={s * 0.25}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={8.5}
          fontWeight={700}
          fill="#666666"
        >
          {piece.id}
        </text>
      )}

      {edgeSpecs.map((spec) => {
        const edge = piece.edges[spec.slot];
        if (!edge.text) return null;
        return (
          <g key={spec.slot}>
            <SvgMathLabel
              text={edge.text}
              x={spec.x}
              y={spec.y}
              angleDeg={spec.angleDeg}
              maxWidthPx={spec.maxW}
              baseFontSize={baseFont}
              fontWeight={edge.kind === 'answer' ? 700 : 600}
              fill="#111111"
            />
          </g>
        );
      })}
    </g>
  );
}

/** Tiny monochrome scissor SVG mark for cut-out perimeter */
function ScissorMark({ x, y, rotate = 0 }: { x: number; y: number; rotate?: number }) {
  return (
    <g transform={`translate(${x}, ${y}) rotate(${rotate}) scale(0.7)`} stroke="#111111" strokeWidth="1.6" fill="none">
      <circle cx="-5" cy="-4" r="3" />
      <circle cx="-5" cy="4" r="3" />
      <line x1="-2" y1="-2.5" x2="9" y2="3.5" />
      <line x1="-2" y1="2.5" x2="9" y2="-3.5" />
    </g>
  );
}

export function TarsiaJigsawSheet({
  puzzle,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: TarsiaJigsawSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const defaultTitle = `Tarsia Triangle Jigsaw · ${puzzle.unitTitle}`;
  const defaultDirections = `Cut out all ${puzzle.size} triangles along the dashed and solid lines. Match every question edge to its exact answer edge to assemble a ${puzzle.size === 8 ? '2 × 2 square' : '4 × 2 rectangle'}${
    puzzle.includeDecoys
      ? '. Watch out — some outer edges contain decoys that have no match!'
      : ' with blank outer edges.'
  }`;
  const subtitle = `${puzzle.size} Triangles (${puzzle.matches.length} matched pairs)${puzzle.includeDecoys ? ' · Challenge Outer Decoys ON' : ''}${puzzle.unscrambled ? ' · Pre-Cut Unscrambled Layout' : ' · Scrambled Cut-Out Sheet'}`;

  // SVG layout dimensions calibrated for A4 Landscape (297mm x 210mm, ~1020x590 printable SVG area)
  const squareSize = puzzle.size === 8 ? 250 : 226;
  const gap = puzzle.unscrambled ? 0 : 12;
  const pad = 22;

  const cutSvgW = pad * 2 + puzzle.cols * squareSize + (puzzle.cols - 1) * gap;
  const cutSvgH = pad * 2 + puzzle.rows * squareSize + (puzzle.rows - 1) * gap;

  const keySquareSize = puzzle.size === 8 ? 195 : 178;
  const keySvgW = pad * 2 + puzzle.cols * keySquareSize;
  const keySvgH = pad * 2 + puzzle.rows * keySquareSize;

  return (
    <>
      {/* PAGE 1: STUDENT CUT-OUT SHEET (A4 Landscape, strictly monochrome) */}
      <article
        className="a4-sheet a4-landscape a4-spacing-compact"
        style={sheetStyle}
        data-testid="tarsia-student-page"
        data-font-family={effectiveFont}
      >
        <PuzzleSheetHeader
          defaultTitle={defaultTitle}
          gradeAndTierLabel={`Grade ${puzzle.grade} · ${TIER_LABEL[puzzle.tier]}`}
          subtitle={subtitle}
          options={effectiveOptions}
          customTitle={edits?.title}
          onTitleChange={onEditTitle}
          onSchoolNameChange={onSchoolNameChange}
          nameLabel="Name / Group"
          compact
        />

        <PuzzleSheetDirections
          defaultDirections={defaultDirections}
          customDirections={edits?.directions}
          onDirectionsChange={onEditDirections}
          options={effectiveOptions}
          className="mt-1.5 text-[9pt]"
        />

        <div className="mt-2 flex flex-1 items-center justify-center">
          <svg
            viewBox={`0 0 ${cutSvgW} ${cutSvgH}`}
            className="max-h-[146mm] w-auto max-w-full"
            role="img"
            aria-label={`Tarsia ${puzzle.size}-triangle cut-out puzzle sheet`}
          >
            {/* Outer dashed scissor frame */}
            <rect
              x={pad - 8}
              y={pad - 8}
              width={cutSvgW - (pad - 8) * 2}
              height={cutSvgH - (pad - 8) * 2}
              fill="none"
              stroke="#111111"
              strokeWidth={1.2}
              strokeDasharray="6 4"
            />
            <ScissorMark x={pad + 24} y={pad - 8} />
            <ScissorMark x={cutSvgW - pad - 24} y={cutSvgH - pad + 8} rotate={180} />

            {/* Render each cut-out triangle */}
            {puzzle.cutoutPlacements.map((placement) => {
              const x = pad + placement.cutCol * (squareSize + gap);
              const y = pad + placement.cutRow * (squareSize + gap);
              return (
                <TarsiaTriangleSvg
                  key={`${placement.piece.id}-${placement.cutCol}-${placement.cutRow}-${placement.cutHalf}`}
                  piece={placement.piece}
                  originX={x}
                  originY={y}
                  squareSize={squareSize}
                  half={placement.cutHalf}
                />
              );
            })}
          </svg>
        </div>

        <PuzzleSheetFooter
          leftText="Cut along all lines · Match each question to its exact answer"
          rightText={`Seed: ${puzzle.seed} · ${puzzle.unitId}`}
          options={effectiveOptions}
          className="mt-1 pt-1"
        />
      </article>

      {/* PAGE 2: TEACHER SOLUTION KEY (A4 Landscape, strictly monochrome) */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-landscape a4-spacing-compact puzzle-page-break"
          style={sheetStyle}
          data-testid="tarsia-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Solution Key · Tarsia Jigsaw ({puzzle.unitTitle})
              </h2>
              <p className="text-[9pt] text-[#333333]">
                Grade {puzzle.grade} · {TIER_LABEL[puzzle.tier]} · Assembled{' '}
                {puzzle.size === 8 ? '2 × 2' : '4 × 2'} Solution &amp; Pair Check List
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {puzzle.seed}
            </span>
          </header>

          {/* Top: Assembled full rectangle */}
          <div className="mt-2 flex items-center justify-center">
            <svg
              viewBox={`0 0 ${keySvgW} ${keySvgH}`}
              className="max-h-[96mm] w-auto max-w-full"
              role="img"
              aria-label="Assembled Tarsia Teacher Solution Key"
            >
              {puzzle.pieces.map((piece) => {
                const x = pad + piece.solvedCol * keySquareSize;
                const y = pad + piece.solvedRow * keySquareSize;
                return (
                  <TarsiaTriangleSvg
                    key={piece.id}
                    piece={piece}
                    originX={x}
                    originY={y}
                    squareSize={keySquareSize}
                    half={piece.solvedHalf}
                    showPairNumbers
                  />
                );
              })}
              {/* Bold outer perimeter frame */}
              <rect
                x={pad}
                y={pad}
                width={puzzle.cols * keySquareSize}
                height={puzzle.rows * keySquareSize}
                fill="none"
                stroke="#111111"
                strokeWidth={2.6}
              />
            </svg>
          </div>

          {/* Bottom: Compact 3-column Pair Check list */}
          <div className="mt-2 border-t border-[#111111] pt-1.5">
            <p className="mb-1 text-[8.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Internal Matched Pairs ({puzzle.matches.length})
            </p>
            <div className="grid grid-cols-3 gap-x-4 gap-y-0.5 text-[8.3pt] leading-snug text-[#111111]">
              {puzzle.matches.map((m) => (
                <div
                  key={m.pairNumber}
                  className="flex items-baseline justify-between gap-2 border-b border-dotted border-[#cccccc] py-0.5"
                >
                  <span className="truncate">
                    <strong className="tabular-nums mr-1">{m.pairNumber}.</strong>
                    <MathText text={m.pair.prompt} />
                  </span>
                  <span className="shrink-0 font-bold">
                    = <MathText text={m.pair.answer} />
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
