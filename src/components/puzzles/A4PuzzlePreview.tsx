import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { PaperOrientation } from '../../engine/types';

export interface A4PuzzlePreviewProps {
  orientation: PaperOrientation;
  /** Key value changing whenever sheet pages/options change to re-measure scaled height */
  layoutKey: string;
  children: ReactNode;
}

/** 210mm at 96 CSS DPI = 793.7px */
const A4_PORTRAIT_WIDTH_PX = 794;
/** 297mm at 96 CSS DPI = 1122.5px */
const A4_LANDSCAPE_WIDTH_PX = 1123;

/**
 * Reuses Primary Hisaabu's ResizeObserver A4 preview scaling & dynamic @page print engine
 * so both A4 Landscape (Tarsia) and A4 Portrait (Mosaic, Maze, Riddles) preview cleanly
 * on desktop, 1280x720 laptops, and 390x844 mobile phones with zero horizontal overflow.
 */
export function A4PuzzlePreview({
  orientation,
  layoutKey,
  children,
}: A4PuzzlePreviewProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [contentHeight, setContentHeight] = useState<number | undefined>(
    undefined,
  );

  const sheetWidthPx =
    orientation === 'landscape'
      ? A4_LANDSCAPE_WIDTH_PX
      : A4_PORTRAIT_WIDTH_PX;
  const marginMm = orientation === 'landscape' ? 8 : 11;

  useEffect(() => {
    const stageEl = stageRef.current;
    const contentEl = contentRef.current;
    if (!stageEl || !contentEl) return;

    const updateLayout = () => {
      const availableWidth = stageEl.clientWidth - 20;
      const nextScale =
        availableWidth > 0 && availableWidth < sheetWidthPx
          ? Math.max(0.24, availableWidth / sheetWidthPx)
          : 1;
      setScale(nextScale);
      const measuredHeight = Math.max(
        contentEl.scrollHeight,
        contentEl.offsetHeight,
      );
      setContentHeight(measuredHeight * nextScale);
    };

    updateLayout();
    const rafId =
      typeof requestAnimationFrame !== 'undefined'
        ? requestAnimationFrame(updateLayout)
        : undefined;

    if (typeof ResizeObserver === 'undefined') {
      return () => {
        if (rafId !== undefined) cancelAnimationFrame(rafId);
      };
    }

    const observer = new ResizeObserver(updateLayout);
    observer.observe(stageEl);
    observer.observe(contentEl);
    Array.from(contentEl.children).forEach((child) => observer.observe(child));

    return () => {
      if (rafId !== undefined) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [sheetWidthPx, layoutKey]);

  return (
    <div
      ref={stageRef}
      className="a4-preview-stage w-full overflow-x-hidden print:overflow-visible"
    >
      <style>{`@page { size: A4 ${orientation}; margin: ${marginMm}mm; }`}</style>
      <div
        className="a4-scale-container mx-auto flex items-start justify-center overflow-x-hidden print:overflow-visible"
        style={{
          height: contentHeight ? `${Math.ceil(contentHeight)}px` : undefined,
        }}
      >
        <div
          ref={contentRef}
          className="a4-scale-wrapper flex h-max shrink-0 flex-col items-center gap-8"
          style={{
            width: `${sheetWidthPx}px`,
            transform: scale < 1 ? `scale(${scale})` : undefined,
            transformOrigin: 'top center',
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
