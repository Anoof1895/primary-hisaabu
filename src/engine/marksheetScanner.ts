import { getScoreAnomaly } from './markbookCalc';
import { createMarkbookId } from './markbookStorage';
import type {
  MarkbookGrade,
  MarkbookStudent,
  MarkbookTest,
} from './markbookTypes';

export const SCANNER_SETTINGS_STORAGE_KEY =
  'primary-hisaabu:scanner-settings:v1';

export const DEFAULT_SCANNER_MODEL = 'gemini-helium';

export const MODEL_FALLBACK_CHAIN = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
] as const;

export function getModelFallbackChain(requestedModel: string): string[] {
  const normalized = requestedModel.trim() || DEFAULT_SCANNER_MODEL;
  const idx = MODEL_FALLBACK_CHAIN.indexOf(
    normalized as (typeof MODEL_FALLBACK_CHAIN)[number],
  );
  if (idx >= 0) {
    return MODEL_FALLBACK_CHAIN.slice(idx);
  }
  return [normalized];
}

export function getNextFallbackModel(currentModel: string): string | null {
  const normalized = currentModel.trim() || DEFAULT_SCANNER_MODEL;
  const idx = MODEL_FALLBACK_CHAIN.indexOf(
    normalized as (typeof MODEL_FALLBACK_CHAIN)[number],
  );
  if (idx >= 0 && idx < MODEL_FALLBACK_CHAIN.length - 1) {
    return MODEL_FALLBACK_CHAIN[idx + 1];
  }
  return null;
}

function isModelOverloadStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

export const PRESET_SCANNER_MODELS = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.5-flash-lite',
] as const;

export const SCAN_PROXY_ENDPOINT = '/api/scan-marksheet';

export interface ScannerSettings {
  apiKeys: string[];
  model: string;
}

export interface ProxyStatus {
  configured: boolean;
  keyCount: number;
  defaultModel: string;
}

export const UNCONFIGURED_PROXY_STATUS: ProxyStatus = {
  configured: false,
  keyCount: 0,
  defaultModel: DEFAULT_SCANNER_MODEL,
};

export interface ResolvedKeyPool {
  keys: string[];
  source: 'browser' | 'none';
}

export interface PreparedMarksheetImage {
  base64: string;
  mimeType: 'image/jpeg';
  previewDataUrl: string;
  width: number;
  height: number;
}

export interface ScannedFlaggedCell {
  studentIndex: number;
  testIndex: number;
  rawText: string;
  reason: string;
}

export interface ScannedMarksheetDraft {
  title: string;
  className: string;
  grade: MarkbookGrade;
  tests: MarkbookTest[];
  students: MarkbookStudent[];
  modelUsed: string;
  fallbackFrom?: string;
  keyIndexUsed: number;
}

export interface ScanProgressUpdate {
  phase: 'preparing' | 'scanning' | 'failover';
  message: string;
  attempt?: number;
  totalKeys?: number;
}

export function parseApiKeysInput(raw: string | undefined | null): string[] {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of raw.split(/[\r\n,]+/)) {
    const cleaned = part.trim().replace(/^["']|["']$/g, '').trim();
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      keys.push(cleaned);
    }
  }
  return keys;
}

export function loadScannerSettings(): ScannerSettings {
  const fallback: ScannerSettings = {
    apiKeys: [],
    model: DEFAULT_SCANNER_MODEL,
  };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(SCANNER_SETTINGS_STORAGE_KEY);
    if (!raw) return fallback;
    const obj = JSON.parse(raw) as Record<string, unknown>;
    const apiKeys = Array.isArray(obj.apiKeys)
      ? parseApiKeysInput(
          obj.apiKeys.filter((k): k is string => typeof k === 'string').join('\n'),
        )
      : [];
    const model =
      typeof obj.model === 'string' && obj.model.trim().length > 0
        ? obj.model.trim()
        : DEFAULT_SCANNER_MODEL;
    return { apiKeys, model };
  } catch {
    return fallback;
  }
}

export function saveScannerSettings(settings: ScannerSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const sanitized: ScannerSettings = {
      apiKeys: parseApiKeysInput(settings.apiKeys.join('\n')),
      model: settings.model.trim() || DEFAULT_SCANNER_MODEL,
    };
    window.localStorage.setItem(
      SCANNER_SETTINGS_STORAGE_KEY,
      JSON.stringify(sanitized),
    );
  } catch {
    // Ignore storage quota or private-mode errors gracefully.
  }
}

export function resolveActiveKeyPool(settings: ScannerSettings): ResolvedKeyPool {
  if (settings.apiKeys.length > 0) {
    return { keys: settings.apiKeys, source: 'browser' };
  }
  return { keys: [], source: 'none' };
}

/**
 * Queries `GET /api/scan-marksheet` to detect whether server-side Gemini keys
 * are configured. Gracefully falls back to `{ configured: false, keyCount: 0 }`
 * when the endpoint is unavailable (e.g. 404 on static-only hosting).
 */
export async function fetchProxyStatus(
  fetchFn?: typeof fetch,
  endpoint = SCAN_PROXY_ENDPOINT,
): Promise<ProxyStatus> {
  const fetchImpl = fetchFn ?? globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    return UNCONFIGURED_PROXY_STATUS;
  }
  try {
    const response = await fetchImpl(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) {
      return UNCONFIGURED_PROXY_STATUS;
    }
    const contentType = response.headers?.get?.('content-type') ?? '';
    if (contentType && !contentType.toLowerCase().includes('application/json')) {
      return UNCONFIGURED_PROXY_STATUS;
    }
    const data = (await response.json()) as Partial<ProxyStatus>;
    const keyCount =
      typeof data.keyCount === 'number' && Number.isFinite(data.keyCount) && data.keyCount > 0
        ? Math.floor(data.keyCount)
        : 0;
    const configured = Boolean(data.configured) && keyCount > 0;
    const defaultModel =
      typeof data.defaultModel === 'string' && data.defaultModel.trim().length > 0
        ? data.defaultModel.trim()
        : DEFAULT_SCANNER_MODEL;
    return { configured, keyCount, defaultModel };
  } catch {
    return UNCONFIGURED_PROXY_STATUS;
  }
}

/**
 * Resizes and compresses a phone photo client-side using <canvas>
 * (max 2048px longest edge, JPEG quality 0.88) to keep uploads fast
 * while preserving crisp handwritten digits.
 */
export async function prepareMarksheetImage(
  file: File,
  maxEdge = 2048,
  quality = 0.88,
): Promise<PreparedMarksheetImage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('Could not decode the selected image file.'));
      el.src = objectUrl;
    });

    const srcWidth = img.naturalWidth || img.width;
    const srcHeight = img.naturalHeight || img.height;
    const longest = Math.max(srcWidth, srcHeight);
    const ratio = longest > maxEdge ? maxEdge / longest : 1;
    const targetWidth = Math.max(1, Math.round(srcWidth * ratio));
    const targetHeight = Math.max(1, Math.round(srcHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser canvas context is unavailable.');
    }

    // White background in case source PNG has transparency
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const previewDataUrl = canvas.toDataURL('image/jpeg', quality);
    const commaIdx = previewDataUrl.indexOf(',');
    const base64 =
      commaIdx >= 0 ? previewDataUrl.slice(commaIdx + 1) : previewDataUrl;

    return {
      base64,
      mimeType: 'image/jpeg',
      previewDataUrl,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const MARKSHEET_EXTRACTION_PROMPT = `You are a careful classroom marksheet OCR assistant for a primary school teacher in the Maldives.
Examine this photo of a classroom marksheet / wall register table and extract every row and column accurately into JSON.

Rules:
1. Extract the sheet "title" (e.g. "Mental Maths") and "className" (e.g. "4B", "5A", or "6C"). If not visible, use "Mental Maths" and "4B".
2. Extract all test columns in order in "tests": each has a short "label" (e.g. "1", "2", ... "10") and numeric "maxMarks" from the "Marks out of" row (default 10 if unclear).
3. Extract every student row in order in "students": each has 1-based "rollNo", "name", and "scores" array matching the exact length and order of "tests".
4. For each score cell:
   - If the cell shows "-", a dash, "ab", "A", or is blank/empty, output null.
   - Otherwise output the numeric score (integer or decimal).
5. Populate "flaggedCells" for ANY cell that needs quick teacher verification:
   - Scribbled-out, overwritten, or corrected digits
   - Circled, underlined, or annotated marks
   - Illegible or ambiguous handwriting (e.g., 4 vs 9, 1 vs 7)
   - Any score that exceeds that column's maxMarks (e.g., 12 or 20 when Marks out of is 10)
   Each flagged cell must include 0-based "studentIndex", 0-based "testIndex", "rawText" (what you saw), and a concise "reason".
6. Return ONLY valid JSON matching the required schema.`;

const MARKSHEET_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    className: { type: 'STRING' },
    tests: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          label: { type: 'STRING' },
          maxMarks: { type: 'NUMBER' },
        },
        required: ['label', 'maxMarks'],
      },
    },
    students: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          rollNo: { type: 'INTEGER' },
          name: { type: 'STRING' },
          scores: {
            type: 'ARRAY',
            items: {
              type: 'NUMBER',
              nullable: true,
            },
          },
        },
        required: ['rollNo', 'name', 'scores'],
      },
    },
    flaggedCells: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          studentIndex: { type: 'INTEGER' },
          testIndex: { type: 'INTEGER' },
          rawText: { type: 'STRING' },
          reason: { type: 'STRING' },
        },
        required: ['studentIndex', 'testIndex', 'rawText', 'reason'],
      },
    },
  },
  required: ['title', 'className', 'tests', 'students', 'flaggedCells'],
};

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

function inferGradeFromClassName(className: string): MarkbookGrade {
  if (/^\s*6/.test(className) || /\bgrade\s*6\b/i.test(className)) {
    return 6;
  }
  if (/^\s*5/.test(className) || /\bgrade\s*5\b/i.test(className)) {
    return 5;
  }
  return 4;
}

function normalizeRawScore(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.round(value * 100) / 100;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (
      trimmed === '' ||
      trimmed === '-' ||
      trimmed === '—' ||
      /^ab(s(ent)?)?$/i.test(trimmed) ||
      trimmed.toUpperCase() === 'A'
    ) {
      return null;
    }
    const parsed = Number(trimmed);
    if (Number.isFinite(parsed)) {
      return Math.round(parsed * 100) / 100;
    }
  }
  return null;
}

export function normalizeScannedMarksheet(
  rawJson: unknown,
  meta: { modelUsed: string; fallbackFrom?: string; keyIndexUsed: number },
): ScannedMarksheetDraft {
  if (!rawJson || typeof rawJson !== 'object') {
    throw new Error('Gemini returned an empty or invalid marksheet response.');
  }
  const obj = rawJson as Record<string, unknown>;
  const title =
    typeof obj.title === 'string' && obj.title.trim().length > 0
      ? obj.title.trim()
      : 'Mental Maths';
  const className =
    typeof obj.className === 'string' && obj.className.trim().length > 0
      ? obj.className.trim()
      : '4B';

  const rawTests = Array.isArray(obj.tests) ? obj.tests : [];
  const tests: MarkbookTest[] =
    rawTests.length > 0
      ? rawTests.map((t, idx) => {
          const item = (t && typeof t === 'object'
            ? t
            : {}) as Record<string, unknown>;
          const label =
            typeof item.label === 'string' && item.label.trim().length > 0
              ? item.label.trim()
              : String(idx + 1);
          const maxNum = Number(item.maxMarks);
          const maxMarks =
            Number.isFinite(maxNum) && maxNum > 0 ? maxNum : 10;
          return {
            id: `t-${idx + 1}`,
            label,
            maxMarks,
          };
        })
      : Array.from({ length: 10 }, (_, idx) => ({
          id: `t-${idx + 1}`,
          label: String(idx + 1),
          maxMarks: 10,
        }));

  const rawStudents = Array.isArray(obj.students) ? obj.students : [];
  const students: MarkbookStudent[] = rawStudents.map((s, sIdx) => {
    const item = (s && typeof s === 'object'
      ? s
      : {}) as Record<string, unknown>;
    const name =
      typeof item.name === 'string' && item.name.trim().length > 0
        ? item.name.trim()
        : `Student ${sIdx + 1}`;
    const rawScores = Array.isArray(item.scores) ? item.scores : [];
    const scores: Record<string, number | null> = {};

    tests.forEach((test, tIdx) => {
      scores[test.id] = normalizeRawScore(rawScores[tIdx]);
    });

    return {
      id: createMarkbookId('scan-stu'),
      rollNo: sIdx + 1,
      name,
      scores,
    };
  });

  // Merge AI-reported flaggedCells
  const rawFlags = Array.isArray(obj.flaggedCells) ? obj.flaggedCells : [];
  for (const flagItem of rawFlags) {
    if (!flagItem || typeof flagItem !== 'object') continue;
    const f = flagItem as Record<string, unknown>;
    const sIdx = Number(f.studentIndex);
    const tIdx = Number(f.testIndex);
    if (
      !Number.isInteger(sIdx) ||
      !Number.isInteger(tIdx) ||
      sIdx < 0 ||
      sIdx >= students.length ||
      tIdx < 0 ||
      tIdx >= tests.length
    ) {
      continue;
    }
    const test = tests[tIdx];
    const student = students[sIdx];
    const rawText = typeof f.rawText === 'string' ? f.rawText.trim() : '';
    const reason =
      typeof f.reason === 'string' && f.reason.trim().length > 0
        ? f.reason.trim()
        : 'Needs verification';
    const fullReason = rawText ? `${reason} (saw "${rawText}")` : reason;
    if (!student.flagged) student.flagged = {};
    student.flagged[test.id] = fullReason;
  }

  // Ensure every out-of-range score is also flagged
  for (const student of students) {
    for (const test of tests) {
      const anomaly = getScoreAnomaly(student.scores[test.id], test.maxMarks);
      if (anomaly && !student.flagged?.[test.id]) {
        if (!student.flagged) student.flagged = {};
        student.flagged[test.id] = anomaly;
      }
    }
  }

  return {
    title,
    className,
    grade: inferGradeFromClassName(className),
    tests,
    students,
    modelUsed: meta.modelUsed,
    ...(meta.fallbackFrom ? { fallbackFrom: meta.fallbackFrom } : {}),
    keyIndexUsed: meta.keyIndexUsed,
  };
}

let roundRobinPointer = 0;

export function resetKeyRotationIndex(): void {
  roundRobinPointer = 0;
}

export function getNextKeyRotationIndex(): number {
  return roundRobinPointer;
}

export interface ScanMarksheetViaProxyOptions {
  imageBase64: string;
  mimeType: string;
  model?: string;
  endpoint?: string;
  fetchFn?: typeof fetch;
  onProgress?: (update: ScanProgressUpdate) => void;
}

/**
 * Sends the marksheet photo through the secure server-side proxy
 * (`POST /api/scan-marksheet`) where API keys, rotation, and 429/403 failover
 * are handled without exposing any key to the browser.
 */
export async function scanMarksheetViaProxy(
  options: ScanMarksheetViaProxyOptions,
): Promise<ScannedMarksheetDraft> {
  const model = options.model?.trim() || DEFAULT_SCANNER_MODEL;
  const endpoint = options.endpoint ?? SCAN_PROXY_ENDPOINT;
  const fetchImpl = options.fetchFn ?? globalThis.fetch;

  options.onProgress?.({
    phase: 'scanning',
    message: `Scanning marksheet securely via server proxy (${model})...`,
  });

  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: options.imageBase64,
        mimeType: options.mimeType,
        model,
        prompt: MARKSHEET_EXTRACTION_PROMPT,
        responseSchema: MARKSHEET_RESPONSE_SCHEMA,
      }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    throw new Error(
      `Could not reach the marksheet scanner proxy (${msg}). Check your connection and try again.`,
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
      `Marksheet scanner proxy returned an invalid response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error || `Marksheet scanner proxy failed (HTTP ${response.status}).`,
    );
  }

  const rawText = typeof data.text === 'string' ? data.text.trim() : '';
  if (!rawText) {
    throw new Error(
      'Gemini returned an empty response. Try retaking a clearer, well-lit photo of the marksheet.',
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(stripCodeFences(rawText));
  } catch {
    throw new Error(
      'Could not parse structured JSON from Gemini response. Try scanning again or switch models in Scanner Settings.',
    );
  }

  const resolvedModel =
    data.usedModel?.trim() || data.modelUsed?.trim() || model;
  const fallbackFrom =
    typeof data.fallbackFrom === 'string' &&
    data.fallbackFrom.trim().length > 0 &&
    data.fallbackFrom.trim() !== resolvedModel
      ? data.fallbackFrom.trim()
      : undefined;

  return normalizeScannedMarksheet(parsedJson, {
    modelUsed: resolvedModel,
    ...(fallbackFrom ? { fallbackFrom } : {}),
    keyIndexUsed:
      typeof data.keyIndexUsed === 'number' && Number.isInteger(data.keyIndexUsed)
        ? data.keyIndexUsed
        : 0,
  });
}

export interface ScanMarksheetOptions {
  imageBase64: string;
  mimeType: string;
  apiKeys: readonly string[];
  model?: string;
  fetchFn?: typeof fetch;
  onProgress?: (update: ScanProgressUpdate) => void;
}

/**
 * Sends the marksheet photo to Gemini Vision with automatic round-robin key rotation
 * and instant failover to the next key on HTTP 429 or 403.
 */
export async function scanMarksheetWithGemini(
  options: ScanMarksheetOptions,
): Promise<ScannedMarksheetDraft> {
  const keys = options.apiKeys.map((k) => k.trim()).filter((k) => k.length > 0);
  if (keys.length === 0) {
    throw new Error(
      'No Gemini API keys configured. Open Scanner Settings to add one or more API keys.',
    );
  }

  const model = options.model?.trim() || DEFAULT_SCANNER_MODEL;
  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  const modelChain = getModelFallbackChain(model);

  const requestBody = JSON.stringify({
    contents: [
      {
        parts: [
          { text: MARKSHEET_EXTRACTION_PROMPT },
          {
            inline_data: {
              mime_type: options.mimeType,
              data: options.imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: MARKSHEET_RESPONSE_SCHEMA,
    },
  });

  const failoverErrors: string[] = [];
  let sawOverload = false;
  let sawQuotaOrAuth = false;

  for (let modelIdx = 0; modelIdx < modelChain.length; modelIdx += 1) {
    const currentModel = modelChain[modelIdx];
    const startIdx = roundRobinPointer % keys.length;
    roundRobinPointer = (startIdx + 1) % keys.length;

    for (let attempt = 0; attempt < keys.length; attempt += 1) {
      const keyIdx = (startIdx + attempt) % keys.length;
      const apiKey = keys[keyIdx];
      const keyNumber = keyIdx + 1;

      options.onProgress?.({
        phase: modelIdx === 0 && attempt === 0 ? 'scanning' : 'failover',
        message:
          modelIdx === 0 && attempt === 0
            ? `Scanning marksheet with ${currentModel} (Key ${keyNumber} of ${keys.length})...`
            : `Retrying with ${currentModel} (Key ${keyNumber} of ${keys.length})...`,
        attempt: attempt + 1,
        totalKeys: keys.length,
      });

      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

      let response: Response;
      try {
        response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: requestBody,
        });
      } catch (err) {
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
        roundRobinPointer = (keyIdx + 1) % keys.length;
        if (attempt < keys.length - 1) {
          options.onProgress?.({
            phase: 'failover',
            message: `Key ${keyNumber} returned HTTP ${response.status} - switching to next key...`,
            attempt: attempt + 1,
            totalKeys: keys.length,
          });
        }
        continue;
      }

      if (isModelOverloadStatus(response.status)) {
        sawOverload = true;
        failoverErrors.push(`${currentModel}: HTTP ${response.status}`);
        if (modelIdx < modelChain.length - 1) {
          options.onProgress?.({
            phase: 'failover',
            message: `${currentModel} is busy (HTTP ${response.status}) - switching to ${modelChain[modelIdx + 1]}...`,
          });
        }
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
          // Ignore error body parse failures
        }
        throw new Error(`Gemini API request failed (${detail}).`);
      }

      const payload = (await response.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const rawText = payload.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim();

      if (!rawText) {
        throw new Error(
          'Gemini returned an empty response. Try retaking a clearer, well-lit photo of the marksheet.',
        );
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(stripCodeFences(rawText));
      } catch {
        throw new Error(
          'Could not parse structured JSON from Gemini response. Try scanning again or switch models in Scanner Settings.',
        );
      }

      return normalizeScannedMarksheet(parsedJson, {
        modelUsed: currentModel,
        ...(currentModel !== model ? { fallbackFrom: model } : {}),
        keyIndexUsed: keyIdx,
      });
    }
  }

  if (sawOverload && !sawQuotaOrAuth) {
    throw new Error(
      `Gemini models are temporarily busy (${failoverErrors.join(', ')}). Wait a moment and try again.`,
    );
  }

  throw new Error(
    `All ${keys.length} configured Gemini API ${keys.length === 1 ? 'key' : 'keys'} failed due to rate limits or service demand (${failoverErrors.join(', ')}). Wait a moment or add another key in Scanner Settings.`,
  );
}
