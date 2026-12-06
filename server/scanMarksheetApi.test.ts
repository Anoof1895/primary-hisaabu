import type { IncomingMessage, ServerResponse } from 'node:http';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import handler from '../api/scan-marksheet.js';
import { resetProxyKeyRotationIndex } from './geminiProxy.js';

interface MockResponseState {
  statusCode: number;
  headers: Record<string, string>;
  bodyText: string;
}

function createMockResponse(): {
  res: ServerResponse;
  state: MockResponseState;
} {
  const state: MockResponseState = {
    statusCode: 200,
    headers: {},
    bodyText: '',
  };

  const res = {
    get statusCode() {
      return state.statusCode;
    },
    set statusCode(code: number) {
      state.statusCode = code;
    },
    setHeader(name: string, value: string | number | readonly string[]) {
      state.headers[name.toLowerCase()] = Array.isArray(value)
        ? value.join(', ')
        : String(value);
      return res;
    },
    end(chunk?: string | Buffer) {
      if (chunk !== undefined) {
        state.bodyText += Buffer.isBuffer(chunk) ? chunk.toString('utf8') : chunk;
      }
      return res;
    },
  } as unknown as ServerResponse;

  return { res, state };
}

function createStreamRequest(
  method: string,
  chunks: string[],
): IncomingMessage {
  const stream = Readable.from(chunks) as unknown as IncomingMessage;
  stream.method = method;
  return stream;
}

describe('api/scan-marksheet Vercel handler', () => {
  const originalEnvKeys = process.env.GEMINI_API_KEYS;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    resetProxyKeyRotationIndex();
  });

  afterEach(() => {
    if (originalEnvKeys === undefined) {
      delete process.env.GEMINI_API_KEYS;
    } else {
      process.env.GEMINI_API_KEYS = originalEnvKeys;
    }
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('handles GET and reads process.env.GEMINI_API_KEYS without exposing keys', async () => {
    process.env.GEMINI_API_KEYS = 'AIzaTestKeyOne123456,AIzaTestKeyTwo123456';
    const { res, state } = createMockResponse();
    const req = { method: 'GET' } as IncomingMessage;

    await handler(req, res);

    expect(state.statusCode).toBe(200);
    expect(state.headers['content-type']).toContain('application/json');
    expect(state.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(state.bodyText)).toEqual({
      configured: true,
      keyCount: 2,
      defaultModel: 'gemini-4-hydrogen',
    });
    expect(state.bodyText).not.toContain('AIzaTestKeyOne123456');
  });

  it('handles POST with pre-parsed req.body (Vercel auto-parsed JSON)', async () => {
    process.env.GEMINI_API_KEYS = 'AIzaTestKeyOne123456';
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: '{"title":"Term 1","students":[]}' }],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const { res, state } = createMockResponse();
    const req = {
      method: 'POST',
      body: {
        imageBase64: 'AAAA',
        mimeType: 'image/jpeg',
        prompt: 'Extract marksheet JSON',
      },
    } as unknown as IncomingMessage & { body?: unknown };

    await handler(req, res);

    expect(state.statusCode).toBe(200);
    expect(state.headers['content-type']).toContain('application/json');
    expect(JSON.parse(state.bodyText)).toEqual({
      text: '{"title":"Term 1","students":[]}',
      modelUsed: 'gemini-4-hydrogen',
      usedModel: 'gemini-4-hydrogen',
      keyIndexUsed: 0,
      totalKeys: 1,
    });
  });

  it('handles POST with raw JSON stream when req.body is undefined', async () => {
    process.env.GEMINI_API_KEYS = 'AIzaStreamKey123456';
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: '{"title":"Streamed","students":[]}' }],
            },
          },
        ],
      }),
    })) as unknown as typeof fetch;

    const payload = JSON.stringify({
      imageBase64: 'BBBB',
      mimeType: 'image/png',
      prompt: 'Extract streamed marksheet',
    });
    const req = createStreamRequest('POST', [
      payload.slice(0, 20),
      payload.slice(20),
    ]);
    const { res, state } = createMockResponse();

    await handler(req, res);

    expect(state.statusCode).toBe(200);
    expect(JSON.parse(state.bodyText)).toEqual({
      text: '{"title":"Streamed","students":[]}',
      modelUsed: 'gemini-4-hydrogen',
      usedModel: 'gemini-4-hydrogen',
      keyIndexUsed: 0,
      totalKeys: 1,
    });
  });

  it('returns 400 on invalid JSON stream and 405 on unsupported methods', async () => {
    process.env.GEMINI_API_KEYS = 'AIzaTestKey123456';

    const badReq = createStreamRequest('POST', ['{not valid json']);
    const badRes = createMockResponse();
    await handler(badReq, badRes.res);
    expect(badRes.state.statusCode).toBe(400);
    expect(JSON.parse(badRes.state.bodyText)).toEqual({
      error: 'Invalid JSON request body.',
    });

    const delReq = { method: 'DELETE' } as IncomingMessage;
    const delRes = createMockResponse();
    await handler(delReq, delRes.res);
    expect(delRes.state.statusCode).toBe(405);
    expect(delRes.state.headers['allow']).toBe('GET, POST');
  });
});
