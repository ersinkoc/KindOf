# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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