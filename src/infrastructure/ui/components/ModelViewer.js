import * as THREE from "three";
import { STLLoader } from "three/addons/loaders/STLLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { OBJLoader } from "three/addons/loaders/OBJLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export class ModelViewer {

  static #detectFormat(filename) {
    if (!filename) return null;
    const ext = filename.split(".").pop().toLowerCase();
    const map = { stl: "stl", glb: "gltf", gltf: "gltf", fbx: "fbx", obj: "obj" };
    return map[ext] || null;
  }

  static #parseSTL(buffer) {
    const geometry = new STLLoader().parse(buffer);
    geometry.rotateX(-Math.PI / 2);
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
      color: 0xe8a44a,
      metalness: 0.25,
      roughness: 0.55,
    });
    const mesh = new THREE.Mesh(geometry, material);
    return { object3D: mesh, materials: [material], mixer: null };
  }

  static #parseGLTF(buffer) {
    return new Promise((resolve, reject) => {
      new GLTFLoader().parse(buffer, "", (result) => {
        const object3D = result.scene;
        const materials = [];
        object3D.traverse((child) => {
          if (child.isMesh && child.material) {
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach((m) => { if (!materials.includes(m)) materials.push(m); });
          }
        });

        let mixer = null;
        if (result.animations && result.animations.length > 0) {
          mixer = new THREE.AnimationMixer(object3D);
          result.animations.forEach((clip) => mixer.clipAction(clip).play());
        }

        resolve({ object3D, materials, mixer });
      }, (error) => {
        reject(error);
      });
    });
  }

  static #parseFBX(buffer) {
    const object3D = new FBXLoader().parse(buffer, "");
    const materials = [];
    object3D.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => { if (!materials.includes(m)) materials.push(m); });
      }
    });

    let mixer = null;
    if (object3D.animations && object3D.animations.length > 0) {
      mixer = new THREE.AnimationMixer(object3D);
      object3D.animations.forEach((clip) => mixer.clipAction(clip).play());
    }

    return { object3D, materials, mixer };
  }

  static #parseOBJ(buffer) {
    const text = new TextDecoder().decode(buffer);
    const object3D = new OBJLoader().parse(text);

    const material = new THREE.MeshStandardMaterial({
      color: 0xe8a44a,
      metalness: 0.25,
      roughness: 0.55,
    });
    object3D.traverse((child) => {
      if (child.isMesh) child.material = material;
    });

    return { object3D, materials: [material], mixer: null };
  }

  static async #parseModel(format, buffer) {
    switch (format) {
      case "stl":  return ModelViewer.#parseSTL(buffer);
      case "gltf": return ModelViewer.#parseGLTF(buffer);
      case "fbx":  return ModelViewer.#parseFBX(buffer);
      case "obj":  return ModelViewer.#parseOBJ(buffer);
      default:     return ModelViewer.#parseSTL(buffer);
    }
  }

  static async mount(container, fileId, filename) {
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
      const format = ModelViewer.#detectFormat(filename) || "stl";
      const proxyUrl = `https://maquivault-proxy.maquinasgaleria.workers.dev/${fileId}`;

      const statusP = viewer.querySelector(".stl-viewer__status p");
      if (statusP) statusP.textContent = "Descargando modelo 3D...";

      const response = await fetch(proxyUrl);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      if (statusP) statusP.textContent = "Procesando geometría 3D...";

      const buffer = await response.arrayBuffer();
      const { object3D, materials, mixer } = await ModelViewer.#parseModel(format, buffer);

      // Bounding box generico (funciona para cualquier Object3D)
      const box = new THREE.Box3().setFromObject(object3D);
      const center = box.getCenter(new THREE.Vector3());
      object3D.position.sub(center);

      const size = new THREE.Vector3();
      box.getSize(size);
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

      // Add model to scene
      scene.add(object3D);

      // Grid
      const bboxAfter = new THREE.Box3().setFromObject(object3D);
      const grid = new THREE.GridHelper(
        maxDim * 3, 20,
        isLight ? 0xbbbbbb : 0x333333,
        isLight ? 0xcccccc : 0x222222
      );
      grid.position.y = bboxAfter.min.y;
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
      const clock = new THREE.Clock();
      function animate() {
        animId = requestAnimationFrame(animate);
        if (mixer) mixer.update(clock.getDelta());
        controls.update();
        renderer.render(scene, camera);
      }
      animate();

      // Controller
      const controller = {
        resetCamera() {
          camera.position.copy(initialCamPos);
          controls.target.set(0, 0, 0);
          controls.update();
        },

        toggleWireframe() {
          const newState = !(materials[0]?.wireframe);
          materials.forEach((m) => {
            if (m.wireframe !== undefined) m.wireframe = newState;
          });
          return newState;
        },

        toggleAutoRotate() {
          controls.autoRotate = !controls.autoRotate;
          controls.autoRotateSpeed = 2.0;
          return controls.autoRotate;
        },

        toggleAnimation: mixer ? () => {
          mixer.timeScale = mixer.timeScale === 0 ? 1 : 0;
          return mixer.timeScale !== 0;
        } : null,

        enterFullscreen() {
          if (viewer.requestFullscreen) {
            viewer.requestFullscreen();
          } else if (viewer.webkitRequestFullscreen) {
            viewer.webkitRequestFullscreen();
          }
          setTimeout(resize, 100);
        },

        dispose() {
          cancelAnimationFrame(animId);
          observer.disconnect();
          object3D.traverse((child) => {
            if (child.geometry) child.geometry.dispose();
            if (child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m) => {
                m.dispose();
                if (m.map) m.map.dispose();
                if (m.normalMap) m.normalMap.dispose();
                if (m.roughnessMap) m.roughnessMap.dispose();
                if (m.metalnessMap) m.metalnessMap.dispose();
                if (m.emissiveMap) m.emissiveMap.dispose();
              });
            }
          });
          renderer.dispose();
        },
      };

      // Handle fullscreen resize
      document.addEventListener("fullscreenchange", () => {
        setTimeout(resize, 50);
      });

      return controller;
    } catch (err) {
      viewer.innerHTML = `
        <div class="stl-viewer__status">
          <p style="color: var(--danger)">&#9888; No se pudo cargar el modelo 3D</p>
          <button class="btn btn--secondary btn--small" id="btn-retry-3d" style="margin-top: 8px;">Reintentar carga</button>
        </div>
      `;
      const retryBtn = viewer.querySelector("#btn-retry-3d");
      if (retryBtn) {
        retryBtn.addEventListener("click", () => {
          ModelViewer.mount(container, fileId, filename);
        });
      }
      return null;
    }
  }
}

export { ModelViewer as STLViewer };
