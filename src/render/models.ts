// Loads model files (glTF binary) from public/. A missing or broken file gives null, and the game
// carries on with its simple models, the way a missing sound just stays silent.
import { type GLTF, GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export async function loadModel(path: string): Promise<GLTF | null> {
  try {
    return await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}${path}`);
  } catch (err) {
    console.warn(`Couldn't load ${path}; using the simple model instead.`, err);
    return null;
  }
}
