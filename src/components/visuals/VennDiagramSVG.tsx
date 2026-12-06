import type { QuestionVisual } from '../../engine/types';

export type VennDiagramVisual = Extract<
  QuestionVisual,
  { type: 'venn-diagram' }
>;

export interface VennDiagramSVGProps {
  visual: VennDiagramVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

interface Point {
  x: number;
  y: number;
}

const VIEW_WIDTH = 280;
const VIEW_HEIGHT = 172;
const LEFT_CX = 104;
const RIGHT_CX = 176;
const CIRCLE_CY = 100;
const CIRCLE_R = 58;
const CENTER_X = VIEW_WIDTH / 2;

/**
 * Deterministic, collision-free coordinates for entries inside the
 * left-only crescent (x in [46, 118], y in [42, 158]).
 */
function layoutLeftOnly(count: number): { points: Point[]; fontSize: number } {
  switch (count) {
    case 0:
      return { points: [], fontSize: 13 };
    case 1:
      return { points: [{ x: 80, y: 100 }], fontSize: 13.5 };
    case 2:
      return {
        points: [
          { x: 80, y: 86 },
          { x: 80, y: 114 },
        ],
        fontSize: 13,
      };
    case 3:
      return {
        points: [
          { x: 82, y: 78 },
          { x: 70, y: 108 },
          { x: 92, y: 108 },
        ],
        fontSize: 12.5,
      };
    case 4:
      return {
        points: [
          { x: 73, y: 84 },
          { x: 94, y: 84 },
          { x: 73, y: 116 },
          { x: 94, y: 116 },
        ],
        fontSize: 12.5,
      };
    case 5:
      return {
        points: [
          { x: 82, y: 72 },
          { x: 69, y: 97 },
          { x: 93, y: 97 },
          { x: 73, y: 122 },
          { x: 94, y: 122 },
        ],
        fontSize: 12,
      };
    case 6:
      return {
        points: [
          { x: 73, y: 75 },
          { x: 94, y: 75 },
          { x: 66, y: 100 },
          { x: 91, y: 100 },
          { x: 73, y: 125 },
          { x: 94, y: 125 },
        ],
        fontSize: 11.5,
      };
    default: {
      const cols = 2;
      const rows = Math.ceil(count / cols);
      const startY = 100 - ((rows - 1) * 16) / 2;
      const points: Point[] = [];
      for (let i = 0; i < count; i++) {
        const row = Math.floor(i / cols);
        const col = i % cols;
        points.push({ x: col === 0 ? 73 : 93, y: startY + row * 16 });
      }
      return { points, fontSize: 10.5 };
    }
  }
}

/**
 * Mirror left-only layout horizontally across CENTER_X for the right-only crescent.
 */
function layoutRightOnly(count: number): { points: Point[]; fontSize: number } {
  const left = layoutLeftOnly(count);
  return {
    points: left.points.map((pt) => ({ x: VIEW_WIDTH - pt.x, y: pt.y })),
    fontSize: left.fontSize,
  };
}

/**
 * Deterministic, collision-free coordinates for entries inside the
 * intersection lens (x in [118, 162], y in [54, 146]).
 */
function layoutIntersection(count: number): {
  points: Point[];
  fontSize: number;
} {
  switch (count) {
    case 0:
      return { points: [], fontSize: 13 };
    case 1:
      return { points: [{ x: CENTER_X, y: 100 }], fontSize: 13.5 };
    case 2:
      return {
        points: [
          { x: CENTER_X, y: 87 },
          { x: CENTER_X, y: 113 },
        ],
        fontSize: 13,
      };
    case 3:
      return {
        points: [
          { x: CENTER_X, y: 79 },
          { x: CENTER_X, y: 100 },
          { x: CENTER_X, y: 121 },
        ],
        fontSize: 12.5,
      };
    case 4:
      return {
        points: [
          { x: CENTER_X, y: 73 },
          { x: CENTER_X, y: 91 },
          { x: CENTER_X, y: 109 },
          { x: CENTER_X, y: 127 },
        ],
        fontSize: 12,
      };
    case 5:
      return {
        points: [
          { x: CENTER_X, y: 70 },
          { x: CENTER_X - 9, y: 90 },
          { x: CENTER_X + 9, y: 90 },
          { x: CENTER_X - 9, y: 111 },
          { x: CENTER_X + 9, y: 111 },
        ],
        fontSize: 11.5,
      };
    case 6:
      return {
        points: [
          { x: CENTER_X, y: 68 },
          { x: CENTER_X - 9, y: 88 },
          { x: CENTER_X + 9, y: 88 },
          { x: CENTER_X - 9, y: 109 },
          { x: CENTER_X + 9, y: 109 },
          { x: CENTER_X, y: 129 },
        ],
        fontSize: 11,
      };
    default: {
      const step = Math.max(12, Math.floor(64 / Math.max(1, count - 1)));
      const startY = 100 - ((count - 1) * step) / 2;
      const points: Point[] = [];
      for (let i = 0; i < count; i++) {
        points.push({ x: CENTER_X, y: startY + i * step });
      }
      return { points, fontSize: 10 };
    }
  }
}

export function VennDiagramSVG({
  visual,
  mode = 'question',
}: VennDiagramSVGProps) {
  const showEntries = mode === 'answer' || !visual.hideEntries;

  const leftLayout = layoutLeftOnly(visual.leftOnly.length);
  const intersectionLayout = layoutIntersection(visual.intersection.length);
  const rightLayout = layoutRightOnly(visual.rightOnly.length);

  const maxLabelLength = Math.max(
    visual.leftLabel.length,
    visual.rightLabel.length,
  );
  const labelFontSize = maxLabelLength > 14 ? 10.5 : 12.5;

  return (
    <svg
      viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block max-w-[270px]"
      role="img"
      aria-label={visual.alt}
    >
      {/* Neat outer rectangular frame matching NIE Grade 5 p. 46 */}
      <rect
        x={2}
        y={2}
        width={VIEW_WIDTH - 4}
        height={VIEW_HEIGHT - 4}
        rx={2}
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth={1.25}
      />

      {/* Bold labels centered above each circle */}
      <text
        x={LEFT_CX - 14}
        y={24}
        textAnchor="middle"
        fontSize={labelFontSize}
        fontWeight={700}
        fill="#111111"
        fontFamily="IBM Plex Sans, sans-serif"
      >
        {visual.leftLabel}
      </text>
      <text
        x={RIGHT_CX + 14}
        y={24}
        textAnchor="middle"
        fontSize={labelFontSize}
        fontWeight={700}
        fill="#111111"
        fontFamily="IBM Plex Sans, sans-serif"
      >
        {visual.rightLabel}
      </text>

      {/* Two overlapping circles */}
      <circle
        cx={LEFT_CX}
        cy={CIRCLE_CY}
        r={CIRCLE_R}
        fill="none"
        stroke="#111111"
        strokeWidth={1.35}
      />
      <circle
        cx={RIGHT_CX}
        cy={CIRCLE_CY}
        r={CIRCLE_R}
        fill="none"
        stroke="#111111"
        strokeWidth={1.35}
      />

      {/* Entries (hidden in question mode when hideEntries is true; always shown in answer mode) */}
      {showEntries && (
        <>
          <g data-region="left-only">
            {visual.leftOnly.map((entry, idx) => {
              const pt = leftLayout.points[idx];
              return (
                <text
                  key={`left-${idx}`}
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={leftLayout.fontSize}
                  fontWeight={600}
                  fill="#111111"
                  fontFamily="IBM Plex Sans, sans-serif"
                >
                  {entry}
                </text>
              );
            })}
          </g>

          <g data-region="intersection">
            {visual.intersection.map((entry, idx) => {
              const pt = intersectionLayout.points[idx];
              return (
                <text
                  key={`inter-${idx}`}
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={intersectionLayout.fontSize}
                  fontWeight={700}
                  fill="#111111"
                  fontFamily="IBM Plex Sans, sans-serif"
                >
                  {entry}
                </text>
              );
            })}
          </g>

          <g data-region="right-only">
            {visual.rightOnly.map((entry, idx) => {
              const pt = rightLayout.points[idx];
              return (
                <text
                  key={`right-${idx}`}
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={rightLayout.fontSize}
                  fontWeight={600}
                  fill="#111111"
                  fontFamily="IBM Plex Sans, sans-serif"
                >
                  {entry}
                </text>
              );
            })}
          </g>
        </>
      )}
    </svg>
  );
}
