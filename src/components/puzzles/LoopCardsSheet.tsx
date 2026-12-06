import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type { GeneratedLoopCardsDeck } from '../../engine/puzzles/loopCardsGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText } from './MathText';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface LoopCardsSheetProps extends PuzzleSheetEditCallbacks {
  deck: GeneratedLoopCardsDeck;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

export function LoopCardsSheet({
  deck,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: LoopCardsSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '10.5pt',
  } as CSSProperties;

  const totalStudentPages = deck.studentPages.length;
  const defaultTitle = `"I Have, Who Has..." Class Loop Cards · ${deck.unitTitle}`;
  const defaultDirections = `Cut along dashed lines. Deal all ${deck.cardCount} cards. Any student starts — the chain loops right back to the start!`;

  return (
    <>
      {/* STUDENT CUT-OUT PAGES (8 scrambled cards per A4 Portrait page, 2 or 3 pages) */}
      {deck.studentPages.map((cards, pageIdx) => (
        <article
          key={`loop-page-${pageIdx}`}
          className={`a4-sheet a4-portrait a4-spacing-compact ${
            pageIdx > 0 ? 'puzzle-page-break' : ''
          }`}
          style={sheetStyle}
          data-testid={`loop-cards-student-page-${pageIdx + 1}`}
          data-font-family={effectiveFont}
        >
          <PuzzleSheetHeader
            defaultTitle={defaultTitle}
            gradeAndTierLabel={`Page ${pageIdx + 1} of ${totalStudentPages} · Grade ${deck.grade} (${TIER_LABEL[deck.tier]})`}
            options={effectiveOptions}
            customTitle={edits?.title}
            onTitleChange={onEditTitle}
            onSchoolNameChange={onSchoolNameChange}
            compact
            hideStudentRow
          />

          <PuzzleSheetDirections
            defaultDirections={defaultDirections}
            customDirections={edits?.directions}
            onDirectionsChange={onEditDirections}
            options={effectiveOptions}
            className="mt-1 mb-1.5 text-[8.5pt]"
          />

          {/* 2 columns × 4 rows = 8 cards fitting cleanly inside 1 A4 page */}
          <div className="mt-1.5 grid grid-cols-2 gap-[3mm]">
            {cards.map((card, idx) => (
              <div
                key={`card-${pageIdx}-${idx}`}
                className="loop-card flex h-[58mm] flex-col justify-between rounded-md border-[1.5px] border-dashed border-[#111111] bg-white px-3.5 py-2.5"
              >
                {/* Top half: I HAVE */}
                <div className="flex flex-1 flex-col justify-center border-b-[1.2px] border-[#111111] pb-2">
                  <span className="text-[8pt] font-bold uppercase tracking-wider text-[#444444]">
                    I have...
                  </span>
                  <p className="mt-0.5 text-center text-[15pt] font-bold leading-tight text-[#111111]">
                    <MathText text={card.iHave} />
                  </p>
                </div>

                {/* Bottom half: WHO HAS */}
                <div className="flex flex-1 flex-col justify-center pt-2">
                  <span className="text-[8pt] font-bold uppercase tracking-wider text-[#444444]">
                    Who has...
                  </span>
                  <p className="mt-0.5 text-center text-[12pt] font-semibold leading-snug text-[#111111]">
                    <MathText text={card.whoHas} />?
                  </p>
                </div>

                {/* Tiny deck code (gated by Show Footer & Seed; no sequence number on student cards!) */}
                {effectiveOptions.showFooterAndSeed && (
                  <div
                    data-testid="loop-card-metadata"
                    className="flex items-center justify-between pt-1 text-[7pt] text-[#666666]"
                  >
                    <span>Primary Hisaabu · {deck.unitId}</span>
                    <span className="tabular-nums">
                      Deck {deck.cardCount} · {deck.seed}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <PuzzleSheetFooter
            leftText="Scrambled cut-out sheet · Sequence numbers appear only on Teacher Key"
            rightText={`Seed: ${deck.seed} · Sheet ${pageIdx + 1}/${totalStudentPages}`}
            options={effectiveOptions}
            className="mt-auto"
          />
        </article>
      ))}

      {/* FINAL PAGE: TEACHER MASTER SEQUENCE KEY */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-compact puzzle-page-break"
          style={sheetStyle}
          data-testid="loop-cards-answer-key-page"
        >
          <header className="mb-2.5 flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[13.5pt] font-bold leading-tight text-[#111111]">
                Teacher Master Sequence Key · {deck.cardCount}-Card Loop
              </h2>
              <p className="text-[8.8pt] text-[#333333]">
                {deck.unitTitle} · Grade {deck.grade} ({TIER_LABEL[deck.tier]}) · Follow #1 → #{deck.cardCount} → back to #1
              </p>
            </div>
            <span className="tabular-nums text-[8.8pt] font-semibold text-[#111111]">
              Seed: {deck.seed}
            </span>
          </header>

          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[8.6pt]">
            {deck.masterSequence.map((card) => (
              <div
                key={`seq-${card.sequenceNumber}`}
                className="flex items-baseline justify-between gap-2 rounded border border-[#111111] px-2 py-1"
              >
                <div className="min-w-0">
                  <span className="tabular-nums mr-1.5 inline-block rounded bg-[#111111] px-1.5 py-0.2 text-[7.8pt] font-bold text-white">
                    #{card.sequenceNumber}
                  </span>
                  <strong className="text-[#111111]">
                    <MathText text={card.iHave} />
                  </strong>
                  <span className="mx-1 text-[#555555]">|</span>
                  <span className="text-[#222222]">
                    <MathText text={card.whoHas} />?
                  </span>
                </div>
                <span className="tabular-nums shrink-0 font-bold text-[#111111]">
                  → #{card.nextSequenceNumber}
                </span>
              </div>
            ))}
          </div>

          <footer className="mt-auto flex items-center justify-between border-t border-[#cccccc] pt-1.5 text-[8pt] text-[#444444]">
            <span>
              Verified closed single cycle · All {deck.cardCount} answers are unique · Card #{deck.cardCount} loops back to #1
            </span>
            <span className="tabular-nums">Seed: {deck.seed}</span>
          </footer>
        </article>
      )}
    </>
  );
}
