import type { TypeName } from './constants';
import { ALL_TYPES } from './constants';
import {
  safeTag,
  hasNoStringTag,
  isDateObject,
  isRegExpObject,
  isMapObject,
  isSetObject,
  isWeakMapObject,
  isWeakSetObject,
  isArrayBufferObject,
  isSharedArrayBufferObject,
  isDataViewObject,
  isPromiseObject,
  typedArrayName,
  isBoxedPrimitive,
  isErrorObject,
} from './brand';

const hasOwn = Object.prototype.hasOwnProperty;
const FunctionPrototype = Function.prototype;
const ObjectPrototype = Object.prototype;
const toStringTag = Symbol.toStringTag;

/**
 * Type names this library gives a specific meaning (and a TypeScript type in
 * `TypeMap`). A user class or `Symbol.toStringTag` that lower-cases to one of these
 * names (e.g. `class Node {}`, `{ [Symbol.toStringTag]: 'Array' }`) must not be
 * reported as that built-in, or `isType()` would narrow to the wrong type.
 */
const RESERVED_NAMES: ReadonlySet<string> = new Set<string>(ALL_TYPES);

/**
 * Tags whose built-in meaning is verified by a brand check before it is reported.
 * Builtin tags (Array, Arguments, Error, Boolean, Number, String, Date, RegExp) are
 * authentic when no `Symbol.toStringTag` string is present; the others come from a
 * `Symbol.toStringTag` property and are checked against the internal slot.
 */
const VERIFIERS: { readonly [tag: string]: (value: object) => boolean } = {
  '[object Arguments]': hasNoStringTag,
  '[object Error]': hasNoStringTag,
  '[object Boolean]': hasNoStringTag,
  '[object Number]': hasNoStringTag,
  '[object String]': hasNoStringTag,
  '[object Date]': isDateObject,
  '[object RegExp]': isRegExpObject,
  '[object Map]': isMapObject,
  '[object Set]': isSetObject,
  '[object WeakMap]': isWeakMapObject,
  '[object WeakSet]': isWeakSetObject,
  '[object ArrayBuffer]': isArrayBufferObject,
  '[object SharedArrayBuffer]': isSharedArrayBufferObject,
  '[object DataView]': isDataViewObject,
  '[object Promise]': isPromiseObject,
  '[object BigInt]': isBoxedPrimitive,
  '[object Symbol]': isBoxedPrimitive,
  '[object Window]': isWindowObject,
  '[object HTMLDocument]': isDocumentNode,
  '[object Document]': isDocumentNode,
};

const TAG_TYPES: { readonly [tag: string]: TypeName } = {
  '[object Arguments]': 'arguments',
  '[object Error]': 'error',
  '[object Boolean]': 'boolean',
  '[object Number]': 'number',
  '[object String]': 'string',
  '[object Date]': 'date',
  '[object RegExp]': 'regexp',
  '[object Map]': 'map',
  '[object Set]': 'set',
  '[object WeakMap]': 'weakmap',
  '[object WeakSet]': 'weakset',
  '[object ArrayBuffer]': 'arraybuffer',
  '[object SharedArrayBuffer]': 'sharedarraybuffer',
  '[object DataView]': 'dataview',
  '[object Promise]': 'promise',
  '[object BigInt]': 'bigint',
  '[object Symbol]': 'symbol',
  '[object Window]': 'window',
  '[object HTMLDocument]': 'document',
  '[object Document]': 'document',
};

/**
 * Detects the type of any value (no caching). Never throws: revoked proxies, throwing
 * getters and throwing `Symbol.toStringTag` accessors fall back to 'object'/'function'.
 */
export function getNativeType(value: unknown): string {
  switch (typeof value) {
    case 'undefined':
      return 'undefined';
    case 'boolean':
      return 'boolean';
    case 'number':
      return 'number';
    case 'string':
      return 'string';
    case 'symbol':
      return 'symbol';
    case 'bigint':
      return 'bigint';
    case 'function':
      return getFunctionType(value as (...args: any[]) => any);
    default:
      return value === null ? 'null' : getObjectType(value as object);
  }
}

/**
 * 'function', 'asyncfunction', 'generatorfunction' or 'asyncgeneratorfunction'.
 * Ordinary functions, classes, bound and native functions inherit directly from
 * Function.prototype; the special kinds inherit from %AsyncFunction.prototype% etc.,
 * whose inherited `Symbol.toStringTag` names the kind (also across realms). The
 * function's own source text and own `toString` are never consulted.
 */
export function getFunctionType(fn: (...args: any[]) => any): TypeName {
  let proto: unknown;
  try {
    proto = Object.getPrototypeOf(fn);
  } catch {
    return 'function'; // revoked proxy
  }
  if (proto === FunctionPrototype || proto === null) return 'function';

  if (hasOwn.call(fn, toStringTag)) return 'function';
  switch (safeTag(fn)) {
    case '[object AsyncFunction]':
      return 'asyncfunction';
    case '[object GeneratorFunction]':
      return 'generatorfunction';
    case '[object AsyncGeneratorFunction]':
      return 'asyncgeneratorfunction';
    default:
      return 'function';
  }
}

/**
 * Same-realm built-in prototypes, so genuine instances are recognised by one Map
 * lookup and one brand check, without building and comparing tag strings. Values
 * from other realms, subclasses and look-alikes fall through to the tag path.
 */
const PROTO_TYPES: Map<object, readonly [string, (value: object) => boolean]> = new Map();

function registerPrototype(ctor: unknown, type: string, verify: (value: object) => boolean): void {
  if (typeof ctor === 'function' && ctor.prototype) {
    PROTO_TYPES.set(ctor.prototype as object, [type, verify]);
  }
}

registerPrototype(Date, 'date', isDateObject);
registerPrototype(RegExp, 'regexp', isRegExpObject);
registerPrototype(Map, 'map', isMapObject);
registerPrototype(Set, 'set', isSetObject);
registerPrototype(WeakMap, 'weakmap', isWeakMapObject);
registerPrototype(WeakSet, 'weakset', isWeakSetObject);
registerPrototype(ArrayBuffer, 'arraybuffer', isArrayBufferObject);
registerPrototype(globalThis.SharedArrayBuffer, 'sharedarraybuffer', isSharedArrayBufferObject);
registerPrototype(DataView, 'dataview', isDataViewObject);
registerPrototype(Promise, 'promise', isPromiseObject);
registerPrototype(Boolean, 'boolean', isBoxedPrimitive);
registerPrototype(Number, 'number', isBoxedPrimitive);
registerPrototype(String, 'string', isBoxedPrimitive);
registerPrototype(globalThis.BigInt, 'bigint', isBoxedPrimitive);
registerPrototype(Symbol, 'symbol', isBoxedPrimitive);
for (const name of [
  'Error',
  'TypeError',
  'RangeError',
  'SyntaxError',
  'ReferenceError',
  'EvalError',
  'URIError',
  'AggregateError',
]) {
  registerPrototype((globalThis as Record<string, unknown>)[name], 'error', isErrorObject);
}
for (const name of [
  'Int8Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'Int16Array',
  'Uint16Array',
  'Int32Array',
  'Uint32Array',
  'Float32Array',
  'Float64Array',
  'BigInt64Array',
  'BigUint64Array',
]) {
  registerPrototype(
    (globalThis as Record<string, unknown>)[name],
    name.toLowerCase(),
    (value) => typedArrayName(value) === name,
  );
}
registerPrototype(
  (globalThis as { Buffer?: unknown }).Buffer,
  'buffer',
  (value) => typedArrayName(value) !== undefined,
);

function getObjectType(obj: object): string {
  try {
    if (Array.isArray(obj)) return 'array';
  } catch {
    return 'object'; // revoked proxy
  }

  let proto: object | null;
  try {
    proto = Object.getPrototypeOf(obj) as object | null;
  } catch {
    return 'object'; // throwing getPrototypeOf trap
  }

  if (proto !== null && proto !== ObjectPrototype) {
    const known = PROTO_TYPES.get(proto);
    if (known !== undefined && known[1](obj)) return known[0];
  }

  const tag = safeTag(obj);

  if (tag === '[object Object]') {
    // Fast path for plain and null-prototype objects (the most common input).
    if (proto === ObjectPrototype || proto === null) {
      if (isNodeStream(obj)) return 'stream';
      return isEventEmitterLike(obj) ? 'eventemitter' : 'object';
    }
    return getOtherObjectType(obj, tag, false);
  }

  const verify = VERIFIERS[tag];
  const claimsBuiltin = verify !== undefined && hasOwn.call(VERIFIERS, tag);
  if (claimsBuiltin && verify(obj)) {
    return TAG_TYPES[tag] as TypeName;
  }

  const typedArray = typedArrayName(obj);
  if (typedArray !== undefined) {
    return isNodeBuffer(obj) ? 'buffer' : typedArray.toLowerCase();
  }

  // A genuine built-in whose tag was overridden, e.g. Object.assign(new Date(), { [Symbol.toStringTag]: 'X' }).
  const builtin = getBrandedType(obj);
  if (builtin) return builtin;

  return getOtherObjectType(obj, tag, claimsBuiltin);
}

function getOtherObjectType(obj: object, tag: string, claimsBuiltin: boolean): string {
  if (isGlobalObject(obj)) return 'global';

  const dom = getDomType(obj);
  if (dom) return dom;

  if (isNodeStream(obj)) return 'stream';

  // A tag that claims a built-in but failed its brand check is not used as a name.
  const custom = getCustomName(obj, claimsBuiltin ? '[object Object]' : tag);
  if (custom) return custom;

  if (isEventEmitterLike(obj)) return 'eventemitter';

  return 'object';
}

/**
 * Same-realm built-ins whose `Symbol.toStringTag` was overridden. The cheap
 * `instanceof` pre-check keeps objects with ordinary custom tags (URL, iterators,
 * class instances) from paying for failing brand checks.
 */
function getBrandedType(obj: object): TypeName | null {
  try {
    if (obj instanceof Date) return isDateObject(obj) ? 'date' : null;
    if (obj instanceof RegExp) return isRegExpObject(obj) ? 'regexp' : null;
    if (obj instanceof Map) return isMapObject(obj) ? 'map' : null;
    if (obj instanceof Set) return isSetObject(obj) ? 'set' : null;
    if (obj instanceof WeakMap) return isWeakMapObject(obj) ? 'weakmap' : null;
    if (obj instanceof WeakSet) return isWeakSetObject(obj) ? 'weakset' : null;
    if (obj instanceof ArrayBuffer) return isArrayBufferObject(obj) ? 'arraybuffer' : null;
    if (obj instanceof DataView) return isDataViewObject(obj) ? 'dataview' : null;
    if (typeof SharedArrayBuffer === 'function' && obj instanceof SharedArrayBuffer) {
      return isSharedArrayBufferObject(obj) ? 'sharedarraybuffer' : null;
    }
  } catch {
    // Throwing getPrototypeOf trap.
  }
  return null;
}

/**
 * Name from a custom `Symbol.toStringTag` or the constructor's name, lower-cased
 * (e.g. `class Foo {}` -> 'foo', URL -> 'url'). Names that collide with a built-in
 * type name are ignored, and `constructor` must be a real function, so data such as
 * `JSON.parse('{"constructor":{"name":"Array"}}')` stays 'object'.
 */
function getCustomName(obj: object, tag: string): string | null {
  if (tag !== '[object Object]') {
    const name = tag.slice(8, -1).toLowerCase();
    if (name && !RESERVED_NAMES.has(name)) return name;
  }

  let ctor: unknown;
  try {
    ctor = (obj as { constructor?: unknown }).constructor;
  } catch {
    return null; // Throwing getter or revoked proxy
  }
  if (typeof ctor !== 'function' || ctor === Object) return null;

  const cached = constructorNames.get(ctor);
  if (cached !== undefined) return cached;
  let result: string | null = null;
  try {
    const ctorName: unknown = (ctor as { name?: unknown }).name;
    if (typeof ctorName === 'string' && ctorName !== '' && ctorName !== 'Object') {
      const name = ctorName.toLowerCase();
      if (!RESERVED_NAMES.has(name)) result = name;
    }
  } catch {
    return null; // Throwing `name` getter (not cached: it may be stateful)
  }
  constructorNames.set(ctor, result);
  return result;
}

/** Lower-cased constructor names; class names are fixed once defined. */
const constructorNames: WeakMap<object, string | null> = new WeakMap();

function isNodeBuffer(obj: object): boolean {
  const NodeBuffer = (globalThis as { Buffer?: { isBuffer?: (value: unknown) => boolean } }).Buffer;
  return !!NodeBuffer && typeof NodeBuffer.isBuffer === 'function' && NodeBuffer.isBuffer(obj);
}

/** Node.js streams (readable, writable, duplex, transform): event emitters with `pipe`. */
export function isNodeStream(obj: unknown): boolean {
  try {
    return (
      obj !== null &&
      typeof obj === 'object' &&
      typeof (obj as any).pipe === 'function' &&
      typeof (obj as any).on === 'function'
    );
  } catch {
    return false;
  }
}

export function isEventEmitterLike(obj: unknown): boolean {
  try {
    return (
      obj !== null &&
      typeof obj === 'object' &&
      typeof (obj as any).on === 'function' &&
      typeof (obj as any).emit === 'function' &&
      typeof (obj as any).removeListener === 'function'
    );
  } catch {
    return false;
  }
}

function isWindowObject(obj: object): boolean {
  try {
    return (obj as { window?: unknown }).window === obj;
  } catch {
    return false;
  }
}

function isDocumentNode(obj: object): boolean {
  try {
    return (obj as { nodeType?: unknown }).nodeType === 9;
  } catch {
    return false;
  }
}

function getDomType(obj: object): TypeName | null {
  const DomNode = (globalThis as { Node?: unknown }).Node;
  if (typeof DomNode !== 'function') return null;
  try {
    if (!(obj instanceof (DomNode as new () => object))) return null;
    const nodeType: unknown = (obj as { nodeType?: unknown }).nodeType;
    if (nodeType === 1) return 'element';
    if (nodeType === 9) return 'document';
    return 'node';
  } catch {
    return null;
  }
}

/** The global object (`globalThis`, which is also `global`, `window` or `self`). */
export function isGlobalObject(obj: unknown): boolean {
  return obj === globalThis;
}
