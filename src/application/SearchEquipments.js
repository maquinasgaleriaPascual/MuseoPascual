/**
 * Caso de uso: buscar equipos por texto en campos clave.
 */
export class SearchEquipments {
  #repository;

  constructor(repository) {
    this.#repository = repository;
  }

  async execute(query) {
    if (!query || query.trim().length === 0) {
      return [];
    }
    return await this.#repository.search(query.trim());
  }
}
