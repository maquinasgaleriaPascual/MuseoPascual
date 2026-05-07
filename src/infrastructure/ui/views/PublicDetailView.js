import { Toast } from "../components/Toast.js";
import { ModelViewer } from "../components/ModelViewer.js";

/**
 * Vista pública del detalle de un equipo.
 * Solo lectura: muestra ficha técnica, galería de imágenes/videos y descarga del modelo 3D.
 * Sin botones de edición, eliminación ni configuración.
 */
export class PublicDetailView {
  #publicService;
  #onBack;

  constructor(publicService, onBack) {
    this.#publicService = publicService;
    this.#onBack = onBack;
  }

  async render(container, equipmentId) {
    container.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <p>Cargando equipo…</p>
      </div>
    `;

    try {
      const equipment = await this.#publicService.findById(equipmentId);
      if (!equipment) throw new Error("Equipo no encontrado");
      this.#renderDetail(container, equipment);
    } catch (error) {
      Toast.error(error.message);
      this.#onBack();
    }
  }

  #renderDetail(container, equipment) {
    const coverId = equipment.files?.cover?.id;
    const coverUrl = coverId
      ? `https://drive.google.com/thumbnail?id=${coverId}&sz=w1200`
      : null;

    const mediaItems = (equipment.files?.media || []);
    const model3D = equipment.files?.model3D || null;

    container.innerHTML = `
      <div class="public-detail">

        <!-- Botón volver -->
        <div class="public-detail__nav">
          <button class="btn btn--secondary" id="btn-public-back">
            &#8592; Volver al catálogo
          </button>
        </div>

        <!-- Portada + cabecera -->
        <div class="public-detail__hero">
          ${coverUrl
            ? `<img src="${coverUrl}" alt="${equipment.name}" class="public-detail__cover">`
            : `<div class="public-detail__cover public-detail__cover--empty">Sin imagen de portada</div>`
          }
          <div class="public-detail__hero-overlay">
            <span class="public-detail__badge">${equipment.equipmentId.toString()}</span>
            <h1 class="public-detail__name">${equipment.name}</h1>
            <p class="public-detail__brand">${equipment.brandModel}</p>
          </div>
        </div>

        <!-- Ficha técnica -->
        <section class="public-detail__section">
          <h2 class="public-detail__section-title">Ficha Técnica</h2>
          <div class="public-detail__specs">
            ${this.#specRow("Código de equipo", equipment.equipmentId.toString())}
            ${this.#specRow("Nombre", equipment.name)}
            ${this.#specRow("Marca y modelo", equipment.brandModel)}
            ${this.#specRow("Número de serie", equipment.serialNumber)}
            ${this.#specRow("Año de fabricación", equipment.manufacturingYear)}
            ${this.#specRow("Dimensiones", equipment.dimensions || "No especificadas")}
            ${this.#specRow("Ubicación", equipment.location)}
            ${this.#specRow("Fecha de adquisición", this.#formatDate(equipment.purchaseDate))}
            ${this.#specRow("Tipo de combustible / energía", equipment.fuelType)}
          </div>
        </section>

        <!-- Modelo 3D -->
        ${model3D ? `
          <section class="public-detail__section public-detail__section--3d">
            <h2 class="public-detail__section-title">
              <span class="public-detail__section-title-icon">&#9653;</span>
              Modelo 3D Interactivo
            </h2>
            <div class="stl-viewer-toolbar" id="stl-toolbar">
              <button class="stl-toolbar__btn" id="btn-stl-reset" title="Restablecer cámara">
                &#8634; Restablecer
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-wireframe" title="Alternar malla">
                &#9638; Malla
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-autorotate" title="Rotación automática">
                &#10227; Auto-rotar
              </button>
              <button class="stl-toolbar__btn" id="btn-stl-animate" title="Reproducir/Pausar animación" style="display:none;">
                &#9654; Animación
              </button>
              <button class="stl-toolbar__btn stl-toolbar__btn--accent" id="btn-stl-fullscreen" title="Pantalla completa">
                &#9974; Pantalla completa
              </button>
            </div>
            <div id="stl-viewer-public" class="stl-viewer-wrapper"></div>
            <div class="public-detail__model3d">
              <div class="public-detail__model3d-icon">&#128190;</div>
              <div class="public-detail__model3d-info">
                <p class="public-detail__model3d-name">${model3D.name}</p>
                <p class="public-detail__model3d-hint">Formato ${this.#getFormatLabel(model3D.name)} — Arrastra para rotar · Scroll para zoom · Clic derecho para desplazar</p>
              </div>
              <a
                href="https://drive.google.com/uc?export=download&id=${model3D.id}"
                target="_blank"
                class="btn btn--primary"
                download
              >
                &#11123; Descargar modelo 3D
              </a>
            </div>
          </section>
        ` : ""}

        <!-- Galería de imágenes y videos -->
        ${mediaItems.length > 0 ? `
          <section class="public-detail__section">
            <h2 class="public-detail__section-title">Galería</h2>
            <div class="public-detail__gallery">
              ${mediaItems.map((file) => this.#buildMediaItem(file)).join("")}
            </div>
          </section>
        ` : ""}

      </div>
    `;

    document.getElementById("btn-public-back").addEventListener("click", () => this.#onBack());

    if (model3D) {
      this.#mount3DViewer(model3D.id, model3D.name);
    }
  }

  async #mount3DViewer(fileId, filename) {
    const controller = await ModelViewer.mount(
      document.getElementById("stl-viewer-public"),
      fileId,
      filename
    );
    if (!controller) return;

    document.getElementById("btn-stl-reset")?.addEventListener("click", () => {
      controller.resetCamera();
    });

    const wireBtn = document.getElementById("btn-stl-wireframe");
    wireBtn?.addEventListener("click", () => {
      const isWire = controller.toggleWireframe();
      wireBtn.classList.toggle("stl-toolbar__btn--active", isWire);
    });

    const rotateBtn = document.getElementById("btn-stl-autorotate");
    rotateBtn?.addEventListener("click", () => {
      const isRotating = controller.toggleAutoRotate();
      rotateBtn.classList.toggle("stl-toolbar__btn--active", isRotating);
    });

    // Animation toggle (visible only for formats with animations)
    if (controller.toggleAnimation) {
      const animBtn = document.getElementById("btn-stl-animate");
      if (animBtn) {
        animBtn.style.display = "";
        animBtn.addEventListener("click", () => {
          const isPlaying = controller.toggleAnimation();
          animBtn.classList.toggle("stl-toolbar__btn--active", isPlaying);
          animBtn.innerHTML = isPlaying ? "&#9646;&#9646; Animación" : "&#9654; Animación";
        });
      }
    }

    document.getElementById("btn-stl-fullscreen")?.addEventListener("click", () => {
      controller.enterFullscreen();
    });
  }

  #specRow(label, value) {
    return `
      <div class="public-detail__spec">
        <span class="public-detail__spec-label">${label}</span>
        <span class="public-detail__spec-value">${value}</span>
      </div>
    `;
  }

  #buildMediaItem(file) {
    if (file.mimeType.startsWith("image/")) {
      const thumbUrl = `https://drive.google.com/thumbnail?id=${file.id}&sz=w400`;
      const viewUrl = `https://drive.google.com/file/d/${file.id}/view`;
      return `
        <a href="${viewUrl}" target="_blank" class="public-detail__gallery-item" title="Ver imagen completa">
          <img src="${thumbUrl}" alt="${file.name}" loading="lazy">
          <div class="public-detail__gallery-overlay">
            <span>&#128247; Ver</span>
          </div>
        </a>
      `;
    }

    if (file.mimeType.startsWith("video/")) {
      const viewUrl = `https://drive.google.com/file/d/${file.id}/view`;
      return `
        <a href="${viewUrl}" target="_blank" class="public-detail__gallery-item public-detail__gallery-item--video" title="Ver video">
          <div class="public-detail__video-placeholder">
            <span class="public-detail__play-icon">&#9654;</span>
            <span>${file.name}</span>
          </div>
          <div class="public-detail__gallery-overlay">
            <span>&#127916; Ver video</span>
          </div>
        </a>
      `;
    }

    return "";
  }

  #getFormatLabel(filename) {
    if (!filename) return "3D";
    const ext = filename.split(".").pop().toUpperCase();
    return ["STL", "GLB", "GLTF", "FBX", "OBJ"].includes(ext) ? ext : "3D";
  }

  #formatDate(dateStr) {
    if (!dateStr) return "—";
    const date = new Date(dateStr + "T00:00:00");
    return date.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  }
}
