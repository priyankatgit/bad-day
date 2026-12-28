import * as THREE from 'three';

/** From here on, in metres, the picture sorts what stands before what in a coarser way, so a pebble and a mountain fit into one picture. */
export const SPLIT = 1600;
/** The far half holds this many doublings of that: four thousand kilometres. */
export const MOST = Math.log2(4e6 / SPLIT);
/** A lens that squeezes everything up to its far end into the near half of the depth. The ground uses the other half for the rest. It does so by itself after every change, so nobody can forget it: without it the Earth is drawn over the rocket. */
export class SplitLens extends THREE.PerspectiveCamera {
  override updateProjectionMatrix(): void { super.updateProjectionMatrix(); const e = this.projectionMatrix.elements; for (const i of [0, 4, 8, 12]) e[i + 2] = 0.5 * e[i + 2] - 0.5 * e[i + 3]; this.projectionMatrixInverse.copy(this.projectionMatrix).invert(); }
}
