import { ArrowLeft, Blocks } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { SlideThemeSpec } from '../../engine/lessonDeck';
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
}

interface BoxDimensions {
  width: number;
  height: number;
}

function formatGradeBadge(gradeTags: readonly (4 | 5)[]): string {
  if (gradeTags.length === 2) return 'Grades 4–5';
  return `Grade ${gradeTags[0]}`;
}

export function ManipulativeHost({
  manipulativeId,
  theme,
  outcomeCode,
  onSelectManipulative,
  onBackToSlide,
}: ManipulativeHostProps) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [boxSize, setBoxSize] = useState<BoxDimensions | null>(null);

  const entry = getManipulativeById(manipulativeId);
  const tokens = getManipulativeThemeTokens(theme);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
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
  }, []);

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
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <section
        aria-label={entry.title}
        data-testid="manipulative-host"
        data-manipulative-id={manipulativeId}
        className={`flex flex-col overflow-hidden rounded-xl border shadow-lg ${
          boxSize ? 'shrink-0' : 'h-full w-full'
        }`}
        style={{
          ...(boxSize
            ? { width: `${boxSize.width}px`, height: `${boxSize.height}px` }
            : {}),
          backgroundColor: tokens.canvasBg,
          borderColor: tokens.border,
          color: tokens.ink,
        }}
      >
        {/* Top Bar */}
        <header
          className="flex h-12 shrink-0 items-center justify-between gap-3 border-b px-4"
          style={{
            backgroundColor: tokens.panelBg,
            borderColor: tokens.border,
          }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <Blocks
              className="h-4 w-4 shrink-0"
              style={{ color: tokens.accent }}
              aria-hidden="true"
            />
            <h2
              className="truncate text-[15px] font-bold tracking-tight"
              style={{ color: tokens.ink }}
            >
              {entry.title}
            </h2>
            <span
              className="shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold"
              style={{
                backgroundColor: tokens.accentSoft,
                borderColor: tokens.accent,
                color: tokens.isDark ? tokens.ink : tokens.accent,
              }}
            >
              {formatGradeBadge(entry.gradeTags)}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <select
              aria-label="Switch manipulative tool"
              value={manipulativeId}
              onChange={(e) =>
                onSelectManipulative(e.target.value as ManipulativeId)
              }
              className="rounded-lg border px-2.5 py-1 text-[13px] font-medium focus:outline-none"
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
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] transition-opacity hover:opacity-90"
              style={getLabButtonStyle(theme, 'primary')}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to Slide</span>
            </button>
          </div>
        </header>

        {/* Active Lab Body */}
        <div className="min-h-0 flex-1 overflow-auto p-4">
          {renderActiveLab()}
        </div>
      </section>
    </div>
  );
}
