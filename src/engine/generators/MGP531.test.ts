import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { StudentWorksheetPage } from '../../components/StudentWorksheetPage';
import { ProtractorAngleSVG } from '../../components/visuals/ProtractorAngleSVG';
import syllabusData from '../../data/syllabus.json';
import { createRng } from '../rng';
import type {
  DifficultyTier,
  QuestionCount,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';
import {
  calculateReflexAngle,
  classifyAngle,
  mgp531Generator,
} from './MGP531';

const mgp531Outcome = (syllabusData as SyllabusOutcome[]).find(
  (o) => o.code === 'MGP531',
)!;

function makeConfig(
  tier: DifficultyTier,
  questionCount: QuestionCount,
  seed: string,
): WorksheetConfig {
  return {
    outcomeCode: 'MGP531',
    tier,
    questionCount,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: true,
    schoolName: 'Iskandhar School',
  };
}

describe('MGP531 mathematical helpers', () => {
  it('classifies angles accurately across every NIE threshold', () => {
    // Acute: 1–89
    expect(classifyAngle(1)).toBe('acute');
    expect(classifyAngle(45)).toBe('acute');
    expect(classifyAngle(89)).toBe('acute');

    // Right: 90
    expect(classifyAngle(90)).toBe('right');

    // Obtuse: 91–179
    expect(classifyAngle(91)).toBe('obtuse');
    expect(classifyAngle(135)).toBe('obtuse');
    expect(classifyAngle(179)).toBe('obtuse');

    // Straight: 180
    expect(classifyAngle(180)).toBe('straight');

    // Reflex: 181–359
    expect(classifyAngle(181)).toBe('reflex');
    expect(classifyAngle(270)).toBe('reflex');
    expect(classifyAngle(359)).toBe('reflex');
  });

  it('rejects out-of-range angles in classifyAngle', () => {
    expect(() => classifyAngle(0)).toThrow(RangeError);
    expect(() => classifyAngle(360)).toThrow(RangeError);
    expect(() => classifyAngle(-15)).toThrow(RangeError);
  });

  it('calculates reflex angles via 360 - inner accurately', () => {
    for (const inner of [1, 25, 42, 90, 115, 145, 179]) {
      const reflex = calculateReflexAngle(inner);
      expect(reflex).toBe(360 - inner);
      expect(inner + reflex).toBe(360);
      expect(classifyAngle(reflex)).toBe('reflex');
    }

    expect(() => calculateReflexAngle(0)).toThrow(RangeError);
    expect(() => calculateReflexAngle(180)).toThrow(RangeError);
    expect(() => calculateReflexAngle(210)).toThrow(RangeError);
  });
});

describe('mgp531Generator', () => {
  const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
  const counts: QuestionCount[] = [4, 6, 8, 10];
  const seeds = ['MV-4K9P', 'MV-7X2N', 'MV-9Q3B', 'MV-2M8R'];

  it('registers with outcomeCode MGP531 and valid outcome metadata', () => {
    expect(mgp531Generator.outcomeCode).toBe('MGP531');
    expect(mgp531Outcome).toBeDefined();
    expect(mgp531Outcome.grade).toBe(5);
  });

  it('is strictly deterministic for identical seeds across all tiers', () => {
    for (const tier of tiers) {
      const config = makeConfig(tier, 8, 'MV-4K9P');
      const first = mgp531Generator.generate(
        config,
        mgp531Outcome,
        createRng(config.seed),
      );
      const second = mgp531Generator.generate(
        config,
        mgp531Outcome,
        createRng(config.seed),
      );
      expect(first).toEqual(second);

      const otherConfig = makeConfig(tier, 8, 'MV-8Z5W');
      const other = mgp531Generator.generate(
        otherConfig,
        mgp531Outcome,
        createRng(otherConfig.seed),
      );
      expect(other.questions.map((q) => q.prompt)).not.toEqual(
        first.questions.map((q) => q.prompt),
      );
    }
  });

  it('produces exact questionCount with zero duplicate prompts across all tiers, counts, and seeds', () => {
    for (const tier of tiers) {
      for (const count of counts) {
        for (const seed of seeds) {
          const config = makeConfig(tier, count, seed);
          const sheet = mgp531Generator.generate(
            config,
            mgp531Outcome,
            createRng(seed),
          );

          expect(sheet.questions).toHaveLength(count);
          expect(sheet.mpsPrompts.length).toBeGreaterThanOrEqual(2);

          const prompts = new Set<string>();
          sheet.questions.forEach((q, idx) => {
            expect(q.number).toBe(idx + 1);
            expect(q.id).toBe(`mgp531-q${idx + 1}`);
            expect(q.prompt.trim().length).toBeGreaterThan(15);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            expect(q.workingSteps && q.workingSteps.length).toBeGreaterThan(0);
            expect(prompts.has(q.prompt)).toBe(false);
            prompts.add(q.prompt);
          });
        }
      }
    }
  });

  it('enforces support tier constraints: multiples of 10°/15° up to 180° with protractor overlay', () => {
    const config = makeConfig('support', 10, 'MV-4K9P');
    const sheet = mgp531Generator.generate(
      config,
      mgp531Outcome,
      createRng(config.seed),
    );

    const visualQuestions = sheet.questions.filter(
      (q) => q.visual?.type === 'protractor-angle',
    );
    expect(visualQuestions.length).toBeGreaterThanOrEqual(5);

    for (const q of visualQuestions) {
      const vis = q.visual!;
      if (vis.type === 'protractor-angle') {
        expect(vis.showProtractor).toBe(true);
        expect(vis.startAngleDeg).toBe(0);
        expect(vis.degrees).toBeLessThanOrEqual(180);
        expect(vis.degrees % 10 === 0 || vis.degrees % 15 === 0).toBe(true);
        const expectedType = classifyAngle(vis.degrees);
        expect(q.answer).toContain(`${vis.degrees}°`);
        expect(q.answer.toLowerCase()).toContain(expectedType);
      }
    }
  });

  it('enforces core tier constraints: reflex angles 190°–350°, ∠ABC naming, all 5 types, mixed protractor/measure/draw', () => {
    const config = makeConfig('core', 10, 'MV-7X2N');
    const sheet = mgp531Generator.generate(
      config,
      mgp531Outcome,
      createRng(config.seed),
    );

    const protractorVisuals = sheet.questions
      .map((q) => q.visual)
      .filter(
        (v): v is Extract<NonNullable<typeof v>, { type: 'protractor-angle' }> =>
          v?.type === 'protractor-angle',
      );

    // Includes reflex angles in 190°–350° (multiples of 5°/10°)
    const reflexVisuals = protractorVisuals.filter((v) => v.degrees > 180);
    expect(reflexVisuals.length).toBeGreaterThanOrEqual(2);
    for (const rv of reflexVisuals) {
      expect(rv.degrees).toBeGreaterThanOrEqual(190);
      expect(rv.degrees).toBeLessThanOrEqual(350);
      expect(rv.degrees % 5).toBe(0);
    }

    // Mix of protractor overlay (true) and student-measured (false)
    expect(protractorVisuals.some((v) => v.showProtractor === true)).toBe(true);
    expect(protractorVisuals.some((v) => v.showProtractor === false)).toBe(true);

    // Naming with ∠ABC and ∠a, plus drawing prompt
    expect(sheet.questions.some((q) => /∠[A-Z]{3}/.test(q.prompt))).toBe(true);
    expect(sheet.questions.some((q) => /∠[a-z]\b/.test(q.prompt))).toBe(true);
    expect(sheet.questions.some((q) => /draw/i.test(q.prompt))).toBe(true);

    // All 5 classifications present in answers
    const combinedAnswers = sheet.questions
      .map((q) => q.answer.toLowerCase())
      .join(' ');
    for (const angleType of ['acute', 'right', 'obtuse', 'straight', 'reflex']) {
      expect(combinedAnswers).toContain(angleType);
    }

    // Verify mathematical accuracy of every visual question
    for (const q of sheet.questions) {
      if (q.visual?.type === 'protractor-angle') {
        expect(q.answer).toContain(`${q.visual.degrees}°`);
        expect(q.answer.toLowerCase()).toContain(classifyAngle(q.visual.degrees));
      }
    }
  });

  it('enforces challenge tier constraints: rotated startAngleDeg, 360° - inner reflex math, navigation & carpentry applications', () => {
    const config = makeConfig('challenge', 10, 'MV-9Q3B');
    const sheet = mgp531Generator.generate(
      config,
      mgp531Outcome,
      createRng(config.seed),
    );

    const visualQuestions = sheet.questions.filter(
      (q) => q.visual?.type === 'protractor-angle',
    );
    expect(visualQuestions.length).toBeGreaterThanOrEqual(5);

    // Every visual in challenge tier uses a rotated non-horizontal startAngleDeg
    for (const q of visualQuestions) {
      const vis = q.visual!;
      if (vis.type === 'protractor-angle') {
        expect(vis.startAngleDeg % 180).not.toBe(0);
        expect(q.answer).toContain(`${vis.degrees}°`);
        expect(q.answer.toLowerCase()).toContain(classifyAngle(vis.degrees));
      }
    }

    // Verify 360° - inner reflex calculations mathematically
    const reflexCalcQuestions = sheet.questions.filter((q) =>
      q.workingSteps?.some((s) => /360°\s*-\s*\d+°\s*=\s*\d+°/.test(s)),
    );
    expect(reflexCalcQuestions.length).toBeGreaterThanOrEqual(3);
    for (const q of reflexCalcQuestions) {
      for (const step of q.workingSteps ?? []) {
        const match = step.match(/360°\s*-\s*(\d+)°\s*=\s*(\d+)°/);
        if (match) {
          const subtracted = Number(match[1]);
          const result = Number(match[2]);
          expect(result).toBe(360 - subtracted);
        }
      }
    }

    // Applied navigation and carpentry/engineering contexts
    const allPrompts = sheet.questions.map((q) => q.prompt).join(' ');
    expect(allPrompts).toMatch(/seaplane|pilot|dhoni/i);
    expect(allPrompts).toMatch(/carpenter|engineer|rafter|beam/i);
  });
});

describe('ProtractorAngleSVG component', () => {
  it('renders acute angle with 180° protractor, explicit viewBox, vertex labels, and monochrome strokes', () => {
    const { container } = render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 60,
          startAngleDeg: 0,
          showProtractor: true,
          label: '?',
          vertexLabels: ['A', 'B', 'C'],
          alt: 'Acute angle ABC measuring 60 degrees on a 180-degree protractor.',
        },
        mode: 'question',
      }),
    );

    const svg = screen.getByRole('img', {
      name: 'Acute angle ABC measuring 60 degrees on a 180-degree protractor.',
    });
    expect(svg).toHaveAttribute('viewBox');
    expect(svg.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/);

    // 180° protractor present (not 360°)
    expect(screen.getByTestId('protractor-overlay')).toBeInTheDocument();
    expect(container.textContent).toContain('180° protractor scale');
    expect(container.textContent).not.toContain('330');

    // Arc uses largeArcFlag=0 and sweepFlag=0 for acute angle
    const arc = screen.getByTestId('angle-arc');
    expect(arc.getAttribute('d')).toMatch(/A [\d.]+ [\d.]+ 0 0 0 /);
    expect(arc).toHaveAttribute('stroke', '#111111');

    // Vertex labels A, B, C and question-mode label '?'
    expect(screen.getByTestId('vertex-labels').textContent).toBe('ABC');
    expect(screen.getByTestId('angle-label')).toHaveTextContent('?');
  });

  it('renders right-angle square symbol for 90° angles', () => {
    render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 90,
          startAngleDeg: 0,
          showProtractor: false,
          vertexLabels: ['P', 'Q', 'R'],
          alt: 'Right angle PQR measuring 90 degrees.',
        },
        mode: 'question',
      }),
    );

    expect(screen.getByTestId('right-angle-symbol')).toBeInTheDocument();
    expect(screen.queryByTestId('angle-arc')).not.toBeInTheDocument();
    expect(screen.queryByTestId('protractor-overlay')).not.toBeInTheDocument();
  });

  it('renders reflex angle with largeArcFlag=1, sweepFlag=0, and 360° protractor scale', () => {
    const { container } = render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 245,
          startAngleDeg: 0,
          showProtractor: true,
          label: 'a',
          vertexLabels: ['X', 'Y', 'Z'],
          alt: 'Reflex angle XYZ measuring 245 degrees.',
        },
        mode: 'question',
      }),
    );

    expect(container.textContent).toContain('360° protractor scale');
    expect(container.textContent).toContain('270');
    expect(container.textContent).toContain('330');

    const arc = screen.getByTestId('angle-arc');
    expect(arc.getAttribute('d')).toMatch(/A [\d.]+ [\d.]+ 0 1 0 /);
    expect(screen.getByTestId('angle-label')).toHaveTextContent('a');
  });

  it('reveals exact degree measurement in answer mode while hiding it in question mode', () => {
    const visual = {
      type: 'protractor-angle' as const,
      degrees: 225,
      startAngleDeg: 35,
      showProtractor: false,
      label: 'a',
      vertexLabels: ['D', 'E', 'F'] as [string, string, string],
      alt: 'Rotated reflex angle DEF measuring 225 degrees.',
    };

    const { rerender } = render(
      createElement(ProtractorAngleSVG, { visual, mode: 'question' }),
    );
    expect(screen.getByTestId('angle-label')).toHaveTextContent('a');
    expect(screen.getByTestId('angle-label').textContent).not.toContain('225°');

    rerender(createElement(ProtractorAngleSVG, { visual, mode: 'answer' }));
    expect(screen.getByTestId('angle-label')).toHaveTextContent('a = 225°');

    // Also test '?' label in answer mode
    rerender(
      createElement(ProtractorAngleSVG, {
        visual: { ...visual, label: '?' },
        mode: 'answer',
      }),
    );
    expect(screen.getByTestId('angle-label')).toHaveTextContent('225°');
  });

  it('computes inverted-Y SVG trigonometry accurately for rotated rays', () => {
    const { container } = render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 90,
          startAngleDeg: 0,
          showProtractor: false,
          alt: 'Standard 90 degree angle for trig verification.',
        },
      }),
    );

    const lines = container.querySelectorAll('line');
    expect(lines.length).toBe(2);

    const ray1 = lines[0];
    const ray2 = lines[1];
    const cx = Number(ray1.getAttribute('x1'));
    const cy = Number(ray1.getAttribute('y1'));

    // Ray 1 at 0° points right: x2 > cx, y2 === cy
    expect(Number(ray1.getAttribute('x2'))).toBeGreaterThan(cx);
    expect(Number(ray1.getAttribute('y2'))).toBeCloseTo(cy, 2);

    // Ray 2 at 90° points UP in SVG inverted Y: x2 === cx, y2 < cy
    expect(Number(ray2.getAttribute('x2'))).toBeCloseTo(cx, 2);
    expect(Number(ray2.getAttribute('y2'))).toBeLessThan(cy);
  });

  it('places wide answer-mode reflex labels cleanly outside the reflex arc without collision', () => {
    const { container } = render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 265,
          startAngleDeg: 55,
          showProtractor: false,
          label: 'n',
          alt: 'Reflex turn angle n measuring 265 degrees.',
        },
        mode: 'answer',
      }),
    );

    const rays = container.querySelectorAll('[data-testid="angle-rays"] line');
    const cx = Number(rays[0].getAttribute('x1'));
    const cy = Number(rays[0].getAttribute('y1'));
    const label = screen.getByTestId('angle-label');
    expect(label).toHaveTextContent('n = 265°');

    const lx = Number(label.getAttribute('x'));
    const ly = Number(label.getAttribute('y'));
    const radialDist = Math.hypot(lx - cx, ly - cy);
    // Reflex arcR is 28; wide "n = 265°" label must sit well past 28 + half-width (~24)
    expect(radialDist).toBeGreaterThan(52);
  });

  it('renders protractor degree labels after rays in DOM order to avoid ray strike-through', () => {
    render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 90,
          startAngleDeg: 0,
          showProtractor: true,
          label: '?',
          vertexLabels: ['A', 'B', 'C'],
          alt: 'Right angle on protractor.',
        },
        mode: 'question',
      }),
    );

    const raysGroup = screen.getByTestId('angle-rays');
    const labelsGroup = screen.getByTestId('protractor-labels');
    // labelsGroup must come AFTER raysGroup in SVG paint order
    expect(
      raysGroup.compareDocumentPosition(labelsGroup) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('tightens viewBox around downward-pointing rotated angles to avoid excessive vertical whitespace', () => {
    render(
      createElement(ProtractorAngleSVG, {
        visual: {
          type: 'protractor-angle',
          degrees: 90,
          startAngleDeg: 215,
          showProtractor: false,
          label: 'f',
          vertexLabels: ['G', 'H', 'J'],
          alt: 'Downward-pointing rotated right angle GHJ.',
        },
        mode: 'question',
      }),
    );

    const svg = screen.getByRole('img', {
      name: 'Downward-pointing rotated right angle GHJ.',
    });
    const viewBox = svg.getAttribute('viewBox')!;
    const [, , w, h] = viewBox.split(' ').map(Number);
    expect(w).toBeGreaterThan(100);
    expect(h).toBeLessThan(190);
    expect(svg.style.maxWidth).toBe(`${Math.min(w, 280)}px`);
  });

  it('assigns dedicated draw-box workspace to angle drawing questions and renders Draw here hint', () => {
    for (const tier of ['support', 'core', 'challenge'] as const) {
      const config = makeConfig(tier, 6, 'MV-4K9P');
      const worksheet = mgp531Generator.generate(
        config,
        mgp531Outcome,
        createRng(config.seed),
      );
      const drawQuestions = worksheet.questions.filter((q) =>
        /draw/i.test(q.prompt),
      );
      expect(drawQuestions.length).toBeGreaterThanOrEqual(1);
      for (const dq of drawQuestions) {
        expect(dq.workspace).toBe('draw-box');
      }
    }

    const coreConfig = makeConfig('core', 6, 'MV-4K9P');
    const coreSheet = mgp531Generator.generate(
      coreConfig,
      mgp531Outcome,
      createRng(coreConfig.seed),
    );
    render(
      createElement(StudentWorksheetPage, {
        worksheet: coreSheet,
      }),
    );

    const drawBoxes = screen.getAllByTestId('draw-box-workspace');
    expect(drawBoxes.length).toBeGreaterThanOrEqual(1);
    expect(drawBoxes[0]).toHaveTextContent('Draw here');
  });
});
