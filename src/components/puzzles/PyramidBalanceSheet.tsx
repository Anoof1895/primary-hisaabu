import type { CSSProperties } from 'react';
import { formatDecimal } from '../../engine/fractions';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type {
  BalanceItemIcon,
  BalanceScalePuzzle,
  GeneratedPyramidBalanceSheet,
  NumberPyramidPuzzle,
} from '../../engine/puzzles/pyramidBalanceGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { SvgMathLabel } from './MathText';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface PyramidBalanceSheetProps extends PuzzleSheetEditCallbacks {
  sheet: GeneratedPyramidBalanceSheet;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

const MODE_BADGE = {
  whole: 'Whole Numbers',
  decimal: 'Decimals',
  fraction: 'Like Fractions',
  integer: 'Integers (+ / −)',
} as const;

function BrickPyramidSvg({
  pyramid,
  showSolution,
  compact = false,
}: {
  pyramid: NumberPyramidPuzzle;
  showSolution: boolean;
  compact?: boolean;
}) {
  const brickW = pyramid.rows === 4 ? 72 : 76;
  const brickH = pyramid.mode === 'fraction' ? 46 : 38;
  const padX = 8;
  const padY = 8;
  const totalW = pyramid.rows * brickW + padX * 2;
  const totalH = pyramid.rows * brickH + padY * 2;

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      width={totalW}
      height={totalH}
      className={
        compact
          ? 'mx-auto block max-h-[38mm] w-auto max-w-full'
          : 'mx-auto block max-h-[46mm] w-auto max-w-full'
      }
      role="img"
      aria-label={`${pyramid.label}${showSolution ? ' Solution' : ''}`}
    >
      {pyramid.displayValues.map((rowVals, r) => {
        const count = rowVals.length;
        const rowStartX = padX + ((pyramid.rows - count) * brickW) / 2;
        const y = padY + r * brickH;

        return rowVals.map((text, c) => {
          const x = rowStartX + c * brickW;
          const isGiven = pyramid.givenMask[r][c];
          const showText = isGiven || showSolution;
          const fill = !isGiven && showSolution ? '#efefef' : '#ffffff';

          return (
            <g key={`b-${r}-${c}`}>
              <rect
                x={x}
                y={y}
                width={brickW}
                height={brickH}
                fill={fill}
                stroke="#111111"
                strokeWidth={1.8}
              />
              {showText && (
                <SvgMathLabel
                  text={text}
                  x={x + brickW / 2}
                  y={y + brickH / 2}
                  maxWidthPx={brickW - 10}
                  baseFontSize={pyramid.mode === 'fraction' ? 14 : 15}
                  fontWeight={isGiven ? 700 : 700}
                  fill="#111111"
                />
              )}
            </g>
          );
        });
      })}
    </svg>
  );
}

function BalanceItemSvg({
  icon,
  x,
  y,
}: {
  icon: BalanceItemIcon;
  x: number;
  y: number;
}) {
  switch (icon) {
    case 'bag':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path
            d="M 5 8 Q 13 4 21 8 L 24 24 Q 24 28 19 28 L 7 28 Q 2 28 2 24 Z"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <path
            d="M 8 7 L 6 2 L 20 2 L 18 7"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <text
            x={13}
            y={20}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fontWeight={700}
            fill="#111111"
          >
            ?
          </text>
        </g>
      );
    case 'coconut':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <circle cx={13} cy={16} r={11} fill="#ffffff" stroke="#111111" strokeWidth={1.8} />
          <path d="M 9 6 L 13 2.5 L 17 6" fill="none" stroke="#111111" strokeWidth={1.6} strokeLinejoin="round" />
          <circle cx={10} cy={14} r={1.4} fill="#111111" />
          <circle cx={16} cy={14} r={1.4} fill="#111111" />
          <circle cx={13} cy={18} r={1.4} fill="#111111" />
        </g>
      );
    case 'shell':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path
            d="M 2 22 C 2 8 24 8 24 22 L 18 27 L 8 27 Z"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <line x1={13} y1={11} x2={13} y2={27} stroke="#111111" strokeWidth={1.3} />
          <line x1={8} y1={13} x2={10} y2={27} stroke="#111111" strokeWidth={1.2} />
          <line x1={18} y1={13} x2={16} y2={27} stroke="#111111" strokeWidth={1.2} />
        </g>
      );
    case 'box':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect x={2} y={6} width={22} height={21} rx={2} fill="#ffffff" stroke="#111111" strokeWidth={1.8} />
          <line x1={2} y1={13} x2={24} y2={13} stroke="#111111" strokeWidth={1.3} />
          <text
            x={13}
            y={21}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={11}
            fontWeight={700}
            fill="#111111"
          >
            ?
          </text>
        </g>
      );
  }
}

function PanContents({
  itemIcon,
  itemCount,
  weight,
  unitLabel,
  centerX,
  panY,
}: {
  itemIcon: BalanceItemIcon;
  itemCount: number;
  weight: number;
  unitLabel: string;
  centerX: number;
  panY: number;
}) {
  const weightText = `${formatDecimal(weight, 1)} ${unitLabel}`;
  const weightW = Math.max(48, weightText.length * 7.2 + 12);
  const weightH = 26;

  // Arrange icons neatly (if >= 4 items, use 2 compact rows; else 1 row beside weight block)
  const iconSlotW = 28;
  const maxSingleRow = itemCount <= 3;

  if (itemCount === 0) {
    return (
      <g>
        <rect
          x={centerX - weightW / 2}
          y={panY - weightH - 2}
          width={weightW}
          height={weightH}
          rx={3}
          fill="#f2f2f2"
          stroke="#111111"
          strokeWidth={1.8}
        />
        <text
          x={centerX}
          y={panY - weightH / 2 - 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={12}
          fontWeight={700}
          fill="#111111"
        >
          {weightText}
        </text>
      </g>
    );
  }

  if (maxSingleRow) {
    const itemsW = itemCount * iconSlotW;
    const totalW = itemsW + 8 + weightW;
    const startX = centerX - totalW / 2;
    return (
      <g>
        {Array.from({ length: itemCount }).map((_, idx) => (
          <BalanceItemSvg
            key={idx}
            icon={itemIcon}
            x={startX + idx * iconSlotW}
            y={panY - 30}
          />
        ))}
        <rect
          x={startX + itemsW + 6}
          y={panY - weightH - 2}
          width={weightW}
          height={weightH}
          rx={3}
          fill="#f2f2f2"
          stroke="#111111"
          strokeWidth={1.8}
        />
        <text
          x={startX + itemsW + 6 + weightW / 2}
          y={panY - weightH / 2 - 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={11.5}
          fontWeight={700}
          fill="#111111"
        >
          {weightText}
        </text>
      </g>
    );
  }

  // 4 or 5 items: stack 2 rows cleanly beside the weight block
  const bottomCount = Math.ceil(itemCount / 2);
  const topCount = itemCount - bottomCount;
  const itemsW = bottomCount * iconSlotW;
  const totalW = itemsW + 8 + weightW;
  const startX = centerX - totalW / 2;

  return (
    <g>
      {Array.from({ length: bottomCount }).map((_, idx) => (
        <BalanceItemSvg
          key={`bot-${idx}`}
          icon={itemIcon}
          x={startX + idx * iconSlotW}
          y={panY - 30}
        />
      ))}
      {Array.from({ length: topCount }).map((_, idx) => (
        <BalanceItemSvg
          key={`top-${idx}`}
          icon={itemIcon}
          x={startX + ((bottomCount - topCount) * iconSlotW) / 2 + idx * iconSlotW}
          y={panY - 58}
        />
      ))}
      <rect
        x={startX + itemsW + 6}
        y={panY - weightH - 2}
        width={weightW}
        height={weightH}
        rx={3}
        fill="#f2f2f2"
        stroke="#111111"
        strokeWidth={1.8}
      />
      <text
        x={startX + itemsW + 6 + weightW / 2}
        y={panY - weightH / 2 - 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={11.5}
        fontWeight={700}
        fill="#111111"
      >
        {weightText}
      </text>
    </g>
  );
}

function BalanceScaleSvg({ balance }: { balance: BalanceScalePuzzle }) {
  const svgW = 540;
  const svgH = 132;
  const leftPanX = 135;
  const rightPanX = 405;
  const panY = 84;
  const beamY = 92;

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      width={svgW}
      height={svgH}
      className="mx-auto block max-h-[34mm] w-full max-w-[540px]"
      role="img"
      aria-label={`${balance.label}: ${balance.equationSummary}`}
    >
      {/* Left & right pan contents */}
      <PanContents
        itemIcon={balance.itemIcon}
        itemCount={balance.leftItemCount}
        weight={balance.leftWeight}
        unitLabel={balance.unitLabel}
        centerX={leftPanX}
        panY={panY}
      />
      <PanContents
        itemIcon={balance.itemIcon}
        itemCount={balance.rightItemCount}
        weight={balance.rightWeight}
        unitLabel={balance.unitLabel}
        centerX={rightPanX}
        panY={panY}
      />

      {/* Left Pan Tray */}
      <path
        d={`M ${leftPanX - 88} ${panY} L ${leftPanX + 88} ${panY} L ${leftPanX + 76} ${panY + 7} L ${leftPanX - 76} ${panY + 7} Z`}
        fill="#ffffff"
        stroke="#111111"
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* Right Pan Tray */}
      <path
        d={`M ${rightPanX - 88} ${panY} L ${rightPanX + 88} ${panY} L ${rightPanX + 76} ${panY + 7} L ${rightPanX - 76} ${panY + 7} Z`}
        fill="#ffffff"
        stroke="#111111"
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Horizontal Balanced Beam */}
      <line
        x1={leftPanX}
        y1={beamY}
        x2={rightPanX}
        y2={beamY}
        stroke="#111111"
        strokeWidth={3.5}
        strokeLinecap="round"
      />

      {/* Center Fulcrum Triangle + Base */}
      <polygon
        points={`${svgW / 2},${beamY + 2} ${svgW / 2 - 22},124 ${svgW / 2 + 22},124`}
        fill="#ffffff"
        stroke="#111111"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <circle cx={svgW / 2} cy={beamY} r={4.5} fill="#111111" />
      <line
        x1={svgW / 2 - 42}
        y1={124}
        x2={svgW / 2 + 42}
        y2={124}
        stroke="#111111"
        strokeWidth={2.5}
        strokeLinecap="round"
      />

      {/* Equals badge on fulcrum */}
      <text
        x={svgW / 2}
        y={114}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={13}
        fontWeight={700}
        fill="#111111"
      >
        =
      </text>
    </svg>
  );
}

export function PyramidBalanceSheet({
  sheet,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: PyramidBalanceSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '10.5pt',
  } as CSSProperties;

  const isThreePyramids = sheet.pyramids.length === 3;
  const defaultTitle = `Number Pyramids & Balance Scales · ${sheet.unitTitle}`;
  const defaultDirections =
    'In Part A, each brick equals the sum of the two bricks directly below it. In Part B, both scale pans are perfectly level — find the exact mass of one mystery item!';

  return (
    <>
      {/* PAGE 1: STUDENT NUMBER PYRAMIDS & BALANCE SCALES */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="pyramid-balance-student-page"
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

        <PuzzleSheetDirections
          defaultDirections={defaultDirections}
          customDirections={edits?.directions}
          onDirectionsChange={onEditDirections}
          options={effectiveOptions}
        />

        {/* PART A: BRICK-WALL NUMBER PYRAMIDS */}
        <section className="mt-2.5">
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <h2 className="text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Part A · Brick-Wall Number Pyramids
            </h2>
            <span className="rounded border border-[#111111] px-2 py-0.5 text-[8pt] font-semibold text-[#111111]">
              {MODE_BADGE[sheet.numberMode]}
            </span>
          </div>

          <div
            className={`grid gap-3 ${isThreePyramids ? 'grid-cols-3' : 'grid-cols-2'}`}
          >
            {sheet.pyramids.map((pyr) => (
              <div
                key={pyr.id}
                className="pyramid-card flex flex-col items-center rounded-lg border-[1.4px] border-[#111111] px-2.5 py-2.5"
              >
                <p className="mb-1.5 text-[9.5pt] font-bold text-[#111111]">
                  {pyr.label}
                </p>
                <BrickPyramidSvg pyramid={pyr} showSolution={false} compact={isThreePyramids} />
              </div>
            ))}
          </div>
        </section>

        {/* PART B: TWO-PAN BALANCE SCALE PUZZLES */}
        <section className="mt-4 flex-1">
          <h2 className="mb-2 text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
            Part B · Balanced Scale Reasoning
          </h2>

          <div className="space-y-3">
            {sheet.balances.map((bal) => (
              <div
                key={bal.id}
                className="balance-card rounded-lg border-[1.4px] border-[#111111] px-3.5 py-2.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[10pt] font-bold text-[#111111]">
                    {bal.label}
                  </p>
                  <span className="text-[8.8pt] text-[#333333]">
                    {bal.equationSummary}
                  </span>
                </div>

                <div className="my-1.5">
                  <BalanceScaleSvg balance={bal} />
                </div>

                <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-dotted border-[#cccccc] pt-1.5 text-[9.8pt] font-semibold text-[#111111]">
                  <span>
                    1 {bal.itemNameSingular} ={' '}
                    <span className="inline-block w-24 border-b-[1.5px] border-[#111111]" />{' '}
                    {bal.unitLabel}
                  </span>
                  <span className="text-[8.5pt] font-normal text-[#555555]">
                    Check by adding both sides!
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <PuzzleSheetFooter
          leftText="Every pyramid and balance scale has one exact unique solution"
          rightText={`Seed: ${sheet.seed} · ${sheet.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: TEACHER ANSWER KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="pyramid-balance-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Answer Key · Number Pyramids &amp; Balance Scales
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {sheet.unitTitle} · Grade {sheet.grade} ({TIER_LABEL[sheet.tier]}) · Shaded bricks show student answers
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {sheet.seed}
            </span>
          </header>

          {/* Completed Pyramids */}
          <section className="mt-4">
            <h3 className="mb-2 text-[10pt] font-bold uppercase tracking-wide text-[#111111]">
              Part A · Completed Number Pyramids
            </h3>
            <div
              className={`grid gap-3 ${isThreePyramids ? 'grid-cols-3' : 'grid-cols-2'}`}
            >
              {sheet.pyramids.map((pyr) => (
                <div
                  key={`sol-${pyr.id}`}
                  className="pyramid-card flex flex-col items-center rounded border border-[#111111] p-2.5"
                >
                  <p className="mb-1.5 text-[9.5pt] font-bold text-[#111111]">
                    {pyr.label}
                  </p>
                  <BrickPyramidSvg pyramid={pyr} showSolution compact={isThreePyramids} />
                </div>
              ))}
            </div>
          </section>

          {/* Balance Scale Solutions & Working */}
          <section className="mt-5 space-y-3">
            <h3 className="text-[10pt] font-bold uppercase tracking-wide text-[#111111]">
              Part B · Balance Scale Solutions &amp; Working
            </h3>
            {sheet.balances.map((bal) => (
              <div
                key={`sol-${bal.id}`}
                className="balance-card rounded border border-[#111111] p-3"
              >
                <p className="text-[10.5pt] font-bold text-[#111111]">
                  {bal.label} ({bal.equationSummary}) —{' '}
                  <span className="underline">
                    1 {bal.itemNameSingular} = {bal.solutionText}
                  </span>
                </p>
                <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[9.5pt] text-[#222222]">
                  {bal.workingSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        </article>
      )}
    </>
  );
}
