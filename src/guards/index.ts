export * from './primitives';
export * from './objects';
export * from './collections';

import { matchesType, describeType } from '../core/kind-of';
import type { TypeMap, TypeName } from '../types';

/**
 * True when `kindOf(value) === type` and `value` really is a `TypeMap[type]`.
 * Boxed primitives (`new String('x')`) do not match 'string', 'number', etc.
 */
export function isType<T extends TypeName>(value: unknown, type: T): value is TypeMap[T] {
  return matchesType(value, type);
}

export function assertType<T extends TypeName>(
  value: unknown,
  type: T,
): asserts value is TypeMap[T] {
  if (!matchesType(value, type)) {
    throw new TypeError(`Expected type "${type}" but got "${describeType(value)}"`);
  }
}

export function ensureType<T extends TypeName>(
  value: unknown,
  type: T,
  defaultValue: TypeMap[T],
): TypeMap[T] {
  return isType(value, type) ? value : defaultValue;
}
