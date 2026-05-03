import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GOOGLE_DRIVE_CONFIG } from "../../../../config/credentials.js";

/**
 * Componente reutilizable de visor 3D para archivos STL alojados en Google Drive.
 * Usa Three.js con OrbitControls para rotación, zoom y desplazamiento interactivo.
 *
 * mount() devuelve un objeto controlador con métodos para interactuar con la escena:
 *   - resetCamera()
 *   - toggleWireframe()
 *   - toggleAutoRotate()
 *   - enterFullscreen()
 */
export class STLViewer {
  /**
   * Monta un visor 3D dentro del contenedor indicado.
   * @param {HTMLElement} container — elemento donde se insertará el visor.
   * @param {string} fileId — ID del archivo STL en Google Drive.
   * @returns {Promise<Object|null>} controlador del visor, o null si falla.
   */
  static async mount(container, fileId) {
    container.innerHTML = `
      <div class="stl-viewer">
        <div class="stl-viewer__status">
          <div class="spinner"></div>
          <p>Cargando modelo 3D…</p>
        </div>
      </div>
    `;

    const viewer = container.querySelector(".stl-viewer");

    try {
      const proxyUrl = `https://maquivault-proxy.maquinasgaleria.workers.dev/${fileId}`;

      const statusP = viewer.querySelector(".stl-viewer__status p");
      if (statusP) statusP.textContent = "Descargando modelo 3D...";

      const response = await fetch(proxyUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      if (statusP) statusP.textContent = "Procesando geometría 3D...";

      const buffer = await response.arrayBuffer();

      const geometry = new STLLoader().parse(buffer);
      // Rotar la geometría -90 grados en el eje X para convertir Z-up (CAD) a Y-up (Three.js)
      // Esto acuesta el modelo horizontalmente respecto al plano.
      geometry.rotateX(-Math.PI / 2);
      geometry.center();
      geometry.computeBoundingBox();

      const bbox = geometry.boundingBox;
      const size = new THREE.Vector3();
      bbox.getSize(size);
      const maxDim = Math.max(size.x, size.y, size.z);

      // Scene
      const isLight = document.body.classList.contains("theme-light");
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(isLight ? 0xe8e3d8 : 0x1a1e25);

      // Camera
      const camera = new THREE.PerspectiveCamera(45, 1, 0.01, maxDim * 20);
      const initialCamPos = new THREE.Vector3(maxDim * 1.4, maxDim * 1.0, maxDim * 1.4);
      camera.position.copy(initialCamPos);

      // Renderer
      const canvas = document.createElement("canvas");
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      // Lights
      scene.add(new THREE.AmbientLight(0xffffff, 0.55));

      const key = new THREE.DirectionalLight(0xffffff, 0.85);
      key.position.set(1, 2, 1.5);
      scene.add(key);

      const fill = new THREE.DirectionalLight(0xffffff, 0.35);
      fill.position.set(-1, -0.5, -1);
      scene.add(fill);

      // Mesh
      const material = new THREE.MeshStandardMaterial({
        color: 0xe8a44a,
        metalness: 0.25,
        roughness: 0.55,
      });
      const mesh = new THREE.Mesh(geometry, material);
      scene.add(mesh);

      // Grid
      const grid = new THREE.GridHelper(
        maxDim * 3, 20,
        isLight ? 0xbbbbbb : 0x333333,
        isLight ? 0xcccccc : 0x222222
      );
      grid.position.y = bbox.min.y;
      scene.add(grid);

      // Controls
      const controls = new OrbitControls(camera, canvas);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.target.set(0, 0, 0);
      controls.update();

      // Mount canvas
      viewer.innerHTML = "";
      viewer.appendChild(canvas);

      // Hint overlay
      const hint = document.createElement("div");
      hint.className = "stl-viewer__hint";
      hint.textContent = "Arrastra para rotar · Scroll para zoom";
      viewer.appendChild(hint);
      setTimeout(() => hint.classList.add("stl-viewer__hint--hidden"), 3000);

      // Sizing
      function resize() {
        const r = viewer.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) return;
        renderer.setSize(r.width, r.height);
        camera.aspect = r.width / r.height;
        camera.updateProjectionMatrix();
      }
      resize();

      const observer = new ResizeObserver(resize);
      observer.observe(viewer);

      // Render loop
      let animId;
      function animate() {
        animId = requestAnimationFrame(animate);
        controls.update();
        renderer.render(scene, camera);
      }
      animate();

      // ── Controller object for external interaction ──────────────────
      const controller = {
        /** Reset camera to initial position */
        resetCamera() {
          camera.position.copy(initialCamPos);
          controls.target.set(0, 0, 0);
          controls.update();
        },

        /** Toggle wireframe rendering */
        toggleWireframe() {
          material.wireframe = !material.wireframe;
          return material.wireframe;
        },

        /** Toggle auto-rotation */
        toggleAutoRotate() {
          controls.autoRotate = !controls.autoRotate;
          controls.autoRotateSpeed = 2.0;
          return controls.autoRotate;
        },

        /** Enter fullscreen mode for the viewer container */
        enterFullscreen() {
          if (viewer.requestFullscreen) {
            viewer.requestFullscreen();
          } else if (viewer.webkitRequestFullscreen) {
            viewer.webkitRequestFullscreen();
          }
          // Resize after fullscreen change
          setTimeout(resize, 100);
        },

        /** Cleanup resources */
        dispose() {
          cancelAnimationFrame(animId);
          observer.disconnect();
          renderer.dispose();
          geometry.dispose();
          material.dispose();
        }
      };

      // Handle fullscreen resize
      document.addEventListener("fullscreenchange", () => {
        setTimeout(resize, 50);
      });

      return controller;
    } catch (err) {
      viewer.innerHTML = `
        <div class="stl-viewer__status">
          <p style="color: var(--danger)">&#9888; Google Drive limitó la descarga temporalmente</p>
          <button class="btn btn--secondary btn--small" id="btn-retry-stl" style="margin-top: 8px;">Reintentar carga</button>
        </div>
      `;
      const retryBtn = viewer.querySelector("#btn-retry-stl");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          // Re-mount viewer in the same container
          STLViewer.mount(container, fileId);
        });
      }
      return null;
    }
  }
}
