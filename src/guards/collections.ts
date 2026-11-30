import {
  isMapObject,
  isSetObject,
  isWeakMapObject,
  isWeakSetObject,
  isDataViewObject,
  isArrayBufferObject,
  isSharedArrayBufferObject,
  typedArrayName,
} from '../core/brand';

// All guards below are brand checks: they accept genuine instances from any realm
// (iframes, vm contexts) and reject look-alikes such as Object.create(Map.prototype),
// so the narrowed type's methods can actually be called.

export function isMap<K = any, V = any>(value: unknown): value is Map<K, V> {
  return isMapObject(value);
}

export function isSet<T = any>(value: unknown): value is Set<T> {
  return isSetObject(value);
}

export function isWeakMap<K extends object = object, V = any>(value: unknown): value is WeakMap<K, V> {
  return isWeakMapObject(value);
}

export function isWeakSet<T extends object = object>(value: unknown): value is WeakSet<T> {
  return isWeakSetObject(value);
}

export function isDataView(value: unknown): value is DataView {
  return isDataViewObject(value);
}

export function isArrayBuffer(value: unknown): value is ArrayBuffer {
  return isArrayBufferObject(value);
}

export function isSharedArrayBuffer(value: unknown): value is SharedArrayBuffer {
  return isSharedArrayBufferObject(value);
}

export function isTypedArray(value: unknown): value is TypedArray {
  return typedArrayName(value) !== undefined;
}

export function isInt8Array(value: unknown): value is Int8Array {
  return typedArrayName(value) === 'Int8Array';
}

export function isUint8Array(value: unknown): value is Uint8Array {
  return typedArrayName(value) === 'Uint8Array';
}

export function isUint8ClampedArray(value: unknown): value is Uint8ClampedArray {
  return typedArrayName(value) === 'Uint8ClampedArray';
}

export function isInt16Array(value: unknown): value is Int16Array {
  return typedArrayName(value) === 'Int16Array';
}

export function isUint16Array(value: unknown): value is Uint16Array {
  return typedArrayName(value) === 'Uint16Array';
}

export function isInt32Array(value: unknown): value is Int32Array {
  return typedArrayName(value) === 'Int32Array';
}

export function isUint32Array(value: unknown): value is Uint32Array {
  return typedArrayName(value) === 'Uint32Array';
}

export function isFloat32Array(value: unknown): value is Float32Array {
  return typedArrayName(value) === 'Float32Array';
}

export function isFloat64Array(value: unknown): value is Float64Array {
  return typedArrayName(value) === 'Float64Array';
}

export function isBigInt64Array(value: unknown): value is BigInt64Array {
  return typedArrayName(value) === 'BigInt64Array';
}

export function isBigUint64Array(value: unknown): value is BigUint64Array {
  return typedArrayName(value) === 'BigUint64Array';
}

// Helper type definition
type TypedArray = 
  | Int8Array 
  | Uint8Array 
  | Uint8ClampedArray 
  | Int16Array 
  | Uint16Array 
  | Int32Array 
  | Uint32Array 
  | Float32Array 
  | Float64Array 
  | BigInt64Array 
  | BigUint64Array;