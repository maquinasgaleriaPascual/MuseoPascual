/**
 * Caso de uso: listar todos los equipos del repositorio.
 */
export class ListEquipments {
  #repository;

  constructor(repository) {
    this.#repository = repository;
  }

  async execute() {
    return await this.#repository.findAll();
  }
}
