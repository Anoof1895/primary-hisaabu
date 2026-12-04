/// <reference types="vitest/config" />
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  handleProxyGet,
  handleProxyPost,
  MAX_IMAGE_PAYLOAD_BYTES,
} from './server/geminiProxy';

function readRequestBody(
  req: IncomingMessage,
  maxBytes: number,
): Promise<{ text: string; byteLength: number; tooLarge: boolean }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let byteLength = 0;
    let tooLarge = false;

    req.on('data', (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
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

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function geminiProxyDevPlugin(env: Record<string, string>): Plugin {
  let warnedLegacyEnv = false;

  const resolveDevServerKeys = (): string | undefined => {
    if (env.GEMINI_API_KEYS && env.GEMINI_API_KEYS.trim().length > 0) {
      return env.GEMINI_API_KEYS;
    }
    if (env.VITE_GEMINI_API_KEYS && env.VITE_GEMINI_API_KEYS.trim().length > 0) {
      if (!warnedLegacyEnv) {
        warnedLegacyEnv = true;
        console.warn(
          '\n[primary-hisaabu] Using legacy VITE_GEMINI_API_KEYS server-side in dev. Rename it to GEMINI_API_KEYS in .env.local so keys are never exposed via Vite client env.\n',
        );
      }
      return env.VITE_GEMINI_API_KEYS;
    }
    return undefined;
  };

  return {
    name: 'primary-hisaabu-gemini-proxy-dev',
    configureServer(server) {
      server.middlewares.use('/api/scan-marksheet', (req, res, next) => {
        const pathname = (req.url ?? '/').split('?')[0];
        if (pathname !== '/' && pathname !== '') {
          next();
          return;
        }

        const keysRaw = resolveDevServerKeys();
        const method = (req.method ?? 'GET').toUpperCase();

        if (method === 'GET') {
          const result = handleProxyGet(keysRaw);
          sendJson(res, result.status, result.body);
          return;
        }

        if (method === 'POST') {
          void (async () => {
            try {
              const { text, byteLength, tooLarge } = await readRequestBody(
                req,
                MAX_IMAGE_PAYLOAD_BYTES + 1024 * 1024,
              );
              if (tooLarge) {
                sendJson(res, 413, {
                  error:
                    'Request payload exceeds the 10 MB limit. Resize the photo and try again.',
                });
                return;
              }
              let parsed: unknown;
              try {
                parsed = JSON.parse(text);
              } catch {
                sendJson(res, 400, { error: 'Invalid JSON request body.' });
                return;
              }
              const result = await handleProxyPost(parsed, keysRaw, {
                rawByteLength: byteLength,
              });
              sendJson(res, result.status, result.body);
            } catch {
              sendJson(res, 500, {
                error: 'Unexpected server proxy error while scanning marksheet.',
              });
            }
          })();
          return;
        }

        res.setHeader('Allow', 'GET, POST');
        sendJson(res, 405, { error: 'Method not allowed.' });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss(), geminiProxyDevPlugin(env)],
    preview: {
      allowedHosts: ['.trycloudflare.com'],
    },
    test: {
      environment: 'jsdom',
      globals: true,
      include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
      setupFiles: ['src/test/setup.ts'],
    },
  };
});
