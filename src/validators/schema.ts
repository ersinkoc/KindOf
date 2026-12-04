import { kindOfCore, matchesType, describeType } from '../core/kind-of';
import type {
  ValidationResult,
  ValidationError,
  ValidationOptions,
  SchemaType,
} from '../types/schema';

export function validateSchema(
  value: unknown,
  schema: SchemaType,
  options: ValidationOptions = {},
): ValidationResult {
  const errors: ValidationError[] = [];
  const context = {
    path: options.path || '',
    strict: options.strict ?? true,
    coerce: options.coerce ?? false,
    partial: options.partial ?? false,
  };

  validateValue(value, schema, context, errors);

  return {
    valid: errors.length === 0,
    errors,
  };
}

function validateValue(
  value: unknown,
  schema: SchemaType,
  context: { path: string; strict: boolean; coerce: boolean; partial: boolean },
  errors: ValidationError[],
): void {
  if (typeof schema === 'string') {
    // Simple type check
    if (!matchesType(value, schema)) {
      const actualType = describeType(value);
      errors.push({
        path: context.path || 'root',
        expected: schema,
        actual: actualType,
        message: `Expected type "${schema}" but got "${actualType}"`,
      });
    }
  } else if (Array.isArray(schema)) {
    // Array schema
    if (!isArrayValue(value)) {
      errors.push({
        path: context.path || 'root',
        expected: 'array',
        actual: kindOfCore(value),
        message: `Expected array but got "${kindOfCore(value)}"`,
      });
      return;
    }

    const itemSchema = schema[0];
    if (itemSchema) {
      value.forEach((item, index) => {
        validateValue(item, itemSchema, { ...context, path: `${context.path}[${index}]` }, errors);
      });
    }
  } else if (schema && typeof schema === 'object') {
    // Object schema (an array is not an object here, even with `partial` or `strict: false`)
    if (typeof value !== 'object' || value === null || isArrayValue(value)) {
      errors.push({
        path: context.path || 'root',
        expected: 'object',
        actual: kindOfCore(value),
        message: `Expected object but got "${kindOfCore(value)}"`,
      });
      return;
    }

    const obj = value as Record<string, unknown>;
    const schemaObj = schema;

    // A revoked proxy (or a throwing ownKeys trap) cannot be validated at all
    let ownKeys: string[];
    try {
      ownKeys = Object.keys(obj);
    } catch {
      errors.push({
        path: context.path || 'root',
        expected: 'object',
        actual: kindOfCore(value),
        message: 'Value could not be read (revoked proxy or throwing trap)',
      });
      return;
    }

    // Every schema key is validated against the value read from the object, whether
    // it is an own property, inherited, or a getter. A key that is not present at all
    // is "missing" (unless `partial`).
    for (const key of Object.keys(schemaObj)) {
      const schemaValue = schemaObj[key];
      if (schemaValue === undefined) continue;
      const keyPath = context.path ? `${context.path}.${key}` : key;
      let present: boolean;
      let item: unknown;
      try {
        present = key in obj;
        item = present ? obj[key] : undefined;
      } catch {
        errors.push({
          path: keyPath,
          expected: typeof schemaValue === 'string' ? schemaValue : kindOfCore(schemaValue),
          actual: 'unreadable',
          message: `Property "${key}" could not be read`,
        });
        continue;
      }
      if (!present) {
        if (!context.partial) {
          errors.push({
            path: keyPath,
            expected: typeof schemaValue === 'string' ? schemaValue : kindOfCore(schemaValue),
            actual: 'undefined',
            message: `Missing required property "${key}"`,
          });
        }
        continue;
      }
      validateValue(item, schemaValue, { ...context, path: keyPath }, errors);
    }

    // Unexpected own enumerable properties
    if (context.strict) {
      for (const key of ownKeys) {
        if (!Object.prototype.hasOwnProperty.call(schemaObj, key)) {
          errors.push({
            path: context.path ? `${context.path}.${key}` : key,
            expected: 'undefined',
            actual: kindOfCore(readProperty(obj, key)),
            message: `Unexpected property "${key}"`,
          });
        }
      }
    }
  }
}

/** Array.isArray that is false (not a throw) for revoked proxies. */
function isArrayValue(value: unknown): value is unknown[] {
  try {
    return Array.isArray(value);
  } catch {
    return false;
  }
}

/** Property read for error reporting; a throwing getter reads as undefined. */
function readProperty(obj: Record<string, unknown>, key: string): unknown {
  try {
    return obj[key];
  } catch {
    return undefined;
  }
}

export function createValidator(
  schema: SchemaType,
  options?: ValidationOptions,
): (value: unknown) => ValidationResult {
  return (value: unknown) => validateSchema(value, schema, options);
}
