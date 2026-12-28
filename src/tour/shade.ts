import * as THREE from 'three';

/** Shadows of things on the ground: the scene seen from the Sun, only as deep as it is. Things that throw one are on layer 5. */
export function createShade(size = 1024) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType) }), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), mat = new THREE.MeshBasicMaterial({ color: 0, colorWrite: false, side: THREE.DoubleSide }), at = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0); cam.layers.set(5);
  return { texture: rt.depthTexture!, at,
    /** half: how many metres to each side are covered. middle: seen from the eye. */
    draw(r: THREE.WebGLRenderer, scene: THREE.Scene, sun: THREE.Vector3, middle: THREE.Vector3, half: number) {
      cam.left = cam.bottom = -half; cam.right = cam.top = half; cam.updateProjectionMatrix(); cam.position.copy(middle).addScaledVector(sun, 200); cam.up.copy(Math.abs(sun.y) > 0.98 ? new THREE.Vector3(0, 0, 1) : up); cam.lookAt(middle); cam.updateMatrixWorld(); at.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      const old = r.getRenderTarget(), was = scene.overrideMaterial, bg = scene.background; scene.overrideMaterial = mat; scene.background = null; r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.setRenderTarget(old); scene.overrideMaterial = was; scene.background = bg;
    }, dispose() { rt.depthTexture?.dispose(); rt.dispose(); mat.dispose(); } };
}

/** Parts throw shadows on each other: the fins on the back, the pods on the hull, the ship on the astronaut. at: the middle, seen from the eye; half: how many metres to each side. Once for every picture. */
export function cast(r: THREE.WebGLRenderer, sun: THREE.DirectionalLight, dir: THREE.Vector3, at: THREE.Vector3, half: number): void {
  const c = sun.shadow.camera; sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 120); if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 260; c.updateProjectionMatrix(); const px = 2 * half / sun.shadow.mapSize.x; sun.shadow.normalBias = px * 1.6; sun.shadow.bias = -0.00012; } sun.target.updateMatrixWorld(); r.shadowMap.needsUpdate = true;
}
/** Every sun that lights a ship throws shadows from its first picture on, or the machine would have to stop and learn it later. */
export function throwing(sun: THREE.DirectionalLight, small: boolean): THREE.DirectionalLight { sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.radius = 1.6; return sun; }
/** Only once a picture, and only when asked. */
export function shadows(r: THREE.WebGLRenderer): void { r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; }
