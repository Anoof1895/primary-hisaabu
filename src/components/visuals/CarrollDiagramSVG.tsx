import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type CarrollDiagramVisual = Extract<
  QuestionVisual,
  { type: 'carroll-diagram' }
>;

export interface CarrollDiagramSVGProps {
  visual: CarrollDiagramVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function wrapToTwoLines(text: string, maxChars: number): string[] {
  const trimmed = text.trim();
  if (trimmed.length <= maxChars || !trimmed.includes(' ')) {
    return [trimmed];
  }
  const words = trimmed.split(/\s+/);
  let bestSplit = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const score = Math.max(l1.length, l2.length);
    if (score < bestScore) {
      bestScore = score;
      bestSplit = i;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

function packEntriesIntoLines(entries: string[], maxChars: number): string[] {
  if (entries.length === 0) return [];
  const lines: string[] = [];
  let current = '';

  for (const raw of entries) {
    const item = raw.trim();
    if (!item) continue;
    if (!current) {
      current = item;
    } else if (`${current}, ${item}`.length <= maxChars) {
      current = `${current}, ${item}`;
    } else {
      lines.push(current);
      current = item;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function CarrollDiagramSVG({
  visual,
  mode = 'question',
}: CarrollDiagramSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  const showCells = mode === 'answer' || !visual.hideCellsInQuestion;

  const wrappedCols = visual.colHeaders.map((h) => wrapToTwoLines(h, 14));
  const wrappedRows = visual.rowHeaders.map((h) => wrapToTwoLines(h, 12));

  const packedCells: [[string[], string[]], [string[], string[]]] = [
    [
      packEntriesIntoLines(visual.cells[0][0], 16),
      packEntriesIntoLines(visual.cells[0][1], 16),
    ],
    [
      packEntriesIntoLines(visual.cells[1][0], 16),
      packEntriesIntoLines(visual.cells[1][1], 16),
    ],
  ];

  const maxCellLines = Math.max(
    packedCells[0][0].length,
    packedCells[0][1].length,
    packedCells[1][0].length,
    packedCells[1][1].length,
  );

  const hasTitle = Boolean(visual.title);
  const titleH = hasTitle ? 20 : 4;
  const padX = 4;
  const padBottom = 4;

  const rowHeaderW = 94;
  const colW = 108;
  const colHeaderH = wrappedCols.some((l) => l.length > 1) ? 34 : 26;
  const entryFontSize = maxCellLines > 3 ? 8.5 : 9.5;
  const entryLineH = maxCellLines > 3 ? 11 : 13;
  const cellH = Math.max(48, maxCellLines * entryLineH + 14);

  const tableW = rowHeaderW + colW * 2;
  const tableH = colHeaderH + cellH * 2;
  const viewW = tableW + padX * 2;
  const viewH = titleH + tableH + padBottom;

  const tableX = padX;
  const tableY = titleH;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 340)}px` }}
      role="img"
      aria-label={visual.alt}
      data-mode={mode}
    >
      <defs>
        {[0, 1].map((r) =>
          [0, 1].map((c) => {
            const cx = tableX + rowHeaderW + c * colW;
            const cy = tableY + colHeaderH + r * cellH;
            return (
              <clipPath
                key={`clip-${r}-${c}`}
                id={`carroll-cell-clip-${safeId}-${r}-${c}`}
              >
                <rect
                  x={cx + 2}
                  y={cy + 2}
                  width={colW - 4}
                  height={cellH - 4}
                />
              </clipPath>
            );
          }),
        )}
      </defs>

      {/* Optional title */}
      {visual.title && (
        <text
          x={viewW / 2}
          y={11}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={10.5}
          fontWeight={700}
          fill="#111111"
          fontFamily={FONT_FAMILY}
          data-testid="carroll-title"
        >
          {visual.title}
        </text>
      )}

      {/* Header shaded backgrounds */}
      <rect
        x={tableX}
        y={tableY}
        width={tableW}
        height={colHeaderH}
        fill="#F3F4F6"
      />
      <rect
        x={tableX}
        y={tableY + colHeaderH}
        width={rowHeaderW}
        height={cellH * 2}
        fill="#F3F4F6"
      />

      {/* Interior white cells */}
      <rect
        x={tableX + rowHeaderW}
        y={tableY + colHeaderH}
        width={colW * 2}
        height={cellH * 2}
        fill="#FFFFFF"
      />

      {/* Subtle diagonal accent in top-left corner cell */}
      <line
        x1={tableX}
        y1={tableY}
        x2={tableX + rowHeaderW}
        y2={tableY + colHeaderH}
        stroke="#D4D4D4"
        strokeWidth={0.9}
      />

      {/* Column headers */}
      {wrappedCols.map((lines, c) => {
        const cx = tableX + rowHeaderW + (c + 0.5) * colW;
        const centerY = tableY + colHeaderH / 2;
        const startY = lines.length === 1 ? centerY : centerY - 5.5;
        return (
          <text
            key={`col-h-${c}`}
            x={cx}
            y={startY}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={9.2}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
            data-testid={`carroll-col-header-${c}`}
          >
            {lines.map((line, li) => (
              <tspan key={`cl-${li}`} x={cx} dy={li === 0 ? 0 : 11}>
                {line}
              </tspan>
            ))}
          </text>
        );
      })}

      {/* Row headers */}
      {wrappedRows.map((lines, r) => {
        const rx = tableX + rowHeaderW / 2;
        const centerY = tableY + colHeaderH + (r + 0.5) * cellH;
        const startY = lines.length === 1 ? centerY : centerY - 5.5;
        return (
          <text
            key={`row-h-${r}`}
            x={rx}
            y={startY}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={9.2}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
            data-testid={`carroll-row-header-${r}`}
          >
            {lines.map((line, li) => (
              <tspan key={`rl-${li}`} x={rx} dy={li === 0 ? 0 : 11}>
                {line}
              </tspan>
            ))}
          </text>
        );
      })}

      {/* Interior cell entries */}
      {[0, 1].map((r) =>
        [0, 1].map((c) => {
          const lines = packedCells[r][c];
          const cx = tableX + rowHeaderW + (c + 0.5) * colW;
          const centerY = tableY + colHeaderH + (r + 0.5) * cellH;
          const startY =
            centerY - ((lines.length - 1) * entryLineH) / 2;

          return (
            <g
              key={`cell-${r}-${c}`}
              clipPath={`url(#carroll-cell-clip-${safeId}-${r}-${c})`}
              data-testid={`carroll-cell-${r}-${c}`}
            >
              {showCells &&
                lines.map((line, li) => (
                  <text
                    key={`entry-${li}`}
                    x={cx}
                    y={startY + li * entryLineH}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={entryFontSize}
                    fontWeight={600}
                    fill="#111111"
                    fontFamily={FONT_FAMILY}
                    data-testid="carroll-cell-entry"
                  >
                    {line}
                  </text>
                ))}
            </g>
          );
        }),
      )}

      {/* Crisp outer and inner table borders */}
      <g data-testid="carroll-grid-lines">
        <rect
          x={tableX}
          y={tableY}
          width={tableW}
          height={tableH}
          fill="none"
          stroke="#111111"
          strokeWidth={1.5}
        />
        {/* Header divider horizontal */}
        <line
          x1={tableX}
          y1={tableY + colHeaderH}
          x2={tableX + tableW}
          y2={tableY + colHeaderH}
          stroke="#111111"
          strokeWidth={1.4}
        />
        {/* Row divider horizontal */}
        <line
          x1={tableX}
          y1={tableY + colHeaderH + cellH}
          x2={tableX + tableW}
          y2={tableY + colHeaderH + cellH}
          stroke="#111111"
          strokeWidth={1.1}
        />
        {/* Header divider vertical */}
        <line
          x1={tableX + rowHeaderW}
          y1={tableY}
          x2={tableX + rowHeaderW}
          y2={tableY + tableH}
          stroke="#111111"
          strokeWidth={1.4}
        />
        {/* Column divider vertical */}
        <line
          x1={tableX + rowHeaderW + colW}
          y1={tableY}
          x2={tableX + rowHeaderW + colW}
          y2={tableY + tableH}
          stroke="#111111"
          strokeWidth={1.1}
        />
      </g>
    </svg>
  );
}
