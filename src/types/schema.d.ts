export type SchemaType = string | SchemaObject | SchemaArray;

/**
 * An object schema. The value must be a non-null object that is not an array (arrays fail
 * with `Expected object but got "array"`, also with `partial` or `strict: false`); each key
 * is then validated against the value's property.
 */
export interface SchemaObject {
  [key: string]: SchemaType;
}

// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface (not a type alias) allows the recursive reference
export interface SchemaArray extends Array<SchemaType> {}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings?: ValidationWarning[];
}

export interface ValidationError {
  path: string;
  expected: string;
  actual: string;
  message: string;
}

export interface ValidationWarning {
  path: string;
  message: string;
}

export interface ValidationOptions {
  strict?: boolean;
  /**
   * @deprecated Has never had any effect: validation does not convert values.
   * Use `coerceType` before validating instead.
   */
  coerce?: boolean;
  /** Allow keys of an object schema to be missing. The value must still be an object. */
  partial?: boolean;
  path?: string;
}