// Pass only the project's public configuration here. No session is persisted.
export function translatorClient(projectUrl: string, publicKey: string, send: typeof fetch) {
  const url = projectUrl?.trim().replace(/\/$/, '');
  const apikey = publicKey?.trim();
  const fail = 'Sign-in unavailable. Check your code or contact the project owner.';

  async function post(path: string, payload: unknown, accessToken?: string) {
    if (!url || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url) || !apikey || apikey.startsWith('sb_secret_')) {
      throw new Error('Public Supabase configuration is missing or invalid.');
    }
    const headers: Record<string, string> = { apikey, 'Content-Type': 'application/json' };
    if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
    const r = await send(url + path, {
      method: 'POST', body: JSON.stringify(payload), headers, credentials: 'omit',
      cache: 'no-store', referrerPolicy: 'no-referrer', redirect: 'error', signal: AbortSignal.timeout(30000),
    }).catch(() => { throw new Error('Connection unavailable. Check your network before retrying.'); });
    if (r.ok) return r;
    if (r.status === 429) throw new Error('Request limit reached. Try again later.');
    if (path.startsWith('/auth/')) throw new Error(fail);
    if (r.status === 401) throw new Error('Your session expired. Sign in again.');
    if (r.status === 403) throw new Error('This account does not have permission to translate.');
    if (r.status === 413) throw new Error('This translation batch is too large.');
    throw new Error('Translation is unavailable. No request was retried.');
  }

  return {
    async requestCode(email: string) {
      await post('/auth/v1/otp', { email: email.trim(), create_user: false });
    },
    async verifyCode(email: string, code: string): Promise<string> {
      const r = await post('/auth/v1/verify', { email: email.trim(), token: code.trim(), type: 'email' });
      const data = await r.json().catch(() => null);
      if (typeof data?.access_token !== 'string' || !data.access_token || data.user?.is_anonymous !== false) {
        throw new Error(fail);
      }
      return data.access_token;
    },
    async translate(data: Record<string, string>, lang: string, token: string) {
      if (!token || token === apikey) throw new Error('Sign in before translating.');
      const result: Record<string, string> = Object.create(null);
      const encoder = new TextEncoder();
      const entries = Object.entries(data);
      // Keep requests below the Edge Function limit and never retry a billed request automatically.
      for (let start = 0; start < entries.length;) {
        let end = Math.min(start + 50, entries.length);
        let chunk;
        while (true) {
          chunk = { sourceData: Object.fromEntries(entries.slice(start, end)), targetLang: lang };
          if (encoder.encode(JSON.stringify(chunk)).byteLength <= 96 * 1024) break;
          if (end === start + 1) throw new Error('A single locale entry is too large to translate.');
          end = start + Math.floor((end - start) / 2);
        }
        const response = await post('/functions/v1/translate', chunk, token);
        const output = await response.json().catch(() => null);
        const keys = Object.keys(chunk.sourceData);
        if (!output || typeof output !== 'object' || Array.isArray(output) || Object.keys(output).length !== keys.length ||
            keys.some(k => !Object.prototype.hasOwnProperty.call(output, k) || typeof output[k] !== 'string')) {
          throw new Error('The translation service returned an incomplete result.');
        }
        for (const key of keys) result[key] = output[key];
        start = end;
      }
      return result;
    },
  };
}
