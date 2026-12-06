import {
  Check,
  CheckCircle2,
  Eraser,
  Eye,
  EyeOff,
  Lightbulb,
  Lock,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { SlideThemeSpec } from '../../engine/lessonDeck';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import type {
  DailyBrainteaserBoard,
  ProjectorQuizRound,
  ProjectorQuizSession,
  TeamScoreEntry,
} from '../../engine/projectorQuiz';
import type { KenKenGridPuzzle } from '../../engine/puzzles/kenkenGenerator';
import type {
  BalanceScalePuzzle,
  NumberPyramidPuzzle,
} from '../../engine/puzzles/pyramidBalanceGenerator';
import type {
  IconCryptarithm,
  IconEquationTerm,
} from '../../engine/puzzles/riddleGenerator';
import type { Grade, SheetFontFamily } from '../../engine/types';
import { QuestionVisualRenderer } from '../visuals/QuestionVisualRenderer';
import { ArabicIndicText, MathText } from './MathText';
import {
  ProjectorBalanceScaleSVG,
  ProjectorSymbolIcon,
} from './ProjectorQuizSvgs';

export const QUIZ_VIRTUAL_W = 1280;
export const QUIZ_VIRTUAL_H = 720;

export type ProjectorStageContent =
  | { view: 'quiz-round'; round: ProjectorQuizRound; session: ProjectorQuizSession }
  | { view: 'quiz-podium'; session: ProjectorQuizSession; teams: TeamScoreEntry[]; teamsEnabled: boolean }
  | {
      view: 'brainteaser';
      board: DailyBrainteaserBoard;
      boardIndex: number;
      totalBoards: number;
      unitTitle: string;
      grade: Grade;
    };

export interface ProjectorQuizCanvasProps {
  content: ProjectorStageContent;
  theme: SlideThemeSpec;
  fontFamily: SheetFontFamily;
  revealed: boolean;
  /** For progressive riddles: 1, 2, or 3 clues currently unlocked */
  riddleCluesShown: 1 | 2 | 3;
  onRevealNext: () => void;
  onToggleReveal: () => void;
  onPlayAgainNewSeed?: () => void;
  onReviewRounds?: () => void;
  kenkenSize?: 3 | 4;
  onKenKenSizeChange?: (size: 3 | 4) => void;
  editable?: boolean;
  showOutcomeAndPoints?: boolean;
  onEditRoundTitle?: (roundId: string, nextTitle: string) => void;
  onEditRoundPrompt?: (roundId: string, nextPrompt: string) => void;
}

function QuizAutoGrowTextarea({
  value,
  onChange,
  ariaLabel,
  className,
  color,
  minRows = 2,
  charsPerLine = 42,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  className: string;
  color: string;
  minRows?: number;
  charsPerLine?: number;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value, className]);

  const rows = Math.max(minRows, Math.ceil(value.length / charsPerLine));
  return (
    <textarea
      ref={ref}
      value={value}
      rows={rows}
      spellCheck={false}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={`slide-inline-editable w-full resize-none overflow-hidden px-1.5 py-0.5 ${className}`}
      style={{ color }}
    />
  );
}

function CryptarithmTermsInline({
  terms,
  ink,
  compact = false,
}: {
  terms: readonly IconEquationTerm[];
  ink: string;
  compact?: boolean;
}) {
  const iconSize = compact ? 36 : 42;
  const pairSize = compact ? 30 : 34;
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {terms.map((term, idx) =>
        term.kind === 'icon' && term.icon ? (
          term.count === 2 ? (
            <span
              key={idx}
              className="inline-flex items-center rounded-xl border border-[#D8D2C5] bg-[#FCFBF8] px-1.5 py-1 shadow-2xs"
              title="Doubled pair (counts as 2)"
            >
              <ProjectorSymbolIcon icon={term.icon} size={pairSize} />
              <span className="-ml-2 inline-flex">
                <ProjectorSymbolIcon icon={term.icon} size={pairSize} />
              </span>
            </span>
          ) : (
            <span
              key={idx}
              className="inline-flex items-center justify-center rounded-xl border border-[#D8D2C5]/70 bg-[#FCFBF8] p-1 shadow-2xs"
            >
              <ProjectorSymbolIcon icon={term.icon} size={iconSize} />
            </span>
          )
        ) : (
          <span
            key={idx}
            className="tabular-nums px-1 text-[28px] font-bold"
            style={{ color: ink }}
          >
            {term.text}
          </span>
        ),
      )}
    </div>
  );
}

function CryptarithmStageBody({
  cryptarithm,
  revealed,
  theme,
  editable = false,
  onEditInstructions,
}: {
  cryptarithm: IconCryptarithm;
  revealed: boolean;
  theme: SlideThemeSpec;
  editable?: boolean;
  onEditInstructions?: (next: string) => void;
}) {
  const compact = cryptarithm.equations.length >= 4;
  return (
    <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-9">
      {/* Left: Clean Hairline Equations Stack */}
      <div className="col-span-7 flex min-h-0 flex-col justify-between gap-3">
        {editable && onEditInstructions ? (
          <QuizAutoGrowTextarea
            value={cryptarithm.instructions}
            onChange={onEditInstructions}
            ariaLabel="Edit cryptarithm prompt"
            className="text-[17px] leading-snug -ml-1.5"
            color={theme.inkMuted}
            minRows={1}
            charsPerLine={64}
          />
        ) : (
          <p className="text-[17px] leading-snug" style={{ color: theme.inkMuted }}>
            {cryptarithm.instructions}
          </p>
        )}

        <div className="flex flex-1 flex-col justify-center divide-y" style={{ borderColor: theme.border }}>
          {cryptarithm.equations.map((eq, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-4 py-3"
              style={{ borderColor: theme.border }}
            >
              <CryptarithmTermsInline
                terms={eq.terms}
                ink={theme.ink}
                compact={compact}
              />
              <span
                className="tabular-nums shrink-0 text-[30px] font-extrabold"
                style={{ color: theme.ink }}
              >
                = {eq.equals}
              </span>
            </div>
          ))}

          {/* Target Equation */}
          <div
            className="mt-2 flex items-center justify-between gap-4 border-l-[5px] px-5 py-3.5"
            style={{
              backgroundColor: revealed ? theme.answerBg : theme.accentSoft,
              borderColor: revealed ? theme.answerBorder : theme.accent,
            }}
          >
            <CryptarithmTermsInline
              terms={cryptarithm.targetTerms}
              ink={revealed ? theme.answerInk : theme.ink}
              compact={compact}
            />
            <span
              data-testid="cryptarithm-target-result"
              className="tabular-nums shrink-0 text-[34px] font-extrabold"
              style={{ color: revealed ? theme.answerInk : theme.accent }}
            >
              = {revealed ? cryptarithm.answer : '?'}
            </span>
          </div>
        </div>
      </div>

      {/* Right: Clean Tinted Solution Column */}
      <div
        className="col-span-5 flex min-h-0 flex-col justify-between rounded-2xl px-7 py-6"
        style={{
          backgroundColor: theme.surface,
        }}
      >
        {revealed ? (
          <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
            <div>
              <h3
                className="text-[17px] font-bold tracking-tight"
                style={{ color: theme.accent }}
              >
                Solved Symbol Values
              </h3>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {cryptarithm.icons.map((ic, idx) => (
                  <div
                    key={ic}
                    className="flex items-center gap-3 border-b pb-2"
                    style={{ borderColor: theme.border }}
                  >
                    <span className="rounded-lg bg-[#FCFBF8] p-1 shadow-2xs">
                      <ProjectorSymbolIcon icon={ic} size={28} />
                    </span>
                    <span
                      className="tabular-nums text-[22px] font-bold"
                      style={{ color: theme.ink }}
                    >
                      = {cryptarithm.iconValues[idx]}
                    </span>
                  </div>
                ))}
              </div>

              <ol className="mt-4 divide-y" style={{ borderColor: theme.border }}>
                {cryptarithm.steps.map((step, idx) => (
                  <li
                    key={idx}
                    className="tabular-nums flex items-baseline gap-2.5 py-2 text-[15.5px] leading-snug"
                    style={{
                      borderColor: theme.border,
                      color: theme.ink,
                    }}
                  >
                    <span className="w-5 shrink-0 font-bold" style={{ color: theme.accent }}>
                      {idx + 1}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div
              data-testid="quiz-answer-banner"
              className="border-l-[5px] px-4 py-3"
              style={{
                backgroundColor: theme.answerBg,
                borderColor: theme.answerBorder,
              }}
            >
              <p
                className="tabular-nums text-[22px] font-extrabold"
                style={{ color: theme.answerInk }}
              >
                Final Answer: {cryptarithm.answer}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center gap-4">
            <h3 className="text-[20px] font-bold tracking-tight" style={{ color: theme.accent }}>
              Team Strategy
            </h3>
            <ul className="space-y-3 text-[18px] leading-snug" style={{ color: theme.inkMuted }}>
              <li>1. Solve Line 1 first to find the first Maldivian symbol.</li>
              <li>2. Substitute that value into Line 2 and Line 3 step-by-step.</li>
              <li>3. Watch for doubled pairs and BODMAS (× / ÷ before + / −).</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function InteractiveKenKenBoard({
  puzzle,
  theme,
  kenkenSize,
  onKenKenSizeChange,
}: {
  puzzle: KenKenGridPuzzle;
  theme: SlideThemeSpec;
  kenkenSize: 3 | 4;
  onKenKenSizeChange?: (size: 3 | 4) => void;
}) {
  const n = puzzle.size;
  const [grid, setGrid] = useState<number[][]>(() =>
    Array.from({ length: n }, () => Array<number>(n).fill(0)),
  );
  const [selected, setSelected] = useState<{ row: number; col: number }>({
    row: 0,
    col: 0,
  });
  const [checkedStatus, setCheckedStatus] = useState<
    Record<string, 'correct' | 'wrong'>
  >({});
  const [statusMessage, setStatusMessage] = useState<string>(
    `Click any square and type 1–${n} (or tap the keypad) to enter student guesses.`,
  );
  const [showingSolution, setShowingSolution] = useState<boolean>(false);

  // Reset board whenever puzzle changes
  useEffect(() => {
    setGrid(Array.from({ length: puzzle.size }, () => Array<number>(puzzle.size).fill(0)));
    setSelected({ row: 0, col: 0 });
    setCheckedStatus({});
    setShowingSolution(false);
    setStatusMessage(
      `Click any square and type 1–${puzzle.size} (or tap the keypad) to enter student guesses.`,
    );
  }, [puzzle]);

  const setCellDigit = (r: number, c: number, digit: number) => {
    setShowingSolution(false);
    setCheckedStatus({});
    setGrid((prev) => {
      const next = prev.map((row) => [...row]);
      next[r][c] = digit;
      return next;
    });
  };

  // Keyboard entry for selected cell
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key >= '1' && e.key <= String(n)) {
        e.preventDefault();
        setCellDigit(selected.row, selected.col, Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        e.preventDefault();
        setCellDigit(selected.row, selected.col, 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [n, selected]);

  const handleCheckGrid = () => {
    const nextStatus: Record<string, 'correct' | 'wrong'> = {};
    let filled = 0;
    let wrong = 0;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const val = grid[r][c];
        if (val === 0) continue;
        filled += 1;
        if (val === puzzle.solution[r][c]) {
          nextStatus[`${r},${c}`] = 'correct';
        } else {
          nextStatus[`${r},${c}`] = 'wrong';
          wrong += 1;
        }
      }
    }
    setCheckedStatus(nextStatus);
    if (filled === 0) {
      setStatusMessage('Grid is empty — enter at least one student guess first!');
    } else if (wrong === 0 && filled === n * n) {
      setStatusMessage(`Perfect! All ${n * n} cells solved accurately!`);
    } else if (wrong === 0) {
      setStatusMessage(
        `Great progress! All ${filled} filled ${filled === 1 ? 'cell is' : 'cells are'} correct (${n * n - filled} left).`,
      );
    } else {
      setStatusMessage(
        `${wrong} ${wrong === 1 ? 'cell needs' : 'cells need'} another look — check duplicate rows/columns or cage targets.`,
      );
    }
  };

  const handleHint = () => {
    setShowingSolution(false);
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] !== puzzle.solution[r][c]) {
          const val = puzzle.solution[r][c];
          setGrid((prev) => {
            const next = prev.map((row) => [...row]);
            next[r][c] = val;
            return next;
          });
          setSelected({ row: r, col: c });
          setCheckedStatus((prev) => ({ ...prev, [`${r},${c}`]: 'correct' }));
          setStatusMessage(`Hint revealed at Row ${r + 1}, Column ${c + 1} → ${val}.`);
          return;
        }
      }
    }
    setStatusMessage('Every cell is already solved!');
  };

  const handleClear = () => {
    setGrid(Array.from({ length: n }, () => Array<number>(n).fill(0)));
    setCheckedStatus({});
    setShowingSolution(false);
    setStatusMessage('Grid cleared — ready for a fresh class attempt.');
  };

  const handleToggleSolution = () => {
    if (showingSolution) {
      setShowingSolution(false);
    } else {
      setShowingSolution(true);
      setStatusMessage('Full verified Latin-square solution revealed.');
    }
  };

  const anchorMap = new Map<string, string>();
  for (const cage of puzzle.cages) {
    anchorMap.set(`${cage.anchorCell.row},${cage.anchorCell.col}`, cage.clueLabel);
  }

  return (
    <div className="mt-4 grid min-h-0 flex-1 grid-cols-12 gap-7">
      {/* Left: Giant Interactive KenKen Cage Grid */}
      <div className="col-span-6 flex items-center justify-center">
        <div
          data-testid="projector-kenken-grid"
          className="grid overflow-hidden rounded-xl border-[3.5px] bg-white shadow-sm"
          style={{
            borderColor: '#0F2437',
            gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`,
            width: n === 3 ? '408px' : '432px',
            height: n === 3 ? '408px' : '432px',
          }}
        >
          {Array.from({ length: n }).map((_, r) =>
            Array.from({ length: n }).map((__, c) => {
              const cid = puzzle.cageIdGrid[r][c];
              const thickRight = c < n - 1 && puzzle.cageIdGrid[r][c + 1] !== cid;
              const thickBottom = r < n - 1 && puzzle.cageIdGrid[r + 1][c] !== cid;
              const clue = anchorMap.get(`${r},${c}`);
              const isSelected = selected.row === r && selected.col === c;
              const cellStatus = checkedStatus[`${r},${c}`];
              const displayVal = showingSolution
                ? puzzle.solution[r][c]
                : grid[r][c];

              const cellBg =
                showingSolution
                  ? '#E8F5EF'
                  : cellStatus === 'correct'
                    ? '#E8F5EF'
                    : cellStatus === 'wrong'
                      ? '#FEE2E2'
                      : isSelected
                        ? '#EBF4FA'
                        : '#FFFFFF';

              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  data-testid={`kenken-cell-${r}-${c}`}
                  aria-label={`KenKen row ${r + 1} column ${c + 1}${clue ? `, clue ${clue}` : ''}`}
                  onClick={() => setSelected({ row: r, col: c })}
                  className="relative flex items-center justify-center focus:outline-none"
                  style={{
                    backgroundColor: cellBg,
                    borderRight:
                      c === n - 1
                        ? 'none'
                        : thickRight
                          ? '3px solid #0F2437'
                          : '1px solid #CBD5E1',
                    borderBottom:
                      r === n - 1
                        ? 'none'
                        : thickBottom
                          ? '3px solid #0F2437'
                          : '1px solid #CBD5E1',
                    boxShadow: isSelected
                      ? 'inset 0 0 0 3px #0E6BA8'
                      : undefined,
                  }}
                >
                  {clue && (
                    <span className="tabular-nums absolute top-1.5 left-2 text-[17px] font-extrabold leading-none text-[#0F2437]">
                      {clue}
                    </span>
                  )}
                  <span
                    className="tabular-nums mt-2 text-[44px] font-extrabold leading-none"
                    style={{
                      color:
                        cellStatus === 'wrong'
                          ? '#B91C1C'
                          : showingSolution || cellStatus === 'correct'
                            ? '#0D5236'
                            : '#0E6BA8',
                    }}
                  >
                    {displayVal > 0 ? displayVal : ''}
                  </span>
                </button>
              );
            }),
          )}
        </div>
      </div>

      {/* Right: Teacher Smartboard Keypad & Live Verification Controls */}
      <div
        className="col-span-6 flex min-h-0 flex-col justify-between rounded-2xl border p-6"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
        }}
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-[20px] font-bold" style={{ color: theme.ink }}>
              Live Class Entry (Digits 1–{n})
            </h3>
            {onKenKenSizeChange && (
              <div
                role="radiogroup"
                aria-label="KenKen size"
                className="inline-flex rounded-lg border p-0.5"
                style={{ borderColor: theme.borderStrong, backgroundColor: theme.bg }}
              >
                {([3, 4] as const).map((sz) => {
                  const active = kenkenSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onKenKenSizeChange(sz)}
                      className="studio-transition rounded-md px-3 py-1 text-[14px] font-semibold"
                      style={
                        active
                          ? { backgroundColor: theme.accent, color: theme.accentInk }
                          : { color: theme.inkMuted }
                      }
                    >
                      {sz}×{sz}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-[16px] leading-snug" style={{ color: theme.inkMuted }}>
            Use each digit 1 to {n} once per row and once per column so each thick cage reaches its target.
          </p>

          {/* Digit Keypad */}
          <div className="grid grid-cols-5 gap-2.5 pt-1">
            {Array.from({ length: n }, (_, idx) => idx + 1).map((digit) => (
              <button
                key={digit}
                type="button"
                data-testid={`kenken-digit-${digit}`}
                onClick={() => setCellDigit(selected.row, selected.col, digit)}
                className="studio-transition tabular-nums flex h-14 items-center justify-center rounded-xl border text-[26px] font-extrabold hover:opacity-90"
                style={{
                  backgroundColor: theme.bg,
                  borderColor: theme.borderStrong,
                  color: theme.ink,
                }}
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCellDigit(selected.row, selected.col, 0)}
              aria-label="Erase selected cell"
              className="studio-transition flex h-14 items-center justify-center rounded-xl border text-[15px] font-semibold hover:opacity-90"
              style={{
                backgroundColor: theme.bg,
                borderColor: theme.borderStrong,
                color: theme.inkMuted,
              }}
            >
              <Eraser className="h-5 w-5" />
            </button>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              data-testid="kenken-check-grid"
              onClick={handleCheckGrid}
              className="studio-transition inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-[16px] font-bold"
              style={{
                backgroundColor: theme.accent,
                color: theme.accentInk,
              }}
            >
              <Check className="h-4 w-4" />
              <span>Check Grid</span>
            </button>

            <button
              type="button"
              onClick={handleHint}
              className="studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[15px] font-semibold"
              style={{
                backgroundColor: theme.bg,
                borderColor: theme.borderStrong,
                color: theme.ink,
              }}
            >
              <Lightbulb className="h-4 w-4" />
              <span>Hint</span>
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[15px] font-semibold"
              style={{
                backgroundColor: theme.bg,
                borderColor: theme.borderStrong,
                color: theme.ink,
              }}
            >
              <RotateCcw className="h-4 w-4" />
              <span>Clear</span>
            </button>

            <button
              type="button"
              onClick={handleToggleSolution}
              className="studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-[15px] font-semibold"
              style={{
                backgroundColor: showingSolution ? theme.answerBg : theme.bg,
                borderColor: showingSolution ? theme.answerBorder : theme.borderStrong,
                color: showingSolution ? theme.answerInk : theme.ink,
              }}
            >
              {showingSolution ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              <span>{showingSolution ? 'Hide Solution' : 'Reveal Solution'}</span>
            </button>
          </div>
        </div>

        <div
          data-testid="kenken-status-message"
          className="rounded-xl border px-4 py-3 text-[16px] font-semibold"
          style={{
            backgroundColor: theme.bg,
            borderColor: theme.borderStrong,
            color: theme.ink,
          }}
        >
          {statusMessage}
        </div>
      </div>
    </div>
  );
}

function InteractivePyramidBalanceBoard({
  pyramid,
  balance,
  theme,
}: {
  pyramid: NumberPyramidPuzzle;
  balance: BalanceScalePuzzle;
  theme: SlideThemeSpec;
}) {
  const [subMode, setSubMode] = useState<'pyramid' | 'balance'>('pyramid');
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Record<string, 'correct' | 'wrong'>>({});
  const [pyramidRevealed, setPyramidRevealed] = useState(false);
  const [balanceRevealed, setBalanceRevealed] = useState(false);
  const [feedback, setFeedback] = useState(
    'Each brick equals the sum of the two bricks directly beneath it. Type student guesses into any blank brick!',
  );

  useEffect(() => {
    setEntries({});
    setChecked({});
    setPyramidRevealed(false);
    setBalanceRevealed(false);
    setFeedback(
      'Each brick equals the sum of the two bricks directly beneath it. Type student guesses into any blank brick!',
    );
  }, [pyramid, balance]);

  const normalizeBrickInput = (val: string) =>
    val.trim().replace(/\u2212/g, '-').replace(/\s+/g, '');

  const handleCheckPyramid = () => {
    const nextChecked: Record<string, 'correct' | 'wrong'> = {};
    let blanks = 0;
    let filled = 0;
    let wrong = 0;
    pyramid.displayValues.forEach((row, r) => {
      row.forEach((expected, c) => {
        if (pyramid.givenMask[r][c]) return;
        blanks += 1;
        const key = `${r}-${c}`;
        const guess = normalizeBrickInput(entries[key] ?? '');
        if (!guess) return;
        filled += 1;
        const target = normalizeBrickInput(expected);
        if (guess === target || Number(guess) === Number(target)) {
          nextChecked[key] = 'correct';
        } else {
          nextChecked[key] = 'wrong';
          wrong += 1;
        }
      });
    });
    setChecked(nextChecked);
    if (filled === 0) {
      setFeedback('Enter at least one brick value first, then click Check Pyramid.');
    } else if (wrong === 0 && filled === blanks) {
      setFeedback('Every brick in the pyramid is solved accurately!');
    } else if (wrong === 0) {
      setFeedback(`${filled} of ${blanks} blank bricks checked — all correct so far!`);
    } else {
      setFeedback(`${wrong} brick${wrong === 1 ? '' : 's'} need another check.`);
    }
  };

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="Choose pyramid or balance scale"
          className="inline-flex rounded-xl border p-1"
          style={{ borderColor: theme.borderStrong, backgroundColor: theme.surface }}
        >
          {(
            [
              { id: 'pyramid', label: 'Interactive Number Pyramid' },
              { id: 'balance', label: 'Two-Pan Balance Scale' },
            ] as const
          ).map((tab) => {
            const active = subMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubMode(tab.id)}
                className="studio-transition rounded-lg px-4 py-1.5 text-[15px] font-semibold"
                style={
                  active
                    ? { backgroundColor: theme.accent, color: theme.accentInk }
                    : { color: theme.inkMuted }
                }
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {subMode === 'pyramid' ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCheckPyramid}
              className="studio-transition inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[15px] font-bold"
              style={{ backgroundColor: theme.accent, color: theme.accentInk }}
            >
              <Check className="h-4 w-4" />
              <span>Check Pyramid</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEntries({});
                setChecked({});
                setPyramidRevealed(false);
              }}
              className="studio-transition rounded-xl border px-3.5 py-2 text-[15px] font-semibold"
              style={{ borderColor: theme.borderStrong, color: theme.ink }}
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setPyramidRevealed((v) => !v)}
              className="studio-transition rounded-xl border px-3.5 py-2 text-[15px] font-semibold"
              style={{
                backgroundColor: pyramidRevealed ? theme.answerBg : theme.surface,
                borderColor: pyramidRevealed ? theme.answerBorder : theme.borderStrong,
                color: pyramidRevealed ? theme.answerInk : theme.ink,
              }}
            >
              {pyramidRevealed ? 'Hide Solution' : 'Reveal All'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setBalanceRevealed((v) => !v)}
            className="studio-transition inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[15px] font-bold"
            style={{
              backgroundColor: balanceRevealed ? theme.answerBg : theme.accent,
              color: balanceRevealed ? theme.answerInk : theme.accentInk,
            }}
          >
            {balanceRevealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            <span>{balanceRevealed ? 'Hide Solution' : 'Reveal Weight'}</span>
          </button>
        )}
      </div>

      {subMode === 'pyramid' ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-between gap-4 py-2">
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            {pyramid.displayValues.map((rowVals, r) => (
              <div key={r} className="flex items-center justify-center gap-2">
                {rowVals.map((expected, c) => {
                  const key = `${r}-${c}`;
                  const isGiven = pyramid.givenMask[r][c];
                  const status = checked[key];

                  if (isGiven) {
                    return (
                      <div
                        key={key}
                        className="tabular-nums flex h-[76px] w-[142px] items-center justify-center rounded-xl border-2 text-[28px] font-extrabold shadow-xs"
                        style={{
                          backgroundColor: theme.surfaceAlt,
                          borderColor: theme.accent,
                          color: theme.ink,
                        }}
                      >
                        <MathText text={expected} />
                      </div>
                    );
                  }

                  return (
                    <div
                      key={key}
                      className="flex h-[76px] w-[142px] items-center justify-center rounded-xl border-2 shadow-xs"
                      style={{
                        backgroundColor: pyramidRevealed
                          ? theme.answerBg
                          : status === 'correct'
                            ? theme.answerBg
                            : status === 'wrong'
                              ? '#FEE2E2'
                              : theme.bg,
                        borderColor: pyramidRevealed
                          ? theme.answerBorder
                          : status === 'correct'
                            ? theme.answerBorder
                            : status === 'wrong'
                              ? '#DC2626'
                              : theme.borderStrong,
                      }}
                    >
                      {pyramidRevealed ? (
                        <span
                          className="tabular-nums text-[28px] font-extrabold"
                          style={{ color: theme.answerInk }}
                        >
                          <MathText text={expected} />
                        </span>
                      ) : (
                        <input
                          type="text"
                          value={entries[key] ?? ''}
                          onChange={(e) => {
                            const v = e.target.value;
                            setChecked((prev) => {
                              const next = { ...prev };
                              delete next[key];
                              return next;
                            });
                            setEntries((prev) => ({ ...prev, [key]: v }));
                          }}
                          aria-label={`Pyramid row ${r + 1} brick ${c + 1}`}
                          placeholder="?"
                          className="tabular-nums h-full w-full bg-transparent text-center text-[26px] font-bold focus:outline-none"
                          style={{
                            color: status === 'wrong' ? '#B91C1C' : theme.ink,
                          }}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div
            className="w-full rounded-xl border px-5 py-3 text-center text-[17px] font-semibold"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.ink,
            }}
          >
            {feedback}
          </div>
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-12 gap-6">
          <div
            className="slide-visual-host col-span-7 flex min-h-0 items-center justify-center rounded-2xl border p-5"
            style={{
              backgroundColor: theme.diagramBg,
              borderColor: theme.diagramBorder,
            }}
          >
            <ProjectorBalanceScaleSVG balance={balance} />
          </div>

          <div
            className="col-span-5 flex min-h-0 flex-col justify-between rounded-2xl border p-6"
            style={{
              backgroundColor: theme.surface,
              borderColor: balanceRevealed ? theme.answerBorder : theme.border,
            }}
          >
            <div>
              <h3 className="text-[20px] font-bold" style={{ color: theme.accent }}>
                Find the Mystery Mass
              </h3>
              <p className="mt-2 text-[20px] font-semibold leading-snug" style={{ color: theme.ink }}>
                Both pans balance equally! What is the exact weight of 1 {balance.itemNameSingular}?
              </p>
              <p
                className="tabular-nums mt-3 rounded-xl border px-4 py-2.5 text-[17px] font-semibold"
                style={{
                  backgroundColor: theme.bg,
                  borderColor: theme.border,
                  color: theme.inkMuted,
                }}
              >
                {balance.equationSummary}
              </p>

              {balanceRevealed && (
                <ol className="mt-4 space-y-2">
                  {balance.workingSteps.map((step, idx) => (
                    <li
                      key={idx}
                      className="tabular-nums rounded-xl border px-3.5 py-2 text-[15.5px] leading-snug"
                      style={{
                        backgroundColor: theme.bg,
                        borderColor: theme.border,
                        color: theme.ink,
                      }}
                    >
                      <span className="mr-1.5 font-bold" style={{ color: theme.accent }}>
                        {idx + 1}.
                      </span>
                      {step}
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {balanceRevealed && (
              <div
                className="mt-3 rounded-xl border-2 px-4 py-3"
                style={{
                  backgroundColor: theme.answerBg,
                  borderColor: theme.answerBorder,
                }}
              >
                <p
                  className="tabular-nums text-[22px] font-extrabold"
                  style={{ color: theme.answerInk }}
                >
                  1 {balance.itemNameSingular} = {balance.solutionText}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ProjectorQuizCanvas({
  content,
  theme,
  fontFamily,
  revealed,
  riddleCluesShown,
  onRevealNext,
  onToggleReveal,
  onPlayAgainNewSeed,
  onReviewRounds,
  kenkenSize = 4,
  onKenKenSizeChange,
  editable = false,
  showOutcomeAndPoints = true,
  onEditRoundTitle,
  onEditRoundPrompt,
}: ProjectorQuizCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(0.72);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextScale = Math.min(
          rect.width / QUIZ_VIRTUAL_W,
          rect.height / QUIZ_VIRTUAL_H,
        );
        setScale(Math.max(0.22, Math.min(1.6, nextScale)));
      }
    };
    recompute();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(recompute);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', recompute);
    return () => window.removeEventListener('resize', recompute);
  }, []);

  const renderHeader = (
    meta: string,
    title: string,
    rightSlot?: React.ReactNode,
    editableRoundId?: string,
  ) => (
    <div
      className="flex shrink-0 items-end justify-between gap-6 border-b pb-3.5"
      style={{ borderColor: theme.border }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: theme.accent }}
          />
          <p className="tabular-nums truncate" style={{ color: theme.accent }}>
            {meta}
          </p>
        </div>
        {editable && editableRoundId && onEditRoundTitle ? (
          <input
            type="text"
            value={title}
            spellCheck={false}
            onChange={(e) => onEditRoundTitle(editableRoundId, e.target.value)}
            aria-label="Edit round title"
            data-testid="projector-round-title-input"
            className="slide-inline-editable mt-1 w-full px-1.5 py-0.5 -ml-1.5 text-[34px] font-bold leading-tight tracking-[-0.025em]"
            style={{ color: theme.ink }}
          />
        ) : (
          <h2
            className="mt-1 truncate text-[34px] font-bold leading-tight tracking-[-0.025em]"
            style={{ color: theme.ink }}
          >
            <ArabicIndicText text={title} />
          </h2>
        )}
      </div>
      {rightSlot && (
        <div className="flex shrink-0 items-center gap-2.5">{rightSlot}</div>
      )}
    </div>
  );

  const renderRevealButton = (label: string, isHide = false) => (
    <button
      type="button"
      data-testid="projector-stage-reveal-btn"
      onClick={isHide ? onToggleReveal : onRevealNext}
      className="studio-transition inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[15px] font-semibold"
      style={{
        backgroundColor: isHide ? theme.answerBg : theme.accent,
        borderColor: isHide ? theme.answerBorder : theme.accent,
        color: isHide ? theme.answerInk : theme.accentInk,
      }}
    >
      {isHide ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      <span>{label}</span>
    </button>
  );

  const renderBody = () => {
    // =========================================================================
    // VIEW 1: END-OF-QUIZ PODIUM & NIE INDICATOR COVERAGE SUMMARY
    // =========================================================================
    if (content.view === 'quiz-podium') {
      const { session, teams, teamsEnabled } = content;
      const sortedTeams = [...teams].sort((a, b) => b.score - a.score);
      const topScore = sortedTeams[0]?.score ?? 0;
      const winners = sortedTeams.filter((t) => t.score === topScore);
      const isTie = winners.length > 1;

      return (
        <div
          data-testid="projector-quiz-podium"
          className="flex h-full w-full flex-col px-14 pt-8 pb-6"
        >
          {renderHeader(
            `Quiz Complete · Grade ${session.grade} · ${session.unitTitle}`,
            teamsEnabled
              ? topScore === 0
                ? 'Quiz Complete — Great Teamwork!'
                : isTie
                  ? `Joint Champions: ${winners.map((w) => w.name).join(' & ')}!`
                  : `Champions: ${winners[0].name}!`
              : 'Whole-Class Quiz Complete!',
            <div className="flex items-center gap-2.5">
              {onReviewRounds && (
                <button
                  type="button"
                  onClick={onReviewRounds}
                  className="studio-transition rounded-xl border px-4 py-2 text-[15px] font-semibold"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.borderStrong,
                    color: theme.ink,
                  }}
                >
                  Review Rounds
                </button>
              )}
              {onPlayAgainNewSeed && (
                <button
                  type="button"
                  data-testid="podium-play-again-btn"
                  onClick={onPlayAgainNewSeed}
                  className="studio-transition inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[15px] font-bold"
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.accentInk,
                  }}
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Play Again (New Seed)</span>
                </button>
              )}
            </div>,
          )}

          <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-7">
            {/* Left: Team Podium Celebration */}
            {teamsEnabled && (
              <div
                className="col-span-5 flex flex-col justify-between rounded-2xl border p-6"
                style={{
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.accent,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl"
                    style={{ backgroundColor: theme.accent, color: theme.accentInk }}
                  >
                    <Trophy className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-[22px] font-bold" style={{ color: theme.ink }}>
                      Final Team Standings
                    </h3>
                    <p className="text-[14px]" style={{ color: theme.inkMuted }}>
                      {session.roundCount} rounds completed
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex-1 space-y-2.5">
                  {sortedTeams.map((team, idx) => {
                    const isWinner = team.score === topScore && topScore > 0;
                    return (
                      <div
                        key={team.id}
                        className="flex items-center justify-between rounded-xl border px-4 py-3"
                        style={{
                          backgroundColor: isWinner ? theme.answerBg : theme.bg,
                          borderColor: isWinner ? theme.answerBorder : theme.border,
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="tabular-nums flex h-8 w-8 items-center justify-center rounded-full text-[15px] font-extrabold text-white"
                            style={{ backgroundColor: team.accentHex }}
                          >
                            {idx + 1}
                          </span>
                          <span
                            className="text-[20px] font-bold"
                            style={{ color: isWinner ? theme.answerInk : theme.ink }}
                          >
                            {team.name}
                          </span>
                        </div>
                        <span
                          className="tabular-nums text-[26px] font-extrabold"
                          style={{ color: isWinner ? theme.answerInk : theme.ink }}
                        >
                          {team.score} pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Right (or Full Width): NIE Outcome & Indicator Coverage Summary */}
            <div
              className={`${
                teamsEnabled ? 'col-span-7' : 'col-span-12'
              } flex min-h-0 flex-col rounded-2xl border p-6`}
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
              }}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-[20px] font-bold" style={{ color: theme.ink }}>
                  NIE Outcomes &amp; Indicators Covered
                </h3>
                <span
                  className="tabular-nums text-[15px] font-semibold"
                  style={{ color: theme.accent }}
                >
                  {session.indicatorCoverage.length} Outcomes · {session.unit.codeRangeLabel}
                </span>
              </div>

              <div className="mt-3.5 grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto pr-1">
                {session.indicatorCoverage.map((cov) => (
                  <div
                    key={cov.outcomeCode}
                    className="flex flex-col justify-between rounded-xl border p-3.5"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                    }}
                  >
                    <div className="flex items-start gap-2">
                      <CheckCircle2
                        className="mt-0.5 h-5 w-5 shrink-0"
                        style={{ color: theme.answerBorder }}
                      />
                      <div className="min-w-0">
                        <p
                          className="tabular-nums text-[15px] font-bold leading-snug"
                          style={{ color: theme.ink }}
                        >
                          {cov.outcomeCode} · {cov.outcomeTitle}
                        </p>
                        <p
                          className="tabular-nums mt-1 text-[13px]"
                          style={{ color: theme.inkMuted }}
                        >
                          Rounds {cov.roundNumbers.map((n) => `R${n}`).join(', ')}
                          {cov.indicatorCodes.length > 0
                            ? ` · ${cov.indicatorCodes.join(', ')}`
                            : ''}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    // =========================================================================
    // VIEW 2: DAILY BRAINTEASER BOARD
    // =========================================================================
    if (content.view === 'brainteaser') {
      const { board, boardIndex, totalBoards, unitTitle, grade } = content;
      const meta = `Daily Brainteaser ${boardIndex + 1} / ${totalBoards} · Grade ${grade} · ${unitTitle} · ${board.outcomeCode}`;

      if (board.kind === 'cryptarithm') {
        return (
          <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
            {renderHeader(
              meta,
              board.cryptarithm.title,
              renderRevealButton(revealed ? 'Hide Solution' : 'Reveal Solution', revealed),
            )}
            <CryptarithmStageBody
              cryptarithm={board.cryptarithm}
              revealed={revealed}
              theme={theme}
            />
          </div>
        );
      }

      if (board.kind === 'progressive-riddle') {
        const currentPts = board.riddle.pointScale[riddleCluesShown - 1];
        const nextPts =
          riddleCluesShown === 1
            ? board.riddle.pointScale[1]
            : board.riddle.pointScale[2];
        const nextLabel = revealed
          ? 'Hide Answer'
          : riddleCluesShown < 3
            ? `Reveal Clue ${riddleCluesShown + 1} (${nextPts} ${nextPts === 1 ? 'pt' : 'pts'})`
            : 'Reveal Answer';
        return (
          <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
            {renderHeader(
              `${meta} · Worth ${revealed ? 'Solved' : `${currentPts} ${currentPts === 1 ? 'pt' : 'pts'}`}`,
              board.riddle.title,
              renderRevealButton(nextLabel, revealed),
            )}
            <ProgressiveRiddleBody
              riddle={board.riddle}
              cluesShown={riddleCluesShown}
              revealed={revealed}
              theme={theme}
            />
          </div>
        );
      }

      if (board.kind === 'odd-one-out') {
        return (
          <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
            {renderHeader(
              meta,
              'Odd One Out — Spot the Impostor',
              renderRevealButton(revealed ? 'Hide Impostor' : 'Reveal Impostor', revealed),
            )}
            <OddOneOutBody spec={board.oddOneOut} revealed={revealed} theme={theme} />
          </div>
        );
      }

      if (board.kind === 'interactive-kenken') {
        return (
          <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
            {renderHeader(meta, board.label)}
            <InteractiveKenKenBoard
              puzzle={board.puzzle}
              theme={theme}
              kenkenSize={kenkenSize}
              onKenKenSizeChange={onKenKenSizeChange}
            />
          </div>
        );
      }

      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderHeader(meta, board.label)}
          <InteractivePyramidBalanceBoard
            pyramid={board.pyramid}
            balance={board.balance}
            theme={theme}
          />
        </div>
      );
    }

    // =========================================================================
    // VIEW 3: FULL-UNIT QUIZ SHOW ROUND
    // =========================================================================
    const { round, session } = content;
    const meta = showOutcomeAndPoints
      ? `Round ${round.roundNumber} of ${session.roundCount} · ${round.badgeLabel} · ${round.outcomeCode} · Grade ${session.grade}`
      : `Round ${round.roundNumber} of ${session.roundCount} · ${round.badgeLabel} · Grade ${session.grade}`;
    const ptsSuffix = showOutcomeAndPoints
      ? ` · ${round.points} ${round.points === 1 ? 'pt' : 'pts'}`
      : '';

    if (round.kind === 'visual-challenge') {
      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderHeader(
            `${meta}${ptsSuffix}`,
            round.title,
            renderRevealButton(revealed ? 'Hide Answer' : 'Reveal Answer', revealed),
            round.id,
          )}

          <div className="mt-6 grid min-h-0 flex-1 grid-cols-12 gap-9">
            {/* Left: Open Editorial Typography + Hairline Steps */}
            <div className="col-span-6 flex min-h-0 flex-col justify-between gap-4">
              <div className="space-y-4">
                {editable && onEditRoundPrompt ? (
                  <QuizAutoGrowTextarea
                    value={round.prompt}
                    onChange={(next) => onEditRoundPrompt(round.id, next)}
                    ariaLabel="Edit round question prompt"
                    className={`tabular-nums -ml-1.5 font-bold leading-[1.28] tracking-[-0.02em] ${
                      round.prompt.length > 175
                        ? 'text-[19px]'
                        : round.prompt.length > 110
                          ? 'text-[23px]'
                          : 'text-[27px]'
                    }`}
                    color={theme.ink}
                    minRows={2}
                    charsPerLine={36}
                  />
                ) : (
                  <p
                    className={`tabular-nums font-bold leading-[1.28] tracking-[-0.02em] ${
                      round.prompt.length > 175
                        ? 'text-[19px]'
                        : round.prompt.length > 110
                          ? 'text-[23px]'
                          : 'text-[27px]'
                    }`}
                    style={{ color: theme.ink }}
                  >
                    <ArabicIndicText text={round.prompt} />
                  </p>
                )}

                {round.dhivehiText && (
                  <div
                    className="border-r-[4px] pr-5 pl-3 py-2.5"
                    style={{
                      backgroundColor: theme.surfaceAlt,
                      borderColor: theme.accent,
                    }}
                  >
                    <p
                      lang="dv"
                      dir="rtl"
                      className="dhivehi text-right text-[28px] font-normal"
                      style={{ color: theme.ink }}
                    >
                      {round.dhivehiText}
                    </p>
                  </div>
                )}
              </div>

              {revealed ? (
                <div className="space-y-3.5">
                  <div
                    data-testid="quiz-answer-banner"
                    className="border-l-[5px] px-5 py-3.5"
                    style={{
                      backgroundColor: theme.answerBg,
                      borderColor: theme.answerBorder,
                    }}
                  >
                    <p
                      className="tabular-nums text-[23px] font-extrabold leading-snug"
                      style={{ color: theme.answerInk }}
                    >
                      Answer: <ArabicIndicText text={round.answer} />
                    </p>
                  </div>
                  <ol className="divide-y" style={{ borderColor: theme.border }}>
                    {round.workingSteps.slice(0, 3).map((step, idx) => (
                      <li
                        key={idx}
                        className="tabular-nums flex items-baseline gap-2.5 py-2 text-[16.5px] leading-snug"
                        style={{
                          borderColor: theme.border,
                          color: theme.ink,
                        }}
                      >
                        <span className="w-5 shrink-0 font-bold" style={{ color: theme.accent }}>
                          {idx + 1}.
                        </span>
                        <span>
                          <ArabicIndicText text={step} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : (
                <p
                  className="border-t pt-3.5 text-[16px]"
                  style={{
                    borderColor: theme.border,
                    color: theme.inkMuted,
                  }}
                >
                  Write your team&apos;s answer on mini-whiteboards · Press Space to reveal
                </p>
              )}
            </div>

            {/* Right: Crisp Elevated Floating Light-Paper Visual Frame */}
            <div className="col-span-6 flex min-h-0 w-full">
              <div
                data-testid="quiz-diagram-plate"
                className="slide-visual-host flex h-full w-full min-h-0 items-center justify-center overflow-hidden rounded-2xl border p-6"
                style={{
                  backgroundColor: theme.diagramBg,
                  borderColor: revealed ? theme.answerBorder : theme.diagramBorder,
                  boxShadow: theme.isDark
                    ? '0 16px 36px rgba(0, 0, 0, 0.4)'
                    : '0 8px 24px rgba(11, 31, 58, 0.06)',
                }}
              >
                <QuestionVisualRenderer
                  visual={round.visual}
                  mode={revealed ? 'answer' : 'question'}
                  spacing="spacious"
                  fitContainer
                />
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (round.kind === 'mental-sprint') {
      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderHeader(
            `${meta}${ptsSuffix}`,
            round.title,
            renderRevealButton(revealed ? 'Hide Answer' : 'Reveal Answer', revealed),
            round.id,
          )}

          {/* Open Borderless Editorial Stage (Zero Dead Gray Box!) */}
          <div className="mt-6 flex min-h-0 flex-1 flex-col justify-between gap-6">
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <span
                aria-hidden="true"
                className="mb-6 block h-[3px] w-20"
                style={{ backgroundColor: theme.accent }}
              />

              {editable && onEditRoundPrompt ? (
                <div className="w-full max-w-[980px]">
                  <QuizAutoGrowTextarea
                    value={round.prompt}
                    onChange={(next) => onEditRoundPrompt(round.id, next)}
                    ariaLabel="Edit round question prompt"
                    className={`tabular-nums text-center font-bold leading-[1.2] tracking-[-0.025em] ${
                      round.prompt.length > 150
                        ? 'text-[26px]'
                        : round.prompt.length > 85
                          ? 'text-[34px]'
                          : 'text-[42px]'
                    }`}
                    color={theme.ink}
                    minRows={2}
                    charsPerLine={36}
                  />
                </div>
              ) : (
                <p
                  className={`tabular-nums max-w-[980px] font-bold leading-[1.2] tracking-[-0.025em] ${
                    round.prompt.length > 150
                      ? 'text-[26px]'
                      : round.prompt.length > 85
                        ? 'text-[34px]'
                        : 'text-[42px]'
                  }`}
                  style={{ color: theme.ink }}
                >
                  <MathText text={round.prompt} />
                </p>
              )}

              {round.dhivehiText && (
                <p
                  lang="dv"
                  dir="rtl"
                  className="dhivehi mt-5 border-r-[4px] px-6 py-2.5 text-[32px]"
                  style={{
                    backgroundColor: theme.surfaceAlt,
                    borderColor: theme.accent,
                    color: theme.ink,
                  }}
                >
                  {round.dhivehiText}
                </p>
              )}
            </div>

            {revealed ? (
              <div
                className="grid grid-cols-12 gap-7 border-t pt-5"
                style={{ borderColor: theme.border }}
              >
                <div
                  data-testid="quiz-answer-banner"
                  className="col-span-5 flex items-center border-l-[5px] px-6 py-4"
                  style={{
                    backgroundColor: theme.answerBg,
                    borderColor: theme.answerBorder,
                  }}
                >
                  <p
                    className="tabular-nums text-[28px] font-extrabold leading-snug"
                    style={{ color: theme.answerInk }}
                  >
                    <MathText text={round.answer} />
                  </p>
                </div>
                <div className="col-span-7 flex flex-col justify-center">
                  <ol className="divide-y" style={{ borderColor: theme.border }}>
                    {round.workingSteps.slice(0, 3).map((step, idx) => (
                      <li
                        key={idx}
                        className="tabular-nums flex items-baseline gap-2.5 py-1.5 text-[17px] leading-snug"
                        style={{
                          borderColor: theme.border,
                          color: theme.ink,
                        }}
                      >
                        <span className="w-5 shrink-0 font-bold" style={{ color: theme.accent }}>
                          {idx + 1}.
                        </span>
                        <span>
                          <ArabicIndicText text={step} />
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            ) : (
              <p
                className="border-t pt-4 text-center text-[16px] font-medium"
                style={{
                  borderColor: theme.border,
                  color: theme.inkMuted,
                }}
              >
                Quick-Fire Whiteboard Round · 3, 2, 1 — Show your boards
              </p>
            )}
          </div>
        </div>
      );
    }

    if (round.kind === 'odd-one-out') {
      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderHeader(
            `${meta}${ptsSuffix}`,
            round.title,
            renderRevealButton(revealed ? 'Hide Impostor' : 'Reveal Impostor', revealed),
            round.id,
          )}
          <OddOneOutBody
            spec={round.oddOneOut}
            revealed={revealed}
            theme={theme}
            editable={editable}
            onEditPrompt={
              onEditRoundPrompt ? (next) => onEditRoundPrompt(round.id, next) : undefined
            }
          />
        </div>
      );
    }

    if (round.kind === 'progressive-riddle') {
      const activePts = round.riddle.pointScale[riddleCluesShown - 1];
      const nextPts =
        riddleCluesShown === 1
          ? round.riddle.pointScale[1]
          : round.riddle.pointScale[2];
      const nextLabel = revealed
        ? 'Hide Answer'
        : riddleCluesShown < 3
          ? `Reveal Clue ${riddleCluesShown + 1} (${nextPts} ${nextPts === 1 ? 'pt' : 'pts'})`
          : 'Reveal Answer';
      const riddleMeta = showOutcomeAndPoints
        ? `${meta} · Worth ${revealed ? 'Solved' : `${activePts} ${activePts === 1 ? 'pt' : 'pts'}`}`
        : meta;
      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderHeader(
            riddleMeta,
            round.riddle.title,
            renderRevealButton(nextLabel, revealed),
            round.id,
          )}
          <ProgressiveRiddleBody
            riddle={round.riddle}
            cluesShown={riddleCluesShown}
            revealed={revealed}
            theme={theme}
            editable={editable}
            onEditFirstClue={
              onEditRoundPrompt ? (next) => onEditRoundPrompt(round.id, next) : undefined
            }
          />
        </div>
      );
    }

    return (
      <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
        {renderHeader(
          `${meta}${ptsSuffix}`,
          round.cryptarithm.title,
          renderRevealButton(revealed ? 'Hide Solution' : 'Reveal Solution', revealed),
          round.id,
        )}
        <CryptarithmStageBody
          cryptarithm={round.cryptarithm}
          revealed={revealed}
          theme={theme}
          editable={editable}
          onEditInstructions={
            onEditRoundPrompt ? (next) => onEditRoundPrompt(round.id, next) : undefined
          }
        />
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        style={{
          width: `${QUIZ_VIRTUAL_W * scale}px`,
          height: `${QUIZ_VIRTUAL_H * scale}px`,
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <section
          aria-label="Projector quiz stage"
          data-testid="projector-quiz-canvas"
          data-slide-theme={theme.id}
          data-slide-font={fontFamily}
          className="overflow-hidden rounded-xl border shadow-lg"
          style={{
            width: `${QUIZ_VIRTUAL_W}px`,
            height: `${QUIZ_VIRTUAL_H}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            backgroundColor: theme.bg,
            borderColor: theme.border,
            color: theme.ink,
            fontFamily: getSheetFontFamilyCss(fontFamily),
          }}
        >
          <div className="h-full w-full">{renderBody()}</div>
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared Bodies: Odd One Out & Progressive-Clue 3-2-1 Riddle
// ---------------------------------------------------------------------------

function OddOneOutBody({
  spec,
  revealed,
  theme,
  editable = false,
  onEditPrompt,
}: {
  spec: import('../../engine/projectorQuiz').OddOneOutSpec;
  revealed: boolean;
  theme: SlideThemeSpec;
  editable?: boolean;
  onEditPrompt?: (next: string) => void;
}) {
  const imp = spec.cards[spec.impostorIndex];

  return (
    <div className="mt-5 flex min-h-0 flex-1 flex-col justify-between gap-5">
      {editable && onEditPrompt ? (
        <QuizAutoGrowTextarea
          value={spec.prompt}
          onChange={onEditPrompt}
          ariaLabel="Edit round question prompt"
          className="-ml-1.5 text-[21px] font-semibold leading-snug"
          color={theme.ink}
          minRows={1}
          charsPerLine={72}
        />
      ) : (
        <p className="text-[21px] font-semibold leading-snug" style={{ color: theme.ink }}>
          <ArabicIndicText text={spec.prompt} />
        </p>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-2 gap-6">
        {spec.cards.map((card) => {
          const isHighlight = revealed && card.isImpostor;
          const isDimmed = revealed && !card.isImpostor;
          return (
            <div
              key={card.letter}
              data-testid={`odd-card-${card.letter}`}
              data-impostor={card.isImpostor ? 'true' : 'false'}
              className="studio-transition relative flex flex-col items-center justify-center rounded-2xl p-6 text-center"
              style={{
                backgroundColor: isHighlight ? theme.answerBg : theme.surface,
                boxShadow: isHighlight
                  ? `inset 0 0 0 2.5px ${theme.answerBorder}`
                  : undefined,
                opacity: isDimmed ? 0.52 : 1,
              }}
            >
              <span
                className="tabular-nums absolute top-4 left-4 flex h-9 w-9 items-center justify-center rounded-lg text-[18px] font-extrabold"
                style={{
                  backgroundColor: isHighlight ? theme.answerBorder : theme.accent,
                  color: isHighlight
                    ? theme.isDark
                      ? '#0B1612'
                      : '#FFFFFF'
                    : theme.accentInk,
                }}
              >
                {card.letter}
              </span>

              {isHighlight && (
                <span
                  data-testid="odd-one-out-impostor-badge"
                  className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-[13px] font-bold tracking-tight"
                  style={{
                    backgroundColor: theme.answerBorder,
                    color: theme.isDark ? '#0B1612' : '#FFFFFF',
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Impostor</span>
                </span>
              )}

              <p
                className={`tabular-nums font-extrabold leading-tight tracking-[-0.02em] ${
                  card.text.length > 22
                    ? 'text-[24px]'
                    : card.text.length > 12
                      ? 'text-[31px]'
                      : 'text-[44px]'
                }`}
                style={{ color: isHighlight ? theme.answerInk : theme.ink }}
              >
                <MathText text={card.text} />
              </p>

              {card.subtext && (
                <p
                  className="mt-2 text-[16px] font-medium"
                  style={{ color: isHighlight ? theme.answerInk : theme.inkMuted }}
                >
                  <ArabicIndicText text={card.subtext} />
                </p>
              )}
            </div>
          );
        })}
      </div>

      {revealed ? (
        <div
          data-testid="quiz-answer-banner"
          className="border-l-[5px] px-5 py-3.5"
          style={{
            backgroundColor: theme.answerBg,
            borderColor: theme.answerBorder,
          }}
        >
          <p className="text-[19px] font-extrabold" style={{ color: theme.answerInk }}>
            Card {imp.letter} (<MathText text={imp.text} />) is the Odd One Out —{' '}
            <ArabicIndicText text={spec.impostorReason} />
          </p>
          <p className="mt-1 text-[16px] font-medium" style={{ color: theme.answerInk }}>
            Shared Rule: <ArabicIndicText text={spec.ruleSummary} />
            {spec.bonusDiscussion ? ` · ${spec.bonusDiscussion}` : ''}
          </p>
        </div>
      ) : (
        <p
          className="border-t pt-3.5 text-center text-[16px]"
          style={{ borderColor: theme.border, color: theme.inkMuted }}
        >
          Pick Card A, B, C, or D and prepare your mathematical justification
        </p>
      )}
    </div>
  );
}

function ProgressiveRiddleBody({
  riddle,
  cluesShown,
  revealed,
  theme,
  editable = false,
  onEditFirstClue,
}: {
  riddle: import('../../engine/projectorQuiz').ProgressiveRiddleSpec;
  cluesShown: 1 | 2 | 3;
  revealed: boolean;
  theme: SlideThemeSpec;
  editable?: boolean;
  onEditFirstClue?: (next: string) => void;
}) {
  const badgeColors = [theme.accent, theme.accentSecondary, theme.inkMuted] as const;
  const badgeInks = [
    theme.accentInk,
    theme.isDark ? '#0B1612' : '#FFFFFF',
    theme.isDark ? '#0B1612' : '#FFFFFF',
  ] as const;

  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col justify-between gap-5">
      <div className="divide-y" style={{ borderColor: theme.border }}>
        {riddle.clues.map((clue, idx) => {
          const clueNum = (idx + 1) as 1 | 2 | 3;
          const unlocked = revealed || clueNum <= cluesShown;
          const pts = riddle.pointScale[idx];
          const isCurrent = !revealed && clueNum === cluesShown;

          return (
            <div
              key={clueNum}
              data-testid={`progressive-clue-${clueNum}`}
              data-unlocked={unlocked ? 'true' : 'false'}
              className="studio-transition flex items-center gap-6 py-4"
              style={{
                borderColor: theme.border,
                opacity: unlocked ? 1 : 0.62,
              }}
            >
              <div
                className="flex w-[116px] shrink-0 flex-col items-center justify-center rounded-xl py-2.5"
                style={{
                  backgroundColor: unlocked ? badgeColors[idx] : theme.surface,
                  color: unlocked ? badgeInks[idx] : theme.inkMuted,
                  boxShadow: isCurrent
                    ? `0 0 0 2px ${theme.bg}, 0 0 0 4px ${badgeColors[idx]}`
                    : undefined,
                }}
              >
                <span className="text-[12.5px] font-bold tracking-tight">
                  Clue {clueNum}
                </span>
                <span className="tabular-nums text-[20px] font-extrabold leading-tight">
                  {pts} {pts === 1 ? 'pt' : 'pts'}
                </span>
              </div>

              {unlocked ? (
                idx === 0 && editable && onEditFirstClue ? (
                  <QuizAutoGrowTextarea
                    value={clue}
                    onChange={onEditFirstClue}
                    ariaLabel="Edit round question prompt"
                    className="tabular-nums text-[24px] font-semibold leading-snug"
                    color={theme.ink}
                    minRows={1}
                    charsPerLine={56}
                  />
                ) : (
                  <p
                    className="tabular-nums text-[24px] font-semibold leading-snug"
                    style={{ color: theme.ink }}
                  >
                    <MathText text={clue} />
                  </p>
                )
              ) : (
                <div
                  className="flex items-center gap-2.5 text-[18px] font-medium"
                  style={{ color: theme.inkMuted }}
                >
                  <Lock className="h-5 w-5" />
                  <span>
                    Locked — Press Space or click Reveal Clue {clueNum} ({pts}{' '}
                    {pts === 1 ? 'pt' : 'pts'})
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {revealed ? (
        <div
          data-testid="quiz-answer-banner"
          className="border-l-[5px] px-6 py-4"
          style={{
            backgroundColor: theme.answerBg,
            borderColor: theme.answerBorder,
          }}
        >
          <p
            className="tabular-nums text-[28px] font-extrabold leading-snug"
            style={{ color: theme.answerInk }}
          >
            Answer: <MathText text={riddle.answer} />
          </p>
          <p
            className="tabular-nums mt-1 text-[18px] font-medium"
            style={{ color: theme.answerInk }}
          >
            <ArabicIndicText text={riddle.explanation} />
          </p>
        </div>
      ) : (
        <p
          className="border-t pt-3.5 text-center text-[16.5px] font-medium"
          style={{
            borderColor: theme.border,
            color: theme.inkMuted,
          }}
        >
          Guess correctly now for{' '}
          <strong className="tabular-nums" style={{ color: theme.accent }}>
            {riddle.pointScale[cluesShown - 1]}{' '}
            {riddle.pointScale[cluesShown - 1] === 1 ? 'point' : 'points'}
          </strong>
        </p>
      )}
    </div>
  );
}
