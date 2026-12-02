// Runs against the installed package archive (see scripts/check-package.mjs).
const assert = require('node:assert/strict');
const root = require('@oxog/kindof');
const guards = require('@oxog/kindof/guards');
const converters = require('@oxog/kindof/converters');
const validators = require('@oxog/kindof/validators');
const pkg = require('@oxog/kindof/package.json');

assert.equal(root.default, root.kindOf);
assert.equal(root.kindOf([]), 'array');
assert.equal(
  root.fastKindOf(() => {}),
  'function',
);
assert.equal(root.kindOf(new (require('node:stream').Readable)()), 'stream');

// Subpath entries share one implementation (and one cache) with the root entry
assert.equal(guards.isString, root.isString);
assert.equal(guards.isType, root.isType);
assert.equal(converters.coerceType, root.coerceType);
assert.equal(validators.validateSchema, root.validateSchema);
root.enableCache();
const value = {};
assert.equal(guards.isType(value, 'object'), true);
Object.setPrototypeOf(value, Map.prototype);
assert.equal(root.kindOf(value), 'object');
root.disableCache();

assert.match(pkg.version, /^\d+\.\d+\.\d+/);
console.log('CJS smoke ok');
