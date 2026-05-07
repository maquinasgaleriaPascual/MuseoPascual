import { Equipment } from "../domain/entities/Equipment.js";
import { NotFoundError } from "../domain/exceptions/DomainError.js";

/**
 * Caso de uso: actualizar un equipo existente.
 */
export class UpdateEquipment {
  #repository;
  #fileStorage;

  constructor(repository, fileStorage) {
    this.#repository = repository;
    this.#fileStorage = fileStorage;
  }

  async execute(equipmentId, data, files = {}, onProgress) {
    const existing = await this.#repository.findById(equipmentId);
    if (!existing) {
      throw new NotFoundError(equipmentId);
    }

    const updatedData = {
      ...data,
      equipmentId: equipmentId,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
      files: { ...existing.files },
    };

    const equipment = new Equipment(updatedData);
    const folderId = await this.#repository.getFolderId(equipmentId);

    const totalFiles = this.#countFiles(files);
    let uploadedFiles = 0;

    if (files.cover) {
      if (existing.files.cover && existing.files.cover.id) {
        await this.#fileStorage.deleteFile(existing.files.cover.id);
      }
      const result = await this.#fileStorage.uploadFile(folderId, files.cover, "portada" + this.#getExtension(files.cover.name));
      equipment.files.cover = { id: result.id, name: result.name, mimeType: files.cover.type };
      uploadedFiles++;
      if (onProgress) onProgress(uploadedFiles, totalFiles);
    }

    if (files.model3D) {
      if (existing.files.model3D && existing.files.model3D.id) {
        await this.#fileStorage.deleteFile(existing.files.model3D.id);
      }
      const ext = this.#getExtension(files.model3D.name);
      const result = await this.#fileStorage.uploadFile(folderId, files.model3D, "modelo_3d" + ext);
      equipment.files.model3D = { id: result.id, name: result.name, mimeType: files.model3D.type };
      uploadedFiles++;
      if (onProgress) onProgress(uploadedFiles, totalFiles);
    }

    if (files.media && files.media.length > 0) {
      if (existing.files.media) {
        for (const mediaFile of existing.files.media) {
          await this.#fileStorage.deleteFile(mediaFile.id);
        }
      }
      equipment.files.media = [];
      for (let i = 0; i < files.media.length; i++) {
        const file = files.media[i];
        const isVideo = file.type.startsWith("video/");
        const prefix = isVideo ? "video" : "imagen";
        const index = isVideo
          ? equipment.files.media.filter(f => f.mimeType.startsWith("video/")).length + 1
          : equipment.files.media.filter(f => f.mimeType.startsWith("image/")).length + 1;
        const fileName = `${prefix}_${index}${this.#getExtension(file.name)}`;

        const result = await this.#fileStorage.uploadFile(folderId, file, fileName);
        equipment.files.media.push({ id: result.id, name: result.name, mimeType: file.type, size: file.size });
        uploadedFiles++;
        if (onProgress) onProgress(uploadedFiles, totalFiles);
      }
    }

    await this.#repository.update(equipment);
    return equipment;
  }

  #countFiles(files) {
    let count = 0;
    if (files.cover) count++;
    if (files.model3D) count++;
    if (files.media) count += files.media.length;
    return count;
  }

  #getExtension(filename) {
    const idx = filename.lastIndexOf(".");
    return idx >= 0 ? filename.substring(idx).toLowerCase() : "";
  }
}
