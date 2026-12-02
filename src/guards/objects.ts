import {
  isDateObject,
  isRegExpObject,
  isErrorObject,
  isPromiseObject,
  isArgumentsObject,
  isMapObject,
  isSetObject,
  getNodeUtilTypes,
} from '../core/brand';
import {
  getFunctionType,
  isNodeStream,
  isEventEmitterLike,
  isGlobalObject,
} from '../core/native-types';

/**
 * Runs a guard's checks. Revoked proxies, throwing proxy traps and throwing getters
 * make a guard return false instead of throwing (as `kindOf` never throws).
 */
function safely(check: () => boolean): boolean {
  try {
    return check();
  } catch {
    return false;
  }
}

export function isObject(value: unknown): value is object {
  return value !== null && typeof value === 'object';
}

export function isArray<T = unknown>(value: unknown): value is T[] {
  try {
    return Array.isArray(value);
  } catch {
    return false; // revoked proxy
  }
}

export function isFunction(value: unknown): value is (...args: any[]) => any {
  return typeof value === 'function';
}

/** Real Date objects from any realm (including invalid dates; see `isValidDate`). */
export function isDate(value: unknown): value is Date {
  return isDateObject(value);
}

/** A real Date whose time value is not NaN. */
export function isValidDate(value: unknown): value is Date {
  return isDateObject(value) && !Number.isNaN(value.getTime());
}

export function isRegExp(value: unknown): value is RegExp {
  return isRegExpObject(value);
}

const nativeIsError = (Error as { isError?: (value: unknown) => boolean }).isError;

/**
 * Real Error objects from any realm, including subclasses. Like `kindOf`, it checks
 * the internal error brand, so plain look-alikes (`{ name, message, stack }`,
 * `Object.create(Error.prototype)`) are not errors. Errors whose `Symbol.toStringTag`
 * is overridden (e.g. `DOMException`) are errors too; on engines without
 * `Error.isError` those are recognised in the same realm only.
 */
export function isError(value: unknown): value is Error {
  if (isErrorObject(value)) return true;
  if (value === null || typeof value !== 'object') return false;
  return safely(() =>
    typeof nativeIsError === 'function'
      ? nativeIsError(value)
      : value instanceof Error && Object.prototype.hasOwnProperty.call(value, 'stack'),
  );
}

/**
 * Native promises (any realm). Plain thenables are not promises: they may lack
 * `catch`/`finally`. Use `isThenable` to accept any object with a `then` method.
 */
export function isPromise<T = unknown>(value: unknown): value is Promise<T> {
  return isPromiseObject(value);
}

export function isArguments(value: unknown): value is IArguments {
  return isArgumentsObject(value);
}

export function isBuffer(value: unknown): value is Buffer {
  return safely(
    () =>
      typeof Buffer !== 'undefined' &&
      value !== null &&
      typeof value === 'object' &&
      'isBuffer' in Buffer &&
      (Buffer as typeof Buffer & { isBuffer: (obj: unknown) => boolean }).isBuffer(value),
  );
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (!isObject(value)) return false;

  return safely(() => {
    const proto: unknown = Object.getPrototypeOf(value);
    if (proto === null) return true;

    const Ctor: unknown =
      Object.prototype.hasOwnProperty.call(proto, 'constructor') &&
      (proto as { constructor: unknown }).constructor;
    return (
      typeof Ctor === 'function' &&
      Ctor instanceof Ctor &&
      Function.prototype.toString.call(Ctor) === Function.prototype.toString.call(Object)
    );
  });
}

export function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  return safely(() => {
    if (typeof value === 'string' || Array.isArray(value)) return value.length === 0;
    if (isMapObject(value) || isSetObject(value)) return value.size === 0;
    if (isPlainObject(value)) return Object.keys(value).length === 0;
    return false;
  });
}

export function isEmptyArray(value: unknown): value is [] {
  return isArray(value) && value.length === 0;
}

export function isEmptyObject(value: unknown): value is Record<string, never> {
  return isPlainObject(value) && safely(() => Object.keys(value).length === 0);
}

export function hasLength(value: unknown): value is { length: number } {
  return safely(
    () =>
      value !== null &&
      value !== undefined &&
      (typeof value === 'object' || typeof value === 'string') &&
      (typeof value === 'string' || 'length' in value) &&
      typeof (value as any).length === 'number',
  );
}

export function hasSize(value: unknown): value is { size: number } {
  return safely(
    () =>
      value !== null &&
      value !== undefined &&
      typeof value === 'object' &&
      'size' in value &&
      typeof (value as any).size === 'number',
  );
}

export function isArrayLike<T = unknown>(value: unknown): value is ArrayLike<T> {
  return safely(
    () =>
      value !== null &&
      value !== undefined &&
      typeof value !== 'function' &&
      hasLength(value) &&
      (value as any).length >= 0 &&
      (value as any).length <= Number.MAX_SAFE_INTEGER,
  );
}

export function isIterable<T = unknown>(value: unknown): value is Iterable<T> {
  return safely(
    () =>
      value !== null &&
      value !== undefined &&
      typeof (value as any)[Symbol.iterator] === 'function',
  );
}

export function isAsyncIterable<T = unknown>(value: unknown): value is AsyncIterable<T> {
  return safely(
    () =>
      value !== null &&
      value !== undefined &&
      typeof (value as any)[Symbol.asyncIterator] === 'function',
  );
}

/**
 * True when `new value()` is allowed (classes, ordinary and bound functions, native
 * constructors). Arrow functions, methods, async and generator functions are not
 * constructors. Decided by the engine without running `value`.
 */
export function isConstructor(value: unknown): value is new (...args: any[]) => any {
  if (typeof value !== 'function') return false;
  try {
    // Reflect.construct validates `newTarget` is a constructor before doing anything
    // else; constructing Object with it only reads `value.prototype`.
    Reflect.construct(Object, [], value);
    return true;
  } catch {
    return false;
  }
}

export function isThenable<T = unknown>(value: unknown): value is PromiseLike<T> {
  return safely(
    () =>
      value !== null &&
      (typeof value === 'object' || typeof value === 'function') &&
      'then' in value &&
      typeof (value as any).then === 'function',
  );
}

export function isObservable(value: unknown): value is { subscribe: (...args: any[]) => any } {
  return safely(
    () =>
      value !== null &&
      typeof value === 'object' &&
      'subscribe' in value &&
      typeof (value as any).subscribe === 'function',
  );
}

export function isGenerator(value: unknown): value is Generator {
  return safely(
    () =>
      value !== null &&
      typeof value === 'object' &&
      typeof (value as any).next === 'function' &&
      typeof (value as any).throw === 'function' &&
      typeof (value as any).return === 'function',
  );
}

export function isAsyncGenerator(value: unknown): value is AsyncGenerator {
  return safely(
    () =>
      value !== null &&
      typeof value === 'object' &&
      typeof (value as any).next === 'function' &&
      typeof (value as any).throw === 'function' &&
      typeof (value as any).return === 'function' &&
      isAsyncIterable(value),
  );
}

export function isGeneratorFunction(value: unknown): value is GeneratorFunction {
  return (
    typeof value === 'function' &&
    getFunctionType(value as (...args: any[]) => any) === 'generatorfunction'
  );
}

export function isAsyncFunction(value: unknown): value is (...args: any[]) => Promise<unknown> {
  return (
    typeof value === 'function' &&
    getFunctionType(value as (...args: any[]) => any) === 'asyncfunction'
  );
}

export function isAsyncGeneratorFunction(
  value: unknown,
): value is (...args: any[]) => AsyncGenerator {
  return (
    typeof value === 'function' &&
    getFunctionType(value as (...args: any[]) => any) === 'asyncgeneratorfunction'
  );
}

/**
 * Proxy detection. Proxies are transparent by design, so this is only possible with
 * engine support: on Node.js >= 20.16 / 22.3 it uses `util.types.isProxy` (loaded via
 * `process.getBuiltinModule`). Everywhere else (browsers, older Node) it returns false.
 * `kindOf` never reports 'proxy'; it reports the proxied value's type.
 */
export function isProxy(value: unknown): value is object {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return false;
  }
  const types = getNodeUtilTypes();
  return !!types && typeof types.isProxy === 'function' && types.isProxy(value);
}

// Error type guards (cross-realm errors are matched by brand and constructor name)
function isErrorOfKind(value: unknown, Ctor: new () => Error, name: string): boolean {
  return safely(() => {
    if (value instanceof Ctor) return true;
    if (!isErrorObject(value) || value instanceof Error) return false;
    const ctor: unknown = (value as { constructor?: unknown }).constructor;
    return typeof ctor === 'function' && (ctor as { name?: unknown }).name === name;
  });
}

export function isTypeError(value: unknown): value is TypeError {
  return isErrorOfKind(value, TypeError, 'TypeError');
}

export function isRangeError(value: unknown): value is RangeError {
  return isErrorOfKind(value, RangeError, 'RangeError');
}

export function isSyntaxError(value: unknown): value is SyntaxError {
  return isErrorOfKind(value, SyntaxError, 'SyntaxError');
}

export function isReferenceError(value: unknown): value is ReferenceError {
  return isErrorOfKind(value, ReferenceError, 'ReferenceError');
}

export function isEvalError(value: unknown): value is EvalError {
  return isErrorOfKind(value, EvalError, 'EvalError');
}

export function isURIError(value: unknown): value is URIError {
  return isErrorOfKind(value, URIError, 'URIError');
}

// Node.js specific guards
/** Node.js-style streams: event emitters with a `pipe` method (what `kindOf` reports as 'stream'). */
export function isStream(value: unknown): value is NodeJS.ReadableStream | NodeJS.WritableStream {
  return isNodeStream(value);
}

export function isEventEmitter(value: unknown): value is NodeJS.EventEmitter {
  return isEventEmitterLike(value);
}

// DOM specific guards
// instanceof runs getPrototypeOf, which throws for revoked proxies
export function isElement(value: unknown): value is Element {
  return typeof Element !== 'undefined' && safely(() => value instanceof Element);
}

export function isNode(value: unknown): value is Node {
  return typeof Node !== 'undefined' && safely(() => value instanceof Node);
}

export function isWindow(value: unknown): value is Window {
  return typeof Window !== 'undefined' && safely(() => value instanceof Window);
}

export function isDocument(value: unknown): value is Document {
  return typeof Document !== 'undefined' && safely(() => value instanceof Document);
}

export function isGlobal(value: unknown): value is typeof globalThis {
  return isGlobalObject(value);
}
