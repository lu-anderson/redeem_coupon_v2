/// <reference types="vitest/config" />
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { FIREBASE_ENV_VARS, missingFirebaseEnvVars, readFirebaseWebConfig } from './config/firebaseEnv';

const META_PIXEL_NOSCRIPT_MARKER = '<!-- meta-pixel-noscript -->';

/**
 * Replaces the `<!-- meta-pixel-noscript -->` marker in index.html with the Meta
 * Pixel noscript image fallback when VITE_META_PIXEL_ID is a numeric ID.
 * Only the noscript fallback goes into the static HTML; the JS pixel is loaded
 * by the /baixar page so other routes do not load Meta scripts.
 */
function metaPixelNoscriptPlugin(pixelId: string | undefined): Plugin {
  const id = (pixelId ?? '').trim();
  const valid = /^\d{5,20}$/.test(id);
  const fallback = valid
    ? `<noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${id}&ev=PageView&noscript=1" /></noscript>`
    : '';
  return {
    name: 'meta-pixel-noscript',
    transformIndexHtml(html) {
      return html.replace(META_PIXEL_NOSCRIPT_MARKER, fallback);
    },
  };
}

export default defineConfig(({ command, mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    // Optional client vars. They are not part of the required Firebase build check.
    const OPTIONAL_CLIENT_ENV_VARS = ['VITE_APPLE_PROVIDER_TOKEN', 'VITE_META_PIXEL_ID'] as const;
    // Shell exports must count even if loadEnv only read files. Vite also
    // inlines these VITE_* values into import.meta.env for the client bundle.
    // VITE_FIREBASE_MEASUREMENT_ID is optional (listed in FIREBASE_ENV_VARS)
    // and must not fail the build when it is empty.
    for (const name of [...FIREBASE_ENV_VARS, ...OPTIONAL_CLIENT_ENV_VARS]) {
      const fromProcess = process.env[name];
      if (typeof fromProcess === 'string' && fromProcess.trim() !== '') {
        env[name] = fromProcess;
      }
    }

    if (command === 'build') {
      const missing = missingFirebaseEnvVars(readFirebaseWebConfig(env));
      if (missing.length > 0) {
        throw new Error(
          `Cannot build without Firebase config. Missing environment variable(s): ${missing.join(', ')}. ` +
          `Add them to .env.${mode} (gitignored) or export them before building. ` +
          `Use yarn build:dev, yarn build:staging, or yarn build:prod so the matching env file is loaded.`,
        );
      }
    }

    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), metaPixelNoscriptPlugin(env.VITE_META_PIXEL_ID)],
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      },
      test: {
        environment: 'jsdom',
        setupFiles: './test/setup.ts',
      },
    };
});
