import { createElement } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IntegerCountersSVG } from '../../components/visuals/IntegerCountersSVG';
import { getOutcomeByCode } from '../../data/syllabus';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  QuestionCount,
  QuestionItem,
  QuestionVisual,
  WorksheetConfig,
} from '../types';
import { nao515Generator } from './NAO515';

type CounterVisual = Extract<QuestionVisual, { type: 'integer-counters' }>;

const NAO515_OUTCOME = getOutcomeByCode('NAO515')!;

function makeConfig(
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode: 'NAO515',
    tier: 'core',
    questionCount: 6,
    seed: 'MV-5N2K',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
    ...overrides,
  };
}

function generateFor(overrides: Partial<WorksheetConfig> = {}) {
  const config = makeConfig(overrides);
  const rng = createRng(config.seed);
  return nao515Generator.generate(config, NAO515_OUTCOME, rng);
}

/**
 * Verifies the mathematical correctness of any question emitted by NAO515.
 */
function assertQuestionMathematicallyValid(
  q: QuestionItem,
  tier: DifficultyTier,
): void {
  const maxAbs = tier === 'support' ? 6 : tier === 'core' ? 15 : 50;

  // 1. Visual counter questions
  if (q.visual?.type === 'integer-counters') {
    const groups = q.visual.groups;
    const totalPos = groups.reduce((s, g) => s + g.positive, 0);
    const totalNeg = groups.reduce((s, g) => s + g.negative, 0);
    const net = totalPos - totalNeg;
    const zeroPairs = Math.min(totalPos, totalNeg);

    expect(Math.abs(net)).toBeLessThanOrEqual(maxAbs);

    // Support zero-pair net question: "<zp> zero pair(s); net value: <net>"
    const zpMatch = q.answer.match(
      /^(\d+) zero pairs?; net value: (-?\d+)$/,
    );
    if (zpMatch) {
      expect(Number(zpMatch[1])).toBe(zeroPairs);
      expect(Number(zpMatch[2])).toBe(net);
      return;
    }

    // 3-group rounds question: "Rounds: r1, r2, r3; Total: total"
    const roundsMatch = q.answer.match(
      /^Rounds: (-?\d+), (-?\d+), (-?\d+); Total: (-?\d+)$/,
    );
    if (roundsMatch) {
      expect(groups).toHaveLength(3);
      const expectedNets = groups.map((g) => g.positive - g.negative);
      expect(Number(roundsMatch[1])).toBe(expectedNets[0]);
      expect(Number(roundsMatch[2])).toBe(expectedNets[1]);
      expect(Number(roundsMatch[3])).toBe(expectedNets[2]);
      expect(Number(roundsMatch[4])).toBe(
        expectedNets[0] + expectedNets[1] + expectedNets[2],
      );
      return;
    }

    // Equation answer: "a + (b) = sum" or "a + b = sum"
    const eqMatch = q.answer.match(
      /^(-?\d+) \+ \(?(-?\d+)\)? = (-?\d+)$/,
    );
    if (eqMatch) {
      const a = Number(eqMatch[1]);
      const b = Number(eqMatch[2]);
      const ans = Number(eqMatch[3]);
      expect(a + b).toBe(ans);
      expect(ans).toBe(net);
      if (groups.length === 2) {
        expect(groups[0].positive - groups[0].negative).toBe(a);
        expect(groups[1].positive - groups[1].negative).toBe(b);
      } else if (groups.length === 1) {
        expect(groups[0].positive).toBe(a);
        expect(-groups[0].negative).toBe(b);
      }
      return;
    }

    // Direct sum answer from counter addition prompt
    const addPromptMatch = q.prompt.match(
      /(-?\d+) \+ \(?(-?\d+)\)? = ___/,
    );
    if (addPromptMatch) {
      const a = Number(addPromptMatch[1]);
      const b = Number(addPromptMatch[2]);
      expect(Number(q.answer)).toBe(a + b);
      expect(Number(q.answer)).toBe(net);
      return;
    }

    throw new Error(`Unhandled visual counter question format: ${q.prompt} -> ${q.answer}`);
  }

  // 2. Three-term expression: "a + (b) - (c) = ___"
  const threeTermMatch = q.prompt.match(
    /(-?\d+) \+ \((-?\d+)\) - \((-?\d+)\) = ___/,
  );
  if (threeTermMatch) {
    const a = Number(threeTermMatch[1]);
    const b = Number(threeTermMatch[2]);
    const c = Number(threeTermMatch[3]);
    const expected = a + b - c;
    expect(Number(q.answer)).toBe(expected);
    expect(Math.abs(a)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(b)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(c)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(expected)).toBeLessThanOrEqual(maxAbs);
    return;
  }

  // 3. Missing-addend equations: "a + ___ = target" or "___ + (a) = target"
  const missingRight = q.prompt.match(/(-?\d+) \+ ___ = (-?\d+)/);
  if (missingRight) {
    const a = Number(missingRight[1]);
    const target = Number(missingRight[2]);
    const ans = Number(q.answer);
    expect(a + ans).toBe(target);
    expect(Math.abs(a)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(ans)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(target)).toBeLessThanOrEqual(maxAbs);
    return;
  }
  const missingLeft = q.prompt.match(/___ \+ \(?(-?\d+)\)? = (-?\d+)/);
  if (missingLeft) {
    const a = Number(missingLeft[1]);
    const target = Number(missingLeft[2]);
    const ans = Number(q.answer);
    expect(ans + a).toBe(target);
    expect(Math.abs(a)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(ans)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(target)).toBeLessThanOrEqual(maxAbs);
    return;
  }

  // 4. Two-term arithmetic: "a - (b) = ___", "a + (b) = ___", "a - b = ___", "a + b = ___"
  const binaryMatch = q.prompt.match(
    /(-?\d+) ([+-]) \(?(-?\d+)\)? = ___/,
  );
  if (binaryMatch) {
    const a = Number(binaryMatch[1]);
    const op = binaryMatch[2];
    const b = Number(binaryMatch[3]);
    const expected = op === '+' ? a + b : a - b;
    expect(Number(q.answer)).toBe(expected);
    expect(Math.abs(a)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(b)).toBeLessThanOrEqual(maxAbs);
    expect(Math.abs(expected)).toBeLessThanOrEqual(maxAbs);
    return;
  }

  // 5. Counting-backwards sequence (trailing two blanks)
  const trailingSeqMatch = q.prompt.match(
    /(-?\d+), (-?\d+), (-?\d+), (-?\d+), ___, ___/,
  );
  if (trailingSeqMatch) {
    const t0 = Number(trailingSeqMatch[1]);
    const t1 = Number(trailingSeqMatch[2]);
    const t2 = Number(trailingSeqMatch[3]);
    const t3 = Number(trailingSeqMatch[4]);
    const diff = t1 - t0;
    expect(diff).toBeLessThan(0);
    expect(t2 - t1).toBe(diff);
    expect(t3 - t2).toBe(diff);

    const ansSeq = q.answer.match(/^(-?\d+), (-?\d+)(?: \(rule: subtract (\d+)\))?$/);
    expect(ansSeq).not.toBeNull();
    const t4 = Number(ansSeq![1]);
    const t5 = Number(ansSeq![2]);
    expect(t4).toBe(t3 + diff);
    expect(t5).toBe(t4 + diff);
    if (ansSeq![3]) {
      expect(Number(ansSeq![3])).toBe(-diff);
    }
    for (const term of [t0, t1, t2, t3, t4, t5]) {
      expect(Math.abs(term)).toBeLessThanOrEqual(maxAbs);
    }
    return;
  }

  // 6. Challenge sequence with internal blank: "t0, ___, t2, t3, t4, ___"
  const internalSeqMatch = q.prompt.match(
    /(-?\d+), ___, (-?\d+), (-?\d+), (-?\d+), ___/,
  );
  if (internalSeqMatch) {
    const t0 = Number(internalSeqMatch[1]);
    const t2 = Number(internalSeqMatch[2]);
    const t3 = Number(internalSeqMatch[3]);
    const t4 = Number(internalSeqMatch[4]);
    const diff = t3 - t2;
    expect(diff).toBeLessThan(0);
    expect(t4 - t3).toBe(diff);

    const ansSeq = q.answer.match(
      /^(-?\d+) and (-?\d+) \(rule: subtract (\d+)\)$/,
    );
    expect(ansSeq).not.toBeNull();
    const t1 = Number(ansSeq![1]);
    const t5 = Number(ansSeq![2]);
    expect(t1).toBe(t0 + diff);
    expect(t2).toBe(t1 + diff);
    expect(t5).toBe(t4 + diff);
    expect(Number(ansSeq![3])).toBe(-diff);
    for (const term of [t0, t1, t2, t3, t4, t5]) {
      expect(Math.abs(term)).toBeLessThanOrEqual(maxAbs);
    }
    return;
  }

  // 7. Reef depth word problems (single-step and multi-step)
  const reefStartMatch = q.prompt.match(/below sea level \((-\d+) m\)/);
  if (reefStartMatch) {
    const start = Number(reefStartMatch[1]);
    const risesMatch = q.prompt.match(/(?:swims up|rises) (\d+) m/);
    const divesMatch = q.prompt.match(/dives (\d+) m deeper/);
    let expected = start;
    if (risesMatch) expected += Number(risesMatch[1]);
    if (divesMatch) expected -= Number(divesMatch[1]);
    expect(q.answer).toBe(`${expected} m`);
    expect(expected).toBeLessThanOrEqual(0);
    expect(Math.abs(expected)).toBeLessThanOrEqual(maxAbs);
    return;
  }

  // 8. Cold-storage temperature word problems (single-step and multi-step)
  const tempStartMatch = q.prompt.match(/is at (-?\d+) °C/);
  if (tempStartMatch) {
    const start = Number(tempStartMatch[1]);
    const riseMatch = q.prompt.match(/rises by (\d+) °C/);
    const dropMatch = q.prompt.match(/(?:drops by|cools it down by) (\d+) °C/);
    let expected = start;
    if (riseMatch) expected += Number(riseMatch[1]);
    if (dropMatch) expected -= Number(dropMatch[1]);
    expect(q.answer).toBe(`${expected} °C`);
    expect(Math.abs(expected)).toBeLessThanOrEqual(maxAbs);
    return;
  }

  throw new Error(`Unrecognized NAO515 question format: ${q.prompt}`);
}

describe('NAO515 generator', () => {
  it('exposes correct metadata and produces deterministic output without Math.random', () => {
    expect(nao515Generator.outcomeCode).toBe('NAO515');
    expect(nao515Generator.defaultLayout).toBe('two-column');
    expect(NAO515_OUTCOME).toBeDefined();

    const randomSpy = vi.spyOn(Math, 'random');
    try {
      const ws1 = generateFor({ seed: 'MV-5N2K', tier: 'core', questionCount: 8 });
      const ws1Repeat = generateFor({ seed: 'MV-5N2K', tier: 'core', questionCount: 8 });
      const ws2 = generateFor({ seed: 'mv-5n2k', tier: 'core', questionCount: 8 });
      const ws3 = generateFor({ seed: 'MV-7P4X', tier: 'core', questionCount: 8 });

      expect(randomSpy).not.toHaveBeenCalled();
      expect(ws1).toEqual(ws1Repeat);
      expect(ws1.questions).toEqual(ws2.questions);
      expect(ws1.questions).not.toEqual(ws3.questions);
    } finally {
      randomSpy.mockRestore();
    }
  });

  it('produces zero duplicate questions across all 3 tiers, all question counts, and multiple seeds', () => {
    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    const counts: QuestionCount[] = [4, 6, 8, 10];
    const seeds = ['MV-4K9P', 'MV-9R2T', 'MV-2X7Q', 'MV-8B3M', 'MV-6D5W'];

    for (const tier of tiers) {
      for (const questionCount of counts) {
        for (const seed of seeds) {
          const ws = generateFor({ tier, questionCount, seed });

          expect(ws.questions).toHaveLength(questionCount);
          expect(ws.title).toBe(NAO515_OUTCOME.shortTitle);
          expect(ws.instructions.length).toBeGreaterThan(15);
          expect(ws.mpsPrompts.length).toBeGreaterThanOrEqual(3);

          const prompts = ws.questions.map((q) => q.prompt);
          const uniquePrompts = new Set(prompts);
          expect(uniquePrompts.size).toBe(questionCount);

          ws.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.id).toBe(`nao515-q${idx + 1}`);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);
          });
        }
      }
    }
  });

  it('guarantees mathematical correctness for every generated sum, difference, sequence, counter net value, and word problem', () => {
    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    const seeds = [
      'MV-2A3B',
      'MV-4C5D',
      'MV-6E7F',
      'MV-8G9H',
      'MV-3J4K',
      'MV-5L6M',
      'MV-7N8P',
      'MV-9Q2R',
      'MV-4S5T',
      'MV-6U7V',
      'MV-8W9X',
      'MV-2Y3Z',
    ];

    for (const tier of tiers) {
      for (const seed of seeds) {
        const ws = generateFor({ tier, questionCount: 10, seed });
        for (const q of ws.questions) {
          assertQuestionMathematicallyValid(q, tier);
        }
      }
    }
  });

  it('covers tier-specific NIE NAO515 scope across support, core, and challenge', () => {
    const supportWs = generateFor({ tier: 'support', questionCount: 6, seed: 'MV-4K9P' });
    expect(
      supportWs.questions.some(
        (q) => q.visual?.type === 'integer-counters' && q.visual.showZeroPairs === true,
      ),
    ).toBe(true);
    expect(
      supportWs.questions.some((q) => /counting backwards past zero/.test(q.prompt)),
    ).toBe(true);

    const coreWs = generateFor({ tier: 'core', questionCount: 6, seed: 'MV-4K9P' });
    expect(
      coreWs.questions.some(
        (q) =>
          q.visual?.type === 'integer-counters' && q.visual.groups.length === 2,
      ),
    ).toBe(true);
    expect(coreWs.questions.some((q) => /coral reef/.test(q.prompt))).toBe(true);
    expect(coreWs.questions.some((q) => /cold-storage/.test(q.prompt))).toBe(true);
    expect(
      coreWs.questions.some((q) => /counting-backwards integer sequence/.test(q.prompt)),
    ).toBe(true);

    const challengeWs = generateFor({
      tier: 'challenge',
      questionCount: 8,
      seed: 'MV-4K9P',
    });
    expect(
      challengeWs.questions.some((q) => /- \(-\d+\)/.test(q.prompt)),
    ).toBe(true);
    expect(
      challengeWs.questions.some((q) => /\+ ___ =|___ \+/.test(q.prompt)),
    ).toBe(true);
    expect(
      challengeWs.questions.some(
        (q) => /coral reef/.test(q.prompt) && /and then/.test(q.prompt),
      ),
    ).toBe(true);
    expect(
      challengeWs.questions.some(
        (q) => /cold-storage/.test(q.prompt) && /and then/.test(q.prompt),
      ),
    ).toBe(true);
  });
});

describe('IntegerCountersSVG', () => {
  const sampleSingle: CounterVisual = {
    type: 'integer-counters',
    groups: [{ positive: 5, negative: 3 }],
    showZeroPairs: false,
    alt: 'Integer counter model showing 5 positive (+1) counters and 3 negative (-1) counters.',
  };

  it('renders accessible monochrome +1 and -1 counters aligned vertically in question mode', () => {
    const { container } = render(
      createElement(IntegerCountersSVG, {
        visual: sampleSingle,
        mode: 'question',
      }),
    );

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('role', 'img');
    expect(svg).toHaveAttribute('aria-label', sampleSingle.alt);
    expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);

    const posGroups = container.querySelectorAll('g[data-counter="+1"]');
    const negGroups = container.querySelectorAll('g[data-counter="-1"]');
    expect(posGroups).toHaveLength(5);
    expect(negGroups).toHaveLength(3);

    // Verify strict monochrome contrast styling
    const firstPosCircle = posGroups[0].querySelector('circle');
    const firstPosText = posGroups[0].querySelector('text');
    expect(firstPosCircle).toHaveAttribute('fill', '#FFFFFF');
    expect(firstPosCircle).toHaveAttribute('stroke', '#111111');
    expect(firstPosText?.textContent).toBe('+1');
    expect(firstPosText).toHaveAttribute('fill', '#111111');

    const firstNegCircle = negGroups[0].querySelector('circle');
    const firstNegText = negGroups[0].querySelector('text');
    expect(firstNegCircle).toHaveAttribute('fill', '#222222');
    expect(firstNegText?.textContent).toBe('-1');
    expect(firstNegText).toHaveAttribute('fill', '#FFFFFF');

    // Verify vertical alignment of zero-pair columns (+1 row above -1 row, matching cx)
    for (let i = 0; i < 3; i++) {
      const pCircle = posGroups[i].querySelector('circle')!;
      const nCircle = negGroups[i].querySelector('circle')!;
      expect(pCircle.getAttribute('cx')).toBe(nCircle.getAttribute('cx'));
      expect(Number(pCircle.getAttribute('cy'))).toBeLessThan(
        Number(nCircle.getAttribute('cy')),
      );
    }

    // showZeroPairs is false in question mode -> no dashed pairing loops and no answer caption
    expect(container.querySelectorAll('[data-testid="zero-pair-loop"]')).toHaveLength(0);
    expect(container.querySelector('[data-testid="answer-net-caption"]')).toBeNull();
  });

  it('draws dashed zero-pair loops when showZeroPairs is true in question mode', () => {
    const visualWithPairs: CounterVisual = {
      ...sampleSingle,
      showZeroPairs: true,
    };
    const { container } = render(
      createElement(IntegerCountersSVG, {
        visual: visualWithPairs,
        mode: 'question',
      }),
    );

    const loops = container.querySelectorAll('[data-testid="zero-pair-loop"]');
    expect(loops).toHaveLength(3);
    for (const loop of loops) {
      expect(loop.getAttribute('stroke-dasharray')).toBeTruthy();
      expect(loop.getAttribute('fill')).toBe('none');
    }
    expect(container.querySelector('[data-testid="answer-net-caption"]')).toBeNull();
  });

  it('always draws zero-pair loops and net value caption in answer mode', () => {
    const { container } = render(
      createElement(IntegerCountersSVG, {
        visual: sampleSingle,
        mode: 'answer',
      }),
    );

    const loops = container.querySelectorAll('[data-testid="zero-pair-loop"]');
    expect(loops).toHaveLength(3);

    const caption = container.querySelector('[data-testid="answer-net-caption"]');
    expect(caption).not.toBeNull();
    expect(caption?.textContent).toContain('3 zero pairs');
    expect(caption?.textContent).toContain('+2');
  });

  it('supports multiple labelled groups and edge cases cleanly', () => {
    const multiGroup: CounterVisual = {
      type: 'integer-counters',
      groups: [
        { positive: 4, negative: 0, label: 'Start' },
        { positive: 0, negative: 7, label: 'Add' },
      ],
      showZeroPairs: false,
      alt: 'Two counter groups: Start with 4 (+1) counters and Add with 7 (-1) counters.',
    };

    const { container } = render(
      createElement(IntegerCountersSVG, {
        visual: multiGroup,
        mode: 'answer',
      }),
    );

    expect(container.querySelector('[data-testid="counter-group-0"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="counter-group-1"]')).not.toBeNull();
    expect(container.textContent).toContain('Start');
    expect(container.textContent).toContain('Add');
    expect(container.querySelectorAll('g[data-counter="+1"]')).toHaveLength(4);
    expect(container.querySelectorAll('g[data-counter="-1"]')).toHaveLength(7);

    const caption = container.querySelector('[data-testid="answer-net-caption"]');
    expect(caption?.textContent).toContain('-3');

    // Edge case: empty group renders cleanly with valid viewBox
    const emptyVisual: CounterVisual = {
      type: 'integer-counters',
      groups: [{ positive: 0, negative: 0, label: 'Empty' }],
      alt: 'Empty integer counter mat.',
    };
    const emptyRender = render(
      createElement(IntegerCountersSVG, { visual: emptyVisual }),
    );
    const emptySvg = emptyRender.container.querySelector('svg');
    expect(emptySvg?.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);
    expect(emptyRender.container.textContent).toContain('Empty');
  });

  it('caps narrow SVGs at natural viewBox width and keeps single-sign stacked groups compact', () => {
    // Narrow 3-counter visual should cap maxWidth to viewW (<< 330px)
    const narrowVisual: CounterVisual = {
      type: 'integer-counters',
      groups: [{ positive: 3, negative: 2 }],
      showZeroPairs: false,
      alt: '3 positive and 2 negative counters.',
    };
    const narrowRender = render(
      createElement(IntegerCountersSVG, { visual: narrowVisual, mode: 'question' }),
    );
    const narrowSvg = narrowRender.container.querySelector('svg')!;
    const [, , rawW] = narrowSvg.getAttribute('viewBox')!.split(' ').map(Number);
    expect(rawW).toBeLessThan(200);
    expect(narrowSvg.style.maxWidth).toBe(`${rawW}px`);

    // Stacked multi-group single-sign layout (width > 330 combined -> stacked)
    const stackedMulti: CounterVisual = {
      type: 'integer-counters',
      groups: [
        { positive: 6, negative: 0, label: 'Start' },
        { positive: 0, negative: 8, label: 'Add' },
      ],
      showZeroPairs: false,
      alt: 'Start +6 and Add -8 counters.',
    };
    const stackedRender = render(
      createElement(IntegerCountersSVG, { visual: stackedMulti, mode: 'question' }),
    );
    const group0Box = stackedRender.container.querySelector(
      '[data-testid="counter-group-0"] > rect',
    )!;
    const group1Box = stackedRender.container.querySelector(
      '[data-testid="counter-group-1"] > rect',
    )!;
    // Compact single-row labelled group height = 2*10 pad + 16 label + 22 circle = 58px (not 86px 2-row height)
    expect(Number(group0Box.getAttribute('height'))).toBe(58);
    expect(Number(group1Box.getAttribute('height'))).toBe(58);

    // Verify -1 counters sit directly under the "Add" label without an empty top row
    const group1Y = Number(group1Box.getAttribute('y'));
    const firstNegCircle = stackedRender.container.querySelector(
      '[data-testid="counter-group-1"] g[data-counter="-1"] circle',
    )!;
    expect(Number(firstNegCircle.getAttribute('cy')) - group1Y).toBe(10 + 16 + 11);
  });
});
