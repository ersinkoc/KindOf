/**
 * Compile-time checks (run by `npm run typecheck` through tsconfig.test.json) for the
 * README examples and guard narrowing, plus their runtime behavior.
 */
import {
  kindOf,
  isType,
  isString,
  isArray,
  assertType,
  createKindOfInstance,
  createPlugin,
  validateSchema,
} from '../../src';
import type { ValidationOptions } from '../../src';

describe('typing', () => {
  test('README type guard examples compile and narrow', () => {
    const value: unknown = 'hello';
    if (isString(value)) {
      expect(value.toUpperCase()).toBe('HELLO');
    }
    if (isType(value, 'string')) {
      expect(value.length).toBe(5);
    }
    const list: unknown = [1, 2];
    if (isArray<number>(list)) {
      expect(list.map((n) => n * 2)).toEqual([2, 4]);
    }
    const date: unknown = new Date(0);
    if (isType(date, 'date')) {
      expect(date.getUTCFullYear()).toBe(1970);
    }
    const unknownValue: unknown = new Map([[1, 'a']]);
    assertType(unknownValue, 'map');
    expect(unknownValue.get(1)).toBe('a');
    const kind: string = kindOf(value);
    expect(kind).toBe('string');
  });

  test('plugin options are part of the instance type', () => {
    const kind = createKindOfInstance();
    kind.use(createPlugin({ name: 'n', version: '1', types: { zero: (v: unknown) => v === 0 } }), {
      prefix: 'my.',
    });
    expect(kind(0)).toBe('my.zero');
  });

  test('schemas accept plain interfaces as values', () => {
    interface User {
      name: string;
      age: number;
    }
    const user: User = { name: 'a', age: 1 };
    const options: ValidationOptions = { strict: true };
    expect(validateSchema(user, { name: 'string', age: 'number' }, options).valid).toBe(true);
  });
});
