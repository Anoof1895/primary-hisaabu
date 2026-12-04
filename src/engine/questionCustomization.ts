import { generateWorksheet } from './generators/registry';
import type {
  GeneratedWorksheet,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from './types';

const MAX_SWAP_ATTEMPTS = 12;

function normalizePrompt(prompt: string): string {
  return prompt.trim().replace(/\s+/g, ' ');
}

/**
 * Deterministically generates a single replacement question for `questionIndex`
 * using a derived sub-seed (`${seed}-SWAP-${index}-${swapCount}`) via the
 * existing registry generator — without modifying any of the 68 generators.
 *
 * Picks the first candidate whose prompt does not duplicate any prompt currently
 * shown on the worksheet.
 */
export function generateReplacementQuestion(
  config: WorksheetConfig,
  outcome: SyllabusOutcome,
  questionIndex: number,
  swapCount: number,
  existingPrompts: ReadonlySet<string>,
): QuestionItem | null {
  let fallbackCandidate: QuestionItem | null = null;

  for (let attempt = 0; attempt < MAX_SWAP_ATTEMPTS; attempt += 1) {
    const derivedSeed =
      attempt === 0
        ? `${config.seed}-SWAP-${questionIndex}-${swapCount}`
        : `${config.seed}-SWAP-${questionIndex}-${swapCount}-${attempt}`;

    const candidateSheet = generateWorksheet(
      {
        ...config,
        seed: derivedSeed,
      },
      outcome,
    );

    if (!candidateSheet || candidateSheet.questions.length === 0) {
      return null;
    }

    const total = candidateSheet.questions.length;
    const startIdx = questionIndex % total;

    for (let offset = 0; offset < total; offset += 1) {
      const candidate = candidateSheet.questions[(startIdx + offset) % total];
      if (!fallbackCandidate) {
        fallbackCandidate = candidate;
      }
      if (!existingPrompts.has(normalizePrompt(candidate.prompt))) {
        return {
          ...candidate,
          id: `${config.outcomeCode}-${config.seed}-swap-${questionIndex}-${swapCount}`,
          number: questionIndex + 1,
        };
      }
    }
  }

  if (!fallbackCandidate) {
    return null;
  }

  return {
    ...fallbackCandidate,
    id: `${config.outcomeCode}-${config.seed}-swap-${questionIndex}-${swapCount}`,
    number: questionIndex + 1,
  };
}

/**
 * Applies per-question swaps and inline prompt edits to a generated worksheet,
 * keeping question numbers sequential and Answer Key entries automatically synced.
 */
export function applyQuestionCustomizations(
  worksheet: GeneratedWorksheet,
  swappedQuestions: Readonly<Record<number, QuestionItem>>,
  editedPrompts: Readonly<Record<number, string>>,
): GeneratedWorksheet {
  const hasSwaps = Object.keys(swappedQuestions).length > 0;
  const hasEdits = Object.keys(editedPrompts).length > 0;
  if (!hasSwaps && !hasEdits) {
    return worksheet;
  }

  return {
    ...worksheet,
    questions: worksheet.questions.map((question, index) => {
      const base = swappedQuestions[index] ?? question;
      const edited = editedPrompts[index];
      return {
        ...base,
        number: index + 1,
        prompt: edited !== undefined ? edited : base.prompt,
      };
    }),
  };
}
