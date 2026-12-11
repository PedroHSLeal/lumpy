import { fileURLToPath } from 'node:url';
import { mergeConfig, defineConfig, configDefaults } from 'vitest/config';
import viteConfig from './vite.config';

export default mergeConfig(
  viteConfig({ mode: "", command: "serve" }),
  defineConfig({
    test: {
      environment: 'happy-dom',
      // playground suites are node:test (run with `node --test playground/<x>/tests/`), not vitest
      exclude: [...configDefaults.exclude, 'e2e/**', 'playground/**'],
      root: fileURLToPath(new URL('./', import.meta.url)),
    },
  }),
)
