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
        preserveAspectRatio="xMidYMid meet"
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
      preserveAspectRatio="xMidYMid meet"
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

/**
 * Splits a part-whole bond label cleanly onto at most 2 centered lines when it
 * exceeds 7 characters, preferring natural semantic boundaries (parentheses,
 * colons, operators, or balanced word breaks).
 */
export function splitBondLabel(rawLabel: string): string[] {
  const label = rawLabel.trim();
  if (label.length <= 7) return [label];

  // 1. Parenthetical split: e.g. "Larger (□ + 13)" -> ["Larger", "(□ + 13)"]
  const parenMatch = /^(.+?)\s+(\(.+\))$/.exec(label);
  if (parenMatch) {
    return [parenMatch[1].trim(), parenMatch[2].trim()];
  }

  // 2. Colon split: e.g. "Aisha: 3 × □" -> ["Aisha:", "3 × □"]
  const colonMatch = /^(.+?:)\s+(.+)$/.exec(label);
  if (colonMatch) {
    return [colonMatch[1].trim(), colonMatch[2].trim()];
  }

  // 3. Currency/operator split: e.g. "4 × MVR 15.50" -> ["4 ×", "MVR 15.50"]
  const opCurrencyMatch = /^(\d+\s*[×+\-−])\s+(MVR\s+.+)$/i.exec(label);
  if (opCurrencyMatch) {
    return [opCurrencyMatch[1].trim(), opCurrencyMatch[2].trim()];
  }

  // 4. Plain currency split: e.g. "MVR 125.50" -> ["MVR", "125.50"]
  const mvrMatch = /^(MVR)\s+(.+)$/i.exec(label);
  if (mvrMatch) {
    return [mvrMatch[1].trim(), mvrMatch[2].trim()];
  }

  // 5. General balanced space split
  const spaces: number[] = [];
  for (let i = 0; i < label.length; i++) {
    if (label[i] === ' ') spaces.push(i);
  }
  if (spaces.length > 0) {
    let bestIdx = spaces[0];
    let bestMax = Infinity;
    for (const sp of spaces) {
      const l1 = label.slice(0, sp).trim();
      const l2 = label.slice(sp + 1).trim();
      if (!l1 || !l2) continue;
      const maxL = Math.max(l1.length, l2.length);
      if (maxL < bestMax) {
        bestMax = maxL;
        bestIdx = sp;
      }
    }
    const line1 = label.slice(0, bestIdx).trim();
    const line2 = label.slice(bestIdx + 1).trim();
    if (line1 && line2) {
      return [line1, line2];
    }
  }

  return [label];
}

function bondFontSize(lines: readonly string[], radius: number): number {
  const maxLen = Math.max(...lines.map((l) => l.length), 1);
  if (lines.length === 1) {
    if (maxLen <= 4) return 14;
    if (maxLen <= 6) return 12;
    if (maxLen <= 8) return 10;
    const fitted = (radius * 1.52) / (maxLen * 0.58);
    return Math.max(7.4, Number(fitted.toFixed(1)));
  }

  // 2-line wrapped text: fit comfortably inside horizontal chord at y = cy ± 6
  const baseCap = maxLen <= 6 ? 10.5 : maxLen <= 8 ? 9.5 : 8.6;
  const chordUsable = radius * 1.62;
  const fitted = chordUsable / (maxLen * 0.58);
  return Math.max(7.2, Number(Math.min(baseCap, fitted).toFixed(1)));
}

/**
 * Monochrome print-safe 3-circle part-whole number bond diagram.
 * Displays `?` inside the `missingSlot` circle in question/interactive modes,
 * and reveals the full value highlighted in answer mode.
 * Automatically wraps long labels (>7 chars) onto 2 centered lines with scaled
 * typography and widened bubbles so text never spills outside its circle.
 */
export function PartWholeBondSVG({
  visual,
  mode = 'question',
}: PartWholeBondSVGProps) {
  const hasLongLabel = [visual.whole, visual.leftPart, visual.rightPart].some(
    (val) => val.trim().length > 7,
  );

  const totalW = hasLongLabel ? 264 : 232;
  const totalH = hasLongLabel ? 166 : 142;
  const radius = hasLongLabel ? 37 : 30;

  const nodes: Array<{
    slot: 'whole' | 'left' | 'right';
    cx: number;
    cy: number;
    value: string;
  }> = hasLongLabel
    ? [
        { slot: 'whole', cx: 132, cy: 43, value: visual.whole },
        { slot: 'left', cx: 58, cy: 121, value: visual.leftPart },
        { slot: 'right', cx: 206, cy: 121, value: visual.rightPart },
      ]
    : [
        { slot: 'whole', cx: 116, cy: 36, value: visual.whole },
        { slot: 'left', cx: 54, cy: 104, value: visual.leftPart },
        { slot: 'right', cx: 178, cy: 104, value: visual.rightPart },
      ];

  const wholeNode = nodes[0];
  const leftNode = nodes[1];
  const rightNode = nodes[2];

  return (
    <svg
      viewBox={`0 0 ${totalW} ${totalH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className={hasLongLabel ? 'block max-w-[264px]' : 'block max-w-[232px]'}
      role="img"
      aria-label={visual.alt}
    >
      {/* Connector lines from top whole to bottom parts */}
      <line
        x1={wholeNode.cx}
        y1={wholeNode.cy}
        x2={leftNode.cx}
        y2={leftNode.cy}
        stroke="#111111"
        strokeWidth={1.5}
      />
      <line
        x1={wholeNode.cx}
        y1={wholeNode.cy}
        x2={rightNode.cx}
        y2={rightNode.cy}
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

        const lines = hideValue ? ['?'] : splitBondLabel(displayText);
        const fontSize = hideValue ? 16 : bondFontSize(lines, radius);
        const lineStep = fontSize * 1.24;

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
            {lines.length === 1 ? (
              <text
                x={node.cx}
                y={node.cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={isMissing ? 700 : 600}
                fill="#111111"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                {lines[0]}
              </text>
            ) : (
              <text
                x={node.cx}
                y={node.cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight={isMissing ? 700 : 600}
                fill="#111111"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                <tspan x={node.cx} y={node.cy - lineStep / 2}>
                  {lines[0]}
                </tspan>
                <tspan x={node.cx} y={node.cy + lineStep / 2}>
                  {lines[1]}
                </tspan>
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
