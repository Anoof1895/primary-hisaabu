import { describe, expect, it } from 'vitest';
import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../data/syllabus';
import {
  applyLessonDeckEdits,
  DEFAULT_SLIDE_THEME_ID,
  generateLessonDeck,
  loadSlideThemeId,
  migrateSlideThemeId,
  NIE_REFLECTION_STARTERS,
  normalizeQuestionKey,
  rerollGuidedPracticeQuestion,
  saveSlideThemeId,
  SLIDE_THEME_LIST,
  SLIDE_THEME_STORAGE_KEY,
  toStudentLearningIntention,
} from './lessonDeck';

describe('lessonDeck engine (100/100 KS2 NIE curriculum coverage)', () => {
  it('deterministically generates valid 6-slide lesson decks across ALL 100 KS2 outcomes (0 coming_soon)', () => {
    expect(SYLLABUS_OUTCOMES).toHaveLength(100);
    const readyOutcomes = SYLLABUS_OUTCOMES.filter((o) => o.status === 'ready');
    const comingSoonOutcomes = SYLLABUS_OUTCOMES.filter(
      (o) => o.status === 'coming_soon',
    );
    expect(readyOutcomes).toHaveLength(100);
    expect(comingSoonOutcomes).toHaveLength(0);

    for (const outcome of SYLLABUS_OUTCOMES) {
      const deck1 = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
      const deck2 = generateLessonDeck(outcome, 'mv-4k9p', 'FAEC');
      const deck3 = generateLessonDeck(outcome, 'MV-9R2T', 'FAEC');

      expect(deck1).toEqual(deck2);
      expect(deck1.slides).toHaveLength(6);
      expect(deck1.seed).toBe('MV-4K9P');
      expect(deck1.schoolName).toBe('FAEC');

      // Different seed should produce a different deck
      expect(deck1.slides).not.toEqual(deck3.slides);

      const [s1, s2, s3, s4, s5, s6] = deck1.slides;

      // Slide 1: Title & Learning Intention
      expect(s1.kind).toBe('title');
      expect(s1.title.trim().length).toBeGreaterThan(2);
      expect(s1.learningIntention.startsWith('We are learning to ')).toBe(true);
      expect(s1.successCriteria.length).toBeGreaterThanOrEqual(1);
      expect(s1.successCriteria.length).toBeLessThanOrEqual(4);
      for (const criterion of s1.successCriteria) {
        expect(criterion.startsWith('I can ')).toBe(true);
      }

      // Slide 2: Warm-Up Starter (2 Support questions)
      expect(s2.kind).toBe('warmup');
      expect(s2.questions).toHaveLength(2);
      expect(s2.questions[0].prompt.trim().length).toBeGreaterThan(5);
      expect(s2.questions[0].answer.trim().length).toBeGreaterThan(0);
      expect(s2.questions[1].prompt.trim().length).toBeGreaterThan(5);
      expect(s2.questions[1].answer.trim().length).toBeGreaterThan(0);

      // Slide 3: Concept & Worked Example ("I Do")
      expect(s3.kind).toBe('worked-example');
      expect(s3.question.prompt.trim().length).toBeGreaterThan(5);
      expect(s3.question.answer.trim().length).toBeGreaterThan(0);
      expect(s3.steps.length).toBeGreaterThanOrEqual(1);

      // Slide 4: Guided Practice ("We Do")
      expect(s4.kind).toBe('guided-practice');
      expect(s4.question.prompt.trim().length).toBeGreaterThan(5);
      expect(s4.question.answer.trim().length).toBeGreaterThan(0);
      expect(s4.steps.length).toBeGreaterThanOrEqual(1);
      expect(s4.manipulativeLabel.trim().length).toBeGreaterThan(4);

      // Slide 5: Mini-Whiteboard Challenge ("You Do" — 3 tiers)
      expect(s5.kind).toBe('whiteboard-challenge');
      expect(s5.tiers.support.answer.trim().length).toBeGreaterThan(0);
      expect(s5.tiers.core.answer.trim().length).toBeGreaterThan(0);
      expect(s5.tiers.challenge.answer.trim().length).toBeGreaterThan(0);

      // Slide 6: Exit Ticket & NIE Reflection
      expect(s6.kind).toBe('exit-ticket');
      expect(s6.exitQuestion.prompt.trim().length).toBeGreaterThan(5);
      expect(s6.exitQuestion.answer.trim().length).toBeGreaterThan(0);
      expect(s6.reflectionStarters).toEqual(NIE_REFLECTION_STARTERS);

      // Speaker notes attached to every slide
      for (const slide of deck1.slides) {
        expect(slide.speakerNotes.trim().length).toBeGreaterThan(20);
      }
    }
  });

  it('prefers visual SVG questions on visual-rich outcomes and surfaces Faruma Dhivehi on NAN404/NAN504', () => {
    const visualCodes = ['NAN404', 'NAO410', 'MGP531', 'CDH534'] as const;
    for (const code of visualCodes) {
      const outcome = getOutcomeByCode(code)!;
      const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
      expect(deck.slides[2].question.visual).toBeDefined();
      expect(deck.slides[3].question.visual).toBeDefined();
    }

    for (const code of ['NAN404', 'NAN504'] as const) {
      const outcome = getOutcomeByCode(code)!;
      const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
      const allQuestions = [
        ...deck.slides[1].questions,
        deck.slides[2].question,
        deck.slides[3].question,
        deck.slides[4].tiers.support,
        deck.slides[4].tiers.core,
        deck.slides[4].tiers.challenge,
        deck.slides[5].exitQuestion,
      ];
      expect(allQuestions.some((q) => Boolean(q.dhivehiText))).toBe(true);
    }
  });

  it('rerolls Guided Practice (Slide 4) deterministically with fresh examples', () => {
    const outcome = getOutcomeByCode('NAO410')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const exclude = new Set([
      normalizeQuestionKey(deck.slides[2].question),
      normalizeQuestionKey(deck.slides[3].question),
    ]);

    const reroll1 = rerollGuidedPracticeQuestion(outcome, 'MV-4K9P', 1, exclude, 'FAEC');
    const reroll1Again = rerollGuidedPracticeQuestion(outcome, 'MV-4K9P', 1, exclude, 'FAEC');
    const reroll2 = rerollGuidedPracticeQuestion(outcome, 'MV-4K9P', 2, exclude, 'FAEC');

    expect(reroll1).toEqual(reroll1Again);
    expect(reroll1.question.prompt).not.toBe(deck.slides[3].question.prompt);
    expect(reroll1.question.visual).toBeDefined();
    expect(reroll2.question.prompt).not.toBe(reroll1.question.prompt);
  });

  it('applies inline title/prompt edits cleanly without mutating the source deck', () => {
    const outcome = getOutcomeByCode('MGP531')!;
    const base = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const edited = applyLessonDeckEdits(base, {
      titles: { 'slide-1': 'Measuring Reflex Angles with a 360° Protractor' },
      prompts: { 'slide-3': 'Custom classroom angle prompt for today.' },
    });

    expect(edited.slides[0].title).toBe('Measuring Reflex Angles with a 360° Protractor');
    expect(edited.slides[2].prompt).toBe('Custom classroom angle prompt for today.');
    expect(edited.slides[2].question.prompt).toBe('Custom classroom angle prompt for today.');
    // Original deck untouched
    expect(base.slides[0].title).toBe(outcome.shortTitle);
  });

  it('normalizes 3rd-person syllabus verbs cleanly into student learning intentions and success criteria', () => {
    expect(
      toStudentLearningIntention('Gathers and organizes data in appropriate graphs.'),
    ).toBe('We are learning to gather and organize data in appropriate graphs.');
    expect(
      toStudentLearningIntention('Measures, estimates and compares lengths in cm and m.'),
    ).toBe('We are learning to measure, estimate and compare lengths in cm and m.');

    // NAN404.a regression check: coordinated "and writes" -> "and write"
    const nan404 = getOutcomeByCode('NAN404')!;
    const deck = generateLessonDeck(nan404, 'MV-4K9P', 'FAEC');
    expect(deck.slides[0].successCriteria[0]).toBe(
      'I can identify the patterns of number names and write numbers in figures and words in English and Dhivehi.',
    );

    // MPS401.b regression check: plural noun "procedures" stays intact while "explains" -> "explain"
    expect(
      toStudentLearningIntention(
        'Uses appropriate procedures and explains reasoning clearly.',
      ),
    ).toBe('We are learning to use appropriate procedures and explain reasoning clearly.');

    // Audit ALL 100 outcomes for zero leftover coordinated 3rd-person verbs after "and"
    const forbiddenThirdPerson =
      /\band (writes|reads|explains|demonstrates|uses|discusses|draws|solves|orders|identifies|compares|estimates|records|measures|constructs|calculates|represents|finds|describes)\b/i;
    for (const outcome of SYLLABUS_OUTCOMES) {
      const d = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
      expect(
        d.slides[0].learningIntention,
        `${outcome.code} learning intention`,
      ).not.toMatch(forbiddenThirdPerson);
      for (const sc of d.slides[0].successCriteria) {
        expect(sc, `${outcome.code} success criterion`).not.toMatch(
          forbiddenThirdPerson,
        );
      }
    }
  });

  it('migrates legacy slide theme IDs cleanly and persists all 4 Studio Themes', () => {
    expect(SLIDE_THEME_LIST).toHaveLength(4);
    expect(DEFAULT_SLIDE_THEME_ID).toBe('maldives-editorial');

    expect(migrateSlideThemeId('light')).toBe('maldives-editorial');
    expect(migrateSlideThemeId('warm')).toBe('warm-studio');
    expect(migrateSlideThemeId('dark')).toBe('midnight-keynote');
    expect(migrateSlideThemeId('dark-board')).toBe('midnight-keynote');
    expect(migrateSlideThemeId('unknown-theme')).toBe('maldives-editorial');
    expect(migrateSlideThemeId(null)).toBe('maldives-editorial');

    // Persists & reloads cleanly via localStorage
    localStorage.setItem(SLIDE_THEME_STORAGE_KEY, 'dark-board');
    expect(loadSlideThemeId()).toBe('midnight-keynote');

    saveSlideThemeId('chalkboard-botanical');
    expect(loadSlideThemeId()).toBe('chalkboard-botanical');
    localStorage.removeItem(SLIDE_THEME_STORAGE_KEY);
  });
});
