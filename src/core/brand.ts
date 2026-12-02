/**
 * Brand checks: decide whether a value really carries a built-in's internal slots
 * (a real Date, Map, typed array, ...), instead of trusting `instanceof`,
 * `constructor.name` or `Symbol.toStringTag`, which are all user-controllable and
 * fail across realms (iframes, `vm` contexts).
 *
 * Each check calls a built-in method or getter that throws (or returns undefined)
 * when the receiver lacks the internal slot. For genuine values nothing throws, so
 * the cost on the hot path is one native call.
 */

type AnyFunction = (...args: any[]) => any;

const objectToString = Object.prototype.toString;
const hasOwn = Object.prototype.hasOwnProperty;
const toStringTag = Symbol.toStringTag;

function getter(proto: object, key: PropertyKey): AnyFunction | undefined {
  const descriptor = Object.getOwnPropertyDescriptor(proto, key);
  return descriptor && typeof descriptor.get === 'function' ? descriptor.get : undefined;
}

/** Calls `method` with `value` as receiver; true when it does not throw. */
function accepts(method: AnyFunction | undefined, value: unknown): boolean {
  if (!method) return false;
  try {
    method.call(value);
    return true;
  } catch {
    return false;
  }
}

const dateGetTime = Date.prototype.getTime;
const regExpSource = getter(RegExp.prototype, 'source');
const mapSize = getter(Map.prototype, 'size');
const setSize = getter(Set.prototype, 'size');
const weakMapHas = WeakMap.prototype.has as AnyFunction;
const weakSetHas = WeakSet.prototype.has as AnyFunction;
const arrayBufferByteLength = getter(ArrayBuffer.prototype, 'byteLength');
const sharedArrayBufferByteLength =
  typeof SharedArrayBuffer === 'function'
    ? getter(SharedArrayBuffer.prototype, 'byteLength')
    : undefined;
// `buffer` (unlike `byteLength`) does not throw for a DataView over a detached buffer.
const dataViewBuffer = getter(DataView.prototype, 'buffer');
// %TypedArray%.prototype[@@toStringTag] returns the element type name for typed arrays
// and undefined for everything else, without throwing.
const typedArrayTag = getter(Object.getPrototypeOf(Int8Array.prototype) as object, toStringTag);
const bigIntValueOf =
  typeof BigInt === 'function' ? (BigInt.prototype.valueOf as AnyFunction) : undefined;
const symbolValueOf = Symbol.prototype.valueOf as AnyFunction;
const stringValueOf = String.prototype.valueOf as AnyFunction;
const numberValueOf = Number.prototype.valueOf as AnyFunction;
const booleanValueOf = Boolean.prototype.valueOf as AnyFunction;

function isObjectLike(value: unknown): value is object {
  return value !== null && typeof value === 'object';
}

/** `Object.prototype.toString` that never throws (revoked proxies, throwing tag getters). */
export function safeTag(value: unknown): string {
  try {
    return objectToString.call(value);
  } catch {
    return '[object Object]';
  }
}

/**
 * True when `Object.prototype.toString` reported a builtin tag (Array, Arguments,
 * Error, Boolean, Number, String, Date, RegExp) from the internal slot rather than
 * from a `Symbol.toStringTag` property. The builtin tag is only used when the
 * value has no string-valued `Symbol.toStringTag`.
 */
export function hasNoStringTag(value: object): boolean {
  try {
    return typeof (value as any)[toStringTag] !== 'string';
  } catch {
    return false;
  }
}

export function isDateObject(value: unknown): value is Date {
  return isObjectLike(value) && accepts(dateGetTime, value);
}

export function isRegExpObject(value: unknown): value is RegExp {
  // The `source` getter special-cases %RegExp.prototype% itself, which is not a RegExp.
  return isObjectLike(value) && value !== RegExp.prototype && accepts(regExpSource, value);
}

export function isMapObject(value: unknown): value is Map<unknown, unknown> {
  return isObjectLike(value) && accepts(mapSize, value);
}

export function isSetObject(value: unknown): value is Set<unknown> {
  return isObjectLike(value) && accepts(setSize, value);
}

export function isWeakMapObject(value: unknown): value is WeakMap<object, unknown> {
  return isObjectLike(value) && accepts(weakMapHas, value);
}

export function isWeakSetObject(value: unknown): value is WeakSet<object> {
  return isObjectLike(value) && accepts(weakSetHas, value);
}

export function isArrayBufferObject(value: unknown): value is ArrayBuffer {
  return isObjectLike(value) && accepts(arrayBufferByteLength, value);
}

export function isSharedArrayBufferObject(value: unknown): value is SharedArrayBuffer {
  return isObjectLike(value) && accepts(sharedArrayBufferByteLength, value);
}

export function isDataViewObject(value: unknown): value is DataView {
  return isObjectLike(value) && accepts(dataViewBuffer, value);
}

/**
 * Element type name of a typed array (`'Uint8Array'`, `'Float64Array'`, ...) or
 * undefined when `value` is not a typed array. Works across realms.
 */
export function typedArrayName(value: unknown): string | undefined {
  if (!isObjectLike(value) || !typedArrayTag) return undefined;
  try {
    const name: unknown = typedArrayTag.call(value);
    return typeof name === 'string' ? name : undefined;
  } catch {
    return undefined;
  }
}

/** Real `Error` instances (any realm, any subclass), without trusting `Symbol.toStringTag`. */
export function isErrorObject(value: unknown): value is Error {
  return isObjectLike(value) && safeTag(value) === '[object Error]' && hasNoStringTag(value);
}

/** Real `arguments` objects (the builtin tag cannot come from an ordinary object). */
export function isArgumentsObject(value: unknown): value is IArguments {
  return isObjectLike(value) && safeTag(value) === '[object Arguments]' && hasNoStringTag(value);
}

/**
 * Promises. There is no side-effect-free brand check for promises (`then` marks a
 * rejected promise as handled), so this accepts same-realm `instanceof Promise` and,
 * for other realms, values whose `Promise` tag is inherited and that have a `then`
 * method. Plain thenables are not promises; use `isThenable` for those.
 */
export function isPromiseObject(value: unknown): value is Promise<unknown> {
  if (!isObjectLike(value)) return false;
  try {
    if (value instanceof Promise) return true;
    return (
      safeTag(value) === '[object Promise]' &&
      !hasOwn.call(value, toStringTag) &&
      typeof (value as { then?: unknown }).then === 'function'
    );
  } catch {
    return false;
  }
}

/** Unwraps `new String('x')`, `new Number(1)`, `Object(1n)`, ... ; other values unchanged. */
export function unboxPrimitive(value: unknown): unknown {
  if (!isObjectLike(value)) return value;
  switch (safeTag(value)) {
    case '[object String]':
      return callOr(stringValueOf, value);
    case '[object Number]':
      return callOr(numberValueOf, value);
    case '[object Boolean]':
      return callOr(booleanValueOf, value);
    case '[object BigInt]':
      return callOr(bigIntValueOf, value);
    case '[object Symbol]':
      return callOr(symbolValueOf, value);
    default:
      return value;
  }
}

function callOr(method: AnyFunction | undefined, value: object): unknown {
  if (!method) return value;
  try {
    return method.call(value);
  } catch {
    return value;
  }
}

/** True for boxed primitives (`new String('x')`, `Object(1n)`, ...). */
export function isBoxedPrimitive(value: unknown): boolean {
  return isObjectLike(value) && unboxPrimitive(value) !== value;
}

type NodeUtilTypes = { isProxy?: (value: unknown) => boolean };
let utilTypes: NodeUtilTypes | null | undefined;

/**
 * Node's `util.types`, loaded through `process.getBuiltinModule` (Node >= 20.16 / 22.3)
 * so the ESM and browser builds stay free of `require`. Null elsewhere.
 */
export function getNodeUtilTypes(): NodeUtilTypes | null {
  if (utilTypes === undefined) {
    utilTypes = null;
    try {
      const proc = (globalThis as { process?: { getBuiltinModule?: (id: string) => unknown } })
        .process;
      if (proc && typeof proc.getBuiltinModule === 'function') {
        const util = proc.getBuiltinModule('node:util') as { types?: NodeUtilTypes } | undefined;
        utilTypes = util && util.types ? util.types : null;
      }
    } catch {
      utilTypes = null;
    }
  }
  return utilTypes;
}
