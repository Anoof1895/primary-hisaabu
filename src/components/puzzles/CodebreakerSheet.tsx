import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type { GeneratedCodebreakerPuzzle } from '../../engine/puzzles/codebreakerGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText } from './MathText';
import {
  InlineEditableClue,
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface CodebreakerSheetProps extends PuzzleSheetEditCallbacks {
  puzzle: GeneratedCodebreakerPuzzle;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

export function CodebreakerSheet({
  puzzle,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onEditTextOverride,
  onSchoolNameChange,
}: CodebreakerSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '10.5pt',
  } as CSSProperties;

  const overrides = edits?.textOverrides ?? {};
  const manyClues = puzzle.clues.length >= 13;
  const defaultTitle = `Secret Codebreaker · ${puzzle.unitTitle}`;
  const defaultDirections =
    'Step 1: Solve each numbered question below. Step 2: Match your answer in the Letter Decoder Box to find its secret letter. Step 3: Write each letter above its matching question number to crack the hidden message!';
  const phraseSetup = overrides['codebreaker-setup'] ?? puzzle.phrase.setup;

  return (
    <>
      {/* PAGE 1: STUDENT SECRET CODEBREAKER (1-Page Zero-Scissors A4 Portrait) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="codebreaker-student-page"
        data-font-family={effectiveFont}
      >
        <PuzzleSheetHeader
          defaultTitle={defaultTitle}
          gradeAndTierLabel={`Grade ${puzzle.grade} · ${TIER_LABEL[puzzle.tier]}`}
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

        {/* PART 1: NUMBERED QUESTIONS */}
        <section className="codebreaker-section mt-2.5">
          <h2 className="mb-1.5 text-[10pt] font-bold uppercase tracking-wide text-[#111111]">
            1. Solve the {puzzle.clues.length} Questions
          </h2>
          <div
            className={`grid ${manyClues ? 'grid-cols-3 gap-2' : 'grid-cols-2 gap-2.5'}`}
          >
            {puzzle.clues.map((clue) => {
              const clueKey = `codebreaker-q-${clue.questionNumber}`;
              const displayPrompt = overrides[clueKey] ?? clue.prompt;
              return (
                <div
                  key={clue.questionNumber}
                  className="flex flex-col justify-between rounded border-[1.2px] border-[#111111] px-2.5 py-1.5"
                >
                  <div className="flex items-baseline gap-1.5">
                    <span className="tabular-nums inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#111111] text-[8.5pt] font-bold text-[#111111]">
                      {clue.questionNumber}
                    </span>
                    <span
                      className={`min-w-0 flex-1 ${manyClues ? 'text-[9.2pt]' : 'text-[10pt]'} font-semibold leading-snug text-[#111111]`}
                    >
                      <InlineEditableClue
                        value={displayPrompt}
                        onChange={
                          onEditTextOverride
                            ? (val) => onEditTextOverride(clueKey, val)
                            : undefined
                        }
                        ariaLabel={`Edit Codebreaker question ${clue.questionNumber}`}
                        testId={`codebreaker-q-${clue.questionNumber}`}
                      />
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-end justify-between gap-2 text-[8.5pt] text-[#333333]">
                    <span className="flex-1">
                      Ans:{' '}
                      <span className="inline-block w-[65%] border-b border-[#111111]" />
                    </span>
                    <span className="shrink-0 font-bold text-[#111111]">
                      Letter:{' '}
                      <span className="inline-block h-5 w-5 align-bottom rounded border-[1.3px] border-[#111111]" />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* PART 2: LETTER DECODER BOX */}
        <section className="codebreaker-section mt-3 rounded-lg border-[1.5px] border-[#111111] bg-[#f8f8f8] px-3 py-2">
          <h2 className="mb-1.5 text-[9.5pt] font-bold uppercase tracking-wide text-[#111111]">
            2. Letter Decoder Box (Find your answer → Read its secret letter)
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {puzzle.decoderTiles.map((tile, idx) => (
              <div
                key={`${tile.letter}-${idx}`}
                className="inline-flex items-center overflow-hidden rounded border border-[#111111] bg-white text-[9pt]"
              >
                <span className="px-2 py-0.5 font-semibold text-[#111111]">
                  <MathText text={tile.answer} />
                </span>
                <span className="border-l border-[#111111] bg-[#111111] px-2 py-0.5 font-bold text-white">
                  {tile.letter}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* PART 3: CRACK THE SECRET MESSAGE */}
        <section className="codebreaker-section mt-3 flex-1 rounded-lg border-[1.5px] border-[#111111] px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[9.8pt] font-bold uppercase tracking-wide text-[#111111]">
              3. Crack the Secret Message
            </h2>
            <span className="rounded border border-[#111111] px-2 py-0.5 text-[8pt] font-semibold uppercase tracking-wide text-[#111111]">
              {puzzle.phrase.category}
            </span>
          </div>
          <p className="mt-1 text-[9.5pt] italic text-[#222222]">
            <InlineEditableClue
              value={phraseSetup}
              onChange={
                onEditTextOverride
                  ? (val) => onEditTextOverride('codebreaker-setup', val)
                  : undefined
              }
              ariaLabel="Edit Codebreaker secret message hint"
              testId="codebreaker-setup"
            />
          </p>

          <div className="mt-3 flex flex-wrap items-start gap-x-5 gap-y-3">
            {puzzle.messageWords.map((word, wIdx) => (
              <div key={`word-${wIdx}`} className="inline-flex items-center gap-1">
                {word.map((slot, sIdx) => (
                  <div
                    key={`slot-${wIdx}-${sIdx}`}
                    className="flex flex-col items-center"
                  >
                    <span className="inline-block h-7 w-7 rounded border-[1.4px] border-[#111111] bg-white" />
                    <span className="tabular-nums mt-0.5 text-[7.8pt] font-bold text-[#333333]">
                      {slot.questionNumber}
                    </span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </section>

        <PuzzleSheetFooter
          leftText="Every answer appears once in the Decoder Box · Zero guesswork"
          rightText={`Seed: ${puzzle.seed} · ${puzzle.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: TEACHER ANSWER KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="codebreaker-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Answer Key · Secret Codebreaker
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {puzzle.unitTitle} · Grade {puzzle.grade} ({TIER_LABEL[puzzle.tier]})
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {puzzle.seed}
            </span>
          </header>

          {/* Decoded Phrase Banner */}
          <div className="mt-4 rounded-lg border-[1.8px] border-[#111111] bg-[#f8f8f8] px-4 py-3 text-center">
            <p className="text-[8.5pt] font-bold uppercase tracking-wider text-[#444444]">
              Decoded Secret Message ({puzzle.phrase.category})
            </p>
            <p className="mt-0.5 text-[9.5pt] italic text-[#333333]">
              {phraseSetup}
            </p>
            <p className="mt-2 text-[14pt] font-bold tracking-wider text-[#111111]">
              &ldquo;{puzzle.phrase.text}&rdquo;
            </p>
          </div>

          {/* Complete Q# -> Prompt -> Answer -> Letter Table */}
          <section className="mt-4">
            <h3 className="mb-2 text-[10pt] font-bold uppercase tracking-wide text-[#111111]">
              Question &amp; Decoder Key
            </h3>
            <table className="w-full border-collapse text-[9.5pt]">
              <thead>
                <tr className="border-b-[1.5px] border-[#111111] text-left">
                  <th className="py-1 pr-2 font-bold">Q#</th>
                  <th className="py-1 pr-2 font-bold">Question</th>
                  <th className="py-1 pr-2 font-bold">Exact Answer</th>
                  <th className="py-1 text-center font-bold">Letter</th>
                </tr>
              </thead>
              <tbody>
                {puzzle.clues.map((clue) => (
                  <tr
                    key={`ans-${clue.questionNumber}`}
                    className="border-b border-[#cccccc]"
                  >
                    <td className="tabular-nums py-1 pr-2 font-bold">
                      {clue.questionNumber}
                    </td>
                    <td className="py-1 pr-2">
                      <MathText
                        text={
                          overrides[`codebreaker-q-${clue.questionNumber}`] ??
                          clue.prompt
                        }
                      />
                    </td>
                    <td className="py-1 pr-2 font-semibold">
                      <MathText text={clue.answer} />
                    </td>
                    <td className="py-1 text-center font-bold">{clue.letter}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </article>
      )}
    </>
  );
}
