import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  handleProxyGet,
  handleProxyPost,
  MAX_IMAGE_PAYLOAD_BYTES,
} from '../server/geminiProxy.js';

type VercelIncomingMessage = IncomingMessage & {
  body?: unknown;
};

const MAX_RAW_BODY_BYTES = MAX_IMAGE_PAYLOAD_BYTES + 1024 * 1024;

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function readRequestBody(
  req: IncomingMessage,
  maxBytes: number,
): Promise<{ text: string; byteLength: number; tooLarge: boolean }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let byteLength = 0;
    let tooLarge = false;

    req.on('data', (chunk: Buffer | string) => {
      const buf =
        typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
      byteLength += buf.byteLength;
      if (byteLength > maxBytes) {
        tooLarge = true;
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (tooLarge) {
        resolve({ text: '', byteLength, tooLarge: true });
        return;
      }
      resolve({
        text: Buffer.concat(chunks).toString('utf8'),
        byteLength,
        tooLarge: false,
      });
    });

    req.on('error', reject);
  });
}

export default async function handler(
  req: VercelIncomingMessage,
  res: ServerResponse,
): Promise<void> {
  const keysRaw = process.env.GEMINI_API_KEYS;
  const method = (req.method ?? 'GET').toUpperCase();

  if (method === 'GET') {
    const result = handleProxyGet(keysRaw);
    sendJson(res, result.status, result.body);
    return;
  }

  if (method === 'POST') {
    try {
      let parsedBody: unknown = req.body;
      let rawByteLength: number | undefined;

      if (typeof parsedBody === 'string') {
        rawByteLength = Buffer.byteLength(parsedBody, 'utf8');
        if (rawByteLength > MAX_RAW_BODY_BYTES) {
          sendJson(res, 413, {
            error:
              'Request payload exceeds the 10 MB limit. Resize the photo and try again.',
          });
          return;
        }
        try {
          parsedBody = JSON.parse(parsedBody);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body.' });
          return;
        }
      } else if (Buffer.isBuffer(parsedBody)) {
        rawByteLength = parsedBody.byteLength;
        if (rawByteLength > MAX_RAW_BODY_BYTES) {
          sendJson(res, 413, {
            error:
              'Request payload exceeds the 10 MB limit. Resize the photo and try again.',
          });
          return;
        }
        try {
          parsedBody = JSON.parse(parsedBody.toString('utf8'));
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body.' });
          return;
        }
      } else if (parsedBody === undefined) {
        const { text, byteLength, tooLarge } = await readRequestBody(
          req,
          MAX_RAW_BODY_BYTES,
        );
        if (tooLarge) {
          sendJson(res, 413, {
            error:
              'Request payload exceeds the 10 MB limit. Resize the photo and try again.',
          });
          return;
        }
        rawByteLength = byteLength;
        try {
          parsedBody = JSON.parse(text);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body.' });
          return;
        }
      }

      const result = await handleProxyPost(parsedBody, keysRaw, {
        rawByteLength,
      });
      sendJson(res, result.status, result.body);
      return;
    } catch {
      sendJson(res, 500, {
        error: 'Unexpected server proxy error while scanning marksheet.',
      });
      return;
    }
  }

  res.setHeader('Allow', 'GET, POST');
  sendJson(res, 405, { error: 'Method not allowed.' });
}
