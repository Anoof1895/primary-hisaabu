import PptxGenJS from 'pptxgenjs';
import { buildLiveLabUrl } from './deepLink';
import {
  migrateSlideThemeId,
  SLIDE_THEMES,
  type LessonDeck,
  type SlideThemeId,
  type SlideThemeSpec,
} from './lessonDeck';
import {
  getManipulativeForOutcome,
  getManipulativeThemeTokens,
  type ManipulativeCatalogEntry,
} from './manipulativeRegistry';
import { sanitizeFilenameSegment } from './markbookExport';
import {
  defaultBrowserRasterizer,
  type PptxRasterizer,
  type RasterizedImage,
} from './svgToPng';
import {
  buildPptxSlidePlan,
  DEFAULT_TEACH_OPTIONS,
  getSlideFontPptxFace,
  sanitizeTeachOptions,
  type PptxSlidePlanKey,
  type TeachOptions,
} from './teachOptions';
import type { QuestionItem, QuestionVisual, SyllabusOutcome } from './types';

export interface PptxExportOptions {
  themeId: SlideThemeId;
  teachOptions?: Partial<TeachOptions>;
  rasterizer?: PptxRasterizer;
}

const SLIDE_H = 7.5;
let FONT_FACE = 'IBM Plex Sans';

function hex(color: string): string {
  return color.replace(/^#/, '').toUpperCase();
}

export function buildLessonPptxFilename(outcome: SyllabusOutcome): string {
  const code = sanitizeFilenameSegment(outcome.code, 'NIE');
  const topic = sanitizeFilenameSegment(outcome.shortTitle, 'Lesson');
  return `${code}_${topic}_Lesson.pptx`;
}

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Fits an image of `aspectRatio` (w/h) centered inside `(boxX, boxY, boxW, boxH)`
 * with zero distortion.
 */
function fitImageBox(
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  aspectRatio: number,
): BoxRect {
  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1.5;
  let w = boxW;
  let h = w / safeRatio;
  if (h > boxH) {
    h = boxH;
    w = h * safeRatio;
  }
  return {
    x: boxX + (boxW - w) / 2,
    y: boxY + (boxH - h) / 2,
    w,
    h,
  };
}

function addSlideHeader(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  deck: LessonDeck,
  phaseLabel: string,
  title: string,
  subtitleRight?: string,
): void {
  // Subtle accent indicator dot + phase metadata (clean borderless masthead)
  slide.addShape('ellipse', {
    x: 0.65,
    y: 0.36,
    w: 0.11,
    h: 0.11,
    fill: { color: hex(theme.accent) },
    line: { type: 'none' },
  });

  slide.addText(
    [
      { text: `${phaseLabel}  `, options: { color: hex(theme.accent), bold: true } },
      {
        text: `·  ${deck.outcome.code}  ·  Grade ${deck.outcome.grade}`,
        options: { color: hex(theme.inkMuted), bold: false },
      },
    ],
    {
      x: 0.84,
      y: 0.25,
      w: 7.4,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 12,
      margin: 0,
    },
  );

  // Right: subtle context (e.g. Answers Revealed or School Name)
  if (subtitleRight) {
    slide.addText(subtitleRight, {
      x: 8.4,
      y: 0.25,
      w: 4.28,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 11.5,
      bold: true,
      color: hex(theme.inkMuted),
      align: 'right',
      margin: 0,
    });
  }

  // Main slide title
  slide.addText(title, {
    x: 0.65,
    y: 0.57,
    w: 12.03,
    h: 0.56,
    fontFace: FONT_FACE,
    fontSize: 27,
    bold: true,
    color: hex(theme.ink),
    margin: 0,
  });

  // Crisp 1px divider
  slide.addShape('line', {
    x: 0.65,
    y: 1.22,
    w: 12.03,
    h: 0,
    line: { color: hex(theme.border), pt: 1 },
  });
}

function addSlideFooter(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  slideIdx: number,
  totalSlides: number,
): void {
  slide.addText(`${slideIdx} / ${totalSlides}`, {
    x: 11.4,
    y: 7.04,
    w: 1.28,
    h: 0.3,
    fontFace: FONT_FACE,
    fontSize: 10,
    bold: true,
    color: hex(theme.inkMuted),
    align: 'right',
    margin: 0,
  });
}

function addLiveLabLinkBadge(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  outcomeCode: string,
  lab: ManipulativeCatalogEntry,
): void {
  const url = buildLiveLabUrl(outcomeCode, lab.id);
  slide.addText('Open Live Interactive Lab ↗', {
    shape: 'roundRect',
    x: 0.65,
    y: 6.96,
    w: 3.15,
    h: 0.36,
    rectRadius: 0.14,
    fill: { color: hex(theme.accentSoft) },
    line: { color: hex(theme.accent), pt: 1.1 },
    fontFace: FONT_FACE,
    fontSize: 11,
    bold: true,
    color: hex(theme.accent),
    align: 'center',
    valign: 'middle',
    margin: 0,
    hyperlink: {
      url,
      tooltip: `Open live ${lab.title} for ${outcomeCode}`,
    },
  });
}

async function renderExplicitVisualSafe(
  rasterizer: PptxRasterizer,
  visual: QuestionVisual,
  mode: 'question' | 'answer' = 'question',
): Promise<RasterizedImage | null> {
  try {
    return await rasterizer.rasterizeVisual(visual, mode, {
      scale: 3,
      backgroundColor: '#FFFFFF',
      paddingPx: 10,
    });
  } catch {
    return null;
  }
}

function addManipulativeBoardSlide(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  deck: LessonDeck,
  lab: ManipulativeCatalogEntry,
  boardVisualImg: RasterizedImage | null,
  pptxNum: number,
  totalSlides: number,
  includeLiveLabLink: boolean,
): void {
  const tokens = getManipulativeThemeTokens(theme);
  const liveUrl = includeLiveLabLink
    ? buildLiveLabUrl(deck.outcome.code, lab.id)
    : 'Offline mode (live link disabled)';

  addSlideHeader(
    slide,
    theme,
    deck,
    'Board Activity / Interactive Visual',
    lab.title,
    'Editable & Draggable in PowerPoint',
  );

  switch (lab.id) {
    case 'fraction-wall': {
      const denoms = [1, 2, 3, 4, 5, 6, 8, 10, 12];
      const wallX = 0.65;
      const wallY = 1.54;
      const wallW = 11.2;
      const rowH = 0.5;
      const rowGap = 0.06;
      const totalWallH = denoms.length * rowH + (denoms.length - 1) * rowGap;

      denoms.forEach((d, rowIdx) => {
        const y = wallY + rowIdx * (rowH + rowGap);
        const palette = tokens.fractionRows[rowIdx % tokens.fractionRows.length];
        const tileW = wallW / d;

        for (let i = 0; i < d; i++) {
          const label = d === 1 ? '1 whole' : `1/${d}`;
          slide.addText(label, {
            shape: 'rect',
            x: wallX + i * tileW,
            y,
            w: tileW - 0.02,
            h: rowH,
            fill: { color: hex(palette.bg) },
            line: { color: hex(palette.border), pt: 1.1 },
            fontFace: FONT_FACE,
            fontSize: d >= 10 ? 11 : d >= 6 ? 12 : 14,
            bold: true,
            color: hex(palette.ink),
            align: 'center',
            valign: 'middle',
            margin: 0,
          });
        }

        // Right-side denominator label
        slide.addText(d === 1 ? '1' : `/${d}`, {
          x: wallX + wallW + 0.14,
          y,
          w: 0.72,
          h: rowH,
          fontFace: FONT_FACE,
          fontSize: 12,
          bold: true,
          color: hex(theme.inkMuted),
          align: 'left',
          valign: 'middle',
          margin: 0,
        });
      });

      // Separate draggable vertical orange equivalence guide line at 50%
      const guideX = wallX + wallW * 0.5;
      slide.addShape('rect', {
        x: guideX - 0.025,
        y: wallY - 0.08,
        w: 0.05,
        h: totalWallH + 0.16,
        fill: { color: 'EA580C' },
        line: { type: 'none' },
      });

      slide.addText('Drag Guide (1/2)', {
        shape: 'roundRect',
        x: guideX - 0.9,
        y: 1.27,
        w: 1.8,
        h: 0.25,
        rectRadius: 0.12,
        fill: { color: 'EA580C' },
        line: { type: 'none' },
        fontFace: FONT_FACE,
        fontSize: 10,
        bold: true,
        color: 'FFFFFF',
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      slide.addNotes(
        `Offline PowerPoint Board Activity — Interactive Fraction Wall (${deck.outcome.code})\n` +
          `• In PowerPoint Edit view, drag the vertical orange guide line left or right to line up equivalent fractions (e.g. 1/2 = 2/4 = 3/6 = 4/8 = 5/10 = 6/12, or 1/3 = 2/6 = 4/12).\n` +
          `• Click any fraction rectangle to recolor or highlight shaded parts while questioning the class.\n` +
          `• When online, click "Open Live Interactive Lab ↗" to launch the live Fraction Wall: ${liveUrl}`,
      );
      break;
    }

    case 'carroll-diagram': {
      // Top tray with 8 individual draggable rounded-rectangle chips
      slide.addShape('roundRect', {
        x: 0.65,
        y: 1.4,
        w: 12.03,
        h: 0.96,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.borderStrong), pt: 1.2, dashType: 'dash' },
      });
      slide.addText('Drag chips into the Carroll Diagram below (PowerPoint Edit view):', {
        x: 0.85,
        y: 1.44,
        w: 11.6,
        h: 0.26,
        fontFace: FONT_FACE,
        fontSize: 11,
        bold: true,
        color: hex(theme.inkMuted),
        margin: 0,
      });

      const chips = ['15', '12', '10', '27', '24', '25', '30', '13'];
      const chipW = 1.18;
      const chipGap = 0.28;
      const startX = 0.92;
      chips.forEach((chip, idx) => {
        slide.addText(chip, {
          shape: 'roundRect',
          x: startX + idx * (chipW + chipGap),
          y: 1.76,
          w: chipW,
          h: 0.48,
          rectRadius: 0.14,
          fill: { color: hex(tokens.highlightBg) },
          line: { color: hex(tokens.highlightBorder), pt: 1.5 },
          fontFace: FONT_FACE,
          fontSize: 17,
          bold: true,
          color: hex(tokens.highlightInk),
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      });

      // Native 2x2 Carroll Grid Table
      const headerOpts = {
        fill: { color: hex(theme.surfaceAlt) },
        color: hex(theme.accent),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: 16,
        align: 'center' as const,
        valign: 'middle' as const,
      };
      const cellOpts = {
        fill: { color: hex(theme.bg) },
        color: hex(theme.inkMuted),
        fontFace: FONT_FACE,
        fontSize: 13,
        align: 'center' as const,
        valign: 'middle' as const,
      };

      slide.addTable(
        [
          [
            { text: 'Rule', options: headerOpts },
            { text: 'Even', options: headerOpts },
            { text: 'Not Even', options: headerOpts },
          ],
          [
            { text: 'Multiple of 5', options: headerOpts },
            { text: '', options: cellOpts },
            { text: '', options: cellOpts },
          ],
          [
            { text: 'Not Multiple of 5', options: headerOpts },
            { text: '', options: cellOpts },
            { text: '', options: cellOpts },
          ],
        ],
        {
          x: 0.65,
          y: 2.54,
          w: 12.03,
          colW: [2.63, 4.7, 4.7],
          rowH: [0.68, 1.78, 1.78],
          border: { pt: 1.4, color: hex(theme.borderStrong) },
        },
      );

      slide.addNotes(
        `Offline PowerPoint Board Activity — Carroll Diagram Sorting Board (${deck.outcome.code})\n` +
          `• In PowerPoint Edit view, drag each number chip from the top tray into the matching quadrant.\n` +
          `• Solution:\n` +
          `  - Even & Multiple of 5: 10, 30\n` +
          `  - Not Even & Multiple of 5: 15, 25\n` +
          `  - Even & Not Multiple of 5: 12, 24\n` +
          `  - Not Even & Not Multiple of 5: 27, 13\n` +
          `• Live interactive lab (with 4 rule sets including 2D quadrilaterals): ${liveUrl}`,
      );
      break;
    }

    case 'integer-counters': {
      // Main work mat on left
      slide.addShape('roundRect', {
        x: 0.65,
        y: 1.48,
        w: 8.55,
        h: 5.28,
        rectRadius: 0.1,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.borderStrong), pt: 1.5, dashType: 'dash' },
      });

      slide.addText('Integer Work Mat — Drag (+1) and (−1) counters here · Pair (+1, −1) to make Zero Pairs = 0', {
        x: 0.9,
        y: 1.62,
        w: 8.05,
        h: 0.4,
        fontFace: FONT_FACE,
        fontSize: 13,
        bold: true,
        color: hex(theme.inkMuted),
        margin: 0,
      });

      // Editable equation bar inside bottom of work mat
      slide.addText('Equation:   ( ___ )  +  ( ___ )  =  ___', {
        shape: 'roundRect',
        x: 0.95,
        y: 5.95,
        w: 7.95,
        h: 0.6,
        rectRadius: 0.08,
        fill: { color: hex(theme.bg) },
        line: { color: hex(theme.border), pt: 1.2 },
        fontFace: FONT_FACE,
        fontSize: 18,
        bold: true,
        color: hex(theme.ink),
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      // Right supply tray
      slide.addShape('roundRect', {
        x: 9.45,
        y: 1.48,
        w: 3.23,
        h: 5.28,
        rectRadius: 0.1,
        fill: { color: hex(theme.surfaceAlt) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      slide.addText('Counter Supply Tray', {
        x: 9.6,
        y: 1.62,
        w: 2.93,
        h: 0.34,
        fontFace: FONT_FACE,
        fontSize: 14,
        bold: true,
        color: hex(theme.accent),
        align: 'center',
        margin: 0,
      });

      // 6 draggable +1 circles and 6 draggable -1 circles
      for (let i = 0; i < 6; i++) {
        const col = i % 2;
        const row = Math.floor(i / 2);
        slide.addText('+1', {
          shape: 'ellipse',
          x: 9.82 + col * 1.32,
          y: 2.08 + row * 0.72,
          w: 0.64,
          h: 0.64,
          fill: { color: hex(tokens.positiveBg) },
          line: { color: hex(tokens.positiveBorder), pt: 1.8 },
          fontFace: FONT_FACE,
          fontSize: 15,
          bold: true,
          color: hex(tokens.positiveInk),
          align: 'center',
          valign: 'middle',
          margin: 0,
        });

        slide.addText('−1', {
          shape: 'ellipse',
          x: 9.82 + col * 1.32,
          y: 4.42 + row * 0.72,
          w: 0.64,
          h: 0.64,
          fill: { color: hex(tokens.negativeBg) },
          line: { color: hex(tokens.negativeBorder), pt: 1.8 },
          fontFace: FONT_FACE,
          fontSize: 15,
          bold: true,
          color: hex(tokens.negativeInk),
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      }

      slide.addNotes(
        `Offline PowerPoint Board Activity — Integer Counters & Zero Pairs (${deck.outcome.code})\n` +
          `• In PowerPoint Edit view, drag +1 and −1 counter circles from the right supply tray onto the mat.\n` +
          `• Pair each (+1) with a (−1) to form Zero Pairs (= 0), then read the remaining net integer.\n` +
          `• NIE p. 47 examples to model:\n` +
          `  1. (+4) + (−2) = +2\n` +
          `  2. (+3) + (−5) = −2\n` +
          `  3. (+3) + (−3) = 0\n` +
          `  4. (−2) + (−5) = −7\n` +
          `• Live interactive lab: ${liveUrl}`,
      );
      break;
    }

    case 'area-model': {
      const isG5 = deck.outcome.grade === 5;
      const factorA = isG5 ? 245 : 34;
      const factorB = isG5 ? 16 : 13;
      const cols = isG5 ? ['200', '40', '5'] : ['30', '4'];
      const rows = isG5 ? ['10', '6'] : ['10', '3'];

      slide.addText(`Partition and multiply:  ${factorA} × ${factorB}`, {
        x: 0.65,
        y: 1.42,
        w: 12.03,
        h: 0.45,
        fontFace: FONT_FACE,
        fontSize: 22,
        bold: true,
        color: hex(theme.ink),
        margin: 0,
      });

      const hdrOpts = {
        fill: { color: hex(theme.surfaceAlt) },
        color: hex(theme.accent),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: 20,
        align: 'center' as const,
        valign: 'middle' as const,
      };
      const blankCellOpts = {
        fill: { color: hex(theme.bg) },
        color: hex(theme.inkMuted),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: 24,
        align: 'center' as const,
        valign: 'middle' as const,
      };

      const tableRows: PptxGenJS.TableRow[] = [
        [
          { text: '×', options: hdrOpts },
          ...cols.map((c) => ({ text: c, options: hdrOpts })),
        ],
        ...rows.map((r) => [
          { text: r, options: hdrOpts },
          ...cols.map(() => ({ text: '?', options: blankCellOpts })),
        ]),
      ];

      const colW = isG5 ? [1.83, 3.4, 3.4, 3.4] : [2.03, 5.0, 5.0];
      slide.addTable(tableRows, {
        x: 0.65,
        y: 2.02,
        w: 12.03,
        colW,
        rowH: [0.76, 1.5, 1.5],
        border: { pt: 1.5, color: hex(theme.borderStrong) },
      });

      const sumTemplate = isG5
        ? 'Partial Products:   ____ + ____ + ____ + ____ + ____ + ____  =  ______'
        : 'Partial Products:   ____ + ____ + ____ + ____  =  ______';

      slide.addText(sumTemplate, {
        shape: 'roundRect',
        x: 0.65,
        y: 6.02,
        w: 12.03,
        h: 0.72,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.borderStrong), pt: 1.2 },
        fontFace: FONT_FACE,
        fontSize: 18,
        bold: true,
        color: hex(theme.ink),
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      const solutionNote = isG5
        ? `Solution for 245 × 16:\n` +
          `  Row 10: 2,000 + 400 + 50 = 2,450\n` +
          `  Row 6:  1,200 + 240 + 30 = 1,470\n` +
          `  Total:  2,450 + 1,470 = 3,920`
        : `Solution for 34 × 13:\n` +
          `  Row 10: 300 + 40 = 340\n` +
          `  Row 3:  90 + 12 = 102\n` +
          `  Total:  300 + 40 + 90 + 12 = 442`;

      slide.addNotes(
        `Offline PowerPoint Board Activity — Area Model Multiplication Grid (${deck.outcome.code})\n` +
          `• Click any "?" cell in PowerPoint Edit view to type the partial product as students solve it.\n` +
          `• ${solutionNote}\n` +
          `• Live interactive lab: ${liveUrl}`,
      );
      break;
    }

    case 'place-value': {
      const isG5 = deck.outcome.grade === 5;
      const columns = isG5
        ? ['TM', 'M', 'HTh', 'TTh', 'Th', 'H', 'T', 'O']
        : ['HTh', 'TTh', 'Th', 'H', 'T', 'O'];
      const colWidth = 12.03 / columns.length;

      const hdrOpts = {
        fill: { color: hex(theme.surfaceAlt) },
        color: hex(theme.accent),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: isG5 ? 16 : 18,
        align: 'center' as const,
        valign: 'middle' as const,
      };
      const rowCellOpts = {
        fill: { color: hex(theme.bg) },
        color: hex(theme.ink),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: 28,
        align: 'center' as const,
        valign: 'middle' as const,
      };
      const shiftRowOpts = {
        fill: { color: hex(theme.surface) },
        color: hex(theme.inkMuted),
        bold: true,
        fontFace: FONT_FACE,
        fontSize: 28,
        align: 'center' as const,
        valign: 'middle' as const,
      };

      slide.addText(
        isG5
          ? 'Grade 5 Place-Value Chart (8-Digit) — Drag digit tiles or type directly; shift left for ×10, right for ÷10'
          : 'Grade 4 Place-Value Chart (6-Digit) — Drag digit tiles or type directly; shift left for ×10, right for ÷10',
        {
          x: 0.65,
          y: 1.4,
          w: 12.03,
          h: 0.36,
          fontFace: FONT_FACE,
          fontSize: 14,
          bold: true,
          color: hex(theme.inkMuted),
          margin: 0,
        },
      );

      slide.addTable(
        [
          columns.map((c) => ({ text: c, options: hdrOpts })),
          columns.map(() => ({ text: '', options: rowCellOpts })),
          columns.map(() => ({ text: '', options: shiftRowOpts })),
        ],
        {
          x: 0.65,
          y: 1.88,
          w: 12.03,
          colW: columns.map(() => colWidth),
          rowH: [0.68, 1.32, 1.32],
          border: { pt: 1.4, color: hex(theme.borderStrong) },
        },
      );

      // Movable digit tiles tray (0-9) at bottom
      slide.addShape('roundRect', {
        x: 0.65,
        y: 5.45,
        w: 12.03,
        h: 1.24,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.borderStrong), pt: 1.2, dashType: 'dash' },
      });
      slide.addText('Movable Digit Tiles (drag into columns above in PowerPoint Edit view):', {
        x: 0.85,
        y: 5.52,
        w: 11.6,
        h: 0.28,
        fontFace: FONT_FACE,
        fontSize: 11,
        bold: true,
        color: hex(theme.inkMuted),
        margin: 0,
      });

      const tileW = 0.92;
      const tileGap = 0.24;
      for (let d = 0; d <= 9; d++) {
        slide.addText(String(d), {
          shape: 'roundRect',
          x: 0.92 + d * (tileW + tileGap),
          y: 5.86,
          w: tileW,
          h: 0.68,
          rectRadius: 0.12,
          fill: { color: hex(theme.accentSoft) },
          line: { color: hex(theme.accent), pt: 1.5 },
          fontFace: FONT_FACE,
          fontSize: 22,
          bold: true,
          color: hex(theme.accent),
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      }

      slide.addNotes(
        `Offline PowerPoint Board Activity — Place-Value & ×10/÷10 Board (${deck.outcome.code})\n` +
          `• Drag digit tiles from the bottom tray into Row 1 to build a number (or type directly into the table).\n` +
          `• Use Row 2 to show every digit shifting one column left (× 10) or one column right (÷ 10).\n` +
          `• Live interactive lab (includes instant English + Dhivehi Faruma words and decimal mode): ${liveUrl}`,
      );
      break;
    }

    case 'cartesian-q1': {
      // Left: High-DPI Coordinate Grid image background
      if (boardVisualImg) {
        addDiagramCard(
          slide,
          theme,
          boardVisualImg,
          { x: 0.65, y: 1.48, w: 7.55, h: 5.26 },
          'First-quadrant coordinate grid 0 to 8',
        );
      } else {
        slide.addShape('roundRect', {
          x: 0.65,
          y: 1.48,
          w: 7.55,
          h: 5.26,
          rectRadius: 0.08,
          fill: { color: hex(theme.diagramBg) },
          line: { color: hex(theme.diagramBorder), pt: 1.2 },
        });
      }

      // Right: Parking tray for draggable points A, B, C, D + coordinate recording blanks
      slide.addShape('roundRect', {
        x: 8.48,
        y: 1.48,
        w: 4.2,
        h: 5.26,
        rectRadius: 0.1,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      slide.addText('Draggable Points', {
        x: 8.72,
        y: 1.66,
        w: 3.72,
        h: 0.36,
        fontFace: FONT_FACE,
        fontSize: 16,
        bold: true,
        color: hex(theme.accent),
        margin: 0,
      });

      slide.addText('Drag A, B, C, D onto grid intersections:', {
        x: 8.72,
        y: 2.02,
        w: 3.72,
        h: 0.34,
        fontFace: FONT_FACE,
        fontSize: 12,
        color: hex(theme.inkMuted),
        margin: 0,
      });

      const pointLetters = ['A', 'B', 'C', 'D'];
      const pointColors = ['0E6BA8', '136F4A', 'C4610A', '7C3AED'];
      pointLetters.forEach((letter, idx) => {
        const y = 2.52 + idx * 0.96;
        slide.addText(letter, {
          shape: 'ellipse',
          x: 8.82,
          y,
          w: 0.64,
          h: 0.64,
          fill: { color: pointColors[idx] },
          line: { color: 'FFFFFF', pt: 1.5 },
          fontFace: FONT_FACE,
          fontSize: 18,
          bold: true,
          color: 'FFFFFF',
          align: 'center',
          valign: 'middle',
          margin: 0,
        });

        slide.addText(`${letter}  =  (  ___  ,  ___  )`, {
          shape: 'roundRect',
          x: 9.64,
          y: y + 0.06,
          w: 2.78,
          h: 0.52,
          rectRadius: 0.08,
          fill: { color: hex(theme.bg) },
          line: { color: hex(theme.border), pt: 1 },
          fontFace: FONT_FACE,
          fontSize: 15,
          bold: true,
          color: hex(theme.ink),
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      });

      slide.addNotes(
        `Offline PowerPoint Board Activity — First-Quadrant Coordinate Plane (${deck.outcome.code})\n` +
          `• In PowerPoint Edit view, drag point circles A, B, C, and D onto grid intersections on the left.\n` +
          `• Suggested class tasks:\n` +
          `  1. Plot a Rectangle: A(2, 2), B(6, 2), C(6, 5), D(2, 5).\n` +
          `  2. Find the 4th Vertex: Plot A(2, 2), B(6, 2), C(6, 6) — ask students where D goes! Answer: D(2, 6).\n` +
          `• Live interactive lab: ${liveUrl}`,
      );
      break;
    }

    case 'protractor': {
      const isG5 = deck.outcome.grade === 5;
      if (boardVisualImg) {
        addDiagramCard(
          slide,
          theme,
          boardVisualImg,
          { x: 0.65, y: 1.46, w: 12.03, h: 3.92 },
          isG5 ? '360-degree protractor visual' : '180-degree protractor visual',
        );
      }

      // Angle classification reference strip (5 editable cards)
      const angleClasses = [
        { name: 'Acute', range: '0° < θ < 90°' },
        { name: 'Right', range: 'θ = 90°' },
        { name: 'Obtuse', range: '90° < θ < 180°' },
        { name: 'Straight', range: 'θ = 180°' },
        { name: 'Reflex', range: '180° < θ < 360°' },
      ];
      const cardW = 2.25;
      const cardGap = 0.195;
      angleClasses.forEach((cls, idx) => {
        const x = 0.65 + idx * (cardW + cardGap);
        slide.addShape('roundRect', {
          x,
          y: 5.56,
          w: cardW,
          h: 1.18,
          rectRadius: 0.08,
          fill: { color: hex(theme.surface) },
          line: { color: hex(theme.accent), pt: 1.2 },
        });
        slide.addText(cls.name, {
          x: x + 0.1,
          y: 5.68,
          w: cardW - 0.2,
          h: 0.42,
          fontFace: FONT_FACE,
          fontSize: 17,
          bold: true,
          color: hex(theme.accent),
          align: 'center',
          margin: 0,
        });
        slide.addText(cls.range, {
          x: x + 0.1,
          y: 6.14,
          w: cardW - 0.2,
          h: 0.44,
          fontFace: FONT_FACE,
          fontSize: 13,
          bold: true,
          color: hex(theme.ink),
          align: 'center',
          margin: 0,
        });
      });

      slide.addNotes(
        `Offline PowerPoint Board Activity — 180° / 360° Virtual Protractor (${deck.outcome.code})\n` +
          `• Ask students to estimate the angle first, classify it using the reference strip below, then read the protractor scale.\n` +
          `• Grade 4 (MGP430): Focus on 0°–180° (Acute, Right, Obtuse, Straight).\n` +
          `• Grade 5 (MGP531 / MGS529): Extend to full 360° Reflex angles.\n` +
          `• Live interactive draggable protractor lab: ${liveUrl}`,
      );
      break;
    }

    case 'cube-volume': {
      // Left: Crisp 3D isometric cuboid visual (3×2×3)
      if (boardVisualImg) {
        addDiagramCard(
          slide,
          theme,
          boardVisualImg,
          { x: 0.65, y: 1.48, w: 6.45, h: 5.26 },
          '3 by 2 by 3 isometric unit-cube cuboid',
        );
      }

      // Right: 5 native editable callout boxes
      const callouts = [
        { label: 'Length (L)', prompt: '___ cm', highlight: false },
        { label: 'Width (W)', prompt: '___ cm', highlight: false },
        { label: 'Height / Layers (H)', prompt: '___ cm', highlight: false },
        { label: '1 Layer (L × W)', prompt: '___ × ___ = ___ cubes', highlight: false },
        { label: 'Total Volume & Capacity', prompt: '___ cm³  =  ___ ml', highlight: true },
      ];

      callouts.forEach((box, idx) => {
        const y = 1.48 + idx * 1.07;
        slide.addShape('roundRect', {
          x: 7.38,
          y,
          w: 5.3,
          h: 0.94,
          rectRadius: 0.08,
          fill: { color: hex(box.highlight ? theme.answerBg : theme.surface) },
          line: {
            color: hex(box.highlight ? theme.answerBorder : theme.borderStrong),
            pt: box.highlight ? 1.6 : 1.2,
          },
        });
        slide.addText(box.label, {
          x: 7.58,
          y: y + 0.08,
          w: 4.9,
          h: 0.3,
          fontFace: FONT_FACE,
          fontSize: 12,
          bold: true,
          color: hex(box.highlight ? theme.answerInk : theme.accent),
          margin: 0,
        });
        slide.addText(box.prompt, {
          x: 7.58,
          y: y + 0.38,
          w: 4.9,
          h: 0.46,
          fontFace: FONT_FACE,
          fontSize: 18,
          bold: true,
          color: hex(box.highlight ? theme.answerInk : theme.ink),
          margin: 0,
        });
      });

      slide.addNotes(
        `Offline PowerPoint Board Activity — 3D Unit-Cube Volume Builder (${deck.outcome.code})\n` +
          `• Click any callout box on the right in PowerPoint Edit view to fill in values together with the class.\n` +
          `• NIE MGM526.d Solution for 3 × 2 × 3 cuboid:\n` +
          `  - Length = 3 cm, Width = 2 cm, Height = 3 layers\n` +
          `  - 1 Layer = 3 × 2 = 6 unit cubes\n` +
          `  - Total Volume = 6 + 6 + 6 = 18 cm³ = 18 ml (1 cm³ = 1 ml)\n` +
          `• Live interactive 3D cube builder: ${liveUrl}`,
      );
      break;
    }
  }

  if (includeLiveLabLink) {
    addLiveLabLinkBadge(slide, theme, deck.outcome.code, lab);
  }
  addSlideFooter(slide, theme, pptxNum, totalSlides);
}

async function renderVisualSafe(
  rasterizer: PptxRasterizer,
  question: QuestionItem,
  mode: 'question' | 'answer',
  bgHex = '#FCFBF8',
): Promise<RasterizedImage | null> {
  if (!question.visual) return null;
  try {
    return await rasterizer.rasterizeVisual(question.visual, mode, {
      scale: 3,
      backgroundColor: bgHex,
      paddingPx: 10,
    });
  } catch {
    return null;
  }
}

async function renderDhivehiSafe(
  rasterizer: PptxRasterizer,
  text: string | undefined,
  theme: SlideThemeSpec,
  maxWidthPx = 640,
): Promise<RasterizedImage | null> {
  if (!text || !text.trim()) return null;
  try {
    return await rasterizer.rasterizeDhivehi(text, {
      textColor: theme.ink,
      backgroundColor: theme.surfaceAlt,
      borderColor: theme.border,
      maxWidthPx,
      fontSizePx: 32,
      scale: 3,
    });
  } catch {
    return null;
  }
}

function addAnswerRevealBand(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  box: BoxRect,
  text: string,
  fontSize: number,
): void {
  slide.addShape('rect', {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    fill: { color: hex(theme.answerBg) },
    line: { type: 'none' },
  });
  slide.addShape('rect', {
    x: box.x,
    y: box.y,
    w: 0.08,
    h: box.h,
    fill: { color: hex(theme.answerBorder) },
    line: { type: 'none' },
  });
  slide.addText(text, {
    x: box.x + 0.24,
    y: box.y + 0.06,
    w: box.w - 0.38,
    h: box.h - 0.12,
    fontFace: FONT_FACE,
    fontSize,
    bold: true,
    color: hex(theme.answerInk),
    valign: 'middle',
    margin: 0,
  });
}

function addDiagramCard(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  img: RasterizedImage,
  box: BoxRect,
  altText: string,
): void {
  slide.addShape('roundRect', {
    x: box.x,
    y: box.y,
    w: box.w,
    h: box.h,
    rectRadius: 0.12,
    fill: { color: hex(theme.diagramBg) },
    line: { color: hex(theme.diagramBorder), pt: 1.1 },
    shadow: {
      type: 'outer',
      blur: 8,
      offset: 3,
      angle: 90,
      opacity: theme.isDark ? 0.35 : 0.1,
      color: '000000',
    },
  });

  const pad = 0.16;
  const fitted = fitImageBox(
    box.x + pad,
    box.y + pad,
    Math.max(0.2, box.w - pad * 2),
    Math.max(0.2, box.h - pad * 2),
    img.aspectRatio,
  );
  slide.addImage({
    data: img.dataUrl,
    x: fitted.x,
    y: fitted.y,
    w: fitted.w,
    h: fitted.h,
    altText,
  });
}

function addDhivehiBanner(
  slide: PptxGenJS.Slide,
  img: RasterizedImage | null,
  rawText: string | undefined,
  theme: SlideThemeSpec,
  box: BoxRect,
): void {
  if (!rawText) return;
  if (img) {
    const fitted = fitImageBox(box.x, box.y, box.w, box.h, img.aspectRatio);
    slide.addImage({
      data: img.dataUrl,
      x: fitted.x,
      y: fitted.y,
      w: fitted.w,
      h: fitted.h,
      altText: rawText,
    });
  } else {
    slide.addText(rawText, {
      x: box.x,
      y: box.y,
      w: box.w,
      h: box.h,
      fontFace: 'Faruma',
      fontSize: 20,
      color: hex(theme.ink),
      align: 'right',
      rtlMode: true,
      fill: { color: hex(theme.surfaceAlt) },
      line: { color: hex(theme.border), pt: 1 },
      margin: 8,
    });
  }
}

function truncateForSlide(text: string, maxChars: number): string {
  const clean = text.trim().replace(/\s+/g, ' ');
  if (clean.length <= maxChars) return clean;
  return `${clean.slice(0, maxChars - 1).trimEnd()}…`;
}

/**
 * Generates an editable 16:9 widescreen PowerPoint (.pptx) ArrayBuffer for the given LessonDeck.
 *
 * Exports 10 classroom slides (including Question + Answer Reveal slide pairs for Warm-Up,
 * Worked Example, Guided Practice, and Mini-Whiteboard Challenge) with Teacher Speaker Notes
 * attached to every slide.
 */
export async function generateLessonPptxBuffer(
  deck: LessonDeck,
  options: PptxExportOptions,
): Promise<ArrayBuffer> {
  const theme = SLIDE_THEMES[migrateSlideThemeId(options.themeId)];
  const rasterizer = options.rasterizer ?? defaultBrowserRasterizer;
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Primary Hisaabu';
  pptx.company = deck.schoolName || 'NIE Key Stage 2 Mathematics';
  pptx.subject = `${deck.outcome.code} - ${deck.outcome.shortTitle}`;
  pptx.title = `${deck.outcome.code}: ${deck.slides[0].title}`;

  const [s1, s2, s3, s4, s5, s6] = deck.slides;
  const resolvedTeachOptions = sanitizeTeachOptions({
    ...DEFAULT_TEACH_OPTIONS,
    ...options.teachOptions,
  });
  const matchedLab = getManipulativeForOutcome(deck.outcome.code);
  const plan = buildPptxSlidePlan(resolvedTeachOptions, Boolean(matchedLab));
  const hasPlanSlide = (key: PptxSlidePlanKey) => plan.includes(key);
  const slideNumOf = (key: PptxSlidePlanKey) => plan.indexOf(key) + 1;
  const totalPptxSlides = plan.length;
  const includeBoardSlide = hasPlanSlide('board');
  const includeWarmup = hasPlanSlide('warmup-q');
  const includeWhiteboard = hasPlanSlide('youdo-q');
  const includeExitTicket = hasPlanSlide('exit');
  const includeLiveLabLink = resolvedTeachOptions.includeLiveLabLink;

  // Prepare optional high-DPI board visual for image-backed native manipulative slides
  const boardVisualSpec: QuestionVisual | null =
    includeBoardSlide && matchedLab
      ? matchedLab.id === 'cartesian-q1'
        ? {
            type: 'cartesian-q1',
            maxX: 8,
            maxY: 8,
            points: [],
            connectPoints: false,
            alt: 'First-quadrant coordinate grid 0 to 8',
          }
        : matchedLab.id === 'protractor'
          ? {
              type: 'protractor-angle',
              degrees: deck.outcome.grade === 5 ? 235 : 65,
              startAngleDeg: 0,
              showProtractor: true,
              alt:
                deck.outcome.grade === 5
                  ? '360-degree protractor angle visual'
                  : '180-degree protractor angle visual',
            }
          : matchedLab.id === 'cube-volume'
            ? {
                type: 'isometric-cubes',
                length: 3,
                width: 2,
                height: 3,
                showDimensions: true,
                unitLabel: 'cm',
                alt: '3 by 2 by 3 isometric unit-cube prism',
              }
            : null
      : null;

  // Pre-rasterize all visuals (question + answer modes) and Dhivehi Thaana text in parallel
  const [
    warmupImg1Q,
    warmupImg1A,
    warmupImg2Q,
    warmupImg2A,
    warmupDv1,
    warmupDv2,
    idoImgQ,
    idoImgA,
    idoDv,
    wedoImgQ,
    wedoImgA,
    wedoDv,
    youdoSupImgQ,
    youdoCoreImgQ,
    youdoChalImgQ,
    youdoSupDv,
    youdoCoreDv,
    youdoChalDv,
    exitImgQ,
    exitDv,
    boardVisualImg,
  ] = await Promise.all([
    includeWarmup
      ? renderVisualSafe(rasterizer, s2.questions[0], 'question')
      : Promise.resolve(null),
    includeWarmup
      ? renderVisualSafe(rasterizer, s2.questions[0], 'answer')
      : Promise.resolve(null),
    includeWarmup
      ? renderVisualSafe(rasterizer, s2.questions[1], 'question')
      : Promise.resolve(null),
    includeWarmup
      ? renderVisualSafe(rasterizer, s2.questions[1], 'answer')
      : Promise.resolve(null),
    includeWarmup
      ? renderDhivehiSafe(rasterizer, s2.questions[0].dhivehiText, theme, 560)
      : Promise.resolve(null),
    includeWarmup
      ? renderDhivehiSafe(rasterizer, s2.questions[1].dhivehiText, theme, 560)
      : Promise.resolve(null),
    renderVisualSafe(rasterizer, s3.question, 'question'),
    renderVisualSafe(rasterizer, s3.question, 'answer'),
    renderDhivehiSafe(rasterizer, s3.question.dhivehiText, theme, 600),
    renderVisualSafe(rasterizer, s4.question, 'question'),
    renderVisualSafe(rasterizer, s4.question, 'answer'),
    renderDhivehiSafe(rasterizer, s4.question.dhivehiText, theme, 600),
    includeWhiteboard
      ? renderVisualSafe(rasterizer, s5.tiers.support, 'question')
      : Promise.resolve(null),
    includeWhiteboard
      ? renderVisualSafe(rasterizer, s5.tiers.core, 'question')
      : Promise.resolve(null),
    includeWhiteboard
      ? renderVisualSafe(rasterizer, s5.tiers.challenge, 'question')
      : Promise.resolve(null),
    includeWhiteboard
      ? renderDhivehiSafe(rasterizer, s5.tiers.support.dhivehiText, theme, 380)
      : Promise.resolve(null),
    includeWhiteboard
      ? renderDhivehiSafe(rasterizer, s5.tiers.core.dhivehiText, theme, 380)
      : Promise.resolve(null),
    includeWhiteboard
      ? renderDhivehiSafe(rasterizer, s5.tiers.challenge.dhivehiText, theme, 380)
      : Promise.resolve(null),
    includeExitTicket
      ? renderVisualSafe(rasterizer, s6.exitQuestion, 'question')
      : Promise.resolve(null),
    includeExitTicket
      ? renderDhivehiSafe(rasterizer, s6.exitQuestion.dhivehiText, theme, 540)
      : Promise.resolve(null),
    boardVisualSpec
      ? renderExplicitVisualSafe(rasterizer, boardVisualSpec, 'question')
      : Promise.resolve(null),
  ]);

  const prevFontFace = FONT_FACE;
  FONT_FACE = getSlideFontPptxFace(resolvedTeachOptions.slideFont);
  try {

  const createThemedSlide = (notes: string): PptxGenJS.Slide => {
    const slide = pptx.addSlide();
    slide.background = { color: hex(theme.bg) };
    slide.addNotes(notes);
    return slide;
  };

  // =========================================================================
  // PPTX SLIDE 1: Hero Editorial Cover — Asymmetric Split (31% / 69%)
  // =========================================================================
  {
    const slide1Notes = `${s1.speakerNotes}\n\nLesson Seed: ${deck.seed}`;
    const slide = createThemedSlide(slide1Notes);

    // Full-bleed left editorial spine (~31% width)
    const spineW = 4.15;
    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: spineW,
      h: SLIDE_H,
      fill: { color: hex(theme.coverBg) },
      line: { type: 'none' },
    });

    // Subtle geometric architectural lines on left spine
    slide.addShape('line', {
      x: 0.55,
      y: 0,
      w: 0,
      h: SLIDE_H,
      line: { color: hex(theme.coverPatternStroke), pt: 0.75 },
    });
    slide.addShape('line', {
      x: 0,
      y: 5.75,
      w: spineW,
      h: 0,
      line: { color: hex(theme.coverPatternStroke), pt: 0.9 },
    });
    slide.addShape('rect', {
      x: 0.55,
      y: 0.72,
      w: 0.45,
      h: 0.05,
      fill: { color: hex(theme.coverAccent) },
      line: { type: 'none' },
    });

    slide.addText(`Grade ${deck.outcome.grade}  ·  ${deck.outcome.code}`, {
      x: 1.12,
      y: 0.58,
      w: 2.75,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 12.5,
      bold: true,
      color: hex(theme.coverAccent),
      margin: 0,
    });

    slide.addText(deck.outcome.strandName, {
      x: 0.55,
      y: 0.98,
      w: 3.25,
      h: 0.32,
      fontFace: FONT_FACE,
      fontSize: 12.5,
      color: hex(theme.coverInkMuted),
      margin: 0,
    });

    slide.addText(s1.title, {
      x: 0.55,
      y: 1.55,
      w: 3.25,
      h: 3.55,
      fontFace: FONT_FACE,
      fontSize: s1.title.length > 36 ? 28 : 33,
      bold: true,
      color: hex(theme.coverInk),
      valign: 'top',
      margin: 0,
    });

    slide.addText(
      s1.schoolName
        ? `${s1.schoolName}  ·  Key Stage 2 Mathematics`
        : 'NIE Key Stage 2 Mathematics',
      {
        x: 0.55,
        y: 6.45,
        w: 3.25,
        h: 0.45,
        fontFace: FONT_FACE,
        fontSize: 11.5,
        color: hex(theme.coverInkMuted),
        margin: 0,
      },
    );

    // Right Open Editorial Stage (~69% width)
    const rightX = 4.72;
    const rightW = 7.95;

    // Accent left-rule callout for Learning Intention (no rounded alert box!)
    slide.addShape('rect', {
      x: rightX,
      y: 0.82,
      w: 0.07,
      h: 1.72,
      fill: { color: hex(theme.accent) },
      line: { type: 'none' },
    });

    slide.addText('Learning Intention', {
      x: rightX + 0.28,
      y: 0.8,
      w: rightW - 0.3,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 13,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(s1.learningIntention, {
      x: rightX + 0.28,
      y: 1.18,
      w: rightW - 0.3,
      h: 1.42,
      fontFace: FONT_FACE,
      fontSize: s1.learningIntention.length > 120 ? 18 : 21,
      bold: true,
      color: hex(theme.ink),
      valign: 'top',
      margin: 0,
    });

    // Clean 1px horizontal divider
    slide.addShape('line', {
      x: rightX,
      y: 2.86,
      w: rightW,
      h: 0,
      line: { color: hex(theme.border), pt: 1 },
    });

    // Spacious Numbered Success Criteria
    slide.addText('Success Criteria', {
      x: rightX,
      y: 3.16,
      w: rightW,
      h: 0.38,
      fontFace: FONT_FACE,
      fontSize: 15.5,
      bold: true,
      color: hex(theme.ink),
      margin: 0,
    });

    const criteriaRuns: PptxGenJS.TextProps[] = [];
    s1.successCriteria.forEach((criterion, idx) => {
      criteriaRuns.push({
        text: `${idx + 1}.  `,
        options: {
          fontSize: 15.5,
          bold: true,
          color: hex(theme.accent),
        },
      });
      criteriaRuns.push({
        text: criterion,
        options: {
          fontSize: 15.5,
          color: hex(theme.ink),
          paraSpaceAfter: 11,
          breakLine: idx < s1.successCriteria.length - 1,
        },
      });
    });

    slide.addText(criteriaRuns, {
      x: rightX,
      y: 3.66,
      w: rightW,
      h: 3.15,
      fontFace: FONT_FACE,
      valign: 'top',
      margin: 0,
    });

    addSlideFooter(slide, theme, 1, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDES 2 & 3: Warm-Up Starter (Two Open Editorial Columns)
  // =========================================================================
  if (includeWarmup) {
    for (const revealAnswers of [false, true]) {
      const pptxNum = slideNumOf(revealAnswers ? 'warmup-a' : 'warmup-q');
      const slide = createThemedSlide(s2.speakerNotes);
      addSlideHeader(
        slide,
        theme,
        deck,
        s2.phaseLabel,
        s2.title,
        revealAnswers ? 'Answers Revealed' : 'Partner Warm-Up',
      );

      slide.addText(s2.prompt, {
        x: 0.65,
        y: 1.34,
        w: 12.03,
        h: 0.38,
        fontFace: FONT_FACE,
        fontSize: 15,
        color: hex(theme.inkMuted),
        margin: 0,
      });

      // Vertical hairline separating the two open editorial columns
      slide.addShape('line', {
        x: 6.66,
        y: 1.92,
        w: 0,
        h: 4.88,
        line: { color: hex(theme.border), pt: 1 },
      });

      const warmupVisuals = revealAnswers
        ? [warmupImg1A ?? warmupImg1Q, warmupImg2A ?? warmupImg2Q]
        : [warmupImg1Q, warmupImg2Q];
      const warmupDhivehi = [warmupDv1, warmupDv2];

      s2.questions.forEach((q, idx) => {
        const colX = idx === 0 ? 0.65 : 7.02;
        const colW = 5.66;
        const colY = 1.94;
        const colH = 4.86;

        slide.addText(`Starter ${idx + 1}`, {
          x: colX,
          y: colY,
          w: colW,
          h: 0.34,
          fontFace: FONT_FACE,
          fontSize: 14,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        const hasVisual = Boolean(warmupVisuals[idx]);
        const hasDv = Boolean(q.dhivehiText);
        const promptH = hasVisual ? 1.35 : hasDv ? 1.55 : 2.95;

        slide.addText(truncateForSlide(q.prompt, 260), {
          x: colX,
          y: colY + 0.44,
          w: colW,
          h: promptH,
          fontFace: FONT_FACE,
          fontSize: q.prompt.length > 150 ? 16 : 19.5,
          bold: true,
          color: hex(theme.ink),
          valign: 'top',
          margin: 0,
        });

        if (hasDv) {
          addDhivehiBanner(slide, warmupDhivehi[idx], q.dhivehiText, theme, {
            x: colX,
            y: colY + 2.1,
            w: colW,
            h: 1.08,
          });
        } else if (warmupVisuals[idx]) {
          addDiagramCard(
            slide,
            theme,
            warmupVisuals[idx]!,
            {
              x: colX,
              y: colY + 1.9,
              w: colW,
              h: revealAnswers ? 1.78 : 2.65,
            },
            q.visual?.alt ?? `Starter ${idx + 1} diagram`,
          );
        }

        if (revealAnswers) {
          addAnswerRevealBand(
            slide,
            theme,
            {
              x: colX,
              y: colY + colH - 0.92,
              w: colW,
              h: 0.84,
            },
            `Answer: ${truncateForSlide(q.answer, 140)}`,
            q.answer.length > 70 ? 14.5 : 16.5,
          );
        }
      });

      addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
    }
  }

  // =========================================================================
  // PPTX SLIDES 4 & 5: Concept & Worked Example ("I Do") — Open Editorial
  // =========================================================================
  for (const showSolution of [false, true]) {
    const pptxNum = slideNumOf(showSolution ? 'ido-a' : 'ido-q');
    const slide = createThemedSlide(s3.speakerNotes);
    addSlideHeader(
      slide,
      theme,
      deck,
      s3.phaseLabel,
      s3.title,
      showSolution ? 'Worked Solution' : 'Teacher Model',
    );

    const visualImg = showSolution ? (idoImgA ?? idoImgQ) : idoImgQ;
    const hasVisual = Boolean(visualImg);

    if (hasVisual && visualImg) {
      // Open left editorial typography + steps, floating elevated light-paper visual on right
      slide.addText(truncateForSlide(s3.prompt, 320), {
        x: 0.65,
        y: 1.46,
        w: 5.85,
        h: 1.38,
        fontFace: FONT_FACE,
        fontSize: s3.prompt.length > 180 ? 17 : 20,
        bold: true,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      slide.addShape('line', {
        x: 0.65,
        y: 2.94,
        w: 5.85,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      if (!showSolution) {
        slide.addText('Watch & Listen (I Do)', {
          x: 0.65,
          y: 3.16,
          w: 5.85,
          h: 0.38,
          fontFace: FONT_FACE,
          fontSize: 16,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });
        slide.addText(
          '1. What information is shown in the visual?\n\n2. Which strategy or rule fits best?\n\n3. Advance to step through the solution.',
          {
            x: 0.65,
            y: 3.66,
            w: 5.85,
            h: 2.8,
            fontFace: FONT_FACE,
            fontSize: 16,
            color: hex(theme.inkMuted),
            valign: 'top',
            margin: 0,
          },
        );
      } else {
        slide.addText('Step-by-Step Solution', {
          x: 0.65,
          y: 3.1,
          w: 5.85,
          h: 0.36,
          fontFace: FONT_FACE,
          fontSize: 15,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        const stepTextRuns = s3.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}.  ${step}`,
          options: {
            fontSize: s3.steps.length >= 4 ? 14 : 15.5,
            color: hex(theme.ink),
            paraSpaceAfter: 8,
            breakLine: true,
          },
        }));

        slide.addText(stepTextRuns, {
          x: 0.65,
          y: 3.52,
          w: 5.85,
          h: 2.15,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        addAnswerRevealBand(
          slide,
          theme,
          { x: 0.65, y: 5.82, w: 5.85, h: 0.92 },
          `Final Answer: ${truncateForSlide(s3.question.answer, 140)}`,
          s3.question.answer.length > 75 ? 14.5 : 17.5,
        );
      }

      // Elevated floating light-paper visual frame on right
      addDiagramCard(
        slide,
        theme,
        visualImg,
        { x: 6.82, y: 1.46, w: 5.86, h: 5.28 },
        s3.question.visual?.alt ?? 'Worked example diagram',
      );
    } else {
      // Open typographic layout (zero gray rounded box around prompt!)
      slide.addShape('rect', {
        x: 0.65,
        y: 1.56,
        w: 0.08,
        h: s3.question.dhivehiText ? 1.8 : 1.5,
        fill: { color: hex(theme.accent) },
        line: { type: 'none' },
      });

      slide.addText(truncateForSlide(s3.prompt, 340), {
        x: 0.94,
        y: 1.54,
        w: 11.74,
        h: s3.question.dhivehiText ? 1.05 : 1.55,
        fontFace: FONT_FACE,
        fontSize: s3.prompt.length > 180 ? 20 : 25,
        bold: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });

      if (s3.question.dhivehiText) {
        addDhivehiBanner(slide, idoDv, s3.question.dhivehiText, theme, {
          x: 0.94,
          y: 2.66,
          w: 11.74,
          h: 0.85,
        });
      }

      const dividerY = s3.question.dhivehiText ? 3.72 : 3.36;
      slide.addShape('line', {
        x: 0.65,
        y: dividerY,
        w: 12.03,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      if (showSolution) {
        const stepRuns = s3.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}.  ${step}`,
          options: {
            fontSize: 17.5,
            color: hex(theme.ink),
            paraSpaceAfter: 10,
            breakLine: true,
          },
        }));

        slide.addText(stepRuns, {
          x: 0.65,
          y: dividerY + 0.24,
          w: 12.03,
          h: 1.95,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        addAnswerRevealBand(
          slide,
          theme,
          { x: 0.65, y: 5.82, w: 12.03, h: 0.94 },
          `Final Answer: ${truncateForSlide(s3.question.answer, 180)}`,
          20,
        );
      } else {
        slide.addText(
          'Model your thinking aloud on the board before revealing the worked steps on the next slide.',
          {
            x: 0.65,
            y: dividerY + 0.6,
            w: 12.03,
            h: 0.8,
            fontFace: FONT_FACE,
            fontSize: 18,
            italic: true,
            color: hex(theme.inkMuted),
            align: 'left',
            margin: 0,
          },
        );
      }
    }

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDES 6 & 7: Guided Practice ("We Do") — Open Editorial
  // =========================================================================
  for (const showSolution of [false, true]) {
    const pptxNum = slideNumOf(showSolution ? 'wedo-a' : 'wedo-q');
    const s4Notes =
      matchedLab && includeLiveLabLink
        ? `${s4.speakerNotes}\n\nLive Interactive Lab: Click "Open Live Interactive Lab ↗" when online to launch ${matchedLab.title} (${buildLiveLabUrl(deck.outcome.code, matchedLab.id)}).`
        : s4.speakerNotes;
    const slide = createThemedSlide(s4Notes);
    addSlideHeader(
      slide,
      theme,
      deck,
      s4.phaseLabel,
      s4.title,
      showSolution ? 'Class Solution' : 'Solve Together on the Board',
    );

    const visualImg = showSolution ? (wedoImgA ?? wedoImgQ) : wedoImgQ;

    if (visualImg) {
      slide.addText(truncateForSlide(s4.prompt, 320), {
        x: 0.65,
        y: 1.46,
        w: 5.85,
        h: 1.38,
        fontFace: FONT_FACE,
        fontSize: s4.prompt.length > 180 ? 17 : 20,
        bold: true,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      slide.addShape('line', {
        x: 0.65,
        y: 2.94,
        w: 5.85,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      if (!showSolution) {
        slide.addText('Let’s Solve Together', {
          x: 0.65,
          y: 3.16,
          w: 5.85,
          h: 0.38,
          fontFace: FONT_FACE,
          fontSize: 16.5,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });
        slide.addText(
          '• Turn and talk: What is our first step?\n\n• Volunteer explains the calculation aloud.\n\n• Class agrees on the answer before checking.',
          {
            x: 0.65,
            y: 3.66,
            w: 5.85,
            h: 2.8,
            fontFace: FONT_FACE,
            fontSize: 16,
            color: hex(theme.inkMuted),
            valign: 'top',
            margin: 0,
          },
        );
      } else {
        slide.addText('Guided Solution', {
          x: 0.65,
          y: 3.1,
          w: 5.85,
          h: 0.36,
          fontFace: FONT_FACE,
          fontSize: 15,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        const stepRuns = s4.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}.  ${step}`,
          options: {
            fontSize: s4.steps.length >= 4 ? 14 : 15.5,
            color: hex(theme.ink),
            paraSpaceAfter: 8,
            breakLine: true,
          },
        }));
        slide.addText(stepRuns, {
          x: 0.65,
          y: 3.52,
          w: 5.85,
          h: 2.15,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        addAnswerRevealBand(
          slide,
          theme,
          { x: 0.65, y: 5.82, w: 5.85, h: 0.92 },
          `Answer: ${truncateForSlide(s4.question.answer, 140)}`,
          s4.question.answer.length > 75 ? 14.5 : 17.5,
        );
      }

      addDiagramCard(
        slide,
        theme,
        visualImg,
        { x: 6.82, y: 1.46, w: 5.86, h: 5.28 },
        s4.question.visual?.alt ?? 'Guided practice diagram',
      );
    } else {
      slide.addShape('rect', {
        x: 0.65,
        y: 1.56,
        w: 0.08,
        h: s4.question.dhivehiText ? 1.8 : 1.55,
        fill: { color: hex(theme.accent) },
        line: { type: 'none' },
      });

      slide.addText(truncateForSlide(s4.prompt, 340), {
        x: 0.94,
        y: 1.54,
        w: 11.74,
        h: s4.question.dhivehiText ? 1.05 : 1.55,
        fontFace: FONT_FACE,
        fontSize: s4.prompt.length > 180 ? 20 : 25,
        bold: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });

      if (s4.question.dhivehiText) {
        addDhivehiBanner(slide, wedoDv, s4.question.dhivehiText, theme, {
          x: 0.94,
          y: 2.66,
          w: 11.74,
          h: 0.85,
        });
      }

      const dividerY = s4.question.dhivehiText ? 3.72 : 3.38;
      slide.addShape('line', {
        x: 0.65,
        y: dividerY,
        w: 12.03,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      if (showSolution) {
        const stepRuns = s4.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}.  ${step}`,
          options: {
            fontSize: 17.5,
            color: hex(theme.ink),
            paraSpaceAfter: 9,
            breakLine: true,
          },
        }));
        slide.addText(stepRuns, {
          x: 0.65,
          y: dividerY + 0.24,
          w: 12.03,
          h: 1.9,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        addAnswerRevealBand(
          slide,
          theme,
          { x: 0.65, y: 5.82, w: 12.03, h: 0.94 },
          `Solution: ${truncateForSlide(s4.question.answer, 180)}`,
          20,
        );
      } else {
        slide.addText(
          'Work through this fresh example together with the class on the whiteboard.',
          {
            x: 0.65,
            y: dividerY + 0.6,
            w: 12.03,
            h: 0.7,
            fontFace: FONT_FACE,
            fontSize: 18,
            italic: true,
            color: hex(theme.inkMuted),
            align: 'left',
            margin: 0,
          },
        );
      }
    }

    if (matchedLab && includeLiveLabLink) {
      addLiveLabLinkBadge(slide, theme, deck.outcome.code, matchedLab);
    }

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDE 8 (optional): Native Editable/Draggable Board Activity Slide
  // =========================================================================
  if (includeBoardSlide && matchedLab) {
    const boardSlide = pptx.addSlide();
    boardSlide.background = { color: hex(theme.bg) };
    addManipulativeBoardSlide(
      boardSlide,
      theme,
      deck,
      matchedLab,
      boardVisualImg,
      slideNumOf('board'),
      totalPptxSlides,
      includeLiveLabLink,
    );
  }

  // =========================================================================
  // PPTX SLIDES (optional): Mini-Whiteboard Challenge ("You Do" — 3 Tiers + Answers)
  // =========================================================================
  if (includeWhiteboard) {
    const tierColumns = [
    {
      label: 'Support',
      item: s5.tiers.support,
      bg: theme.tierSupportBg,
      accent: theme.tierSupportAccent,
      img: youdoSupImgQ,
      dv: youdoSupDv,
    },
    {
      label: 'Core',
      item: s5.tiers.core,
      bg: theme.tierCoreBg,
      accent: theme.tierCoreAccent,
      img: youdoCoreImgQ,
      dv: youdoCoreDv,
    },
    {
      label: 'Challenge',
      item: s5.tiers.challenge,
      bg: theme.tierChallengeBg,
      accent: theme.tierChallengeAccent,
      img: youdoChalImgQ,
      dv: youdoChalDv,
    },
  ] as const;

  for (const revealAnswers of [false, true]) {
    const pptxNum = slideNumOf(revealAnswers ? 'youdo-a' : 'youdo-q');
    const slide = createThemedSlide(s5.speakerNotes);
    addSlideHeader(
      slide,
      theme,
      deck,
      s5.phaseLabel,
      s5.title,
      revealAnswers ? 'Check Your Boards' : 'Differentiated Practice',
    );

    slide.addText(s5.prompt, {
      x: 0.65,
      y: 1.38,
      w: 12.03,
      h: 0.4,
      fontFace: FONT_FACE,
      fontSize: 15,
      color: hex(theme.inkMuted),
      margin: 0,
    });

    tierColumns.forEach((col, idx) => {
      const cardW = 3.82;
      const gap = 0.285;
      const cardX = 0.65 + idx * (cardW + gap);
      const cardY = 1.9;
      const cardH = 4.95;

      // Clean borderless softly tinted editorial column
      slide.addShape('roundRect', {
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        rectRadius: 0.12,
        fill: { color: hex(col.bg) },
        line: { type: 'none' },
      });

      // Numbered tier badge (1 Support, 2 Core, 3 Challenge)
      slide.addText(String(idx + 1), {
        shape: 'roundRect',
        x: cardX + 0.24,
        y: cardY + 0.22,
        w: 0.34,
        h: 0.34,
        rectRadius: 0.06,
        fill: { color: hex(col.accent) },
        line: { type: 'none' },
        fontFace: FONT_FACE,
        fontSize: 13,
        bold: true,
        color: theme.isDark ? '0B1612' : 'FFFFFF',
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      slide.addText(col.label, {
        x: cardX + 0.68,
        y: cardY + 0.21,
        w: cardW - 0.92,
        h: 0.36,
        fontFace: FONT_FACE,
        fontSize: 16.5,
        bold: true,
        color: hex(col.accent),
        margin: 0,
      });

      // Clean subtle hairline under tier title
      slide.addShape('line', {
        x: cardX + 0.24,
        y: cardY + 0.68,
        w: cardW - 0.48,
        h: 0,
        line: { color: hex(theme.border), pt: 0.9 },
      });

      const hasVisual = Boolean(col.img);
      const hasDv = Boolean(col.item.dhivehiText);
      const promptH = hasVisual ? 1.55 : hasDv ? 1.75 : 2.95;

      slide.addText(truncateForSlide(col.item.prompt, 220), {
        x: cardX + 0.24,
        y: cardY + 0.82,
        w: cardW - 0.48,
        h: promptH,
        fontFace: FONT_FACE,
        fontSize: col.item.prompt.length > 140 ? 13.5 : 15.5,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      if (hasDv) {
        addDhivehiBanner(slide, col.dv, col.item.dhivehiText, theme, {
          x: cardX + 0.24,
          y: cardY + 2.6,
          w: cardW - 0.48,
          h: 0.96,
        });
      } else if (col.img) {
        addDiagramCard(
          slide,
          theme,
          col.img,
          {
            x: cardX + 0.24,
            y: cardY + 2.44,
            w: cardW - 0.48,
            h: revealAnswers ? 1.38 : 2.25,
          },
          col.item.visual?.alt ?? `${col.label} diagram`,
        );
      }

      if (revealAnswers) {
        addAnswerRevealBand(
          slide,
          theme,
          {
            x: cardX + 0.22,
            y: cardY + cardH - 0.98,
            w: cardW - 0.44,
            h: 0.78,
          },
          truncateForSlide(col.item.answer, 110),
          col.item.answer.length > 60 ? 12.5 : 14.5,
        );
      }
    });

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
    }
  }

  // =========================================================================
  // PPTX SLIDE (optional): Exit Ticket & NIE Reflection
  // =========================================================================
  if (includeExitTicket) {
    const slide = createThemedSlide(s6.speakerNotes);
    addSlideHeader(
      slide,
      theme,
      deck,
      s6.phaseLabel,
      s6.title,
      'Check for Understanding',
    );

    // Left: Open Editorial Exit Ticket (no outer gray box!)
    slide.addText('Quick Exit Ticket', {
      x: 0.65,
      y: 1.54,
      w: 5.85,
      h: 0.38,
      fontFace: FONT_FACE,
      fontSize: 16.5,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(truncateForSlide(s6.prompt, 280), {
      x: 0.65,
      y: 2.04,
      w: 5.85,
      h: exitImgQ ? 1.6 : s6.exitQuestion.dhivehiText ? 1.9 : 3.9,
      fontFace: FONT_FACE,
      fontSize: s6.prompt.length > 160 ? 17 : 21,
      bold: true,
      color: hex(theme.ink),
      valign: 'top',
      margin: 0,
    });

    if (s6.exitQuestion.dhivehiText) {
      addDhivehiBanner(slide, exitDv, s6.exitQuestion.dhivehiText, theme, {
        x: 0.65,
        y: 4.25,
        w: 5.85,
        h: 1.15,
      });
    } else if (exitImgQ) {
      addDiagramCard(
        slide,
        theme,
        exitImgQ,
        { x: 0.65, y: 3.82, w: 5.85, h: 2.8 },
        s6.exitQuestion.visual?.alt ?? 'Exit ticket diagram',
      );
    }

    // Right: Softly tinted Reflection Column with left-ruled starters (zero card-in-card boxes!)
    slide.addShape('roundRect', {
      x: 6.95,
      y: 1.48,
      w: 5.73,
      h: 5.28,
      rectRadius: 0.14,
      fill: { color: hex(theme.surface) },
      line: { type: 'none' },
    });

    slide.addText('NIE Lesson Reflection', {
      x: 7.35,
      y: 1.76,
      w: 4.95,
      h: 0.4,
      fontFace: FONT_FACE,
      fontSize: 17.5,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    s6.reflectionStarters.forEach((starter, idx) => {
      const rowY = 2.48 + idx * 1.32;
      slide.addShape('rect', {
        x: 7.35,
        y: rowY,
        w: 0.06,
        h: 0.86,
        fill: { color: hex(theme.accent) },
        line: { type: 'none' },
      });

      slide.addText(`“${starter}”`, {
        x: 7.6,
        y: rowY,
        w: 4.72,
        h: 0.86,
        fontFace: FONT_FACE,
        fontSize: 16.5,
        italic: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });
    });

    addSlideFooter(slide, theme, slideNumOf('exit'), totalPptxSlides);
  }
  } finally {
    FONT_FACE = prevFontFace;
  }

  const output = await pptx.write({ outputType: 'arraybuffer' });
  if (output instanceof ArrayBuffer) {
    return output;
  }
  if (output instanceof Uint8Array) {
    return output.buffer.slice(
      output.byteOffset,
      output.byteOffset + output.byteLength,
    ) as ArrayBuffer;
  }
  if (typeof Blob !== 'undefined' && output instanceof Blob) {
    return await output.arrayBuffer();
  }
  throw new Error('Unexpected PPTX output buffer type.');
}

/**
 * Generates and downloads an editable `.pptx` file directly in the browser.
 */
export async function exportLessonPptx(
  deck: LessonDeck,
  options: PptxExportOptions,
): Promise<string> {
  const buffer = await generateLessonPptxBuffer(deck, options);
  const filename = buildLessonPptxFilename(deck.outcome);
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);

  return filename;
}
