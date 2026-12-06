import { generateWorksheet } from './generators/registry';
import { clampStartNumber } from './paperOptions';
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

/**
 * Filters out teacher-removed questions (by source index) and sequentially
 * renumbers the remaining questions starting at `startNumber` (clamped 1–50).
 * Guarantees at least 1 question always remains if the source worksheet is non-empty.
 */
export function finalizeQuestionList(
  worksheet: GeneratedWorksheet,
  removedSourceIndices: ReadonlySet<number>,
  startNumber = 1,
): { worksheet: GeneratedWorksheet; sourceIndices: number[] } {
  const safeStart = clampStartNumber(startNumber);
  const allIndices = worksheet.questions.map((_, i) => i);
  let keptIndices = allIndices.filter((i) => !removedSourceIndices.has(i));
  if (keptIndices.length === 0 && allIndices.length > 0) {
    keptIndices = [allIndices[0]];
  }

  return {
    sourceIndices: keptIndices,
    worksheet: {
      ...worksheet,
      questions: keptIndices.map((srcIdx, displayPos) => ({
        ...worksheet.questions[srcIdx],
        number: safeStart + displayPos,
      })),
    },
  };
}
