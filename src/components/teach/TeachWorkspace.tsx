import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyLessonDeckEdits,
  EMPTY_LESSON_DECK_EDITS,
  generateLessonDeck,
  normalizeQuestionKey,
  rerollGuidedPracticeQuestion,
  SLIDE_THEMES,
  type GuidedPracticeLessonSlide,
  type LessonDeckEdits,
  type LessonSlideId,
  type SlideThemeId,
} from '../../engine/lessonDeck';
import type { ManipulativeId } from '../../engine/manipulativeRegistry';
import { exportLessonPptx } from '../../engine/pptxExport';
import type {
  DifficultyTier,
  Grade,
  StrandId,
  SyllabusOutcome,
} from '../../engine/types';
import { StudioSidebar } from '../StudioSidebar';
import { BoardToolsPicker } from './BoardToolsPicker';
import { FullscreenPresenter } from './FullscreenPresenter';
import { ManipulativeHost } from './ManipulativeHost';
import { SlideCanvas, type SlideInteractiveState } from './SlideCanvas';
import { SlideFilmstrip } from './SlideFilmstrip';
import { TeachTopActionBar } from './TeachTopActionBar';

export interface TeachWorkspaceProps {
  grade: Grade;
  onGradeChange: (grade: Grade) => void;
  strandId: StrandId | 'ALL';
  onStrandChange: (strandId: StrandId | 'ALL') => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  outcomes: SyllabusOutcome[];
  selectedOutcome: SyllabusOutcome;
  onSelectOutcome: (code: string) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  onRegenerateSeed: () => void;
  schoolName: string;
  initialLabId?: ManipulativeId | null;
}

const INITIAL_INTERACTIVE_STATE: SlideInteractiveState = {
  warmupRevealed: [false, false],
  workedStepsRevealed: 0,
  guidedRevealed: false,
  whiteboardRevealed: {
    support: false,
    core: false,
    challenge: false,
  },
  exitRevealed: false,
};

export function TeachWorkspace({
  grade,
  onGradeChange,
  strandId,
  onStrandChange,
  searchQuery,
  onSearchChange,
  outcomes,
  selectedOutcome,
  onSelectOutcome,
  seed,
  onSeedChange,
  onRegenerateSeed,
  schoolName,
  initialLabId = null,
}: TeachWorkspaceProps) {
  const [themeId, setThemeId] = useState<SlideThemeId>('light');
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [edits, setEdits] = useState<LessonDeckEdits>(EMPTY_LESSON_DECK_EDITS);
  const [guidedOverride, setGuidedOverride] =
    useState<GuidedPracticeLessonSlide | null>(null);
  const [interactive, setInteractive] = useState<SlideInteractiveState>(
    INITIAL_INTERACTIVE_STATE,
  );
  const [notesOpen, setNotesOpen] = useState<boolean>(false);
  const [isPresenting, setIsPresenting] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [activeManipulativeId, setActiveManipulativeId] =
    useState<ManipulativeId | null>(() => initialLabId);
  const [boardToolsOpen, setBoardToolsOpen] = useState<boolean>(false);
  const prevOutcomeCodeRef = useRef<string>(selectedOutcome.code);

  const theme = SLIDE_THEMES[themeId];

  // Reset per-deck state whenever outcome or seed changes
  useEffect(() => {
    setEdits(EMPTY_LESSON_DECK_EDITS);
    setGuidedOverride(null);
    setInteractive(INITIAL_INTERACTIVE_STATE);
    setExportStatus(null);
  }, [selectedOutcome.code, seed]);

  // Reset open manipulative whenever the selected outcome changes after initial mount
  useEffect(() => {
    if (prevOutcomeCodeRef.current !== selectedOutcome.code) {
      prevOutcomeCodeRef.current = selectedOutcome.code;
      setActiveManipulativeId(null);
    }
  }, [selectedOutcome.code]);

  const baseDeck = useMemo(
    () => generateLessonDeck(selectedOutcome, seed, schoolName),
    [selectedOutcome, seed, schoolName],
  );

  const deckWithGuided = useMemo(() => {
    if (!guidedOverride) return baseDeck;
    const [s1, s2, s3, , s5, s6] = baseDeck.slides;
    return {
      ...baseDeck,
      slides: [s1, s2, s3, guidedOverride, s5, s6] as typeof baseDeck.slides,
    };
  }, [baseDeck, guidedOverride]);

  const effectiveDeck = useMemo(
    () => applyLessonDeckEdits(deckWithGuided, edits),
    [deckWithGuided, edits],
  );

  const currentSlide = effectiveDeck.slides[activeSlideIndex];

  const hasEdits =
    Object.keys(edits.titles).length > 0 ||
    Object.keys(edits.prompts).length > 0;

  const handleEditTitle = useCallback(
    (slideId: LessonSlideId, nextTitle: string) => {
      setEdits((prev) => ({
        ...prev,
        titles: { ...prev.titles, [slideId]: nextTitle },
      }));
    },
    [],
  );

  const handleEditPrompt = useCallback(
    (slideId: LessonSlideId, nextPrompt: string) => {
      setEdits((prev) => ({
        ...prev,
        prompts: { ...prev.prompts, [slideId]: nextPrompt },
      }));
    },
    [],
  );

  const handleResetEdits = useCallback(() => {
    setEdits(EMPTY_LESSON_DECK_EDITS);
  }, []);

  const handleToggleWarmup = useCallback((idx: 0 | 1) => {
    setInteractive((prev) => {
      const next: [boolean, boolean] = [
        prev.warmupRevealed[0],
        prev.warmupRevealed[1],
      ];
      next[idx] = !next[idx];
      return { ...prev, warmupRevealed: next };
    });
  }, []);

  const handleRevealAllWarmup = useCallback(() => {
    setInteractive((prev) => {
      const bothOpen = prev.warmupRevealed[0] && prev.warmupRevealed[1];
      return {
        ...prev,
        warmupRevealed: bothOpen ? [false, false] : [true, true],
      };
    });
  }, []);

  const handleAdvanceWorkedStep = useCallback(() => {
    const totalSteps = effectiveDeck.slides[2].steps.length;
    setInteractive((prev) => ({
      ...prev,
      workedStepsRevealed: Math.min(totalSteps + 1, prev.workedStepsRevealed + 1),
    }));
  }, [effectiveDeck.slides]);

  const handleResetWorkedSteps = useCallback(() => {
    setInteractive((prev) => ({
      ...prev,
      workedStepsRevealed: 0,
    }));
  }, []);

  const handleToggleGuided = useCallback(() => {
    setInteractive((prev) => ({
      ...prev,
      guidedRevealed: !prev.guidedRevealed,
    }));
  }, []);

  const handleRerollGuided = useCallback(() => {
    const currentS4 = deckWithGuided.slides[3];
    const nextRerollCount = currentS4.rerollCount + 1;
    const exclude = new Set<string>([
      normalizeQuestionKey(deckWithGuided.slides[2].question),
      normalizeQuestionKey(currentS4.question),
    ]);

    const next = rerollGuidedPracticeQuestion(
      selectedOutcome,
      seed,
      nextRerollCount,
      exclude,
      schoolName,
    );

    setGuidedOverride({
      ...currentS4,
      prompt: next.question.prompt,
      question: next.question,
      steps: next.steps,
      manipulativeLabel: next.manipulativeLabel,
      rerollCount: nextRerollCount,
      speakerNotes: next.speakerNotes,
    });
    setInteractive((prev) => ({ ...prev, guidedRevealed: false }));
    setEdits((prev) => {
      if (!('slide-4' in prev.prompts)) return prev;
      const nextPrompts = { ...prev.prompts };
      delete nextPrompts['slide-4'];
      return { ...prev, prompts: nextPrompts };
    });
  }, [deckWithGuided.slides, schoolName, seed, selectedOutcome]);

  const handleToggleWhiteboardTier = useCallback((tier: DifficultyTier) => {
    setInteractive((prev) => ({
      ...prev,
      whiteboardRevealed: {
        ...prev.whiteboardRevealed,
        [tier]: !prev.whiteboardRevealed[tier],
      },
    }));
  }, []);

  const handleRevealAllWhiteboard = useCallback(() => {
    setInteractive((prev) => {
      const allOpen =
        prev.whiteboardRevealed.support &&
        prev.whiteboardRevealed.core &&
        prev.whiteboardRevealed.challenge;
      return {
        ...prev,
        whiteboardRevealed: {
          support: !allOpen,
          core: !allOpen,
          challenge: !allOpen,
        },
      };
    });
  }, []);

  const handleToggleExit = useCallback(() => {
    setInteractive((prev) => ({
      ...prev,
      exitRevealed: !prev.exitRevealed,
    }));
  }, []);

  const handleRevealNextOnCurrentSlide = useCallback(() => {
    const slide = effectiveDeck.slides[activeSlideIndex];
    if (slide.kind === 'title') {
      setActiveSlideIndex(1);
      return;
    }
    if (slide.kind === 'warmup') {
      if (!interactive.warmupRevealed[0]) {
        handleToggleWarmup(0);
      } else if (!interactive.warmupRevealed[1]) {
        handleToggleWarmup(1);
      } else {
        setActiveSlideIndex(2);
      }
      return;
    }
    if (slide.kind === 'worked-example') {
      if (interactive.workedStepsRevealed <= slide.steps.length) {
        handleAdvanceWorkedStep();
      } else {
        setActiveSlideIndex(3);
      }
      return;
    }
    if (slide.kind === 'guided-practice') {
      if (!interactive.guidedRevealed) {
        handleToggleGuided();
      } else {
        setActiveSlideIndex(4);
      }
      return;
    }
    if (slide.kind === 'whiteboard-challenge') {
      if (!interactive.whiteboardRevealed.support) {
        handleToggleWhiteboardTier('support');
      } else if (!interactive.whiteboardRevealed.core) {
        handleToggleWhiteboardTier('core');
      } else if (!interactive.whiteboardRevealed.challenge) {
        handleToggleWhiteboardTier('challenge');
      } else {
        setActiveSlideIndex(5);
      }
      return;
    }
    if (slide.kind === 'exit-ticket') {
      handleToggleExit();
    }
  }, [
    activeSlideIndex,
    effectiveDeck.slides,
    handleAdvanceWorkedStep,
    handleToggleExit,
    handleToggleGuided,
    handleToggleWarmup,
    handleToggleWhiteboardTier,
    interactive,
  ]);

  const revealActionLabel = useMemo(() => {
    const slide = effectiveDeck.slides[activeSlideIndex];
    if (slide.kind === 'title') return 'Start Lesson';
    if (slide.kind === 'warmup') {
      if (!interactive.warmupRevealed[0]) return 'Reveal Starter 1';
      if (!interactive.warmupRevealed[1]) return 'Reveal Starter 2';
      return 'Next Slide';
    }
    if (slide.kind === 'worked-example') {
      if (interactive.workedStepsRevealed < slide.steps.length) {
        return `Reveal Step ${interactive.workedStepsRevealed + 1}`;
      }
      if (interactive.workedStepsRevealed === slide.steps.length) {
        return 'Reveal Answer';
      }
      return 'Next Slide';
    }
    if (slide.kind === 'guided-practice') {
      return interactive.guidedRevealed ? 'Next Slide' : 'Reveal Solution';
    }
    if (slide.kind === 'whiteboard-challenge') {
      if (!interactive.whiteboardRevealed.support) return 'Reveal Support';
      if (!interactive.whiteboardRevealed.core) return 'Reveal Core';
      if (!interactive.whiteboardRevealed.challenge) return 'Reveal Challenge';
      return 'Next Slide';
    }
    return interactive.exitRevealed ? 'Hide Check' : 'Reveal Check';
  }, [activeSlideIndex, effectiveDeck.slides, interactive]);

  // Studio keyboard shortcuts (when not typing in an input/textarea and not fullscreen)
  useEffect(() => {
    if (isPresenting) return;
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

      if (event.key === 'Escape') {
        if (boardToolsOpen) {
          event.preventDefault();
          setBoardToolsOpen(false);
          return;
        }
        if (activeManipulativeId !== null) {
          event.preventDefault();
          setActiveManipulativeId(null);
          return;
        }
      }

      if (activeManipulativeId !== null || boardToolsOpen) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveSlideIndex((prev) =>
          Math.min(effectiveDeck.slides.length - 1, prev + 1),
        );
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveSlideIndex((prev) => Math.max(0, prev - 1));
      } else if (event.key === ' ') {
        event.preventDefault();
        handleRevealNextOnCurrentSlide();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeManipulativeId,
    boardToolsOpen,
    effectiveDeck.slides.length,
    handleRevealNextOnCurrentSlide,
    isPresenting,
  ]);

  const handleExportPptx = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportStatus(null);
    try {
      const filename = await exportLessonPptx(effectiveDeck, { themeId });
      setExportStatus(`Exported ${filename}`);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to export PowerPoint file.';
      setExportStatus(`Export failed: ${msg}`);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 w-full overflow-hidden">
      {/* Desktop Left Sidebar */}
      <div className="no-print hidden h-full w-[296px] shrink-0 lg:block">
        <StudioSidebar
          grade={grade}
          onGradeChange={onGradeChange}
          strandId={strandId}
          onStrandChange={onStrandChange}
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          outcomes={outcomes}
          selectedOutcomeCode={selectedOutcome.code}
          onSelectOutcome={onSelectOutcome}
          hideDesktopMasthead
        />
      </div>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="no-print fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Syllabus navigation"
        >
          <div
            className="fixed inset-0 bg-ink/55 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="relative z-10 h-full w-[300px] max-w-[85vw]">
            <StudioSidebar
              grade={grade}
              onGradeChange={onGradeChange}
              strandId={strandId}
              onStrandChange={onStrandChange}
              searchQuery={searchQuery}
              onSearchChange={onSearchChange}
              outcomes={outcomes}
              selectedOutcomeCode={selectedOutcome.code}
              onSelectOutcome={onSelectOutcome}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Right Main Column: Action Bar + 16:9 Stage + Speaker Notes + Filmstrip */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-stage">
        <TeachTopActionBar
          seed={seed}
          onSeedChange={onSeedChange}
          onRegenerateSeed={onRegenerateSeed}
          themeId={themeId}
          onThemeChange={setThemeId}
          hasEdits={hasEdits}
          onResetEdits={handleResetEdits}
          onPresentFullscreen={() => setIsPresenting(true)}
          onExportPptx={handleExportPptx}
          isExporting={isExporting}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
          onOpenBoardTools={() => setBoardToolsOpen(true)}
          hasActiveManipulative={activeManipulativeId !== null}
        />

        {/* Centered Responsive 16:9 Slide Stage */}
        <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-2.5 py-2.5 sm:px-4 sm:py-4 lg:px-8 lg:py-5">
          {exportStatus && (
            <div
              role="status"
              data-testid="pptx-export-status"
              className="mb-2.5 flex items-center gap-2 rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-1.5 text-[13px] font-medium text-ink shadow-xs"
            >
              <span>{exportStatus}</span>
            </div>
          )}

          <div className="min-h-0 w-full flex-1">
            {activeManipulativeId !== null ? (
              <ManipulativeHost
                manipulativeId={activeManipulativeId}
                theme={theme}
                outcomeCode={selectedOutcome.code}
                onSelectManipulative={setActiveManipulativeId}
                onBackToSlide={() => setActiveManipulativeId(null)}
              />
            ) : (
              <SlideCanvas
                deck={effectiveDeck}
                slide={currentSlide}
                theme={theme}
                editable
                interactive={interactive}
                onEditTitle={handleEditTitle}
                onEditPrompt={handleEditPrompt}
                onToggleWarmup={handleToggleWarmup}
                onRevealAllWarmup={handleRevealAllWarmup}
                onAdvanceWorkedStep={handleAdvanceWorkedStep}
                onResetWorkedSteps={handleResetWorkedSteps}
                onToggleGuided={handleToggleGuided}
                onRerollGuided={handleRerollGuided}
                onToggleWhiteboardTier={handleToggleWhiteboardTier}
                onRevealAllWhiteboard={handleRevealAllWhiteboard}
                onToggleExit={handleToggleExit}
                onLaunchManipulative={setActiveManipulativeId}
                onOpenBoardTools={() => setBoardToolsOpen(true)}
              />
            )}
          </div>
        </main>

        {/* Collapsible Teacher Speaker Notes Bar */}
        <div className="no-print shrink-0 border-t border-border bg-surface px-3 py-1.5 sm:px-4">
          <div className="mx-auto max-w-[1080px]">
            <button
              type="button"
              onClick={() => setNotesOpen((prev) => !prev)}
              aria-expanded={notesOpen}
              className="flex w-full min-w-0 items-center justify-between gap-2 py-0.5 text-[12.5px] font-medium text-ink-muted hover:text-ink sm:text-[13px]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <BookOpen className="h-3.5 w-3.5 shrink-0 text-accent" />
                <span className="truncate">
                  Teacher Speaker Notes (Slide {currentSlide.slideNumber} · Exported to PowerPoint)
                </span>
              </span>
              {notesOpen ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronUp className="h-4 w-4" />
              )}
            </button>

            {notesOpen && (
              <pre className="mt-1.5 max-h-[112px] overflow-y-auto rounded-lg border border-border bg-surface-elevated p-3 font-sans text-[13px] leading-relaxed whitespace-pre-wrap text-ink">
                {currentSlide.speakerNotes}
              </pre>
            )}
          </div>
        </div>

        {/* Bottom 6-Slide Filmstrip */}
        <SlideFilmstrip
          deck={effectiveDeck}
          activeSlideIndex={activeSlideIndex}
          onSelectSlide={setActiveSlideIndex}
          theme={theme}
        />
      </div>

      {/* Fullscreen Classroom Projector Presenter */}
      {isPresenting && (
        <FullscreenPresenter
          deck={effectiveDeck}
          activeSlideIndex={activeSlideIndex}
          onSelectSlide={setActiveSlideIndex}
          theme={theme}
          interactive={interactive}
          onRevealNextOnCurrentSlide={handleRevealNextOnCurrentSlide}
          revealActionLabel={revealActionLabel}
          onToggleWarmup={handleToggleWarmup}
          onRevealAllWarmup={handleRevealAllWarmup}
          onAdvanceWorkedStep={handleAdvanceWorkedStep}
          onResetWorkedSteps={handleResetWorkedSteps}
          onToggleGuided={handleToggleGuided}
          onRerollGuided={handleRerollGuided}
          onToggleWhiteboardTier={handleToggleWhiteboardTier}
          onRevealAllWhiteboard={handleRevealAllWhiteboard}
          onToggleExit={handleToggleExit}
          onExit={() => setIsPresenting(false)}
          activeManipulativeId={activeManipulativeId}
          onSelectManipulative={setActiveManipulativeId}
          onOpenBoardTools={() => setBoardToolsOpen(true)}
          boardToolsOpen={boardToolsOpen}
        />
      )}

      {/* Board Tools Modal Picker (works above both Studio and FullscreenPresenter) */}
      <BoardToolsPicker
        open={boardToolsOpen}
        theme={theme}
        outcomeCode={selectedOutcome.code}
        activeManipulativeId={activeManipulativeId}
        onSelect={setActiveManipulativeId}
        onClose={() => setBoardToolsOpen(false)}
      />
    </div>
  );
}
