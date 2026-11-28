import type { Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import modelUrl from "../origami_paper_crane_on_string.glb?url";

export const aboutCraneCount = 4;
let loadedModel: Promise<Object3D> | undefined;

export function loadAboutCraneModel() {
  loadedModel ??= new GLTFLoader().loadAsync(modelUrl).then(({ scene }) => scene).catch(error => {
    loadedModel = undefined;
    throw error;
  });
  return loadedModel;
}

export function getCranePanels(model: Object3D, bird: number) {
  return Array.from({ length: 12 }, (_, i) => model.getObjectByName(`polySurface${12 * bird + i + 1}`)!);
}
