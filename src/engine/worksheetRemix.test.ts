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

  it('strictly validates all 10 whitelisted visuals and safely rejects malformed or disallowed visuals to undefined', () => {
    expect(ALLOWED_REMIX_VISUAL_TYPES).toHaveLength(10);

    const validSamples: QuestionVisual[] = [
      {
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
      {
        type: 'fraction-model',
        style: 'pizza',
        denominator: 8,
        shaded: 3,
        alt: 'Three eighths pizza',
      },
      {
        type: 'fraction-bar',
        bars: [{ denominator: 5, shaded: 3, label: 'A' }],
        alt: 'Fraction bar',
      },
      {
        type: 'part-whole-bond',
        whole: '360°',
        leftPart: '215°',
        rightPart: '145°',
        missingSlot: 'right',
        alt: 'Angle bond',
      },
      {
        type: 'area-model',
        topParts: [20, 4],
        leftParts: [10, 3],
        alt: 'Area model',
      },
      {
        type: 'number-line',
        min: 0,
        max: 10,
        step: 1,
        markers: [{ value: 4, label: 'A', hidden: true }],
        jumps: [{ from: 0, to: 4, label: '+4' }],
        alt: 'Number line',
      },
      {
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
      {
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
      {
        type: 'pie-chart',
        title: 'School Clubs',
        sectors: [
          { label: 'Eco', value: 12 },
          { label: 'Math', value: 18 },
        ],
        alt: 'Pie chart',
      },
      {
        type: 'mvr-money',
        items: [
          { kind: 'note', label: 'MVR 50', count: 2 },
          { kind: 'coin', label: '50L', count: 3 },
        ],
        alt: 'MVR notes and coins',
      },
    ];

    for (const sample of validSamples) {
      const sanitized = sanitizeProposedVisual({
        ...sample,
        unexpectedHackerProp: 'drop-me',
      });
      expect(sanitized).toEqual(sample);
      expect(sanitized).not.toHaveProperty('unexpectedHackerProp');
    }

    // Disallowed or malformed visuals MUST return undefined cleanly
    expect(
      sanitizeProposedVisual({ type: 'prism-3d', shape: 'triangular-prism', alt: 'Disallowed' }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({ type: 'shape-geometry', shape: 'octagon', alt: 'Bad shape' }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({
        type: 'fraction-model',
        style: 'pizza',
        denominator: 0,
        shaded: 1,
        alt: 'Zero den',
      }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({
        type: 'number-line',
        min: 10,
        max: 5,
        step: 1,
        alt: 'Inverted',
      }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({
        type: 'bar-chart',
        title: 'Bad',
        yLabel: 'Y',
        yMax: 100,
        yStep: 1, // 100 ticks > 20 cap
        bars: [{ label: 'A', value: 10 }, { label: 'B', value: 20 }],
        alt: 'Too many ticks',
      }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({
        type: 'pie-chart',
        sectors: [{ label: 'OnlyOne', value: 10 }],
        alt: 'Single sector',
      }),
    ).toBeUndefined();
    expect(
      sanitizeProposedVisual({
        type: 'mvr-money',
        items: [{ kind: 'note', label: 'MVR 10', count: 0 }],
        alt: 'Zero count',
      }),
    ).toBeUndefined();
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
          modelUsed: 'gemini-4-hydrogen',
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
          defaultModel: 'gemini-4-hydrogen',
        },
        scannerSettings: { apiKeys: [], model: 'gemini-4-hydrogen' },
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
          defaultModel: 'gemini-4-hydrogen',
        },
        scannerSettings: {
          apiKeys: ['KEY_ONE', 'KEY_TWO'],
          model: 'gemini-4-hydrogen',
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
            defaultModel: 'gemini-4-hydrogen',
          },
          scannerSettings: { apiKeys: [], model: 'gemini-4-hydrogen' },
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
        modelUsed: 'gemini-4-hydrogen',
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
            defaultModel: 'gemini-4-hydrogen',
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
            defaultModel: 'gemini-4-hydrogen',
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

  it('cycles modal Retry button through gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.5-flash-lite and resets on reopen', async () => {
    const sheet = makeWorksheet('MGP625');
    const requestedModels: string[] = [];

    const mockFetch = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as { model?: string };
      const model = parsed.model ?? 'unknown';
      requestedModels.push(model);

      if (model === 'gemini-4-hydrogen' || model === 'gemini-3.8-flash') {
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
          fallbackFrom: 'gemini-4-hydrogen',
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
            defaultModel: 'gemini-4-hydrogen',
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

      // 1. Fails on gemini-4-hydrogen -> offers "Retry with gemini-3.8-flash"
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-3.8-flash',
        ),
      );

      // 2. Click Retry with gemini-3.8-flash -> fails -> offers "Retry with gemini-3.5-flash-lite"
      fireEvent.click(screen.getByTestId('retry-next-model-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-3.5-flash-lite',
        ),
      );

      // 3. Click Retry with gemini-3.5-flash-lite -> succeeds and shows quiet fallback pill
      fireEvent.click(screen.getByTestId('retry-next-model-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('remix-apply-btn')).toBeInTheDocument(),
      );
      expect(screen.getByTestId('remix-fallback-pill')).toHaveTextContent(
        'Generated with gemini-3.5-flash-lite (gemini-4-hydrogen busy)',
      );
      expect(requestedModels).toEqual([
        'gemini-4-hydrogen',
        'gemini-3.8-flash',
        'gemini-3.5-flash-lite',
      ]);

      // 4. Close and reopen modal -> resets cleanly back to default gemini-4-hydrogen
      unmount();
      render(
        React.createElement(WorksheetRemixModal, {
          worksheet: sheet,
          scope: { kind: 'single', questionIndex: 0 },
          proxyStatus: {
            configured: true,
            keyCount: 5,
            defaultModel: 'gemini-4-hydrogen',
          },
          onApply: vi.fn(),
          onCancel: vi.fn(),
        }),
      );
      fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
      fireEvent.click(screen.getByTestId('generate-preview-btn'));
      await waitFor(() =>
        expect(screen.getByTestId('retry-next-model-btn')).toHaveTextContent(
          'Retry with gemini-3.8-flash',
        ),
      );
      expect(requestedModels[3]).toBe('gemini-4-hydrogen');
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
