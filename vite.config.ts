import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  build: isSsrBuild ? { copyPublicDir: false } : { chunkSizeWarningLimit: 800 },
  test: { include: ['tests/**/*.test.ts'] },
}));
