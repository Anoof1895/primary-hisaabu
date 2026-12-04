import { handleProxyGet, handleProxyPost } from '../server/geminiProxy';

interface VercelLikeRequest {
  method?: string;
  body?: unknown;
}

interface VercelLikeResponse {
  status: (code: number) => VercelLikeResponse;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

export default async function handler(
  req: VercelLikeRequest,
  res: VercelLikeResponse,
): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');

  const keysRaw = process.env.GEMINI_API_KEYS;
  const method = (req.method ?? 'GET').toUpperCase();

  if (method === 'GET') {
    const result = handleProxyGet(keysRaw);
    res.status(result.status).json(result.body);
    return;
  }

  if (method === 'POST') {
    let parsedBody: unknown = req.body;
    let rawByteLength: number | undefined;

    if (typeof parsedBody === 'string') {
      rawByteLength = Buffer.byteLength(parsedBody, 'utf8');
      try {
        parsedBody = JSON.parse(parsedBody);
      } catch {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
    } else if (Buffer.isBuffer(parsedBody)) {
      rawByteLength = parsedBody.byteLength;
      try {
        parsedBody = JSON.parse(parsedBody.toString('utf8'));
      } catch {
        res.status(400).json({ error: 'Invalid JSON request body.' });
        return;
      }
    }

    const result = await handleProxyPost(parsedBody, keysRaw, {
      rawByteLength,
    });
    res.status(result.status).json(result.body);
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  res.status(405).json({ error: 'Method not allowed.' });
}
