import {
  AlertCircle,
  Check,
  Loader2,
  RefreshCw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  AI_PLAN_ENHANCE_PRESETS,
  requestLessonPlanEnhancement,
  type AiPlanEnhancementProposal,
  type PlanApplySelection,
} from '../../engine/lessonPlanAi';
import type { WeeklyLessonPlan } from '../../engine/lessonPlanTypes';
import {
  DEFAULT_SCANNER_MODEL,
  loadScannerSettings,
  saveScannerSettings,
  type ProxyStatus,
  type ScannerSettings,
} from '../../engine/marksheetScanner';
import { ScannerSettingsModal } from '../markbook/ScannerSettingsModal';

export interface LessonPlanAiModalProps {
  plan: WeeklyLessonPlan;
  proxyStatus: ProxyStatus;
  onApply: (
    proposal: AiPlanEnhancementProposal,
    selection: PlanApplySelection,
  ) => void;
  onCancel: () => void;
}

export function LessonPlanAiModal({
  plan,
  proxyStatus,
  onApply,
  onCancel,
}: LessonPlanAiModalProps) {
  const [teacherNote, setTeacherNote] = useState('');
  const [selectedPresetIds, setSelectedPresetIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<AiPlanEnhancementProposal | null>(
    null,
  );
  const [modelMeta, setModelMeta] = useState<{
    usedModel: string;
    fallbackFrom?: string;
    transport: 'proxy' | 'byok';
  } | null>(null);
  const [selection, setSelection] = useState<PlanApplySelection>({
    priorKnowledge: true,
    targetedVocabulary: true,
    days: [true, true, true],
  });

  const [scannerSettings, setScannerSettings] = useState<ScannerSettings>(() =>
    loadScannerSettings(),
  );
  const [showScannerSettings, setShowScannerSettings] = useState(false);
  const hasServerProxy = proxyStatus.configured && proxyStatus.keyCount > 0;
  const hasLocalByok = scannerSettings.apiKeys.length > 0;
  const hasAnyAiAccess = hasServerProxy || hasLocalByok;
  const activeModel =
    scannerSettings.model?.trim() ||
    proxyStatus.defaultModel?.trim() ||
    DEFAULT_SCANNER_MODEL;

  const handleSaveScannerSettings = (next: ScannerSettings) => {
    saveScannerSettings(next);
    setScannerSettings(next);
    setError(null);
  };

  useEffect(() => {
    if (showScannerSettings) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading) {
        onCancel();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isLoading, onCancel, showScannerSettings]);

  const togglePreset = (id: string) => {
    setSelectedPresetIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const buildCombinedNote = (): string => {
    const presetNotes = AI_PLAN_ENHANCE_PRESETS.filter((p) =>
      selectedPresetIds.includes(p.id),
    ).map((p) => p.note);
    return [...presetNotes, teacherNote.trim()].filter(Boolean).join(' ');
  };

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await requestLessonPlanEnhancement(
        { plan, teacherNote: buildCombinedNote() },
        { proxyStatus, scannerSettings },
      );
      setProposal(result.proposal);
      setModelMeta({
        usedModel: result.usedModel,
        fallbackFrom: result.fallbackFrom,
        transport: result.transport,
      });
      setSelection({
        priorKnowledge: true,
        targetedVocabulary: true,
        days: [true, true, true],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not enhance lesson plan right now. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const selectedCount =
    (selection.priorKnowledge ? 1 : 0) +
    (selection.targetedVocabulary ? 1 : 0) +
    selection.days.filter(Boolean).length;

  const connectionBar = (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-[12px]">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-ink-muted">AI Connection</span>
        {hasServerProxy ? (
          <span className="font-semibold text-ready">
            Server Proxy Ready ({proxyStatus.keyCount}{' '}
            {proxyStatus.keyCount === 1 ? 'key' : 'keys'} · {activeModel})
          </span>
        ) : hasLocalByok ? (
          <span className="font-semibold text-accent">
            Local BYOK Ready ({scannerSettings.apiKeys.length}{' '}
            {scannerSettings.apiKeys.length === 1 ? 'key' : 'keys'} ·{' '}
            {activeModel})
          </span>
        ) : (
          <span className="font-semibold text-amber-800">
            No keys configured yet
          </span>
        )}
      </div>
      <button
        type="button"
        data-testid="plan-ai-scanner-settings-btn"
        onClick={() => setShowScannerSettings(true)}
        className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-accent hover:bg-accent-soft"
      >
        <Settings className="h-3.5 w-3.5" />
        <span>Scanner Settings</span>
      </button>
    </div>
  );

  return (
    <>
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="AI Enhance Weekly Lesson Plan"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isLoading && !showScannerSettings) {
          onCancel();
        }
      }}
    >
      <div className="safe-pb-modal flex max-h-[90dvh] w-full max-w-[780px] flex-col overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-accent" />
            <div>
              <h2 className="text-[15px] font-bold text-ink">
                AI Enhance Weekly Lesson Plan
              </h2>
              <p className="text-[12px] text-ink-muted">
                Grade {plan.grade} · {plan.primaryOutcomeCode}
                {plan.secondaryOutcomeCode
                  ? ` + ${plan.secondaryOutcomeCode}`
                  : ''}{' '}
                · FAEC {plan.days[0].schedule.totalMinutes}/
                {plan.days[1].schedule.totalMinutes}/
                {plan.days[2].schedule.totalMinutes} min
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            aria-label="Close AI Enhance modal"
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3.5">
          {!proposal ? (
            <>
              <div className="rounded-lg border border-border bg-surface p-3 text-[12.5px] text-ink-muted">
                Sends your active NIE syllabus outcome(s), per-day indicators,
                and FAEC timing (
                {plan.days.map((d) => `${d.schedule.mainMin}m main`).join(' / ')}
                ) to craft specific worked board examples, hands-on pair
                activities, vocabulary, and formative assessments. Your Starter
                template and blank Reflection rows stay untouched.
              </div>

              <div>
                <div className="mb-1.5 text-[12px] font-semibold text-ink">
                  Quick Classroom Focus (optional)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AI_PLAN_ENHANCE_PRESETS.map((preset) => {
                    const active = selectedPresetIds.includes(preset.id);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => togglePreset(preset.id)}
                        className={`studio-transition rounded-full border px-3 py-1 text-[12px] font-medium ${
                          active
                            ? 'border-accent bg-accent text-white'
                            : 'border-border-strong bg-surface text-ink hover:border-accent hover:text-accent'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-ink">
                  Teacher Focus Note (optional)
                </label>
                <textarea
                  rows={3}
                  value={teacherNote}
                  onChange={(e) => setTeacherNote(e.target.value)}
                  placeholder="e.g. Include a hands-on pair activity with protractors and concrete board examples for obtuse vs reflex angles..."
                  className="w-full rounded-lg border border-border-strong bg-surface px-3 py-2 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>

              {connectionBar}
            </>
          ) : (
            <div className="space-y-3">
              {modelMeta && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ready/30 bg-ready-bg px-3 py-2 text-[12px] text-ready">
                  <span className="font-semibold">
                    Preview Ready · {modelMeta.usedModel}
                    {modelMeta.fallbackFrom
                      ? ` (fallback from ${modelMeta.fallbackFrom})`
                      : ''}
                  </span>
                  <span className="text-ink-muted">
                    Select sections to apply (Undo stays available)
                  </span>
                </div>
              )}

              {connectionBar}

              {/* Prior Knowledge & Vocabulary Diff */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <label className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-surface p-2.5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={selection.priorKnowledge}
                      onChange={(e) =>
                        setSelection((s) => ({
                          ...s,
                          priorKnowledge: e.target.checked,
                        }))
                      }
                      className="accent-accent"
                    />
                    <span>Prior Knowledge</span>
                  </div>
                  <div className="text-[11px] text-ink-muted line-through">
                    {plan.priorKnowledge}
                  </div>
                  <div className="rounded bg-white p-1.5 text-[11.5px] text-ink">
                    {proposal.priorKnowledge}
                  </div>
                </label>

                <label className="flex cursor-pointer flex-col gap-1.5 rounded-lg border border-border bg-surface p-2.5">
                  <div className="flex items-center gap-2 text-[12px] font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={selection.targetedVocabulary}
                      onChange={(e) =>
                        setSelection((s) => ({
                          ...s,
                          targetedVocabulary: e.target.checked,
                        }))
                      }
                      className="accent-accent"
                    />
                    <span>Targeted Vocabulary</span>
                  </div>
                  <div className="text-[11px] text-ink-muted line-through">
                    {plan.targetedVocabulary}
                  </div>
                  <div className="rounded bg-white p-1.5 text-[11.5px] text-ink">
                    {proposal.targetedVocabulary}
                  </div>
                </label>
              </div>

              {/* Per-Day Before vs After Preview */}
              {proposal.days.map((pDay, idx) => {
                const origDay = plan.days[idx];
                return (
                  <div
                    key={pDay.dayNumber}
                    className="rounded-lg border border-border bg-surface p-3"
                  >
                    <label className="mb-2 flex cursor-pointer items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-[13px] font-bold text-ink">
                        <input
                          type="checkbox"
                          checked={selection.days[idx]}
                          onChange={(e) => {
                            const nextDays = [...selection.days] as [
                              boolean,
                              boolean,
                              boolean,
                            ];
                            nextDays[idx] = e.target.checked;
                            setSelection((s) => ({ ...s, days: nextDays }));
                          }}
                          className="accent-accent"
                        />
                        {origDay.schedule.label} ({origDay.outcomeCode})
                      </span>
                      <span className="text-[11px] text-ink-muted">
                        Main body: {origDay.schedule.mainMin} min
                      </span>
                    </label>

                    <div className="grid gap-2.5 md:grid-cols-2">
                      <div className="rounded border border-border bg-surface-elevated/70 p-2 text-[11.5px] text-ink-muted">
                        <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wide">
                          Before
                        </div>
                        <p className="font-medium text-ink">
                          {origDay.learningIntention}
                        </p>
                        {origDay.successCriteria.filter(Boolean).length > 0 && (
                          <div className="mt-1 text-[11px]">
                            <strong>Success Criteria:</strong>
                            <ul className="mt-0.5 list-disc pl-4">
                              {origDay.successCriteria
                                .filter(Boolean)
                                .map((sc, scIdx) => (
                                  <li key={scIdx}>{sc}</li>
                                ))}
                            </ul>
                          </div>
                        )}
                        <p className="mt-1 whitespace-pre-wrap">
                          {origDay.mainBodyActivities}
                        </p>
                        {origDay.closureActivities && (
                          <p className="mt-1 text-[11px] whitespace-pre-wrap">
                            <strong>Closure:</strong> {origDay.closureActivities}
                          </p>
                        )}
                      </div>
                      <div className="rounded border border-accent/35 bg-white p-2 text-[11.5px] text-ink">
                        <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wide text-accent">
                          After (AI Enhanced)
                        </div>
                        <p className="font-semibold">
                          {pDay.learningIntention}
                        </p>
                        {pDay.successCriteria.filter(Boolean).length > 0 && (
                          <div className="mt-1 text-[11px] text-ink-muted">
                            <strong>Success Criteria:</strong>
                            <ul className="mt-0.5 list-disc pl-4">
                              {pDay.successCriteria
                                .filter(Boolean)
                                .map((sc, scIdx) => (
                                  <li key={scIdx}>{sc}</li>
                                ))}
                            </ul>
                          </div>
                        )}
                        <p className="mt-1 text-[11px] text-ink-muted">
                          <strong>Resources:</strong> {pDay.resources}
                        </p>
                        <p className="mt-1 whitespace-pre-wrap">
                          {pDay.mainBodyActivities}
                        </p>
                        {pDay.closureActivities && (
                          <p className="mt-1 text-[11px] text-ink-muted whitespace-pre-wrap">
                            <strong>Closure:</strong> {pDay.closureActivities}
                          </p>
                        )}
                        <p className="mt-1 text-[11px] text-ink-muted">
                          <strong>Assessment:</strong> {pDay.assessment}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[12.5px] text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-surface px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-1.5 text-[13px] font-medium text-ink hover:border-ink disabled:opacity-50"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            {proposal && (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isLoading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-surface-elevated px-3 py-1.5 text-[13px] font-medium text-ink hover:border-accent hover:text-accent disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                />
                <span>Regenerate</span>
              </button>
            )}

            {!proposal ? (
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isLoading || !hasAnyAiAccess}
                data-testid="plan-ai-generate-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Enhancing Plan…</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Generate Enhancement</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onApply(proposal, selection)}
                disabled={selectedCount === 0 || isLoading}
                data-testid="plan-ai-apply-btn"
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                <span>Apply Selected ({selectedCount})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>

    {showScannerSettings && (
      <ScannerSettingsModal
        settings={scannerSettings}
        proxyStatus={proxyStatus}
        onSave={handleSaveScannerSettings}
        onClose={() => setShowScannerSettings(false)}
      />
    )}
    </>
  );
}
