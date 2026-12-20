import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SCANNER_MODEL,
  fetchProxyStatus,
  normalizeScannedMarksheet,
  parseApiKeysInput,
  PRESET_SCANNER_MODELS,
  resetKeyRotationIndex,
  resolveActiveKeyPool,
  scanMarksheetViaProxy,
  scanMarksheetWithGemini,
} from './marksheetScanner';

function mockJsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

const VALID_GEMINI_PAYLOAD = {
  candidates: [
    {
      content: {
        parts: [
          {
            text: JSON.stringify({
              title: 'Mental Maths',
              className: '4B',
              tests: [
                { label: '1', maxMarks: 10 },
                { label: '2', maxMarks: 10 },
              ],
              students: [
                { rollNo: 1, name: 'Aishath Zoya', scores: [9, null] },
                { rollNo: 2, name: 'Ahmed Rayaan', scores: [12, 8] },
              ],
              flaggedCells: [
                {
                  studentIndex: 1,
                  testIndex: 0,
                  rawText: '12',
                  reason: 'Score exceeds max marks (10)',
                },
              ],
            }),
          },
        ],
      },
    },
  ],
};

describe('marksheetScanner', () => {
  beforeEach(() => {
    resetKeyRotationIndex();
  });

  it('parses multiline/comma key pools, resolves browser-only BYOK pool, and defaults to gemini-helium', () => {
    expect(DEFAULT_SCANNER_MODEL).toBe('gemini-helium');
    expect(PRESET_SCANNER_MODELS[0]).toBe('gemini-helium');
    expect(PRESET_SCANNER_MODELS).toContain('gemini-4-hydrogen');
    expect(parseApiKeysInput('key1\nkey2, key3\nkey1\n  ')).toEqual([
      'key1',
      'key2',
      'key3',
    ]);

    expect(
      resolveActiveKeyPool({ apiKeys: [], model: DEFAULT_SCANNER_MODEL }),
    ).toEqual({
      keys: [],
      source: 'none',
    });

    expect(
      resolveActiveKeyPool({
        apiKeys: ['browserKey1'],
        model: DEFAULT_SCANNER_MODEL,
      }),
    ).toEqual({
      keys: ['browserKey1'],
      source: 'browser',
    });
  });

  it('auto-detects GET /api/scan-marksheet proxy status and routes scans through POST /api/scan-marksheet', async () => {
    const okFetch = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        configured: true,
        keyCount: 5,
        defaultModel: 'gemini-helium',
      }),
    }));

    const status = await fetchProxyStatus(okFetch as unknown as typeof fetch);
    expect(status).toEqual({
      configured: true,
      keyCount: 5,
      defaultModel: 'gemini-helium',
    });

    const missingFetch = vi.fn(async () => mockJsonResponse(404, {}));
    const missingStatus = await fetchProxyStatus(
      missingFetch as unknown as typeof fetch,
    );
    expect(missingStatus.configured).toBe(false);
    expect(missingStatus.keyCount).toBe(0);

    const postFetch = vi.fn(async () =>
      mockJsonResponse(200, {
        text: VALID_GEMINI_PAYLOAD.candidates[0].content.parts[0].text,
        modelUsed: 'gemini-helium',
        keyIndexUsed: 2,
        totalKeys: 5,
      }),
    );

    const draft = await scanMarksheetViaProxy({
      imageBase64: 'AAA',
      mimeType: 'image/jpeg',
      fetchFn: postFetch as unknown as typeof fetch,
    });
    expect(postFetch).toHaveBeenCalledWith(
      '/api/scan-marksheet',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(draft.keyIndexUsed).toBe(2);
    expect(draft.students).toHaveLength(2);
  });

  it('rotates round-robin across keys on consecutive scans', async () => {
    const calledUrls: string[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      calledUrls.push(String(input));
      return mockJsonResponse(200, VALID_GEMINI_PAYLOAD);
    });

    const first = await scanMarksheetWithGemini({
      imageBase64: 'AAA',
      mimeType: 'image/jpeg',
      apiKeys: ['KEY_1', 'KEY_2', 'KEY_3'],
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    const second = await scanMarksheetWithGemini({
      imageBase64: 'BBB',
      mimeType: 'image/jpeg',
      apiKeys: ['KEY_1', 'KEY_2', 'KEY_3'],
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(first.keyIndexUsed).toBe(0);
    expect(second.keyIndexUsed).toBe(1);
    expect(calledUrls[0]).toContain('gemini-helium:generateContent?key=KEY_1');
    expect(calledUrls[1]).toContain('gemini-helium:generateContent?key=KEY_2');
  });

  it('automatically fails over to Key 2 when Key 1 returns HTTP 429', async () => {
    const calledUrls: string[] = [];
    const progressEvents: string[] = [];

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      calledUrls.push(url);
      if (url.includes('key=KEY_1')) {
        return mockJsonResponse(429, { error: { message: 'Quota exceeded' } });
      }
      return mockJsonResponse(200, VALID_GEMINI_PAYLOAD);
    });

    const result = await scanMarksheetWithGemini({
      imageBase64: 'IMG_DATA',
      mimeType: 'image/jpeg',
      apiKeys: ['KEY_1', 'KEY_2'],
      fetchFn: fetchMock as unknown as typeof fetch,
      onProgress: (u) => progressEvents.push(u.phase),
    });

    expect(calledUrls).toHaveLength(2);
    expect(calledUrls[0]).toContain('key=KEY_1');
    expect(calledUrls[1]).toContain('key=KEY_2');
    expect(result.keyIndexUsed).toBe(1);
    expect(result.students).toHaveLength(2);
    expect(result.students[0].scores['t-2']).toBeNull();
    expect(result.students[1].flagged?.['t-1']).toContain('Score exceeds max marks');
    expect(progressEvents).toContain('failover');
  });

  it('cascades across fallback models on 503 and returns a clear error when all keys & fallback models return 429', async () => {
    const overloadUrls: string[] = [];
    const overloadFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      overloadUrls.push(url);
      if (url.includes('gemini-helium')) {
        return mockJsonResponse(503, { error: { message: 'Model overloaded' } });
      }
      return mockJsonResponse(200, VALID_GEMINI_PAYLOAD);
    });

    const cascaded = await scanMarksheetWithGemini({
      imageBase64: 'IMG_DATA',
      mimeType: 'image/jpeg',
      apiKeys: ['KEY_1', 'KEY_2', 'KEY_3'],
      fetchFn: overloadFetch as unknown as typeof fetch,
    });
    expect(overloadUrls).toHaveLength(2);
    expect(cascaded.modelUsed).toBe('gemini-4-hydrogen');
    expect(cascaded.fallbackFrom).toBe('gemini-helium');

    const fetchMock = vi.fn(async () =>
      mockJsonResponse(429, { error: { message: 'Resource exhausted' } }),
    );

    await expect(
      scanMarksheetWithGemini({
        imageBase64: 'IMG_DATA',
        mimeType: 'image/jpeg',
        apiKeys: ['KEY_1', 'KEY_2', 'KEY_3'],
        fetchFn: fetchMock as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/All 3 configured Gemini API keys failed/i);

    // 3 keys × 4 models in fallback chain (gemini-helium -> gemini-4-hydrogen -> gemini-3.8-flash -> gemini-3.5-flash-lite)
    expect(fetchMock).toHaveBeenCalledTimes(12);
  });

  it('normalizes dash absences and automatically flags unflagged out-of-range scores', () => {
    const draft = normalizeScannedMarksheet(
      {
        title: 'Mental Maths',
        className: '5A',
        tests: [{ label: '1', maxMarks: 10 }],
        students: [
          { rollNo: 1, name: 'Mariyam', scores: ['-'] },
          { rollNo: 2, name: 'Hassan', scores: [15] },
        ],
        flaggedCells: [],
      },
      { modelUsed: 'gemini-helium', keyIndexUsed: 0 },
    );

    expect(draft.grade).toBe(5);
    expect(draft.students[0].scores['t-1']).toBeNull();
    expect(draft.students[1].scores['t-1']).toBe(15);
    expect(draft.students[1].flagged?.['t-1']).toMatch(/exceeds max marks \(10\)/i);
  });
});
