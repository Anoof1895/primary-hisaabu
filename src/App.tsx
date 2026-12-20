import { RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { A4WorksheetPreview } from './components/A4WorksheetPreview';
import { ArithmeticDrillPanel } from './components/ArithmeticDrillPanel';
import { ArithmeticDrillSheet } from './components/ArithmeticDrillSheet';
import { ComingSoonPreview } from './components/ComingSoonPreview';
import { ExamBlueprintPanel } from './components/ExamBlueprintPanel';
import {
  StudioModeHeader,
  type StudioMode,
} from './components/StudioModeHeader';
import {
  StudioSidebar,
  type ExamSidebarSubTab,
  type WorksheetBuilderMode,
} from './components/StudioSidebar';
import { TopActionBar } from './components/TopActionBar';
import { WorksheetRemixModal } from './components/WorksheetRemixModal';
import { MarkbookWorkspace } from './components/markbook/MarkbookWorkspace';
import { LessonPlanWorkspace } from './components/plan/LessonPlanWorkspace';
import { PuzzlesWorkspace } from './components/puzzles/PuzzlesWorkspace';
import { TeachWorkspace } from './components/teach/TeachWorkspace';
import {
  filterOutcomes,
  getOutcomeByCode,
  SYLLABUS_OUTCOMES,
} from './data/syllabus';
import {
  applyDrillPreset,
  createDefaultDrillConfig,
  cycleDrillItemStyle,
  DRILL_PRESETS,
  generateArithmeticDrillSheet,
  generateReplacementDrillItem,
  resolveDrillItemStyle,
  type ArithmeticDrillConfig,
  type ArithmeticDrillItem,
  type DrillItemStyle,
  type DrillPresetId,
  type DrillQuestionCount,
  type GeneratedDrillSheet,
} from './engine/arithmeticDrills';
import {
  getUnitForOutcomeCode,
  type CurriculumUnitId,
} from './engine/curriculumUnits';
import {
  buildLiveLabUrl,
  parseStudioDeepLink,
} from './engine/deepLink';
import {
  clampTopicQuestionCount,
  cloneBlueprint,
  createDefaultBlueprintForGrade,
  DEFAULT_TOPIC_QUESTIONS,
  deleteSavedBlueprint,
  generateMultiTopicReplacementQuestion,
  generateMultiTopicWorksheet,
  getPresetsForGrade,
  loadSavedBlueprints,
  saveBlueprint,
} from './engine/examBuilder';
import { generateWorksheet } from './engine/generators/registry';
import {
  loadSidebarCollapsed,
  saveSidebarCollapsed,
} from './engine/layoutPrefs';
import type { ManipulativeId } from './engine/manipulativeRegistry';
import {
  fetchProxyStatus,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
} from './engine/marksheetScanner';
import { loadPaperOptions, savePaperOptions } from './engine/paperOptions';
import {
  applyQuestionCustomizations,
  finalizeQuestionList,
  generateReplacementQuestion,
} from './engine/questionCustomization';
import { generateWorksheetSeed } from './engine/rng';
import type {
  DifficultyTier,
  ExamBlueprint,
  Grade,
  PaperOptions,
  QuestionCount,
  QuestionItem,
  StrandId,
  SyllabusOutcome,
  WorksheetConfig,
} from './engine/types';
import type {
  RemixedQuestionProposal,
  RemixScope,
} from './engine/worksheetRemix';

export { buildLiveLabUrl };

interface AiRemixRevertState {
  originalSwappedQuestions: Record<number, QuestionItem>;
  originalEditedPrompts: Record<number, string>;
  remixedSourceIndices: number[];
}

const INITIAL_OUTCOME_CODE = 'NAN404';

export function App() {
  const initialDeepLink = useMemo(
    () =>
      parseStudioDeepLink(
        typeof window !== 'undefined' ? window.location.search : '',
      ),
    [],
  );

  const [studioMode, setStudioMode] = useState<StudioMode>(
    () => initialDeepLink.mode ?? 'worksheets',
  );
  const [grade, setGrade] = useState<Grade>(() => initialDeepLink.grade ?? 4);
  const [strandId, setStrandId] = useState<StrandId | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOutcomeCode, setSelectedOutcomeCode] = useState<string>(
    () => initialDeepLink.outcomeCode ?? INITIAL_OUTCOME_CODE,
  );
  const [initialLabId] = useState<ManipulativeId | null>(
    () => initialDeepLink.labId ?? null,
  );
  const [requestedPuzzleUnitId, setRequestedPuzzleUnitId] =
    useState<CurriculumUnitId | null>(null);

  const [tier, setTier] = useState<DifficultyTier>('core');
  const [questionCount, setQuestionCount] = useState<QuestionCount>(6);
  const [seed, setSeed] = useState<string>('MV-4K9P');
  const [teachSeed, setTeachSeed] = useState<string>('MV-4K9P');
  const [includeAnswerKey, setIncludeAnswerKey] = useState<boolean>(true);
  const [paperOptions, setPaperOptions] = useState<PaperOptions>(() =>
    loadPaperOptions(),
  );
  const [customTitle, setCustomTitle] = useState<string | null>(null);
  const [swappedQuestions, setSwappedQuestions] = useState<
    Record<number, QuestionItem>
  >({});
  const [swapCounts, setSwapCounts] = useState<Record<number, number>>({});
  const [editedPrompts, setEditedPrompts] = useState<Record<number, string>>(
    {},
  );
  const [removedSourceIndices, setRemovedSourceIndices] = useState<Set<number>>(
    () => new Set(),
  );
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] =
    useState<boolean>(() => loadSidebarCollapsed());
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [worksheetMode, setWorksheetMode] =
    useState<WorksheetBuilderMode>('single');
  const [examSubTab, setExamSubTab] = useState<ExamSidebarSubTab>('my-exam');
  const [drillConfig, setDrillConfig] = useState<ArithmeticDrillConfig>(() =>
    createDefaultDrillConfig(initialDeepLink.grade ?? 4),
  );
  const [drillSwaps, setDrillSwaps] = useState<
    Record<number, ArithmeticDrillItem>
  >({});
  const [drillSwapCounts, setDrillSwapCounts] = useState<
    Record<number, number>
  >({});
  const [drillStyleOverrides, setDrillStyleOverrides] = useState<
    Record<number, DrillItemStyle>
  >({});
  const [drillRemovedIndices, setDrillRemovedIndices] = useState<Set<number>>(
    () => new Set(),
  );
  const [examBlueprint, setExamBlueprint] = useState<ExamBlueprint>(() =>
    createDefaultBlueprintForGrade(initialDeepLink.grade ?? 4),
  );
  const [savedBlueprints, setSavedBlueprints] = useState<ExamBlueprint[]>(() =>
    loadSavedBlueprints(),
  );
  const [proxyStatus, setProxyStatus] = useState<ProxyStatus>(
    UNCONFIGURED_PROXY_STATUS,
  );
  const [isCheckingProxy, setIsCheckingProxy] = useState<boolean>(false);
  const hasCheckedProxyRef = useRef<boolean>(false);
  const [remixModalScope, setRemixModalScope] = useState<RemixScope | null>(
    null,
  );
  const [aiRemixState, setAiRemixState] = useState<AiRemixRevertState | null>(
    null,
  );

  useEffect(() => {
    if (!remixModalScope) return;
    let cancelled = false;
    if (!hasCheckedProxyRef.current) {
      setIsCheckingProxy(true);
    }
    void fetchProxyStatus()
      .then((status) => {
        if (!cancelled) {
          hasCheckedProxyRef.current = true;
          setProxyStatus(status);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsCheckingProxy(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [remixModalScope]);

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  useEffect(() => {
    savePaperOptions(paperOptions);
  }, [paperOptions]);

  useEffect(() => {
    saveSidebarCollapsed(desktopSidebarCollapsed);
  }, [desktopSidebarCollapsed]);

  const outcomeByCode = useMemo(() => {
    const map = new Map<string, SyllabusOutcome>();
    for (const o of SYLLABUS_OUTCOMES) {
      map.set(o.code.toUpperCase(), o);
    }
    return map;
  }, []);

  const gradePresets = useMemo(() => getPresetsForGrade(grade), [grade]);

  const blueprintSignature = useMemo(
    () =>
      JSON.stringify({
        grade: examBlueprint.grade,
        items: examBlueprint.items,
      }),
    [examBlueprint.grade, examBlueprint.items],
  );

  const filteredOutcomes = useMemo(
    () => filterOutcomes({ grade, strandId, query: searchQuery }),
    [grade, strandId, searchQuery],
  );

  const selectedOutcome = useMemo(
    () =>
      getOutcomeByCode(selectedOutcomeCode) ??
      getOutcomeByCode(INITIAL_OUTCOME_CODE)!,
    [selectedOutcomeCode],
  );

  const drillGenerationSignature = useMemo(
    () =>
      JSON.stringify({
        operators: drillConfig.operators,
        addition: drillConfig.addition,
        subtraction: drillConfig.subtraction,
        multiplication: drillConfig.multiplication,
        division: drillConfig.division,
        chosenMultipliers: drillConfig.chosenMultipliers,
        customMultipliersRaw: drillConfig.customMultipliersRaw,
        chosenDivisors: drillConfig.chosenDivisors,
        customDivisorsRaw: drillConfig.customDivisorsRaw,
        timesTablesMode: drillConfig.timesTablesMode,
        additionCarry: drillConfig.additionCarry,
        subtractionBorrow: drillConfig.subtractionBorrow,
        allowNegatives: drillConfig.allowNegatives,
        divisionRemainder: drillConfig.divisionRemainder,
        divisionAnswerFormat: drillConfig.divisionAnswerFormat,
        problemType: drillConfig.problemType,
        decimalPlaces: drillConfig.decimalPlaces,
        displayStyle: drillConfig.displayStyle,
      }),
    [drillConfig],
  );

  // Reset inline-edited worksheet title whenever teacher switches outcomes, mode, preset, or core drill setup
  useEffect(() => {
    setCustomTitle(null);
  }, [selectedOutcome.code, worksheetMode, examBlueprint.id, drillGenerationSignature]);

  // Reset drill per-question overrides/swaps/removals when core drill config or seed changes
  useEffect(() => {
    setDrillSwaps({});
    setDrillSwapCounts({});
    setDrillStyleOverrides({});
    setDrillRemovedIndices(new Set());
  }, [drillGenerationSignature, seed]);

  // Automatically clear per-question overrides/swaps/removals & AI remix state when outcome, blueprint, tier, or seed changes.
  // Intentionally preserves existing per-index customizations when only questionCount (4/6/8/10) changes.
  useEffect(() => {
    setSwappedQuestions({});
    setSwapCounts({});
    setEditedPrompts({});
    setRemovedSourceIndices(new Set());
    setAiRemixState(null);
    setRemixModalScope(null);
  }, [
    selectedOutcome.code,
    worksheetMode,
    blueprintSignature,
    tier,
    seed,
  ]);

  const worksheetConfig: WorksheetConfig = useMemo(
    () => ({
      outcomeCode: selectedOutcome.code,
      tier,
      questionCount,
      seed,
      includeAnswerKey,
      includeMpsReflection: paperOptions.showMpsReflection,
      schoolName: paperOptions.schoolName,
    }),
    [
      selectedOutcome.code,
      tier,
      questionCount,
      seed,
      includeAnswerKey,
      paperOptions.showMpsReflection,
      paperOptions.schoolName,
    ],
  );

  const generatedWorksheet = useMemo(() => {
    if (worksheetMode === 'exam') {
      return generateMultiTopicWorksheet(
        examBlueprint,
        worksheetConfig,
        SYLLABUS_OUTCOMES,
      );
    }
    return generateWorksheet(worksheetConfig, selectedOutcome);
  }, [worksheetMode, examBlueprint, worksheetConfig, selectedOutcome]);

  const customizedWorksheet = useMemo(
    () =>
      generatedWorksheet
        ? applyQuestionCustomizations(
            generatedWorksheet,
            swappedQuestions,
            editedPrompts,
          )
        : null,
    [generatedWorksheet, swappedQuestions, editedPrompts],
  );

  const finalized = useMemo(
    () =>
      customizedWorksheet
        ? finalizeQuestionList(
            customizedWorksheet,
            removedSourceIndices,
            paperOptions.startNumber,
          )
        : null,
    [customizedWorksheet, removedSourceIndices, paperOptions.startNumber],
  );

  const effectiveWorksheet = finalized?.worksheet ?? null;
  const displayedSourceIndices = finalized?.sourceIndices ?? [];

  const editedQuestionIndices = useMemo(() => {
    const set = new Set<number>();
    displayedSourceIndices.forEach((srcIdx, displayIdx) => {
      if (srcIdx in editedPrompts) {
        set.add(displayIdx);
      }
    });
    return set;
  }, [displayedSourceIndices, editedPrompts]);

  const baseDrillSheet = useMemo(
    () => generateArithmeticDrillSheet(drillConfig, seed, grade),
    [drillConfig, seed, grade],
  );

  const finalizedDrill = useMemo(() => {
    const startNumber = paperOptions.startNumber;
    const items: ArithmeticDrillItem[] = [];
    const sourceIndices: number[] = [];
    baseDrillSheet.items.forEach((rawItem, srcIdx) => {
      if (drillRemovedIndices.has(srcIdx)) return;
      const swapped = drillSwaps[srcIdx] ?? rawItem;
      const styleOverride = drillStyleOverrides[srcIdx];
      items.push({
        ...swapped,
        number: startNumber + items.length,
        styleOverride,
      });
      sourceIndices.push(srcIdx);
    });
    const sheet: GeneratedDrillSheet = {
      ...baseDrillSheet,
      items,
    };
    return { sheet, sourceIndices };
  }, [
    baseDrillSheet,
    drillRemovedIndices,
    drillSwaps,
    drillStyleOverrides,
    paperOptions.startNumber,
  ]);

  const effectiveDrillSheet = finalizedDrill.sheet;
  const drillDisplayedSourceIndices = finalizedDrill.sourceIndices;

  const effectiveTitle =
    customTitle !== null
      ? customTitle
      : worksheetMode === 'drills'
        ? effectiveDrillSheet.title
        : (effectiveWorksheet?.title ?? '');

  const handleSwapQuestion = (displayIndex: number) => {
    if (!customizedWorksheet || !effectiveWorksheet) return;
    const sourceIndex = displayedSourceIndices[displayIndex];
    if (sourceIndex === undefined) return;
    const nextSwapCount = (swapCounts[sourceIndex] ?? 0) + 1;
    const existingPrompts = new Set(
      effectiveWorksheet.questions.map((q) => q.prompt.trim().replace(/\s+/g, ' ')),
    );
    const replacement =
      worksheetMode === 'exam'
        ? generateMultiTopicReplacementQuestion(
            customizedWorksheet,
            worksheetConfig,
            sourceIndex,
            nextSwapCount,
            existingPrompts,
            SYLLABUS_OUTCOMES,
          )
        : generateReplacementQuestion(
            worksheetConfig,
            selectedOutcome,
            sourceIndex,
            nextSwapCount,
            existingPrompts,
          );
    if (!replacement) return;

    setSwappedQuestions((prev) => ({ ...prev, [sourceIndex]: replacement }));
    setSwapCounts((prev) => ({ ...prev, [sourceIndex]: nextSwapCount }));
    setEditedPrompts((prev) => {
      if (!(sourceIndex in prev)) return prev;
      const next = { ...prev };
      delete next[sourceIndex];
      return next;
    });
    setAiRemixState((prev) => {
      if (!prev) return null;
      const remaining = prev.remixedSourceIndices.filter(
        (idx) => idx !== sourceIndex,
      );
      return remaining.length > 0
        ? { ...prev, remixedSourceIndices: remaining }
        : null;
    });
  };

  const handleOpenAiRemix = (scope: RemixScope) => {
    if (!hasCheckedProxyRef.current) {
      setIsCheckingProxy(true);
    }
    setRemixModalScope(scope);
  };

  const handleApplyAiRemix = (
    selectedProposals: RemixedQuestionProposal[],
  ) => {
    if (selectedProposals.length === 0) {
      setRemixModalScope(null);
      return;
    }

    const appliedSourceIndices: number[] = [];
    const nextSwapped: Record<number, QuestionItem> = { ...swappedQuestions };
    const nextEdited: Record<number, string> = { ...editedPrompts };

    for (const proposal of selectedProposals) {
      const sourceIndex = displayedSourceIndices[proposal.displayIndex];
      if (sourceIndex === undefined) continue;
      nextSwapped[sourceIndex] = proposal.proposed;
      delete nextEdited[sourceIndex];
      appliedSourceIndices.push(sourceIndex);
    }

    if (appliedSourceIndices.length > 0) {
      setAiRemixState((prev) => {
        if (prev) {
          const merged = new Set([
            ...prev.remixedSourceIndices,
            ...appliedSourceIndices,
          ]);
          return {
            ...prev,
            remixedSourceIndices: Array.from(merged),
          };
        }
        return {
          originalSwappedQuestions: { ...swappedQuestions },
          originalEditedPrompts: { ...editedPrompts },
          remixedSourceIndices: appliedSourceIndices,
        };
      });
      setSwappedQuestions(nextSwapped);
      setEditedPrompts(nextEdited);
    }

    setRemixModalScope(null);
  };

  const handleRevertAiRemix = () => {
    if (!aiRemixState) return;
    setSwappedQuestions(aiRemixState.originalSwappedQuestions);
    setEditedPrompts(aiRemixState.originalEditedPrompts);
    setAiRemixState(null);
  };

  const visibleRemixedCount = useMemo(() => {
    if (!aiRemixState) return 0;
    const remixedSet = new Set(aiRemixState.remixedSourceIndices);
    return displayedSourceIndices.filter((srcIdx) => remixedSet.has(srcIdx))
      .length;
  }, [aiRemixState, displayedSourceIndices]);

  const handleEditQuestionPrompt = (displayIndex: number, prompt: string) => {
    const sourceIndex = displayedSourceIndices[displayIndex];
    if (sourceIndex === undefined) return;
    setEditedPrompts((prev) => ({ ...prev, [sourceIndex]: prompt }));
  };

  const handleResetQuestionPrompt = (displayIndex: number) => {
    const sourceIndex = displayedSourceIndices[displayIndex];
    if (sourceIndex === undefined) return;
    setEditedPrompts((prev) => {
      if (!(sourceIndex in prev)) return prev;
      const next = { ...prev };
      delete next[sourceIndex];
      return next;
    });
  };

  const handleRemoveQuestion = (displayIndex: number) => {
    if (!effectiveWorksheet || effectiveWorksheet.questions.length <= 1) return;
    const sourceIndex = displayedSourceIndices[displayIndex];
    if (sourceIndex === undefined) return;
    setRemovedSourceIndices((prev) => {
      const next = new Set(prev);
      next.add(sourceIndex);
      return next;
    });
  };

  const handleRestoreRemovedQuestions = () => {
    setRemovedSourceIndices(new Set());
  };

  const handleCycleDrillStyle = (displayIndex: number) => {
    const sourceIndex = drillDisplayedSourceIndices[displayIndex];
    const currentItem = effectiveDrillSheet.items[displayIndex];
    if (sourceIndex === undefined || !currentItem) return;
    const currentStyle = resolveDrillItemStyle(currentItem);
    const nextStyle = cycleDrillItemStyle(
      currentStyle,
      currentItem.operator,
      currentItem.problemType,
    );
    setDrillStyleOverrides((prev) => ({ ...prev, [sourceIndex]: nextStyle }));
  };

  const handleSwapDrillItem = (displayIndex: number) => {
    const sourceIndex = drillDisplayedSourceIndices[displayIndex];
    const currentItem = effectiveDrillSheet.items[displayIndex];
    if (sourceIndex === undefined || !currentItem) return;
    const nextSwapCount = (drillSwapCounts[sourceIndex] ?? 0) + 1;
    const existingKeys = new Set(
      effectiveDrillSheet.items.map((item) => item.canonicalKey),
    );
    const replacement = generateReplacementDrillItem(
      drillConfig,
      seed,
      sourceIndex,
      nextSwapCount,
      existingKeys,
      currentItem.operator,
    );
    setDrillSwaps((prev) => ({ ...prev, [sourceIndex]: replacement }));
    setDrillSwapCounts((prev) => ({ ...prev, [sourceIndex]: nextSwapCount }));
  };

  const handleRemoveDrillItem = (displayIndex: number) => {
    if (effectiveDrillSheet.items.length <= 1) return;
    const sourceIndex = drillDisplayedSourceIndices[displayIndex];
    if (sourceIndex === undefined) return;
    setDrillRemovedIndices((prev) => {
      const next = new Set(prev);
      next.add(sourceIndex);
      return next;
    });
  };

  const handleRestoreRemovedDrills = () => {
    setDrillRemovedIndices(new Set());
  };

  const handleApplyDrillPreset = (presetId: DrillPresetId) => {
    setDrillConfig((prev) => applyDrillPreset(prev, presetId));
    setCustomTitle(null);
    const presetMeta = DRILL_PRESETS.find((p) => p.id === presetId);
    if (presetMeta?.grade) {
      setGrade(presetMeta.grade);
    }
  };

  const handleDrillQuestionCountChange = (nextCount: DrillQuestionCount) => {
    setDrillConfig((prev) => ({ ...prev, questionCount: nextCount }));
  };

  const handleGradeChange = (nextGrade: Grade) => {
    setGrade(nextGrade);
    setStrandId('ALL');
    const gradeOutcomes = filterOutcomes({
      grade: nextGrade,
      strandId: 'ALL',
      query: '',
    });
    const firstReady =
      gradeOutcomes.find((o) => o.status === 'ready') ?? gradeOutcomes[0];
    if (firstReady) {
      setSelectedOutcomeCode(firstReady.code);
    }
    setExamBlueprint((prev) =>
      prev.grade === nextGrade
        ? prev
        : createDefaultBlueprintForGrade(nextGrade),
    );
    if (worksheetMode === 'drills' && !drillConfig.timesTablesMode) {
      const gradePreset: DrillPresetId =
        nextGrade === 6
          ? 'g6-extended'
          : nextGrade === 5
            ? 'g5-standard'
            : 'g4-standard';
      setDrillConfig((prev) => applyDrillPreset(prev, gradePreset));
    }
  };

  const handleToggleBlueprintOutcome = (outcomeCode: string) => {
    const normalized = outcomeCode.toUpperCase();
    setExamBlueprint((prev) => {
      const exists = prev.items.some(
        (item) => item.outcomeCode.toUpperCase() === normalized,
      );
      return {
        ...prev,
        items: exists
          ? prev.items.filter(
              (item) => item.outcomeCode.toUpperCase() !== normalized,
            )
          : [
              ...prev.items,
              { outcomeCode: normalized, count: DEFAULT_TOPIC_QUESTIONS },
            ],
      };
    });
  };

  const handleUpdateBlueprintCount = (outcomeCode: string, nextCount: number) => {
    const normalized = outcomeCode.toUpperCase();
    const clamped = clampTopicQuestionCount(nextCount);
    setExamBlueprint((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.outcomeCode.toUpperCase() === normalized
          ? { ...item, count: clamped }
          : item,
      ),
    }));
  };

  const handleMoveBlueprintItem = (index: number, direction: -1 | 1) => {
    setExamBlueprint((prev) => {
      const targetIdx = index + direction;
      if (targetIdx < 0 || targetIdx >= prev.items.length) return prev;
      const nextItems = [...prev.items];
      const [moved] = nextItems.splice(index, 1);
      nextItems.splice(targetIdx, 0, moved);
      return { ...prev, items: nextItems };
    });
  };

  const handleRemoveBlueprintItem = (outcomeCode: string) => {
    const normalized = outcomeCode.toUpperCase();
    setExamBlueprint((prev) => ({
      ...prev,
      items: prev.items.filter(
        (item) => item.outcomeCode.toUpperCase() !== normalized,
      ),
    }));
  };

  const clearWorksheetCustomizations = () => {
    setSwappedQuestions({});
    setSwapCounts({});
    setEditedPrompts({});
    setRemovedSourceIndices(new Set());
    setAiRemixState(null);
    setRemixModalScope(null);
  };

  const handleLoadBlueprint = (bp: ExamBlueprint) => {
    if (bp.id !== examBlueprint.id) {
      clearWorksheetCustomizations();
    }
    setExamBlueprint(cloneBlueprint(bp));
    setCustomTitle(null);
  };

  const handleSaveCurrentBlueprint = () => {
    const titleToSave =
      (customTitle !== null && customTitle.trim()
        ? customTitle.trim()
        : examBlueprint.title.trim()) || `Grade ${grade} Custom Unit Test`;
    const isPresetId = examBlueprint.id.startsWith('preset-');
    const idToSave = isPresetId
      ? `saved-g${grade}-${Date.now()}`
      : examBlueprint.id;
    const toSave: ExamBlueprint = {
      ...cloneBlueprint(examBlueprint),
      id: idToSave,
      title: titleToSave,
      grade,
    };
    const nextSaved = saveBlueprint(toSave);
    setSavedBlueprints(nextSaved);
    setExamBlueprint(toSave);
  };

  const handleDeleteSavedBlueprint = (id: string) => {
    const nextSaved = deleteSavedBlueprint(id);
    setSavedBlueprints(nextSaved);
    if (examBlueprint.id === id) {
      clearWorksheetCustomizations();
      setExamBlueprint(createDefaultBlueprintForGrade(grade));
    }
  };

  const handleClearBlueprint = () => {
    setExamBlueprint((prev) => ({
      ...prev,
      id: `custom-g${grade}-${Date.now()}`,
      title: `Grade ${grade} Custom Unit Test`,
      items: [],
    }));
  };

  const examTotalQuestions = effectiveWorksheet?.questions.length ?? 0;
  const examTotalMarks =
    effectiveWorksheet?.questions.reduce((sum, q) => sum + (q.marks ?? 1), 0) ??
    0;

  const examPanelNode = (
    <ExamBlueprintPanel
      blueprint={examBlueprint}
      outcomeByCode={outcomeByCode}
      totalQuestions={examTotalQuestions}
      totalMarks={examTotalMarks}
      onUpdateItemCount={handleUpdateBlueprintCount}
      onMoveItem={handleMoveBlueprintItem}
      onRemoveItem={handleRemoveBlueprintItem}
      onToggleSectionHeaders={(show) =>
        setExamBlueprint((prev) => ({ ...prev, showSectionHeaders: show }))
      }
      onBrowseTopics={() => setExamSubTab('browse')}
    />
  );

  const drillsPanelNode = (
    <ArithmeticDrillPanel
      config={drillConfig}
      onChange={setDrillConfig}
      onApplyPreset={handleApplyDrillPreset}
    />
  );

  const handleJumpToReady = () => {
    setGrade(4);
    setStrandId('ALL');
    setSearchQuery('');
    setSelectedOutcomeCode(INITIAL_OUTCOME_CODE);
  };

  const handleSchoolNameChange = (name: string) => {
    setPaperOptions((prev) => ({ ...prev, schoolName: name }));
  };

  const handleTightenToFitOnePage = () => {
    setPaperOptions((prev) => {
      if (prev.spacing !== 'compact') {
        return { ...prev, spacing: 'compact' };
      }
      if (prev.answerLines === 'standard') {
        return { ...prev, answerLines: 'tight' };
      }
      return prev;
    });
  };

  const handleOpenWorksheetFromPlan = (
    targetGrade: Grade,
    outcomeCode: string,
  ) => {
    setGrade(targetGrade);
    setStrandId('ALL');
    setSearchQuery('');
    setWorksheetMode('single');
    setSelectedOutcomeCode(outcomeCode);
    setStudioMode('worksheets');
  };

  const handleOpenTeachFromPlan = (
    targetGrade: Grade,
    outcomeCode: string,
  ) => {
    setGrade(targetGrade);
    setStrandId('ALL');
    setSearchQuery('');
    setSelectedOutcomeCode(outcomeCode);
    setStudioMode('teach');
  };

  const handleOpenPuzzleFromPlan = (
    targetGrade: Grade,
    outcomeCode: string,
  ) => {
    const unit = getUnitForOutcomeCode(outcomeCode);
    setGrade(targetGrade);
    setRequestedPuzzleUnitId(unit?.id ?? null);
    setStudioMode('puzzles');
  };

  return (
    <div className="studio-shell app-viewport-shell flex w-full flex-col overflow-hidden bg-stage text-ink">
      <StudioModeHeader mode={studioMode} onModeChange={setStudioMode} />

      {studioMode === 'markbook' ? (
        <MarkbookWorkspace />
      ) : studioMode === 'plan' ? (
        <LessonPlanWorkspace
          initialGrade={grade}
          initialOutcomeCode={selectedOutcome.code}
          sidebarCollapsed={desktopSidebarCollapsed}
          onToggleSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
          onOpenMatchingWorksheet={handleOpenWorksheetFromPlan}
          onOpenMatchingTeach={handleOpenTeachFromPlan}
          onOpenMatchingPuzzle={handleOpenPuzzleFromPlan}
        />
      ) : studioMode === 'puzzles' ? (
        <PuzzlesWorkspace
          grade={grade}
          onGradeChange={handleGradeChange}
          fontFamily={paperOptions.fontFamily}
          schoolName={paperOptions.schoolName}
          sidebarCollapsed={desktopSidebarCollapsed}
          onToggleSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
          requestedUnitId={requestedPuzzleUnitId}
        />
      ) : studioMode === 'teach' ? (
        <TeachWorkspace
          grade={grade}
          onGradeChange={handleGradeChange}
          strandId={strandId}
          onStrandChange={setStrandId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          outcomes={filteredOutcomes}
          selectedOutcome={selectedOutcome}
          onSelectOutcome={setSelectedOutcomeCode}
          seed={teachSeed}
          onSeedChange={setTeachSeed}
          onRegenerateSeed={() => setTeachSeed(generateWorksheetSeed())}
          schoolName={paperOptions.schoolName}
          initialLabId={initialLabId}
          sidebarCollapsed={desktopSidebarCollapsed}
          onToggleSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
        />
      ) : (
        <div className="studio-shell flex min-h-0 flex-1 w-full overflow-hidden">
          {/* Desktop Left Sidebar */}
          {!desktopSidebarCollapsed && (
            <div
              data-testid="desktop-sidebar-panel"
              className="no-print hidden h-full w-[296px] shrink-0 lg:block"
            >
              <StudioSidebar
                grade={grade}
                onGradeChange={handleGradeChange}
                strandId={strandId}
                onStrandChange={setStrandId}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                outcomes={filteredOutcomes}
                selectedOutcomeCode={selectedOutcome.code}
                onSelectOutcome={setSelectedOutcomeCode}
                hideDesktopMasthead
                worksheetMode={worksheetMode}
                onWorksheetModeChange={setWorksheetMode}
                examBlueprint={examBlueprint}
                onToggleBlueprintOutcome={handleToggleBlueprintOutcome}
                examPanel={examPanelNode}
                drillsPanel={drillsPanelNode}
                examSubTab={examSubTab}
                onExamSubTabChange={setExamSubTab}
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
                  onGradeChange={handleGradeChange}
                  strandId={strandId}
                  onStrandChange={setStrandId}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  outcomes={filteredOutcomes}
                  selectedOutcomeCode={selectedOutcome.code}
                  onSelectOutcome={setSelectedOutcomeCode}
                  onCloseMobile={() => setMobileSidebarOpen(false)}
                  worksheetMode={worksheetMode}
                  onWorksheetModeChange={setWorksheetMode}
                  examBlueprint={examBlueprint}
                  onToggleBlueprintOutcome={handleToggleBlueprintOutcome}
                  examPanel={examPanelNode}
                  drillsPanel={drillsPanelNode}
                  examSubTab={examSubTab}
                  onExamSubTabChange={setExamSubTab}
                />
              </div>
            </div>
          )}

          {/* Right Main Column: Action Bar + Live A4 Stage */}
          <div className="studio-main flex min-w-0 flex-1 flex-col overflow-x-clip">
            <TopActionBar
              tier={tier}
              onTierChange={setTier}
              questionCount={questionCount}
              onQuestionCountChange={setQuestionCount}
              seed={seed}
              onSeedChange={setSeed}
              onRegenerateSeed={() => setSeed(generateWorksheetSeed())}
              includeAnswerKey={includeAnswerKey}
              onToggleAnswerKey={() => setIncludeAnswerKey((v) => !v)}
              paperOptions={paperOptions}
              onPaperOptionsChange={setPaperOptions}
              canPrint={
                worksheetMode === 'drills'
                  ? effectiveDrillSheet.items.length > 0
                  : generatedWorksheet !== null
              }
              onPrint={() => window.print()}
              onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
              sidebarCollapsed={desktopSidebarCollapsed}
              onToggleSidebar={() => setDesktopSidebarCollapsed((v) => !v)}
              isExamBuilder={worksheetMode === 'exam'}
              examQuestionCount={examTotalQuestions}
              examTopicCount={examBlueprint.items.length}
              examBlueprint={examBlueprint}
              examPresets={gradePresets}
              examSavedBlueprints={savedBlueprints}
              onLoadExamBlueprint={handleLoadBlueprint}
              onSaveExamBlueprint={handleSaveCurrentBlueprint}
              onDeleteSavedExamBlueprint={handleDeleteSavedBlueprint}
              onClearExamBlueprint={handleClearBlueprint}
              isDrillsMode={worksheetMode === 'drills'}
              drillQuestionCount={drillConfig.questionCount}
              drillColumnOverride={drillConfig.columnOverride}
              onDrillQuestionCountChange={handleDrillQuestionCountChange}
              onOpenAiRemix={
                worksheetMode === 'drills'
                  ? undefined
                  : () => handleOpenAiRemix({ kind: 'worksheet' })
              }
              canAiRemix={
                worksheetMode !== 'drills' && effectiveWorksheet !== null
              }
            />

            <main className="print-stage flex-1 overflow-y-auto px-3 py-6 sm:px-6 lg:py-8">
              {worksheetMode === 'drills' ? (
                <>
                  {drillRemovedIndices.size > 0 && (
                    <div
                      data-testid="restore-removed-drills-banner"
                      className="no-print mx-auto mb-3 flex max-w-[794px] flex-wrap items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-2 text-[13px] text-ink shadow-xs"
                    >
                      <span className="font-medium text-ink-muted">
                        {drillRemovedIndices.size}{' '}
                        {drillRemovedIndices.size === 1 ? 'drill' : 'drills'}{' '}
                        removed from this sheet
                      </span>
                      <button
                        type="button"
                        data-testid="restore-removed-drills-btn"
                        onClick={handleRestoreRemovedDrills}
                        className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-semibold text-ink hover:border-accent hover:text-accent"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore {drillRemovedIndices.size} removed</span>
                      </button>
                    </div>
                  )}
                  <ArithmeticDrillSheet
                    sheet={effectiveDrillSheet}
                    paperOptions={paperOptions}
                    includeAnswerKey={includeAnswerKey}
                    customTitle={effectiveTitle}
                    onCustomTitleChange={setCustomTitle}
                    onSchoolNameChange={handleSchoolNameChange}
                    onTightenToFitOnePage={handleTightenToFitOnePage}
                    onCycleItemStyle={handleCycleDrillStyle}
                    onSwapItem={handleSwapDrillItem}
                    onRemoveItem={handleRemoveDrillItem}
                    canRemoveItem={effectiveDrillSheet.items.length > 1}
                  />
                </>
              ) : effectiveWorksheet ? (
                <>
                  {removedSourceIndices.size > 0 && (
                    <div
                      data-testid="restore-removed-questions-banner"
                      className="no-print mx-auto mb-3 flex max-w-[794px] flex-wrap items-center justify-between gap-2 rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-2 text-[13px] text-ink shadow-xs"
                    >
                      <span className="font-medium text-ink-muted">
                        {removedSourceIndices.size}{' '}
                        {removedSourceIndices.size === 1
                          ? 'question'
                          : 'questions'}{' '}
                        removed from this sheet
                      </span>
                      <button
                        type="button"
                        data-testid="restore-removed-questions-btn"
                        onClick={handleRestoreRemovedQuestions}
                        className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1 text-[12.5px] font-semibold text-ink hover:border-accent hover:text-accent"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Restore {removedSourceIndices.size} removed</span>
                      </button>
                    </div>
                  )}
                  {visibleRemixedCount > 0 && (
                    <div
                      data-testid="ai-remix-revert-banner"
                      className="no-print mx-auto mb-4 flex max-w-[794px] flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent-soft px-3.5 py-2 text-[13px] text-ink shadow-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="h-4 w-4 shrink-0 text-accent" />
                        <span className="font-medium">
                          AI Remixed ({visibleRemixedCount}{' '}
                          {visibleRemixedCount === 1
                            ? 'question'
                            : 'questions'}
                          ) — verify Page 2 answers before printing
                        </span>
                      </div>
                      <button
                        type="button"
                        data-testid="revert-ai-remix-btn"
                        onClick={handleRevertAiRemix}
                        className="studio-transition inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border-strong bg-surface-elevated px-2.5 py-1 text-[12.5px] font-semibold text-ink hover:border-accent hover:text-accent"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Revert to Original</span>
                      </button>
                    </div>
                  )}
                  <A4WorksheetPreview
                    worksheet={effectiveWorksheet}
                    paperOptions={paperOptions}
                    customTitle={effectiveTitle}
                    onCustomTitleChange={setCustomTitle}
                    onSchoolNameChange={handleSchoolNameChange}
                    onTightenToFitOnePage={handleTightenToFitOnePage}
                    onSwapQuestion={handleSwapQuestion}
                    onRemixQuestion={(index) =>
                      handleOpenAiRemix({ kind: 'single', questionIndex: index })
                    }
                    onEditQuestionPrompt={handleEditQuestionPrompt}
                    onResetQuestionPrompt={handleResetQuestionPrompt}
                    onRemoveQuestion={handleRemoveQuestion}
                    canRemoveQuestion={effectiveWorksheet.questions.length > 1}
                    editedQuestionIndices={editedQuestionIndices}
                  />
                </>
              ) : worksheetMode === 'exam' ? (
                <div className="no-print mx-auto mt-10 max-w-[520px] rounded-xl border border-border-strong bg-surface-elevated p-6 text-center shadow-sm">
                  <h2 className="text-[17px] font-bold text-ink">
                    Build a Multi-Topic Unit Test
                  </h2>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-muted">
                    {gradePresets.length > 0
                      ? `Select one or more Grade ${grade} NIE outcomes from Browse Topics to add sections, or load a Unit Test Preset below.`
                      : `Select one or more Grade ${grade} NIE outcomes from Browse Topics to build your custom unit test.`}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      data-testid="exam-empty-browse-btn"
                      onClick={() => {
                        setExamSubTab('browse');
                        setDesktopSidebarCollapsed(false);
                        if (
                          typeof window !== 'undefined' &&
                          window.innerWidth < 1024
                        ) {
                          setMobileSidebarOpen(true);
                        }
                      }}
                      className="studio-transition rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-[13px] font-semibold text-ink hover:border-accent hover:text-accent"
                    >
                      Browse Topics
                    </button>
                    {gradePresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleLoadBlueprint(preset)}
                        className="studio-transition rounded-lg bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover"
                      >
                        {preset.title}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <ComingSoonPreview
                  outcome={selectedOutcome}
                  onJumpToReady={handleJumpToReady}
                />
              )}
            </main>
          </div>

          {remixModalScope && effectiveWorksheet && (
            <WorksheetRemixModal
              worksheet={effectiveWorksheet}
              scope={remixModalScope}
              proxyStatus={proxyStatus}
              isCheckingProxy={isCheckingProxy}
              onApply={handleApplyAiRemix}
              onCancel={() => setRemixModalScope(null)}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default App;
