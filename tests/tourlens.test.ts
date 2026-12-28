import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SplitLens } from '../src/tour/lens';

/** Where a point straight ahead lands in the depth of the picture: under 0 is the near half, kept for things. */
const depth = (c: THREE.PerspectiveCamera, away: number) => new THREE.Vector4(0, 0, -away, 1).applyMatrix4(c.projectionMatrix), z = (c: THREE.PerspectiveCamera, away: number) => { const v = depth(c, away); return v.z / v.w; };
describe('the lens that sees a pebble and a planet in one picture', () => {
  const lens = () => new SplitLens(60, 1.78, 0.1, 1600), kept = (c: THREE.PerspectiveCamera) => { expect(z(c, 0.1)).toBeCloseTo(-1, 3); expect(z(c, 100)).toBeLessThan(0); expect(z(c, 1590)).toBeLessThan(0); expect(z(c, 50)).toBeLessThan(z(c, 500)); };
  it('keeps everything up to its far end in the near half', () => kept(lens()));
  it('still does after the angle, the shape or the picture is changed', () => {
    const c = lens(); c.fov = 38; c.updateProjectionMatrix(); kept(c); c.setViewOffset(1280, 720, -200, 0, 1280, 720); kept(c); c.clearViewOffset(); kept(c); c.setFocalLength(50); kept(c); c.updateProjectionMatrix(); c.updateProjectionMatrix(); kept(c);
  });
  it('can still work out where a place on the glass is', () => { const c = lens(); c.updateMatrixWorld(); const p = new THREE.Vector3(3, 2, -40), q = p.clone().project(c).unproject(c); expect(q.distanceTo(p)).toBeLessThan(0.05); });
});
