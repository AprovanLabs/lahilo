import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

function commit() {
  if (process.env.LAHILO_COMMIT) return process.env.LAHILO_COMMIT.trim();
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    // Built outside a git checkout, as in the container image.
    return 'unknown';
  }
}

/** Lets whoever hosts the site confirm which commit is live. */
const version = (): Plugin => ({
  name: 'lahilo-version',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ commit: commit() }) });
  },
});

export default defineConfig(({ isSsrBuild }) => ({
  plugins: isSsrBuild ? [react()] : [react(), version()],
  build: isSsrBuild ? { copyPublicDir: false } : {},
  test: { include: ['tests/**/*.test.ts'] },
}));
