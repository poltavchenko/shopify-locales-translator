import { corsHeaders } from '../_shared/cors.ts';
import { translationHandler } from './handler.ts';

Deno.serve(translationHandler({
  projectUrl: Deno.env.get('SUPABASE_URL')?.trim(),
  anonKey: Deno.env.get('SUPABASE_ANON_KEY')?.trim(),
  allowedUsers: Deno.env.get('TRANSLATOR_ALLOWED_USER_IDS'),
  providerKey: Deno.env.get('DEEPL_API_KEY')?.trim(),
}, corsHeaders, fetch));
