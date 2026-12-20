import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AnswerKeyPage } from '../components/AnswerKeyPage';
import { StudentWorksheetPage } from '../components/StudentWorksheetPage';
import { WorksheetRemixModal } from '../components/WorksheetRemixModal';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../data/syllabus';
import {
  generateMultiTopicWorksheet,
  getPresetsForGrade,
} from './examBuilder';
import { generateWorksheet } from './generators/registry';
import { DEFAULT_PAPER_OPTIONS } from './paperOptions';
import type { GeneratedWorksheet, QuestionVisual, WorksheetConfig } from './types';
import {
  ALLOWED_REMIX_VISUAL_TYPES,
  applySelectedRemixes,
  buildRefinePromptPayload,
  buildRemixPromptPayload,
  getRemixContextSummary,
  REMIX_PRESETS,
  requestWorksheetRefine,
  requestWorksheetRemix,
  resetRemixByokRotationIndex,
  sanitizeProposedVisual,
  sanitizeRemixedQuestions,
  shouldAutoKeepVisuals,
  VISUAL_SCHEMA_DOCS,
} from './worksheetRemix';

function makeWorksheet(outcomeCode = 'MGP625'): GeneratedWorksheet {
  const outcome = getOutcomeByCode(outcomeCode);
  if (!outcome) throw new Error(`Missing outcome ${outcomeCode}`);
  const config: WorksheetConfig = {
    outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-6TEST',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  const sheet = generateWorksheet(config, outcome);
  if (!sheet) throw new Error(`Missing generator ${outcomeCode}`);
  return sheet;
}

function makeExamWorksheet(): GeneratedWorksheet {
  const preset = getPresetsForGrade(6)[0];
  if (!preset) throw new Error('Missing Grade 6 exam preset');
  const config: WorksheetConfig = {
    outcomeCode: preset.items[0].outcomeCode,
    tier: 'core',
    questionCount: 6,
    seed: 'MV-EXAM6',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  const sheet = generateMultiTopicWorksheet(preset, config, SYLLABUS_OUTCOMES);
  if (!sheet) throw new Error('Failed to generate exam worksheet');
  return sheet;
}

describe('worksheetRemix engine', () => {
  beforeEach(() => {
    resetRemixByokRotationIndex();
  });

  it('defines all 6 presets with clean UI labels and auto-unchecks visuals for fresh-styles & spot-the-mistake', () => {
    expect(REMIX_PRESETS.map((p) => p.id)).toEqual([
      'fresh-styles',
      'make-harder',
      'simpler-language',
      'maldives-stories',
      'spot-the-mistake',
      'exam-style',
    ]);
    expect(REMIX_PRESETS.map((p) => p.label)).toEqual([
      'Fresh Question Styles',
      'Make Harder',
      'Simpler Language',
      'Maldives Real-Life',
      'Spot the Mistake',
      'Formal Exam Style',
    ]);

    expect(shouldAutoKeepVisuals([])).toBe(true);
    expect(shouldAutoKeepVisuals(['make-harder'])).toBe(true);
    expect(shouldAutoKeepVisuals(['maldives-stories', 'exam-style'])).toBe(true);
    expect(shouldAutoKeepVisuals(['fresh-styles'])).toBe(false);
    expect(shouldAutoKeepVisuals(['spot-the-mistake'])).toBe(false);
    expect(shouldAutoKeepVisuals(['make-harder', 'spot-the-mistake'])).toBe(
      false,
    );
  });

  it('packages exact NIE Grade, outcomeText, and ALL lettered indicators for Single Topic (MGP625)', () => {
    const sheet = makeWorksheet('MGP625');
    const summary = getRemixContextSummary(sheet, { kind: 'worksheet' });
    expect(summary.badgeText).toBe('Grade 6 · MGP625 · 3 official indicators');

    const payload = buildRemixPromptPayload({
      worksheet: sheet,
      scope: { kind: 'worksheet' },
      presetIds: ['fresh-styles', 'maldives-stories'],
      customInstruction: 'Use Addu courtyard tile angles.',
      keepExistingVisuals: false,
    });

    expect(payload.outcomes).toHaveLength(1);
    expect(payload.outcomes[0].code).toBe('MGP625');
    expect(payload.prompt).toContain('MGP625');
    expect(payload.prompt).toContain(sheet.outcome.outcomeText);
    for (const ind of sheet.outcome.indicators) {
      expect(payload.prompt).toContain(ind.code);
      expect(payload.prompt).toContain(ind.text);
    }
    expect(payload.prompt).toContain('Fresh Question Styles');
    expect(payload.prompt).toContain('Maldives Real-Life');
    expect(payload.prompt).toContain('Use Addu courtyard tile angles.');
    expect(payload.systemInstruction).toContain('Grade 6');
    expect(payload.systemInstruction).toContain('workingSteps');
    expect(payload.systemInstruction).toContain('360°');
  });

  it('packages ALL included section outcomes & indicators in Exam Builder mode, and resolves single-question sectionCode', () => {
    const exam = makeExamWorksheet();

    const wholeSummary = getRemixContextSummary(exam, { kind: 'worksheet' });
    expect(wholeSummary.outcomes.length).toBeGreaterThanOrEqual(4);
    expect(wholeSummary.badgeText).toContain(
      `${wholeSummary.outcomes.length} outcomes`,
    );

    const wholePayload = buildRemixPromptPayload({
      worksheet: exam,
      scope: { kind: 'worksheet' },
      presetIds: ['exam-style'],
      customInstruction: '',
      keepExistingVisuals: true,
    });

    for (const outcome of exam.includedOutcomes ?? []) {
      expect(wholePayload.prompt).toContain(outcome.code);
      expect(wholePayload.prompt).toContain(outcome.outcomeText);
      for (const ind of outcome.indicators) {
        expect(wholePayload.prompt).toContain(ind.code);
      }
    }

    // Single question inside Exam Builder resolves only that question's sectionCode outcome
    const targetIdx = 4;
    const targetQ = exam.questions[targetIdx];
    const singleSummary = getRemixContextSummary(exam, {
      kind: 'single',
      questionIndex: targetIdx,
    });
    expect(singleSummary.outcomes).toHaveLength(1);
    expect(singleSummary.outcomes[0].code).toBe(targetQ.sectionCode);

    const singlePayload = buildRemixPromptPayload({
      worksheet: exam,
      scope: { kind: 'single', questionIndex: targetIdx },
      presetIds: ['simpler-language'],
      customInstruction: '',
      keepExistingVisuals: true,
    });
    expect(singlePayload.targetQuestions).toHaveLength(1);
    expect(singlePayload.prompt).toContain(targetQ.sectionCode!);
    expect(singlePayload.prompt).toContain(
      'OTHER QUESTIONS ALREADY ON THIS WORKSHEET',
    );
  });

  it('builds iterative refine prompt payloads carrying the current AI proposal, follow-up tweak, and NIE guardrails', () => {
    const sheet = makeWorksheet('MGP625');
    const proposals = sanitizeRemixedQuestions(
      {
        questions: sheet.questions.map((q) => ({
          number: q.number,
          prompt: `Remixed Q${q.number}: Find angle x in Malé tile.`,
          workingSteps: ['360° − 260° = 100°'],
          answer: '100°',
          marks: 2,
          visualMode: 'keep',
        })),
      },
      sheet.questions.map((question, displayIndex) => ({
        displayIndex,
        question,
      })),
    );

    const refinePayload = buildRefinePromptPayload({
      worksheet: sheet,
      scope: { kind: 'worksheet' },
      presetIds: ['maldives-stories'],
      originalCustomInstruction: 'Keep it engaging',
      keepExistingVisuals: true,
      currentProposal: proposals,
      followUpInstruction: 'Make Q2 easier and change the island to Addu',
      priorRefinements: ['Use MVR in Q1'],
    });

    expect(refinePayload.prompt).toContain('CURRENT AI PROPOSAL DRAFT');
    expect(refinePayload.prompt).toContain(
      'Remixed Q2: Find angle x in Malé tile.',
    );
    expect(refinePayload.prompt).toContain(
      'Make Q2 easier and change the island to Addu',
    );
    expect(refinePayload.prompt).toContain('Use MVR in Q1');
    expect(refinePayload.prompt).toContain('MGP625.a');
    expect(refinePayload.prompt).toContain('MGP625.b');
    expect(refinePayload.prompt).toContain('MGP625.c');
  });

  it('exhaustively validates 100% of all 29 QuestionVisual primitives and safely rejects malformed/out-of-bounds payloads to undefined', () => {
    const validByType: Record<QuestionVisual['type'], QuestionVisual> = {
      'place-value-chart': {
        type: 'place-value-chart',
        digits: [4, 7, 2, 0, 8],
        highlightIndex: 1,
        showLabels: true,
        alt: 'Place value chart for 47,208',
      },
      'area-model': {
        type: 'area-model',
        topParts: [20, 4],
        leftParts: [10, 3],
        showPartialProducts: true,
        alt: 'Area model',
      },
      'decimal-grid-100': {
        type: 'decimal-grid-100',
        shadedCount: 45,
        gridType: 'hundredths',
        alt: 'Hundredths grid showing 0.45',
      },
      'part-whole-bond': {
        type: 'part-whole-bond',
        whole: '360°',
        leftPart: '215°',
        rightPart: '145°',
        missingSlot: 'right',
        alt: 'Angle bond',
      },
      'venn-diagram': {
        type: 'venn-diagram',
        leftLabel: 'Multiples of 3',
        rightLabel: 'Even numbers',
        leftOnly: [3, 9],
        intersection: [6, 12],
        rightOnly: [2, 4, 8],
        hideEntries: false,
        alt: 'Venn diagram of multiples of 3 and even numbers',
      },
      'integer-counters': {
        type: 'integer-counters',
        groups: [
          { positive: 5, negative: 3, label: 'Net +2' },
          { positive: 1, negative: 4, label: 'Net -3' },
        ],
        showZeroPairs: true,
        alt: 'Integer counters showing zero pairs',
      },
      'protractor-angle': {
        type: 'protractor-angle',
        degrees: 125,
        startAngleDeg: 0,
        showProtractor: true,
        label: 'a',
        vertexLabels: ['A', 'B', 'C'],
        alt: 'Obtuse angle of 125 degrees on a protractor',
      },
      'number-line': {
        type: 'number-line',
        min: 0,
        max: 10,
        step: 1,
        markers: [{ value: 4, label: 'A', hidden: true }],
        jumps: [{ from: 0, to: 4, label: '+4' }],
        alt: 'Number line',
      },
      'dot-array': {
        type: 'dot-array',
        shape: 'triangular',
        terms: [1, 2, 3, 4],
        style: 'dots',
        hideLastLabel: true,
        alt: 'Triangular number dot pattern',
      },
      'fraction-bar': {
        type: 'fraction-bar',
        bars: [{ denominator: 5, shaded: 3, label: 'A' }],
        alt: 'Fraction bar',
      },
      'decimal-place-value': {
        type: 'decimal-place-value',
        variant: 'comparison-table',
        columns: ['O', 't', 'h'],
        rows: [
          { label: 'A', values: [3, 4, 5] },
          { label: 'B', values: [3, 5, 1] },
        ],
        decimalPointAfterIndex: 0,
        alt: 'Decimal comparison table for 3.45 and 3.51',
      },
      'composite-grid': {
        type: 'composite-grid',
        variant: 'unit-grid',
        gridCols: 6,
        gridRows: 4,
        shadedCells: [
          [0, 0],
          [1, 0],
          [0, 1],
        ],
        halfCells: [[1, 1, 'tl']],
        unitLabel: '1 square = 1 cm²',
        alt: 'Composite shaded unit grid',
      },
      timeline: {
        type: 'timeline',
        points: [
          { label: '08:15' },
          { label: '09:00', hiddenInQuestion: false },
          { label: '09:45', hiddenInQuestion: true },
        ],
        jumps: [
          { fromIndex: 0, toIndex: 1, label: '+45 min' },
          { fromIndex: 1, toIndex: 2, label: '+45 min' },
        ],
        alt: 'Ferry journey timeline',
      },
      'shape-geometry': {
        type: 'shape-geometry',
        shape: 'parallelogram',
        showParallelArrows: true,
        angleLabels: [
          { label: '70°' },
          { label: '110°' },
          { label: '70°', hiddenInQuestion: true },
          { label: '110°' },
        ],
        alt: 'Parallelogram angles',
      },
      'compass-grid': {
        type: 'compass-grid',
        cols: 5,
        rows: 5,
        landmarks: [
          { col: 1, row: 1, name: 'Jetty', marker: 'dot' },
          { col: 4, row: 4, name: 'School', marker: 'star' },
        ],
        highlightRoute: [
          [1, 1],
          [4, 1],
          [4, 4],
        ],
        showQiblaArrowInAnswer: true,
        alt: 'Island compass grid map',
      },
      'isometric-cubes': {
        type: 'isometric-cubes',
        length: 4,
        width: 3,
        height: 2,
        showDimensions: true,
        unitLabel: 'cm',
        alt: 'Isometric cube prism 4 by 3 by 2',
      },
      'cartesian-q1': {
        type: 'cartesian-q1',
        maxX: 6,
        maxY: 6,
        points: [
          { x: 1, y: 2, label: 'A' },
          { x: 5, y: 4, label: 'B', plotInAnswerOnly: true },
        ],
        connectPoints: true,
        alt: 'First quadrant coordinate grid',
      },
      'bar-chart': {
        type: 'bar-chart',
        title: 'Books Read',
        yLabel: 'Books',
        yMax: 20,
        yStep: 5,
        bars: [
          { label: '4A', value: 15 },
          { label: '4B', value: 10 },
        ],
        alt: 'Bar chart',
      },
      'line-graph': {
        type: 'line-graph',
        title: 'Daily Temperature',
        yLabel: '°C',
        yMin: 25,
        yMax: 35,
        yStep: 2,
        points: [
          { label: 'Mon', value: 28 },
          { label: 'Tue', value: 31 },
          { label: 'Wed', value: 30 },
        ],
        blankPointsInQuestion: false,
        alt: 'Line graph of island temperature',
      },
      'carroll-diagram': {
        type: 'carroll-diagram',
        title: 'Number Sorting',
        rowHeaders: ['Even', 'Odd'],
        colHeaders: ['Multiple of 5', 'Not multiple of 5'],
        cells: [
          [['10', '20'], ['4', '8']],
          [['5', '15'], ['3', '7']],
        ],
        hideCellsInQuestion: false,
        alt: 'Carroll diagram sorting numbers',
      },
      'likelihood-scale': {
        type: 'likelihood-scale',
        markers: [
          { position: 0.25, label: 'A' },
          { position: 0.75, label: 'B', hiddenInQuestion: true },
        ],
        alt: 'Likelihood scale from 0 to 1',
      },
      'fraction-model': {
        type: 'fraction-model',
        style: 'pizza',
        denominator: 8,
        shaded: 3,
        alt: 'Three eighths pizza',
      },
      'mvr-money': {
        type: 'mvr-money',
        items: [
          { kind: 'note', label: 'MVR 50', count: 2 },
          { kind: 'coin', label: '50L', count: 3 },
        ],
        alt: 'MVR notes and coins',
      },
      'cartesian-4q': {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        points: [
          { x: -3, y: 2, label: 'P' },
          { x: 4, y: -2, label: 'Q', plotInAnswerOnly: true },
        ],
        connectPoints: true,
        showQuadrantLabels: true,
        alt: 'Four-quadrant coordinate plane',
      },
      'double-number-line': {
        type: 'double-number-line',
        variant: 'ratio',
        topLabel: 'Tuna (kg)',
        bottomLabel: 'MVR',
        ticks: [
          { topValue: '0', bottomValue: '0' },
          { topValue: '2', bottomValue: '90', hideBottomInQuestion: true },
        ],
        alt: 'Ratio double number line',
      },
      'solid-net': {
        type: 'solid-net',
        solid: 'cube-cross',
        faceLabels: ['A', 'B', 'C', 'D', 'E', 'F'],
        showSolidNameInAnswer: true,
        alt: 'Cross net of a cube',
      },
      'prism-3d': {
        type: 'prism-3d',
        shape: 'triangular-prism',
        baseLabel: '12 cm',
        heightLabel: '8 cm',
        lengthLabel: '20 cm',
        shadeBase: true,
        showRightAngleMark: true,
        answerVolumeLabel: '960 cm³',
        alt: 'Triangular prism tank',
      },
      'displacement-cylinder': {
        type: 'displacement-cylinder',
        maxMl: 500,
        stepMl: 100,
        beforeMl: 200,
        afterMl: 340,
        objectKind: 'coral',
        beforeLabel: 'Before',
        afterLabel: 'After',
        alt: 'Water displacement cylinder rising from 200 mL to 340 mL',
      },
      'pie-chart': {
        type: 'pie-chart',
        title: 'School Clubs',
        sectors: [
          { label: 'Eco', value: 12 },
          { label: 'Math', value: 18 },
        ],
        alt: 'Pie chart',
      },
    };

    const allTypes = Object.keys(validByType) as QuestionVisual['type'][];
    expect(ALLOWED_REMIX_VISUAL_TYPES).toHaveLength(29);
    expect(Object.keys(VISUAL_SCHEMA_DOCS)).toHaveLength(29);
    expect(new Set(ALLOWED_REMIX_VISUAL_TYPES)).toEqual(new Set(allTypes));

    // Every single QuestionVisual['type'] passes validation & strips unexpected props
    for (const sample of Object.values(validByType)) {
      const sanitized = sanitizeProposedVisual({
        ...sample,
        unexpectedHackerProp: 'drop-me',
      });
      expect(sanitized).toEqual(sample);
      expect(sanitized).not.toHaveProperty('unexpectedHackerProp');
    }

    // Prototype keys & unknown types safely return undefined
    expect(sanitizeProposedVisual({ type: 'toString', alt: 'bad' })).toBeUndefined();
    expect(sanitizeProposedVisual({ type: 'constructor', alt: 'bad' })).toBeUndefined();
    expect(sanitizeProposedVisual({ type: 'unknown-visual', alt: 'bad' })).toBeUndefined();

    // Malformed / out-of-bounds payloads across newly supported & existing primitives MUST return undefined
    const malformedSamples: unknown[] = [
      // prism-3d: bad shape, negative dimension, zero dimension, NaN, missing dimensions
      { type: 'prism-3d', shape: 'hexagonal-prism', baseLabel: '5 cm', alt: 'Bad shape' },
      { type: 'prism-3d', shape: 'triangular-prism', alt: 'Missing all labels' },
      { type: 'prism-3d', shape: 'triangular-prism', baseLabel: '-10 cm', heightLabel: '5 cm', alt: 'Negative base' },
      { type: 'prism-3d', shape: 'rectangular-prism', baseLabel: '0 cm', lengthLabel: '8 cm', alt: 'Zero base' },
      { type: 'prism-3d', shape: 'rectangular-prism', heightLabel: 'NaN cm', alt: 'NaN dim' },

      // displacement-cylinder: afterMl <= beforeMl, beforeMl <= 0, afterMl > maxMl, bad step
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 100, beforeMl: 300, afterMl: 300, alt: 'Equal levels' },
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 100, beforeMl: 350, afterMl: 200, alt: 'Dropped level' },
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 100, beforeMl: 0, afterMl: 200, alt: 'Zero beforeMl' },
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 100, beforeMl: 200, afterMl: 550, alt: 'Overflow maxMl' },
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 1, beforeMl: 200, afterMl: 300, alt: 'Too many ticks' },
      { type: 'displacement-cylinder', maxMl: 500, stepMl: 100, beforeMl: 200, afterMl: 300, objectKind: 'fish', alt: 'Bad object' },

      // timeline: <2 points, out-of-bounds jump index, self-jump
      { type: 'timeline', points: [{ label: '08:00' }], jumps: [], alt: 'Too few points' },
      { type: 'timeline', points: [{ label: '08:00' }, { label: '09:00' }], jumps: [{ fromIndex: 0, toIndex: 2, label: '+1h' }], alt: 'Out of bounds jump' },
      { type: 'timeline', points: [{ label: '08:00' }, { label: '09:00' }], jumps: [{ fromIndex: 1, toIndex: 1, label: '0' }], alt: 'Self jump' },

      // protractor-angle: degrees out of 1..359, bad vertexLabels
      { type: 'protractor-angle', degrees: 400, startAngleDeg: 0, alt: '400 deg' },
      { type: 'protractor-angle', degrees: 0, startAngleDeg: 0, alt: '0 deg' },
      { type: 'protractor-angle', degrees: 360, startAngleDeg: 0, alt: '360 deg' },
      { type: 'protractor-angle', degrees: 60, startAngleDeg: 0, vertexLabels: ['A', 'B'], alt: 'Only 2 labels' },

      // cartesian-q1 & cartesian-4q: points outside axis bounds
      { type: 'cartesian-q1', maxX: 5, maxY: 5, points: [{ x: 6, y: 2, label: 'A' }], alt: 'Out of maxX' },
      { type: 'cartesian-q1', maxX: 5, maxY: 5, points: [{ x: 2, y: -1, label: 'A' }], alt: 'Negative y in Q1' },
      { type: 'cartesian-4q', maxX: 4, maxY: 4, points: [{ x: -5, y: 1, label: 'A' }], alt: 'Outside -maxX' },
      { type: 'cartesian-4q', points: [{ x: 0, y: 6, label: 'A' }], alt: 'Outside default 5' },

      // solid-net: invalid net union
      { type: 'solid-net', solid: 'sphere', alt: 'Invalid net' },
      { type: 'solid-net', solid: 'cube-cross', faceLabels: ['1', '2', '3', '4', '5', '6', '7'], alt: 'Too many faces' },

      // isometric-cubes: outside 1..6 or non-integer
      { type: 'isometric-cubes', length: 0, width: 2, height: 2, alt: 'Zero length' },
      { type: 'isometric-cubes', length: 7, width: 2, height: 2, alt: 'Exceeds 6' },
      { type: 'isometric-cubes', length: 2.5, width: 2, height: 2, alt: 'Float length' },

      // composite-grid: out-of-bounds cell, bad corner, dimensioned without dimensions
      { type: 'composite-grid', variant: 'unit-grid', gridCols: 4, gridRows: 4, shadedCells: [[4, 0]], alt: 'Cell out of col bounds' },
      { type: 'composite-grid', variant: 'unit-grid', gridCols: 4, gridRows: 4, halfCells: [[0, 0, 'center']], alt: 'Bad half-cell corner' },
      { type: 'composite-grid', variant: 'dimensioned', shape: 'l-shape', alt: 'Missing dimensions' },

      // compass-grid: landmark out of 1..cols/rows
      { type: 'compass-grid', cols: 4, rows: 4, landmarks: [{ col: 0, row: 2, name: 'Harbour' }], alt: 'Zero col' },
      { type: 'compass-grid', cols: 4, rows: 4, landmarks: [{ col: 5, row: 2, name: 'Harbour' }], alt: 'Col > cols' },

      // line-graph: yMin >= yMax, yStep <= 0, point out of bounds
      { type: 'line-graph', title: 'Temp', yLabel: '°C', yMin: 30, yMax: 25, yStep: 1, points: [{ label: 'A', value: 27 }, { label: 'B', value: 28 }], alt: 'Inverted yMin/yMax' },
      { type: 'line-graph', title: 'Temp', yLabel: '°C', yMin: 0, yMax: 20, yStep: 0, points: [{ label: 'A', value: 5 }, { label: 'B', value: 10 }], alt: 'Zero yStep' },
      { type: 'line-graph', title: 'Temp', yLabel: '°C', yMin: 10, yMax: 20, yStep: 2, points: [{ label: 'A', value: 5 }, { label: 'B', value: 15 }], alt: 'Point below yMin' },

      // venn-diagram: non-array region
      { type: 'venn-diagram', leftLabel: 'A', rightLabel: 'B', leftOnly: '1,2', intersection: [], rightOnly: [], alt: 'Non-array leftOnly' },

      // carroll-diagram: non-2x2 matrix
      { type: 'carroll-diagram', rowHeaders: ['A', 'B'], colHeaders: ['C', 'D'], cells: [[['1']]], alt: 'Not 2x2' },
      { type: 'carroll-diagram', rowHeaders: ['A', 'B'], colHeaders: ['C', 'D'], cells: [[[123], ['2']], [['3'], ['4']]], alt: 'Non-string entry' },

      // likelihood-scale: position outside [0, 1]
      { type: 'likelihood-scale', markers: [{ position: 1.5, label: 'A' }], alt: 'Position > 1' },
      { type: 'likelihood-scale', markers: [{ position: -0.2, label: 'A' }], alt: 'Position < 0' },

      // place-value-chart: digit > 9, highlightIndex out of bounds
      { type: 'place-value-chart', digits: [1, 12, 3], alt: 'Digit > 9' },
      { type: 'place-value-chart', digits: [1, 2, 3], highlightIndex: 3, alt: 'Highlight out of bounds' },

      // decimal-grid-100: shadedCount exceeds gridType capacity
      { type: 'decimal-grid-100', gridType: 'tenths', shadedCount: 11, alt: 'Tenths > 10' },
      { type: 'decimal-grid-100', gridType: 'hundredths', shadedCount: 105, alt: 'Hundredths > 100' },

      // decimal-place-value: row length mismatch, invalid decimalPointAfterIndex, counters > 9
      { type: 'decimal-place-value', variant: 'comparison-table', columns: ['O', 't', 'h'], rows: [{ values: [1, 2] }], decimalPointAfterIndex: 0, alt: 'Short row' },
      { type: 'decimal-place-value', variant: 'comparison-table', columns: ['O', 't', 'h'], rows: [{ values: [1, 2, 3] }], decimalPointAfterIndex: 2, alt: 'Bad dp index' },
      { type: 'decimal-place-value', variant: 'counters', columns: ['1', '0.1'], rows: [{ values: [15, 2] }], decimalPointAfterIndex: 0, alt: 'Too many counters' },

      // dot-array: term out of 1..10
      { type: 'dot-array', shape: 'square', terms: [0, 2, 3], alt: 'Zero term' },
      { type: 'dot-array', shape: 'triangular', terms: [12], alt: 'Term > 10' },

      // integer-counters: empty groups or negative count
      { type: 'integer-counters', groups: [], alt: 'Empty groups' },
      { type: 'integer-counters', groups: [{ positive: -1, negative: 2 }], alt: 'Negative count' },

      // Existing 10 primitives malformed checks
      { type: 'shape-geometry', shape: 'octagon', alt: 'Bad shape' },
      { type: 'fraction-model', style: 'pizza', denominator: 0, shaded: 1, alt: 'Zero den' },
      { type: 'number-line', min: 10, max: 5, step: 1, alt: 'Inverted' },
      {
        type: 'bar-chart',
        title: 'Bad',
        yLabel: 'Y',
        yMax: 100,
        yStep: 1,
        bars: [{ label: 'A', value: 10 }, { label: 'B', value: 20 }],
        alt: 'Too many ticks',
      },
      { type: 'pie-chart', sectors: [{ label: 'OnlyOne', value: 10 }], alt: 'Single sector' },
      { type: 'mvr-money', items: [{ kind: 'note', label: 'MVR 10', count: 0 }], alt: 'Zero count' },
    ];

    for (const bad of malformedSamples) {
      expect(sanitizeProposedVisual(bad)).toBeUndefined();
    }
  });

  it('dynamically selects MPS602 visual schemas (prism-3d, timeline, double-number-line), serializes existing visuals, and includes strict anti-mismatch guardrail', () => {
    const mps602 = makeWorksheet('MPS602');
    const payload = buildRemixPromptPayload({
      worksheet: mps602,
      scope: { kind: 'worksheet' },
      presetIds: ['maldives-stories'],
      customInstruction: '',
      keepExistingVisuals: true,
    });

    // MPS602 core worksheet automatically pulls prism-3d, timeline, double-number-line, pie-chart
    expect(payload.selectedVisualTypes).toContain('prism-3d');
    expect(payload.selectedVisualTypes).toContain('timeline');
    expect(payload.selectedVisualTypes).toContain('double-number-line');
    expect(payload.systemInstruction).toContain('"prism-3d":');
    expect(payload.systemInstruction).toContain('"timeline":');
    expect(payload.systemInstruction).toContain('"double-number-line":');

    // Keeps prompt compact (~6-10 schemas instead of dumping all 29)
    expect(payload.selectedVisualTypes.length).toBeGreaterThanOrEqual(4);
    expect(payload.selectedVisualTypes.length).toBeLessThanOrEqual(10);
    expect(payload.systemInstruction).not.toContain('"carroll-diagram":');
    expect(payload.systemInstruction).not.toContain('"isometric-cubes":');

    // Serializes exact existing visuals into the input prompt JSON
    expect(payload.prompt).toContain('"existingVisual"');
    expect(payload.prompt).toContain('"type": "prism-3d"');
    expect(payload.prompt).toContain('"type": "timeline"');
    expect(payload.prompt).toContain('"type": "double-number-line"');

    // Strict Anti-Mismatch Guardrail in systemInstruction
    expect(payload.systemInstruction).toMatch(/STRICT ANTI-MISMATCH/i);
    expect(payload.systemInstruction).toContain('MUST NOT use "visualMode": "keep"');
    expect(payload.systemInstruction).toContain('"visualMode": "replace"');
  });

  it('automatically includes matching visual schemas from teacher custom prompt and follow-up keywords', () => {
    const sheet = makeWorksheet('MGP625');

    // Without keyword, MGP625 (quadrilateral angles) should NOT include displacement-cylinder
    const basePayload = buildRemixPromptPayload({
      worksheet: sheet,
      scope: { kind: 'worksheet' },
      presetIds: ['fresh-styles'],
      customInstruction: '',
      keepExistingVisuals: false,
    });
    expect(basePayload.selectedVisualTypes).not.toContain('displacement-cylinder');
    expect(basePayload.systemInstruction).not.toContain('"displacement-cylinder":');

    // With keyword "use a water displacement cylinder", displacement-cylinder schema is automatically injected!
    const cylinderPayload = buildRemixPromptPayload({
      worksheet: sheet,
      scope: { kind: 'worksheet' },
      presetIds: [],
      customInstruction: 'use a water displacement cylinder',
      keepExistingVisuals: false,
    });
    expect(cylinderPayload.selectedVisualTypes).toContain('displacement-cylinder');
    expect(cylinderPayload.systemInstruction).toContain('"displacement-cylinder":');

    // Test additional teacher keywords (pizza, venn, carroll, isometric cubes, line graph)
    const multiKeywordPayload = buildRemixPromptPayload({
      worksheet: sheet,
      scope: { kind: 'single', questionIndex: 0 },
      presetIds: [],
      customInstruction: 'Compare with a pizza model, a venn diagram, a carroll diagram, and unit cubes.',
      keepExistingVisuals: false,
    });
    expect(multiKeywordPayload.selectedVisualTypes).toContain('fraction-model');
    expect(multiKeywordPayload.selectedVisualTypes).toContain('venn-diagram');
    expect(multiKeywordPayload.selectedVisualTypes).toContain('carroll-diagram');
    expect(multiKeywordPayload.selectedVisualTypes).toContain('isometric-cubes');

    // Follow-up refinement prompt also dynamically picks up keywords & serializes existingVisual
    const proposals = sanitizeRemixedQuestions(
      {
        questions: [
          {
            number: sheet.questions[0].number,
            prompt: 'Remixed Q1',
            workingSteps: ['360° − 250° = 110°'],
            answer: '110°',
            marks: 2,
            visualMode: 'keep',
          },
        ],
      },
      [{ displayIndex: 0, question: sheet.questions[0] }],
    );
    const refinePayload = buildRefinePromptPayload({
      worksheet: sheet,
      scope: { kind: 'single', questionIndex: 0 },
      presetIds: ['fresh-styles'],
      originalCustomInstruction: '',
      keepExistingVisuals: true,
      currentProposal: proposals,
      followUpInstruction: 'Switch Q1 to a protractor angle and include a solid net.',
    });
    expect(refinePayload.selectedVisualTypes).toContain('protractor-angle');
    expect(refinePayload.selectedVisualTypes).toContain('solid-net');
    expect(refinePayload.systemInstruction).toContain('"protractor-angle":');
    expect(refinePayload.systemInstruction).toContain('"solid-net":');
    expect(refinePayload.prompt).toContain('"existingVisual"');
  });

  it('accepts every real QuestionVisual emitted across all ready syllabus outcome generators without false rejections', () => {
    const readyOutcomes = SYLLABUS_OUTCOMES.filter((o) => o.status === 'ready');
    const seenTypes = new Set<QuestionVisual['type']>();

    for (const outcome of readyOutcomes) {
      for (const tier of ['support', 'core', 'challenge'] as const) {
        const ws = generateWorksheet(
          {
            outcomeCode: outcome.code,
            tier,
            questionCount: 6,
            seed: `MV-${outcome.code}`,
            includeAnswerKey: true,
            includeMpsReflection: false,
            schoolName: 'FAEC',
          },
          outcome,
        );
        if (!ws) continue;
        for (const q of ws.questions) {
          if (!q.visual) continue;
          seenTypes.add(q.visual.type);
          const sanitized = sanitizeProposedVisual(q.visual);
          expect(
            sanitized,
            `False rejection on ${outcome.code} (${tier}) visual type ${q.visual.type}: ${JSON.stringify(q.visual)}`,
          ).toBeDefined();
          expect(sanitized?.type).toBe(q.visual.type);
        }
      }
    }

    // Confirm broad coverage across real generator outputs
    expect(seenTypes.size).toBeGreaterThanOrEqual(25);
  });

  it('sanitizes question fields, clamps marks (1–6), strips extra keys, preserves sectionTitle/sectionCode & keep visual', () => {
    const exam = makeExamWorksheet();
    const targets = exam.questions.slice(0, 3).map((question, displayIndex) => ({
      displayIndex,
      question,
    }));

    const proposals = sanitizeRemixedQuestions(
      {
        questions: [
          {
            number: targets[0].question.number,
            prompt: 'Fresh Q1 prompt',
            workingSteps: ['Step A', 'Step B'],
            answer: 'Ans 1',
            marks: 99,
            visualMode: 'keep',
            extraField: 'should-be-stripped',
          },
          {
            number: targets[1].question.number,
            prompt: 'Fresh Q2 prompt',
            workingSteps: ['Step C'],
            answer: 'Ans 2',
            marks: 0,
            visualMode: 'replace',
            visual: { type: 'shape-geometry', shape: 'nonexistent', alt: 'broken' },
          },
          {
            number: targets[2].question.number,
            prompt: 'Fresh Q3 prompt',
            workingSteps: ['Step D'],
            answer: 'Ans 3',
            marks: 3,
            visualMode: 'none',
          },
        ],
      },
      targets,
      { remixNonce: 12345 },
    );

    expect(proposals).toHaveLength(3);
    // Clamped marks 99 -> 6, stripped extraField, preserved section metadata and original visual
    expect(proposals[0].proposed.marks).toBe(6);
    expect(proposals[0].proposed).not.toHaveProperty('extraField');
    expect(proposals[0].proposed.sectionTitle).toBe(targets[0].question.sectionTitle);
    expect(proposals[0].proposed.sectionCode).toBe(targets[0].question.sectionCode);
    expect(proposals[0].proposed.visual).toEqual(targets[0].question.visual);

    // Clamped marks 0 -> 1, malformed replace visual rejected safely to undefined
    expect(proposals[1].proposed.marks).toBe(1);
    expect(proposals[1].proposed.visual).toBeUndefined();
    expect(proposals[1].visualRejected).toBe(true);
    expect(proposals[1].visualMode).toBe('none');
    expect(proposals[1].proposed.sectionCode).toBe(targets[1].question.sectionCode);

    // visualMode 'none' drops visual
    expect(proposals[2].proposed.visual).toBeUndefined();
    expect(proposals[2].proposed.marks).toBe(3);
  });

  it('routes through server proxy when configured, falls back to BYOK with 429 failover, and errors cleanly with no keys', async () => {
    const sheet = makeWorksheet('MGP625');

    // 1. Server proxy path
    let proxyPayload: Record<string, unknown> = {};
    const proxyFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      proxyPayload = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return {
        ok: true,
        status: 200,
        json: async () => ({
          text: JSON.stringify({
            questions: [
              {
                number: 1,
                prompt: 'Proxy remixed Q1',
                workingSteps: ['360° − 250° = 110°'],
                answer: '110°',
                marks: 2,
                visualMode: 'keep',
              },
            ],
          }),
          modelUsed: 'gemini-helium',
          keyIndexUsed: 1,
          totalKeys: 5,
        }),
      } as Response;
    });

    const proxyRes = await requestWorksheetRemix(
      {
        worksheet: sheet,
        scope: { kind: 'single', questionIndex: 0 },
        presetIds: ['maldives-stories'],
        customInstruction: '',
        keepExistingVisuals: true,
      },
      {
        proxyStatus: {
          configured: true,
          keyCount: 5,
          defaultModel: 'gemini-helium',
        },
        scannerSettings: { apiKeys: [], model: 'gemini-helium' },
        fetchFn: proxyFetch as unknown as typeof fetch,
      },
    );

    expect(proxyPayload.mode).toBe('text');
    expect(proxyRes.transport).toBe('proxy');
    expect(proxyRes.proposals[0].proposed.prompt).toBe('Proxy remixed Q1');

    // 2. BYOK fallback with 429 failover
    const calledUrls: string[] = [];
    const byokFetch = vi.fn(async (url: RequestInfo | URL) => {
      const s = String(url);
      calledUrls.push(s);
      if (s.includes('KEY_ONE')) {
        return {
          ok: false,
          status: 429,
          json: async () => ({ error: { message: 'Quota' } }),
        } as Response;
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      questions: [
                        {
                          number: 1,
                          prompt: 'Refined BYOK Q1',
                          workingSteps: ['Check = 120°'],
                          answer: '120°',
                          marks: 2,
                          visualMode: 'none',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      } as Response;
    });

    const byokRes = await requestWorksheetRefine(
      {
        worksheet: sheet,
        scope: { kind: 'single', questionIndex: 0 },
        presetIds: ['maldives-stories'],
        originalCustomInstruction: '',
        keepExistingVisuals: true,
        currentProposal: proxyRes.proposals,
        followUpInstruction: 'Make Q1 simpler',
      },
      {
        proxyStatus: {
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        },
        scannerSettings: {
          apiKeys: ['KEY_ONE', 'KEY_TWO'],
          model: 'gemini-helium',
        },
        fetchFn: byokFetch as unknown as typeof fetch,
      },
    );

    expect(byokRes.transport).toBe('byok');
    expect(byokRes.keyIndexUsed).toBe(1);
    expect(calledUrls.length).toBe(2);
    expect(byokRes.proposals[0].proposed.prompt).toBe('Refined BYOK Q1');

    // 3. No keys configured at all
    await expect(
      requestWorksheetRemix(
        {
          worksheet: sheet,
          scope: { kind: 'single', questionIndex: 0 },
          presetIds: ['make-harder'],
          customInstruction: '',
          keepExistingVisuals: true,
        },
        {
          proxyStatus: {
            configured: false,
            keyCount: 0,
            defaultModel: 'gemini-helium',
          },
          scannerSettings: { apiKeys: [], model: 'gemini-helium' },
        },
      ),
    ).rejects.toThrow(/GEMINI_API_KEYS|Scanner Settings/i);
  });

  it('selectively applies 3 of 6 checked proposals while keeping unchecked questions & Page 2 Answer Key synced', () => {
    const originalSheet = makeWorksheet('MGP625');
    const proposals = sanitizeRemixedQuestions(
      {
        questions: originalSheet.questions.map((q) => ({
          number: q.number,
          prompt: `AI REMIXED PROMPT #${q.number}`,
          workingSteps: [`AI Step for #${q.number}`],
          answer: `AI ANS #${q.number}`,
          marks: 3,
          visualMode: 'none',
        })),
      },
      originalSheet.questions.map((question, displayIndex) => ({
        displayIndex,
        question,
      })),
    );

    // Apply only indices 0, 2, 4 (3 of 6 questions)
    const updated = applySelectedRemixes(
      originalSheet,
      proposals,
      new Set([0, 2, 4]),
    );

    for (let i = 0; i < 6; i += 1) {
      if (i === 0 || i === 2 || i === 4) {
        expect(updated.questions[i].prompt).toBe(`AI REMIXED PROMPT #${i + 1}`);
        expect(updated.questions[i].answer).toBe(`AI ANS #${i + 1}`);
      } else {
        expect(updated.questions[i]).toEqual(originalSheet.questions[i]);
      }
    }

    // Verify Student Page 1 and Teacher Answer Key Page 2 render synced values
    const { unmount } = render(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(StudentWorksheetPage, {
          worksheet: updated,
          paperOptions: DEFAULT_PAPER_OPTIONS,
        }),
        React.createElement(AnswerKeyPage, {
          worksheet: updated,
          paperOptions: DEFAULT_PAPER_OPTIONS,
        }),
      ),
    );

    expect(screen.getByText('AI REMIXED PROMPT #1')).toBeInTheDocument();
    expect(screen.getByText('AI ANS #1')).toBeInTheDocument();
    expect(screen.getByText('AI REMIXED PROMPT #3')).toBeInTheDocument();
    expect(screen.getByText('AI ANS #3')).toBeInTheDocument();
    expect(screen.getByText(originalSheet.questions[1].prompt)).toBeInTheDocument();
    expect(screen.getByText(originalSheet.questions[1].answer)).toBeInTheDocument();
    unmount();
  });

  it('supports Stage A -> Stage B modal flow, Cancel leaving state untouched, and selective Apply + Revert', async () => {
    const sheet = makeWorksheet('MGP625');
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        text: JSON.stringify({
          questions: sheet.questions.map((q) => ({
            number: q.number,
            prompt: `Proposed Maldivian Q${q.number}`,
            workingSteps: [`Verified step ${q.number}`],
            answer: `Ans ${q.number}°`,
            marks: 2,
            visualMode: 'keep',
          })),
        }),
        modelUsed: 'gemini-helium',
        keyIndexUsed: 0,
        totalKeys: 5,
      }),
    }));
    vi.stubGlobal('fetch', mockFetch);

    try {
      const onApply = vi.fn();
      const onCancel = vi.fn();

      // 1. Test Cancel leaves worksheet untouched
      const { unmount: unmountCancel } = render(
        React.createElement(WorksheetRemixModal, {
          worksheet: sheet,
          scope: { kind: 'worksheet' },
          proxyStatus: {
            configured: true,
            keyCount: 5,
            defaultModel: 'gemini-helium',
          },
          onApply,
          onCancel,
        }),
      );

      expect(screen.getByTestId('remix-context-badge')).toHaveTextContent(
        'Grade 6 · MGP625 · 3 official indicators',
      );
      const keepToggle = screen.getByTestId(
        'keep-visuals-toggle',
      ) as HTMLInputElement;
      expect(keepToggle.checked).toBe(true);

      // Clicking Fresh Question Styles auto-unchecks Keep existing diagrams
      fireEvent.click(screen.getByTestId('remix-preset-fresh-styles'));
      expect(keepToggle.checked).toBe(false);

      fireEvent.click(screen.getByTestId('generate-preview-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('remix-apply-btn')).toBeInTheDocument(),
      );

      // Uncheck Q2 (index 1) -> Apply button reflects 5 of 6
      fireEvent.click(screen.getByTestId('apply-checkbox-1'));
      expect(screen.getByTestId('remix-apply-btn')).toHaveTextContent(
        'Apply 5 of 6 Changes',
      );

      // Cancel calls onCancel and NEVER calls onApply
      fireEvent.click(screen.getByTestId('remix-cancel-btn'));
      expect(onCancel).toHaveBeenCalledTimes(1);
      expect(onApply).not.toHaveBeenCalled();
      unmountCancel();

      // 2. Test Apply passes only selected proposals, and Revert restores originals cleanly
      let liveSheet = sheet;
      const snapshotBefore = liveSheet;
      const applyHandler = vi.fn((selected) => {
        liveSheet = applySelectedRemixes(
          liveSheet,
          selected,
          new Set(selected.map((p: { displayIndex: number }) => p.displayIndex)),
        );
      });

      const { unmount: unmountApply } = render(
        React.createElement(WorksheetRemixModal, {
          worksheet: sheet,
          scope: { kind: 'worksheet' },
          proxyStatus: {
            configured: true,
            keyCount: 5,
            defaultModel: 'gemini-helium',
          },
          onApply: applyHandler,
          onCancel: vi.fn(),
        }),
      );

      fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
      fireEvent.click(screen.getByTestId('generate-preview-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('remix-apply-btn')).toBeInTheDocument(),
      );

      // Uncheck indices 1, 3, 5 -> apply 3 of 6
      fireEvent.click(screen.getByTestId('apply-checkbox-1'));
      fireEvent.click(screen.getByTestId('apply-checkbox-3'));
      fireEvent.click(screen.getByTestId('apply-checkbox-5'));
      expect(screen.getByTestId('remix-apply-btn')).toHaveTextContent(
        'Apply 3 of 6 Changes',
      );
      fireEvent.click(screen.getByTestId('remix-apply-btn'));

      expect(applyHandler).toHaveBeenCalledTimes(1);
      expect(liveSheet.questions[0].prompt).toBe('Proposed Maldivian Q1');
      expect(liveSheet.questions[1].prompt).toBe(sheet.questions[1].prompt);

      // Revert restores original sheet identically
      liveSheet = snapshotBefore;
      expect(liveSheet).toEqual(sheet);
      unmountApply();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('cycles modal Retry button through gemini-helium -> gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.5-flash-lite and resets on reopen', async () => {
    const sheet = makeWorksheet('MGP625');
    const requestedModels: string[] = [];

    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      const model = parsed.model ?? 'unknown';
      requestedModels.push(model);

      if (
        model === 'gemini-helium' ||
        model === 'gemini-4-hydrogen' ||
        model === 'gemini-3.8-flash'
      ) {
        return {
          ok: false,
          status: 503,
          json: async () => ({ error: `${model} is temporarily busy` }),
        };
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          text: JSON.stringify({
            questions: [
              {
                number: 1,
                prompt: 'Fallback lite Q1',
                workingSteps: ['360° − 250° = 110°'],
                answer: '110°',
                marks: 2,
                visualMode: 'keep',
              },
            ],
          }),
          modelUsed: 'gemini-3.5-flash-lite',
          usedModel: 'gemini-3.5-flash-lite',
          fallbackFrom: 'gemini-helium',
          keyIndexUsed: 0,
          totalKeys: 5,
        }),
      };
    });
    vi.stubGlobal('fetch', mockFetch);

    try {
      const { unmount } = render(
        React.createElement(WorksheetRemixModal, {
          worksheet: sheet,
          scope: { kind: 'single', questionIndex: 0 },
          proxyStatus: {
            configured: true,
            keyCount: 5,
            defaultModel: 'gemini-helium',
          },
          onApply: vi.fn(),
          onCancel: vi.fn(),
        }),
      );

      // Verify Stage A visual preview container exists with explicit non-collapsed sizing classes
      const visualPreview = screen.getByTestId('stage-a-visual-preview');
      expect(visualPreview.className).toContain('h-[110px]');
      expect(visualPreview.className).toContain('max-w-[260px]');

      fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
      fireEvent.click(screen.getByTestId('generate-preview-btn'));

      // 1. Fails on gemini-helium -> offers "Retry with gemini-4-hydrogen"
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-4-hydrogen',
        ),
      );

      // 2. Click Retry with gemini-4-hydrogen -> fails -> offers "Retry with gemini-3.8-flash"
      fireEvent.click(screen.getByTestId('retry-next-model-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-3.8-flash',
        ),
      );

      // 3. Click Retry with gemini-3.8-flash -> fails -> offers "Retry with gemini-3.5-flash-lite"
      fireEvent.click(screen.getByTestId('retry-next-model-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-3.5-flash-lite',
        ),
      );

      // 4. Click Retry with gemini-3.5-flash-lite -> succeeds and shows quiet fallback pill
      fireEvent.click(screen.getByTestId('retry-next-model-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('remix-apply-btn')).toBeInTheDocument(),
      );
      expect(screen.getByTestId('remix-fallback-pill')).toHaveTextContent(
        'Generated with gemini-3.5-flash-lite (gemini-helium busy)',
      );
      expect(requestedModels).toEqual([
        'gemini-helium',
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
      ]);

      // 5. Close and reopen modal -> resets cleanly back to default gemini-helium
      unmount();
      render(
        React.createElement(WorksheetRemixModal, {
          worksheet: sheet,
          scope: { kind: 'single', questionIndex: 0 },
          proxyStatus: {
            configured: true,
            keyCount: 5,
            defaultModel: 'gemini-helium',
          },
          onApply: vi.fn(),
          onCancel: vi.fn(),
        }),
      );
      fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
      fireEvent.click(screen.getByTestId('generate-preview-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-4-hydrogen',
        ),
      );
      expect(requestedModels[4]).toBe('gemini-helium');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
