// No imported SDK and no provider probe. Only approved signed-in users can spend quota.
export type Settings = {
  projectUrl?: string;
  anonKey?: string;
  allowedUsers?: string;
  providerKey?: string;
};

const allowedLanguages = new Set(['FR', 'DE', 'ES', 'IT', 'NL', 'PL', 'PT', 'RU']);
const keepAsIs = new Set(['Add to cart', 'Checkout', 'SKU', 'cart', 'Cart']);
const maxRequest = 96 * 1024;
const maxBatch = 50;
const utf8 = new TextEncoder();
const userId = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

async function parseBody(req: Request): Promise<unknown> {
  if (Number(req.headers.get('content-length')) > maxRequest) throw new RangeError();
  const stream = req.body?.getReader();
  if (!stream) throw new SyntaxError();
  const bytes = new Uint8Array(maxRequest);
  let length = 0;
  try {
    while (true) {
      const { done, value } = await stream.read();
      if (done) break;
      if (length + value.byteLength > maxRequest) {
        await stream.cancel();
        throw new RangeError();
      }
      bytes.set(value, length);
      length += value.byteLength;
    }
  } finally {
    stream.releaseLock();
  }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
}

function mask(text: string) {
  const values: string[] = [];
  const reserved = new Set(text.match(/__LOCALE_VAR_\d+_/g) ?? []);
  let sequence = 0;
  while (reserved.has('__LOCALE_VAR_' + sequence + '_')) sequence++;
  const prefix = '__LOCALE_VAR_' + sequence + '_';
  const masked = text.replace(/{{[^{}]*}}/g, (value) => {
    const index = values.push(value) - 1;
    return prefix + index + '__';
  });
  return { masked, restore(translated: string) {
    const seen = new Set<number>();
    const result = translated.replace(new RegExp(prefix + '(\\d+)__', 'g'), (_token, n: string) => {
      const i = Number(n);
      if (seen.has(i) || i >= values.length) throw new Error();
      seen.add(i);
      return values[i];
    });
    if (seen.size !== values.length) throw new Error();
    return result;
  } };
}

export function translationHandler(settings: Settings, cors: Record<string, string>, send: typeof fetch) {
  const project = settings.projectUrl?.replace(/\/$/, '');
  const permitted = new Set((settings.allowedUsers ?? '').split(',').map(id => id.trim().toLowerCase()).filter(Boolean));
  const { anonKey, providerKey } = settings;
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
  const denied = () => json(401, { error: 'Sign in required' });
  const unavailable = () => json(503, { error: 'Translation service unavailable' });

  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });
    if (!project || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(project) ||
        !anonKey || !providerKey || !permitted.size || !Array.from(permitted).every(id => userId.test(id))) {
      return unavailable();
    }
    const token = req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i)?.[1];
    if (!token || token === anonKey || token.length > 8192) return denied();
    if (req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return json(415, { error: 'JSON required' });
    }

    // Only Supabase Auth can establish the caller identity. Never trust a request field or a decoded claim.
    try {
      const check = await send(project + '/auth/v1/user', {
        headers: { apikey: anonKey, Authorization: 'Bearer ' + token },
        redirect: 'error', signal: AbortSignal.timeout(5000),
      });
      if (!check.ok) return check.status >= 500 ? unavailable() : denied();
      const user: unknown = await check.json();
      if (!record(user) || typeof user.id !== 'string' || user.is_anonymous !== false ||
          user.role !== 'authenticated' || !permitted.has(user.id.toLowerCase())) {
        return json(403, { error: 'Translation access not granted' });
      }
    } catch {
      return unavailable();
    }

    let body: unknown;
    try {
      body = await parseBody(req);
    } catch (failure) {
      return json(failure instanceof RangeError ? 413 : 400, { error: 'Invalid or oversized request' });
    }
    if (!record(body) || !record(body.sourceData) || typeof body.targetLang !== 'string' ||
        !allowedLanguages.has(body.targetLang.toUpperCase())) return json(400, { error: 'Invalid translation request' });
    const entries = Object.entries(body.sourceData);
    if (!entries.length || entries.length > maxBatch) return json(400, { error: 'Expected 1 to 50 entries' });

    const out: Record<string, string> = Object.create(null);
    const pending: Array<ReturnType<typeof mask> & { key: string }> = [];
    for (const [key, value] of entries) {
      if (!key || typeof value !== 'string' || /(^|\.)(__proto__|constructor|prototype)(\.|$)/.test(key)) {
        return json(400, { error: 'Invalid locale entry' });
      }
      out[key] = value;
      if (value.trim() && !keepAsIs.has(value)) pending.push({ key, ...mask(value) });
    }
    if (!pending.length) return json(200, out);
    const data = JSON.stringify({ text: pending.map(item => item.masked), target_lang: body.targetLang.toUpperCase() });
    if (utf8.encode(data).byteLength > 120 * 1024) return json(413, { error: 'Batch too large' });
    const endpoint = providerKey.endsWith(':fx')
      ? 'https://api-free.deepl.com/v2/translate'
      : 'https://api.deepl.com/v2/translate';
    try {
      const reply = await send(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
        headers: { Authorization: 'DeepL-Auth-Key ' + providerKey, 'Content-Type': 'application/json' },
        body: data,
      });
      if (reply.status === 429 || reply.status === 456) return json(429, { error: 'Translation limit reached' });
      if (!reply.ok) throw new Error();
      const payload: unknown = await reply.json();
      if (!record(payload) || !Array.isArray(payload.translations) ||
          payload.translations.length !== pending.length) throw new Error();
      for (const [i, item] of pending.entries()) {
        const translated: unknown = payload.translations[i];
        if (!record(translated) || typeof translated.text !== 'string' || !translated.text.trim()) throw new Error();
        out[item.key] = item.restore(translated.text);
      }
      return json(200, out);
    } catch {
      // No automatic replay of chargeable calls. No provider body or exception reaches the client.
      return json(502, { error: 'Translation failed' });
    }
  };
}
