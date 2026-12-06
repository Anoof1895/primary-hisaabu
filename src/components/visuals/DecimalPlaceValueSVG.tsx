import type { QuestionVisual } from '../../engine/types';

export type DecimalPlaceValueVisual = Extract<
  QuestionVisual,
  { type: 'decimal-place-value' }
>;

export interface DecimalPlaceValueSVGProps {
  visual: DecimalPlaceValueVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';
const OUTER_PAD = 4;

interface ColumnLayout {
  index: number;
  label: string;
  x: number;
  width: number;
}

export function DecimalPlaceValueSVG({
  visual,
}: DecimalPlaceValueSVGProps) {
  const { variant, columns, rows, decimalPointAfterIndex, alt } = visual;
  const colCount = Math.max(1, columns.length);
  const hasRowLabels = rows.some((row) => Boolean(row.label));

  const maxRowLabelLen = rows.reduce(
    (max, row) => Math.max(max, row.label ? row.label.length : 0),
    0,
  );
  const labelColW = hasRowLabels
    ? Math.min(64, Math.max(30, maxRowLabelLen * 6.2 + 10))
    : 0;

  const hasDecimalDivider =
    decimalPointAfterIndex >= 0 && decimalPointAfterIndex < colCount - 1;
  const decimalColW =
    variant === 'comparison-table' && hasDecimalDivider ? 14 : 0;

  const hasLongHeaders = columns.some((col) => col.length >= 6);
  const headerFontSize = hasLongHeaders ? 8.5 : 10;

  if (variant === 'comparison-table') {
    const minCellW = colCount >= 6 ? 38 : colCount === 5 ? 44 : 50;
    const headerH = 22;
    const rowH = rows.length >= 4 ? 22 : 24;

    const colLayouts: ColumnLayout[] = [];
    let cursorX = OUTER_PAD + labelColW;
    let decimalX = 0;

    for (let c = 0; c < colCount; c++) {
      const label = columns[c] ?? '';
      const neededW = Math.ceil(label.length * (headerFontSize * 0.68) + 14);
      const colW = Math.max(minCellW, neededW);
      colLayouts.push({
        index: c,
        label,
        x: cursorX,
        width: colW,
      });
      cursorX += colW;
      if (hasDecimalDivider && c === decimalPointAfterIndex) {
        decimalX = cursorX;
        cursorX += decimalColW;
      }
    }

    const tableW = cursorX - OUTER_PAD;
    const tableH = headerH + rows.length * rowH;
    const viewW = Math.ceil(tableW + OUTER_PAD * 2);
    const viewH = Math.ceil(tableH + OUTER_PAD * 2);

    return (
      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block max-w-[320px]"
        role="img"
        aria-label={alt}
      >
        {/* Outer table frame */}
        <rect
          x={OUTER_PAD}
          y={OUTER_PAD}
          width={tableW}
          height={tableH}
          fill="#FFFFFF"
          stroke="#111111"
          strokeWidth={1.3}
        />

        {/* Header background */}
        <rect
          x={OUTER_PAD}
          y={OUTER_PAD}
          width={tableW}
          height={headerH}
          fill="#F2F2F2"
          stroke="#111111"
          strokeWidth={1}
        />

        {/* Optional left row-label column header */}
        {hasRowLabels && (
          <line
            x1={OUTER_PAD + labelColW}
            y1={OUTER_PAD}
            x2={OUTER_PAD + labelColW}
            y2={OUTER_PAD + tableH}
            stroke="#111111"
            strokeWidth={1}
          />
        )}

        {/* Column headers & vertical dividers */}
        {colLayouts.map((col, idx) => (
          <g key={`hdr-${col.index}`}>
            {idx > 0 && (
              <line
                x1={col.x}
                y1={OUTER_PAD}
                x2={col.x}
                y2={OUTER_PAD + tableH}
                stroke="#111111"
                strokeWidth={0.85}
              />
            )}
            <text
              x={col.x + col.width / 2}
              y={OUTER_PAD + headerH / 2 + (hasLongHeaders ? 3 : 3.5)}
              textAnchor="middle"
              fontSize={headerFontSize}
              fontWeight={700}
              fill="#111111"
              fontFamily={FONT_FAMILY}
              data-testid="decimal-column-header"
            >
              {col.label}
            </text>
          </g>
        ))}

        {/* Dedicated decimal point column */}
        {hasDecimalDivider && (
          <g data-testid="decimal-point-column">
            <rect
              x={decimalX}
              y={OUTER_PAD}
              width={decimalColW}
              height={tableH}
              fill="#F7F7F7"
              stroke="#111111"
              strokeWidth={1.2}
            />
            <circle
              cx={decimalX + decimalColW / 2}
              cy={OUTER_PAD + headerH / 2 + 2}
              r={2.1}
              fill="#111111"
            />
          </g>
        )}

        {/* Data rows */}
        {rows.map((row, rowIdx) => {
          const rowY = OUTER_PAD + headerH + rowIdx * rowH;
          return (
            <g key={`row-${rowIdx}`} data-testid={`decimal-table-row-${rowIdx}`}>
              <line
                x1={OUTER_PAD}
                y1={rowY}
                x2={OUTER_PAD + tableW}
                y2={rowY}
                stroke="#111111"
                strokeWidth={0.85}
              />

              {hasRowLabels && (
                <text
                  x={OUTER_PAD + labelColW / 2}
                  y={rowY + rowH / 2 + 3.5}
                  textAnchor="middle"
                  fontSize={9.5}
                  fontWeight={600}
                  fill="#111111"
                  fontFamily={FONT_FAMILY}
                  data-testid="decimal-row-label"
                >
                  {row.label ?? ''}
                </text>
              )}

              {colLayouts.map((col) => {
                const rawVal = row.values[col.index];
                const display =
                  rawVal === undefined || rawVal === null ? '' : String(rawVal);
                return (
                  <text
                    key={`cell-${rowIdx}-${col.index}`}
                    x={col.x + col.width / 2}
                    y={rowY + rowH / 2 + 4.5}
                    textAnchor="middle"
                    fontSize={12.5}
                    fontWeight={600}
                    fill="#111111"
                    fontFamily={FONT_FAMILY}
                    data-testid={`decimal-cell-${rowIdx}-${col.index}`}
                  >
                    {display}
                  </text>
                );
              })}

              {hasDecimalDivider && (
                <circle
                  cx={decimalX + decimalColW / 2}
                  cy={rowY + rowH / 2 + 2.5}
                  r={2.3}
                  fill="#111111"
                  data-testid="decimal-point-marker"
                />
              )}
            </g>
          );
        })}
      </svg>
    );
  }

  // Variant: 'counters'
  const maxCountInAnyCell = rows.reduce((max, row) => {
    for (const val of row.values) {
      const n = Math.max(0, Math.floor(Number(val) || 0));
      if (n > max) max = n;
    }
    return max;
  }, 0);

  const counterCols = maxCountInAnyCell > 6 ? 3 : maxCountInAnyCell > 4 ? 3 : 2;
  const counterR = maxCountInAnyCell > 4 ? 7 : 8.5;
  const counterStepX = counterR * 2 + 3;
  const counterStepY = counterR * 2 + 3;
  const maxRowsInCell = Math.max(
    1,
    Math.ceil(Math.max(1, maxCountInAnyCell) / counterCols),
  );

  const minCellW = Math.max(
    colCount >= 5 ? 52 : 62,
    counterCols * counterStepX + 12,
  );
  const headerH = 22;
  const rowH = Math.max(32, maxRowsInCell * counterStepY + 10);

  const colLayouts: ColumnLayout[] = [];
  let cursorX = OUTER_PAD + labelColW;
  let dividerX = 0;

  for (let c = 0; c < colCount; c++) {
    const label = columns[c] ?? '';
    const neededW = Math.ceil(label.length * (headerFontSize * 0.68) + 14);
    const colW = Math.max(minCellW, neededW);
    colLayouts.push({
      index: c,
      label,
      x: cursorX,
      width: colW,
    });
    cursorX += colW;
    if (hasDecimalDivider && c === decimalPointAfterIndex) {
      dividerX = cursorX;
    }
  }

  const tableW = cursorX - OUTER_PAD;
  const tableH = headerH + Math.max(1, rows.length) * rowH;
  const viewW = Math.ceil(tableW + OUTER_PAD * 2);
  const viewH = Math.ceil(tableH + OUTER_PAD * 2);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[320px]"
      role="img"
      aria-label={alt}
    >
      {/* Outer chart frame */}
      <rect
        x={OUTER_PAD}
        y={OUTER_PAD}
        width={tableW}
        height={tableH}
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth={1.3}
      />

      {/* Header fill */}
      <rect
        x={OUTER_PAD}
        y={OUTER_PAD}
        width={tableW}
        height={headerH}
        fill="#F2F2F2"
        stroke="#111111"
        strokeWidth={1}
      />

      {hasRowLabels && (
        <line
          x1={OUTER_PAD + labelColW}
          y1={OUTER_PAD}
          x2={OUTER_PAD + labelColW}
          y2={OUTER_PAD + tableH}
          stroke="#111111"
          strokeWidth={1}
        />
      )}

      {/* Column headers & vertical lines */}
      {colLayouts.map((col, idx) => (
        <g key={`c-hdr-${col.index}`}>
          {idx > 0 && (
            <line
              x1={col.x}
              y1={OUTER_PAD}
              x2={col.x}
              y2={OUTER_PAD + tableH}
              stroke="#111111"
              strokeWidth={0.85}
            />
          )}
          <text
            x={col.x + col.width / 2}
            y={OUTER_PAD + headerH / 2 + (hasLongHeaders ? 3 : 3.5)}
            textAnchor="middle"
            fontSize={headerFontSize}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
            data-testid="decimal-column-header"
          >
            {col.label}
          </text>
        </g>
      ))}

      {/* Rows of circular monochrome counters */}
      {rows.map((row, rowIdx) => {
        const rowY = OUTER_PAD + headerH + rowIdx * rowH;

        return (
          <g key={`c-row-${rowIdx}`} data-testid={`decimal-counter-row-${rowIdx}`}>
            <line
              x1={OUTER_PAD}
              y1={rowY}
              x2={OUTER_PAD + tableW}
              y2={rowY}
              stroke="#111111"
              strokeWidth={0.85}
            />

            {hasRowLabels && (
              <text
                x={OUTER_PAD + labelColW / 2}
                y={rowY + rowH / 2 + 3.5}
                textAnchor="middle"
                fontSize={9.5}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
                data-testid="decimal-row-label"
              >
                {row.label ?? ''}
              </text>
            )}

            {colLayouts.map((col) => {
              const count = Math.max(
                0,
                Math.floor(Number(row.values[col.index]) || 0),
              );
              if (count === 0) return null;

              const colsInThisCell = Math.min(counterCols, count);
              const rowsInThisCell = Math.ceil(count / counterCols);
              const clusterW = (colsInThisCell - 1) * counterStepX + counterR * 2;
              const clusterH = (rowsInThisCell - 1) * counterStepY + counterR * 2;
              const startX = col.x + (col.width - clusterW) / 2 + counterR;
              const startY = rowY + (rowH - clusterH) / 2 + counterR;

              const labelText = col.label;
              const labelFontSize =
                labelText.length >= 4
                  ? 5.5
                  : labelText.length === 3
                    ? 6.5
                    : 7.5;

              return (
                <g
                  key={`c-cell-${rowIdx}-${col.index}`}
                  data-testid={`decimal-counter-cell-${rowIdx}-${col.index}`}
                >
                  {Array.from({ length: count }, (_, i) => {
                    const cIdx = i % counterCols;
                    const rIdx = Math.floor(i / counterCols);
                    const cx = startX + cIdx * counterStepX;
                    const cy = startY + rIdx * counterStepY;
                    return (
                      <g key={`cnt-${i}`} data-testid="decimal-counter">
                        <circle
                          cx={cx}
                          cy={cy}
                          r={counterR}
                          fill="#FFFFFF"
                          stroke="#111111"
                          strokeWidth={1.25}
                        />
                        <text
                          x={cx}
                          y={cy + labelFontSize * 0.35}
                          textAnchor="middle"
                          fontSize={labelFontSize}
                          fontWeight={700}
                          fill="#111111"
                          fontFamily={FONT_FAMILY}
                        >
                          {labelText}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        );
      })}

      {/* Bold decimal divider line and anchored dot */}
      {hasDecimalDivider && (
        <g data-testid="decimal-divider">
          <line
            x1={dividerX}
            y1={OUTER_PAD}
            x2={dividerX}
            y2={OUTER_PAD + tableH}
            stroke="#111111"
            strokeWidth={2.4}
          />
          <circle
            cx={dividerX}
            cy={OUTER_PAD + headerH}
            r={3.2}
            fill="#111111"
            stroke="#FFFFFF"
            strokeWidth={1}
            data-testid="decimal-point-marker"
          />
        </g>
      )}
    </svg>
  );
}
