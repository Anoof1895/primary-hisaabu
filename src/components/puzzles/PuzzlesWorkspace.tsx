import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getDefaultUnitForGrade,
  getUnitById,
  getUnitsByGrade,
  type CurriculumUnitId,
} from '../../engine/curriculumUnits';
import {
  loadPuzzlePaperOptions,
  savePuzzlePaperOptions,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import { generateCodebreakerPuzzle } from '../../engine/puzzles/codebreakerGenerator';
import { generateCrossNumberPuzzle } from '../../engine/puzzles/crossNumberGenerator';
import {
  generateKenKenSheet,
  type KenKenSize,
} from '../../engine/puzzles/kenkenGenerator';
import {
  generateLoopCardsDeck,
  type LoopCardCount,
} from '../../engine/puzzles/loopCardsGenerator';
import {
  generateMazePuzzle,
  type MazeGridSize,
} from '../../engine/puzzles/mazeGenerator';
import type { MosaicArtworkId } from '../../engine/puzzles/mosaicArtworks';
import {
  generateMosaicPuzzle,
  type MosaicGridSize,
} from '../../engine/puzzles/mosaicGenerator';
import { generatePyramidBalanceSheet } from '../../engine/puzzles/pyramidBalanceGenerator';
import { generateRiddleSheet } from '../../engine/puzzles/riddleGenerator';
import {
  generateTarsiaPuzzle,
  type TarsiaSize,
} from '../../engine/puzzles/tarsiaGenerator';
import { generateWorksheetSeed } from '../../engine/rng';
import type { DifficultyTier, Grade, SheetFontFamily } from '../../engine/types';
import { A4PuzzlePreview } from './A4PuzzlePreview';
import { CodebreakerSheet } from './CodebreakerSheet';
import { CrossNumberSheet } from './CrossNumberSheet';
import { CryptarithmRiddleSheet } from './CryptarithmRiddleSheet';
import { KenKenSheet } from './KenKenSheet';
import { LoopCardsSheet } from './LoopCardsSheet';
import { MathMazeSheet } from './MathMazeSheet';
import { PictureMosaicSheet } from './PictureMosaicSheet';
import { ProjectorQuizWorkspace } from './ProjectorQuizWorkspace';
import {
  EMPTY_PRINTABLE_PUZZLE_EDITS,
  hasPrintablePuzzleEdits,
  type PrintablePuzzleEdits,
} from './PuzzleSheetChrome';
import { PuzzlesSidebar } from './PuzzlesSidebar';
import {
  PuzzlesTopActionBar,
  type PuzzleTypeId,
} from './PuzzlesTopActionBar';
import { PyramidBalanceSheet } from './PyramidBalanceSheet';
import { TarsiaJigsawSheet } from './TarsiaJigsawSheet';

export interface PuzzlesWorkspaceProps {
  grade: Grade;
  onGradeChange: (grade: Grade) => void;
  fontFamily: SheetFontFamily;
  schoolName?: string;
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  requestedUnitId?: CurriculumUnitId | null;
}

export function PuzzlesWorkspace({
  grade,
  onGradeChange,
  fontFamily,
  schoolName,
  sidebarCollapsed = false,
  onToggleSidebar,
  requestedUnitId = null,
}: PuzzlesWorkspaceProps) {
  const [selectedUnitId, setSelectedUnitId] = useState<CurriculumUnitId>(
    () => requestedUnitId ?? getDefaultUnitForGrade(grade),
  );

  useEffect(() => {
    if (requestedUnitId) {
      setSelectedUnitId(requestedUnitId);
    }
  }, [requestedUnitId]);
  const [puzzlesSubMode, setPuzzlesSubMode] = useState<
    'printable' | 'projector'
  >('printable');
  const [puzzleType, setPuzzleType] = useState<PuzzleTypeId>('tarsia');
  const [tier, setTier] = useState<DifficultyTier>('core');
  const [seed, setSeed] = useState<string>('MV-4K9P');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);

  // Close mobile units drawer on Escape
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);
  const [puzzlePaperOptions, setPuzzlePaperOptions] =
    useState<PuzzlePaperOptions>(() => loadPuzzlePaperOptions());
  const [printableEdits, setPrintableEdits] = useState<PrintablePuzzleEdits>(
    EMPTY_PRINTABLE_PUZZLE_EDITS,
  );

  // Persist Printable Puzzle Paper Options cleanly in localStorage
  useEffect(() => {
    savePuzzlePaperOptions(puzzlePaperOptions);
  }, [puzzlePaperOptions]);

  // Clear inline edits automatically whenever puzzle type, unit, tier, or seed changes
  useEffect(() => {
    setPrintableEdits(EMPTY_PRINTABLE_PUZZLE_EDITS);
  }, [puzzleType, selectedUnitId, tier, seed]);

  const handleEditPrintableTitle = useCallback((nextTitle: string) => {
    setPrintableEdits((prev) => ({ ...prev, title: nextTitle }));
  }, []);

  const handleEditPrintableDirections = useCallback((nextDirections: string) => {
    setPrintableEdits((prev) => ({ ...prev, directions: nextDirections }));
  }, []);

  const handleEditTextOverride = useCallback((key: string, nextValue: string) => {
    setPrintableEdits((prev) => ({
      ...prev,
      textOverrides: { ...prev.textOverrides, [key]: nextValue },
    }));
  }, []);

  const handleSchoolNameChange = useCallback((nextSchoolName: string) => {
    setPuzzlePaperOptions((prev) => ({ ...prev, schoolName: nextSchoolName }));
  }, []);

  // Puzzle-specific options
  const [tarsiaSize, setTarsiaSize] = useState<TarsiaSize>(16);
  const [tarsiaUnscrambled, setTarsiaUnscrambled] = useState<boolean>(false);
  const [tarsiaDecoys, setTarsiaDecoys] = useState<boolean>(false);
  const [mosaicGrid, setMosaicGrid] = useState<MosaicGridSize>('3x3');
  const [mosaicArtwork, setMosaicArtwork] = useState<MosaicArtworkId | 'auto'>(
    'auto',
  );
  const [mazeGrid, setMazeGrid] = useState<MazeGridSize>('3x4');
  const [kenkenSize, setKenkenSize] = useState<KenKenSize>(4);
  const [loopCardCount, setLoopCardCount] = useState<LoopCardCount>(16);

  const gradeUnits = useMemo(() => getUnitsByGrade(grade), [grade]);
  const hasGradeUnits = gradeUnits.length > 0;

  // Keep selectedUnitId synchronized when grade switches externally or inside sidebar
  useEffect(() => {
    if (!hasGradeUnits) return;
    const unit = getUnitById(selectedUnitId);
    if (unit.grade !== grade) {
      setSelectedUnitId(getDefaultUnitForGrade(grade));
    }
  }, [grade, selectedUnitId, hasGradeUnits]);

  // Automatically default Maze & KenKen grid sizes cleanly when tier changes
  const handleTierChange = (nextTier: DifficultyTier) => {
    setTier(nextTier);
    setMazeGrid(nextTier === 'challenge' ? '4x4' : '3x4');
    setKenkenSize(nextTier === 'support' ? 3 : nextTier === 'core' ? 4 : 5);
  };

  const handleGradeChange = (nextGrade: Grade) => {
    onGradeChange(nextGrade);
    if (getUnitsByGrade(nextGrade).length > 0) {
      setSelectedUnitId(getDefaultUnitForGrade(nextGrade));
    }
  };

  const tarsiaPuzzle = useMemo(() => {
    if (puzzleType !== 'tarsia') return null;
    return generateTarsiaPuzzle({
      unitId: selectedUnitId,
      tier,
      size: tarsiaSize,
      seed,
      includeDecoys: tarsiaDecoys,
      unscrambled: tarsiaUnscrambled,
    });
  }, [puzzleType, selectedUnitId, tier, tarsiaSize, seed, tarsiaDecoys, tarsiaUnscrambled]);

  const mosaicPuzzle = useMemo(() => {
    if (puzzleType !== 'mosaic') return null;
    return generateMosaicPuzzle({
      unitId: selectedUnitId,
      tier,
      gridSize: mosaicGrid,
      seed,
      artworkId: mosaicArtwork,
    });
  }, [puzzleType, selectedUnitId, tier, mosaicGrid, seed, mosaicArtwork]);

  const mazePuzzle = useMemo(() => {
    if (puzzleType !== 'maze') return null;
    return generateMazePuzzle({
      unitId: selectedUnitId,
      tier,
      gridSize: mazeGrid,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, mazeGrid, seed]);

  const riddleSheet = useMemo(() => {
    if (puzzleType !== 'riddles') return null;
    return generateRiddleSheet({
      unitId: selectedUnitId,
      tier,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, seed]);

  const kenkenSheet = useMemo(() => {
    if (puzzleType !== 'kenken') return null;
    return generateKenKenSheet({
      unitId: selectedUnitId,
      tier,
      size: kenkenSize,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, kenkenSize, seed]);

  const crossNumberPuzzle = useMemo(() => {
    if (puzzleType !== 'cross-number') return null;
    return generateCrossNumberPuzzle({
      unitId: selectedUnitId,
      tier,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, seed]);

  const loopCardsDeck = useMemo(() => {
    if (puzzleType !== 'loop-cards') return null;
    return generateLoopCardsDeck({
      unitId: selectedUnitId,
      tier,
      cardCount: loopCardCount,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, loopCardCount, seed]);

  const codebreakerPuzzle = useMemo(() => {
    if (puzzleType !== 'codebreaker') return null;
    return generateCodebreakerPuzzle({
      unitId: selectedUnitId,
      tier,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, seed]);

  const pyramidBalanceSheet = useMemo(() => {
    if (puzzleType !== 'pyramid-balance') return null;
    return generatePyramidBalanceSheet({
      unitId: selectedUnitId,
      tier,
      seed,
    });
  }, [puzzleType, selectedUnitId, tier, seed]);

  const effectiveFontFamily = puzzlePaperOptions.fontFamily;
  const orientation = puzzleType === 'tarsia' ? 'landscape' : 'portrait';
  const layoutKey = `${puzzleType}-${selectedUnitId}-${tier}-${seed}-${includeAnswerKey}-${tarsiaSize}-${tarsiaUnscrambled}-${tarsiaDecoys}-${mosaicGrid}-${mosaicArtwork}-${mazeGrid}-${kenkenSize}-${loopCardCount}-${effectiveFontFamily}-${puzzlePaperOptions.showTitle}-${puzzlePaperOptions.showNameAndClass}-${puzzlePaperOptions.showDate}-${puzzlePaperOptions.showDirections}-${puzzlePaperOptions.showSchoolHeader}-${puzzlePaperOptions.showFooterAndSeed}`;

  return (
    <div
      className="studio-shell flex min-h-0 flex-1 w-full overflow-hidden"
      data-testid="puzzles-workspace"
    >
      {/* Desktop Left Sidebar */}
      {!sidebarCollapsed && (
        <div className="no-print hidden h-full w-[296px] shrink-0 lg:block">
          <PuzzlesSidebar
            grade={grade}
            onGradeChange={handleGradeChange}
            selectedUnitId={selectedUnitId}
            onSelectUnit={setSelectedUnitId}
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
          aria-label="Curriculum units navigation"
        >
          <div
            className="fixed inset-0 bg-ink/55 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <div className="safe-pb relative z-10 h-full w-[300px] max-w-[85vw] bg-surface-elevated">
            <PuzzlesSidebar
              grade={grade}
              onGradeChange={handleGradeChange}
              selectedUnitId={selectedUnitId}
              onSelectUnit={setSelectedUnitId}
              onCloseMobile={() => setMobileSidebarOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Right Main Column: Either Grade Coming Soon, Printable A4 Puzzles, OR 1-PC Projector Quiz Show */}
      {!hasGradeUnits ? (
        <div className="studio-main flex min-w-0 flex-1 flex-col">
          <div className="no-print flex items-center justify-between border-b border-border bg-surface-elevated px-3 py-2 sm:px-4 lg:hidden">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-medium text-ink hover:border-border-strong"
            >
              <span>Grade {grade} Units</span>
            </button>
          </div>
          <main className="print-stage flex-1 overflow-y-auto px-3 py-6 sm:px-6 lg:py-8">
            <div className="mx-auto w-full max-w-[640px] rounded-xl border border-border bg-surface-elevated p-6 sm:p-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink">
                    Grade {grade} Puzzles &amp; Projector Quiz
                  </h2>
                  <p className="mt-1 text-[14px] text-ink-muted">
                    NIE Key Stage 2 · 32 Grade {grade} Outcomes Hydrated
                  </p>
                </div>
                <span className="rounded bg-stage px-2.5 py-1 text-[13px] font-medium text-ink-muted">
                  Coming Soon
                </span>
              </div>
              <p className="mt-4 text-[14px] leading-relaxed text-ink-muted">
                All 32 official Grade {grade} NIE outcomes are ready in the syllabus browser. Printable puzzles (Tarsia, Maze, KenKen, Cross-Number, Codebreaker, Loop Cards) and Projector Quiz banks for Grade {grade} will unlock once Grade {grade} procedural generators are registered.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => handleGradeChange(4)}
                  className="studio-transition rounded-lg border border-border-strong bg-surface px-4 py-2 text-[13px] font-semibold text-ink hover:bg-stage/60"
                >
                  Open Grade 4 Puzzles
                </button>
                <button
                  type="button"
                  onClick={() => handleGradeChange(5)}
                  className="studio-transition rounded-lg bg-ink px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent"
                >
                  Open Grade 5 Puzzles
                </button>
              </div>
            </div>
          </main>
        </div>
      ) : puzzlesSubMode === 'projector' ? (
        <div className="studio-main flex min-w-0 flex-1 flex-col overflow-hidden">
          <ProjectorQuizWorkspace
            unitId={selectedUnitId}
            tier={tier}
            onTierChange={handleTierChange}
            seed={seed}
            onSeedChange={setSeed}
            onRegenerateSeed={() => setSeed(generateWorksheetSeed())}
            fontFamily={effectiveFontFamily || fontFamily}
            schoolName={puzzlePaperOptions.schoolName || schoolName}
            onSwitchToPrintable={() => setPuzzlesSubMode('printable')}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            mobileSidebarOpen={mobileSidebarOpen}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={onToggleSidebar}
          />
        </div>
      ) : (
        <div className="studio-main flex min-w-0 flex-1 flex-col">
          <PuzzlesTopActionBar
            puzzleType={puzzleType}
            onPuzzleTypeChange={setPuzzleType}
            tier={tier}
            onTierChange={handleTierChange}
            tarsiaSize={tarsiaSize}
            onTarsiaSizeChange={setTarsiaSize}
            tarsiaUnscrambled={tarsiaUnscrambled}
            onToggleTarsiaUnscrambled={() => setTarsiaUnscrambled((v) => !v)}
            tarsiaDecoys={tarsiaDecoys}
            onToggleTarsiaDecoys={() => setTarsiaDecoys((v) => !v)}
            mosaicGrid={mosaicGrid}
            onMosaicGridChange={setMosaicGrid}
            mosaicArtwork={mosaicArtwork}
            onMosaicArtworkChange={setMosaicArtwork}
            mazeGrid={mazeGrid}
            onMazeGridChange={setMazeGrid}
            kenkenSize={kenkenSize}
            onKenkenSizeChange={setKenkenSize}
            loopCardCount={loopCardCount}
            onLoopCardCountChange={setLoopCardCount}
            seed={seed}
            onSeedChange={setSeed}
            onRegenerateSeed={() => setSeed(generateWorksheetSeed())}
            includeAnswerKey={includeAnswerKey}
            onToggleAnswerKey={() => setIncludeAnswerKey((v) => !v)}
            onPrint={() => window.print()}
            onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={onToggleSidebar}
            onSwitchToProjector={() => setPuzzlesSubMode('projector')}
            puzzlePaperOptions={puzzlePaperOptions}
            onPuzzlePaperOptionsChange={setPuzzlePaperOptions}
            hasPrintableEdits={hasPrintablePuzzleEdits(printableEdits)}
            onResetPrintableEdits={() =>
              setPrintableEdits(EMPTY_PRINTABLE_PUZZLE_EDITS)
            }
          />

          <main className="print-stage flex-1 overflow-y-auto px-3 py-6 sm:px-6 lg:py-8">
            <A4PuzzlePreview orientation={orientation} layoutKey={layoutKey}>
              {tarsiaPuzzle && (
                <TarsiaJigsawSheet
                  puzzle={tarsiaPuzzle}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {mosaicPuzzle && (
                <PictureMosaicSheet
                  puzzle={mosaicPuzzle}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {mazePuzzle && (
                <MathMazeSheet
                  puzzle={mazePuzzle}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {riddleSheet && (
                <CryptarithmRiddleSheet
                  sheet={riddleSheet}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onEditTextOverride={handleEditTextOverride}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {kenkenSheet && (
                <KenKenSheet
                  sheet={kenkenSheet}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {crossNumberPuzzle && (
                <CrossNumberSheet
                  puzzle={crossNumberPuzzle}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onEditTextOverride={handleEditTextOverride}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {loopCardsDeck && (
                <LoopCardsSheet
                  deck={loopCardsDeck}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {codebreakerPuzzle && (
                <CodebreakerSheet
                  puzzle={codebreakerPuzzle}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onEditTextOverride={handleEditTextOverride}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
              {pyramidBalanceSheet && (
                <PyramidBalanceSheet
                  sheet={pyramidBalanceSheet}
                  includeAnswerKey={includeAnswerKey}
                  fontFamily={effectiveFontFamily}
                  paperOptions={puzzlePaperOptions}
                  edits={printableEdits}
                  onEditTitle={handleEditPrintableTitle}
                  onEditDirections={handleEditPrintableDirections}
                  onSchoolNameChange={handleSchoolNameChange}
                />
              )}
            </A4PuzzlePreview>
          </main>
        </div>
      )}
    </div>
  );
}
