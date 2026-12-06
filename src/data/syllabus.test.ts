import { describe, expect, it } from 'vitest';
import type { StrandId } from '../engine/types';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from './syllabus';

const EXPECTED_GRADE_4_CODES = [
  // MPS (3)
  'MPS401',
  'MPS402',
  'MPS403',
  // NA (18)
  'NAN404',
  'NAN405',
  'NAN406',
  'NAN407',
  'NAN408',
  'NAO409',
  'NAO410',
  'NAO411',
  'NAO412',
  'NAF413',
  'NAF414',
  'NAF415',
  'NAF416',
  'NAF417',
  'NAF418',
  'NAF419',
  'NAF420',
  'NAF421',
  // MG (10)
  'MGM422',
  'MGM423',
  'MGM424',
  'MGT425',
  'MGT426',
  'MGM427',
  'MGS428',
  'MGS429',
  'MGP430',
  'MGP431',
  // CD (2)
  'CDH432',
  'CDH433',
] as const;

const EXPECTED_GRADE_5_CODES = [
  // MPS (3)
  'MPS501',
  'MPS502',
  'MPS503',
  // NA (21)
  'NAN504',
  'NAN505',
  'NAN506',
  'NAN507',
  'NAN508',
  'NAN509',
  'NAN510',
  'NAN511',
  'NAO512',
  'NAO513',
  'NAO514',
  'NAO515',
  'NAO516',
  'NAF517',
  'NAF518',
  'NAF519',
  'NAF520',
  'NAF521',
  'NAF522',
  'NAF523',
  'NAF524',
  // MG (8)
  'MGM525',
  'MGM526',
  'MGM527',
  'MGM528',
  'MGS529',
  'MGS530',
  'MGP531',
  'MGP532',
  // CD (3)
  'CDH533',
  'CDH534',
  'CDH535',
] as const;

const EXPECTED_GRADE_6_CODES = [
  // MPS (3)
  'MPS601',
  'MPS602',
  'MPS603',
  // NA (17)
  'NAN604',
  'NAA605',
  'NAA606',
  'NAA607',
  'NAA608',
  'NAO609',
  'NAO610',
  'NAO611',
  'NAF612',
  'NAF613',
  'NAF614',
  'NAF615',
  'NAF616',
  'NAF617',
  'NAF618',
  'NAR619',
  'NAR620',
  // MG (9)
  'MGS621',
  'MGS622',
  'MGP623',
  'MGP624',
  'MGP625',
  'MGM626',
  'MGM627',
  'MGM628',
  'MGM629',
  // CD (3)
  'CDC630',
  'CDH631',
  'CDH632',
] as const;

const VALID_STRANDS: readonly StrandId[] = ['MPS', 'NA', 'MG', 'CD'];

describe('NIE Revised National Curriculum Syllabus (100 outcomes: Grades 4–6)', () => {
  it('contains exactly 100 outcomes (33 Grade 4, 35 Grade 5, and 32 Grade 6)', () => {
    expect(SYLLABUS_OUTCOMES).toHaveLength(100);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 4)).toHaveLength(33);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 5)).toHaveLength(35);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 6)).toHaveLength(32);
  });

  it('matches the exact 100-outcome NIE code checksum with zero missing or extra codes', () => {
    const expectedAll = [
      ...EXPECTED_GRADE_4_CODES,
      ...EXPECTED_GRADE_5_CODES,
      ...EXPECTED_GRADE_6_CODES,
    ];
    const actualCodes = SYLLABUS_OUTCOMES.map((o) => o.code);

    expect(new Set(actualCodes).size).toBe(100);
    expect(actualCodes).toEqual(expectedAll);

    const g4Codes = SYLLABUS_OUTCOMES.filter((o) => o.grade === 4).map(
      (o) => o.code,
    );
    const g5Codes = SYLLABUS_OUTCOMES.filter((o) => o.grade === 5).map(
      (o) => o.code,
    );
    const g6Codes = SYLLABUS_OUTCOMES.filter((o) => o.grade === 6).map(
      (o) => o.code,
    );
    expect(g4Codes).toEqual([...EXPECTED_GRADE_4_CODES]);
    expect(g5Codes).toEqual([...EXPECTED_GRADE_5_CODES]);
    expect(g6Codes).toEqual([...EXPECTED_GRADE_6_CODES]);
  });

  it('validates strand IDs, non-empty outcome text, indicators, and status flags', () => {
    for (const outcome of SYLLABUS_OUTCOMES) {
      expect(VALID_STRANDS).toContain(outcome.strandId);
      expect(outcome.outcomeText.trim().length).toBeGreaterThan(10);
      expect(outcome.shortTitle.trim().length).toBeGreaterThan(3);
      expect(outcome.indicators.length).toBeGreaterThanOrEqual(1);
      const indCodes = outcome.indicators.map((i) => i.code);
      expect(new Set(indCodes).size).toBe(indCodes.length);
      for (const ind of outcome.indicators) {
        expect(ind.code.startsWith(`${outcome.code}.`)).toBe(true);
        expect(ind.text.trim().length).toBeGreaterThan(5);
      }
      expect(outcome.isProcessSkill).toBe(outcome.strandId === 'MPS');
      expect(outcome.status).toBe('ready');
    }

    const readyOutcomes = SYLLABUS_OUTCOMES.filter((o) => o.status === 'ready');
    const comingSoonOutcomes = SYLLABUS_OUTCOMES.filter(
      (o) => o.status === 'coming_soon',
    );
    expect(readyOutcomes).toHaveLength(100);
    expect(comingSoonOutcomes).toHaveLength(0);
  });

  it('includes all mandatory NIE PDF typo fixes', () => {
    const nan407 = getOutcomeByCode('NAN407')!;
    expect(nan407.indicators[0].text.toLowerCase()).toContain('one to twelve');
    expect(nan407.indicators[0].text.toLowerCase()).not.toContain(
      'zero to twelve',
    );

    const mgp430 = getOutcomeByCode('MGP430')!;
    expect(mgp430.indicators[3].text).toContain(
      '1/4 turn is 90°, 1/2 turn is 180°, 3/4 turn is 270° and a complete turn is 360°',
    );

    const nan504 = getOutcomeByCode('NAN504')!;
    expect(nan504.indicators[4].text).toContain('+ 200 +');

    const mgm528 = getOutcomeByCode('MGM528')!;
    expect(mgm528.indicators[1].text).toContain('2 minutes = 120 seconds');
    expect(mgm528.indicators[1].text).toContain('134 seconds');

    const mgp531 = getOutcomeByCode('MGP531')!;
    const mgp531Combined = mgp531.indicators.map((i) => i.text).join(' ');
    expect(mgp531Combined.toLowerCase()).not.toContain('protector');
    expect(mgp531Combined.toLowerCase()).toContain('protractor');

    const allJson = JSON.stringify(SYLLABUS_OUTCOMES).toLowerCase();
    expect(allJson).not.toContain('reminders');
    expect(allJson).not.toContain('compliments');

    // Mandatory Grade 6 PDF typo fixes
    const mps603 = getOutcomeByCode('MPS603')!;
    expect(mps603.indicators.map((i) => i.code)).toEqual([
      'MPS603.a',
      'MPS603.b',
    ]);

    const naa607 = getOutcomeByCode('NAA607')!;
    expect(naa607.indicators.map((i) => i.code)).toEqual([
      'NAA607.a',
      'NAA607.b',
      'NAA607.c',
      'NAA607.d',
    ]);

    const naf614 = getOutcomeByCode('NAF614')!;
    expect(naf614.indicators.map((i) => i.code)).toEqual([
      'NAF614.a',
      'NAF614.b',
      'NAF614.c',
      'NAF614.d',
    ]);

    const naf615 = getOutcomeByCode('NAF615')!;
    const naf615Combined = naf615.indicators.map((i) => i.text).join(' ');
    expect(naf615Combined.toLowerCase()).not.toContain('sgames');
    expect(naf615Combined.toLowerCase()).toContain('games');

    const mgp623 = getOutcomeByCode('MGP623')!;
    const mgp623Combined = mgp623.indicators.map((i) => i.text).join(' ');
    expect(mgp623Combined.toLowerCase()).not.toContain('protectors');
    expect(mgp623Combined.toLowerCase()).toContain('protractors');

    const mgp625 = getOutcomeByCode('MGP625')!;
    expect(mgp625.indicators[0].text.toLowerCase()).toContain(
      'angle sum of any quadrilateral is 360°',
    );
    expect(mgp625.indicators[0].text.toLowerCase()).not.toContain(
      'angle sum of any triangle is 360°',
    );

    // Exact NIE code CDC630 for Grade 6 Chance
    const cdc630 = getOutcomeByCode('CDC630');
    expect(cdc630).toBeDefined();
    expect(cdc630?.strandId).toBe('CD');
    expect(cdc630?.grade).toBe(6);
  });
});
