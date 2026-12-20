import {
  ArrowLeft,
  Blocks,
  ChevronLeft,
  ChevronRight,
  Minimize2,
  RefreshCw,
  StepForward,
  Timer,
} from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  addFullscreenChangeListener,
  exitDocumentFullscreen,
  getFullscreenElement,
  requestElementFullscreen,
} from '../../engine/fullscreen';
import type { LessonDeck } from '../../engine/lessonDeck';
import type { ManipulativeId } from '../../engine/manipulativeRegistry';
import { ClassroomTimer } from './ClassroomTimer';

export interface FullscreenPresenterProps {
  active?: boolean;
  deck: LessonDeck;
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
  onRevealNextOnCurrentSlide: () => void;
  revealActionLabel: string;
  onRerollGuided: () => void;
  onExit: () => void;
  activeManipulativeId: ManipulativeId | null;
  onSelectManipulative: (id: ManipulativeId | null) => void;
  onOpenBoardTools: () => void;
  boardToolsOpen: boolean;
  visibleSlideIndices?: readonly number[];
  boardToolsSlot?: ReactNode;
  children: ReactNode;
}

export function FullscreenPresenter({
  active = true,
  deck,
  activeSlideIndex,
  onSelectSlide,
  onRevealNextOnCurrentSlide,
  revealActionLabel,
  onRerollGuided,
  onExit,
  activeManipulativeId,
  onSelectManipulative,
  onOpenBoardTools,
  boardToolsOpen,
  visibleSlideIndices,
  boardToolsSlot,
  children,
}: FullscreenPresenterProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const isHoveringBarRef = useRef<boolean>(false);

  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [timerOpen, setTimerOpen] = useState<boolean>(false);

  const visible =
    visibleSlideIndices && visibleSlideIndices.length > 0
      ? visibleSlideIndices
      : deck.slides.map((_, idx) => idx);
  const visiblePos = Math.max(0, visible.indexOf(activeSlideIndex));
  const slide = deck.slides[activeSlideIndex] ?? deck.slides[visible[0]];
  const canPrev = visiblePos > 0;
  const canNext = visiblePos < visible.length - 1;

  const scheduleAutoHide = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (!isHoveringBarRef.current) {
        setControlsVisible(false);
      }
    }, 3200);
  }, []);

  const handleExitFullscreen = useCallback(() => {
    exitDocumentFullscreen();
    onExit();
  }, [onExit]);

  // Attempt native Fullscreen API (with Safari WebKit & iOS full-viewport overlay fallback) while presenting
  useEffect(() => {
    if (!active) {
      setTimerOpen(false);
      setControlsVisible(true);
      isHoveringBarRef.current = false;
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      return;
    }

    let enteredNative = false;
    void requestElementFullscreen(rootRef.current).then((ok) => {
      if (ok || getFullscreenElement()) {
        enteredNative = true;
      }
    });

    const handleFullscreenChange = () => {
      if (getFullscreenElement()) {
        enteredNative = true;
      } else if (enteredNative) {
        onExit();
      }
    };
    const removeFsListener = addFullscreenChangeListener(handleFullscreenChange);
    scheduleAutoHide();

    return () => {
      removeFsListener();
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [active, onExit, scheduleAutoHide]);

  // Classroom presenter keyboard shortcuts
  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      scheduleAutoHide();

      if (boardToolsOpen) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        if (timerOpen) {
          setTimerOpen(false);
          return;
        }
        if (activeManipulativeId !== null) {
          onSelectManipulative(null);
          return;
        }
        handleExitFullscreen();
        return;
      }

      if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        setTimerOpen((prev) => !prev);
        return;
      }

      if (activeManipulativeId !== null) {
        return;
      }

      const isInteractiveControl =
        target instanceof Element &&
        Boolean(
          target.closest('button, a, [role="button"], [role="radio"], [role="tab"]'),
        );

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        if (visiblePos < visible.length - 1) {
          onSelectSlide(visible[visiblePos + 1]);
        }
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        if (visiblePos > 0) {
          onSelectSlide(visible[visiblePos - 1]);
        }
        return;
      }

      if (event.key === ' ') {
        if (isInteractiveControl) return;
        event.preventDefault();
        onRevealNextOnCurrentSlide();
        return;
      }

      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        handleExitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    active,
    activeManipulativeId,
    boardToolsOpen,
    handleExitFullscreen,
    onRevealNextOnCurrentSlide,
    onSelectManipulative,
    onSelectSlide,
    scheduleAutoHide,
    timerOpen,
    visible,
    visiblePos,
  ]);

  const isLabOpen = activeManipulativeId !== null;

  return (
    <div
      ref={rootRef}
      role={active ? 'dialog' : undefined}
      aria-modal={active ? true : undefined}
      aria-label={active ? 'Fullscreen classroom presenter' : undefined}
      data-testid={active ? 'fullscreen-presenter' : undefined}
      onMouseMove={active ? scheduleAutoHide : undefined}
      onPointerDown={active ? scheduleAutoHide : undefined}
      className={
        active
          ? 'fullscreen-viewport-overlay fixed inset-0 z-50 flex h-dvh w-dvw flex-col items-center justify-center bg-[#06111C] p-3 sm:p-5'
          : 'min-h-0 w-full flex-1'
      }
    >
      {/* Single Persistent Stage (never remounted across fullscreen toggles) */}
      <div className="h-full w-full">{children}</div>

      {active && (
        <>
          {/* Floating Classroom Timer Overlay (toggled via T or bar button) */}
          {timerOpen && (
            <div
              data-testid="fullscreen-classroom-timer"
              className="fixed bottom-20 right-4 z-50 max-w-[calc(100vw-2rem)]"
            >
              <ClassroomTimer
                variant="floating"
                defaultMinutes={2}
                onClose={() => setTimerOpen(false)}
              />
            </div>
          )}

          {/* Auto-hiding Floating Bottom Presenter Bar */}
          <div
            onMouseEnter={() => {
              isHoveringBarRef.current = true;
              setControlsVisible(true);
            }}
            onMouseLeave={() => {
              isHoveringBarRef.current = false;
              scheduleAutoHide();
            }}
            className={`studio-transition safe-bottom-floating fixed left-1/2 z-50 flex max-w-[calc(100dvw-1.5rem)] -translate-x-1/2 items-center gap-1.5 overflow-x-auto rounded-2xl border border-white/15 bg-[#0F2437]/92 px-2.5 py-1.5 text-white shadow-2xl backdrop-blur-md ${
              controlsVisible
                ? 'translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-3 opacity-0'
            }`}
          >
            {!isLabOpen && (
              <>
                <button
                  type="button"
                  onClick={() => canPrev && onSelectSlide(visible[visiblePos - 1])}
                  disabled={!canPrev}
                  aria-label="Previous slide"
                  className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-white/10 disabled:opacity-35"
                >
                  <ChevronLeft className="h-4 w-4 shrink-0" />
                  <span>Prev</span>
                </button>

                <span className="tabular-nums shrink-0 px-2 text-[13px] font-semibold whitespace-nowrap text-[#B8C7D6]">
                  Slide {visiblePos + 1} / {visible.length}
                </span>

                <button
                  type="button"
                  onClick={() => canNext && onSelectSlide(visible[visiblePos + 1])}
                  disabled={!canNext}
                  aria-label="Next slide"
                  className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-xl px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-white/10 disabled:opacity-35"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4 shrink-0" />
                </button>

                <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-white/15" />

                <button
                  type="button"
                  onClick={onRevealNextOnCurrentSlide}
                  className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0E6BA8] px-3 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-[#147FC4]"
                >
                  <StepForward className="h-4 w-4 shrink-0" />
                  <span>{revealActionLabel}</span>
                </button>

                {slide.kind === 'guided-practice' && (
                  <button
                    type="button"
                    onClick={onRerollGuided}
                    className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-white hover:bg-white/10"
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                    <span>New Example</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={onOpenBoardTools}
              aria-pressed={isLabOpen}
              className={`studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap ${
                isLabOpen
                  ? 'border-[#56B4E9] bg-[#56B4E9]/20 text-[#56B4E9]'
                  : 'border-white/15 text-white hover:bg-white/10'
              }`}
            >
              <Blocks className="h-3.5 w-3.5 shrink-0" />
              <span>Board Tools</span>
            </button>

            {isLabOpen && (
              <button
                type="button"
                onClick={() => onSelectManipulative(null)}
                className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 py-1.5 text-[13px] font-semibold whitespace-nowrap text-white hover:bg-white/20"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>Back to Slide</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setTimerOpen((prev) => !prev)}
              aria-pressed={timerOpen}
              className={`studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap ${
                timerOpen
                  ? 'border-[#56B4E9] bg-[#56B4E9]/20 text-[#56B4E9]'
                  : 'border-white/15 text-white hover:bg-white/10'
              }`}
            >
              <Timer className="h-3.5 w-3.5 shrink-0" />
              <span>Timer</span>
            </button>

            <span aria-hidden="true" className="mx-0.5 h-5 w-px shrink-0 bg-white/15" />

            <button
              type="button"
              onClick={handleExitFullscreen}
              className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[13px] font-medium whitespace-nowrap text-[#B8C7D6] hover:bg-white/10 hover:text-white"
            >
              <Minimize2 className="h-4 w-4 shrink-0" />
              <span>Exit</span>
            </button>
          </div>
        </>
      )}

      {boardToolsSlot}
    </div>
  );
}
