import { useMemo, useState } from 'react';
import { numberToDhivehiWords } from '../../engine/dhivehi';
import {
  getLabButtonStyle,
  getManipulativeThemeTokens,
  type ManipulativeLabProps,
} from '../../engine/manipulativeRegistry';

type BoardMode = 'grade4' | 'grade5' | 'decimals';
type RevealKey = 'standard' | 'expanded' | 'english' | 'dhivehi';

interface ColumnSpec {
  id: string;
  shortLabel: string;
  fullLabel: string;
  placeValue: number;
  isFraction?: boolean;
}

interface ModeConfig {
  id: BoardMode;
  label: string;
  columns: readonly ColumnSpec[];
  defaultDigits: readonly number[];
  decimalAfterIndex?: number;
}

const MODE_CONFIGS: Record<BoardMode, ModeConfig> = {
  grade4: {
    id: 'grade4',
    label: 'Grade 4 (6-Digit)',
    columns: [
      { id: 'hth', shortLabel: 'HTh', fullLabel: 'Hundred Thousands', placeValue: 100_000 },
      { id: 'tth', shortLabel: 'TTh', fullLabel: 'Ten Thousands', placeValue: 10_000 },
      { id: 'th', shortLabel: 'Th', fullLabel: 'Thousands', placeValue: 1_000 },
      { id: 'h', shortLabel: 'H', fullLabel: 'Hundreds', placeValue: 100 },
      { id: 't', shortLabel: 'T', fullLabel: 'Tens', placeValue: 10 },
      { id: 'o', shortLabel: 'O', fullLabel: 'Ones', placeValue: 1 },
    ],
    defaultDigits: [0, 4, 2, 5, 8, 0], // 42,580
  },
  grade5: {
    id: 'grade5',
    label: 'Grade 5 (8-Digit)',
    columns: [
      { id: 'tm', shortLabel: 'TM', fullLabel: 'Ten Millions', placeValue: 10_000_000 },
      { id: 'm', shortLabel: 'M', fullLabel: 'Millions', placeValue: 1_000_000 },
      { id: 'hth', shortLabel: 'HTh', fullLabel: 'Hundred Thousands', placeValue: 100_000 },
      { id: 'tth', shortLabel: 'TTh', fullLabel: 'Ten Thousands', placeValue: 10_000 },
      { id: 'th', shortLabel: 'Th', fullLabel: 'Thousands', placeValue: 1_000 },
      { id: 'h', shortLabel: 'H', fullLabel: 'Hundreds', placeValue: 100 },
      { id: 't', shortLabel: 'T', fullLabel: 'Tens', placeValue: 10 },
      { id: 'o', shortLabel: 'O', fullLabel: 'Ones', placeValue: 1 },
    ],
    defaultDigits: [0, 3, 4, 1, 2, 6, 5, 0], // 3,412,650
  },
  decimals: {
    id: 'decimals',
    label: 'Decimals (H T O . t h th)',
    columns: [
      { id: 'h', shortLabel: 'H', fullLabel: 'Hundreds', placeValue: 100 },
      { id: 't', shortLabel: 'T', fullLabel: 'Tens', placeValue: 10 },
      { id: 'o', shortLabel: 'O', fullLabel: 'Ones', placeValue: 1 },
      { id: 'tenths', shortLabel: 't', fullLabel: 'Tenths', placeValue: 0.1, isFraction: true },
      { id: 'hundredths', shortLabel: 'h', fullLabel: 'Hundredths', placeValue: 0.01, isFraction: true },
      { id: 'thousandths', shortLabel: 'th', fullLabel: 'Thousandths', placeValue: 0.001, isFraction: true },
    ],
    defaultDigits: [0, 2, 4, 3, 5, 0], // 24.35
    decimalAfterIndex: 2,
  },
};

const MODE_ORDER: readonly BoardMode[] = ['grade4', 'grade5', 'decimals'];

const ONES_WORDS = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
] as const;

const TENS_WORDS = [
  '',
  '',
  'twenty',
  'thirty',
  'forty',
  'fifty',
  'sixty',
  'seventy',
  'eighty',
  'ninety',
] as const;

function underThousandToEnglish(n: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;
  if (hundreds > 0) {
    parts.push(`${ONES_WORDS[hundreds]} hundred`);
  }
  if (rem > 0) {
    if (rem < 20) {
      parts.push(ONES_WORDS[rem]);
    } else {
      const tens = Math.floor(rem / 10);
      const ones = rem % 10;
      parts.push(ones > 0 ? `${TENS_WORDS[tens]}-${ONES_WORDS[ones]}` : TENS_WORDS[tens]);
    }
  }
  return parts.join(' ');
}

function integerToEnglishWords(n: number): string {
  if (n === 0) return 'zero';
  const parts: string[] = [];
  const millions = Math.floor(n / 1_000_000);
  const thousands = Math.floor((n % 1_000_000) / 1_000);
  const remainder = n % 1_000;

  if (millions > 0) {
    parts.push(`${underThousandToEnglish(millions)} million`);
  }
  if (thousands > 0) {
    parts.push(`${underThousandToEnglish(thousands)} thousand`);
  }
  if (remainder > 0) {
    parts.push(underThousandToEnglish(remainder));
  }
  return parts.join(', ');
}

function capitalizeFirst(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function getInitialMode(outcomeCode?: string): BoardMode {
  const code = outcomeCode?.trim().toUpperCase() ?? '';
  if (code === 'NAN504' || code === 'NAN505') return 'grade5';
  if (code === 'NAF418' || code === 'NAF521' || code === 'NAF522' || code === 'NAF523') {
    return 'decimals';
  }
  return 'grade4';
}

function randomDigit(min = 0, max = 9): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeRandomDigits(mode: BoardMode): number[] {
  if (mode === 'grade4') {
    // Keep outer columns occasionally 0 so ×10 / ÷10 demonstrations are immediately interactive
    return [0, randomDigit(1, 9), randomDigit(0, 9), randomDigit(0, 9), randomDigit(1, 9), 0];
  }
  if (mode === 'grade5') {
    return [
      0,
      randomDigit(1, 9),
      randomDigit(0, 9),
      randomDigit(0, 9),
      randomDigit(0, 9),
      randomDigit(0, 9),
      randomDigit(1, 9),
      0,
    ];
  }
  return [0, randomDigit(1, 9), randomDigit(0, 9), randomDigit(1, 9), randomDigit(1, 9), 0];
}

export function PlaceValueLab({ theme, outcomeCode }: ManipulativeLabProps) {
  const tokens = getManipulativeThemeTokens(theme);

  const [mode, setMode] = useState<BoardMode>(() => getInitialMode(outcomeCode));
  const [digits, setDigits] = useState<number[]>(() => [...MODE_CONFIGS[getInitialMode(outcomeCode)].defaultDigits]);
  const [shiftNote, setShiftNote] = useState<string>('');
  const [revealed, setRevealed] = useState<Record<RevealKey, boolean>>({
    standard: true,
    expanded: false,
    english: false,
    dhivehi: false,
  });

  const config = MODE_CONFIGS[mode];

  const handleModeChange = (nextMode: BoardMode) => {
    setMode(nextMode);
    setDigits([...MODE_CONFIGS[nextMode].defaultDigits]);
    setShiftNote('');
  };

  const stepDigit = (index: number, delta: 1 | -1) => {
    setDigits((prev) => {
      const next = [...prev];
      next[index] = (next[index] + delta + 10) % 10;
      return next;
    });
    setShiftNote('');
  };

  const hasNonZero = digits.some((d) => d !== 0);
  const canMultiplyBy10 = hasNonZero && digits[0] === 0;
  const canDivideBy10 = hasNonZero && digits[digits.length - 1] === 0;

  const handleMultiplyBy10 = () => {
    if (!canMultiplyBy10) return;
    setDigits((prev) => [...prev.slice(1), 0]);
    setShiftNote('Shifted 1 column left (× 10)');
  };

  const handleDivideBy10 = () => {
    if (!canDivideBy10) return;
    setDigits((prev) => [0, ...prev.slice(0, prev.length - 1)]);
    setShiftNote('Shifted 1 column right (÷ 10)');
  };

  const handleRandom = () => {
    setDigits(makeRandomDigits(mode));
    setShiftNote('');
  };

  const handleClear = () => {
    setDigits(config.columns.map(() => 0));
    setShiftNote('');
  };

  const toggleReveal = (key: RevealKey) => {
    setRevealed((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const revealAllCards = () => {
    setRevealed({ standard: true, expanded: true, english: true, dhivehi: true });
  };

  const hideAllCards = () => {
    setRevealed({ standard: false, expanded: false, english: false, dhivehi: false });
  };

  const representations = useMemo(() => {
    if (mode === 'decimals') {
      const wholeValue = digits[0] * 100 + digits[1] * 10 + digits[2];
      const fracRaw = `${digits[3]}${digits[4]}${digits[5]}`;
      const fracTrimmed = fracRaw.replace(/0+$/, '');

      const standard =
        fracTrimmed.length > 0
          ? `${wholeValue.toLocaleString('en-US')}.${fracTrimmed}`
          : wholeValue.toLocaleString('en-US');

      const expandedParts: string[] = [];
      digits.forEach((d, idx) => {
        if (d === 0) return;
        const col = config.columns[idx];
        if (!col.isFraction) {
          expandedParts.push((d * col.placeValue).toLocaleString('en-US'));
        } else if (col.id === 'tenths') {
          expandedParts.push(`0.${d}`);
        } else if (col.id === 'hundredths') {
          expandedParts.push(`0.0${d}`);
        } else {
          expandedParts.push(`0.00${d}`);
        }
      });
      const expanded = expandedParts.length > 0 ? expandedParts.join(' + ') : '0';

      let english: string;
      let decimalUnitLabel = '';
      if (fracTrimmed.length === 0) {
        english = capitalizeFirst(integerToEnglishWords(wholeValue));
      } else {
        const fracNum = Number(fracTrimmed);
        const unit =
          fracTrimmed.length === 1
            ? fracNum === 1
              ? 'tenth'
              : 'tenths'
            : fracTrimmed.length === 2
              ? fracNum === 1
                ? 'hundredth'
                : 'hundredths'
              : fracNum === 1
                ? 'thousandth'
                : 'thousandths';
        decimalUnitLabel = `.${fracTrimmed} (${fracNum} ${unit})`;
        const fracWords = `${integerToEnglishWords(fracNum)} ${unit}`;
        english =
          wholeValue === 0
            ? capitalizeFirst(fracWords)
            : capitalizeFirst(`${integerToEnglishWords(wholeValue)} and ${fracWords}`);
      }

      const dhivehiWhole = numberToDhivehiWords(wholeValue);

      return {
        standard,
        expanded,
        english,
        dhivehi: dhivehiWhole,
        dhivehiDecimalNote:
          fracTrimmed.length > 0
            ? `Whole part in Dhivehi • Decimal part: ${decimalUnitLabel}`
            : 'Whole number (no fractional part)',
      };
    }

    // Whole-number modes (Grade 4 & Grade 5)
    let total = 0;
    const expandedParts: string[] = [];
    digits.forEach((d, idx) => {
      const value = d * config.columns[idx].placeValue;
      total += value;
      if (d !== 0) {
        expandedParts.push(value.toLocaleString('en-US'));
      }
    });

    const standard = total.toLocaleString('en-US');
    const expanded = expandedParts.length > 0 ? expandedParts.join(' + ') : '0';
    const english = capitalizeFirst(integerToEnglishWords(total));
    const dhivehi = numberToDhivehiWords(total);

    return {
      standard,
      expanded,
      english,
      dhivehi,
      dhivehiDecimalNote: '',
    };
  }, [config.columns, digits, mode]);

  const leadingZeroFlags = useMemo(() => {
    const firstNonZero = digits.findIndex((d) => d !== 0);
    return digits.map((_, idx) => {
      if (mode === 'decimals') {
        // In decimals, ones digit (idx 2) and fractional digits are always meaningful
        if (idx >= 2) return false;
        if (firstNonZero === -1 || firstNonZero >= 2) return true;
        return idx < firstNonZero;
      }
      if (firstNonZero === -1) return idx < digits.length - 1;
      return idx < firstNonZero;
    });
  }, [digits, mode]);

  const shiftHint = !hasNonZero
    ? 'Set any digit above 0 to shift × 10 or ÷ 10'
    : !canMultiplyBy10 && !canDivideBy10
      ? 'Both outer columns are occupied (× 10 would overflow, ÷ 10 would underflow)'
      : !canMultiplyBy10
        ? `× 10 disabled: ${config.columns[0].shortLabel} column is occupied (would overflow)`
        : !canDivideBy10
          ? `÷ 10 disabled: ${config.columns[config.columns.length - 1].shortLabel} column is occupied (would underflow)`
          : shiftNote || 'Shift all digits left (× 10) or right (÷ 10)';

  return (
    <div
      className="h-full w-full flex flex-col gap-2 select-none"
      style={{ color: tokens.ink }}
      data-testid="place-value-lab"
    >
      {/* Top Toolbar: Mode Switcher + Actions */}
      <div
        className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5"
        style={{
          backgroundColor: tokens.panelBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Place value mode">
          {MODE_ORDER.map((modeId) => {
            const m = MODE_CONFIGS[modeId];
            const isActive = mode === modeId;
            return (
              <button
                key={modeId}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleModeChange(modeId)}
                className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
                style={getLabButtonStyle(theme, isActive ? 'active' : 'secondary')}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={handleRandom}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Random
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'danger')}
          >
            Clear
          </button>
          <button
            type="button"
            onClick={revealAllCards}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'answer')}
          >
            Reveal All
          </button>
          <button
            type="button"
            onClick={hideAllCards}
            className="min-h-[34px] rounded-lg px-2.5 text-xs sm:text-sm"
            style={getLabButtonStyle(theme, 'secondary')}
          >
            Hide All
          </button>
        </div>
      </div>

      {/* Place-Value Columns Board + ×10 / ÷10 Shift Bar */}
      <div
        className="flex flex-col gap-2 rounded-xl p-2.5"
        style={{
          backgroundColor: tokens.panelAltBg,
          border: `1.5px solid ${tokens.border}`,
        }}
      >
        {/* Shift Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleMultiplyBy10}
              disabled={!canMultiplyBy10}
              className="min-h-[34px] rounded-lg px-3.5 text-sm font-extrabold tabular-nums disabled:opacity-40"
              style={getLabButtonStyle(theme, 'primary')}
              title={
                canMultiplyBy10
                  ? 'Shift all digits 1 column left (× 10)'
                  : 'Cannot shift left: leftmost column would overflow'
              }
            >
              ← × 10
            </button>
            <button
              type="button"
              onClick={handleDivideBy10}
              disabled={!canDivideBy10}
              className="min-h-[34px] rounded-lg px-3.5 text-sm font-extrabold tabular-nums disabled:opacity-40"
              style={getLabButtonStyle(theme, 'primary')}
              title={
                canDivideBy10
                  ? 'Shift all digits 1 column right (÷ 10)'
                  : 'Cannot shift right: rightmost column would underflow'
              }
            >
              ÷ 10 →
            </button>
          </div>
          <span
            className="text-xs font-semibold"
            style={{ color: shiftNote ? tokens.accent : tokens.inkMuted }}
            data-testid="shift-status"
          >
            {shiftHint}
          </span>
        </div>

        {/* Columns Grid */}
        <div className="overflow-x-auto pb-1">
          <div className="flex min-w-max items-stretch justify-center gap-1.5 sm:min-w-0 sm:gap-2">
            {config.columns.map((col, idx) => {
              const digit = digits[idx] ?? 0;
              const isLeadingZero = leadingZeroFlags[idx];
              const showDecimalAfter = config.decimalAfterIndex === idx;
              return (
                <div
                  key={col.id}
                  className="flex min-w-[56px] flex-1 items-stretch gap-1.5 sm:min-w-[68px] sm:gap-2"
                >
                  <div
                    className="flex min-w-0 flex-1 flex-col items-center gap-1.5 rounded-xl px-1.5 py-2 sm:px-2"
                    style={{
                      backgroundColor: col.isFraction ? tokens.highlightBg : tokens.cardBg,
                      border: `1.5px solid ${col.isFraction ? tokens.highlightBorder : tokens.borderStrong}`,
                    }}
                    data-testid={`pv-col-${col.id}`}
                  >
                    <div className="flex w-full flex-col items-center text-center">
                      <div
                        className="text-sm sm:text-base font-extrabold tracking-wide leading-tight"
                        style={{ color: col.isFraction ? tokens.highlightInk : tokens.accent }}
                      >
                        {col.shortLabel}
                      </div>
                      <div
                        data-testid={`pv-sublabel-${col.id}`}
                        className="mt-0.5 hidden min-h-[26px] w-full items-center justify-center text-center text-[10px] font-semibold leading-tight whitespace-normal break-words sm:flex sm:text-[11px]"
                        style={{ color: col.isFraction ? tokens.highlightInk : tokens.inkMuted }}
                      >
                        {col.fullLabel}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label={`Increase ${col.fullLabel}`}
                      onClick={() => stepDigit(idx, 1)}
                      className="min-h-[32px] w-full rounded-lg text-base font-extrabold leading-none"
                      style={getLabButtonStyle(theme, 'secondary')}
                    >
                      +
                    </button>

                    <div
                      className="w-full py-1 rounded-lg text-center text-2xl sm:text-3xl font-extrabold tabular-nums leading-none"
                      style={{
                        backgroundColor: tokens.panelBg,
                        border: `1.5px solid ${tokens.border}`,
                        color: isLeadingZero ? tokens.inkMuted : tokens.ink,
                        opacity: isLeadingZero ? 0.45 : 1,
                      }}
                      data-testid={`pv-digit-${col.id}`}
                    >
                      {digit}
                    </div>

                    <button
                      type="button"
                      aria-label={`Decrease ${col.fullLabel}`}
                      onClick={() => stepDigit(idx, -1)}
                      className="min-h-[32px] w-full rounded-lg text-base font-extrabold leading-none"
                      style={getLabButtonStyle(theme, 'secondary')}
                    >
                      −
                    </button>
                  </div>

                  {showDecimalAfter && (
                    <div
                      className="flex flex-col items-center justify-center px-1"
                      aria-label="Decimal point"
                      data-testid="pv-decimal-point"
                    >
                      <span
                        className="text-4xl sm:text-5xl font-black leading-none"
                        style={{ color: tokens.accent }}
                      >
                        .
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Independently Toggleable Reveal Cards */}
      <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {/* 1. Standard Numeral */}
        <button
          type="button"
          onClick={() => toggleReveal('standard')}
          aria-expanded={revealed.standard}
          className="min-h-[60px] flex flex-col justify-between rounded-xl px-3.5 py-2 text-left transition-colors"
          style={{
            backgroundColor: revealed.standard ? tokens.answerBg : tokens.panelBg,
            border: `1.5px solid ${revealed.standard ? tokens.answerBorder : tokens.borderStrong}`,
            color: revealed.standard ? tokens.answerInk : tokens.ink,
            cursor: 'pointer',
          }}
          data-testid="reveal-card-standard"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: revealed.standard ? tokens.answerInk : tokens.inkMuted }}
            >
              Standard Numeral
            </span>
            <span
              className="text-xs font-bold"
              style={{ color: revealed.standard ? tokens.answerInk : tokens.accent }}
            >
              {revealed.standard ? 'Hide' : 'Click to reveal'}
            </span>
          </div>
          <div className="mt-1 text-2xl sm:text-3xl font-extrabold tabular-nums">
            {revealed.standard ? representations.standard : '• • •'}
          </div>
        </button>

        {/* 2. Expanded Notation */}
        <button
          type="button"
          onClick={() => toggleReveal('expanded')}
          aria-expanded={revealed.expanded}
          className="min-h-[60px] flex flex-col justify-between rounded-xl px-3.5 py-2 text-left transition-colors"
          style={{
            backgroundColor: revealed.expanded ? tokens.answerBg : tokens.panelBg,
            border: `1.5px solid ${revealed.expanded ? tokens.answerBorder : tokens.borderStrong}`,
            color: revealed.expanded ? tokens.answerInk : tokens.ink,
            cursor: 'pointer',
          }}
          data-testid="reveal-card-expanded"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: revealed.expanded ? tokens.answerInk : tokens.inkMuted }}
            >
              Expanded Notation
            </span>
            <span
              className="text-xs font-bold"
              style={{ color: revealed.expanded ? tokens.answerInk : tokens.accent }}
            >
              {revealed.expanded ? 'Hide' : 'Click to reveal'}
            </span>
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold tabular-nums break-words">
            {revealed.expanded ? representations.expanded : '• • •'}
          </div>
        </button>

        {/* 3. English Words */}
        <button
          type="button"
          onClick={() => toggleReveal('english')}
          aria-expanded={revealed.english}
          className="min-h-[60px] flex flex-col justify-between rounded-xl px-3.5 py-2 text-left transition-colors"
          style={{
            backgroundColor: revealed.english ? tokens.answerBg : tokens.panelBg,
            border: `1.5px solid ${revealed.english ? tokens.answerBorder : tokens.borderStrong}`,
            color: revealed.english ? tokens.answerInk : tokens.ink,
            cursor: 'pointer',
          }}
          data-testid="reveal-card-english"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: revealed.english ? tokens.answerInk : tokens.inkMuted }}
            >
              English Words
            </span>
            <span
              className="text-xs font-bold"
              style={{ color: revealed.english ? tokens.answerInk : tokens.accent }}
            >
              {revealed.english ? 'Hide' : 'Click to reveal'}
            </span>
          </div>
          <div className="mt-1 text-base sm:text-lg font-bold leading-snug">
            {revealed.english ? representations.english : '• • •'}
          </div>
        </button>

        {/* 4. Dhivehi Words */}
        <button
          type="button"
          onClick={() => toggleReveal('dhivehi')}
          aria-expanded={revealed.dhivehi}
          className="min-h-[60px] flex flex-col justify-between rounded-xl px-3.5 py-2 text-left transition-colors"
          style={{
            backgroundColor: revealed.dhivehi ? tokens.answerBg : tokens.panelBg,
            border: `1.5px solid ${revealed.dhivehi ? tokens.answerBorder : tokens.borderStrong}`,
            color: revealed.dhivehi ? tokens.answerInk : tokens.ink,
            cursor: 'pointer',
          }}
          data-testid="reveal-card-dhivehi"
        >
          <div className="flex items-center justify-between gap-2 w-full">
            <span
              className="text-xs font-extrabold uppercase tracking-wider"
              style={{ color: revealed.dhivehi ? tokens.answerInk : tokens.inkMuted }}
            >
              Dhivehi Words
            </span>
            <span
              className="text-xs font-bold"
              style={{ color: revealed.dhivehi ? tokens.answerInk : tokens.accent }}
            >
              {revealed.dhivehi ? 'Hide' : 'Click to reveal'}
            </span>
          </div>
          {revealed.dhivehi ? (
            <div className="mt-1 w-full">
              <p
                lang="dv"
                dir="rtl"
                className="dhivehi text-xl sm:text-2xl font-bold leading-relaxed"
              >
                {representations.dhivehi}
              </p>
              {representations.dhivehiDecimalNote && (
                <p
                  className="text-xs font-semibold mt-0.5"
                  style={{ color: tokens.answerInk }}
                >
                  {representations.dhivehiDecimalNote}
                </p>
              )}
            </div>
          ) : (
            <div className="mt-1 text-base font-bold">• • •</div>
          )}
        </button>
      </div>
    </div>
  );
}
