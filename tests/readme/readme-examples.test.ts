/**
 * README examples, verbatim. Every ```typescript / ```javascript block of README.md is
 * reproduced below between `README` markers (imports omitted: they are hoisted to the
 * top of this file and point at the package source) and run. Names the examples take
 * for granted (`value`) are declared just before each block. The drift guard at the
 * bottom fails when the README changes without this file, and checks that every name a
 * README block imports is exported by the entry it is imported from.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  kindOf,
  isType,
  isString,
  isArray,
  getDetailedType,
  coerceType,
  toString,
  toNumber,
  toBoolean,
  validateSchema,
  fastKindOf,
  kindOfMany,
  enableCache,
  disableCache,
  clearCache,
} from '../../src';

afterEach(() => {
  vi.restoreAllMocks();
  disableCache();
  clearCache();
});

function captureLogs(): unknown[][] {
  const logs: unknown[][] = [];
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args);
  });
  return logs;
}

describe('README examples', () => {
  it('Quick Start', () => {
    const logs = captureLogs();
    // README:begin
    // Basic type detection
    kindOf(42);                    // 'number'
    kindOf('hello');              // 'string'
    kindOf([1, 2, 3]);           // 'array'
    kindOf(new Date());          // 'date'
    kindOf(new Map());           // 'map'
    kindOf(async () => {});      // 'asyncfunction'
    kindOf(new Int32Array());    // 'int32array'

    // TypeScript narrowing: use a guard (comparing kindOf()'s string does not narrow)
    const value: unknown = 'hello';
    if (isType(value, 'string')) {
      // TypeScript knows value is string here
      console.log(value.toUpperCase());
    }
    // README:end
    expect(kindOf(42)).toBe('number');
    expect(kindOf('hello')).toBe('string');
    expect(kindOf([1, 2, 3])).toBe('array');
    expect(kindOf(new Date())).toBe('date');
    expect(kindOf(new Map())).toBe('map');
    expect(kindOf(async () => {})).toBe('asyncfunction');
    expect(kindOf(new Int32Array())).toBe('int32array');
    expect(logs).toEqual([['HELLO']]);
  });

  it('Type Guards', () => {
    const logs = captureLogs();
    const run = (value: unknown) => {
      // README:begin
      // Type guards with TypeScript inference
      if (isString(value)) {
        // TypeScript knows value is string
      }

      if (isArray(value)) {
        // TypeScript knows value is array
        value.forEach(item => console.log(item));
      }

      // Generic type checking

      if (isType(value, 'date')) {
        // TypeScript knows value is Date
        console.log(value.getFullYear());
      }
      // README:end
    };
    run('text');
    run(['a', 'b']);
    run(new Date(2024, 0, 15));
    run(Object.create(Date.prototype));
    expect(logs).toEqual([['a'], ['b'], [2024]]);
  });

  it('Detailed Type Information', () => {
    // README:begin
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
    // README:end
    expect(details).toEqual({
      type: 'array',
      constructor: 'Array',
      prototype: 'Array',
      isPrimitive: false,
      isBuiltIn: true,
      isNullish: false,
      isIterable: true,
      isAsync: false,
      customType: null,
      metadata: { length: 3 },
    });
  });

  it('Type Conversion', () => {
    // README:begin
    coerceType('42', 'number');     // 42
    coerceType(42, 'string');       // '42'
    coerceType(1, 'boolean');       // true

    toString(42);                   // '42'
    toNumber('42');                 // 42
    toBoolean(1);                   // true
    // README:end
    expect(coerceType('42', 'number')).toBe(42);
    expect(coerceType(42, 'string')).toBe('42');
    expect(coerceType(1, 'boolean')).toBe(true);
    expect(toString(42)).toBe('42');
    expect(toNumber('42')).toBe(42);
    expect(toBoolean(1)).toBe(true);
  });

  it('Schema Validation', () => {
    const logs = captureLogs();
    // README:begin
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
    // README:end
    expect(result).toEqual({ valid: true, errors: [] });
    expect(logs).toEqual([['Valid!']]);
    // The same schema reports a wrong element type
    expect(validateSchema({ name: 'John', age: 30, tags: ['admin', 1] }, schema).valid).toBe(
      false
    );
  });

  it('Fast Mode', () => {
    // README:begin
    // Coarse, instanceof-based detection: primitives, 'function', 'array', 'date',
    // 'regexp', 'error', and 'object' for everything else (same realm only)
    fastKindOf('hello');    // 'string'
    fastKindOf(42);         // 'number'
    fastKindOf([]);         // 'array'
    fastKindOf({});         // 'object'
    // README:end
    expect(fastKindOf('hello')).toBe('string');
    expect(fastKindOf(42)).toBe('number');
    expect(fastKindOf([])).toBe('array');
    expect(fastKindOf({})).toBe('object');
    expect(fastKindOf(new Map())).toBe('object');
  });

  it('Batch Processing', () => {
    // README:begin
    const types = kindOfMany(['hello', 42, [], {}]);
    // ['string', 'number', 'array', 'object']
    // README:end
    expect(types).toEqual(['string', 'number', 'array', 'object']);
  });

  it('Caching', () => {
    const target = {};
    // README:begin
    enableCache();  // Memoize results per object (off by default)
    disableCache(); // Disable caching
    clearCache();   // Clear the cache
    // README:end
    // With the cache on, a result is memoized per object even after the object changes
    enableCache();
    expect(kindOf(target)).toBe('object');
    Object.defineProperty(target, Symbol.toStringTag, { value: 'Widget' });
    expect(kindOf(target)).toBe('object');
    disableCache();
    clearCache();
    expect(kindOf(target)).toBe('widget');
  });

  it('toBoolean', () => {
    // README:begin
    toBoolean('false'); // false
    toBoolean('yes'); // true
    toBoolean([]); // false
    toBoolean({ a: 1 }); // true
    // README:end
    expect([toBoolean('false'), toBoolean('yes'), toBoolean([]), toBoolean({ a: 1 })]).toEqual([
      false,
      true,
      false,
      true,
    ]);
  });
});

describe('README drift guard', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8');
  const blocks = [
    ...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g),
  ].map((m) => m[1]);
  const normalize = (text: string) =>
    text
      .split('\n')
      .filter((line) => !line.startsWith('import '))
      .join('\n')
      .replace(/\s+/g, ' ')
      .trim();
  /** README blocks that are not code to run, each with the reason. */
  const FRAGMENTS = new Map([
    [
      normalize(`// Before (kind-of)
const kindOf = require('kind-of');
kindOf(42); // 'number'

// After (@oxog/kindof)
kindOf(42); // 'number'

// Additional features`),
      'Migration before/after: declares kindOf twice and requires the kind-of package',
    ],
  ]);
  /** Every import line of the README, in order (imports-only blocks are checked here). */
  const README_IMPORTS = [
    "import { isDate, isType } from '@oxog/kindof/guards';",
    "import { coerceType } from '@oxog/kindof/converters';",
    "import { validateSchema } from '@oxog/kindof/validators';",
    "import { kindOf } from '@oxog/kindof';",
    "import { isType } from '@oxog/kindof';",
    "import { isString, isNumber, isArray, isPromise } from '@oxog/kindof';",
    "import { isType } from '@oxog/kindof';",
    "import { getDetailedType } from '@oxog/kindof';",
    "import { coerceType, toString, toNumber, toBoolean } from '@oxog/kindof';",
    "import { validateSchema } from '@oxog/kindof';",
    "import { fastKindOf } from '@oxog/kindof';",
    "import { kindOfMany } from '@oxog/kindof';",
    "import { enableCache, disableCache, clearCache } from '@oxog/kindof';",
    "import { kindOf } from '@oxog/kindof';",
    "import { isNumber, validateSchema } from '@oxog/kindof';",
  ];

  it('every README example is reproduced verbatim in this file', () => {
    const source = readFileSync(
      resolve(process.cwd(), 'tests/readme/readme-examples.test.ts'),
      'utf8'
    );
    const reproduced = [
      ...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g),
    ].map((m) => normalize(m[1]));
    const code = blocks.map(normalize).filter((text) => text !== '');
    expect(code.filter((text) => FRAGMENTS.has(text))).toEqual([...FRAGMENTS.keys()]);
    for (const text of code) {
      if (!FRAGMENTS.has(text)) expect(reproduced, text.slice(0, 60)).toContain(text);
    }
    expect(reproduced).toHaveLength(code.length - FRAGMENTS.size);
  });

  it('README import lines are the recorded ones', () => {
    const imports = blocks.flatMap((block) =>
      block.split('\n').filter((line) => line.startsWith('import '))
    );
    expect(imports).toEqual(README_IMPORTS);
  });

  it('every name a README block imports is exported by that entry point', async () => {
    const entries: Record<string, Record<string, unknown>> = {
      '@oxog/kindof': await import('../../src/index'),
      '@oxog/kindof/guards': await import('../../src/guards/index'),
      '@oxog/kindof/converters': await import('../../src/converters/index'),
      '@oxog/kindof/validators': await import('../../src/validators/index'),
    };
    const imports = blocks.flatMap((block) => [
      ...block.matchAll(/^import \{([^}]*)\} from '([^']+)';$/gm),
    ]);
    expect(imports).toHaveLength(README_IMPORTS.length);
    for (const [, names, from] of imports) {
      const entry = entries[from];
      expect(entry, `unknown entry ${from}`).toBeDefined();
      for (const name of names.split(',').map((n) => n.trim())) {
        if (name === '' || name.startsWith('type ')) continue;
        expect(entry, `${name} from ${from}`).toHaveProperty(name);
      }
    }
  });
});
