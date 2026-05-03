import { FIREBASE_CONFIG, GOOGLE_DRIVE_CONFIG } from "../../../config/credentials.js";

import { FirebaseAuthAdapter } from "../adapters/FirebaseAuthAdapter.js";
import { GoogleDriveRepository } from "../adapters/GoogleDriveRepository.js";
import { GoogleDriveFileStorage } from "../adapters/GoogleDriveFileStorage.js";
import { PublicDriveService } from "../adapters/PublicDriveService.js";

import { CreateEquipment } from "../../application/CreateEquipment.js";
import { ListEquipments } from "../../application/ListEquipments.js";
import { GetEquipmentById } from "../../application/GetEquipmentById.js";
import { UpdateEquipment } from "../../application/UpdateEquipment.js";
import { DeleteEquipment } from "../../application/DeleteEquipment.js";
import { SearchEquipments } from "../../application/SearchEquipments.js";
import { ToggleEquipmentVisibility } from "../../application/ToggleEquipmentVisibility.js";

import { PublicCatalogView } from "./views/PublicCatalogView.js";
import { PublicDetailView } from "./views/PublicDetailView.js";
import { DashboardView } from "./views/DashboardView.js";
import { EquipmentFormView } from "./views/EquipmentFormView.js";
import { EquipmentDetailView } from "./views/EquipmentDetailView.js";
import { SearchView } from "./views/SearchView.js";
import { Toast } from "./components/Toast.js";
import { Modal } from "./components/Modal.js";

/**
 * Controlador principal de la aplicación.
 *
 * MODO PÚBLICO:  visible sin login — catálogo de solo lectura.
 * MODO ADMIN:    visible tras autenticación — CRUD completo.
 */
export class App {
  #authService;
  #repository;
  #fileStorage;
  #publicService;

  // Casos de uso
  #createEquipment;
  #listEquipments;
  #getEquipmentById;
  #updateEquipment;
  #deleteEquipment;
  #searchEquipments;
  #toggleEquipmentVisibility;

  // DOM
  #publicContent;
  #adminContent;
  #adminNavItems;

  async init() {
    // 1. Inicializar gapi con API key para lecturas públicas (sin OAuth)
    await this.#initGapiClient();

    // 2. Servicios y casos de uso de solo lectura (no requieren OAuth)
    this.#publicService = new PublicDriveService();
    this.#repository = new GoogleDriveRepository(GOOGLE_DRIVE_CONFIG);
    this.#fileStorage = new GoogleDriveFileStorage();
    this.#listEquipments = new ListEquipments(this.#repository);
    this.#getEquipmentById = new GetEquipmentById(this.#repository);
    this.#searchEquipments = new SearchEquipments(this.#repository);

    // 3. Inicializar tema guardado en caché
    this.#initTheme();

    // 4. Mostrar catálogo público de inmediato
    this.#publicContent = document.getElementById("public-content");
    this.#adminContent = document.getElementById("admin-content");
    this.#navigatePublic("catalog");

    // 5. Inicializar Firebase Auth
    this.#authService = new FirebaseAuthAdapter(FIREBASE_CONFIG);

    // 6. Escuchar cambios de sesión Firebase
    this.#authService.onAuthStateChanged((user) => {
      if (user) {
        this.#onAuthenticated(user);
      } else {
        this.#onUnauthenticated();
      }
    });

    // 7. Eventos del header público (login, admin, tema)
    this.#bindPublicHeaderEvents();
  }

  // ─── Inicialización de gapi ───────────────────────────────────────────────

  async #initGapiClient() {
    return new Promise((resolve, reject) => {
      gapi.load("client", async () => {
        try {
          // Solo API key — sin discoveryDocs (usamos fetch directamente).
          await gapi.client.init({ apiKey: GOOGLE_DRIVE_CONFIG.apiKey });
          resolve();
        } catch (err) {
          reject(err);
        }
      });
    });
  }

  // Solicita token Drive sin prompt (silencioso)
  async #requestDriveTokenSilent() {
    return new Promise((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_DRIVE_CONFIG.clientId,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error));
          } else {
            gapi.auth.setToken({ access_token: response.access_token });
            resolve(response.access_token);
          }
        },
      });
      client.requestAccessToken({ prompt: "none" });
    });
  }

  // Solicita token Drive con prompt explícito (para login con email/password)
  async #requestDriveTokenInteractive() {
    return new Promise((resolve, reject) => {
      const client = google.accounts.oauth2.initTokenClient({
        client_id: GOOGLE_DRIVE_CONFIG.clientId,
        scope: "https://www.googleapis.com/auth/drive.file",
        callback: (response) => {
          if (response.error) {
            reject(new Error(response.error));
          } else {
            gapi.auth.setToken({ access_token: response.access_token });
            resolve(response.access_token);
          }
        },
      });
      client.requestAccessToken({ prompt: "" });
    });
  }

  // ─── Gestión del tema claro / oscuro ─────────────────────────────────────

  #initTheme() {
    const saved = localStorage.getItem("museo-pascual-theme");
    if (saved === "light") {
      document.body.classList.add("theme-light");
    }
    this.#updateThemeButton(saved === "light" ? "light" : "dark");
  }

  #updateThemeButton(theme) {
    const btn = document.getElementById("btn-theme-toggle");
    if (!btn) return;
    if (theme === "light") {
      btn.innerHTML = "&#9790;"; // luna
      btn.title = "Cambiar a tema oscuro";
    } else {
      btn.innerHTML = "&#9728;"; // sol
      btn.title = "Cambiar a tema claro";
    }
  }

  // ─── Estado de autenticación ──────────────────────────────────────────────

  #onAuthenticated(user) {
    this.#initAdminUseCases();
    document.getElementById("btn-go-admin").style.display = "inline-flex";
    document.getElementById("btn-login-public").style.display = "none";
  }

  #onUnauthenticated() {
    document.getElementById("btn-go-admin").style.display = "none";
    document.getElementById("btn-login-public").style.display = "inline-flex";
    if (document.getElementById("admin-shell").style.display !== "none") {
      this.#showPublicShell();
    }
  }

  #initAdminUseCases() {
    this.#createEquipment = new CreateEquipment(this.#repository, this.#fileStorage);
    this.#updateEquipment = new UpdateEquipment(this.#repository, this.#fileStorage);
    this.#deleteEquipment = new DeleteEquipment(this.#repository);
    this.#toggleEquipmentVisibility = new ToggleEquipmentVisibility(this.#repository);
  }

  // ─── Eventos del header público ───────────────────────────────────────────

  #bindPublicHeaderEvents() {
    // Botón "Iniciar sesión"
    document.getElementById("btn-login-public").addEventListener("click", () => {
      this.#showLoginModal();
    });

    // Botón "Panel Admin" (visible solo cuando está autenticado)
    document.getElementById("btn-go-admin").addEventListener("click", async () => {
      if (!gapi.auth.getToken()?.access_token) {
        try {
          await this.#requestDriveTokenInteractive();
        } catch {
          Toast.error("Se necesita autorizar el acceso a Google Drive para continuar");
          return;
        }
      }
      this.#showAdminShell();
      this.#navigateAdmin("dashboard");
    });

    // Logo / título del catálogo público
    document.getElementById("btn-public-catalog")?.addEventListener("click", () => {
      this.#navigatePublic("catalog");
    });

    // Botón de tema
    document.getElementById("btn-theme-toggle").addEventListener("click", () => {
      const isLight = document.body.classList.toggle("theme-light");
      const theme = isLight ? "light" : "dark";
      localStorage.setItem("museo-pascual-theme", theme);
      this.#updateThemeButton(theme);
    });
  }

  // ─── Modal de login (solo email / contraseña) ─────────────────────────────

  #showLoginModal() {
    const existing = document.getElementById("login-modal-overlay");
    if (existing) existing.remove();

    const overlay = document.createElement("div");
    overlay.id = "login-modal-overlay";
    overlay.className = "modal-overlay";

    overlay.innerHTML = `
      <div class="modal login-modal">
        <div class="login-modal__header">
          <h2 class="login-modal__title">Museo Pascual</h2>
          <p class="login-modal__subtitle">Acceso exclusivo para administradores</p>
        </div>
        <form id="modal-login-form" class="login-modal__form">
          <div class="form-group">
            <label class="form-label" for="modal-email">Correo electrónico</label>
            <input type="email" id="modal-email" class="form-input"
                   placeholder="admin@empresa.com" autocomplete="email" required>
          </div>
          <div class="form-group">
            <label class="form-label" for="modal-password">Contraseña</label>
            <input type="password" id="modal-password" class="form-input"
                   placeholder="••••••••" autocomplete="current-password" required>
          </div>
          <button type="submit" class="btn btn--primary btn--full" id="modal-btn-email">
            Iniciar Sesión
          </button>
        </form>
        <button class="login-modal__close" id="modal-close">&times;</button>
      </div>
    `;

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("modal-overlay--visible"));

    // Cerrar al clic fuera del modal
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) this.#closeLoginModal();
    });
    document.getElementById("modal-close").addEventListener("click", () =>
      this.#closeLoginModal()
    );

    // Login email/password
    document.getElementById("modal-login-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("modal-email").value.trim();
      const password = document.getElementById("modal-password").value;
      const btn = document.getElementById("modal-btn-email");

      btn.disabled = true;
      btn.textContent = "Iniciando…";

      try {
        await this.#authService.signInWithEmail(email, password);
        await this.#requestDriveTokenInteractive();
        this.#closeLoginModal();
        this.#showAdminShell();
        this.#navigateAdmin("dashboard");
        Toast.success("Bienvenido al panel administrativo");
      } catch (error) {
        Toast.error(error.message);
        btn.disabled = false;
        btn.textContent = "Iniciar Sesión";
      }
    });

    // Enfocar el campo de email automáticamente
    setTimeout(() => document.getElementById("modal-email")?.focus(), 50);
  }

  #closeLoginModal() {
    const overlay = document.getElementById("login-modal-overlay");
    if (!overlay) return;
    overlay.classList.add("modal-overlay--exit");
    setTimeout(() => overlay.remove(), 300);
  }

  // ─── Navegación entre shells ──────────────────────────────────────────────

  #showPublicShell() {
    document.getElementById("public-shell").style.display = "flex";
    document.getElementById("admin-shell").style.display = "none";
    // Re-render the catalog so Drive changes (hide/publish toggles) are reflected
    this.#navigatePublic("catalog");
  }

  #showAdminShell() {
    document.getElementById("public-shell").style.display = "none";
    document.getElementById("admin-shell").style.display = "flex";
    this.#initAdminNav();
  }

  // ─── Navegación pública ───────────────────────────────────────────────────

  #navigatePublic(view, param = null) {
    switch (view) {
      case "catalog": {
        const v = new PublicCatalogView(this.#publicService, (id) =>
          this.#navigatePublic("detail", id)
        );
        v.render(this.#publicContent);
        break;
      }
      case "detail": {
        const v = new PublicDetailView(this.#publicService, () =>
          this.#navigatePublic("catalog")
        );
        v.render(this.#publicContent, param);
        break;
      }
      default:
        this.#navigatePublic("catalog");
    }
  }

  // ─── Navegación admin ─────────────────────────────────────────────────────

  #initAdminNav() {
    if (this.#adminNavItems) return; // ya inicializado

    this.#adminNavItems = document.querySelectorAll("[data-admin-nav]");
    this.#adminNavItems.forEach((item) => {
      item.addEventListener("click", (e) => {
        e.preventDefault();
        const target = item.dataset.adminNav;
        if (target === "back-to-public") {
          this.#showPublicShell();
        } else if (target === "logout") {
          this.#handleLogout();
        } else {
          this.#navigateAdmin(target);
        }
      });
    });

    // ── Toggle de colapso del sidebar ──────────────────────────────────────
    const toggleBtn = document.getElementById("btn-sidebar-toggle");
    if (toggleBtn) {
      const adminShell = document.getElementById("admin-shell");

      // Restaurar estado guardado
      if (localStorage.getItem("admin-sidebar-collapsed") === "1") {
        adminShell.classList.add("app-shell--sidebar-collapsed");
        toggleBtn.innerHTML = "&#8250;";
      }

      toggleBtn.addEventListener("click", () => {
        const collapsed = adminShell.classList.toggle("app-shell--sidebar-collapsed");
        toggleBtn.innerHTML = collapsed ? "&#8250;" : "&#8249;";
        localStorage.setItem("admin-sidebar-collapsed", collapsed ? "1" : "0");
      });
    }
  }

  async #handleLogout() {
    const ok = await Modal.confirm({
      title: "Cerrar sesión",
      message: "¿Deseas salir del panel administrativo?",
      confirmText: "Cerrar sesión",
      cancelText: "Cancelar",
    });
    if (!ok) return;
    await this.#authService.signOut();
    gapi.auth.setToken(null);
    Toast.info("Sesión cerrada");
    this.#showPublicShell();
  }

  navigateAdmin(view, param = null) {
    this.#navigateAdmin(view, param);
  }

  #navigateAdmin(view, param = null) {
    this.#updateActiveAdminNav(view);

    switch (view) {
      case "dashboard": {
        const v = new DashboardView(this.#listEquipments, (v, p) => this.#navigateAdmin(v, p));
        v.render(this.#adminContent);
        break;
      }
      case "form": {
        const v = new EquipmentFormView(
          this.#createEquipment,
          this.#updateEquipment,
          this.#getEquipmentById,
          (v, p) => this.#navigateAdmin(v, p)
        );
        v.render(this.#adminContent, param);
        break;
      }
      case "detail": {
        const v = new EquipmentDetailView(
          this.#getEquipmentById,
          this.#deleteEquipment,
          this.#toggleEquipmentVisibility,
          (v, p) => this.#navigateAdmin(v, p)
        );
        v.render(this.#adminContent, param);
        break;
      }
      case "search": {
        const v = new SearchView(this.#searchEquipments, (v, p) => this.#navigateAdmin(v, p));
        v.render(this.#adminContent);
        break;
      }
      default:
        this.#navigateAdmin("dashboard");
    }
  }

  #updateActiveAdminNav(view) {
    document.querySelectorAll("[data-admin-nav]").forEach((item) => {
      const t = item.dataset.adminNav;
      // Los items de utilidad (back-to-public, logout) nunca se marcan como activos
      if (t !== "back-to-public" && t !== "logout") {
        item.classList.toggle("nav__item--active", t === view);
      }
    });
  }
}
