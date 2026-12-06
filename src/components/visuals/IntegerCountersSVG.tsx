import type { QuestionVisual } from '../../engine/types';

export type IntegerCountersVisual = Extract<
  QuestionVisual,
  { type: 'integer-counters' }
>;

export interface IntegerCountersSVGProps {
  visual: IntegerCountersVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const COUNTER_R = 11;
const COL_STEP = 30;
const ROW_STEP = 28;
const BAND_GAP = 14;
const MAX_COLS = 10;
const GROUP_PAD_X = 12;
const GROUP_PAD_Y = 10;
const LABEL_H = 16;
const GROUP_GAP = 12;
const OUTER_PAD = 4;
const ANSWER_FOOTER_H = 18;
const MAX_HORIZONTAL_WIDTH = 330;

interface GroupLayout {
  index: number;
  positive: number;
  negative: number;
  label?: string;
  bands: number;
  cols: number;
  useTwoRows: boolean;
  width: number;
  height: number;
  naturalHeight: number;
  x: number;
  y: number;
}

function formatSignedNet(n: number): string {
  if (n > 0) return `+${n}`;
  return String(n);
}

export function IntegerCountersSVG({
  visual,
  mode = 'question',
}: IntegerCountersSVGProps) {
  const showPairs = Boolean(visual.showZeroPairs) || mode === 'answer';
  const rawGroups =
    visual.groups.length > 0
      ? visual.groups
      : [{ positive: 0, negative: 0 }];
  const hasMultipleGroups = rawGroups.length > 1;

  const measured: GroupLayout[] = rawGroups.map((group, index) => {
    const positive = Math.max(0, Math.floor(group.positive));
    const negative = Math.max(0, Math.floor(group.negative));
    const maxCount = Math.max(positive, negative);
    const bands = Math.max(1, Math.ceil(maxCount / MAX_COLS));
    const cols = maxCount === 0 ? 1 : Math.min(MAX_COLS, maxCount);
    const useTwoRows = positive > 0 && negative > 0;

    const bandHeight = useTwoRows
      ? ROW_STEP + COUNTER_R * 2
      : COUNTER_R * 2;
    const contentHeight = bands * bandHeight + (bands - 1) * BAND_GAP;
    const labelOffset = group.label ? LABEL_H : 0;

    const countersWidth =
      maxCount === 0 ? 44 : (cols - 1) * COL_STEP + COUNTER_R * 2 + 6;
    const labelMinWidth = group.label ? group.label.length * 6.4 + 8 : 0;
    const width = Math.max(countersWidth, labelMinWidth) + GROUP_PAD_X * 2;
    const height = GROUP_PAD_Y * 2 + labelOffset + contentHeight;

    return {
      index,
      positive,
      negative,
      label: group.label,
      bands,
      cols,
      useTwoRows,
      width,
      height,
      naturalHeight: height,
      x: 0,
      y: 0,
    };
  });

  const totalHorizontalWidth =
    OUTER_PAD * 2 +
    measured.reduce((sum, g) => sum + g.width, 0) +
    Math.max(0, measured.length - 1) * GROUP_GAP;

  const horizontalLayout =
    hasMultipleGroups && totalHorizontalWidth <= MAX_HORIZONTAL_WIDTH;

  let contentW = 0;
  let contentH = 0;

  if (horizontalLayout) {
    const maxGroupH = Math.max(...measured.map((g) => g.height));
    let cursorX = OUTER_PAD;
    for (const g of measured) {
      g.x = cursorX;
      g.y = OUTER_PAD;
      g.height = maxGroupH;
      cursorX += g.width + GROUP_GAP;
    }
    contentW = totalHorizontalWidth;
    contentH = OUTER_PAD * 2 + maxGroupH;
  } else {
    const maxGroupW = Math.max(...measured.map((g) => g.width));
    let cursorY = OUTER_PAD;
    for (const g of measured) {
      g.x = OUTER_PAD;
      g.y = cursorY;
      if (hasMultipleGroups) {
        g.width = maxGroupW;
      }
      cursorY += g.height + GROUP_GAP;
    }
    contentW = OUTER_PAD * 2 + maxGroupW;
    contentH =
      OUTER_PAD * 2 +
      measured.reduce((sum, g) => sum + g.height, 0) +
      Math.max(0, measured.length - 1) * GROUP_GAP;
  }

  const totalPos = measured.reduce((sum, g) => sum + g.positive, 0);
  const totalNeg = measured.reduce((sum, g) => sum + g.negative, 0);
  const totalZeroPairs = Math.min(totalPos, totalNeg);
  const totalNet = totalPos - totalNeg;

  const answerCaption =
    totalZeroPairs > 0
      ? `${totalZeroPairs} zero ${totalZeroPairs === 1 ? 'pair' : 'pairs'} · Net: ${formatSignedNet(totalNet)}`
      : `Net: ${formatSignedNet(totalNet)}`;

  const footerHeight = mode === 'answer' ? ANSWER_FOOTER_H : 0;
  const minCaptionW =
    mode === 'answer' ? Math.ceil(answerCaption.length * 5.8 + 16) : 0;
  const viewW = Math.max(120, Math.ceil(contentW), minCaptionW);
  const viewH = Math.ceil(contentH + footerHeight);

  if (viewW > contentW) {
    const offsetX = (viewW - contentW) / 2;
    for (const g of measured) {
      g.x += offsetX;
    }
  }

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, MAX_HORIZONTAL_WIDTH)}px` }}
      role="img"
      aria-label={visual.alt}
    >
      {measured.map((group) => {
        const labelOffset = group.label ? LABEL_H : 0;
        const bandHeight = group.useTwoRows
          ? ROW_STEP + COUNTER_R * 2
          : COUNTER_R * 2;
        const extraVerticalPad = Math.max(
          0,
          (group.height - group.naturalHeight) / 2,
        );
        const innerOriginX = group.x + GROUP_PAD_X + COUNTER_R + 3;
        const innerOriginY =
          group.y + GROUP_PAD_Y + labelOffset + extraVerticalPad;

        return (
          <g key={group.index} data-testid={`counter-group-${group.index}`}>
            {/* Group container box (always shown for multiple groups, subtle border for single) */}
            <rect
              x={group.x}
              y={group.y}
              width={group.width}
              height={group.height}
              rx={5}
              ry={5}
              fill="#FFFFFF"
              stroke={hasMultipleGroups ? '#555555' : '#999999'}
              strokeWidth={hasMultipleGroups ? 1 : 0.85}
            />

            {group.label && (
              <text
                x={group.x + group.width / 2}
                y={group.y + GROUP_PAD_Y + 9}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#111111"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                {group.label}
              </text>
            )}

            {group.positive === 0 && group.negative === 0 ? (
              <text
                x={group.x + group.width / 2}
                y={innerOriginY + COUNTER_R + 4}
                textAnchor="middle"
                fontSize={10.5}
                fontWeight={500}
                fill="#444444"
                fontFamily="IBM Plex Sans, sans-serif"
              >
                0
              </text>
            ) : (
              Array.from({ length: group.bands }, (_, bandIdx) => {
                const bandPos = Math.max(
                  0,
                  Math.min(MAX_COLS, group.positive - bandIdx * MAX_COLS),
                );
                const bandNeg = Math.max(
                  0,
                  Math.min(MAX_COLS, group.negative - bandIdx * MAX_COLS),
                );
                const bandZeroPairs = Math.min(bandPos, bandNeg);

                const bandTopY = innerOriginY + bandIdx * (bandHeight + BAND_GAP);
                const posY = bandTopY + COUNTER_R;
                const negY = group.useTwoRows
                  ? bandTopY + COUNTER_R + ROW_STEP
                  : bandTopY + COUNTER_R;

                return (
                  <g key={bandIdx}>
                    {/* Dashed zero-pair cancellation loops behind counters */}
                    {showPairs &&
                      Array.from({ length: bandZeroPairs }, (_, pairIdx) => {
                        const cx = innerOriginX + pairIdx * COL_STEP;
                        return (
                          <rect
                            key={`zp-${pairIdx}`}
                            data-testid="zero-pair-loop"
                            x={cx - COUNTER_R - 2.5}
                            y={posY - COUNTER_R - 2.5}
                            width={COUNTER_R * 2 + 5}
                            height={ROW_STEP + COUNTER_R * 2 + 5}
                            rx={COUNTER_R + 2.5}
                            ry={COUNTER_R + 2.5}
                            fill="none"
                            stroke="#444444"
                            strokeWidth={1.1}
                            strokeDasharray="3 2.5"
                          />
                        );
                      })}

                    {/* +1 counters (top row): white fill, crisp #111111 stroke and bold +1 */}
                    {Array.from({ length: bandPos }, (_, idx) => {
                      const cx = innerOriginX + idx * COL_STEP;
                      return (
                        <g key={`pos-${idx}`} data-counter="+1">
                          <circle
                            cx={cx}
                            cy={posY}
                            r={COUNTER_R}
                            fill="#FFFFFF"
                            stroke="#111111"
                            strokeWidth={1.5}
                          />
                          <text
                            x={cx}
                            y={posY + 3.8}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={700}
                            fill="#111111"
                            fontFamily="IBM Plex Sans, sans-serif"
                          >
                            +1
                          </text>
                        </g>
                      );
                    })}

                    {/* -1 counters (bottom row): solid #222222 fill, crisp white -1 */}
                    {Array.from({ length: bandNeg }, (_, idx) => {
                      const cx = innerOriginX + idx * COL_STEP;
                      return (
                        <g key={`neg-${idx}`} data-counter="-1">
                          <circle
                            cx={cx}
                            cy={negY}
                            r={COUNTER_R}
                            fill="#222222"
                            stroke="#111111"
                            strokeWidth={1.25}
                          />
                          <text
                            x={cx}
                            y={negY + 3.8}
                            textAnchor="middle"
                            fontSize={10.5}
                            fontWeight={700}
                            fill="#FFFFFF"
                            fontFamily="IBM Plex Sans, sans-serif"
                          >
                            -1
                          </text>
                        </g>
                      );
                    })}
                  </g>
                );
              })
            )}
          </g>
        );
      })}

      {mode === 'answer' && (
        <text
          x={viewW / 2}
          y={viewH - 4}
          textAnchor="middle"
          fontSize={9.5}
          fontWeight={600}
          fill="#111111"
          fontFamily="IBM Plex Sans, sans-serif"
          data-testid="answer-net-caption"
        >
          {answerCaption}
        </text>
      )}
    </svg>
  );
}
