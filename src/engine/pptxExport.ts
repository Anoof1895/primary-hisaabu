import PptxGenJS from 'pptxgenjs';
import { buildLiveLabUrl } from './deepLink';
import {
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
import type { QuestionItem, QuestionVisual, SyllabusOutcome } from './types';

export interface PptxExportOptions {
  themeId: SlideThemeId;
  rasterizer?: PptxRasterizer;
}

const SLIDE_W = 13.333;
const SLIDE_H = 7.5;
const FONT_FACE = 'IBM Plex Sans';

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
  // Clean top accent rule
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: SLIDE_W,
    h: 0.09,
    fill: { color: hex(theme.accent) },
    line: { type: 'none' },
  });

  // Left: Phase + NIE Code metadata
  slide.addText(
    `${phaseLabel}  ·  ${deck.outcome.code}  ·  Grade ${deck.outcome.grade}`,
    {
      x: 0.65,
      y: 0.28,
      w: 7.5,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 12,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    },
  );

  // Right: subtle context (e.g. Answers Revealed or School Name)
  if (subtitleRight) {
    slide.addText(subtitleRight, {
      x: 8.4,
      y: 0.28,
      w: 4.28,
      h: 0.34,
      fontFace: FONT_FACE,
      fontSize: 12,
      bold: true,
      color: hex(theme.inkMuted),
      align: 'right',
      margin: 0,
    });
  }

  // Main slide title
  slide.addText(title, {
    x: 0.65,
    y: 0.6,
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
    y: 1.24,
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
): void {
  const tokens = getManipulativeThemeTokens(theme);
  const liveUrl = buildLiveLabUrl(deck.outcome.code, lab.id);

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

  addLiveLabLinkBadge(slide, theme, deck.outcome.code, lab);
  addSlideFooter(slide, theme, pptxNum, totalSlides);
}

async function renderVisualSafe(
  rasterizer: PptxRasterizer,
  question: QuestionItem,
  mode: 'question' | 'answer',
): Promise<RasterizedImage | null> {
  if (!question.visual) return null;
  try {
    return await rasterizer.rasterizeVisual(question.visual, mode, {
      scale: 3,
      backgroundColor: '#FFFFFF',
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
    rectRadius: 0.08,
    fill: { color: hex(theme.diagramBg) },
    line: { color: hex(theme.diagramBorder), pt: 1 },
  });

  const pad = 0.14;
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
  const theme = SLIDE_THEMES[options.themeId];
  const rasterizer = options.rasterizer ?? defaultBrowserRasterizer;
  const pptx = new PptxGenJS();

  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = 'Primary Hisaabu';
  pptx.company = deck.schoolName || 'NIE Key Stage 2 Mathematics';
  pptx.subject = `${deck.outcome.code} - ${deck.outcome.shortTitle}`;
  pptx.title = `${deck.outcome.code}: ${deck.slides[0].title}`;

  const [s1, s2, s3, s4, s5, s6] = deck.slides;
  const matchedLab = getManipulativeForOutcome(deck.outcome.code);
  const totalPptxSlides = matchedLab ? 11 : 10;

  // Prepare optional high-DPI board visual for image-backed native manipulative slides
  const boardVisualSpec: QuestionVisual | null = matchedLab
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
    renderVisualSafe(rasterizer, s2.questions[0], 'question'),
    renderVisualSafe(rasterizer, s2.questions[0], 'answer'),
    renderVisualSafe(rasterizer, s2.questions[1], 'question'),
    renderVisualSafe(rasterizer, s2.questions[1], 'answer'),
    renderDhivehiSafe(rasterizer, s2.questions[0].dhivehiText, theme, 560),
    renderDhivehiSafe(rasterizer, s2.questions[1].dhivehiText, theme, 560),
    renderVisualSafe(rasterizer, s3.question, 'question'),
    renderVisualSafe(rasterizer, s3.question, 'answer'),
    renderDhivehiSafe(rasterizer, s3.question.dhivehiText, theme, 600),
    renderVisualSafe(rasterizer, s4.question, 'question'),
    renderVisualSafe(rasterizer, s4.question, 'answer'),
    renderDhivehiSafe(rasterizer, s4.question.dhivehiText, theme, 600),
    renderVisualSafe(rasterizer, s5.tiers.support, 'question'),
    renderVisualSafe(rasterizer, s5.tiers.core, 'question'),
    renderVisualSafe(rasterizer, s5.tiers.challenge, 'question'),
    renderDhivehiSafe(rasterizer, s5.tiers.support.dhivehiText, theme, 380),
    renderDhivehiSafe(rasterizer, s5.tiers.core.dhivehiText, theme, 380),
    renderDhivehiSafe(rasterizer, s5.tiers.challenge.dhivehiText, theme, 380),
    renderVisualSafe(rasterizer, s6.exitQuestion, 'question'),
    renderDhivehiSafe(rasterizer, s6.exitQuestion.dhivehiText, theme, 540),
    boardVisualSpec
      ? renderExplicitVisualSafe(rasterizer, boardVisualSpec, 'question')
      : Promise.resolve(null),
  ]);

  const createThemedSlide = (notes: string): PptxGenJS.Slide => {
    const slide = pptx.addSlide();
    slide.background = { color: hex(theme.bg) };
    slide.addNotes(notes);
    return slide;
  };

  // =========================================================================
  // PPTX SLIDE 1: Title & Learning Intention
  // =========================================================================
  {
    const slide1Notes = `${s1.speakerNotes}\n\nLesson Seed: ${deck.seed}`;
    const slide = createThemedSlide(slide1Notes);

    // Left vertical marine/cobalt accent bar
    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: 0.24,
      h: SLIDE_H,
      fill: { color: hex(theme.accent) },
      line: { type: 'none' },
    });

    const topMeta = s1.schoolName
      ? `${s1.schoolName}  ·  ${s1.subtitle}`
      : s1.subtitle;
    slide.addText(topMeta, {
      x: 0.85,
      y: 0.55,
      w: 11.6,
      h: 0.4,
      fontFace: FONT_FACE,
      fontSize: 15,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(s1.title, {
      x: 0.85,
      y: 1.02,
      w: 11.6,
      h: 1.1,
      fontFace: FONT_FACE,
      fontSize: 38,
      bold: true,
      color: hex(theme.ink),
      margin: 0,
      valign: 'top',
    });

    // Learning Intention callout panel
    slide.addShape('roundRect', {
      x: 0.85,
      y: 2.25,
      w: 11.6,
      h: 1.55,
      rectRadius: 0.08,
      fill: { color: hex(theme.surfaceAlt) },
      line: { color: hex(theme.accent), pt: 1.25 },
    });

    slide.addText('Learning Intention', {
      x: 1.15,
      y: 2.4,
      w: 11.0,
      h: 0.32,
      fontFace: FONT_FACE,
      fontSize: 13,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(s1.learningIntention, {
      x: 1.15,
      y: 2.75,
      w: 11.0,
      h: 0.92,
      fontFace: FONT_FACE,
      fontSize: 20,
      bold: true,
      color: hex(theme.ink),
      margin: 0,
      valign: 'top',
    });

    // Success Criteria list
    slide.addText('Success Criteria', {
      x: 0.85,
      y: 4.05,
      w: 11.6,
      h: 0.38,
      fontFace: FONT_FACE,
      fontSize: 16,
      bold: true,
      color: hex(theme.ink),
      margin: 0,
    });

    const criteriaRows = s1.successCriteria.map((criterion) => ({
      text: criterion,
      options: {
        bullet: { code: '2713' },
        fontSize: 16,
        color: hex(theme.ink),
        paraSpaceAfter: 8,
      },
    }));

    slide.addText(criteriaRows, {
      x: 0.95,
      y: 4.48,
      w: 11.4,
      h: 2.35,
      fontFace: FONT_FACE,
      valign: 'top',
      margin: 0,
    });

    addSlideFooter(slide, theme, 1, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDES 2 & 3: Warm-Up Starter (Questions + Answers Revealed)
  // =========================================================================
  for (const revealAnswers of [false, true]) {
    const pptxNum = revealAnswers ? 3 : 2;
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
      y: 1.38,
      w: 12.03,
      h: 0.42,
      fontFace: FONT_FACE,
      fontSize: 16,
      color: hex(theme.inkMuted),
      margin: 0,
    });

    const warmupVisuals = revealAnswers
      ? [warmupImg1A ?? warmupImg1Q, warmupImg2A ?? warmupImg2Q]
      : [warmupImg1Q, warmupImg2Q];
    const warmupDhivehi = [warmupDv1, warmupDv2];

    s2.questions.forEach((q, idx) => {
      const cardX = idx === 0 ? 0.65 : 6.82;
      const cardW = 5.86;
      const cardY = 1.92;
      const cardH = 4.9;

      slide.addShape('roundRect', {
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      slide.addText(`Starter ${idx + 1}`, {
        x: cardX + 0.28,
        y: cardY + 0.2,
        w: cardW - 0.56,
        h: 0.34,
        fontFace: FONT_FACE,
        fontSize: 14,
        bold: true,
        color: hex(theme.accent),
        margin: 0,
      });

      const hasVisual = Boolean(warmupVisuals[idx]);
      const hasDv = Boolean(q.dhivehiText);
      const promptH = hasVisual ? 1.35 : hasDv ? 1.55 : 2.8;

      slide.addText(truncateForSlide(q.prompt, 260), {
        x: cardX + 0.28,
        y: cardY + 0.6,
        w: cardW - 0.56,
        h: promptH,
        fontFace: FONT_FACE,
        fontSize: q.prompt.length > 150 ? 15 : 18,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      if (hasDv) {
        addDhivehiBanner(slide, warmupDhivehi[idx], q.dhivehiText, theme, {
          x: cardX + 0.28,
          y: cardY + 2.2,
          w: cardW - 0.56,
          h: 1.05,
        });
      } else if (warmupVisuals[idx]) {
        addDiagramCard(
          slide,
          theme,
          warmupVisuals[idx]!,
          {
            x: cardX + 0.28,
            y: cardY + 2.02,
            w: cardW - 0.56,
            h: revealAnswers ? 1.68 : 2.45,
          },
          q.visual?.alt ?? `Starter ${idx + 1} diagram`,
        );
      }

      if (revealAnswers) {
        slide.addShape('roundRect', {
          x: cardX + 0.28,
          y: cardY + cardH - 1.06,
          w: cardW - 0.56,
          h: 0.84,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.2 },
        });

        slide.addText(`Answer: ${truncateForSlide(q.answer, 140)}`, {
          x: cardX + 0.42,
          y: cardY + cardH - 0.98,
          w: cardW - 0.84,
          h: 0.68,
          fontFace: FONT_FACE,
          fontSize: q.answer.length > 70 ? 14 : 16,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      }
    });

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDES 4 & 5: Concept & Worked Example ("I Do") — Problem + Solution
  // =========================================================================
  for (const showSolution of [false, true]) {
    const pptxNum = showSolution ? 5 : 4;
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
      // Two-column projector layout: Left = Diagram + Prompt, Right = Thinking / Solution
      slide.addText(truncateForSlide(s3.prompt, 320), {
        x: 0.65,
        y: 1.4,
        w: 6.1,
        h: 1.45,
        fontFace: FONT_FACE,
        fontSize: s3.prompt.length > 180 ? 16 : 19,
        bold: true,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      addDiagramCard(
        slide,
        theme,
        visualImg,
        { x: 0.65, y: 2.95, w: 6.1, h: 3.85 },
        s3.question.visual?.alt ?? 'Worked example diagram',
      );

      // Right column panel
      slide.addShape('roundRect', {
        x: 7.05,
        y: 1.4,
        w: 5.63,
        h: 5.4,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      if (!showSolution) {
        slide.addText('Watch & Listen (I Do)', {
          x: 7.35,
          y: 1.65,
          w: 5.03,
          h: 0.42,
          fontFace: FONT_FACE,
          fontSize: 18,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        slide.addText(
          '1. What information is given in the diagram?\n\n2. Which strategy or place-value rule fits best?\n\n3. Advance to the next slide to step through the solution.',
          {
            x: 7.35,
            y: 2.25,
            w: 5.03,
            h: 3.6,
            fontFace: FONT_FACE,
            fontSize: 17,
            color: hex(theme.inkMuted),
            valign: 'top',
            margin: 0,
          },
        );
      } else {
        slide.addText('Step-by-Step Solution', {
          x: 7.35,
          y: 1.62,
          w: 5.03,
          h: 0.4,
          fontFace: FONT_FACE,
          fontSize: 17,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        const stepTextRuns = s3.steps.slice(0, 5).map((step, i) => ({
          text: `Step ${i + 1}: ${step}`,
          options: {
            fontSize: s3.steps.length >= 4 ? 14 : 16,
            color: hex(theme.ink),
            paraSpaceAfter: 10,
            breakLine: true,
          },
        }));

        slide.addText(stepTextRuns, {
          x: 7.35,
          y: 2.1,
          w: 5.03,
          h: 3.35,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        // Highlighted final answer box
        slide.addShape('roundRect', {
          x: 7.3,
          y: 5.62,
          w: 5.13,
          h: 0.96,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.5 },
        });
        slide.addText(`Answer: ${truncateForSlide(s3.question.answer, 140)}`, {
          x: 7.48,
          y: 5.7,
          w: 4.78,
          h: 0.8,
          fontFace: FONT_FACE,
          fontSize: s3.question.answer.length > 75 ? 14 : 17,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      }
    } else {
      // Single/split text-forward layout (for outcomes without SVG visuals)
      slide.addShape('roundRect', {
        x: 0.65,
        y: 1.45,
        w: 12.03,
        h: s3.question.dhivehiText ? 2.15 : 1.75,
        rectRadius: 0.08,
        fill: { color: hex(theme.surfaceAlt) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      slide.addText(truncateForSlide(s3.prompt, 340), {
        x: 0.95,
        y: 1.62,
        w: 11.43,
        h: s3.question.dhivehiText ? 0.9 : 1.4,
        fontFace: FONT_FACE,
        fontSize: s3.prompt.length > 180 ? 18 : 22,
        bold: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });

      if (s3.question.dhivehiText) {
        addDhivehiBanner(slide, idoDv, s3.question.dhivehiText, theme, {
          x: 0.95,
          y: 2.58,
          w: 11.43,
          h: 0.88,
        });
      }

      if (showSolution) {
        const yTop = s3.question.dhivehiText ? 3.85 : 3.45;
        const stepRuns = s3.steps.slice(0, 5).map((step, i) => ({
          text: `Step ${i + 1}: ${step}`,
          options: {
            fontSize: 17,
            color: hex(theme.ink),
            paraSpaceAfter: 9,
            breakLine: true,
          },
        }));

        slide.addText(stepRuns, {
          x: 0.75,
          y: yTop,
          w: 11.8,
          h: 1.85,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        slide.addShape('roundRect', {
          x: 0.65,
          y: 5.82,
          w: 12.03,
          h: 0.96,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.5 },
        });
        slide.addText(`Final Answer: ${truncateForSlide(s3.question.answer, 180)}`, {
          x: 0.95,
          y: 5.9,
          w: 11.43,
          h: 0.8,
          fontFace: FONT_FACE,
          fontSize: 19,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      } else {
        slide.addText(
          'Model your thinking aloud on the board before revealing the worked steps on the next slide.',
          {
            x: 0.65,
            y: 4.1,
            w: 12.03,
            h: 0.8,
            fontFace: FONT_FACE,
            fontSize: 18,
            italic: true,
            color: hex(theme.inkMuted),
            align: 'center',
          },
        );
      }
    }

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDES 6 & 7: Guided Practice ("We Do") — Problem + Solution
  // =========================================================================
  for (const showSolution of [false, true]) {
    const pptxNum = showSolution ? 7 : 6;
    const s4Notes = matchedLab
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
        y: 1.4,
        w: 6.1,
        h: 1.45,
        fontFace: FONT_FACE,
        fontSize: s4.prompt.length > 180 ? 16 : 19,
        bold: true,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      addDiagramCard(
        slide,
        theme,
        visualImg,
        { x: 0.65, y: 2.95, w: 6.1, h: 3.85 },
        s4.question.visual?.alt ?? 'Guided practice diagram',
      );

      slide.addShape('roundRect', {
        x: 7.05,
        y: 1.4,
        w: 5.63,
        h: 5.4,
        rectRadius: 0.08,
        fill: { color: hex(theme.surface) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      if (!showSolution) {
        slide.addText('Let’s Solve Together', {
          x: 7.35,
          y: 1.65,
          w: 5.03,
          h: 0.42,
          fontFace: FONT_FACE,
          fontSize: 19,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });
        slide.addText(
          '• Turn and talk: What is our first step?\n\n• Volunteer explains the calculation aloud.\n\n• Class agrees on the answer before checking.',
          {
            x: 7.35,
            y: 2.25,
            w: 5.03,
            h: 3.4,
            fontFace: FONT_FACE,
            fontSize: 17,
            color: hex(theme.inkMuted),
            valign: 'top',
            margin: 0,
          },
        );
      } else {
        slide.addText('Guided Solution', {
          x: 7.35,
          y: 1.62,
          w: 5.03,
          h: 0.4,
          fontFace: FONT_FACE,
          fontSize: 17,
          bold: true,
          color: hex(theme.accent),
          margin: 0,
        });

        const stepRuns = s4.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}. ${step}`,
          options: {
            fontSize: s4.steps.length >= 4 ? 14 : 16,
            color: hex(theme.ink),
            paraSpaceAfter: 9,
            breakLine: true,
          },
        }));
        slide.addText(stepRuns, {
          x: 7.35,
          y: 2.1,
          w: 5.03,
          h: 3.35,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        slide.addShape('roundRect', {
          x: 7.3,
          y: 5.62,
          w: 5.13,
          h: 0.96,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.5 },
        });
        slide.addText(`Answer: ${truncateForSlide(s4.question.answer, 140)}`, {
          x: 7.48,
          y: 5.7,
          w: 4.78,
          h: 0.8,
          fontFace: FONT_FACE,
          fontSize: s4.question.answer.length > 75 ? 14 : 17,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      }
    } else {
      slide.addShape('roundRect', {
        x: 0.65,
        y: 1.45,
        w: 12.03,
        h: s4.question.dhivehiText ? 2.15 : 1.85,
        rectRadius: 0.08,
        fill: { color: hex(theme.surfaceAlt) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      slide.addText(truncateForSlide(s4.prompt, 340), {
        x: 0.95,
        y: 1.62,
        w: 11.43,
        h: s4.question.dhivehiText ? 0.9 : 1.5,
        fontFace: FONT_FACE,
        fontSize: s4.prompt.length > 180 ? 18 : 22,
        bold: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });

      if (s4.question.dhivehiText) {
        addDhivehiBanner(slide, wedoDv, s4.question.dhivehiText, theme, {
          x: 0.95,
          y: 2.58,
          w: 11.43,
          h: 0.88,
        });
      }

      if (showSolution) {
        const yTop = s4.question.dhivehiText ? 3.85 : 3.55;
        const stepRuns = s4.steps.slice(0, 5).map((step, i) => ({
          text: `${i + 1}. ${step}`,
          options: {
            fontSize: 17,
            color: hex(theme.ink),
            paraSpaceAfter: 9,
            breakLine: true,
          },
        }));
        slide.addText(stepRuns, {
          x: 0.75,
          y: yTop,
          w: 11.8,
          h: 1.8,
          fontFace: FONT_FACE,
          valign: 'top',
          margin: 0,
        });

        slide.addShape('roundRect', {
          x: 0.65,
          y: 5.82,
          w: 12.03,
          h: 0.96,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.5 },
        });
        slide.addText(`Solution: ${truncateForSlide(s4.question.answer, 180)}`, {
          x: 0.95,
          y: 5.9,
          w: 11.43,
          h: 0.8,
          fontFace: FONT_FACE,
          fontSize: 19,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      } else {
        slide.addText(
          'Work through this fresh example together with the class on the whiteboard.',
          {
            x: 0.65,
            y: 4.2,
            w: 12.03,
            h: 0.7,
            fontFace: FONT_FACE,
            fontSize: 18,
            italic: true,
            color: hex(theme.inkMuted),
            align: 'center',
          },
        );
      }
    }

    if (matchedLab) {
      addLiveLabLinkBadge(slide, theme, deck.outcome.code, matchedLab);
    }

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDE 8 (optional): Native Editable/Draggable Board Activity Slide
  // =========================================================================
  if (matchedLab) {
    const boardSlide = pptx.addSlide();
    boardSlide.background = { color: hex(theme.bg) };
    addManipulativeBoardSlide(
      boardSlide,
      theme,
      deck,
      matchedLab,
      boardVisualImg,
      8,
      totalPptxSlides,
    );
  }

  // =========================================================================
  // PPTX SLIDES 8 & 9 (or 9 & 10): Mini-Whiteboard Challenge ("You Do" — 3 Tiers + Answers)
  // =========================================================================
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

  const youDoStartNum = matchedLab ? 9 : 8;
  for (const revealAnswers of [false, true]) {
    const pptxNum = revealAnswers ? youDoStartNum + 1 : youDoStartNum;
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

      slide.addShape('roundRect', {
        x: cardX,
        y: cardY,
        w: cardW,
        h: cardH,
        rectRadius: 0.08,
        fill: { color: hex(col.bg) },
        line: { color: hex(theme.border), pt: 1.2 },
      });

      // Top tier accent stripe
      slide.addShape('rect', {
        x: cardX,
        y: cardY,
        w: cardW,
        h: 0.09,
        fill: { color: hex(col.accent) },
        line: { type: 'none' },
      });

      slide.addText(col.label, {
        x: cardX + 0.22,
        y: cardY + 0.2,
        w: cardW - 0.44,
        h: 0.36,
        fontFace: FONT_FACE,
        fontSize: 16,
        bold: true,
        color: hex(col.accent),
        margin: 0,
      });

      const hasVisual = Boolean(col.img);
      const hasDv = Boolean(col.item.dhivehiText);
      const promptH = hasVisual ? 1.65 : hasDv ? 1.8 : 3.0;

      slide.addText(truncateForSlide(col.item.prompt, 220), {
        x: cardX + 0.22,
        y: cardY + 0.62,
        w: cardW - 0.44,
        h: promptH,
        fontFace: FONT_FACE,
        fontSize: col.item.prompt.length > 140 ? 13 : 15,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      if (hasDv) {
        addDhivehiBanner(slide, col.dv, col.item.dhivehiText, theme, {
          x: cardX + 0.22,
          y: cardY + 2.48,
          w: cardW - 0.44,
          h: 0.98,
        });
      } else if (col.img) {
        addDiagramCard(
          slide,
          theme,
          col.img,
          {
            x: cardX + 0.22,
            y: cardY + 2.34,
            w: cardW - 0.44,
            h: revealAnswers ? 1.42 : 2.3,
          },
          col.item.visual?.alt ?? `${col.label} diagram`,
        );
      }

      if (revealAnswers) {
        slide.addShape('roundRect', {
          x: cardX + 0.2,
          y: cardY + cardH - 1.02,
          w: cardW - 0.4,
          h: 0.82,
          rectRadius: 0.06,
          fill: { color: hex(theme.answerBg) },
          line: { color: hex(theme.answerBorder), pt: 1.2 },
        });
        slide.addText(truncateForSlide(col.item.answer, 110), {
          x: cardX + 0.3,
          y: cardY + cardH - 0.96,
          w: cardW - 0.6,
          h: 0.7,
          fontFace: FONT_FACE,
          fontSize: col.item.answer.length > 60 ? 12 : 14,
          bold: true,
          color: hex(theme.answerInk),
          valign: 'middle',
          margin: 0,
        });
      }
    });

    addSlideFooter(slide, theme, pptxNum, totalPptxSlides);
  }

  // =========================================================================
  // PPTX SLIDE 10 (or 11): Exit Ticket & NIE Reflection
  // =========================================================================
  {
    const slide = createThemedSlide(s6.speakerNotes);
    addSlideHeader(
      slide,
      theme,
      deck,
      s6.phaseLabel,
      s6.title,
      'Check for Understanding',
    );

    // Left: Exit Ticket card
    slide.addShape('roundRect', {
      x: 0.65,
      y: 1.48,
      w: 6.1,
      h: 5.3,
      rectRadius: 0.08,
      fill: { color: hex(theme.surface) },
      line: { color: hex(theme.border), pt: 1.2 },
    });

    slide.addText('Quick Exit Ticket', {
      x: 0.95,
      y: 1.72,
      w: 5.5,
      h: 0.4,
      fontFace: FONT_FACE,
      fontSize: 18,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(truncateForSlide(s6.prompt, 280), {
      x: 0.95,
      y: 2.22,
      w: 5.5,
      h: exitImgQ ? 1.6 : s6.exitQuestion.dhivehiText ? 1.9 : 3.8,
      fontFace: FONT_FACE,
      fontSize: s6.prompt.length > 160 ? 16 : 20,
      color: hex(theme.ink),
      valign: 'top',
      margin: 0,
    });

    if (s6.exitQuestion.dhivehiText) {
      addDhivehiBanner(slide, exitDv, s6.exitQuestion.dhivehiText, theme, {
        x: 0.95,
        y: 4.35,
        w: 5.5,
        h: 1.15,
      });
    } else if (exitImgQ) {
      addDiagramCard(
        slide,
        theme,
        exitImgQ,
        { x: 0.95, y: 3.92, w: 5.5, h: 2.55 },
        s6.exitQuestion.visual?.alt ?? 'Exit ticket diagram',
      );
    }

    // Right: NIE Reflection starters
    slide.addShape('roundRect', {
      x: 7.05,
      y: 1.48,
      w: 5.63,
      h: 5.3,
      rectRadius: 0.08,
      fill: { color: hex(theme.surfaceAlt) },
      line: { color: hex(theme.accent), pt: 1.2 },
    });

    slide.addText('NIE Lesson Reflection', {
      x: 7.35,
      y: 1.72,
      w: 5.03,
      h: 0.4,
      fontFace: FONT_FACE,
      fontSize: 18,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    s6.reflectionStarters.forEach((starter, idx) => {
      const boxY = 2.35 + idx * 1.38;
      slide.addShape('roundRect', {
        x: 7.35,
        y: boxY,
        w: 5.03,
        h: 1.12,
        rectRadius: 0.06,
        fill: { color: hex(theme.bg) },
        line: { color: hex(theme.border), pt: 1 },
      });

      slide.addText(starter, {
        x: 7.55,
        y: boxY + 0.14,
        w: 4.63,
        h: 0.84,
        fontFace: FONT_FACE,
        fontSize: 16,
        italic: true,
        color: hex(theme.ink),
        valign: 'middle',
        margin: 0,
      });
    });

    addSlideFooter(slide, theme, totalPptxSlides, totalPptxSlides);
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
