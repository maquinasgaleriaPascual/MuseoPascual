/**
 * Puerto de salida: interfaz del repositorio de equipos.
 * Los adaptadores deben implementar todos estos métodos.
 */
export class EquipmentRepository {
  async findAll() {
    throw new Error("Not implemented");
  }

  async findById(equipmentId) {
    throw new Error("Not implemented");
  }

  async exists(equipmentId) {
    throw new Error("Not implemented");
  }

  async save(equipment) {
    throw new Error("Not implemented");
  }

  async update(equipment) {
    throw new Error("Not implemented");
  }

  async delete(equipmentId) {
    throw new Error("Not implemented");
  }

  async search(query) {
    throw new Error("Not implemented");
  }
}
