import { X } from 'lucide-react';
import {
  DRILL_PRESETS,
  OPERATOR_LABELS,
  OPERATOR_SYMBOLS,
  resolveEffectiveDivisors,
  resolveEffectiveMultipliers,
  STANDARD_TABLE_NUMBERS,
  type AdditionCarryMode,
  type ArithmeticDrillConfig,
  type ArithmeticOperator,
  type DrillColumnOption,
  type DrillDecimalPlaces,
  type DrillDisplayStyle,
  type DrillPresetId,
  type DrillProblemType,
  type DivisionAnswerFormat,
  type DivisionRemainderMode,
  type SubtractionBorrowMode,
} from '../engine/arithmeticDrills';

export interface ArithmeticDrillPanelProps {
  config: ArithmeticDrillConfig;
  onChange: (
    updater: (prev: ArithmeticDrillConfig) => ArithmeticDrillConfig,
  ) => void;
  onApplyPreset: (presetId: DrillPresetId) => void;
}

const OPERATORS_ORDER: readonly ArithmeticOperator[] = [
  'addition',
  'subtraction',
  'multiplication',
  'division',
];

const DISPLAY_STYLE_OPTIONS: readonly {
  id: DrillDisplayStyle;
  label: string;
}[] = [
  { id: 'horizontal', label: 'Horizontal' },
  { id: 'vertical', label: 'Vertical Stack' },
  { id: 'long-division', label: 'Long Division' },
  { id: 'mixed', label: 'Mixed' },
];

const COLUMN_OPTIONS: readonly {
  id: DrillColumnOption;
  label: string;
}[] = [
  { id: 'auto', label: 'Auto' },
  { id: 2, label: '2' },
  { id: 3, label: '3' },
  { id: 4, label: '4' },
];

const ADD_CARRY_OPTIONS: readonly {
  id: AdditionCarryMode;
  label: string;
}[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'no-carry', label: 'No Carry' },
  { id: 'require-carry', label: 'Carry' },
];

const SUB_BORROW_OPTIONS: readonly {
  id: SubtractionBorrowMode;
  label: string;
}[] = [
  { id: 'mixed', label: 'Mixed' },
  { id: 'no-borrow', label: 'No Borrow' },
  { id: 'require-borrow', label: 'Borrow' },
  { id: 'across-zeros', label: 'Across 0s' },
];

const DIV_REMAINDER_OPTIONS: readonly {
  id: DivisionRemainderMode;
  label: string;
}[] = [
  { id: 'exact', label: 'Exact' },
  { id: 'with-remainders', label: 'Remainders' },
  { id: 'mixed', label: 'Mixed' },
];

const DIV_FORMAT_OPTIONS: readonly {
  id: DivisionAnswerFormat;
  label: string;
}[] = [
  { id: 'remainder', label: 'R (118 R 1)' },
  { id: 'decimal', label: 'Decimal' },
];

const PROBLEM_TYPE_OPTIONS: readonly {
  id: DrillProblemType;
  label: string;
}[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'missing-number', label: 'Missing Number' },
];

const DECIMAL_OPTIONS: readonly {
  id: DrillDecimalPlaces;
  label: string;
}[] = [
  { id: 0, label: 'Off' },
  { id: 1, label: '1 d.p.' },
  { id: 2, label: '2 d.p.' },
];

const DIGITS_1_TO_5 = [1, 2, 3, 4, 5] as const;
const DIGITS_1_TO_4 = [1, 2, 3, 4] as const;
const DIGITS_1_TO_2 = [1, 2] as const;

export function ArithmeticDrillPanel({
  config,
  onChange,
  onApplyPreset,
}: ArithmeticDrillPanelProps) {
  const hasAdd = config.operators.includes('addition');
  const hasSub = config.operators.includes('subtraction');
  const hasMul = config.operators.includes('multiplication');
  const hasDiv = config.operators.includes('division');

  const effectiveMultipliers = resolveEffectiveMultipliers(config);
  const effectiveDivisors = resolveEffectiveDivisors(config);

  const toggleOperator = (op: ArithmeticOperator) => {
    onChange((prev) => {
      const exists = prev.operators.includes(op);
      if (exists && prev.operators.length === 1) {
        return prev; // Always keep at least one operator active
      }
      const nextOps = exists
        ? prev.operators.filter((item) => item !== op)
        : OPERATORS_ORDER.filter(
            (item) => prev.operators.includes(item) || item === op,
          );
      const nextStyle: DrillDisplayStyle =
        prev.displayStyle === 'long-division' && !nextOps.includes('division')
          ? 'vertical'
          : prev.displayStyle;
      return {
        ...prev,
        operators: nextOps,
        displayStyle: nextStyle,
        timesTablesMode:
          op !== 'multiplication' && !exists ? false : prev.timesTablesMode,
      };
    });
  };

  const toggleChipNumber = (
    field: 'chosenMultipliers' | 'chosenDivisors',
    num: number,
  ) => {
    onChange((prev) => {
      const current = prev[field];
      const exists = current.includes(num);
      const next = exists
        ? current.filter((n) => n !== num)
        : [...current, num].sort((a, b) => a - b);
      return { ...prev, [field]: next };
    });
  };

  return (
    <div
      data-testid="arithmetic-drill-panel"
      className="flex-1 overflow-y-auto px-4 py-3.5 text-ink"
    >
      {/* 1. Quick Presets */}
      <section aria-label="Quick drill presets">
        <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
          Quick Presets
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {DRILL_PRESETS.map((preset) => {
            const active =
              preset.id === 'times-tables' && config.timesTablesMode;
            return (
              <button
                key={preset.id}
                type="button"
                data-testid={`drill-preset-${preset.id}`}
                onClick={() => onApplyPreset(preset.id)}
                title={preset.shortDesc}
                className={`studio-transition rounded-lg border px-2 py-1.5 text-left ${
                  active
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-border bg-surface-elevated text-ink hover:border-border-strong'
                }`}
              >
                <span className="block text-[12px] font-semibold leading-tight">
                  {preset.label}
                </span>
                <span className="mt-0.5 block truncate text-[10.5px] text-ink-muted">
                  {preset.shortDesc}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Operators Multi-Select */}
      <section
        aria-label="Arithmetic operations"
        className="mt-3.5 border-t border-border pt-3"
      >
        <div className="mb-1.5 flex items-baseline justify-between">
          <p className="text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Operations
          </p>
          <span className="text-[10.5px] text-ink-muted">Multi-select</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {OPERATORS_ORDER.map((op) => {
            const active = config.operators.includes(op);
            return (
              <button
                key={op}
                type="button"
                aria-pressed={active}
                data-testid={`drill-op-${op}`}
                onClick={() => toggleOperator(op)}
                className={`studio-transition flex flex-col items-center justify-center rounded-lg border py-1.5 ${
                  active
                    ? 'border-accent bg-accent text-white shadow-xs'
                    : 'border-border bg-surface-elevated text-ink hover:border-border-strong'
                }`}
              >
                <span className="text-[16px] font-bold leading-none">
                  {OPERATOR_SYMBOLS[op]}
                </span>
                <span
                  className={`mt-0.5 text-[10px] font-medium ${
                    active ? 'text-white/90' : 'text-ink-muted'
                  }`}
                >
                  {OPERATOR_LABELS[op].slice(0, 3)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Display Style & Grid Boxes */}
      <section
        aria-label="Display style"
        className="mt-3.5 border-t border-border pt-3"
      >
        <p className="mb-1.5 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
          Display Style
        </p>
        <div
          role="radiogroup"
          aria-label="Drill display style"
          className="grid grid-cols-2 gap-1"
        >
          {DISPLAY_STYLE_OPTIONS.map((opt) => {
            const isLongDivDisabled = opt.id === 'long-division' && !hasDiv;
            const active =
              !isLongDivDisabled && config.displayStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                disabled={isLongDivDisabled}
                title={
                  isLongDivDisabled
                    ? 'Select Division (÷) to use Long Division'
                    : undefined
                }
                data-testid={`drill-style-${opt.id}`}
                onClick={() => {
                  if (isLongDivDisabled) return;
                  onChange((prev) => ({ ...prev, displayStyle: opt.id }));
                }}
                className={`studio-transition rounded-md border px-2 py-1.5 text-[11.5px] font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                  active
                    ? 'border-ink bg-ink text-white'
                    : 'border-border bg-surface-elevated text-ink-muted hover:border-border-strong hover:text-ink disabled:hover:border-border disabled:hover:text-ink-muted'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Grid Columns Selector */}
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Grid Columns
          </span>
          <div
            role="radiogroup"
            aria-label="Drill grid columns"
            className="inline-grid grid-cols-4 rounded-lg border border-border bg-stage/60 p-0.5"
          >
            {COLUMN_OPTIONS.map((opt) => {
              const active = config.columnOverride === opt.id;
              return (
                <button
                  key={String(opt.id)}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`drill-cols-${opt.id}`}
                  onClick={() =>
                    onChange((prev) => ({ ...prev, columnOverride: opt.id }))
                  }
                  className={`studio-transition tabular-nums rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="mt-2 flex cursor-pointer items-center gap-2 rounded-md px-0.5 py-1 text-[12px] font-medium text-ink select-none">
          <input
            type="checkbox"
            data-testid="drill-grid-boxes-checkbox"
            checked={config.showGridBoxes}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, showGridBoxes: e.target.checked }))
            }
            className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
          />
          <span>Show Place-Value Grid Boxes</span>
        </label>
      </section>

      {/* 4. Digit Guards (Contextual per active operator) */}
      {(!config.timesTablesMode || hasAdd || hasSub || hasDiv) && (
        <section
          aria-label="Digit guards"
          className="mt-3 border-t border-border pt-3"
        >
          <p className="mb-2 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Digit Length
          </p>
          <div className="space-y-2">
            {hasAdd && (
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">Add (+)</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Addition first digits"
                    data-testid="drill-add-d1"
                    value={config.addition.firstDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                      onChange((prev) => ({
                        ...prev,
                        addition: { ...prev.addition, firstDigits: d },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_5.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  <span className="text-ink-muted">+</span>
                  <select
                    aria-label="Addition second digits"
                    data-testid="drill-add-d2"
                    value={config.addition.secondDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                      onChange((prev) => ({
                        ...prev,
                        addition: { ...prev.addition, secondDigits: d },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_5.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {hasSub && (
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">Sub (−)</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Subtraction first digits"
                    data-testid="drill-sub-d1"
                    value={config.subtraction.firstDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                      onChange((prev) => ({
                        ...prev,
                        subtraction: {
                          firstDigits: d,
                          secondDigits:
                            !prev.allowNegatives &&
                            prev.subtraction.secondDigits > d
                              ? d
                              : prev.subtraction.secondDigits,
                        },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_5.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  <span className="text-ink-muted">−</span>
                  <select
                    aria-label="Subtraction second digits"
                    data-testid="drill-sub-d2"
                    value={config.subtraction.secondDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4 | 5;
                      onChange((prev) => ({
                        ...prev,
                        subtraction: { ...prev.subtraction, secondDigits: d },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_5.filter(
                      (d) =>
                        config.allowNegatives ||
                        d <= config.subtraction.firstDigits,
                    ).map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {hasMul && !config.timesTablesMode && (
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">Mul (×)</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Multiplication first digits"
                    data-testid="drill-mul-d1"
                    value={config.multiplication.firstDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4;
                      onChange((prev) => ({
                        ...prev,
                        multiplication: {
                          ...prev.multiplication,
                          firstDigits: d,
                        },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_4.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  <span className="text-ink-muted">×</span>
                  <select
                    aria-label="Multiplication second digits"
                    data-testid="drill-mul-d2"
                    disabled={effectiveMultipliers.length > 0}
                    title={
                      effectiveMultipliers.length > 0
                        ? 'Overridden by active Chosen Multipliers below'
                        : undefined
                    }
                    value={config.multiplication.secondDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2;
                      onChange((prev) => ({
                        ...prev,
                        multiplication: {
                          ...prev.multiplication,
                          secondDigits: d,
                        },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-stage/70 disabled:text-ink-muted disabled:opacity-50"
                  >
                    {DIGITS_1_TO_2.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  {effectiveMultipliers.length > 0 && (
                    <span
                      data-testid="drill-mul-chosen-indicator"
                      title="Second factor is drawn from Chosen Multipliers"
                      className="rounded border border-accent/35 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent"
                    >
                      Chosen
                    </span>
                  )}
                </div>
              </div>
            )}

            {hasDiv && (
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-medium text-ink">Div (÷)</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Division dividend digits"
                    data-testid="drill-div-d1"
                    value={config.division.dividendDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2 | 3 | 4;
                      onChange((prev) => ({
                        ...prev,
                        division: { ...prev.division, dividendDigits: d },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none"
                  >
                    {DIGITS_1_TO_4.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  <span className="text-ink-muted">÷</span>
                  <select
                    aria-label="Division divisor digits"
                    data-testid="drill-div-d2"
                    disabled={effectiveDivisors.length > 0}
                    title={
                      effectiveDivisors.length > 0
                        ? 'Overridden by active Chosen Divisors below'
                        : undefined
                    }
                    value={config.division.divisorDigits}
                    onChange={(e) => {
                      const d = Number(e.target.value) as 1 | 2;
                      onChange((prev) => ({
                        ...prev,
                        division: { ...prev.division, divisorDigits: d },
                      }));
                    }}
                    className="tabular-nums rounded-md border border-border bg-surface-elevated px-1.5 py-1 text-[12px] font-semibold text-ink focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:bg-stage/70 disabled:text-ink-muted disabled:opacity-50"
                  >
                    {DIGITS_1_TO_2.map((d) => (
                      <option key={d} value={d}>
                        {d}d
                      </option>
                    ))}
                  </select>
                  {effectiveDivisors.length > 0 && (
                    <span
                      data-testid="drill-div-chosen-indicator"
                      title="Divisor is drawn from Chosen Divisors"
                      className="rounded border border-accent/35 bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-accent"
                    >
                      Chosen
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. Chosen Multipliers (Multiplication & Times Tables Sprint) */}
      {hasMul && (
        <section
          aria-label="Chosen multipliers"
          className="mt-3.5 border-t border-border pt-3"
        >
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              {config.timesTablesMode
                ? 'Times Tables (1–12 ×)'
                : 'Chosen Multipliers'}
            </p>
            {(config.chosenMultipliers.length > 0 ||
              config.customMultipliersRaw.trim().length > 0) && (
              <button
                type="button"
                data-testid="drill-clear-multipliers"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    chosenMultipliers: [],
                    customMultipliersRaw: '',
                  }))
                }
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted hover:text-ink"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Quick Table Pills */}
          <div className="mb-1.5 flex flex-wrap gap-1">
            <button
              type="button"
              data-testid="drill-tables-all"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  chosenMultipliers: [...STANDARD_TABLE_NUMBERS],
                }))
              }
              className="studio-transition rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-muted hover:border-accent hover:text-accent"
            >
              All 2–12
            </button>
            <button
              type="button"
              data-testid="drill-tables-2510"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  chosenMultipliers: [2, 5, 10],
                }))
              }
              className="studio-transition rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-muted hover:border-accent hover:text-accent"
            >
              2, 5, 10
            </button>
            <button
              type="button"
              data-testid="drill-tables-tricky"
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  chosenMultipliers: [6, 7, 8, 9],
                }))
              }
              className="studio-transition rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10.5px] font-semibold text-ink-muted hover:border-accent hover:text-accent"
            >
              Tricky 6–9
            </button>
          </div>

          <div className="grid grid-cols-6 gap-1">
            {STANDARD_TABLE_NUMBERS.map((n) => {
              const active = config.chosenMultipliers.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={active}
                  data-testid={`drill-mul-chip-${n}`}
                  onClick={() => toggleChipNumber('chosenMultipliers', n)}
                  className={`studio-transition tabular-nums rounded-md border py-1 text-[11.5px] font-semibold ${
                    active
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface-elevated text-ink hover:border-border-strong'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>

          <div className="mt-1.5">
            <input
              type="text"
              aria-label="Custom multipliers"
              data-testid="drill-custom-multipliers"
              value={config.customMultipliersRaw}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  customMultipliersRaw: e.target.value,
                }))
              }
              placeholder="Custom numbers (e.g. 10, 25, 100)"
              spellCheck={false}
              className="w-full rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-[11.5px] text-ink placeholder:text-ink-muted/75 focus:border-accent focus:outline-none"
            />
          </div>
        </section>
      )}

      {/* 6. Chosen Divisors */}
      {hasDiv && (
        <section
          aria-label="Chosen divisors"
          className="mt-3.5 border-t border-border pt-3"
        >
          <div className="mb-1.5 flex items-center justify-between gap-1">
            <p className="text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Chosen Divisors
            </p>
            {(config.chosenDivisors.length > 0 ||
              config.customDivisorsRaw.trim().length > 0) && (
              <button
                type="button"
                data-testid="drill-clear-divisors"
                onClick={() =>
                  onChange((prev) => ({
                    ...prev,
                    chosenDivisors: [],
                    customDivisorsRaw: '',
                  }))
                }
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-ink-muted hover:text-ink"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-6 gap-1">
            {STANDARD_TABLE_NUMBERS.map((n) => {
              const active = config.chosenDivisors.includes(n);
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={active}
                  data-testid={`drill-div-chip-${n}`}
                  onClick={() => toggleChipNumber('chosenDivisors', n)}
                  className={`studio-transition tabular-nums rounded-md border py-1 text-[11.5px] font-semibold ${
                    active
                      ? 'border-accent bg-accent text-white'
                      : 'border-border bg-surface-elevated text-ink hover:border-border-strong'
                  }`}
                >
                  {n}
                </button>
              );
            })}
          </div>

          <div className="mt-1.5">
            <input
              type="text"
              aria-label="Custom divisors"
              data-testid="drill-custom-divisors"
              value={config.customDivisorsRaw}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  customDivisorsRaw: e.target.value,
                }))
              }
              placeholder="Custom divisors (e.g. 15, 20, 25)"
              spellCheck={false}
              className="w-full rounded-md border border-border bg-surface-elevated px-2.5 py-1 text-[11.5px] text-ink placeholder:text-ink-muted/75 focus:border-accent focus:outline-none"
            />
          </div>
        </section>
      )}

      {/* 7. Pedagogical Controls */}
      <section
        aria-label="Pedagogical options"
        className="mt-3.5 space-y-3 border-t border-border pt-3"
      >
        {hasAdd && (
          <div>
            <p className="mb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Addition Carrying
            </p>
            <div
              role="radiogroup"
              aria-label="Addition carrying mode"
              className="grid grid-cols-3 rounded-lg border border-border bg-stage/60 p-0.5"
            >
              {ADD_CARRY_OPTIONS.map((opt) => {
                const active = config.additionCarry === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`drill-carry-${opt.id}`}
                    onClick={() =>
                      onChange((prev) => ({ ...prev, additionCarry: opt.id }))
                    }
                    className={`studio-transition rounded-md py-1 text-[11px] font-semibold ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {hasSub && (
          <div>
            <p className="mb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Subtraction Borrowing
            </p>
            <div
              role="radiogroup"
              aria-label="Subtraction borrowing mode"
              className="grid grid-cols-2 gap-1"
            >
              {SUB_BORROW_OPTIONS.map((opt) => {
                const active = config.subtractionBorrow === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`drill-borrow-${opt.id}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        subtractionBorrow: opt.id,
                      }))
                    }
                    className={`studio-transition rounded-md border py-1 text-[11px] font-semibold ${
                      active
                        ? 'border-ink bg-ink text-white'
                        : 'border-border bg-surface-elevated text-ink-muted hover:border-border-strong hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 px-0.5 py-0.5 text-[11.5px] font-medium text-ink select-none">
              <input
                type="checkbox"
                data-testid="drill-allow-negatives"
                checked={config.allowNegatives}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    allowNegatives: e.target.checked,
                    subtraction: {
                      ...prev.subtraction,
                      secondDigits:
                        !e.target.checked &&
                        prev.subtraction.secondDigits >
                          prev.subtraction.firstDigits
                          ? prev.subtraction.firstDigits
                          : prev.subtraction.secondDigits,
                    },
                  }))
                }
                className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
              />
              <span>Allow Negatives (G5/G6)</span>
            </label>
          </div>
        )}

        {hasDiv && (
          <div>
            <p className="mb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Division Remainders
            </p>
            <div
              role="radiogroup"
              aria-label="Division remainders"
              className="grid grid-cols-3 rounded-lg border border-border bg-stage/60 p-0.5"
            >
              {DIV_REMAINDER_OPTIONS.map((opt) => {
                const active = config.divisionRemainder === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`drill-rem-${opt.id}`}
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        divisionRemainder: opt.id,
                      }))
                    }
                    className={`studio-transition rounded-md py-1 text-[11px] font-semibold ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {config.divisionRemainder !== 'exact' && config.decimalPlaces === 0 && (
              <div className="mt-1.5">
                <p className="mb-1 text-[10.5px] font-medium text-ink-muted">
                  Answer Key Format
                </p>
                <div
                  role="radiogroup"
                  aria-label="Division answer format"
                  className="grid grid-cols-2 rounded-lg border border-border bg-stage/60 p-0.5"
                >
                  {DIV_FORMAT_OPTIONS.map((opt) => {
                    const active = config.divisionAnswerFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        data-testid={`drill-div-fmt-${opt.id}`}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            divisionAnswerFormat: opt.id,
                          }))
                        }
                        className={`studio-transition rounded-md py-1 text-[11px] font-semibold ${
                          active
                            ? 'bg-ink text-white'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Problem Type */}
        <div>
          <p className="mb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
            Problem Type
          </p>
          <div
            role="radiogroup"
            aria-label="Drill problem type"
            className="grid grid-cols-2 rounded-lg border border-border bg-stage/60 p-0.5"
          >
            {PROBLEM_TYPE_OPTIONS.map((opt) => {
              const active = config.problemType === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  data-testid={`drill-prob-${opt.id}`}
                  onClick={() =>
                    onChange((prev) => ({ ...prev, problemType: opt.id }))
                  }
                  className={`studio-transition rounded-md py-1 text-[11px] font-semibold ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Decimals Toggle */}
        {!config.timesTablesMode && (
          <div>
            <p className="mb-1 text-[11px] font-semibold tracking-[0.04em] text-ink-muted uppercase">
              Decimals
            </p>
            <div
              role="radiogroup"
              aria-label="Decimal places"
              className="grid grid-cols-3 rounded-lg border border-border bg-stage/60 p-0.5"
            >
              {DECIMAL_OPTIONS.map((opt) => {
                const active = config.decimalPlaces === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`drill-dec-${opt.id}`}
                    onClick={() =>
                      onChange((prev) => ({ ...prev, decimalPlaces: opt.id }))
                    }
                    className={`studio-transition rounded-md py-1 text-[11px] font-semibold ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Timed Sprint Strip */}
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-border bg-surface-elevated px-2.5 py-1.5 text-[12px] font-medium text-ink select-none">
          <input
            type="checkbox"
            data-testid="drill-sprint-strip-checkbox"
            checked={config.showTimedSprintStrip}
            onChange={(e) =>
              onChange((prev) => ({
                ...prev,
                showTimedSprintStrip: e.target.checked,
              }))
            }
            className="h-3.5 w-3.5 rounded border-border-strong accent-accent"
          />
          <span>Timed Sprint Strip (Score &amp; Time)</span>
        </label>
      </section>
    </div>
  );
}
