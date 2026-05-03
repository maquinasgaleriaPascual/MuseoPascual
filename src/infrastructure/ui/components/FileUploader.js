import { APP_CONFIG } from "../../../../config/credentials.js";
import { FileValidationError } from "../../../domain/exceptions/DomainError.js";

/**
 * Componente de subida de archivos con drag & drop y preview.
 */
export class FileUploader {
  #container;
  #options;
  #files;
  #onChange;

  constructor(container, options = {}) {
    this.#container = container;
    this.#options = {
      multiple: options.multiple || false,
      accept: options.accept || [],
      label: options.label || "Arrastra archivos aquí o haz clic para seleccionar",
      maxSize: options.maxSize || APP_CONFIG.maxFileSize,
    };
    this.#files = [];
    this.#onChange = options.onChange || (() => {});
    this.#render();
    this.#bindEvents();
  }

  #render() {
    this.#container.innerHTML = `
      <div class="file-uploader">
        <div class="file-uploader__dropzone">
          <div class="file-uploader__icon">&#128206;</div>
          <p class="file-uploader__label">${this.#options.label}</p>
          <p class="file-uploader__hint">Formatos: ${this.#options.accept.join(", ")}</p>
          <input type="file" class="file-uploader__input"
                 ${this.#options.multiple ? "multiple" : ""}
                 accept="${this.#options.accept.join(",")}">
        </div>
        <div class="file-uploader__preview"></div>
      </div>
    `;
  }

  #bindEvents() {
    const dropzone = this.#container.querySelector(".file-uploader__dropzone");
    const input = this.#container.querySelector(".file-uploader__input");

    dropzone.addEventListener("click", () => input.click());

    dropzone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropzone.classList.add("file-uploader__dropzone--active");
    });

    dropzone.addEventListener("dragleave", () => {
      dropzone.classList.remove("file-uploader__dropzone--active");
    });

    dropzone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropzone.classList.remove("file-uploader__dropzone--active");
      this.#handleFiles(Array.from(e.dataTransfer.files));
    });

    input.addEventListener("change", (e) => {
      this.#handleFiles(Array.from(e.target.files));
      input.value = "";
    });
  }

  #handleFiles(newFiles) {
    for (const file of newFiles) {
      this.#validateFile(file);
    }

    if (this.#options.multiple) {
      this.#files = [...this.#files, ...newFiles];
    } else {
      this.#files = newFiles.slice(0, 1);
    }

    this.#renderPreviews();
    this.#onChange(this.#options.multiple ? this.#files : this.#files[0] || null);
  }

  #validateFile(file) {
    const extension = "." + file.name.split(".").pop().toLowerCase();
    if (!this.#options.accept.includes(extension)) {
      throw new FileValidationError(
        `Formato no permitido: ${extension}. Formatos aceptados: ${this.#options.accept.join(", ")}`
      );
    }
    if (file.size > this.#options.maxSize) {
      const maxMB = Math.round(this.#options.maxSize / (1024 * 1024));
      throw new FileValidationError(`El archivo excede el tamaño máximo de ${maxMB} MB`);
    }
  }

  #renderPreviews() {
    const previewContainer = this.#container.querySelector(".file-uploader__preview");
    previewContainer.innerHTML = "";

    for (let i = 0; i < this.#files.length; i++) {
      const file = this.#files[i];
      const item = document.createElement("div");
      item.className = "file-uploader__item";

      if (file.type.startsWith("image/")) {
        const img = document.createElement("img");
        img.className = "file-uploader__thumb";
        img.src = URL.createObjectURL(file);
        item.appendChild(img);
      } else if (file.type.startsWith("video/")) {
        const video = document.createElement("video");
        video.className = "file-uploader__thumb";
        video.src = URL.createObjectURL(file);
        video.muted = true;
        item.appendChild(video);
      } else {
        const icon = document.createElement("div");
        icon.className = "file-uploader__file-icon";
        icon.textContent = "3D";
        item.appendChild(icon);
      }

      const info = document.createElement("div");
      info.className = "file-uploader__info";
      info.innerHTML = `
        <span class="file-uploader__name">${file.name}</span>
        <span class="file-uploader__size">${this.#formatSize(file.size)}</span>
      `;
      item.appendChild(info);

      const removeBtn = document.createElement("button");
      removeBtn.className = "file-uploader__remove";
      removeBtn.innerHTML = "&times;";
      removeBtn.addEventListener("click", () => this.#removeFile(i));
      item.appendChild(removeBtn);

      previewContainer.appendChild(item);
    }
  }

  #removeFile(index) {
    this.#files.splice(index, 1);
    this.#renderPreviews();
    this.#onChange(this.#options.multiple ? this.#files : this.#files[0] || null);
  }

  #formatSize(bytes) {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  }

  getFiles() {
    return this.#options.multiple ? this.#files : this.#files[0] || null;
  }

  clear() {
    this.#files = [];
    this.#renderPreviews();
  }
}
