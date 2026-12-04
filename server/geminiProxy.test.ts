import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PROXY_MODEL,
  handleProxyGet,
  handleProxyPost,
  maskSecretsInText,
  MAX_IMAGE_PAYLOAD_BYTES,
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
        defaultModel: 'gemini-4-hydrogen',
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
});
