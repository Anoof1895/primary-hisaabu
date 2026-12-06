import { formatDecimal } from '../../engine/fractions';
import type { SlideThemeSpec } from '../../engine/lessonDeck';
import type {
  OddOneOutSpec,
  ProgressiveRiddleSpec,
} from '../../engine/projectorQuiz';
import type {
  BalanceItemIcon,
  BalanceScalePuzzle,
} from '../../engine/puzzles/pyramidBalanceGenerator';
import type {
  CryptarithmIconId,
  IconCryptarithm,
  IconEquationTerm,
} from '../../engine/puzzles/riddleGenerator';
import { SvgMathLabel } from './MathText';

const FONT_FAMILY = 'IBM Plex Sans, Segoe UI, Arial, sans-serif';

const ICON_ACCENT: Record<CryptarithmIconId, { fill: string; stroke: string; label: string }> = {
  coconut: { fill: '#FEF3C7', stroke: '#92400E', label: 'Coconut' },
  fish: { fill: '#E0F2FE', stroke: '#0369A1', label: 'Reef Fish' },
  starfish: { fill: '#FFE4E6', stroke: '#BE123C', label: 'Starfish' },
  shell: { fill: '#F3E8FF', stroke: '#6D28D9', label: 'Shell' },
  dhoni: { fill: '#DCFCE7', stroke: '#15803D', label: 'Dhoni' },
  palm: { fill: '#ECFCCB', stroke: '#3F6212', label: 'Palm' },
};

/**
 * Vector glyph group on a 28×28 coordinate grid for Maldivian Cryptarithm icons.
 * Used in both projector boards and 3x DPI PPTX exports.
 */
export function MaldivianSymbolGlyph({
  icon,
  x,
  y,
  size = 34,
}: {
  icon: CryptarithmIconId;
  x: number;
  y: number;
  size?: number;
}) {
  const palette = ICON_ACCENT[icon];
  const scale = size / 28;

  return (
    <g transform={`translate(${x}, ${y}) scale(${scale.toFixed(4)})`}>
      {icon === 'coconut' && (
        <>
          <circle cx="14" cy="15" r="9.5" fill={palette.fill} stroke={palette.stroke} strokeWidth="2.1" />
          <path d="M 10 6.5 L 14 3.5 L 18 6.5" fill="none" stroke={palette.stroke} strokeWidth="2" strokeLinejoin="round" />
          <circle cx="11.5" cy="12" r="1.4" fill={palette.stroke} />
          <circle cx="16.5" cy="12" r="1.4" fill={palette.stroke} />
          <circle cx="14" cy="15.5" r="1.4" fill={palette.stroke} />
        </>
      )}
      {icon === 'fish' && (
        <>
          <path
            d="M 8 14 Q 15 6 24 14 Q 15 22 8 14 L 3 9 L 3 19 Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="19.5" cy="13" r="1.4" fill={palette.stroke} />
          <path d="M 14 10.5 Q 12.5 14 14 17.5" fill="none" stroke={palette.stroke} strokeWidth="1.5" />
        </>
      )}
      {icon === 'starfish' && (
        <>
          <polygon
            points="14,3 17,10.5 25,11 19,16 21,24 14,19.5 7,24 9,16 3,11 11,10.5"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="14.2" r="1.6" fill={palette.stroke} />
        </>
      )}
      {icon === 'shell' && (
        <>
          <path
            d="M 4 19 C 4 8 24 8 24 19 L 19 23 L 9 23 Z"
            fill={palette.fill}
            stroke={palette.stroke}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="14" y1="10.5" x2="14" y2="23" stroke={palette.stroke} strokeWidth="1.5" />
          <line x1="9.5" y1="12" x2="11.5" y2="23" stroke={palette.stroke} strokeWidth="1.4" />
          <line x1="18.5" y1="12" x2="16.5" y2="23" stroke={palette.stroke} strokeWidth="1.4" />
        </>
      )}
      {icon === 'dhoni' && (
        <>
          <line x1="14" y1="4" x2="14" y2="18" stroke={palette.stroke} strokeWidth="2" />
          <path d="M 14 5 Q 22 9 22 17 L 14 17 Z" fill={palette.fill} stroke={palette.stroke} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M 4 18 L 24 18 Q 22 23 18 23 L 10 23 Q 6 23 4 18 Z" fill={palette.fill} stroke={palette.stroke} strokeWidth="2" strokeLinejoin="round" />
        </>
      )}
      {icon === 'palm' && (
        <>
          <path d="M 13 24 Q 14 17 15 11" fill="none" stroke={palette.stroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 15 11 Q 8 7 4 11" fill="none" stroke={palette.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M 15 11 Q 22 7 25 12" fill="none" stroke={palette.stroke} strokeWidth="2" strokeLinecap="round" />
          <path d="M 15 11 Q 10 13 7 17" fill="none" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M 15 11 Q 20 13 22 17" fill="none" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
          <line x1="7" y1="24" x2="21" y2="24" stroke={palette.stroke} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

/**
 * Standalone HTML-ready Maldivian icon component for projector UI cards.
 */
export function ProjectorSymbolIcon({
  icon,
  size = 38,
}: {
  icon: CryptarithmIconId;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label={ICON_ACCENT[icon].label}
      className="shrink-0"
    >
      <MaldivianSymbolGlyph icon={icon} x={0} y={0} size={28} />
    </svg>
  );
}

function renderSvgEquationTerms(
  terms: readonly IconEquationTerm[],
  startX: number,
  centerY: number,
  inkColor: string,
  iconSize: number,
): { nodes: React.ReactNode[]; endX: number } {
  const nodes: React.ReactNode[] = [];
  let cursorX = startX;

  terms.forEach((term, idx) => {
    if (term.kind === 'icon' && term.icon) {
      if (term.count === 2) {
        const pairSize = Math.round(iconSize * 0.88);
        const boxW = pairSize * 1.55 + 10;
        const boxH = pairSize + 8;
        nodes.push(
          <g key={`t-${idx}`}>
            <rect
              x={cursorX}
              y={centerY - boxH / 2}
              width={boxW}
              height={boxH}
              rx={8}
              fill="#F8FAFC"
              stroke="#94A3B8"
              strokeWidth={1.2}
            />
            <MaldivianSymbolGlyph
              icon={term.icon}
              x={cursorX + 4}
              y={centerY - pairSize / 2}
              size={pairSize}
            />
            <MaldivianSymbolGlyph
              icon={term.icon}
              x={cursorX + 4 + pairSize * 0.55}
              y={centerY - pairSize / 2}
              size={pairSize}
            />
          </g>,
        );
        cursorX += boxW + 10;
      } else {
        nodes.push(
          <g key={`t-${idx}`}>
            <rect
              x={cursorX - 3}
              y={centerY - iconSize / 2 - 3}
              width={iconSize + 6}
              height={iconSize + 6}
              rx={8}
              fill="#FCFBF8"
              stroke="#D8D2C5"
              strokeWidth={1}
            />
            <MaldivianSymbolGlyph
              icon={term.icon}
              x={cursorX}
              y={centerY - iconSize / 2}
              size={iconSize}
            />
          </g>,
        );
        cursorX += iconSize + 12;
      }
    } else {
      const txt = term.text ?? '';
      const w = Math.max(20, txt.length * 13 + 8);
      nodes.push(
        <text
          key={`t-${idx}`}
          x={cursorX + w / 2}
          y={centerY}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={22}
          fontWeight={700}
          fill={inkColor}
          fontFamily={FONT_FAMILY}
        >
          {txt}
        </text>,
      );
      cursorX += w + 8;
    }
  });

  return { nodes, endX: cursorX };
}

/**
 * Crisp standalone SVG rendering a full Island Cryptarithm board for 3× DPI PPTX export.
 */
export function CryptarithmBoardSVG({
  cryptarithm,
  mode = 'question',
  theme,
}: {
  cryptarithm: IconCryptarithm;
  mode?: 'question' | 'answer';
  theme?: SlideThemeSpec;
}) {
  const rowCount = cryptarithm.equations.length;
  const iconSize = rowCount >= 4 ? 32 : 36;
  const rowH = rowCount >= 4 ? 54 : 62;
  const targetH = 66;
  const keyH = mode === 'answer' ? 54 : 0;
  const viewW = 640;
  const padY = 16;
  const viewH = padY * 2 + rowCount * rowH + targetH + keyH + 14;

  const bg = theme?.surface ?? '#F8F9FA';
  const cardBg = theme?.bg ?? '#FFFFFF';
  const border = theme?.border ?? '#DCE2E8';
  const ink = theme?.ink ?? '#0F2437';
  const accent = theme?.accent ?? '#0E6BA8';
  const answerBg = theme?.answerBg ?? '#E8F5EF';
  const answerBorder = theme?.answerBorder ?? '#136F4A';
  const answerInk = theme?.answerInk ?? '#0D5236';

  const targetY = padY + rowCount * rowH + 6;
  const keyY = targetY + targetH + 10;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      role="img"
      aria-label={cryptarithm.title}
    >
      <rect
        x={2}
        y={2}
        width={viewW - 4}
        height={viewH - 4}
        rx={14}
        fill={bg}
        stroke={border}
        strokeWidth={1.6}
      />

      {cryptarithm.equations.map((eq, idx) => {
        const yTop = padY + idx * rowH;
        const cy = yTop + rowH / 2 - 2;
        const { nodes } = renderSvgEquationTerms(eq.terms, 34, cy, ink, iconSize);
        return (
          <g key={`eq-${idx}`}>
            <rect
              x={18}
              y={yTop + 3}
              width={viewW - 36}
              height={rowH - 8}
              rx={10}
              fill={cardBg}
              stroke={border}
              strokeWidth={1.2}
            />
            {nodes}
            <text
              x={viewW - 38}
              y={cy}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={24}
              fontWeight={800}
              fill={ink}
              fontFamily={FONT_FAMILY}
            >
              = {eq.equals}
            </text>
          </g>
        );
      })}

      {/* Highlighted Target Equation Row */}
      <g>
        <rect
          x={18}
          y={targetY}
          width={viewW - 36}
          height={targetH - 4}
          rx={12}
          fill={mode === 'answer' ? answerBg : theme?.accentSoft ?? '#EBF4FA'}
          stroke={mode === 'answer' ? answerBorder : accent}
          strokeWidth={2.2}
        />
        {
          renderSvgEquationTerms(
            cryptarithm.targetTerms,
            34,
            targetY + (targetH - 4) / 2,
            mode === 'answer' ? answerInk : ink,
            iconSize,
          ).nodes
        }
        <text
          x={viewW - 38}
          y={targetY + (targetH - 4) / 2}
          textAnchor="end"
          dominantBaseline="central"
          fontSize={26}
          fontWeight={800}
          fill={mode === 'answer' ? answerInk : accent}
          fontFamily={FONT_FAMILY}
        >
          = {mode === 'answer' ? cryptarithm.answer : '?'}
        </text>
      </g>

      {/* Solved Icon Value Key Strip (Answer Mode) */}
      {mode === 'answer' && (
        <g>
          {cryptarithm.icons.map((ic, idx) => {
            const slotW = (viewW - 36) / cryptarithm.icons.length;
            const sx = 18 + idx * slotW;
            const val = cryptarithm.iconValues[idx];
            return (
              <g key={`key-${ic}`}>
                <rect
                  x={sx + 4}
                  y={keyY}
                  width={slotW - 8}
                  height={42}
                  rx={9}
                  fill={cardBg}
                  stroke={answerBorder}
                  strokeWidth={1.3}
                />
                <rect
                  x={sx + 13}
                  y={keyY + 4}
                  width={34}
                  height={34}
                  rx={7}
                  fill="#FCFBF8"
                />
                <MaldivianSymbolGlyph
                  icon={ic}
                  x={sx + 16}
                  y={keyY + 7}
                  size={28}
                />
                <text
                  x={sx + 54}
                  y={keyY + 21}
                  textAnchor="start"
                  dominantBaseline="central"
                  fontSize={17}
                  fontWeight={700}
                  fill={ink}
                  fontFamily={FONT_FAMILY}
                >
                  = {val}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

/**
 * Crisp standalone 2×2 4-Card "Odd One Out / Spot the Impostor" SVG for 3× DPI PPTX export.
 * Supports stacked fractions cleanly via SvgMathLabel.
 */
export function OddOneOutCardsSVG({
  spec,
  mode = 'question',
  theme,
}: {
  spec: OddOneOutSpec;
  mode?: 'question' | 'answer';
  theme?: SlideThemeSpec;
}) {
  const viewW = 680;
  const viewH = 296;
  const gap = 18;
  const pad = 12;
  const cardW = (viewW - pad * 2 - gap) / 2;
  const cardH = (viewH - pad * 2 - gap) / 2;

  const cardBg = theme?.surface ?? '#FFFFFF';
  const border = theme?.borderStrong ?? '#B9C7D4';
  const ink = theme?.ink ?? '#0F2437';
  const muted = theme?.inkMuted ?? '#4A5D6E';
  const accent = theme?.accent ?? '#0E6BA8';
  const accentInk = theme?.accentInk ?? '#FFFFFF';
  const answerBg = theme?.answerBg ?? '#E8F5EF';
  const answerBorder = theme?.answerBorder ?? '#136F4A';
  const answerInk = theme?.answerInk ?? '#0D5236';

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      role="img"
      aria-label={spec.prompt}
    >
      {spec.cards.map((card, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = pad + col * (cardW + gap);
        const y = pad + row * (cardH + gap);
        const isHighlight = mode === 'answer' && card.isImpostor;
        const isDimmed = mode === 'answer' && !card.isImpostor;

        return (
          <g key={card.letter} opacity={isDimmed ? 0.65 : 1}>
            <rect
              x={x}
              y={y}
              width={cardW}
              height={cardH}
              rx={14}
              fill={isHighlight ? answerBg : cardBg}
              stroke={isHighlight ? answerBorder : border}
              strokeWidth={isHighlight ? 3 : 1.6}
            />

            {/* Corner Letter Pill */}
            <rect
              x={x + 14}
              y={y + 12}
              width={32}
              height={32}
              rx={8}
              fill={isHighlight ? answerBorder : accent}
            />
            <text
              x={x + 30}
              y={y + 28}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={16}
              fontWeight={800}
              fill={isHighlight ? '#FFFFFF' : accentInk}
              fontFamily={FONT_FAMILY}
            >
              {card.letter}
            </text>

            {/* Impostor Label on Reveal */}
            {isHighlight && (
              <g>
                <rect
                  x={x + cardW - 114}
                  y={y + 14}
                  width={100}
                  height={26}
                  rx={13}
                  fill={answerBorder}
                />
                <text
                  x={x + cardW - 64}
                  y={y + 27}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={12}
                  fontWeight={700}
                  fill="#FFFFFF"
                  fontFamily={FONT_FAMILY}
                >
                  ODD ONE OUT
                </text>
              </g>
            )}

            {/* Main Math/Text Value */}
            <SvgMathLabel
              text={card.text}
              x={x + cardW / 2}
              y={y + (card.subtext ? cardH * 0.54 : cardH * 0.6)}
              maxWidthPx={cardW - 36}
              baseFontSize={card.text.length > 18 ? 19 : 26}
              fontWeight={700}
              fill={isHighlight ? answerInk : ink}
            />

            {card.subtext && (
              <text
                x={x + cardW / 2}
                y={y + cardH - 22}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={12.5}
                fontWeight={500}
                fill={isHighlight ? answerInk : muted}
                fontFamily={FONT_FAMILY}
              >
                {card.subtext}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function wrapSvgLines(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, 2);
}

/**
 * Crisp standalone 3-Clue Progressive "Who Am I?" Ladder SVG for 3× DPI PPTX export.
 */
export function ProgressiveRiddleSVG({
  riddle,
  mode = 'question',
  theme,
}: {
  riddle: ProgressiveRiddleSpec;
  mode?: 'question' | 'answer';
  theme?: SlideThemeSpec;
}) {
  const viewW = 680;
  const rowH = 74;
  const gap = 12;
  const pad = 12;
  const answerH = mode === 'answer' ? 70 : 0;
  const viewH = pad * 2 + 3 * rowH + 2 * gap + (answerH ? answerH + gap : 0);

  const cardBg = theme?.surface ?? '#F8F9FA';
  const border = theme?.border ?? '#DCE2E8';
  const ink = theme?.ink ?? '#0F2437';
  const answerBg = theme?.answerBg ?? '#E8F5EF';
  const answerBorder = theme?.answerBorder ?? '#136F4A';
  const answerInk = theme?.answerInk ?? '#0D5236';

  const badgeColors = [
    theme?.accent ?? '#0D7C8C',
    theme?.accentSecondary ?? '#D97706',
    theme?.inkMuted ?? '#475A72',
  ] as const;
  const badgeInks = [
    theme?.accentInk ?? '#FFFFFF',
    theme?.isDark ? '#0B1612' : '#FFFFFF',
    theme?.isDark ? '#0B1612' : '#FFFFFF',
  ] as const;

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      role="img"
      aria-label={riddle.title}
    >
      {riddle.clues.map((clue, idx) => {
        const y = pad + idx * (rowH + gap);
        const pts = riddle.pointScale[idx];
        const lines = wrapSvgLines(clue, 56);
        return (
          <g key={`clue-${idx}`}>
            <rect
              x={pad}
              y={y}
              width={viewW - pad * 2}
              height={rowH}
              rx={12}
              fill={cardBg}
              stroke={border}
              strokeWidth={1.5}
            />
            <rect
              x={pad + 14}
              y={y + 15}
              width={92}
              height={44}
              rx={9}
              fill={badgeColors[idx]}
            />
            <text
              x={pad + 60}
              y={y + 30}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={12}
              fontWeight={700}
              fill={badgeInks[idx]}
              fontFamily={FONT_FAMILY}
            >
              CLUE {idx + 1}
            </text>
            <text
              x={pad + 60}
              y={y + 47}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={13}
              fontWeight={800}
              fill={badgeInks[idx]}
              fontFamily={FONT_FAMILY}
            >
              {pts} {pts === 1 ? 'pt' : 'pts'}
            </text>

            {lines.length === 1 ? (
              <text
                x={pad + 124}
                y={y + rowH / 2}
                textAnchor="start"
                dominantBaseline="central"
                fontSize={16.5}
                fontWeight={600}
                fill={ink}
                fontFamily={FONT_FAMILY}
              >
                {lines[0]}
              </text>
            ) : (
              <text
                x={pad + 124}
                y={y + rowH / 2}
                textAnchor="start"
                dominantBaseline="central"
                fontSize={15.5}
                fontWeight={600}
                fill={ink}
                fontFamily={FONT_FAMILY}
              >
                <tspan x={pad + 124} y={y + rowH / 2 - 11}>
                  {lines[0]}
                </tspan>
                <tspan x={pad + 124} y={y + rowH / 2 + 12}>
                  {lines[1]}
                </tspan>
              </text>
            )}
          </g>
        );
      })}

      {mode === 'answer' && (
        <g>
          <rect
            x={pad}
            y={pad + 3 * (rowH + gap)}
            width={viewW - pad * 2}
            height={answerH}
            rx={12}
            fill={answerBg}
            stroke={answerBorder}
            strokeWidth={2.2}
          />
          <text
            x={pad + 22}
            y={pad + 3 * (rowH + gap) + 25}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={19}
            fontWeight={800}
            fill={answerInk}
            fontFamily={FONT_FAMILY}
          >
            Answer: {riddle.answer}
          </text>
          <text
            x={pad + 22}
            y={pad + 3 * (rowH + gap) + 50}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={13.5}
            fontWeight={500}
            fill={answerInk}
            fontFamily={FONT_FAMILY}
          >
            {riddle.explanation}
          </text>
        </g>
      )}
    </svg>
  );
}

function ScaleItemIcon({
  icon,
  x,
  y,
  ink,
}: {
  icon: BalanceItemIcon;
  x: number;
  y: number;
  ink: string;
}) {
  switch (icon) {
    case 'bag':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <path
            d="M 5 8 Q 13 4 21 8 L 24 24 Q 24 28 19 28 L 7 28 Q 2 28 2 24 Z"
            fill="#FEF3C7"
            stroke={ink}
            strokeWidth={1.8}
            strokeLinejoin="round"
          />
          <path
            d="M 8 7 L 6 2 L 20 2 L 18 7"
            fill="#FEF3C7"
            stroke={ink}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <text
            x={13}
            y={20}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={12}
            fontWeight={800}
            fill={ink}
          >
            ?
          </text>
        </g>
      );
    case 'coconut':
      return <MaldivianSymbolGlyph icon="coconut" x={x} y={y} size={28} />;
    case 'shell':
      return <MaldivianSymbolGlyph icon="shell" x={x} y={y} size={28} />;
    case 'box':
      return (
        <g transform={`translate(${x}, ${y})`}>
          <rect x={2} y={6} width={22} height={21} rx={3} fill="#E0F2FE" stroke={ink} strokeWidth={1.8} />
          <line x1={2} y1={13} x2={24} y2={13} stroke={ink} strokeWidth={1.3} />
          <text
            x={13}
            y={21}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={11}
            fontWeight={800}
            fill={ink}
          >
            ?
          </text>
        </g>
      );
  }
}

function renderPanGroup(
  balance: BalanceScalePuzzle,
  itemCount: number,
  weight: number,
  centerX: number,
  panY: number,
  ink: string,
  accentSoft: string,
) {
  const weightText = `${formatDecimal(weight, 1)} ${balance.unitLabel}`;
  const weightW = Math.max(54, weightText.length * 7.6 + 14);
  const weightH = 28;
  const iconSlotW = 30;

  if (itemCount === 0) {
    return (
      <g>
        <rect
          x={centerX - weightW / 2}
          y={panY - weightH - 3}
          width={weightW}
          height={weightH}
          rx={5}
          fill={accentSoft}
          stroke={ink}
          strokeWidth={1.8}
        />
        <text
          x={centerX}
          y={panY - weightH / 2 - 3}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={12.5}
          fontWeight={700}
          fill={ink}
          fontFamily={FONT_FAMILY}
        >
          {weightText}
        </text>
      </g>
    );
  }

  const bottomCount = itemCount <= 3 ? itemCount : Math.ceil(itemCount / 2);
  const topCount = itemCount <= 3 ? 0 : itemCount - bottomCount;
  const itemsW = bottomCount * iconSlotW;
  const totalW = itemsW + 8 + weightW;
  const startX = centerX - totalW / 2;

  return (
    <g>
      {Array.from({ length: bottomCount }).map((_, idx) => (
        <ScaleItemIcon
          key={`b-${idx}`}
          icon={balance.itemIcon}
          x={startX + idx * iconSlotW}
          y={panY - 31}
          ink={ink}
        />
      ))}
      {Array.from({ length: topCount }).map((_, idx) => (
        <ScaleItemIcon
          key={`t-${idx}`}
          icon={balance.itemIcon}
          x={startX + ((bottomCount - topCount) * iconSlotW) / 2 + idx * iconSlotW}
          y={panY - 60}
          ink={ink}
        />
      ))}
      <rect
        x={startX + itemsW + 6}
        y={panY - weightH - 3}
        width={weightW}
        height={weightH}
        rx={5}
        fill={accentSoft}
        stroke={ink}
        strokeWidth={1.8}
      />
      <text
        x={startX + itemsW + 6 + weightW / 2}
        y={panY - weightH / 2 - 3}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={12}
        fontWeight={700}
        fill={ink}
        fontFamily={FONT_FAMILY}
      >
        {weightText}
      </text>
    </g>
  );
}

/**
 * Large projector-scale Two-Pan Balance Scale SVG for Daily Brainteaser Board.
 */
export function ProjectorBalanceScaleSVG({
  balance,
  theme,
}: {
  balance: BalanceScalePuzzle;
  theme?: SlideThemeSpec;
}) {
  const viewW = 540;
  const viewH = 205;
  const beamY = 128;
  const panY = 114;
  const leftCx = 135;
  const rightCx = 405;
  const panW = 198;

  const ink = theme?.ink ?? '#0F2437';
  const accent = theme?.accent ?? '#0E6BA8';
  const accentSoft = theme?.accentSoft ?? '#EBF4FA';

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      role="img"
      aria-label={`Balance scale: ${balance.equationSummary}`}
    >
      {/* Left & Right Pan Contents */}
      {renderPanGroup(
        balance,
        balance.leftItemCount,
        balance.leftWeight,
        leftCx,
        panY,
        ink,
        accentSoft,
      )}
      {renderPanGroup(
        balance,
        balance.rightItemCount,
        balance.rightWeight,
        rightCx,
        panY,
        ink,
        accentSoft,
      )}

      {/* Left & Right Pans */}
      <path
        d={`M ${leftCx - panW / 2} ${panY} L ${leftCx + panW / 2} ${panY} L ${leftCx + panW / 2 - 12} ${panY + 11} L ${leftCx - panW / 2 + 12} ${panY + 11} Z`}
        fill={accentSoft}
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <path
        d={`M ${rightCx - panW / 2} ${panY} L ${rightCx + panW / 2} ${panY} L ${rightCx + panW / 2 - 12} ${panY + 11} L ${rightCx - panW / 2 + 12} ${panY + 11} Z`}
        fill={accentSoft}
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />

      {/* Horizontal Balance Beam */}
      <line
        x1={leftCx}
        y1={beamY}
        x2={rightCx}
        y2={beamY}
        stroke={ink}
        strokeWidth={4}
        strokeLinecap="round"
      />
      <line x1={leftCx} y1={panY + 11} x2={leftCx} y2={beamY} stroke={ink} strokeWidth={2.5} />
      <line x1={rightCx} y1={panY + 11} x2={rightCx} y2={beamY} stroke={ink} strokeWidth={2.5} />

      {/* Center Fulcrum Triangle & Base */}
      <polygon
        points="270,128 242,184 298,184"
        fill={accent}
        stroke={ink}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      <circle cx={270} cy={128} r={6} fill="#FFFFFF" stroke={ink} strokeWidth={2.2} />
      <rect x={208} y={184} width={124} height={10} rx={5} fill={ink} />

      {/* Equals Indicator inside Fulcrum */}
      <text
        x={270}
        y={166}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={18}
        fontWeight={800}
        fill="#FFFFFF"
        fontFamily={FONT_FAMILY}
      >
        =
      </text>
    </svg>
  );
}
