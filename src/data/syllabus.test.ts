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

const VALID_STRANDS: readonly StrandId[] = ['MPS', 'NA', 'MG', 'CD'];

describe('NIE Revised National Curriculum Syllabus (68 outcomes)', () => {
  it('contains exactly 68 outcomes (33 Grade 4 and 35 Grade 5)', () => {
    expect(SYLLABUS_OUTCOMES).toHaveLength(68);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 4)).toHaveLength(33);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 5)).toHaveLength(35);
  });

  it('matches the exact 68-outcome NIE code checksum with zero missing or extra codes', () => {
    const expectedAll = [...EXPECTED_GRADE_4_CODES, ...EXPECTED_GRADE_5_CODES];
    const actualCodes = SYLLABUS_OUTCOMES.map((o) => o.code);

    expect(new Set(actualCodes).size).toBe(68);
    expect(actualCodes).toEqual(expectedAll);

    const g4Codes = SYLLABUS_OUTCOMES.filter((o) => o.grade === 4).map(
      (o) => o.code,
    );
    const g5Codes = SYLLABUS_OUTCOMES.filter((o) => o.grade === 5).map(
      (o) => o.code,
    );
    expect(g4Codes).toEqual([...EXPECTED_GRADE_4_CODES]);
    expect(g5Codes).toEqual([...EXPECTED_GRADE_5_CODES]);
  });

  it('validates strand IDs, non-empty outcome text, indicators, and status flags', () => {
    for (const outcome of SYLLABUS_OUTCOMES) {
      expect(VALID_STRANDS).toContain(outcome.strandId);
      expect(outcome.outcomeText.trim().length).toBeGreaterThan(10);
      expect(outcome.shortTitle.trim().length).toBeGreaterThan(3);
      expect(outcome.indicators.length).toBeGreaterThanOrEqual(1);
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
    expect(readyOutcomes).toHaveLength(68);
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
  });
});
