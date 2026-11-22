/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { SchemaPath, validate, ValidationError } from '@angular/forms/signals';

/**
 * Signal Forms validator ensuring string field value conforms to valid URL syntax via {@link URL}.
 *
 * @see https://angular.dev/guide/forms/signals/validation#reusable-validation-rules
 *
 * @param path Signal Forms schema path to validate.
 * @param config Optional validation error overrides (such as custom `message` or `kind`).
 */
export function url(path: SchemaPath<string>, config?: Partial<ValidationError>) {
  validate(path, ({ value }) => {
    try {
      new URL(value());
      return null;
    } catch {
      return {
        kind: 'url',
        message: $localize`Invalid URL`,
        ...config,
      };
    }
  });
}
