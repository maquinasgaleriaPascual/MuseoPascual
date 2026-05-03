import { EquipmentCard } from "../components/EquipmentCard.js";
import { Toast } from "../components/Toast.js";

/**
 * Vista de búsqueda de equipos.
 */
export class SearchView {
  #searchEquipments;
  #onNavigate;
  #debounceTimer;

  constructor(searchEquipments, onNavigate) {
    this.#searchEquipments = searchEquipments;
    this.#onNavigate = onNavigate;
    this.#debounceTimer = null;
  }

  render(container) {
    container.innerHTML = `
      <div class="search">
        <div class="search__header">
          <h2 class="search__title">Buscar Equipos</h2>
          <div class="search__input-wrapper">
            <span class="search__icon">&#128269;</span>
            <input type="text" id="search-input" class="search__input"
                   placeholder="Buscar por código, nombre, marca, ubicación o combustible..."
                   autofocus>
          </div>
        </div>
        <div class="search__results" id="search-results">
          <div class="search__empty">
            <p>Escribe para buscar obras en el catálogo</p>
          </div>
        </div>
      </div>
    `;

    this.#bindEvents();
  }

  #bindEvents() {
    const input = document.getElementById("search-input");
    input.addEventListener("input", (e) => {
      clearTimeout(this.#debounceTimer);
      this.#debounceTimer = setTimeout(() => this.#performSearch(e.target.value), 300);
    });
  }

  async #performSearch(query) {
    const resultsContainer = document.getElementById("search-results");

    if (!query.trim()) {
      resultsContainer.innerHTML = `
        <div class="search__empty">
          <p>Escribe para buscar obras en el catálogo</p>
        </div>
      `;
      return;
    }

    resultsContainer.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <p>Buscando...</p>
      </div>
    `;

    try {
      const results = await this.#searchEquipments.execute(query);

      if (results.length === 0) {
        resultsContainer.innerHTML = `
          <div class="search__empty">
            <p>No se encontraron equipos para "<strong>${query}</strong>"</p>
          </div>
        `;
        return;
      }

      resultsContainer.innerHTML = `
        <p class="search__count">${results.length} resultado${results.length !== 1 ? "s" : ""}</p>
        <div class="equipment-grid"></div>
      `;

      const grid = resultsContainer.querySelector(".equipment-grid");
      for (const equipment of results) {
        const card = EquipmentCard.render(equipment, (id) => this.#onNavigate("detail", id));
        grid.appendChild(card);
      }
    } catch (error) {
      Toast.error("Error en la búsqueda: " + error.message);
    }
  }
}
