import {
  Check,
  ChevronDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Presentation,
  Printer,
  Puzzle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useFixedPopoverPosition } from './useFixedPopoverPosition';
import {
  getSheetFontFamilyCss,
  SHEET_FONT_OPTIONS,
} from '../../engine/paperOptions';
import {
  countActivePuzzlePaperCustomizations,
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type { KenKenSize } from '../../engine/puzzles/kenkenGenerator';
import type { LoopCardCount } from '../../engine/puzzles/loopCardsGenerator';
import type { MazeGridSize } from '../../engine/puzzles/mazeGenerator';
import {
  MOSAIC_ARTWORKS,
  type MosaicArtworkId,
} from '../../engine/puzzles/mosaicArtworks';
import type { MosaicGridSize } from '../../engine/puzzles/mosaicGenerator';
import type { TarsiaSize } from '../../engine/puzzles/tarsiaGenerator';
import type { DifficultyTier, SheetFontFamily } from '../../engine/types';

export type PuzzleTypeId =
  | 'tarsia'
  | 'mosaic'
  | 'maze'
  | 'riddles'
  | 'kenken'
  | 'cross-number'
  | 'loop-cards'
  | 'codebreaker'
  | 'pyramid-balance';

export interface PuzzlesTopActionBarProps {
  puzzleType: PuzzleTypeId;
  onPuzzleTypeChange: (type: PuzzleTypeId) => void;
  tier: DifficultyTier;
  onTierChange: (tier: DifficultyTier) => void;
  tarsiaSize: TarsiaSize;
  onTarsiaSizeChange: (size: TarsiaSize) => void;
  tarsiaUnscrambled: boolean;
  onToggleTarsiaUnscrambled: () => void;
  tarsiaDecoys: boolean;
  onToggleTarsiaDecoys: () => void;
  mosaicGrid: MosaicGridSize;
  onMosaicGridChange: (grid: MosaicGridSize) => void;
  mosaicArtwork: MosaicArtworkId | 'auto';
  onMosaicArtworkChange: (art: MosaicArtworkId | 'auto') => void;
  mazeGrid: MazeGridSize;
  onMazeGridChange: (grid: MazeGridSize) => void;
  kenkenSize: KenKenSize;
  onKenkenSizeChange: (size: KenKenSize) => void;
  loopCardCount: LoopCardCount;
  onLoopCardCountChange: (count: LoopCardCount) => void;
  seed: string;
  onSeedChange: (seed: string) => void;
  onRegenerateSeed: () => void;
  includeAnswerKey: boolean;
  onToggleAnswerKey: () => void;
  onPrint: () => void;
  onOpenMobileSidebar: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  onSwitchToProjector?: () => void;
  puzzlePaperOptions?: PuzzlePaperOptions;
  onPuzzlePaperOptionsChange?: (
    updater: (prev: PuzzlePaperOptions) => PuzzlePaperOptions,
  ) => void;
  hasPrintableEdits?: boolean;
  onResetPrintableEdits?: () => void;
}

interface PuzzleCatalogEntry {
  id: PuzzleTypeId;
  label: string;
  shortLabel: string;
  description: string;
}

const PUZZLE_GROUPS: readonly {
  groupLabel: string;
  items: readonly PuzzleCatalogEntry[];
}[] = [
  {
    groupLabel: 'Hands-On & Cut-Out',
    items: [
      {
        id: 'tarsia',
        label: 'Tarsia Jigsaw',
        shortLabel: 'Tarsia Jigsaw',
        description: 'Triangle edge-matching jigsaw (A4 Landscape)',
      },
      {
        id: 'mosaic',
        label: 'Picture Mosaic',
        shortLabel: 'Picture Mosaic',
        description: 'Cut & paste Maldivian art reveal',
      },
      {
        id: 'loop-cards',
        label: 'I Have / Who Has',
        shortLabel: 'Loop Cards',
        description: 'Whole-class closed-cycle loop deck (16 or 24)',
      },
    ],
  },
  {
    groupLabel: 'Path & Code Puzzles',
    items: [
      {
        id: 'maze',
        label: 'Math Path Maze',
        shortLabel: 'Math Maze',
        description: 'Follow correct answers from Start to Finish',
      },
      {
        id: 'codebreaker',
        label: 'Secret Codebreaker',
        shortLabel: 'Codebreaker',
        description: 'Crack a Maldivian fact or math joke',
      },
      {
        id: 'cross-number',
        label: 'Cross-Number',
        shortLabel: 'Cross-Number',
        description: 'Self-checking interlocking math crossword',
      },
    ],
  },
  {
    groupLabel: 'Logic & Reasoning',
    items: [
      {
        id: 'kenken',
        label: 'KenKen / Calcudoku',
        shortLabel: 'KenKen Grid',
        description: 'Unique Latin-square arithmetic cages',
      },
      {
        id: 'pyramid-balance',
        label: 'Pyramids & Balances',
        shortLabel: 'Pyramids & Scales',
        description: 'Brick pyramids & two-pan balance scales',
      },
      {
        id: 'riddles',
        label: 'Cryptarithms & Riddles',
        shortLabel: 'Cryptarithms',
        description: 'Multi-term symbols, missing digits & riddles',
      },
    ],
  },
];

const ALL_PUZZLE_ITEMS: readonly PuzzleCatalogEntry[] = PUZZLE_GROUPS.flatMap(
  (g) => g.items,
);

const TIERS: readonly { id: DifficultyTier; label: string }[] = [
  { id: 'support', label: 'Support' },
  { id: 'core', label: 'Core' },
  { id: 'challenge', label: 'Challenge' },
];

export function PuzzlesTopActionBar({
  puzzleType,
  onPuzzleTypeChange,
  tier,
  onTierChange,
  tarsiaSize,
  onTarsiaSizeChange,
  tarsiaUnscrambled,
  onToggleTarsiaUnscrambled,
  tarsiaDecoys,
  onToggleTarsiaDecoys,
  mosaicGrid,
  onMosaicGridChange,
  mosaicArtwork,
  onMosaicArtworkChange,
  mazeGrid,
  onMazeGridChange,
  kenkenSize,
  onKenkenSizeChange,
  loopCardCount,
  onLoopCardCountChange,
  seed,
  onSeedChange,
  onRegenerateSeed,
  includeAnswerKey,
  onToggleAnswerKey,
  onPrint,
  onOpenMobileSidebar,
  sidebarCollapsed = false,
  onToggleSidebar,
  onSwitchToProjector,
  puzzlePaperOptions = DEFAULT_PUZZLE_PAPER_OPTIONS,
  onPuzzlePaperOptionsChange,
  hasPrintableEdits = false,
  onResetPrintableEdits,
}: PuzzlesTopActionBarProps) {
  const [typeMenuOpen, setTypeMenuOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const typeMenuRef = useRef<HTMLDivElement>(null);
  const typeTriggerRef = useRef<HTMLButtonElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsTriggerRef = useRef<HTMLButtonElement>(null);

  const typeMenuStyle = useFixedPopoverPosition({
    open: typeMenuOpen,
    triggerRef: typeTriggerRef,
    width: 308,
    align: 'left',
  });
  const optionsPopoverStyle = useFixedPopoverPosition({
    open: optionsOpen,
    triggerRef: optionsTriggerRef,
    width: 308,
    align: 'left',
  });

  const activePaperCustomizations =
    countActivePuzzlePaperCustomizations(puzzlePaperOptions);
  const hasAnyPaperCustomization =
    activePaperCustomizations > 0 ||
    puzzlePaperOptions.schoolName !== DEFAULT_PUZZLE_PAPER_OPTIONS.schoolName;

  const setPuzzleFont = (fontFamily: SheetFontFamily) => {
    onPuzzlePaperOptionsChange?.((prev) => ({ ...prev, fontFamily }));
  };

  const togglePaperFlag = (
    key:
      | 'showTitle'
      | 'showGradeAndTier'
      | 'showNameAndClass'
      | 'showDate'
      | 'showDirections'
      | 'showSchoolHeader'
      | 'showFooterAndSeed',
  ) => {
    onPuzzlePaperOptionsChange?.((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleResetPaperOptions = () => {
    onPuzzlePaperOptionsChange?.(() => ({ ...DEFAULT_PUZZLE_PAPER_OPTIONS }));
  };

  useEffect(() => {
    if (!typeMenuOpen && !optionsOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (typeMenuOpen && typeMenuRef.current && !typeMenuRef.current.contains(target)) {
        setTypeMenuOpen(false);
      }
      if (optionsOpen && optionsRef.current && !optionsRef.current.contains(target)) {
        setOptionsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setTypeMenuOpen(false);
        setOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [typeMenuOpen, optionsOpen]);

  const activeEntry =
    ALL_PUZZLE_ITEMS.find((item) => item.id === puzzleType) ?? ALL_PUZZLE_ITEMS[0];

  const hasPuzzleOptions =
    puzzleType === 'tarsia' ||
    puzzleType === 'mosaic' ||
    puzzleType === 'maze' ||
    puzzleType === 'kenken' ||
    puzzleType === 'loop-cards';

  return (
    <header className="no-print border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5 2xl:flex-nowrap">
        {/* Mobile Units Drawer Trigger */}
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Open curriculum units menu"
          className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:border-border-strong sm:text-[13px] lg:hidden"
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
        {onSwitchToProjector && (
          <div
            role="tablist"
            aria-label="Puzzles mode"
            className="inline-flex shrink-0 rounded-lg border border-border-strong bg-surface p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={true}
              data-testid="puzzles-mode-printable"
              className="studio-transition inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap text-white shadow-xs sm:text-[12px]"
            >
              <Puzzle className="h-3.5 w-3.5 shrink-0" />
              <span>Printable Puzzles</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={false}
              data-testid="puzzles-mode-projector"
              onClick={onSwitchToProjector}
              className="studio-transition inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11.5px] font-semibold whitespace-nowrap text-ink-muted hover:text-ink sm:text-[12px]"
            >
              <Presentation className="h-3.5 w-3.5 shrink-0" />
              <span>Projector Quiz</span>
            </button>
          </div>
        )}

        {/* Compact Grouped Puzzle Type Selector (All 9 Formats, Zero Wrapping) */}
        <div ref={typeMenuRef} className="relative shrink-0">
          <button
            ref={typeTriggerRef}
            type="button"
            onClick={() => {
              setOptionsOpen(false);
              setTypeMenuOpen((v) => !v);
            }}
            aria-expanded={typeMenuOpen}
            aria-haspopup="listbox"
            aria-label={`Puzzle type: ${activeEntry.label}`}
            data-testid="puzzle-type-trigger"
            className={`studio-transition inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold whitespace-nowrap sm:py-1 sm:text-[12.5px] ${
              typeMenuOpen
                ? 'border-accent/55 bg-accent-soft text-accent'
                : 'border-border-strong bg-surface text-ink hover:border-ink/40'
            }`}
          >
            <Puzzle className="h-3.5 w-3.5 shrink-0 text-accent" />
            <span className="max-w-[108px] truncate 2xl:max-w-[164px]">
              {activeEntry.shortLabel}
            </span>
            <ChevronDown
              className={`studio-transition h-3.5 w-3.5 shrink-0 text-ink-muted ${
                typeMenuOpen ? 'rotate-180 text-accent' : ''
              }`}
            />
          </button>

          {typeMenuOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setTypeMenuOpen(false)}
                className="fixed inset-0 z-40 bg-ink/35 sm:hidden"
              />
              <div
                role="listbox"
                aria-label="Select puzzle type"
                data-testid="puzzle-type-menu"
                style={typeMenuStyle}
                className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[78dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-2 shadow-xl sm:fixed sm:inset-x-auto sm:top-auto sm:mt-0 sm:w-[308px] sm:pb-2 sm:shadow-lg"
              >
                <div
                  role="presentation"
                  className="mb-1.5 flex items-center justify-between border-b border-border px-2 pb-2 sm:hidden"
                >
                  <span className="text-[13px] font-bold text-ink">
                    Puzzle Type
                  </span>
                  <button
                    type="button"
                    onClick={() => setTypeMenuOpen(false)}
                    aria-label="Close puzzle type menu"
                    className="studio-transition rounded-lg p-1 text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {PUZZLE_GROUPS.map((group, gIdx) => (
                  <div
                    key={group.groupLabel}
                    className={gIdx > 0 ? 'mt-1.5 border-t border-border pt-1.5' : ''}
                  >
                    <p className="px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider text-ink-muted">
                      {group.groupLabel}
                    </p>
                    <div className="space-y-0.5">
                      {group.items.map((item) => {
                        const active = puzzleType === item.id;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="option"
                            aria-selected={active}
                            data-testid={`puzzle-type-option-${item.id}`}
                            onClick={() => {
                              onPuzzleTypeChange(item.id);
                              setTypeMenuOpen(false);
                            }}
                            className={`studio-transition flex w-full items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left ${
                              active
                                ? 'bg-accent-soft text-accent'
                                : 'text-ink hover:bg-surface'
                            }`}
                          >
                            <div className="min-w-0">
                              <p
                                className={`text-[12.5px] font-semibold leading-tight ${
                                  active ? 'text-accent' : 'text-ink'
                                }`}
                              >
                                {item.label}
                              </p>
                              <p className="mt-0.5 text-[11px] leading-snug text-ink-muted">
                                {item.description}
                              </p>
                            </div>
                            {active && (
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Difficulty Tier Segmented Control */}
        <div
          role="radiogroup"
          aria-label="Puzzle difficulty"
          className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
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
                className={`studio-transition rounded-md px-1.5 py-1 text-[11.5px] font-medium whitespace-nowrap 2xl:px-2 2xl:text-[12.5px] ${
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

        {/* Unified Puzzle & Paper Options Popover (Available Across ALL 9 Formats) */}
        <div ref={optionsRef} className="relative">
          <button
            ref={optionsTriggerRef}
            type="button"
            onClick={() => {
              setTypeMenuOpen(false);
              setOptionsOpen((v) => !v);
            }}
            aria-expanded={optionsOpen}
            aria-haspopup="dialog"
            aria-label="Puzzle Options"
            data-testid="puzzle-options-btn"
            className={`studio-transition inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[12px] font-medium whitespace-nowrap sm:gap-1.5 sm:px-2.5 sm:py-1 sm:text-[12.5px] ${
              optionsOpen || activePaperCustomizations > 0
                ? 'border-accent/50 bg-accent-soft text-accent'
                : 'border-border bg-surface text-ink hover:border-border-strong'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span>Options</span>
            {activePaperCustomizations > 0 && (
              <span
                data-testid="puzzle-options-badge"
                className="tabular-nums inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent px-1 text-[10.5px] font-semibold text-white"
              >
                {activePaperCustomizations}
              </span>
            )}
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
                aria-label="Puzzle Options"
                style={optionsPopoverStyle}
                className="safe-pb-modal fixed inset-x-3 top-16 z-50 max-h-[80dvh] overflow-y-auto rounded-xl border border-border-strong bg-surface-elevated p-3.5 shadow-xl sm:fixed sm:inset-x-auto sm:top-auto sm:mt-0 sm:w-[308px] sm:pb-3.5 sm:shadow-lg"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border pb-2 sm:hidden">
                  <span className="text-[13.5px] font-bold text-ink">
                    Puzzle Options
                  </span>
                  <button
                    type="button"
                    onClick={() => setOptionsOpen(false)}
                    aria-label="Close puzzle options"
                    className="studio-transition rounded-lg p-1 text-ink-muted hover:bg-surface hover:text-ink"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                {hasPuzzleOptions && (
                  <div className="mb-3 border-b border-border pb-3">
                    {puzzleType === 'tarsia' && (
                    <div className="space-y-3">
                      <div>
                        <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                          Jigsaw Size
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Tarsia size"
                          className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                        >
                          {([8, 16] as const).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              role="radio"
                              aria-checked={tarsiaSize === sz}
                              onClick={() => onTarsiaSizeChange(sz)}
                              className={`studio-transition rounded-md px-2 py-1.5 text-[12.5px] font-medium ${
                                tarsiaSize === sz
                                  ? 'bg-ink text-white'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {sz} Triangles
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5 border-t border-border pt-2.5">
                        <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-[13px] text-ink hover:bg-surface select-none">
                          <input
                            type="checkbox"
                            checked={tarsiaUnscrambled}
                            onChange={onToggleTarsiaUnscrambled}
                            className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                          />
                          <span>Print Unscrambled (Pre-Cut)</span>
                        </label>
                        <label className="flex cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-[13px] text-ink hover:bg-surface select-none">
                          <input
                            type="checkbox"
                            checked={tarsiaDecoys}
                            onChange={onToggleTarsiaDecoys}
                            className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                          />
                          <span>Challenge Outer Decoys</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {puzzleType === 'mosaic' && (
                    <div className="space-y-3">
                      <div>
                        <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                          Tile Grid
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Mosaic grid size"
                          className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                        >
                          {(
                            [
                              { id: '3x3', label: '3 × 3 (9 Tiles)' },
                              { id: '4x3', label: '4 × 3 (12 Tiles)' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              role="radio"
                              aria-checked={mosaicGrid === item.id}
                              onClick={() => onMosaicGridChange(item.id)}
                              className={`studio-transition rounded-md px-2 py-1.5 text-[12px] font-medium ${
                                mosaicGrid === item.id
                                  ? 'bg-ink text-white'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-border pt-2.5">
                        <label
                          htmlFor="mosaic-artwork-select"
                          className="mb-1.5 block text-[12px] font-semibold text-ink-muted"
                        >
                          Maldivian Picture
                        </label>
                        <select
                          id="mosaic-artwork-select"
                          value={mosaicArtwork}
                          onChange={(e) =>
                            onMosaicArtworkChange(
                              e.target.value as MosaicArtworkId | 'auto',
                            )
                          }
                          className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
                        >
                          <option value="auto">Auto (From Seed)</option>
                          {MOSAIC_ARTWORKS.map((art) => (
                            <option key={art.id} value={art.id}>
                              {art.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {puzzleType === 'maze' && (
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                        Maze Grid Size
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="Maze grid size"
                        className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {(
                          [
                            { id: '3x4', label: '3 × 4 (Standard)' },
                            { id: '4x4', label: '4 × 4 (Challenge)' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={mazeGrid === item.id}
                            onClick={() => onMazeGridChange(item.id)}
                            className={`studio-transition rounded-md px-2 py-1.5 text-[12px] font-medium ${
                              mazeGrid === item.id
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {puzzleType === 'kenken' && (
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                        KenKen Grid Size
                      </p>
                      <div
                        role="radiogroup"
                        aria-label="KenKen grid size"
                        className="grid grid-cols-3 rounded-lg border border-border bg-surface p-0.5"
                      >
                        {(
                          [
                            { size: 3 as const, label: '3×3 (2/pg)' },
                            { size: 4 as const, label: '4×4' },
                            { size: 5 as const, label: '5×5' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.size}
                            type="button"
                            role="radio"
                            aria-checked={kenkenSize === item.size}
                            onClick={() => onKenkenSizeChange(item.size)}
                            className={`studio-transition rounded-md px-1.5 py-1.5 text-[11.5px] font-medium ${
                              kenkenSize === item.size
                                ? 'bg-ink text-white'
                                : 'text-ink-muted hover:text-ink'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                    {puzzleType === 'loop-cards' && (
                      <div>
                        <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                          Class Deck Size
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Loop cards deck size"
                          className="grid grid-cols-2 rounded-lg border border-border bg-surface p-0.5"
                        >
                          {(
                            [
                              { count: 16 as const, label: '16 Cards (2 pg)' },
                              { count: 24 as const, label: '24 Cards (3 pg)' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.count}
                              type="button"
                              role="radio"
                              aria-checked={loopCardCount === item.count}
                              onClick={() => onLoopCardCountChange(item.count)}
                              className={`studio-transition rounded-md px-2 py-1.5 text-[11.5px] font-medium ${
                                loopCardCount === item.count
                                  ? 'bg-ink text-white'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Typography: 7 Sheet Fonts Matching Worksheets */}
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                    Typography
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Puzzle font"
                    className="grid grid-cols-1 gap-1"
                  >
                    {SHEET_FONT_OPTIONS.map((item) => {
                      const active = puzzlePaperOptions.fontFamily === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          data-testid={`puzzle-font-${item.id}`}
                          onClick={() => setPuzzleFont(item.id)}
                          style={{
                            fontFamily: getSheetFontFamilyCss(item.id),
                          }}
                          className={`studio-transition flex items-center justify-between rounded-md border px-2.5 py-1 text-left text-[13px] ${
                            active
                              ? 'border-ink bg-ink font-semibold text-white'
                              : 'border-border bg-surface text-ink hover:border-border-strong'
                          }`}
                        >
                          <span>{item.label}</span>
                          <span className="text-[11px] opacity-75">Aa 123</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Header & Footer Toggles */}
                <div className="mt-3 border-t border-border pt-2.5">
                  <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
                    Header &amp; Footer
                  </p>
                  <div className="space-y-1">
                    {(
                      [
                        { key: 'showTitle', label: 'Show Title' },
                        { key: 'showGradeAndTier', label: 'Show Grade & Tier Badge' },
                        { key: 'showNameAndClass', label: 'Show Name & Class' },
                        { key: 'showDate', label: 'Show Date' },
                        { key: 'showDirections', label: 'Show Directions' },
                        { key: 'showSchoolHeader', label: 'Show School Header' },
                        { key: 'showFooterAndSeed', label: 'Show Footer & Seed' },
                      ] as const
                    ).map((item) => (
                      <div key={item.key}>
                        <label className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-[13px] text-ink hover:bg-surface select-none">
                          <input
                            type="checkbox"
                            checked={puzzlePaperOptions[item.key]}
                            onChange={() => togglePaperFlag(item.key)}
                            data-testid={`puzzle-opt-${item.key}`}
                            className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
                          />
                          <span>{item.label}</span>
                        </label>

                        {item.key === 'showSchoolHeader' && (
                          <div className="mt-1 pl-6 pr-1.5 pb-1">
                            <label
                              htmlFor="puzzle-options-school-name"
                              className="sr-only"
                            >
                              School Name
                            </label>
                            <input
                              id="puzzle-options-school-name"
                              type="text"
                              value={puzzlePaperOptions.schoolName}
                              onChange={(e) =>
                                onPuzzlePaperOptionsChange?.((prev) => ({
                                  ...prev,
                                  schoolName: e.target.value,
                                }))
                              }
                              placeholder="FAEC"
                              spellCheck={false}
                              className="w-full rounded-md border border-border bg-surface px-2.5 py-1 text-[12.5px] text-ink placeholder:text-ink-muted/60 focus:border-accent focus:bg-white focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reset to Defaults */}
                <div className="mt-3 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={handleResetPaperOptions}
                    disabled={!hasAnyPaperCustomization}
                    data-testid="puzzle-options-reset-btn"
                    className="studio-transition inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink-muted hover:border-border-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Reset Paper Defaults</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {hasPrintableEdits && onResetPrintableEdits && (
          <button
            type="button"
            onClick={onResetPrintableEdits}
            data-testid="puzzle-reset-edits-btn"
            className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2 py-1 text-[12px] font-medium text-ink-muted hover:border-border-strong hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Edits</span>
          </button>
        )}

        {/* Seed Input + Regenerate */}
        <div className="inline-flex shrink-0 items-center overflow-hidden rounded-lg border border-border bg-surface-elevated focus-within:border-accent">
          <label htmlFor="puzzle-seed-input" className="sr-only">
            Puzzle seed
          </label>
          <input
            id="puzzle-seed-input"
            type="text"
            value={seed}
            onChange={(e) => onSeedChange(e.target.value.toUpperCase())}
            maxLength={12}
            spellCheck={false}
            aria-label="Puzzle seed"
            className="tabular-nums hidden w-[64px] bg-transparent px-1.5 py-1 text-[12px] font-semibold text-ink focus:outline-none sm:block"
          />
          <button
            type="button"
            onClick={onRegenerateSeed}
            title="Generate a fresh puzzle seed"
            aria-label="Regenerate puzzle seed"
            className="studio-transition inline-flex items-center gap-1 bg-surface px-2 py-1.5 text-[12.5px] font-medium text-ink hover:bg-stage/70 sm:border-l sm:border-border sm:py-1"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden 2xl:inline">Regenerate</span>
          </button>
        </div>

        {/* Teacher Answer Key Switch */}
        <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-[12px] font-medium text-ink select-none sm:text-[12.5px] lg:border-l lg:border-border lg:pl-2.5">
          <button
            type="button"
            role="switch"
            aria-checked={includeAnswerKey}
            onClick={onToggleAnswerKey}
            className={`studio-transition relative inline-flex h-4 w-7 shrink-0 items-center rounded-full border sm:h-5 sm:w-9 ${
              includeAnswerKey
                ? 'border-accent bg-accent'
                : 'border-border-strong bg-stage'
            }`}
          >
            <span
              className={`studio-transition inline-block h-3 w-3 rounded-full bg-white shadow-xs sm:h-3.5 sm:w-3.5 ${
                includeAnswerKey
                  ? 'translate-x-[13px] sm:translate-x-[18px]'
                  : 'translate-x-[1px] sm:translate-x-[2px]'
              }`}
            />
          </button>
          <span className="whitespace-nowrap 2xl:hidden">Key</span>
          <span className="hidden whitespace-nowrap 2xl:inline">Answer Key</span>
        </label>

        {/* Single Primary CTA: Print / Save PDF */}
        <button
          type="button"
          onClick={onPrint}
          aria-label="Print / Save PDF"
          className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-accent-hover sm:px-3 sm:text-[12.5px] lg:ml-auto"
        >
          <Printer className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          <span className="whitespace-nowrap 2xl:hidden" aria-hidden="true">
            Print
          </span>
          <span className="hidden whitespace-nowrap 2xl:inline">
            Print / Save PDF
          </span>
        </button>
      </div>
    </header>
  );
}
