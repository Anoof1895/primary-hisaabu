import { cleanup, render } from '@testing-library/react';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  VennDiagramSVG,
  type VennDiagramVisual,
} from '../../components/visuals/VennDiagramSVG';
import { getOutcomeByCode } from '../../data/syllabus';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  QuestionCount,
  WorksheetConfig,
} from '../types';
import {
  computeGcd,
  computeLcm,
  computeLcm3,
  nan511Generator,
  partitionPrimeFactors,
  primeFactorize,
} from './NAN511';

afterEach(() => {
  cleanup();
});

function product(values: readonly (string | number)[]): number {
  return values.reduce<number>((acc, v) => acc * Number(v), 1);
}

function isPrime(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) {
    if (n % d === 0) return false;
  }
  return true;
}

function makeConfig(
  overrides: Partial<WorksheetConfig> = {},
): WorksheetConfig {
  return {
    outcomeCode: 'NAN511',
    tier: 'core',
    questionCount: 6,
    seed: 'MV-5K8N',
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'Iskandhar School',
    ...overrides,
  };
}

describe('NAN511 prime factorization & HCF/LCM math helpers', () => {
  it('matches the NIE Grade 5 p. 46 example for 48 and 72', () => {
    const part = partitionPrimeFactors(48, 72);
    expect(primeFactorize(48)).toEqual([2, 2, 2, 2, 3]);
    expect(primeFactorize(72)).toEqual([2, 2, 2, 3, 3]);
    expect(part.leftOnly).toEqual([2]);
    expect(part.intersection).toEqual([2, 2, 2, 3]);
    expect(part.rightOnly).toEqual([3]);
    expect(part.hcf).toBe(24);
    expect(part.lcm).toBe(144);
    expect(part.hcf * part.lcm).toBe(48 * 72);
  });

  it('satisfies HCF * LCM === a * b and Venn product identities for edge cases', () => {
    const cases: [number, number][] = [
      [8, 9], // coprime
      [12, 36], // divisor
      [18, 24],
      [60, 108],
      [84, 120],
    ];
    for (const [a, b] of cases) {
      const part = partitionPrimeFactors(a, b);
      expect(part.hcf).toBe(computeGcd(a, b));
      expect(part.lcm).toBe(computeLcm(a, b));
      expect(part.hcf * part.lcm).toBe(a * b);
      expect(product(part.leftOnly) * product(part.intersection)).toBe(a);
      expect(product(part.rightOnly) * product(part.intersection)).toBe(b);
      expect(product(part.intersection)).toBe(part.hcf);
      expect(
        product(part.leftOnly) *
          product(part.intersection) *
          product(part.rightOnly),
      ).toBe(part.lcm);
    }
    expect(computeLcm3(12, 15, 20)).toBe(60);
    expect(computeLcm3(16, 24, 36)).toBe(144);
  });
});

describe('nan511Generator determinism, tier coverage, uniqueness & math integrity', () => {
  const outcome = getOutcomeByCode('NAN511')!;

  it('is strictly deterministic for identical seeds and uses only the passed rng', () => {
    const randomSpy = vi.spyOn(Math, 'random');

    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    for (const tier of tiers) {
      const config = makeConfig({ tier, questionCount: 10, seed: 'MV-7H4Q' });
      const ws1 = nan511Generator.generate(config, outcome, createRng(config.seed));
      const ws2 = nan511Generator.generate(
        { ...config, seed: 'mv-7h4q' },
        outcome,
        createRng('mv-7h4q'),
      );
      const ws3 = nan511Generator.generate(
        { ...config, seed: 'MV-2B9X' },
        outcome,
        createRng('MV-2B9X'),
      );

      expect(ws1.questions).toEqual(ws2.questions);
      expect(ws1.questions).not.toEqual(ws3.questions);
    }

    expect(randomSpy).not.toHaveBeenCalled();
    randomSpy.mockRestore();
  });

  it('produces zero duplicate questions and mathematically valid visuals across all tiers, counts & seeds', () => {
    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    const counts: QuestionCount[] = [4, 6, 8, 10];
    const seeds = ['MV-4K9P', 'MV-9R2T', 'MV-3Z7W'];

    for (const tier of tiers) {
      for (const questionCount of counts) {
        for (const seed of seeds) {
          const config = makeConfig({ tier, questionCount, seed });
          const ws = nan511Generator.generate(config, outcome, createRng(seed));

          expect(ws.outcome.code).toBe('NAN511');
          expect(ws.questions).toHaveLength(questionCount);

          const prompts = new Set<string>();
          let prefilledVennCount = 0;
          let blankVennCount = 0;
          let wordProblemNoVisualCount = 0;

          ws.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.id).toBe(`nan511-q${idx + 1}`);
            expect(q.prompt.length).toBeGreaterThan(20);
            expect(q.answer.length).toBeGreaterThan(0);
            expect(q.workingSteps?.length ?? 0).toBeGreaterThanOrEqual(2);

            // Zero duplicate prompts per worksheet
            expect(prompts.has(q.prompt)).toBe(false);
            prompts.add(q.prompt);

            if (q.visual?.type === 'venn-diagram') {
              if (q.visual.hideEntries) {
                blankVennCount += 1;
              } else {
                prefilledVennCount += 1;
              }

              const a = Number(q.visual.leftLabel);
              const b = Number(q.visual.rightLabel);
              expect(Number.isInteger(a)).toBe(true);
              expect(Number.isInteger(b)).toBe(true);
              expect(a).toBeLessThan(b);

              // Tier numeric range checks
              if (tier === 'support') {
                expect(a).toBeGreaterThanOrEqual(12);
                expect(b).toBeLessThanOrEqual(36);
                expect(q.visual.hideEntries).toBe(false);
              } else if (tier === 'core') {
                expect(b).toBeLessThanOrEqual(72);
              } else {
                expect(b).toBeLessThanOrEqual(120);
                expect(q.visual.hideEntries).toBe(true);
              }

              // Every Venn entry must be a prime number
              const allEntries = [
                ...q.visual.leftOnly,
                ...q.visual.intersection,
                ...q.visual.rightOnly,
              ];
              for (const entry of allEntries) {
                expect(isPrime(Number(entry))).toBe(true);
              }

              // Exact product identities
              const leftProd = product(q.visual.leftOnly);
              const interProd = product(q.visual.intersection);
              const rightProd = product(q.visual.rightOnly);
              const expectedHcf = computeGcd(a, b);
              const expectedLcm = computeLcm(a, b);

              expect(leftProd * interProd).toBe(a);
              expect(rightProd * interProd).toBe(b);
              expect(interProd).toBe(expectedHcf);
              expect(leftProd * interProd * rightProd).toBe(expectedLcm);
              expect(expectedHcf * expectedLcm).toBe(a * b);

              // Answer consistency
              if (q.answer.includes('HCF =')) {
                expect(q.answer).toContain(`HCF = ${expectedHcf}`);
                expect(q.answer).toContain(`LCM = ${expectedLcm}`);
              } else if (q.answer.includes('points')) {
                expect(q.answer).toContain(`${expectedLcm} points`);
              } else if (q.answer.includes('packs')) {
                expect(q.answer).toContain(`${expectedHcf} packs`);
              }
            } else {
              wordProblemNoVisualCount += 1;
            }

            // Verify square-tile HCF word problems mathematically
            const tileMatch = q.prompt.match(/measures (\d+) cm by (\d+) cm/);
            if (tileMatch) {
              const a = Number(tileMatch[1]);
              const b = Number(tileMatch[2]);
              const hcf = computeGcd(a, b);
              const lcm = computeLcm(a, b);
              expect(hcf * lcm).toBe(a * b);
              const totalTiles = (a / hcf) * (b / hcf);
              expect(q.answer).toBe(
                `Side length: ${hcf} cm; Total tiles: ${totalTiles} tiles`,
              );
            }

            // Verify reverse HCF*LCM word problems mathematically
            const revMatch = q.prompt.match(
              /HCF of (\d+) and an LCM of (\d+)\. One of the numbers is (\d+)/,
            );
            if (revMatch) {
              const hcf = Number(revMatch[1]);
              const lcm = Number(revMatch[2]);
              const a = Number(revMatch[3]);
              const b = Number(q.answer);
              expect(hcf * lcm).toBe(a * b);
              expect(computeGcd(a, b)).toBe(hcf);
              expect(computeLcm(a, b)).toBe(lcm);
            }
          });

          if (tier === 'support') {
            expect(prefilledVennCount).toBe(questionCount);
            expect(blankVennCount).toBe(0);
          } else if (tier === 'core') {
            expect(prefilledVennCount).toBeGreaterThanOrEqual(1);
            expect(blankVennCount).toBeGreaterThanOrEqual(1);
            expect(wordProblemNoVisualCount).toBeGreaterThanOrEqual(2);
          } else {
            expect(prefilledVennCount).toBe(0);
            expect(blankVennCount).toBeGreaterThanOrEqual(1);
            expect(wordProblemNoVisualCount).toBeGreaterThanOrEqual(2);
            expect(
              ws.questions.some((q) => q.prompt.toLowerCase().includes('dhoni')),
            ).toBe(true);
            expect(
              ws.questions.some((q) =>
                q.prompt.toLowerCase().includes('square tiles'),
              ),
            ).toBe(true);
          }
        }
      }
    }
  });
});

describe('VennDiagramSVG rendering & geometric invariants', () => {
  const visual48and72: VennDiagramVisual = {
    type: 'venn-diagram',
    leftLabel: '48',
    rightLabel: '72',
    leftOnly: [2],
    intersection: [2, 2, 2, 3],
    rightOnly: [3],
    hideEntries: false,
    alt: 'Prime-factor Venn diagram for 48 and 72',
  };

  it('renders monochrome box, two circles, bold labels, accessible attributes, and entries when visible', () => {
    const { container } = render(
      createElement(VennDiagramSVG, { visual: visual48and72, mode: 'question' }),
    );

    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('role', 'img');
    expect(svg).toHaveAttribute('aria-label', visual48and72.alt);
    expect(svg?.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);

    const rect = container.querySelector('rect');
    expect(rect).not.toBeNull();
    expect(rect?.getAttribute('stroke')).toBe('#111111');

    const circles = container.querySelectorAll('circle');
    expect(circles).toHaveLength(2);
    circles.forEach((circle) => {
      expect(circle.getAttribute('stroke')).toBe('#111111');
    });

    const leftTexts = Array.from(
      container.querySelectorAll('g[data-region="left-only"] text'),
    ).map((el) => el.textContent);
    const interTexts = Array.from(
      container.querySelectorAll('g[data-region="intersection"] text'),
    ).map((el) => el.textContent);
    const rightTexts = Array.from(
      container.querySelectorAll('g[data-region="right-only"] text'),
    ).map((el) => el.textContent);

    expect(leftTexts).toEqual(['2']);
    expect(interTexts).toEqual(['2', '2', '2', '3']);
    expect(rightTexts).toEqual(['3']);
  });

  it('renders blank circles in question mode when hideEntries is true and populates them in answer mode', () => {
    const blankVisual: VennDiagramVisual = {
      ...visual48and72,
      hideEntries: true,
    };

    const questionRender = render(
      createElement(VennDiagramSVG, { visual: blankVisual, mode: 'question' }),
    );
    expect(questionRender.getByText('48')).toBeInTheDocument();
    expect(questionRender.getByText('72')).toBeInTheDocument();
    expect(
      questionRender.container.querySelectorAll('g[data-region] text'),
    ).toHaveLength(0);

    cleanup();

    const answerRender = render(
      createElement(VennDiagramSVG, { visual: blankVisual, mode: 'answer' }),
    );
    expect(
      answerRender.container.querySelectorAll('g[data-region="left-only"] text'),
    ).toHaveLength(1);
    expect(
      answerRender.container.querySelectorAll(
        'g[data-region="intersection"] text',
      ),
    ).toHaveLength(4);
    expect(
      answerRender.container.querySelectorAll(
        'g[data-region="right-only"] text',
      ),
    ).toHaveLength(1);
  });

  it('places all rendered factor labels strictly inside their geometric circle regions without border collisions', () => {
    for (const count of [1, 2, 3, 4, 5, 6]) {
      const entries = Array.from({ length: count }, (_, i) => (i % 2 === 0 ? 2 : 3));
      const denseVisual: VennDiagramVisual = {
        type: 'venn-diagram',
        leftLabel: '96',
        rightLabel: '120',
        leftOnly: entries,
        intersection: entries,
        rightOnly: entries,
        hideEntries: false,
        alt: `Dense Venn test (${count} per region)`,
      };

      const { container } = render(
        createElement(VennDiagramSVG, { visual: denseVisual, mode: 'answer' }),
      );
      const [leftCircle, rightCircle] = Array.from(
        container.querySelectorAll('circle'),
      );
      const lcx = Number(leftCircle.getAttribute('cx'));
      const lcy = Number(leftCircle.getAttribute('cy'));
      const lr = Number(leftCircle.getAttribute('r'));
      const rcx = Number(rightCircle.getAttribute('cx'));
      const rcy = Number(rightCircle.getAttribute('cy'));
      const rr = Number(rightCircle.getAttribute('r'));

      const dist = (x: number, y: number, cx: number, cy: number) =>
        Math.hypot(x - cx, y - cy);

      const minMargin = 7;

      container
        .querySelectorAll('g[data-region="left-only"] text')
        .forEach((el) => {
          const x = Number(el.getAttribute('x'));
          const y = Number(el.getAttribute('y'));
          expect(dist(x, y, lcx, lcy)).toBeLessThan(lr - minMargin);
          expect(dist(x, y, rcx, rcy)).toBeGreaterThan(rr + minMargin);
        });

      container
        .querySelectorAll('g[data-region="intersection"] text')
        .forEach((el) => {
          const x = Number(el.getAttribute('x'));
          const y = Number(el.getAttribute('y'));
          expect(dist(x, y, lcx, lcy)).toBeLessThan(lr - minMargin);
          expect(dist(x, y, rcx, rcy)).toBeLessThan(rr - minMargin);
        });

      container
        .querySelectorAll('g[data-region="right-only"] text')
        .forEach((el) => {
          const x = Number(el.getAttribute('x'));
          const y = Number(el.getAttribute('y'));
          expect(dist(x, y, rcx, rcy)).toBeLessThan(rr - minMargin);
          expect(dist(x, y, lcx, lcy)).toBeGreaterThan(lr + minMargin);
        });

      cleanup();
    }
  });
});
