import type { CSSProperties } from 'react';
import { getSheetFontFamilyCss } from '../../engine/paperOptions';
import {
  DEFAULT_PUZZLE_PAPER_OPTIONS,
  type PuzzlePaperOptions,
} from '../../engine/puzzlePaperOptions';
import type { GeneratedMosaicPuzzle } from '../../engine/puzzles/mosaicGenerator';
import type { SheetFontFamily } from '../../engine/types';
import { MathText } from './MathText';
import {
  PuzzleSheetDirections,
  PuzzleSheetFooter,
  PuzzleSheetHeader,
  type PuzzleSheetEditCallbacks,
} from './PuzzleSheetChrome';

export interface PictureMosaicSheetProps extends PuzzleSheetEditCallbacks {
  puzzle: GeneratedMosaicPuzzle;
  includeAnswerKey: boolean;
  fontFamily: SheetFontFamily;
  paperOptions?: PuzzlePaperOptions;
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

export function PictureMosaicSheet({
  puzzle,
  includeAnswerKey,
  fontFamily,
  paperOptions,
  edits,
  onEditTitle,
  onEditDirections,
  onSchoolNameChange,
}: PictureMosaicSheetProps) {
  const effectiveOptions = paperOptions ?? DEFAULT_PUZZLE_PAPER_OPTIONS;
  const effectiveFont = paperOptions?.fontFamily ?? fontFamily;
  const sheetStyle = {
    '--sheet-font-family': getSheetFontFamilyCss(effectiveFont),
    '--sheet-font-size': '11pt',
  } as CSSProperties;

  const defaultTitle = `Picture-Reveal Mosaic · ${puzzle.unitTitle}`;
  const defaultDirections =
    '1) Solve each question strip on Page 2. 2) Cut out the square picture tile along the dashed lines (trim off the question strip once matched). 3) Glue each picture square over its matching Answer box below to reveal and color the mystery Maldivian picture!';

  const is4x3 = puzzle.gridSize === '4x3';
  // True square physical tile sizes calibrated so baseboard & cut-out squares match 1:1 on A4 Portrait!
  const tileMm = is4x3 ? 43 : 56;

  return (
    <>
      {/* PAGE 1: STUDENT ANSWER BASEBOARD (A4 Portrait, monochrome) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard"
        style={sheetStyle}
        data-testid="mosaic-baseboard-page"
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
          label="How to Solve:"
          boxed
        />

        {/* Centered True-Square Glue Grid Baseboard */}
        <div className="mt-5 flex flex-1 flex-col items-center justify-center">
          <div
            className="grid border-[2px] border-[#111111]"
            style={{
              gridTemplateColumns: `repeat(${puzzle.cols}, ${tileMm}mm)`,
              gridTemplateRows: `repeat(${puzzle.rows}, ${tileMm}mm)`,
            }}
            data-testid="mosaic-baseboard-grid"
          >
            {puzzle.baseboardTiles.map((tile) => (
              <div
                key={tile.tileNumber}
                className="relative flex flex-col items-center justify-center border border-[#111111] bg-white p-1.5 text-center"
                style={{ width: `${tileMm}mm`, height: `${tileMm}mm` }}
              >
                <span className="absolute top-1 left-1.5 text-[7.5pt] text-[#666666]">
                  Glue here
                </span>
                <span className="text-[12pt] font-bold text-[#222222]">
                  <MathText text={tile.pair.answer} />
                </span>
              </div>
            ))}
          </div>

          <p className="mt-4 text-[9.5pt] text-[#333333]">
            Mystery Picture Name (write after gluing):{' '}
            <span className="inline-block w-48 border-b border-[#111111]" />
          </p>
        </div>

        <PuzzleSheetFooter
          leftText={`Page 1 of 2 (Baseboard) · ${puzzle.gridSize.toUpperCase()} Mosaic (${puzzle.baseboardTiles.length} tiles)`}
          rightText={`Seed: ${puzzle.seed} · ${puzzle.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 2: SCRAMBLED CUT-OUT PICTURE TILES (A4 Portrait, monochrome) */}
      <article
        className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
        style={sheetStyle}
        data-testid="mosaic-cutout-page"
      >
        <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
          <div>
            <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
              Cut-Out Picture Tiles · {puzzle.unitTitle}
            </h2>
            {effectiveOptions.showDirections && (
              <p className="text-[9pt] text-[#333333]">
                Solve each question below its tile, cut along the dashed lines, trim off the question strip, and glue the picture square onto Page 1.
              </p>
            )}
          </div>
          {effectiveOptions.showFooterAndSeed && (
            <span className="tabular-nums text-[8.5pt] text-[#444444]">
              Seed: {puzzle.seed}
            </span>
          )}
        </header>

        <div className="mt-3 flex flex-1 items-center justify-center">
          <div
            className="grid justify-items-center"
            style={{
              gridTemplateColumns: `repeat(${puzzle.cols}, ${tileMm}mm)`,
              gap: is4x3 ? '4mm 3.5mm' : '5mm 5mm',
            }}
            data-testid="mosaic-cutout-grid"
          >
            {puzzle.cutoutTiles.map((tile, idx) => (
              <div
                key={tile.tileNumber}
                className="puzzle-tile flex flex-col border-[1.5px] border-dashed border-[#111111] bg-white"
                style={{ width: `${tileMm}mm` }}
              >
                {/* Exact square cropped monochrome SVG slice */}
                <div
                  className="overflow-hidden border-b border-dotted border-[#555555] bg-white"
                  style={{ width: `${tileMm}mm`, height: `${tileMm}mm` }}
                >
                  <svg
                    viewBox={`${tile.sliceX} ${tile.sliceY} ${tile.sliceW} ${tile.sliceH}`}
                    width="100%"
                    height="100%"
                    preserveAspectRatio="xMidYMid meet"
                    aria-label={`Scrambled mosaic tile ${idx + 1}`}
                    dangerouslySetInnerHTML={{ __html: puzzle.artwork.svgContent }}
                  />
                </div>

                {/* Crisp Bottom Question Strip */}
                <div className="flex min-h-[11.5mm] flex-col items-center justify-center px-1 py-1 text-center leading-tight text-[#111111]">
                  <span className={is4x3 ? 'text-[8.2pt] font-semibold' : 'text-[9.4pt] font-semibold'}>
                    <MathText text={tile.pair.prompt} />
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <PuzzleSheetFooter
          leftText="Page 2 of 2 (Cut-Out Tiles) · Keep tiles upright when gluing"
          rightText={`Seed: ${puzzle.seed} · ${puzzle.unitId}`}
          options={effectiveOptions}
        />
      </article>

      {/* PAGE 3: TEACHER SOLUTION KEY (A4 Portrait, monochrome) */}
      {includeAnswerKey && (
        <article
          className="a4-sheet a4-portrait a4-spacing-standard puzzle-page-break"
          style={sheetStyle}
          data-testid="mosaic-answer-key-page"
        >
          <header className="flex items-end justify-between border-b-[1.5px] border-[#111111] pb-1.5">
            <div>
              <h2 className="text-[14pt] font-bold leading-tight text-[#111111]">
                Teacher Solution Key · Picture-Reveal Mosaic
              </h2>
              <p className="text-[9pt] text-[#333333]">
                {puzzle.unitTitle} · Grade {puzzle.grade} ({TIER_LABEL[puzzle.tier]}) · Artwork:{' '}
                <strong>{puzzle.artwork.title}</strong>
              </p>
            </div>
            <span className="tabular-nums text-[9pt] font-semibold text-[#111111]">
              Seed: {puzzle.seed}
            </span>
          </header>

          {/* Completed Picture Preview with Grid Overlay */}
          <div className="mt-4 flex flex-col items-center">
            <div
              className="relative border-[2px] border-[#111111] bg-white"
              style={{
                width: is4x3 ? '120mm' : '96mm',
                height: '96mm',
              }}
            >
              <svg
                viewBox={`${puzzle.masterViewBox.x} ${puzzle.masterViewBox.y} ${puzzle.masterViewBox.w} ${puzzle.masterViewBox.h}`}
                width="100%"
                height="100%"
                role="img"
                aria-label={`Completed ${puzzle.artwork.title} solution artwork`}
                dangerouslySetInnerHTML={{ __html: puzzle.artwork.svgContent }}
              />
              {/* Subtle grid position overlay */}
              <div
                className="pointer-events-none absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${puzzle.cols}, 1fr)`,
                  gridTemplateRows: `repeat(${puzzle.rows}, 1fr)`,
                }}
              >
                {puzzle.baseboardTiles.map((tile) => (
                  <div
                    key={tile.tileNumber}
                    className="border border-dashed border-[#555555]/60 p-0.5"
                  >
                    <span className="inline-block bg-white/90 px-1 text-[7.5pt] font-bold text-[#111111]">
                      R{tile.row + 1}C{tile.col + 1}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <p className="mt-1.5 text-[9pt] text-[#333333]">
              Completed Picture: <strong>{puzzle.artwork.title}</strong> — {puzzle.artwork.subtitle}
            </p>
          </div>

          {/* Question-to-Answer Verification Table */}
          <div className="mt-5">
            <p className="mb-1.5 text-[9.5pt] font-bold uppercase tracking-wide text-[#111111]">
              Baseboard Answer Verification ({puzzle.baseboardTiles.length} Tiles)
            </p>
            <table className="w-full border-collapse text-[9.5pt] text-[#111111]">
              <thead>
                <tr className="border-b-[1.5px] border-[#111111] bg-[#f3f4f6] text-left">
                  <th className="px-2 py-1.5 font-bold">Grid Cell</th>
                  <th className="px-2 py-1.5 font-bold">Question Strip (Page 2)</th>
                  <th className="px-2 py-1.5 font-bold">Baseboard Answer (Page 1)</th>
                  <th className="px-2 py-1.5 font-bold">NIE Code</th>
                </tr>
              </thead>
              <tbody>
                {puzzle.baseboardTiles.map((tile) => (
                  <tr
                    key={tile.tileNumber}
                    className="border-b border-[#cccccc]"
                  >
                    <td className="tabular-nums px-2 py-1.5 font-semibold">
                      Row {tile.row + 1}, Col {tile.col + 1}
                    </td>
                    <td className="px-2 py-1.5">
                      <MathText text={tile.pair.prompt} />
                    </td>
                    <td className="px-2 py-1.5 font-bold">
                      <MathText text={tile.pair.answer} />
                    </td>
                    <td className="tabular-nums px-2 py-1.5 text-[8.5pt] text-[#444444]">
                      {tile.pair.outcomeCode}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}
    </>
  );
}
