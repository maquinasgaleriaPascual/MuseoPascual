import { FileStorage } from "../../domain/ports/FileStorage.js";

/**
 * Adaptador que implementa FileStorage usando Google Drive API v3.
 * Cada archivo subido se hace público automáticamente (type:anyone role:reader)
 * para que sea accesible desde el catálogo público sin OAuth.
 */
export class GoogleDriveFileStorage extends FileStorage {
  async uploadFile(folderId, file, fileName, onProgress) {
    const metadata = {
      name: fileName,
      parents: [folderId],
    };

    const form = new FormData();
    form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
    form.append("file", file);

    const token = gapi.auth.getToken().access_token;

    const result = await new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(
        "POST",
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,thumbnailLink,webViewLink"
      );
      xhr.setRequestHeader("Authorization", `Bearer ${token}`);

      if (onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) onProgress(e.loaded / e.total);
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          reject(new Error(`Error al subir archivo: ${xhr.status} ${xhr.statusText}`));
        }
      };

      xhr.onerror = () => reject(new Error("Error de red al subir archivo"));
      xhr.send(form);
    });

    // Hacer el archivo público para que sea accesible desde el catálogo sin OAuth
    await this.makePublic(result.id);

    return result;
  }

  async makePublic(fileId) {
    const token = gapi.auth.getToken()?.access_token;
    if (!token) return;
    try {
      await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ type: "anyone", role: "reader" }),
      });
    } catch {
      console.warn("No se pudo establecer permiso público en archivo:", fileId);
    }
  }

  async deleteFile(fileId) {
    const token = gapi.auth.getToken().access_token;
    const response = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok && response.status !== 404) {
      throw new Error(`Error al eliminar archivo: ${response.status}`);
    }
  }

  async getFileUrl(fileId) {
    return `https://drive.google.com/file/d/${fileId}/view`;
  }

  async getThumbnailUrl(fileId) {
    const token = gapi.auth.getToken()?.access_token;
    if (!token) return null;
    const response = await fetch(
      `https://www.googleapis.com/drive/v3/files/${fileId}?fields=thumbnailLink`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!response.ok) return null;
    const data = await response.json();
    return data.thumbnailLink || null;
  }
}
