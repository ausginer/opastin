import { defineConfig, type UserConfig } from 'tsdown';

const config: UserConfig = defineConfig({
  entry: ['src/index.ts', 'src/generated.ts', 'src/jsx-runtime.ts'],
  platform: 'neutral',
  dts: true,
  format: 'esm',
  sourcemap: true,
  target: 'esnext',
  outDir: '.',
  fixedExtension: false,
  // The output directory is the package itself.
  clean: false,
  unbundle: true,
});

export default config;
