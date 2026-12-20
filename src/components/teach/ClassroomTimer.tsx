import { Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SlideThemeSpec } from '../../engine/lessonDeck';

export interface ClassroomTimerProps {
  variant?: 'slide' | 'floating';
  theme?: SlideThemeSpec;
  defaultMinutes?: 1 | 2 | 3 | 5;
  onClose?: () => void;
}

const PRESET_MINUTES = [1, 2, 3, 5] as const;

function formatTime(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ClassroomTimer({
  variant = 'slide',
  theme,
  defaultMinutes = 2,
  onClose,
}: ClassroomTimerProps) {
  const [selectedMinutes, setSelectedMinutes] = useState<1 | 2 | 3 | 5>(
    defaultMinutes,
  );
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    defaultMinutes * 60,
  );
  const [running, setRunning] = useState<boolean>(false);

  const totalSeconds = selectedMinutes * 60;
  const isFinished = remainingSeconds === 0;
  const progressPct =
    totalSeconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / totalSeconds) * 100))
      : 0;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(() => {
    if (running && remainingSeconds === 0) {
      setRunning(false);
    }
  }, [running, remainingSeconds]);

  const handleSelectPreset = (minutes: 1 | 2 | 3 | 5) => {
    setRunning(false);
    setSelectedMinutes(minutes);
    setRemainingSeconds(minutes * 60);
  };

  const handleToggleRun = () => {
    if (remainingSeconds === 0) {
      setRemainingSeconds(selectedMinutes * 60);
      setRunning(true);
      return;
    }
    setRunning((prev) => !prev);
  };

  const handleReset = () => {
    setRunning(false);
    setRemainingSeconds(selectedMinutes * 60);
  };

  if (variant === 'floating') {
    return (
      <div
        role="region"
        aria-label="Classroom countdown timer"
        className="w-[288px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#2A4967] bg-[#0F2437]/95 p-2.5 text-white shadow-2xl backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#B8C7D6]">
            <Timer className="h-4 w-4 text-[#56B4E9]" />
            <span>Classroom Timer</span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close timer"
              className="studio-transition rounded-md p-1 text-[#B8C7D6] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="mt-1.5 flex items-baseline justify-between gap-3">
          <span
            data-testid="classroom-timer-display"
            className={`tabular-nums text-[30px] font-bold leading-none tracking-tight ${
              isFinished ? 'text-[#FDBA74]' : 'text-white'
            }`}
          >
            {formatTime(remainingSeconds)}
          </span>
          {isFinished && (
            <span
              role="status"
              aria-live="polite"
              className="text-[13px] font-semibold text-[#FDBA74]"
            >
              Time&apos;s up
            </span>
          )}
        </div>

        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="studio-transition h-full rounded-full bg-[#56B4E9]"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <div
            role="radiogroup"
            aria-label="Timer duration presets"
            className="inline-flex rounded-lg border border-white/15 bg-white/5 p-0.5"
          >
            {PRESET_MINUTES.map((mins) => {
              const active = selectedMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => handleSelectPreset(mins)}
                  className={`studio-transition tabular-nums rounded-md px-2 py-1 text-[13px] font-semibold ${
                    active
                      ? 'bg-[#56B4E9] text-[#0B1928]'
                      : 'text-[#B8C7D6] hover:text-white'
                  }`}
                >
                  {mins}m
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleRun}
              className="studio-transition inline-flex items-center gap-1.5 rounded-lg bg-[#56B4E9] px-3 py-1.5 text-[13px] font-semibold text-[#0B1928] hover:bg-[#7CC6EE]"
            >
              {running ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Start</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset timer"
              className="studio-transition rounded-lg border border-white/15 p-1.5 text-[#B8C7D6] hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Embedded Slide 5 horizontal projector timer bar
  const bg = theme?.surface ?? '#F8F9FA';
  const border = theme?.border ?? '#DCE2E8';
  const ink = theme?.ink ?? '#0F2437';
  const inkMuted = theme?.inkMuted ?? '#4A5D6E';
  const accent = theme?.accent ?? '#0E6BA8';
  const accentInk = theme?.accentInk ?? '#FFFFFF';

  return (
    <div
      role="region"
      aria-label="Classroom countdown timer"
      className="flex items-center justify-between gap-4 rounded-xl border px-4 py-2.5"
      style={{ backgroundColor: bg, borderColor: border }}
    >
      <div className="flex items-center gap-3">
        <Timer className="h-5 w-5 shrink-0" style={{ color: accent }} />
        <span
          data-testid="classroom-timer-display"
          className="tabular-nums text-[28px] font-bold leading-none tracking-tight"
          style={{ color: isFinished ? '#D97706' : ink }}
        >
          {formatTime(remainingSeconds)}
        </span>
        {isFinished && (
          <span
            role="status"
            aria-live="polite"
            className="text-[14px] font-semibold"
            style={{ color: '#D97706' }}
          >
            Time&apos;s up
          </span>
        )}
      </div>

      <div
        className="h-2 w-[140px] overflow-hidden rounded-full"
        style={{ backgroundColor: border }}
      >
        <div
          className="studio-transition h-full rounded-full"
          style={{
            width: `${progressPct}%`,
            backgroundColor: isFinished ? '#D97706' : accent,
          }}
        />
      </div>

      <div className="flex items-center gap-2.5">
        <div
          role="radiogroup"
          aria-label="Timer duration presets"
          className="inline-flex rounded-lg border p-0.5"
          style={{ borderColor: border }}
        >
          {PRESET_MINUTES.map((mins) => {
            const active = selectedMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleSelectPreset(mins)}
                className="studio-transition tabular-nums rounded-md px-2.5 py-1 text-[14px] font-semibold"
                style={
                  active
                    ? { backgroundColor: accent, color: accentInk }
                    : { color: inkMuted }
                }
              >
                {mins}m
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleToggleRun}
          className="studio-transition inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[14px] font-semibold"
          style={{ backgroundColor: accent, color: accentInk }}
        >
          {running ? (
            <>
              <Pause className="h-4 w-4" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              <span>Start</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset timer"
          className="studio-transition inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[14px] font-medium"
          style={{ borderColor: border, color: ink }}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset</span>
        </button>
      </div>
    </div>
  );
}
