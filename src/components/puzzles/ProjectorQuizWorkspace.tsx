import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Maximize2,
  Menu,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Pause,
  Play,
  Presentation,
  Puzzle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CurriculumUnitId } from '../../engine/curriculumUnits';
import {
  addFullscreenChangeListener,
  exitDocumentFullscreen,
  getFullscreenElement,
  requestElementFullscreen,
} from '../../engine/fullscreen';
import {
  loadSlideThemeId,
  saveSlideThemeId,
  SLIDE_THEME_LIST,
  SLIDE_THEMES,
  type SlideThemeId,
} from '../../engine/lessonDeck';
import {
  getSheetFontFamilyCss,
  SHEET_FONT_OPTIONS,
} from '../../engine/paperOptions';
import { playQuizChime } from '../../engine/projectorAudio';
import {
  applyProjectorQuizEdits,
  createInitialTeams,
  EMPTY_PROJECTOR_QUIZ_EDITS,
  generateDailyBrainteasers,
  generateProjectorQuiz,
  type ProjectorQuizEdits,
  type ProjectorShowMode,
  type QuizRoundCount,
  type TeamScoreEntry,
} from '../../engine/projectorQuiz';
import { exportQuizToPptx } from '../../engine/quizPptxExport';
import type {
  DifficultyTier,
  SheetFontFamily,
} from '../../engine/types';
import {
  ProjectorQuizCanvas,
  type ProjectorStageContent,
} from './ProjectorQuizCanvas';

export type TeamModeOption = 0 | 2 | 3 | 4;

const TIMER_PRESETS = [
  { seconds: 30, label: '30s' },
  { seconds: 60, label: '60s' },
  { seconds: 90, label: '90s' },
  { seconds: 120, label: '2m' },
] as const;

const TIERS: readonly { id: DifficultyTier; label: string }[] = [
  { id: 'support', label: 'Support' },
  { id: 'core', label: 'Core' },
  { id: 'challenge', label: 'Challenge' },
];

function formatTimer(totalSec: number): string {
  const clamped = Math.max(0, totalSec);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export interface ProjectorQuizWorkspaceProps {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  onTierChange: (tier: DifficultyTier) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  onRegenerateSeed: () => void;
  fontFamily: SheetFontFamily;
  schoolName?: string;
  onSwitchToPrintable: () => void;
  onOpenMobileSidebar: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
}

export function ProjectorQuizWorkspace({
  unitId,
  tier,
  onTierChange,
  seed,
  onSeedChange,
  onRegenerateSeed,
  fontFamily: workspaceFont,
  schoolName,
  onSwitchToPrintable,
  onOpenMobileSidebar,
  sidebarCollapsed = false,
  onToggleSidebar,
}: ProjectorQuizWorkspaceProps) {
  const [showMode, setShowMode] = useState<ProjectorShowMode>('unit-quiz');
  const [roundCount, setRoundCount] = useState<QuizRoundCount>(8);
  const [themeId, setThemeId] = useState<SlideThemeId>(() => loadSlideThemeId());
  const [quizFont, setQuizFont] = useState<SheetFontFamily>(workspaceFont);
  const [showOutcomeAndPoints, setShowOutcomeAndPoints] = useState<boolean>(true);
  const [quizEdits, setQuizEdits] = useState<ProjectorQuizEdits>(
    EMPTY_PROJECTOR_QUIZ_EDITS,
  );
  const [kenkenSize, setKenKenSize] = useState<3 | 4>(() =>
    tier === 'support' ? 3 : 4,
  );

  // Persist chosen Studio Theme across sessions and modes
  useEffect(() => {
    saveSlideThemeId(themeId);
  }, [themeId]);

  // Sync font if workspace paperOptions font changes externally
  useEffect(() => {
    setQuizFont(workspaceFont);
  }, [workspaceFont]);

  // Quiz navigation & reveal state
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [onPodium, setOnPodium] = useState<boolean>(false);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [riddleCluesShown, setRiddleCluesShown] = useState<1 | 2 | 3>(1);

  // Classroom Team Scoreboard (default 2 Teams)
  const [teamMode, setTeamMode] = useState<TeamModeOption>(2);
  const [teams, setTeams] = useState<TeamScoreEntry[]>(() =>
    createInitialTeams(2),
  );

  // Countdown Timer (30s, 60s, 90s, 2m)
  const [timerPresetSec, setTimerPresetSec] = useState<number>(60);
  const [remainingSec, setRemainingSec] = useState<number>(60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [fullscreenTimerOpen, setFullscreenTimerOpen] = useState<boolean>(false);

  // Optional Web Audio Sound Chimes (OFF / muted by default!)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  // Toolbar popovers, export, & fullscreen presenter state
  const [optionsOpen, setOptionsOpen] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fsControlsVisible, setFsControlsVisible] = useState<boolean>(true);

  const optionsRef = useRef<HTMLDivElement>(null);
  const fsRootRef = useRef<HTMLDivElement>(null);
  const fsHideTimerRef = useRef<number | null>(null);
  const isHoveringFsBarRef = useRef<boolean>(false);

  const theme = SLIDE_THEMES[themeId];

  const baseQuizSession = useMemo(
    () =>
      generateProjectorQuiz({
        unitId,
        tier,
        roundCount,
        seed,
      }),
    [unitId, tier, roundCount, seed],
  );

  const quizSession = useMemo(
    () => applyProjectorQuizEdits(baseQuizSession, quizEdits),
    [baseQuizSession, quizEdits],
  );

  const hasQuizEdits =
    Object.keys(quizEdits.roundTitles).length > 0 ||
    Object.keys(quizEdits.roundPrompts).length > 0;

  const handleEditRoundTitle = useCallback((roundId: string, nextTitle: string) => {
    setQuizEdits((prev) => ({
      ...prev,
      roundTitles: { ...prev.roundTitles, [roundId]: nextTitle },
    }));
  }, []);

  const handleEditRoundPrompt = useCallback(
    (roundId: string, nextPrompt: string) => {
      setQuizEdits((prev) => ({
        ...prev,
        roundPrompts: { ...prev.roundPrompts, [roundId]: nextPrompt },
      }));
    },
    [],
  );

  const brainteaserDeck = useMemo(
    () =>
      generateDailyBrainteasers({
        unitId,
        tier,
        kenkenSize,
        seed,
      }),
    [unitId, tier, kenkenSize, seed],
  );

  // Reset navigation & inline edits when unit, tier, seed, format, or roundCount changes
  useEffect(() => {
    setActiveIndex(0);
    setOnPodium(false);
    setRevealed(false);
    setRiddleCluesShown(1);
    setExportNotice(null);
    setQuizEdits(EMPTY_PROJECTOR_QUIZ_EDITS);
  }, [unitId, tier, seed, showMode, roundCount]);

  // Close Options popover on outside click / Escape
  useEffect(() => {
    if (!optionsOpen) return;
    const onDown = (e: MouseEvent) => {
      if (optionsRef.current && !optionsRef.current.contains(e.target as Node)) {
        setOptionsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOptionsOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [optionsOpen]);

  // Countdown timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          playQuizChime('timer-done', soundEnabled);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, soundEnabled]);

  const totalItems =
    showMode === 'unit-quiz'
      ? quizSession.rounds.length
      : brainteaserDeck.boards.length;

  const currentStageContent: ProjectorStageContent = useMemo(() => {
    if (showMode === 'brainteaser') {
      const idx = Math.min(activeIndex, brainteaserDeck.boards.length - 1);
      return {
        view: 'brainteaser',
        board: brainteaserDeck.boards[idx],
        boardIndex: idx,
        totalBoards: brainteaserDeck.boards.length,
        unitTitle: brainteaserDeck.unitTitle,
        grade: brainteaserDeck.grade,
      };
    }

    if (onPodium) {
      return {
        view: 'quiz-podium',
        session: quizSession,
        teams,
        teamsEnabled: teamMode !== 0,
      };
    }

    const idx = Math.min(activeIndex, quizSession.rounds.length - 1);
    return {
      view: 'quiz-round',
      round: quizSession.rounds[idx],
      session: quizSession,
    };
  }, [showMode, activeIndex, brainteaserDeck, onPodium, quizSession, teams, teamMode]);

  const isProgressiveRiddleActive =
    (currentStageContent.view === 'quiz-round' &&
      currentStageContent.round.kind === 'progressive-riddle') ||
    (currentStageContent.view === 'brainteaser' &&
      currentStageContent.board.kind === 'progressive-riddle');

  const isInteractiveBoardActive =
    currentStageContent.view === 'brainteaser' &&
    (currentStageContent.board.kind === 'interactive-kenken' ||
      currentStageContent.board.kind === 'interactive-pyramid-balance');

  const goToIndex = useCallback((idx: number) => {
    setOnPodium(false);
    setActiveIndex(idx);
    setRevealed(false);
    setRiddleCluesShown(1);
  }, []);

  const handleOpenPodium = useCallback(() => {
    setOnPodium(true);
    setRevealed(false);
    playQuizChime('podium', soundEnabled);
  }, [soundEnabled]);

  const handlePrev = useCallback(() => {
    if (showMode === 'unit-quiz' && onPodium) {
      goToIndex(quizSession.rounds.length - 1);
      return;
    }
    if (activeIndex > 0) {
      goToIndex(activeIndex - 1);
    }
  }, [showMode, onPodium, activeIndex, quizSession.rounds.length, goToIndex]);

  const handleNext = useCallback(() => {
    if (showMode === 'unit-quiz') {
      if (onPodium) return;
      if (activeIndex < quizSession.rounds.length - 1) {
        goToIndex(activeIndex + 1);
      } else {
        handleOpenPodium();
      }
      return;
    }
    if (activeIndex < brainteaserDeck.boards.length - 1) {
      goToIndex(activeIndex + 1);
    }
  }, [
    showMode,
    onPodium,
    activeIndex,
    quizSession.rounds.length,
    brainteaserDeck.boards.length,
    goToIndex,
    handleOpenPodium,
  ]);

  const handleRevealNext = useCallback(() => {
    if (onPodium || isInteractiveBoardActive) return;

    if (isProgressiveRiddleActive && !revealed) {
      if (riddleCluesShown < 3) {
        setRiddleCluesShown((prev) => (prev < 3 ? ((prev + 1) as 1 | 2 | 3) : 3));
        playQuizChime('clue', soundEnabled);
        return;
      }
      setRevealed(true);
      playQuizChime('reveal', soundEnabled);
      return;
    }

    if (!revealed) {
      setRevealed(true);
      playQuizChime('reveal', soundEnabled);
    }
  }, [
    onPodium,
    isInteractiveBoardActive,
    isProgressiveRiddleActive,
    revealed,
    riddleCluesShown,
    soundEnabled,
  ]);

  const handleToggleReveal = useCallback(() => {
    if (onPodium || isInteractiveBoardActive) return;
    setRevealed((prev) => {
      const next = !prev;
      if (next) playQuizChime('reveal', soundEnabled);
      return next;
    });
  }, [onPodium, isInteractiveBoardActive, soundEnabled]);

  // Team controls
  const handleTeamModeChange = (nextMode: TeamModeOption) => {
    setTeamMode(nextMode);
    if (nextMode === 0) return;
    setTeams((prev) => {
      const defaults = createInitialTeams(nextMode);
      return defaults.map((def, idx) =>
        prev[idx] ? { ...def, name: prev[idx].name, score: prev[idx].score } : def,
      );
    });
  };

  const handleAdjustTeamScore = (teamId: string, delta: number) => {
    setTeams((prev) =>
      prev.map((t) =>
        t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t,
      ),
    );
    if (delta > 0) {
      playQuizChime('score', soundEnabled);
    }
  };

  const handleRenameTeam = (teamId: string, nextName: string) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === teamId ? { ...t, name: nextName } : t)),
    );
  };

  const handleResetScores = () => {
    setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })));
  };

  // Timer controls
  const handleSelectTimerPreset = (sec: number) => {
    setTimerRunning(false);
    setTimerPresetSec(sec);
    setRemainingSec(sec);
  };

  const handleToggleTimerRun = useCallback(() => {
    if (remainingSec === 0) {
      setRemainingSec(timerPresetSec);
      setTimerRunning(true);
      return;
    }
    setTimerRunning((prev) => !prev);
  }, [remainingSec, timerPresetSec]);

  const handleResetTimer = () => {
    setTimerRunning(false);
    setRemainingSec(timerPresetSec);
  };

  // Play Again with new seed (from Podium)
  const handlePlayAgainNewSeed = () => {
    handleResetScores();
    onRegenerateSeed();
    setOnPodium(false);
    setActiveIndex(0);
    setRevealed(false);
    setRiddleCluesShown(1);
  };

  // Export Quiz (.pptx)
  const handleExportPptx = async () => {
    if (isExporting) return;
    setIsExporting(true);
    setExportNotice(null);
    try {
      const filename = await exportQuizToPptx(quizSession, {
        themeId,
        fontFamily: quizFont,
        schoolName,
        showOutcomeAndPoints,
      });
      setExportNotice(`Downloaded ${filename}`);
    } catch {
      setExportNotice('Could not export .pptx — please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  // Fullscreen management
  const scheduleFsAutoHide = useCallback(() => {
    setFsControlsVisible(true);
    if (fsHideTimerRef.current !== null) {
      window.clearTimeout(fsHideTimerRef.current);
    }
    fsHideTimerRef.current = window.setTimeout(() => {
      if (!isHoveringFsBarRef.current) {
        setFsControlsVisible(false);
      }
    }, 3400);
  }, []);

  const handleExitFullscreen = useCallback(() => {
    exitDocumentFullscreen();
    setIsFullscreen(false);
    setFullscreenTimerOpen(false);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    let enteredNative = false;
    void requestElementFullscreen(fsRootRef.current).then((ok) => {
      if (ok || getFullscreenElement()) {
        enteredNative = true;
      }
    });
    const onFsChange = () => {
      if (getFullscreenElement()) {
        enteredNative = true;
      } else if (enteredNative) {
        setIsFullscreen(false);
      }
    };
    const removeFsListener = addFullscreenChangeListener(onFsChange);
    scheduleFsAutoHide();
    return () => {
      removeFsListener();
      if (fsHideTimerRef.current !== null) {
        window.clearTimeout(fsHideTimerRef.current);
      }
    };
  }, [isFullscreen, scheduleFsAutoHide]);

  // Global keyboard shortcuts (Active in both Fullscreen & Workspace; guarded against inputs)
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

      if (isFullscreen) {
        scheduleFsAutoHide();
      }

      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        handleNext();
        return;
      }

      if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        handlePrev();
        return;
      }

      if (event.key === ' ' && !isInteractiveBoardActive && !onPodium) {
        event.preventDefault();
        handleRevealNext();
        return;
      }

      if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        if (isFullscreen) {
          setFullscreenTimerOpen((prev) => !prev);
        } else {
          handleToggleTimerRun();
        }
        return;
      }

      if (event.key === 'Escape' && isFullscreen) {
        event.preventDefault();
        handleExitFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isFullscreen,
    isInteractiveBoardActive,
    onPodium,
    handleNext,
    handlePrev,
    handleRevealNext,
    handleToggleTimerRun,
    handleExitFullscreen,
    scheduleFsAutoHide,
  ]);

  const revealCtaLabel = onPodium
    ? 'Quiz Complete'
    : isInteractiveBoardActive
      ? 'Interactive Board'
      : revealed
        ? 'Hide Answer'
        : isProgressiveRiddleActive && riddleCluesShown < 3
          ? `Reveal Clue ${riddleCluesShown + 1}`
          : 'Reveal Answer';

  const canPrev = onPodium || activeIndex > 0;
  const canNext =
    showMode === 'unit-quiz' ? !onPodium : activeIndex < totalItems - 1;

  return (
    <div
      data-testid="projector-quiz-workspace"
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-stage"
    >
      {/* Top Toolbar (mirrors PuzzlesTopActionBar height & anchors the Printable|Projector toggle) */}
      <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-3">
        <div className="flex flex-wrap items-center justify-between gap-1.5 2xl:flex-nowrap">
          {/* Mobile Units Drawer Trigger */}
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            aria-label="Open curriculum units menu"
            className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:border-border-strong lg:hidden"
          >
            <Menu className="h-4 w-4" />
            <span>Units</span>
          </button>

          {/* Desktop Sidebar Collapse Toggle */}
          {onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label={sidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
              aria-pressed={sidebarCollapsed}
              title={sidebarCollapsed ? 'Show units sidebar' : 'Hide units sidebar'}
              className="studio-transition hidden shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1 text-[12.5px] font-medium text-ink hover:border-border-strong lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          {/* Segmented Sub-Mode Toggle: Printable Puzzles | Projector Quiz */}
          <div
            role="tablist"
            aria-label="Puzzles mode"
            className="inline-flex shrink-0 rounded-lg border border-border-strong bg-surface p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={false}
              data-testid="puzzles-mode-printable"
              onClick={onSwitchToPrintable}
              className="studio-transition inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap text-ink-muted hover:text-ink sm:text-[12px]"
            >
              <Puzzle className="h-3.5 w-3.5 shrink-0" />
              <span>Printable Puzzles</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={true}
              data-testid="puzzles-mode-projector"
              className="studio-transition inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap text-white shadow-xs sm:text-[12px]"
            >
              <Presentation className="h-3.5 w-3.5 shrink-0" />
              <span>Projector Quiz</span>
            </button>
          </div>

          {/* Projector Format Toggle: Unit Quiz Show | Daily Brainteaser */}
          <div
            role="tablist"
            aria-label="Projector format"
            className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={showMode === 'unit-quiz'}
              data-testid="projector-format-unit-quiz"
              onClick={() => setShowMode('unit-quiz')}
              className={`studio-transition rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap sm:text-[12px] ${
                showMode === 'unit-quiz'
                  ? 'bg-ink text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Unit Quiz
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={showMode === 'brainteaser'}
              data-testid="projector-format-brainteaser"
              onClick={() => setShowMode('brainteaser')}
              className={`studio-transition rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap sm:text-[12px] ${
                showMode === 'brainteaser'
                  ? 'bg-ink text-white'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Brainteasers
            </button>
          </div>

          {/* Projector Theme Selector: 4 Curated Studio Themes */}
          <div
            role="radiogroup"
            aria-label="Projector theme"
            className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
          >
            {SLIDE_THEME_LIST.map((t) => {
              const active = themeId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`projector-theme-${t.id}`}
                  title={t.label}
                  onClick={() => setThemeId(t.id)}
                  className={`studio-transition inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[11.5px] font-medium whitespace-nowrap sm:px-2 sm:text-[12px] ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="inline-block h-2 w-2 shrink-0 rounded-full border"
                    style={{
                      backgroundColor: t.swatchBg,
                      borderColor: t.swatchAccent,
                      boxShadow: `inset 0 0 0 1.5px ${t.swatchAccent}`,
                    }}
                  />
                  <span className="2xl:hidden">{t.compactLabel}</span>
                  <span className="hidden 2xl:inline">{t.shortLabel}</span>
                </button>
              );
            })}
          </div>

          {/* Quiz Options Popover (Tier, Rounds, Teams, Font, Seed) */}
          <div ref={optionsRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-haspopup="dialog"
              aria-label="Quiz Options"
              data-testid="projector-options-btn"
              className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[12px] font-medium whitespace-nowrap ${
                optionsOpen
                  ? 'border-accent/50 bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink hover:border-border-strong'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>Options</span>
              <ChevronDown
                className={`studio-transition hidden h-3.5 w-3.5 shrink-0 2xl:block ${
                  optionsOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {optionsOpen && (
              <>
                <div
                  aria-hidden="true"
                  onClick={() => setOptionsOpen(false)}
                  className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
                />
                <div
                  role="dialog"
                  aria-label="Projector quiz options"
                  className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3.5 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[292px] sm:pb-3.5 sm:shadow-lg"
                >
                  <div className="space-y-3.5">
                    {/* Difficulty Tier */}
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                        Difficulty Tier
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Quiz difficulty"
                        className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {TIERS.map((item) => {
                          const active = tier === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => onTierChange(item.id)}
                              className={`studio-transition rounded-md py-1 text-[12px] font-semibold ${
                                active
                                  ? 'bg-ink text-white'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {item.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Round Count (8 or 12) */}
                    <div className="border-t border-border pt-2.5">
                      <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                        Unit Quiz Length
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Quiz round count"
                        className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {([8, 12] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            role="radio"
                            aria-checked={roundCount === cnt}
                            onClick={() => setRoundCount(cnt)}
                            className={`studio-transition tabular-nums rounded-md py-1 text-[12px] font-semibold ${
                              roundCount === cnt
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {cnt} Rounds
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Classroom Teams */}
                    <div className="border-t border-border pt-2.5">
                      <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                        Classroom Scoreboard
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Team count"
                        className="grid grid-cols-4 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {(
                          [
                            { count: 0 as const, label: 'Off' },
                            { count: 2 as const, label: '2' },
                            { count: 3 as const, label: '3' },
                            { count: 4 as const, label: '4' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.count}
                            type="button"
                            role="radio"
                            aria-checked={teamMode === opt.count}
                            onClick={() => handleTeamModeChange(opt.count)}
                            className={`studio-transition rounded-md py-1 text-[12px] font-semibold ${
                              teamMode === opt.count
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Projector & PPTX Font */}
                    <div className="border-t border-border pt-2.5">
                      <label
                        htmlFor="projector-font-select"
                        className="mb-1.5 block text-[12px] font-semibold text-ink-muted"
                      >
                        Board &amp; PPTX Font
                      </label>
                      <select
                        id="projector-font-select"
                        value={quizFont}
                        onChange={(e) =>
                          setQuizFont(e.target.value as SheetFontFamily)
                        }
                        style={{ fontFamily: getSheetFontFamilyCss(quizFont) }}
                        className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
                      >
                        {SHEET_FONT_OPTIONS.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Show Outcome Code & Points Badge */}
                    <div className="border-t border-border pt-2.5">
                      <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-[12.5px] text-ink hover:bg-surface select-none">
                        <input
                          type="checkbox"
                          checked={showOutcomeAndPoints}
                          onChange={() => setShowOutcomeAndPoints((v) => !v)}
                          data-testid="projector-toggle-outcome-badge"
                          className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                        />
                        <span>Show Outcome Code / Points Badge</span>
                      </label>
                    </div>

                    {/* Quiz Seed */}
                    <div className="border-t border-border pt-2.5">
                      <label
                        htmlFor="projector-seed-input"
                        className="mb-1.5 block text-[12px] font-semibold text-ink-muted"
                      >
                        Quiz Seed
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="projector-seed-input"
                          type="text"
                          value={seed}
                          onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
                          maxLength={12}
                          spellCheck={false}
                          className="tabular-nums min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[12.5px] font-semibold text-ink focus:border-accent focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={onRegenerateSeed}
                          className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1 text-[12px] font-semibold text-ink hover:border-border-strong"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          <span>New</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Reset Inline Edits Button */}
          {hasQuizEdits && (
            <button
              type="button"
              data-testid="projector-reset-edits-btn"
              onClick={() => setQuizEdits(EMPTY_PROJECTOR_QUIZ_EDITS)}
              className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[11.5px] font-medium text-ink-muted hover:border-border-strong hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Edits</span>
            </button>
          )}

          {/* Quick New Seed Button */}
          <button
            type="button"
            onClick={onRegenerateSeed}
            title="Generate a fresh quiz seed"
            aria-label="New quiz seed"
            className="studio-transition inline-flex shrink-0 items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-ink hover:border-border-strong"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>

          {/* Export Quiz (.pptx) + Present Fullscreen */}
          <div className="flex shrink-0 items-center gap-1.5 lg:ml-auto">
            <button
              type="button"
              data-testid="export-quiz-pptx-btn"
              onClick={handleExportPptx}
              disabled={isExporting}
              aria-label="Export Quiz (.pptx)"
              title={`Export ${quizSession.roundCount}-round Unit Quiz to PowerPoint (.pptx)`}
              className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border-strong bg-surface px-2 py-1.5 text-[12px] font-semibold whitespace-nowrap text-ink hover:border-accent hover:text-accent disabled:opacity-55 sm:py-1 sm:text-[12px] 2xl:gap-1.5 2xl:px-2.5"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="h-3.5 w-3.5" />
              )}
              <span className="2xl:hidden">PPTX</span>
              <span className="hidden 2xl:inline">Export .pptx</span>
            </button>

            <button
              type="button"
              data-testid="projector-present-btn"
              onClick={() => setIsFullscreen(true)}
              className="studio-transition inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap text-white hover:bg-accent-hover sm:py-1 sm:text-[12px] 2xl:gap-1.5 2xl:px-3"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Present</span>
            </button>
          </div>
        </div>
      </header>

      {/* Export confirmation toast bar (transient, non-blocking) */}
      {exportNotice && (
        <div
          data-testid="quiz-export-notice"
          className="no-print flex items-center justify-between border-b border-ready/25 bg-ready-bg px-4 py-1.5 text-[12.5px] font-semibold text-ready"
        >
          <span className="truncate">{exportNotice}</span>
          <button
            type="button"
            onClick={() => setExportNotice(null)}
            aria-label="Dismiss export notice"
            className="rounded p-0.5 hover:bg-ready/10"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Classroom Team Scoreboard Strip (Collapsible Off | 2 | 3 | 4 Teams) */}
      <section
        aria-label="Classroom team scoreboard"
        data-testid="team-scoreboard-strip"
        className="no-print border-b border-border bg-surface px-3 py-2 sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-ink">
              <Users className="h-3.5 w-3.5 text-accent" />
              <span>Teams</span>
            </span>
            <div
              role="radiogroup"
              aria-label="Classroom teams mode"
              className="inline-flex rounded-lg border border-border bg-surface-elevated p-0.5"
            >
              {(
                [
                  { count: 0 as const, label: 'Off' },
                  { count: 2 as const, label: '2 Teams' },
                  { count: 3 as const, label: '3 Teams' },
                  { count: 4 as const, label: '4 Teams' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.count}
                  type="button"
                  role="radio"
                  aria-checked={teamMode === opt.count}
                  data-testid={`team-mode-${opt.count}`}
                  onClick={() => handleTeamModeChange(opt.count)}
                  className={`studio-transition rounded-md px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${
                    teamMode === opt.count
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {teamMode !== 0 && (
            <button
              type="button"
              data-testid="reset-team-scores-btn"
              onClick={handleResetScores}
              className="studio-transition inline-flex items-center gap-1 rounded-md border border-border bg-surface-elevated px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted hover:border-border-strong hover:text-ink"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Scores</span>
            </button>
          )}
        </div>

        {teamMode !== 0 && (
          <div
            className={`mt-2 grid gap-2 ${
              teamMode === 2
                ? 'grid-cols-1 sm:grid-cols-2'
                : teamMode === 3
                  ? 'grid-cols-1 sm:grid-cols-3'
                  : 'grid-cols-2 lg:grid-cols-4'
            }`}
          >
            {teams.map((team, idx) => (
              <div
                key={team.id}
                data-testid={`team-card-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated px-2.5 py-1.5 shadow-2xs"
                style={{ borderLeftWidth: '4px', borderLeftColor: team.accentHex }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="text"
                    value={team.name}
                    onChange={(e) => handleRenameTeam(team.id, e.target.value)}
                    aria-label={`Team ${idx + 1} name`}
                    maxLength={22}
                    className="min-w-0 flex-1 truncate rounded px-1 py-0.5 text-[12.5px] font-bold text-ink hover:bg-surface focus:bg-surface focus:outline-none focus:ring-1 focus:ring-accent"
                  />
                  <span
                    data-testid={`team-score-${idx}`}
                    className="tabular-nums shrink-0 rounded-md px-2 py-0.5 text-[15px] font-extrabold text-white"
                    style={{ backgroundColor: team.accentHex }}
                  >
                    {team.score}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {([1, 2, 3] as const).map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      data-testid={`team-${idx}-add-${pts}`}
                      onClick={() => handleAdjustTeamScore(team.id, pts)}
                      className="studio-transition tabular-nums rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11.5px] font-bold text-ink hover:border-accent hover:bg-accent-soft hover:text-accent"
                    >
                      +{pts}
                    </button>
                  ))}
                  <button
                    type="button"
                    data-testid={`team-${idx}-sub-1`}
                    onClick={() => handleAdjustTeamScore(team.id, -1)}
                    aria-label={`Subtract 1 point from ${team.name}`}
                    className="studio-transition tabular-nums rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11.5px] font-semibold text-ink-muted hover:border-border-strong hover:text-ink"
                  >
                    −1
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Live 16:9 Scaled Projector Canvas Stage */}
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-2.5 sm:p-4">
        <ProjectorQuizCanvas
          content={currentStageContent}
          theme={theme}
          fontFamily={quizFont}
          revealed={revealed}
          riddleCluesShown={riddleCluesShown}
          onRevealNext={handleRevealNext}
          onToggleReveal={handleToggleReveal}
          onPlayAgainNewSeed={handlePlayAgainNewSeed}
          onReviewRounds={() => goToIndex(0)}
          kenkenSize={kenkenSize}
          onKenKenSizeChange={setKenKenSize}
          editable
          showOutcomeAndPoints={showOutcomeAndPoints}
          onEditRoundTitle={handleEditRoundTitle}
          onEditRoundPrompt={handleEditRoundPrompt}
        />
      </main>

      {/* Bottom Classroom Control Dock: Countdown Timer + Sound + Round Navigator */}
      <footer className="no-print safe-pb-bar border-t border-border bg-surface-elevated px-3 pt-2 sm:px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left: Classroom Countdown Timer + Optional Web Audio Chimes (OFF Default) */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1">
              <Timer
                className={`h-3.5 w-3.5 shrink-0 ${
                  remainingSec === 0 ? 'text-amber-600' : 'text-accent'
                }`}
              />
              <span
                data-testid="projector-timer-display"
                className={`tabular-nums text-[13.5px] font-extrabold ${
                  remainingSec === 0 ? 'text-amber-700' : 'text-ink'
                }`}
              >
                {formatTimer(remainingSec)}
              </span>

              <div className="hidden items-center gap-0.5 border-l border-border pl-1.5 sm:inline-flex">
                {TIMER_PRESETS.map((p) => (
                  <button
                    key={p.seconds}
                    type="button"
                    onClick={() => handleSelectTimerPreset(p.seconds)}
                    className={`studio-transition tabular-nums rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      timerPresetSec === p.seconds
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="projector-timer-toggle"
                onClick={handleToggleTimerRun}
                aria-label={timerRunning ? 'Pause timer' : 'Start timer'}
                className="studio-transition inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-[11.5px] font-semibold text-white hover:bg-accent-hover"
              >
                {timerRunning ? (
                  <Pause className="h-3 w-3" />
                ) : (
                  <Play className="h-3 w-3" />
                )}
                <span>{timerRunning ? 'Pause' : 'Start'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetTimer}
                aria-label="Reset countdown timer"
                className="studio-transition rounded-md p-1 text-ink-muted hover:bg-stage hover:text-ink"
              >
                <RotateCcw className="h-3 w-3" />
              </button>
            </div>

            <button
              type="button"
              data-testid="projector-sound-toggle"
              aria-pressed={soundEnabled}
              onClick={() => setSoundEnabled((v) => !v)}
              title={
                soundEnabled
                  ? 'Classroom chimes ON (click to mute)'
                  : 'Classroom chimes muted (click to enable)'
              }
              className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[12px] font-semibold ${
                soundEnabled
                  ? 'border-accent/50 bg-accent-soft text-accent'
                  : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
              }`}
            >
              {soundEnabled ? (
                <Volume2 className="h-3.5 w-3.5" />
              ) : (
                <VolumeX className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? 'Chimes On' : 'Muted'}
              </span>
            </button>
          </div>

          {/* Center: Round / Board Stepper Pills */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-testid="projector-prev-btn"
              onClick={handlePrev}
              disabled={!canPrev}
              aria-label="Previous round"
              className="studio-transition inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-semibold text-ink hover:border-border-strong disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>

            {showMode === 'unit-quiz' ? (
              <div className="hidden items-center gap-1 md:inline-flex">
                {quizSession.rounds.map((r, idx) => {
                  const active = !onPodium && activeIndex === idx;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      data-testid={`round-pill-${r.roundNumber}`}
                      onClick={() => goToIndex(idx)}
                      title={`Round ${r.roundNumber}: ${r.badgeLabel} (${r.outcomeCode})`}
                      className={`studio-transition tabular-nums flex h-7 min-w-[26px] items-center justify-center rounded-md border px-1.5 text-[11.5px] font-bold ${
                        active
                          ? 'border-accent bg-accent text-white'
                          : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                      }`}
                    >
                      {r.roundNumber}
                    </button>
                  );
                })}
                <button
                  type="button"
                  data-testid="round-pill-podium"
                  onClick={handleOpenPodium}
                  title="End-of-Quiz Podium & NIE Indicator Coverage"
                  className={`studio-transition inline-flex h-7 items-center gap-1 rounded-md border px-2 text-[11.5px] font-bold ${
                    onPodium
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                  }`}
                >
                  <Trophy className="h-3 w-3" />
                  <span>Podium</span>
                </button>
              </div>
            ) : (
              <div className="hidden items-center gap-1 md:inline-flex">
                {brainteaserDeck.boards.map((b, idx) => {
                  const active = activeIndex === idx;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      data-testid={`brainteaser-tab-${b.kind}`}
                      onClick={() => goToIndex(idx)}
                      className={`studio-transition rounded-md border px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap ${
                        active
                          ? 'border-accent bg-accent text-white'
                          : 'border-border bg-surface text-ink-muted hover:border-border-strong hover:text-ink'
                      }`}
                    >
                      {b.shortLabel}
                    </button>
                  );
                })}
              </div>
            )}

            <span className="tabular-nums px-1.5 text-[12px] font-semibold text-ink-muted md:hidden">
              {onPodium ? 'Podium' : `${activeIndex + 1} / ${totalItems}`}
            </span>

            <button
              type="button"
              data-testid="projector-next-btn"
              onClick={handleNext}
              disabled={!canNext}
              aria-label="Next round"
              className="studio-transition inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-semibold text-ink hover:border-border-strong disabled:opacity-40"
            >
              <span>
                {showMode === 'unit-quiz' &&
                !onPodium &&
                activeIndex === totalItems - 1
                  ? 'Podium'
                  : 'Next'}
              </span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Right: Contextual Reveal Button */}
          {!onPodium && !isInteractiveBoardActive && (
            <button
              type="button"
              data-testid="projector-dock-reveal-btn"
              onClick={revealed ? handleToggleReveal : handleRevealNext}
              className={`studio-transition inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[12px] font-semibold whitespace-nowrap ${
                revealed
                  ? 'border border-ready/40 bg-ready-bg text-ready'
                  : 'bg-ink text-white hover:bg-ink/90'
              }`}
            >
              {revealed ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{revealCtaLabel}</span>
            </button>
          )}
        </div>
      </footer>

      {/* =================================================================== */}
      {/* FULLSCREEN PRESENTER OVERLAY (1-PC Projector / Smartboard Mode)     */}
      {/* =================================================================== */}
      {isFullscreen && (
        <div
          ref={fsRootRef}
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen projector quiz presenter"
          data-testid="projector-fullscreen-overlay"
          onMouseMove={scheduleFsAutoHide}
          onPointerDown={scheduleFsAutoHide}
          className="fullscreen-viewport-overlay fixed inset-0 z-50 flex h-dvh w-dvw flex-col bg-[#06111C] p-3 sm:p-5"
        >
          {/* Optional Compact Live Team Scoreboard Bar in Fullscreen */}
          {teamMode !== 0 && (
            <div className="mb-2.5 flex shrink-0 flex-wrap items-center justify-center gap-2">
              {teams.map((team) => (
                <div
                  key={team.id}
                  className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#0F2437]/92 px-3 py-1.5 text-white backdrop-blur-md"
                  style={{ borderLeftWidth: '4px', borderLeftColor: team.accentHex }}
                >
                  <span className="text-[13px] font-bold">{team.name}</span>
                  <span
                    className="tabular-nums rounded-md px-2 py-0.5 text-[15px] font-extrabold text-white"
                    style={{ backgroundColor: team.accentHex }}
                  >
                    {team.score}
                  </span>
                  <div className="flex items-center gap-1">
                    {([1, 2, 3] as const).map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        onClick={() => handleAdjustTeamScore(team.id, pts)}
                        className="studio-transition tabular-nums rounded bg-white/10 px-1.5 py-0.5 text-[11.5px] font-bold text-white hover:bg-white/25"
                      >
                        +{pts}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleAdjustTeamScore(team.id, -1)}
                      className="studio-transition tabular-nums rounded bg-white/10 px-1.5 py-0.5 text-[11.5px] font-semibold text-[#B8C7D6] hover:bg-white/20"
                    >
                      −1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Main Full-Bleed Scaled 16:9 Stage */}
          <div className="min-h-0 flex-1 w-full">
            <ProjectorQuizCanvas
              content={currentStageContent}
              theme={theme}
              fontFamily={quizFont}
              revealed={revealed}
              riddleCluesShown={riddleCluesShown}
              onRevealNext={handleRevealNext}
              onToggleReveal={handleToggleReveal}
              onPlayAgainNewSeed={handlePlayAgainNewSeed}
              onReviewRounds={() => goToIndex(0)}
              kenkenSize={kenkenSize}
              onKenKenSizeChange={setKenKenSize}
              editable={false}
              showOutcomeAndPoints={showOutcomeAndPoints}
            />
          </div>

          {/* Floating Quiz Countdown Timer Overlay (T shortcut) */}
          {fullscreenTimerOpen && (
            <div
              data-testid="fullscreen-quiz-timer"
              className="fixed top-6 right-6 z-50 w-[308px] rounded-xl border border-[#2A4967] bg-[#0F2437]/95 p-4 text-white shadow-2xl backdrop-blur-md"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#B8C7D6]">
                  <Timer className="h-4 w-4 text-[#56B4E9]" />
                  <span>Quiz Timer</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFullscreenTimerOpen(false)}
                  aria-label="Close timer"
                  className="rounded p-1 text-[#B8C7D6] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p
                className={`tabular-nums mt-2 text-[42px] font-extrabold leading-none ${
                  remainingSec === 0 ? 'text-[#FDBA74]' : 'text-white'
                }`}
              >
                {formatTimer(remainingSec)}
              </p>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-white/15 bg-white/5 p-0.5">
                  {TIMER_PRESETS.map((p) => (
                    <button
                      key={p.seconds}
                      type="button"
                      onClick={() => handleSelectTimerPreset(p.seconds)}
                      className={`tabular-nums rounded-md px-2 py-1 text-[12px] font-semibold ${
                        timerPresetSec === p.seconds
                          ? 'bg-[#56B4E9] text-[#0B1928]'
                          : 'text-[#B8C7D6] hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleToggleTimerRun}
                    className="rounded-lg bg-[#56B4E9] px-3 py-1.5 text-[12.5px] font-bold text-[#0B1928]"
                  >
                    {timerRunning ? 'Pause' : 'Start'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    aria-label="Reset timer"
                    className="rounded-lg border border-white/15 p-1.5 text-[#B8C7D6] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Auto-Hiding Floating Bottom Presenter Bar */}
          <div
            onMouseEnter={() => {
              isHoveringFsBarRef.current = true;
              setFsControlsVisible(true);
            }}
            onMouseLeave={() => {
              isHoveringFsBarRef.current = false;
              scheduleFsAutoHide();
            }}
            className={`studio-transition safe-bottom-floating fixed left-1/2 z-50 flex max-w-[calc(100dvw-1.5rem)] -translate-x-1/2 items-center gap-2 overflow-x-auto rounded-2xl border border-white/15 bg-[#0F2437]/92 px-3 py-2 text-white shadow-2xl backdrop-blur-md ${
              fsControlsVisible
                ? 'translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-3 opacity-0'
            }`}
          >
            <button
              type="button"
              onClick={handlePrev}
              disabled={!canPrev}
              className="studio-transition inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Prev</span>
            </button>

            <span className="tabular-nums px-2 text-[13px] font-semibold text-[#B8C7D6]">
              {onPodium ? 'Podium' : `${activeIndex + 1} / ${totalItems}`}
            </span>

            <button
              type="button"
              onClick={handleNext}
              disabled={!canNext}
              className="studio-transition inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-white/10 disabled:opacity-35"
            >
              <span>Next</span>
              <ChevronRight className="h-4 w-4" />
            </button>

            {!onPodium && !isInteractiveBoardActive && (
              <>
                <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/15" />
                <button
                  type="button"
                  onClick={revealed ? handleToggleReveal : handleRevealNext}
                  className="studio-transition inline-flex items-center gap-1.5 rounded-xl bg-[#0E6BA8] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#147FC4]"
                >
                  {revealed ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                  <span>{revealCtaLabel}</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setFullscreenTimerOpen((v) => !v)}
              aria-pressed={fullscreenTimerOpen}
              className={`studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[13px] font-medium ${
                fullscreenTimerOpen
                  ? 'border-[#56B4E9] bg-[#56B4E9]/20 text-[#56B4E9]'
                  : 'border-white/15 text-white hover:bg-white/10'
              }`}
            >
              <Timer className="h-3.5 w-3.5" />
              <span>Timer</span>
            </button>

            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              aria-label={soundEnabled ? 'Mute chimes' : 'Enable chimes'}
              className="studio-transition rounded-xl border border-white/15 p-1.5 text-white hover:bg-white/10"
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-[#56B4E9]" />
              ) : (
                <VolumeX className="h-4 w-4 text-[#B8C7D6]" />
              )}
            </button>

            <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/15" />

            <button
              type="button"
              data-testid="projector-exit-fullscreen-btn"
              onClick={handleExitFullscreen}
              className="studio-transition inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] font-medium text-[#B8C7D6] hover:bg-white/10 hover:text-white"
            >
              <Minimize2 className="h-4 w-4" />
              <span>Exit</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
