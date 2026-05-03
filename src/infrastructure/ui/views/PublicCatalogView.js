import { Toast } from "../components/Toast.js";

/**
 * Vista pública del catálogo de equipos. No requiere autenticación.
 * Solo lectura — no muestra botones de edición o eliminación.
 */
export class PublicCatalogView {
  #publicService;
  #onViewDetail;
  #debounceTimer;

  constructor(publicService, onViewDetail) {
    this.#publicService = publicService;
    this.#onViewDetail = onViewDetail;
    this.#debounceTimer = null;
  }

  render(container) {
    container.innerHTML = `
      <div class="public-catalog">
        <div class="public-catalog__hero">
          <h2 class="public-catalog__title">Catálogo de Obras</h2>
          <p class="public-catalog__subtitle">Obras disponibles para consulta</p>
          <div class="public-catalog__search-wrapper">
            <span class="search__icon">&#128269;</span>
            <input
              type="text"
              id="public-search-input"
              class="public-catalog__search"
              placeholder="Buscar por código, nombre, marca, ubicación…"
            >
          </div>
        </div>
        <div class="public-catalog__content" id="public-catalog-content">
          <div class="loading">
            <div class="spinner"></div>
            <p>Cargando catálogo…</p>
          </div>
        </div>
      </div>
    `;

    this.#loadEquipments();
    this.#bindSearch();
  }

  async #loadEquipments() {
    const content = document.getElementById("public-catalog-content");
    try {
      const equipments = await this.#publicService.findAll();
      this.#renderGrid(content, equipments, "");
    } catch (error) {
      content.innerHTML = `
        <div class="error-state">
          <p>No se pudo cargar el catálogo: ${error.message}</p>
          <button class="btn btn--secondary" id="btn-retry-public">Reintentar</button>
        </div>
      `;
      document.getElementById("btn-retry-public").addEventListener("click", () => this.#loadEquipments());
      Toast.error("Error al cargar el catálogo");
    }
  }

  #bindSearch() {
    const input = document.getElementById("public-search-input");
    if (!input) return;

    input.addEventListener("input", (e) => {
      clearTimeout(this.#debounceTimer);
      const query = e.target.value.trim();

      this.#debounceTimer = setTimeout(async () => {
        const content = document.getElementById("public-catalog-content");

        if (!query) {
          this.#loadEquipments();
          return;
        }

        content.innerHTML = `<div class="loading"><div class="spinner"></div><p>Buscando…</p></div>`;

        try {
          const results = await this.#publicService.search(query);
          this.#renderGrid(content, results, query);
        } catch (error) {
          Toast.error("Error en la búsqueda");
        }
      }, 300);
    });
  }

  #renderGrid(container, equipments, query) {
    if (equipments.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state__icon">&#128269;</div>
          <h3>${query ? `Sin resultados para "${query}"` : "Catálogo vacío"}</h3>
          <p>${query ? "Intenta con otro término de búsqueda." : "Aún no hay obras registradas en el catálogo."}</p>
        </div>
      `;
      return;
    }

    const countLabel = query
      ? `<p class="public-catalog__count">${equipments.length} resultado${equipments.length !== 1 ? "s" : ""} para "${query}"</p>`
      : `<p class="public-catalog__count">${equipments.length} obra${equipments.length !== 1 ? "s" : ""} registrada${equipments.length !== 1 ? "s" : ""}</p>`;

    container.innerHTML = `${countLabel}<div class="equipment-grid" id="public-grid"></div>`;

    const grid = container.querySelector("#public-grid");
    for (const equipment of equipments) {
      grid.appendChild(this.#buildCard(equipment));
    }
  }

  #buildCard(equipment) {
    const card = document.createElement("div");
    card.className = "equipment-card equipment-card--public";

    const coverId = equipment.files?.cover?.id;
    const coverUrl = coverId
      ? `https://drive.google.com/thumbnail?id=${coverId}&sz=w400`
      : null;

    const has3D = !!(equipment.files?.model3D);

    card.innerHTML = `
      <div class="equipment-card__image">
        ${coverUrl
          ? `<img src="${coverUrl}" alt="${equipment.name}" loading="lazy">`
          : `<div class="equipment-card__placeholder"><span>Sin imagen</span></div>`
        }
        ${has3D ? `<div class="equipment-card__3d-badge" title="Modelo 3D disponible">
          <span class="equipment-card__3d-icon">&#11044;</span>
          <span>3D</span>
        </div>` : ""}
      </div>
      <div class="equipment-card__body">
        <span class="equipment-card__id">${equipment.equipmentId.toString()}</span>
        <h3 class="equipment-card__name">${equipment.name}</h3>
        <p class="equipment-card__brand">${equipment.brandModel}</p>
        <p class="equipment-card__location">
          <span>&#128205;</span> ${equipment.location}
        </p>
        <span class="equipment-card__fuel-badge">${equipment.fuelType}</span>
      </div>
    `;

    card.addEventListener("click", () => this.#onViewDetail(equipment.equipmentId.value));
    return card;
  }
}
