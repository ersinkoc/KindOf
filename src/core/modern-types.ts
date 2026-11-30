import type { TypeName } from './constants';
import {
  isPromiseObject,
  isMapObject,
  isSetObject,
  isWeakMapObject,
  isWeakSetObject,
  isArrayBufferObject,
  isSharedArrayBufferObject,
  isDataViewObject,
  typedArrayName,
} from './brand';

/**
 * Brand-checked detection of collection, buffer and promise objects. Returns null
 * for anything else, including look-alikes such as `Object.create(Map.prototype)`,
 * plain thenables and objects with a spoofed `Symbol.toStringTag`.
 *
 * Proxies are transparent here: JavaScript offers no portable way to detect them
 * (see `isProxy`).
 */
export function checkModernType(value: unknown): TypeName | null {
  if (value === null || typeof value !== 'object') {
    return null;
  }
  if (isPromiseObject(value)) return 'promise';
  if (isMapObject(value)) return 'map';
  if (isSetObject(value)) return 'set';
  if (isWeakMapObject(value)) return 'weakmap';
  if (isWeakSetObject(value)) return 'weakset';
  if (isArrayBufferObject(value)) return 'arraybuffer';
  if (isSharedArrayBufferObject(value)) return 'sharedarraybuffer';
  if (isDataViewObject(value)) return 'dataview';
  return null;
}

/** Lower-case typed array type ('int8array', ..., 'biguint64array'), or null. */
export function getTypedArrayType(value: unknown): string | null {
  const name = typedArrayName(value);
  return name === undefined ? null : name.toLowerCase();
}
