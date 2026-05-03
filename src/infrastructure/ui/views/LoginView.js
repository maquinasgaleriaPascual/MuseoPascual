import { Toast } from "../components/Toast.js";

/**
 * Vista de inicio de sesión.
 */
export class LoginView {
  #authService;
  #onLoginSuccess;

  constructor(authService, onLoginSuccess) {
    this.#authService = authService;
    this.#onLoginSuccess = onLoginSuccess;
  }

  render(container) {
    container.innerHTML = `
      <div class="login">
        <div class="login__card">
          <div class="login__header">
            <h1 class="login__title">Museo Pascual</h1>
            <p class="login__subtitle">Panel Administrativo</p>
          </div>
          <form class="login__form" id="login-form">
            <div class="form-group">
              <label class="form-label" for="login-email">Correo electrónico</label>
              <input type="email" id="login-email" class="form-input" placeholder="admin@empresa.com" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="login-password">Contraseña</label>
              <input type="password" id="login-password" class="form-input" placeholder="••••••••" required>
            </div>
            <button type="submit" class="btn btn--primary btn--full" id="btn-login">
              Iniciar Sesión
            </button>
          </form>
          <div class="login__divider">
            <span>o</span>
          </div>
          <button class="btn btn--google btn--full" id="btn-google">
            <svg width="18" height="18" viewBox="0 0 18 18" xmlns="http://www.w3.org/2000/svg">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z" fill="#34A853"/>
              <path d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
            </svg>
            Iniciar con Google
          </button>
        </div>
      </div>
    `;

    this.#bindEvents();
  }

  #bindEvents() {
    const form = document.getElementById("login-form");
    const btnGoogle = document.getElementById("btn-google");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value;

      if (!email || !password) {
        Toast.error("Complete todos los campos");
        return;
      }

      const btn = document.getElementById("btn-login");
      btn.disabled = true;
      btn.textContent = "Iniciando...";

      try {
        await this.#authService.signInWithEmail(email, password);
        this.#onLoginSuccess();
      } catch (error) {
        Toast.error(error.message);
      } finally {
        btn.disabled = false;
        btn.textContent = "Iniciar Sesión";
      }
    });

    btnGoogle.addEventListener("click", async () => {
      btnGoogle.disabled = true;
      try {
        await this.#authService.signInWithGoogle();
        this.#onLoginSuccess();
      } catch (error) {
        Toast.error(error.message);
      } finally {
        btnGoogle.disabled = false;
      }
    });
  }
}
