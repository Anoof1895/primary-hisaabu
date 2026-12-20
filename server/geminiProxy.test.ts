import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PROXY_MODEL,
  DEFAULT_TEXT_TEMPERATURE,
  handleProxyGet,
  handleProxyPost,
  maskSecretsInText,
  MAX_IMAGE_PAYLOAD_BYTES,
  MAX_TEXT_PAYLOAD_BYTES,
  parseServerApiKeys,
  resetProxyKeyRotationIndex,
} from './geminiProxy';

function mockJsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const VALID_UPSTREAM_RESPONSE = {
  candidates: [
    {
      content: {
        parts: [{ text: '{"title":"Mental Maths","students":[]}' }],
      },
    },
  ],
};

describe('server/geminiProxy', () => {
  beforeEach(() => {
    resetProxyKeyRotationIndex();
  });

  it('parses comma- and newline-separated keys, trims quotes, and deduplicates', () => {
    expect(
      parseServerApiKeys(' "AIzaKeyOne" , AIzaKeyTwo\nAIzaKeyThree\r\nAIzaKeyOne,  '),
    ).toEqual(['AIzaKeyOne', 'AIzaKeyTwo', 'AIzaKeyThree']);
    expect(parseServerApiKeys('')).toEqual([]);
    expect(parseServerApiKeys(undefined)).toEqual([]);
  });

  it('returns accurate GET status payload without exposing any key material', () => {
    expect(handleProxyGet(undefined)).toEqual({
      status: 200,
      body: {
        configured: false,
        keyCount: 0,
        defaultModel: DEFAULT_PROXY_MODEL,
      },
    });

    const configured = handleProxyGet('K1,K2,K3,K4,K5');
    expect(configured).toEqual({
      status: 200,
      body: {
        configured: true,
        keyCount: 5,
        defaultModel: 'gemini-helium',
      },
    });
    expect(JSON.stringify(configured)).not.toContain('K1');
  });

  it('rotates round-robin across configured keys on consecutive POST scans', async () => {
    const usedHeaders: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      usedHeaders.push(headers['x-goog-api-key']);
      return mockJsonResponse(200, VALID_UPSTREAM_RESPONSE);
    });

    const keysRaw = 'SECRET_KEY_1,SECRET_KEY_2,SECRET_KEY_3';
    const body = {
      imageBase64: 'AAAA',
      mimeType: 'image/jpeg',
      prompt: 'Extract marksheet JSON',
    };

    const first = await handleProxyPost(body, keysRaw, {
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    const second = await handleProxyPost(body, keysRaw, {
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    const third = await handleProxyPost(body, keysRaw, {
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(200);
    expect(usedHeaders).toEqual(['SECRET_KEY_1', 'SECRET_KEY_2', 'SECRET_KEY_3']);
    if ('keyIndexUsed' in first.body && 'keyIndexUsed' in second.body) {
      expect(first.body.keyIndexUsed).toBe(0);
      expect(second.body.keyIndexUsed).toBe(1);
    }
  });

  it('automatically fails over on HTTP 429 and 403 and masks all raw keys in errors', async () => {
    const usedHeaders: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      const key = headers['x-goog-api-key'];
      usedHeaders.push(key);
      if (key === 'AIzaSecretOne123456') {
        return mockJsonResponse(429, { error: { message: 'Quota exceeded' } });
      }
      if (key === 'AIzaSecretTwo123456') {
        return mockJsonResponse(403, { error: { message: 'Forbidden' } });
      }
      return mockJsonResponse(200, VALID_UPSTREAM_RESPONSE);
    });

    const res = await handleProxyPost(
      {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        prompt: 'Extract marksheet',
      },
      'AIzaSecretOne123456,AIzaSecretTwo123456,AIzaSecretThree123456',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    expect(usedHeaders).toEqual([
      'AIzaSecretOne123456',
      'AIzaSecretTwo123456',
      'AIzaSecretThree123456',
    ]);
    if ('keyIndexUsed' in res.body) {
      expect(res.body.keyIndexUsed).toBe(2);
    }

    // Verify error masking when upstream echoes a raw key back in error message
    const leakFetch = vi.fn(async () =>
      mockJsonResponse(400, {
        error: {
          message:
            'API key AIzaSecretOne123456 invalid for url ?key=AIzaSecretTwo123456',
        },
      }),
    );

    const errRes = await handleProxyPost(
      {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        prompt: 'Extract marksheet',
      },
      'AIzaSecretOne123456,AIzaSecretTwo123456',
      { fetchFn: leakFetch as unknown as typeof fetch },
    );

    expect(errRes.status).toBe(400);
    const serialized = JSON.stringify(errRes.body);
    expect(serialized).not.toContain('AIzaSecretOne123456');
    expect(serialized).not.toContain('AIzaSecretTwo123456');
    expect(serialized).toContain('[REDACTED]');
    expect(
      maskSecretsInText('Failed with KEY_ALPHA and ?key=OTHER', ['KEY_ALPHA']),
    ).toBe('Failed with [REDACTED] and ?key=[REDACTED]');
  });

  it('rejects oversized payloads (>10MB), invalid models, and unconfigured server keys', async () => {
    const tooBig = await handleProxyPost(
      { imageBase64: 'AAAA', mimeType: 'image/jpeg', prompt: 'scan' },
      'K1',
      { rawByteLength: MAX_IMAGE_PAYLOAD_BYTES + 1 },
    );
    expect(tooBig.status).toBe(413);

    const badModel = await handleProxyPost(
      {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        prompt: 'scan',
        model: 'gpt-4o',
      },
      'K1',
    );
    expect(badModel.status).toBe(400);

    const noKeys = await handleProxyPost(
      { imageBase64: 'AAAA', mimeType: 'image/jpeg', prompt: 'scan' },
      '',
    );
    expect(noKeys.status).toBe(503);
  });

  it('supports mode: "text" with systemInstruction, temperature, optional responseSchema, and JSON output', async () => {
    let capturedUrl = '';
    let capturedBody: Record<string, unknown> = {};
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedBody = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>;
      return mockJsonResponse(200, {
        candidates: [
          {
            content: {
              parts: [{ text: '{"questions":[{"number":1,"prompt":"Test","answer":"42"}]}' }],
            },
          },
        ],
      });
    });

    const schema = {
      type: 'OBJECT',
      properties: { questions: { type: 'ARRAY' } },
    };

    const res = await handleProxyPost(
      {
        mode: 'text',
        prompt: 'Remix Grade 6 MGP625 questions',
        systemInstruction: 'You are an NIE Maldives maths author.',
        temperature: 0.6,
        responseSchema: schema,
      },
      'AIzaTextKeyOne123456,AIzaTextKeyTwo123456',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    expect(capturedUrl).toContain(
      `models/${DEFAULT_PROXY_MODEL}:generateContent`,
    );
    expect(capturedBody.systemInstruction).toEqual({
      parts: [{ text: 'You are an NIE Maldives maths author.' }],
    });
    expect(capturedBody.contents).toEqual([
      { parts: [{ text: 'Remix Grade 6 MGP625 questions' }] },
    ]);
    expect(capturedBody.generationConfig).toEqual({
      temperature: 0.6,
      responseMimeType: 'application/json',
      responseSchema: schema,
    });
    if ('text' in res.body) {
      expect(res.body.modelUsed).toBe(DEFAULT_PROXY_MODEL);
      expect(res.body.totalKeys).toBe(2);
      expect(JSON.parse(res.body.text)).toEqual({
        questions: [{ number: 1, prompt: 'Test', answer: '42' }],
      });
    }
  });

  it('handles 429/403 failover and secret scrubbing in mode: "text"', async () => {
    const usedKeys: string[] = [];
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = init?.headers as Record<string, string>;
      const key = headers['x-goog-api-key'];
      usedKeys.push(key);
      if (key === 'AIzaTextFailOne111111') {
        return mockJsonResponse(429, { error: { message: 'Rate limit exceeded' } });
      }
      if (key === 'AIzaTextFailTwo222222') {
        return mockJsonResponse(403, { error: { message: 'Permission denied' } });
      }
      return mockJsonResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"questions":[]}' }] } }],
      });
    });

    const okRes = await handleProxyPost(
      { mode: 'text', prompt: 'Remix question 1' },
      'AIzaTextFailOne111111,AIzaTextFailTwo222222,AIzaTextGoodThree333333',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(okRes.status).toBe(200);
    expect(usedKeys).toEqual([
      'AIzaTextFailOne111111',
      'AIzaTextFailTwo222222',
      'AIzaTextGoodThree333333',
    ]);
    if ('keyIndexUsed' in okRes.body) {
      expect(okRes.body.keyIndexUsed).toBe(2);
    }

    // Secret scrubbing when upstream error echoes raw key
    const leakFetch = vi.fn(async () =>
      mockJsonResponse(400, {
        error: {
          message:
            'Key AIzaTextGoodThree333333 failed at ?key=AIzaTextFailOne111111',
        },
      }),
    );

    const errRes = await handleProxyPost(
      { mode: 'text', prompt: 'Remix question 1' },
      'AIzaTextFailOne111111,AIzaTextGoodThree333333',
      { fetchFn: leakFetch as unknown as typeof fetch },
    );

    expect(errRes.status).toBe(400);
    const serialized = JSON.stringify(errRes.body);
    expect(serialized).not.toContain('AIzaTextGoodThree333333');
    expect(serialized).not.toContain('AIzaTextFailOne111111');
    expect(serialized).toContain('[REDACTED]');
  });

  it('validates mode: "text" payload size (256 KB), temperature, model, and defaults', async () => {
    let seenTemp: unknown;
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const parsed = JSON.parse(String(init?.body ?? '{}')) as {
        generationConfig?: { temperature?: number };
      };
      seenTemp = parsed.generationConfig?.temperature;
      return mockJsonResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"questions":[]}' }] } }],
      });
    });

    const defaultTempRes = await handleProxyPost(
      { mode: 'text', prompt: 'Valid prompt' },
      'K1',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );
    expect(defaultTempRes.status).toBe(200);
    expect(seenTemp).toBe(DEFAULT_TEXT_TEMPERATURE);

    const tooLargeByHeader = await handleProxyPost(
      { mode: 'text', prompt: 'Valid prompt' },
      'K1',
      { rawByteLength: MAX_TEXT_PAYLOAD_BYTES + 1 },
    );
    expect(tooLargeByHeader.status).toBe(413);

    const tooLargeSerialized = await handleProxyPost(
      { mode: 'text', prompt: 'x'.repeat(MAX_TEXT_PAYLOAD_BYTES + 100) },
      'K1',
    );
    expect(tooLargeSerialized.status).toBe(413);

    const badMode = await handleProxyPost(
      { mode: 'audio', prompt: 'Valid prompt' },
      'K1',
    );
    expect(badMode.status).toBe(400);

    const badTemp = await handleProxyPost(
      { mode: 'text', prompt: 'Valid prompt', temperature: 3.5 },
      'K1',
    );
    expect(badTemp.status).toBe(400);

    const badModel = await handleProxyPost(
      { mode: 'text', prompt: 'Valid prompt', model: 'claude-3' },
      'K1',
    );
    expect(badModel.status).toBe(400);

    const badSys = await handleProxyPost(
      { mode: 'text', prompt: 'Valid prompt', systemInstruction: 123 },
      'K1',
    );
    expect(badSys.status).toBe(400);
  });

  it('immediately cascades from gemini-helium to gemini-4-hydrogen on HTTP 503 without burning all 5 keys', async () => {
    const calls: Array<{ url: string; key: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = init?.headers as Record<string, string>;
      calls.push({ url, key: headers['x-goog-api-key'] });
      if (url.includes('gemini-helium')) {
        return mockJsonResponse(503, { error: { message: 'High demand' } });
      }
      return mockJsonResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"questions":[{"number":1}]}' }] } }],
      });
    });

    const res = await handleProxyPost(
      { mode: 'text', prompt: 'Remix MGP625' },
      'K1,K2,K3,K4,K5',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    // Only 1 attempt on overloaded gemini-helium + 1 attempt on gemini-4-hydrogen
    expect(calls).toHaveLength(2);
    expect(calls[0].url).toContain('gemini-helium:generateContent');
    expect(calls[1].url).toContain('gemini-4-hydrogen:generateContent');
    if ('usedModel' in res.body) {
      expect(res.body.usedModel).toBe('gemini-4-hydrogen');
      expect(res.body.modelUsed).toBe('gemini-4-hydrogen');
      expect(res.body.fallbackFrom).toBe('gemini-helium');
    }
  });

  it('cascades through gemini-helium (503) -> gemini-4-hydrogen (503) -> gemini-3.8-flash (503) -> gemini-3.5-flash-lite (200)', async () => {
    const triedModels: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      const match = url.match(/models\/([^:]+):generateContent/);
      if (match) triedModels.push(match[1]);
      if (url.includes('gemini-3.5-flash-lite')) {
        return mockJsonResponse(200, VALID_UPSTREAM_RESPONSE);
      }
      return mockJsonResponse(503, { error: { message: 'Overloaded' } });
    });

    const res = await handleProxyPost(
      { imageBase64: 'AAAA', mimeType: 'image/jpeg', prompt: 'Scan marksheet' },
      'K1,K2,K3,K4,K5',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    expect(triedModels).toEqual([
      'gemini-helium',
      'gemini-4-hydrogen',
      'gemini-3.8-flash',
      'gemini-3.5-flash-lite',
    ]);
    if ('usedModel' in res.body) {
      expect(res.body.usedModel).toBe('gemini-3.5-flash-lite');
      expect(res.body.fallbackFrom).toBe('gemini-helium');
    }
  });

  it('cascades to gemini-4-hydrogen when all 5 keys return 429 on gemini-helium, and stops immediately on 400', async () => {
    const calls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calls.push(url);
      if (url.includes('gemini-helium')) {
        return mockJsonResponse(429, { error: { message: 'Quota exhausted' } });
      }
      return mockJsonResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"questions":[]}' }] } }],
      });
    });

    const res = await handleProxyPost(
      { mode: 'text', prompt: 'Remix' },
      'K1,K2,K3,K4,K5',
      { fetchFn: fetchMock as unknown as typeof fetch },
    );

    expect(res.status).toBe(200);
    // 5 keys on gemini-helium + 1 call on gemini-4-hydrogen
    expect(calls).toHaveLength(6);
    expect(calls.slice(0, 5).every((u) => u.includes('gemini-helium'))).toBe(true);
    expect(calls[5]).toContain('gemini-4-hydrogen');
    if ('usedModel' in res.body) {
      expect(res.body.usedModel).toBe('gemini-4-hydrogen');
      expect(res.body.fallbackFrom).toBe('gemini-helium');
    }

    // 400 bad request MUST NOT cascade
    const badReqFetch = vi.fn(async () =>
      mockJsonResponse(400, { error: { message: 'Malformed request' } }),
    );
    const badRes = await handleProxyPost(
      { mode: 'text', prompt: 'Remix' },
      'K1,K2,K3',
      { fetchFn: badReqFetch as unknown as typeof fetch },
    );
    expect(badRes.status).toBe(400);
    expect(badReqFetch).toHaveBeenCalledTimes(1);
  });
});
