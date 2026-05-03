import { EquipmentId } from "../value-objects/EquipmentId.js";
import { ValidationError } from "../exceptions/DomainError.js";

const FUEL_TYPES = ["Diésel", "Gasolina", "Eléctrico", "Gas Natural", "Hidráulico", "N/A", "Otro"];
const CURRENT_YEAR = new Date().getFullYear();

/**
 * Entidad principal del dominio que representa un equipo/maquinaria.
 */
export class Equipment {
  constructor({
    equipmentId,
    name,
    brandModel,
    serialNumber,
    manufacturingYear,
    dimensions,
    location,
    purchaseDate,
    fuelType,
    createdAt,
    updatedAt,
    files,
    isPublished,
  }) {
    this.equipmentId = new EquipmentId(equipmentId);
    this.name = this.#validateName(name);
    this.brandModel = this.#validateBrandModel(brandModel);
    this.serialNumber = this.#validateSerialNumber(serialNumber);
    this.manufacturingYear = this.#validateYear(manufacturingYear);
    this.dimensions = dimensions || "";
    this.location = this.#validateLocation(location);
    this.purchaseDate = this.#validateDate(purchaseDate);
    this.fuelType = this.#validateFuelType(fuelType);
    this.createdAt = createdAt || new Date().toISOString();
    this.updatedAt = updatedAt || new Date().toISOString();
    this.files = files || { cover: null, model3D: null, media: [] };
    // isPublished defaults to true for backwards-compatibility with existing records
    this.isPublished = isPublished !== false;
  }

  #validateName(value) {
    if (!value || value.trim().length === 0) {
      throw new ValidationError("El nombre del equipo es obligatorio");
    }
    if (value.trim().length > 100) {
      throw new ValidationError("El nombre del equipo no puede exceder 100 caracteres");
    }
    return value.trim();
  }

  #validateBrandModel(value) {
    if (!value || value.trim().length === 0) {
      throw new ValidationError("La marca y modelo es obligatoria");
    }
    if (value.trim().length > 100) {
      throw new ValidationError("La marca y modelo no puede exceder 100 caracteres");
    }
    return value.trim();
  }

  #validateSerialNumber(value) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new ValidationError("El número de serie debe ser un entero positivo");
    }
    return parsed;
  }

  #validateYear(value) {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 1900 || parsed > CURRENT_YEAR + 1) {
      throw new ValidationError(`El año de fabricación debe estar entre 1900 y ${CURRENT_YEAR + 1}`);
    }
    return parsed;
  }

  #validateLocation(value) {
    if (!value || value.trim().length === 0) {
      throw new ValidationError("La ubicación es obligatoria");
    }
    if (value.trim().length > 200) {
      throw new ValidationError("La ubicación no puede exceder 200 caracteres");
    }
    return value.trim();
  }

  #validateDate(value) {
    if (!value) {
      throw new ValidationError("La fecha de compra es obligatoria");
    }
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(value)) {
      throw new ValidationError("La fecha debe tener formato YYYY-MM-DD");
    }
    const date = new Date(value);
    if (isNaN(date.getTime())) {
      throw new ValidationError("La fecha de compra no es válida");
    }
    return value;
  }

  #validateFuelType(value) {
    if (!value || !FUEL_TYPES.includes(value)) {
      throw new ValidationError(`El tipo de combustible debe ser uno de: ${FUEL_TYPES.join(", ")}`);
    }
    return value;
  }

  getFolderName() {
    return this.equipmentId.toString();
  }

  toJSON() {
    return {
      equipmentId: this.equipmentId.value,
      name: this.name,
      brandModel: this.brandModel,
      serialNumber: this.serialNumber,
      manufacturingYear: this.manufacturingYear,
      dimensions: this.dimensions,
      location: this.location,
      purchaseDate: this.purchaseDate,
      fuelType: this.fuelType,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      files: this.files,
      isPublished: this.isPublished,
    };
  }

  static fromJSON(json) {
    return new Equipment(json);
  }

  static get FUEL_TYPES() {
    return [...FUEL_TYPES];
  }
}
