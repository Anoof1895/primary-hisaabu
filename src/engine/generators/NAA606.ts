import { MALDIVIAN_ISLANDS } from '../../data/maldivesContext';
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
 * NAA606 (Grade 6 — Algebra (A), NIE p. 53–54):
 * "Analyse geometric and number patterns, construct and complete table of values
 * for number patterns and locate points on the Cartesian plane."
 *
 * Visuals:
 * - `cartesian-4q` with maxX/maxY in 4..6, covering all 4 quadrants (I, II, III, IV),
 *   `plotInAnswerOnly: true` for student plotting tasks, and `showQuadrantLabels: true`
 *   on Support & Core tiers.
 * - `dot-array` for geometric square & triangular patterns paired with tables of values.
 */

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

function quadrantName(x: number, y: number): string {
  if (x > 0 && y > 0) return 'Quadrant I';
  if (x < 0 && y > 0) return 'Quadrant II';
  if (x < 0 && y < 0) return 'Quadrant III';
  if (x > 0 && y < 0) return 'Quadrant IV';
  return 'on an axis';
}

function fmtPt(x: number, y: number): string {
  return `(${x}, ${y})`;
}

/**
 * Generates 4 points — strictly one in each of Quadrants I, II, III, IV —
 * within [-maxCoord, maxCoord] excluding 0.
 */
function pickFourQuadrantPoints(
  rng: Rng,
  maxCoord: number,
): Array<{ x: number; y: number; label: string; quadrant: string }> {
  const q1 = { x: rng.int(1, maxCoord), y: rng.int(1, maxCoord), label: 'A', quadrant: 'Quadrant I' };
  const q2 = { x: -rng.int(1, maxCoord), y: rng.int(1, maxCoord), label: 'B', quadrant: 'Quadrant II' };
  const q3 = { x: -rng.int(1, maxCoord), y: -rng.int(1, maxCoord), label: 'C', quadrant: 'Quadrant III' };
  const q4 = { x: rng.int(1, maxCoord), y: -rng.int(1, maxCoord), label: 'D', quadrant: 'Quadrant IV' };
  return [q1, q2, q3, q4];
}

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportReadAll4Quadrants(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = rng.pick([4, 5] as const);
  const pts = pickFourQuadrantPoints(rng, maxC);

  return {
    signature: `sup-read4q:${pts.map((p) => `${p.x},${p.y}`).join('|')}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Read the 4-quadrant Cartesian plane below and write the coordinates (x, y) of points A, B, C, and D.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: true,
        points: pts.map((p) => ({ x: p.x, y: p.y, label: p.label })),
        alt: `4-quadrant Cartesian grid from -${maxC} to ${maxC} with points A, B, C, and D plotted in Quadrants I, II, III, and IV.`,
      },
      answerLines: 2,
      answer: pts.map((p) => `${p.label} ${fmtPt(p.x, p.y)}`).join(', '),
      workingSteps: pts.map(
        (p) => `Point ${p.label} (${p.quadrant}): move ${p.x} along x-axis, ${p.y} along y-axis → ${fmtPt(p.x, p.y)}.`,
      ),
      marks: 2,
    },
  };
}

function buildSupportPlotPoints4Q(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = rng.pick([4, 5] as const);
  const pts = pickFourQuadrantPoints(rng, maxC);
  const listText = pts.map((p) => `${p.label} ${fmtPt(p.x, p.y)}`).join(', ');

  return {
    signature: `sup-plot4q:${pts.map((p) => `${p.x},${p.y}`).join('|')}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Plot and label these four points on the 4-quadrant Cartesian grid: ${listText}.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: true,
        points: pts.map((p) => ({
          x: p.x,
          y: p.y,
          label: p.label,
          plotInAnswerOnly: true,
        })),
        alt: `Blank 4-quadrant Cartesian grid from -${maxC} to ${maxC} for plotting points A, B, C, and D.`,
      },
      workspace: 'none',
      answerLines: 1,
      answer: `Plotted: ${listText} (in Quadrants I, II, III, IV)`,
      workingSteps: pts.map(
        (p) => `${p.label} ${fmtPt(p.x, p.y)} lies in ${p.quadrant}.`,
      ),
      marks: 2,
    },
  };
}

function buildSupportIdentifyQuadrant(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = 5;
  const pts = pickFourQuadrantPoints(rng, maxC);
  const chosen = rng.shuffle(pts).slice(0, 3);
  const relabeled = chosen.map((p, idx) => ({
    ...p,
    label: ['P', 'Q', 'R'][idx],
  }));

  return {
    signature: `sup-quad:${relabeled.map((p) => `${p.x},${p.y}`).join('|')}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `For each plotted point P, Q, and R on the Cartesian grid, write its coordinates (x, y) and name the quadrant it lies in.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: true,
        points: relabeled.map((p) => ({ x: p.x, y: p.y, label: p.label })),
        alt: `4-quadrant Cartesian grid with points P, Q, and R plotted.`,
      },
      answerLines: 2,
      answer: relabeled
        .map((p) => `${p.label} ${fmtPt(p.x, p.y)} (${p.quadrant})`)
        .join('; '),
      workingSteps: relabeled.map(
        (p) => `${p.label} has x = ${p.x}, y = ${p.y}, placing it in ${p.quadrant}.`,
      ),
      marks: 3,
    },
  };
}

function buildSupportTableIncreasing(qNum: number, rng: Rng): BuiltQuestion {
  const isMul = rng.bool();
  const k = isMul ? rng.int(2, 6) : rng.int(3, 12);
  const xs = [1, 2, 3, 4, 5];
  const ys = xs.map((x) => (isMul ? x * k : x + k));
  const ruleText = isMul ? `y = ${k} × x` : `y = x + ${k}`;

  return {
    signature: `sup-tab-inc:${isMul ? 'mul' : 'add'}:${k}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Complete the table of values for the 1-operation rule "${ruleText}": Input x = [1, 2, 3, 4, 5] → Output y = [${ys[0]}, ${ys[1]}, ${ys[2]}, ___, ___].`,
      answerLines: 1,
      answer: `When x = 4, y = ${ys[3]}; when x = 5, y = ${ys[4]}`,
      workingSteps: [
        `Apply the rule ${ruleText} to x = 4: y = ${ys[3]}.`,
        `Apply the rule ${ruleText} to x = 5: y = ${ys[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportTableDecreasing(qNum: number, rng: Rng): BuiltQuestion {
  const start = rng.int(12, 24);
  const xs = [1, 2, 3, 4, 5];
  const ys = xs.map((x) => start - x);

  return {
    signature: `sup-tab-dec:${start}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Complete the table of values for the decreasing pattern "y = ${start} − x": Input x = [1, 2, 3, 4, 5] → Output y = [${ys[0]}, ${ys[1]}, ${ys[2]}, ___, ___].`,
      answerLines: 1,
      answer: `When x = 4, y = ${ys[3]}; when x = 5, y = ${ys[4]}`,
      workingSteps: [
        `Subtract x from ${start}: when x = 4, y = ${start} − 4 = ${ys[3]}.`,
        `When x = 5, y = ${start} − 5 = ${ys[4]}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportGeometricDotArray(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(['square', 'triangular'] as const);
  const startTerm = rng.pick([1, 2] as const);
  const terms = [startTerm, startTerm + 1, startTerm + 2, startTerm + 3];
  const totals = terms.map((n) =>
    shape === 'square' ? n * n : (n * (n + 1)) / 2,
  );
  const nextN = startTerm + 4;
  const nextTotal =
    shape === 'square' ? nextN * nextN : (nextN * (nextN + 1)) / 2;

  return {
    signature: `sup-dot:${shape}:${startTerm}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Analyse this geometric ${shape} pattern. Complete the table of values for Figure ${terms[3]} (marked ?) and Figure ${nextN}: Figure [${terms.join(', ')}, ${nextN}] → Dots [${totals.slice(0, 3).join(', ')}, ___, ___].`,
      visual: {
        type: 'dot-array',
        shape,
        terms,
        style: shape === 'square' ? 'grid' : 'dots',
        hideLastLabel: true,
        alt: `Geometric ${shape} pattern showing figures ${terms.join(', ')} with the last total hidden.`,
      },
      answerLines: 2,
      answer: `Figure ${terms[3]}: ${totals[3]}; Figure ${nextN}: ${nextTotal}`,
      workingSteps:
        shape === 'square'
          ? [
              `Each square figure n has n × n squares: Figure ${terms[3]} = ${terms[3]} × ${terms[3]} = ${totals[3]}.`,
              `Figure ${nextN} = ${nextN} × ${nextN} = ${nextTotal}.`,
            ]
          : [
              `Each triangular figure adds a new row of n dots: Figure ${terms[3]} = ${totals[2]} + ${terms[3]} = ${totals[3]}.`,
              `Figure ${nextN} = ${totals[3]} + ${nextN} = ${nextTotal}.`,
            ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCorePlotAndConnect4Q(qNum: number, rng: Rng): BuiltQuestion {
  const rules = [
    { label: 'y = x + 1', fn: (x: number) => x + 1, xs: [-3, -1, 1, 3] },
    { label: 'y = x − 1', fn: (x: number) => x - 1, xs: [-3, -1, 1, 3] },
    { label: 'y = x + 2', fn: (x: number) => x + 2, xs: [-4, -2, 0, 2] },
    { label: 'y = x − 2', fn: (x: number) => x - 2, xs: [-2, 0, 2, 4] },
    { label: 'y = −x', fn: (x: number) => -x, xs: [-3, -1, 1, 3] },
    { label: 'y = 2 − x', fn: (x: number) => 2 - x, xs: [-2, 0, 2, 4] },
  ] as const;
  const r = rng.pick(rules);
  const pts = r.xs.map((x, i) => ({
    x,
    y: r.fn(x),
    label: ['A', 'B', 'C', 'D'][i],
    plotInAnswerOnly: true,
  }));
  const pairsText = pts.map((p) => `${p.label}${fmtPt(p.x, p.y)}`).join(', ');

  return {
    signature: `core-plot-rule:${r.label}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Complete the ordered pairs for the rule ${r.label} using x = ${r.xs.join(', ')}, then plot and connect the points on the 4-quadrant grid.`,
      visual: {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        showQuadrantLabels: true,
        connectPoints: true,
        points: pts,
        alt: `Blank 4-quadrant grid from -5 to 5 for plotting the pattern ${r.label}.`,
      },
      workspace: 'none',
      answerLines: 1,
      answer: pairsText,
      workingSteps: pts.map(
        (p) => `When x = ${p.x}, ${r.label} gives y = ${p.y} → ${p.label}${fmtPt(p.x, p.y)}.`,
      ),
      marks: 3,
    },
  };
}

function buildCoreRead4QNavigation(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = rng.pick([5, 6] as const);
  const pts = pickFourQuadrantPoints(rng, maxC);
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const names = ['Reef', 'Jetty', 'Buoy', 'Beacon'];
  const labeled = pts.map((p, i) => ({ ...p, label: names[i] }));

  return {
    signature: `core-nav:${island.name}:${pts.map((p) => `${p.x},${p.y}`).join('|')}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `A lagoon navigation chart near ${island.display} uses a 4-quadrant Cartesian grid with the harbour at (0, 0). Write the coordinates (x, y) and quadrant of each landmark.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: true,
        points: labeled.map((p) => ({ x: p.x, y: p.y, label: p.label })),
        alt: `4-quadrant lagoon navigation chart with Reef, Jetty, Buoy, and Beacon plotted in Quadrants I–IV.`,
      },
      answerLines: 2,
      answer: labeled
        .map((p) => `${p.label} ${fmtPt(p.x, p.y)} (${p.quadrant})`)
        .join('; '),
      workingSteps: labeled.map(
        (p) => `${p.label}: x = ${p.x}, y = ${p.y} → ${fmtPt(p.x, p.y)} in ${p.quadrant}.`,
      ),
      marks: 2,
    },
  };
}

function buildCoreTableDecreasingNegative(qNum: number, rng: Rng): BuiltQuestion {
  const k = rng.int(4, 9);
  const xs = [1, 2, 3, 4, 5, 6];
  const ys = xs.map((x) => k - x); // decreases into negative or near 0
  const startVal = rng.int(3, 6);
  const shift = rng.int(4, 7);
  const useSubtractX = rng.bool();

  if (useSubtractX) {
    const xs2 = [1, 2, 3, 4, 5, 6];
    const ys2 = xs2.map((x) => startVal - x);
    return {
      signature: `core-tab-dec-neg:subx:${startVal}`,
      question: {
        id: `naa606-q${qNum}`,
        number: qNum,
        prompt: `Complete this decreasing table of values for the rule y = ${startVal} − x: x = [1, 2, 3, 4, 5, 6] → y = [${ys2[0]}, ${ys2[1]}, ${ys2[2]}, ___, ___, ___].`,
        answerLines: 2,
        answer: `y = ${ys2[3]}, ${ys2[4]}, ${ys2[5]}`,
        workingSteps: [
          `Substitute each x into y = ${startVal} − x: when x = 4, y = ${ys2[3]}.`,
          `When x = 5, y = ${ys2[4]}; when x = 6, y = ${ys2[5]}.`,
        ],
        marks: 2,
      },
    };
  }

  const ysShift = xs.map((x) => x - shift);
  return {
    signature: `core-tab-dec-neg:xsub:${shift}:${k}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Complete the table of values for the rule y = x − ${shift}: x = [1, 2, 3, 4, 5, 6] → y = [${ysShift[0]}, ${ysShift[1]}, ___, ___, ${ysShift[4]}, ___].`,
      answerLines: 2,
      answer: `When x = 3: ${ysShift[2]}; x = 4: ${ysShift[3]}; x = 6: ${ysShift[5]}`,
      workingSteps: [
        `Subtract ${shift} from each input x: 3 − ${shift} = ${ysShift[2]}, 4 − ${shift} = ${ysShift[3]}, 6 − ${shift} = ${ysShift[5]}.`,
        `Check: at x = 5, 5 − ${shift} = ${ysShift[4]} (matches table, and ${ys[0]} shows decreasing comparisons).`,
      ],
      marks: 2,
    },
  };
}

function buildCoreTableFindRule(qNum: number, rng: Rng): BuiltQuestion {
  const mode = rng.int(0, 2);
  const xs = [1, 2, 3, 4, 5];
  let ys: number[];
  let ruleText: string;
  let sig: string;

  if (mode === 0) {
    const k = rng.int(4, 11);
    ys = xs.map((x) => x + k);
    ruleText = `y = x + ${k}`;
    sig = `add:${k}`;
  } else if (mode === 1) {
    const k = rng.int(3, 8);
    ys = xs.map((x) => x * k);
    ruleText = `y = ${k}x`;
    sig = `mul:${k}`;
  } else {
    const k = rng.int(15, 30);
    ys = xs.map((x) => k - x);
    ruleText = `y = ${k} − x`;
    sig = `sub:${k}`;
  }

  return {
    signature: `core-find-rule:${sig}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Study this table of values: x = [1, 2, 3, 4, 5] → y = [${ys[0]}, ${ys[1]}, ${ys[2]}, ___, ${ys[4]}]. Find the missing value and write the 1-operation rule connecting x to y.`,
      answerLines: 2,
      answer: `Missing y = ${ys[3]}; Rule: ${ruleText}`,
      workingSteps: [
        `Compare x and y for the first three pairs: (${xs[0]}, ${ys[0]}), (${xs[1]}, ${ys[1]}), (${xs[2]}, ${ys[2]}).`,
        `The rule is ${ruleText}, so when x = 4, y = ${ys[3]}.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreGeometricPatternTable(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(['square', 'triangular'] as const);
  const terms = [2, 3, 4, 5];
  const totals = terms.map((n) =>
    shape === 'square' ? n * n : (n * (n + 1)) / 2,
  );
  const term6 = shape === 'square' ? 36 : 21;
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-geom:${shape}:${island.name}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `A school courtyard in ${island.display} uses this ${shape} tile pattern for Figures 2, 3, 4, and 5. Find the missing total for Figure 5 (?) and predict the number of tiles in Figure 6.`,
      visual: {
        type: 'dot-array',
        shape,
        terms,
        style: shape === 'square' ? 'grid' : 'dots',
        hideLastLabel: true,
        alt: `Geometric ${shape} pattern for Figures 2, 3, 4, and 5 with Figure 5 total hidden.`,
      },
      answerLines: 2,
      answer: `Figure 5: ${totals[3]} tiles; Figure 6: ${term6} tiles`,
      workingSteps:
        shape === 'square'
          ? [
              `Figure n contains n × n tiles: Figure 5 = 5 × 5 = 25 tiles.`,
              `Figure 6 = 6 × 6 = 36 tiles.`,
            ]
          : [
              `Figure 5 adds 5 tiles to Figure 4: 10 + 5 = 15 tiles.`,
              `Figure 6 adds 6 tiles to Figure 5: 15 + 6 = 21 tiles.`,
            ],
      marks: 2,
    },
  };
}

function buildCorePlot4QVertices(qNum: number, rng: Rng): BuiltQuestion {
  const a = rng.int(2, 4);
  const b = rng.int(1, 4);
  const isSquare = a === b;
  const pts = [
    { x: a, y: b, label: 'A', plotInAnswerOnly: true },
    { x: -a, y: b, label: 'B', plotInAnswerOnly: true },
    { x: -a, y: -b, label: 'C', plotInAnswerOnly: true },
    { x: a, y: -b, label: 'D', plotInAnswerOnly: true },
    { x: a, y: b, label: '', plotInAnswerOnly: true },
  ];
  const shapeName = isSquare ? 'square' : 'rectangle';
  const width = 2 * a;
  const height = 2 * b;

  return {
    signature: `core-rect:${a}:${b}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Plot the four vertices A${fmtPt(a, b)}, B${fmtPt(-a, b)}, C${fmtPt(-a, -b)}, and D${fmtPt(a, -b)} on the 4-quadrant grid, connect them in order A → B → C → D → A, and name the shape formed.`,
      visual: {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        showQuadrantLabels: true,
        connectPoints: true,
        points: pts,
        alt: `Blank 4-quadrant grid from -5 to 5 for plotting polygon ABCD across all four quadrants.`,
      },
      workspace: 'none',
      answerLines: 1,
      answer: `${shapeName.charAt(0).toUpperCase() + shapeName.slice(1)} (${width} units by ${height} units)`,
      workingSteps: [
        `The four points lie symmetrically in Quadrants I, II, III, and IV.`,
        `Horizontal side = ${a} − (−${a}) = ${width} units; vertical side = ${b} − (−${b}) = ${height} units → a ${shapeName}.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeMissingVertex4Q(qNum: number, rng: Rng): BuiltQuestion {
  const x1 = -rng.int(2, 4);
  const x2 = rng.int(1, 4);
  const y1 = -rng.int(1, 4);
  const y2 = rng.int(2, 4);

  // Vertices: A(x2, y2) in Q1, B(x1, y2) in Q2, C(x1, y1) in Q3, D(x2, y1) in Q4 (hidden)
  const pts = [
    { x: x2, y: y2, label: 'A' },
    { x: x1, y: y2, label: 'B' },
    { x: x1, y: y1, label: 'C' },
    { x: x2, y: y1, label: 'D', plotInAnswerOnly: true },
  ];

  return {
    signature: `chal-vertex:${x1}:${x2}:${y1}:${y2}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Points A, B, and C on the Cartesian grid are three vertices of rectangle ABCD. Find the coordinates of the missing fourth vertex D and state its quadrant.`,
      visual: {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        showQuadrantLabels: false,
        points: pts,
        alt: `4-quadrant Cartesian grid showing three vertices A, B, and C of rectangle ABCD.`,
      },
      answerLines: 2,
      answer: `D ${fmtPt(x2, y1)} (${quadrantName(x2, y1)})`,
      workingSteps: [
        `Vertex D must share the x-coordinate of A (${x2}) and the y-coordinate of C (${y1}).`,
        `So D = ${fmtPt(x2, y1)}, which is in ${quadrantName(x2, y1)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeTableAndPlot4Q(qNum: number, rng: Rng): BuiltQuestion {
  const rules = [
    { label: 'y = 2x', fn: (x: number) => 2 * x, xs: [-2, -1, 0, 1, 2] },
    { label: 'y = −2x', fn: (x: number) => -2 * x, xs: [-2, -1, 0, 1, 2] },
    { label: 'y = x − 1', fn: (x: number) => x - 1, xs: [-3, -1, 1, 3, 5] },
    { label: 'y = 1 − x', fn: (x: number) => 1 - x, xs: [-3, -1, 1, 3, 5] },
    { label: 'y = x + 1', fn: (x: number) => x + 1, xs: [-4, -2, 0, 2, 4] },
  ] as const;
  const r = rng.pick(rules);
  const pts = r.xs.map((x, idx) => ({
    x,
    y: r.fn(x),
    label: ['A', 'B', 'C', 'D', 'E'][idx],
    plotInAnswerOnly: true,
  }));
  const ansList = pts.map((p) => fmtPt(p.x, p.y)).join(', ');

  return {
    signature: `chal-tabplot:${r.label}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Construct a table of values for ${r.label} using x = ${r.xs.join(', ')}, then plot and connect the points on the 4-quadrant Cartesian plane.`,
      visual: {
        type: 'cartesian-4q',
        maxX: 5,
        maxY: 5,
        showQuadrantLabels: false,
        connectPoints: true,
        points: pts,
        alt: `Blank 4-quadrant Cartesian grid from -5 to 5 for plotting ${r.label}.`,
      },
      workspace: 'none',
      answerLines: 1,
      answer: ansList,
      workingSteps: [
        `Calculate y for each x using ${r.label}: ${ansList}.`,
        `Plot all 5 ordered pairs and join them to form a straight line.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeQuadrantAndReflection(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = 5;
  const x = rng.pick([-4, -3, -2, 2, 3, 4] as const);
  const y = rng.pick([-4, -3, -2, 2, 3, 4] as const);
  const acrossX = rng.bool();
  const rx = acrossX ? x : -x;
  const ry = acrossX ? -y : y;
  const axisName = acrossX ? 'x-axis' : 'y-axis';

  return {
    signature: `chal-refl:${x}:${y}:${axisName}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Point P${fmtPt(x, y)} is plotted on the grid. State its quadrant, then write the coordinates and quadrant of its reflection P' across the ${axisName}.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: false,
        points: [
          { x, y, label: 'P' },
          { x: rx, y: ry, label: "P'", plotInAnswerOnly: true },
        ],
        alt: `4-quadrant grid showing point P at ${fmtPt(x, y)}.`,
      },
      answerLines: 2,
      answer: `P is in ${quadrantName(x, y)}; P' = ${fmtPt(rx, ry)} (${quadrantName(rx, ry)})`,
      workingSteps: [
        `Point P${fmtPt(x, y)} lies in ${quadrantName(x, y)}.`,
        `Reflecting across the ${axisName} changes the sign of the ${acrossX ? 'y' : 'x'}-coordinate: P' = ${fmtPt(rx, ry)} in ${quadrantName(rx, ry)}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeDecreasingTableReverse(qNum: number, rng: Rng): BuiltQuestion {
  const c = rng.int(10, 20);
  const xs = [2, 4, 6, 8, 10];
  const ys = xs.map((x) => c - x);

  return {
    signature: `chal-rev-tab:${c}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `In this decreasing 1-operation table, find the rule and fill in BOTH missing values: x = [2, 4, ___, 8, 10] → y = [${ys[0]}, ${ys[1]}, ${ys[2]}, ___, ${ys[4]}].`,
      answerLines: 2,
      answer: `Missing x = 6, missing y = ${ys[3]} (Rule: y = ${c} − x)`,
      workingSteps: [
        `Notice x + y = ${c} for every given pair, so the rule is y = ${c} − x.`,
        `When y = ${ys[2]}, x = ${c} − ${ys[2]} = 6; when x = 8, y = ${c} − 8 = ${ys[3]}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeGeometricPredict10th(qNum: number, rng: Rng): BuiltQuestion {
  const shape = rng.pick(['square', 'triangular'] as const);
  const target = rng.pick([8, 9, 10] as const);
  const ans =
    shape === 'square' ? target * target : (target * (target + 1)) / 2;

  return {
    signature: `chal-geom10:${shape}:${target}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Look at the first four terms of the ${shape} number pattern shown below. Using the pattern rule, predict the total number of dots in Figure ${target}.`,
      visual: {
        type: 'dot-array',
        shape,
        terms: [1, 2, 3, 4],
        style: 'dots',
        hideLastLabel: false,
        alt: `Geometric ${shape} dot pattern showing Figures 1 to 4.`,
      },
      answerLines: 2,
      answer: `${ans} dots`,
      workingSteps:
        shape === 'square'
          ? [
              `The nth square number is n × n.`,
              `For Figure ${target}: ${target} × ${target} = ${ans} dots.`,
            ]
          : [
              `The nth triangular number is 1 + 2 + ... + n = n × (n + 1) ÷ 2.`,
              `For Figure ${target}: ${target} × ${target + 1} ÷ 2 = ${ans} dots.`,
            ],
      marks: 2,
    },
  };
}

function buildChallengeReadDistance4Q(qNum: number, rng: Rng): BuiltQuestion {
  const maxC = 6;
  const horizontal = rng.bool();
  const negCoord = -rng.int(2, 5);
  const posCoord = rng.int(2, 5);
  const fixedCoord = rng.pick([-4, -3, -2, 2, 3, 4] as const);
  const pA = horizontal
    ? { x: negCoord, y: fixedCoord, label: 'M' }
    : { x: fixedCoord, y: negCoord, label: 'M' };
  const pB = horizontal
    ? { x: posCoord, y: fixedCoord, label: 'N' }
    : { x: fixedCoord, y: posCoord, label: 'N' };
  const dist = posCoord - negCoord;

  return {
    signature: `chal-dist:${horizontal ? 'h' : 'v'}:${negCoord}:${posCoord}:${fixedCoord}`,
    question: {
      id: `naa606-q${qNum}`,
      number: qNum,
      prompt: `Read the coordinates of points M and N on the 4-quadrant grid, and find the exact distance (in grid units) between M and N.`,
      visual: {
        type: 'cartesian-4q',
        maxX: maxC,
        maxY: maxC,
        showQuadrantLabels: false,
        connectPoints: true,
        points: [pA, pB],
        alt: `4-quadrant Cartesian grid with points M and N connected by a ${horizontal ? 'horizontal' : 'vertical'} segment.`,
      },
      answerLines: 2,
      answer: `M${fmtPt(pA.x, pA.y)}, N${fmtPt(pB.x, pB.y)}; Distance = ${dist} units`,
      workingSteps: [
        `Read coordinates: M = ${fmtPt(pA.x, pA.y)} and N = ${fmtPt(pB.x, pB.y)}.`,
        `Since both share the same ${horizontal ? 'y' : 'x'}-coordinate (${fixedCoord}), distance = ${posCoord} − (${negCoord}) = ${dist} units.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportReadAll4Quadrants,
    buildSupportPlotPoints4Q,
    buildSupportIdentifyQuadrant,
    buildSupportTableIncreasing,
    buildSupportTableDecreasing,
    buildSupportGeometricDotArray,
  ],
  core: [
    buildCorePlotAndConnect4Q,
    buildCoreRead4QNavigation,
    buildCoreTableDecreasingNegative,
    buildCoreTableFindRule,
    buildCoreGeometricPatternTable,
    buildCorePlot4QVertices,
  ],
  challenge: [
    buildChallengeMissingVertex4Q,
    buildChallengeTableAndPlot4Q,
    buildChallengeQuadrantAndReflection,
    buildChallengeDecreasingTableReverse,
    buildChallengeGeometricPredict10th,
    buildChallengeReadDistance4Q,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Complete each table of values, read geometric patterns, and locate or plot points across all four quadrants.',
  core:
    'Plot positive and negative coordinates (x, y), complete increasing and decreasing tables of values, and analyse geometric tile patterns.',
  challenge:
    'Connect algebraic rules to 4-quadrant graphs, find missing vertices and distances, and predict higher terms of geometric patterns.',
};

export const naa606Generator: GeneratorModule = {
  outcomeCode: 'NAA606',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 35; attempt++) {
        const candidate = builder(i + 1, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallbackBuilder of builders) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallbackBuilder(i + 1, rng);
            if (
              !seenSignatures.has(candidate.signature) &&
              !seenPrompts.has(candidate.question.prompt)
            ) {
              chosen = candidate;
              break;
            }
          }
          if (chosen) break;
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng);
      }

      seenSignatures.add(chosen.signature);
      seenPrompts.add(chosen.question.prompt);
      questions.push(chosen.question);
    }

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: INSTRUCTIONS_BY_TIER[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How do the signs of x and y immediately tell you which quadrant a point belongs to?',
        'Why do we always read the horizontal x-coordinate before the vertical y-coordinate?',
        'How does a table of values help you check whether plotted points follow a straight-line pattern?',
      ],
    };
  },
};
