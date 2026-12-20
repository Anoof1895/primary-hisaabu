import {
  AlertTriangle,
  Camera,
  ClipboardPaste,
  FileSpreadsheet,
  FolderInput,
  Loader2,
  RotateCw,
  Settings,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  computeClassSummary,
  DEFAULT_GRADING_BANDS,
  getEffectiveCellFlag,
  renumberStudents,
  sanitizeGradingBands,
} from '../../engine/markbookCalc';
import { downloadMarkbookExcel } from '../../engine/markbookExport';
import { createMarkbookId } from '../../engine/markbookStorage';
import type {
  GradingBands,
  MarkbookClass,
  MarkbookGrade,
  MarkbookStudent,
} from '../../engine/markbookTypes';
import {
  DEFAULT_SCANNER_MODEL,
  getNextFallbackModel,
  prepareMarksheetImage,
  resolveActiveKeyPool,
  scanMarksheetViaProxy,
  scanMarksheetWithGemini,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
  type ScannerSettings,
  type ScanProgressUpdate,
} from '../../engine/marksheetScanner';
import { MarkbookGrid } from './MarkbookGrid';

export interface ScanReviewModalProps {
  settings: ScannerSettings;
  proxyStatus?: ProxyStatus;
  gradingBands?: GradingBands;
  onOpenSettings: () => void;
  onLoadIntoMarkbook: (scannedClass: MarkbookClass) => void;
  onClose: () => void;
}

const ZOOM_LEVELS = [100, 150, 200] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];

function getPasteShortcutLabel(): string {
  if (typeof navigator !== 'undefined') {
    const platform = `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`;
    if (/Mac|iPhone|iPad|iPod/i.test(platform)) {
      return '⌘V';
    }
  }
  return 'Cmd/Ctrl+V';
}

export function ScanReviewModal({
  settings,
  proxyStatus = UNCONFIGURED_PROXY_STATUS,
  gradingBands = DEFAULT_GRADING_BANDS,
  onOpenSettings,
  onLoadIntoMarkbook,
  onClose,
}: ScanReviewModalProps) {
  const safeBands = useMemo(
    () => sanitizeGradingBands(gradingBands),
    [gradingBands],
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const lastFileRef = useRef<File | null>(null);
  const lastFocusedFlagKeyRef = useRef<string | null>(null);
  const lastFocusedFlagIndexRef = useRef<number>(0);
  const keyPool = useMemo(() => resolveActiveKeyPool(settings), [settings]);
  const isProxyActive = proxyStatus.configured && proxyStatus.keyCount > 0;
  const pasteShortcut = useMemo(() => getPasteShortcutLabel(), []);

  const defaultModel =
    settings.model?.trim() ||
    proxyStatus.defaultModel?.trim() ||
    DEFAULT_SCANNER_MODEL;
  const [modelOverride, setModelOverride] = useState<string | null>(null);
  const activeModel = modelOverride ?? defaultModel;
  const nextFallbackModel = getNextFallbackModel(activeModel);

  const [phase, setPhase] = useState<'upload' | 'scanning' | 'review'>('upload');
  const [progress, setProgress] = useState<ScanProgressUpdate | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clipboardTip, setClipboardTip] = useState<string | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState<
    'close' | 'rescan' | null
  >(null);
  const [undoDeleteNotice, setUndoDeleteNotice] = useState<{
    message: string;
    restore: () => void;
  } | null>(null);

  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [rotatedPreviewUrl, setRotatedPreviewUrl] = useState<string | null>(
    null,
  );
  const [zoom, setZoom] = useState<ZoomLevel>(100);
  const [rotation, setRotation] = useState<number>(0);

  const [draftClass, setDraftClass] = useState<MarkbookClass | null>(null);
  const [scanMeta, setScanMeta] = useState<{
    modelUsed: string;
    fallbackFrom?: string;
    keyIndexUsed: number;
  } | null>(null);
  const [focusCellRequest, setFocusCellRequest] = useState<{
    studentId: string;
    testId: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    if (!undoDeleteNotice) return;
    const timer = window.setTimeout(() => setUndoDeleteNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [undoDeleteNotice]);

  useEffect(() => {
    if (!photoPreviewUrl || rotation === 0) {
      setRotatedPreviewUrl(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      const swap = rotation % 180 !== 0;
      canvas.width = swap ? img.naturalHeight || img.height : img.naturalWidth || img.width;
      canvas.height = swap ? img.naturalWidth || img.width : img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      if (!ctx || canvas.width === 0 || canvas.height === 0) {
        setRotatedPreviewUrl(null);
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(
        img,
        -(img.naturalWidth || img.width) / 2,
        -(img.naturalHeight || img.height) / 2,
      );
      try {
        setRotatedPreviewUrl(canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        setRotatedPreviewUrl(null);
      }
    };
    img.onerror = () => {
      if (!cancelled) setRotatedPreviewUrl(null);
    };
    img.src = photoPreviewUrl;
    return () => {
      cancelled = true;
    };
  }, [photoPreviewUrl, rotation]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (phase === 'scanning') return;
      if (phase === 'review') {
        if (confirmDiscard) {
          setConfirmDiscard(null);
        } else {
          setConfirmDiscard('close');
        }
        return;
      }
      onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [confirmDiscard, onClose, phase]);

  const summary = useMemo(
    () => (draftClass ? computeClassSummary(draftClass, safeBands) : null),
    [draftClass, safeBands],
  );

  const flaggedCellsList = useMemo(() => {
    if (!draftClass) return [];
    const list: Array<{ studentId: string; testId: string }> = [];
    for (const student of draftClass.students) {
      for (const test of draftClass.tests) {
        if (getEffectiveCellFlag(student, test)) {
          list.push({ studentId: student.id, testId: test.id });
        }
      }
    }
    return list;
  }, [draftClass]);

  const handleFileSelected = useCallback(
    async (file: File | undefined, overrideModel?: string) => {
      if (!file) return;
      lastFileRef.current = file;
      const modelForAttempt = overrideModel ?? activeModel;
      if (overrideModel) {
        setModelOverride(overrideModel);
      }
      setErrorMsg(null);
      setClipboardTip(null);

      if (!isProxyActive && keyPool.keys.length === 0) {
        setErrorMsg(
          'No Gemini API keys configured. Open Scanner Settings to add one or more API keys first.',
        );
        return;
      }

      setPhase('scanning');
      setProgress({
        phase: 'preparing',
        message: 'Optimizing photo size for crisp digit recognition...',
      });

      try {
        const prepared = await prepareMarksheetImage(file);
        setPhotoPreviewUrl(prepared.previewDataUrl);

        const scanned = isProxyActive
          ? await scanMarksheetViaProxy({
              imageBase64: prepared.base64,
              mimeType: prepared.mimeType,
              model: modelForAttempt,
              onProgress: setProgress,
            })
          : await scanMarksheetWithGemini({
              imageBase64: prepared.base64,
              mimeType: prepared.mimeType,
              apiKeys: keyPool.keys,
              model: modelForAttempt,
              onProgress: setProgress,
            });

        setDraftClass({
          id: createMarkbookId('cls'),
          title: scanned.title,
          className: scanned.className,
          grade: scanned.grade,
          tests: scanned.tests,
          students: scanned.students,
          updatedAt: new Date().toISOString(),
        });
        setScanMeta({
          modelUsed: scanned.modelUsed,
          fallbackFrom: scanned.fallbackFrom,
          keyIndexUsed: scanned.keyIndexUsed,
        });
        setRotation(0);
        setRotatedPreviewUrl(null);
        setConfirmDiscard(null);
        setUndoDeleteNotice(null);
        lastFocusedFlagKeyRef.current = null;
        lastFocusedFlagIndexRef.current = 0;
        setPhase('review');
      } catch (err) {
        setPhase('upload');
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Failed to scan marksheet photo. Please try again.',
        );
      }
    },
    [activeModel, isProxyActive, keyPool.keys],
  );

  // Listen for Ctrl+V / Cmd+V image paste while modal is open (outside text inputs)
  useEffect(() => {
    const handleWindowPaste = (event: ClipboardEvent) => {
      if (phase === 'scanning') return;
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

      const items = event.clipboardData?.items;
      if (!items) return;

      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            void handleFileSelected(file);
            return;
          }
        }
      }
    };

    window.addEventListener('paste', handleWindowPaste);
    return () => window.removeEventListener('paste', handleWindowPaste);
  }, [handleFileSelected, phase]);

  const handlePasteFromClipboardClick = async () => {
    setErrorMsg(null);
    setClipboardTip(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.clipboard ||
      typeof navigator.clipboard.read !== 'function'
    ) {
      setClipboardTip(`Press ${pasteShortcut} to paste`);
      return;
    }

    try {
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        const imageType = item.types.find((t) => t.startsWith('image/'));
        if (imageType) {
          const blob = await item.getType(imageType);
          const ext = imageType.split('/')[1]?.split(';')[0] || 'png';
          const file = new File([blob], `pasted-marksheet.${ext}`, {
            type: imageType,
          });
          await handleFileSelected(file);
          return;
        }
      }
      setClipboardTip(
        `No image found on clipboard. Copy a photo or press ${pasteShortcut} to paste.`,
      );
    } catch {
      setClipboardTip(`Press ${pasteShortcut} to paste`);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void handleFileSelected(file);
    }
  };

  const mutateDraft = (updater: (cls: MarkbookClass) => MarkbookClass) => {
    setDraftClass((prev) =>
      prev ? { ...updater(prev), updatedAt: new Date().toISOString() } : prev,
    );
  };

  const handleUpdateScore = (
    studentId: string,
    testId: string,
    score: number | null,
  ) => {
    mutateDraft((cls) => ({
      ...cls,
      students: cls.students.map((s) => {
        if (s.id !== studentId) return s;
        const nextFlagged = s.flagged ? { ...s.flagged } : undefined;
        if (nextFlagged) delete nextFlagged[testId];
        const nextVerified = s.verified ? { ...s.verified } : undefined;
        if (nextVerified) delete nextVerified[testId];
        return {
          ...s,
          scores: { ...s.scores, [testId]: score },
          flagged:
            nextFlagged && Object.keys(nextFlagged).length > 0
              ? nextFlagged
              : undefined,
          verified:
            nextVerified && Object.keys(nextVerified).length > 0
              ? nextVerified
              : undefined,
        };
      }),
    }));
  };

  const handleVerifyCell = (studentId: string, testId: string) => {
    mutateDraft((cls) => ({
      ...cls,
      students: cls.students.map((s) => {
        if (s.id !== studentId) return s;
        const nextFlagged = s.flagged ? { ...s.flagged } : undefined;
        if (nextFlagged) delete nextFlagged[testId];
        return {
          ...s,
          flagged:
            nextFlagged && Object.keys(nextFlagged).length > 0
              ? nextFlagged
              : undefined,
          verified: { ...(s.verified ?? {}), [testId]: true },
        };
      }),
    }));
  };

  const handleUpdateStudentName = (studentId: string, name: string) => {
    mutateDraft((cls) => ({
      ...cls,
      students: cls.students.map((s) =>
        s.id === studentId ? { ...s, name } : s,
      ),
    }));
  };

  const handleDeleteStudent = (studentId: string) => {
    if (!draftClass) return;
    const studentIndex = draftClass.students.findIndex(
      (s) => s.id === studentId,
    );
    const deletedStudent = draftClass.students[studentIndex];
    if (!deletedStudent) return;

    mutateDraft((cls) => ({
      ...cls,
      students: renumberStudents(
        cls.students.filter((s) => s.id !== studentId),
      ),
    }));

    const label = deletedStudent.name || `Student ${deletedStudent.rollNo}`;
    setUndoDeleteNotice({
      message: `Removed ${label}.`,
      restore: () => {
        mutateDraft((cls) => {
          if (cls.students.some((s) => s.id === deletedStudent.id)) return cls;
          const nextStudents = [...cls.students];
          nextStudents.splice(
            Math.min(studentIndex, nextStudents.length),
            0,
            deletedStudent,
          );
          return {
            ...cls,
            students: renumberStudents(nextStudents),
          };
        });
        setUndoDeleteNotice(null);
      },
    });
  };

  const handleUpdateTestLabel = (testId: string, label: string) => {
    mutateDraft((cls) => ({
      ...cls,
      tests: cls.tests.map((t) => (t.id === testId ? { ...t, label } : t)),
    }));
  };

  const handleUpdateTestMaxMarks = (testId: string, maxMarks: number) => {
    mutateDraft((cls) => ({
      ...cls,
      tests: cls.tests.map((t) => (t.id === testId ? { ...t, maxMarks } : t)),
    }));
  };

  const handleAddStudent = () => {
    mutateDraft((cls) => {
      const emptyScores: Record<string, number | null> = {};
      cls.tests.forEach((t) => {
        emptyScores[t.id] = null;
      });
      const nextStudent: MarkbookStudent = {
        id: createMarkbookId('scan-stu'),
        rollNo: cls.students.length + 1,
        name: '',
        scores: emptyScores,
      };
      return {
        ...cls,
        students: [...cls.students, nextStudent],
      };
    });
  };

  const handleJumpToNextFlagged = () => {
    if (flaggedCellsList.length === 0) return;
    const prevKey = lastFocusedFlagKeyRef.current;
    const prevIdx = prevKey
      ? flaggedCellsList.findIndex(
          (cell) => `${cell.studentId}:${cell.testId}` === prevKey,
        )
      : -1;
    const nextIdx =
      prevIdx >= 0
        ? (prevIdx + 1) % flaggedCellsList.length
        : Math.min(lastFocusedFlagIndexRef.current, flaggedCellsList.length - 1);
    const target = flaggedCellsList[nextIdx];
    lastFocusedFlagKeyRef.current = `${target.studentId}:${target.testId}`;
    lastFocusedFlagIndexRef.current = nextIdx;
    setFocusCellRequest({
      studentId: target.studentId,
      testId: target.testId,
      nonce: Date.now(),
    });
  };

  const requestClose = () => {
    if (phase === 'scanning') return;
    if (phase === 'review') {
      setConfirmDiscard('close');
      return;
    }
    onClose();
  };

  const requestRescan = () => {
    if (phase === 'review') {
      setConfirmDiscard('rescan');
      return;
    }
    setPhase('upload');
    setErrorMsg(null);
    setClipboardTip(null);
  };

  const handleConfirmDiscard = () => {
    const action = confirmDiscard;
    setConfirmDiscard(null);
    setUndoDeleteNotice(null);
    if (action === 'close') {
      onClose();
    } else if (action === 'rescan') {
      setPhase('upload');
      setRotation(0);
      setRotatedPreviewUrl(null);
      setErrorMsg(null);
      setClipboardTip(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Photo-to-Excel Marksheet Scanner"
      onClick={(e) => {
        if (e.target === e.currentTarget && phase === 'upload') {
          onClose();
        }
      }}
      className="no-print safe-pb-modal fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 backdrop-blur-[1px]"
    >
      <div
        className={`flex flex-col overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-2xl ${
          phase === 'review'
            ? 'h-[92dvh] w-[96vw] max-w-[1520px]'
            : 'w-full max-w-[540px]'
        }`}
      >
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2">
            <Camera className="h-4 w-4 shrink-0 text-accent" />
            <h2 className="truncate text-[15px] font-bold text-ink sm:text-[16px]">
              {phase === 'review'
                ? 'Verify Scanned Marksheet'
                : 'Scan Paper Marksheet (AI)'}
            </h2>
            {scanMeta && phase === 'review' && (
              scanMeta.fallbackFrom ? (
                <span
                  data-testid="scan-fallback-pill"
                  className="rounded-md border border-accent/30 bg-accent-soft px-2 py-0.5 text-[11.5px] font-medium text-accent"
                >
                  Generated with {scanMeta.modelUsed} ({scanMeta.fallbackFrom}{' '}
                  busy)
                </span>
              ) : (
                <span className="hidden text-[12.5px] text-ink-muted sm:inline">
                  {isProxyActive
                    ? `Server Proxy · ${scanMeta.modelUsed}`
                    : `${scanMeta.modelUsed} · Key ${scanMeta.keyIndexUsed + 1}`}
                </span>
              )
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {phase === 'review' && (
              <button
                type="button"
                onClick={requestRescan}
                className="studio-transition rounded-lg border border-border bg-surface px-2.5 py-1 text-[12.5px] font-medium text-ink hover:border-border-strong"
              >
                Scan Another Photo
              </button>
            )}
            <button
              type="button"
              onClick={requestClose}
              disabled={phase === 'scanning'}
              aria-label="Close marksheet scanner"
              className="studio-transition rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-45"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {confirmDiscard && (
          <div
            role="alertdialog"
            aria-label="Discard scanned review edits?"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300 bg-amber-50 px-4 py-2.5 text-[12.5px] text-amber-950 sm:px-5"
          >
            <span className="font-medium">
              {confirmDiscard === 'close'
                ? 'Discard this scanned draft and close without loading into the markbook?'
                : 'Discard this scanned draft and scan another photo?'}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscard(null)}
                className="studio-transition rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[12px] font-medium text-ink hover:border-amber-500"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                onClick={handleConfirmDiscard}
                className="studio-transition rounded-md bg-[#b91c1c] px-2.5 py-1 text-[12px] font-semibold text-white hover:bg-[#991b1b]"
              >
                {confirmDiscard === 'close' ? 'Discard & Close' : 'Discard & Rescan'}
              </button>
            </div>
          </div>
        )}

        {/* Phase 1: Upload */}
        {phase === 'upload' && (
          <div className="max-h-[82dvh] space-y-4 overflow-y-auto p-4 sm:p-5">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              className="studio-transition flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-border-strong bg-surface px-4 py-8 text-center hover:border-accent hover:bg-accent-soft/30 sm:px-6 sm:py-10"
            >
              <Upload className="h-7 w-7 text-accent" />
              <p className="mt-3 text-[15px] font-semibold text-ink">
                Drop, paste ({pasteShortcut}), or click to choose a marksheet photo
              </p>
              <p className="mt-1 text-[13px] text-ink-muted">
                Phone photos are automatically resized client-side before sending to Gemini ({activeModel}).
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFileSelected(file);
                }}
                className="hidden"
              />
            </div>

            {/* Secondary Paste & Mobile Camera Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handlePasteFromClipboardClick()}
                className="studio-transition inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:border-accent hover:bg-accent-soft/30"
              >
                <ClipboardPaste className="h-4 w-4 shrink-0 text-accent" />
                <span>Paste from Clipboard</span>
              </button>

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="studio-transition inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[13px] font-medium text-ink hover:border-accent hover:bg-accent-soft/30"
              >
                <Camera className="h-4 w-4 shrink-0 text-accent" />
                <span>Take Photo</span>
              </button>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                aria-label="Take photo of marksheet"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFileSelected(file);
                }}
                className="hidden"
              />
            </div>

            {clipboardTip && (
              <p
                role="status"
                className="rounded-lg border border-border bg-surface px-3 py-2 text-[12.5px] text-ink-muted"
              >
                {clipboardTip}
              </p>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="flex flex-col gap-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3.5 py-3 text-[13px] text-[#991b1b] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
                {nextFallbackModel && lastFileRef.current && (
                  <button
                    type="button"
                    data-testid="scan-retry-next-model-btn"
                    onClick={() =>
                      void handleFileSelected(
                        lastFileRef.current ?? undefined,
                        nextFallbackModel,
                      )
                    }
                    className="studio-transition shrink-0 self-start rounded-md border border-[#991b1b]/30 bg-white px-2.5 py-1 text-[12px] font-semibold text-[#991b1b] hover:border-[#991b1b] hover:bg-[#fef2f2] sm:self-center"
                  >
                    Retry with {nextFallbackModel}
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[13px] text-ink-muted">
              <span className="min-w-0">
                {isProxyActive ? (
                  <>
                    <strong className="font-semibold text-ready">
                      Server Proxy Active ({proxyStatus.keyCount}{' '}
                      {proxyStatus.keyCount === 1 ? 'key' : 'keys'})
                    </strong>{' '}
                    · Model:{' '}
                    <strong className="font-semibold text-ink">
                      {activeModel}
                    </strong>
                  </>
                ) : (
                  <>
                    Key pool:{' '}
                    <strong className="font-semibold text-ink">
                      {keyPool.keys.length}{' '}
                      {keyPool.keys.length === 1 ? 'key' : 'keys'} active
                    </strong>{' '}
                    · Model:{' '}
                    <strong className="font-semibold text-ink">
                      {activeModel}
                    </strong>
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={onOpenSettings}
                className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium text-accent hover:bg-accent-soft"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>Scanner Settings</span>
              </button>
            </div>
          </div>
        )}

        {/* Phase 2: Scanning */}
        {phase === 'scanning' && (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="mt-4 text-[15px] font-semibold text-ink">
              {progress?.message ?? 'Reading handwritten marksheet...'}
            </p>
            <p className="mt-1.5 text-[13px] text-ink-muted">
              Extracting student names, Marks out of row, scores, and flagging unclear digits.
            </p>
          </div>
        )}

        {/* Phase 3: Side-by-Side Verification Review (stacks vertically on < 768px) */}
        {phase === 'review' && draftClass && summary && (
          <>
            <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border overflow-y-auto md:grid-cols-12 md:divide-x md:divide-y-0 md:overflow-hidden">
              {/* Left / Top Pane: Photo Viewer with Zoom + Rotate + Pan/Scroll */}
              <div className="flex min-h-[200px] max-h-[38dvh] flex-col bg-stage/60 md:col-span-5 md:min-h-0 md:max-h-none">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-3.5 py-2">
                  <span className="text-[13px] font-semibold text-ink">
                    Paper Photo
                  </span>
                  <div className="flex items-center gap-1.5">
                    <div
                      role="radiogroup"
                      aria-label="Photo zoom level"
                      className="inline-flex rounded-lg border border-border bg-surface-elevated p-0.5"
                    >
                      {ZOOM_LEVELS.map((level) => (
                        <button
                          key={level}
                          type="button"
                          role="radio"
                          aria-checked={zoom === level}
                          onClick={() => setZoom(level)}
                          className={`studio-transition tabular-nums rounded-md px-2 py-0.5 text-[12px] font-semibold ${
                            zoom === level
                              ? 'bg-ink text-white'
                              : 'text-ink-muted hover:text-ink'
                          }`}
                        >
                          {level}%
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setRotation((r) => (r + 90) % 360)}
                      title="Rotate photo 90 degrees"
                      aria-label="Rotate photo 90 degrees"
                      className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 py-1 text-[12px] font-medium text-ink hover:border-border-strong"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Rotate</span>
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-4">
                  {photoPreviewUrl && (
                    <div
                      className="inline-block origin-top-left"
                      style={{
                        width: `${zoom}%`,
                      }}
                    >
                      <img
                        src={
                          rotation !== 0 && rotatedPreviewUrl
                            ? rotatedPreviewUrl
                            : photoPreviewUrl
                        }
                        alt="Uploaded classroom marksheet"
                        style={{
                          transform:
                            rotation !== 0 && !rotatedPreviewUrl
                              ? `rotate(${rotation}deg)`
                              : undefined,
                        }}
                        className="block h-auto w-full rounded-lg border border-border-strong bg-white shadow-sm"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Right / Bottom Pane: Editable Extracted Table */}
              <div className="flex min-h-0 flex-col bg-surface md:col-span-7">
                {/* Review Header Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated px-3 py-2 sm:px-4 sm:py-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <input
                      type="text"
                      value={draftClass.title}
                      onChange={(e) =>
                        mutateDraft((cls) => ({
                          ...cls,
                          title: e.target.value,
                        }))
                      }
                      spellCheck={false}
                      aria-label="Scanned sheet title"
                      className="w-[135px] rounded-md border border-border bg-surface px-2.5 py-1 text-[13px] font-semibold text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none sm:w-[155px]"
                    />
                    <input
                      type="text"
                      value={draftClass.className}
                      onChange={(e) =>
                        mutateDraft((cls) => ({
                          ...cls,
                          className: e.target.value,
                        }))
                      }
                      spellCheck={false}
                      aria-label="Scanned class name"
                      className="w-[68px] rounded-md border border-border bg-surface px-2 py-1 text-[13px] font-semibold text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none sm:w-[78px] sm:px-2.5"
                    />
                    <select
                      value={draftClass.grade}
                      onChange={(e) =>
                        mutateDraft((cls) => ({
                          ...cls,
                          grade: Number(e.target.value) as MarkbookGrade,
                        }))
                      }
                      aria-label="Scanned grade"
                      className="rounded-md border border-border bg-surface px-2 py-1 text-[13px] font-medium text-ink focus:border-accent focus:outline-none"
                    >
                      <option value={4}>Grade 4</option>
                      <option value={5}>Grade 5</option>
                      <option value={6}>Grade 6</option>
                    </select>
                  </div>

                  {summary.flaggedCount > 0 ? (
                    <button
                      type="button"
                      onClick={handleJumpToNextFlagged}
                      className="studio-transition inline-flex items-center gap-1.5 rounded-lg border border-[#d97706]/50 bg-[#fef3c7] px-2.5 py-1 text-[12.5px] font-semibold text-[#92400e] hover:bg-[#fde68a]"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span className="tabular-nums">
                        {summary.flaggedCount}{' '}
                        {summary.flaggedCount === 1 ? 'cell needs' : 'cells need'}{' '}
                        quick check
                      </span>
                    </button>
                  ) : (
                    <span className="text-[12.5px] font-semibold text-ready">
                      All cells verified
                    </span>
                  )}
                </div>

                {/* Editable Grid */}
                <div className="min-h-0 flex-1 overflow-auto p-2.5 sm:p-3.5">
                  <MarkbookGrid
                    markbook={draftClass}
                    summary={summary}
                    onUpdateScore={handleUpdateScore}
                    onVerifyCell={handleVerifyCell}
                    onUpdateStudentName={handleUpdateStudentName}
                    onDeleteStudent={handleDeleteStudent}
                    onUpdateTestLabel={handleUpdateTestLabel}
                    onUpdateTestMaxMarks={handleUpdateTestMaxMarks}
                    onAddStudent={handleAddStudent}
                    focusCellRequest={focusCellRequest}
                    compact
                    showTierColumn={safeBands.showTierColumn}
                  />
                </div>
              </div>
            </div>

            {/* Review Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-border bg-surface-elevated px-4 py-2.5 sm:px-5 sm:py-3">
              <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-muted sm:text-[13px]">
                {undoDeleteNotice ? (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1.5 rounded-md border border-accent/35 bg-accent-soft px-2 py-0.5 font-medium text-ink"
                  >
                    <span>{undoDeleteNotice.message}</span>
                    <button
                      type="button"
                      onClick={undoDeleteNotice.restore}
                      className="font-semibold text-accent hover:underline"
                    >
                      Undo
                    </button>
                  </span>
                ) : (
                  <p>
                    {draftClass.students.length} students · {draftClass.tests.length} tests extracted.{' '}
                    <span className="hidden sm:inline">
                      Hover or focus any amber cell to see the note and verify.
                    </span>
                  </p>
                )}
              </div>
              <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-2.5">
                <button
                  type="button"
                  onClick={() => downloadMarkbookExcel(draftClass, safeBands)}
                  className="studio-transition inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border-strong bg-surface px-3 py-2 text-[13px] font-semibold text-ink hover:bg-stage/60 sm:flex-none sm:px-3.5"
                >
                  <FileSpreadsheet className="h-4 w-4 text-ready" />
                  <span>Export Excel (.xlsx) Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLoadIntoMarkbook(draftClass);
                    onClose();
                  }}
                  className="studio-transition inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover sm:flex-none sm:px-4"
                >
                  <FolderInput className="h-4 w-4" />
                  <span>Load into Markbook</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
