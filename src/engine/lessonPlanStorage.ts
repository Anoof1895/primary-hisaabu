import {
  buildHeaderSemesterLine,
  buildHeaderTitleLine,
  buildHeaderWeekLine,
  cloneWeeklyLessonPlan,
  createBlankReflectionRows,
  createDefaultFaecSchedule,
  createDefaultTeacherProfile,
  DEFAULT_STARTER_TEXT,
  type DayLessonContent,
  type DayScheduleSlot,
  type DayScheduleTuple,
  type ReflectionRows,
  type SemesterNumber,
  type TeacherPlanProfile,
  type WeeklyLessonPlan,
} from './lessonPlanTypes';
import type { Grade, StrandId } from './types';

export const LESSON_PLAN_PROFILE_STORAGE_KEY =
  'primary-hisaabu:lesson-plan-profile:v1';
export const LESSON_PLAN_ARCHIVE_STORAGE_KEY =
  'primary-hisaabu:lesson-plan-archive:v1';

const VALID_GRADES = new Set<Grade>([4, 5, 6]);
const VALID_STRANDS = new Set<StrandId>(['MPS', 'NA', 'MG', 'CD']);

function clampInt(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const num =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function sanitizeDayScheduleSlot(
  raw: unknown,
  fallback: DayScheduleSlot,
): DayScheduleSlot {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  const starterMin = clampInt(obj.starterMin, fallback.starterMin, 0, 60);
  const mainMin = clampInt(obj.mainMin, fallback.mainMin, 5, 180);
  const closureMin = clampInt(obj.closureMin, fallback.closureMin, 0, 60);
  const computedTotal = starterMin + mainMin + closureMin;
  const totalMinutes = clampInt(
    obj.totalMinutes ?? computedTotal,
    computedTotal,
    5,
    240,
  );
  const label = asString(obj.label, fallback.label).trim() || fallback.label;
  return {
    dayNumber: fallback.dayNumber,
    label,
    totalMinutes,
    starterMin,
    mainMin,
    closureMin,
  };
}

export function sanitizeTeacherProfile(raw: unknown): TeacherPlanProfile {
  const defaults = createDefaultTeacherProfile();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const obj = raw as Record<string, unknown>;
  const rawSchedule = Array.isArray(obj.daySchedule) ? obj.daySchedule : [];
  const defaultSchedule = createDefaultFaecSchedule();
  const daySchedule: DayScheduleTuple = [
    sanitizeDayScheduleSlot(rawSchedule[0], defaultSchedule[0]),
    sanitizeDayScheduleSlot(rawSchedule[1], defaultSchedule[1]),
    sanitizeDayScheduleSlot(rawSchedule[2], defaultSchedule[2]),
  ];

  const semester: SemesterNumber =
    obj.semester === 2 || obj.semester === '2' ? 2 : 1;

  const starterRaw = asString(obj.defaultStarterText, DEFAULT_STARTER_TEXT);

  return {
    teacherName: asString(obj.teacherName, ''),
    supervisorName: asString(obj.supervisorName, ''),
    supervisorDesignation:
      asString(obj.supervisorDesignation, 'Leading Teacher').trim() ||
      'Leading Teacher',
    year: clampInt(obj.year, defaults.year, 2020, 2050),
    semester,
    defaultStarterText:
      starterRaw.trim().length > 0 ? starterRaw : DEFAULT_STARTER_TEXT,
    daySchedule,
  };
}

export function loadTeacherProfile(): TeacherPlanProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultTeacherProfile();
  }
  try {
    const raw = window.localStorage.getItem(LESSON_PLAN_PROFILE_STORAGE_KEY);
    if (!raw) return createDefaultTeacherProfile();
    return sanitizeTeacherProfile(JSON.parse(raw));
  } catch {
    return createDefaultTeacherProfile();
  }
}

export function saveTeacherProfile(
  profile: TeacherPlanProfile,
): TeacherPlanProfile {
  const sanitized = sanitizeTeacherProfile(profile);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        LESSON_PLAN_PROFILE_STORAGE_KEY,
        JSON.stringify(sanitized),
      );
    } catch {
      // Ignore private-mode / quota storage failures gracefully
    }
  }
  return sanitized;
}

export function resetProfileToFaecSchedule(
  profile: TeacherPlanProfile,
): TeacherPlanProfile {
  return {
    ...profile,
    daySchedule: createDefaultFaecSchedule(),
  };
}

function sanitizeTripleStrings(raw: unknown): [string, string, string] {
  if (!Array.isArray(raw)) return ['', '', ''];
  return [asString(raw[0]), asString(raw[1]), asString(raw[2])];
}

function sanitizeDayContent(
  raw: unknown,
  fallbackSlot: DayScheduleSlot,
): DayLessonContent {
  const obj =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const schedule = sanitizeDayScheduleSlot(obj.schedule, fallbackSlot);
  const indicatorCodes = Array.isArray(obj.indicatorCodes)
    ? obj.indicatorCodes.filter((c): c is string => typeof c === 'string')
    : [];
  const successCriteria = Array.isArray(obj.successCriteria)
    ? obj.successCriteria
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter((s) => s.length > 0)
    : [];

  return {
    dayNumber: fallbackSlot.dayNumber,
    schedule,
    outcomeCode: asString(obj.outcomeCode),
    outcomeText: asString(obj.outcomeText),
    indicatorCodes,
    indicatorsText: asString(obj.indicatorsText),
    learningIntention: asString(obj.learningIntention),
    successCriteria: successCriteria.length > 0 ? successCriteria : [''],
    resources: asString(obj.resources),
    starterActivities: asString(obj.starterActivities, DEFAULT_STARTER_TEXT),
    mainBodyActivities: asString(obj.mainBodyActivities),
    closureActivities: asString(obj.closureActivities),
    assessment: asString(obj.assessment),
  };
}

export function sanitizeWeeklyLessonPlan(
  raw: unknown,
): WeeklyLessonPlan | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = asString(obj.id).trim();
  const primaryOutcomeCode = asString(obj.primaryOutcomeCode).trim();
  if (!id || !primaryOutcomeCode) return null;

  const gradeRaw = clampInt(obj.grade, 5, 4, 6) as Grade;
  const grade: Grade = VALID_GRADES.has(gradeRaw) ? gradeRaw : 5;
  const strandCandidate = asString(obj.strandId, 'NA') as StrandId;
  const strandId: StrandId = VALID_STRANDS.has(strandCandidate)
    ? strandCandidate
    : 'NA';
  const year = clampInt(obj.year, 2026, 2020, 2050);
  const semester: SemesterNumber =
    obj.semester === 2 || obj.semester === '2' ? 2 : 1;
  const weekNumber = clampInt(obj.weekNumber, 1, 1, 40);
  const dateRange = asString(obj.dateRange);

  const defaultSchedule = createDefaultFaecSchedule();
  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  const days: [DayLessonContent, DayLessonContent, DayLessonContent] = [
    sanitizeDayContent(rawDays[0], defaultSchedule[0]),
    sanitizeDayContent(rawDays[1], defaultSchedule[1]),
    sanitizeDayContent(rawDays[2], defaultSchedule[2]),
  ];

  const rawRef =
    obj.reflection && typeof obj.reflection === 'object'
      ? (obj.reflection as Record<string, unknown>)
      : null;
  const reflection: ReflectionRows = rawRef
    ? {
        objectivesAchieved: sanitizeTripleStrings(rawRef.objectivesAchieved),
        activitiesEffective: sanitizeTripleStrings(rawRef.activitiesEffective),
        implementedAsPlanned: sanitizeTripleStrings(
          rawRef.implementedAsPlanned,
        ),
        strengthsAndImprovements: sanitizeTripleStrings(
          rawRef.strengthsAndImprovements,
        ),
      }
    : createBlankReflectionRows();

  const rawSup =
    obj.supervisor && typeof obj.supervisor === 'object'
      ? (obj.supervisor as Record<string, unknown>)
      : {};

  const supervisorName = asString(
    obj.supervisorName,
    asString(rawSup.name, ''),
  );

  const secondaryOutcomeCode = asString(obj.secondaryOutcomeCode).trim();

  return {
    id,
    updatedAt: asString(obj.updatedAt, new Date().toISOString()),
    headerTitleLine:
      asString(obj.headerTitleLine).trim() || buildHeaderTitleLine(year),
    headerWeekLine:
      asString(obj.headerWeekLine).trim() ||
      buildHeaderWeekLine(weekNumber, dateRange),
    headerSemesterLine:
      asString(obj.headerSemesterLine).trim() ||
      buildHeaderSemesterLine(semester),
    year,
    semester,
    weekNumber,
    dateRange,
    grade,
    gradeDisplay: asString(obj.gradeDisplay).trim() || String(grade),
    subject: asString(obj.subject, 'Maths').trim() || 'Maths',
    teacherName: asString(obj.teacherName),
    supervisorName,
    strandId,
    strandLabel: asString(obj.strandLabel),
    subStrandLabel: asString(obj.subStrandLabel),
    primaryOutcomeCode,
    ...(secondaryOutcomeCode ? { secondaryOutcomeCode } : {}),
    priorKnowledge: asString(obj.priorKnowledge),
    targetedVocabulary: asString(obj.targetedVocabulary),
    days,
    reflection,
    supervisor: {
      name: asString(rawSup.name, supervisorName),
      designation:
        asString(rawSup.designation, 'Leading Teacher').trim() ||
        'Leading Teacher',
      checkedDate: asString(rawSup.checkedDate),
      comment: asString(rawSup.comment),
    },
  };
}

export function createLessonPlanId(): string {
  return `plan-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function loadSavedLessonPlans(): WeeklyLessonPlan[] {
  if (typeof window === 'undefined' || !window.localStorage) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(LESSON_PLAN_ARCHIVE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const plans: WeeklyLessonPlan[] = [];
    for (const item of parsed) {
      const clean = sanitizeWeeklyLessonPlan(item);
      if (clean) plans.push(clean);
    }
    return plans;
  } catch {
    return [];
  }
}

function writeSavedLessonPlans(plans: WeeklyLessonPlan[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(
      LESSON_PLAN_ARCHIVE_STORAGE_KEY,
      JSON.stringify(plans),
    );
  } catch {
    // Ignore quota/private-mode storage failures gracefully
  }
}

export function saveLessonPlan(plan: WeeklyLessonPlan): WeeklyLessonPlan[] {
  const existing = loadSavedLessonPlans();
  const stamped: WeeklyLessonPlan = {
    ...cloneWeeklyLessonPlan(plan),
    updatedAt: new Date().toISOString(),
  };
  const next = [stamped, ...existing.filter((p) => p.id !== stamped.id)];
  writeSavedLessonPlans(next);
  return next;
}

export function duplicateLessonPlan(planId: string): {
  plans: WeeklyLessonPlan[];
  duplicated: WeeklyLessonPlan | null;
} {
  const existing = loadSavedLessonPlans();
  const source = existing.find((p) => p.id === planId);
  if (!source) {
    return { plans: existing, duplicated: null };
  }
  const nextWeek = Math.min(40, source.weekNumber + 1);
  const copy: WeeklyLessonPlan = {
    ...cloneWeeklyLessonPlan(source),
    id: createLessonPlanId(),
    weekNumber: nextWeek,
    headerWeekLine: buildHeaderWeekLine(nextWeek, source.dateRange),
    updatedAt: new Date().toISOString(),
  };
  const next = [copy, ...existing];
  writeSavedLessonPlans(next);
  return { plans: next, duplicated: copy };
}

export function deleteLessonPlan(planId: string): WeeklyLessonPlan[] {
  const existing = loadSavedLessonPlans();
  const next = existing.filter((p) => p.id !== planId);
  writeSavedLessonPlans(next);
  return next;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

/**
 * Formats a 5-day Maldives school week (Sunday through Thursday = +4 days)
 * from an ISO start date (`YYYY-MM-DD`) into FAEC style, e.g.:
 * - `2026-11-15` -> `15th – 19th November`
 * - `2026-11-29` -> `29th November – 3rd December`
 */
export function formatWeekDateRange(startIsoDate: string): string {
  const match = startIsoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const start = new Date(Date.UTC(year, monthIdx, day));
  if (Number.isNaN(start.getTime())) return '';

  const end = new Date(start.getTime() + 4 * 86_400_000);
  const sDay = formatOrdinalDay(start.getUTCDate());
  const eDay = formatOrdinalDay(end.getUTCDate());
  const sMonth = MONTH_NAMES[start.getUTCMonth()];
  const eMonth = MONTH_NAMES[end.getUTCMonth()];

  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${sDay} – ${eDay} ${eMonth}`;
  }
  return `${sDay} ${sMonth} – ${eDay} ${eMonth}`;
}
