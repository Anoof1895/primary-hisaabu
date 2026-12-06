import type { QuestionVisual } from '../../engine/types';

export type AreaModelVisual = Extract<QuestionVisual, { type: 'area-model' }>;

export interface AreaModelSVGProps {
  visual: AreaModelVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

function formatPart(value: number): string {
  return value.toLocaleString('en-US');
}

export function AreaModelSVG({
  visual,
  mode = 'question',
}: AreaModelSVGProps) {
  const cols = visual.topParts.length;
  const rows = visual.leftParts.length;

  if (cols === 0 || rows === 0) {
    return (
      <svg
        viewBox="0 0 120 48"
      preserveAspectRatio="xMidYMid meet"
        width="100%"
        className="block max-w-[310px]"
        role="img"
        aria-label={visual.alt}
      />
    );
  }

  const pad = 2;
  const maxLeftLen = Math.max(
    ...visual.leftParts.map((part) => formatPart(part).length),
  );
  const leftHeaderW = maxLeftLen >= 4 ? 54 : 44;
  const topHeaderH = 26;
  const cellW = cols <= 2 ? 88 : cols === 3 ? 74 : 66;
  const cellH = rows === 1 ? 42 : 38;

  const gridX = pad + leftHeaderW;
  const gridY = pad + topHeaderH;
  const gridW = cols * cellW;
  const gridH = rows * cellH;
  const footerH = mode === 'answer' ? 20 : 0;

  const totalW = gridX + gridW + pad;
  const totalH = gridY + gridH + footerH + pad;

  const showCellValues =
    mode === 'answer' || visual.showPartialProducts === true;

  const totalProduct = visual.topParts.reduce(
    (rowAcc, topPart) =>
      rowAcc +
      visual.leftParts.reduce((colAcc, leftPart) => colAcc + topPart * leftPart, 0),
    0,
  );

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[310px]"
      role="img"
      aria-label={visual.alt}
    >
      {/* Top-left multiplication corner */}
      <rect
        x={pad}
        y={pad}
        width={leftHeaderW}
        height={topHeaderH}
        fill="#F3F4F6"
        stroke="#111111"
        strokeWidth={1.1}
      />
      <text
        x={pad + leftHeaderW / 2}
        y={pad + topHeaderH / 2 + 4.5}
        textAnchor="middle"
        fontSize={13}
        fontWeight={700}
        fill="#111111"
        fontFamily="IBM Plex Sans, sans-serif"
      >
        ×
      </text>

      {/* Top partitioned factor header band */}
      <rect
        x={gridX}
        y={pad}
        width={gridW}
        height={topHeaderH}
        fill="#F3F4F6"
        stroke="#111111"
        strokeWidth={1.1}
      />
      {visual.topParts.map((part, colIndex) => {
        const colCenterX = gridX + colIndex * cellW + cellW / 2;
        return (
          <g key={`top-${colIndex}`}>
            <text
              x={colCenterX}
              y={pad + topHeaderH / 2 + 4}
              textAnchor="middle"
              fontSize={cols >= 4 ? 11 : 12}
              fontWeight={600}
              fill="#111111"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {formatPart(part)}
            </text>
            {colIndex < cols - 1 && (
              <text
                x={gridX + (colIndex + 1) * cellW}
                y={pad + topHeaderH / 2 + 4}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#111111"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                +
              </text>
            )}
          </g>
        );
      })}

      {/* Left partitioned factor header band */}
      <rect
        x={pad}
        y={gridY}
        width={leftHeaderW}
        height={gridH}
        fill="#F3F4F6"
        stroke="#111111"
        strokeWidth={1.1}
      />
      {visual.leftParts.map((part, rowIndex) => {
        const rowCenterY = gridY + rowIndex * cellH + cellH / 2;
        return (
          <g key={`left-${rowIndex}`}>
            <text
              x={pad + leftHeaderW / 2}
              y={rowCenterY + 4}
              textAnchor="middle"
              fontSize={12}
              fontWeight={600}
              fill="#111111"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {formatPart(part)}
            </text>
            {rowIndex < rows - 1 && (
              <text
                x={pad + leftHeaderW / 2}
                y={gridY + (rowIndex + 1) * cellH + 3.5}
                textAnchor="middle"
                fontSize={11}
                fontWeight={700}
                fill="#111111"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                +
              </text>
            )}
          </g>
        );
      })}

      {/* Partial-product cells */}
      {visual.leftParts.map((leftPart, rowIndex) =>
        visual.topParts.map((topPart, colIndex) => {
          const cellX = gridX + colIndex * cellW;
          const cellY = gridY + rowIndex * cellH;
          const partialProduct = topPart * leftPart;

          return (
            <g
              key={`cell-${rowIndex}-${colIndex}`}
              data-cell={`${rowIndex}-${colIndex}`}
            >
              <rect
                x={cellX}
                y={cellY}
                width={cellW}
                height={cellH}
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth={1}
              />
              {showCellValues && (
                <text
                  x={cellX + cellW / 2}
                  y={cellY + cellH / 2 + 4.5}
                  textAnchor="middle"
                  fontSize={cols >= 4 ? 11.5 : 12.5}
                  fontWeight={600}
                  fill="#111111"
                  fontFamily="IBM Plex Sans, sans-serif"
                >
                  {formatPart(partialProduct)}
                </text>
              )}
            </g>
          );
        }),
      )}

      {/* Emphasized outer border around the partial-product grid */}
      <rect
        x={gridX}
        y={gridY}
        width={gridW}
        height={gridH}
        fill="none"
        stroke="#111111"
        strokeWidth={1.5}
      />

      {/* Answer-mode total sum footer */}
      {mode === 'answer' && (
        <text
          x={gridX + gridW / 2}
          y={gridY + gridH + 15}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={600}
          fill="#111111"
          fontFamily="IBM Plex Sans, sans-serif"
        >
          Total = {formatPart(totalProduct)}
        </text>
      )}
    </svg>
  );
}
