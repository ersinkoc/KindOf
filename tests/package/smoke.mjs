// Runs against the installed package archive (see scripts/check-package.mjs).
import assert from 'node:assert/strict';
import vm from 'node:vm';
import kindOfDefault, {
  kindOf,
  isType,
  isDate,
  isPromise,
  validateSchema,
  toBoolean,
  createKindOfInstance,
  createPlugin,
} from '@oxog/kindof';
import * as guards from '@oxog/kindof/guards';
import * as converters from '@oxog/kindof/converters';
import * as validators from '@oxog/kindof/validators';

assert.equal(kindOfDefault, kindOf);
// README quick start
assert.equal(kindOf(42), 'number');
assert.equal(kindOf('hello'), 'string');
assert.equal(kindOf([1, 2, 3]), 'array');
assert.equal(kindOf(new Date()), 'date');
assert.equal(kindOf(new Map()), 'map');
assert.equal(
  kindOf(async () => {}),
  'asyncfunction',
);
assert.equal(kindOf(new Int32Array()), 'int32array');
assert.equal(kindOf(Buffer.from('x')), 'buffer');

// Spoofing and cross-realm
assert.equal(kindOf(JSON.parse('{"constructor":{"name":"Array"}}')), 'object');
assert.equal(kindOf({ [Symbol.toStringTag]: 'Date' }), 'object');
assert.equal(isDate(vm.runInNewContext('new Date()')), true);
assert.equal(isDate(Object.create(Date.prototype)), false);
assert.equal(isPromise({ then() {} }), false);
assert.equal(isType(new Boolean(false), 'boolean'), false);
assert.equal(toBoolean(new Boolean(false)), false);
assert.equal(
  validateSchema(
    { name: 'John', age: 30, tags: ['a'] },
    { name: 'string', age: 'number', tags: ['string'] },
  ).valid,
  true,
);

// Subpath entries share one implementation with the root entry
assert.equal(guards.isString, (await import('@oxog/kindof')).isString);
assert.equal(converters.toString, (await import('@oxog/kindof')).toString);
assert.equal(validators.validateSchema, validateSchema);

const kind = createKindOfInstance();
kind.use(createPlugin({ name: 'p', version: '1', types: { one: (v) => v === 1 } }), {
  prefix: 'x.',
});
assert.equal(kind(1), 'x.one');
kind.unuse('p');
assert.equal(kind(1), 'number');

console.log('ESM smoke ok');
