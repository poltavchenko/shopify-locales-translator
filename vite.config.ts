import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { publicSettings } from './publicSettings';

export default defineConfig(({ mode }) => {
  // Avoid prefix matches that would also publish other, similarly named settings.
  const env = loadEnv(mode, '.', 'VITE_SUPABASE_');
  const { url, key } = publicSettings(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY);
  return {
    plugins: [react()],
    envPrefix: [],
    define: {
      'import.meta.env.VITE_SUPABASE_URL': JSON.stringify(url),
      'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify(key),
    },
    optimizeDeps: { exclude: ['lucide-react'] },
  };
});
