export type { TypeName } from './constants';
import { getNativeType } from './native-types';
import { typedArrayName } from './brand';

export interface DetailedType {
  type: string;
  constructor: string | null;
  prototype: string | null;
  isPrimitive: boolean;
  isBuiltIn: boolean;
  isNullish: boolean;
  isIterable: boolean;
  isAsync: boolean;
  customType: string | null;
  metadata?: Record<string, any> | undefined;
}

let typeCache: WeakMap<object, string> | null = null;
let cacheEnabled = false;

export function kindOfCore(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return getNativeType(value);
  }

  if (cacheEnabled && typeCache) {
    const cached = typeCache.get(value);
    if (cached !== undefined) return cached;
  }

  const type = getNativeType(value);

  if (cacheEnabled) {
    if (!typeCache) typeCache = new WeakMap();
    typeCache.set(value, type);
  }

  return type;
}

/**
 * Coarse, `instanceof`-based detection: primitives, 'function', 'array', 'date',
 * 'regexp', 'error', and 'object' for everything else. Use `kindOf` for exact,
 * cross-realm results.
 */
export function fastKindOf(value: unknown): string {
  const type = typeof value;
  if (type !== 'object') return type;
  if (value === null) return 'null';

  try {
    if (Array.isArray(value)) return 'array';
    if (value instanceof Date) return 'date';
    if (value instanceof RegExp) return 'regexp';
    if (value instanceof Error) return 'error';
  } catch {
    // Revoked proxy or throwing getPrototypeOf trap.
  }

  return 'object';
}

export function kindOfMany(values: unknown[]): string[] {
  const results: string[] = new Array(values.length);
  for (let i = 0; i < values.length; i++) {
    results[i] = kindOfCore(values[i]);
  }
  return results;
}

export function getDetailedType(value: unknown): DetailedType {
  const type = kindOfCore(value);
  const isPrimitive = value === null || (typeof value !== 'object' && typeof value !== 'function');

  let constructor: string | null = null;
  let prototype: string | null = null;
  let isIterable = false;
  let isAsync = type === 'promise' || type === 'asyncfunction' || type === 'asyncgeneratorfunction';
  let customType: string | null = null;
  const metadata: Record<string, any> = {};

  if (!isPrimitive) {
    const obj = value as any;

    // Every property read below may run user code (getters, proxy traps) or hit a
    // revoked proxy; a failing read leaves the corresponding field at its default.
    constructor = attempt(() => functionName(obj.constructor), null);
    prototype = attempt(() => {
      const proto = Object.getPrototypeOf(obj);
      return proto ? functionName(proto.constructor) : null;
    }, null);
    isIterable = attempt(() => typeof obj[Symbol.iterator] === 'function', false);
    isAsync = isAsync || attempt(() => typeof obj[Symbol.asyncIterator] === 'function', false);
    customType = attempt(() => {
      const tag: unknown = obj[Symbol.toStringTag];
      return typeof tag === 'string' && tag !== '' ? tag : null;
    }, null);

    attempt(() => {
      if (type === 'array') {
        metadata['length'] = obj.length;
      } else if (type === 'map' || type === 'set') {
        metadata['size'] = obj.size;
      } else if (type === 'arraybuffer' || type === 'sharedarraybuffer') {
        metadata['byteLength'] = obj.byteLength;
      } else if (type === 'buffer' || typedArrayName(obj) !== undefined) {
        metadata['byteLength'] = obj.byteLength;
        metadata['length'] = obj.length;
      }
    }, undefined);
  }

  return {
    type,
    constructor,
    prototype,
    isPrimitive,
    isBuiltIn: isBuiltInType(type),
    isNullish: value === null || value === undefined,
    isIterable,
    isAsync,
    customType,
    metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
  };
}

function attempt<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch {
    return fallback;
  }
}

function functionName(fn: unknown): string | null {
  if (typeof fn !== 'function') return null;
  const name: unknown = (fn as { name?: unknown }).name;
  return typeof name === 'string' && name !== '' ? name : null;
}

const BUILT_IN_TYPES: ReadonlySet<string> = new Set([
  'undefined',
  'null',
  'boolean',
  'number',
  'string',
  'symbol',
  'bigint',
  'object',
  'array',
  'function',
  'date',
  'regexp',
  'error',
  'map',
  'set',
  'weakmap',
  'weakset',
  'int8array',
  'uint8array',
  'uint8clampedarray',
  'int16array',
  'uint16array',
  'int32array',
  'uint32array',
  'float32array',
  'float64array',
  'bigint64array',
  'biguint64array',
  'promise',
  'generatorfunction',
  'asyncfunction',
  'asyncgeneratorfunction',
  'proxy',
  'dataview',
  'arraybuffer',
  'sharedarraybuffer',
  'arguments',
]);

function isBuiltInType(type: string): boolean {
  return BUILT_IN_TYPES.has(type);
}

export function enableCache(): void {
  cacheEnabled = true;
  if (!typeCache) typeCache = new WeakMap();
}

export function disableCache(): void {
  cacheEnabled = false;
  typeCache = null;
}

export function clearCache(): void {
  if (typeCache) {
    typeCache = new WeakMap();
  }
}
const BOXABLE_TYPES: ReadonlySet<string> = new Set([
  'boolean',
  'number',
  'string',
  'symbol',
  'bigint',
]);

/**
 * `kindOf(value) === type`, except that boxed primitives (`new String('x')`) do not
 * match the primitive type names. `kindOf` reports them as 'string' etc. for kind-of
 * compatibility, but they are objects at runtime (`typeof` is 'object', and
 * `new Boolean(false)` is truthy), so they must not narrow to `string`/`boolean`.
 */
export function matchesType(value: unknown, type: string): boolean {
  const actual = kindOfCore(value);
  if (actual !== type) return false;
  return typeof value !== 'object' || value === null || !BOXABLE_TYPES.has(type);
}

/** Type name for error messages, marking boxed primitives. */
export function describeType(value: unknown): string {
  const actual = kindOfCore(value);
  return typeof value === 'object' && value !== null && BOXABLE_TYPES.has(actual)
    ? `${actual} object`
    : actual;
}
