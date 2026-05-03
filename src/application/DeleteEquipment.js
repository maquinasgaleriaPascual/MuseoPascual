import { NotFoundError } from "../domain/exceptions/DomainError.js";

/**
 * Caso de uso: eliminar un equipo del repositorio.
 */
export class DeleteEquipment {
  #repository;

  constructor(repository) {
    this.#repository = repository;
  }

  async execute(equipmentId) {
    const exists = await this.#repository.exists(equipmentId);
    if (!exists) {
      throw new NotFoundError(equipmentId);
    }
    await this.#repository.delete(equipmentId);
  }
}
