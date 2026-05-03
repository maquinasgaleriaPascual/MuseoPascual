/**
 * Value Object que representa el identificador único de un equipo.
 */
export class EquipmentId {
  #value;

  constructor(value) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new Error(`El ID del equipo debe ser un entero positivo. Recibido: ${value}`);
    }
    this.#value = parsed;
  }

  get value() {
    return this.#value;
  }

  toString() {
    return `EQ-${this.#value}`;
  }

  equals(other) {
    if (!(other instanceof EquipmentId)) return false;
    return this.#value === other.value;
  }
}
