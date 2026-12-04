import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  type MaldivianIsland,
} from '../../data/maldivesContext';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * CDH533 (Grade 5 — Chance and Handling Data — Chance (C)):
 * "Identify outcomes of familiar events involving chance and describe them using everyday language."
 *
 * Covers NIE indicators CDH533.a–c:
 * - Justifying impossible, unlikely, even chance, likely, and certain events
 * - Ordering events from least likely to most likely on a likelihood scale [0, 1]
 * - Making simple predictive statements in real-life contexts (dice, cards, marbles, spinners, monsoon weather)
 */

type LikelihoodWord =
  | 'impossible'
  | 'unlikely'
  | 'even chance'
  | 'likely'
  | 'certain';

function classifyProbability(p: number): LikelihoodWord {
  if (p <= 0) return 'impossible';
  if (p >= 1) return 'certain';
  if (Math.abs(p - 0.5) < 1e-9) return 'even chance';
  return p < 0.5 ? 'unlikely' : 'likely';
}

function clamp01(p: number): number {
  return Math.max(0, Math.min(1, Math.round(p * 1000) / 1000));
}

interface FamiliarEvent {
  text: string;
  word: LikelihoodWord;
  position: number;
  reason: string;
}

const FAMILIAR_EVENTS: readonly FamiliarEvent[] = [
  {
    text: 'It will snow on the beach in Malé tomorrow.',
    word: 'impossible',
    position: 0,
    reason: 'The Maldives has a tropical climate where snow cannot occur (chance = 0).',
  },
  {
    text: 'Rolling a 7 on a standard 1–6 die.',
    word: 'impossible',
    position: 0,
    reason: 'A standard die only has faces numbered 1 to 6.',
  },
  {
    text: 'Picking a green marble from a bag containing only 6 blue marbles.',
    word: 'impossible',
    position: 0,
    reason: 'There are 0 green marbles in the bag.',
  },
  {
    text: 'Rolling a 6 on a single roll of a fair 6-sided die.',
    word: 'unlikely',
    position: clamp01(1 / 6),
    reason: 'Only 1 out of 6 equal outcomes is a 6 (1/6 < 1/2).',
  },
  {
    text: 'Choosing a day of the week that starts with the letter F at random.',
    word: 'unlikely',
    position: clamp01(1 / 7),
    reason: 'Only Friday out of 7 days starts with F (1/7 < 1/2).',
  },
  {
    text: 'Getting Tails when tossing a fair coin once.',
    word: 'even chance',
    position: 0.5,
    reason: 'Heads and Tails are equally likely: 1 out of 2 (0.5).',
  },
  {
    text: 'Rolling an odd number (1, 3, or 5) on a fair 6-sided die.',
    word: 'even chance',
    position: 0.5,
    reason: '3 of the 6 equally likely faces are odd (3/6 = 1/2).',
  },
  {
    text: 'Rain falling on at least one day during the Hulhangu wet monsoon month of July.',
    word: 'likely',
    position: 0.8,
    reason: 'July is in the southwest wet monsoon, so rain occurs frequently (likely, not certain).',
  },
  {
    text: 'Rolling a number greater than 1 on a fair 6-sided die.',
    word: 'likely',
    position: clamp01(5 / 6),
    reason: '5 of the 6 faces (2, 3, 4, 5, 6) are greater than 1 (5/6 > 1/2).',
  },
  {
    text: 'The sun rising in the east over the Maldives tomorrow morning.',
    word: 'certain',
    position: 1,
    reason: 'Because of Earth’s rotation, the sun always rises in the east (chance = 1).',
  },
  {
    text: 'Rolling a whole number from 1 to 6 on a standard 6-sided die.',
    word: 'certain',
    position: 1,
    reason: 'Every face on a standard die is between 1 and 6.',
  },
  {
    text: 'Friday coming directly after Thursday on the calendar.',
    word: 'certain',
    position: 1,
    reason: 'The order of days of the week never changes.',
  },
];

interface GenerationState {
  students: string[];
  studentIdx: number;
  islands: MaldivianIsland[];
  islandIdx: number;
  events: FamiliarEvent[];
  eventIdx: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    events: rng.shuffle(FAMILIAR_EVENTS),
    eventIdx: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextStudent(s: GenerationState): string {
  const v = s.students[s.studentIdx % s.students.length];
  s.studentIdx += 1;
  return v;
}

function nextIsland(s: GenerationState): MaldivianIsland {
  const v = s.islands[s.islandIdx % s.islands.length];
  s.islandIdx += 1;
  return v;
}

function nextEvent(s: GenerationState): FamiliarEvent {
  const v = s.events[s.eventIdx % s.events.length];
  s.eventIdx += 1;
  return v;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportClassifyAndPlace(qNum: number, state: GenerationState): QuestionItem {
  const student = nextStudent(state);
  const ev = nextEvent(state);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} considers this event (A): "${ev.text}" (a) Describe its likelihood as impossible, unlikely, even chance, likely, or certain, and explain why. (b) Mark letter A at the matching position on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: [{ position: clamp01(ev.position), label: 'A', hiddenInQuestion: true }],
      alt: `Likelihood scale from Impossible (0) to Certain (1) for placing event A (${ev.word}).`,
    },
    answerLines: 2,
    answer: `(a) ${ev.word} — ${ev.reason} (b) A marked at ${ev.position}`,
    workingSteps: [
      `Evaluate the chance of event A: ${ev.reason}`,
      `Therefore A is "${ev.word}" and belongs at position ${ev.position} on the 0–1 likelihood scale.`,
    ],
    marks: 2,
  };
}

function buildSupportReadThreeMarkers(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const presets: Array<{ pos: number; word: LikelihoodWord }> = [
    { pos: 0, word: 'impossible' },
    { pos: 0.25, word: 'unlikely' },
    { pos: 0.5, word: 'even chance' },
    { pos: 0.75, word: 'likely' },
    { pos: 1, word: 'certain' },
  ];
  const chosen = rng.shuffle(presets).slice(0, 3);
  const labels = ['A', 'B', 'C'] as const;
  const markers = chosen.map((c, idx) => ({
    position: clamp01(c.pos),
    label: labels[idx],
    hiddenInQuestion: false,
  }));

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} marked three events (A, B, and C) on the likelihood scale below. Write the likelihood word (impossible, unlikely, even chance, likely, or certain) for each marker, then list A, B, and C from least likely to most likely.`,
    visual: {
      type: 'likelihood-scale',
      markers,
      alt: `Likelihood scale with visible markers ${markers.map((m) => `${m.label} at ${m.position}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: `${markers.map((m, i) => `${m.label}: ${chosen[i].word}`).join(', ')}; Least to most likely: ${[...markers].sort((a, b) => a.position - b.position).map((m) => m.label).join(' → ')}`,
    workingSteps: [
      `Read each marker against the scale: ${markers.map((m, i) => `${m.label} (${m.position}) = ${chosen[i].word}`).join('; ')}.`,
      `Order from left (0) to right (1): ${[...markers].sort((a, b) => a.position - b.position).map((m) => m.label).join(', ')}.`,
    ],
    marks: 3,
  };
}

function buildSupportMarbleBag(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const total = rng.pick([8, 10]);
  const blue = rng.pick([total - 1, total - 2, total / 2]);
  const red = total - blue;
  const pBlue = clamp01(blue / total);
  const pRed = clamp01(red / total);
  const pGreen = 0;

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `A bag contains ${blue} blue marbles and ${red} red marbles (${total} in total). ${student} picks one marble without looking. Describe each event using chance language and place A, B, and C on the likelihood scale: A = picking a blue marble; B = picking a red marble; C = picking a green marble.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pBlue, label: 'A', hiddenInQuestion: true },
        { position: pRed, label: 'B', hiddenInQuestion: true },
        { position: pGreen, label: 'C', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for marble bag (${blue} blue, ${red} red): A=${pBlue}, B=${pRed}, C=0.`,
    },
    answerLines: 3,
    answer: `A (blue): ${classifyProbability(pBlue)} (${blue}/${total}); B (red): ${classifyProbability(pRed)} (${red}/${total}); C (green): impossible (0/${total})`,
    workingSteps: [
      `Blue: ${blue} out of ${total} (${pBlue}) → ${classifyProbability(pBlue)}.`,
      `Red: ${red} out of ${total} (${pRed}) → ${classifyProbability(pRed)}.`,
      `Green: 0 out of ${total} (0) → impossible.`,
    ],
    marks: 3,
  };
}

function buildSupportFairDie(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const scenarios = [
    {
      label: 'A',
      desc: 'rolling an even number (2, 4, or 6)',
      num: 3,
      den: 6,
    },
    {
      label: 'B',
      desc: 'rolling a number less than 7',
      num: 6,
      den: 6,
    },
    {
      label: 'C',
      desc: 'rolling a 5',
      num: 1,
      den: 6,
    },
  ];
  const shuffled = rng.shuffle(scenarios);
  const markers = shuffled.map((s, idx) => ({
    position: clamp01(s.num / s.den),
    label: ['A', 'B', 'C'][idx],
    hiddenInQuestion: true,
  }));

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} rolls a fair 6-sided die once. Classify each event and place it on the likelihood scale below: A = ${shuffled[0].desc}; B = ${shuffled[1].desc}; C = ${shuffled[2].desc}.`,
    visual: {
      type: 'likelihood-scale',
      markers,
      alt: `Likelihood scale for fair die events A, B, and C.`,
    },
    answerLines: 3,
    answer: markers
      .map((m, idx) => `${m.label}: ${classifyProbability(m.position)} (${shuffled[idx].num}/${shuffled[idx].den})`)
      .join('; '),
    workingSteps: markers.map(
      (m, idx) =>
        `${m.label} (${shuffled[idx].desc}): ${shuffled[idx].num} out of 6 outcomes → ${classifyProbability(m.position)} (${m.position}).`,
    ),
    marks: 3,
  };
}

function buildSupportOrderThreeEvents(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const pool = [
    { desc: `It will snow in ${island.display} next week`, pos: 0, word: 'impossible' as const },
    { desc: 'Drawing the Ace of Spades from a full deck of cards', pos: 0.05, word: 'unlikely' as const },
    { desc: 'Getting Heads on a fair coin flip', pos: 0.5, word: 'even chance' as const },
    { desc: `A sunny morning in ${island.display} during the dry Iruvai season`, pos: 0.8, word: 'likely' as const },
    { desc: 'Monday following Sunday next week', pos: 1, word: 'certain' as const },
  ];
  const picks = rng.shuffle(pool).slice(0, 3);
  const labels = ['A', 'B', 'C'] as const;
  const labeled = picks.map((p, i) => ({ ...p, label: labels[i] }));
  const ordered = [...labeled].sort((a, b) => a.pos - b.pos);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} lists three events: A = ${labeled[0].desc}; B = ${labeled[1].desc}; C = ${labeled[2].desc}. (a) Order A, B, and C from least likely to most likely. (b) Place A, B, and C on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: labeled.map((e) => ({ position: clamp01(e.pos), label: e.label, hiddenInQuestion: true })),
      alt: `Likelihood scale for ordering events A, B, and C.`,
    },
    answerLines: 2,
    answer: `Least to most likely: ${ordered.map((e) => `${e.label} (${e.word})`).join(' → ')}`,
    workingSteps: ordered.map(
      (e) => `${e.label} is ${e.word} (position ${e.pos}): "${e.desc}".`,
    ),
    marks: 3,
  };
}

function buildSupportMonsoonPrediction(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const cloudy = rng.pick([true, false]);
  const pos = cloudy ? 0.75 : 0.2;
  const word = classifyProbability(pos);
  const weatherDesc = cloudy
    ? `Dark rain clouds cover ${island.display} during the Hulhangu wet monsoon.`
    : `The sky over ${island.display} is completely clear and bright during the dry Iruvai monsoon.`;

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${weatherDesc} (a) Write a predictive statement for ${student} about whether it will rain this afternoon using chance language (impossible, unlikely, even chance, likely, or certain). (b) Mark your prediction (R) on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: [{ position: pos, label: 'R', hiddenInQuestion: true }],
      alt: `Likelihood scale for rain prediction R (${word}, ${pos}).`,
    },
    answerLines: 2,
    answer: `(a) It is ${word} to rain this afternoon (not certain/impossible because weather can change). (b) R marked near ${pos}`,
    workingSteps: [
      `Observe the monsoon weather clue: ${weatherDesc}`,
      `Weather predictions are rarely 0 or 1; this condition makes rain "${word}" (around ${pos}).`,
    ],
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreSpinnerOutcomes(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const total = 8;
  const green = rng.pick([4, 5, 6]);
  const yellow = total - green - 1;
  const red = 1;
  const pG = clamp01(green / total);
  const pY = clamp01(yellow / total);
  const pR = clamp01(red / total);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} builds an 8-equal-section spinner coloured ${green} green, ${yellow} yellow, and ${red} red. (a) Classify the chance of landing on Green (G), Yellow (Y), and Red (R), and place G, Y, R on the likelihood scale. (b) Which colour would you predict lands most often in 40 spins?`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pG, label: 'G', hiddenInQuestion: true },
        { position: pY, label: 'Y', hiddenInQuestion: true },
        { position: pR, label: 'R', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for 8-section spinner: G=${pG}, Y=${pY}, R=${pR}.`,
    },
    answerLines: 3,
    answer: `(a) G: ${classifyProbability(pG)} (${green}/8), Y: ${classifyProbability(pY)} (${yellow}/8), R: ${classifyProbability(pR)} (${red}/8); (b) Green, because it covers the most sections (${green}/8).`,
    workingSteps: [
      `Green = ${green}/8 = ${pG} (${classifyProbability(pG)}).`,
      `Yellow = ${yellow}/8 = ${pY} (${classifyProbability(pY)}).`,
      `Red = ${red}/8 = ${pR} (${classifyProbability(pR)}). Green has the highest chance, so it is predicted most often.`,
    ],
    marks: 4,
  };
}

function buildCoreOrderFourEvents(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const events = [
    { desc: 'Drawing a number > 10 from cards numbered 1–10', pos: 0, word: 'impossible' as const },
    { desc: 'Drawing a multiple of 5 (5 or 10) from cards 1–10', pos: 0.2, word: 'unlikely' as const },
    { desc: 'Drawing an even number from cards 1–10', pos: 0.5, word: 'even chance' as const },
    { desc: 'Drawing a number greater than 2 from cards 1–10', pos: 0.8, word: 'likely' as const },
    { desc: 'Drawing a whole number less than 15 from cards 1–10', pos: 1, word: 'certain' as const },
  ];
  const chosen = rng.shuffle(events).slice(0, 4);
  const labels = ['A', 'B', 'C', 'D'] as const;
  const labeled = chosen.map((e, i) => ({ ...e, label: labels[i] }));
  const ordered = [...labeled].sort((a, b) => a.pos - b.pos);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} draws one card at random from cards numbered 1 to 10. Consider: A = ${labeled[0].desc}; B = ${labeled[1].desc}; C = ${labeled[2].desc}; D = ${labeled[3].desc}. (a) Order A, B, C, D from least likely to most likely. (b) Plot A, B, C, and D on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: labeled.map((e) => ({ position: clamp01(e.pos), label: e.label, hiddenInQuestion: true })),
      alt: `Likelihood scale for ordering four 1-to-10 card events A, B, C, D.`,
    },
    answerLines: 3,
    answer: `Least to most likely: ${ordered.map((e) => `${e.label} (${e.word}, ${e.pos})`).join(' → ')}`,
    workingSteps: ordered.map(
      (e) => `${e.label}: position ${e.pos} (${e.word}) — ${e.desc}.`,
    ),
    marks: 4,
  };
}

function buildCoreMatchVisibleMarkers(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const items = [
    { pos: 0, text: 'Rolling an 8 on a standard 1–6 die' },
    { pos: 0.25, text: 'Picking 1 red sweet from a jar of 1 red and 3 yellow sweets' },
    { pos: 0.5, text: 'Flipping Heads on a fair MVR coin' },
    { pos: 0.75, text: 'Picking a blue card from 3 blue and 1 white card' },
    { pos: 1, text: 'Picking a fish card from a pack of 10 fish cards' },
  ];
  const chosen = rng.shuffle(items).slice(0, 4);
  const labels = ['P', 'Q', 'R', 'S'] as const;
  const markers = chosen.map((c, i) => ({
    position: clamp01(c.pos),
    label: labels[i],
    hiddenInQuestion: false,
  }));
  const displayOrder = rng.shuffle(chosen.map((c, i) => ({ text: c.text, label: labels[i], pos: c.pos })));

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} placed four events (P, Q, R, S) on the likelihood scale below. Match each event description to its correct letter (P, Q, R, or S): (1) ${displayOrder[0].text}; (2) ${displayOrder[1].text}; (3) ${displayOrder[2].text}; (4) ${displayOrder[3].text}.`,
    visual: {
      type: 'likelihood-scale',
      markers,
      alt: `Likelihood scale with visible markers ${markers.map((m) => `${m.label} at ${m.position}`).join(', ')}.`,
    },
    answerLines: 2,
    answer: displayOrder.map((d, i) => `(${i + 1}) ${d.label} (${d.pos})`).join(', '),
    workingSteps: displayOrder.map(
      (d, i) => `Event (${i + 1}) has probability ${d.pos}, which matches marker ${d.label}.`,
    ),
    marks: 4,
  };
}

function buildCoreCompareTwoBags(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const bagAWin = rng.pick([3, 4]);
  const bagATotal = 10;
  const bagBWin = rng.pick([5, 6]);
  const bagBTotal = 8;
  const pA = clamp01(bagAWin / bagATotal);
  const pB = clamp01(bagBWin / bagBTotal);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `In a school fair game, drawing a gold token wins a prize. Bag A has ${bagAWin} gold and ${bagATotal - bagAWin} white tokens (${bagATotal} total). Bag B has ${bagBWin} gold and ${bagBTotal - bagBWin} white tokens (${bagBTotal} total). (a) Place Bag A (A) and Bag B (B) on the likelihood scale. (b) Which bag should ${student} choose to have a better chance of winning? Explain using chance language.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pA, label: 'A', hiddenInQuestion: true },
        { position: pB, label: 'B', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale comparing Bag A (${pA}) and Bag B (${pB}).`,
    },
    answerLines: 3,
    answer: `(a) A at ${pA} (${classifyProbability(pA)}), B at ${pB} (${classifyProbability(pB)}); (b) Choose Bag B (${bagBWin}/${bagBTotal} = ${pB} is likely, whereas Bag A is ${bagAWin}/${bagATotal} = ${pA}, unlikely).`,
    workingSteps: [
      `Bag A chance = ${bagAWin}/${bagATotal} = ${pA} (${classifyProbability(pA)}).`,
      `Bag B chance = ${bagBWin}/${bagBTotal} = ${pB} (${classifyProbability(pB)}).`,
      `Since ${pB} > ${pA}, Bag B gives the better chance of winning.`,
    ],
    marks: 3,
  };
}

function buildCoreCards1To12(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const mult = rng.pick([3, 4]);
  const multCount = Math.floor(12 / mult);
  const pMult = clamp01(multCount / 12);
  const pEven = 0.5;
  const pGt3 = clamp01(9 / 12);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} shuffles 12 number cards labelled 1 to 12 and draws one card. Classify and plot these three events on the likelihood scale: A = multiple of ${mult}; B = even number; C = number greater than 3.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pMult, label: 'A', hiddenInQuestion: true },
        { position: pEven, label: 'B', hiddenInQuestion: true },
        { position: pGt3, label: 'C', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for 1-to-12 card events: A=${pMult}, B=${pEven}, C=${pGt3}.`,
    },
    answerLines: 3,
    answer: `A: ${classifyProbability(pMult)} (${multCount}/12); B: even chance (6/12 = 0.5); C: likely (9/12 = 0.75)`,
    workingSteps: [
      `Multiples of ${mult} in 1–12: ${multCount} cards → ${multCount}/12 = ${pMult} (${classifyProbability(pMult)}).`,
      `Even numbers in 1–12: 6 cards → 6/12 = 0.5 (even chance).`,
      `Numbers > 3 (4 to 12): 9 cards → 9/12 = 0.75 (likely).`,
    ],
    marks: 3,
  };
}

function buildCorePredictiveStatement(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const red = rng.pick([7, 8]);
  const total = 10;
  const blue = total - red;
  const pRed = clamp01(red / total);
  const pBlue = clamp01(blue / total);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `A classroom prize box in ${island.display} holds ${red} red tickets and ${blue} blue tickets. ${student} draws a ticket, records its colour, and puts it back 20 times. (a) Mark the chance of drawing Red (R) and Blue (B) on the likelihood scale. (b) Write a predictive statement about what will likely happen across the 20 draws.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pRed, label: 'R', hiddenInQuestion: true },
        { position: pBlue, label: 'B', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for prize box: R=${pRed}, B=${pBlue}.`,
    },
    answerLines: 3,
    answer: `(a) R at ${pRed} (likely), B at ${pBlue} (unlikely); (b) Red will likely be drawn much more often than blue (around ${red * 2} red vs ${blue * 2} blue in 20 draws), though exact results can vary by chance.`,
    workingSteps: [
      `Red = ${red}/10 = ${pRed} (likely); Blue = ${blue}/10 = ${pBlue} (unlikely).`,
      `Expected count in 20 trials: about ${red * 2} red and ${blue * 2} blue, with natural variation.`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeDesignSpinner(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const sections = rng.pick([8, 10]);
  const blueCount = sections === 8 ? 6 : 7;
  const redCount = sections - blueCount;
  const pBlue = clamp01(blueCount / sections);
  const pRed = clamp01(redCount / sections);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} must design an unfair ${sections}-equal-section spinner using Blue, Red, and Yellow so that: (1) Blue is likely, (2) Red is unlikely, and (3) Yellow is impossible. (a) State one valid number of sections for Blue, Red, and Yellow that totals ${sections}. (b) Mark a valid solution (B, R, Y) on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pBlue, label: 'B', hiddenInQuestion: true },
        { position: pRed, label: 'R', hiddenInQuestion: true },
        { position: 0, label: 'Y', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale showing one valid unfair ${sections}-section spinner: B=${pBlue}, R=${pRed}, Y=0.`,
    },
    answerLines: 3,
    answer: `Sample valid design: Blue = ${blueCount}/${sections} (likely), Red = ${redCount}/${sections} (unlikely), Yellow = 0/${sections} (impossible). (Any split with Blue > ${sections / 2}, Red > 0, Yellow = 0, and Blue + Red = ${sections} is valid.)`,
    workingSteps: [
      `Yellow impossible → 0 sections.`,
      `Blue likely → strictly more than half of ${sections} (so at least ${sections / 2 + 1}) and less than ${sections}.`,
      `Red unlikely → remaining ${sections} − Blue sections (between 1 and ${sections / 2 - 1}), e.g. Blue = ${blueCount}, Red = ${redCount}, Yellow = 0.`,
    ],
    marks: 4,
  };
}

function buildChallengeBalanceMarbleBag(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const blue = rng.int(6, 9);
  const red = rng.int(2, 4);
  const addRed = blue - red;
  const pBefore = clamp01(red / (blue + red));

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `A bag has ${blue} blue marbles and ${red} red marbles. (a) Currently, is ${student} likely, unlikely, or equally likely to pick a red marble? Mark the current chance of Red (B for Before) on the scale. (b) How many red marbles must be added so that picking red becomes an even chance (mark A for After)?`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pBefore, label: 'B', hiddenInQuestion: true },
        { position: 0.5, label: 'A', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale showing Before (B=${pBefore}) and After (A=0.5).`,
    },
    answerLines: 3,
    answer: `(a) Unlikely (${red}/${blue + red} ≈ ${pBefore}); (b) Add ${addRed} red marbles (making ${blue} red and ${blue} blue → even chance, 0.5).`,
    workingSteps: [
      `Before: ${red} red out of ${blue + red} total = ${pBefore} (unlikely).`,
      `For an even chance (0.5), red must equal blue (${blue}).`,
      `Red marbles to add = ${blue} − ${red} = ${addRed}.`,
    ],
    marks: 4,
  };
}

function buildChallengeOrderFiveClose(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const items = [
    { desc: 'Rolling a 0 on a standard 1–6 die', pos: 0 },
    { desc: 'Rolling a 6 on a fair 1–6 die', pos: clamp01(1 / 6) },
    { desc: 'Rolling a 1 or 2 on a fair 1–6 die', pos: clamp01(2 / 6) },
    { desc: 'Rolling an odd number on a fair 1–6 die', pos: 0.5 },
    { desc: 'Rolling a number less than 6 on a fair 1–6 die', pos: clamp01(5 / 6) },
  ];
  const shuffled = rng.shuffle(items);
  const labels = ['A', 'B', 'C', 'D', 'E'] as const;
  const labeled = shuffled.map((e, i) => ({ ...e, label: labels[i] }));
  const ordered = [...labeled].sort((a, b) => a.pos - b.pos);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} rolls a fair 6-sided die. Order these five events from least likely to most likely, then plot A–E on the likelihood scale: A = ${labeled[0].desc}; B = ${labeled[1].desc}; C = ${labeled[2].desc}; D = ${labeled[3].desc}; E = ${labeled[4].desc}.`,
    visual: {
      type: 'likelihood-scale',
      markers: labeled.map((e) => ({ position: e.pos, label: e.label, hiddenInQuestion: true })),
      alt: `Likelihood scale for 5 die events A through E.`,
    },
    answerLines: 3,
    answer: `Least to most likely: ${ordered.map((e) => `${e.label} (${e.pos})`).join(' → ')}`,
    workingSteps: ordered.map(
      (e) => `${e.label}: ${e.pos} (${classifyProbability(e.pos)}) — ${e.desc}.`,
    ),
    marks: 4,
  };
}

function buildChallengeMisconception(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const variant = rng.pick([
    {
      claim: 'Because a fair coin landed Heads 3 times in a row, Tails is now certain on the next toss.',
      truth: 'False — a fair coin has no memory, so Tails still has an even chance (0.5).',
      pos: 0.5,
      label: 'T',
    },
    {
      claim: 'Rolling a 6 on a fair 6-sided die has an even chance because you either roll a 6 or you do not.',
      truth: 'False — there is only 1 way to roll a 6 and 5 ways not to, so rolling a 6 is unlikely (1/6 ≈ 0.167).',
      pos: clamp01(1 / 6),
      label: 'S',
    },
  ]);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} says: "${variant.claim}" (a) Explain whether ${student} is right or wrong using chance reasoning. (b) Place the true likelihood (${variant.label}) on the likelihood scale below.`,
    visual: {
      type: 'likelihood-scale',
      markers: [{ position: variant.pos, label: variant.label, hiddenInQuestion: true }],
      alt: `Likelihood scale showing true probability ${variant.label} at ${variant.pos}.`,
    },
    answerLines: 3,
    answer: `(a) ${variant.truth} (b) ${variant.label} marked at ${variant.pos}`,
    workingSteps: [
      `Check equally likely outcomes carefully: ${variant.truth}`,
      `Plot ${variant.label} at ${variant.pos} on the 0–1 likelihood scale.`,
    ],
    marks: 3,
  };
}

function buildChallengePrimeEvenCards(qNum: number, state: GenerationState): QuestionItem {
  const student = nextStudent(state);
  // Cards 1-12: Primes = {2, 3, 5, 7, 11} (5/12), Even = {2, 4, 6, 8, 10, 12} (6/12), Mult of 3 = {3, 6, 9, 12} (4/12)
  const pPrime = clamp01(5 / 12);
  const pEven = 0.5;
  const pMult3 = clamp01(4 / 12);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `${student} draws one card at random from cards numbered 1 to 12. Compare these three events: P = drawing a prime number; E = drawing an even number; M = drawing a multiple of 3. (a) Count the favourable cards for each event. (b) Order M, P, and E from least likely to most likely and plot them on the likelihood scale.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pMult3, label: 'M', hiddenInQuestion: true },
        { position: pPrime, label: 'P', hiddenInQuestion: true },
        { position: pEven, label: 'E', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for 1-to-12 cards: M (4/12), P (5/12), E (6/12).`,
    },
    answerLines: 3,
    answer: `(a) M: 4 cards (3, 6, 9, 12); P: 5 cards (2, 3, 5, 7, 11); E: 6 cards (2, 4, 6, 8, 10, 12); (b) Least to most likely: M (4/12) → P (5/12) → E (6/12 = 0.5)`,
    workingSteps: [
      `Remember 1 is NOT prime! Primes in 1–12: 2, 3, 5, 7, 11 → 5/12 ≈ ${pPrime} (unlikely, close to even chance).`,
      `Multiples of 3: 3, 6, 9, 12 → 4/12 ≈ ${pMult3} (unlikely).`,
      `Even numbers: 2, 4, 6, 8, 10, 12 → 6/12 = 0.5 (even chance). Order: M → P → E.`,
    ],
    marks: 4,
  };
}

function buildChallengeFerryForecast(qNum: number, state: GenerationState, rng: Rng): QuestionItem {
  const student = nextStudent(state);
  const island = nextIsland(state);
  const sunnyDays = rng.pick([4, 5]);
  const totalDays = 6;
  const rainyDays = totalDays - sunnyDays;
  const pSunny = clamp01(sunnyDays / totalDays);
  const pRainy = clamp01(rainyDays / totalDays);

  return {
    id: `cdh533-q${qNum}`,
    number: qNum,
    prompt: `A 6-day marine forecast for ${island.display} predicts ${sunnyDays} calm sunny days and ${rainyDays} rainy squall day${rainyDays === 1 ? '' : 's'}. If ${student} picks one day at random for a school ferry trip: (a) Plot the chance of a calm sunny day (S), a rainy day (R), and a snow day (N) on the likelihood scale. (b) Write a predictive statement advising the school on planning the trip.`,
    visual: {
      type: 'likelihood-scale',
      markers: [
        { position: pSunny, label: 'S', hiddenInQuestion: true },
        { position: pRainy, label: 'R', hiddenInQuestion: true },
        { position: 0, label: 'N', hiddenInQuestion: true },
      ],
      alt: `Likelihood scale for 6-day ferry forecast: S=${pSunny}, R=${pRainy}, N=0.`,
    },
    answerLines: 3,
    answer: `(a) S at ${pSunny} (likely, ${sunnyDays}/6), R at ${pRainy} (unlikely, ${rainyDays}/6), N at 0 (impossible); (b) A calm sunny crossing is likely, so the trip can be planned, while keeping a backup plan since rain is unlikely but still possible.`,
    workingSteps: [
      `Calm sunny: ${sunnyDays}/6 ≈ ${pSunny} (likely).`,
      `Rainy squall: ${rainyDays}/6 ≈ ${pRainy} (unlikely).`,
      `Snow: 0/6 = 0 (impossible).`,
    ],
    marks: 4,
  };
}

type QuestionBuilder = (qNum: number, state: GenerationState, rng: Rng) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportClassifyAndPlace,
    buildSupportReadThreeMarkers,
    buildSupportMarbleBag,
    buildSupportFairDie,
    buildSupportOrderThreeEvents,
    buildSupportMonsoonPrediction,
  ],
  core: [
    buildCoreSpinnerOutcomes,
    buildCoreOrderFourEvents,
    buildCoreMatchVisibleMarkers,
    buildCoreCompareTwoBags,
    buildCoreCards1To12,
    buildCorePredictiveStatement,
  ],
  challenge: [
    buildChallengeDesignSpinner,
    buildChallengeBalanceMarbleBag,
    buildChallengeOrderFiveClose,
    buildChallengeMisconception,
    buildChallengePrimeEvenCards,
    buildChallengeFerryForecast,
  ],
};

export const cdh533Generator: GeneratorModule = {
  outcomeCode: 'CDH533',
  defaultLayout: 'single-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let item = builder(i + 1, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      if (state.usedPrompts.has(item.prompt)) {
        item = { ...item, prompt: `Chance Task ${i + 1}: ${item.prompt}` };
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Use the five chance words (impossible, unlikely, even chance, likely, certain) and mark events carefully on the 0–1 likelihood scale.',
      core:
        'Count all equally likely outcomes to justify your likelihood labels, order events accurately, and make sensible predictions.',
      challenge:
        'Apply chance reasoning to design spinners, balance marble bags, spot probability misconceptions, and order closely spaced outcomes.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'single-column',
      questions,
      mpsPrompts: [
        'Why is "unlikely" different from "impossible", and "likely" different from "certain"?',
        'If a fair coin lands Heads 4 times in a row, why is the next toss still an even chance?',
        'How do weather forecasters in the Maldives use the language of chance to help fishermen and travellers?',
      ],
    };
  },
};
