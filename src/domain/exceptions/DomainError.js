/**
 * Errores de dominio personalizados para Museo Pascual.
 */
export class DomainError extends Error {
  constructor(message, code) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}

export class ValidationError extends DomainError {
  constructor(message) {
    super(message, "VALIDATION_ERROR");
    this.name = "ValidationError";
  }
}

export class DuplicateIdError extends DomainError {
  constructor(id) {
    super(`Ya existe un equipo con el ID ${id}`, "DUPLICATE_ID");
    this.name = "DuplicateIdError";
  }
}

export class NotFoundError extends DomainError {
  constructor(id) {
    super(`No se encontró el equipo con ID ${id}`, "NOT_FOUND");
    this.name = "NotFoundError";
  }
}

export class AuthenticationError extends DomainError {
  constructor(message = "No autenticado") {
    super(message, "AUTH_ERROR");
    this.name = "AuthenticationError";
  }
}

export class FileValidationError extends DomainError {
  constructor(message) {
    super(message, "FILE_VALIDATION_ERROR");
    this.name = "FileValidationError";
  }
}
