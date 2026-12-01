import { defineConfig, type Options } from 'tsup';

/** UMD is not an esbuild/tsup format: the CommonJS build is wrapped in the header rollup
 * emitted, and the factory returns the module namespace (global `kindOf`, so
 * `kindOf.kindOf(value)` in a script tag), for CommonJS, AMD and the global alike. */
const umdHeader =
  "(function (global, factory) { typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory() :" +
  " typeof define === 'function' && define.amd ? define(factory) :" +
  " (global = typeof globalThis !== 'undefined' ? globalThis : global || self, global.kindOf = factory()); })(this, (function () { 'use strict';" +
  ' var module = { exports: {} }; var exports = module.exports;';
const umdFooter = 'return module.exports; }));';

const umd = (minify: boolean): Options => ({
  entry: { kindof: 'src/index.ts' },
  outDir: 'dist',
  format: ['cjs'],
  outExtension: () => ({ js: minify ? '.umd.min.js' : '.umd.js' }),
  platform: 'browser',
  // The 1.x UMD bundles targeted ES2015 (script tags in older browsers)
  target: 'es2015',
  keepNames: true,
  minify,
  banner: { js: umdHeader },
  footer: { js: umdFooter },
  sourcemap: true,
  splitting: false,
  treeshake: false,
  dts: false,
  clean: false,
});

export default defineConfig([
  {
    // One build with all entry points, so code shared by the root and the subpath
    // entries lives in shared chunks: every entry uses the same module instances
    // (same functions, same cache state).
    entry: {
      index: 'src/index.ts',
      'guards/index': 'src/guards/index.ts',
      'converters/index': 'src/converters/index.ts',
      'validators/index': 'src/validators/index.ts',
    },
    format: ['esm', 'cjs'],
    // The 1.x JavaScript file names (.mjs for import, .cjs for require); declarations
    // are .d.ts (ESM) and .d.cts (CommonJS)
    outExtension: ({ format }) => ({ js: format === 'esm' ? '.mjs' : '.cjs' }),
    dts: true,
    splitting: true,
    target: 'es2020',
    keepNames: true,
    platform: 'neutral',
    sourcemap: true,
    treeshake: false,
    // `npm run build` empties dist/ first (the configs build in parallel)
    clean: false,
  },
  umd(false),
  umd(true),
]);
