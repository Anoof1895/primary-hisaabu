import { ArrowLeftRight, RefreshCw, X } from 'lucide-react';
import { type CSSProperties, useEffect, useId, useRef, useState } from 'react';
import {
  OPERATOR_SYMBOLS,
  resolveDrillAutoColumns,
  resolveDrillItemStyle,
  type ArithmeticDrillItem,
  type ArithmeticOperator,
  type DrillItemStyle,
  type GeneratedDrillSheet,
} from '../engine/arithmeticDrills';
import {
  DEFAULT_PAPER_OPTIONS,
  getPrintableHeightPx,
  getPrintMarginMm,
  getSheetFontFamilyCss,
} from '../engine/paperOptions';
import type { PaperOptions, PaperSpacing } from '../engine/types';

export interface ArithmeticDrillSheetProps {
  sheet: GeneratedDrillSheet;
  paperOptions?: PaperOptions;
  includeAnswerKey: boolean;
  customTitle: string;
  onCustomTitleChange: (title: string) => void;
  onSchoolNameChange: (name: string) => void;
  onTightenToFitOnePage?: () => void;
  onCycleItemStyle: (displayIndex: number) => void;
  onSwapItem: (displayIndex: number) => void;
  onRemoveItem: (displayIndex: number) => void;
  canRemoveItem: boolean;
}

/** 210mm at standard 96 CSS DPI = 793.7px */
const A4_PORTRAIT_WIDTH_PX = 794;
/** 297mm at standard 96 CSS DPI = 1122.5px */
const A4_LANDSCAPE_WIDTH_PX = 1123;

interface DrillSpacingMetrics {
  headerPb: string;
  detailsMt: string;
  sprintMt: string;
  directionsMt: string;
  gridBase: string;
  gridDenseY: string;
  twoDigitMulWorkH: string;
  standardWorkH: string;
  longDivWorkH: string;
  footerPt: string;
}

const DRILL_SPACING: Record<PaperSpacing, DrillSpacingMetrics> = {
  compact: {
    headerPb: 'pb-1.5',
    detailsMt: 'mt-1.5',
    sprintMt: 'mt-1.5 py-1 px-2.5',
    directionsMt: 'mt-1.5',
    gridBase: 'mt-2 mb-1.5 gap-x-4 gap-y-2',
    gridDenseY: 'gap-y-1.5',
    twoDigitMulWorkH: 'h-[2.7em]',
    standardWorkH: 'h-[1.35em]',
    longDivWorkH: 'h-[3.8em]',
    footerPt: 'pt-1.5',
  },
  standard: {
    headerPb: 'pb-2.5',
    detailsMt: 'mt-2',
    sprintMt: 'mt-2 py-1.5 px-3',
    directionsMt: 'mt-2',
    gridBase: 'mt-3 mb-2 gap-x-5 gap-y-3',
    gridDenseY: 'gap-y-2.5',
    twoDigitMulWorkH: 'h-[3.25em]',
    standardWorkH: 'h-[1.6em]',
    longDivWorkH: 'h-[4.8em]',
    footerPt: 'pt-2',
  },
  spacious: {
    headerPb: 'pb-3',
    detailsMt: 'mt-3',
    sprintMt: 'mt-2.5 py-2 px-3.5',
    directionsMt: 'mt-2.5',
    gridBase: 'mt-4 mb-2.5 gap-x-6 gap-y-4.5',
    gridDenseY: 'gap-y-3.5',
    twoDigitMulWorkH: 'h-[4.0em]',
    standardWorkH: 'h-[1.9em]',
    longDivWorkH: 'h-[5.8em]',
    footerPt: 'pt-2.5',
  },
};

function getTrueMathSymbol(op: ArithmeticOperator): '+' | '−' | '×' | '÷' {
  return OPERATOR_SYMBOLS[op];
}

const STYLE_BADGE_LABELS: Record<DrillItemStyle, string> = {
  horizontal: 'Horiz',
  vertical: 'Stack',
  'long-division': 'Long Div',
};

interface VerticalGridModel {
  /** Column types across all grid columns (including optional leading operator column): 'op' | 'digit' | 'dot'. */
  colTypes: Array<'op' | 'digit' | 'dot'>;
  /** Index of the column where the operator symbol sits (always strictly 1 slot left of the widest operand). */
  operatorColIndex: number;
  /** First column index occupied by the widest operand (a or b). */
  operandStartIndex: number;
  /** First column index that receives answer boxes (always 1 if dedicated op column exists, else 0). */
  answerStartIndex: number;
  rowA: string[];
  rowB: string[];
  rowResult: string[];
  showCarryRow: boolean;
  isTwoDigitMul: boolean;
}

/**
 * Aligns operand strings into exact column cells so digits (and decimal points) line up
 * cleanly across ALL 7 classroom fonts (including Times New Roman and Andika), while placing
 * the true math operator (+, −, ×, ÷) strictly 1 slot to the left of the widest operand.
 */
function buildVerticalGridModel(
  item: ArithmeticDrillItem,
  showGridBoxes: boolean,
): VerticalGridModel {
  const isAddOrSub =
    item.operator === 'addition' || item.operator === 'subtraction';
  const hasAlignedDecimal = isAddOrSub && item.decimalPlaces > 0;
  const isTwoDigitMul =
    item.operator === 'multiplication' &&
    item.problemType === 'standard' &&
    item.bRaw.replace(/[^0-9]/g, '').length >= 2;
  const includeResultCols = showGridBoxes || item.problemType === 'missing-number';

  if (hasAlignedDecimal) {
    const splitDec = (raw: string): [string, string] => {
      const clean = raw.replace(/^−/, '');
      const parts = clean.split('.');
      return [parts[0] ?? '0', parts[1] ?? ''];
    };
    const [intA, fracA] = splitDec(item.aRaw);
    const [intB, fracB] = splitDec(item.bRaw);
    const [intR, fracR] = splitDec(item.resultRaw);
    const operandInt = Math.max(intA.length, intB.length);
    const maxInt = includeResultCols
      ? Math.max(operandInt, intR.length)
      : operandInt;
    const maxFrac = Math.max(fracA.length, fracB.length, fracR.length);
    const leadingExtra = maxInt - operandInt;
    const hasDedicatedOpCol = leadingExtra === 0;
    const answerStartIndex = hasDedicatedOpCol ? 1 : 0;
    const operandStartIndex = answerStartIndex + leadingExtra;
    const operatorColIndex = operandStartIndex - 1;

    const valueCols: Array<'digit' | 'dot'> = [
      ...Array<'digit'>(maxInt).fill('digit'),
      'dot',
      ...Array<'digit'>(maxFrac).fill('digit'),
    ];
    const colTypes: Array<'op' | 'digit' | 'dot'> = hasDedicatedOpCol
      ? ['op', ...valueCols]
      : valueCols;

    const padRow = (intPart: string, fracPart: string): string[] => {
      const leftPad = Array<string>(maxInt - intPart.length).fill('');
      const intChars = intPart.split('');
      const fracChars = fracPart
        .padEnd(maxFrac, ' ')
        .split('')
        .map((c) => (c === ' ' ? '' : c));
      const vals = [...leftPad, ...intChars, '.', ...fracChars];
      return hasDedicatedOpCol ? ['', ...vals] : vals;
    };

    return {
      colTypes,
      operatorColIndex,
      operandStartIndex,
      answerStartIndex,
      rowA: padRow(intA, fracA),
      rowB: padRow(intB, fracB),
      rowResult: padRow(intR, fracR),
      showCarryRow: true,
      isTwoDigitMul: false,
    };
  }

  // Whole-number alignment (or decimal × whole number, right-aligned by character)
  const charsA = item.aRaw.split('');
  const charsB = item.bRaw.split('');
  const charsR = item.resultRaw.replace(/^−/, '').split('');
  const operandWidth = Math.max(charsA.length, charsB.length);
  const valueWidth = includeResultCols
    ? Math.max(
        operandWidth,
        item.operator === 'addition' || item.operator === 'multiplication'
          ? charsR.length
          : operandWidth,
      )
    : operandWidth;

  const leadingExtra = valueWidth - operandWidth;
  const hasDedicatedOpCol = leadingExtra === 0;
  const answerStartIndex = hasDedicatedOpCol ? 1 : 0;
  const operandStartIndex = answerStartIndex + leadingExtra;
  const operatorColIndex = operandStartIndex - 1;
  const totalCols = valueWidth + (hasDedicatedOpCol ? 1 : 0);

  const rightAlign = (chars: string[]): string[] => {
    const pad = Math.max(0, totalCols - chars.length);
    return [...Array<string>(pad).fill(''), ...chars];
  };

  const rowA = rightAlign(charsA);
  const rowB = rightAlign(charsB);
  const rowResult = rightAlign(charsR.slice(-valueWidth));
  const colTypes: Array<'op' | 'digit' | 'dot'> = Array.from(
    { length: totalCols },
    (_, idx) => {
      if (hasDedicatedOpCol && idx === 0) return 'op';
      if (rowA[idx] === '.' || rowB[idx] === '.') return 'dot';
      return 'digit';
    },
  );

  return {
    colTypes,
    operatorColIndex,
    operandStartIndex,
    answerStartIndex,
    rowA,
    rowB,
    rowResult,
    showCarryRow: item.operator !== 'division',
    isTwoDigitMul,
  };
}

function HorizontalDrillProblem({ item }: { item: ArithmeticDrillItem }) {
  const symbol = getTrueMathSymbol(item.operator);
  const isShort =
    item.aDisplay.length <= 2 &&
    item.bDisplay.length <= 2 &&
    item.problemType === 'standard';
  const blankClass = isShort
    ? 'inline-block min-w-[2.8em] border-b-[1.5px] border-[#111111] align-baseline'
    : 'inline-block min-w-[4.2em] border-b-[1.5px] border-[#111111] align-baseline';

  if (item.problemType === 'missing-number') {
    return (
      <div
        data-testid={`drill-render-horizontal-${item.number}`}
        className="tabular-nums flex flex-wrap items-baseline gap-x-[0.35em] text-[1.08em] leading-snug font-medium text-[#111111]"
      >
        {item.missingSlot === 'first' ? (
          <>
            <span className={blankClass} aria-label="Missing first number">
              &nbsp;
            </span>
            <span>{symbol}</span>
            <span>{item.bDisplay}</span>
            <span>=</span>
            <span>{item.resultDisplay}</span>
          </>
        ) : (
          <>
            <span>{item.aDisplay}</span>
            <span>{symbol}</span>
            <span className={blankClass} aria-label="Missing second number">
              &nbsp;
            </span>
            <span>=</span>
            <span>{item.resultDisplay}</span>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid={`drill-render-horizontal-${item.number}`}
      className="tabular-nums flex items-baseline gap-x-[0.32em] text-[1.08em] leading-snug font-medium text-[#111111] whitespace-nowrap"
    >
      <span>{item.aDisplay}</span>
      <span>{symbol}</span>
      <span>{item.bDisplay}</span>
      <span>=</span>
      <span className={blankClass} aria-label="Answer blank">
        &nbsp;
      </span>
    </div>
  );
}

function VerticalDrillProblem({
  item,
  showGridBoxes,
  twoDigitMulWorkH,
  standardWorkH,
}: {
  item: ArithmeticDrillItem;
  showGridBoxes: boolean;
  twoDigitMulWorkH: string;
  standardWorkH: string;
}) {
  const symbol = getTrueMathSymbol(item.operator);
  const model = buildVerticalGridModel(item, showGridBoxes);
  const gridTemplateColumns = model.colTypes
    .map((t) => {
      if (t === 'op') return showGridBoxes ? '1.3em' : '1.05em';
      if (t === 'dot') return showGridBoxes ? '0.68em' : '0.42em';
      return showGridBoxes ? '1.46em' : '0.88em';
    })
    .join(' ');

  const hideFirst =
    item.problemType === 'missing-number' && item.missingSlot === 'first';
  const hideSecond =
    item.problemType === 'missing-number' && item.missingSlot === 'second';
  const showKnownResult = item.problemType === 'missing-number';

  if (showGridBoxes) {
    return (
      <div
        data-testid={`drill-render-vertical-grid-${item.number}`}
        className="tabular-nums inline-block text-[1.0em] text-[#111111]"
      >
        <div className="grid items-center" style={{ gridTemplateColumns }}>
          {/* Row 0: Carry / Borrow headroom boxes above operand columns */}
          {model.showCarryRow &&
            model.colTypes.map((colType, idx) => (
              <div
                key={`carry-${idx}`}
                aria-hidden="true"
                className={
                  idx < model.operandStartIndex || colType !== 'digit'
                    ? 'h-[1.05em]'
                    : 'h-[1.05em] border-t border-r border-l border-dashed border-[#C4C4C4]'
                }
              />
            ))}

          {/* Row 1: Top operand A */}
          {model.rowA.map((ch, idx) =>
            idx < model.operandStartIndex ? (
              <div key={`a-${idx}`} className="h-[1.52em]" aria-hidden="true" />
            ) : (
              <div
                key={`a-${idx}`}
                className="flex h-[1.52em] items-center justify-center border border-[#9CA3AF] bg-white font-semibold leading-none"
              >
                {hideFirst ? '' : ch}
              </div>
            ),
          )}

          {/* Row 2: Operator (strictly 1 slot left of widest operand) + Bottom operand B */}
          {model.rowB.map((ch, idx) => {
            if (idx === model.operatorColIndex) {
              return (
                <div
                  key={`b-${idx}`}
                  data-testid={`drill-op-slot-${item.number}`}
                  className="flex h-[1.52em] items-center justify-center pr-0.5 font-bold leading-none"
                >
                  {symbol}
                </div>
              );
            }
            if (idx < model.operandStartIndex) {
              return (
                <div key={`b-${idx}`} className="h-[1.52em]" aria-hidden="true" />
              );
            }
            return (
              <div
                key={`b-${idx}`}
                className="flex h-[1.52em] items-center justify-center border border-[#9CA3AF] bg-white font-semibold leading-none"
              >
                {hideSecond ? '' : ch}
              </div>
            );
          })}

          {/* Continuous full-width equals rule (zero gap across operator and all columns) */}
          <div
            style={{ gridColumn: `1 / span ${model.colTypes.length}` }}
            className="h-[2px] bg-[#111111]"
            aria-hidden="true"
          />

          {/* Partial-product grid rows for 2-digit vertical multiplication */}
          {model.isTwoDigitMul ? (
            <>
              {[0, 1].map((partialRow) => (
                <div key={`pp-wrap-${partialRow}`} className="contents">
                  {model.colTypes.map((_, idx) =>
                    idx < model.answerStartIndex ? (
                      <div
                        key={`pp-${partialRow}-${idx}`}
                        className={`h-[1.44em] ${
                          partialRow === 1
                            ? 'flex items-center justify-center text-[0.85em] font-bold'
                            : ''
                        }`}
                        aria-hidden="true"
                      >
                        {partialRow === 1 ? '+' : ''}
                      </div>
                    ) : (
                      <div
                        key={`pp-${partialRow}-${idx}`}
                        className="h-[1.44em] border border-[#BDBDBD] bg-white"
                      />
                    ),
                  )}
                </div>
              ))}
              {/* Continuous sum rule */}
              <div
                style={{ gridColumn: `1 / span ${model.colTypes.length}` }}
                className="h-[1.5px] bg-[#111111]"
                aria-hidden="true"
              />
              {/* Final sum row */}
              {model.colTypes.map((_, idx) =>
                idx < model.answerStartIndex ? (
                  <div
                    key={`ans-${idx}`}
                    className="h-[1.52em]"
                    aria-hidden="true"
                  />
                ) : (
                  <div
                    key={`ans-${idx}`}
                    className="h-[1.52em] border border-[#9CA3AF] bg-white"
                  />
                ),
              )}
            </>
          ) : (
            model.rowResult.map((ch, idx) =>
              idx < model.answerStartIndex ? (
                <div
                  key={`ans-${idx}`}
                  className="h-[1.56em]"
                  aria-hidden="true"
                />
              ) : (
                <div
                  key={`ans-${idx}`}
                  className="flex h-[1.56em] items-center justify-center border border-[#9CA3AF] bg-white font-semibold leading-none"
                >
                  {showKnownResult ? ch : ''}
                </div>
              ),
            )
          )}
        </div>
      </div>
    );
  }

  // Plain textbook vertical stack (no grid boxes, tight operator alignment 1 slot left of widest operand)
  const operandSpan = model.colTypes.length - model.operandStartIndex;
  return (
    <div
      data-testid={`drill-render-vertical-${item.number}`}
      className="tabular-nums inline-block text-[1.12em] leading-[1.32] text-[#111111]"
    >
      {/* Headroom for carrying / borrowing */}
      {model.showCarryRow && <div className="h-[0.75em]" aria-hidden="true" />}

      <div className="grid items-center" style={{ gridTemplateColumns }}>
        {/* Row 1: Top operand A */}
        {hideFirst ? (
          <>
            {Array.from({ length: model.operandStartIndex }).map((_, i) => (
              <div key={`a-pad-${i}`} aria-hidden="true" />
            ))}
            <div
              style={{
                gridColumn: `${model.operandStartIndex + 1} / span ${operandSpan}`,
              }}
              className="my-0.5 h-[1.15em] border-b-[1.25px] border-dashed border-[#444444]"
              aria-label="Missing first number"
            />
          </>
        ) : (
          model.rowA.map((ch, idx) => (
            <div key={`a-${idx}`} className="text-center font-semibold">
              {ch}
            </div>
          ))
        )}

        {/* Row 2: Operator (strictly 1 slot left of widest operand) + Bottom operand B */}
        {hideSecond ? (
          <>
            {Array.from({ length: model.operandStartIndex }).map((_, idx) => (
              <div
                key={`b-pad-${idx}`}
                data-testid={
                  idx === model.operatorColIndex
                    ? `drill-op-slot-${item.number}`
                    : undefined
                }
                className={
                  idx === model.operatorColIndex
                    ? 'pr-0.5 pb-0.5 text-center font-bold'
                    : undefined
                }
                aria-hidden={idx !== model.operatorColIndex}
              >
                {idx === model.operatorColIndex ? symbol : ''}
              </div>
            ))}
            <div
              style={{
                gridColumn: `${model.operandStartIndex + 1} / span ${operandSpan}`,
              }}
              className="pb-1"
              aria-label="Missing second number"
            >
              <span className="block h-[1.1em] border-b border-dashed border-[#555555]" />
            </div>
          </>
        ) : (
          model.rowB.map((ch, idx) =>
            idx === model.operatorColIndex ? (
              <div
                key={`b-${idx}`}
                data-testid={`drill-op-slot-${item.number}`}
                className="pr-0.5 pb-0.5 text-center font-bold"
              >
                {symbol}
              </div>
            ) : (
              <div
                key={`b-${idx}`}
                className="pb-0.5 text-center font-semibold"
              >
                {ch}
              </div>
            ),
          )
        )}

        {/* Continuous full-width equals rule (zero gap across operator and all columns) */}
        <div
          style={{ gridColumn: `1 / span ${model.colTypes.length}` }}
          className="h-[1.8px] bg-[#111111]"
          aria-hidden="true"
        />

        {/* Result row for missing-number, or clean student working space */}
        {showKnownResult ? (
          model.rowResult.map((ch, idx) => (
            <div key={`res-${idx}`} className="pt-0.5 text-center font-semibold">
              {ch}
            </div>
          ))
        ) : (
          <div
            style={{ gridColumn: `1 / span ${model.colTypes.length}` }}
            className={model.isTwoDigitMul ? twoDigitMulWorkH : standardWorkH}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}

function LongDivisionDrillProblem({
  item,
  workHeightClass,
  showGridBoxes,
}: {
  item: ArithmeticDrillItem;
  workHeightClass: string;
  showGridBoxes: boolean;
}) {
  const dividendChars = item.aRaw.split('');
  return (
    <div
      data-testid={`drill-render-long-division-${item.number}`}
      className="tabular-nums inline-flex flex-col text-[1.1em] text-[#111111]"
    >
      {/* Headroom above vinculum bar for writing quotient digits */}
      <div className="flex items-end">
        <span className="invisible pr-[0.3em] font-semibold select-none">
          {item.bDisplay}
        </span>
        <span className="w-[10px] shrink-0" aria-hidden="true" />
        {showGridBoxes ? (
          <div className="mb-[2px] flex pl-[0.22em]">
            {dividendChars.map((_, idx) => (
              <span
                key={`qbox-${idx}`}
                aria-hidden="true"
                className="inline-block h-[1.3em] w-[1.15em] border border-dashed border-[#BDBDBD]"
              />
            ))}
          </div>
        ) : (
          <div className="h-[1.25em]" aria-hidden="true" />
        )}
      </div>

      {/* Divisor )‾Dividend‾ */}
      <div className="flex items-stretch">
        <span className="flex items-center pr-[0.28em] font-semibold leading-none">
          {item.bDisplay}
        </span>
        <svg
          viewBox="0 0 10 26"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="h-[1.55em] w-[10px] shrink-0 overflow-visible"
        >
          <path
            d="M 1 25 Q 9 13 2 1 L 10 1"
            fill="none"
            stroke="#111111"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div className="flex items-center border-t-[1.75px] border-[#111111] pl-[0.26em] pr-[0.45em] font-semibold leading-none">
          {showGridBoxes ? (
            <div className="flex">
              {dividendChars.map((ch, idx) => (
                <span
                  key={`d-${idx}`}
                  className="inline-flex h-[1.45em] w-[1.15em] items-center justify-center"
                >
                  {ch}
                </span>
              ))}
            </div>
          ) : (
            <span className="tracking-[0.06em]">{item.aDisplay}</span>
          )}
        </div>
      </div>

      {/* Generous clean vertical space underneath for subtraction steps */}
      <div className={workHeightClass} aria-hidden="true" />
    </div>
  );
}

export function ArithmeticDrillSheet({
  sheet,
  paperOptions = DEFAULT_PAPER_OPTIONS,
  includeAnswerKey,
  customTitle,
  onCustomTitleChange,
  onSchoolNameChange,
  onTightenToFitOnePage,
  onCycleItemStyle,
  onSwapItem,
  onRemoveItem,
  canRemoveItem,
}: ArithmeticDrillSheetProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const studentSheetRef = useRef<HTMLElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState<number | undefined>(
    undefined,
  );
  const [pageBreakOffsets, setPageBreakOffsets] = useState<number[]>([]);

  const isLandscape = paperOptions.orientation === 'landscape';
  const spacing = paperOptions.spacing;
  const styles = DRILL_SPACING[spacing];
  const sheetWidthPx = isLandscape
    ? A4_LANDSCAPE_WIDTH_PX
    : A4_PORTRAIT_WIDTH_PX;
  const marginMm = getPrintMarginMm(spacing);
  const printableHeightPx = getPrintableHeightPx(
    paperOptions.orientation,
    spacing,
    4,
  );

  const columns = resolveDrillAutoColumns(
    sheet.items,
    sheet.config,
    paperOptions,
  );
  const gridColsClass =
    columns === 4
      ? 'grid-cols-4'
      : columns === 3
        ? 'grid-cols-3'
        : columns === 2
          ? 'grid-cols-2'
          : 'grid-cols-1';

  const answerKeyCols =
    isLandscape || sheet.items.length >= 24 ? 'grid-cols-4' : 'grid-cols-3';

  const titleValue = customTitle !== undefined ? customTitle : sheet.title;
  const displayTitle = titleValue.trim() ? titleValue : sheet.title;
  const showSchool =
    paperOptions.showSchoolHeader && paperOptions.schoolName.trim().length > 0;
  const canTighten =
    Boolean(onTightenToFitOnePage) && paperOptions.spacing !== 'compact';

  const sheetTypographyStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(paperOptions.fontFamily),
    '--sheet-font-size': `${paperOptions.fontSizePt}pt`,
  } as CSSProperties;

  const uniqueStageId = useId();

  // Scale A4 preview smoothly inside viewport without horizontal overflow
  useEffect(() => {
    const stageEl = stageRef.current;
    const contentEl = contentRef.current;
    if (!stageEl || !contentEl) return;

    const updateLayout = () => {
      const availableWidth = stageEl.clientWidth - 24;
      const nextScale =
        availableWidth > 0 && availableWidth < sheetWidthPx
          ? Math.max(0.28, availableWidth / sheetWidthPx)
          : 1;
      setScale(nextScale);
      const measuredHeight = Math.max(
        contentEl.scrollHeight,
        contentEl.offsetHeight,
      );
      setContentHeight(measuredHeight * nextScale);
    };

    updateLayout();
    const rafId =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(updateLayout)
        : undefined;

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (rafId !== undefined) cancelAnimationFrame(rafId);
      };
    }

    const observer = new ResizeObserver(updateLayout);
    observer.observe(stageEl);
    observer.observe(contentEl);
    Array.from(contentEl.children).forEach((child) => observer.observe(child));

    return () => {
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [sheetWidthPx, sheet, includeAnswerKey, paperOptions, columns]);

  // Calibrated screen-only Page 2 break guide for Student Drill Sheet
  useEffect(() => {
    const el = studentSheetRef.current;
    if (!el) return;

    const updateGuides = () => {
      const elRect = el.getBoundingClientRect();
      if (elRect.height === 0 || el.offsetHeight === 0) {
        setPageBreakOffsets((prev) => (prev.length === 0 ? prev : []));
        return;
      }
      const scaleY = elRect.height / el.offsetHeight;
      const headerEl = el.querySelector('header');
      const contentStartY = headerEl
        ? (headerEl.getBoundingClientRect().top - elRect.top) / scaleY
        : parseFloat(getComputedStyle(el).paddingTop) || 0;

      const contentNodes = el.querySelectorAll(
        'header, .drill-card, footer',
      );
      let maxContentBottom = contentStartY;
      contentNodes.forEach((node) => {
        const r = node.getBoundingClientRect();
        if (r.height === 0) return;
        const bottom = (r.bottom - elRect.top) / scaleY;
        if (bottom > maxContentBottom) {
          maxContentBottom = bottom;
        }
      });

      const usedContentHeight = maxContentBottom - contentStartY;
      if (usedContentHeight <= printableHeightPx) {
        setPageBreakOffsets((prev) => (prev.length === 0 ? prev : []));
        return;
      }

      const nextOffsets: number[] = [];
      for (
        let offset = printableHeightPx;
        offset < usedContentHeight;
        offset += printableHeightPx
      ) {
        nextOffsets.push(Math.round(contentStartY + offset));
      }
      setPageBreakOffsets((prev) =>
        prev.length === nextOffsets.length &&
        prev.every((v, i) => v === nextOffsets[i])
          ? prev
          : nextOffsets,
      );
    };

    let cancelled = false;
    updateGuides();
    const rafId =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(updateGuides)
        : undefined;

    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) updateGuides();
      });
    }

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        cancelled = true;
        if (rafId !== undefined) cancelAnimationFrame(rafId);
      };
    }

    const observer = new ResizeObserver(updateGuides);
    observer.observe(el);
    return () => {
      cancelled = true;
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [printableHeightPx, sheet, columns, paperOptions]);

  const showTitleRow =
    paperOptions.showTopicTitle || paperOptions.showGradeLabel;
  const showInlineScoreBox =
    paperOptions.showQuestionMarks && !sheet.config.showTimedSprintStrip;
  const showStudentDetailsRow =
    paperOptions.showNameAndClass ||
    paperOptions.showDateField ||
    showInlineScoreBox;
  const showHeader =
    paperOptions.showSchoolHeader ||
    showTitleRow ||
    showStudentDetailsRow ||
    sheet.config.showTimedSprintStrip;

  const isHorizontalOnly = sheet.items.every(
    (item) => resolveDrillItemStyle(item) === 'horizontal',
  );

  return (
    <div
      ref={stageRef}
      id={uniqueStageId}
      data-testid="arithmetic-drill-preview"
      className="a4-preview-stage w-full overflow-x-clip print:overflow-visible"
    >
      <style>{`@page { size: A4 ${paperOptions.orientation}; margin: ${marginMm}mm; }`}</style>
      <div
        className="a4-scale-container mx-auto flex items-start justify-center overflow-x-clip print:overflow-visible"
        style={{
          height: contentHeight ? `${Math.ceil(contentHeight)}px` : undefined,
        }}
      >
        <div
          ref={contentRef}
          className="a4-scale-wrapper flex h-max shrink-0 flex-col items-center gap-8"
          style={{
            width: `${sheetWidthPx}px`,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top center',
          }}
        >
          {/* PAGE 1: Student Arithmetic Drill Sheet */}
          <article
            ref={studentSheetRef}
            style={sheetTypographyStyle}
            data-testid="drill-student-sheet"
            data-orientation={paperOptions.orientation}
            data-columns={columns}
            data-spacing={spacing}
            data-font-family={paperOptions.fontFamily}
            data-font-size-pt={paperOptions.fontSizePt}
            aria-label="Student Arithmetic Drills Worksheet"
            className={`a4-sheet ${isLandscape ? 'a4-landscape' : 'a4-portrait'} a4-spacing-${spacing}`}
          >
            {/* Screen-only calibrated dashed page-break guide */}
            {pageBreakOffsets.map((topPx, idx) => (
              <div
                key={topPx}
                data-testid={`drill-page-break-guide-${idx + 2}`}
                className="no-print pointer-events-none absolute right-0 left-0 z-10 flex items-center"
                style={{ top: `${topPx}px`, fontFamily: 'var(--font-sans)' }}
              >
                <div
                  aria-hidden="true"
                  className="w-full border-t border-dashed border-[#94A3B8]/85"
                />
                <div className="pointer-events-auto absolute right-3 -translate-y-1/2 flex items-center gap-1.5">
                  {idx === 0 && canTighten && (
                    <button
                      type="button"
                      data-testid="drill-tighten-btn"
                      onClick={onTightenToFitOnePage}
                      className="studio-transition rounded bg-accent-soft px-2 py-0.5 text-[10.5px] font-semibold text-accent ring-1 ring-accent/30 hover:bg-accent hover:text-white"
                    >
                      Tighten to fit 1 page
                    </button>
                  )}
                  <span className="rounded bg-white/95 px-1.5 py-0.5 text-[10px] font-medium tracking-[0.02em] text-[#64748B] ring-1 ring-[#CBD5E1]/85">
                    Page {idx + 2}
                  </span>
                </div>
              </div>
            ))}

            {/* Student Sheet Header */}
            {showHeader && (
              <header
                className={`shrink-0 border-b-[1.5px] border-[#111111] ${styles.headerPb}`}
              >
                {paperOptions.showSchoolHeader && (
                  <div className="mb-1 flex items-start justify-between gap-4">
                    <input
                      type="text"
                      value={paperOptions.schoolName}
                      onChange={(e) => onSchoolNameChange(e.target.value)}
                      placeholder="School Name"
                      aria-label="School Name"
                      spellCheck={false}
                      className="no-print sheet-inline-input min-w-0 flex-1 text-[1.12em] font-bold tracking-[-0.015em] text-[#111111]"
                    />
                    <p className="hidden min-w-0 flex-1 text-[1.12em] leading-snug font-bold tracking-[-0.015em] text-[#111111] print:block">
                      {paperOptions.schoolName}
                    </p>
                  </div>
                )}

                {showTitleRow && (
                  <div className="flex items-baseline justify-between gap-4">
                    {paperOptions.showTopicTitle ? (
                      <>
                        <input
                          type="text"
                          value={titleValue}
                          onChange={(e) => onCustomTitleChange(e.target.value)}
                          placeholder={sheet.title}
                          aria-label="Drill worksheet title"
                          spellCheck={false}
                          className="no-print sheet-inline-input min-w-0 flex-1 text-[1.3em] font-bold tracking-[-0.015em] text-[#111111]"
                        />
                        <h1 className="hidden min-w-0 flex-1 text-[1.3em] leading-snug font-bold tracking-[-0.015em] text-[#111111] print:block">
                          {displayTitle}
                        </h1>
                      </>
                    ) : (
                      <div className="min-w-0 flex-1" aria-hidden="true" />
                    )}

                    {paperOptions.showGradeLabel && (
                      <span className="shrink-0 text-[0.86em] font-medium text-[#555555]">
                        Grade {sheet.grade}
                      </span>
                    )}
                  </div>
                )}

                {showStudentDetailsRow && (
                  <div
                    data-testid="drill-student-details-row"
                    className={`${styles.detailsMt} flex items-baseline gap-x-4 text-[0.88em] text-[#111111]`}
                  >
                    {paperOptions.showNameAndClass && (
                      <>
                        <div className="flex min-w-0 flex-[2.2] items-baseline gap-2">
                          <span className="shrink-0 font-semibold">Name:</span>
                          <span className="flex-1 border-b border-[#444444]" />
                        </div>
                        <div className="flex min-w-0 flex-[1] items-baseline gap-2">
                          <span className="shrink-0 font-semibold">Class:</span>
                          <span className="flex-1 border-b border-[#444444]" />
                        </div>
                      </>
                    )}
                    {paperOptions.showDateField && (
                      <div className="flex min-w-0 flex-[1] items-baseline gap-1.5">
                        <span className="shrink-0 font-semibold">Date:</span>
                        <span className="flex-1 border-b border-[#444444]" />
                      </div>
                    )}
                    {showInlineScoreBox && (
                      <div className="tabular-nums ml-auto shrink-0 whitespace-nowrap border border-[#111111] px-2 py-0.5 font-semibold">
                        Score: ____ / {sheet.items.length}
                      </div>
                    )}
                  </div>
                )}

                {sheet.config.showTimedSprintStrip && (
                  <div
                    data-testid="drill-timed-sprint-strip"
                    className={`${styles.sprintMt} tabular-nums flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border border-[#111111] text-[0.86em] font-semibold text-[#111111]`}
                  >
                    <span>Score: ________ / {sheet.items.length}</span>
                    <span>Time: ________ min</span>
                  </div>
                )}
              </header>
            )}

            {/* Optional Directions */}
            {paperOptions.showCodeAndDirections && (
              <p
                className={`${styles.directionsMt} shrink-0 text-[0.88em] leading-snug text-[#111111]`}
              >
                <span className="font-semibold">Directions: </span>
                {sheet.directions}
              </p>
            )}

            {/* Drill Problem Grid */}
            <div
              data-testid="drill-problem-grid"
              className={`grid flex-1 content-start ${gridColsClass} ${styles.gridBase} ${
                isHorizontalOnly && sheet.items.length >= 20
                  ? 'gap-y-4.5'
                  : !isHorizontalOnly && sheet.items.length >= 16
                    ? styles.gridDenseY
                    : ''
              }`}
            >
              {sheet.items.map((item, idx) => {
                const effectiveStyle = resolveDrillItemStyle(item);
                return (
                  <section
                    key={item.id}
                    data-testid={`drill-card-${idx}`}
                    data-style={effectiveStyle}
                    className={`drill-card question-card group relative flex min-w-0 flex-col ${
                      effectiveStyle === 'horizontal'
                        ? 'py-1'
                        : 'border-t border-[#E0E0E0] pt-1.5'
                    }`}
                  >
                    {/* Screen-only subtle hover toolbar: Cycle Style, Swap, Remove */}
                    <div
                      style={{ fontFamily: 'var(--font-sans)' }}
                      className="no-print pointer-events-none absolute top-0 right-0 z-10 flex items-center gap-0.5 rounded-md border border-border bg-white/95 p-0.5 opacity-0 shadow-xs transition-opacity group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-95"
                    >
                      <button
                        type="button"
                        data-testid={`drill-cycle-style-${idx}`}
                        onClick={() => onCycleItemStyle(idx)}
                        aria-label={`Switch style for question ${item.number}`}
                        title={`Cycle style (current: ${STYLE_BADGE_LABELS[effectiveStyle]})`}
                        className="studio-transition inline-flex h-5.5 items-center gap-0.5 rounded px-1 text-[10px] font-semibold text-ink-muted hover:bg-accent-soft hover:text-accent"
                      >
                        <ArrowLeftRight className="h-2.5 w-2.5" />
                        <span>{STYLE_BADGE_LABELS[effectiveStyle]}</span>
                      </button>
                      <button
                        type="button"
                        data-testid={`drill-swap-${idx}`}
                        onClick={() => onSwapItem(idx)}
                        aria-label={`Swap question ${item.number}`}
                        title="Swap with a new problem"
                        className="studio-transition inline-flex h-5.5 w-5.5 items-center justify-center rounded text-ink-muted hover:bg-accent-soft hover:text-accent"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        data-testid={`drill-remove-${idx}`}
                        disabled={!canRemoveItem}
                        onClick={() => onRemoveItem(idx)}
                        aria-label={`Remove question ${item.number}`}
                        title={
                          canRemoveItem
                            ? 'Remove problem'
                            : 'At least 1 problem is required'
                        }
                        className="studio-transition inline-flex h-5.5 w-5.5 items-center justify-center rounded text-ink-muted hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-start gap-2">
                      <span
                        data-testid={`drill-number-${idx}`}
                        className="tabular-nums min-w-[1.65em] shrink-0 text-[0.86em] font-bold text-[#333333]"
                      >
                        {item.number}.
                      </span>
                      <div className="min-w-0 flex-1">
                        {effectiveStyle === 'horizontal' ? (
                          <HorizontalDrillProblem item={item} />
                        ) : effectiveStyle === 'long-division' ? (
                          <LongDivisionDrillProblem
                            item={item}
                            workHeightClass={styles.longDivWorkH}
                            showGridBoxes={sheet.config.showGridBoxes}
                          />
                        ) : (
                          <VerticalDrillProblem
                            item={item}
                            showGridBoxes={sheet.config.showGridBoxes}
                            twoDigitMulWorkH={styles.twoDigitMulWorkH}
                            standardWorkH={styles.standardWorkH}
                          />
                        )}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Optional Print Footer & Seed */}
            {paperOptions.showFooterAndSeed && (
              <footer
                className={`mt-auto flex shrink-0 items-center justify-between border-t border-[#CCCCCC] text-[0.75em] text-[#444444] ${styles.footerPt}`}
              >
                <span>
                  Primary Hisaabu · Arithmetic Drills · Grade {sheet.grade}
                </span>
                <span className="tabular-nums">
                  {sheet.items.length} Drills · Seed {sheet.seed}
                </span>
              </footer>
            )}
          </article>

          {/* PAGE 2: Teacher Answer Key */}
          {includeAnswerKey && (
            <article
              style={sheetTypographyStyle}
              data-testid="drill-answer-key-page"
              data-orientation={paperOptions.orientation}
              data-spacing={spacing}
              aria-label="Teacher Answer Key for Arithmetic Drills"
              className={`a4-sheet answer-key-page ${
                isLandscape ? 'a4-landscape' : 'a4-portrait'
              } a4-spacing-${spacing}`}
            >
              <header className="shrink-0 border-b-[1.5px] border-[#111111] pb-2.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[0.8em] font-bold tracking-[0.06em] text-[#111111] uppercase">
                      Teacher Answer Key
                    </p>
                    <h2 className="mt-0.5 text-[1.18em] font-bold text-[#111111]">
                      {displayTitle}
                    </h2>
                    <p className="mt-0.5 text-[0.84em] text-[#444444]">
                      {showSchool ? `${paperOptions.schoolName.trim()} · ` : ''}
                      Grade {sheet.grade} · Arithmetic Drills
                    </p>
                  </div>

                  <div className="tabular-nums shrink-0 text-right text-[0.8em] text-[#111111]">
                    <p className="font-semibold">Seed: {sheet.seed}</p>
                    <p className="text-[#444444]">
                      {sheet.items.length}{' '}
                      {sheet.items.length === 1 ? 'problem' : 'problems'}
                    </p>
                  </div>
                </div>
              </header>

              {/* Compact Multi-Column Answer Grid */}
              <div
                data-testid="drill-answer-key-grid"
                className={`mt-3.5 mb-4 grid flex-1 content-start ${answerKeyCols} gap-x-4 gap-y-2.5`}
              >
                {sheet.items.map((item, idx) => (
                  <div
                    key={item.id}
                    data-testid={`drill-answer-item-${idx}`}
                    className="answer-key-item tabular-nums border-t border-[#D4D4D4] pt-1.5 text-[0.88em]"
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-bold text-[#111111]">
                        {item.number}.
                      </span>
                      <span className="font-bold text-[#111111]">
                        {item.answerDisplay}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[0.82em] text-[#444444]">
                      {item.problemType === 'missing-number'
                        ? item.answerCheck
                        : `${item.aDisplay} ${getTrueMathSymbol(item.operator)} ${item.bDisplay}`}
                    </p>
                    {item.problemType === 'standard' && item.answerCheck && (
                      <p className="text-[0.76em] text-[#555555]">
                        Check: {item.answerCheck}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <footer className="mt-auto flex shrink-0 items-center justify-between border-t border-[#CCCCCC] pt-2 text-[0.75em] text-[#444444]">
                <span>Teacher Copy · Do not distribute with student sheet</span>
                <span className="tabular-nums">
                  Arithmetic Drills · Seed {sheet.seed}
                </span>
              </footer>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
