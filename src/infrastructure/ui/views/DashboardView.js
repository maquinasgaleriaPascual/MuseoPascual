import { EquipmentCard } from "../components/EquipmentCard.js";
import { Toast } from "../components/Toast.js";

/**
 * Vista del dashboard con listado de equipos.
 */
export class DashboardView {
  #listEquipments;
  #onNavigate;

  constructor(listEquipments, onNavigate) {
    this.#listEquipments = listEquipments;
    this.#onNavigate = onNavigate;
  }

  render(container) {
    container.innerHTML = `
      <div class="dashboard">
        <div class="dashboard__header">
          <h2 class="dashboard__title">Equipos Registrados</h2>
          <div class="dashboard__actions">
            <button class="btn btn--secondary" id="btn-refresh" title="Refrescar">
              &#8635; Refrescar
            </button>
            <button class="btn btn--primary" id="btn-new-equipment">
              &#43; Nuevo Equipo
            </button>
          </div>
        </div>
        <div class="dashboard__content" id="dashboard-content">
          <div class="loading">
            <div class="spinner"></div>
            <p>Cargando equipos...</p>
          </div>
        </div>
      </div>
    `;

    this.#bindEvents();
    this.#loadEquipments();
  }

  #bindEvents() {
    document.getElementById("btn-refresh").addEventListener("click", () => this.#loadEquipments());
    document.getElementById("btn-new-equipment").addEventListener("click", () => this.#onNavigate("form"));
  }

  async #loadEquipments() {
    const content = document.getElementById("dashboard-content");
    content.innerHTML = `
      <div class="loading">
        <div class="spinner"></div>
        <p>Cargando equipos...</p>
      </div>
    `;

    try {
      const equipments = await this.#listEquipments.execute();

      if (equipments.length === 0) {
        content.innerHTML = `
          <div class="empty-state">
            <div class="empty-state__icon">&#128269;</div>
            <h3>No hay obras registradas</h3>
            <p>Comienza agregando tu primera obra al catálogo.</p>
            <button class="btn btn--primary" id="btn-empty-new">&#43; Agregar Equipo</button>
          </div>
        `;
        document.getElementById("btn-empty-new").addEventListener("click", () => this.#onNavigate("form"));
        return;
      }

      content.innerHTML = '<div class="equipment-grid"></div>';
      const grid = content.querySelector(".equipment-grid");

      for (const equipment of equipments) {
        const card = EquipmentCard.render(equipment, (id) => this.#onNavigate("detail", id));
        grid.appendChild(card);
      }
    } catch (error) {
      content.innerHTML = `
        <div class="error-state">
          <p>Error al cargar los equipos: ${error.message}</p>
          <button class="btn btn--secondary" id="btn-retry">Reintentar</button>
        </div>
      `;
      document.getElementById("btn-retry").addEventListener("click", () => this.#loadEquipments());
      Toast.error("Error al cargar equipos");
    }
  }
}
