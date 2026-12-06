import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type {
  CryptarithmIconId,
  GeneratedRiddleSheet,
  IconEquationTerm,
} from '../../engine/puzzles/riddleGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText } from './MathText';
import {
  InlineEditableClue,
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface CryptarithmRiddleSheetProps extends PuzzleSheetEditCallbacks {
  sheet: GeneratedRiddleSheet;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

/**
 * Crisp monochrome (#111111 on #FFFFFF) Maldivian SVG line-art icons
 * for photocopier-safe Cryptarithm equations (never blurry color emojis).
 */
function MonochromeSymbolIcon({
  icon,
  size = 24,
}: {
  icon: CryptarithmIconId;
  size?: number;
}) {
  switch (icon) {
    case 'coconut':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Coconut">
          <circle cx="14" cy="15" r="9.5" fill="#ffffff" stroke="#111111" strokeWidth="2.1" />
          <path d="M 10 6.5 L 14 3.5 L 18 6.5" fill="none" stroke="#111111" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="11.5" cy="12" r="1.4" fill="#111111" />
          <circle cx="16.5" cy="12" r="1.4" fill="#111111" />
          <circle cx="14" cy="15.5" r="1.4" fill="#111111" />
        </svg>
      );
    case 'fish':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Reef Fish">
          <path
            d="M 8 14 Q 15 6 24 14 Q 15 22 8 14 L 3 9 L 3 19 Z"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="19.5" cy="13" r="1.4" fill="#111111" />
          <path d="M 14 10.5 Q 12.5 14 14 17.5" fill="none" stroke="#111111" strokeWidth="1.5" />
        </svg>
      );
    case 'starfish':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Starfish">
          <polygon
            points="14,3 17,10.5 25,11 19,16 21,24 14,19.5 7,24 9,16 3,11 11,10.5"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="14" cy="14.2" r="1.6" fill="#111111" />
        </svg>
      );
    case 'shell':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Shell">
          <path
            d="M 4 19 C 4 8 24 8 24 19 L 19 23 L 9 23 Z"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line x1="14" y1="10.5" x2="14" y2="23" stroke="#111111" strokeWidth="1.5" />
          <line x1="9.5" y1="12" x2="11.5" y2="23" stroke="#111111" strokeWidth="1.4" />
          <line x1="18.5" y1="12" x2="16.5" y2="23" stroke="#111111" strokeWidth="1.4" />
        </svg>
      );
    case 'dhoni':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Dhoni">
          <line x1="14" y1="4" x2="14" y2="18" stroke="#111111" strokeWidth="2" />
          <path d="M 14 5 Q 22 9 22 17 L 14 17 Z" fill="#ffffff" stroke="#111111" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M 4 18 L 24 18 Q 22 23 18 23 L 10 23 Q 6 23 4 18 Z" fill="#ffffff" stroke="#111111" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'palm':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" aria-label="Palm">
          <path d="M 13 24 Q 14 17 15 11" fill="none" stroke="#111111" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M 15 11 Q 8 7 4 11" fill="none" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
          <path d="M 15 11 Q 22 7 25 12" fill="none" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
          <path d="M 15 11 Q 10 13 7 17" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M 15 11 Q 20 13 22 17" fill="none" stroke="#111111" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="7" y1="24" x2="21" y2="24" stroke="#111111" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

function IconTermStrip({
  terms,
  compact = false,
}: {
  terms: IconEquationTerm[];
  compact?: boolean;
}) {
  const iconSize = compact ? 19 : 22;
  const pairSize = compact ? 17 : 19;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {terms.map((term, idx) =>
        term.kind === 'icon' && term.icon ? (
          term.count === 2 ? (
            <span
              key={idx}
              className="inline-flex items-center rounded border border-[#111111]/40 bg-[#f7f7f7] px-0.5 py-0.5"
              title="Doubled pair (counts as 2)"
            >
              <MonochromeSymbolIcon icon={term.icon} size={pairSize} />
              <span className="-ml-1.5 inline-flex">
                <MonochromeSymbolIcon icon={term.icon} size={pairSize} />
              </span>
            </span>
          ) : (
            <MonochromeSymbolIcon key={idx} icon={term.icon} size={iconSize} />
          )
        ) : (
          <span
            key={idx}
            className={`${compact ? 'text-[10.5pt]' : 'text-[11.5pt]'} font-bold text-[#111111]`}
          >
            {term.text}
          </span>
        ),
      )}
    </span>
  );
}

function ColumnDigitsRow({ rowText }: { rowText: string }) {
  const tokens = rowText.split(' ');
  const compact = tokens.length >= 4;
  return (
    <div className={`flex items-center justify-end ${compact ? 'gap-1.5' : 'gap-2'}`}>
      {tokens.map((tok, idx) =>
        tok === '□' ? (
          <span
            key={idx}
            className={`inline-flex items-center justify-center rounded border-[1.8px] border-[#111111] bg-white font-bold ${
              compact ? 'h-6 w-6 text-[12pt]' : 'h-7 w-7 text-[13pt]'
            }`}
            aria-label="Missing digit box"
          />
        ) : (
          <span
            key={idx}
            className={`tabular-nums inline-flex items-center justify-center font-bold text-[#111111] ${
              compact ? 'h-6 w-6 text-[13.5pt]' : 'h-7 w-7 text-[15pt]'
            }`}
          >
            {tok}
          </span>
        ),
      )}
    </div>
  );
}

export function CryptarithmRiddleSheet({
  sheet,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onEditTextOverride,
  onSchoolNameChange,
}: CryptarithmRiddleSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const { iconCryptarithm, letterCryptarithm, riddles } = sheet;
  const overrides = edits?.textOverrides ?? {};
  const crypt1Title = overrides['crypt-1-title'] ?? iconCryptarithm.title;
  const crypt2Title = overrides['crypt-2-title'] ?? letterCryptarithm.title;

  const defaultTitle = `Cryptarithms & Unit Riddles · ${sheet.unitTitle}`;
  const defaultDirections =
    'Find the value of each symbol or missing digit in Part A, then read every clue carefully to solve the three "Who Am I?" riddles in Part B.';

  return (
    <>
      {/* PAGE 1: STUDENT BRAINTEASER SHEET (A4 Portrait, monochrome) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="riddles-student-page"
        data-font-family={effectiveFont}
      >
        <PuzzleSheetHeader
          defaultTitle={defaultTitle}
          gradeAndTierLabel={`Grade ${sheet.grade} · ${TIER_LABEL[sheet.tier]}`}
          options={effectiveOptions}
          customTitle={edits?.title}
          onTitleChange={onEditTitle}
          onSchoolNameChange={onSchoolNameChange}
        />

        <PuzzleSheetDirections
          defaultDirections={defaultDirections}
          customDirections={edits?.directions}
          onDirectionsChange={onEditDirections}
          options={effectiveOptions}
        />

        {/* SECTION A: Two Cryptarithms Side-by-Side */}
        <section className="mt-2.5">
          <h2 className="mb-2 text-[11pt] font-bold uppercase tracking-wide text-[#111111]">
            Part A · Symbol &amp; Digit Cryptarithms
          </h2>
          <div className="grid grid-cols-2 gap-4">
            {/* Puzzle A1: Monochrome Icon System */}
            <div className="riddle-card flex flex-col justify-between rounded-lg border-[1.5px] border-[#111111] p-3">
              <div>
                <p className="text-[10.5pt] font-bold text-[#111111]">
                  1.{' '}
                  <InlineEditableClue
                    value={crypt1Title}
                    onChange={
                      onEditTextOverride
                        ? (val) => onEditTextOverride('crypt-1-title', val)
                        : undefined
                    }
                    ariaLabel="Edit symbol cryptarithm title"
                    testId="riddle-crypt-1-title"
                  />
                </p>
                <p className="mt-0.5 text-[8.8pt] leading-snug text-[#333333]">
                  {iconCryptarithm.instructions}
                </p>

                <div
                  className={
                    iconCryptarithm.equations.length >= 4
                      ? 'mt-2 space-y-1.5'
                      : 'mt-3 space-y-2'
                  }
                >
                  {iconCryptarithm.equations.map((eq, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 border-b border-dotted border-[#cccccc] pb-1"
                    >
                      <IconTermStrip
                        terms={eq.terms}
                        compact={iconCryptarithm.equations.length >= 4}
                      />
                      <span
                        className={`tabular-nums shrink-0 font-bold text-[#111111] ${
                          iconCryptarithm.equations.length >= 4
                            ? 'text-[10.8pt]'
                            : 'text-[11.8pt]'
                        }`}
                      >
                        = {eq.equals}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-2.5 rounded border border-[#111111] bg-[#f8f8f8] px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-2">
                  <IconTermStrip
                    terms={iconCryptarithm.targetTerms}
                    compact={iconCryptarithm.equations.length >= 4}
                  />
                  <span className="shrink-0 text-[11.5pt] font-bold text-[#111111]">
                    = <span className="inline-block w-11 border-b-[1.5px] border-[#111111]" />
                  </span>
                </div>
              </div>
            </div>

            {/* Puzzle A2: Letter or Missing-Digit Cryptarithm */}
            <div className="riddle-card flex flex-col justify-between rounded-lg border-[1.5px] border-[#111111] p-3">
              <div>
                <p className="text-[10.5pt] font-bold text-[#111111]">
                  2.{' '}
                  <InlineEditableClue
                    value={crypt2Title}
                    onChange={
                      onEditTextOverride
                        ? (val) => onEditTextOverride('crypt-2-title', val)
                        : undefined
                    }
                    ariaLabel="Edit digit cryptarithm title"
                    testId="riddle-crypt-2-title"
                  />
                </p>
                <p className="mt-0.5 text-[8.8pt] leading-snug text-[#333333]">
                  {letterCryptarithm.instructions}
                </p>

                {letterCryptarithm.variant === 'column-missing' &&
                  letterCryptarithm.columnPuzzle && (
                    <div className="mt-4 flex flex-col items-center">
                      <div className="inline-block min-w-[140px]">
                        <ColumnDigitsRow
                          rowText={letterCryptarithm.columnPuzzle.topRow}
                        />
                        <div className="mt-1.5 flex items-center justify-between gap-3">
                          <span className="text-[15pt] font-bold text-[#111111]">
                            {letterCryptarithm.columnPuzzle.operator}
                          </span>
                          <ColumnDigitsRow
                            rowText={letterCryptarithm.columnPuzzle.bottomRow}
                          />
                        </div>
                        <div className="my-1.5 border-t-[2px] border-[#111111]" />
                        <ColumnDigitsRow
                          rowText={letterCryptarithm.columnPuzzle.resultRow}
                        />
                      </div>
                    </div>
                  )}

                {letterCryptarithm.variant === 'letter-equation' &&
                  letterCryptarithm.letterPuzzle && (
                    <div className="mt-4 space-y-2.5 text-center">
                      <p className="text-[17pt] font-bold tracking-wider text-[#111111]">
                        {letterCryptarithm.letterPuzzle.equation}
                      </p>
                      <p className="inline-block rounded border border-[#111111] px-3 py-1 text-[10.5pt] font-semibold text-[#111111]">
                        {letterCryptarithm.letterPuzzle.extraClue}
                      </p>
                    </div>
                  )}
              </div>

              <div className="mt-3 border-t border-dotted border-[#cccccc] pt-2 text-[9.8pt] font-semibold text-[#111111]">
                {letterCryptarithm.variant === 'letter-equation' &&
                letterCryptarithm.letterPuzzle ? (
                  <div className="flex flex-wrap items-center justify-around gap-2">
                    {letterCryptarithm.letterPuzzle.letters.map((letter) => (
                      <span key={letter}>
                        {letter} ={' '}
                        <span className="inline-block w-9 border-b-[1.5px] border-[#111111]" />
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-[9pt] font-normal text-[#333333]">
                    Write each missing digit neatly inside its □ box above.
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION B: Three "Who Am I?" Unit Riddles */}
        <section className="mt-4 flex-1">
          <h2 className="mb-2 text-[11pt] font-bold uppercase tracking-wide text-[#111111]">
            Part B · &ldquo;Who Am I?&rdquo; Unit Deduction Riddles
          </h2>
          <div className="space-y-3">
            {riddles.map((riddle, idx) => (
              <div
                key={riddle.id}
                className="riddle-card rounded-lg border-[1.5px] border-[#111111] px-3.5 py-2.5"
              >
                <p className="text-[10.5pt] font-bold text-[#111111]">
                  Riddle {idx + 1}
                </p>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-[10pt] leading-snug text-[#111111]">
                  {riddle.clues.map((clue, cIdx) => {
                    const clueKey = `riddle-${idx}-clue-${cIdx}`;
                    const displayClue = overrides[clueKey] ?? clue;
                    return (
                      <li key={cIdx}>
                        <InlineEditableClue
                          value={displayClue}
                          onChange={
                            onEditTextOverride
                              ? (val) => onEditTextOverride(clueKey, val)
                              : undefined
                          }
                          ariaLabel={`Edit Riddle ${idx + 1} clue ${cIdx + 1}`}
                          testId={`riddle-${idx}-clue-${cIdx}`}
                        />
                      </li>
                    );
                  })}
                </ul>
                <div className="mt-2.5 flex items-baseline justify-between gap-4 text-[10pt] text-[#111111]">
                  <span className="font-semibold">
                    My Answer:{' '}
                    <span className="inline-block w-52 border-b-[1.4px] border-[#111111]" />
                  </span>
                  <span className="text-[8.5pt] text-[#555555]">
                    Show a quick check on scrap paper
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <PuzzleSheetFooter
          leftText="Every puzzle has one exact solution · Check every clue carefully"
          rightText={`Seed: ${sheet.seed} · ${sheet.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: TEACHER ANSWER KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="riddles-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Answer Key · Cryptarithms &amp; Unit Riddles
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {sheet.unitTitle} · Grade {sheet.grade} ({TIER_LABEL[sheet.tier]}) · Step-by-Step Deductions
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {sheet.seed}
            </span>
          </header>

          {/* Part A Solutions */}
          <div className="mt-4 space-y-3">
            <h3 className="text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Part A · Cryptarithm Solutions
            </h3>

            <div className="rounded border border-[#111111] p-3">
              <p className="text-[10.5pt] font-bold text-[#111111]">
                1. {crypt1Title} — Final Answer:{' '}
                <span className="underline">{iconCryptarithm.answer}</span>
              </p>
              <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[9.5pt] text-[#222222]">
                {iconCryptarithm.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="rounded border border-[#111111] p-3">
              <p className="text-[10.5pt] font-bold text-[#111111]">
                2. {crypt2Title} — Answer:{' '}
                <span className="underline">{letterCryptarithm.answer}</span>
              </p>
              <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[9.5pt] text-[#222222]">
                {letterCryptarithm.steps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          {/* Part B Solutions */}
          <div className="mt-5 space-y-3">
            <h3 className="text-[10.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Part B · &ldquo;Who Am I?&rdquo; Riddle Solutions
            </h3>
            {riddles.map((riddle, idx) => (
              <div
                key={riddle.id}
                className="rounded border border-[#111111] p-3"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-[10.5pt] font-bold text-[#111111]">
                    Riddle {idx + 1}:{' '}
                    <span className="underline">
                      <MathText text={riddle.answer} />
                    </span>
                  </p>
                  <span className="tabular-nums text-[8.5pt] text-[#444444]">
                    {riddle.outcomeCode}
                  </span>
                </div>
                <p className="mt-1 text-[9.5pt] text-[#222222]">
                  <strong>Deduction:</strong> <MathText text={riddle.explanation} />
                </p>
              </div>
            ))}
          </div>
        </article>
      )}
    </>
  );
}
