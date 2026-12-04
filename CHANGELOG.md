# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.4] - 2026-12-04

### Fixed
- `inspect(value, { breakLength: undefined })` put every array and object on several lines,
  even `{ a: 1 }`. It now keeps them on one line, as Node's `util.inspect` does. Other options
  set to `undefined` already behaved like `util.inspect` and are unchanged: `depth` and
  `maxStringLength` have no limit, and `maxArrayLength: undefined` prints arrays without
  elements but shows every Map and Set entry. Leave an option out to use its default.

## [1.3.3] - 2026-12-04

### Changed
- `validateSchema` (and `createValidator`): an object schema now rejects arrays with
  `Expected object but got "array"`. An array passed every object schema whose keys it did
  not have to provide, e.g. `validateSchema([], { name: 'string' }, { partial: true })`,
  `validateSchema([], {})` or `{ a: [] }` against `{ a: {} }` were valid. Array schemas are
  unchanged.

### Fixed
- `toPromise(fn)` calls a function and resolves to its result, but an `async` function was
  not called: the promise resolved to the function itself. Async functions are now called
  like other functions (a rejection becomes the promise's rejection). Generator functions
  are still not called.
- `toTypedArray` threw instead of returning `null` when the conversion is impossible: a
  `RangeError` for an `ArrayBuffer` whose length is not a multiple of the element size
  (`toTypedArray(new ArrayBuffer(3), Int32Array)`), and a `TypeError` for number elements
  into a `BigInt64Array`/`BigUint64Array` or BigInt elements into a number array. It now
  returns `null` for those, as it does for other unsupported input.

## [1.3.2] - 2026-12-03

### Documentation

- README: `toBoolean()` was described as using JavaScript truthiness, but it reads `'false'`,
  `'0'`, `'no'`, `'null'`, `'undefined'` and `''` as `false` and empty arrays/objects as `false`.
  The section now lists the actual rules, with a tested example.

## [1.3.1] - 2026-12-02

### Internal
- Every TypeScript example of the README runs as a test (`tests/readme/`), with a drift
  guard that fails when a README example changes without the test and checks that every
  name the README imports is exported by that entry point.

## [1.3.0] - 2026-12-02

### Changed
- **`isError` now agrees with `kindOf`: only real Error objects are errors.** It used to
  accept any object with `name`, `message` and `stack` properties and anything inheriting
  from `Error.prototype` (`Object.create(Error.prototype)`), which `kindOf` reports as
  `'object'`. Real errors from any realm, subclasses, `AggregateError` and errors whose
  `Symbol.toStringTag` is overridden (such as `DOMException`) are still errors; the last
  group is recognised across realms where `Error.isError` exists and in the same realm
  elsewhere. Code that relied on duck typing should check the properties itself.

### Fixed
- `toArray`, `toBoolean`, `toMap`, `toSet`, `toError` and `validateSchema` threw a
  `TypeError` for revoked proxies (and proxies whose traps throw). They now treat such a
  value as an object without readable properties: `toArray` → `[value]`, `toBoolean` →
  `false`, `toMap`/`toSet` → empty, `toError` → `Error('[object Object]')`, and
  `validateSchema` reports `Value could not be read (revoked proxy or throwing trap)`
  instead of throwing. A property getter that throws is reported as an error for that
  property. `getTypeCategory` returns `'special'` for a non-string argument instead of
  throwing.
- `isElement`, `isNode`, `isWindow` and `isDocument` threw for revoked proxies in browsers
  (where the DOM constructors exist). They now return `false`.
- Type guards threw a `TypeError` for revoked proxies (and for proxies whose traps throw)
  although `kindOf` never throws: `isArray`, `isPlainObject`, `isEmpty`, `isEmptyArray`,
  `isEmptyObject`, `isError`, `isTypeError` and the other error guards, `isBuffer`,
  `hasLength`, `hasSize`, `isArrayLike`, `isIterable`, `isAsyncIterable`, `isThenable`,
  `isObservable`, `isGenerator` and `isAsyncGenerator`. They now return `false`.
- `toObject(map)` assigned a `'__proto__'` key with `=`, which replaced the result's
  prototype with the entry's value (its properties then showed through as inherited
  ones) and dropped the key. The key is now an own property like every other key.
- `getTypeStats` miscounted type names that are `Object.prototype` keys (a custom
  `Symbol.toStringTag` or class name `constructor` gave
  `'function Object() { [native code] }1'`, and `__proto__` was not counted). Counts are
  now plain numbers for every type name.

## [1.2.0] - 2026-12-02

### Changed

- The package is now `"type": "module"` and is built with tsup instead of rollup. The
  JavaScript keeps its file names (`dist/**/index.mjs` for `import`,
  `dist/**/index.cjs` for `require`, `dist/kindof.umd[.min].js` for script tags) and every
  entry exposes the same exports (ESM, CommonJS and the UMD global `kindOf`). Code shared
  by the entries lives in `dist/chunk-*.mjs` / `.cjs` (was `dist/chunks/`).
- Declarations: `import` now uses `dist/**/index.d.ts` (was `.d.mts`) and `require`
  `dist/**/index.d.cts`; the top-level `types` field points to `dist/index.d.cts`, and
  `typesVersions` makes `/guards`, `/converters` and `/validators` resolve under
  TypeScript's legacy `node10` resolution. The `.d.mts` files are no longer shipped.
- `engines.node` is now `>=18` (was `>=14.0.0`), the oldest Node.js version CI tests;
  npm only warns on older versions unless `engine-strict` is set.

### Internal

- Tooling: adopted oxog-standard. Tests run on vitest 4 instead of jest (every test kept,
  coverage thresholds unchanged); lint is ESLint 10 with typescript-eslint
  recommended-type-checked (the 1.x exemptions for `any` in `src` are kept); TypeScript
  5.9 with the shared base config; managed CI and Trusted Publishing release workflows;
  packed-archive checks with publint and Are The Types Wrong.
- The CommonJS examples were renamed to `.cjs`.

## [1.1.0] - 2026-11-30

This release also contains the fixes from the unpublished commits made after 1.0.0
(handling of throwing `Symbol.toStringTag` getters, removal of string-to-function
conversion in `toFunction`, and other safety fixes).

### Fixed
- Built-in types can no longer be faked. `kindOf` returned `'array'`, `'date'`, `'null'`,
  `'promise'`, ... for plain objects with a matching `Symbol.toStringTag` or
  `constructor.name`, including JSON data such as `{"constructor":{"name":"Date"}}`, so
  `isType`/`assertType` narrowed to the wrong type and `validateSchema({ at: 'date' })`
  accepted such data. Built-ins are now recognised by brand checks (internal slots), and
  custom tags or class names that collide with a built-in type name (e.g. `class Node {}`)
  are reported as `'object'`.
- Guards (`isDate`, `isRegExp`, `isMap`, `isSet`, `isWeakMap`, `isWeakSet`, `isArrayBuffer`,
  `isSharedArrayBuffer`, `isDataView`, typed-array guards, `isArguments`, error-subclass
  guards) now accept values from other realms (iframes, `vm`) and reject prototype-only
  look-alikes such as `Object.create(Date.prototype)` whose methods throw.
  `isTypedArray` no longer accepts a cross-realm `DataView`.
- `isPromise` and `kindOf` no longer treat any object with a `then` method as a Promise
  (it may lack `catch`/`finally`); use `isThenable` for thenables.
- Async/generator function detection no longer reads the function's (overridable)
  `toString()` or source text; `kindOf` on large functions no longer stringifies them.
- `isConstructor` asks the engine: generator functions are no longer constructors and
  bound functions are.
- `kindOf`, `fastKindOf`, `getDetailedType` and `inspect` no longer throw on revoked
  proxies or throwing getters.
- `fastKindOf(fn)` returned `'object'` for functions; it now returns `'function'`.
- The documented `'buffer'` and `'stream'` types are now returned (Buffers were reported
  as `'uint8array'`, Node streams as `'readable'`, `'writable'`, ...).
- `isType`, `assertType`, `ensureType` and `validateSchema` no longer accept boxed
  primitives (`new Boolean(false)`) for primitive types; converters unbox them, so
  `toBoolean(new Boolean(false))` is `false` (it returned the truthy wrapper object) and
  `toString`/`toNumber`/`coerceType` return primitives.
- `toString` no longer throws for invalid dates (`'Invalid Date'`), arrays containing
  BigInts or circular arrays; `toNumber(invalidDate)` returns `null`; `inspect` no longer
  throws for invalid dates, shows primitives at the depth limit, and labels async and
  generator functions correctly.
- `validateSchema` type-checks inherited and getter properties instead of skipping them
  (an inherited `name: 42` passed `{ name: 'string' }`).
- Plugins: `unuse()` now removes types registered with a `prefix`, a `use()` that fails
  on a name conflict no longer leaves the plugin half-registered, and `override` no
  longer duplicates the type in the lookup order. `KindOfInstance.use` now declares its
  `options` parameter.
- The subpath entries (`/guards`, `/converters`, `/validators`) bundled their own copies
  of the core, so functions and cache state differed between entries; they now share
  one implementation.

### Added
- `isValidDate` guard.
- `"./package.json"` export.

### Changed
- The result cache is now off by default (the README already described it as opt-in).
  Cached results went stale when an object was mutated; uncached detection is now faster
  than the old cached path for common values.
- `kindOf` never reports `'proxy'` (proxies report their target's type, as before);
  `isProxy` now really detects proxies on Node.js >= 20.16 / 22.3 and returns `false`
  elsewhere, instead of only matching objects tagged `'Proxy'`.
- `isStream` requires both `pipe` and `on`; `isGlobal` only matches `globalThis`.
- Packaging: `exports` now has per-condition type declarations (`.d.mts` for `import`,
  `.d.cts` for `require`); the broken `./plugins/*` export (no files existed) was removed;
  the package now ships `CHANGELOG.md`.
- Releases are published from GitHub Actions (`publish.yml`, manual, npm trusted
  publishing); the semantic-release workflow and local publish scripts were removed.

### Deprecated
- `ValidationOptions.coerce`: it never had any effect.
- `InspectOptions.colors`, `showProxy` and `getters` are accepted but ignored (documented).

## 1.0.0 feature overview

### Added
- Initial release of @oxog/kindof
- Core type detection for 40+ JavaScript types
- Complete TypeScript support with type inference
- Type guards for all supported types
- Schema validation system
- Type conversion utilities
- Plugin system for custom type detection
- Performance optimizations with caching
- Comprehensive test suite with 100% coverage
- Documentation and examples
- CI/CD pipeline with automated testing and releases

### Features
- **Core Functions**
  - `kindOf()` - Main type detection function
  - `fastKindOf()` - Optimized detection for common types
  - `kindOfMany()` - Batch type detection
  - `getDetailedType()` - Comprehensive type information

- **Type Guards**
  - All primitive type guards (`isString`, `isNumber`, etc.)
  - Object type guards (`isArray`, `isObject`, etc.)
  - Collection type guards (`isMap`, `isSet`, etc.)
  - Modern type guards (`isPromise`, `isAsyncFunction`, etc.)
  - Typed array guards (`isInt32Array`, `isFloat64Array`, etc.)
  - Utility guards (`isEmpty`, `isIterable`, etc.)

- **Validation**
  - Schema validation with `validateSchema()`
  - Reusable validators with `createValidator()`
  - Nested object and array validation
  - Partial validation support
  - Strict/non-strict mode

- **Type Conversion**
  - `coerceType()` - Intelligent type coercion
  - Primitive converters (`toString`, `toNumber`, etc.)
  - Safe conversion with fallbacks

- **Performance**
  - Optimized type detection algorithms
  - Optional caching for repeated checks
  - Fast path for common types
  - Memory-efficient implementation

- **TypeScript**
  - Full type inference support
  - Conditional types for advanced use cases
  - Type assertions and guards
  - Generic type utilities

## [1.0.0] - 2025-07-17

### Added
- Initial public release with 100% test success rate (323 tests)