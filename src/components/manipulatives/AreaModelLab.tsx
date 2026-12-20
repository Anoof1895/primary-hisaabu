import { useMemo, useState } from 'react';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

const FACTOR_A_MIN = 10;
const FACTOR_A_MAX = 9999;
const FACTOR_B_MIN = 2;
const FACTOR_B_MAX = 99;

interface AreaPreset {
  label: string;
  factorA: number;
  factorB: number;
}

const PRESETS: readonly AreaPreset[] = [
  { label: '34 × 13', factorA: 34, factorB: 13 },
  { label: '22 × 18', factorA: 22, factorB: 18 },
  { label: '245 × 16', factorA: 245, factorB: 16 },
  { label: '1,234 × 6', factorA: 1234, factorB: 6 },
];

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function partitionPlaceValues(n: number): number[] {
  const digits = String(Math.floor(Math.abs(n))).split('');
  const parts: number[] = [];
  const len = digits.length;
  for (let i = 0; i < len; i += 1) {
    const digit = Number(digits[i]);
    if (digit !== 0) {
      parts.push(digit * 10 ** (len - 1 - i));
    }
  }
  return parts.length > 0 ? parts : [0];
}

function computeClampedSizes(parts: readonly number[], totalSize: number): number[] {
  if (parts.length === 0) return [];
  if (parts.length === 1) return [totalSize];

  const weights = parts.map((part) => Math.log10(Math.max(1, part)) + 1.5);
  const weightSum = weights.reduce((acc, w) => acc + w, 0);
  const minFraction = Math.min(0.28, 0.72 / parts.length);

  const rawFractions = weights.map((w) => Math.max(minFraction, w / weightSum));
  const fractionSum = rawFractions.reduce((acc, f) => acc + f, 0);

  return rawFractions.map((f) => (f / fractionSum) * totalSize);
}

function formatNum(value: number): string {
  return value.toLocaleString('en-US');
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function AreaModelLab({ theme }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [factorA, setFactorA] = useState<number>(34);
  const [factorB, setFactorB] = useState<number>(13);
  const [factorAText, setFactorAText] = useState<string>('34');
  const [factorBText, setFactorBText] = useState<string>('13');
  const [revealedKeys, setRevealedKeys] = useState<ReadonlySet<string>>(() => new Set());

  const cols = useMemo(() => partitionPlaceValues(factorA), [factorA]);
  const rows = useMemo(() => partitionPlaceValues(factorB), [factorB]);

  const cells = useMemo(() => {
    const list: {
      key: string;
      rowIndex: number;
      colIndex: number;
      rowPart: number;
      colPart: number;
      product: number;
    }[] = [];
    rows.forEach((rowPart, rowIndex) => {
      cols.forEach((colPart, colIndex) => {
        list.push({
          key: `${rowIndex}-${colIndex}`,
          rowIndex,
          colIndex,
          rowPart,
          colPart,
          product: rowPart * colPart,
        });
      });
    });
    return list;
  }, [cols, rows]);

  const updateFactors = (nextA: number, nextB: number) => {
    const clampedA = clamp(nextA, FACTOR_A_MIN, FACTOR_A_MAX);
    const clampedB = clamp(nextB, FACTOR_B_MIN, FACTOR_B_MAX);
    setFactorA(clampedA);
    setFactorB(clampedB);
    setFactorAText(String(clampedA));
    setFactorBText(String(clampedB));
    setRevealedKeys(new Set());
  };

  const handleFactorAChange = (next: number) => {
    const clampedA = clamp(next, FACTOR_A_MIN, FACTOR_A_MAX);
    setFactorA(clampedA);
    setFactorAText(String(clampedA));
    setRevealedKeys(new Set());
  };

  const handleFactorBChange = (next: number) => {
    const clampedB = clamp(next, FACTOR_B_MIN, FACTOR_B_MAX);
    setFactorB(clampedB);
    setFactorBText(String(clampedB));
    setRevealedKeys(new Set());
  };

  const commitFactorAText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setFactorAText(String(factorA));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setFactorAText(String(factorA));
      return;
    }
    const clampedA = clamp(parsed, FACTOR_A_MIN, FACTOR_A_MAX);
    setFactorAText(String(clampedA));
    if (clampedA !== factorA) {
      setFactorA(clampedA);
      setRevealedKeys(new Set());
    }
  };

  const commitFactorBText = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setFactorBText(String(factorB));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setFactorBText(String(factorB));
      return;
    }
    const clampedB = clamp(parsed, FACTOR_B_MIN, FACTOR_B_MAX);
    setFactorBText(String(clampedB));
    if (clampedB !== factorB) {
      setFactorB(clampedB);
      setRevealedKeys(new Set());
    }
  };

  const handleRandom = () => {
    const useLargeA = Math.random() < 0.35;
    let nextA = useLargeA ? randomInt(112, 989) : randomInt(12, 98);
    let nextB = useLargeA ? randomInt(4, 24) : randomInt(11, 49);
    if (nextA === factorA && nextB === factorB) {
      nextA = nextA < 90 ? nextA + 7 : nextA - 7;
      nextB = nextB < 30 ? nextB + 3 : nextB - 3;
    }
    updateFactors(nextA, nextB);
  };

  const toggleCell = (key: string) => {
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const revealAll = () => {
    setRevealedKeys(new Set(cells.map((c) => c.key)));
  };

  const hideAll = () => {
    setRevealedKeys(new Set());
  };

  const revealedCells = useMemo(
    () => cells.filter((c) => revealedKeys.has(c.key)),
    [cells, revealedKeys],
  );
  const revealedSum = useMemo(
    () => revealedCells.reduce((acc, c) => acc + c.product, 0),
    [revealedCells],
  );
  const allRevealed = cells.length > 0 && revealedCells.length === cells.length;

  // SVG geometry
  const svgWidth = 860;
  const svgHeight = 360;
  const padLeft = 108;
  const padTop = 64;
  const padRight = 24;
  const padBottom = 20;
  const gridWidth = svgWidth - padLeft - padRight;
  const gridHeight = svgHeight - padTop - padBottom;

  const colWidths = useMemo(() => computeClampedSizes(cols, gridWidth), [cols, gridWidth]);
  const rowHeights = useMemo(() => computeClampedSizes(rows, gridHeight), [rows, gridHeight]);

  const colOffsets = useMemo(() => {
    const offsets: number[] = [];
    let x = padLeft;
    for (const w of colWidths) {
      offsets.push(x);
      x += w;
    }
    return offsets;
  }, [colWidths]);

  const rowOffsets = useMemo(() => {
    const offsets: number[] = [];
    let y = padTop;
    for (const h of rowHeights) {
      offsets.push(y);
      y += h;
    }
    return offsets;
  }, [rowHeights]);

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
      data-testid="area-model-lab"
    >
      {/* Top Control Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        {/* Factor Inputs */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Factor A */}
          <div className="flex items-center gap-1">
            <label
              htmlFor="area-factor-a"
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: tokens.inkMuted }}
            >
              Factor A
            </label>
            <button
              type="button"
              aria-label="Decrease Factor A"
              onClick={() => handleFactorAChange(factorA - 1)}
              disabled={factorA <= FACTOR_A_MIN}
              className="min-h-[34px] min-w-[34px] rounded-lg px-2 text-base leading-none disabled:opacity-40"
              style={getLabButtonStyle(theme, 'secondary')}
            >
              −
            </button>
            <input
              id="area-factor-a"
              type="number"
              min={FACTOR_A_MIN}
              max={FACTOR_A_MAX}
              value={factorAText}
              onChange={(e) => {
                const raw = e.target.value;
                setFactorAText(raw);
                const trimmed = raw.trim();
                if (!trimmed) return;
                const parsed = Number(trimmed);
                if (
                  Number.isFinite(parsed) &&
                  parsed >= FACTOR_A_MIN &&
                  parsed <= FACTOR_A_MAX
                ) {
                  const rounded = Math.round(parsed);
                  if (rounded !== factorA) {
                    setFactorA(rounded);
                    setRevealedKeys(new Set());
                  }
                }
              }}
              onBlur={() => commitFactorAText(factorAText)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitFactorAText(factorAText);
                }
              }}
              className="min-h-[34px] w-20 rounded-lg px-2 text-center text-base font-bold tabular-nums"
              style={{
                backgroundColor: tokens.cardBg,
                border: `1.5px solid ${tokens.borderStrong}`,
                color: tokens.ink,
              }}
            />
            <button
              type="button"
              aria-label="Increase Factor A"
              onClick={() => handleFactorAChange(factorA + 1)}
              disabled={factorA >= FACTOR_A_MAX}
              className="min-h-[34px] min-w-[34px] rounded-lg px-2 text-base leading-none disabled:opacity-40"
              style={getLabButtonStyle(theme, 'secondary')}
            >
              +
            </button>
          </div>

          <span
            className="text-lg font-extrabold"
            style={{ color: tokens.accent }}
            aria-hidden="true"
          >
            ×
          </span>

          {/* Factor B */}
          <div className="flex items-center gap-1">
            <label
              htmlFor="area-factor-b"
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: tokens.inkMuted }}
            >
              Factor B
            </label>
            <button
              type="button"
              aria-label="Decrease Factor B"
              onClick={() => handleFactorBChange(factorB - 1)}
              disabled={factorB <= FACTOR_B_MIN}
              className="min-h-[34px] min-w-[34px] rounded-lg px-2 text-base leading-none disabled:opacity-40"
              style={getLabButtonStyle(theme, 'secondary')}
            >
              −
            </button>
            <input
              id="area-factor-b"
              type="number"
              min={FACTOR_B_MIN}
              max={FACTOR_B_MAX}
              value={factorBText}
              onChange={(e) => {
                const raw = e.target.value;
                setFactorBText(raw);
                const trimmed = raw.trim();
                if (!trimmed) return;
                const parsed = Number(trimmed);
                if (
                  Number.isFinite(parsed) &&
                  parsed >= FACTOR_B_MIN &&
                  parsed <= FACTOR_B_MAX
                ) {
                  const rounded = Math.round(parsed);
                  if (rounded !== factorB) {
                    setFactorB(rounded);
                    setRevealedKeys(new Set());
                  }
                }
              }}
              onBlur={() => commitFactorBText(factorBText)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  commitFactorBText(factorBText);
                }
              }}
              className="min-h-[34px] w-16 rounded-lg px-2 text-center text-base font-bold tabular-nums"
              style={{
                backgroundColor: tokens.cardBg,
                border: `1.5px solid ${tokens.borderStrong}`,
                color: tokens.ink,
              }}
            />
            <button
              type="button"
              aria-label="Increase Factor B"
              onClick={() => handleFactorBChange(factorB + 1)}
              disabled={factorB >= FACTOR_B_MAX}
              className="min-h-[34px] min-w-[34px] rounded-lg px-2 text-base leading-none disabled:opacity-40"
              style={getLabButtonStyle(theme, 'secondary')}
            >
              +
            </button>
          </div>
        </div>

        {/* Presets & Reveal Controls */}
        <div className="flex flex-wrap items-center gap-1">
          {PRESETS.map((preset) => {
            const isActive = factorA === preset.factorA && factorB === preset.factorB;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => updateFactors(preset.factorA, preset.factorB)}
                className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm tabular-nums"
                style={getLabButtonStyle(theme, isActive ? 'active' : 'secondary')}
              >
                {preset.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={handleRandom}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Random
          </button>
          <button
            type="button"
            onClick={revealAll}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'answer')}
          >
            Reveal All
          </button>
          <button
            type="button"
            onClick={hideAll}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Hide All
          </button>
        </div>
      </div>

      {/* Main SVG Area Model Canvas */}
      <div
        className="flex-1 min-h-[240px] flex items-center justify-center rounded-xl p-2"
        style={{
          backgroundColor: tokens.svgBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="h-full w-full max-h-full"
          role="group"
          aria-label={`Area model grid for ${formatNum(factorA)} times ${formatNum(factorB)}`}
        >
          {/* Top-left multiplication badge */}
          <rect
            x={16}
            y={10}
            width={76}
            height={42}
            rx={10}
            fill={tokens.accentSoft}
            stroke={tokens.accent}
            strokeWidth={2}
          />
          <text
            x={54}
            y={38}
            textAnchor="middle"
            fontSize={24}
            fontWeight={800}
            fill={tokens.isDark ? tokens.ink : tokens.accent}
          >
            ×
          </text>

          {/* Column Headers (Factor A partitions) */}
          {cols.map((colPart, colIndex) => {
            const cx = colOffsets[colIndex] + colWidths[colIndex] / 2;
            const isLast = colIndex === cols.length - 1;
            return (
              <g key={`col-hdr-${colIndex}`}>
                <rect
                  x={colOffsets[colIndex] + 4}
                  y={10}
                  width={Math.max(24, colWidths[colIndex] - 8)}
                  height={42}
                  rx={10}
                  fill={tokens.panelAltBg}
                  stroke={tokens.borderStrong}
                  strokeWidth={1.5}
                />
                <text
                  x={cx}
                  y={38}
                  textAnchor="middle"
                  fontSize={cols.length >= 4 ? 20 : 24}
                  fontWeight={800}
                  fill={tokens.svgLabel}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatNum(colPart)}
                </text>
                {!isLast && (
                  <text
                    x={colOffsets[colIndex] + colWidths[colIndex]}
                    y={38}
                    textAnchor="middle"
                    fontSize={18}
                    fontWeight={800}
                    fill={tokens.inkMuted}
                  >
                    +
                  </text>
                )}
              </g>
            );
          })}

          {/* Row Headers (Factor B partitions) */}
          {rows.map((rowPart, rowIndex) => {
            const cy = rowOffsets[rowIndex] + rowHeights[rowIndex] / 2;
            const isLast = rowIndex === rows.length - 1;
            return (
              <g key={`row-hdr-${rowIndex}`}>
                <rect
                  x={16}
                  y={rowOffsets[rowIndex] + 4}
                  width={76}
                  height={Math.max(36, rowHeights[rowIndex] - 8)}
                  rx={10}
                  fill={tokens.panelAltBg}
                  stroke={tokens.borderStrong}
                  strokeWidth={1.5}
                />
                <text
                  x={54}
                  y={cy + 8}
                  textAnchor="middle"
                  fontSize={24}
                  fontWeight={800}
                  fill={tokens.svgLabel}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatNum(rowPart)}
                </text>
                {!isLast && (
                  <text
                    x={54}
                    y={rowOffsets[rowIndex] + rowHeights[rowIndex] + 5}
                    textAnchor="middle"
                    fontSize={18}
                    fontWeight={800}
                    fill={tokens.inkMuted}
                  >
                    +
                  </text>
                )}
              </g>
            );
          })}

          {/* Interactive Partial-Product Cells */}
          {cells.map((cell) => {
            const x = colOffsets[cell.colIndex];
            const y = rowOffsets[cell.rowIndex];
            const w = colWidths[cell.colIndex];
            const h = rowHeights[cell.rowIndex];
            const isRevealed = revealedKeys.has(cell.key);
            const promptText = `${formatNum(cell.colPart)} × ${formatNum(cell.rowPart)}`;
            const productText = formatNum(cell.product);
            const mainFontSize =
              w < 130 ? 22 : w < 190 ? 28 : rows.length === 1 ? 38 : 34;

            return (
              <g
                key={cell.key}
                role="button"
                tabIndex={0}
                aria-pressed={isRevealed}
                aria-label={
                  isRevealed
                    ? `${promptText} equals ${productText}, click to hide`
                    : `${promptText}, click to reveal partial product`
                }
                onClick={() => toggleCell(cell.key)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleCell(cell.key);
                  }
                }}
                style={{ cursor: 'pointer', outline: 'none' }}
                data-testid={`area-cell-${cell.rowIndex}-${cell.colIndex}`}
              >
                <rect
                  x={x + 4}
                  y={y + 4}
                  width={Math.max(24, w - 8)}
                  height={Math.max(24, h - 8)}
                  rx={12}
                  fill={isRevealed ? tokens.answerBg : tokens.svgSubtleFill}
                  stroke={isRevealed ? tokens.answerBorder : tokens.borderStrong}
                  strokeWidth={isRevealed ? 3 : 2}
                  strokeDasharray={isRevealed ? undefined : '6 4'}
                />
                <text
                  x={x + w / 2}
                  y={y + h / 2 - (h > 100 ? 16 : 10)}
                  textAnchor="middle"
                  fontSize={w < 135 ? 13 : 16}
                  fontWeight={700}
                  fill={isRevealed ? tokens.answerInk : tokens.inkMuted}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {promptText}
                </text>
                <text
                  x={x + w / 2}
                  y={y + h / 2 + (h > 100 ? 24 : 18)}
                  textAnchor="middle"
                  fontSize={mainFontSize}
                  fontWeight={800}
                  fill={isRevealed ? tokens.answerInk : tokens.accent}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {isRevealed ? productText : '?'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Running Sum Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-3.5 py-2"
        style={{
          backgroundColor: allRevealed ? tokens.answerBg : tokens.panelBg,
          border: `1.5px solid ${allRevealed ? tokens.answerBorder : tokens.border}`,
          color: allRevealed ? tokens.answerInk : tokens.ink,
        }}
        data-testid="area-sum-bar"
      >
        <div className="flex flex-wrap items-center gap-2 text-lg font-bold tabular-nums">
          <span style={{ color: allRevealed ? tokens.answerInk : tokens.inkMuted }}>
            {formatNum(factorA)} × {formatNum(factorB)}
          </span>
          <span>=</span>
          {revealedCells.length === 0 ? (
            <span
              className="text-base font-medium"
              style={{ color: tokens.inkMuted }}
            >
              Click cells to reveal partial products
            </span>
          ) : (
            <span>
              {revealedCells.map((c) => formatNum(c.product)).join(' + ')} ={' '}
              <strong className="text-2xl font-extrabold">
                {formatNum(revealedSum)}
              </strong>
            </span>
          )}
        </div>

        <div
          className="text-xs font-bold uppercase tracking-wider tabular-nums"
          style={{ color: allRevealed ? tokens.answerInk : tokens.inkMuted }}
        >
          {revealedCells.length} / {cells.length} parts revealed
        </div>
      </div>
    </div>
  );
}
