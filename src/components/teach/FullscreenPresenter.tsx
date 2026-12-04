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
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LessonDeck, SlideThemeSpec } from '../../engine/lessonDeck';
import type { ManipulativeId } from '../../engine/manipulativeRegistry';
import { ClassroomTimer } from './ClassroomTimer';
import { ManipulativeHost } from './ManipulativeHost';
import { SlideCanvas, type SlideInteractiveState } from './SlideCanvas';

export interface FullscreenPresenterProps {
  deck: LessonDeck;
  activeSlideIndex: number;
  onSelectSlide: (index: number) => void;
  theme: SlideThemeSpec;
  interactive: SlideInteractiveState;
  onRevealNextOnCurrentSlide: () => void;
  revealActionLabel: string;
  onToggleWarmup: (index: 0 | 1) => void;
  onRevealAllWarmup: () => void;
  onAdvanceWorkedStep: () => void;
  onResetWorkedSteps: () => void;
  onToggleGuided: () => void;
  onRerollGuided: () => void;
  onToggleWhiteboardTier: (tier: 'support' | 'core' | 'challenge') => void;
  onRevealAllWhiteboard: () => void;
  onToggleExit: () => void;
  onExit: () => void;
  activeManipulativeId: ManipulativeId | null;
  onSelectManipulative: (id: ManipulativeId | null) => void;
  onOpenBoardTools: () => void;
  boardToolsOpen: boolean;
}

export function FullscreenPresenter({
  deck,
  activeSlideIndex,
  onSelectSlide,
  theme,
  interactive,
  onRevealNextOnCurrentSlide,
  revealActionLabel,
  onToggleWarmup,
  onRevealAllWarmup,
  onAdvanceWorkedStep,
  onResetWorkedSteps,
  onToggleGuided,
  onRerollGuided,
  onToggleWhiteboardTier,
  onRevealAllWhiteboard,
  onToggleExit,
  onExit,
  activeManipulativeId,
  onSelectManipulative,
  onOpenBoardTools,
  boardToolsOpen,
}: FullscreenPresenterProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<number | null>(null);
  const isHoveringBarRef = useRef<boolean>(false);

  const [controlsVisible, setControlsVisible] = useState<boolean>(true);
  const [timerOpen, setTimerOpen] = useState<boolean>(false);

  const slide = deck.slides[activeSlideIndex];
  const canPrev = activeSlideIndex > 0;
  const canNext = activeSlideIndex < deck.slides.length - 1;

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
    if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
      document.exitFullscreen().catch(() => {
        // Fallback exit below
      });
    }
    onExit();
  }, [onExit]);

  // Attempt native Fullscreen API on mount with graceful fallback
  useEffect(() => {
    const el = rootRef.current;
    if (el && typeof el.requestFullscreen === 'function') {
      el.requestFullscreen().catch(() => {
        // Headless or restricted browsers stay in full-viewport overlay mode
      });
    }

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        onExit();
      }
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    scheduleAutoHide();

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
    };
  }, [onExit, scheduleAutoHide]);

  // Classroom presenter keyboard shortcuts
  useEffect(() => {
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

      if (activeManipulativeId !== null) {
        if (event.key === 'Escape') {
          event.preventDefault();
          onSelectManipulative(null);
        }
        return;
      }

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        if (activeSlideIndex < deck.slides.length - 1) {
          onSelectSlide(activeSlideIndex + 1);
        }
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        if (activeSlideIndex > 0) {
          onSelectSlide(activeSlideIndex - 1);
        }
        return;
      }

      if (event.key === ' ') {
        event.preventDefault();
        onRevealNextOnCurrentSlide();
        return;
      }

      if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        setTimerOpen((prev) => !prev);
        return;
      }

      if (event.key === 'Escape' || event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        handleExitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeManipulativeId,
    activeSlideIndex,
    boardToolsOpen,
    deck.slides.length,
    handleExitFullscreen,
    onRevealNextOnCurrentSlide,
    onSelectManipulative,
    onSelectSlide,
    scheduleAutoHide,
  ]);

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Fullscreen classroom presenter"
      data-testid="fullscreen-presenter"
      onMouseMove={scheduleAutoHide}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#06111C] p-4 sm:p-6"
    >
      {/* Full-Bleed 16:9 Scaled Stage */}
      <div className="h-full w-full">
        {activeManipulativeId !== null ? (
          <ManipulativeHost
            manipulativeId={activeManipulativeId}
            theme={theme}
            outcomeCode={deck.outcome.code}
            onSelectManipulative={(id) => onSelectManipulative(id)}
            onBackToSlide={() => onSelectManipulative(null)}
          />
        ) : (
          <SlideCanvas
            deck={deck}
            slide={slide}
            theme={theme}
            editable={false}
            interactive={interactive}
            onToggleWarmup={onToggleWarmup}
            onRevealAllWarmup={onRevealAllWarmup}
            onAdvanceWorkedStep={onAdvanceWorkedStep}
            onResetWorkedSteps={onResetWorkedSteps}
            onToggleGuided={onToggleGuided}
            onRerollGuided={onRerollGuided}
            onToggleWhiteboardTier={onToggleWhiteboardTier}
            onRevealAllWhiteboard={onRevealAllWhiteboard}
            onToggleExit={onToggleExit}
            onLaunchManipulative={onSelectManipulative}
            onOpenBoardTools={onOpenBoardTools}
          />
        )}
      </div>

      {/* Floating Classroom Timer Overlay (toggled via T or bar button) */}
      {timerOpen && (
        <div className="fixed top-6 right-6 z-50">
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
        className={`studio-transition fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-white/15 bg-[#0F2437]/92 px-3 py-2 text-white shadow-2xl backdrop-blur-md ${
          controlsVisible
            ? 'translate-y-0 opacity-100'
            : 'pointer-events-none translate-y-3 opacity-0'
        }`}
      >
        <button
          type="button"
          onClick={() => canPrev && onSelectSlide(activeSlideIndex - 1)}
          disabled={!canPrev}
          aria-label="Previous slide"
          className="studio-transition inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>Prev</span>
        </button>

        <span className="tabular-nums px-2 text-[13px] font-semibold text-[#B8C7D6]">
          Slide {slide.slideNumber} / 6
        </span>

        <button
          type="button"
          onClick={() => canNext && onSelectSlide(activeSlideIndex + 1)}
          disabled={!canNext}
          aria-label="Next slide"
          className="studio-transition inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-35"
        >
          <span>Next</span>
          <ChevronRight className="h-4 w-4" />
        </button>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/15" />

        <button
          type="button"
          onClick={onRevealNextOnCurrentSlide}
          className="studio-transition inline-flex items-center gap-1.5 rounded-xl bg-[#0E6BA8] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#147FC4]"
        >
          <StepForward className="h-4 w-4" />
          <span>{revealActionLabel}</span>
        </button>

        {slide.kind === 'guided-practice' && (
          <button
            type="button"
            onClick={onRerollGuided}
            className="studio-transition inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3 py-1.5 text-[13px] font-medium text-white hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>New Example</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenBoardTools}
          aria-pressed={activeManipulativeId !== null}
          className={`studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-medium ${
            activeManipulativeId !== null
              ? 'border-[#56B4E9] bg-[#56B4E9]/20 text-[#56B4E9]'
              : 'border-white/15 text-white hover:bg-white/10'
          }`}
        >
          <Blocks className="h-3.5 w-3.5" />
          <span>Board Tools</span>
        </button>

        {activeManipulativeId !== null && (
          <button
            type="button"
            onClick={() => onSelectManipulative(null)}
            className="studio-transition inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Slide</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setTimerOpen((prev) => !prev)}
          aria-pressed={timerOpen}
          className={`studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-medium ${
            timerOpen
              ? 'border-[#56B4E9] bg-[#56B4E9]/20 text-[#56B4E9]'
              : 'border-white/15 text-white hover:bg-white/10'
          }`}
        >
          <Timer className="h-3.5 w-3.5" />
          <span>Timer</span>
        </button>

        <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/15" />

        <button
          type="button"
          onClick={handleExitFullscreen}
          className="studio-transition inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium text-[#B8C7D6] hover:bg-white/10 hover:text-white"
        >
          <Minimize2 className="h-4 w-4" />
          <span>Exit</span>
        </button>
      </div>
    </div>
  );
}
