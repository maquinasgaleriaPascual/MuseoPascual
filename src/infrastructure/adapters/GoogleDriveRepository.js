import { EquipmentRepository } from "../../domain/ports/EquipmentRepository.js";
import { Equipment } from "../../domain/entities/Equipment.js";

const METADATA_FILE_NAME = "_metadata.json";

/**
 * Adaptador que implementa EquipmentRepository usando Google Drive API v3.
 * Soporta lectura pública (API key) y escritura autenticada (OAuth token).
 */
export class GoogleDriveRepository extends EquipmentRepository {
  #rootFolderName;
  #rootFolderId;
  #apiKey;

  constructor(driveConfig) {
    super();
    this.#rootFolderName = driveConfig.rootFolderName;
    this.#rootFolderId = driveConfig.rootFolderId || null;
    this.#apiKey = driveConfig.apiKey;
  }

  #getToken() {
    return gapi.auth.getToken()?.access_token || null;
  }

  async #request(url, options = {}) {
    const token = this.#getToken();
    const headers = { ...(options.headers || {}) };
    let finalUrl = url;

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    } else {
      const sep = url.includes("?") ? "&" : "?";
      finalUrl = `${url}${sep}key=${this.#apiKey}`;
    }

    const response = await fetch(finalUrl, { ...options, headers });

    if (response.status === 204) return null;
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error?.message || `Error Drive API: ${response.status}`);
    }
    return response.json();
  }

  // Establece permiso público (type:anyone role:reader) en un archivo o carpeta.
  async #makePublic(fileId) {
    const token = this.#getToken();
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
      console.warn("No se pudo establecer permiso público en:", fileId);
    }
  }

  async #ensureRootFolder() {
    if (this.#rootFolderId) return this.#rootFolderId;

    const query = `name='${this.#rootFolderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const result = await this.#request(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`
    );

    if (result.files && result.files.length > 0) {
      this.#rootFolderId = result.files[0].id;
      return this.#rootFolderId;
    }

    const created = await this.#request("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: this.#rootFolderName,
        mimeType: "application/vnd.google-apps.folder",
      }),
    });

    this.#rootFolderId = created.id;
    return this.#rootFolderId;
  }

  async #findEquipmentFolder(equipmentId) {
    const rootId = await this.#ensureRootFolder();
    const folderName = `EQ-${equipmentId}`;
    const query = `name='${folderName}' and '${rootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const result = await this.#request(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`
    );
    return result.files && result.files.length > 0 ? result.files[0] : null;
  }

  async #readMetadata(folderId) {
    const query = `name='${METADATA_FILE_NAME}' and '${folderId}' in parents and trashed=false`;
    const result = await this.#request(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`
    );
    if (!result.files || result.files.length === 0) return null;

    const fileId = result.files[0].id;
    const token = this.#getToken();
    const url = token
      ? `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
      : `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&key=${this.#apiKey}`;
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await fetch(url, { headers });
    if (!response.ok) return null;
    return response.json();
  }

  async #writeMetadata(folderId, data) {
    const query = `name='${METADATA_FILE_NAME}' and '${folderId}' in parents and trashed=false`;
    const result = await this.#request(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`
    );

    const token = this.#getToken();
    const content = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });

    let metadataFileId;

    if (result.files && result.files.length > 0) {
      metadataFileId = result.files[0].id;
      await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${metadataFileId}?uploadType=media`,
        {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: content,
        }
      );
    } else {
      const form = new FormData();
      form.append(
        "metadata",
        new Blob([JSON.stringify({ name: METADATA_FILE_NAME, parents: [folderId] })], {
          type: "application/json",
        })
      );
      form.append("file", content);

      const res = await fetch(
        "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
        {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );
      const created = await res.json();
      metadataFileId = created.id;
    }

    // Hacer el archivo de metadata público para que sea accesible con API key
    await this.#makePublic(metadataFileId);
  }

  async findAll() {
    const rootId = await this.#ensureRootFolder();
    const query = `'${rootId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const result = await this.#request(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&orderBy=name`
    );

    const equipments = [];
    for (const folder of result.files || []) {
      const metadata = await this.#readMetadata(folder.id);
      if (metadata) {
        try {
          equipments.push(Equipment.fromJSON(metadata));
        } catch (e) {
          console.warn(`Error en carpeta ${folder.name}:`, e.message);
        }
      }
    }
    return equipments;
  }

  async findById(equipmentId) {
    const folder = await this.#findEquipmentFolder(equipmentId);
    if (!folder) return null;
    const metadata = await this.#readMetadata(folder.id);
    if (!metadata) return null;
    return Equipment.fromJSON(metadata);
  }

  async exists(equipmentId) {
    return (await this.#findEquipmentFolder(equipmentId)) !== null;
  }

  async save(equipment) {
    const rootId = await this.#ensureRootFolder();

    const folder = await this.#request("https://www.googleapis.com/drive/v3/files", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: equipment.getFolderName(),
        mimeType: "application/vnd.google-apps.folder",
        parents: [rootId],
      }),
    });

    // Hacer la carpeta EQ-XXXX pública para que sea listable con API key
    await this.#makePublic(folder.id);
    await this.#writeMetadata(folder.id, equipment.toJSON());
    return folder.id;
  }

  async update(equipment) {
    const folder = await this.#findEquipmentFolder(equipment.equipmentId.value);
    if (!folder) throw new Error(`Carpeta no encontrada para el equipo ${equipment.equipmentId.value}`);
    await this.#writeMetadata(folder.id, equipment.toJSON());
  }

  async delete(equipmentId) {
    const folder = await this.#findEquipmentFolder(equipmentId);
    if (!folder) return;
    await this.#request(`https://www.googleapis.com/drive/v3/files/${folder.id}`, {
      method: "DELETE",
    });
  }

  async getFolderId(equipmentId) {
    const folder = await this.#findEquipmentFolder(equipmentId);
    if (!folder) throw new Error(`Carpeta no encontrada para el equipo ${equipmentId}`);
    return folder.id;
  }

  async search(query) {
    const all = await this.findAll();
    const lower = query.toLowerCase();
    return all.filter((eq) =>
      [String(eq.equipmentId.value), eq.name, eq.brandModel, eq.location, eq.fuelType]
        .some((f) => f.toLowerCase().includes(lower))
    );
  }
}
