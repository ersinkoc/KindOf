import esbuild from 'rollup-plugin-esbuild';
import dts from 'rollup-plugin-dts';
import { defineConfig } from 'rollup';

// One build per format with all entry points, so code shared by the root and the
// subpath entries (`/guards`, `/converters`, `/validators`) lives in shared chunks:
// every entry then uses the same module instances (same functions, same cache state).
const input = {
  index: 'src/index.ts',
  'guards/index': 'src/guards/index.ts',
  'converters/index': 'src/converters/index.ts',
  'validators/index': 'src/validators/index.ts',
};

const declarationInputs = Object.values(input);

const plugins = [
  esbuild({
    target: 'es2020',
    minify: false,
    sourcemap: true,
  }),
];

const umdPlugins = (minify) => [
  esbuild({
    target: 'es2015',
    minify,
    sourcemap: true,
  }),
];

export default defineConfig([
  // ESM
  {
    input,
    output: {
      dir: 'dist',
      format: 'es',
      sourcemap: true,
      entryFileNames: '[name].mjs',
      chunkFileNames: 'chunks/[name]-[hash].mjs',
    },
    plugins,
  },
  // CommonJS
  {
    input,
    output: {
      dir: 'dist',
      format: 'cjs',
      sourcemap: true,
      exports: 'named',
      entryFileNames: '[name].cjs',
      chunkFileNames: 'chunks/[name]-[hash].cjs',
    },
    plugins,
  },
  // UMD builds for script tags (global `kindOf` is the module namespace: kindOf.kindOf(value))
  ...[false, true].map((minify) => ({
    input: 'src/index.ts',
    output: {
      file: minify ? 'dist/kindof.umd.min.js' : 'dist/kindof.umd.js',
      format: 'umd',
      name: 'kindOf',
      exports: 'named',
      sourcemap: true,
    },
    plugins: umdPlugins(minify),
  })),
  // Type declarations: .d.mts for `import`, .d.cts for `require`, .d.ts for legacy resolution.
  ...['d.ts', 'd.mts', 'd.cts'].flatMap((extension) =>
    declarationInputs.map((file) => ({
      input: file,
      output: {
        file: file.replace('src/', 'dist/').replace(/\.ts$/, `.${extension}`),
      },
      plugins: [dts()],
    }))
  ),
]);
