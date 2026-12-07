import { describe, expect, it, vi } from 'vitest';
import {
  applyAiPlanEnhancement,
  buildLessonPlanAiPayload,
  requestLessonPlanEnhancement,
  resetPlanAiByokRotationIndex,
  sanitizeAiPlanProposal,
} from './lessonPlanAi';
import { generateWeeklyLessonPlan } from './lessonPlanGenerator';
import { createDefaultTeacherProfile } from './lessonPlanTypes';

describe('lessonPlanAi (AI plan enhancement via text proxy + BYOK fallback)', () => {
  const samplePlan = generateWeeklyLessonPlan({
    grade: 5,
    primaryOutcomeCode: 'MGP531',
    weekNumber: 15,
    dateRange: '15th – 19th November',
    profile: {
      ...createDefaultTeacherProfile(),
      teacherName: 'Rugiyya Ahmed',
      supervisorName: 'Ismail Naseer',
    },
  });

  it('builds a syllabus-grounded prompt payload with FAEC timings and teacher note', () => {
    const payload = buildLessonPlanAiPayload({
      plan: samplePlan,
      teacherNote: 'Include hands-on pair protractor stations',
    });

    expect(payload.systemInstruction).toContain('Grade 5');
    expect(payload.prompt).toContain('MGP531');
    expect(payload.prompt).toContain('Measurement and Geometry (MG)');
    expect(payload.prompt).toContain('Main body 65 min');
    expect(payload.prompt).toContain('Main body 30 min');
    expect(payload.prompt).toContain('Include hands-on pair protractor stations');
  });

  it('sanitizes AI JSON by stripping Markdown/LaTeX, fixing protector typos, and preserving prefixes', () => {
    const proposal = sanitizeAiPlanProposal(
      {
        priorKnowledge: '**Recognise** right angles and triangles.',
        targetedVocabulary: '`Angle`, Protractor, Acute angle, Reflex angle',
        days: [
          {
            dayNumber: 1,
            learningIntention:
              'We are learning: **To measure angles using a protector.**',
            successCriteria: [
              'I will be successful if I can: Measure angles accurately with a protector.',
              '- Name angles using $\\angle$ ABC notation.',
            ],
            resources: 'PPT, protector, worksheet',
            mainBodyActivities: [
              '**Step 1:** Model measuring 60° and 120° on the board.',
              '- Pair students to measure 6 angles.',
            ],
            closureActivities: 'Check answers together.',
            assessment: 'Pair work and worksheet check.',
          },
        ],
      },
      samplePlan,
    );

    expect(proposal.priorKnowledge).toBe('Recognise right angles and triangles.');
    expect(proposal.targetedVocabulary).toContain('Protractor');
    expect(proposal.days[0].learningIntention).toBe(
      'To measure angles using a protractor.',
    );
    expect(proposal.days[0].successCriteria[0]).toBe(
      'Measure angles accurately with a protractor.',
    );
    expect(proposal.days[0].successCriteria[1]).toContain('∠');
    expect(proposal.days[0].resources).toBe('PPT, protractor, worksheet');
    expect(proposal.days[0].mainBodyActivities).not.toContain('**');
    // Days 2 and 3 gracefully fall back to original values when omitted
    expect(proposal.days[1].learningIntention).toBe(
      samplePlan.days[1].learningIntention,
    );
    expect(proposal.days[2].learningIntention).toBe(
      samplePlan.days[2].learningIntention,
    );
  });

  it('calls POST /api/scan-marksheet with mode:"text" when server proxy is configured', async () => {
    const mockFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        text: JSON.stringify({
          priorKnowledge: 'Identify acute, right, and obtuse angles.',
          targetedVocabulary: 'Angle, Vertex, Protractor, Reflex angle',
          days: [
            {
              dayNumber: 1,
              learningIntention: 'To measure angles with a protractor.',
              successCriteria: ['Align baseline on 0°.', 'Read inner/outer scale.'],
              resources: 'PPT, protractor, worksheet',
              mainBodyActivities: 'Model 45° and 135° on board.',
              closureActivities: 'Exit check on 1 angle.',
              assessment: 'Worksheet check.',
            },
            {
              dayNumber: 2,
              learningIntention: 'To draw angles accurately.',
              successCriteria: ['Draw straight baseline.', 'Mark degree tick.'],
              resources: 'Protractor, ruler, worksheet',
              mainBodyActivities: 'Guided drawing of 60° and 120°.',
              closureActivities: 'Partner check.',
              assessment: 'Peer check.',
            },
            {
              dayNumber: 3,
              learningIntention: 'To classify and draw reflex angles.',
              successCriteria: ['Identify reflex angles > 180°.'],
              resources: 'Angle cards, protractor',
              mainBodyActivities: 'Pair card challenge.',
              closureActivities: 'Review 2 examples.',
              assessment: 'Card check.',
            },
          ],
        }),
        usedModel: 'gemini-3.8-flash',
        fallbackFrom: 'gemini-4-hydrogen',
        keyIndexUsed: 2,
      }),
    })) as unknown as typeof fetch;

    const result = await requestLessonPlanEnhancement(
      { plan: samplePlan, teacherNote: 'Hands-on' },
      {
        proxyStatus: {
          configured: true,
          keyCount: 5,
          defaultModel: 'gemini-4-hydrogen',
        },
        fetchFn: mockFetch,
      },
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = (mockFetch as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('/api/scan-marksheet');
    const parsedBody = JSON.parse(init.body as string);
    expect(parsedBody.mode).toBe('text');
    expect(result.transport).toBe('proxy');
    expect(result.usedModel).toBe('gemini-3.8-flash');
    expect(result.fallbackFrom).toBe('gemini-4-hydrogen');

    // Selective application preserves untouched days and reflection rows
    const applied = applyAiPlanEnhancement(samplePlan, result.proposal, {
      priorKnowledge: true,
      targetedVocabulary: false,
      days: [true, false, true],
    });
    expect(applied.priorKnowledge).toBe(
      'Identify acute, right, and obtuse angles.',
    );
    expect(applied.targetedVocabulary).toBe(samplePlan.targetedVocabulary);
    expect(applied.days[0].mainBodyActivities).toBe(
      'Model 45° and 135° on board.',
    );
    expect(applied.days[1].mainBodyActivities).toBe(
      samplePlan.days[1].mainBodyActivities,
    );
    expect(applied.days[2].assessment).toBe('Card check.');
    expect(applied.reflection.objectivesAchieved).toEqual(['', '', '']);
  });

  it('falls back across BYOK models when proxy is unconfigured and first model returns 503', async () => {
    resetPlanAiByokRotationIndex();
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      priorKnowledge: 'Prior G4 angles.',
                      targetedVocabulary: 'Angle, Protractor',
                      days: [
                        {
                          dayNumber: 1,
                          learningIntention: 'To measure angles.',
                          successCriteria: ['Use protractor accurately.'],
                          resources: 'PPT, protractor',
                          mainBodyActivities: 'Guided measurement.',
                          closureActivities: 'Exit ticket.',
                          assessment: 'Worksheet.',
                        },
                      ],
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }) as unknown as typeof fetch;

    const result = await requestLessonPlanEnhancement(
      { plan: samplePlan },
      {
        proxyStatus: { configured: false, keyCount: 0, defaultModel: 'gemini-4-hydrogen' },
        scannerSettings: { apiKeys: ['AIzaTestKey1234567890'], model: 'gemini-4-hydrogen' },
        fetchFn: mockFetch,
      },
    );

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.transport).toBe('byok');
    expect(result.usedModel).toBe('gemini-3.8-flash');
    expect(result.fallbackFrom).toBe('gemini-4-hydrogen');
  });
});
