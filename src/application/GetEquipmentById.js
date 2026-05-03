import { NotFoundError } from "../domain/exceptions/DomainError.js";

/**
 * Caso de uso: obtener un equipo por su ID.
 */
export class GetEquipmentById {
  #repository;

  constructor(repository) {
    this.#repository = repository;
  }

  async execute(equipmentId) {
    const equipment = await this.#repository.findById(equipmentId);
    if (!equipment) {
      throw new NotFoundError(equipmentId);
    }
    return equipment;
  }
}
