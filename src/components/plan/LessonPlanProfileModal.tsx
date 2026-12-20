import {
  ChevronDown,
  ChevronUp,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  SemesterNumber,
  TeacherPlanProfile,
} from '../../engine/lessonPlanTypes';

interface DraftNumberInputProps {
  value: number;
  min: number;
  max: number;
  onCommit: (next: number) => void;
  className?: string;
  testId?: string;
}

function DraftNumberInput({
  value,
  min,
  max,
  onCommit,
  className,
  testId,
}: DraftNumberInputProps) {
  const [draft, setDraft] = useState<string>(() => String(value));
  const [isFocused, setIsFocused] = useState(false);
  const skipCommitRef = useRef(false);

  useEffect(() => {
    if (!isFocused) {
      setDraft(String(value));
    }
  }, [value, isFocused]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      setDraft(String(value));
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, Math.round(parsed)));
    if (clamped !== value) {
      onCommit(clamped);
    }
    setDraft(String(clamped));
  };

  return (
    <input
      type="number"
      min={min}
      max={max}
      value={draft}
      data-testid={testId}
      onChange={(e) => {
        skipCommitRef.current = false;
        setDraft(e.target.value);
      }}
      onFocus={() => {
        skipCommitRef.current = false;
        setIsFocused(true);
      }}
      onBlur={() => {
        setIsFocused(false);
        if (skipCommitRef.current) {
          skipCommitRef.current = false;
          return;
        }
        commit();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit();
          e.currentTarget.blur();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          skipCommitRef.current = true;
          setDraft(String(value));
          e.currentTarget.blur();
        }
      }}
      className={className}
    />
  );
}

export interface LessonPlanProfileModalProps {
  profile: TeacherPlanProfile;
  onProfileChange: (next: TeacherPlanProfile) => void;
  onResetFaecSchedule: () => void;
  onClose: () => void;
}

export function LessonPlanProfileModal({
  profile,
  onProfileChange,
  onResetFaecSchedule,
  onClose,
}: LessonPlanProfileModalProps) {
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-ink/55 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Teacher Profile & Schedule"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="safe-pb-modal flex max-h-[90dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-xl border border-border-strong bg-surface-elevated shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4.5 w-4.5 text-accent" />
            <div>
              <h2 className="text-[15px] font-bold text-ink">
                Teacher Profile & FAEC Schedule
              </h2>
              <p className="text-[12px] text-ink-muted">
                Saved automatically in this browser for all weekly plans.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Teacher Profile"
            className="rounded-md p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5 text-[12.5px]">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
                Teacher Name
              </label>
              <input
                type="text"
                value={profile.teacherName}
                onChange={(e) =>
                  onProfileChange({ ...profile, teacherName: e.target.value })
                }
                placeholder="e.g. Rugiyya Ahmed"
                spellCheck={false}
                data-testid="profile-teacher-name"
                className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
                Supervisor Name
              </label>
              <input
                type="text"
                value={profile.supervisorName}
                onChange={(e) =>
                  onProfileChange({
                    ...profile,
                    supervisorName: e.target.value,
                  })
                }
                placeholder="e.g. Ismail Naseer"
                spellCheck={false}
                data-testid="profile-supervisor-name"
                className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_100px_124px]">
            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
                Supervisor Designation
              </label>
              <input
                type="text"
                value={profile.supervisorDesignation}
                onChange={(e) =>
                  onProfileChange({
                    ...profile,
                    supervisorDesignation: e.target.value,
                  })
                }
                placeholder="Leading Teacher"
                spellCheck={false}
                data-testid="profile-supervisor-designation"
                className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
                Year
              </label>
              <DraftNumberInput
                min={2020}
                max={2050}
                value={profile.year}
                onCommit={(year) => onProfileChange({ ...profile, year })}
                testId="profile-year"
                className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] tabular-nums text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
                Semester
              </label>
              <div className="grid grid-cols-2 rounded-lg border border-border-strong bg-surface p-0.5">
                {([1, 2] as const).map((sem: SemesterNumber) => (
                  <button
                    key={sem}
                    type="button"
                    onClick={() =>
                      onProfileChange({ ...profile, semester: sem })
                    }
                    data-testid={`profile-semester-${sem}`}
                    className={`rounded-md py-1 text-[12px] font-semibold ${
                      profile.semester === sem
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Sem {sem}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11.5px] font-semibold text-ink-muted">
              Default Starter (shared across all 3 days)
            </label>
            <textarea
              rows={2}
              value={profile.defaultStarterText}
              onChange={(e) =>
                onProfileChange({
                  ...profile,
                  defaultStarterText: e.target.value,
                })
              }
              data-testid="profile-default-starter"
              className="w-full rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-[12.5px] leading-snug text-ink focus:border-accent focus:bg-white focus:outline-none"
            />
          </div>

          {/* Collapsible FAEC 3-Day Period Schedule */}
          <div className="rounded-lg border border-border bg-surface p-2.5">
            <button
              type="button"
              onClick={() => setScheduleOpen((v) => !v)}
              data-testid="profile-schedule-toggle"
              className="flex w-full items-center justify-between text-[12px] font-semibold text-ink"
            >
              <span>
                FAEC 3-Day Schedule (
                {profile.daySchedule.map((d) => d.totalMinutes).join('/')} min)
              </span>
              {scheduleOpen ? (
                <ChevronUp className="h-4 w-4 text-ink-muted" />
              ) : (
                <ChevronDown className="h-4 w-4 text-ink-muted" />
              )}
            </button>

            {scheduleOpen && (
              <div className="mt-2.5 space-y-2">
                {profile.daySchedule.map((slot, idx) => (
                  <div
                    key={slot.dayNumber}
                    className="grid items-end gap-2 rounded-md border border-border bg-surface-elevated p-2 sm:grid-cols-[1fr_64px_64px_64px]"
                  >
                    <div>
                      <label className="block text-[10.5px] font-medium text-ink-muted">
                        Day {slot.dayNumber} Header
                      </label>
                      <input
                        type="text"
                        value={slot.label}
                        onChange={(e) => {
                          const nextSchedule = [
                            ...profile.daySchedule,
                          ] as typeof profile.daySchedule;
                          nextSchedule[idx] = {
                            ...slot,
                            label: e.target.value,
                          };
                          onProfileChange({
                            ...profile,
                            daySchedule: nextSchedule,
                          });
                        }}
                        className="mt-0.5 w-full rounded border border-border px-2 py-1 text-[12px] font-medium text-ink"
                      />
                    </div>
                    {(
                      [
                        ['starterMin', 'Starter'],
                        ['mainMin', 'Main'],
                        ['closureMin', 'Closure'],
                      ] as const
                    ).map(([field, lbl]) => (
                      <label key={field} className="block text-[10.5px] text-ink-muted">
                        <span>{lbl}</span>
                        <DraftNumberInput
                          min={field === 'mainMin' ? 5 : 0}
                          max={field === 'mainMin' ? 180 : 60}
                          value={slot[field]}
                          onCommit={(v) => {
                            const nextSchedule = [
                              ...profile.daySchedule,
                            ] as typeof profile.daySchedule;
                            const updated = { ...slot, [field]: v };
                            updated.totalMinutes =
                              updated.starterMin +
                              updated.mainMin +
                              updated.closureMin;
                            nextSchedule[idx] = updated;
                            onProfileChange({
                              ...profile,
                              daySchedule: nextSchedule,
                            });
                          }}
                          className="mt-0.5 w-full rounded border border-border px-1.5 py-1 text-[12px] tabular-nums text-ink"
                        />
                      </label>
                    ))}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={onResetFaecSchedule}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-border-strong bg-surface-elevated px-2.5 py-1.5 text-[11.5px] font-semibold text-ink hover:border-accent hover:text-accent"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset to FAEC 3-Day (70/70/35)</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end border-t border-border bg-surface px-4 py-2.5">
          <button
            type="button"
            onClick={onClose}
            data-testid="profile-modal-done-btn"
            className="rounded-lg bg-ink px-4 py-1.5 text-[13px] font-semibold text-white hover:bg-ink/90"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
