import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { F, made } from '../src/tour/detail';
import { bolts, box, drawn, join, rod, spare, tiny } from '../src/tour/parts';

const count = (g: THREE.BufferGeometry) => g.attributes.position.count;
describe('what is drawn of a machine from afar', () => {
  const hull = () => made(box(6, 9, 6), F.white), handle = () => made(rod([0, 0, 0], [0, 2, 0], 0.03), F.steel), heads = () => made(bolts(2, 0, 20, 0.02), F.steel), foil = () => tiny(made(box(1, 1, 0.4), F.gold));
  it('puts the large pieces first, and keeps what throws no shadow behind them', () => {
    const n = [hull(), handle(), foil(), heads()].map(count), g = join([heads(), handle(), foil(), hull()]); expect(count(g)).toBe(n[0] + n[1] + n[2] + n[3]); expect(g.userData.cast).toBe(n[0] + n[1]);
    g.computeBoundingBox(); const p = g.attributes.position; let top = 0; for (let i = 0; i < n[0]; i++) top = Math.max(top, Math.abs(p.getY(i))); expect(top).toBeCloseTo(4.5, 5);
  });
  it('leaves out only what is smaller than asked for', () => {
    const n = [hull(), handle(), foil(), heads()].map(count), g = join([heads(), handle(), foil(), hull()]);
    expect(drawn(g, 0)).toBe(count(g)); expect(drawn(g, 0.05)).toBe(n[0] + n[1] + n[2]); /* The foil stands behind the handle, so the handle stays as long as the foil does. */ expect(drawn(g, 0.2)).toBe(n[0] + n[1] + n[2]); expect(drawn(g, 2)).toBe(n[0]); expect(drawn(g, 5)).toBe(n[0]); expect(drawn(g, 50)).toBe(0);
  });
  it('knows that a ring of small bolts is small, also inside of something else', () => { const g = join([join([heads()]), hull()]); expect(drawn(g, 0.1)).toBe(count(hull())); });
  it('draws all of a shape that was never sorted', () => { const g = made(box(1, 1, 1), F.white); expect(drawn(g, 9)).toBe(count(g)); });
  it('takes a piece that is still empty, for one that is filled later', () => { const x = new THREE.Mesh(new THREE.BufferGeometry()); expect(() => spare(x)).not.toThrow(); x.geometry = join([hull(), heads()]); spare(x); (x.onBeforeShadow as () => void)(); expect(x.geometry.drawRange.count).toBe(count(hull())); });
});
