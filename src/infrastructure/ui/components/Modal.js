/**
 * Componente de diálogos modales.
 */
export class Modal {
  static confirm({ title, message, confirmText = "Confirmar", cancelText = "Cancelar", danger = false }) {
    return new Promise((resolve) => {
      const overlay = document.createElement("div");
      overlay.className = "modal-overlay";

      overlay.innerHTML = `
        <div class="modal">
          <div class="modal__header">
            <h3 class="modal__title">${title}</h3>
          </div>
          <div class="modal__body">
            <p>${message}</p>
          </div>
          <div class="modal__footer">
            <button class="btn btn--secondary modal__cancel">${cancelText}</button>
            <button class="btn ${danger ? "btn--danger" : "btn--primary"} modal__confirm">${confirmText}</button>
          </div>
        </div>
      `;

      const close = (result) => {
        overlay.classList.add("modal-overlay--exit");
        setTimeout(() => overlay.remove(), 300);
        resolve(result);
      };

      overlay.querySelector(".modal__cancel").addEventListener("click", () => close(false));
      overlay.querySelector(".modal__confirm").addEventListener("click", () => close(true));
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) close(false);
      });

      document.body.appendChild(overlay);
      requestAnimationFrame(() => overlay.classList.add("modal-overlay--visible"));
    });
  }
}
