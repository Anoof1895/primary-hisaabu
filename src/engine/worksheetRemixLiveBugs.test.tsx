import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { WorksheetRemixModal } from '../components/WorksheetRemixModal';
import { getOutcomeByCode } from '../data/syllabus';
import { numberToDhivehiWords } from './dhivehi';
import { generateWorksheet } from './generators/registry';
import type { GeneratedWorksheet, WorksheetConfig } from './types';
import {
  buildRemixPromptPayload,
  resetRemixByokRotationIndex,
  sanitizeRemixedQuestions,
} from './worksheetRemix';

function makeNan404Worksheet(): GeneratedWorksheet {
  const outcome = getOutcomeByCode('NAN404');
  if (!outcome) throw new Error('Missing NAN404 outcome');
  const config: WorksheetConfig = {
    outcomeCode: 'NAN404',
    tier: 'core',
    questionCount: 6,
    seed: 'MV-4K9P',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
  const sheet = generateWorksheet(config, outcome);
  if (!sheet) throw new Error('Missing NAN404 generator');
  return sheet;
}

describe('Worksheet AI Remix live-tested bug fixes', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    resetRemixByokRotationIndex();
    localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('preserves AI-remixed questions when switching questionCount 6 -> 8 and 8 -> 4', async () => {
    const remixedPayload = {
      questions: [1, 2, 3, 4, 5, 6].map((num) => ({
        number: num,
        prompt: `AI Remixed Question ${num} custom prompt`,
        workingSteps: [`Step 1 for Q${num}`],
        answer: `AI Answer ${num}`,
        marks: 2,
        answerLines: 2,
        workspace: 'lines',
        visualMode: 'none',
      })),
    };

    global.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      if (
        url.includes('/api/scan-marksheet') &&
        (!init?.method || init.method === 'GET')
      ) {
        return new Response(
          JSON.stringify({
            configured: true,
            keyCount: 1,
            defaultModel: 'gemini-2.5-flash',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/api/scan-marksheet') && init?.method === 'POST') {
        return new Response(
          JSON.stringify({
            text: JSON.stringify(remixedPayload),
            modelUsed: 'gemini-2.5-flash',
            keyIndexUsed: 0,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    }) as typeof fetch;

    render(<App />);

    // Open AI Remix modal from TopActionBar and wait for proxy status to load
    const openRemixBtn = screen.getByTestId('ai-remix-toolbar-btn');
    fireEvent.click(openRemixBtn);
    await screen.findByText(/Server Proxy/i);

    // Select a preset and generate preview
    fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
    fireEvent.click(screen.getByTestId('generate-preview-btn'));

    // Wait for Stage B review and apply all 6 changes
    const applyBtn = await screen.findByTestId('remix-apply-btn');
    fireEvent.click(applyBtn);

    // Verify 6 remixed questions are active
    await waitFor(() => {
      expect(screen.getByTestId('ai-remix-revert-banner')).toHaveTextContent(
        'AI Remixed (6 questions)',
      );
    });
    for (let i = 1; i <= 6; i += 1) {
      expect(
        screen.getByText(`AI Remixed Question ${i} custom prompt`),
      ).toBeInTheDocument();
      expect(screen.getByText(`AI Answer ${i}`)).toBeInTheDocument();
    }

    // Switch questionCount from 6 -> 8
    fireEvent.click(screen.getByRole('radio', { name: '8' }));

    // Q1-Q6 keep their AI-remixed prompts & answers, banner still reports 6 visible remixed questions
    expect(screen.getByTestId('ai-remix-revert-banner')).toHaveTextContent(
      'AI Remixed (6 questions)',
    );
    for (let i = 1; i <= 6; i += 1) {
      expect(
        screen.getByText(`AI Remixed Question ${i} custom prompt`),
      ).toBeInTheDocument();
      expect(screen.getByText(`AI Answer ${i}`)).toBeInTheDocument();
    }
    // Q7 & Q8 appended cleanly (8 questions total on student page)
    expect(screen.getByText('7.')).toBeInTheDocument();
    expect(screen.getByText('8.')).toBeInTheDocument();

    // Switch questionCount from 8 -> 4
    fireEvent.click(screen.getByRole('radio', { name: '4' }));

    // Q1-Q4 keep their AI-remixed prompts & answers, banner updates to 4 visible remixed questions
    expect(screen.getByTestId('ai-remix-revert-banner')).toHaveTextContent(
      'AI Remixed (4 questions)',
    );
    for (let i = 1; i <= 4; i += 1) {
      expect(
        screen.getByText(`AI Remixed Question ${i} custom prompt`),
      ).toBeInTheDocument();
      expect(screen.getByText(`AI Answer ${i}`)).toBeInTheDocument();
    }
    expect(
      screen.queryByText('AI Remixed Question 5 custom prompt'),
    ).not.toBeInTheDocument();
  });

  it('generates exact Faruma dhivehiText from dhivehiNumber and handles fallback preservation cleanly', () => {
    const sheet = makeNan404Worksheet();
    const dhivehiQuestionIdx = sheet.questions.findIndex((q) =>
      Boolean(q.dhivehiText),
    );
    expect(dhivehiQuestionIdx).toBeGreaterThanOrEqual(0);
    const dhivehiQuestion = sheet.questions[dhivehiQuestionIdx];

    // 1. Prompt payload includes dhivehiText and Dhivehi number-reading guidance
    const payload = buildRemixPromptPayload({
      worksheet: sheet,
      scope: { kind: 'single', questionIndex: dhivehiQuestionIdx },
      presetIds: ['maldives-stories'],
      customInstruction: '',
      keepExistingVisuals: true,
    });
    expect(payload.prompt).toContain(dhivehiQuestion.dhivehiText!);
    expect(payload.prompt).toContain('dhivehiNumber');
    expect(payload.systemInstruction).toContain('dhivehiNumber');

    // 2. sanitizeRemixedQuestions converts dhivehiNumber: 843215 to exact Faruma Thaana
    const expectedThaana = numberToDhivehiWords(843215);
    const proposalsFromNumber = sanitizeRemixedQuestions(
      {
        questions: [
          {
            number: dhivehiQuestion.number,
            prompt:
              'Read the number written in Dhivehi below. Write it in numerals and in English words.',
            dhivehiNumber: 843215,
            workingSteps: ['Read each place value group in Dhivehi.'],
            answer: '843,215 (eight hundred forty-three thousand, two hundred fifteen)',
            marks: 2,
            workspace: 'lines',
            answerLines: 2,
            visualMode: 'none',
          },
        ],
      },
      [{ displayIndex: dhivehiQuestionIdx, question: dhivehiQuestion }],
    );
    expect(proposalsFromNumber).toHaveLength(1);
    expect(proposalsFromNumber[0].proposed.dhivehiText).toBe(expectedThaana);

    // 3. Fallback: strips leaked 6-digit numeral from prompt and derives exact Faruma Thaana
    const proposalsFromLeakedNumeral = sanitizeRemixedQuestions(
      {
        questions: [
          {
            number: dhivehiQuestion.number,
            prompt: 'Read the 6-digit number given in Dhivehi: 843,215',
            workingSteps: ['Convert to numerals.'],
            answer: '843,215',
            marks: 2,
            workspace: 'lines',
            answerLines: 2,
            visualMode: 'none',
          },
        ],
      },
      [{ displayIndex: dhivehiQuestionIdx, question: dhivehiQuestion }],
    );
    expect(proposalsFromLeakedNumeral[0].proposed.dhivehiText).toBe(
      expectedThaana,
    );
    expect(proposalsFromLeakedNumeral[0].proposed.prompt).not.toContain(
      '843,215',
    );

    // 4. Fallback: preserves original.dhivehiText when prompt mentions Dhivehi without dhivehiNumber
    const proposalsPreserved = sanitizeRemixedQuestions(
      {
        questions: [
          {
            number: dhivehiQuestion.number,
            prompt: 'Read the Dhivehi number shown below and write it in numerals.',
            workingSteps: ['Read the Thaana words.'],
            answer: dhivehiQuestion.answer,
            marks: 2,
            workspace: 'lines',
            answerLines: 2,
            visualMode: 'none',
          },
        ],
      },
      [{ displayIndex: dhivehiQuestionIdx, question: dhivehiQuestion }],
    );
    expect(proposalsPreserved[0].proposed.dhivehiText).toBe(
      dhivehiQuestion.dhivehiText,
    );
  });

  it('renders Faruma dhivehiText in WorksheetRemixModal Stage A and Stage B previews', async () => {
    const sheet = makeNan404Worksheet();
    const dhivehiQuestionIdx = sheet.questions.findIndex((q) =>
      Boolean(q.dhivehiText),
    );
    expect(dhivehiQuestionIdx).toBeGreaterThanOrEqual(0);
    const dhivehiQuestion = sheet.questions[dhivehiQuestionIdx];
    const expectedThaana = numberToDhivehiWords(843215);

    global.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          text: JSON.stringify({
            questions: [
              {
                number: dhivehiQuestion.number,
                prompt:
                  'Read the number written in Dhivehi below. Write it in numerals and in English words.',
                dhivehiNumber: 843215,
                workingSteps: ['Read the Dhivehi words carefully.'],
                answer: '843,215',
                marks: 2,
                workspace: 'lines',
                answerLines: 2,
                visualMode: 'none',
              },
            ],
          }),
          modelUsed: 'gemini-2.5-flash',
          keyIndexUsed: 0,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;

    render(
      <WorksheetRemixModal
        worksheet={sheet}
        scope={{ kind: 'single', questionIndex: dhivehiQuestionIdx }}
        proxyStatus={{
          configured: true,
          keyCount: 1,
          defaultModel: 'gemini-2.5-flash',
        }}
        onApply={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    // Stage A shows original Faruma dhivehiText
    const stageADhivehi = screen.getByTestId('stage-a-dhivehi-preview');
    expect(stageADhivehi).toHaveTextContent(dhivehiQuestion.dhivehiText!);
    expect(stageADhivehi.querySelector('.dhivehi[lang="dv"]')).not.toBeNull();

    // Generate preview -> Stage B shows both original and proposed Faruma dhivehiText
    fireEvent.click(screen.getByTestId('remix-preset-maldives-stories'));
    fireEvent.click(screen.getByTestId('generate-preview-btn'));

    const stageBOriginal = await screen.findByTestId(
      `stage-b-original-dhivehi-${dhivehiQuestionIdx}`,
    );
    const stageBProposed = screen.getByTestId(
      `stage-b-proposed-dhivehi-${dhivehiQuestionIdx}`,
    );

    expect(stageBOriginal).toHaveTextContent(dhivehiQuestion.dhivehiText!);
    expect(stageBProposed).toHaveTextContent(expectedThaana);
    expect(stageBProposed.querySelector('.dhivehi[lang="dv"]')).not.toBeNull();
  });
});
