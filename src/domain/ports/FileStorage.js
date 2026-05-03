/**
 * Puerto de salida: interfaz de almacenamiento de archivos.
 */
export class FileStorage {
  async uploadFile(folderId, file, fileName, onProgress) {
    throw new Error("Not implemented");
  }

  async deleteFile(fileId) {
    throw new Error("Not implemented");
  }

  async getFileUrl(fileId) {
    throw new Error("Not implemented");
  }

  async getThumbnailUrl(fileId) {
    throw new Error("Not implemented");
  }
}
