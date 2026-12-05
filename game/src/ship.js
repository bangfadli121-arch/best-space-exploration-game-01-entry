// The survey ship: built from primitives (no model files). A slim dart hull, swept
// wings, glass cockpit, twin engines with blue glow, plus a trailing thruster
// particle stream that flares on boost. Lit from the camera side so it reads bright.
// Baked hull livery: panel lines, rivet grid, red + gold stripes and the ship's
// name, painted once on a canvas and wrapped around hull + body. Canvas top
// (v = 1) is the nose, so the name sits near the nose.
function shipTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#dfe8f2'; g.fillRect(0, 0, 512, 256);
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(255,255,255,0.25)'); grad.addColorStop(1, 'rgba(90,110,140,0.22)');
  g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
  // longitudinal panel lines (constant-u: run along the hull)
  g.strokeStyle = 'rgba(70,85,105,0.30)'; g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * (512 / 12);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
  }
  // ring bands around the hull
  g.strokeStyle = 'rgba(70,85,105,0.22)';
  for (let i = 1; i < 7; i++) {
    const y = i * (256 / 7);
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  // rivet dots on the panel grid
  g.fillStyle = 'rgba(60,75,95,0.42)';
  for (let x = 10; x < 512; x += 21) {
    for (let y = 9; y < 256; y += 18) {
      g.beginPath(); g.arc(x + ((y / 18) % 2) * 10, y, 1.6, 0, Math.PI * 2); g.fill();
    }
  }
  // red + gold livery stripes (near the nose third)
  g.fillStyle = '#c8352a'; g.fillRect(0, 84, 512, 12);
  g.fillStyle = '#d9a441'; g.fillRect(0, 98, 512, 5);
  // name near the nose
  g.fillStyle = '#24344a'; g.font = 'bold 30px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('SSV LUMEN', 256, 46);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Procedural bump map for the hull: the same panel grid + rivets as the livery,
// painted in height (light = raised) so the titanium skin catches light along
// its seams instead of looking like flat paint.
function shipBump() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = 'rgba(30,30,30,0.9)'; g.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const x = (i + 0.5) * (512 / 12);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
  }
  g.strokeStyle = 'rgba(30,30,30,0.6)';
  for (let i = 1; i < 7; i++) {
    const y = i * (256 / 7);
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  g.fillStyle = 'rgba(20,20,20,0.9)';
  for (let x = 10; x < 512; x += 21) {
    for (let y = 9; y < 256; y += 18) {
      g.beginPath(); g.arc(x + ((y / 18) % 2) * 10, y, 1.6, 0, Math.PI * 2); g.fill();
    }
  }
  // raised livery strips
  g.fillStyle = 'rgba(220,220,220,0.8)'; g.fillRect(0, 84, 512, 12); g.fillRect(0, 98, 512, 5);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}

export function buildShip() {
  const group = new THREE.Group();
  const livery = shipTexture();
  // titanium skin: high metalness + low roughness so starlight slides across
  // the hull, bump map for the panel seams.
  const hullMat = new THREE.MeshStandardMaterial({ map: livery, bumpMap: shipBump(), bumpScale: 0.25, color: 0xffffff, roughness: 0.32, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x2c3e55, roughness: 0.5, metalness: 0.6 });
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x22aaff, emissive: 0x2288ff, emissiveIntensity: 2.2 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc8352a, roughness: 0.4, metalness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.35, metalness: 0.7 });

  // needle nose: long slim cone so the bow reads as a sharp fighter prow
  const hull = new THREE.Mesh(new THREE.ConeGeometry(1.12, 8.2, 12), hullMat);
  hull.rotation.x = Math.PI / 2; hull.rotation.y = 0;
  hull.position.z = 0.9;
  group.add(hull);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.1, 3.4, 12), hullMat);
  body.rotation.x = Math.PI / 2; body.position.z = -2.4;
  group.add(body);
  // dark glossy cockpit canopy: near-black glass, mirror metalness, low emissive
  // so the shine comes from the glint streaks and starlight, not a glow.
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.85, 16, 12), new THREE.MeshStandardMaterial({ color: 0x04080f, roughness: 0.02, metalness: 1.0, emissive: 0x0a2438, emissiveIntensity: 0.35 }));
  cockpit.scale.set(1, 0.62, 1.7); cockpit.position.set(0, 0.85, 0.6);
  group.add(cockpit);
  // specular glint streaks across the canopy glass (main + fainter cross)
  const glint = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  glint.position.set(0.3, 1.36, 0.7); glint.rotation.z = 0.12;
  group.add(glint);
  const glint2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.03, 0.8),
    new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.5 }));
  glint2.position.set(-0.28, 1.32, 0.5); glint2.rotation.z = -0.15;
  group.add(glint2);
  // swept wings: rotation.y = side * +0.52 swings each tip BACK behind its root
  // (the old -0.42 swept them forward). Wingtip glow sits at the swept tip.
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 1.9), darkMat);
    wing.position.set(side * 2.6, -0.15, -2.2);
    wing.rotation.y = side * 0.52;
    group.add(wing);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 1.4), glowMat);
    tip.position.set(side * 4.7, -0.1, -3.35);
    group.add(tip);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 1.6), darkMat);
    fin.position.set(side * 1.15, 0.75, -3.6);
    fin.rotation.z = side * -0.18;
    group.add(fin);
    const engine = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 1.5, 10), darkMat);
    engine.rotation.x = Math.PI / 2; engine.position.set(side * 1.15, -0.1, -4.0);
    group.add(engine);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.5, 10), glowMat);
    nozzle.rotation.x = Math.PI / 2; nozzle.position.set(side * 1.15, -0.1, -4.85);
    group.add(nozzle);
  }
  // central vertical stabilizer: tall swept tail fin on the spine, red tip
  const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.1, 1.9), darkMat);
  tailFin.position.set(0, 1.15, -3.9); tailFin.rotation.x = -0.38;
  group.add(tailFin);
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 1.1), redMat);
  tailTip.position.set(0, 2.12, -4.28); tailTip.rotation.x = -0.38;
  group.add(tailTip);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 5.2), glowMat);
  stripe.position.set(0, 0.62, -1.2);
  group.add(stripe);
  // red + gold side stripes along the fuselage (read from the 3/4 view)
  for (const side of [-1, 1]) {
    const rs = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.4), redMat);
    rs.position.set(side * 1.3, 0.3, -1.2);
    group.add(rs);
    const gs = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 4.4), goldMat);
    gs.position.set(side * 1.3, 0.16, -1.2);
    group.add(gs);
  }
  // dorsal antenna with a glowing tip
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), darkMat);
  mast.position.set(0, 1.15, -3.2);
  group.add(mast);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), glowMat);
  tip.position.set(0, 1.9, -3.2);
  group.add(tip);
  // navigation lights ON THE WINGTIPS: red port, green starboard, white tail —
  // blinked in render (opacity pulse). Positions track the swept-back tips.
  const navLights = [];
  for (const [color, x, y, z] of [[0xff3344, -4.75, -0.1, -3.4], [0x33ff77, 4.75, -0.1, -3.4], [0xffffff, 0, 0.4, -5.2]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 }));
    m.position.set(x, y, z);
    group.add(m); navLights.push(m);
  }
  group.userData.navLights = navLights;
  // camera-side fill light so the hull is never dark on screen
  const fill = new THREE.PointLight(0xbfd9ff, 80, 30, 1.6);
  fill.position.set(4, 6, 8);
  group.add(fill);
  group.userData.nozzles = [new THREE.Vector3(-1.15, -0.1, -5.1), new THREE.Vector3(1.15, -0.1, -5.1)];
  return group;
}

// Blue-cyan thruster particles: a Points cloud recycled behind the nozzles.
// Long trail: particles live ~0.9s so the stream stretches behind the ship,
// and boost emits more, faster particles for a visible flare.
export function createThruster(scene, max = 320) {
  const pos = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: 0x55ccff, size: 1.8, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  scene.add(points);
  const parts = [];
  for (let i = 0; i < max; i++) parts.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
  let cursor = 0;
  return {
    emit(worldPos, dir, spread, speed, boosting) {
      const n = boosting ? 8 : 2;
      for (let k = 0; k < n; k++) {
        const p = parts[cursor]; cursor = (cursor + 1) % max;
        p.life = boosting ? 0.9 : 0.7;
        p.x = worldPos.x; p.y = worldPos.y; p.z = worldPos.z;
        p.vx = dir.x * speed + (Math.random() - 0.5) * spread;
        p.vy = dir.y * speed + (Math.random() - 0.5) * spread;
        p.vz = dir.z * speed + (Math.random() - 0.5) * spread;
      }
    },
    update(dt) {
      for (let i = 0; i < max; i++) {
        const p = parts[i];
        if (p.life > 0) {
          p.life -= dt;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        }
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
