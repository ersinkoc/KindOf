import { kindOfCore } from '../core/kind-of';
import { unboxPrimitive } from '../core/brand';

const objectToString = Object.prototype.toString;

/** String(value), falling back to the `[object X]` tag for values that cannot be converted. */
function safeString(value: unknown): string {
  try {
    return String(value);
  } catch {
    try {
      return objectToString.call(value);
    } catch {
      return '[object Object]';
    }
  }
}

function safeJson(value: unknown): string {
  try {
    const json = JSON.stringify(value);
    return typeof json === 'string' ? json : safeString(value);
  } catch {
    // BigInt values, circular structures, throwing toJSON/getters.
    return safeString(value);
  }
}

export function toString(input: unknown): string {
  const value = unboxPrimitive(input);
  const type = kindOfCore(value);

  switch (type) {
    case 'string':
      return value as string;
    case 'number':
    case 'boolean':
    case 'bigint':
      return String(value);
    case 'symbol':
      return (value as symbol).toString();
    case 'undefined':
      return 'undefined';
    case 'null':
      return 'null';
    case 'date': {
      const date = value as Date;
      return Number.isNaN(date.getTime()) ? 'Invalid Date' : date.toISOString();
    }
    case 'regexp':
      return (value as RegExp).toString();
    case 'function':
      return safeString(value);
    case 'array':
    case 'object':
      return safeJson(value);
    default:
      return safeString(value);
  }
}

export function toNumber(input: unknown): number | null {
  const value = unboxPrimitive(input);
  const type = kindOfCore(value);

  switch (type) {
    case 'number':
      return value as number;
    case 'string': {
      const num = Number(value);
      return isNaN(num) ? null : num;
    }
    case 'boolean':
      return value ? 1 : 0;
    case 'null':
      return 0;
    case 'bigint': {
      const bigIntValue = Number(value);
      return bigIntValue > Number.MAX_SAFE_INTEGER || bigIntValue < Number.MIN_SAFE_INTEGER
        ? null
        : bigIntValue;
    }
    case 'date': {
      const time = (value as Date).getTime();
      return Number.isNaN(time) ? null : time;
    }
    default:
      return null;
  }
}

export function toBoolean(input: unknown): boolean {
  const value = unboxPrimitive(input);
  const type = kindOfCore(value);

  switch (type) {
    case 'boolean':
      return value as boolean;
    case 'string': {
      const str = (value as string).toLowerCase();
      return (
        str !== '' &&
        str !== 'false' &&
        str !== '0' &&
        str !== 'no' &&
        str !== 'null' &&
        str !== 'undefined'
      );
    }
    case 'number':
      return value !== 0 && !isNaN(value as number);
    case 'null':
    case 'undefined':
      return false;
    case 'array':
      return (value as any[]).length > 0;
    case 'object':
      try {
        return Object.keys(value as object).length > 0;
      } catch {
        return false; // revoked proxy / throwing ownKeys trap: no readable keys
      }
    default:
      return !!value;
  }
}

export function toBigInt(input: unknown): bigint | null {
  const value = unboxPrimitive(input);
  const type = kindOfCore(value);

  switch (type) {
    case 'bigint':
      return value as bigint;
    case 'number':
      if (Number.isInteger(value)) {
        return BigInt(value as number);
      }
      return null;
    case 'string':
      try {
        return BigInt(value as string);
      } catch {
        return null;
      }
    case 'boolean':
      return BigInt(value ? 1 : 0);
    default:
      return null;
  }
}

export function toSymbol(input: unknown): symbol {
  const value = unboxPrimitive(input);
  const type = kindOfCore(value);

  switch (type) {
    case 'symbol':
      return value as symbol;
    case 'string':
      return Symbol(value as string);
    case 'number':
      return Symbol(String(value));
    default:
      return Symbol(toString(value));
  }
}
