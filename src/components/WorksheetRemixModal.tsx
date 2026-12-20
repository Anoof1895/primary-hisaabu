import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  Loader2,
  Settings,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SCANNER_MODEL,
  getNextFallbackModel,
  loadScannerSettings,
  saveScannerSettings,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
  type ScannerSettings,
} from '../engine/marksheetScanner';
import type { GeneratedWorksheet } from '../engine/types';
import {
  getRemixContextSummary,
  MAX_SELECTED_PRESETS,
  REMIX_PRESETS,
  requestWorksheetRefine,
  requestWorksheetRemix,
  shouldAutoKeepVisuals,
  type RemixedQuestionProposal,
  type RemixPresetId,
  type RemixScope,
} from '../engine/worksheetRemix';
import { ScannerSettingsModal } from './markbook/ScannerSettingsModal';
import { ArabicIndicText } from './puzzles/MathText';
import { QuestionVisualRenderer } from './visuals/QuestionVisualRenderer';

export interface WorksheetRemixModalProps {
  worksheet: GeneratedWorksheet;
  scope: RemixScope;
  proxyStatus?: ProxyStatus;
  isCheckingProxy?: boolean;
  scannerSettings?: ScannerSettings;
  onApply: (selectedProposals: RemixedQuestionProposal[]) => void;
  onCancel: () => void;
}

type ModalStage = 'configure' | 'review';

export function WorksheetRemixModal({
  worksheet,
  scope,
  proxyStatus = UNCONFIGURED_PROXY_STATUS,
  isCheckingProxy = false,
  scannerSettings,
  onApply,
  onCancel,
}: WorksheetRemixModalProps) {
  const [localSettings, setLocalSettings] = useState<ScannerSettings>(
    () => scannerSettings ?? loadScannerSettings(),
  );
  useEffect(() => {
    if (scannerSettings) {
      setLocalSettings(scannerSettings);
    }
  }, [scannerSettings]);
  const [showScannerSettings, setShowScannerSettings] = useState(false);

  const effectiveSettings = localSettings;
  const isProxyActive = proxyStatus.configured && proxyStatus.keyCount > 0;
  const hasLocalKeys = effectiveSettings.apiKeys.length > 0;
  const hasAnyKeys = isProxyActive || hasLocalKeys;
  const defaultModel =
    effectiveSettings.model?.trim() ||
    proxyStatus.defaultModel?.trim() ||
    DEFAULT_SCANNER_MODEL;

  const [modelOverride, setModelOverride] = useState<string | null>(null);
  const activeModel = modelOverride ?? defaultModel;
  const nextFallbackModel = getNextFallbackModel(activeModel);
  const [lastModelInfo, setLastModelInfo] = useState<{
    usedModel: string;
    fallbackFrom?: string;
  } | null>(null);

  const contextSummary = useMemo(
    () => getRemixContextSummary(worksheet, scope),
    [worksheet, scope],
  );

  const isSingleQuestion = scope.kind === 'single';
  const singleTargetQuestion =
    scope.kind === 'single'
      ? worksheet.questions[scope.questionIndex]
      : undefined;

  const [stage, setStage] = useState<ModalStage>('configure');
  const [selectedPresets, setSelectedPresets] = useState<RemixPresetId[]>([]);
  const [customInstruction, setCustomInstruction] = useState('');
  const [keepExistingVisuals, setKeepExistingVisuals] = useState(true);
  const [visualToggleTouched, setVisualToggleTouched] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [loadingKind, setLoadingKind] = useState<'generate' | 'refine'>(
    'generate',
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [proposals, setProposals] = useState<RemixedQuestionProposal[]>([]);
  const [selectedDisplayIndices, setSelectedDisplayIndices] = useState<
    Set<number>
  >(() => new Set());
  const [followUpText, setFollowUpText] = useState('');
  const [priorRefinements, setPriorRefinements] = useState<string[]>([]);
  const [draftVersion, setDraftVersion] = useState(1);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const refineInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    dialogRef.current?.focus();
    return () => {
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (showScannerSettings) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (stage === 'review') {
        if (document.activeElement === refineInputRef.current) {
          refineInputRef.current?.blur();
          return;
        }
        if (proposals.length > 0 && !confirmDiscard) {
          setConfirmDiscard(true);
          return;
        }
      }
      abortControllerRef.current?.abort();
      onCancel();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onCancel, showScannerSettings, stage, proposals.length, confirmDiscard]);

  const handleSaveScannerSettings = (next: ScannerSettings) => {
    saveScannerSettings(next);
    setLocalSettings(next);
    setModelOverride(null);
    setErrorMsg(null);
  };

  const handleTogglePreset = (presetId: RemixPresetId) => {
    setSelectedPresets((prev) => {
      let next: RemixPresetId[];
      if (prev.includes(presetId)) {
        next = prev.filter((id) => id !== presetId);
      } else if (prev.length >= MAX_SELECTED_PRESETS) {
        next = [...prev.slice(1), presetId];
      } else {
        next = [...prev, presetId];
      }

      if (!visualToggleTouched) {
        setKeepExistingVisuals(shouldAutoKeepVisuals(next));
      }
      return next;
    });
    setErrorMsg(null);
  };

  const handleKeepVisualsChange = (checked: boolean) => {
    setVisualToggleTouched(true);
    setKeepExistingVisuals(checked);
  };

  const canGenerate =
    !isLoading &&
    (selectedPresets.length > 0 || customInstruction.trim().length > 0);

  const handleGeneratePreview = async (overrideModel?: string) => {
    if (
      isLoading ||
      (selectedPresets.length === 0 && customInstruction.trim().length === 0)
    ) {
      return;
    }
    const modelForAttempt = overrideModel ?? activeModel;
    if (overrideModel) {
      setModelOverride(overrideModel);
    }
    setErrorMsg(null);
    setIsLoading(true);
    setLoadingKind('generate');

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await requestWorksheetRemix(
        {
          worksheet,
          scope,
          presetIds: selectedPresets,
          customInstruction,
          keepExistingVisuals,
        },
        {
          proxyStatus,
          scannerSettings: effectiveSettings,
          modelOverride: modelForAttempt,
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setProposals(result.proposals);
      setSelectedDisplayIndices(
        new Set(result.proposals.map((p) => p.displayIndex)),
      );
      setLastModelInfo({
        usedModel: result.usedModel,
        fallbackFrom: result.fallbackFrom,
      });
      setPriorRefinements([]);
      setFollowUpText('');
      setDraftVersion(1);
      setConfirmDiscard(false);
      setStage('review');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not generate AI remix preview. Please try again.',
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  const runRefineAttempt = async (overrideModel?: string) => {
    const tweak = followUpText.trim();
    if (!tweak || isLoading || proposals.length === 0) return;

    const modelForAttempt = overrideModel ?? activeModel;
    if (overrideModel) {
      setModelOverride(overrideModel);
    }
    setErrorMsg(null);
    setIsLoading(true);
    setLoadingKind('refine');

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const result = await requestWorksheetRefine(
        {
          worksheet,
          scope,
          presetIds: selectedPresets,
          originalCustomInstruction: customInstruction,
          keepExistingVisuals,
          currentProposal: proposals,
          followUpInstruction: tweak,
          priorRefinements,
        },
        {
          proxyStatus,
          scannerSettings: effectiveSettings,
          modelOverride: modelForAttempt,
          signal: controller.signal,
        },
      );

      if (controller.signal.aborted) return;

      setProposals(result.proposals);
      setLastModelInfo({
        usedModel: result.usedModel,
        fallbackFrom: result.fallbackFrom,
      });
      setSelectedDisplayIndices((prev) => {
        const next = new Set<number>();
        for (const p of result.proposals) {
          if (prev.has(p.displayIndex) || prev.size === 0) {
            next.add(p.displayIndex);
          }
        }
        return next.size > 0
          ? next
          : new Set(result.proposals.map((p) => p.displayIndex));
      });
      setPriorRefinements((prev) => [...prev, tweak]);
      setFollowUpText('');
      setDraftVersion((v) => v + 1);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not refine the AI proposal. Please try again.',
      );
    } finally {
      if (abortControllerRef.current === controller) {
        setIsLoading(false);
      }
    }
  };

  const handleRefineProposal = async (e: React.FormEvent) => {
    e.preventDefault();
    await runRefineAttempt();
  };

  const toggleSelectProposal = (displayIndex: number) => {
    setSelectedDisplayIndices((prev) => {
      const next = new Set(prev);
      if (next.has(displayIndex)) {
        next.delete(displayIndex);
      } else {
        next.add(displayIndex);
      }
      return next;
    });
  };

  const handleSelectAll = () => {
    setSelectedDisplayIndices(new Set(proposals.map((p) => p.displayIndex)));
  };

  const handleSelectNone = () => {
    setSelectedDisplayIndices(new Set());
  };

  const selectedProposals = useMemo(
    () => proposals.filter((p) => selectedDisplayIndices.has(p.displayIndex)),
    [proposals, selectedDisplayIndices],
  );

  const handleApplySelected = () => {
    if (selectedProposals.length === 0 || isLoading) return;
    onApply(selectedProposals);
  };

  const handleCancelClick = () => {
    abortControllerRef.current?.abort();
    onCancel();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || showScannerSettings) return;
    if (stage === 'configure') {
      if (!isLoading) {
        handleCancelClick();
      }
      return;
    }
    if (proposals.length > 0) {
      setConfirmDiscard(true);
    } else if (!isLoading) {
      handleCancelClick();
    }
  };

  const modalTitle =
    stage === 'configure'
      ? isSingleQuestion && singleTargetQuestion
        ? `AI Remix · Question ${singleTargetQuestion.number}`
        : 'AI Worksheet Remix'
      : isSingleQuestion && singleTargetQuestion
        ? `Review Proposal · Question ${singleTargetQuestion.number}`
        : 'Review AI Remix Proposal';

  return (
    <>
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={modalTitle}
      data-testid="worksheet-remix-modal"
      onClick={handleBackdropClick}
      className="no-print safe-pb-modal fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-2 backdrop-blur-[1px] outline-none sm:p-4"
    >
      <div
        className={`flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-xl ${
          stage === 'review' ? 'max-w-[1040px]' : 'max-w-[680px]'
        }`}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-accent" />
              <h2 className="text-[16px] font-bold text-ink">{modalTitle}</h2>
              {stage === 'review' && (
                <span className="tabular-nums rounded-md border border-border bg-surface px-2 py-0.5 text-[11.5px] font-semibold text-ink-muted">
                  Draft v{draftVersion}
                </span>
              )}
              {stage === 'review' && lastModelInfo?.fallbackFrom && (
                <span
                  data-testid="remix-fallback-pill"
                  className="rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium text-accent"
                >
                  Generated with {lastModelInfo.usedModel} (
                  {lastModelInfo.fallbackFrom} busy)
                </span>
              )}
            </div>
            <p
              data-testid="remix-context-badge"
              className="tabular-nums mt-0.5 text-[12.5px] text-ink-muted"
            >
              {contextSummary.badgeText}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCancelClick}
            aria-label="Close AI Remix"
            className="studio-transition shrink-0 rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* STAGE A: CONFIGURE PROMPT */}
        {stage === 'configure' && (
          <>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
              {/* Single-question context preview */}
              {isSingleQuestion && singleTargetQuestion && (
                <div className="rounded-lg border border-border bg-surface p-3">
                  <p className="text-[11.5px] font-semibold text-ink-muted">
                    Current Question {singleTargetQuestion.number}
                    {singleTargetQuestion.sectionCode
                      ? ` · ${singleTargetQuestion.sectionCode}`
                      : ''}
                  </p>
                  <p className="mt-1 text-[13.5px] leading-snug text-ink">
                    <ArabicIndicText text={singleTargetQuestion.prompt} />
                  </p>
                  {singleTargetQuestion.dhivehiText && (
                    <div
                      data-testid="stage-a-dhivehi-preview"
                      className="mt-2 border-r-2 border-ink bg-white pr-3 pl-2 py-1 text-right"
                    >
                      <p className="text-[14px] text-ink">
                        <span className="dhivehi" lang="dv">
                          {singleTargetQuestion.dhivehiText}
                        </span>
                      </p>
                    </div>
                  )}
                  {singleTargetQuestion.visual && (
                    <div
                      data-testid="stage-a-visual-preview"
                      className="mt-2 flex h-[110px] w-full max-w-[260px] items-center justify-center rounded-md border border-border bg-white p-2"
                    >
                      <QuestionVisualRenderer
                        visual={singleTargetQuestion.visual}
                        mode="question"
                        fitContainer
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Quick-Click Presets */}
              <div>
                <div className="mb-2 flex items-baseline justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-ink">
                    Choose a remix style
                  </span>
                  <span className="text-[12px] text-ink-muted">
                    Select 1 or combine up to {MAX_SELECTED_PRESETS}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {REMIX_PRESETS.map((preset) => {
                    const active = selectedPresets.includes(preset.id);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`remix-preset-${preset.id}`}
                        disabled={isLoading}
                        onClick={() => handleTogglePreset(preset.id)}
                        title={preset.shortHint}
                        className={`studio-transition flex min-h-[44px] flex-col items-start justify-center rounded-lg border px-3 py-2 text-left disabled:opacity-50 ${
                          active
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-border bg-surface text-ink hover:border-border-strong hover:bg-surface-elevated'
                        }`}
                      >
                        <span className="flex w-full items-center justify-between gap-1.5 text-[13px] font-semibold leading-tight">
                          <span>{preset.label}</span>
                          {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </span>
                        <span
                          className={`mt-0.5 line-clamp-2 text-[11.5px] leading-snug ${
                            active ? 'text-accent/85' : 'text-ink-muted'
                          }`}
                        >
                          {preset.shortHint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Free-text custom prompt box */}
              <div>
                <label
                  htmlFor="remix-custom-prompt"
                  className="mb-1.5 block text-[13.5px] font-semibold text-ink"
                >
                  Custom instruction{' '}
                  <span className="font-normal text-ink-muted">(optional)</span>
                </label>
                <textarea
                  id="remix-custom-prompt"
                  rows={3}
                  value={customInstruction}
                  onChange={(e) => {
                    setCustomInstruction(e.target.value);
                    setErrorMsg(null);
                  }}
                  disabled={isLoading}
                  placeholder={
                    isSingleQuestion
                      ? 'e.g. Turn this into a dhoni timetable word problem or ask students to justify whether a claim is true...'
                      : 'e.g. Include one True/False question, use Addu Atoll ferry prices, and keep all answers as whole numbers...'
                  }
                  className="w-full resize-y rounded-lg border border-border bg-surface px-3 py-2 text-[13.5px] leading-relaxed text-ink placeholder:text-ink-muted/65 focus:border-accent focus:bg-surface-elevated focus:outline-none disabled:opacity-60"
                />
              </div>

              {/* Diagram Preservation Toggle */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5 select-none">
                <input
                  type="checkbox"
                  data-testid="keep-visuals-toggle"
                  checked={keepExistingVisuals}
                  disabled={isLoading}
                  onChange={(e) => handleKeepVisualsChange(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-border-strong accent-accent"
                />
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-ink">
                    Keep existing diagrams where possible
                  </span>
                  <span className="block text-[12px] leading-snug text-ink-muted">
                    Auto-unchecked for Fresh Question Styles and Spot the Mistake
                    so AI can vary formats or generate fresh print-safe diagrams.
                  </span>
                </span>
              </label>

              {/* Missing API Keys Notice */}
              {!isCheckingProxy && !hasAnyKeys && (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-lg border border-[#d97706]/40 bg-[#fef3c7] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[#92400e]"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    No Gemini API keys detected yet. Configure{' '}
                    <code className="font-semibold">GEMINI_API_KEYS</code> on the
                    server or add local fallback keys in{' '}
                    <button
                      type="button"
                      onClick={() => setShowScannerSettings(true)}
                      className="font-semibold underline underline-offset-2 hover:text-[#78350f]"
                    >
                      Scanner Settings
                    </button>
                    .
                  </p>
                </div>
              )}

              {/* Error Banner */}
              {errorMsg && (
                <div
                  role="alert"
                  data-testid="remix-error-banner"
                  className="flex flex-col gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#991b1b] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{errorMsg}</p>
                  </div>
                  {nextFallbackModel && (
                    <button
                      type="button"
                      data-testid="retry-next-model-btn"
                      disabled={isLoading}
                      onClick={() => void handleGeneratePreview(nextFallbackModel)}
                      className="studio-transition shrink-0 self-start rounded-md border border-[#991b1b]/30 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#991b1b] hover:border-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-50 sm:self-center"
                    >
                      Retry with {nextFallbackModel}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Stage A Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-muted">
                {isProxyActive ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-ready" />
                    <span>
                      Server Proxy ({proxyStatus.keyCount}{' '}
                      {proxyStatus.keyCount === 1 ? 'key' : 'keys'}) ·{' '}
                      {activeModel}
                    </span>
                  </span>
                ) : hasLocalKeys ? (
                  <span>
                    Local browser keys ({effectiveSettings.apiKeys.length}) ·{' '}
                    {activeModel}
                  </span>
                ) : (
                  <span>Preview never modifies your live sheet</span>
                )}
                <button
                  type="button"
                  data-testid="remix-scanner-settings-btn"
                  onClick={() => setShowScannerSettings(true)}
                  className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent-soft"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>Scanner Settings</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCancelClick}
                  className="studio-transition rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-[13px] font-medium text-ink hover:border-border-strong"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="generate-preview-btn"
                  onClick={() => void handleGeneratePreview()}
                  disabled={!canGenerate}
                  title={
                    !canGenerate
                      ? isLoading
                        ? 'Generating preview...'
                        : 'Select a remix preset or enter a custom instruction first'
                      : undefined
                  }
                  className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isLoading && loadingKind === 'generate' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating preview...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Generate Preview</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}

        {/* STAGE B: BEFORE-VS-AFTER REVIEW & ITERATIVE REFINE */}
        {stage === 'review' && (
          <>
            {/* Top Controls + Follow-Up Refine Bar */}
            <div className="shrink-0 space-y-2.5 border-b border-border bg-surface px-4 py-3 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => {
                    setConfirmDiscard(false);
                    setStage('configure');
                    setErrorMsg(null);
                  }}
                  className="studio-transition inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12.5px] font-medium text-ink-muted hover:bg-surface-elevated hover:text-ink disabled:opacity-50"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Presets</span>
                </button>

                {proposals.length > 1 && (
                  <div className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="tabular-nums font-medium text-ink-muted">
                      Selected:{' '}
                      <strong className="font-semibold text-ink">
                        {selectedProposals.length}
                      </strong>{' '}
                      of {proposals.length}
                    </span>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleSelectAll}
                      className="studio-transition font-medium text-accent hover:underline disabled:opacity-45"
                    >
                      Select All
                    </button>
                    <span className="text-border-strong" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={handleSelectNone}
                      className="studio-transition font-medium text-ink-muted hover:text-ink hover:underline disabled:opacity-45"
                    >
                      Select None
                    </button>
                  </div>
                )}
              </div>

              {/* Follow-Up Refine Form */}
              <form
                onSubmit={(e) => void handleRefineProposal(e)}
                className="flex flex-col gap-2 sm:flex-row sm:items-center"
              >
                <label htmlFor="remix-refine-input" className="sr-only">
                  Follow-up refinement instruction
                </label>
                <input
                  ref={refineInputRef}
                  id="remix-refine-input"
                  data-testid="refine-proposal-input"
                  type="text"
                  value={followUpText}
                  onChange={(e) => {
                    setFollowUpText(e.target.value);
                    setErrorMsg(null);
                  }}
                  disabled={isLoading}
                  placeholder="Request another tweak before applying... e.g. Make Q2 simpler or use a dhoni context"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface-elevated px-3 py-2 text-[13px] text-ink placeholder:text-ink-muted/65 focus:border-accent focus:outline-none disabled:opacity-60"
                />
                <button
                  type="submit"
                  data-testid="refine-proposal-btn"
                  disabled={isLoading || followUpText.trim().length === 0}
                  className="studio-transition inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-2 text-[13px] font-semibold text-ink hover:border-accent hover:text-accent disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isLoading && loadingKind === 'refine' ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>Refining...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-3.5 w-3.5" />
                      <span>Refine Proposal</span>
                    </>
                  )}
                </button>
              </form>

              {errorMsg && (
                <div
                  role="alert"
                  data-testid="remix-review-error"
                  className="flex flex-col gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-[12.5px] leading-relaxed text-[#991b1b] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{errorMsg}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1.5 self-start sm:self-center">
                    <button
                      type="button"
                      data-testid="remix-review-scanner-settings-btn"
                      onClick={() => setShowScannerSettings(true)}
                      className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-md border border-[#991b1b]/25 bg-white px-2 py-1 text-[12px] font-medium text-[#991b1b] hover:border-[#991b1b] hover:bg-[#fef2f2]"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>Scanner Settings</span>
                    </button>
                    {nextFallbackModel && (
                      <button
                        type="button"
                        data-testid="retry-next-model-btn"
                        disabled={isLoading || followUpText.trim().length === 0}
                        onClick={() => void runRefineAttempt(nextFallbackModel)}
                        className="studio-transition shrink-0 rounded-md border border-[#991b1b]/30 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#991b1b] hover:border-[#991b1b] hover:bg-[#fef2f2] disabled:opacity-50"
                      >
                        Retry with {nextFallbackModel}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Side-by-Side Before-vs-After Proposal List */}
            <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto p-4 sm:p-5">
              {proposals.map((proposal) => {
                const isSelected = selectedDisplayIndices.has(
                  proposal.displayIndex,
                );
                const origMarks = proposal.original.marks ?? 1;
                const propMarks = proposal.proposed.marks ?? 1;
                const visualNote =
                  proposal.visualMode === 'keep'
                    ? 'Diagram kept'
                    : proposal.visualMode === 'replace'
                      ? 'New diagram'
                      : 'Text-only';

                return (
                  <section
                    key={`${proposal.displayIndex}-${proposal.proposed.id}`}
                    data-testid={`remix-proposal-row-${proposal.displayIndex}`}
                    className={`rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-border-strong bg-surface-elevated'
                        : 'border-border bg-surface/70 opacity-70'
                    }`}
                  >
                    {/* Row Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
                      <div className="flex items-center gap-2">
                        {proposals.length > 1 ? (
                          <label className="inline-flex cursor-pointer items-center gap-2 select-none">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={isLoading}
                              aria-label={`Apply changes to Question ${proposal.original.number}`}
                              data-testid={`apply-checkbox-${proposal.displayIndex}`}
                              onChange={() =>
                                toggleSelectProposal(proposal.displayIndex)
                              }
                              className="h-4 w-4 rounded border-border-strong accent-accent"
                            />
                            <span className="tabular-nums text-[13.5px] font-bold text-ink">
                              Question {proposal.original.number}
                            </span>
                          </label>
                        ) : (
                          <span className="tabular-nums text-[13.5px] font-bold text-ink">
                            Question {proposal.original.number}
                          </span>
                        )}

                        {proposal.original.sectionCode && (
                          <span className="tabular-nums text-[12px] font-medium text-ink-muted">
                            · {proposal.original.sectionCode}
                          </span>
                        )}
                      </div>

                      <div className="tabular-nums flex items-center gap-2.5 text-[12px] text-ink-muted">
                        <span>
                          {origMarks === propMarks
                            ? `${propMarks} ${propMarks === 1 ? 'mark' : 'marks'}`
                            : `${origMarks} → ${propMarks} marks`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{visualNote}</span>
                      </div>
                    </div>

                    {/* Side-by-Side Comparison Grid (stacked on <768px) */}
                    <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-2 md:divide-x md:divide-y-0">
                      {/* Left: Current Question */}
                      <div className="p-3.5">
                        <p className="mb-1.5 text-[12px] font-semibold text-ink-muted">
                          Current Question
                        </p>
                        <p className="text-[13.5px] leading-relaxed text-ink">
                          <ArabicIndicText text={proposal.original.prompt} />
                        </p>
                        {proposal.original.dhivehiText && (
                          <div
                            data-testid={`stage-b-original-dhivehi-${proposal.displayIndex}`}
                            className="mt-2 border-r-2 border-ink bg-white pr-3 pl-2 py-1 text-right"
                          >
                            <p className="text-[14px] text-ink">
                              <span className="dhivehi" lang="dv">
                                {proposal.original.dhivehiText}
                              </span>
                            </p>
                          </div>
                        )}
                        {proposal.original.visual && (
                          <div className="mt-2.5 flex h-[110px] w-full max-w-[260px] items-center justify-center rounded-md border border-border bg-white p-2">
                            <QuestionVisualRenderer
                              visual={proposal.original.visual}
                              mode="question"
                              fitContainer
                            />
                          </div>
                        )}
                        <div className="mt-3 rounded-md border border-border bg-surface px-2.5 py-1.5 text-[12.5px] text-ink-muted">
                          <span className="font-semibold text-ink">
                            Current answer:{' '}
                          </span>
                          <ArabicIndicText text={proposal.original.answer} />
                        </div>
                      </div>

                      {/* Right: AI Proposal */}
                      <div
                        className={`p-3.5 ${
                          isSelected ? 'bg-accent-soft/25' : ''
                        }`}
                      >
                        <p className="mb-1.5 text-[12px] font-semibold text-accent">
                          AI Proposal
                        </p>
                        <p className="text-[13.5px] leading-relaxed text-ink">
                          <ArabicIndicText text={proposal.proposed.prompt} />
                        </p>
                        {proposal.proposed.dhivehiText && (
                          <div
                            data-testid={`stage-b-proposed-dhivehi-${proposal.displayIndex}`}
                            className="mt-2 border-r-2 border-ink bg-white pr-3 pl-2 py-1 text-right"
                          >
                            <p className="text-[14px] text-ink">
                              <span className="dhivehi" lang="dv">
                                {proposal.proposed.dhivehiText}
                              </span>
                            </p>
                          </div>
                        )}
                        {proposal.proposed.visual && (
                          <div className="mt-2.5 flex h-[110px] w-full max-w-[260px] items-center justify-center rounded-md border border-border bg-white p-2">
                            <QuestionVisualRenderer
                              visual={proposal.proposed.visual}
                              mode="question"
                              fitContainer
                            />
                          </div>
                        )}

                        {/* Proposed Answer & Working Steps Strip */}
                        {proposal.proposed.workingSteps &&
                        proposal.proposed.workingSteps.length > 0 ? (
                          <details
                            open
                            className="group/ans mt-3 rounded-md border border-border bg-surface-elevated"
                          >
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-1.5 text-[12.5px] select-none">
                              <span className="min-w-0 text-ink">
                                <span className="font-semibold text-ready">
                                  Proposed answer:{' '}
                                </span>
                                <span className="font-semibold">
                                  <ArabicIndicText
                                    text={proposal.proposed.answer}
                                  />
                                </span>
                              </span>
                              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform group-open/ans:rotate-180" />
                            </summary>
                            <ul className="space-y-0.5 border-t border-border px-2.5 py-2 text-[12px] leading-snug text-ink-muted">
                              {proposal.proposed.workingSteps.map(
                                (step, sIdx) => (
                                  <li key={sIdx}>
                                    • <ArabicIndicText text={step} />
                                  </li>
                                ),
                              )}
                            </ul>
                          </details>
                        ) : (
                          <div
                            data-testid={`proposed-answer-static-${proposal.displayIndex}`}
                            className="mt-3 rounded-md border border-border bg-surface-elevated px-2.5 py-1.5 text-[12.5px]"
                          >
                            <span className="font-semibold text-ready">
                              Proposed answer:{' '}
                            </span>
                            <span className="font-semibold text-ink">
                              <ArabicIndicText
                                text={proposal.proposed.answer}
                              />
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* Stage B Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3 sm:px-5">
              {confirmDiscard ? (
                <>
                  <p
                    role="alert"
                    data-testid="remix-discard-confirm"
                    className="text-[12.5px] font-semibold text-[#991b1b]"
                  >
                    Discard generated proposals?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="remix-keep-reviewing-btn"
                      onClick={() => setConfirmDiscard(false)}
                      className="studio-transition rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-[13px] font-medium text-ink hover:border-border-strong"
                    >
                      Keep reviewing
                    </button>
                    <button
                      type="button"
                      data-testid="remix-confirm-discard-btn"
                      onClick={handleCancelClick}
                      className="studio-transition rounded-lg bg-[#dc2626] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#b91c1c]"
                    >
                      Discard
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-[12px] text-ink-muted">
                    Verify proposed answers and working steps before applying to
                    Page 1 &amp; Page 2.
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="remix-cancel-btn"
                      onClick={handleCancelClick}
                      className="studio-transition rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-[13px] font-medium text-ink hover:border-border-strong"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      data-testid="remix-apply-btn"
                      disabled={isLoading || selectedProposals.length === 0}
                      title={
                        isLoading
                          ? 'Wait for the current AI request to finish'
                          : selectedProposals.length === 0
                            ? 'Select at least one proposed question to apply'
                            : undefined
                      }
                      onClick={handleApplySelected}
                      className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        {proposals.length === 1
                          ? 'Apply Change'
                          : `Apply ${selectedProposals.length} of ${proposals.length} Changes`}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>

    {showScannerSettings && (
      <ScannerSettingsModal
        settings={effectiveSettings}
        proxyStatus={proxyStatus}
        onSave={handleSaveScannerSettings}
        onClose={() => setShowScannerSettings(false)}
      />
    )}
    </>
  );
}
