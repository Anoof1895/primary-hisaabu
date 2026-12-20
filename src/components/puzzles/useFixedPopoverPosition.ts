import { type CSSProperties, type RefObject, useLayoutEffect, useState } from 'react';

const DESKTOP_BREAKPOINT_PX = 640;
const VIEWPORT_MARGIN_PX = 12;
const VERTICAL_GAP_PX = 8;
const BOTTOM_MARGIN_PX = 16;
const MIN_MAX_HEIGHT_PX = 220;

export interface FixedPopoverOptions {
  open: boolean;
  triggerRef: RefObject<HTMLElement | null>;
  width: number;
  align?: 'left' | 'right';
}

/**
 * Computes viewport-clamped `position: fixed` coordinates for desktop (`>= 640px`)
 * toolbar popovers so they never clip inside `overflow-hidden` workspace shells.
 * Returns `undefined` on `< 640px` so mobile fixed-sheet CSS classes take precedence.
 */
export function useFixedPopoverPosition({
  open,
  triggerRef,
  width,
  align = 'left',
}: FixedPopoverOptions): CSSProperties | undefined {
  const [style, setStyle] = useState<CSSProperties | undefined>(undefined);

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') {
      setStyle(undefined);
      return;
    }

    const update = () => {
      if (window.innerWidth < DESKTOP_BREAKPOINT_PX || !triggerRef.current) {
        setStyle(undefined);
        return;
      }

      const rect = triggerRef.current.getBoundingClientRect();
      const rawLeft = align === 'right' ? rect.right - width : rect.left;
      const maxLeft = Math.max(
        VIEWPORT_MARGIN_PX,
        window.innerWidth - width - VIEWPORT_MARGIN_PX,
      );
      const left = Math.min(Math.max(VIEWPORT_MARGIN_PX, rawLeft), maxLeft);
      const top = Math.max(VIEWPORT_MARGIN_PX, rect.bottom + VERTICAL_GAP_PX);
      const maxHeight = Math.max(
        MIN_MAX_HEIGHT_PX,
        window.innerHeight - rect.bottom - BOTTOM_MARGIN_PX,
      );

      setStyle({
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        maxHeight: `${Math.round(maxHeight)}px`,
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, triggerRef, width, align]);

  return style;
}
