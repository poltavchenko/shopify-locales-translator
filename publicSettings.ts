// Build-time guard against accidentally embedding a secret in a public slot.
// This classifies configuration only. Supabase Auth separately verifies the user.
export function publicSettings(url = '', key = '') {
  url = url.trim().replace(/\/$/, '');
  key = key.trim();
  if (!url && !key) return { url, key };
  const host = /^https:\/\/([a-z0-9-]+)\.supabase\.co$/.exec(url);
  const invalid = () => new Error('Expected the hosted Supabase URL and a public Supabase key.');
  if (!host) throw invalid();
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return { url, key };
  const parts = key.split('.');
  if (parts.length !== 3 || !parts.every(part => /^[A-Za-z0-9_-]+$/.test(part))) throw invalid();
  try {
    const decode = (globalThis as typeof globalThis & { atob: (value: string) => string }).atob;
    const claims = JSON.parse(decode(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (claims.role !== 'anon' || claims.ref !== host[1]) throw invalid();
  } catch {
    throw invalid();
  }
  return { url, key };
}
