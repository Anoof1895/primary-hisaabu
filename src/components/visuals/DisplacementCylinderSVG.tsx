import { useId } from 'react';
import type { QuestionVisual } from '../../engine/types';

export type DisplacementCylinderVisual = Extract<
  QuestionVisual,
  { type: 'displacement-cylinder' }
>;

export interface DisplacementCylinderSVGProps {
  visual: DisplacementCylinderVisual;
  mode?: 'question' | 'answer' | 'interactive';
}

const FONT_FAMILY = 'IBM Plex Sans, sans-serif';

function renderSubmergedObject(
  kind: 'stone' | 'coral' | 'shell',
  cx: number,
  bottomY: number,
) {
  if (kind === 'coral') {
    return (
      <path
        d={`M ${cx - 10} ${bottomY - 2} L ${cx - 12} ${bottomY - 14} L ${cx - 6} ${bottomY - 10} L ${cx - 3} ${bottomY - 22} L ${cx + 2} ${bottomY - 12} L ${cx + 9} ${bottomY - 18} L ${cx + 12} ${bottomY - 8} L ${cx + 8} ${bottomY - 2} Z`}
        fill="#737373"
        stroke="#111111"
        strokeWidth={1.1}
        strokeLinejoin="round"
        data-testid="submerged-object"
        data-object-kind="coral"
      />
    );
  }
  if (kind === 'shell') {
    return (
      <g data-testid="submerged-object" data-object-kind="shell">
        <path
          d={`M ${cx - 13} ${bottomY - 7} Q ${cx} ${bottomY - 23} ${cx + 13} ${bottomY - 7} Q ${cx + 6} ${bottomY - 2} ${cx} ${bottomY - 2} Q ${cx - 6} ${bottomY - 2} ${cx - 13} ${bottomY - 7} Z`}
          fill="#9CA3AF"
          stroke="#111111"
          strokeWidth={1.15}
        />
        <line x1={cx} y1={bottomY - 16} x2={cx} y2={bottomY - 3} stroke="#111111" strokeWidth={0.8} />
        <line x1={cx - 6} y1={bottomY - 13} x2={cx - 3} y2={bottomY - 3} stroke="#111111" strokeWidth={0.8} />
        <line x1={cx + 6} y1={bottomY - 13} x2={cx + 3} y2={bottomY - 3} stroke="#111111" strokeWidth={0.8} />
      </g>
    );
  }
  return (
    <polygon
      points={`${cx - 13},${bottomY - 3} ${cx - 10},${bottomY - 14} ${cx - 1},${bottomY - 18} ${cx + 10},${bottomY - 13} ${cx + 13},${bottomY - 4} ${cx + 4},${bottomY - 2}`}
      fill="#737373"
      stroke="#111111"
      strokeWidth={1.15}
      strokeLinejoin="round"
      data-testid="submerged-object"
      data-object-kind="stone"
    />
  );
}

export function DisplacementCylinderSVG({
  visual,
  mode = 'question',
}: DisplacementCylinderSVGProps) {
  const rawId = useId();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const waterPatternId = `disp-water-${safeId}`;

  const maxMl = Math.max(10, visual.maxMl);
  const stepMl = Math.max(1, visual.stepMl);
  const beforeMl = Math.max(0, Math.min(maxMl, visual.beforeMl));
  const afterMl = Math.max(beforeMl, Math.min(maxMl, visual.afterMl));
  const deltaMl = Math.round((afterMl - beforeMl) * 100) / 100;

  const objectKind = visual.objectKind ?? 'stone';
  const beforeLabel = visual.beforeLabel ?? 'Before';
  const afterLabel = visual.afterLabel ?? 'After';
  const showReadings = mode === 'answer' || !visual.hideReadingsInQuestion;

  const cylW = 54;
  const cylH = 112;
  const topY = 26;
  const botY = topY + cylH;

  const leftCylX = 36;
  const rightCylX = 166;

  const viewW = mode === 'answer' ? 302 : 264;
  const viewH = 166;

  const levelToY = (ml: number) => botY - (ml / maxMl) * (cylH - 8);

  const majorTicks: number[] = [];
  for (let v = stepMl; v <= maxMl + 1e-6; v += stepMl) {
    majorTicks.push(Math.round(v * 100) / 100);
  }
  const minorTicks: number[] = [];
  for (let v = stepMl / 2; v < maxMl - 1e-6; v += stepMl) {
    minorTicks.push(Math.round(v * 100) / 100);
  }

  const renderCylinder = (
    x: number,
    ml: number,
    caption: string,
    hasObject: boolean,
    testId: string,
  ) => {
    const waterY = levelToY(ml);
    const waterH = Math.max(0, botY - waterY);
    const cx = x + cylW / 2;

    return (
      <g data-testid={testId}>
        {/* Unit label above cylinder */}
        <text
          x={x + 6}
          y={topY - 8}
          textAnchor="start"
          fontSize={8}
          fontWeight={700}
          fill="#525252"
          fontFamily={FONT_FAMILY}
        >
          ml
        </text>

        {/* Water column */}
        {waterH > 0 && (
          <rect
            x={x + 1.5}
            y={waterY}
            width={cylW - 3}
            height={waterH - 1}
            fill={`url(#${waterPatternId})`}
          />
        )}

        {/* Submerged object in After cylinder */}
        {hasObject && renderSubmergedObject(objectKind, cx, botY)}

        {/* Curved meniscus line */}
        <path
          d={`M ${x + 1.5} ${waterY - 1} Q ${cx} ${waterY + 2.5} ${x + cylW - 1.5} ${waterY - 1}`}
          fill="none"
          stroke="#111111"
          strokeWidth={1.5}
          data-testid={`${testId}-meniscus`}
        />

        {/* Cylinder walls + lip + base */}
        <path
          d={`M ${x - 3} ${topY} L ${x} ${topY + 4} L ${x} ${botY} L ${x + cylW} ${botY} L ${x + cylW} ${topY + 4} L ${x + cylW + 3} ${topY}`}
          fill="none"
          stroke="#111111"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <line
          x1={x - 7}
          y1={botY + 3}
          x2={x + cylW + 7}
          y2={botY + 3}
          stroke="#111111"
          strokeWidth={2.2}
          strokeLinecap="round"
        />

        {/* Minor half-step ticks */}
        {minorTicks.map((v) => {
          const y = levelToY(v);
          return (
            <line
              key={`min-${v}`}
              x1={x}
              y1={y}
              x2={x + 6}
              y2={y}
              stroke="#525252"
              strokeWidth={0.85}
            />
          );
        })}

        {/* Major labeled ticks */}
        {majorTicks.map((v) => {
          const y = levelToY(v);
          return (
            <g key={`maj-${v}`}>
              <line
                x1={x}
                y1={y}
                x2={x + 10}
                y2={y}
                stroke="#111111"
                strokeWidth={1.15}
              />
              <text
                x={x - 4}
                y={y}
                textAnchor="end"
                dominantBaseline="central"
                fontSize={7.8}
                fontWeight={600}
                fill="#111111"
                fontFamily={FONT_FAMILY}
              >
                {v}
              </text>
            </g>
          );
        })}

        {/* Caption & optional numeric reading */}
        <text
          x={cx}
          y={botY + 17}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={9.5}
          fontWeight={700}
          fill="#111111"
          fontFamily={FONT_FAMILY}
        >
          {caption}
          {showReadings ? ` (${ml} ml)` : ''}
        </text>
      </g>
    );
  };

  const beforeY = levelToY(beforeMl);
  const afterY = levelToY(afterMl);

  return (
    <svg
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      width="100%"
      className="block"
      style={{ maxWidth: `${Math.min(viewW, 330)}px` }}
      role="img"
      aria-label={visual.alt}
      data-visual-type="displacement-cylinder"
      data-mode={mode}
    >
      <defs>
        <pattern
          id={waterPatternId}
          width={12}
          height={6}
          patternUnits="userSpaceOnUse"
        >
          <rect width={12} height={6} fill="#E5E7EB" />
          <path
            d="M 0 3 Q 3 1.5 6 3 T 12 3"
            fill="none"
            stroke="#9CA3AF"
            strokeWidth={0.8}
          />
        </pattern>
      </defs>

      {/* Before cylinder */}
      {renderCylinder(leftCylX, beforeMl, beforeLabel, false, 'cylinder-before')}

      {/* Transition arrow */}
      <g data-testid="displacement-arrow">
        <line
          x1={leftCylX + cylW + 14}
          y1={topY + cylH / 2}
          x2={rightCylX - 24}
          y2={topY + cylH / 2}
          stroke="#111111"
          strokeWidth={1.6}
        />
        <polygon
          points={`${rightCylX - 18},${topY + cylH / 2} ${rightCylX - 26},${topY + cylH / 2 - 4} ${rightCylX - 26},${topY + cylH / 2 + 4}`}
          fill="#111111"
        />
      </g>

      {/* After cylinder */}
      {renderCylinder(rightCylX, afterMl, afterLabel, true, 'cylinder-after')}

      {/* Answer-mode displacement bracket (ΔV = after - before) */}
      {mode === 'answer' && deltaMl > 0 && (
        <g data-testid="displacement-delta-answer">
          <line
            x1={rightCylX + cylW + 2}
            y1={beforeY}
            x2={rightCylX + cylW + 14}
            y2={beforeY}
            stroke="#525252"
            strokeWidth={0.9}
            strokeDasharray="2 2"
          />
          <line
            x1={rightCylX + cylW + 2}
            y1={afterY}
            x2={rightCylX + cylW + 14}
            y2={afterY}
            stroke="#525252"
            strokeWidth={0.9}
            strokeDasharray="2 2"
          />
          <path
            d={`M ${rightCylX + cylW + 14} ${afterY} L ${rightCylX + cylW + 19} ${afterY} L ${rightCylX + cylW + 19} ${beforeY} L ${rightCylX + cylW + 14} ${beforeY}`}
            fill="none"
            stroke="#111111"
            strokeWidth={1.2}
          />
          <text
            x={rightCylX + cylW + 23}
            y={(afterY + beforeY) / 2 - 5}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={8.5}
            fontWeight={700}
            fill="#111111"
            fontFamily={FONT_FAMILY}
          >
            {`${deltaMl} ml`}
          </text>
          <text
            x={rightCylX + cylW + 23}
            y={(afterY + beforeY) / 2 + 6}
            textAnchor="start"
            dominantBaseline="central"
            fontSize={8}
            fontWeight={600}
            fill="#525252"
            fontFamily={FONT_FAMILY}
          >
            {`= ${deltaMl} cm³`}
          </text>
        </g>
      )}
    </svg>
  );
}
