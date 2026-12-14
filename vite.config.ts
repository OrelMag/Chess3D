import { defineConfig } from 'vitest/config'

// Vitest loads itself twice when Windows hands it a lower-case drive letter.
if (process.platform === 'win32') process.chdir(process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase()))

export default defineConfig({
  base: './', // works at any path, so the repository can have any name
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  worker: { format: 'es' },
})
