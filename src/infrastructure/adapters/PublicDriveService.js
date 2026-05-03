import { GOOGLE_DRIVE_CONFIG } from "../../../config/credentials.js";
import { Equipment } from "../../domain/entities/Equipment.js";

const METADATA_FILE_NAME = "_metadata.json";

/**
 * Pausa mínima entre peticiones secuenciales para evitar rate-limit de Drive.
 */
const THROTTLE_MS = 120;

/**
 * Tiempo de vida de la caché en memoria (5 minutos).
 */
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Servicio de lectura pública de equipos desde Google Drive.
 * Usa solo la API key, sin OAuth. Requiere que los archivos tengan
 * permiso type:"anyone" role:"reader" (lo establece el panel admin al guardar).
 *
 * IMPORTANTE — Descarga de archivos (alt=media):
 *   Se usa gapi.client.request() en vez de fetch() porque el endpoint
 *   alt=media de Drive NO incluye headers CORS en respuestas de error (403),
 *   lo que hace que fetch() falle completamente en el navegador.
 *   gapi.client maneja CORS internamente y evita este problema.
 */
export class PublicDriveService {
  #apiKey;
  #rootFolderId;

  /** @type {Map<string, {data: any, ts: number}>} */
  #cache = new Map();

  constructor() {
    this.#apiKey = GOOGLE_DRIVE_CONFIG.apiKey;
    this.#rootFolderId = GOOGLE_DRIVE_CONFIG.rootFolderId;
  }

  // ─── Utilidades de red ──────────────────────────────────────────────────────

  /**
   * Espera `ms` milisegundos.
   */
  #sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * GET a la API de Drive (endpoints de listado/búsqueda — JSON, no alt=media).
   * Usa fetch() — estos endpoints SÍ incluyen headers CORS correctamente.
   */
  async #get(url) {
    const sep = url.includes("?") ? "&" : "?";
    const fullUrl = `${url}${sep}key=${this.#apiKey}`;

    // Revisar caché
    const cached = this.#cache.get(fullUrl);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }

    const response = await fetch(fullUrl);
    if (!response.ok) {
      throw new Error(`Error Drive API pública: ${response.status}`);
    }
    const data = await response.json();

    // Guardar en caché
    this.#cache.set(fullUrl, { data, ts: Date.now() });
    return data;
  }

  /**
   * Descarga el contenido de un archivo (metadata o STL).
   * Primero intenta la API oficial con alt=media.
   * Si falla (ej. rate limit 403 que causa error de CORS), usa el endpoint web público como fallback.
   */
  async #downloadFileContent(fileId, asBuffer = false, version = '') {
    const versionQuery = version ? `?v=${version}` : '';
    const proxyUrl = `https://maquivault-proxy.maquinasgaleria.workers.dev/${fileId}${versionQuery}`;

    try {
      const response = await fetch(proxyUrl);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return asBuffer ? await response.arrayBuffer() : await response.json();
    } catch (error) {
      console.error("[PublicDriveService] Error al descargar usando el proxy:", error);
      throw error;
    }
  }


  // ─── Casos de uso públicos ─────────────────────────────────────────────────

  async findAll() {
    if (!this.#rootFolderId) return [];

    const query = `'${this.#rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const data = await this.#get(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)&orderBy=name`
    );

    const equipments = [];
    const folders = data.files || [];

    for (let i = 0; i < folders.length; i++) {
      // Throttle más agresivo para evitar ban de la API
      if (i > 0) await this.#sleep(300);

      const metadata = await this.#readMetadata(folders[i].id);
      if (metadata) {
        try {
          // Skip equipment explicitly marked as hidden
          if (metadata.isPublished === false) continue;
          equipments.push(Equipment.fromJSON(metadata));
        } catch (e) {
          console.warn(`Carpeta ${folders[i].name} con metadata inválida:`, e.message);
        }
      }
    }
    return equipments;
  }

  async findById(equipmentId) {
    if (!this.#rootFolderId) return null;

    const folderName = `EQ-${equipmentId}`;
    const query = `name='${folderName}' and '${this.#rootFolderId}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    const data = await this.#get(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`
    );

    if (!data.files || data.files.length === 0) return null;

    const metadata = await this.#readMetadata(data.files[0].id);
    if (!metadata) return null;

    // Don't expose hidden equipment to the public
    if (metadata.isPublished === false) return null;

    return Equipment.fromJSON(metadata);
  }

  async search(query) {
    const all = await this.findAll();
    const lower = query.toLowerCase().trim();
    if (!lower) return [];

    return all.filter((eq) =>
      [
        String(eq.equipmentId.value),
        eq.name,
        eq.brandModel,
        eq.location,
        eq.fuelType,
      ].some((field) => field.toLowerCase().includes(lower))
    );
  }

  // ─── Lectura de metadata por carpeta ──────────────────────────────────────

  async #readMetadata(folderId) {
    // Revisar caché de metadata (clave: folderId)
    const cacheKey = `meta:${folderId}`;
    const cached = this.#cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data;
    }

    try {
      // 1. Buscar el archivo _metadata.json dentro de la carpeta (incluyendo su fecha de modificación)
      const query = `name='${METADATA_FILE_NAME}' and '${folderId}' in parents and trashed=false`;
      const data = await this.#get(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,modifiedTime)`
      );

      if (!data.files || data.files.length === 0) return null;

      // 2. Descargar contenido (con fallback y versionamiento inteligente para la caché)
      const fileId = data.files[0].id;
      const version = data.files[0].modifiedTime ? new Date(data.files[0].modifiedTime).getTime() : '';
      const metadata = await this.#downloadFileContent(fileId, false, version);

      // Guardar en caché
      this.#cache.set(cacheKey, { data: metadata, ts: Date.now() });
      return metadata;
    } catch (error) {
      console.warn(`[PublicDriveService] Error leyendo metadata de carpeta ${folderId}:`, error.message || error);
      return null;
    }
  }
}
