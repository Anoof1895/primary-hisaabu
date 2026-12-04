import type { LessonDeck, SlideThemeSpec } from '../../engine/lessonDeck';

export interface SlideFilmstripProps {
  deck: LessonDeck;
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
  theme: SlideThemeSpec;
}

export function SlideFilmstrip({
  deck,
  activeSlideIndex,
  onSelectSlide,
  theme,
}: SlideFilmstripProps) {
  return (
    <nav
      aria-label="Lesson slide filmstrip"
      className="no-print shrink-0 border-t border-border bg-surface-elevated px-4 py-2.5"
    >
      <div
        role="tablist"
        aria-label="Lesson slides"
        className="mx-auto grid max-w-[1080px] grid-cols-3 gap-2 sm:grid-cols-6"
      >
        {deck.slides.map((slide, index) => {
          const active = index === activeSlideIndex;
          return (
            <button
              key={slide.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={`Slide ${slide.slideNumber}: ${slide.navLabel}`}
              onClick={() => onSelectSlide(index)}
              className={`studio-transition group relative flex flex-col justify-between overflow-hidden rounded-lg border px-2.5 py-2 text-left ${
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
                  {slide.slideNumber}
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
