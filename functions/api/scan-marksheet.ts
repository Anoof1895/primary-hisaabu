import { handleProxyGet, handleProxyPost } from '../../server/geminiProxy';

interface PagesFunctionContext {
  request: Request;
  env: {
    GEMINI_API_KEYS?: string;
  };
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestGet(
  context: PagesFunctionContext,
): Promise<Response> {
  const result = handleProxyGet(context.env.GEMINI_API_KEYS);
  return jsonResponse(result.body, result.status);
}

export async function onRequestPost(
  context: PagesFunctionContext,
): Promise<Response> {
  let rawText: string;
  try {
    rawText = await context.request.text();
  } catch {
    return jsonResponse({ error: 'Failed to read request body.' }, 400);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawByteLength = new TextEncoder().encode(rawText).byteLength;
  const result = await handleProxyPost(parsed, context.env.GEMINI_API_KEYS, {
    rawByteLength,
  });
  return jsonResponse(result.body, result.status);
}
