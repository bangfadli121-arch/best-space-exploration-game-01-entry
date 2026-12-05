// Renderer: Three.js scene, chase camera, HUD and minimap. Update order is fixed:
// step the world, then move meshes to match state, then the camera, then the HUD.
import { SHIP, WORLDS, STATION, BLACKHOLE, TARGET_HE3, TARGET_TI, UPGRADES, GAME_NAME, SHIP_NAME, WORLD_COUNT } from './config.js';
import { buildPlanet, buildRing } from './planets.js';
import { buildShip, createThruster } from './ship.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './world.js';
import { makeRng, range } from './random.js';

const $ = (id) => document.getElementById(id);

export function createRenderer(canvas, state, audio) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050914);
  scene.fog = new THREE.FogExp2(0x050914, 0.00045);

  // Bright lighting: warm key from the camera side + cool hemisphere fill.
  const sun = new THREE.DirectionalLight(0xfff2d8, 2.8);
  sun.position.set(120, 160, 220);
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x9fc4ff, 0x2a1f3a, 1.4));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));

  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  camera.position.set(0, 26, 46);

  // --- custom bloom: the vendored three r160 ships NO postprocessing chain
  // (no EffectComposer / UnrealBloomPass in vendor/), so this is a hand-rolled
  // bright-pass + separable gaussian blur + ACES composite, all at half res.
  // The scene renders HDR-linear into rtScene (three skips tone mapping for
  // render targets), the composite below does the ACES + sRGB finish — the
  // same job OutputPass does in the stock chain. Any allocation failure falls
  // back to a direct render (bloom.ok === false, never a black screen).
  const bloom = { ok: false, strength: 0.55, exposure: 1.45 };
  let rtScene = null, rtBright = null, rtBlurA = null, rtBlurB = null;
  const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadScene = new THREE.Scene();
  const quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quadScene.add(quadMesh);
  const brightMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uThreshold: { value: 0.82 } },
    vertexShader: QUAD_VS,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uThreshold; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float t = smoothstep(uThreshold, uThreshold + 0.33, l);
        gl_FragColor = vec4(c * t, 1.0);
      }`,
  });
  const blurMat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uDirection: { value: new THREE.Vector2(1, 0) }, uTexel: { value: new THREE.Vector2(1 / 640, 1 / 400) } },
    vertexShader: QUAD_VS,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform vec2 uDirection; uniform vec2 uTexel; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb * 0.227027;
        vec2 o1 = uDirection * uTexel * 1.384615;
        vec2 o2 = uDirection * uTexel * 3.230769;
        c += texture2D(tDiffuse, vUv + o1).rgb * 0.3162162;
        c += texture2D(tDiffuse, vUv - o1).rgb * 0.3162162;
        c += texture2D(tDiffuse, vUv + o2).rgb * 0.0702703;
        c += texture2D(tDiffuse, vUv - o2).rgb * 0.0702703;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const compositeMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, tBloom: { value: null }, uStrength: { value: bloom.strength }, uExposure: { value: bloom.exposure } },
    vertexShader: QUAD_VS,
    fragmentShader: `
      uniform sampler2D tScene; uniform sampler2D tBloom;
      uniform float uStrength; uniform float uExposure; varying vec2 vUv;
      vec3 aces(vec3 x){ return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      vec3 toSrgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
      void main() {
        vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uStrength;
        c = aces(c * uExposure);
        gl_FragColor = vec4(toSrgb(c), 1.0);
      }`,
  });
  function disposeBloom() {
    for (const rt of [rtScene, rtBright, rtBlurA, rtBlurB]) if (rt) rt.dispose();
    rtScene = rtBright = rtBlurA = rtBlurB = null;
  }
  function makeBloomTargets() {
    try {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const w = Math.max(2, size.x), h = Math.max(2, size.y);
      // bloom chain at quarter res: SwiftShader rasterises fullscreen passes
      // in software, and quarter-res keeps the glow cheap while the upscale
      // stays smooth (bilinear); the scene target itself stays full-res.
      const hw = Math.max(2, w >> 2), hh = Math.max(2, h >> 2);
      disposeBloom();
      rtScene = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 0 });
      rtBright = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
      rtBlurA = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
      rtBlurB = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
      blurMat.uniforms.uTexel.value.set(1 / hw, 1 / hh);
      bloom.ok = true;
    } catch (e) { bloom.ok = false; }
  }
  makeBloomTargets();
  let drawCalls = 0, triangles = 0;
  function blurPass(src, dst, dx, dy) {
    blurMat.uniforms.tDiffuse.value = src.texture;
    blurMat.uniforms.uDirection.value.set(dx, dy);
    renderer.setRenderTarget(dst);
    quadMesh.material = blurMat;
    renderer.render(quadScene, quadCam);
  }

  // --- backdrop: star points + soft nebula sprites (canvas-painted, no files)
  const rng = makeRng(state.seed * 7 + 3);
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(2600 * 3);
  for (let i = 0; i < 2600; i++) {
    const a = rng() * Math.PI * 2, e = (rng() - 0.5) * Math.PI, r = range(rng, 900, 1600);
    starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
    starPos[i * 3 + 1] = Math.sin(e) * r * 0.6;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.95 })));
  for (const [hue, x, y, z, s] of [[265, -700, 180, -900, 700], [200, 800, -120, -1000, 620], [20, 200, 300, -1100, 520], [320, -300, -260, 900, 560], [45, -200, 260, -700, 480], [230, 500, 200, 800, 660], [290, -900, -100, 400, 540]]) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, `hsla(${hue},80%,60%,0.55)`); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(c);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false }));
    spr.position.set(x, y, z); spr.scale.set(s, s, 1);
    scene.add(spr);
  }
  // wide galactic band: a huge, very soft blue-violet wash so space never reads black
  {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'hsla(250,70%,55%,0.20)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const band = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.6, depthWrite: false }));
    band.position.set(0, -80, -1300); band.scale.set(2600, 900, 1);
    scene.add(band);
  }
  // second star layer: brighter, a few gold / ice-blue stars among the white
  {
    const n = 420;
    const pos2 = new Float32Array(n * 3), col2 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, e = (rng() - 0.5) * Math.PI, r = range(rng, 850, 1500);
      pos2[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos2[i * 3 + 1] = Math.sin(e) * r * 0.6;
      pos2[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
      const roll = rng();
      const [cr, cg, cb] = roll < 0.8 ? [1, 1, 1] : roll < 0.9 ? [1, 0.85, 0.6] : [0.65, 0.8, 1];
      col2[i * 3] = cr; col2[i * 3 + 1] = cg; col2[i * 3 + 2] = cb;
    }
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    g2.setAttribute('color', new THREE.BufferAttribute(col2, 3));
    scene.add(new THREE.Points(g2, new THREE.PointsMaterial({ size: 3.0, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.95 })));
  }
  // third star layer: a few big bright giants (gold / ice-blue / ember red) plus
  // a faint dusting of tiny stars, so the sky has real size variety
  {
    const n = 64;
    const pos3 = new Float32Array(n * 3), col3 = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, e = (rng() - 0.5) * Math.PI, r = range(rng, 850, 1500);
      pos3[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos3[i * 3 + 1] = Math.sin(e) * r * 0.6;
      pos3[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
      const roll = rng();
      const [cr, cg, cb] = roll < 0.35 ? [1, 0.85, 0.6] : roll < 0.65 ? [0.65, 0.8, 1] : roll < 0.85 ? [1, 0.6, 0.45] : [1, 1, 1];
      col3[i * 3] = cr; col3[i * 3 + 1] = cg; col3[i * 3 + 2] = cb;
    }
    const g3 = new THREE.BufferGeometry();
    g3.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
    g3.setAttribute('color', new THREE.BufferAttribute(col3, 3));
    scene.add(new THREE.Points(g3, new THREE.PointsMaterial({ size: 4.5, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.95 })));
    const n2 = 1200;
    const pos4 = new Float32Array(n2 * 3);
    for (let i = 0; i < n2; i++) {
      const a = rng() * Math.PI * 2, e = (rng() - 0.5) * Math.PI, r = range(rng, 900, 1600);
      pos4[i * 3] = Math.cos(a) * Math.cos(e) * r;
      pos4[i * 3 + 1] = Math.sin(e) * r * 0.6;
      pos4[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const g4 = new THREE.BufferGeometry();
    g4.setAttribute('position', new THREE.BufferAttribute(pos4, 3));
    scene.add(new THREE.Points(g4, new THREE.PointsMaterial({ color: 0xcfe0ff, size: 1.1, sizeAttenuation: false, transparent: true, opacity: 0.55 })));
  }
  // layered volumetric nebulae: each sprite paints several offset colour blobs
  // (gold / violet / teal) so the clouds read deep instead of one flat wash
  {
    const nebTex = (hues) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      for (const [hue, ox, oy, rad, alpha] of hues) {
        const grad = g.createRadialGradient(128 + ox, 128 + oy, 0, 128 + ox, 128 + oy, rad);
        grad.addColorStop(0, `hsla(${hue},80%,60%,${alpha})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
      }
      return new THREE.CanvasTexture(c);
    };
    for (const [hues, x, y, z, s, o] of [
      [[[280, -40, -30, 110, 0.5], [200, 50, 40, 90, 0.4], [320, 20, -50, 80, 0.35]], -1000, 350, -800, 900, 0.55],
      [[[40, 30, 20, 100, 0.5], [25, -50, -20, 90, 0.4], [55, 0, 50, 70, 0.35]], 900, -300, -700, 800, 0.5],
      [[[190, -30, 40, 100, 0.45], [240, 50, -30, 90, 0.4], [160, 0, -50, 80, 0.3]], 100, 500, 1100, 1000, 0.5],
    ]) {
      const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: nebTex(hues), transparent: true, opacity: o, depthWrite: false }));
      spr.position.set(x, y, z); spr.scale.set(s, s, 1);
      scene.add(spr);
    }
    // second galactic band, tilted the other way, violet-gold
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'hsla(280,70%,55%,0.16)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const band2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.5, depthWrite: false }));
    band2.position.set(600, 400, -1400); band2.scale.set(2200, 500, 1);
    scene.add(band2);
  }
  // warm sun: small, soft, never blown out
  const sunSprite = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, '#fff8e0'); grad.addColorStop(0.35, '#ffd98a'); grad.addColorStop(1, 'rgba(255,180,80,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    spr.position.set(300, 210, -620); spr.scale.set(150, 150, 1);
    scene.add(spr); return spr;
  })();

  // --- planets, rings, station, black hole, asteroids, caches
  const planetGroups = state.worlds.map((w) => {
    const g = buildPlanet(w, state.seed);
    scene.add(g);
    return g;
  });
  const rings = [];
  for (const w of state.worlds) {
    if (w.name === 'THALASSA' || w.name === 'MYRRH') {
      const r = buildRing(w, state.seed);
      scene.add(r); rings.push(r);
    }
  }
  const station = new THREE.Group();
  {
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xc8d4e2, roughness: 0.4, metalness: 0.7 });
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x33ccff, emissive: 0x2299ff, emissiveIntensity: 1.6 });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(16, 2.2, 12, 48), ringMat);
    torus.rotation.x = Math.PI / 2; station.add(torus);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 10, 16), ringMat);
    station.add(hub);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const dock = new THREE.Mesh(new THREE.BoxGeometry(2, 1.4, 5), glowMat);
      dock.position.set(Math.cos(a) * 16, 0, Math.sin(a) * 16);
      dock.rotation.y = -a; station.add(dock);
    }
    const beacon = new THREE.PointLight(0x66ccff, 80, 90, 1.8);
    beacon.position.set(0, 8, 0); station.add(beacon);
    station.position.set(STATION.x, 0, STATION.z);
    scene.add(station);
  }
  const blackHole = new THREE.Group();
  {
    const core = new THREE.Mesh(new THREE.SphereGeometry(BLACKHOLE.radius, 32, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    blackHole.add(core);
    const disk = new THREE.Mesh(new THREE.RingGeometry(BLACKHOLE.radius * 1.2, BLACKHOLE.radius * 3.1, 64),
      new THREE.MeshBasicMaterial({ color: 0xff8833, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    disk.rotation.x = Math.PI / 2.4; blackHole.add(disk);
    const warn = new THREE.Mesh(new THREE.RingGeometry(BLACKHOLE.pullRadius * 0.94, BLACKHOLE.pullRadius, 80),
      new THREE.MeshBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0.28, side: THREE.DoubleSide }));
    warn.rotation.x = Math.PI / 2; blackHole.add(warn);
    blackHole.position.set(BLACKHOLE.x, 0, BLACKHOLE.z);
    scene.add(blackHole);
  }
  // varied rocks, INSTANCED: three shapes x two tones = 6 draw calls for all 42
  // asteroids (was 42), same non-uniform squash per rock so no two look alike.
  const rockGeos = [new THREE.IcosahedronGeometry(1, 0), new THREE.DodecahedronGeometry(1, 0), new THREE.OctahedronGeometry(1, 0)];
  const rockMats = [
    new THREE.MeshStandardMaterial({ color: 0xa89a8a, roughness: 0.9, flatShading: true, emissive: 0x2a211a, emissiveIntensity: 0.55 }),
    new THREE.MeshStandardMaterial({ color: 0x6f6a72, roughness: 0.95, flatShading: true, emissive: 0x1a1620, emissiveIntensity: 0.5 }),
  ];
  const rockGroups = new Map();
  state.asteroids.forEach((a, ai) => {
    const key = `${Math.floor(a.seed * 3) % 3}:${Math.floor(a.seed * 7) % 2}`;
    if (!rockGroups.has(key)) rockGroups.set(key, []);
    rockGroups.get(key).push(ai);
  });
  const rockInstanced = [];
  const rockRender = [];
  for (const [key, list] of rockGroups) {
    const [gi, mi] = key.split(':').map(Number);
    const inst = new THREE.InstancedMesh(rockGeos[gi], rockMats[mi], list.length);
    inst.frustumCulled = false;
    scene.add(inst);
    list.forEach((ai, j) => {
      const a = state.asteroids[ai];
      rockRender[ai] = {
        mesh: inst, idx: j,
        sx: a.r * (0.8 + a.seed * 0.5), sy: a.r * (0.7 + ((a.seed * 13) % 1) * 0.6), sz: a.r * (0.8 + ((a.seed * 29) % 1) * 0.5),
        rotX: a.seed * 3, rotY: a.seed * 5,
      };
    });
    rockInstanced.push(inst);
  }
  const cacheMeshes = state.caches.map((c) => {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(3.2, 0),
      new THREE.MeshStandardMaterial({ color: 0xffc84d, emissive: 0xaa7711, emissiveIntensity: 0.9, roughness: 0.3, metalness: 0.5 }));
    m.position.set(c.x, 0, c.z); scene.add(m); return m;
  });

  // --- ship + thruster + scan ring + laser
  const shipGroup = buildShip();
  scene.add(shipGroup);
  const thruster = createThruster(scene);
  // scan ring: a partial arc (never a full ellipse slicing the frame)
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 64, 1, 0.4, 4.4),
    new THREE.MeshBasicMaterial({ color: 0x55ddff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
  scanRing.rotation.x = Math.PI / 2; scanRing.visible = false;
  scene.add(scanRing);
  const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0xff5544, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  laser.visible = false; scene.add(laser);
  const mineGlow = new THREE.PointLight(0xff6644, 0, 60, 1.8);
  scene.add(mineGlow);
  // sonar rings: expanding waves that travel from the ship to the scan target
  const sonarPool = [];
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0x55ddff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.visible = false; scene.add(ring);
    sonarPool.push({ mesh: ring, t: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), target: null });
  }
  let sonarTimer = 0, sonarCursor = 0;
  // mineral sparks: gold / orange / white-hot burst at the rock while the laser fires
  const SPARKS = 140;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkCol = new Float32Array(SPARKS * 3);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3));
  const sparkPts = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ size: 2.6, vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  sparkPts.frustumCulled = false; scene.add(sparkPts);
  const sparks = [];
  for (let i = 0; i < SPARKS; i++) sparks.push({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, cr: 1, cg: 0.82, cb: 0.24 });
  let sparkCursor = 0;
  function spawnSpark(x, y, z, big) {
    const p = sparks[sparkCursor]; sparkCursor = (sparkCursor + 1) % SPARKS;
    p.life = 0.7; p.x = x; p.y = y; p.z = z;
    const sp = big ? 22 : 14;
    p.vx = (Math.random() - 0.5) * sp; p.vy = Math.random() * (big ? 14 : 10); p.vz = (Math.random() - 0.5) * sp;
    const roll = Math.random();
    if (roll < 0.55) { p.cr = 1; p.cg = 0.82; p.cb = 0.24; } // gold
    else if (roll < 0.85) { p.cr = 1; p.cg = 0.48; p.cb = 0.16; } // orange
    else { p.cr = 1; p.cg = 0.95; p.cb = 0.7; } // white-hot
  }
  // bright impact flash where the laser chews the rock
  const mineFlash = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,240,190,1)'); grad.addColorStop(0.4, 'rgba(255,180,60,0.8)'); grad.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    spr.scale.set(18, 18, 1); scene.add(spr); return spr;
  })();
  let burstFor = null;
  // speed lines: streaks rushing past the ship while boosting / warping
  const STREAKS = 110;
  const streakRng = makeRng(state.seed * 13 + 5);
  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(STREAKS * 6);
  streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
  const streakMat = new THREE.LineBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0 });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  streaks.frustumCulled = false; scene.add(streaks);
  const streakData = [];
  for (let i = 0; i < STREAKS; i++) streakData.push({ d: 0, r: 0, a: 0, len: 0 });
  function respawnStreak(d, ahead) {
    d.r = range(streakRng, 7, 30);
    d.a = streakRng() * Math.PI * 2;
    d.d = ahead + streakRng() * 40;
    d.len = range(streakRng, 4, 10);
  }
  for (const d of streakData) respawnStreak(d, 10);
  let warpFxT = 0;
  // meteors: fast orange streaks from state.meteors (world sim) — one Points
  // cloud, head + tail vertex per meteor so each reads as a burning streak.
  const METEORS = 24;
  const meteorPos = new Float32Array(METEORS * 2 * 3);
  const meteorGeo = new THREE.BufferGeometry();
  meteorGeo.setAttribute('position', new THREE.BufferAttribute(meteorPos, 3));
  const meteorPts = new THREE.Points(meteorGeo, new THREE.PointsMaterial({ color: 0xffa040, size: 2.6, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  meteorPts.frustumCulled = false; scene.add(meteorPts);
  // space dust: 600 faint motes in a wrap-around box centred on the ship, so
  // the void streams past as the ship flies — the speed sensation itself.
  const DUST = 600;
  const dustPos = new Float32Array(DUST * 3);
  {
    const dustRng = makeRng(state.seed * 29 + 11);
    for (let i = 0; i < DUST; i++) {
      dustPos[i * 3] = range(dustRng, -70, 70);
      dustPos[i * 3 + 1] = range(dustRng, -25, 25);
      dustPos[i * 3 + 2] = range(dustRng, -70, 70);
    }
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustTex = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 32;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.5, 'rgba(255,255,255,0.4)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  })();
  const dustPts = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fd4ff, size: 1.3, map: dustTex, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
  dustPts.frustumCulled = false; scene.add(dustPts);
  // lens flare for boost / warp: a soft starburst glued in front of the camera
  // that swells as the tunnel kicks in (camera is added to the scene so its
  // children render).
  scene.add(camera);
  const warpFlare = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)'); grad.addColorStop(0.25, 'rgba(190,230,255,0.55)'); grad.addColorStop(1, 'rgba(120,180,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    spr.position.set(0, 0, -9); spr.scale.set(1, 1, 1);
    camera.add(spr); return spr;
  })();

  // --- minimap
  const map = $('minimap');
  const mapCtx = map ? map.getContext('2d') : null;

  let camDist = 42, camHeight = 20, camSide = 0, camSnap = false;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    if (bloom.ok || rtScene) makeBloomTargets();
  }
  window.addEventListener('resize', resize);
  resize();

  function drawMinimap() {
    if (!mapCtx) return;
    const W = map.width, H = map.height, s = W / 920;
    mapCtx.clearRect(0, 0, W, H);
    mapCtx.fillStyle = 'rgba(6,18,34,0.85)'; mapCtx.fillRect(0, 0, W, H);
    mapCtx.strokeStyle = 'rgba(90,180,255,0.25)';
    mapCtx.beginPath(); mapCtx.arc(W / 2, H / 2, 460 * s, 0, Math.PI * 2); mapCtx.stroke();
    const dot = (x, z, color, r) => {
      mapCtx.fillStyle = color;
      mapCtx.beginPath(); mapCtx.arc(W / 2 + x * s, H / 2 + z * s, r, 0, Math.PI * 2); mapCtx.fill();
    };
    dot(BLACKHOLE.x, BLACKHOLE.z, '#ff5544', 4);
    dot(STATION.x, STATION.z, '#66ddff', 4);
    for (const c of state.caches) if (!c.taken) dot(c.x, c.z, '#ffc84d', 2.5);
    for (const w of state.worlds) dot(w.x, w.z, w.charted ? '#3aff88' : '#ffcf5a', w.charted ? 3.5 : 5);
    dot(state.ship.x, state.ship.z, '#ffffff', 4);
    mapCtx.strokeStyle = 'rgba(255,255,255,0.7)';
    mapCtx.beginPath(); mapCtx.arc(W / 2 + state.ship.x * s, H / 2 + state.ship.z * s, 6, 0, Math.PI * 2); mapCtx.stroke();
  }

  function updateHud() {
    const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
    set('hudHe3', `${Math.floor(state.he3)} / ${TARGET_HE3}`);
    set('hudTi', `${Math.floor(state.ti)} / ${TARGET_TI}`);
    set('hudCr', `${state.credits}`);
    set('hudData', `${state.data}`);
    set('hudScore', `${Math.floor(state.score)}`);
    set('hudWorlds', `${state.chartedCount} / ${WORLD_COUNT}`);
    set('hudSpeed', `${Math.round(state.ship.speed * 2)} km/s`);
    set('hudFuel', `${Math.floor(state.ship.fuel)}`);
    set('hudHull', `${Math.floor(state.ship.hull)}`);
    const fuelBar = $('fuelBar'), hullBar = $('hullBar');
    if (fuelBar) fuelBar.style.width = `${(state.ship.fuel / state.ship.fuelMax) * 100}%`;
    if (hullBar) hullBar.style.width = `${state.ship.hull}%`;
    const orders = $('orders');
    if (orders) {
      const done = (ok) => ok ? 'done' : '';
      orders.innerHTML =
        `<div class="${done(state.chartedCount >= WORLD_COUNT)}">Chart worlds ${state.chartedCount}/${WORLD_COUNT}</div>` +
        `<div class="${done(state.he3 >= TARGET_HE3)}">Helium-3 ${Math.floor(state.he3)}/${TARGET_HE3}</div>` +
        `<div class="${done(state.ti >= TARGET_TI)}">Titanium ${Math.floor(state.ti)}/${TARGET_TI}</div>` +
        `<div class="${done(state.caches.every((c) => c.taken))}">Supply caches ${state.caches.filter((c) => c.taken).length}/3</div>` +
        `<div class="${done(state.screen === SCREEN_WIN)}">Dock at Haven Ring</div>`;
    }
    const logEl = $('log');
    if (logEl) logEl.innerHTML = state.log.map((e) => `<div><span>${Math.floor(e.t / 60)}:${String(Math.floor(e.t % 60)).padStart(2, '0')}</span> ${e.text}</div>`).join('');
    const prompt = $('prompt');
    if (prompt) {
      let text = '';
      if (state.screen === SCREEN_PLAY) {
        if (state.mineActive) text = 'MINING LASER FIRING — hold to collect ore';
        else if (state.scanTarget) text = state.scanActive
          ? `SCANNING ${state.scanTarget.name} — ${Math.floor(state.scanTarget.scanP * 100)}% — hold to finish`
          : `HOLD [E] / SCAN — orbital scan of ${state.scanTarget.name}`;
        else if (state.mineTarget) text = 'HOLD [F] / MINE — mining laser on asteroid';
        else if (state.nearStation) text = state.dockOpen ? 'DOCKED — sell data, buy upgrades' : 'PRESS [SPACE] / DOCK — Haven Ring station';
        else if (state.scanTarget === null && state.chartedCount < WORLD_COUNT) {
          const nw = state.worlds.find((w) => !w.charted);
          if (nw) text = `Next target: ${nw.name} — ${Math.round(Math.hypot(state.ship.x - nw.x, state.ship.z - nw.z))}u — [J] warp jump`;
        }
      }
      prompt.textContent = text;
      prompt.style.display = text ? 'block' : 'none';
    }
    const msg = $('message');
    if (msg) { msg.textContent = state.messageT > 0 ? state.message : ''; msg.style.display = state.messageT > 0 ? 'block' : 'none'; }
    const scanEl = $('scanBar');
    if (scanEl) {
      if (state.scanTarget && state.scanActive) {
        scanEl.style.display = 'block';
        scanEl.querySelector('.scanFill').style.width = `${state.scanTarget.scanP * 100}%`;
        scanEl.querySelector('.scanLabel').textContent = `ORBITAL SCAN — ${state.scanTarget.name} ${Math.floor(state.scanTarget.scanP * 100)}%`;
      } else scanEl.style.display = 'none';
    }
    const warpBtn = $('btnWarp');
    if (warpBtn) warpBtn.classList.toggle('cool', state.warpCooldown > 0);
    // hazard warning pill: yellow caution / blinking red danger from
    // state.danger (world sim) — visible only while playing, never on title.
    const dg = $('danger');
    if (dg) {
      const d = state.danger;
      if (d && d.level !== 'none' && state.screen === SCREEN_PLAY) {
        dg.textContent = d.text; dg.style.display = 'block';
        dg.classList.toggle('red', d.level === 'danger');
      } else dg.style.display = 'none';
    }
    // waypoint marker: nearest uncharted world, else nearest supply cache, else
    // Haven Ring — projected to screen, clamped to the frame edge when off-screen
    const wp = $('waypoint'), wpLabel = $('wpLabel');
    if (wp) {
      // hidden while actively scanning (the scan ring + progress bar already
      // mark the target — the pill would sit on top of them) or while docked
      if (state.screen === SCREEN_PLAY && !state.scanActive && !state.dockOpen) {
        let tx, tz, name;
        const un = state.worlds.filter((w) => !w.charted);
        if (un.length) {
          let best = null, bd = Infinity;
          for (const w of un) { const d = Math.hypot(state.ship.x - w.x, state.ship.z - w.z); if (d < bd) { bd = d; best = w; } }
          tx = best.x; tz = best.z; name = best.name;
        } else {
          const uc = state.caches.filter((c) => !c.taken);
          if (uc.length) {
            let best = null, bd = Infinity;
            for (const c of uc) { const d = Math.hypot(state.ship.x - c.x, state.ship.z - c.z); if (d < bd) { bd = d; best = c; } }
            tx = best.x; tz = best.z; name = 'SUPPLY CACHE';
          } else { tx = STATION.x; tz = STATION.z; name = 'HAVEN RING'; }
        }
        const dist = Math.round(Math.hypot(state.ship.x - tx, state.ship.z - tz));
        const v = new THREE.Vector3(tx, 0, tz).project(camera);
        let nx = v.x, ny = v.y, behind = v.z > 1;
        if (behind) { nx = -nx; ny = -ny; }
        const m = 46;
        const wpx = window.innerWidth, hpx = window.innerHeight;
        let px = (nx * 0.5 + 0.5) * wpx, py = (-ny * 0.5 + 0.5) * hpx;
        let edge = behind;
        // anchor the pill so it never hangs off the frame: when clamped to an
        // edge, the pill's outer side sits at the edge instead of its centre.
        let ax = '-50%', ay = '-50%';
        const pad = 10;
        if (px < m) { px = pad; edge = true; ax = '0%'; }
        if (px > wpx - m) { px = wpx - pad; edge = true; ax = '-100%'; }
        if (py < m) { py = pad; edge = true; ay = '0%'; }
        if (py > hpx - m) { py = hpx - pad; edge = true; ay = '-100%'; }
        // keep the pill clear of the HUD panels it could cover: measure the
        // pill, then nudge it above any panel it overlaps (prompt bar first —
        // it moved up to bottom:152px as the first gap — then log, bars,
        // buttons, message, highest last so each push only moves it up).
        if (wpLabel) wpLabel.textContent = `${name} — ${dist}u`;
        wp.dataset.target = name; wp.dataset.dist = String(dist);
        wp.style.display = 'flex';
        const pillW = wp.offsetWidth || 180, pillH = wp.offsetHeight || 30;
        const rects = [];
        for (const id of ['bars', 'actions', 'prompt', 'logBox', 'message']) {
          const el = $(id);
          if (el && el.style.display !== 'none') rects.push(el.getBoundingClientRect());
        }
        let left = px + (ax === '0%' ? 0 : ax === '-100%' ? -pillW : -pillW / 2);
        let top = py + (ay === '0%' ? 0 : ay === '-100%' ? -pillH : -pillH / 2);
        for (const r of rects) {
          if (left < r.right + 4 && left + pillW > r.left - 4 && top < r.bottom + 4 && top + pillH > r.top - 4) {
            py = Math.max(pad, r.top - pillH / 2 - 10);
            ay = '-50%';
            top = py - pillH / 2;
          }
        }
        wp.style.left = `${px}px`; wp.style.top = `${py}px`;
        wp.style.transform = `translate(${ax}, ${ay})`;
        wp.classList.toggle('edge', edge);
      } else wp.style.display = 'none';
    }
    drawMinimap();
  }

  function setOverlay() {
    const show = (id, on) => { const el = $(id); if (el) el.style.display = on ? 'flex' : 'none'; };
    show('titleScreen', state.screen === SCREEN_TITLE);
    show('overScreen', state.screen === SCREEN_OVER);
    show('winScreen', state.screen === SCREEN_WIN);
    show('dockPanel', state.dockOpen && state.screen === SCREEN_PLAY);
    const hud = $('hud');
    if (hud) hud.style.display = state.screen === SCREEN_TITLE ? 'none' : 'block';
    const final = $('finalScore');
    if (final) final.textContent = `FINAL SCORE ${Math.floor(state.score)} — ${state.chartedCount}/6 worlds charted, ${Math.floor(state.he3)} He-3, ${Math.floor(state.ti)} Ti`;
    const over = $('overScore');
    if (over) over.textContent = `Score ${Math.floor(state.score)} — ${state.chartedCount}/6 worlds charted`;
    const dockCr = $('dockCredits');
    if (dockCr) dockCr.textContent = `${state.credits} credits — ${state.data} survey data`;
    const sellBtn = $('sellBtn');
    if (sellBtn) sellBtn.disabled = state.data <= 0;
  }

  function renderFrame(dt, input) {
    const s = state.ship;
    // ship mesh follows state
    shipGroup.position.set(s.x, 1.5, s.z);
    shipGroup.rotation.set(0, s.heading + Math.PI / 2, 0);
    shipGroup.rotation.z = -input.turn * 0.28;
    shipGroup.rotation.x = input.thrust > 0 ? -0.08 : 0.02;
    // nav lights pulse
    const nl = shipGroup.userData.navLights;
    if (nl) for (let i = 0; i < nl.length; i++) nl[i].material.opacity = 0.55 + 0.45 * Math.sin(state.time * 4 + i * 2.1);
    // thruster particles from the nozzles, backwards along heading
    const dir = new THREE.Vector3(-Math.cos(s.heading), 0, Math.sin(s.heading));
    const thrusting = (input.thrust > 0 || state.boosting) && s.fuel > 0 && state.screen === SCREEN_PLAY;
    if (thrusting) {
      for (const n of shipGroup.userData.nozzles) {
        const wp = n.clone().applyMatrix4(shipGroup.matrixWorld);
        thruster.emit(wp, dir, 2.2, state.boosting ? 34 : 26, state.boosting || input.boost);
      }
    }
    thruster.update(dt);
    // planet spin + cloud drift + rings + station spin + black hole disk
    for (let i = 0; i < planetGroups.length; i++) {
      planetGroups[i].userData.mesh.rotation.y += dt * 0.02;
      const cl = planetGroups[i].userData.cloud;
      if (cl) cl.rotation.y += dt * 0.008; // weather slides over the surface
      planetGroups[i].children[1].material.opacity = 0.14 + Math.sin(state.time * 0.8 + i) * 0.03;
      const fr = planetGroups[i].userData.fresnel;
      if (fr) {
        fr.material.uniforms.uSun.value
          .set(sun.position.x - planetGroups[i].position.x, sun.position.y, sun.position.z - planetGroups[i].position.z)
          .normalize();
      }
    }
    for (const r of rings) r.rotation.y += dt * r.userData.spin;
    station.rotation.y += dt * 0.15;
    blackHole.children[1].rotation.z += dt * 0.4;
    // instanced rocks: one matrix update per asteroid, dead rocks collapse to a point
    {
      const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
      const _v = new THREE.Vector3(), _sv = new THREE.Vector3();
      for (let i = 0; i < state.asteroids.length; i++) {
        const a = state.asteroids[i], rr = rockRender[i];
        if (a.hp > 0) {
          rr.rotY += dt * a.spin; rr.rotX += dt * a.spin * 0.6;
          _e.set(rr.rotX, rr.rotY, 0); _q.setFromEuler(_e);
          _v.set(a.x, Math.sin(state.time * 0.5 + a.seed * 9) * 1.2, a.z);
          _sv.set(rr.sx, rr.sy, rr.sz);
        } else { _q.identity(); _v.set(0, -1000, 0); _sv.set(0.001, 0.001, 0.001); }
        _m4.compose(_v, _q, _sv);
        rr.mesh.setMatrixAt(rr.idx, _m4);
      }
      for (const inst of rockInstanced) inst.instanceMatrix.needsUpdate = true;
    }
    // space dust: keep the mote box centred on the ship as it flies
    for (let i = 0; i < DUST; i++) {
      if (dustPos[i * 3] - s.x > 70) dustPos[i * 3] -= 140;
      else if (dustPos[i * 3] - s.x < -70) dustPos[i * 3] += 140;
      if (dustPos[i * 3 + 2] - s.z > 70) dustPos[i * 3 + 2] -= 140;
      else if (dustPos[i * 3 + 2] - s.z < -70) dustPos[i * 3 + 2] += 140;
    }
    dustGeo.attributes.position.needsUpdate = true;
    // meteors: head + short tail behind the velocity, dead slots parked below
    for (let i = 0; i < METEORS; i++) {
      const m = state.meteors[i];
      if (m && m.life > 0) {
        meteorPos[i * 6] = m.x; meteorPos[i * 6 + 1] = 1.5; meteorPos[i * 6 + 2] = m.z;
        meteorPos[i * 6 + 3] = m.x - m.vx * 0.12; meteorPos[i * 6 + 4] = 1.5; meteorPos[i * 6 + 5] = m.z - m.vz * 0.12;
      } else { meteorPos[i * 6 + 1] = -1000; meteorPos[i * 6 + 4] = -1000; }
    }
    meteorGeo.attributes.position.needsUpdate = true;
    for (let i = 0; i < cacheMeshes.length; i++) {
      cacheMeshes[i].visible = !state.caches[i].taken;
      cacheMeshes[i].rotation.y += dt * 0.8;
      cacheMeshes[i].position.y = Math.sin(state.time * 1.4 + i * 2) * 1.5;
    }
    // scan ring around the target world
    if (state.scanTarget) {
      const w = state.scanTarget;
      scanRing.visible = true;
      const r = w.size + 14 + Math.sin(state.time * 3) * 2;
      scanRing.scale.set(r, r, 1);
      scanRing.position.set(w.x, 0, w.z);
      scanRing.material.opacity = state.scanActive ? 0.95 : 0.5;
      scanRing.rotation.z += dt * (state.scanActive ? 2.2 : 0.5);
    } else scanRing.visible = false;
    // mining laser: beam from ship nose to the rock
    if (state.mineTarget && state.mineActive) {
      const a = state.mineTarget;
      const from = new THREE.Vector3(s.x, 1.5, s.z);
      const to = new THREE.Vector3(a.x, 0, a.z);
      const mid = from.clone().add(to).multiplyScalar(0.5);
      const len = from.distanceTo(to);
      laser.visible = true;
      laser.position.copy(mid);
      laser.scale.set(1, len, 1);
      laser.lookAt(to.x, 0, to.z);
      laser.rotateX(Math.PI / 2);
      mineGlow.position.copy(to);
      mineGlow.intensity = 60 + Math.sin(state.time * 22) * 25;
      // gold/orange spark burst + impact flash + subtle shake while the laser chews the rock
      for (let k = 0; k < 6; k++) spawnSpark(a.x, 0, a.z, false);
      mineFlash.position.set(a.x, 0, a.z);
      mineFlash.material.opacity = 0.45 + Math.sin(state.time * 22) * 0.2;
      mineFlash.scale.set(16 + Math.sin(state.time * 18) * 4, 16 + Math.sin(state.time * 18) * 4, 1);
      // the rock just broke apart: one big celebratory burst, once per rock
      if (a.hp <= 0.12 && burstFor !== a) {
        burstFor = a;
        for (let k = 0; k < 40; k++) spawnSpark(a.x, 0, a.z, true);
      }
      state.shake = Math.min(1, state.shake + dt * 0.7);
    } else {
      laser.visible = false; mineGlow.intensity = 0;
      mineFlash.material.opacity = 0;
      burstFor = null;
    }
    for (let i = 0; i < SPARKS; i++) {
      const p = sparks[i];
      if (p.life > 0) {
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 6 * dt;
      }
      sparkPos[i * 3] = p.x; sparkPos[i * 3 + 1] = p.y; sparkPos[i * 3 + 2] = p.z;
      sparkCol[i * 3] = p.cr; sparkCol[i * 3 + 1] = p.cg; sparkCol[i * 3 + 2] = p.cb;
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
    // sonar pings while scanning: a bright ring plus a fainter echo ring leave
    // the ship and wash over the planet
    if (state.scanTarget && state.scanActive) {
      sonarTimer -= dt;
      if (sonarTimer <= 0) {
        sonarTimer = 0.28;
        for (let k = 0; k < 2; k++) {
          const slot = sonarPool[sonarCursor]; sonarCursor = (sonarCursor + 1) % sonarPool.length;
          slot.t = k === 0 ? 0 : -0.18; // echo ring trails the first by 0.2s
          slot.from.set(s.x, 1.5, s.z); slot.to.set(state.scanTarget.x, 0, state.scanTarget.z);
          slot.target = state.scanTarget; slot.mesh.visible = true;
        }
      }
    }
    for (const slot of sonarPool) {
      if (slot.t >= 1) { slot.mesh.visible = false; continue; }
      slot.t = Math.min(1, slot.t + dt / 1.1);
      if (slot.t < 0) { slot.mesh.visible = false; continue; }
      slot.mesh.position.copy(slot.from).lerp(slot.to, slot.t);
      slot.mesh.lookAt(slot.to.x, 0, slot.to.z);
      const rr = 3 + slot.t * (slot.target ? slot.target.size * 1.3 : 30);
      slot.mesh.scale.set(rr, rr, 1);
      slot.mesh.material.opacity = 0.85 * (1 - slot.t);
    }
    // chase camera: behind and above the ship, eased; trauma shake on boost/mining.
    // camSide rotates the chase offset around the ship so a staged shot can show
    // the 3/4 view (canopy + hull detail) instead of a flat rear view.
    // On the title screen the camera sits beyond the ship from VESKAR and looks
    // at the planet, so the orbiting ship hangs in the foreground.
    const back = new THREE.Vector3(-Math.cos(s.heading), 0, Math.sin(s.heading));
    const ca = Math.cos(camSide), sa = Math.sin(camSide);
    const backR = new THREE.Vector3(back.x * ca + back.z * sa, 0, -back.x * sa + back.z * ca);
    let want, look;
    if (state.screen === SCREEN_TITLE) {
      const v = state.worlds[0];
      const away = new THREE.Vector3(s.x - v.x, 0, s.z - v.z).normalize();
      want = new THREE.Vector3(s.x + away.x * camDist, camHeight, s.z + away.z * camDist);
      // aim above the planet so the ship sits BELOW the title card (the card
      // is centred — a dead-centre aim hides the ship behind it)
      look = new THREE.Vector3(v.x, 30, v.z);
    } else {
      want = new THREE.Vector3(s.x + backR.x * camDist, camHeight, s.z + backR.z * camDist);
      look = new THREE.Vector3(s.x + Math.cos(s.heading) * 16, 0, s.z - Math.sin(s.heading) * 16);
    }
    if (camSnap) camera.position.copy(want);
    else camera.position.lerp(want, 1 - Math.exp(-dt * 3.2));
    const shakeAmp = state.shake * 0.9;
    camera.position.x += (Math.random() - 0.5) * shakeAmp;
    camera.position.y += (Math.random() - 0.5) * shakeAmp * 0.6;
    camera.lookAt(look);
    // warp flash -> hyperspace tunnel; boost -> speed lines + FOV punch.
    // Warp stretches the star streaks long (2.6x) and fast (260 u/s) and
    // widens the FOV to 92 — the jump reads as hyperspace, not just boost.
    if (state.flash === 'warp') { warpFxT = 0.9; state.flash = ''; }
    if (warpFxT > 0) warpFxT -= dt;
    const speeding = state.boosting || warpFxT > 0;
    const fovTarget = warpFxT > 0 ? 92 : state.boosting ? 74 : 62;
    if (Math.abs(camera.fov - fovTarget) > 0.2) {
      camera.fov += (fovTarget - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    streakMat.opacity += ((speeding ? (warpFxT > 0 ? 1 : 0.75) : 0) - streakMat.opacity) * Math.min(1, dt * 5);
    if (streakMat.opacity > 0.02) {
      const fx = Math.cos(s.heading), fz = -Math.sin(s.heading);
      const rx = Math.sin(s.heading), rz = Math.cos(s.heading);
      const flow = (warpFxT > 0 ? 260 : 90) * dt;
      const warpLen = warpFxT > 0 ? 2.6 : 1;
      for (let i = 0; i < STREAKS; i++) {
        const d = streakData[i];
        d.d -= flow;
        if (d.d < -12) respawnStreak(d, 30);
        const cx = s.x + fx * d.d + rx * Math.cos(d.a) * d.r;
        const cz = s.z + fz * d.d + rz * Math.cos(d.a) * d.r;
        const cy = 1.5 + Math.sin(d.a) * d.r * 0.7;
        streakPos[i * 6] = cx; streakPos[i * 6 + 1] = cy; streakPos[i * 6 + 2] = cz;
        streakPos[i * 6 + 3] = cx - fx * d.len * warpLen; streakPos[i * 6 + 4] = cy; streakPos[i * 6 + 5] = cz - fz * d.len * warpLen;
      }
      streakGeo.attributes.position.needsUpdate = true;
    }
    sun.position.set(s.x + 120, 160, s.z + 220);
    sun.target.position.set(s.x, 0, s.z);
    scene.add(sun.target);
    // lens flare: swells through the warp tunnel, faint shimmer while boosting
    {
      const flareTarget = warpFxT > 0 ? 0.85 : state.boosting ? 0.3 : 0;
      warpFlare.material.opacity += (flareTarget - warpFlare.material.opacity) * Math.min(1, dt * 5);
      const fs = warpFxT > 0 ? 22 + (0.9 - warpFxT) * 14 : state.boosting ? 7 : 1;
      warpFlare.scale.set(fs, fs, 1);
    }
    // bloom path: scene -> HDR target -> bright-pass -> 2x separable blur ->
    // ACES + sRGB composite to screen. Falls back to a direct render if the
    // targets could not be allocated (bloom.ok === false).
    if (bloom.ok && rtScene) {
      renderer.setRenderTarget(rtScene);
      renderer.render(scene, camera);
      drawCalls = renderer.info.render.calls;
      triangles = renderer.info.render.triangles;
      renderer.setRenderTarget(rtBright);
      quadMesh.material = brightMat;
      brightMat.uniforms.tDiffuse.value = rtScene.texture;
      renderer.render(quadScene, quadCam);
      blurPass(rtBright, rtBlurA, 1, 0);
      blurPass(rtBlurA, rtBlurB, 0, 1);
      renderer.setRenderTarget(null);
      quadMesh.material = compositeMat;
      compositeMat.uniforms.tScene.value = rtScene.texture;
      compositeMat.uniforms.tBloom.value = rtBlurB.texture;
      renderer.render(quadScene, quadCam);
    } else {
      renderer.render(scene, camera);
      drawCalls = renderer.info.render.calls;
      triangles = renderer.info.render.triangles;
    }
    updateHud();
    setOverlay();
  }

  return {
    renderFrame, resize, camera, raw: renderer,
    setCamDist(d, h) { camDist = d; camHeight = h; },
    setCamSide(a) { camSide = a; },
    setCamSnap(v) { camSnap = v; },
    setSun(x, y, z, sc) { sunSprite.position.set(x, y, z); if (sc) sunSprite.scale.set(sc, sc, 1); },
    // juice diagnostics for the automated playtest (counts, not visuals)
    getJuice() {
      let sonar = 0; for (const slot of sonarPool) if (slot.t < 1 && slot.t >= 0) sonar++;
      let spark = 0; for (const p of sparks) if (p.life > 0) spark++;
      let clouds = 0; for (const g of planetGroups) if (g.userData.cloud) clouds++;
      const wp = $('waypoint');
      return {
        sonarRings: sonar, sparksAlive: spark, streakOpacity: +streakMat.opacity.toFixed(2),
        fov: Math.round(camera.fov), boosting: !!state.boosting, warpFxT: +warpFxT.toFixed(2),
        bloom: bloom.ok, calls: drawCalls, tris: triangles, dust: DUST, clouds,
        asteroidDrawCalls: rockInstanced.length, sparkColors: !!sparkGeo.attributes.color,
        meteors: state.meteors.filter((m) => m.life > 0).length,
        danger: state.danger ? state.danger.level : 'none',
        waypoint: wp && wp.style.display !== 'none'
          ? { target: wp.dataset.target || '', dist: +(wp.dataset.dist || 0), edge: wp.classList.contains('edge') }
          : null,
      };
    },
  };
}
