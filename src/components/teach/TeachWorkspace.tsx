import { BookOpen, ChevronDown, ChevronUp, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { hasGenerator } from '../../engine/generators/registry';
import {
  applyLessonDeckEdits,
  EMPTY_LESSON_DECK_EDITS,
  generateLessonDeck,
  loadSlideThemeId,
  normalizeQuestionKey,
  rerollGuidedPracticeQuestion,
  saveSlideThemeId,
  SLIDE_THEMES,
  type GuidedPracticeLessonSlide,
  type LessonDeckEdits,
  type LessonSlideId,
  type SlideThemeId,
} from '../../engine/lessonDeck';
import type { ManipulativeId } from '../../engine/manipulativeRegistry';
import { exportLessonPptx } from '../../engine/pptxExport';
import {
  getVisibleSlideIndices,
  loadTeachOptions,
  saveTeachOptions,
  type TeachOptions,
} from '../../engine/teachOptions';
import type {
  DifficultyTier,
  Grade,
  StrandId,
  SyllabusOutcome,
} from '../../engine/types';
import { ComingSoonPreview } from '../ComingSoonPreview';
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
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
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
  sidebarCollapsed = false,
  onToggleSidebar,
}: TeachWorkspaceProps) {
  const [themeId, setThemeId] = useState<SlideThemeId>(() => loadSlideThemeId());
  const [teachOptions, setTeachOptions] = useState<TeachOptions>(() =>
    loadTeachOptions(),
  );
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
  const [exportStatus, setExportStatus] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [activeManipulativeId, setActiveManipulativeId] =
    useState<ManipulativeId | null>(() => initialLabId);
  const [boardToolsOpen, setBoardToolsOpen] = useState<boolean>(false);
  const prevOutcomeCodeRef = useRef<string>(selectedOutcome.code);
  const isOutcomeReady = hasGenerator(selectedOutcome.code);

  // Auto-dismiss successful export status banner after 6 seconds
  useEffect(() => {
    if (!exportStatus || exportStatus.kind !== 'success') return;
    const id = window.setTimeout(() => {
      setExportStatus(null);
    }, 6000);
    return () => window.clearTimeout(id);
  }, [exportStatus]);

  const theme = SLIDE_THEMES[themeId];
  const visibleSlideIndices = useMemo(
    () => getVisibleSlideIndices(teachOptions),
    [teachOptions],
  );

  useEffect(() => {
    saveSlideThemeId(themeId);
  }, [themeId]);

  useEffect(() => {
    saveTeachOptions(teachOptions);
  }, [teachOptions]);

  // If the currently active slide becomes hidden via Teach Options, snap to nearest visible slide
  useEffect(() => {
    if (!visibleSlideIndices.includes(activeSlideIndex)) {
      const prevVisible = [...visibleSlideIndices]
        .reverse()
        .find((idx) => idx < activeSlideIndex);
      setActiveSlideIndex(prevVisible ?? visibleSlideIndices[0] ?? 0);
    }
  }, [activeSlideIndex, visibleSlideIndices]);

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
  const visiblePos = Math.max(0, visibleSlideIndices.indexOf(activeSlideIndex));
  const nextVisibleSlideIndex =
    visiblePos < visibleSlideIndices.length - 1
      ? visibleSlideIndices[visiblePos + 1]
      : null;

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
    const goNext = () => {
      if (nextVisibleSlideIndex !== null) {
        setActiveSlideIndex(nextVisibleSlideIndex);
      }
    };
    if (slide.kind === 'title') {
      goNext();
      return;
    }
    if (slide.kind === 'warmup') {
      if (!interactive.warmupRevealed[0]) {
        handleToggleWarmup(0);
      } else if (!interactive.warmupRevealed[1]) {
        handleToggleWarmup(1);
      } else {
        goNext();
      }
      return;
    }
    if (slide.kind === 'worked-example') {
      if (interactive.workedStepsRevealed <= slide.steps.length) {
        handleAdvanceWorkedStep();
      } else {
        goNext();
      }
      return;
    }
    if (slide.kind === 'guided-practice') {
      if (!interactive.guidedRevealed) {
        handleToggleGuided();
      } else {
        goNext();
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
        goNext();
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
    nextVisibleSlideIndex,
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
        if (optionsOpen) {
          event.preventDefault();
          setOptionsOpen(false);
          return;
        }
        if (mobileSidebarOpen) {
          event.preventDefault();
          setMobileSidebarOpen(false);
          return;
        }
        if (activeManipulativeId !== null) {
          event.preventDefault();
          setActiveManipulativeId(null);
          return;
        }
      }

      if (
        activeManipulativeId !== null ||
        boardToolsOpen ||
        optionsOpen ||
        mobileSidebarOpen ||
        !isOutcomeReady
      ) {
        return;
      }

      const isInteractiveControl =
        target instanceof Element &&
        Boolean(
          target.closest('button, a, [role="button"], [role="radio"], [role="tab"]'),
        );

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveSlideIndex((prev) => {
          const pos = visibleSlideIndices.indexOf(prev);
          if (pos === -1 || pos >= visibleSlideIndices.length - 1) return prev;
          return visibleSlideIndices[pos + 1];
        });
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveSlideIndex((prev) => {
          const pos = visibleSlideIndices.indexOf(prev);
          if (pos <= 0) return prev;
          return visibleSlideIndices[pos - 1];
        });
      } else if (event.key === ' ') {
        if (isInteractiveControl) return;
        event.preventDefault();
        handleRevealNextOnCurrentSlide();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeManipulativeId,
    boardToolsOpen,
    handleRevealNextOnCurrentSlide,
    isOutcomeReady,
    isPresenting,
    mobileSidebarOpen,
    optionsOpen,
    visibleSlideIndices,
  ]);

  const handleExportPptx = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportStatus(null);
    try {
      const filename = await exportLessonPptx(effectiveDeck, {
        themeId,
        teachOptions,
      });
      setExportStatus({ kind: 'success', text: `Exported ${filename}` });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to export PowerPoint file.';
      setExportStatus({ kind: 'error', text: `Export failed: ${msg}` });
    } finally {
      setIsExporting(false);
    }
  };

  const isLabOpen = activeManipulativeId !== null;

  const handleJumpToReady = () => {
    onGradeChange(4);
    onStrandChange('ALL');
    onSearchChange('');
    onSelectOutcome('NAN404');
  };

  return (
    <div className="flex min-h-0 flex-1 w-full overflow-hidden">
      {/* Desktop Left Sidebar */}
      {!sidebarCollapsed && (
        <div
          data-testid="desktop-sidebar-panel"
          className="no-print hidden h-full w-[296px] shrink-0 lg:block"
        >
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
      )}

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
          <div className="safe-pb relative z-10 h-full w-[300px] max-w-[85vw] bg-surface-elevated">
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
          onPresentFullscreen={() => {
            setOptionsOpen(false);
            setIsPresenting(true);
          }}
          onExportPptx={handleExportPptx}
          isExporting={isExporting}
          onOpenMobileSidebar={() => {
            setOptionsOpen(false);
            setMobileSidebarOpen(true);
          }}
          onOpenBoardTools={() => {
            setOptionsOpen(false);
            setBoardToolsOpen(true);
          }}
          hasActiveManipulative={isLabOpen}
          sidebarCollapsed={sidebarCollapsed}
          onToggleSidebar={onToggleSidebar}
          teachOptions={teachOptions}
          onTeachOptionsChange={setTeachOptions}
          canPresent={isOutcomeReady}
          optionsOpen={optionsOpen}
          onOptionsOpenChange={setOptionsOpen}
        />

        {/* Centered Responsive 16:9 Slide Stage (or Full-Stage Manipulative Lab / Coming Soon Card) */}
        <main
          className={`relative flex min-h-0 flex-1 flex-col ${
            !isOutcomeReady && !isLabOpen
              ? 'overflow-y-auto px-3 py-6 sm:px-6 lg:py-8'
              : isLabOpen
                ? 'items-center justify-center px-2 py-2 sm:px-3 sm:py-2.5 lg:px-4 lg:py-2.5'
                : 'items-center justify-center px-2.5 py-2.5 sm:px-4 sm:py-4 lg:px-8 lg:py-5'
          }`}
        >
          {exportStatus && !isPresenting && (
            <div
              role="status"
              data-testid="pptx-export-status"
              className={`mb-2.5 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-[13px] font-medium shadow-xs ${
                exportStatus.kind === 'error'
                  ? 'border-red-300 bg-red-50 text-red-900'
                  : 'border-border-strong bg-surface-elevated text-ink'
              }`}
            >
              <span>{exportStatus.text}</span>
              <button
                type="button"
                onClick={() => setExportStatus(null)}
                aria-label="Dismiss export status"
                className="studio-transition ml-1 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded hover:bg-black/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {!isOutcomeReady && !isLabOpen ? (
            <ComingSoonPreview
              outcome={selectedOutcome}
              onJumpToReady={handleJumpToReady}
            />
          ) : (
            <FullscreenPresenter
              active={isPresenting}
              deck={effectiveDeck}
              activeSlideIndex={activeSlideIndex}
              onSelectSlide={setActiveSlideIndex}
              onRevealNextOnCurrentSlide={handleRevealNextOnCurrentSlide}
              revealActionLabel={revealActionLabel}
              onRerollGuided={handleRerollGuided}
              onExit={() => setIsPresenting(false)}
              activeManipulativeId={activeManipulativeId}
              onSelectManipulative={setActiveManipulativeId}
              onOpenBoardTools={() => setBoardToolsOpen(true)}
              boardToolsOpen={boardToolsOpen}
              visibleSlideIndices={visibleSlideIndices}
              boardToolsSlot={
                <BoardToolsPicker
                  open={boardToolsOpen}
                  theme={theme}
                  outcomeCode={selectedOutcome.code}
                  activeManipulativeId={activeManipulativeId}
                  onSelect={setActiveManipulativeId}
                  onClose={() => setBoardToolsOpen(false)}
                />
              }
            >
              {isLabOpen ? (
                <ManipulativeHost
                  manipulativeId={activeManipulativeId}
                  theme={theme}
                  outcomeCode={selectedOutcome.code}
                  onSelectManipulative={setActiveManipulativeId}
                  onBackToSlide={() => setActiveManipulativeId(null)}
                  fill={!isPresenting}
                />
              ) : (
                <SlideCanvas
                  deck={effectiveDeck}
                  slide={currentSlide}
                  theme={theme}
                  editable={!isPresenting}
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
                  slideFont={teachOptions.slideFont}
                  slidePosition={visiblePos + 1}
                  slideTotal={visibleSlideIndices.length}
                />
              )}
            </FullscreenPresenter>
          )}
        </main>

        {/* Collapsible Teacher Speaker Notes Bar (automatically hidden while Manipulative Lab is open or outcome coming soon) */}
        {!isLabOpen && isOutcomeReady && (
          <div
            data-testid="teacher-speaker-notes-bar"
            className="no-print shrink-0 border-t border-border bg-surface px-3 py-1.5 sm:px-4"
          >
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
                    Teacher Speaker Notes (Slide {visiblePos + 1} · Exported to PowerPoint)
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
        )}

        {/* Bottom Slide Filmstrip (automatically hidden while Manipulative Lab is open or outcome coming soon) */}
        {!isLabOpen && isOutcomeReady && (
          <SlideFilmstrip
            deck={effectiveDeck}
            activeSlideIndex={activeSlideIndex}
            onSelectSlide={setActiveSlideIndex}
            theme={theme}
            visibleSlideIndices={visibleSlideIndices}
          />
        )}
      </div>

      {/* Board Tools Modal Picker fallback when Coming Soon view is mounted (otherwise rendered inside FullscreenPresenter rootRef) */}
      {!isOutcomeReady && !isLabOpen && (
        <BoardToolsPicker
          open={boardToolsOpen}
          theme={theme}
          outcomeCode={selectedOutcome.code}
          activeManipulativeId={activeManipulativeId}
          onSelect={setActiveManipulativeId}
          onClose={() => setBoardToolsOpen(false)}
        />
      )}
    </div>
  );
}
