export class ValidationError extends Error {
  readonly code = 'VALIDATION_ERROR';

  constructor(
    message: string,
    readonly details: unknown,
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class SuppliersUnavailableError extends Error {
  readonly code = 'SUPPLIERS_UNAVAILABLE';

  constructor(city: string) {
    super(`Both suppliers failed for city ${city}`);
    this.name = 'SuppliersUnavailableError';
  }
}

export class DependencyUnavailableError extends Error {
  readonly code = 'DEPENDENCY_UNAVAILABLE';

  constructor(message = 'A required dependency is unavailable') {
    super(message);
    this.name = 'DependencyUnavailableError';
  }
}
