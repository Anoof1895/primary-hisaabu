/**
 * Shared, runtime-agnostic server-side Gemini Vision proxy for Primary Hisaabu.
 *
 * Uses only Web-Standard APIs (fetch, URL, encodeURIComponent) so it runs
 * identically in:
 *  - Vite dev middleware (vite.config.ts)
 *  - Cloudflare Pages Functions (functions/api/scan-marksheet.ts)
 *  - Vercel Serverless Functions (api/scan-marksheet.ts)
 *
 * SECURITY INVARIANT: Raw API keys are read ONLY from server-side environment
 * variables and are NEVER returned in responses, headers, or logs.
 */

export const DEFAULT_PROXY_MODEL = 'gemini-4-hydrogen';
export const MAX_IMAGE_PAYLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PROMPT_LENGTH = 20_000;

const GEMINI_MODEL_PATTERN = /^gemini-[a-z0-9][a-z0-9._-]{0,63}$/i;
const IMAGE_MIME_PATTERN = /^image\/[a-z0-9.+-]+$/i;

export interface ProxyStatusResponse {
  configured: boolean;
  keyCount: number;
  defaultModel: string;
}

export interface ScanProxyRequestBody {
  imageBase64: string;
  mimeType: string;
  model?: string;
  prompt: string;
  responseSchema?: Record<string, unknown>;
}

export interface ScanProxySuccessResponse {
  text: string;
  modelUsed: string;
  keyIndexUsed: number;
  totalKeys: number;
}

export interface ScanProxyErrorResponse {
  error: string;
}

export interface ProxyResult<T> {
  status: number;
  body: T;
}

export interface HandleProxyPostOptions {
  fetchFn?: typeof fetch;
  /** Optional raw HTTP body byte size measured by the adapter before parsing. */
  rawByteLength?: number;
}

/**
 * Parses comma- or newline-separated server API keys, trimming quotes and
 * deduplicating while preserving order.
 */
export function parseServerApiKeys(raw: string | undefined | null): string[] {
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

/**
 * Scrubs any configured API key or `key=...` query parameter from text before
 * returning it in an error response or writing it to server logs.
 */
export function maskSecretsInText(
  text: string,
  keys: readonly string[],
): string {
  let sanitized = text;
  for (const key of keys) {
    if (key.length > 0) {
      sanitized = sanitized.split(key).join('[REDACTED]');
    }
  }
  sanitized = sanitized.replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');
  sanitized = sanitized.replace(/AIza[0-9A-Za-z\-_]{10,}/g, '[REDACTED]');
  return sanitized;
}

export function isValidGeminiModel(model: string): boolean {
  return GEMINI_MODEL_PATTERN.test(model);
}

/**
 * Estimates decoded byte size of a base64 string (or raw base64 payload).
 */
export function estimateBase64Bytes(base64: string): number {
  const len = base64.length;
  if (len === 0) return 0;
  let padding = 0;
  if (base64.endsWith('==')) padding = 2;
  else if (base64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((len * 3) / 4) - padding);
}

let roundRobinPointer = 0;

export function resetProxyKeyRotationIndex(): void {
  roundRobinPointer = 0;
}

export function getProxyKeyRotationIndex(): number {
  return roundRobinPointer;
}

/**
 * Handles `GET /api/scan-marksheet` status check.
 */
export function handleProxyGet(
  keysRaw: string | undefined | null,
): ProxyResult<ProxyStatusResponse> {
  const keys = parseServerApiKeys(keysRaw);
  return {
    status: 200,
    body: {
      configured: keys.length > 0,
      keyCount: keys.length,
      defaultModel: DEFAULT_PROXY_MODEL,
    },
  };
}

/**
 * Handles `POST /api/scan-marksheet` vision scan with round-robin rotation
 * and automatic failover on HTTP 429 / 403 across all configured server keys.
 */
export async function handleProxyPost(
  input: unknown,
  keysRaw: string | undefined | null,
  options: HandleProxyPostOptions = {},
): Promise<ProxyResult<ScanProxySuccessResponse | ScanProxyErrorResponse>> {
  const keys = parseServerApiKeys(keysRaw);

  if (
    typeof options.rawByteLength === 'number' &&
    options.rawByteLength > MAX_IMAGE_PAYLOAD_BYTES
  ) {
    return {
      status: 413,
      body: {
        error: 'Request payload exceeds the 10 MB limit. Resize the photo and try again.',
      },
    };
  }

  if (!input || typeof input !== 'object') {
    return {
      status: 400,
      body: { error: 'Invalid JSON request body.' },
    };
  }

  const body = input as Partial<ScanProxyRequestBody>;

  if (typeof body.imageBase64 !== 'string' || body.imageBase64.trim().length === 0) {
    return {
      status: 400,
      body: { error: 'Missing required field: imageBase64.' },
    };
  }

  const imageBase64 = body.imageBase64.trim();
  if (
    imageBase64.length > MAX_IMAGE_PAYLOAD_BYTES * 1.4 ||
    estimateBase64Bytes(imageBase64) > MAX_IMAGE_PAYLOAD_BYTES
  ) {
    return {
      status: 413,
      body: {
        error: 'Image payload exceeds the 10 MB limit. Resize the photo and try again.',
      },
    };
  }

  const mimeType =
    typeof body.mimeType === 'string' ? body.mimeType.trim() : '';
  if (!IMAGE_MIME_PATTERN.test(mimeType)) {
    return {
      status: 400,
      body: {
        error: 'Invalid mimeType. Expected an image/* MIME type (e.g. image/jpeg).',
      },
    };
  }

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (prompt.length === 0 || prompt.length > MAX_PROMPT_LENGTH) {
    return {
      status: 400,
      body: { error: 'Missing or invalid prompt.' },
    };
  }

  const model =
    typeof body.model === 'string' && body.model.trim().length > 0
      ? body.model.trim()
      : DEFAULT_PROXY_MODEL;

  if (!isValidGeminiModel(model)) {
    return {
      status: 400,
      body: {
        error: 'Invalid model name. Model must match gemini-* format.',
      },
    };
  }

  if (keys.length === 0) {
    return {
      status: 503,
      body: {
        error:
          'Gemini API proxy is not configured on the server. Set GEMINI_API_KEYS on the server or configure local keys in Scanner Settings.',
      },
    };
  }

  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    responseMimeType: 'application/json',
  };
  if (body.responseSchema && typeof body.responseSchema === 'object') {
    generationConfig.responseSchema = body.responseSchema;
  }

  const upstreamBody = JSON.stringify({
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inline_data: {
              mime_type: mimeType,
              data: imageBase64,
            },
          },
        ],
      },
    ],
    generationConfig,
  });

  const fetchImpl = options.fetchFn ?? globalThis.fetch;
  const startIdx = roundRobinPointer % keys.length;
  roundRobinPointer = (startIdx + 1) % keys.length;

  const failoverErrors: string[] = [];

  for (let attempt = 0; attempt < keys.length; attempt += 1) {
    const keyIdx = (startIdx + attempt) % keys.length;
    const apiKey = keys[keyIdx];
    const keyNumber = keyIdx + 1;

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    let response: Response;
    try {
      response = await fetchImpl(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: upstreamBody,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Network error';
      return {
        status: 502,
        body: {
          error: maskSecretsInText(
            `Could not reach Google Gemini API (${msg}). Check server connectivity and try again.`,
            keys,
          ),
        },
      };
    }

    if (response.status === 429 || response.status === 403) {
      failoverErrors.push(`Key ${keyNumber}: HTTP ${response.status}`);
      roundRobinPointer = (keyIdx + 1) % keys.length;
      continue;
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
      return {
        status: response.status >= 400 && response.status < 600 ? response.status : 502,
        body: {
          error: maskSecretsInText(
            `Gemini API request failed (${detail}).`,
            keys,
          ),
        },
      };
    }

    let payload: {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
    try {
      payload = (await response.json()) as typeof payload;
    } catch {
      return {
        status: 502,
        body: {
          error: 'Could not parse JSON response from Google Gemini API.',
        },
      };
    }

    const rawText = payload.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? '')
      .join('')
      .trim();

    if (!rawText) {
      return {
        status: 502,
        body: {
          error:
            'Gemini returned an empty response. Try retaking a clearer, well-lit photo of the marksheet.',
        },
      };
    }

    return {
      status: 200,
      body: {
        text: rawText,
        modelUsed: model,
        keyIndexUsed: keyIdx,
        totalKeys: keys.length,
      },
    };
  }

  return {
    status: 429,
    body: {
      error: maskSecretsInText(
        `All ${keys.length} configured server Gemini API ${keys.length === 1 ? 'key' : 'keys'} failed due to rate limits or access errors (${failoverErrors.join(', ')}). Wait a moment and try again.`,
        keys,
      ),
    },
  };
}
