import { NotFoundError } from "../domain/exceptions/DomainError.js";

/**
 * Caso de uso: alternar la visibilidad de un equipo.
 *
 * Si el equipo está publicado (isPublished = true) lo oculta, y viceversa.
 * Persiste el cambio llamando a repository.update() y devuelve el estado
 * resultante para que la UI pueda actualizar el botón de inmediato.
 */
export class ToggleEquipmentVisibility {
  #repository;

  constructor(repository) {
    this.#repository = repository;
  }

  /**
   * @param {number} equipmentId  — ID numérico del equipo.
   * @returns {Promise<boolean>}  — Nuevo valor de isPublished.
   */
  async execute(equipmentId) {
    const equipment = await this.#repository.findById(equipmentId);
    if (!equipment) {
      throw new NotFoundError(`Equipo con ID ${equipmentId} no encontrado`);
    }

    equipment.isPublished = !equipment.isPublished;
    equipment.updatedAt = new Date().toISOString();

    await this.#repository.update(equipment);

    return equipment.isPublished;
  }
}
