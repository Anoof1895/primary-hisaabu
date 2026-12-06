import type { LessonDeck, SlideThemeSpec } from '../../engine/lessonDeck';

export interface SlideFilmstripProps {
  deck: LessonDeck;
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
  theme: SlideThemeSpec;
  visibleSlideIndices?: readonly number[];
}

const GRID_COLS_CLASS: Record<number, string> = {
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
  5: 'sm:grid-cols-5',
  6: 'sm:grid-cols-6',
};

export function SlideFilmstrip({
  deck,
  activeSlideIndex,
  onSelectSlide,
  theme,
  visibleSlideIndices,
}: SlideFilmstripProps) {
  const indices =
    visibleSlideIndices && visibleSlideIndices.length > 0
      ? visibleSlideIndices
      : deck.slides.map((_, idx) => idx);
  const gridColsClass = GRID_COLS_CLASS[indices.length] ?? 'sm:grid-cols-6';

  return (
    <nav
      aria-label="Lesson slide filmstrip"
      data-testid="slide-filmstrip"
      className="no-print safe-pb-bar shrink-0 border-t border-border bg-surface-elevated px-3 pt-2 sm:px-4 sm:pt-2.5"
    >
      <div
        role="tablist"
        aria-label="Lesson slides"
        className={`mx-auto flex max-w-[1080px] gap-2 overflow-x-auto pb-0.5 sm:grid ${gridColsClass} sm:overflow-visible sm:pb-0`}
      >
        {indices.map((deckIndex, displayPos) => {
          const slide = deck.slides[deckIndex];
          if (!slide) return null;
          const active = deckIndex === activeSlideIndex;
          const displayNumber = displayPos + 1;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Slide ${displayNumber}: ${slide.navLabel}`}
              onClick={() => onSelectSlide(deckIndex)}
              className={`studio-transition group relative flex w-[124px] shrink-0 flex-col justify-between overflow-hidden rounded-lg border px-2.5 py-2 text-left sm:w-auto sm:shrink ${
                active
                  ? 'border-accent ring-2 ring-accent/25 shadow-xs'
                  : 'border-border hover:border-border-strong'
              }`}
              style={{
                backgroundColor: theme.bg,
                color: theme.ink,
              }}
            >
              {/* Top theme accent indicator */}
              <span
                aria-hidden="true"
                className="absolute top-0 right-0 left-0 h-[3px]"
                style={{
                  backgroundColor: active ? theme.accent : theme.border,
                }}
              />

              <div className="flex items-center justify-between gap-1 pt-0.5">
                <span
                  className="tabular-nums text-[13px] font-bold leading-none"
                  style={{ color: active ? theme.accent : theme.inkMuted }}
                >
                  {displayNumber}
                </span>
                <span
                  className="truncate text-[13px] font-semibold leading-none"
                  style={{ color: theme.ink }}
                >
                  {slide.navLabel}
                </span>
              </div>

              <p
                className="mt-1.5 truncate text-[12px] leading-snug"
                style={{ color: theme.inkMuted }}
              >
                {slide.title}
              </p>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
