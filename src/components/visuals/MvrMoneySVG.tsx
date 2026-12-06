import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type MvrMoneyVisual = Extract<QuestionVisual, { type: 'mvr-money' }>;

export interface MvrMoneySVGProps {
  visual: MvrMoneyVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

export function MvrMoneySVG({ visual }: MvrMoneySVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9]/g, '');
  const waveId = `mvr-wave-${safeId}`;

  const items = visual.items.filter((item) => item.count > 0);
  if (items.length === 0) return null;

  const noteW = 68;
  const noteH = 34;
  const coinR = 16;
  const gapX = 12;
  const gapY = 12;
  const maxRowW = 304;
  const padX = 8;
  const padY = 10;

  interface PlacedItem {
    item: MvrMoneyVisual['items'][number];
    x: number;
    y: number;
    w: number;
    h: number;
    stackCopies: number;
  }

  const placed: PlacedItem[] = [];
  let cursorX = padX;
  let cursorY = padY;
  let rowH = 0;

  for (const item of items) {
    const stackCopies = Math.min(3, item.count);
    const stackOffset = (stackCopies - 1) * 3.5;
    const baseW = item.kind === 'note' ? noteW : coinR * 2;
    const baseH = item.kind === 'note' ? noteH : coinR * 2;
    const w = baseW + stackOffset + (item.count > 1 ? 14 : 0);
    const h = baseH + stackOffset;

    if (cursorX > padX && cursorX + w > maxRowW) {
      cursorX = padX;
      cursorY += rowH + gapY;
      rowH = 0;
    }

    placed.push({ item, x: cursorX, y: cursorY, w, h, stackCopies });
    cursorX += w + gapX;
    rowH = Math.max(rowH, h);
  }

  const usedW = Math.min(
    320,
    Math.max(
      140,
      placed.reduce((max, p) => Math.max(max, p.x + p.w + padX), 140),
    ),
  );
  const viewH = Math.ceil(cursorY + rowH + padY);

  return (
    <svg
      viewBox={`0 0 ${usedW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[320px]"
      role="img"
      aria-label={visual.alt}
      data-visual-type="mvr-money"
    >
      <defs>
        <pattern
          id={waveId}
          width="10"
          height="6"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0 3 Q 2.5 1 5 3 T 10 3"
            fill="none"
            stroke="#CCCCCC"
            strokeWidth="0.9"
          />
        </pattern>
      </defs>

      {placed.map(({ item, x, y, stackCopies }, idx) => {
        if (item.kind === 'note') {
          const cleanVal = item.label.replace(/^MVR\s*/i, '').trim();
          return (
            <g key={`note-${idx}`}>
              {Array.from({ length: stackCopies }, (_, sIdx) => {
                const offset = (stackCopies - 1 - sIdx) * 3.5;
                const nx = x + offset;
                const ny = y + offset;
                const isFront = sIdx === stackCopies - 1;

                return (
                  <g key={`n-${idx}-${sIdx}`}>
                    <rect
                      x={nx}
                      y={ny}
                      width={noteW}
                      height={noteH}
                      rx={4}
                      fill={isFront ? '#FFFFFF' : '#F2F2F2'}
                      stroke="#111111"
                      strokeWidth={isFront ? 1.5 : 1.1}
                    />
                    {isFront && (
                      <>
                        {/* Decorative inner border */}
                        <rect
                          x={nx + 3.5}
                          y={ny + 3.5}
                          width={noteW - 7}
                          height={noteH - 7}
                          rx={2}
                          fill={`url(#${waveId})`}
                          stroke="#555555"
                          strokeWidth={0.75}
                        />
                        {/* Subtle stylized dhoni hull */}
                        <path
                          d={`M ${nx + 9} ${ny + 24} Q ${nx + 16} ${ny + 28} ${nx + 24} ${ny + 24} L ${nx + 22} ${ny + 21} L ${nx + 11} ${ny + 21} Z`}
                          fill="#444444"
                        />
                        <text
                          x={nx + 10}
                          y={ny + 13}
                          fontFamily={FONT_FAMILY}
                          fontSize={7.5}
                          fontWeight={700}
                          fill="#444444"
                        >
                          MVR
                        </text>
                        <text
                          x={nx + noteW - 9}
                          y={ny + 23}
                          textAnchor="end"
                          fontFamily={FONT_FAMILY}
                          fontSize={14}
                          fontWeight={800}
                          fill="#111111"
                        >
                          {cleanVal}
                        </text>
                      </>
                    )}
                  </g>
                );
              })}

              {item.count > 1 && (
                <g>
                  <rect
                    x={x + noteW + (stackCopies - 1) * 3.5 - 3}
                    y={y - 3}
                    width={20}
                    height={14}
                    rx={7}
                    fill="#111111"
                  />
                  <text
                    x={x + noteW + (stackCopies - 1) * 3.5 + 7}
                    y={y + 7}
                    textAnchor="middle"
                    fontFamily={FONT_FAMILY}
                    fontSize={8.5}
                    fontWeight={700}
                    fill="#FFFFFF"
                  >
                    ×{item.count}
                  </text>
                </g>
              )}
            </g>
          );
        }

        // Coin rendering
        const isLaari = /L$/i.test(item.label.trim());
        const shortCoin = item.label.replace(/^MVR\s*/i, '').trim();

        return (
          <g key={`coin-${idx}`}>
            {Array.from({ length: stackCopies }, (_, sIdx) => {
              const offset = (stackCopies - 1 - sIdx) * 3.5;
              const cx = x + coinR + offset;
              const cy = y + coinR + offset;
              const isFront = sIdx === stackCopies - 1;

              return (
                <g key={`c-${idx}-${sIdx}`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={coinR}
                    fill={isFront ? '#EFEFEF' : '#E2E2E2'}
                    stroke="#111111"
                    strokeWidth={isFront ? 1.5 : 1.1}
                  />
                  {isFront && (
                    <>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={coinR - 3}
                        fill="#FFFFFF"
                        stroke="#444444"
                        strokeWidth={0.85}
                        strokeDasharray={isLaari ? '2 1.5' : undefined}
                      />
                      {!isLaari && (
                        <text
                          x={cx}
                          y={cy - 3.5}
                          textAnchor="middle"
                          fontFamily={FONT_FAMILY}
                          fontSize={6.5}
                          fontWeight={700}
                          fill="#444444"
                        >
                          MVR
                        </text>
                      )}
                      <text
                        x={cx}
                        y={isLaari ? cy + 3.5 : cy + 7.5}
                        textAnchor="middle"
                        fontFamily={FONT_FAMILY}
                        fontSize={isLaari ? 9.5 : 11}
                        fontWeight={800}
                        fill="#111111"
                      >
                        {shortCoin}
                      </text>
                    </>
                  )}
                </g>
              );
            })}

            {item.count > 1 && (
              <g>
                <rect
                  x={x + coinR * 2 + (stackCopies - 1) * 3.5 - 4}
                  y={y - 3}
                  width={20}
                  height={14}
                  rx={7}
                  fill="#111111"
                />
                <text
                  x={x + coinR * 2 + (stackCopies - 1) * 3.5 + 6}
                  y={y + 7}
                  textAnchor="middle"
                  fontFamily={FONT_FAMILY}
                  fontSize={8.5}
                  fontWeight={700}
                  fill="#FFFFFF"
                >
                  ×{item.count}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
