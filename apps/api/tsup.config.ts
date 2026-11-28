import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: 'esm',
  platform: 'node',
  target: 'node22',
  clean: true,
  sourcemap: true,
  // Os pacotes do workspace exportam TypeScript; entram no bundle.
  noExternal: [/^@taskflow\//],
});
