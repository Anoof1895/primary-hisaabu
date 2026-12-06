import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import {
  canonicalAnswerKey,
  generateUnitPuzzlePairs,
} from '../puzzlePairs';
import { createRng, normalizeSeed } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type LoopCardCount = 16 | 24;

export interface LoopCard {
  /** 1-based position in the closed classroom chain (printed ONLY on Teacher Master Key!) */
  sequenceNumber: number;
  /** The answer held by this card ("I have...") */
  iHave: string;
  /** The question read aloud by this card ("Who has...") */
  whoHas: string;
  /** Expected answer to `whoHas`, matching the next card's `iHave` */
  expectedNextAnswer: string;
  /** Sequence number of the next card in the cycle */
  nextSequenceNumber: number;
  outcomeCode: string;
}

export interface GeneratedLoopCardsDeck {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  cardCount: LoopCardCount;
  seed: string;
  /** Ordered #1..#N chain for the Teacher Master Sequence Key */
  masterSequence: LoopCard[];
  /** Scrambled cards grouped 8 per A4 student cut-out page (2 pages for 16, 3 for 24) */
  studentPages: LoopCard[][];
}

/**
 * Verifies that a Loop Cards deck forms a single closed Hamiltonian cycle of length `N`
 * visiting every card exactly once with zero duplicate canonical answers.
 */
export function verifyLoopCardsCycle(deck: GeneratedLoopCardsDeck): {
  valid: boolean;
  cycleLength: number;
  reason?: string;
} {
  const n = deck.cardCount;
  if (deck.masterSequence.length !== n) {
    return {
      valid: false,
      cycleLength: deck.masterSequence.length,
      reason: `Expected ${n} cards, got ${deck.masterSequence.length}`,
    };
  }

  // Verify student pages contain the exact same N cards, 8 per page
  const flatStudent = deck.studentPages.flat();
  if (flatStudent.length !== n) {
    return { valid: false, cycleLength: 0, reason: 'Student pages card count mismatch' };
  }
  for (const page of deck.studentPages) {
    if (page.length !== 8) {
      return { valid: false, cycleLength: 0, reason: `Expected 8 cards per student page, got ${page.length}` };
    }
  }

  // Ensure every card has a unique canonical `iHave` answer
  const cardByAnswerKey = new Map<string, LoopCard>();
  for (const card of deck.masterSequence) {
    const key = canonicalAnswerKey(card.iHave);
    if (cardByAnswerKey.has(key)) {
      return {
        valid: false,
        cycleLength: 0,
        reason: `Duplicate canonical answer "${card.iHave}"`,
      };
    }
    cardByAnswerKey.set(key, card);
  }

  // Walk strictly from Card #1 following `expectedNextAnswer` -> `iHave`
  const visited = new Set<number>();
  let current = deck.masterSequence[0];
  for (let step = 0; step < n; step++) {
    if (visited.has(current.sequenceNumber)) {
      return {
        valid: false,
        cycleLength: step,
        reason: `Short-circuit back to #${current.sequenceNumber} after ${step} steps`,
      };
    }
    visited.add(current.sequenceNumber);
    const nextCard = cardByAnswerKey.get(canonicalAnswerKey(current.expectedNextAnswer));
    if (!nextCard) {
      return {
        valid: false,
        cycleLength: step + 1,
        reason: `Dead end at card #${current.sequenceNumber}: no card has "${current.expectedNextAnswer}"`,
      };
    }
    current = nextCard;
  }

  if (visited.size !== n || current.sequenceNumber !== deck.masterSequence[0].sequenceNumber) {
    return {
      valid: false,
      cycleLength: visited.size,
      reason: 'Cycle did not return cleanly to Card #1 after N steps',
    };
  }

  return { valid: true, cycleLength: n };
}

/**
 * Generates a verified closed-cycle "I Have, Who Has..." whole-class loop card deck
 * (16 cards / 2 A4 pages or 24 cards / 3 A4 pages) aligned to any of the 16 NIE Units.
 */
export function generateLoopCardsDeck(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  cardCount: LoopCardCount;
  seed: string;
}): GeneratedLoopCardsDeck {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const rng = createRng(
    `${normalizedSeed}-LOOP-${options.cardCount}-${options.unitId}-${options.tier}`,
  );

  const pairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    options.cardCount,
    rng,
  );
  const ordered = rng.shuffle(pairs);
  const n = ordered.length;

  const masterSequence: LoopCard[] = ordered.map((pair, idx) => {
    const nextPair = ordered[(idx + 1) % n];
    return {
      sequenceNumber: idx + 1,
      iHave: pair.answer,
      whoHas: nextPair.prompt,
      expectedNextAnswer: nextPair.answer,
      nextSequenceNumber: ((idx + 1) % n) + 1,
      outcomeCode: nextPair.outcomeCode,
    };
  });

  // Scramble student cards so printed cut-out sheets are ready to distribute immediately
  const scrambled = rng.shuffle(masterSequence);
  const studentPages: LoopCard[][] = [];
  for (let i = 0; i < scrambled.length; i += 8) {
    studentPages.push(scrambled.slice(i, i + 8));
  }

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    cardCount: options.cardCount,
    seed: normalizedSeed,
    masterSequence,
    studentPages,
  };
}
