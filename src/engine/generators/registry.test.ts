import { describe, expect, it } from 'vitest';
import { SYLLABUS_OUTCOMES } from '../../data/syllabus';
import type { DifficultyTier, QuestionCount, WorksheetConfig } from '../types';
import {
  generateWorksheet,
  hasGenerator,
  listRegisteredCodes,
} from './registry';

describe('generator registry & 100% KS2 NIE curriculum coverage (100/100 outcomes ready)', () => {
  it('registers all 100 NIE outcomes (33 G4, 35 G5, 32 G6) with 0 coming_soon and generates deterministic worksheets', () => {
    const registered = listRegisteredCodes();
    const readyOutcomes = SYLLABUS_OUTCOMES.filter((o) => o.status === 'ready');
    const comingSoonOutcomes = SYLLABUS_OUTCOMES.filter(
      (o) => o.status === 'coming_soon',
    );

    expect(SYLLABUS_OUTCOMES).toHaveLength(100);
    expect(readyOutcomes).toHaveLength(100);
    expect(comingSoonOutcomes).toHaveLength(0);
    expect(registered).toHaveLength(100);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 4)).toHaveLength(33);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 5)).toHaveLength(35);
    expect(SYLLABUS_OUTCOMES.filter((o) => o.grade === 6)).toHaveLength(32);

    for (const outcome of SYLLABUS_OUTCOMES) {
      expect(outcome.status).toBe('ready');
      expect(hasGenerator(outcome.code)).toBe(true);
      expect(registered).toContain(outcome.code);

      const baseConfig: WorksheetConfig = {
        outcomeCode: outcome.code,
        tier: 'core',
        questionCount: 6,
        seed: 'MV-4K9P',
        includeAnswerKey: true,
        includeMpsReflection: false,
        schoolName: 'FAEC',
      };

      const ws1 = generateWorksheet(baseConfig, outcome);
      const ws2 = generateWorksheet(
        { ...baseConfig, seed: 'mv-4k9p' },
        outcome,
      );
      const ws3 = generateWorksheet(
        { ...baseConfig, seed: 'MV-9R2T' },
        outcome,
      );

      expect(ws1).not.toBeNull();
      expect(ws1).toEqual(ws2);
      expect(ws1?.questions).not.toEqual(ws3?.questions);
    }

    // Unregistered outcome code returns null cleanly
    expect(hasGenerator('UNKNOWN999')).toBe(false);
    expect(
      generateWorksheet(
        {
          outcomeCode: 'UNKNOWN999',
          tier: 'core',
          questionCount: 6,
          seed: 'MV-4K9P',
          includeAnswerKey: true,
          includeMpsReflection: false,
          schoolName: 'FAEC',
        },
        { ...SYLLABUS_OUTCOMES[0], code: 'UNKNOWN999' },
      ),
    ).toBeNull();
  });

  it('supports all difficulty tiers and question counts with non-empty unique prompts across all 100 outcomes', () => {
    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    const counts: QuestionCount[] = [4, 6, 8, 10];
    expect(SYLLABUS_OUTCOMES).toHaveLength(100);

    for (const outcome of SYLLABUS_OUTCOMES) {
      for (const tier of tiers) {
        for (const questionCount of counts) {
          const ws = generateWorksheet(
            {
              outcomeCode: outcome.code,
              tier,
              questionCount,
              seed: 'MV-6P3K',
              includeAnswerKey: true,
              includeMpsReflection: true,
              schoolName: 'Iskandhar School',
            },
            outcome,
          );

          expect(ws).not.toBeNull();
          expect(ws!.outcome.code).toBe(outcome.code);
          expect(ws!.questions).toHaveLength(questionCount);

          if (outcome.code === 'NAN404') {
            const firstVisual = ws!.questions[0].visual;
            expect(firstVisual?.type).toBe('place-value-chart');
            if (firstVisual?.type === 'place-value-chart') {
              expect(firstVisual.digits).toHaveLength(
                tier === 'support' ? 5 : 6,
              );
            }
          }

          const uniqueQuestions = new Set<string>();
          for (const q of ws!.questions) {
            expect(q.prompt.trim().length).toBeGreaterThan(10);
            expect(q.answer.trim().length).toBeGreaterThan(0);
            uniqueQuestions.add(
              JSON.stringify({
                prompt: q.prompt.trim(),
                dhivehiText: q.dhivehiText ?? null,
                visual: q.visual ?? null,
              }),
            );
          }
          expect(
            uniqueQuestions.size,
            `Duplicate question in ${outcome.code} (${tier}, count=${questionCount})`,
          ).toBe(questionCount);
        }
      }
    }
  });
});
