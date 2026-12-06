import { ArrowLeft, Blocks } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SlideThemeSpec } from '../../engine/lessonDeck';
import type { Grade } from '../../engine/types';
import {
  getLabButtonStyle,
  getManipulativeById,
  getManipulativeThemeTokens,
  MANIPULATIVE_CATALOG,
  type ManipulativeId,
} from '../../engine/manipulativeRegistry';
import { AreaModelLab } from '../manipulatives/AreaModelLab';
import { CarrollDiagramLab } from '../manipulatives/CarrollDiagramLab';
import { CartesianLab } from '../manipulatives/CartesianLab';
import { CubeVolumeLab } from '../manipulatives/CubeVolumeLab';
import { FractionWallLab } from '../manipulatives/FractionWallLab';
import { IntegerCountersLab } from '../manipulatives/IntegerCountersLab';
import { PlaceValueLab } from '../manipulatives/PlaceValueLab';
import { ProtractorLab } from '../manipulatives/ProtractorLab';

export interface ManipulativeHostProps {
  manipulativeId: ManipulativeId;
  theme: SlideThemeSpec;
  outcomeCode?: string;
  onSelectManipulative: (id: ManipulativeId) => void;
  onBackToSlide: () => void;
  /** When true (Studio mode), fills available stage width/height with a single outer scroll container. */
  fill?: boolean;
}

interface BoxDimensions {
  width: number;
  height: number;
}

function formatGradeBadge(gradeTags: readonly Grade[]): string {
  const sorted = [...gradeTags].sort((a, b) => a - b);
  if (sorted.length === 0) return '';
  if (sorted.length === 1) return `Grade ${sorted[0]}`;
  const isContiguous = sorted.every(
    (g, idx) => idx === 0 || g === sorted[idx - 1] + 1,
  );
  if (isContiguous) {
    return `Grades ${sorted[0]}–${sorted[sorted.length - 1]}`;
  }
  return `Grades ${sorted.join(', ')}`;
}

export function ManipulativeHost({
  manipulativeId,
  theme,
  outcomeCode,
  onSelectManipulative,
  onBackToSlide,
  fill = false,
}: ManipulativeHostProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState<BoxDimensions | null>(null);

  const entry = getManipulativeById(manipulativeId);
  const tokens = getManipulativeThemeTokens(theme);

  useEffect(() => {
    if (fill) {
      setBoxSize(null);
      return;
    }
    const el = outerRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 640 && rect.height > 0) {
        const w = Math.min(rect.width, (rect.height * 16) / 9);
        const h = (w * 9) / 16;
        setBoxSize({ width: Math.floor(w), height: Math.floor(h) });
      } else {
        setBoxSize(null);
      }
    };

    recompute();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(recompute);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', recompute);
    return () => window.removeEventListener('resize', recompute);
  }, [fill]);

  const renderActiveLab = () => {
    const labProps = { theme, outcomeCode, onBackToSlide };
    switch (manipulativeId) {
      case 'area-model':
        return <AreaModelLab {...labProps} />;
      case 'place-value':
        return <PlaceValueLab {...labProps} />;
      case 'integer-counters':
        return <IntegerCountersLab {...labProps} />;
      case 'fraction-wall':
        return <FractionWallLab {...labProps} />;
      case 'protractor':
        return <ProtractorLab {...labProps} />;
      case 'cube-volume':
        return <CubeVolumeLab {...labProps} />;
      case 'cartesian-q1':
        return <CartesianLab {...labProps} />;
      case 'carroll-diagram':
        return <CarrollDiagramLab {...labProps} />;
    }
  };

  return (
    <div
      ref={outerRef}
      className={
        fill
          ? 'h-full w-full overflow-y-auto md:overflow-hidden'
          : 'flex h-full w-full items-center justify-center overflow-hidden'
      }
    >
      <section
        aria-label={entry.title}
        data-testid="manipulative-host"
        data-manipulative-id={manipulativeId}
        className={`flex flex-col rounded-xl border shadow-lg ${
          fill
            ? 'mx-auto min-h-full w-full max-w-[1400px] md:h-full md:overflow-hidden'
            : boxSize
              ? 'shrink-0 overflow-hidden'
              : 'h-full w-full overflow-hidden'
        }`}
        style={{
          ...(!fill && boxSize
            ? { width: `${boxSize.width}px`, height: `${boxSize.height}px` }
            : {}),
          backgroundColor: tokens.canvasBg,
          borderColor: tokens.border,
          color: tokens.ink,
        }}
      >
        {/* Top Bar */}
        <header
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 sm:h-10 sm:flex-nowrap sm:gap-3 sm:px-3.5 sm:py-0"
          style={{
            backgroundColor: tokens.panelBg,
            borderColor: tokens.border,
          }}
        >
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Blocks
              className="h-4 w-4 shrink-0"
              style={{ color: tokens.accent }}
              aria-hidden="true"
            />
            <h2
              className="truncate text-[14px] font-bold tracking-tight sm:text-[15px]"
              style={{ color: tokens.ink }}
            >
              {entry.title}
            </h2>
            <span
              className="hidden shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold sm:inline-flex"
              style={{
                backgroundColor: tokens.accentSoft,
                borderColor: tokens.accent,
                color: tokens.isDark ? tokens.ink : tokens.accent,
              }}
            >
              {formatGradeBadge(entry.gradeTags)}
            </span>
          </div>

          <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <select
              aria-label="Switch manipulative tool"
              value={manipulativeId}
              onChange={(e) =>
                onSelectManipulative(e.target.value as ManipulativeId)
              }
              className="min-w-0 max-w-[190px] flex-1 truncate rounded-lg border px-2 py-1 text-[12.5px] font-medium focus:outline-none sm:max-w-none sm:flex-none sm:px-2.5 sm:text-[13px]"
              style={{
                backgroundColor: tokens.cardBg,
                borderColor: tokens.borderStrong,
                color: tokens.ink,
              }}
            >
              {MANIPULATIVE_CATALOG.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              data-testid="manipulative-back-to-slide"
              onClick={onBackToSlide}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12.5px] transition-opacity hover:opacity-90 sm:px-3 sm:text-[13px]"
              style={getLabButtonStyle(theme, 'primary')}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Slide</span>
            </button>
          </div>
        </header>

        {/* Active Lab Body */}
        <div
          className={
            fill
              ? 'flex min-h-0 flex-1 flex-col overflow-y-auto p-2.5 sm:p-3'
              : 'min-h-0 flex-1 overflow-auto p-3 sm:p-4'
          }
        >
          {renderActiveLab()}
        </div>
      </section>
    </div>
  );
}
