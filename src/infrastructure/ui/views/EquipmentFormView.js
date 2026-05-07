import { Equipment } from "../../../domain/entities/Equipment.js";
import { FileUploader } from "../components/FileUploader.js";
import { Toast } from "../components/Toast.js";
import { APP_CONFIG } from "../../../../config/credentials.js";

/**
 * Vista del formulario para crear/editar equipos.
 */
export class EquipmentFormView {
  #createEquipment;
  #updateEquipment;
  #getEquipmentById;
  #onNavigate;
  #editingId;
  #coverUploader;
  #model3DUploader;
  #mediaUploader;

  constructor(createEquipment, updateEquipment, getEquipmentById, onNavigate) {
    this.#createEquipment = createEquipment;
    this.#updateEquipment = updateEquipment;
    this.#getEquipmentById = getEquipmentById;
    this.#onNavigate = onNavigate;
  }

  async render(container, equipmentId = null) {
    this.#editingId = equipmentId;
    let existingData = null;

    if (equipmentId) {
      try {
        existingData = await this.#getEquipmentById.execute(equipmentId);
      } catch (error) {
        Toast.error(error.message);
        this.#onNavigate("dashboard");
        return;
      }
    }

    const title = equipmentId ? "Editar Equipo" : "Nuevo Equipo";
    const fuelOptions = Equipment.FUEL_TYPES.map((type) => {
      const selected = existingData && existingData.fuelType === type ? "selected" : "";
      return `<option value="${type}" ${selected}>${type}</option>`;
    }).join("");

    container.innerHTML = `
      <div class="equipment-form">
        <div class="equipment-form__header">
          <h2>${title}</h2>
        </div>
        <form id="equipment-form" class="equipment-form__body">
          <div class="form-grid">
            <div class="form-group">
              <label class="form-label" for="field-id">Código/ID del equipo *</label>
              <input type="number" id="field-id" class="form-input" min="1" step="1"
                     value="${existingData ? existingData.equipmentId.value : ""}"
                     ${equipmentId ? "readonly" : ""} required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-name">Nombre del equipo *</label>
              <input type="text" id="field-name" class="form-input" maxlength="100"
                     value="${existingData ? existingData.name : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-brand">Marca y modelo *</label>
              <input type="text" id="field-brand" class="form-input" maxlength="100"
                     value="${existingData ? existingData.brandModel : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-serial">Número de serie *</label>
              <input type="number" id="field-serial" class="form-input" min="1" step="1"
                     value="${existingData ? existingData.serialNumber : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-year">Año de fabricación *</label>
              <input type="number" id="field-year" class="form-input" min="1900" max="${new Date().getFullYear() + 1}"
                     value="${existingData ? existingData.manufacturingYear : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-dimensions">Dimensiones</label>
              <input type="text" id="field-dimensions" class="form-input" placeholder="Ej: 2.5m x 1.8m x 3.0m"
                     value="${existingData ? existingData.dimensions : ""}">
            </div>
            <div class="form-group">
              <label class="form-label" for="field-location">Ubicación *</label>
              <input type="text" id="field-location" class="form-input" maxlength="200"
                     value="${existingData ? existingData.location : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-date">Fecha de compra *</label>
              <input type="date" id="field-date" class="form-input"
                     value="${existingData ? existingData.purchaseDate : ""}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="field-fuel">Tipo de combustible *</label>
              <select id="field-fuel" class="form-input" required>
                <option value="">Seleccionar...</option>
                ${fuelOptions}
              </select>
            </div>
          </div>

          <div class="form-section">
            <h3 class="form-section__title">Portada</h3>
            <div id="cover-uploader"></div>
          </div>

          <div class="form-section">
            <h3 class="form-section__title">Modelado 3D</h3>
            <div id="model3d-uploader"></div>
          </div>

          <div class="form-section">
            <h3 class="form-section__title">Imágenes y Videos</h3>
            <div id="media-uploader"></div>
          </div>

          <div class="form-progress" id="form-progress" style="display:none;">
            <div class="progress-bar">
              <div class="progress-bar__fill" id="progress-fill"></div>
            </div>
            <p class="progress-text" id="progress-text">Subiendo archivos...</p>
          </div>

          <div class="form-actions">
            <button type="button" class="btn btn--secondary" id="btn-cancel">Cancelar</button>
            <button type="submit" class="btn btn--primary" id="btn-save">
              ${equipmentId ? "Actualizar" : "Guardar en Drive"}
            </button>
          </div>
        </form>
      </div>
    `;

    this.#initUploaders();
    this.#bindEvents();
  }

  #initUploaders() {
    this.#coverUploader = new FileUploader(document.getElementById("cover-uploader"), {
      accept: APP_CONFIG.supportedImageFormats,
      label: "Arrastra la imagen de portada aquí",
      multiple: false,
    });

    this.#model3DUploader = new FileUploader(document.getElementById("model3d-uploader"), {
      accept: APP_CONFIG.supported3DFormats,
      label: "Arrastra el modelo 3D aquí (STL, GLB, FBX, OBJ)",
      multiple: false,
    });

    this.#mediaUploader = new FileUploader(document.getElementById("media-uploader"), {
      accept: [...APP_CONFIG.supportedImageFormats, ...APP_CONFIG.supportedVideoFormats],
      label: "Arrastra imágenes y videos aquí",
      multiple: true,
    });
  }

  #bindEvents() {
    document.getElementById("btn-cancel").addEventListener("click", () => this.#onNavigate("dashboard"));
    document.getElementById("equipment-form").addEventListener("submit", (e) => this.#handleSubmit(e));
  }

  async #handleSubmit(e) {
    e.preventDefault();

    const data = {
      equipmentId: parseInt(document.getElementById("field-id").value),
      name: document.getElementById("field-name").value,
      brandModel: document.getElementById("field-brand").value,
      serialNumber: parseInt(document.getElementById("field-serial").value),
      manufacturingYear: parseInt(document.getElementById("field-year").value),
      dimensions: document.getElementById("field-dimensions").value,
      location: document.getElementById("field-location").value,
      purchaseDate: document.getElementById("field-date").value,
      fuelType: document.getElementById("field-fuel").value,
    };

    const files = {
      cover: this.#coverUploader.getFiles(),
      model3D: this.#model3DUploader.getFiles(),
      media: this.#mediaUploader.getFiles(),
    };

    const btnSave = document.getElementById("btn-save");
    const progress = document.getElementById("form-progress");

    try {
      btnSave.disabled = true;
      btnSave.textContent = "Guardando...";
      progress.style.display = "block";

      const onProgress = (uploaded, total) => {
        const percent = total > 0 ? Math.round((uploaded / total) * 100) : 0;
        document.getElementById("progress-fill").style.width = `${percent}%`;
        document.getElementById("progress-text").textContent = `Subiendo archivos: ${uploaded} de ${total}`;
      };

      if (this.#editingId) {
        await this.#updateEquipment.execute(this.#editingId, data, files, onProgress);
        Toast.success("Equipo actualizado correctamente");
      } else {
        await this.#createEquipment.execute(data, files, onProgress);
        Toast.success("Equipo creado correctamente");
      }

      this.#onNavigate("dashboard");
    } catch (error) {
      Toast.error(error.message);
    } finally {
      btnSave.disabled = false;
      btnSave.textContent = this.#editingId ? "Actualizar" : "Guardar en Drive";
      progress.style.display = "none";
    }
  }
}
