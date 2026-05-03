/**
 * Componente de notificaciones flotantes (toasts).
 */
export class Toast {
  static #container = null;

  static #ensureContainer() {
    if (!Toast.#container) {
      Toast.#container = document.createElement("div");
      Toast.#container.id = "toast-container";
      document.body.appendChild(Toast.#container);
    }
    return Toast.#container;
  }

  static show(message, type = "info", duration = 4000) {
    const container = Toast.#ensureContainer();

    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.innerHTML = `
      <span class="toast__icon">${Toast.#getIcon(type)}</span>
      <span class="toast__message">${message}</span>
      <button class="toast__close">&times;</button>
    `;

    toast.querySelector(".toast__close").addEventListener("click", () => {
      toast.classList.add("toast--exit");
      setTimeout(() => toast.remove(), 300);
    });

    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("toast--visible"));

    setTimeout(() => {
      if (toast.parentNode) {
        toast.classList.add("toast--exit");
        setTimeout(() => toast.remove(), 300);
      }
    }, duration);
  }

  static success(message) { Toast.show(message, "success"); }
  static error(message) { Toast.show(message, "error"); }
  static info(message) { Toast.show(message, "info"); }
  static warning(message) { Toast.show(message, "warning"); }

  static #getIcon(type) {
    const icons = {
      success: "&#10003;",
      error: "&#10007;",
      info: "&#8505;",
      warning: "&#9888;",
    };
    return icons[type] || icons.info;
  }
}
