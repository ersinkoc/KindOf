/**
 * Regression tests for the 1.1.0 hardening: every value kind, spoofing, cross-realm
 * values, guard/kindOf agreement, converters on unusual input and plugin bookkeeping.
 */
import * as vm from 'vm';
import * as util from 'util';
import { EventEmitter } from 'events';
import { Readable } from 'stream';
import {
  kindOf,
  fastKindOf,
  isType,
  assertType,
  ensureType,
  getDetailedType,
  enableCache,
  disableCache,
  clearCache,
  validateSchema,
  createKindOfInstance,
  createPlugin,
  toString,
  toNumber,
  toBoolean,
  toBigInt,
  toSymbol,
  toArray,
  toObject,
  toMap,
  toSet,
  toError,
  getTypeStats,
  getTypeCategory,
  toTypedArray,
  toBuffer,
  toPromise,
  coerceType,
  inspect,
  inspectType,
} from '../../src';
import * as guards from '../../src/guards';
import { getNativeType, getFunctionType } from '../../src/core/native-types';
import {
  unboxPrimitive,
  isBoxedPrimitive,
  typedArrayName,
  isPromiseObject,
  safeTag,
  hasNoStringTag,
} from '../../src/core/brand';

function args(..._rest: unknown[]): IArguments {
  // eslint-disable-next-line prefer-rest-params -- builds a real arguments object to classify
  return arguments;
}

function tagged<T extends object>(target: T, tag: string): T {
  return Object.defineProperty(target, Symbol.toStringTag, { value: tag, configurable: true });
}

function revokedProxy<T extends object>(target: T): T {
  const { proxy, revoke } = Proxy.revocable(target, {});
  revoke();
  return proxy;
}

describe('kindOf: every value kind', () => {
  const cases: Array<[string, unknown, string]> = [
    ['undefined', undefined, 'undefined'],
    ['null', null, 'null'],
    ['boolean', false, 'boolean'],
    ['number', 1, 'number'],
    ['NaN', NaN, 'number'],
    ['string', 'x', 'string'],
    ['symbol', Symbol('s'), 'symbol'],
    ['bigint', 1n, 'bigint'],
    ['new String', new String('x'), 'string'],
    ['new Number', new Number(1), 'number'],
    ['new Boolean', new Boolean(false), 'boolean'],
    ['Object(1n)', Object(1n), 'bigint'],
    ['Object(Symbol())', Object(Symbol('s')), 'symbol'],
    ['plain object', { a: 1 }, 'object'],
    ['null-prototype object', Object.create(null), 'object'],
    [
      'null-prototype with constructor key',
      Object.assign(Object.create(null), { constructor: 'x' }),
      'object',
    ],
    ['array', [1], 'array'],
    ['arguments', args(1, 2), 'arguments'],
    ['function', function named() {}, 'function'],
    ['arrow', () => {}, 'function'],
    ['class', class A {}, 'function'],
    ['bound', function () {}.bind(null), 'function'],
    ['native', Math.max, 'function'],
    ['async function', async function () {}, 'asyncfunction'],
    ['async arrow', async () => {}, 'asyncfunction'],
    ['async method', { async m() {} }.m, 'asyncfunction'],
    ['generator function', function* () {}, 'generatorfunction'],
    ['generator method', { *g() {} }.g, 'generatorfunction'],
    ['async generator function', async function* () {}, 'asyncgeneratorfunction'],
    ['date', new Date(), 'date'],
    ['invalid date', new Date('nope'), 'date'],
    ['regexp', /x/g, 'regexp'],
    ['error', new Error('x'), 'error'],
    ['TypeError', new TypeError('x'), 'error'],
    ['Error subclass', new (class MyError extends Error {})('x'), 'error'],
    ['AggregateError', new (globalThis as any).AggregateError([], 'x'), 'error'],
    ['map', new Map(), 'map'],
    ['Map subclass', new (class M extends Map {})(), 'map'],
    ['set', new Set(), 'set'],
    ['weakmap', new WeakMap(), 'weakmap'],
    ['weakset', new WeakSet(), 'weakset'],
    ['weakref', new (globalThis as any).WeakRef({}), 'weakref'],
    ['promise', Promise.resolve(1), 'promise'],
    ['arraybuffer', new ArrayBuffer(1), 'arraybuffer'],
    ['sharedarraybuffer', new SharedArrayBuffer(1), 'sharedarraybuffer'],
    ['dataview', new DataView(new ArrayBuffer(1)), 'dataview'],
    ['int8array', new Int8Array(1), 'int8array'],
    ['uint8array', new Uint8Array(1), 'uint8array'],
    ['uint8clampedarray', new Uint8ClampedArray(1), 'uint8clampedarray'],
    ['int16array', new Int16Array(1), 'int16array'],
    ['uint16array', new Uint16Array(1), 'uint16array'],
    ['int32array', new Int32Array(1), 'int32array'],
    ['uint32array', new Uint32Array(1), 'uint32array'],
    ['float32array', new Float32Array(1), 'float32array'],
    ['float64array', new Float64Array(1), 'float64array'],
    ['bigint64array', new BigInt64Array(1), 'bigint64array'],
    ['biguint64array', new BigUint64Array(1), 'biguint64array'],
    ['typed array subclass', new (class X extends Uint8Array {})(1), 'uint8array'],
    ['buffer', Buffer.from('x'), 'buffer'],
    ['stream', new Readable(), 'stream'],
    ['eventemitter', new EventEmitter(), 'eventemitter'],
    ['globalThis', globalThis, 'global'],
    ['class instance', new (class Foo {})(), 'foo'],
    ['URL', new URL('http://example.com'), 'url'],
    ['custom toStringTag', { [Symbol.toStringTag]: 'Custom' }, 'custom'],
  ];

  test.each(cases)('%s', (_name, value, expected) => {
    expect(kindOf(value)).toBe(expected);
  });

  test('never throws on revoked proxies', () => {
    expect(kindOf(revokedProxy({}))).toBe('object');
    expect(kindOf(revokedProxy([]))).toBe('object');
    expect(kindOf(revokedProxy(function () {}))).toBe('function');
    expect(fastKindOf(revokedProxy({}))).toBe('object');
    expect(() => getDetailedType(revokedProxy({}))).not.toThrow();
    expect(() => inspect(revokedProxy({}))).not.toThrow();
  });

  test('proxies report their target type when the target has no internal slots', () => {
    expect(kindOf(new Proxy([], {}))).toBe('array');
    expect(kindOf(new Proxy({}, {}))).toBe('object');
    expect(kindOf(new Proxy(function () {}, {}))).toBe('function');
    expect(kindOf(new Proxy(new (class Foo {})(), {}))).toBe('foo');
    // A proxied Map has no [[MapData]]: Map methods throw on it, so it is not a 'map'
    const proxiedMap = new Proxy(new Map(), {});
    expect(() => (proxiedMap as Map<unknown, unknown>).size).toThrow(TypeError);
    expect(kindOf(proxiedMap)).toBe('object');
    expect(guards.isMap(proxiedMap)).toBe(false);
  });

  test('throwing getPrototypeOf trap does not throw', () => {
    const hostile = new Proxy(
      {},
      {
        getPrototypeOf() {
          throw new Error('trap');
        },
        get() {
          throw new Error('trap');
        },
      },
    );
    expect(kindOf(hostile)).toBe('object');
    const hostileFn = new Proxy(function () {}, {
      getPrototypeOf() {
        throw new Error('trap');
      },
    });
    expect(kindOf(hostileFn)).toBe('function');
    const tagged = new Proxy(
      { [Symbol.toStringTag]: 'Odd' },
      {
        getPrototypeOf() {
          throw new Error('trap');
        },
      },
    );
    expect(kindOf(tagged)).toBe('object');
  });
});

describe('spoofing cannot fake built-in types', () => {
  test('JSON data with a constructor.name is a plain object', () => {
    for (const name of ['Array', 'Date', 'Null', 'Map', 'Promise']) {
      const value = JSON.parse(`{"constructor":{"name":"${name}"}}`);
      expect(kindOf(value)).toBe('object');
    }
  });

  test('schema validation cannot be bypassed with JSON constructor names', () => {
    const input = JSON.parse('{"createdAt":{"constructor":{"name":"Date"}}}');
    expect(validateSchema(input, { createdAt: 'date' }).valid).toBe(false);
  });

  test('Symbol.toStringTag naming a built-in is ignored', () => {
    for (const tag of [
      'Array',
      'Date',
      'Null',
      'Undefined',
      'String',
      'Promise',
      'Map',
      'Error',
      'Arguments',
      'Proxy',
      'BigInt',
      'Uint8Array',
      'Window',
      'HTMLDocument',
    ]) {
      const value = { [Symbol.toStringTag]: tag };
      expect(kindOf(value)).toBe('object');
      expect(isType(value, 'date')).toBe(false);
    }
    expect(() => toString({ [Symbol.toStringTag]: 'Date' })).not.toThrow();
  });

  test('constructors named like built-ins do not produce built-in types', () => {
    class Node {}
    class Element {}
    expect(kindOf(new Node())).toBe('object');
    expect(kindOf(new Element())).toBe('object');
    expect(kindOf({ constructor: Date })).toBe('object');
  });

  test('a spoofed tag on a real built-in does not hide it', () => {
    expect(kindOf(tagged([], 'Map'))).toBe('array');
    expect(kindOf(tagged(new Date(), 'Foo'))).toBe('date');
    expect(kindOf(tagged(new Date(), 'Map'))).toBe('date');
    expect(kindOf(tagged(/x/, 'Foo'))).toBe('regexp');
    expect(kindOf(tagged(new Map(), 'Foo'))).toBe('map');
    expect(kindOf(tagged(new Set(), 'Foo'))).toBe('set');
    expect(kindOf(tagged(new WeakMap(), 'Foo'))).toBe('weakmap');
    expect(kindOf(tagged(new WeakSet(), 'Foo'))).toBe('weakset');
    expect(kindOf(tagged(new ArrayBuffer(1), 'Foo'))).toBe('arraybuffer');
    expect(kindOf(tagged(new SharedArrayBuffer(1), 'Foo'))).toBe('sharedarraybuffer');
    expect(kindOf(tagged(new DataView(new ArrayBuffer(1)), 'Foo'))).toBe('dataview');
    expect(
      kindOf(Object.defineProperty(new Uint16Array(1), Symbol.toStringTag, { value: 'Foo' })),
    ).toBe('uint16array');
  });

  test('function source text and own toString are not trusted', () => {
    const fake = Object.assign(function () {}, { toString: () => 'async function x() {}' });
    expect(kindOf(fake)).toBe('function');
    expect(guards.isAsyncFunction(fake)).toBe(false);
    const tagged = Object.defineProperty(function () {}, Symbol.toStringTag, {
      value: 'AsyncFunction',
    });
    expect(kindOf(tagged)).toBe('function');
    const reparented = Object.setPrototypeOf(
      function () {},
      Object.getPrototypeOf(async function () {}),
    );
    Object.defineProperty(reparented, Symbol.toStringTag, { value: 'GeneratorFunction' });
    expect(getFunctionType(reparented)).toBe('function');
    class Base {}
    class Derived extends Base {}
    expect(kindOf(Derived)).toBe('function');
    expect(kindOf(Object.setPrototypeOf(function () {}, null))).toBe('function');
  });

  test('thenables are not promises', () => {
    const thenable = { then() {} };
    expect(kindOf(thenable)).toBe('object');
    expect(guards.isPromise(thenable)).toBe(false);
    expect(guards.isThenable(thenable)).toBe(true);
    expect(isPromiseObject(Object.assign({ then() {} }, { [Symbol.toStringTag]: 'Promise' }))).toBe(
      false,
    );
    expect(isPromiseObject('x')).toBe(false);
  });

  test('prototype-only look-alikes fail guards', () => {
    expect(guards.isDate(Object.create(Date.prototype))).toBe(false);
    expect(guards.isRegExp(Object.create(RegExp.prototype))).toBe(false);
    expect(guards.isRegExp(RegExp.prototype)).toBe(false);
    expect(guards.isMap(Object.create(Map.prototype))).toBe(false);
    expect(guards.isSet(Object.create(Set.prototype))).toBe(false);
    expect(guards.isWeakMap(Object.create(WeakMap.prototype))).toBe(false);
    expect(guards.isWeakSet(Object.create(WeakSet.prototype))).toBe(false);
    expect(guards.isArrayBuffer(Object.create(ArrayBuffer.prototype))).toBe(false);
    expect(guards.isDataView(Object.create(DataView.prototype))).toBe(false);
    expect(guards.isUint8Array(Object.create(Uint8Array.prototype))).toBe(false);
    expect(kindOf(Object.create(Map.prototype))).toBe('object');
    expect(kindOf(Object.create(Date.prototype))).toBe('object');
    expect(toArray(Object.create(Map.prototype))).toHaveLength(1);
  });

  test('arguments-like objects are not arguments', () => {
    expect(kindOf({ callee() {}, length: 0 })).toBe('object');
    expect(guards.isArguments({ [Symbol.toStringTag]: 'Arguments' })).toBe(false);
    expect(guards.isArguments(args())).toBe(true);
  });
});

describe('cross-realm values', () => {
  const realm = (code: string): any => vm.runInNewContext(code);

  test('kindOf and guards agree', () => {
    const pairs: Array<[string, string, (v: unknown) => boolean]> = [
      ['[]', 'array', guards.isArray],
      ['new Date()', 'date', guards.isDate],
      ['/x/', 'regexp', guards.isRegExp],
      ['new Error("x")', 'error', guards.isError],
      ['new Map()', 'map', guards.isMap],
      ['new Set()', 'set', guards.isSet],
      ['new WeakMap()', 'weakmap', guards.isWeakMap],
      ['new WeakSet()', 'weakset', guards.isWeakSet],
      ['Promise.resolve()', 'promise', guards.isPromise],
      ['new ArrayBuffer(1)', 'arraybuffer', guards.isArrayBuffer],
      ['new DataView(new ArrayBuffer(1))', 'dataview', guards.isDataView],
      ['new Uint8Array(1)', 'uint8array', guards.isUint8Array],
      ['new Float64Array(1)', 'float64array', guards.isFloat64Array],
      ['(async () => {})', 'asyncfunction', guards.isAsyncFunction],
      ['(function* () {})', 'generatorfunction', guards.isGeneratorFunction],
      ['(async function* () {})', 'asyncgeneratorfunction', guards.isAsyncGeneratorFunction],
      ['(function () { return arguments; })()', 'arguments', guards.isArguments],
    ];
    for (const [code, type, guard] of pairs) {
      const value = realm(code);
      expect([code, kindOf(value)]).toEqual([code, type]);
      expect([code, guard(value)]).toEqual([code, true]);
      expect([code, isType(value, type as any)]).toEqual([code, true]);
    }
  });

  test('typed array guard excludes cross-realm DataView', () => {
    expect(guards.isTypedArray(realm('new DataView(new ArrayBuffer(1))'))).toBe(false);
    expect(guards.isTypedArray(realm('new Int8Array(1)'))).toBe(true);
  });

  test('cross-realm error subclasses', () => {
    expect(guards.isTypeError(realm('new TypeError("x")'))).toBe(true);
    expect(guards.isRangeError(realm('new TypeError("x")'))).toBe(false);
    expect(guards.isRangeError(realm('new RangeError("x")'))).toBe(true);
    expect(guards.isSyntaxError(realm('new SyntaxError("x")'))).toBe(true);
    expect(guards.isReferenceError(realm('new ReferenceError("x")'))).toBe(true);
    expect(guards.isEvalError(realm('new EvalError("x")'))).toBe(true);
    expect(guards.isURIError(realm('new URIError("x")'))).toBe(true);
    expect(guards.isTypeError(new TypeError('x'))).toBe(true);
    expect(guards.isTypeError({})).toBe(false);
    const hostile = realm(
      '(() => { const e = new TypeError("x"); Object.defineProperty(e, "constructor", { get() { throw new Error("no"); } }); return e; })()',
    );
    expect(guards.isTypeError(hostile)).toBe(false);
  });

  test('cross-realm plain object and boxed values', () => {
    expect(kindOf(realm('({})'))).toBe('object');
    expect(kindOf(realm('new String("x")'))).toBe('string');
    expect(guards.isPlainObject(realm('({})'))).toBe(true);
  });
});

describe('isType / assertType / ensureType narrowing', () => {
  test('boxed primitives do not narrow to primitive types', () => {
    const boxed = new Boolean(false);
    expect(kindOf(boxed)).toBe('boolean');
    expect(isType(boxed, 'boolean')).toBe(false);
    expect(isType(new String('x'), 'string')).toBe(false);
    expect(isType(Object(1n), 'bigint')).toBe(false);
    expect(isType(false, 'boolean')).toBe(true);
    expect(isType(null, 'null')).toBe(true);
    expect(ensureType(boxed, 'boolean', true)).toBe(true);
    expect(() => assertType(new Number(1), 'number')).toThrow(
      'Expected type "number" but got "number object"',
    );
    expect(() => assertType(1, 'string')).toThrow('Expected type "string" but got "number"');
  });

  test('narrowed values support the narrowed type at runtime', () => {
    const values: unknown[] = [new Date(), new Map([[1, 2]]), new Set([1]), Promise.resolve(), /x/];
    for (const value of values) {
      if (isType(value, 'date')) expect(typeof value.getTime()).toBe('number');
      if (isType(value, 'map')) expect(value.size).toBe(1);
      if (isType(value, 'set')) expect(value.size).toBe(1);
      if (isType(value, 'promise')) expect(typeof value.finally).toBe('function');
      if (isType(value, 'regexp')) expect(value.test('x')).toBe(true);
    }
  });

  test('validateSchema rejects boxed primitives and reports them', () => {
    const result = validateSchema(new String('x'), 'string');
    expect(result.valid).toBe(false);
    expect(result.errors[0]?.actual).toBe('string object');
  });
});

describe('guards', () => {
  test('isConstructor asks the engine', () => {
    expect(guards.isConstructor(class {})).toBe(true);
    expect(guards.isConstructor(function () {})).toBe(true);
    expect(guards.isConstructor(function () {}.bind(null))).toBe(true);
    expect(guards.isConstructor(Map)).toBe(true);
    expect(guards.isConstructor(function* () {})).toBe(false);
    expect(guards.isConstructor(async function () {})).toBe(false);
    expect(guards.isConstructor(() => {})).toBe(false);
    expect(guards.isConstructor({ m() {} }.m)).toBe(false);
    expect(guards.isConstructor(Math.max)).toBe(false);
    expect(guards.isConstructor({})).toBe(false);
  });

  test('isValidDate', () => {
    expect(guards.isValidDate(new Date())).toBe(true);
    expect(guards.isValidDate(new Date('nope'))).toBe(false);
    expect(guards.isValidDate(Date.now())).toBe(false);
  });

  test('isProxy uses util.types when the engine exposes it', () => {
    const supported = typeof (process as any).getBuiltinModule === 'function';
    expect(guards.isProxy(new Proxy({}, {}))).toBe(supported);
    expect(guards.isProxy(new Proxy(function () {}, {}))).toBe(supported);
    expect(guards.isProxy({})).toBe(false);
    expect(guards.isProxy(1)).toBe(false);
    expect(guards.isProxy(null)).toBe(false);
  });

  test('isProxy is false without process.getBuiltinModule', async () => {
    const original = Object.getOwnPropertyDescriptor(process, 'getBuiltinModule');
    Object.defineProperty(process, 'getBuiltinModule', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    try {
      {
        // A fresh module instance reads process.getBuiltinModule again
        vi.resetModules();
        const isolated = await import('../../src/guards/objects');
        expect(isolated.isProxy(new Proxy({}, {}))).toBe(false);
      }
      Object.defineProperty(process, 'getBuiltinModule', {
        value: () => {
          throw new Error('blocked');
        },
        configurable: true,
        writable: true,
      });
      {
        // A fresh module instance reads process.getBuiltinModule again
        vi.resetModules();
        const isolated = await import('../../src/guards/objects');
        expect(isolated.isProxy(new Proxy({}, {}))).toBe(false);
      }
      Object.defineProperty(process, 'getBuiltinModule', {
        value: () => ({}),
        configurable: true,
        writable: true,
      });
      {
        // A fresh module instance reads process.getBuiltinModule again
        vi.resetModules();
        const isolated = await import('../../src/guards/objects');
        expect(isolated.isProxy(new Proxy({}, {}))).toBe(false);
      }
    } finally {
      if (original) Object.defineProperty(process, 'getBuiltinModule', original);
      else delete (process as any).getBuiltinModule;
    }
  });

  test('isEmpty uses brand checks for Map/Set', () => {
    expect(guards.isEmpty(vm.runInNewContext('new Map()'))).toBe(true);
    expect(guards.isEmpty(Object.create(Map.prototype))).toBe(false);
  });

  test('isGlobal', () => {
    expect(guards.isGlobal(globalThis)).toBe(true);
    expect(guards.isGlobal({})).toBe(false);
  });
});

describe('fastKindOf', () => {
  test('reports functions and coarse object kinds', () => {
    expect(fastKindOf(() => {})).toBe('function');
    expect(fastKindOf(async () => {})).toBe('function');
    expect(fastKindOf(class {})).toBe('function');
    expect(fastKindOf(null)).toBe('null');
    expect(fastKindOf(undefined)).toBe('undefined');
    expect(fastKindOf(1n)).toBe('bigint');
    expect(fastKindOf([])).toBe('array');
    expect(fastKindOf(new Date())).toBe('date');
    expect(fastKindOf(/x/)).toBe('regexp');
    expect(fastKindOf(new TypeError())).toBe('error');
    expect(fastKindOf(new Map())).toBe('object');
  });
});

describe('cache', () => {
  afterEach(() => disableCache());

  test('is off by default, so results follow mutations', () => {
    class Foo {}
    const value = {};
    expect(kindOf(value)).toBe('object');
    Object.setPrototypeOf(value, Foo.prototype);
    expect(kindOf(value)).toBe('foo');
  });

  test('enableCache memoizes object results until clearCache', () => {
    class Foo {}
    enableCache();
    const value = {};
    expect(kindOf(value)).toBe('object');
    Object.setPrototypeOf(value, Foo.prototype);
    expect(kindOf(value)).toBe('object');
    clearCache();
    expect(kindOf(value)).toBe('foo');
    disableCache();
    clearCache();
    expect(kindOf(value)).toBe('foo');
  });
});

describe('getDetailedType', () => {
  test('buffer and typed array metadata', () => {
    expect(getDetailedType(Buffer.from('ab')).metadata).toEqual({ byteLength: 2, length: 2 });
    expect(getDetailedType(new Uint16Array(2)).metadata).toEqual({ byteLength: 4, length: 2 });
  });

  test('ignores non-function constructors and non-string names', () => {
    const detail = getDetailedType({ constructor: { name: {} } });
    expect(detail.constructor).toBeNull();
    const anonymous = getDetailedType(new (class {})());
    expect(anonymous.constructor).toBeNull();
    expect(getDetailedType(Object.create(null)).prototype).toBeNull();
  });

  test('throwing getters fall back to defaults', () => {
    const hostile = {
      get constructor(): never {
        throw new Error('no');
      },
      get [Symbol.iterator](): never {
        throw new Error('no');
      },
      get [Symbol.toStringTag](): never {
        throw new Error('no');
      },
    };
    const detail = getDetailedType(hostile);
    expect(detail.constructor).toBeNull();
    expect(detail.isIterable).toBe(false);
    expect(detail.customType).toBeNull();
    const hostileArray = new Proxy([1], {
      get(target, key) {
        if (key === 'length') throw new Error('no');
        return Reflect.get(target, key);
      },
    });
    expect(getDetailedType(hostileArray).metadata).toBeUndefined();
  });

  test('async flags', () => {
    expect(getDetailedType(Promise.resolve()).isAsync).toBe(true);
    expect(getDetailedType(async function* () {}).isAsync).toBe(true);
    expect(getDetailedType({ [Symbol.asyncIterator]() {} }).isAsync).toBe(true);
  });
});

describe('converters', () => {
  test('boxed primitives are unboxed', () => {
    expect(toBoolean(new Boolean(false))).toBe(false);
    expect(toString(new String('x'))).toBe('x');
    expect(toNumber(new Number(5))).toBe(5);
    expect(toBigInt(Object(5n))).toBe(5n);
    const sym = Symbol('s');
    expect(toSymbol(Object(sym))).toBe(sym);
    expect(coerceType(new Number(5), 'number')).toBe(5);
    expect(coerceType(new String('5'), 'number')).toBe(5);
  });

  test('invalid dates do not throw', () => {
    expect(toString(new Date('nope'))).toBe('Invalid Date');
    expect(toNumber(new Date('nope'))).toBeNull();
    expect(inspect(new Date('nope'))).toBe('Invalid Date');
    expect(inspect({ d: new Date('nope') })).toBe('{d: Invalid Date}');
  });

  test('toString never throws', () => {
    expect(toString([1n])).toBe('1');
    const circular: unknown[] = [];
    circular.push(circular);
    expect(typeof toString(circular)).toBe('string');
    expect(toString({ n: 1n })).toBe('[object Object]');
    expect(toString(Object.assign(Object.create(null), { [Symbol.toStringTag]: 'Bare' }))).toBe(
      '[object Bare]',
    );
    expect(toString({ toJSON: () => undefined })).toBe('[object Object]');
    const hostile = new Proxy(Object.create(null), {
      get() {
        throw new Error('no');
      },
      getPrototypeOf() {
        throw new Error('no');
      },
    });
    expect(toString(hostile)).toBe('[object Object]');
    expect(toString(async () => 1)).toContain('async');
  });

  test('typed array and buffer conversion', () => {
    const fromBuffer = toTypedArray(Buffer.from([1, 2]), Uint16Array);
    expect(Array.from(fromBuffer as Uint16Array)).toEqual([1, 2]);
    expect(toTypedArray(new DataView(new ArrayBuffer(2)), Uint8Array)).toBeNull();
    const buf = Buffer.from('x');
    expect(toBuffer(buf)).toBe(buf);
  });

  test('toPromise adopts thenables instead of returning them', async () => {
    const thenable = {
      then(resolve: (v: number) => void) {
        resolve(7);
      },
    };
    const result = toPromise(thenable);
    expect(result).toBeInstanceOf(Promise);
    await expect(result).resolves.toBe(7);
  });
});

describe('inspect', () => {
  test('async and generator functions', () => {
    expect(inspect(async function foo() {})).toBe('[AsyncFunction: foo]');
    expect(inspect(function* gen() {})).toBe('[GeneratorFunction: gen]');
    expect(inspect(async function* agen() {})).toBe('[AsyncGeneratorFunction: agen]');
    const unnamed = Object.defineProperty(function () {}, 'name', {
      get() {
        throw new Error('no');
      },
    });
    expect(inspect(unnamed)).toBe('[Function: anonymous]');
  });

  test('generic values', () => {
    expect(inspect(Buffer.from('x'))).toBe('Buffer {}');
    expect(inspect(Object.assign(Object.create(null), { [Symbol.toStringTag]: 'Bare' }))).toBe(
      '[bare]',
    );
    expect(inspectType(new Boolean(true))).toContain('Type: boolean');
  });

  test('options set to undefined behave like util.inspect (no default is filled in)', () => {
    const unset = undefined as any;
    const flat = (s: string) => s.replace(/\s+/g, '');
    const wide = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`key${i}`, `value${i}`]));

    // breakLength: undefined never breaks on length (it used to always break).
    expect(inspect({ a: 1 }, { breakLength: unset })).toBe('{a: 1}');
    expect(inspect(wide, { breakLength: unset })).not.toContain('\n');
    expect(util.inspect(wide, { breakLength: unset })).not.toContain('\n');
    expect(inspect(wide)).toContain('\n');
    expect(inspect({ a: 1 }, { breakLength: 0 })).toBe('{\n  a: 1\n}');

    // depth / maxStringLength: undefined mean no limit; maxArrayLength: undefined prints
    // arrays without elements but every Map/Set entry. Same content as util.inspect.
    const cases: Array<[unknown, Record<string, unknown>]> = [
      [{ a: { b: { c: { d: { e: 1 } } } } }, { depth: unset }],
      ['x'.repeat(300), { maxStringLength: unset }],
      [[1, 2, 3], { maxArrayLength: unset }],
      [new Set([1, 2, 3]), { maxArrayLength: unset }],
      [
        new Map([
          [1, 'a'],
          [2, 'b'],
        ]),
        { maxArrayLength: unset },
      ],
      [{ b: 1, a: 2 }, { sorted: unset }],
      [{ a: [1, 2] }, { compact: unset, showHidden: unset, colors: unset, getters: unset }],
    ];
    for (const [value, options] of cases) {
      expect(flat(inspect(value, options))).toBe(flat(util.inspect(value, options)));
    }
  });
});

describe('validateSchema', () => {
  test('inherited and getter properties are type-checked', () => {
    expect(validateSchema(Object.create({ name: 42 }), { name: 'string' }).valid).toBe(false);
    expect(validateSchema(Object.create({ name: 'x' }), { name: 'string' }).valid).toBe(true);
    class Person {
      get name(): string {
        return 'x';
      }
    }
    expect(validateSchema(new Person(), { name: 'string' }).valid).toBe(true);
  });

  test('strict mode only flags own keys missing from the schema', () => {
    const result = validateSchema({ a: 1, extra: true }, { a: 'number' });
    expect(result.errors.map((e) => e.path)).toEqual(['extra']);
    expect(
      validateSchema({ toString: 'x' }, { a: 'number' }, { partial: true }).errors[0]?.message,
    ).toBe('Unexpected property "toString"');
  });

  test('missing and partial', () => {
    expect(validateSchema({}, { a: { b: 'number' } }).errors[0]).toMatchObject({
      path: 'a',
      expected: 'object',
    });
    expect(validateSchema({}, { a: 'number' }, { partial: true }).valid).toBe(true);
    expect(validateSchema({ a: 1 }, { a: undefined as any }).valid).toBe(true);
  });
});

describe('plugins', () => {
  const plugin = () =>
    createPlugin({ name: 'p', version: '1', types: { one: (v: unknown) => v === 1 } });

  test('unuse removes prefixed types and allows re-registration', () => {
    const kind = createKindOfInstance();
    kind.use(plugin(), { prefix: 'x.' });
    expect(kind(1)).toBe('x.one');
    kind.unuse('p');
    expect(kind(1)).toBe('number');
    expect(kind.hasType('x.one')).toBe(false);
    expect(() => kind.use(plugin(), { prefix: 'x.' })).not.toThrow();
  });

  test('a conflicting use() changes nothing', () => {
    const kind = createKindOfInstance();
    kind.defineType('b', () => false);
    const conflicting = createPlugin({
      name: 'c',
      version: '1',
      types: { a: (v: unknown) => v === 1, b: () => true },
    });
    expect(() => kind.use(conflicting)).toThrow('Type "b" is already defined');
    expect(kind.hasType('a')).toBe(false);
    expect(() => kind.use(createPlugin({ name: 'c', version: '1', types: {} }))).not.toThrow();
  });

  test('override replaces once and unuse keeps types replaced by someone else', () => {
    const kind = createKindOfInstance();
    kind.use(plugin());
    const replacement = (v: unknown) => v === 2;
    kind.use(createPlugin({ name: 'q', version: '1', types: { one: replacement } }), {
      override: true,
    });
    expect(kind(1)).toBe('number');
    expect(kind(2)).toBe('one');
    kind.unuse('p');
    expect(kind.getCustomTypes()['one']).toBe(replacement);
    kind.removeType('one');
    expect(kind(2)).toBe('number');
  });
});

describe('internal helpers', () => {
  test('brand helpers', () => {
    expect(unboxPrimitive(new String('x'))).toBe('x');
    const fakeString = { [Symbol.toStringTag]: 'String' };
    expect(unboxPrimitive(fakeString)).toBe(fakeString);
    expect(unboxPrimitive(1)).toBe(1);
    expect(isBoxedPrimitive(new Number(1))).toBe(true);
    expect(isBoxedPrimitive({})).toBe(false);
    expect(typedArrayName([])).toBeUndefined();
    expect(typedArrayName(null)).toBeUndefined();
    expect(safeTag(revokedProxy({}))).toBe('[object Object]');
    expect(
      hasNoStringTag(
        new Proxy(
          {},
          {
            get() {
              throw new Error('no');
            },
          },
        ),
      ),
    ).toBe(false);
    expect(getNativeType(revokedProxy({}))).toBe('object');
  });
});

describe('performance', () => {
  test('function detection does not depend on source size', () => {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- creates a function from source on purpose
    const big = new Function(
      `let a = 0;\n${'a = a + 1;\n'.repeat(20000)} return a;`,
    ) as () => number;
    const start = performance.now();
    for (let i = 0; i < 20000; i++) kindOf(big);
    expect(performance.now() - start).toBeLessThan(500);
  });

  test('hot paths stay fast', () => {
    const values = [
      1,
      'x',
      [],
      {},
      () => {},
      new Date(),
      new Map(),
      new Uint8Array(1),
      new (class Foo {})(),
    ];
    const start = performance.now();
    for (let i = 0; i < 20000; i++) {
      for (const value of values) kindOf(value);
    }
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

describe('guards on revoked proxies and Object.prototype key names', () => {
  test('is*/has* guards return false for revoked proxies instead of throwing', () => {
    const names = [
      'isArray',
      'isError',
      'isBuffer',
      'isPlainObject',
      'isEmpty',
      'isEmptyArray',
      'isEmptyObject',
      'hasLength',
      'hasSize',
      'isArrayLike',
      'isIterable',
      'isAsyncIterable',
      'isThenable',
      'isObservable',
      'isGenerator',
      'isAsyncGenerator',
      'isTypeError',
      'isRangeError',
      'isSyntaxError',
      'isReferenceError',
      'isEvalError',
      'isURIError',
    ] as const;
    const table = guards as unknown as Record<string, (value: unknown) => boolean>;
    for (const value of [revokedProxy({}), revokedProxy([]), revokedProxy(function () {})]) {
      for (const name of names) {
        expect(table[name](value)).toBe(false);
      }
    }
  });

  test('toObject keeps a "__proto__" Map key as an own property', () => {
    const payload = { isAdmin: true };
    const obj = toObject(
      new Map<string, unknown>([
        ['__proto__', payload],
        ['b', 2],
      ]),
    )!;
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype);
    expect(Object.keys(obj)).toEqual(['__proto__', 'b']);
    expect((obj as { isAdmin?: unknown }).isAdmin).toBeUndefined();
  });

  test('getTypeStats counts type names such as "constructor" and "__proto__"', () => {
    const ctor = tagged({}, 'constructor');
    const proto = tagged({}, '__proto__');
    const stats = getTypeStats([ctor, ctor, proto]);
    expect(stats['constructor']).toBe(2);
    expect(Object.getOwnPropertyDescriptor(stats, '__proto__')?.value).toBe(1);
  });
});

describe('converters, validateSchema, DOM guards and isError on unusual objects', () => {
  test('converters and validateSchema treat a revoked proxy as an unreadable object', () => {
    const obj = revokedProxy({});
    const asArray = toArray(obj)!;
    expect(asArray.length === 1 && asArray[0] === obj).toBe(true);
    expect(toBoolean(obj)).toBe(false);
    expect(toMap(obj)!.size).toBe(0);
    expect(toSet(obj)!.size).toBe(0);
    expect(toError(obj)!.message).toBe('[object Object]');
    expect(getTypeCategory(obj as unknown as string)).toBe('special');
    expect(validateSchema(obj, { a: 'string' }).errors).toEqual([
      {
        path: 'root',
        expected: 'object',
        actual: 'object',
        message: 'Value could not be read (revoked proxy or throwing trap)',
      },
    ]);
    expect(validateSchema(revokedProxy([]), ['number']).valid).toBe(false);
    const getter = Object.defineProperty({}, 'a', {
      get() {
        throw new Error('boom');
      },
      enumerable: true,
    });
    expect(validateSchema(getter, { a: 'string' }).errors[0]).toMatchObject({
      path: 'a',
      actual: 'unreadable',
    });
  });

  test('DOM guards return false for revoked proxies', () => {
    const g = globalThis as Record<string, unknown>;
    const names = ['Element', 'Node', 'Window', 'Document'];
    const saved = names.map((n) => [n, Object.getOwnPropertyDescriptor(g, n)] as const);
    class FakeNode {}
    Object.assign(g, {
      Node: FakeNode,
      Element: class extends FakeNode {},
      Document: class extends FakeNode {},
      Window: class {},
    });
    try {
      const proxy = revokedProxy({});
      expect([
        guards.isElement(proxy),
        guards.isNode(proxy),
        guards.isWindow(proxy),
        guards.isDocument(proxy),
      ]).toEqual([false, false, false, false]);
      expect(guards.isNode(new FakeNode())).toBe(true);
    } finally {
      for (const [n, d] of saved) {
        if (d) Object.defineProperty(g, n, d);
        else delete g[n];
      }
    }
  });

  test('isError accepts real errors only, like kindOf', () => {
    expect(guards.isError({ name: 'Error', message: 'x', stack: 'Error: x' })).toBe(false);
    expect(guards.isError(Object.create(Error.prototype))).toBe(false);
    expect(guards.isError(vm.runInNewContext('new TypeError("x")'))).toBe(true);
    expect(guards.isError(tagged(new Error('x'), 'X'))).toBe(true);
    expect(guards.isError(new DOMException('x'))).toBe(true);
  });

  test('isError without Error.isError (older engines)', async () => {
    const native = Object.getOwnPropertyDescriptor(Error, 'isError');
    delete (Error as { isError?: unknown }).isError;
    try {
      vi.resetModules();
      const fresh = await import('../../src/guards');
      expect(fresh.isError(Object.create(Error.prototype))).toBe(false);
      expect(fresh.isError({ name: 'Error', message: 'x', stack: 'Error: x' })).toBe(false);
      expect(fresh.isError(tagged(new Error('x'), 'X'))).toBe(true);
      expect(fresh.isError(vm.runInNewContext('new RangeError("x")'))).toBe(true);
    } finally {
      if (native) Object.defineProperty(Error, 'isError', native);
      vi.resetModules();
    }
  });
});

describe('toPromise and toTypedArray edge cases', () => {
  test('toPromise calls async functions like plain functions', async () => {
    await expect(toPromise(async () => 42)).resolves.toBe(42);
    const boom = new Error('boom');
    await expect(
      toPromise(async () => {
        throw boom;
      }),
    ).rejects.toBe(boom);
  });

  test('toTypedArray returns null instead of throwing for impossible conversions', () => {
    expect(toTypedArray(new ArrayBuffer(3), Int32Array)).toBeNull();
    expect(toTypedArray([1, 2], BigInt64Array)).toBeNull();
    expect(toTypedArray(new BigInt64Array([1n]), Int32Array)).toBeNull();
    expect(Array.from(toTypedArray([1n, 2n], BigInt64Array) as BigInt64Array)).toEqual([1n, 2n]);
  });
});
