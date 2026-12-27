import { translatorClient } from './translatorClient';

const client = translatorClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  fetch
);

export const requestCode = client.requestCode;
export const verifyCode = client.verifyCode;
export const translateLocaleData = client.translate;
