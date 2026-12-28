import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { direction } from '../src/tour/air';
import { behind, hides } from '../src/tour/bodies';
import { WORLDS } from '../src/tour/worlds';

const ball = (o: THREE.ShaderMaterialParameters = {}) => new THREE.Mesh(new THREE.SphereGeometry(1, 4, 3), new THREE.ShaderMaterial({ vertexShader: 'void main(){ }', ...o }));

describe('no star shines through a world', () => {
  it('a world in the sky is painted after the stars, not in the pass before them', () => {
    const g = new THREE.Group(), solid = ball(), shell = ball({ transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending }); g.add(solid, shell); behind(g, -8, false);
    // Three.js paints solid things first whatever their order says; only among the see-through ones does the order count.
    expect((solid.material as THREE.ShaderMaterial).transparent).toBe(true); expect(solid.renderOrder).toBeGreaterThan(-9);
    expect((solid.material as THREE.ShaderMaterial).blending).toBe(THREE.NormalBlending);
    // The glow of its air belongs behind the world, not over it.
    expect(shell.renderOrder).toBeLessThan(solid.renderOrder); expect(shell.renderOrder).toBeGreaterThan(-9);
  });
  it('the stars know where the worlds stand', () => {
    for (const w of Object.values(WORLDS)) {
      const h = hides(w.bodies), solid = w.bodies.filter(b => !['rings', 'andromeda', 'whirlpool', 'sombrero', 'cartwheel'].includes(b.kind)); expect(h).toHaveLength(2); expect(solid.length).toBeLessThanOrEqual(2);
      solid.forEach((b, i) => { const at = direction(b.up, b.round), v = new THREE.Vector3(h[i].x, h[i].y, h[i].z); expect(v.distanceTo(at)).toBeLessThan(1e-6);
        const rim = direction(b.up + b.size * 0.49, b.round), out = direction(b.up + b.size * 0.52, b.round); expect(rim.dot(v)).toBeGreaterThan(h[i].w); expect(out.dot(v)).toBeLessThan(h[i].w); });
      for (let i = solid.length; i < 2; i++) expect(h[i].w).toBeGreaterThan(1);
    }
  });
});
