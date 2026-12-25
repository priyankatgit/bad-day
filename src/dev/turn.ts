import * as THREE from 'three';
/** A turntable: one model seen from several sides, in plain studio light. angles are turns around it, in radians. */
export function turn(r: THREE.WebGLRenderer, env: THREE.Texture | null, make: () => THREE.Object3D, height: number, dist: number, angles = [0, 0.6, 1.57, 3.14], up = 0.1, fov = 30): string {
  document.getElementById('sheet')?.remove(); const src = r.domElement, out = document.createElement('canvas'); out.id = 'sheet'; out.width = innerWidth; out.height = innerHeight; out.style.cssText = 'position:fixed;inset:0;z-index:99;background:#000'; document.body.append(out); const x = out.getContext('2d')!;
  const s = new THREE.Scene(), o = make(); s.add(o); s.environment = env; s.environmentIntensity = 0.5; s.background = new THREE.Color(0x0a0c10); const key = new THREE.DirectionalLight(0xfff0e0, 3), rim = new THREE.DirectionalLight(0x86b0ff, 4); s.add(key, rim, new THREE.HemisphereLight(0x8090a8, 0x101010, 0.8));
  const w = innerWidth / angles.length, cam = new THREE.PerspectiveCamera(fov, w / innerHeight, 0.01, 100), tone = r.toneMapping, old = r.getRenderTarget(); r.toneMapping = THREE.ACESFilmicToneMapping; r.setRenderTarget(null);
  angles.forEach((a, i) => { cam.position.set(Math.sin(a) * -dist, height + up * dist, -Math.cos(a) * dist); cam.lookAt(0, height, 0); const c = cam.position; key.position.set(c.x + c.z * 0.9, c.y + dist * 0.8, c.z - c.x * 0.9); rim.position.set(-c.x - c.z * 0.7, c.y + dist * 0.6, -c.z + c.x * 0.7); r.clear(); r.render(s, cam); x.drawImage(src, 0, 0, src.width, src.height, i * w, 0, w - 2, innerHeight); });
  r.toneMapping = tone; r.setRenderTarget(old); return 'ok';
}
