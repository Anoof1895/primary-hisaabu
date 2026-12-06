import PptxGenJS from 'pptxgenjs';
import { createElement } from 'react';
import {
  CryptarithmBoardSVG,
  OddOneOutCardsSVG,
  ProgressiveRiddleSVG,
} from '../components/puzzles/ProjectorQuizSvgs';
import {
  migrateSlideThemeId,
  SLIDE_THEMES,
  type SlideThemeId,
  type SlideThemeSpec,
} from './lessonDeck';
import { sanitizeFilenameSegment } from './markbookExport';
import type {
  ProjectorQuizRound,
  ProjectorQuizSession,
} from './projectorQuiz';
import {
  defaultBrowserRasterizer,
  type PptxRasterizer,
  type RasterizedImage,
} from './svgToPng';
import type { SheetFontFamily } from './types';

export interface QuizPptxExportOptions {
  themeId: SlideThemeId;
  fontFamily?: SheetFontFamily;
  schoolName?: string;
  showOutcomeAndPoints?: boolean;
  rasterizer?: PptxRasterizer;
}

const SLIDE_H = 7.5;

const SHEET_FONT_PPTX_FACE: Record<SheetFontFamily, string> = {
  'ibm-plex': 'IBM Plex Sans',
  andika: 'Andika',
  lexend: 'Lexend',
  nunito: 'Nunito',
  arial: 'Arial',
  'times-new-roman': 'Times New Roman',
  'source-serif': 'Georgia',
};

export function getQuizFontPptxFace(fontFamily?: SheetFontFamily): string {
  if (!fontFamily) return 'IBM Plex Sans';
  return SHEET_FONT_PPTX_FACE[fontFamily] ?? 'IBM Plex Sans';
}

function hex(color: string): string {
  return color.replace(/^#/, '').toUpperCase();
}

/**
 * Builds a clean OS-safe PowerPoint filename: `<Grade>_U<N>_<Unit>_Quiz.pptx`
 * (e.g. `G4_U3_Fractions_Quiz.pptx`).
 */
export function buildQuizPptxFilename(quiz: ProjectorQuizSession): string {
  const unitSlug = sanitizeFilenameSegment(quiz.unit.title, 'Unit');
  return `G${quiz.grade}_U${quiz.unit.unitNumber}_${unitSlug}_Quiz.pptx`;
}

interface BoxRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function fitImageBox(
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  aspectRatio: number,
): BoxRect {
  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 1.6;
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

function addQuizSlideHeader(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  fontFace: string,
  metaLeft: string,
  title: string,
  metaRight?: string,
): void {
  slide.addShape('ellipse', {
    x: 0.65,
    y: 0.35,
    w: 0.11,
    h: 0.11,
    fill: { color: hex(theme.accent) },
    line: { type: 'none' },
  });

  slide.addText(metaLeft, {
    x: 0.84,
    y: 0.24,
    w: 8.2,
    h: 0.34,
    fontFace,
    fontSize: 12,
    bold: true,
    color: hex(theme.accent),
    margin: 0,
  });

  if (metaRight) {
    slide.addText(metaRight, {
      x: 9.1,
      y: 0.24,
      w: 3.58,
      h: 0.34,
      fontFace,
      fontSize: 12,
      bold: true,
      color: hex(theme.inkMuted),
      align: 'right',
      margin: 0,
    });
  }

  slide.addText(title, {
    x: 0.65,
    y: 0.57,
    w: 12.03,
    h: 0.54,
    fontFace,
    fontSize: 26,
    bold: true,
    color: hex(theme.ink),
    margin: 0,
  });

  slide.addShape('line', {
    x: 0.65,
    y: 1.2,
    w: 12.03,
    h: 0,
    line: { color: hex(theme.border), pt: 1 },
  });
}

function addQuizAnswerBand(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  fontFace: string,
  box: BoxRect,
  text: string,
  fontSize: number,
  align: 'left' | 'center' = 'left',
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
    x: box.x + 0.28,
    y: box.y + 0.08,
    w: box.w - 0.44,
    h: box.h - 0.16,
    fontFace,
    fontSize,
    bold: true,
    color: hex(theme.answerInk),
    align,
    valign: 'middle',
    margin: 0,
  });
}

function addCleanSlideNumber(
  slide: PptxGenJS.Slide,
  theme: SlideThemeSpec,
  fontFace: string,
  slideIdx: number,
  totalSlides: number,
): void {
  slide.addText(`${slideIdx} / ${totalSlides}`, {
    x: 11.4,
    y: 7.04,
    w: 1.28,
    h: 0.3,
    fontFace,
    fontSize: 10,
    bold: true,
    color: hex(theme.inkMuted),
    align: 'right',
    margin: 0,
  });
}

function buildRoundNotes(
  round: ProjectorQuizRound,
  quiz: ProjectorQuizSession,
): string {
  const outcome = quiz.coveredOutcomes.find(
    (o) => o.code === round.outcomeCode,
  );
  const indicators = outcome
    ? outcome.indicators.map((i) => `${i.code}: ${i.text}`).join('\n  - ')
    : '';

  let answerSummary = '';
  let stepsSummary = '';

  switch (round.kind) {
    case 'visual-challenge':
    case 'mental-sprint':
      answerSummary = round.answer;
      stepsSummary = round.workingSteps.join('\n• ');
      break;
    case 'cryptarithm':
      answerSummary = `${round.cryptarithm.answer} (${round.cryptarithm.icons
        .map((ic, i) => `${ic} = ${round.cryptarithm.iconValues[i]}`)
        .join(', ')})`;
      stepsSummary = round.cryptarithm.steps.join('\n• ');
      break;
    case 'progressive-riddle':
      answerSummary = round.riddle.answer;
      stepsSummary = `${round.riddle.explanation}\nClue 1 (3 pts): ${round.riddle.clues[0]}\nClue 2 (2 pts): ${round.riddle.clues[1]}\nClue 3 (1 pt): ${round.riddle.clues[2]}`;
      break;
    case 'odd-one-out': {
      const imp = round.oddOneOut.cards[round.oddOneOut.impostorIndex];
      answerSummary = `Card ${imp.letter} (${imp.text})`;
      stepsSummary = `${round.oddOneOut.ruleSummary}\n• Why ${imp.letter} is the impostor: ${round.oddOneOut.impostorReason}`;
      break;
    }
  }

  return [
    `Round ${round.roundNumber} (${round.badgeLabel}) — ${round.outcomeCode}: ${round.outcomeTitle}`,
    `Answer: ${answerSummary}`,
    stepsSummary ? `Working / Reasoning:\n• ${stepsSummary}` : '',
    indicators ? `NIE Indicators:\n  - ${indicators}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

const TIER_LABEL = {
  support: 'Support',
  core: 'Core',
  challenge: 'Challenge',
} as const;

/**
 * Generates an editable 16:9 PowerPoint (.pptx) ArrayBuffer for the active
 * Whole-Class Unit Quiz Show with 100% editorial parity across all 4 Studio Themes:
 * - Slide 1: Asymmetric Editorial Cover (ZERO branding / ZERO seed clutter on visible slides)
 * - Rounds 1..N: Borderless Question Slide + Answer Reveal Slide pairs with 3× DPI SVGs
 * - Final Slide: NIE Outcome & Indicator Coverage Summary
 * - Teacher Speaker Notes on every slide with answers, reasoning, and NIE indicators.
 */
export async function generateQuizPptxBuffer(
  quiz: ProjectorQuizSession,
  options: QuizPptxExportOptions,
): Promise<ArrayBuffer> {
  const theme = SLIDE_THEMES[migrateSlideThemeId(options.themeId)];
  const fontFace = getQuizFontPptxFace(options.fontFamily);
  const showOutcomeAndPoints = options.showOutcomeAndPoints ?? true;
  const rasterizer = options.rasterizer ?? defaultBrowserRasterizer;

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = `Grade ${quiz.grade} ${quiz.unitTitle} — Whole-Class Quiz Show`;
  pptx.subject = `NIE Key Stage 2 · Grade ${quiz.grade} · ${quiz.unit.codeRangeLabel}`;

  // Total slides: 1 (Title) + 2 * roundCount (Question + Answer pairs) + 1 (Indicator Summary)
  const totalSlides = 2 + quiz.rounds.length * 2;
  let slideCounter = 0;

  const rasterizeCustom = async (
    element: React.ReactElement,
  ): Promise<RasterizedImage | null> => {
    if (rasterizer.rasterizeElement) {
      try {
        return await rasterizer.rasterizeElement(element, {
          scale: 3,
          backgroundColor: theme.bg,
          paddingPx: 8,
        });
      } catch {
        return null;
      }
    }
    return null;
  };

  // -------------------------------------------------------------------------
  // SLIDE 1: Asymmetric Editorial Cover (Zero branding/seed clutter on visible slide)
  // -------------------------------------------------------------------------
  {
    slideCounter += 1;
    const slide = pptx.addSlide();
    slide.background = { color: hex(theme.bg) };

    const spineW = 4.25;
    slide.addShape('rect', {
      x: 0,
      y: 0,
      w: spineW,
      h: SLIDE_H,
      fill: { color: hex(theme.coverBg) },
      line: { type: 'none' },
    });

    // Subtle architectural hairlines on cover spine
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
      y: 0.74,
      w: 0.45,
      h: 0.05,
      fill: { color: hex(theme.coverAccent) },
      line: { type: 'none' },
    });

    slide.addText(
      `Grade ${quiz.grade}  ·  ${TIER_LABEL[quiz.tier]} Tier`,
      {
        x: 1.12,
        y: 0.6,
        w: 2.85,
        h: 0.34,
        fontFace,
        fontSize: 12.5,
        bold: true,
        color: hex(theme.coverAccent),
        margin: 0,
      },
    );

    slide.addText(`${quiz.unitTitle}\nWhole-Class Quiz Show`, {
      x: 0.55,
      y: 1.38,
      w: 3.35,
      h: 3.8,
      fontFace,
      fontSize: 31,
      bold: true,
      color: hex(theme.coverInk),
      valign: 'top',
      margin: 0,
    });

    slide.addText(
      options.schoolName?.trim()
        ? `${options.schoolName.trim()}  ·  Mathematics`
        : `${quiz.rounds.length} Rounds  ·  ${quiz.coveredOutcomes.length} NIE Outcomes`,
      {
        x: 0.55,
        y: 6.42,
        w: 3.35,
        h: 0.45,
        fontFace,
        fontSize: 11.5,
        color: hex(theme.coverInkMuted),
        margin: 0,
      },
    );

    // Right Open Editorial Stage
    const rightX = 4.82;
    const rightW = 7.85;

    slide.addShape('rect', {
      x: rightX,
      y: 0.92,
      w: 0.07,
      h: 0.88,
      fill: { color: hex(theme.accent) },
      line: { type: 'none' },
    });

    slide.addText('How to Play', {
      x: rightX + 0.28,
      y: 0.88,
      w: rightW - 0.3,
      h: 0.36,
      fontFace,
      fontSize: 14,
      bold: true,
      color: hex(theme.accent),
      margin: 0,
    });

    slide.addText(
      `${quiz.rounds.length} Interactive Rounds covering ${quiz.coveredOutcomes.length} NIE Outcomes`,
      {
        x: rightX + 0.28,
        y: 1.26,
        w: rightW - 0.3,
        h: 0.55,
        fontFace,
        fontSize: 21,
        bold: true,
        color: hex(theme.ink),
        margin: 0,
      },
    );

    slide.addShape('line', {
      x: rightX,
      y: 2.18,
      w: rightW,
      h: 0,
      line: { color: hex(theme.border), pt: 1 },
    });

    const rules = [
      'Discuss in table teams and write your answer clearly on mini-whiteboards.',
      'Mental Sprints = 1 pt  ·  Visual Challenges & Odd One Out = 2 pts  ·  Cryptarithm Finale = 3 pts.',
      'Progressive-Clue "Who Am I?" Riddles award 3 pts on Clue 1, 2 pts on Clue 2, or 1 pt on Clue 3.',
      'On Odd One Out rounds, teams must justify why their chosen card does not belong.',
    ];

    const ruleRuns: PptxGenJS.TextProps[] = [];
    rules.forEach((rule, idx) => {
      ruleRuns.push({
        text: `${idx + 1}.  `,
        options: { fontSize: 16, bold: true, color: hex(theme.accent) },
      });
      ruleRuns.push({
        text: rule,
        options: {
          fontSize: 16,
          color: hex(theme.ink),
          paraSpaceAfter: 14,
          breakLine: idx < rules.length - 1,
        },
      });
    });

    slide.addText(ruleRuns, {
      x: rightX,
      y: 2.52,
      w: rightW,
      h: 3.9,
      fontFace,
      valign: 'top',
      margin: 0,
    });

    addCleanSlideNumber(slide, theme, fontFace, slideCounter, totalSlides);

    slide.addNotes(
      `Teacher Facilitator Deck — Grade ${quiz.grade} ${quiz.unitTitle}\n` +
        `Tier: ${TIER_LABEL[quiz.tier]} | Rounds: ${quiz.rounds.length} | Reference Code: ${quiz.seed}\n` +
        `Covered Outcomes: ${quiz.coveredOutcomes.map((o) => o.code).join(', ')}`,
    );
  }

  // -------------------------------------------------------------------------
  // ROUNDS 1..N: Question Slide + Answer Reveal Slide Pairs
  // -------------------------------------------------------------------------
  for (const round of quiz.rounds) {
    const notesText = buildRoundNotes(round, quiz);
    const metaBase = showOutcomeAndPoints
      ? `Round ${round.roundNumber} of ${quiz.rounds.length}  ·  ${round.badgeLabel}  ·  ${round.outcomeCode}`
      : `Round ${round.roundNumber} of ${quiz.rounds.length}  ·  ${round.badgeLabel}`;

    // ----- QUESTION SLIDE -----
    slideCounter += 1;
    const qSlide = pptx.addSlide();
    qSlide.background = { color: hex(theme.bg) };
    addQuizSlideHeader(
      qSlide,
      theme,
      fontFace,
      metaBase,
      round.title,
      showOutcomeAndPoints
        ? `${round.points} ${round.points === 1 ? 'Point' : 'Points'}`
        : undefined,
    );

    // ----- ANSWER SLIDE -----
    slideCounter += 1;
    const aSlide = pptx.addSlide();
    aSlide.background = { color: hex(theme.bg) };
    addQuizSlideHeader(
      aSlide,
      theme,
      fontFace,
      metaBase,
      `${round.title} — Answer Reveal`,
      'Answer Revealed',
    );

    if (round.kind === 'visual-challenge') {
      const qImg = await rasterizer.rasterizeVisual(round.visual, 'question', {
        scale: 3,
        backgroundColor: theme.diagramBg,
        paddingPx: 10,
      });
      const aImg = await rasterizer.rasterizeVisual(round.visual, 'answer', {
        scale: 3,
        backgroundColor: theme.diagramBg,
        paddingPx: 10,
      });
      const dhivehiImg = round.dhivehiText
        ? await rasterizer.rasterizeDhivehi(round.dhivehiText, {
            textColor: theme.ink,
            backgroundColor: theme.surfaceAlt,
            borderColor: theme.border,
            maxWidthPx: 540,
            fontSizePx: 28,
            scale: 3,
          })
        : null;

      // Question slide: open left typography + elevated floating light-paper visual frame on right
      qSlide.addText(round.prompt, {
        x: 0.65,
        y: 1.56,
        w: 5.7,
        h: dhivehiImg ? 3.1 : 4.8,
        fontFace,
        fontSize: round.prompt.length > 150 ? 19 : 23,
        bold: true,
        color: hex(theme.ink),
        valign: 'top',
        margin: 0,
      });

      if (dhivehiImg) {
        const dBox = fitImageBox(0.65, 4.95, 5.6, 1.35, dhivehiImg.aspectRatio);
        qSlide.addImage({ data: dhivehiImg.dataUrl, ...dBox });
      }

      qSlide.addShape('roundRect', {
        x: 6.68,
        y: 1.48,
        w: 6.0,
        h: 5.2,
        rectRadius: 0.14,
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
      if (qImg) {
        const box = fitImageBox(6.88, 1.68, 5.6, 4.8, qImg.aspectRatio);
        qSlide.addImage({ data: qImg.dataUrl, ...box });
      }

      // Answer slide: left Answer band + open working steps, right mode="answer" floating visual plate
      addQuizAnswerBand(
        aSlide,
        theme,
        fontFace,
        { x: 0.65, y: 1.5, w: 5.72, h: 1.22 },
        `Answer: ${round.answer}`,
        round.answer.length > 48 ? 17.5 : 21.5,
      );

      aSlide.addShape('line', {
        x: 0.65,
        y: 2.98,
        w: 5.72,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      aSlide.addText(
        round.workingSteps
          .slice(0, 4)
          .map((s, idx) => `${idx + 1}.  ${s}`)
          .join('\n'),
        {
          x: 0.65,
          y: 3.18,
          w: 5.72,
          h: 3.45,
          fontFace,
          fontSize: 15.5,
          color: hex(theme.ink),
          paraSpaceAfter: 10,
          valign: 'top',
          margin: 0,
        },
      );

      aSlide.addShape('roundRect', {
        x: 6.68,
        y: 1.48,
        w: 6.0,
        h: 5.2,
        rectRadius: 0.14,
        fill: { color: hex(theme.diagramBg) },
        line: { color: hex(theme.answerBorder), pt: 1.6 },
        shadow: {
          type: 'outer',
          blur: 8,
          offset: 3,
          angle: 90,
          opacity: theme.isDark ? 0.35 : 0.1,
          color: '000000',
        },
      });
      if (aImg) {
        const box = fitImageBox(6.88, 1.68, 5.6, 4.8, aImg.aspectRatio);
        aSlide.addImage({ data: aImg.dataUrl, ...box });
      }
    } else if (round.kind === 'mental-sprint') {
      const dhivehiImg = round.dhivehiText
        ? await rasterizer.rasterizeDhivehi(round.dhivehiText, {
            textColor: theme.ink,
            backgroundColor: theme.surfaceAlt,
            borderColor: theme.border,
            maxWidthPx: 760,
            fontSizePx: 30,
            scale: 3,
          })
        : null;

      // Question slide: Open centered display typography (ZERO dead bordered gray box!)
      qSlide.addShape('rect', {
        x: 5.85,
        y: 1.92,
        w: 1.63,
        h: 0.05,
        fill: { color: hex(theme.accent) },
        line: { type: 'none' },
      });

      qSlide.addText(round.prompt, {
        x: 1.0,
        y: 2.18,
        w: 11.33,
        h: dhivehiImg ? 2.6 : 3.7,
        fontFace,
        fontSize: round.prompt.length > 140 ? 24 : round.prompt.length > 80 ? 30 : 36,
        bold: true,
        color: hex(theme.ink),
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      if (dhivehiImg) {
        const dBox = fitImageBox(2.0, 5.05, 9.3, 1.4, dhivehiImg.aspectRatio);
        qSlide.addImage({ data: dhivehiImg.dataUrl, ...dBox });
      }

      // Answer slide: bold left-accented Answer Band + clean open working steps
      addQuizAnswerBand(
        aSlide,
        theme,
        fontFace,
        { x: 0.85, y: 1.56, w: 11.63, h: 1.5 },
        `Answer: ${round.answer}`,
        round.answer.length > 52 ? 23 : 30,
        'left',
      );

      aSlide.addShape('line', {
        x: 0.85,
        y: 3.36,
        w: 11.63,
        h: 0,
        line: { color: hex(theme.border), pt: 1 },
      });

      aSlide.addText(
        round.workingSteps
          .slice(0, 4)
          .map((s, idx) => `${idx + 1}.  ${s}`)
          .join('\n'),
        {
          x: 0.85,
          y: 3.62,
          w: 11.63,
          h: 2.9,
          fontFace,
          fontSize: 17.5,
          color: hex(theme.ink),
          paraSpaceAfter: 11,
          valign: 'top',
          margin: 0,
        },
      );
    } else if (round.kind === 'odd-one-out') {
      const qImg = await rasterizeCustom(
        createElement(OddOneOutCardsSVG, {
          spec: round.oddOneOut,
          mode: 'question',
          theme,
        }),
      );
      const aImg = await rasterizeCustom(
        createElement(OddOneOutCardsSVG, {
          spec: round.oddOneOut,
          mode: 'answer',
          theme,
        }),
      );

      qSlide.addText(round.oddOneOut.prompt, {
        x: 0.65,
        y: 1.38,
        w: 12.03,
        h: 0.65,
        fontFace,
        fontSize: 18,
        bold: true,
        color: hex(theme.ink),
        margin: 0,
      });

      if (qImg) {
        const box = fitImageBox(0.85, 2.15, 11.63, 4.65, qImg.aspectRatio);
        qSlide.addImage({ data: qImg.dataUrl, ...box });
      } else {
        round.oddOneOut.cards.forEach((card, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          qSlide.addText(`${card.letter}.  ${card.text}`, {
            shape: 'roundRect',
            x: 0.85 + col * 5.95,
            y: 2.2 + row * 2.25,
            w: 5.65,
            h: 2.0,
            rectRadius: 0.12,
            fill: { color: hex(theme.surface) },
            line: { type: 'none' },
            fontFace,
            fontSize: 22,
            bold: true,
            color: hex(theme.ink),
            align: 'center',
            valign: 'middle',
          });
        });
      }

      if (aImg) {
        const box = fitImageBox(0.85, 1.38, 11.63, 3.7, aImg.aspectRatio);
        aSlide.addImage({ data: aImg.dataUrl, ...box });
      }
      const imp = round.oddOneOut.cards[round.oddOneOut.impostorIndex];
      addQuizAnswerBand(
        aSlide,
        theme,
        fontFace,
        { x: 0.85, y: 5.26, w: 11.63, h: 1.45 },
        `Impostor: Card ${imp.letter} (${imp.text})\n${round.oddOneOut.ruleSummary} ${round.oddOneOut.impostorReason}`,
        15.5,
      );
    } else if (round.kind === 'progressive-riddle') {
      const qImg = await rasterizeCustom(
        createElement(ProgressiveRiddleSVG, {
          riddle: round.riddle,
          mode: 'question',
          theme,
        }),
      );
      const aImg = await rasterizeCustom(
        createElement(ProgressiveRiddleSVG, {
          riddle: round.riddle,
          mode: 'answer',
          theme,
        }),
      );

      if (qImg) {
        const box = fitImageBox(0.85, 1.45, 11.63, 5.2, qImg.aspectRatio);
        qSlide.addImage({ data: qImg.dataUrl, ...box });
      } else {
        round.riddle.clues.forEach((clue, idx) => {
          const pts = round.riddle.pointScale[idx];
          const y = 1.65 + idx * 1.6;
          qSlide.addText(`Clue ${idx + 1} (${pts} ${pts === 1 ? 'pt' : 'pts'}):  ${clue}`, {
            x: 0.85,
            y,
            w: 11.63,
            h: 1.25,
            fontFace,
            fontSize: 19,
            bold: true,
            color: hex(theme.ink),
            valign: 'middle',
            margin: 0,
          });
          if (idx < 2) {
            qSlide.addShape('line', {
              x: 0.85,
              y: y + 1.4,
              w: 11.63,
              h: 0,
              line: { color: hex(theme.border), pt: 1 },
            });
          }
        });
      }

      if (aImg) {
        const box = fitImageBox(0.85, 1.4, 11.63, 5.35, aImg.aspectRatio);
        aSlide.addImage({ data: aImg.dataUrl, ...box });
      } else {
        addQuizAnswerBand(
          aSlide,
          theme,
          fontFace,
          { x: 0.85, y: 2.3, w: 11.63, h: 2.2 },
          `Answer: ${round.riddle.answer}\n${round.riddle.explanation}`,
          22,
        );
      }
    } else if (round.kind === 'cryptarithm') {
      const qImg = await rasterizeCustom(
        createElement(CryptarithmBoardSVG, {
          cryptarithm: round.cryptarithm,
          mode: 'question',
          theme,
        }),
      );
      const aImg = await rasterizeCustom(
        createElement(CryptarithmBoardSVG, {
          cryptarithm: round.cryptarithm,
          mode: 'answer',
          theme,
        }),
      );

      qSlide.addText(round.cryptarithm.instructions, {
        x: 0.65,
        y: 1.34,
        w: 12.03,
        h: 0.48,
        fontFace,
        fontSize: 15,
        color: hex(theme.inkMuted),
        margin: 0,
      });
      if (qImg) {
        const box = fitImageBox(1.1, 1.9, 11.1, 4.95, qImg.aspectRatio);
        qSlide.addImage({ data: qImg.dataUrl, ...box });
      }

      if (aImg) {
        const box = fitImageBox(0.65, 1.45, 7.6, 5.2, aImg.aspectRatio);
        aSlide.addImage({ data: aImg.dataUrl, ...box });
      }
      addQuizAnswerBand(
        aSlide,
        theme,
        fontFace,
        { x: 8.5, y: 1.5, w: 4.18, h: 0.96 },
        `Final Answer: ${round.cryptarithm.answer}`,
        18,
      );
      aSlide.addText(
        round.cryptarithm.steps.map((s, i) => `${i + 1}.  ${s}`).join('\n'),
        {
          x: 8.5,
          y: 2.7,
          w: 4.18,
          h: 3.9,
          fontFace,
          fontSize: 14.5,
          color: hex(theme.ink),
          paraSpaceAfter: 9,
          valign: 'top',
          margin: 0,
        },
      );
    }

    addCleanSlideNumber(qSlide, theme, fontFace, slideCounter - 1, totalSlides);
    addCleanSlideNumber(aSlide, theme, fontFace, slideCounter, totalSlides);
    qSlide.addNotes(notesText);
    aSlide.addNotes(notesText);
  }

  // -------------------------------------------------------------------------
  // FINAL SLIDE: NIE Outcome & Indicator Coverage Summary (Clean Hairline Grid)
  // -------------------------------------------------------------------------
  {
    slideCounter += 1;
    const slide = pptx.addSlide();
    slide.background = { color: hex(theme.bg) };
    addQuizSlideHeader(
      slide,
      theme,
      fontFace,
      `Quiz Complete  ·  Grade ${quiz.grade}  ·  ${quiz.unit.codeRangeLabel}`,
      'NIE Curriculum Coverage Summary',
      `${quiz.coveredOutcomes.length} Outcomes Covered`,
    );

    const rows = quiz.indicatorCoverage.slice(0, 8);
    const cols = rows.length > 4 ? 2 : 1;
    const colW = cols === 2 ? 5.75 : 12.03;
    const perCol = Math.ceil(rows.length / cols);
    const rowH = Math.min(1.18, 5.25 / Math.max(perCol, 1));

    if (cols === 2) {
      slide.addShape('line', {
        x: 6.66,
        y: 1.52,
        w: 0,
        h: 5.2,
        line: { color: hex(theme.border), pt: 1 },
      });
    }

    rows.forEach((item, idx) => {
      const col = Math.floor(idx / perCol);
      const row = idx % perCol;
      const x = col === 0 ? 0.65 : 6.95;
      const y = 1.52 + row * rowH;

      const indLine =
        item.indicatorCodes.length > 0
          ? `Indicators: ${item.indicatorCodes.join(', ')}`
          : '';
      const rndLine = `Rounds: ${item.roundNumbers.map((n) => `R${n}`).join(', ')}`;

      slide.addText(
        [
          { text: `${item.outcomeCode}  `, options: { color: hex(theme.accent), bold: true } },
          { text: item.outcomeTitle, options: { color: hex(theme.ink), bold: true } },
        ],
        {
          x,
          y: y + 0.08,
          w: colW,
          h: rowH * 0.48,
          fontFace,
          fontSize: 13.5,
          valign: 'middle',
          margin: 0,
        },
      );

      slide.addText([rndLine, indLine].filter(Boolean).join('  ·  '), {
        x,
        y: y + rowH * 0.52,
        w: colW,
        h: rowH * 0.36,
        fontFace,
        fontSize: 11,
        color: hex(theme.inkMuted),
        valign: 'middle',
        margin: 0,
      });

      if (row < perCol - 1) {
        slide.addShape('line', {
          x,
          y: y + rowH - 0.04,
          w: colW,
          h: 0,
          line: { color: hex(theme.border), pt: 0.75 },
        });
      }
    });

    addCleanSlideNumber(slide, theme, fontFace, slideCounter, totalSlides);
    slide.addNotes(
      `NIE Coverage Summary — Grade ${quiz.grade} ${quiz.unitTitle}\n` +
        quiz.indicatorCoverage
          .map(
            (i) =>
              `• ${i.outcomeCode} (${i.outcomeTitle}): Rounds ${i.roundNumbers.join(', ')} [${i.indicatorCodes.join(', ')}]`,
          )
          .join('\n'),
    );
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
 * Exports the active Unit Quiz Show to an editable `.pptx` file in the browser.
 */
export async function exportQuizToPptx(
  quiz: ProjectorQuizSession,
  options: QuizPptxExportOptions,
): Promise<string> {
  const buffer = await generateQuizPptxBuffer(quiz, options);
  const filename = buildQuizPptxFilename(quiz);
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
