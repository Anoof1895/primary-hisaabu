import {
  AlertTriangle,
  Camera,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  MoreHorizontal,
  Plus,
  Printer,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  computeClassSummary,
  getEffectiveCellFlag,
  renumberStudents,
} from '../../engine/markbookCalc';
import {
  downloadMarkbookBackupJson,
  downloadMarkbookCsv,
  downloadMarkbookExcel,
  parseMarkbookBackup,
} from '../../engine/markbookExport';
import {
  createBlankClass,
  createMarkbookId,
  createSample4BClass,
  loadGradingBands,
  loadMarkbookStore,
  saveGradingBands,
  saveMarkbookStore,
} from '../../engine/markbookStorage';
import type {
  GradingBands,
  MarkbookClass,
  MarkbookGrade,
  MarkbookStore,
  MarkbookStudent,
  MarkbookTest,
} from '../../engine/markbookTypes';
import {
  fetchProxyStatus,
  loadScannerSettings,
  saveScannerSettings,
  UNCONFIGURED_PROXY_STATUS,
  type ProxyStatus,
  type ScannerSettings,
} from '../../engine/marksheetScanner';
import { BlankWallRegisterSheet } from './BlankWallRegisterSheet';
import { BulkPasteModal } from './BulkPasteModal';
import { GradingBandsModal } from './GradingBandsModal';
import { MarkbookGrid } from './MarkbookGrid';
import { NewClassModal } from './NewClassModal';
import { ScannerSettingsModal } from './ScannerSettingsModal';
import { ScanReviewModal } from './ScanReviewModal';

export function MarkbookWorkspace() {
  const [store, setStore] = useState<MarkbookStore>(() => loadMarkbookStore());
  const [scannerSettings, setScannerSettings] = useState<ScannerSettings>(() =>
    loadScannerSettings(),
  );
  const [gradingBands, setGradingBands] = useState<GradingBands>(() =>
    loadGradingBands(),
  );
  const [proxyStatus, setProxyStatus] = useState<ProxyStatus>(
    UNCONFIGURED_PROXY_STATUS,
  );

  const [showNewClassModal, setShowNewClassModal] = useState(false);
  const [showBulkPasteModal, setShowBulkPasteModal] = useState(false);
  const [showScannerSettings, setShowScannerSettings] = useState(false);
  const [showGradingBandsModal, setShowGradingBandsModal] = useState(false);
  const [showScanReview, setShowScanReview] = useState(false);
  const [showDeleteClassConfirm, setShowDeleteClassConfirm] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [undoNotice, setUndoNotice] = useState<{
    message: string;
    restore: () => void;
  } | null>(null);
  const [focusCellRequest, setFocusCellRequest] = useState<{
    studentId: string;
    testId: string;
    nonce: number;
  } | null>(null);
  const [focusStudentRequest, setFocusStudentRequest] = useState<{
    studentId: string;
    nonce: number;
  } | null>(null);
  const [focusTestRequest, setFocusTestRequest] = useState<{
    testId: string;
    nonce: number;
  } | null>(null);

  const overflowRef = useRef<HTMLDivElement>(null);
  const restoreInputRef = useRef<HTMLInputElement>(null);
  const lastFocusedFlagKeyRef = useRef<string | null>(null);
  const lastFocusedFlagIndexRef = useRef<number>(0);
  const focusNonceRef = useRef<number>(0);

  useEffect(() => {
    saveMarkbookStore(store);
  }, [store]);

  useEffect(() => {
    saveScannerSettings(scannerSettings);
  }, [scannerSettings]);

  useEffect(() => {
    saveGradingBands(gradingBands);
  }, [gradingBands]);

  useEffect(() => {
    let cancelled = false;
    void fetchProxyStatus().then((status) => {
      if (!cancelled) {
        setProxyStatus(status);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!overflowOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        overflowRef.current &&
        !overflowRef.current.contains(e.target as Node)
      ) {
        setOverflowOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverflowOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [overflowOpen]);

  useEffect(() => {
    if (!showDeleteClassConfirm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setShowDeleteClassConfirm(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [showDeleteClassConfirm]);

  useEffect(() => {
    if (!statusNotice) return;
    const timer = window.setTimeout(() => setStatusNotice(null), 3600);
    return () => window.clearTimeout(timer);
  }, [statusNotice]);

  useEffect(() => {
    if (!undoNotice) return;
    const timer = window.setTimeout(() => setUndoNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [undoNotice]);

  const activeClass = useMemo(() => {
    return (
      store.classes.find((c) => c.id === store.activeClassId) ??
      store.classes[0]
    );
  }, [store]);

  const summary = useMemo(
    () => computeClassSummary(activeClass, gradingBands),
    [activeClass, gradingBands],
  );

  const flaggedCellsList = useMemo(() => {
    const list: Array<{ studentId: string; testId: string }> = [];
    for (const student of activeClass.students) {
      for (const test of activeClass.tests) {
        if (getEffectiveCellFlag(student, test)) {
          list.push({ studentId: student.id, testId: test.id });
        }
      }
    }
    return list;
  }, [activeClass]);

  const mutateActiveClass = (
    updater: (cls: MarkbookClass) => MarkbookClass,
  ) => {
    setStore((prev) => ({
      ...prev,
      classes: prev.classes.map((cls) =>
        cls.id === activeClass.id
          ? { ...updater(cls), updatedAt: new Date().toISOString() }
          : cls,
      ),
    }));
  };

  const handleSelectClass = (classId: string) => {
    setStore((prev) => ({ ...prev, activeClassId: classId }));
  };

  const handleCreateClass = (params: {
    className: string;
    grade: MarkbookGrade;
    title: string;
    testCount: number;
    defaultMaxMarks: number;
  }) => {
    const created = createBlankClass(params);
    setStore((prev) => ({
      ...prev,
      activeClassId: created.id,
      classes: [...prev.classes, created],
    }));
    setShowNewClassModal(false);
    setStatusNotice(`Created class ${created.className}.`);
  };

  const handleDeleteActiveClass = () => {
    if (store.classes.length <= 1) {
      setStatusNotice('Keep at least one class in the markbook.');
      return;
    }
    setShowDeleteClassConfirm(true);
  };

  const confirmDeleteActiveClass = () => {
    const deletedLabel = `${activeClass.title} (${activeClass.className})`;
    setShowDeleteClassConfirm(false);
    setStore((prev) => {
      if (prev.classes.length <= 1) return prev;
      const remaining = prev.classes.filter((c) => c.id !== activeClass.id);
      return {
        ...prev,
        activeClassId: remaining[0]?.id ?? null,
        classes: remaining,
      };
    });
    setStatusNotice(`Deleted class "${deletedLabel}".`);
  };

  const handleAddStudent = () => {
    const newStudentId = createMarkbookId('stu');
    mutateActiveClass((cls) => {
      const emptyScores: Record<string, number | null> = {};
      cls.tests.forEach((t) => {
        emptyScores[t.id] = null;
      });
      const nextStudent: MarkbookStudent = {
        id: newStudentId,
        rollNo: cls.students.length + 1,
        name: '',
        scores: emptyScores,
      };
      return {
        ...cls,
        students: [...cls.students, nextStudent],
      };
    });
    focusNonceRef.current += 1;
    setFocusStudentRequest({
      studentId: newStudentId,
      nonce: focusNonceRef.current,
    });
  };

  const handleBulkPasteNames = (names: string[], mode: 'append' | 'replace') => {
    mutateActiveClass((cls) => {
      const createdStudents: MarkbookStudent[] = names.map((name, idx) => {
        const scores: Record<string, number | null> = {};
        cls.tests.forEach((t) => {
          scores[t.id] = null;
        });
        return {
          id: createMarkbookId('stu'),
          rollNo: idx + 1,
          name,
          scores,
        };
      });
      const combined =
        mode === 'replace'
          ? createdStudents
          : [...cls.students, ...createdStudents];
      return {
        ...cls,
        students: renumberStudents(combined),
      };
    });
    setShowBulkPasteModal(false);
    setStatusNotice(
      `${mode === 'replace' ? 'Replaced roster with' : 'Added'} ${names.length} students.`,
    );
  };

  const handleAddTestColumn = () => {
    const newTestId = createMarkbookId('t');
    mutateActiveClass((cls) => {
      const nextNum = cls.tests.length + 1;
      const lastMax = cls.tests[cls.tests.length - 1]?.maxMarks ?? 10;
      const newTest: MarkbookTest = {
        id: newTestId,
        label: String(nextNum),
        maxMarks: lastMax,
      };
      return {
        ...cls,
        tests: [...cls.tests, newTest],
        students: cls.students.map((s) => ({
          ...s,
          scores: { ...s.scores, [newTest.id]: null },
        })),
      };
    });
    focusNonceRef.current += 1;
    setFocusTestRequest({
      testId: newTestId,
      nonce: focusNonceRef.current,
    });
  };

  const handleDeleteTestColumn = (testId: string) => {
    if (activeClass.tests.length <= 1) return;
    const targetClassId = activeClass.id;
    const testIndex = activeClass.tests.findIndex((t) => t.id === testId);
    const deletedTest = activeClass.tests[testIndex];
    if (!deletedTest) return;

    const studentSnapshots = activeClass.students.map((s) => ({
      studentId: s.id,
      score: s.scores[testId] ?? null,
      flag: s.flagged?.[testId],
      verified: s.verified?.[testId],
    }));

    mutateActiveClass((cls) => {
      if (cls.tests.length <= 1) return cls;
      return {
        ...cls,
        tests: cls.tests.filter((t) => t.id !== testId),
        students: cls.students.map((s) => {
          const nextScores = { ...s.scores };
          delete nextScores[testId];
          const nextFlagged = s.flagged ? { ...s.flagged } : undefined;
          if (nextFlagged) delete nextFlagged[testId];
          const nextVerified = s.verified ? { ...s.verified } : undefined;
          if (nextVerified) delete nextVerified[testId];
          return {
            ...s,
            scores: nextScores,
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
      };
    });

    setStatusNotice(null);
    setUndoNotice({
      message: `Removed test column "${deletedTest.label}".`,
      restore: () => {
        const snapshotByStudent = new Map(
          studentSnapshots.map((item) => [item.studentId, item]),
        );
        setStore((prev) => ({
          ...prev,
          classes: prev.classes.map((cls) => {
            if (cls.id !== targetClassId) return cls;
            if (cls.tests.some((t) => t.id === deletedTest.id)) return cls;
            const nextTests = [...cls.tests];
            nextTests.splice(Math.min(testIndex, nextTests.length), 0, deletedTest);
            return {
              ...cls,
              updatedAt: new Date().toISOString(),
              tests: nextTests,
              students: cls.students.map((s) => {
                const snap = snapshotByStudent.get(s.id);
                const nextScores = {
                  ...s.scores,
                  [deletedTest.id]: snap ? snap.score : null,
                };
                const nextFlagged = s.flagged ? { ...s.flagged } : undefined;
                let updatedFlagged = nextFlagged;
                if (snap?.flag) {
                  updatedFlagged = {
                    ...(nextFlagged ?? {}),
                    [deletedTest.id]: snap.flag,
                  };
                }
                let updatedVerified = s.verified ? { ...s.verified } : undefined;
                if (snap?.verified) {
                  updatedVerified = {
                    ...(updatedVerified ?? {}),
                    [deletedTest.id]: snap.verified,
                  };
                }
                return {
                  ...s,
                  scores: nextScores,
                  flagged: updatedFlagged,
                  verified: updatedVerified,
                };
              }),
            };
          }),
        }));
        setUndoNotice(null);
        setStatusNotice(`Restored test column "${deletedTest.label}".`);
      },
    });
  };

  const handleUpdateScore = (
    studentId: string,
    testId: string,
    score: number | null,
  ) => {
    mutateActiveClass((cls) => ({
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
    mutateActiveClass((cls) => ({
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
    mutateActiveClass((cls) => ({
      ...cls,
      students: cls.students.map((s) =>
        s.id === studentId ? { ...s, name } : s,
      ),
    }));
  };

  const handleDeleteStudent = (studentId: string) => {
    const targetClassId = activeClass.id;
    const studentIndex = activeClass.students.findIndex(
      (s) => s.id === studentId,
    );
    const deletedStudent = activeClass.students[studentIndex];
    if (!deletedStudent) return;

    mutateActiveClass((cls) => ({
      ...cls,
      students: renumberStudents(
        cls.students.filter((s) => s.id !== studentId),
      ),
    }));

    const label = deletedStudent.name || `Student ${deletedStudent.rollNo}`;
    setStatusNotice(null);
    setUndoNotice({
      message: `Removed ${label}.`,
      restore: () => {
        setStore((prev) => ({
          ...prev,
          classes: prev.classes.map((cls) => {
            if (cls.id !== targetClassId) return cls;
            if (cls.students.some((s) => s.id === deletedStudent.id)) return cls;
            const nextStudents = [...cls.students];
            nextStudents.splice(
              Math.min(studentIndex, nextStudents.length),
              0,
              deletedStudent,
            );
            return {
              ...cls,
              updatedAt: new Date().toISOString(),
              students: renumberStudents(nextStudents),
            };
          }),
        }));
        setUndoNotice(null);
        setStatusNotice(`Restored ${label}.`);
      },
    });
  };

  const handleUpdateTestLabel = (testId: string, label: string) => {
    mutateActiveClass((cls) => ({
      ...cls,
      tests: cls.tests.map((t) => (t.id === testId ? { ...t, label } : t)),
    }));
  };

  const handleUpdateTestMaxMarks = (testId: string, maxMarks: number) => {
    mutateActiveClass((cls) => ({
      ...cls,
      tests: cls.tests.map((t) => (t.id === testId ? { ...t, maxMarks } : t)),
    }));
  };

  const handleLoadScannedClass = (scanned: MarkbookClass) => {
    setStore((prev) => ({
      ...prev,
      activeClassId: scanned.id,
      classes: [...prev.classes, scanned],
    }));
    setStatusNotice(
      `Loaded scanned marksheet "${scanned.title} (${scanned.className})" with ${scanned.students.length} students.`,
    );
  };

  const handleRestoreJsonFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const restored = parseMarkbookBackup(text);
      setStore(restored);
      setStatusNotice(
        `Restored ${restored.classes.length} ${restored.classes.length === 1 ? 'class' : 'classes'} from backup.`,
      );
    } catch (err) {
      setStatusNotice(
        err instanceof Error ? err.message : 'Failed to restore backup file.',
      );
    }
  };

  const handleLoadSample4B = () => {
    const sample = {
      ...createSample4BClass(),
      id: createMarkbookId('cls'),
    };
    setStore((prev) => ({
      ...prev,
      activeClassId: sample.id,
      classes: [...prev.classes, sample],
    }));
    setOverflowOpen(false);
    setStatusNotice('Loaded sample 4B Mental Maths class.');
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

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Interactive Markbook Screen Shell (hidden in @media print) */}
      <div className="no-print flex min-h-0 flex-1 flex-col">
        {/* Primary Class Selector & Actions Bar */}
        <section
          aria-label="Markbook actions"
          className="border-b border-border bg-surface-elevated px-2.5 py-2 sm:px-4 sm:py-2.5 lg:px-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2.5">
            {/* Left: Class Selector + Editable Title & Class Name */}
            <div className="flex min-w-0 w-full flex-wrap items-center gap-1.5 sm:w-auto sm:gap-2">
              <div className="flex min-w-0 w-full items-center gap-1.5 sm:w-auto sm:gap-1">
                <label htmlFor="markbook-class-select" className="sr-only">
                  Active class
                </label>
                <select
                  id="markbook-class-select"
                  value={activeClass.id}
                  onChange={(e) => handleSelectClass(e.target.value)}
                  className="min-w-0 flex-1 truncate rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] font-semibold text-ink focus:border-accent focus:outline-none sm:max-w-[180px] sm:flex-none xl:max-w-[220px]"
                >
                  {store.classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      {cls.className} · {cls.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowNewClassModal(true)}
                  title="Create new class"
                  className="studio-transition inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] font-medium text-ink hover:border-border-strong hover:bg-stage/40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Class</span>
                </button>
                {store.classes.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteActiveClass}
                    title="Delete active class"
                    aria-label="Delete active class"
                    className="studio-transition shrink-0 rounded-lg border border-border bg-surface p-1.5 text-ink-muted hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#991b1b]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-border sm:inline-block"
              />

              {/* Editable Title & Class Name */}
              <div className="flex min-w-0 w-full items-center gap-1.5 sm:w-auto">
                <label htmlFor="markbook-sheet-title" className="sr-only">
                  Sheet title
                </label>
                <input
                  id="markbook-sheet-title"
                  type="text"
                  value={activeClass.title}
                  onChange={(e) =>
                    mutateActiveClass((cls) => ({
                      ...cls,
                      title: e.target.value,
                    }))
                  }
                  spellCheck={false}
                  placeholder="Mental Maths"
                  className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[12.5px] font-semibold text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none sm:w-[130px] sm:flex-none xl:w-[150px] xl:text-[13px]"
                />
                <label htmlFor="markbook-class-name" className="sr-only">
                  Class name
                </label>
                <input
                  id="markbook-class-name"
                  type="text"
                  value={activeClass.className}
                  onChange={(e) =>
                    mutateActiveClass((cls) => ({
                      ...cls,
                      className: e.target.value,
                    }))
                  }
                  spellCheck={false}
                  placeholder="4B"
                  className="w-[58px] shrink-0 rounded-lg border border-border bg-surface px-2 py-1.5 text-[12.5px] font-semibold text-ink focus:border-accent focus:bg-surface-elevated focus:outline-none sm:w-[62px] xl:w-[68px] xl:text-[13px]"
                />
                <div
                  role="radiogroup"
                  aria-label="Class grade"
                  className="inline-flex shrink-0 rounded-lg border border-border bg-surface p-0.5"
                >
                  {([4, 5, 6] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      role="radio"
                      aria-checked={activeClass.grade === g}
                      onClick={() =>
                        mutateActiveClass((cls) => ({ ...cls, grade: g }))
                      }
                      className={`studio-transition rounded-md px-1.5 py-1 text-[12px] font-semibold xl:px-2 xl:text-[12.5px] ${
                        activeClass.grade === g
                          ? 'bg-ink text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      G{g}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Scan AI (Primary CTA), Export Excel, Print Blank Register, More */}
            <div className="flex w-full items-center gap-1.5 sm:w-auto sm:flex-wrap">
              <button
                type="button"
                onClick={() => setShowScanReview(true)}
                className="studio-transition inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-2.5 py-1.5 text-[12.5px] font-semibold text-white hover:bg-accent-hover sm:min-h-0 sm:flex-none sm:text-[12.5px] xl:px-3 xl:text-[13px]"
              >
                <Camera className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                <span className="sm:hidden">Scan AI</span>
                <span className="hidden sm:inline xl:hidden">Scan Photo (AI)</span>
                <span className="hidden xl:inline">Scan Paper Photo (AI)</span>
              </button>

              <button
                type="button"
                onClick={() => downloadMarkbookExcel(activeClass, gradingBands)}
                className="studio-transition inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong hover:bg-stage/40 sm:min-h-0 xl:px-2.5 xl:text-[13px]"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-ready sm:h-4 sm:w-4" />
                <span className="xl:hidden">Excel</span>
                <span className="hidden xl:inline">Export Excel (.xlsx)</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="studio-transition inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1.5 text-[12px] font-medium text-ink hover:border-border-strong hover:bg-stage/40 sm:min-h-0 xl:px-2.5 xl:text-[13px]"
              >
                <Printer className="h-3.5 w-3.5 shrink-0 text-ink-muted sm:h-4 sm:w-4" />
                <span className="xl:hidden">Register</span>
                <span className="hidden xl:inline">Print Blank Register</span>
              </button>

              {/* Overflow Menu: CSV, JSON Backup/Restore, Sample 4B */}
              <div ref={overflowRef} className="relative">
                <button
                  type="button"
                  onClick={() => setOverflowOpen((v) => !v)}
                  aria-expanded={overflowOpen}
                  aria-haspopup="menu"
                  aria-label="More markbook tools"
                  className="studio-transition inline-flex items-center justify-center rounded-lg border border-border bg-surface p-1.5 text-ink hover:border-border-strong hover:bg-stage/40"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {overflowOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-40 mt-1.5 w-52 rounded-xl border border-border-strong bg-surface-elevated p-1.5 shadow-lg"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
                        setShowGradingBandsModal(true);
                      }}
                      className="studio-transition flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink hover:bg-surface"
                    >
                      <SlidersHorizontal className="h-4 w-4 text-ink-muted" />
                      <span>Grading Bands…</span>
                    </button>
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        downloadMarkbookCsv(activeClass, gradingBands);
                        setOverflowOpen(false);
                      }}
                      className="studio-transition flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink hover:bg-surface"
                    >
                      <Download className="h-4 w-4 text-ink-muted" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        downloadMarkbookBackupJson(store);
                        setOverflowOpen(false);
                        setStatusNotice('Downloaded Markbook JSON backup.');
                      }}
                      className="studio-transition flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink hover:bg-surface"
                    >
                      <Download className="h-4 w-4 text-ink-muted" />
                      <span>Backup JSON</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOverflowOpen(false);
                        restoreInputRef.current?.click();
                      }}
                      className="studio-transition flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink hover:bg-surface"
                    >
                      <Upload className="h-4 w-4 text-ink-muted" />
                      <span>Restore JSON</span>
                    </button>
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLoadSample4B}
                      className="studio-transition flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium text-ink hover:bg-surface"
                    >
                      <Plus className="h-4 w-4 text-ink-muted" />
                      <span>Add Sample 4B Class</span>
                    </button>
                  </div>
                )}

                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    void handleRestoreJsonFile(file);
                  }}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Secondary Grid Tools & Live Class Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-border bg-surface px-2.5 py-1.5 sm:gap-2 sm:px-4 sm:py-2 lg:px-6">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleAddStudent}
              className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 py-1 text-[12px] font-medium text-ink hover:border-border-strong sm:gap-1.5 sm:px-2.5 sm:text-[13px]"
            >
              <UserPlus className="h-3.5 w-3.5 text-ink-muted" />
              <span>Add Student</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBulkPasteModal(true)}
              className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 py-1 text-[12px] font-medium text-ink hover:border-border-strong sm:gap-1.5 sm:px-2.5 sm:text-[13px]"
            >
              <ClipboardPaste className="h-3.5 w-3.5 text-ink-muted" />
              <span className="sm:hidden">Paste</span>
              <span className="hidden sm:inline">Bulk Paste Names</span>
            </button>
            <button
              type="button"
              onClick={handleAddTestColumn}
              className="studio-transition inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2 py-1 text-[12px] font-medium text-ink hover:border-border-strong sm:gap-1.5 sm:px-2.5 sm:text-[13px]"
            >
              <Plus className="h-3.5 w-3.5 text-ink-muted" />
              <span className="sm:hidden">Add Test</span>
              <span className="hidden sm:inline">Add Test Column</span>
            </button>
          </div>

          <div className="tabular-nums flex flex-wrap items-center gap-2 text-[12px] text-ink-muted sm:gap-3 sm:text-[13px]">
            {undoNotice ? (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-md border border-accent/35 bg-accent-soft px-2 py-0.5 font-medium text-ink"
              >
                <span>{undoNotice.message}</span>
                <button
                  type="button"
                  onClick={undoNotice.restore}
                  className="font-semibold text-accent hover:underline"
                >
                  Undo
                </button>
              </span>
            ) : (
              statusNotice && (
                <span role="status" className="font-medium text-accent">
                  {statusNotice}
                </span>
              )
            )}
            <span>
              {activeClass.students.length} students · {activeClass.tests.length} tests
            </span>
            {gradingBands.showTierColumn && (
              <span className="hidden sm:inline">
                Support: <strong className="font-semibold text-ink">{summary.tierCounts.Support}</strong> · Core:{' '}
                <strong className="font-semibold text-ink">{summary.tierCounts.Core}</strong> · Challenge:{' '}
                <strong className="font-semibold text-ink">{summary.tierCounts.Challenge}</strong>
              </span>
            )}
            {summary.flaggedCount > 0 && (
              <button
                type="button"
                onClick={handleJumpToNextFlagged}
                className="studio-transition inline-flex items-center gap-1 rounded-md bg-[#fef3c7] px-2 py-0.5 text-[12.5px] font-semibold text-[#92400e] hover:bg-[#fde68a]"
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {summary.flaggedCount}{' '}
                  {summary.flaggedCount === 1 ? 'cell needs' : 'cells need'} check
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Main Editable Markbook Grid Stage */}
        <main className="safe-pb-modal min-h-0 flex-1 overflow-y-auto px-3 pt-3 sm:px-4 sm:pt-4 lg:px-6 lg:pt-5">
          <div className="mx-auto max-w-[1440px]">
            <MarkbookGrid
              markbook={activeClass}
              summary={summary}
              onUpdateScore={handleUpdateScore}
              onVerifyCell={handleVerifyCell}
              onUpdateStudentName={handleUpdateStudentName}
              onDeleteStudent={handleDeleteStudent}
              onUpdateTestLabel={handleUpdateTestLabel}
              onUpdateTestMaxMarks={handleUpdateTestMaxMarks}
              onDeleteTest={handleDeleteTestColumn}
              onAddStudent={handleAddStudent}
              focusCellRequest={focusCellRequest}
              focusStudentRequest={focusStudentRequest}
              focusTestRequest={focusTestRequest}
              showTierColumn={gradingBands.showTierColumn}
            />
          </div>
        </main>
      </div>

      {/* Monochrome A4 Landscape Blank Wall Register (print only) */}
      <BlankWallRegisterSheet markbook={activeClass} />

      {/* Modals */}
      {showNewClassModal && (
        <NewClassModal
          onClose={() => setShowNewClassModal(false)}
          onCreate={handleCreateClass}
        />
      )}

      {showBulkPasteModal && (
        <BulkPasteModal
          existingCount={activeClass.students.length}
          onClose={() => setShowBulkPasteModal(false)}
          onApply={handleBulkPasteNames}
        />
      )}

      {showGradingBandsModal && (
        <GradingBandsModal
          bands={gradingBands}
          onSave={setGradingBands}
          onClose={() => setShowGradingBandsModal(false)}
        />
      )}

      {showScanReview && (
        <ScanReviewModal
          settings={scannerSettings}
          proxyStatus={proxyStatus}
          gradingBands={gradingBands}
          onOpenSettings={() => setShowScannerSettings(true)}
          onLoadIntoMarkbook={handleLoadScannedClass}
          onClose={() => setShowScanReview(false)}
        />
      )}

      {showScannerSettings && (
        <ScannerSettingsModal
          settings={scannerSettings}
          proxyStatus={proxyStatus}
          onSave={setScannerSettings}
          onClose={() => setShowScannerSettings(false)}
        />
      )}

      {showDeleteClassConfirm && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="delete-class-dialog-title"
          aria-describedby="delete-class-dialog-desc"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setShowDeleteClassConfirm(false);
            }
          }}
          className="no-print safe-pb-modal fixed inset-0 z-[60] flex items-center justify-center bg-ink/50 p-3 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-[420px] overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-2xl">
            <div className="flex items-start gap-3 border-b border-border px-5 py-4">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#fef2f2] text-[#991b1b]">
                <Trash2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2
                  id="delete-class-dialog-title"
                  className="text-[15px] font-bold text-ink"
                >
                  Delete Class?
                </h2>
                <p
                  id="delete-class-dialog-desc"
                  className="mt-1 text-[13px] leading-relaxed text-ink-muted"
                >
                  Delete{' '}
                  <strong className="font-semibold text-ink">
                    &ldquo;{activeClass.title} ({activeClass.className})&rdquo;
                  </strong>
                  ? This will remove its students and test scores and cannot be
                  undone.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 bg-surface px-5 py-3">
              <button
                type="button"
                autoFocus
                onClick={() => setShowDeleteClassConfirm(false)}
                className="studio-transition rounded-lg border border-border-strong bg-surface-elevated px-3.5 py-1.5 text-[13px] font-medium text-ink hover:bg-stage/40"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteActiveClass}
                className="studio-transition rounded-lg bg-[#b91c1c] px-3.5 py-1.5 text-[13px] font-semibold text-white hover:bg-[#991b1b]"
              >
                Delete Class
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
