import { Fragment } from 'react';

interface TextSegment {
  kind: 'text' | 'fraction';
  value?: string;
  num?: string;
  den?: string;
}

const FRACTION_REGEX = /(\?|\d+)\/(\d+)/g;
const ARABIC_INDIC_RUN_REGEX = /([٠-٩]+)/g;
const HAS_ARABIC_INDIC_REGEX = /[٠-٩]/;
const ARABIC_INDIC_SVG_FONT = "'Noto Naskh Arabic', 'Traditional Arabic', serif";

/**
 * Splits any string containing Arabic-Indic numerals (`٠–٩`) so each numeral
 * renders inside an isolated `<span class="arabic-indic" dir="ltr">` with
 * `Noto Naskh Arabic`. Multi-number lists like `٠, ١٥, ١٩.` keep commas and
 * trailing punctuation outside the spans so list order never flips RTL.
 */
export function ArabicIndicText({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  if (!HAS_ARABIC_INDIC_REGEX.test(text)) {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }
  const parts = text.split(ARABIC_INDIC_RUN_REGEX);
  const content = parts.map((part, idx) =>
    part && HAS_ARABIC_INDIC_REGEX.test(part) ? (
      <span key={idx} className="arabic-indic" dir="ltr">
        {part}
      </span>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  );
  return className ? <span className={className}>{content}</span> : <>{content}</>;
}

function renderSvgArabicIndicTspans(text: string) {
  if (!HAS_ARABIC_INDIC_REGEX.test(text)) {
    return text;
  }
  return text.split(ARABIC_INDIC_RUN_REGEX).map((part, idx) =>
    part && HAS_ARABIC_INDIC_REGEX.test(part) ? (
      <tspan
        key={idx}
        fontFamily={ARABIC_INDIC_SVG_FONT}
        fontWeight={700}
        direction="ltr"
        unicodeBidi="isolate"
      >
        {part}
      </tspan>
    ) : (
      <Fragment key={idx}>{part}</Fragment>
    ),
  );
}

/**
 * Splits a concise math string like `"1 2/5 + 3/5"` or `"3/4 = ?/12"` into plain text
 * and stacked fraction tokens while keeping dates/times untouched.
 */
export function parseMathSegments(input: string): TextSegment[] {
  const segments: TextSegment[] = [];
  let lastIdx = 0;
  FRACTION_REGEX.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = FRACTION_REGEX.exec(input)) !== null) {
    const start = match.index;
    const end = start + match[0].length;
    const denVal = Number(match[2]);
    // Only stack proper denominators (<= 1000) and avoid accidental ratios like 24/7 dates
    if (denVal === 0 || denVal > 1000) continue;

    if (start > lastIdx) {
      segments.push({ kind: 'text', value: input.slice(lastIdx, start) });
    }
    segments.push({ kind: 'fraction', num: match[1], den: match[2] });
    lastIdx = end;
  }

  if (lastIdx < input.length) {
    segments.push({ kind: 'text', value: input.slice(lastIdx) });
  }
  return segments;
}

/**
 * Renders concise math text with crisp stacked vertical fractions in HTML sheets.
 */
export function MathText({
  text,
  className = '',
}: {
  text: string;
  className?: string;
}) {
  const segments = parseMathSegments(text);
  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.kind === 'fraction' ? (
          <span
            key={idx}
            className="mx-[0.08em] inline-flex flex-col items-center align-middle leading-none"
            style={{ fontSize: '0.84em' }}
          >
            <span className="border-b border-current px-[0.14em] pb-[0.06em] font-semibold">
              {seg.num}
            </span>
            <span className="px-[0.14em] pt-[0.06em] font-semibold">
              {seg.den}
            </span>
          </span>
        ) : (
          <ArabicIndicText key={idx} text={seg.value ?? ''} />
        ),
      )}
    </span>
  );
}

/**
 * Renders a crisp rotated SVG edge label with proper stacked fractions (numerator,
 * horizontal vinculum bar, and denominator) centered at `(x, y)` rotated by `angleDeg`.
 * Automatically scales font size down so long expressions NEVER overflow or clip!
 */
export function SvgMathLabel({
  text,
  x,
  y,
  angleDeg = 0,
  maxWidthPx,
  baseFontSize = 11.5,
  fontWeight = 600,
  fill = '#111111',
}: {
  text: string;
  x: number;
  y: number;
  angleDeg?: number;
  maxWidthPx: number;
  baseFontSize?: number;
  fontWeight?: number;
  fill?: string;
}) {
  if (!text) return null;
  const segments = parseMathSegments(text);
  const hasFraction = segments.some((s) => s.kind === 'fraction');

  // Estimate visual width in em units so we can fit cleanly inside maxWidthPx
  const estimatedEm = segments.reduce((sum, seg) => {
    if (seg.kind === 'fraction') {
      const w = Math.max(seg.num?.length ?? 1, seg.den?.length ?? 1);
      return sum + Math.max(1.15, w * 0.62 + 0.35);
    }
    return sum + (seg.value?.length ?? 0) * 0.56;
  }, 0);

  const fitSize =
    estimatedEm > 0 ? Math.min(baseFontSize, maxWidthPx / estimatedEm) : baseFontSize;
  const fontSize = Math.max(6.8, Math.min(baseFontSize, fitSize));

  if (!hasFraction) {
    return (
      <g transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${angleDeg})`}>
        <text
          x={0}
          y={0}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={fontSize}
          fontWeight={fontWeight}
          fill={fill}
          style={{ fontFamily: 'inherit' }}
        >
          {renderSvgArabicIndicTspans(text)}
        </text>
      </g>
    );
  }

  // Layout mixed plain text + stacked fractions horizontally centered around x = 0
  const fracFontSize = fontSize * 0.78;
  const charW = fontSize * 0.56;
  const fracCharW = fracFontSize * 0.6;

  interface PositionedSeg {
    seg: TextSegment;
    width: number;
    centerX: number;
  }

  const widths = segments.map((seg) => {
    if (seg.kind === 'fraction') {
      const maxChars = Math.max(seg.num?.length ?? 1, seg.den?.length ?? 1);
      return Math.max(fontSize * 0.95, maxChars * fracCharW + fontSize * 0.32);
    }
    return (seg.value?.length ?? 0) * charW;
  });

  const totalW = widths.reduce((a, b) => a + b, 0);
  let cursorX = -totalW / 2;
  const positioned: PositionedSeg[] = segments.map((seg, idx) => {
    const w = widths[idx];
    const centerX = cursorX + w / 2;
    cursorX += w;
    return { seg, width: w, centerX };
  });

  return (
    <g transform={`translate(${x.toFixed(2)}, ${y.toFixed(2)}) rotate(${angleDeg})`}>
      {positioned.map((item, idx) => {
        if (item.seg.kind === 'text') {
          return (
            <text
              key={idx}
              x={item.centerX}
              y={0}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fontSize}
              fontWeight={fontWeight}
              fill={fill}
              style={{ fontFamily: 'inherit' }}
            >
              {renderSvgArabicIndicTspans(item.seg.value ?? '')}
            </text>
          );
        }
        const halfBar = Math.max(fontSize * 0.36, item.width * 0.42);
        return (
          <g key={idx}>
            <text
              x={item.centerX}
              y={-fracFontSize * 0.58}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fracFontSize}
              fontWeight={fontWeight}
              fill={fill}
              style={{ fontFamily: 'inherit' }}
            >
              {item.seg.num}
            </text>
            <line
              x1={item.centerX - halfBar}
              y1={0}
              x2={item.centerX + halfBar}
              y2={0}
              stroke={fill}
              strokeWidth={Math.max(0.85, fontSize * 0.085)}
            />
            <text
              x={item.centerX}
              y={fracFontSize * 0.62}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={fracFontSize}
              fontWeight={fontWeight}
              fill={fill}
              style={{ fontFamily: 'inherit' }}
            >
              {item.seg.den}
            </text>
          </g>
        );
      })}
    </g>
  );
}
