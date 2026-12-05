// Procedural planets: canvas textures painted with a seeded RNG (bands, blobs and
// organic lava flows — never hard stripes), a glowing atmosphere shell, and for two
// worlds a tilted ring of orbiting rock dust. All textures are generated, never loaded.
import { makeRng, range } from './random.js';

function hexToRgb(hex) {
  return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];
}
function shade(hex, f) {
  const [r, g, b] = hexToRgb(hex);
  return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
}

export function planetTexture(world, seed) {
  const rng = makeRng(seed * 7919 + world.size * 131);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  const base = world.color;
  g.fillStyle = shade(base, 0.9); g.fillRect(0, 0, 1024, 512);
  const lava = world.name === 'CINDER';
  // soft horizontal bands
  for (let i = 0; i < 9; i++) {
    const y = rng() * 512, h = range(rng, 20, 84);
    g.fillStyle = shade(base, range(rng, 0.7, 1.25));
    g.globalAlpha = range(rng, 0.25, 0.55);
    g.beginPath(); g.ellipse(512, y, 600, h, 0, 0, Math.PI * 2); g.fill();
  }
  // organic blobs (lava rivers on Cinder: winding chains of glowing blobs)
  for (let i = 0; i < (lava ? 46 : 60); i++) {
    const x = rng() * 1024, y = rng() * 512, r = range(rng, 12, lava ? 52 : 68);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    const col = lava ? (rng() < 0.5 ? '#ff7a2a' : '#ffd23e') : shade(base, range(rng, 0.6, 1.5));
    grad.addColorStop(0, col); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = lava ? range(rng, 0.5, 0.95) : range(rng, 0.2, 0.5);
    g.fillStyle = grad;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  if (lava) {
    // winding lava rivers: chained blobs along a meandering path
    for (let p = 0; p < 5; p++) {
      let x = rng() * 1024, y = rng() * 512;
      for (let s = 0; s < 14; s++) {
        x += range(rng, -52, 52); y += range(rng, -20, 20);
        const r = range(rng, 8, 18);
        const grad = g.createRadialGradient(x, y, 0, x, y, r * 2.4);
        grad.addColorStop(0, '#ffcf4d'); grad.addColorStop(0.5, '#ff6a1f'); grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.globalAlpha = 0.85; g.fillStyle = grad;
        g.beginPath(); g.arc(x, y, r * 2.4, 0, Math.PI * 2); g.fill();
      }
    }
  }
  if (world.name === 'VESKAR') {
    // deep ocean patches: darker water for depth
    for (let i = 0; i < 14; i++) {
      const x = rng() * 1024, y = rng() * 512, r = range(rng, 30, 90);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, '#123a5e'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = range(rng, 0.25, 0.4); g.fillStyle = grad;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // shallow teal shelves
    for (let i = 0; i < 10; i++) {
      const x = rng() * 1024, y = rng() * 512, r = range(rng, 24, 70);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, '#4fb3d9'); grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = range(rng, 0.18, 0.3); g.fillStyle = grad;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    // wispy cloud swirls, stretched and rotated so they read as weather
    for (let i = 0; i < 26; i++) {
      const x = rng() * 1024, y = rng() * 512;
      g.save(); g.translate(x, y); g.rotate(range(rng, -0.5, 0.5));
      g.globalAlpha = range(rng, 0.10, 0.26); g.fillStyle = '#ffffff';
      g.beginPath(); g.ellipse(0, 0, range(rng, 40, 120), range(rng, 6, 16), 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    // ice floes near the poles: irregular white shards
    for (let i = 0; i < 22; i++) {
      const x = rng() * 1024, y = rng() < 0.5 ? range(rng, 6, 70) : range(rng, 442, 506);
      const r = range(rng, 8, 26);
      g.globalAlpha = range(rng, 0.5, 0.8); g.fillStyle = '#eaf6ff';
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2, rr = r * range(rng, 0.6, 1.2);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.6;
        if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.closePath(); g.fill();
    }
  }
  // fine HD speckle: craters + mineral flecks so the surface reads detailed up close
  for (let i = 0; i < 260; i++) {
    const x = rng() * 1024, y = rng() * 512, r = range(rng, 1.5, 5);
    g.globalAlpha = range(rng, 0.08, 0.3);
    g.fillStyle = rng() < 0.5 ? shade(base, 0.55) : shade(base, 1.4);
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // polar caps for ice / ocean worlds
  if (world.name === 'PALE ECHO' || world.name === 'VESKAR') {
    g.globalAlpha = 0.85; g.fillStyle = '#f4fbff';
    g.fillRect(0, 0, 1024, 32); g.fillRect(0, 480, 1024, 32);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Separate drifting cloud layer: soft white swirls on their own sphere so the
// weather slides over the surface instead of being painted into it.
function cloudTexture(world, seed) {
  const rng = makeRng(seed * 104729 + world.size * 17);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 512);
  for (let i = 0; i < 60; i++) {
    const x = rng() * 1024, y = rng() * 512;
    g.save(); g.translate(x, y); g.rotate(range(rng, -0.4, 0.4));
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, range(rng, 30, 90));
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = range(rng, 0.12, 0.35);
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(0, 0, 90, 16, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Fresnel atmospheric scattering: a shader shell that glows only near the limb
// (view-grazing angles) and is brighter on the sun-lit side — the blue/gold rim
// of a real atmosphere instead of a flat halo.
function fresnelMaterial(world) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(world.color) },
      uSun: { value: new THREE.Vector3(1, 0.5, 0.5) },
      uPower: { value: 3.0 },
    },
    vertexShader: `
      varying vec3 vN; varying vec3 vW;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform vec3 uSun; uniform float uPower;
      varying vec3 vN; varying vec3 vW;
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float f = pow(1.0 - abs(dot(V, normalize(vN))), uPower);
        float sun = 0.55 + 0.45 * max(dot(normalize(vN), normalize(uSun)), 0.0);
        vec3 c = uColor * (0.35 + 1.15 * f * sun);
        gl_FragColor = vec4(c * f, f);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
}

export function buildPlanet(world, seed) {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(world.size, 48, 32);
  // VESKAR's ocean is glossier than rock: a sheen from the key light.
  const ocean = world.name === 'VESKAR';
  const mat = new THREE.MeshStandardMaterial({ map: planetTexture(world, seed), roughness: ocean ? 0.55 : 0.9, metalness: ocean ? 0.12 : 0.05 });
  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  // glowing atmosphere: additive back-side shell, brighter on the lit side
  const atmo = new THREE.Mesh(
    new THREE.SphereGeometry(world.size * 1.14, 48, 32),
    new THREE.MeshBasicMaterial({ color: world.color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }),
  );
  group.add(atmo);
  const atmo2 = new THREE.Mesh(
    new THREE.SphereGeometry(world.size * 1.05, 48, 32),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false }),
  );
  group.add(atmo2);
  // soft halo: a radial-gradient sprite wider than the globe, occluded in the
  // middle by the planet itself so only the glowing rim shows around the limb.
  const hc = document.createElement('canvas'); hc.width = 128; hc.height = 128;
  const hg = hc.getContext('2d');
  const hgrad = hg.createRadialGradient(64, 64, 20, 64, 64, 64);
  const [hr, hgc, hb] = hexToRgb(world.color);
  hgrad.addColorStop(0, `rgba(${hr},${hgc},${hb},0.55)`);
  hgrad.addColorStop(0.55, `rgba(${hr},${hgc},${hb},0.16)`);
  hgrad.addColorStop(1, 'rgba(0,0,0,0)');
  hg.fillStyle = hgrad; hg.fillRect(0, 0, 128, 128);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.85 }));
  halo.scale.set(world.size * 3.4, world.size * 3.4, 1);
  group.add(halo);
  // Fresnel atmosphere shell (limb glow, sun-modulated) — the AAA rim light.
  const fresnel = new THREE.Mesh(new THREE.SphereGeometry(world.size * 1.06, 48, 32), fresnelMaterial(world));
  group.add(fresnel);
  // moving cloud layer on its own sphere (CINDER is a lava world: no clouds).
  let cloud = null;
  if (world.name !== 'CINDER') {
    cloud = new THREE.Mesh(
      new THREE.SphereGeometry(world.size * 1.025, 48, 32),
      new THREE.MeshBasicMaterial({ map: cloudTexture(world, seed), transparent: true, opacity: world.name === 'KORVATH' ? 0.22 : 0.5, depthWrite: false }),
    );
    group.add(cloud);
  }
  group.position.set(world.x, 0, world.z);
  group.userData.mesh = mesh;
  group.userData.cloud = cloud;
  group.userData.fresnel = fresnel;
  return group;
}

// Tilted ring of orbiting rock dust (only THALASSA and MYRRH carry one, kept
// compact so it never sweeps across the whole frame). Real 3D rocks now: one
// InstancedMesh of 260 stones instead of flat points.
export function buildRing(world, seed) {
  const rng = makeRng(seed * 31 + world.size);
  const inner = world.size * 1.45, outer = world.size * 2.1, count = 260;
  const inst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0xcfd8e6, roughness: 0.95, flatShading: true }),
    count,
  );
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), sc = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, r = range(rng, inner, outer);
    v.set(Math.cos(a) * r, range(rng, -2.5, 2.5), Math.sin(a) * r);
    e.set(rng() * 3, rng() * 3, rng() * 3); q.setFromEuler(e);
    const s = range(rng, 0.7, 2.2);
    sc.set(s, s * range(rng, 0.6, 1), s);
    m.compose(v, q, sc);
    inst.setMatrixAt(i, m);
  }
  inst.rotation.x = 0.42; inst.rotation.z = 0.18;
  inst.position.set(world.x, 0, world.z);
  inst.userData.spin = 0.02;
  return inst;
}
