import { describe, expect, it } from 'vitest';
import { SYLLABUS_OUTCOMES } from '../../data/syllabus';
import type { DifficultyTier, QuestionCount, WorksheetConfig } from '../types';
import {
  generateWorksheet,
  hasGenerator,
  listRegisteredCodes,
} from './registry';

describe('generator registry & 100% NIE curriculum coverage (68/68 outcomes)', () => {
  it('registers all 68 NIE outcomes as ready and generates deterministic worksheets for identical seeds', () => {
    const registered = listRegisteredCodes();
    expect(SYLLABUS_OUTCOMES).toHaveLength(68);
    expect(registered).toHaveLength(68);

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
  });

  it('supports all difficulty tiers and question counts with non-empty unique prompts across all 68 outcomes', () => {
    const tiers: DifficultyTier[] = ['support', 'core', 'challenge'];
    const counts: QuestionCount[] = [4, 6, 8, 10];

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
