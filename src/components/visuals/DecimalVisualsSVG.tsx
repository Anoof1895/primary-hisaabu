import type { QuestionVisual } from '../../engine/types';

export type VisualRenderMode = 'question' | 'answer' | 'interactive';

export interface DecimalGridSVGProps {
  visual: Extract<QuestionVisual, { type: 'decimal-grid-100' }>;
  mode?: VisualRenderMode;
}

export interface PartWholeBondSVGProps {
  visual: Extract<QuestionVisual, { type: 'part-whole-bond' }>;
  mode?: VisualRenderMode;
}

/**
 * Monochrome print-safe tenths 10-strip or hundredths 10×10 grid SVG.
 * Hundredths cells shade column-by-column so each full column aligns
 * directly with 1 tenth on the 10-strip model.
 */
export function DecimalGridSVG({
  visual,
  mode = 'question',
}: DecimalGridSVGProps) {
  if (visual.gridType === 'tenths') {
    const shaded = Math.max(0, Math.min(10, Math.round(visual.shadedCount)));
    const pad = 4;
    const cellW = 24;
    const cellH = 44;
    const gridW = cellW * 10;
    const gridH = cellH;
    const footerH = mode === 'answer' ? 20 : 0;
    const totalW = gridW + pad * 2;
    const totalH = gridH + pad * 2 + footerH;
    const decimalLabel = shaded === 10 ? '1.0' : `0.${shaded}`;

    return (
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        width="100%"
        className="block max-w-[260px]"
        role="img"
        aria-label={visual.alt}
      >
        {Array.from({ length: 10 }, (_, index) => {
          const isShaded = index < shaded;
          return (
            <rect
              key={index}
              x={pad + index * cellW}
              y={pad}
              width={cellW}
              height={cellH}
              fill={isShaded ? '#B8B8B8' : '#FFFFFF'}
              stroke="#111111"
              strokeWidth={0.9}
              data-cell-index={index}
              data-shaded={isShaded ? 'true' : 'false'}
            />
          );
        })}

        {/* Halfway reference divider at 5 tenths */}
        <line
          x1={pad + 5 * cellW}
          y1={pad}
          x2={pad + 5 * cellW}
          y2={pad + gridH}
          stroke="#111111"
          strokeWidth={1.35}
        />

        {/* Crisp outer frame */}
        <rect
          x={pad}
          y={pad}
          width={gridW}
          height={gridH}
          fill="none"
          stroke="#111111"
          strokeWidth={1.5}
        />

        {mode === 'answer' && (
          <text
            x={totalW / 2}
            y={pad + gridH + 15}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            fill="#111111"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {shaded}/10 = {decimalLabel}
          </text>
        )}
      </svg>
    );
  }

  // 10 × 10 hundredths grid
  const shaded = Math.max(0, Math.min(100, Math.round(visual.shadedCount)));
  const pad = 4;
  const cellSize = 18;
  const gridSize = cellSize * 10;
  const footerH = mode === 'answer' ? 20 : 0;
  const totalW = gridSize + pad * 2;
  const totalH = gridSize + pad * 2 + footerH;
  const decimalLabel =
    shaded === 100
      ? '1.00'
      : `0.${String(shaded).padStart(2, '0')}`;

  const cells: Array<{ index: number; col: number; row: number; isShaded: boolean }> = [];
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 10; row++) {
      const index = col * 10 + row;
      cells.push({ index, col, row, isShaded: index < shaded });
    }
  }

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      width="100%"
      className="block max-w-[196px]"
      role="img"
      aria-label={visual.alt}
    >
      {cells.map((cell) => (
        <rect
          key={cell.index}
          x={pad + cell.col * cellSize}
          y={pad + cell.row * cellSize}
          width={cellSize}
          height={cellSize}
          fill={cell.isShaded ? '#B8B8B8' : '#FFFFFF'}
          stroke="#111111"
          strokeWidth={0.75}
          data-cell-index={cell.index}
          data-shaded={cell.isShaded ? 'true' : 'false'}
        />
      ))}

      {/* Subtle halfway crosshairs at 5 columns and 5 rows to aid benchmark reading (1/4, 1/2, 3/4) */}
      <line
        x1={pad + 5 * cellSize}
        y1={pad}
        x2={pad + 5 * cellSize}
        y2={pad + gridSize}
        stroke="#111111"
        strokeWidth={1.3}
      />
      <line
        x1={pad}
        y1={pad + 5 * cellSize}
        x2={pad + gridSize}
        y2={pad + 5 * cellSize}
        stroke="#111111"
        strokeWidth={1.3}
      />

      {/* Crisp outer frame */}
      <rect
        x={pad}
        y={pad}
        width={gridSize}
        height={gridSize}
        fill="none"
        stroke="#111111"
        strokeWidth={1.5}
      />

      {mode === 'answer' && (
        <text
          x={totalW / 2}
          y={pad + gridSize + 15}
          textAnchor="middle"
          fontSize={11}
          fontWeight={600}
          fill="#111111"
          fontFamily="IBM Plex Sans, sans-serif"
        >
          {shaded}/100 = {decimalLabel}
        </text>
      )}
    </svg>
  );
}

function bondFontSize(label: string): number {
  if (label.length <= 4) return 14;
  if (label.length <= 6) return 12;
  return 10.5;
}

/**
 * Monochrome print-safe 3-circle part-whole number bond diagram.
 * Displays `?` inside the `missingSlot` circle in question/interactive modes,
 * and reveals the full value highlighted in answer mode.
 */
export function PartWholeBondSVG({
  visual,
  mode = 'question',
}: PartWholeBondSVGProps) {
  const totalW = 228;
  const totalH = 138;
  const radius = 28;

  const nodes: Array<{
    slot: 'whole' | 'left' | 'right';
    cx: number;
    cy: number;
    value: string;
  }> = [
    { slot: 'whole', cx: 114, cy: 34, value: visual.whole },
    { slot: 'left', cx: 52, cy: 102, value: visual.leftPart },
    { slot: 'right', cx: 176, cy: 102, value: visual.rightPart },
  ];

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      width="100%"
      className="block max-w-[230px]"
      role="img"
      aria-label={visual.alt}
    >
      {/* Connector lines from top whole to bottom parts */}
      <line
        x1={114}
        y1={34}
        x2={52}
        y2={102}
        stroke="#111111"
        strokeWidth={1.5}
      />
      <line
        x1={114}
        y1={34}
        x2={176}
        y2={102}
        stroke="#111111"
        strokeWidth={1.5}
      />

      {nodes.map((node) => {
        const isMissing = visual.missingSlot === node.slot;
        const hideValue = isMissing && mode !== 'answer';
        const displayText = hideValue ? '?' : node.value;
        const isRevealedAnswer = isMissing && mode === 'answer';

        const circleFill = hideValue
          ? '#F4F4F4'
          : isRevealedAnswer
            ? '#E6E6E6'
            : '#FFFFFF';

        return (
          <g
            key={node.slot}
            data-slot={node.slot}
            data-missing={isMissing ? 'true' : 'false'}
          >
            <circle
              cx={node.cx}
              cy={node.cy}
              r={radius}
              fill={circleFill}
              stroke="#111111"
              strokeWidth={isRevealedAnswer ? 2 : 1.5}
              strokeDasharray={hideValue ? '4 2.5' : undefined}
            />
            <text
              x={node.cx}
              y={node.cy + 5}
              textAnchor="middle"
              fontSize={hideValue ? 16 : bondFontSize(displayText)}
              fontWeight={isMissing ? 700 : 600}
              fill="#111111"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {displayText}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
