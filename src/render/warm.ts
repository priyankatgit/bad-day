import * as THREE from 'three';

const LAYER = 31;
/**
 * Shows every piece of a scene to the graphics chip once, out of sight, a few at a time, so nothing has to be fetched in the middle of the film.
 * It draws into the same kind of picture the film uses: shaders prepared for the plain screen would have to be made again.
 */
export function createWarmer(renderer: THREE.WebGLRenderer, stop: () => boolean) {
  const tiny = new THREE.WebGLRenderTarget(32, 16, { type: THREE.HalfFloatType }), rest = () => new Promise(r => setTimeout(r, 25));
  const into = <T>(go: () => T): T => { const old = renderer.getRenderTarget(); renderer.setRenderTarget(tiny); try { return go(); } finally { renderer.setRenderTarget(old); } };
  /** One look at the whole scene in a state it will be in later. */
  const glance = async (scene: THREE.Scene, camera: THREE.Camera, pose: () => () => void): Promise<void> => { let undo = pose(); const ready = into(() => renderer.compileAsync(scene, camera)); undo(); await ready; if (stop()) return; undo = pose(); into(() => renderer.render(scene, camera)); undo(); };
  /** `pose` puts the scene in the state it will be filmed in, and returns how to undo that. */
  const each = async (scene: THREE.Scene, camera: THREE.Camera, pose: () => () => void = () => () => undefined): Promise<void> => {
    const cam = camera.clone(); cam.layers.set(LAYER); const all: THREE.Object3D[] = []; let undo = pose();
    const ready = into(() => renderer.compileAsync(scene, camera)); undo(); await ready;
    scene.traverse(o => { const m = o as THREE.Mesh; if ((o as THREE.Light).isLight) o.layers.enable(LAYER); else if (m.isMesh || (o as unknown as THREE.Points).isPoints || (o as unknown as THREE.Line).isLine || (o as unknown as THREE.Sprite).isSprite) all.push(o); });
    let since = performance.now();
    for (const o of all) {
      if (stop()) return; undo = pose(); const chain: [THREE.Object3D, boolean][] = []; for (let p: THREE.Object3D | null = o; p; p = p.parent) { chain.push([p, p.visible]); p.visible = true; }
      const cull = o.frustumCulled; o.frustumCulled = false; o.layers.enable(LAYER); into(() => renderer.render(scene, cam)); o.layers.disable(LAYER); o.frustumCulled = cull; for (const [p, v] of chain) p.visible = v; undo();
      if (performance.now() - since > 6) { await rest(); since = performance.now(); }
    }
  };
  return Object.assign(each, { glance });
}
