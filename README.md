# @oxog/kindof

[![npm version](https://img.shields.io/npm/v/@oxog/kindof.svg)](https://www.npmjs.com/package/@oxog/kindof)
[![npm downloads](https://img.shields.io/npm/dm/@oxog/kindof.svg)](https://www.npmjs.com/package/@oxog/kindof)
[![bundle size](https://img.shields.io/bundlephobia/minzip/@oxog/kindof.svg)](https://bundlephobia.com/package/@oxog/kindof)
[![Build Status](https://github.com/ersinkoc/KindOf/actions/workflows/ci.yml/badge.svg)](https://github.com/ersinkoc/KindOf/actions)
[![Test Coverage](https://img.shields.io/badge/coverage-96%2B%25-brightgreen.svg)](https://github.com/ersinkoc/KindOf)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Zero-dependency advanced type detection library with TypeScript support, plugin system, and 100% test success rate.

## Why @oxog/kindof?

- **🚀 Superior Performance**: Faster than existing solutions with optimized type detection
- **🔧 TypeScript First**: Complete TypeScript support with intelligent type inference
- **🎯 Comprehensive**: Detects 40+ types including modern ES2020+ features
- **🔌 Extensible**: Plugin system for custom type detection
- **📦 Zero Dependencies**: Lightweight and tree-shakeable
- **🛡️ Production Ready**: 100% test success rate with 400+ tests (96%+ coverage)
- **⚡ Modern**: Supports latest JavaScript features and environments

## Installation

```bash
npm install @oxog/kindof
```

```bash
yarn add @oxog/kindof
```

```bash
pnpm add @oxog/kindof
```

Works with ESM (`import`), CommonJS (`require`) and TypeScript (including
`moduleResolution: "NodeNext"`). Smaller entry points share the same implementation:

```typescript
import { isDate, isType } from '@oxog/kindof/guards';
import { coerceType } from '@oxog/kindof/converters';
import { validateSchema } from '@oxog/kindof/validators';
```

## Quick Start

```typescript
import { kindOf } from '@oxog/kindof';

// Basic type detection
kindOf(42);                    // 'number'
kindOf('hello');              // 'string'
kindOf([1, 2, 3]);           // 'array'
kindOf(new Date());          // 'date'
kindOf(new Map());           // 'map'
kindOf(async () => {});      // 'asyncfunction'
kindOf(new Int32Array());    // 'int32array'

// TypeScript narrowing: use a guard (comparing kindOf()'s string does not narrow)
import { isType } from '@oxog/kindof';
const value: unknown = 'hello';
if (isType(value, 'string')) {
  // TypeScript knows value is string here
  console.log(value.toUpperCase());
}
```

## Features

### Comprehensive Type Detection

Detects all JavaScript types including:

**Primitives**: `undefined`, `null`, `boolean`, `number`, `string`, `symbol`, `bigint`

**Objects**: `object`, `array`, `function`, `date`, `regexp`, `error`

**Collections**: `map`, `set`, `weakmap`, `weakset`

**Modern Types**: `promise`, `generatorfunction`, `asyncfunction`, `asyncgeneratorfunction`, `proxy`, `dataview`, `arraybuffer`, `sharedarraybuffer`

**Typed Arrays**: `int8array`, `uint8array`, `uint8clampedarray`, `int16array`, `uint16array`, `int32array`, `uint32array`, `float32array`, `float64array`, `bigint64array`, `biguint64array`

**Special Types**: `arguments`, `buffer`, `stream`, `eventemitter`, `element`, `node`, `document`, `window`, `global`

Anything else is reported by its `Symbol.toStringTag` or constructor name in lower case
(`new URL(...)` → `'url'`, `new (class Foo {})()` → `'foo'`), or `'object'`.

### How detection works

- **Brand checks, not look-alikes.** Built-ins are recognised by their internal slots
  (e.g. `Date.prototype.getTime`, the `Map#size` getter), so values from other realms
  (iframes, `vm` contexts) are detected, while `Object.create(Date.prototype)`,
  `{ [Symbol.toStringTag]: 'Array' }` or `JSON.parse('{"constructor":{"name":"Date"}}')`
  are plain `'object'`s. A custom tag or class name that matches a built-in type name
  (e.g. a user `class Node {}`) is ignored for the same reason.
- **Functions** are classified by their prototype (`async`, generator, async generator),
  never by their source text.
- **Boxed primitives** (`new String('x')`) are reported as `'string'` etc. for
  kind-of compatibility, but `isType`, `assertType`, `ensureType` and `validateSchema`
  do not accept them for primitive types, because they are objects at runtime.
- **Promises**: native promises only. Plain thenables are `'object'` (use `isThenable`).
- **Proxies** are transparent: `kindOf(new Proxy([], {}))` is `'array'`. `kindOf` never
  returns `'proxy'`; `isProxy()` detects proxies on Node.js ≥ 20.16 / 22.3
  (via `util.types.isProxy`) and returns `false` elsewhere.
- **Buffers** are `'buffer'` (they are also `Uint8Array`s, so `isUint8Array(buf)` is true);
  Node.js streams are `'stream'`; other emitters are `'eventemitter'` unless they have
  their own class name.
- `kindOf` never throws, including for revoked proxies and throwing getters; the `is*`/`has*`
  guards return `false` for them.

### Type Guards

```typescript
import { isString, isNumber, isArray, isPromise } from '@oxog/kindof';

// Type guards with TypeScript inference
if (isString(value)) {
  // TypeScript knows value is string
}

if (isArray(value)) {
  // TypeScript knows value is array
  value.forEach(item => console.log(item));
}

// Generic type checking
import { isType } from '@oxog/kindof';

if (isType(value, 'date')) {
  // TypeScript knows value is Date
  console.log(value.getFullYear());
}
```

### Advanced Features

#### Detailed Type Information

```typescript
import { getDetailedType } from '@oxog/kindof';

const details = getDetailedType([1, 2, 3]);
// {
//   type: 'array',
//   constructor: 'Array',
//   prototype: 'Array',
//   isPrimitive: false,
//   isBuiltIn: true,
//   isNullish: false,
//   isIterable: true,
//   isAsync: false,
//   customType: null,
//   metadata: { length: 3 }
// }
```

#### Type Conversion

```typescript
import { coerceType, toString, toNumber, toBoolean } from '@oxog/kindof';

coerceType('42', 'number');     // 42
coerceType(42, 'string');       // '42'
coerceType(1, 'boolean');       // true

toString(42);                   // '42'
toNumber('42');                 // 42
toBoolean(1);                   // true
```

#### Schema Validation

```typescript
import { validateSchema } from '@oxog/kindof';

const schema = {
  name: 'string',
  age: 'number',
  tags: ['string']
};

const result = validateSchema({
  name: 'John',
  age: 30,
  tags: ['admin', 'user']
}, schema);

if (result.valid) {
  console.log('Valid!');
} else {
  console.log('Errors:', result.errors);
}
```

### Performance Optimizations

#### Fast Mode

```typescript
import { fastKindOf } from '@oxog/kindof';

// Coarse, instanceof-based detection: primitives, 'function', 'array', 'date',
// 'regexp', 'error', and 'object' for everything else (same realm only)
fastKindOf('hello');    // 'string'
fastKindOf(42);         // 'number'
fastKindOf([]);         // 'array'
fastKindOf({});         // 'object'
```

#### Batch Processing

```typescript
import { kindOfMany } from '@oxog/kindof';

const types = kindOfMany(['hello', 42, [], {}]);
// ['string', 'number', 'array', 'object']
```

#### Caching

```typescript
import { enableCache, disableCache, clearCache } from '@oxog/kindof';

enableCache();  // Memoize results per object (off by default)
disableCache(); // Disable caching
clearCache();   // Clear the cache
```

The cache is keyed by object identity, so a cached result does not change if the
object is mutated later (e.g. `Object.setPrototypeOf`). Enable it only for objects
whose shape does not change.

## API Reference

### Core Functions

#### `kindOf(value: unknown): string`

Main type detection function. Returns a string representing the type of the value.

#### `fastKindOf(value: unknown): string`

Coarse detection: primitive types, `'function'`, `'array'`, `'date'`, `'regexp'`,
`'error'`, and `'object'` for everything else. Uses `instanceof`, so it is same-realm only.

#### `kindOfMany(values: unknown[]): string[]`

Batch type detection for multiple values.

#### `getDetailedType(value: unknown): DetailedType`

Returns comprehensive type information including metadata.

### Type Guards

All type guards follow the pattern `is{Type}(value: unknown): value is {Type}`.

Examples: `isString`, `isNumber`, `isArray`, `isPromise`, `isMap`, `isValidDate`, etc.

#### `isType(value, type)`, `assertType(value, type)`, `ensureType(value, type, fallback)`

Generic guards for any type name; `isType(value, type)` is `kindOf(value) === type`
except that boxed primitives do not match primitive type names.

### Validation

#### `validateSchema(value: unknown, schema: SchemaType, options?: ValidationOptions): ValidationResult`

Validates a value against a schema definition. Every schema key is checked against the
value's property, whether own, inherited or a getter; with `strict` (the default) own
enumerable keys not in the schema are errors; with `partial` missing keys are allowed.
An object schema (such as `{ name: 'string' }` or `{}`) requires a non-array object: an
array fails with `Expected object but got "array"`, also with `partial` or `strict: false`.
Use an array schema (`[{ name: 'string' }]`) for arrays.
The `coerce` option is deprecated and has no effect.

#### `createValidator(schema: SchemaType, options?: ValidationOptions): (value: unknown) => ValidationResult`

Creates a reusable validator function.

### Type Conversion

#### `coerceType<T>(value: unknown, targetType: T): TypeMap[T] | null`

Attempts to convert a value to the target type.

#### `toString(value: unknown): string`

Converts any value to a string representation.

#### `toNumber(value: unknown): number | null`

Converts a value to a number or returns null if impossible.

#### `toBoolean(value: unknown): boolean`

Converts a value to a boolean, reading strings and collections the way people mean them rather
than by JavaScript truthiness:

- strings: `false` for `''`, `'false'`, `'0'`, `'no'`, `'null'` and `'undefined'` (any case),
  `true` for every other string
- numbers: `false` for `0` and `NaN`
- arrays: `true` when not empty; plain objects: `true` when they have own keys
- `null` / `undefined`: `false`; boxed primitives are unboxed first; anything else uses `!!value`

```typescript
toBoolean('false'); // false
toBoolean('yes'); // true
toBoolean([]); // false
toBoolean({ a: 1 }); // true
```

## Migration from kind-of

```javascript
// Before (kind-of)
const kindOf = require('kind-of');
kindOf(42); // 'number'

// After (@oxog/kindof)
import { kindOf } from '@oxog/kindof';
kindOf(42); // 'number'

// Additional features
import { isNumber, validateSchema } from '@oxog/kindof';
```

## Performance

Detection of primitives, arrays, plain objects and functions takes a few to a few dozen
nanoseconds per call and does not depend on object or function size. Run
`npm run benchmark` to measure on your machine.

## Browser Support

- Chrome 60+
- Firefox 60+
- Safari 12+
- Edge 18+
- Node.js 18+

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

MIT © [Ersin Koç](https://github.com/ersinkoc)

## Changelog

See [CHANGELOG.md](./CHANGELOG.md) for details.

## Support

- 🐛 [Issue Tracker](https://github.com/ersinkoc/KindOf/issues)
- 💬 [Discussions](https://github.com/ersinkoc/KindOf/discussions)