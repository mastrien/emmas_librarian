import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  // In the Stryker sandbox node_modules is a junction to a folder outside the root, so Vite's strict file access
  // refused the pdf.js worker import ("Denied ID ...pdf.worker.min.mjs?url"). The 7 test files that reach it loaded
  // no tests and the dry run still succeeded, which lowered mutation scores without any error (2026-11-28).
  server: { fs: { strict: false } },
  resolve: {
    alias: {
      electron: path.resolve(__dirname, 'node_modules/electron'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.ts'],
    // Its ESM build imports without file extensions, which only Vite resolves (tipUnderWindows.test.tsx).
    server: { deps: { inline: ['react-pdf-highlighter'] } },
    // The CI runners, Windows above all, are slow at disk work while hundreds of files run with coverage: a
    // backup restore (#48), a full library copy and a file rename (#66, #69) passed 5 s there and nowhere else.
    // Locally the default stays, so a test that really became slow still shows.
    testTimeout: process.env.CI ? 20_000 : 5_000,
    exclude: [
      '**/node_modules/**',
      '**/dist/**',
      '**/dist-electron/**',
      '**/dist-mobile/**',
      '**/release/**',
      '**/.stryker-tmp/**',
      // Playwright specs; e2e-tests/__tests__ holds unit tests of the E2E helpers and runs here.
      '**/e2e-tests/*.{spec,test}.js',
      // The phone client's browser specs (npm run test:mobile-e2e).
      '**/mobile/e2e/*.spec.js',
      '**/performance-tests/**',
      '**/.{idea,git,cache,output,temp}/**',
    ],
    coverage: {
      provider: 'v8',
      include: ['adapters/**/*', 'core/**/*', 'src/**/*', 'mobile/src/**/*'],
      exclude: [
        'adapters/**/__tests__/**',
        'core/**/__tests__/**',
        'src/**/__tests__/**',
        'mobile/src/**/__tests__/**',
        // Entry point and the thin wrapper around pdf.js, which needs a real browser canvas (covered by E2E).
        'mobile/src/main.tsx',
        'mobile/src/pdf/pdfDocument.ts',
        'adapters/electron/preload.ts',
        'adapters/electron/main.ts',
        'adapters/electron/types.ts',
        'src/main.tsx',
        'src/vite-env.d.ts',
        // The two evaluation scripts start llama-server with real models on a GPU and run for hours, so what is left in
        // them (main, the files they write, the server) cannot run in a unit test. Every count, check and summary they
        // use lives in runSummary.ts, routingRow.ts and the other tested modules (#195, #201).
        'core/harness/eval/run/runEval.ts',
        'core/harness/eval/decision/runDecisionEval.ts',
      ],
      // Ratchet: floor of measured coverage, raised as coverage improves. Never lower it.
      thresholds: {
        lines: 93,
        branches: 91,
        functions: 89,
        statements: 93,
        'adapters/**/*': {
          lines: 95,
          branches: 91,
          functions: 99,
          statements: 95,
        },
        // The library without a shell (epic #27); it held most of what adapters/electron/ covered before the split.
        'core/**/*': {
          lines: 96,
          branches: 94,
          functions: 99,
          statements: 96,
        },
      },
    },
  },
});
