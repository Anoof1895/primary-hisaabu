import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import {
  canonicalAnswerKey,
  generateUnitPuzzlePairs,
} from '../puzzlePairs';
import { createRng, normalizeSeed } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export interface CodebreakerPhrase {
  id: string;
  category: 'Maldives Island Fact' | 'Math Joke';
  /** Prompt/setup shown above the secret message (e.g. joke setup or fact intro) */
  setup: string;
  /** Uppercase A–Z and spaces only */
  text: string;
}

export interface CodebreakerClue {
  questionNumber: number;
  prompt: string;
  answer: string;
  letter: string;
  outcomeCode: string;
}

export interface CodebreakerDecoderTile {
  answer: string;
  letter: string;
}

export interface CodebreakerMessageSlot {
  /** Letter in the secret phrase, e.g. 'M' */
  letter: string;
  /** 1-based question number whose answer decodes to this letter */
  questionNumber: number;
}

export interface GeneratedCodebreakerPuzzle {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  phrase: CodebreakerPhrase;
  clues: CodebreakerClue[];
  /** Shuffled Answer -> Letter lookup box */
  decoderTiles: CodebreakerDecoderTile[];
  /** Secret message grouped by word so lines never split a word */
  messageWords: CodebreakerMessageSlot[][];
}

/**
 * Curated bank of 24 kid-friendly Maldivian facts & clean math jokes (7–17 distinct letters).
 */
export const CODEBREAKER_PHRASES: readonly CodebreakerPhrase[] = [
  // Maldivian Island & Ocean Facts (12)
  {
    id: 'mv-atolls',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to discover a famous fact about the Maldives!',
    text: 'THE MALDIVES HAS TWENTY SIX NATURAL ATOLLS',
  },
  {
    id: 'mv-reefs',
    category: 'Maldives Island Fact',
    setup: 'Decode this ocean science fact about Maldivian islands:',
    text: 'CORAL REEFS PROTECT EVERY ISLAND',
  },
  {
    id: 'mv-dhoni',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to reveal a traditional Maldivian boat fact:',
    text: 'A DHONI SAILS ACROSS THE LAGOON',
  },
  {
    id: 'mv-manta',
    category: 'Maldives Island Fact',
    setup: 'Decode this fact about Baa Atoll marine life:',
    text: 'MANTA RAYS GLIDE IN HANIFARU BAY',
  },
  {
    id: 'mv-equator',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to uncover a Maldives geography fact:',
    text: 'ADDU ATOLL LIES SOUTH OF THE EQUATOR',
  },
  {
    id: 'mv-cowrie',
    category: 'Maldives Island Fact',
    setup: 'Decode this history fact about ancient Maldivian money:',
    text: 'COWRIE SHELLS WERE ANCIENT MONEY',
  },
  {
    id: 'mv-turtles',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to reveal a Maldivian wildlife fact:',
    text: 'SEA TURTLES NEST ON SANDY BEACHES',
  },
  {
    id: 'mv-coconut',
    category: 'Maldives Island Fact',
    setup: 'Decode this fact about the national tree of the Maldives:',
    text: 'COCONUT PALMS GROW ON EVERY ATOLL',
  },
  {
    id: 'mv-tuna',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to reveal a Maldivian fishing fact:',
    text: 'POLE AND LINE FISHING SAVES REEFS',
  },
  {
    id: 'mv-sun',
    category: 'Maldives Island Fact',
    setup: 'Decode this sunny fact about Maldivian weather:',
    text: 'WARM TROPICAL SUN SHINES ALL YEAR',
  },
  {
    id: 'mv-whale-shark',
    category: 'Maldives Island Fact',
    setup: 'Crack the code to learn about the gentle giant of Ari Atoll:',
    text: 'WHALE SHARKS SWIM IN ARI ATOLL',
  },
  {
    id: 'mv-rufiyaa',
    category: 'Maldives Island Fact',
    setup: 'Decode this fact about Maldivian currency:',
    text: 'ONE HUNDRED LAARI MAKE ONE RUFIYAA',
  },

  // Clean Kid-Friendly Math Jokes & Facts (12)
  {
    id: 'joke-789',
    category: 'Math Joke',
    setup: 'Why was six afraid of seven?',
    text: 'SEVEN ATE NINE',
  },
  {
    id: 'fact-zero',
    category: 'Math Joke',
    setup: 'Decode this surprising number fact!',
    text: 'ZERO IS AN EVEN NUMBER',
  },
  {
    id: 'joke-sad-book',
    category: 'Math Joke',
    setup: 'Why was the maths book looking so tired?',
    text: 'IT HAD TOO MANY PROBLEMS',
  },
  {
    id: 'joke-angle',
    category: 'Math Joke',
    setup: 'Why did the angle stand in the corner to warm up?',
    text: 'IT WAS NINETY DEGREES',
  },
  {
    id: 'joke-parallel',
    category: 'Math Joke',
    setup: 'Why are parallel lines so unlucky?',
    text: 'THEY NEVER EVER MEET',
  },
  {
    id: 'joke-odd',
    category: 'Math Joke',
    setup: 'What did the even number say to the odd number?',
    text: 'YOU ARE SO ODD',
  },
  {
    id: 'joke-ruler',
    category: 'Math Joke',
    setup: 'Why is a ruler always the boss of the pencil case?',
    text: 'IT RULES THE LINES',
  },
  {
    id: 'fact-prime-two',
    category: 'Math Joke',
    setup: 'Decode this special prime number fact!',
    text: 'TWO IS THE ONLY EVEN PRIME',
  },
  {
    id: 'joke-triangle',
    category: 'Math Joke',
    setup: 'Why do triangles always win arguments?',
    text: 'THEY HAVE THREE GOOD POINTS',
  },
  {
    id: 'joke-circle',
    category: 'Math Joke',
    setup: 'Why should you never argue with a circle?',
    text: 'IT HAS NO POINT',
  },
  {
    id: 'joke-fraction',
    category: 'Math Joke',
    setup: 'Why was the fraction nervous about crossing the bridge?',
    text: 'IT WAS HALF SCARED',
  },
  {
    id: 'fact-square',
    category: 'Math Joke',
    setup: 'Decode this golden geometry rule!',
    text: 'EVERY SQUARE IS A RECTANGLE',
  },
];

export function extractDistinctLetters(text: string): string[] {
  const set = new Set<string>();
  for (const ch of text.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') {
      set.add(ch);
    }
  }
  return Array.from(set).sort();
}

/**
 * Verifies that every answer in the Codebreaker decoder maps unambiguously to one exact
 * letter and reconstructs the exact secret phrase.
 */
export function verifyCodebreakerMapping(puzzle: GeneratedCodebreakerPuzzle): {
  valid: boolean;
  decodedText: string;
  reason?: string;
} {
  const answerToLetter = new Map<string, string>();
  for (const tile of puzzle.decoderTiles) {
    const key = canonicalAnswerKey(tile.answer);
    if (answerToLetter.has(key)) {
      return {
        valid: false,
        decodedText: '',
        reason: `Duplicate canonical answer "${tile.answer}" in decoder box`,
      };
    }
    answerToLetter.set(key, tile.letter);
  }

  const clueByNum = new Map<number, CodebreakerClue>();
  for (const clue of puzzle.clues) {
    clueByNum.set(clue.questionNumber, clue);
    const decodedLetter = answerToLetter.get(canonicalAnswerKey(clue.answer));
    if (decodedLetter !== clue.letter) {
      return {
        valid: false,
        decodedText: '',
        reason: `Q${clue.questionNumber} answer "${clue.answer}" decoded to "${decodedLetter}" instead of "${clue.letter}"`,
      };
    }
  }

  const decodedWords = puzzle.messageWords.map((word) =>
    word
      .map((slot) => {
        const clue = clueByNum.get(slot.questionNumber);
        if (!clue) return '?';
        return answerToLetter.get(canonicalAnswerKey(clue.answer)) ?? '?';
      })
      .join(''),
  );
  const decodedText = decodedWords.join(' ');
  if (decodedText !== puzzle.phrase.text) {
    return {
      valid: false,
      decodedText,
      reason: `Decoded "${decodedText}" !== "${puzzle.phrase.text}"`,
    };
  }
  return { valid: true, decodedText };
}

/**
 * Generates a 1-page printable Secret Codebreaker ("Crack the Message") puzzle mapped
 * to any of the 16 NIE Curriculum Units with 100% unambiguous Answer -> Letter decoding.
 */
export function generateCodebreakerPuzzle(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  seed: string;
  phraseId?: string;
}): GeneratedCodebreakerPuzzle {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-CODEBREAKER-${options.unitId}-${options.tier}`,
  );

  // Tier-scaled phrase length preference while allowing any phrase across seeds
  let phrase: CodebreakerPhrase;
  if (options.phraseId) {
    phrase =
      CODEBREAKER_PHRASES.find((p) => p.id === options.phraseId) ??
      CODEBREAKER_PHRASES[0];
  } else {
    const eligible = CODEBREAKER_PHRASES.filter((p) => {
      const k = extractDistinctLetters(p.text).length;
      if (options.tier === 'support') return k <= 12;
      if (options.tier === 'core') return k >= 9 && k <= 15;
      return k >= 11;
    });
    phrase = rng.pick(eligible.length > 0 ? eligible : CODEBREAKER_PHRASES);
  }

  const distinctLetters = extractDistinctLetters(phrase.text);
  const shuffledLetters = rng.shuffle(distinctLetters);
  const pairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    shuffledLetters.length,
    rng,
  );

  const clues: CodebreakerClue[] = shuffledLetters.map((letter, idx) => ({
    questionNumber: idx + 1,
    prompt: pairs[idx].prompt,
    answer: pairs[idx].answer,
    letter,
    outcomeCode: pairs[idx].outcomeCode,
  }));

  const questionNumByLetter = new Map<string, number>();
  for (const clue of clues) {
    questionNumByLetter.set(clue.letter, clue.questionNumber);
  }

  const decoderTiles: CodebreakerDecoderTile[] = rng.shuffle(
    clues.map((c) => ({ answer: c.answer, letter: c.letter })),
  );

  const messageWords: CodebreakerMessageSlot[][] = phrase.text
    .split(' ')
    .filter((w) => w.length > 0)
    .map((word) =>
      word.split('').map((ch) => ({
        letter: ch,
        questionNumber: questionNumByLetter.get(ch) ?? 1,
      })),
    );

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    phrase,
    clues,
    decoderTiles,
    messageWords,
  };
}
