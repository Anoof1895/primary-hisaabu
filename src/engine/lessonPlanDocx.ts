import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  Packer,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import {
  FAEC_COLORS,
  type DayLessonContent,
  type WeeklyLessonPlan,
} from './lessonPlanTypes';

const FONT_NAME = 'Times New Roman';
/** 11pt in Word OOXML half-points */
const FONT_SIZE_HP = 22;

const COLOR_HEADER_FILL = FAEC_COLORS.headerFill.replace('#', '');
const COLOR_LABEL_BLUE = FAEC_COLORS.labelBlue.replace('#', '');
const COLOR_SUPERVISOR_BG = FAEC_COLORS.supervisorHeaderBg.replace('#', '');
const COLOR_SUPERVISOR_TEXT = FAEC_COLORS.supervisorHeaderText.replace('#', '');
const COLOR_COMMENT_BG = FAEC_COLORS.supervisorCommentBg.replace('#', '');
const COLOR_BLACK = '000000';

/** Exact A4 portrait dimensions swapped automatically by docx when orientation=LANDSCAPE -> w=16838, h=11906 */
const A4_SHORT_TWIPS = 11906;
const A4_LONG_TWIPS = 16838;
const PAGE_MARGIN_TWIPS = 720; // 0.5 inch = 12.7 mm

/** Exact column widths (twips) matching Week 15 gr 5.docx */
const MAIN_COL_WIDTHS = [2236, 4457, 4457, 4463] as const;
const MAIN_TOTAL_WIDTH = 15613;

const SUPERVISOR_COL_WIDTHS = [840, 3740, 2160, 3240, 1980, 3690] as const;
const SUPERVISOR_TOTAL_WIDTH = 15650;

const CELL_MARGINS = {
  top: 80,
  bottom: 80,
  left: 110,
  right: 110,
};

const THIN_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
  left: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
  right: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
  insideVertical: { style: BorderStyle.SINGLE, size: 4, color: COLOR_BLACK },
};

const SUPERVISOR_BORDERS = {
  top: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
  bottom: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
  left: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
  right: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
  insideVertical: { style: BorderStyle.SINGLE, size: 8, color: COLOR_BLACK },
};

export function buildLessonPlanDocxFilename(plan: WeeklyLessonPlan): string {
  const weekNum = Math.max(1, Math.min(40, Math.round(plan.weekNumber || 1)));
  const grade = plan.grade === 4 || plan.grade === 5 || plan.grade === 6 ? plan.grade : 5;
  return `Week_${weekNum}_Gr${grade}_Maths_Plan.docx`;
}

function makeRun(
  text: string,
  opts: { bold?: boolean; italics?: boolean; color?: string } = {},
): TextRun {
  return new TextRun({
    text,
    font: FONT_NAME,
    size: FONT_SIZE_HP,
    bold: opts.bold,
    italics: opts.italics,
    color: opts.color ?? COLOR_BLACK,
  });
}

function makeParagraph(
  text: string,
  opts: {
    bold?: boolean;
    italics?: boolean;
    color?: string;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
    spaceAfter?: number;
    spaceBefore?: number;
  } = {},
): Paragraph {
  return new Paragraph({
    alignment: opts.alignment ?? AlignmentType.LEFT,
    spacing: {
      before: opts.spaceBefore ?? 0,
      after: opts.spaceAfter ?? 40,
      line: 252,
    },
    children: [makeRun(text, opts)],
  });
}

function makeMultilineParagraphs(
  text: string,
  opts: {
    bold?: boolean;
    italics?: boolean;
    color?: string;
    alignment?: (typeof AlignmentType)[keyof typeof AlignmentType];
  } = {},
): Paragraph[] {
  const lines = text.split(/\r?\n/);
  if (lines.length === 0) {
    return [makeParagraph('', opts)];
  }
  return lines.map((line) => makeParagraph(line, opts));
}

function makeLabelCell(label: string, fillHex?: string): TableCell {
  return new TableCell({
    width: { size: MAIN_COL_WIDTHS[0], type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    ...(fillHex
      ? {
          shading: {
            type: ShadingType.CLEAR,
            color: 'auto',
            fill: fillHex,
          },
        }
      : {}),
    children: [
      makeParagraph(label, {
        color: COLOR_LABEL_BLUE,
        spaceAfter: 0,
      }),
    ],
  });
}

function makeHeaderValueCell(
  text: string,
  widthDxa: number,
  fillHex = COLOR_HEADER_FILL,
): TableCell {
  return new TableCell({
    width: { size: widthDxa, type: WidthType.DXA },
    verticalAlign: VerticalAlign.CENTER,
    margins: CELL_MARGINS,
    shading: {
      type: ShadingType.CLEAR,
      color: 'auto',
      fill: fillHex,
    },
    children: [
      makeParagraph(text, {
        color: COLOR_LABEL_BLUE,
        spaceAfter: 0,
      }),
    ],
  });
}

function makeDayCell(
  children: Paragraph[],
  dayIndex: number,
  opts: {
    verticalAlign?:
      | typeof VerticalAlign.TOP
      | typeof VerticalAlign.CENTER
      | typeof VerticalAlign.BOTTOM;
  } = {},
): TableCell {
  return new TableCell({
    width: { size: MAIN_COL_WIDTHS[dayIndex + 1], type: WidthType.DXA },
    verticalAlign: opts.verticalAlign ?? VerticalAlign.TOP,
    margins: CELL_MARGINS,
    children: children.length > 0 ? children : [makeParagraph('')],
  });
}

function makeActivitiesParagraphs(day: DayLessonContent): Paragraph[] {
  const paras: Paragraph[] = [];

  paras.push(
    makeParagraph(`Starter (${day.schedule.starterMin} minutes)`, {
      bold: true,
      spaceBefore: 0,
      spaceAfter: 20,
    }),
  );
  paras.push(
    ...makeMultilineParagraphs(day.starterActivities, { italics: true }),
  );

  paras.push(
    makeParagraph(`Main body (${day.schedule.mainMin} minutes)`, {
      bold: true,
      spaceBefore: 80,
      spaceAfter: 20,
    }),
  );
  paras.push(
    ...makeMultilineParagraphs(day.mainBodyActivities, { italics: true }),
  );

  paras.push(
    makeParagraph(`Closure (${day.schedule.closureMin} minutes)`, {
      bold: true,
      spaceBefore: 80,
      spaceAfter: 20,
    }),
  );
  paras.push(
    ...makeMultilineParagraphs(day.closureActivities, { italics: true }),
  );

  return paras;
}

function makeReflectionRow(
  label: string,
  values: [string, string, string],
): TableRow {
  return new TableRow({
    cantSplit: true,
    height: { value: 360, rule: HeightRule.ATLEAST },
    children: [
      makeLabelCell(label),
      ...values.map((val, idx) =>
        makeDayCell(
          makeMultilineParagraphs(val, { italics: val.trim().length > 0 }),
          idx,
          { verticalAlign: VerticalAlign.CENTER },
        ),
      ),
    ],
  });
}

export function buildLessonPlanDocument(plan: WeeklyLessonPlan): Document {
  const mergedDaysWidth =
    MAIN_COL_WIDTHS[1] + MAIN_COL_WIDTHS[2] + MAIN_COL_WIDTHS[3];

  const mainTable = new Table({
    width: { size: MAIN_TOTAL_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...MAIN_COL_WIDTHS],
    borders: THIN_BORDERS,
    rows: [
      // Row 1: Grade / Subject / Teacher / Supervisor
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell(`Grade: ${plan.gradeDisplay}`),
          makeHeaderValueCell(`Subject: ${plan.subject}`, MAIN_COL_WIDTHS[1]),
          makeHeaderValueCell(
            `Teacher: ${plan.teacherName}`,
            MAIN_COL_WIDTHS[2],
          ),
          makeHeaderValueCell(
            `Supervisor: ${plan.supervisorName}`,
            MAIN_COL_WIDTHS[3],
          ),
        ],
      }),

      // Row 2: Blank label cell + Day 1 / Day 2 / Day 3 shaded headers
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell(''),
          ...plan.days.map((day, idx) =>
            makeHeaderValueCell(day.schedule.label, MAIN_COL_WIDTHS[idx + 1]),
          ),
        ],
      }),

      // Row 3: Strand (merged, centered bold)
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Strand'),
          new TableCell({
            width: { size: mergedDaysWidth, type: WidthType.DXA },
            columnSpan: 3,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph(plan.strandLabel, {
                bold: true,
                alignment: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),

      // Row 4: Sub strand (merged, centered bold)
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Sub strand'),
          new TableCell({
            width: { size: mergedDaysWidth, type: WidthType.DXA },
            columnSpan: 3,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph(plan.subStrandLabel, {
                bold: true,
                alignment: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),

      // Row 5: Outcomes
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Outcomes'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              [
                makeParagraph(day.outcomeCode, { bold: true, spaceAfter: 20 }),
                ...makeMultilineParagraphs(day.outcomeText, { italics: true }),
              ],
              idx,
            ),
          ),
        ],
      }),

      // Row 6: Indicators
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Indicators'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              makeMultilineParagraphs(day.indicatorsText, { italics: true }),
              idx,
            ),
          ),
        ],
      }),

      // Row 7: Learning intention
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Learning intention'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              [
                makeParagraph('We are learning:', {
                  bold: true,
                  spaceAfter: 20,
                }),
                ...makeMultilineParagraphs(day.learningIntention, {
                  italics: true,
                }),
              ],
              idx,
            ),
          ),
        ],
      }),

      // Row 8: Success Criteria
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Success Criteria'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              [
                makeParagraph('I will be successful if I can:', {
                  bold: true,
                  spaceAfter: 20,
                }),
                ...day.successCriteria.map((criterion) =>
                  makeParagraph(criterion, { italics: true }),
                ),
              ],
              idx,
            ),
          ),
        ],
      }),

      // Row 9: Resources/materials
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Resources/materials'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              makeMultilineParagraphs(day.resources, { italics: true }),
              idx,
            ),
          ),
        ],
      }),

      // Row 10: Prior knowledge (merged 3 day columns)
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Prior knowledge'),
          new TableCell({
            width: { size: mergedDaysWidth, type: WidthType.DXA },
            columnSpan: 3,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: makeMultilineParagraphs(plan.priorKnowledge, {
              italics: true,
            }),
          }),
        ],
      }),

      // Row 11: Targeted vocabulary (merged 3 day columns)
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Targeted vocabulary'),
          new TableCell({
            width: { size: mergedDaysWidth, type: WidthType.DXA },
            columnSpan: 3,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: makeMultilineParagraphs(plan.targetedVocabulary, {
              italics: true,
            }),
          }),
        ],
      }),

      // Row 12: Activities (Starter / Main body / Closure)
      new TableRow({
        children: [
          makeLabelCell('Activities'),
          ...plan.days.map((day, idx) =>
            makeDayCell(makeActivitiesParagraphs(day), idx),
          ),
        ],
      }),

      // Row 13: Assessment
      new TableRow({
        cantSplit: true,
        children: [
          makeLabelCell('Assessment'),
          ...plan.days.map((day, idx) =>
            makeDayCell(
              makeMultilineParagraphs(day.assessment, { italics: true }),
              idx,
            ),
          ),
        ],
      }),

      // Row 14: Reflection section header (merged 4 cols)
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: MAIN_TOTAL_WIDTH, type: WidthType.DXA },
            columnSpan: 4,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph('Reflection', {
                bold: true,
                color: COLOR_LABEL_BLUE,
                alignment: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),

      // Rows 15-18: 4 Reflection rows
      makeReflectionRow(
        'Objectives achieved',
        plan.reflection.objectivesAchieved,
      ),
      makeReflectionRow(
        'Learning activities effective',
        plan.reflection.activitiesEffective,
      ),
      makeReflectionRow(
        'Implemented as per lesson plan',
        plan.reflection.implementedAsPlanned,
      ),
      makeReflectionRow(
        'Strengths and areas for improvement',
        plan.reflection.strengthsAndImprovements,
      ),
    ],
  });

  const supervisorTable = new Table({
    width: { size: SUPERVISOR_TOTAL_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [...SUPERVISOR_COL_WIDTHS],
    borders: SUPERVISOR_BORDERS,
    rows: [
      // Row 1: Solid black header bar with white bold text
      new TableRow({
        cantSplit: true,
        height: { value: 440, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: SUPERVISOR_TOTAL_WIDTH, type: WidthType.DXA },
            columnSpan: 6,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            shading: {
              type: ShadingType.CLEAR,
              color: 'auto',
              fill: COLOR_SUPERVISOR_BG,
            },
            children: [
              makeParagraph('FOR SUPERVISORS USE ONLY', {
                bold: true,
                color: COLOR_SUPERVISOR_TEXT,
                alignment: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),

      // Row 2: Name / Designation / Checked Date
      new TableRow({
        cantSplit: true,
        height: { value: 380, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[0], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph('Name:', {
                alignment: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[1], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph(plan.supervisor.name, { spaceAfter: 0 }),
            ],
          }),
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[2], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph('Designation:', {
                alignment: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[3], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph(plan.supervisor.designation, { spaceAfter: 0 }),
            ],
          }),
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[4], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph('Checked Date:', {
                alignment: AlignmentType.RIGHT,
                spaceAfter: 0,
              }),
            ],
          }),
          new TableCell({
            width: { size: SUPERVISOR_COL_WIDTHS[5], type: WidthType.DXA },
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            children: [
              makeParagraph(plan.supervisor.checkedDate, { spaceAfter: 0 }),
            ],
          }),
        ],
      }),

      // Row 3: Grey SUPERVISORS COMMENT header
      new TableRow({
        cantSplit: true,
        height: { value: 400, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: SUPERVISOR_TOTAL_WIDTH, type: WidthType.DXA },
            columnSpan: 6,
            verticalAlign: VerticalAlign.CENTER,
            margins: CELL_MARGINS,
            shading: {
              type: ShadingType.CLEAR,
              color: 'auto',
              fill: COLOR_COMMENT_BG,
            },
            children: [
              makeParagraph('SUPERVISORS COMMENT', {
                bold: true,
                color: COLOR_BLACK,
                alignment: AlignmentType.CENTER,
                spaceAfter: 0,
              }),
            ],
          }),
        ],
      }),

      // Row 4: Comment writing box
      new TableRow({
        cantSplit: true,
        height: { value: 900, rule: HeightRule.ATLEAST },
        children: [
          new TableCell({
            width: { size: SUPERVISOR_TOTAL_WIDTH, type: WidthType.DXA },
            columnSpan: 6,
            verticalAlign: VerticalAlign.TOP,
            margins: CELL_MARGINS,
            children: makeMultilineParagraphs(plan.supervisor.comment),
          }),
        ],
      }),
    ],
  });

  return new Document({
    creator: 'Primary Hisaabu',
    title: `${plan.headerTitleLine} — ${plan.headerWeekLine}`,
    description: `FAEC Weekly Maths Lesson Plan (Grade ${plan.grade}, ${plan.primaryOutcomeCode})`,
    styles: {
      default: {
        document: {
          run: {
            font: FONT_NAME,
            size: FONT_SIZE_HP,
            color: COLOR_BLACK,
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_SHORT_TWIPS,
              height: A4_LONG_TWIPS,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: PAGE_MARGIN_TWIPS,
              right: PAGE_MARGIN_TWIPS,
              bottom: PAGE_MARGIN_TWIPS,
              left: PAGE_MARGIN_TWIPS,
            },
          },
        },
        children: [
          makeParagraph(plan.headerTitleLine, {
            alignment: AlignmentType.CENTER,
            spaceAfter: 20,
          }),
          makeParagraph(plan.headerWeekLine, {
            alignment: AlignmentType.CENTER,
            spaceAfter: 20,
          }),
          makeParagraph(plan.headerSemesterLine, {
            alignment: AlignmentType.CENTER,
            spaceAfter: 120,
          }),
          mainTable,
          makeParagraph('', { spaceBefore: 100, spaceAfter: 60 }),
          supervisorTable,
        ],
      },
    ],
  });
}

export async function generateLessonPlanDocxBytes(
  plan: WeeklyLessonPlan,
): Promise<Uint8Array> {
  const doc = buildLessonPlanDocument(plan);
  const blob = await Packer.toBlob(doc);
  const arrayBuffer = await blob.arrayBuffer();
  return new Uint8Array(arrayBuffer);
}

export async function exportLessonPlanDocx(
  plan: WeeklyLessonPlan,
): Promise<string> {
  const doc = buildLessonPlanDocument(plan);
  const blob = await Packer.toBlob(doc);
  const filename = buildLessonPlanDocxFilename(plan);

  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return filename;
}
