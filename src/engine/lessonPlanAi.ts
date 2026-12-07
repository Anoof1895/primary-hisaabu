import { getOutcomeByCode } from '../data/syllabus';
import { sanitizePedagogicalText } from './lessonPlanGenerator';
import {
  cloneWeeklyLessonPlan,
  type WeeklyLessonPlan,
} from './lessonPlanTypes';
import {
  DEFAULT_SCANNER_MODEL,
  getModelFallbackChain,
  loadScannerSettings,
  SCAN_PROXY_ENDPOINT,
  type ProxyStatus,
  type ScannerSettings,
} from './marksheetScanner';

export interface AiDayEnhancement {
  dayNumber: 1 | 2 | 3;
  learningIntention: string;
  successCriteria: string[];
  resources: string;
  mainBodyActivities: string;
  closureActivities: string;
  assessment: string;
}

export interface AiPlanEnhancementProposal {
  priorKnowledge: string;
  targetedVocabulary: string;
  days: [AiDayEnhancement, AiDayEnhancement, AiDayEnhancement];
}

export interface EnhancePlanInput {
  plan: WeeklyLessonPlan;
  teacherNote?: string;
}

export interface BuiltPlanAiPayload {
  systemInstruction: string;
  prompt: string;
  temperature: number;
}

export interface EnhancePlanTransportOptions {
  proxyStatus?: ProxyStatus;
  scannerSettings?: ScannerSettings;
  modelOverride?: string;
  endpoint?: string;
  fetchFn?: typeof fetch;
  signal?: AbortSignal;
}

export interface EnhancePlanResult {
  proposal: AiPlanEnhancementProposal;
  modelUsed: string;
  usedModel: string;
  fallbackFrom?: string;
  transport: 'proxy' | 'byok';
  keyIndexUsed: number;
}

export interface PlanApplySelection {
  priorKnowledge: boolean;
  targetedVocabulary: boolean;
  days: [boolean, boolean, boolean];
}

export const AI_PLAN_ENHANCE_PRESETS = [
  {
    id: 'hands-on',
    label: 'Hands-On Manipulatives',
    note: 'Include concrete hands-on pair activities using classroom manipulatives and physical tools.',
  },
  {
    id: 'maldives',
    label: 'Maldives Context',
    note: 'Embed relatable Maldivian contexts (MVR Rufiyaa/Laari, inter-island ferry timetables, coral reefs, local markets).',
  },
  {
    id: 'worked-examples',
    label: 'Worked Board Examples',
    note: 'Include specific numbered worked board examples with exact step-by-step teacher questioning.',
  },
  {
    id: 'differentiated',
    label: 'Differentiated Practice',
    note: 'Add clear Support, Core, and Challenge scaffolding notes for mixed-ability KS2 classrooms.',
  },
] as const;

function stripMarkdownAndLatex(raw: string): string {
  return sanitizePedagogicalText(
    raw
      .replace(/```[\s\S]*?```/g, (m) => m.replace(/```[a-z]*\n?/gi, '').replace(/```/g, ''))
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/^\s*#{1,6}\s+/gm, '')
      .replace(/^\s*[-*•]\s+/gm, '')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\$+/g, '')
      .replace(/\\times/g, '×')
      .replace(/\\div/g, '÷')
      .replace(/\\angle/g, '∠')
      .replace(/\\circ/g, '°')
      .replace(/\r\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  );
}

export function buildLessonPlanAiPayload(
  input: EnhancePlanInput,
): BuiltPlanAiPayload {
  const { plan, teacherNote } = input;
  const uniqueCodes = Array.from(
    new Set(
      [
        plan.primaryOutcomeCode,
        plan.secondaryOutcomeCode,
        ...plan.days.map((d) => d.outcomeCode),
      ].filter((c): c is string => Boolean(c && c.trim())),
    ),
  );

  const officialOutcomesSummary = uniqueCodes
    .map((code) => {
      const found = getOutcomeByCode(code);
      if (!found) return `- ${code}`;
      const inds = found.indicators
        .map((ind) => `  - ${ind.code}: ${ind.text}`)
        .join('\n');
      return `- ${found.code} (${found.shortTitle}): ${found.outcomeText}\n${inds}`;
    })
    .join('\n');

  const daySpecs = plan.days
    .map(
      (d) =>
        `Day ${d.dayNumber} (${d.schedule.label}, total ${d.schedule.totalMinutes} min: Starter ${d.schedule.starterMin} min, Main body ${d.schedule.mainMin} min, Closure ${d.schedule.closureMin} min):
- Outcome: ${d.outcomeCode} — ${d.outcomeText}
- Indicators: ${d.indicatorsText.replace(/\n/g, ' | ')}
- Current Learning Intention: ${d.learningIntention}
- Current Resources: ${d.resources}
- Current Main Body: ${d.mainBodyActivities.replace(/\n/g, ' / ')}`,
    )
    .join('\n\n');

  const systemInstruction = [
    `You are an expert Maldives National Institute of Education (NIE) Key Stage 2 Mathematics curriculum specialist and FAEC Leading Teacher for Grade ${plan.grade}.`,
    'Your task is to enhance a 3-day FAEC Weekly Maths Lesson Plan so it contains specific, practical, classroom-ready teaching steps, exact worked board examples, clear pair/individual activities, accurate prior knowledge, curated math vocabulary, and crisp formative assessments.',
    '',
    'STRICT RULES:',
    `1. Stay 100% aligned to Grade ${plan.grade} NIE Key Stage 2 syllabus outcomes and the exact indicators assigned to each day.`,
    '2. Respect the exact FAEC time allocation for each day (typically Day 1 = 65 min main body, Day 2 = 65 min main body, Day 3 = 30 min main body). Keep Day 3 concise for a 35-minute single period!',
    '3. Write clean plain text using standard Unicode math symbols (×, ÷, −, °, ∠, cm², cm³, 1/2). NEVER use Markdown (**, *, #, backticks) and NEVER use raw LaTeX ($...$, \\frac).',
    '4. Always spell "protractor" correctly (NEVER "protector").',
    '5. Do NOT repeat the "We are learning:" or "I will be successful if I can:" prefixes inside the field values — those headings are added automatically by the template.',
    '6. Output ONLY a single valid JSON object matching the exact schema requested.',
  ].join('\n');

  const prompt = [
    `Enhance this Grade ${plan.grade} FAEC Weekly Maths Lesson Plan:`,
    `Strand: ${plan.strandLabel}`,
    `Sub-strand: ${plan.subStrandLabel}`,
    `Week: Week ${plan.weekNumber}${plan.dateRange ? ` (${plan.dateRange})` : ''}, Semester ${plan.semester}, ${plan.year}`,
    '',
    'OFFICIAL NIE SYLLABUS OUTCOME(S):',
    officialOutcomesSummary,
    '',
    'PER-DAY SCHEDULE & CURRENT DRAFT:',
    daySpecs,
    '',
    teacherNote && teacherNote.trim().length > 0
      ? `TEACHER FOCUS NOTE: ${teacherNote.trim()}`
      : 'TEACHER FOCUS NOTE: Provide concrete worked board examples, interactive pair practice, and authentic Maldivian classroom context where helpful.',
    '',
    'RETURN EXACTLY THIS JSON OBJECT:',
    '{',
    '  "priorKnowledge": "1-2 concise sentences of Grade-appropriate prerequisite knowledge",',
    '  "targetedVocabulary": "Comma-separated list of 5-8 exact math vocabulary terms",',
    '  "days": [',
    '    {',
    '      "dayNumber": 1,',
    '      "learningIntention": "To ... (concise student-friendly goal without repeating We are learning:)",',
    '      "successCriteria": ["Observable criterion 1.", "Observable criterion 2."],',
    '      "resources": "Comma-separated specific classroom materials (e.g. PPT, protractor, worksheet)",',
    '      "mainBodyActivities": "3-5 newline-separated classroom steps with concrete worked board examples and pair/individual work sized to the day minutes",',
    '      "closureActivities": "1-2 concise sentences for the 2-3 minute closure check",',
    '      "assessment": "Concise formative assessment method"',
    '    },',
    '    { "dayNumber": 2, ... },',
    '    { "dayNumber": 3, ... }',
    '  ]',
    '}',
  ].join('\n');

  return {
    systemInstruction,
    prompt,
    temperature: 0.65,
  };
}

function asCleanText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = stripMarkdownAndLatex(value);
  return cleaned.length > 0 ? cleaned : fallback;
}

function stripLeadingPrefix(text: string, prefixPattern: RegExp): string {
  return text.replace(prefixPattern, '').trim();
}

export function sanitizeAiPlanProposal(
  rawJson: unknown,
  originalPlan: WeeklyLessonPlan,
): AiPlanEnhancementProposal {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    throw new Error(
      'AI returned an unexpected format. Please try enhancing again.',
    );
  }
  const obj = rawJson as Record<string, unknown>;
  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  if (rawDays.length === 0) {
    throw new Error(
      'AI response did not include daily lesson plan enhancements. Please try again.',
    );
  }

  const priorKnowledge = asCleanText(
    obj.priorKnowledge,
    originalPlan.priorKnowledge,
  );
  const targetedVocabulary = asCleanText(
    obj.targetedVocabulary,
    originalPlan.targetedVocabulary,
  );

  const sanitizedDays = [0, 1, 2].map((idx) => {
    const dayNum = (idx + 1) as 1 | 2 | 3;
    const orig = originalPlan.days[idx];
    const matchedRaw =
      rawDays.find(
        (d) =>
          d &&
          typeof d === 'object' &&
          Number((d as Record<string, unknown>).dayNumber) === dayNum,
      ) ?? rawDays[idx];

    const dObj =
      matchedRaw && typeof matchedRaw === 'object'
        ? (matchedRaw as Record<string, unknown>)
        : {};

    const learningIntention = stripLeadingPrefix(
      asCleanText(dObj.learningIntention, orig.learningIntention),
      /^we are learning\s*:?\s*/i,
    );

    let successCriteria: string[] = orig.successCriteria;
    if (Array.isArray(dObj.successCriteria)) {
      const cleanedList = dObj.successCriteria
        .filter((s): s is string => typeof s === 'string')
        .map((s) =>
          stripLeadingPrefix(
            stripMarkdownAndLatex(s),
            /^i will be successful if i can\s*:?\s*/i,
          ),
        )
        .filter((s) => s.length > 0)
        .slice(0, 4);
      if (cleanedList.length > 0) {
        successCriteria = cleanedList;
      }
    } else if (typeof dObj.successCriteria === 'string') {
      const lines = dObj.successCriteria
        .split(/\r?\n/)
        .map((s) =>
          stripLeadingPrefix(
            stripMarkdownAndLatex(s),
            /^i will be successful if i can\s*:?\s*/i,
          ),
        )
        .filter((s) => s.length > 0)
        .slice(0, 4);
      if (lines.length > 0) {
        successCriteria = lines;
      }
    }

    const resources = asCleanText(dObj.resources, orig.resources);
    const mainBodyActivities = asCleanText(
      Array.isArray(dObj.mainBodyActivities)
        ? dObj.mainBodyActivities
            .filter((s): s is string => typeof s === 'string')
            .join('\n')
        : dObj.mainBodyActivities,
      orig.mainBodyActivities,
    );
    const closureActivities = asCleanText(
      dObj.closureActivities,
      orig.closureActivities,
    );
    const assessment = asCleanText(dObj.assessment, orig.assessment);

    return {
      dayNumber: dayNum,
      learningIntention: learningIntention || orig.learningIntention,
      successCriteria,
      resources,
      mainBodyActivities,
      closureActivities,
      assessment,
    };
  }) as [AiDayEnhancement, AiDayEnhancement, AiDayEnhancement];

  return {
    priorKnowledge,
    targetedVocabulary,
    days: sanitizedDays,
  };
}

export function applyAiPlanEnhancement(
  plan: WeeklyLessonPlan,
  proposal: AiPlanEnhancementProposal,
  selection: PlanApplySelection = {
    priorKnowledge: true,
    targetedVocabulary: true,
    days: [true, true, true],
  },
): WeeklyLessonPlan {
  const next = cloneWeeklyLessonPlan(plan);
  if (selection.priorKnowledge) {
    next.priorKnowledge = proposal.priorKnowledge;
  }
  if (selection.targetedVocabulary) {
    next.targetedVocabulary = proposal.targetedVocabulary;
  }
  for (let i = 0; i < 3; i += 1) {
    if (!selection.days[i]) continue;
    const pDay = proposal.days[i];
    next.days[i] = {
      ...next.days[i],
      learningIntention: pDay.learningIntention,
      successCriteria: [...pDay.successCriteria],
      resources: pDay.resources,
      mainBodyActivities: pDay.mainBodyActivities,
      closureActivities: pDay.closureActivities,
      assessment: pDay.assessment,
    };
  }
  next.updatedAt = new Date().toISOString();
  return next;
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function isModelOverloadStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

let byokRotationPointer = 0;

export function resetPlanAiByokRotationIndex(): void {
  byokRotationPointer = 0;
}

export async function requestLessonPlanEnhancement(
  input: EnhancePlanInput,
  options: EnhancePlanTransportOptions = {},
): Promise<EnhancePlanResult> {
  const payload = buildLessonPlanAiPayload(input);
  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  const settings = options.scannerSettings ?? loadScannerSettings();
  const proxyStatus = options.proxyStatus;
  const isProxyActive = Boolean(
    proxyStatus?.configured && proxyStatus.keyCount > 0,
  );
  const model =
    options.modelOverride?.trim() ||
    settings.model?.trim() ||
    proxyStatus?.defaultModel?.trim() ||
    DEFAULT_SCANNER_MODEL;

  if (isProxyActive) {
    const endpoint = options.endpoint ?? SCAN_PROXY_ENDPOINT;
    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'text',
          prompt: payload.prompt,
          systemInstruction: payload.systemInstruction,
          model,
          temperature: payload.temperature,
        }),
        signal: options.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const msg = err instanceof Error ? err.message : 'Network error';
      throw new Error(
        `Could not reach the AI Lesson Plan server proxy (${msg}). Check your connection and try again.`,
      );
    }

    let data: {
      text?: string;
      modelUsed?: string;
      usedModel?: string;
      fallbackFrom?: string;
      keyIndexUsed?: number;
      error?: string;
    };
    try {
      data = (await response.json()) as typeof data;
    } catch {
      throw new Error(
        `AI Lesson Plan server proxy returned an invalid response (HTTP ${response.status}).`,
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error || `AI Lesson Plan request failed (HTTP ${response.status}).`,
      );
    }

    const rawText = typeof data.text === 'string' ? data.text.trim() : '';
    if (!rawText) {
      throw new Error(
        'Gemini returned an empty response. Try adjusting your focus note and generating again.',
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripCodeFences(rawText));
    } catch {
      throw new Error(
        'Could not parse structured JSON from the AI response. Please try generating again.',
      );
    }

    const proposal = sanitizeAiPlanProposal(parsedJson, input.plan);
    const resolvedModel =
      data.usedModel?.trim() || data.modelUsed?.trim() || model;
    const fallbackFrom =
      typeof data.fallbackFrom === 'string' &&
      data.fallbackFrom.trim().length > 0 &&
      data.fallbackFrom.trim() !== resolvedModel
        ? data.fallbackFrom.trim()
        : undefined;

    return {
      proposal,
      modelUsed: resolvedModel,
      usedModel: resolvedModel,
      ...(fallbackFrom ? { fallbackFrom } : {}),
      transport: 'proxy',
      keyIndexUsed:
        typeof data.keyIndexUsed === 'number' &&
        Number.isInteger(data.keyIndexUsed)
          ? data.keyIndexUsed
          : 0,
    };
  }

  // Static-hosting BYOK fallback (locally saved Scanner Settings keys)
  const localKeys = settings.apiKeys
    .map((k) => k.trim())
    .filter((k) => k.length > 0);

  if (localKeys.length === 0) {
    throw new Error(
      'AI Enhance requires Gemini API keys. Configure GEMINI_API_KEYS on the server or add local keys in Markbook → Scanner Settings.',
    );
  }

  const modelChain = getModelFallbackChain(model);
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: payload.systemInstruction }],
    },
    contents: [
      {
        parts: [{ text: payload.prompt }],
      },
    ],
    generationConfig: {
      temperature: payload.temperature,
      responseMimeType: 'application/json',
    },
  });

  const failoverErrors: string[] = [];
  let sawOverload = false;
  let sawQuotaOrAuth = false;

  for (const currentModel of modelChain) {
    const startIdx = byokRotationPointer % localKeys.length;
    byokRotationPointer = (startIdx + 1) % localKeys.length;

    for (let attempt = 0; attempt < localKeys.length; attempt += 1) {
      const keyIdx = (startIdx + attempt) % localKeys.length;
      const apiKey = localKeys[keyIdx];
      const keyNumber = keyIdx + 1;
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
          signal: options.signal,
        });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          throw err;
        }
        const msg = err instanceof Error ? err.message : 'Network error';
        throw new Error(
          `Could not reach Google Gemini API (${msg}). Check your internet connection and try again.`,
        );
      }

      if (response.status === 429 || response.status === 403) {
        sawQuotaOrAuth = true;
        failoverErrors.push(
          `${currentModel} Key ${keyNumber}: HTTP ${response.status}`,
        );
        byokRotationPointer = (keyIdx + 1) % localKeys.length;
        continue;
      }

      if (isModelOverloadStatus(response.status)) {
        sawOverload = true;
        failoverErrors.push(`${currentModel}: HTTP ${response.status}`);
        break;
      }

      if (!response.ok) {
        let detail = `HTTP ${response.status}`;
        try {
          const errJson = (await response.json()) as {
            error?: { message?: string };
          };
          if (errJson.error?.message) {
            detail = `${detail}: ${errJson.error.message}`;
          }
        } catch {
          // Ignore parse errors
        }
        throw new Error(`Gemini API request failed (${detail}).`);
      }

      const body = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = body.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim();

      if (!rawText) {
        throw new Error(
          'Gemini returned an empty response. Try adjusting your focus note and generating again.',
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripCodeFences(rawText));
      } catch {
        throw new Error(
          'Could not parse structured JSON from the AI response. Please try generating again.',
        );
      }

      const proposal = sanitizeAiPlanProposal(parsedJson, input.plan);

      return {
        proposal,
        modelUsed: currentModel,
        usedModel: currentModel,
        ...(currentModel !== model ? { fallbackFrom: model } : {}),
        transport: 'byok',
        keyIndexUsed: keyIdx,
      };
    }
  }

  if (sawOverload && !sawQuotaOrAuth) {
    throw new Error(
      `Gemini models are temporarily busy (${failoverErrors.join(', ')}). Wait a moment and try again.`,
    );
  }

  throw new Error(
    `All ${localKeys.length} configured Gemini API ${localKeys.length === 1 ? 'key' : 'keys'} failed due to rate limits or service demand (${failoverErrors.join(', ')}). Wait a moment and try again.`,
  );
}
