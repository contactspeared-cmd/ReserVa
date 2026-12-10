import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');

  // The API client silently falls back to localhost, which is wrong in production.
  if (mode === 'production' && !env.VITE_API_URL) {
    const message =
      'VITE_API_URL is not set: this production build would call http://localhost:5000/api.';
    if (process.env.VERCEL) throw new Error(message);
    console.warn(`[vite] WARNING - ${message}`);
  }

  return {
    plugins: [
      react(),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      host: '0.0.0.0',
    },
  };
});
