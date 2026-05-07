import { Toast } from "../components/Toast.js";
import { Modal } from "../components/Modal.js";
import { ModelViewer } from "../components/ModelViewer.js";

/**
 * Vista de detalle de un equipo.
 */
export class EquipmentDetailView {
  #getEquipmentById;
  #deleteEquipment;
  #toggleVisibility;
  #onNavigate;

  constructor(getEquipmentById, deleteEquipment, toggleVisibility, onNavigate) {
    this.#getEquipmentById = getEquipmentById;
    this.#deleteEquipment = deleteEquipment;
    this.#toggleVisibility = toggleVisibility;
    this.#onNavigate = onNavigate;
  }

  async render(container, equipmentId) {
    container.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <p>Cargando detalle...</p>
      </div>
    `;

    try {
      const equipment = await this.#getEquipmentById.execute(equipmentId);
      this.#renderDetail(container, equipment);
    } catch (error) {
      Toast.error(error.message);
      this.#onNavigate("dashboard");
    }
  }

  #renderDetail(container, equipment) {
    const coverUrl = equipment.files.cover
      ? `https://drive.google.com/thumbnail?id=${equipment.files.cover.id}&sz=w800`
      : null;

    const mediaHtml = (equipment.files.media || []).map((file) => {
      if (file.mimeType.startsWith("image/")) {
        return `
          <a href="https://drive.google.com/file/d/${file.id}/view" target="_blank" class="detail__media-item">
            <img src="https://drive.google.com/thumbnail?id=${file.id}&sz=w300" alt="${file.name}" loading="lazy">
          </a>
        `;
      } else if (file.mimeType.startsWith("video/")) {
        return `
          <a href="https://drive.google.com/file/d/${file.id}/view" target="_blank" class="detail__media-item detail__media-item--video">
            <div class="detail__video-overlay">&#9654;</div>
            <span>${file.name}</span>
          </a>
        `;
      }
      return "";
    }).join("");

    const isPublished = equipment.isPublished !== false;
    const toggleLabel = isPublished ? "&#128065; Ocultar" : "&#10003; Publicar";
    const toggleClass = isPublished ? "btn--muted" : "btn--success";

    container.innerHTML = `
      <div class="equipment-detail">
        ${!isPublished ? `
          <div class="detail__visibility-warning">
            &#128683; Este equipo está <strong>oculto</strong> y no aparece en el catálogo público.
          </div>
        ` : ""}

        <div class="detail__header">
          <button class="btn btn--secondary" id="btn-back">&#8592; Volver</button>
          <div class="detail__header-actions">
            <button class="btn ${toggleClass}" id="btn-toggle-visibility">${toggleLabel}</button>
            <button class="btn btn--primary" id="btn-edit">&#9998; Editar</button>
            <button class="btn btn--danger" id="btn-delete">&#128465; Eliminar</button>
          </div>
        </div>

        <div class="detail__content">
          <div class="detail__cover">
            ${coverUrl
        ? `<img src="${coverUrl}" alt="${equipment.name}" class="detail__cover-img">`
        : `<div class="detail__cover-placeholder">Sin imagen de portada</div>`
      }
          </div>

          <div class="detail__info">
            <div class="detail__badge">${equipment.equipmentId.toString()}</div>
            <h2 class="detail__name">${equipment.name}</h2>

            <div class="detail__fields">
              <div class="detail__field">
                <span class="detail__label">Marca y modelo</span>
                <span class="detail__value">${equipment.brandModel}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Número de serie</span>
                <span class="detail__value">${equipment.serialNumber}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Año de fabricación</span>
                <span class="detail__value">${equipment.manufacturingYear}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Dimensiones</span>
                <span class="detail__value">${equipment.dimensions || "No especificadas"}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Ubicación</span>
                <span class="detail__value">${equipment.location}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Fecha de compra</span>
                <span class="detail__value">${this.#formatDate(equipment.purchaseDate)}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Tipo de combustible</span>
                <span class="detail__value">${equipment.fuelType}</span>
              </div>
              <div class="detail__field">
                <span class="detail__label">Registrado</span>
                <span class="detail__value">${this.#formatDateTime(equipment.createdAt)}</span>
              </div>
            </div>
          </div>
        </div>

        ${equipment.files.model3D ? `
          <div class="detail__section">
            <h3>Modelado 3D</h3>
            <div class="stl-viewer-toolbar" id="stl-toolbar-admin">
              <button class="stl-toolbar__btn" id="btn-stl-reset-admin" title="Restablecer cámara">
                &#8634; Restablecer
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-wireframe-admin" title="Alternar malla">
                &#9638; Malla
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-autorotate-admin" title="Rotación automática">
                &#10227; Auto-rotar
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-animate-admin" title="Reproducir/Pausar animación" style="display:none;">
                &#9654; Animación
              </button>
              <button class="stl-toolbar__btn stl-toolbar__btn--accent" id="btn-stl-fullscreen-admin" title="Pantalla completa">
                &#9974; Pantalla completa
              </button>
            </div>
            <div id="stl-viewer-admin" class="stl-viewer-wrapper"></div>
            <a href="https://drive.google.com/uc?export=download&id=${equipment.files.model3D.id}" target="_blank" class="btn btn--secondary" style="margin-top: 1rem; display: inline-block;" download>
              &#11123; Descargar modelo 3D
            </a>
          </div>
        ` : ""}

        ${mediaHtml ? `
          <div class="detail__section">
            <h3>Galería</h3>
            <div class="detail__media-grid">
              ${mediaHtml}
            </div>
          </div>
        ` : ""}
      </div>
    `;

    this.#bindEvents(container, equipment);

    if (equipment.files.model3D) {
      this.#mount3DViewer(equipment.files.model3D.id, equipment.files.model3D.name);
    }
  }

  #bindEvents(container, equipment) {
    const equipmentId = equipment.equipmentId.value;
    document.getElementById("btn-back").addEventListener("click", () => this.#onNavigate("dashboard"));
    document.getElementById("btn-edit").addEventListener("click", () => this.#onNavigate("form", equipmentId));
    document.getElementById("btn-delete").addEventListener("click", () => this.#handleDelete(equipmentId));
    document.getElementById("btn-toggle-visibility").addEventListener("click", () =>
      this.#handleToggleVisibility(container, equipment)
    );
  }

  async #mount3DViewer(fileId, filename) {
    const controller = await ModelViewer.mount(
      document.getElementById("stl-viewer-admin"),
      fileId,
      filename
    );
    if (!controller) return;

    document.getElementById("btn-stl-reset-admin")?.addEventListener("click", () => {
      controller.resetCamera();
    });

    const wireBtn = document.getElementById("btn-stl-wireframe-admin");
    wireBtn?.addEventListener("click", () => {
      const isWire = controller.toggleWireframe();
      wireBtn.classList.toggle("stl-toolbar__btn--active", isWire);
    });

    const rotateBtn = document.getElementById("btn-stl-autorotate-admin");
    rotateBtn?.addEventListener("click", () => {
      const isRotating = controller.toggleAutoRotate();
      rotateBtn.classList.toggle("stl-toolbar__btn--active", isRotating);
    });

    if (controller.toggleAnimation) {
      const animBtn = document.getElementById("btn-stl-animate-admin");
      if (animBtn) {
        animBtn.style.display = "";
        animBtn.addEventListener("click", () => {
          const isPlaying = controller.toggleAnimation();
          animBtn.classList.toggle("stl-toolbar__btn--active", isPlaying);
          animBtn.innerHTML = isPlaying ? "&#9646;&#9646; Animación" : "&#9654; Animación";
        });
      }
    }

    document.getElementById("btn-stl-fullscreen-admin")?.addEventListener("click", () => {
      controller.enterFullscreen();
    });
  }

  async #handleToggleVisibility(container, equipment) {
    const btn = document.getElementById("btn-toggle-visibility");
    btn.disabled = true;
    btn.style.opacity = "0.7";

    try {
      const nowPublished = await this.#toggleVisibility.execute(equipment.equipmentId.value);
      equipment.isPublished = nowPublished;

      // Update button appearance
      if (nowPublished) {
        btn.innerHTML = "&#128065; Ocultar";
        btn.className = "btn btn--muted";
        // Remove visibility warning if present
        const warning = container.querySelector(".detail__visibility-warning");
        if (warning) warning.remove();
        Toast.success("Equipo publicado en el catálogo público");
      } else {
        btn.innerHTML = "&#10003; Publicar";
        btn.className = "btn btn--success";
        // Insert visibility warning before detail__header
        const header = container.querySelector(".detail__header");
        const warning = document.createElement("div");
        warning.className = "detail__visibility-warning";
        warning.innerHTML = "&#128683; Este equipo está <strong>oculto</strong> y no aparece en el catálogo público.";
        header.parentNode.insertBefore(warning, header);
        Toast.info("Equipo ocultado del catálogo público");
      }
    } catch (error) {
      Toast.error(error.message);
    } finally {
      btn.disabled = false;
      btn.style.opacity = "";
    }
  }

  async #handleDelete(equipmentId) {
    const confirmed = await Modal.confirm({
      title: "Eliminar Equipo",
      message: "¿Está seguro de que desea eliminar este equipo? Esta acción no se puede deshacer y se borrarán todos los archivos asociados en Drive.",
      confirmText: "Eliminar",
      cancelText: "Cancelar",
      danger: true,
    });

    if (!confirmed) return;

    try {
      await this.#deleteEquipment.execute(equipmentId);
      Toast.success("Equipo eliminado correctamente");
      this.#onNavigate("dashboard");
    } catch (error) {
      Toast.error(error.message);
    }
  }

  #formatDate(dateStr) {
    if (!dateStr) return "—";
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("es-ES", { year: "numeric", month: "long", day: "numeric" });
  }

  #formatDateTime(isoStr) {
    if (!isoStr) return "—";
    const date = new Date(isoStr);
    return date.toLocaleDateString("es-ES", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  }
}
