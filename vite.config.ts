import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

import vercel from './vercel.json' with { type: 'json' };

// Never add `define` entries or VITE_-prefixed variables for secrets: both are inlined into the
// public bundle. The OpenRouter key is read only by the api/ functions on the server.
export default defineConfig({
  server: {
    port: 3000,
  },
  preview: {
    // The same headers as in production, so the browser tests run under the real content policy.
    headers: Object.fromEntries(vercel.headers.flatMap((rule) => rule.headers).map(({ key, value }) => [key, value])),
  },
  plugins: [react()],
});
