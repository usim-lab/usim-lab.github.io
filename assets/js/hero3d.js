/* ================================================================
   NEEL Lab · home hero 3D stage                          hero3d.js
   ----------------------------------------------------------------
   "AI에서 원자로, 원자에서 미래로" — one closed loop on a ring:
     01 AI design → 02 atom by atom → 03 semiconductor
     → 04 catalysis → 05 energy storage → (data) back to AI.
   app.js renders the hero (copy, captions, chapter buttons) and loads
   this module on the home page only. The module drives the scene, the
   chapter timer and the floating labels. Without WebGL the chapters
   still cycle (CSS fallback art). three.js r170 (MIT) is in ./vendor.
   ================================================================ */
import * as THREE from "./vendor/three.r170.module.min.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.r170.js";

const V3 = THREE.Vector3;
const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeBack = (t) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const C = { cyan: 0x64d2ff, blue: 0x0a84ff, indigo: 0x5e5ce6, purple: 0xbf5af2, pink: 0xff2d55, orange: 0xff9f0a, green: 0x30d158, gold: 0xffd60a, red: 0xff453a, white: 0xffffff };
const ACC = [C.cyan, C.purple, C.blue, C.green, C.pink];
const DUR = [10, 8.5, 8, 9, 8.5];           // seconds per chapter (chapter 1 includes the overview fly-in)
const BG = 0x060913;
const RING_R = 9;
const ANG = [270, 198, 126, 54, -18].map((d) => (d * Math.PI) / 180);

const TXT = {
  ko: { ov: ["AI 설계", "원자 합성", "반도체", "촉매", "에너지 저장"], ai1: "머신러닝 · DFT", ai2: "후보 구조 스크리닝", at1: "원자 단위 조립", at2: "단일원자 촉매", se1: "양자점 · 광전극", se2: "실리콘 웨이퍼", ca1: "H₂O → H₂", ca2: "CO₂ → CO", ca3: "N₂ → NH₃", ba1: "충전", ba1d: "방전", ba2: "이온 셔틀", play: "재생", pause: "일시정지" },
  en: { ov: ["AI design", "Atoms", "Chips", "Catalysis", "Storage"], ai1: "Machine learning · DFT", ai2: "Screening candidates", at1: "Atom-by-atom assembly", at2: "Single-atom sites", se1: "Quantum dots · photoelectrodes", se2: "Silicon wafer", ca1: "H₂O → H₂", ca2: "CO₂ → CO", ca3: "N₂ → NH₃", ba1: "Charging", ba1d: "Discharging", ba2: "Ion shuttle", play: "Play", pause: "Pause" },
};

/* ---------- small helpers ---------- */
const SPHERE = new THREE.SphereGeometry(1, 22, 14);
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _sv = new V3(), _pv = new V3(), _col = new THREE.Color(), _v = new V3(), _sph = new THREE.Spherical();
const Y_AXIS = new V3(0, 1, 0);
function inst(mesh, i, x, y, z, s) { _pv.set(x, y, z); _sv.set(s, s, s); _q.set(0, 0, 0, 1); _m4.compose(_pv, _q, _sv); mesh.setMatrixAt(i, _m4); }
function instCol(mesh, i, hex, k = 1) { _col.setHex(hex).multiplyScalar(k); mesh.setColorAt(i, _col); }
const srgb = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];   // for the raw point shader
const lin = (h) => { _col.setHex(h); return [_col.r, _col.g, _col.b]; };                    // for three's colour-managed materials
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const additive = (m) => { m.transparent = true; m.depthWrite = false; m.blending = THREE.AdditiveBlending; return m; };
const cssHex = (h) => "#" + h.toString(16).padStart(6, "0");
function lineSeg(pos, col, opacity) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  return new THREE.LineSegments(geo, additive(new THREE.LineBasicMaterial({ vertexColors: true, opacity })));
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* soft additive point sprites with per-point colour, size (world units) and alpha */
function makeKit() {
  const mats = [], fade = { value: new THREE.Vector2(30, 60) };
  const glow = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.14, "rgba(255,255,255,.82)"); r.addColorStop(0.38, "rgba(255,255,255,.22)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  });
  const ring = canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 36, 64, 64, 60);
    r.addColorStop(0, "rgba(255,255,255,0)"); r.addColorStop(0.55, "rgba(255,255,255,.06)"); r.addColorStop(0.86, "rgba(255,255,255,.85)"); r.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    const h = g.createRadialGradient(48, 46, 0, 48, 46, 16); h.addColorStop(0, "rgba(255,255,255,.75)"); h.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = h; g.fillRect(24, 22, 50, 50);
  });
  function material(map) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uScale: { value: 600 }, uFade: fade },
      vertexShader: `attribute float aSize; attribute float aAlpha; attribute vec3 aColor; uniform float uScale; uniform vec2 uFade; varying vec3 vC; varying float vA;
        void main(){ vC=aColor; vec4 mv=modelViewMatrix*vec4(position,1.0); float d=max(-mv.z,0.05);
          vA=aAlpha*(1.0-0.85*smoothstep(uFade.x,uFade.y,d)); gl_Position=projectionMatrix*mv; gl_PointSize=vA>0.002?aSize*uScale/d:0.0; }`,
      fragmentShader: `uniform sampler2D uMap; varying vec3 vC; varying float vA;
        void main(){ vec4 t=texture2D(uMap,gl_PointCoord); float a=t.a*vA; if(a<0.004) discard; gl_FragColor=vec4(vC*t.rgb,a); }`,
    });
    additive(m); mats.push(m); return m;
  }
  function points(n, map = glow, xray = false) {
    const g = new THREE.BufferGeometry();
    const P = new Float32Array(n * 3), Cc = new Float32Array(n * 3), S = new Float32Array(n), A = new Float32Array(n);
    const mk = (arr, k) => new THREE.BufferAttribute(arr, k).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("position", mk(P, 3)); g.setAttribute("aColor", mk(Cc, 3)); g.setAttribute("aSize", mk(S, 1)); g.setAttribute("aAlpha", mk(A, 1));
    const mat = material(map); if (xray) { mat.depthTest = false; }
    const obj = new THREE.Points(g, mat); obj.frustumCulled = false; if (xray) obj.renderOrder = 5;
    return {
      obj, n, P, S, A,
      set(i, x, y, z) { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; },
      col(i, c, k = 1) { Cc[i * 3] = c[0] * k; Cc[i * 3 + 1] = c[1] * k; Cc[i * 3 + 2] = c[2] * k; },
      flush() { for (const k in g.attributes) g.attributes[k].needsUpdate = true; },
    };
  }
  return { glow, ring, points, mats, fade };
}

/* ---------- shared pedestal under every station ---------- */
function pedestal(accent, U) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.95, 0.22, 72), new THREE.MeshStandardMaterial({ color: 0x0b1020, metalness: 0.8, roughness: 0.3 }));
  base.position.y = 0.11; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.77, 0.022, 8, 160), new THREE.MeshBasicMaterial({ color: accent }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.222; g.add(ring);
  const c = srgb(accent);
  const top = new THREE.Mesh(new THREE.CircleGeometry(2.7, 96), additive(new THREE.ShaderMaterial({
    uniforms: { uTime: U, uCol: { value: new V3(c[0], c[1], c[2]) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uCol; varying vec2 vUv;
      void main(){ vec2 p=vUv*2.0-1.0; float r=length(p); float a=atan(p.y,p.x);
        float rings=1.0-smoothstep(0.0,0.035,abs(fract(r*7.0-uTime*0.18)-0.5)-0.44);
        float sweep=pow(max(0.0,cos(a-uTime*0.8)),28.0)*smoothstep(1.0,0.15,r);
        float rim=smoothstep(0.9,0.99,r);
        float v=(rings*0.1+sweep*0.28+rim*0.36+(1.0-r)*0.12)*(1.0-smoothstep(0.985,1.0,r));
        gl_FragColor=vec4(uCol,v); }`,
  })));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.226; g.add(top);
  return g;
}

/* ================================================================
   STATION 01 · AI design — neural core, signals, candidate lattices
   ================================================================ */
function candidates() {
  const s = 0.38, R = rng(5), A = srgb(C.gold), B = srgb(C.cyan), O = srgb(C.pink), M = srgb(0xb9c6ff);
  const P = (x, y, z, c) => ({ p: new V3(x * s, y * s, z * s), c, a: 1 });
  const am = []; for (let i = 0; i < 20; i++) am.push(P((R() - 0.5) * 2.1, (R() - 0.5) * 2.1, (R() - 0.5) * 2.1, M));
  const sc = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) sc.push(P(i, j, k, (i + j + k) & 1 ? B : M));
  const hx = []; for (let l = -1; l <= 1; l++) { hx.push(P(0, l, 0, l ? M : A)); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + (l === 0 ? Math.PI / 6 : 0); hx.push(P(Math.cos(a), l, Math.sin(a), l === 0 ? A : M)); } }
  const corners = (c) => { const r = []; for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) r.push(P(i, j, k, c)); return r; };
  const faces = (c) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => P(v[0], v[1], v[2], c));
  const out = [am, sc, hx, corners(B).concat(faces(M)), corners(A).concat([P(0, 0, 0, B)], faces(O))];
  out.forEach((L) => { while (L.length < 27) L.push({ p: new V3(), c: M, a: 0 }); });
  return out;
}
function stAI(K) {
  const g = new THREE.Group(), R = rng(11), core = new V3(0, 1.8, 0);
  // core shell: a Fibonacci sphere of points with a scanning band
  const N = 760, shell = K.points(N), sy = new Float32Array(N), cA = srgb(C.indigo), cB = srgb(C.cyan);
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
    shell.set(i, Math.cos(th) * r * 1.45, y * 1.45, Math.sin(th) * r * 1.45); sy[i] = y * 1.45;
    shell.S[i] = 0.055; shell.col(i, mix3(cA, cB, (y + 1) / 2));
  }
  const shellG = new THREE.Group(); shellG.position.copy(core); shellG.add(shell.obj); g.add(shellG);
  const ringA = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.008, 6, 220), additive(new THREE.MeshBasicMaterial({ color: C.cyan, opacity: 0.75 })));
  const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.84, 0.006, 6, 220), additive(new THREE.MeshBasicMaterial({ color: C.purple, opacity: 0.6 })));
  ringA.position.copy(core); ringB.position.copy(core); g.add(ringA, ringB);
  const haze = K.points(1); haze.set(0, core.x, core.y, core.z); haze.S[0] = 3.4; haze.A[0] = 0.2; haze.col(0, srgb(C.indigo)); haze.flush(); g.add(haze.obj);

  // neural network inside the core
  const L = [5, 8, 8, 5], LX = [-0.95, -0.32, 0.32, 0.95], LR = [0.42, 0.74, 0.74, 0.42];
  const nodes = [], layer = L.map(() => []);
  L.forEach((n, l) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + l * 0.5; layer[l].push(nodes.length); nodes.push({ l, p: new V3(LX[l], core.y + Math.cos(a) * LR[l], Math.sin(a) * LR[l]), heat: 0 }); } });
  const nodeMesh = new THREE.InstancedMesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0xffffff }), nodes.length);
  nodes.forEach((n, i) => { inst(nodeMesh, i, n.p.x, n.p.y, n.p.z, 0.045); instCol(nodeMesh, i, n.l % 3 ? C.cyan : C.white); });
  g.add(nodeMesh);
  const nodeGlow = K.points(nodes.length); nodes.forEach((n, i) => nodeGlow.set(i, n.p.x, n.p.y, n.p.z)); g.add(nodeGlow.obj);
  const ep = [], ec = [];
  for (let l = 0; l < 3; l++) for (const a of layer[l]) for (const b of layer[l + 1]) { const A = nodes[a].p, B = nodes[b].p; ep.push(A.x, A.y, A.z, B.x, B.y, B.z); ec.push(...lin(C.cyan), ...lin(C.indigo)); }
  g.add(lineSeg(ep, ec, 0.28));

  // candidate lattice hologram (the model's proposals; the last one is "selected")
  const holoC = new V3(2.05, 1.2, 0.55);
  const holo = new THREE.Group(); holo.position.copy(holoC); g.add(holo);
  const cubeMat = additive(new THREE.LineBasicMaterial({ color: C.cyan, opacity: 0.75 }));
  holo.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.9, 0.9)), cubeMat));
  const CAND = candidates(), NA = 27, hat = K.points(NA); holo.add(hat.obj);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.06, 0.5, 40, 1, true), additive(new THREE.MeshBasicMaterial({ color: C.cyan, opacity: 0.1, side: THREE.DoubleSide })));
  beam.position.set(holoC.x, 0.48, holoC.z); g.add(beam);
  const SLOT = [1.1, 1.1, 1.1, 1.1, 2.3], CYC = SLOT.reduce((a, b) => a + b, 0);

  // signals: data in from the left → through the layers → out to the hologram
  const NP = 38, pulses = K.points(NP), PQ = [], PC = [srgb(0xe8f6ff), srgb(C.cyan), srgb(C.gold)];
  const spawn = (q, delay) => {
    const n = layer[0][Math.floor(R() * L[0])]; q.ph = 0; q.from = q.from || new V3(); q.to = q.to || new V3();
    q.from.set(-2.55, core.y + (R() - 0.5) * 1.8, (R() - 0.5) * 1.6); q.to.copy(nodes[n].p); q.node = n; q.t = -delay; q.sp = 0.7 + R() * 0.4;
  };
  for (let i = 0; i < NP; i++) { const q = {}; spawn(q, R() * 3); PQ.push(q); }
  let flash = 0;
  function stepPulse(q, dt) {
    q.t += dt * q.sp; if (q.t < 1) return;
    if (q.ph < 2) {
      const n = nodes[q.node]; n.heat = 1;
      if (n.l === 3) { q.ph = 2; q.from.copy(n.p); q.to.copy(holoC); q.t = 0; q.sp = 0.95; return; }
      const nx = layer[n.l + 1][Math.floor(R() * L[n.l + 1])]; q.ph = 1; q.from.copy(n.p); q.to.copy(nodes[nx].p); q.node = nx; q.t = 0; q.sp = 1.6 + R() * 0.9; return;
    }
    flash = 1; spawn(q, R() * 0.8);
  }

  return {
    group: g, accent: C.cyan, target: new V3(0.15, 1.65, 0), view: [0.34, 0.36, 1], r: 2.95,
    labels: [{ k: "ai1", p: new V3(0, 3.55, 0), c: C.cyan }, { k: "ai2", p: holoC.clone().add(new V3(0, 0.78, 0)), c: C.gold }],
    update(time, dt) {
      shellG.rotation.y += dt * 0.15;
      const scan = Math.sin(time * 0.8) * 1.3;
      for (let i = 0; i < N; i++) { const d = (sy[i] - scan) / 0.2; shell.A[i] = 0.15 + 0.75 * Math.exp(-d * d); }
      ringA.rotation.set(time * 0.4, time * 0.23, 0); ringB.rotation.set(-time * 0.27, 0.6, time * 0.31);
      for (let i = 0; i < NP; i++) {
        const q = PQ[i]; stepPulse(q, dt);
        const t = clamp(q.t, 0, 1), e = q.ph === 1 ? t : easeIO(t);
        _v.lerpVectors(q.from, q.to, e); if (q.ph === 2) _v.y += Math.sin(t * Math.PI) * 0.35;
        pulses.set(i, _v.x, _v.y, _v.z); pulses.S[i] = q.ph === 2 ? 0.22 : 0.15; pulses.A[i] = q.t < 0 ? 0 : q.ph === 0 ? sstep(0, 0.3, t) : 1; pulses.col(i, PC[q.ph]);
      }
      const cy = srgb(C.cyan);
      nodes.forEach((n, i) => { n.heat = Math.max(0, n.heat - dt * 2.4); nodeGlow.S[i] = 0.2 + n.heat * 0.36; nodeGlow.A[i] = 0.3 + n.heat * 0.7; nodeGlow.col(i, mix3(cy, [1, 1, 1], n.heat * 0.6)); });
      // hologram morph
      let tt = time % CYC, k = 0; while (k < 4 && tt > SLOT[k]) { tt -= SLOT[k]; k++; }
      const prev = CAND[(k + 4) % 5], cur = CAND[k], m = sstep(0, 0.45, tt);
      const sel = k === 4 ? sstep(0.3, 0.7, tt) * (1 - sstep(SLOT[4] - 0.3, SLOT[4], tt)) : 0;
      flash = Math.max(0, flash - dt * 3);
      for (let i = 0; i < NA; i++) {
        const a = prev[i], b = cur[i]; _v.lerpVectors(a.p, b.p, m); hat.set(i, _v.x, _v.y, _v.z);
        hat.col(i, mix3(a.c, b.c, m)); hat.A[i] = lerp(a.a, b.a, m) * (0.85 + 0.15 * flash); hat.S[i] = 0.2 + sel * 0.08;
      }
      cubeMat.color.setHex(C.cyan).lerp(_col.setHex(C.gold), sel); cubeMat.opacity = 0.55 + 0.45 * sel;
      holo.rotation.y = time * 0.6; holo.rotation.x = 0.35 + Math.sin(time * 0.5) * 0.15;
      beam.material.opacity = 0.07 + 0.08 * sel + 0.04 * flash;
      shell.flush(); pulses.flush(); nodeGlow.flush(); hat.flush();
    },
  };
}

/* ================================================================
   STATION 02 · atom by atom — fcc nanocluster on graphene + SACs
   ================================================================ */
function stAtoms(K) {
  const g = new THREE.Group(), R = rng(21), y0 = 0.42;
  // graphene sheet (honeycomb), fading at the rim
  const b = 0.17, RAD = 2.4, ax = Math.sqrt(3) * b;
  const Ap = (n, m) => [n * ax + m * ax * 0.5, m * 1.5 * b];
  const pos = [], col = [], sites = [], cc = lin(C.cyan);
  for (let n = -22; n <= 22; n++) for (let m = -18; m <= 18; m++) {
    const A = Ap(n, m), B = [A[0], A[1] + b];
    for (const P of [A, Ap(n, m + 1), Ap(n - 1, m + 1)]) {
      const r = Math.hypot((P[0] + B[0]) / 2, (P[1] + B[1]) / 2); if (r > RAD) continue;
      const f = 0.9 * (1 - sstep(RAD * 0.45, RAD, r));
      pos.push(P[0], y0, P[1], B[0], y0, B[1]); col.push(cc[0] * f, cc[1] * f, cc[2] * f, cc[0] * f, cc[1] * f, cc[2] * f);
    }
    const r = Math.hypot(A[0], A[1]); if (r > 1.3 && r < 2.0) sites.push(A);
  }
  g.add(lineSeg(pos, col, 0.62));
  // single-atom sites on the sheet
  const dop = [];
  for (let tries = 0; tries < 600 && dop.length < 9; tries++) { const s = sites[Math.floor(R() * sites.length)]; if (dop.every((d) => Math.hypot(d[0] - s[0], d[1] - s[1]) > 0.75)) dop.push(s); }
  const dopMesh = new THREE.InstancedMesh(SPHERE, new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.9, roughness: 0.2, emissive: 0x5a3c00 }), dop.length);
  dop.forEach((d, i) => inst(dopMesh, i, d[0], y0 + 0.04, d[1], 0.075)); g.add(dopMesh);
  const dopF = dop.reduce((m, d) => (d[1] + 0.35 * d[0] > m[1] + 0.35 * m[0] ? d : m), dop[0]); // the one nearest the viewer
  const dopGlow = K.points(dop.length); dop.forEach((d, i) => { dopGlow.set(i, d[0], y0 + 0.05, d[1]); dopGlow.col(i, srgb(C.gold)); dopGlow.S[i] = 0.42; }); g.add(dopGlow.obj);

  // cuboctahedral fcc cluster, 3 shells = 147 atoms, assembled shell by shell
  const CC = new V3(0, 1.62, 0), s = 0.212, atoms = [];
  for (let x = -3; x <= 3; x++) for (let y = -3; y <= 3; y++) for (let z = -3; z <= 3; z++) {
    if ((x + y + z) & 1) continue;
    const sum = Math.abs(x) + Math.abs(y) + Math.abs(z), mx = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    if (sum > 6 || mx > 3) continue;
    atoms.push({ site: new V3(x * s, y * s, z * s), shell: Math.max(Math.ceil(sum / 2), mx), from: new V3(), delay: 0, dope: false });
  }
  atoms.forEach((a) => {
    const d = new V3(R() - 0.5, R() * 0.9 - 0.25, R() - 0.5).normalize();
    a.from.copy(d.multiplyScalar(2.6 + R() * 1.7)); a.delay = 1.2 + a.shell * 0.42 + R() * 0.32; a.dope = a.shell === 3 && R() < 0.2;
  });
  const clG = new THREE.Group(); clG.position.copy(CC); g.add(clG);
  const clMesh = new THREE.InstancedMesh(SPHERE, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.6, roughness: 0.26 }), atoms.length);
  atoms.forEach((a, i) => instCol(clMesh, i, a.dope ? C.purple : a.shell < 3 ? 0x9fb0d8 : 0xe3e8f4));
  clG.add(clMesh);
  const clGlow = K.points(atoms.length); clG.add(clGlow.obj);
  let bt = 99;
  // scanning probe tip + beam: "atomic precision"
  const metal = new THREE.MeshStandardMaterial({ color: 0xd8dde8, metalness: 1, roughness: 0.16 });
  const tip = new THREE.Group(); g.add(tip);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 28), metal); cone.rotation.x = Math.PI; tip.add(cone);
  const hold = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.14, 28), metal); hold.position.y = 0.29; tip.add(hold);
  const beamM = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8, 1, true), additive(new THREE.MeshBasicMaterial({ color: C.purple, opacity: 0.85 })));
  g.add(beamM);
  const spot = K.points(1); g.add(spot.obj);
  const PU = srgb(C.purple), PW = srgb(0xd9d2ff), GO = srgb(C.gold);

  return {
    group: g, accent: C.purple, target: new V3(0, 1.55, 0), view: [0.3, 0.42, 1], r: 2.7,
    labels: [{ k: "at1", p: new V3(0.95, 3.2, 0.2), c: C.purple }, { k: "at2", p: new V3(dopF[0], y0 + 0.34, dopF[1]), c: C.gold }],
    enter() { bt = 0; },
    update(time, dt) {
      bt += dt; clG.rotation.y += dt * 0.25;
      for (let i = 0; i < atoms.length; i++) {
        const a = atoms[i], p = clamp((bt - a.delay) / 0.85, 0, 1);
        if (p <= 0) { inst(clMesh, i, 0, 0, 0, 0); clGlow.A[i] = 0; continue; }
        _v.lerpVectors(a.from, a.site, easeBack(p));
        inst(clMesh, i, _v.x, _v.y, _v.z, 0.135 * (0.35 + 0.65 * easeOut(p))); clGlow.set(i, _v.x, _v.y, _v.z);
        const land = bt - a.delay - 0.85;
        let al = p < 1 ? 0.75 * (1 - p) + 0.25 : land < 0.45 ? 1 - land / 0.45 : 0;
        if (a.dope) al = Math.max(al, 0.42 + 0.3 * Math.sin(time * 3 + i));
        clGlow.A[i] = al; clGlow.S[i] = p < 1 ? 0.5 : 0.4; clGlow.col(i, a.dope ? PU : PW);
      }
      clMesh.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < dop.length; i++) dopGlow.A[i] = 0.5 + 0.4 * Math.sin(time * 2.2 + i * 1.7);
      const tx = Math.sin(time * 0.7) * 0.55, tz = Math.sin(time * 1.13) * 0.4, ty = 3.05;
      tip.position.set(tx, ty, tz);
      const built = sstep(2.4, 3.4, bt), surf = CC.y + Math.sqrt(Math.max(0, 1.0 - tx * tx - tz * tz)) * (0.3 + 0.7 * built);
      const len = Math.max(0.01, ty - 0.23 - surf);
      beamM.scale.set(1, len, 1); beamM.position.set(tx, surf + len / 2, tz); beamM.material.opacity = 0.45 + 0.35 * Math.abs(Math.sin(time * 9) * Math.sin(time * 5.3));
      spot.set(0, tx, surf, tz); spot.S[0] = 0.6; spot.A[0] = 0.85; spot.col(0, PU);
      clGlow.flush(); dopGlow.flush(); spot.flush();
      void GO;
    },
  };
}

/* ================================================================
   STATION 03 · semiconductor — Si wafer, chip, QDs, photons, e⁻
   ================================================================ */
function stSemi(K) {
  const g = new THREE.Group(), R = rng(31);
  // silicon wafer (iridescent) behind the chip
  const wTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = "#8d94a6"; x.fillRect(0, 0, w, h);
    const n = 22, cs = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (Math.hypot((i + 0.5) * cs - w / 2, (j + 0.5) * cs - h / 2) > w * 0.46) continue;
      x.fillStyle = (i + j) % 2 ? "#bcc3d3" : "#b0b8ca"; x.fillRect(i * cs + 1.5, j * cs + 1.5, cs - 3, cs - 3);
      x.fillStyle = "rgba(60,70,95,.5)"; x.fillRect(i * cs + cs * 0.28, j * cs + cs * 0.28, cs * 0.44, cs * 0.44);
    }
  });
  const wafer = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.045, 120), new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: wTex, metalness: 0.85, roughness: 0.2, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [260, 820], clearcoat: 0.6 }));
  const waferG = new THREE.Group(); waferG.position.set(0, 2.1, -1.2); waferG.rotation.x = -0.16; wafer.rotation.x = Math.PI / 2; waferG.add(wafer); g.add(waferG);

  // circuit traces (Manhattan polylines in die texture space, y down)
  const traces = [];
  for (let k = 0; k < 28; k++) {
    let u = 0.5 + (R() - 0.5) * 0.28, v = 0.5 + (R() - 0.5) * 0.28; const pl = [[u, v]]; let dir = Math.floor(R() * 4);
    const steps = 4 + Math.floor(R() * 3);
    for (let s = 0; s < steps; s++) { const L = 0.05 + R() * 0.16; u = clamp(u + [1, 0, -1, 0][dir] * L, 0.06, 0.94); v = clamp(v + [0, 1, 0, -1][dir] * L, 0.06, 0.94); pl.push([u, v]); dir = (dir + (R() < 0.5 ? 1 : 3)) % 4; }
    traces.push(pl);
  }
  const cTex = canvasTex(1024, 1024, (x, w, h) => {
    x.fillStyle = "#000"; x.fillRect(0, 0, w, h);
    x.strokeStyle = "rgba(64,150,255,.16)"; x.lineWidth = 1;
    for (let i = 0; i <= 32; i++) { x.beginPath(); x.moveTo((i / 32) * w, 0); x.lineTo((i / 32) * w, h); x.stroke(); x.beginPath(); x.moveTo(0, (i / 32) * h); x.lineTo(w, (i / 32) * h); x.stroke(); }
    x.lineCap = "round"; x.lineJoin = "round"; x.shadowColor = "#64d2ff"; x.shadowBlur = 10; x.strokeStyle = "#2f9bff"; x.lineWidth = 5;
    traces.forEach((pl) => { x.beginPath(); pl.forEach(([u, v], i) => (i ? x.lineTo(u * w, v * h) : x.moveTo(u * w, v * h))); x.stroke(); });
    x.fillStyle = "#8fd8ff"; traces.forEach((pl) => { const [u, v] = pl[pl.length - 1]; x.fillRect(u * w - 9, v * h - 9, 18, 18); });
    x.shadowBlur = 18; x.strokeStyle = "#64d2ff"; x.lineWidth = 6; x.strokeRect(w * 0.34, h * 0.34, w * 0.32, h * 0.32);
  });
  const chip = new THREE.Group(); chip.position.set(0, 1.35, 0.6); chip.rotation.x = 0.8; g.add(chip);
  chip.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.1, 1.8), new THREE.MeshStandardMaterial({ color: 0x141a26, metalness: 0.4, roughness: 0.45 })));
  const dieMat = new THREE.MeshPhysicalMaterial({ color: 0x1b2442, metalness: 0.6, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15, emissive: 0xffffff, emissiveMap: cTex, emissiveIntensity: 1 });
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 1.2), dieMat); die.position.y = 0.085; chip.add(die);
  const DT = 0.12; // die top (chip local)
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.035, 0.26), new THREE.MeshStandardMaterial({ color: 0xf2c46b, metalness: 1, roughness: 0.22 }), 40);
  let pi = 0;
  for (let side = 0; side < 4; side++) for (let k = 0; k < 10; k++) {
    const t = -0.765 + k * 0.17, rot = (side * Math.PI) / 2, z = 1.0;
    _pv.set(t * Math.cos(rot) + z * Math.sin(rot), -0.03, -t * Math.sin(rot) + z * Math.cos(rot));
    _q.setFromAxisAngle(Y_AXIS, rot); _m4.compose(_pv, _q, _sv.set(1, 1, 1)); pins.setMatrixAt(pi++, _m4);
  }
  chip.add(pins);
  // electrons running along the traces
  const TR = traces.map((pl) => { const seg = []; let L = 0; for (let i = 1; i < pl.length; i++) { const d = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); seg.push(d); L += d; } return { pl, seg, L }; });
  const uv = [0, 0];
  const at = (T, s) => { let i = 0; while (i < T.seg.length - 1 && s > T.seg[i]) { s -= T.seg[i]; i++; } const f = T.seg[i] ? clamp(s / T.seg[i], 0, 1) : 0; const a = T.pl[i], b = T.pl[i + 1]; uv[0] = lerp(a[0], b[0], f); uv[1] = lerp(a[1], b[1], f); };
  const NE = 34, el = K.points(NE); chip.add(el.obj);
  const EQ = []; for (let i = 0; i < NE; i++) EQ.push({ k: Math.floor(R() * TR.length), s: -R() * 2, sp: 0.35 + R() * 0.3 });
  // quantum dots: size sets colour (small → blue, large → red)
  const qd = [], QN = 9;
  for (let i = 0; i < QN; i++) for (let j = 0; j < QN; j++) {
    const u = 0.37 + (i / (QN - 1)) * 0.26, v = 0.37 + (j / (QN - 1)) * 0.26, r = Math.hypot(u - 0.5, v - 0.5) / 0.184;
    qd.push({ x: (u - 0.5) * 1.2, z: (v - 0.5) * 1.2, c: r < 0.45 ? C.blue : r < 0.8 ? C.green : C.red, heat: 0, ph: R() * TAU, sz: r < 0.45 ? 0.026 : r < 0.8 ? 0.031 : 0.036 });
  }
  const qdMesh = new THREE.InstancedMesh(SPHERE, new THREE.MeshBasicMaterial({ color: 0xffffff }), qd.length);
  qd.forEach((q, i) => { inst(qdMesh, i, q.x, DT + 0.03, q.z, q.sz); instCol(qdMesh, i, q.c, 0.9); }); chip.add(qdMesh);
  const qdGlow = K.points(qd.length); qd.forEach((q, i) => { qdGlow.set(i, q.x, DT + 0.035, q.z); qdGlow.col(i, srgb(q.c)); }); chip.add(qdGlow.obj);
  // incoming photons
  const NPh = 12, ph = K.points(NPh), PH = []; chip.add(ph.obj);
  for (let i = 0; i < NPh; i++) PH.push({ q: Math.floor(R() * qd.length), t: R() });
  const EC = srgb(0xbfe9ff), PHC = srgb(0xfff1c1);
  let boost = 0;

  return {
    group: g, accent: C.blue, target: new V3(0, 1.7, 0), view: [0.3, 0.34, 1], r: 2.65,
    labels: [{ k: "se1", p: new V3(-1.15, 2.3, 1.0), c: C.blue }, { k: "se2", p: new V3(1.15, 3.55, -1.3), c: 0xc9d1ff }],
    enter() { boost = 1; },
    update(time, dt) {
      wafer.rotation.y += dt * 0.12;
      chip.position.y = 1.35 + Math.sin(time * 1.1) * 0.05; chip.rotation.z = Math.sin(time * 0.5) * 0.06; chip.rotation.x = 0.8 + Math.sin(time * 0.7) * 0.04;
      boost = Math.max(0, boost - dt * 0.35);
      dieMat.emissiveIntensity = 0.85 + 0.25 * Math.sin(time * 2.1) + boost * 1.4;
      for (let i = 0; i < NE; i++) {
        const q = EQ[i]; q.s += dt * q.sp * (1 + boost);
        if (q.s > TR[q.k].L) { q.k = Math.floor(R() * TR.length); q.s = -R() * 0.6; }
        if (q.s < 0) { el.A[i] = 0; continue; }
        at(TR[q.k], q.s); el.set(i, (uv[0] - 0.5) * 1.2, DT + 0.012, (uv[1] - 0.5) * 1.2); el.A[i] = 1; el.S[i] = 0.12; el.col(i, EC);
      }
      for (let i = 0; i < NPh; i++) {
        const p = PH[i]; p.t += dt * 0.7;
        if (p.t >= 1) { qd[p.q].heat = 1; p.q = Math.floor(R() * qd.length); p.t = -R() * 0.4; }
        const Q = qd[p.q], f = 1 - clamp(p.t, 0, 1);
        ph.set(i, Q.x + f * 0.45, DT + 0.04 + f * 2.4, Q.z + f * 0.3); ph.A[i] = p.t < 0 ? 0 : sstep(0, 0.2, p.t); ph.S[i] = 0.17; ph.col(i, PHC);
      }
      qd.forEach((q, i) => { q.heat = Math.max(0, q.heat - dt * 1.6); qdGlow.A[i] = 0.2 + 0.22 * (0.5 + 0.5 * Math.sin(time * 2 + q.ph)) + q.heat * 0.9 + boost * 0.3; qdGlow.S[i] = 0.17 + q.heat * 0.26; });
      el.flush(); ph.flush(); qdGlow.flush();
    },
  };
}

/* ================================================================
   STATION 04 · catalysis — H₂O → H₂, CO₂ → CO, N₂ → NH₃ on a slab
   ================================================================ */
function stCat(K) {
  const g = new THREE.Group(), R = rng(41);
  const support = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 0.34, 6), new THREE.MeshStandardMaterial({ color: 0x182031, metalness: 0.7, roughness: 0.35 }));
  support.position.y = 0.42; support.rotation.y = Math.PI / 6; g.add(support);
  // two close-packed layers
  const a = 0.3, base = 0.59, atoms = [];
  for (let l = 0; l < 2; l++) {
    const ox = l ? a / 2 : 0, oz = l ? a / (2 * Math.sqrt(3)) : 0;
    for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
      const x = i * a + (j * a) / 2 + ox, z = (j * a * Math.sqrt(3)) / 2 + oz;
      if (Math.hypot(x, z) < 1.92) atoms.push({ x, y: base + 0.15 + l * 0.245, z, l, act: false });
    }
  }
  const top = atoms.filter((t) => t.l === 1 && Math.hypot(t.x, t.z) < 1.5), active = [];
  for (let tries = 0; tries < 800 && active.length < 14; tries++) { const t = top[Math.floor(R() * top.length)]; if (active.every((s) => Math.hypot(s.x - t.x, s.z - t.z) > 0.55)) { t.act = true; active.push(t); } }
  const slab = new THREE.InstancedMesh(SPHERE, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.65, roughness: 0.28 }), atoms.length);
  atoms.forEach((t, i) => { inst(slab, i, t.x, t.y, t.z, 0.152); instCol(slab, i, t.act ? C.green : t.l ? 0xaebfd2 : 0x5a6679); });
  g.add(slab);
  const siteGlow = K.points(active.length); active.forEach((t, i) => { siteGlow.set(i, t.x, t.y + 0.05, t.z); siteGlow.col(i, srgb(C.green)); }); g.add(siteGlow.obj);

  // molecules
  const EL = { H: [0.072, 0xffffff], O: [0.115, C.red], C: [0.11, 0x4a4a52], N: [0.11, 0x5e8bff] };
  // atom: [element, adsorbed offset, product group (0 rises, 1 stays/fades), product offset]
  const TYPES = [
    { w: 0.5, bubble: true, atoms: [["O", [0, 0, 0], 1], ["H", [-0.12, 0.085, 0], 0, [-0.065, 0, 0]], ["H", [0.12, 0.085, 0], 0, [0.065, 0, 0]]] },
    { w: 0.27, bubble: false, atoms: [["C", [0, 0, 0], 0, [-0.07, 0, 0]], ["O", [-0.21, 0, 0], 1], ["O", [0.21, 0, 0], 0, [0.085, 0, 0]]] },
    { w: 0.23, bubble: false, atoms: [["N", [-0.09, 0, 0], 0, [0, 0, 0]], ["N", [0.09, 0, 0], 1], ["H", [-0.09, 0, 0], 0, [0.1, -0.035, 0], 1], ["H", [-0.09, 0, 0], 0, [-0.05, -0.035, 0.087], 1], ["H", [-0.09, 0, 0], 0, [-0.05, -0.035, -0.087], 1]] },
  ];
  const NAG = 10, SL = 5, molMesh = new THREE.InstancedMesh(SPHERE, new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.35 }), NAG * SL);
  for (let i = 0; i < NAG * SL; i++) inst(molMesh, i, 0, 0, 0, 0);
  g.add(molMesh);
  const bub = K.points(NAG, K.ring); g.add(bub.obj);
  const AG = [], PHD = { in: 1.6, ads: 0.8, rx: 0.4, out: 2.1 };
  const used = new Set();
  const pickType = () => { let r = R(); for (const t of TYPES) { if ((r -= t.w) <= 0) return t; } return TYPES[0]; };
  function start(ag) {
    const free = active.filter((s) => !used.has(s)); if (!free.length) { ag.ph = "wait"; ag.t = -0.5; return; }
    ag.site = free[Math.floor(R() * free.length)]; used.add(ag.site);
    ag.type = pickType(); ag.ph = "in"; ag.t = 0;
    ag.spawn = new V3(ag.site.x + (R() - 0.5) * 1.6, 3.0 + R() * 0.6, ag.site.z + (R() - 0.5) * 1.2);
    ag.rx = (R() - 0.5) * 6; ag.ry = R() * TAU; ag.drift = (R() - 0.5) * 0.5;
    ag.type.atoms.forEach((at, k) => instCol(molMesh, ag.i * SL + k, EL[at[0]][1]));
  }
  for (let i = 0; i < NAG; i++) AG.push({ i, ph: "wait", t: -R() * 3.5 });
  const NEl = 26, elx = K.points(NEl, K.glow, true), EQ = []; g.add(elx.obj);
  for (let i = 0; i < NEl; i++) EQ.push({ t: R(), from: new V3((R() - 0.5) * 2.4, 0.45, (R() - 0.5) * 2.4), site: active[Math.floor(R() * active.length)] });
  const ecol = srgb(C.cyan), gcol = srgb(C.green), wcol = srgb(0xe9fbff);
  const off = new V3(), eul = new THREE.Euler(), ctr = new V3();
  let siteHeat = new Float32Array(active.length);

  function place(ag, time) {
    const T = ag.type, s = ag.site, ads = _pv.set(s.x, s.y + 0.27, s.z);
    let p = 0, rise = 0, gone = 0, rxp = 0, fade1 = 0;
    if (ag.ph === "in") { p = easeOut(clamp(ag.t / PHD.in, 0, 1)); ctr.lerpVectors(ag.spawn, ads, p); eul.set(ag.rx * (1 - p), ag.ry + (1 - p) * 3, 0); }
    else if (ag.ph === "ads") { ctr.copy(ads); ctr.y += Math.sin(time * 40) * 0.006; eul.set(0, ag.ry, 0); }
    else if (ag.ph === "rx") { rxp = easeIO(clamp(ag.t / PHD.rx, 0, 1)); ctr.copy(ads); eul.set(0, ag.ry, 0); }
    else { const q = clamp(ag.t / PHD.out, 0, 1); rxp = 1; rise = Math.pow(q, 1.5) * 2.5; gone = sstep(0.72, 1, q); fade1 = sstep(0, 0.3, q); ctr.copy(ads); eul.set(0, ag.ry + q * 4, 0); }
    T.atoms.forEach((at, k) => {
      const idx = ag.i * SL + k, rad = EL[at[0]][0], grp = at[2], hid = at[4];
      let x = at[1][0], y = at[1][1], z = at[1][2], sc = 1;
      if (grp === 0 && at[3]) { x = lerp(x, at[3][0], rxp); y = lerp(y, at[3][1] + 0.12, rxp); z = lerp(z, at[3][2], rxp); }
      if (hid) sc = rxp;
      off.set(x, y, z).applyEuler(eul);
      let px = ctr.x + off.x, py = ctr.y + off.y, pz = ctr.z + off.z;
      if (grp === 0) { py += rise; px += Math.sin(rise * 2) * ag.drift * 0.4; sc *= 1 - gone; }
      else { py -= fade1 * 0.08; sc *= 1 - fade1; }
      inst(molMesh, idx, px, py, pz, rad * sc);
    });
    for (let k = T.atoms.length; k < SL; k++) inst(molMesh, ag.i * SL + k, 0, 0, 0, 0);
    if (ag.ph === "out" && T.bubble) { bub.set(ag.i, ctr.x, ctr.y + 0.12 + rise, ctr.z); bub.A[ag.i] = 0.7 * (1 - gone) * sstep(0, 0.15, ag.t / PHD.out); bub.S[ag.i] = 0.5; bub.col(ag.i, wcol); }
    else bub.A[ag.i] = 0;
  }
  function step(ag, dt, time) {
    ag.t += dt;
    if (ag.ph === "wait") { if (ag.t >= 0) start(ag); else { for (let k = 0; k < SL; k++) inst(molMesh, ag.i * SL + k, 0, 0, 0, 0); bub.A[ag.i] = 0; return; } }
    if (ag.ph === "in" && ag.t >= PHD.in) { ag.ph = "ads"; ag.t = 0; }
    if (ag.ph === "ads" && ag.t >= PHD.ads) { ag.ph = "rx"; ag.t = 0; }
    if (ag.ph === "rx" && ag.t >= PHD.rx) { ag.ph = "out"; ag.t = 0; used.delete(ag.site); }
    if (ag.ph === "out" && ag.t >= PHD.out) { ag.ph = "wait"; ag.t = -(0.2 + R() * 1.2); for (let k = 0; k < SL; k++) inst(molMesh, ag.i * SL + k, 0, 0, 0, 0); bub.A[ag.i] = 0; return; }
    if (ag.ph === "ads" || ag.ph === "rx") { const si = active.indexOf(ag.site); if (si >= 0) siteHeat[si] = 1; }
    place(ag, time);
  }

  return {
    group: g, accent: C.green, target: new V3(0, 1.65, 0), view: [0.3, 0.5, 1], r: 2.65,
    labels: [{ k: "ca1", p: new V3(-1.35, 3.0, 0.55), c: C.white }, { k: "ca2", p: new V3(0.15, 3.45, -0.55), c: C.orange }, { k: "ca3", p: new V3(1.4, 2.85, 0.55), c: 0x5e8bff }],
    update(time, dt) {
      for (const ag of AG) step(ag, dt, time);
      molMesh.instanceMatrix.needsUpdate = true; if (molMesh.instanceColor) molMesh.instanceColor.needsUpdate = true;
      for (let i = 0; i < active.length; i++) { siteHeat[i] = Math.max(0, siteHeat[i] - dt * 1.5); siteGlow.A[i] = 0.32 + 0.14 * Math.sin(time * 2 + i) + siteHeat[i] * 0.6; siteGlow.S[i] = 0.42 + siteHeat[i] * 0.25; siteGlow.col(i, mix3(gcol, [1, 1, 1], siteHeat[i] * 0.35)); }
      for (let i = 0; i < NEl; i++) {
        const q = EQ[i]; q.t += dt * 0.9;
        if (q.t >= 1) { q.t = 0; q.from.set((R() - 0.5) * 2.4, 0.45, (R() - 0.5) * 2.4); const busy = AG.filter((ag) => ag.ph === "ads" || ag.ph === "rx"); q.site = busy.length && R() < 0.7 ? busy[Math.floor(R() * busy.length)].site : active[Math.floor(R() * active.length)]; }
        const e = easeIO(q.t), s = q.site;
        elx.set(i, lerp(q.from.x, s.x, e) + Math.sin(q.t * 9 + i) * 0.03, lerp(q.from.y, s.y + 0.1, e), lerp(q.from.z, s.z, e)); elx.A[i] = Math.sin(q.t * Math.PI) * 0.9; elx.S[i] = 0.1; elx.col(i, ecol);
      }
      siteGlow.flush(); bub.flush(); elx.flush();
    },
  };
}

/* ================================================================
   STATION 05 · energy storage — cut-away cell with shuttling ions
   ================================================================ */
function stBat(K, out) {
  const g = new THREE.Group(), R = rng(51), cell = new THREE.Group(); cell.position.set(-0.22, 1.45, 0); g.add(cell);
  const W = 3.1, H = 1.9, D = 1.4;
  cell.add(new THREE.Mesh(new THREE.BoxGeometry(W, H, D), new THREE.MeshPhysicalMaterial({ color: 0xaabaff, roughness: 0.08, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide })));
  cell.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, H, D)), additive(new THREE.LineBasicMaterial({ color: C.pink, opacity: 0.75 }))));
  const metal = (c, r = 0.3) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: r });
  const box = (w, h, d, m, x, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); cell.add(o); return o; };
  box(0.05, 1.75, 1.25, metal(0xd98a5f), -1.42);
  box(0.05, 1.75, 1.25, metal(0xc9ced8), 1.42);
  const an = new THREE.MeshStandardMaterial({ color: 0x2b313d, metalness: 0.35, roughness: 0.55 });
  const ca = new THREE.MeshStandardMaterial({ color: 0x5b4fd6, metalness: 0.6, roughness: 0.3 });
  [0.5, 0.7, 0.9, 1.1, 1.3].forEach((x) => { box(0.04, 1.6, 1.15, an, -x); box(0.04, 1.6, 1.15, ca, x); });
  box(0.03, 1.72, 1.25, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.26, depthWrite: false }), 0);
  // ions shuttle between the cathode (+x) and anode (−x) galleries
  const GAP = [0.6, 0.8, 1.0, 1.2], NI = 46, ions = K.points(NI, K.glow, true); cell.add(ions.obj);
  const slot = (side, v) => (v || new V3()).set(side * GAP[Math.floor(R() * 4)], (R() - 0.5) * 1.4, (R() - 0.5) * 0.95);
  const I = []; for (let i = 0; i < NI; i++) { const side = i < NI * 0.8 ? 1 : -1; const p = slot(side); I.push({ side, pos: p, from: p.clone(), to: p.clone(), t: 1, dur: 1, wob: R() * TAU }); }
  let mode = 1, acc = 0, hold = 0, level = 0.2, shown = 0.2, ephase = 0;
  // external circuit + electrons
  const path = new THREE.CatmullRomCurve3([new V3(-1.42, 0.95, 0), new V3(-1.42, 1.5, 0), new V3(-1.05, 1.95, 0), new V3(1.05, 1.95, 0), new V3(1.42, 1.5, 0), new V3(1.42, 0.95, 0)]);
  cell.add(new THREE.Mesh(new THREE.TubeGeometry(path, 90, 0.022, 8), metal(0xffb340, 0.35)));
  const NE = 16, el = K.points(NE); cell.add(el.obj);
  const node = K.points(1); node.set(0, 0, 1.97, 0); cell.add(node.obj);
  // charge gauge
  const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.7, 0.16), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, roughness: 0.1, depthWrite: false }));
  gauge.position.set(1.95, 0, 0); cell.add(gauge);
  const fillM = new THREE.MeshBasicMaterial({ color: C.green }), fill = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1, 0.11), fillM); cell.add(fill);
  const IC = srgb(C.cyan), IW = srgb(0xe8fbff), EG = srgb(0xffd28a);
  out.bat = { get mode() { return mode; }, get level() { return shown; } };

  return {
    group: g, accent: C.pink, target: new V3(0.05, 1.6, 0), view: [0.36, 0.36, 1], r: 2.75,
    labels: [{ k: "ba1", p: new V3(-0.22, 3.75, 0), c: C.orange, dyn: true }, { k: "ba2", p: new V3(-0.22, 0.25, 0.85), c: C.cyan }],
    enter() { if (level > 0.55) mode = -1; else mode = 1; },
    update(time, dt) {
      const src = mode > 0 ? 1 : -1;
      acc += dt * 9;
      while (acc >= 1) { acc -= 1; const cand = I.filter((q) => q.side === src && q.t >= 1); if (!cand.length) break; const q = cand[Math.floor(R() * cand.length)]; q.from.copy(q.pos); slot(-src, q.to); q.t = 0; q.dur = 1.1 + R() * 0.8; }
      let onAnode = 0;
      for (let i = 0; i < NI; i++) {
        const q = I[i];
        if (q.t < 1) {
          q.t = Math.min(1, q.t + dt / q.dur); const p = easeIO(q.t);
          q.pos.set(lerp(q.from.x, q.to.x, p), lerp(q.from.y, q.to.y, p) + Math.sin(p * Math.PI) * 0.22 * Math.sin(q.wob), lerp(q.from.z, q.to.z, p) + Math.sin(p * Math.PI * 2) * 0.08);
          if (q.t >= 1) q.side = -src;
        }
        if (q.side < 0 && q.t >= 1) onAnode++;
        const moving = q.t < 1;
        ions.set(i, q.pos.x, q.pos.y + (moving ? 0 : Math.sin(time * 2 + q.wob) * 0.02), q.pos.z); ions.S[i] = moving ? 0.24 : 0.15; ions.A[i] = moving ? 1 : 0.62; ions.col(i, moving ? IW : IC);
      }
      level = onAnode / NI; shown += (level - shown) * Math.min(1, dt * 3);
      if (mode > 0 && level > 0.93) { hold += dt; if (hold > 1.4) { mode = -1; hold = 0; } }
      else if (mode < 0 && level < 0.08) { hold += dt; if (hold > 1.0) { mode = 1; hold = 0; } }
      // electrons go the other way round the outer circuit
      ephase += dt * 0.2 * (mode > 0 ? -1 : 1);
      for (let k = 0; k < NE; k++) { const u = ((ephase + k / NE) % 1 + 1) % 1; path.getPointAt(u, _v); el.set(k, _v.x, _v.y, _v.z); el.A[k] = 0.95; el.S[k] = 0.12; el.col(k, EG); }
      node.S[0] = 0.7 + 0.15 * Math.sin(time * 4); node.A[0] = 0.9; node.col(0, srgb(mode > 0 ? C.orange : C.green));
      const L = clamp(shown, 0.03, 1); fill.scale.y = 1.62 * L; fill.position.set(1.95, -0.81 + 0.81 * L, 0); fillM.color.setHex(C.orange).lerp(_col.setHex(C.green), L);
      ions.flush(); el.flush(); node.flush();
    },
  };
}

/* ================================================================
   WORLD — floor, pipeline arcs, dust, stations on the ring
   ================================================================ */
function buildWorld(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 30, 64);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; pmrem.dispose();
  scene.environmentIntensity = 0.6;
  scene.add(new THREE.HemisphereLight(0x9fbcff, 0x0b0d18, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5); sun.position.set(6, 12, 9); scene.add(sun);
  const U = { value: 0 };
  const K = makeKit();
  const out = {};

  // floor: faint grid + the loop ring with flowing dashes
  const bg = srgb(BG), ln = srgb(0x3a56a8), rg = srgb(C.indigo);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(70, 96), new THREE.ShaderMaterial({
    uniforms: { uTime: U, uBg: { value: new V3(...bg) }, uLine: { value: new V3(...ln) }, uRing: { value: new V3(...rg) } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform float uTime; uniform vec3 uBg; uniform vec3 uLine; uniform vec3 uRing; varying vec3 vW;
      float grid(vec2 p,float s){ vec2 q=p/s; vec2 g=abs(fract(q-0.5)-0.5)/fwidth(q); return 1.0-min(min(g.x,g.y),1.0); }
      void main(){ float d=length(vW.xz); float fade=1.0-smoothstep(8.0,30.0,d);
        float gr=grid(vW.xz,1.0)*0.22+grid(vW.xz,4.0)*0.42;
        float a=atan(vW.z,vW.x); float band=1.0-smoothstep(0.0,0.07,abs(d-${RING_R.toFixed(1)}));
        float dash=smoothstep(0.35,0.5,fract(a*18.0/6.2831853+uTime*0.6))*band;
        float halo=exp(-pow((d-${RING_R.toFixed(1)})/0.9,2.0))*0.18;
        vec3 c=uBg+uLine*gr*fade*0.55+uRing*(band*0.35+dash*0.9+halo);
        gl_FragColor=vec4(c,1.0); }`,
  }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);

  const makers = [stAI, stAtoms, stSemi, stCat, (k) => stBat(k, out)];
  const stations = makers.map((mk, i) => {
    const st = mk(K), a = ANG[i];
    st.group.add(pedestal(ACC[i], U));
    const holder = new THREE.Group(); holder.position.set(Math.cos(a) * RING_R, 0, Math.sin(a) * RING_R);
    st.yaw = Math.atan2(holder.position.x, holder.position.z); holder.rotation.y = st.yaw; holder.add(st.group); scene.add(holder);
    st.holder = holder;
    const hit = new THREE.Mesh(new THREE.SphereGeometry(2.7, 12, 8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 1.6; hit.userData.ch = i; st.group.add(hit); st.hit = hit;
    const pl = new THREE.PointLight(ACC[i], 14, 10, 2); pl.position.set(0, 3.4, 1.8); st.group.add(pl);
    return st;
  });

  // pipeline arcs station i → i+1 with travelling packets
  const arcs = stations.map((st, i) => {
    const nx = stations[(i + 1) % 5];
    const A = st.holder.position.clone().setY(3.7), B = nx.holder.position.clone().setY(3.7);
    const M = A.clone().add(B).multiplyScalar(0.5).multiplyScalar(0.82).setY(6.6);
    return { curve: new THREE.QuadraticBezierCurve3(A, M, B), c0: srgb(ACC[i]), c1: srgb(ACC[(i + 1) % 5]) };
  });
  const TRAIL = 52, PK = 3, TAIL = 5;
  const arcPts = K.points(arcs.length * (TRAIL + PK * TAIL)); scene.add(arcPts.obj);
  let ai = 0;
  arcs.forEach((arc) => { for (let k = 0; k < TRAIL; k++) { const u = k / (TRAIL - 1); arc.curve.getPoint(u, _v); arcPts.set(ai, _v.x, _v.y, _v.z); arcPts.S[ai] = 0.07; arcPts.A[ai] = 0.22; arcPts.col(ai, mix3(arc.c0, arc.c1, u)); ai++; } });
  const packetBase = ai;

  // dust
  const ND = 520, dust = K.points(ND), DR = rng(77), DS = [];
  for (let i = 0; i < ND; i++) { const r = 4 + Math.sqrt(DR()) * 26, a = DR() * TAU; DS.push({ x: Math.cos(a) * r, y: DR() * 13, z: Math.sin(a) * r, s: 0.05 + DR() * 0.12, v: 0.05 + DR() * 0.15, ph: DR() * TAU }); dust.col(i, mix3(srgb(0x9fb4ff), srgb(0xffffff), DR())); }
  scene.add(dust.obj);

  function update(time, dt) {
    U.value = time;
    let j = packetBase;
    arcs.forEach((arc, i) => {
      for (let p = 0; p < PK; p++) {
        const head = ((time * 0.16 + p / PK + i * 0.13) % 1 + 1) % 1;
        for (let t = 0; t < TAIL; t++) {
          const u = clamp(head - t * 0.012, 0, 1); arc.curve.getPoint(u, _v);
          arcPts.set(j, _v.x, _v.y, _v.z); arcPts.S[j] = t ? 0.2 - t * 0.03 : 0.3; arcPts.A[j] = (t ? 0.7 - t * 0.12 : 1) * sstep(0, 0.06, head) * (1 - sstep(0.94, 1, head)); arcPts.col(j, mix3(arc.c0, arc.c1, u)); j++;
        }
      }
    });
    arcPts.flush();
    for (let i = 0; i < ND; i++) { const d = DS[i]; d.y += dt * d.v; if (d.y > 13) d.y -= 13; dust.set(i, d.x + Math.sin(time * 0.2 + d.ph) * 0.3, d.y, d.z); dust.S[i] = d.s; dust.A[i] = 0.32 * (0.6 + 0.4 * Math.sin(time * 1.3 + d.ph)) * sstep(0, 1.5, d.y) * (1 - sstep(10, 13, d.y)); }
    dust.flush();
    stations.forEach((st) => st.update(time, dt));
  }
  return { scene, stations, update, K, out, dust };
}

/* ================================================================
   CONTROLLER — renderer, camera director, chapters, UI, labels
   ================================================================ */
function createController() {
  let renderer = null, W3 = null;
  try {
    const probe = document.createElement("canvas");
    if (!(probe.getContext("webgl2") || probe.getContext("webgl"))) throw new Error("no webgl");
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-hidden", "true");
    W3 = buildWorld(renderer);
  } catch (e) { renderer = null; W3 = null; }

  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 140);
  const S = { ch: 0, ct: 0, playing: true, time: 0, yaw: 0, pitch: 0, drag: null, idle: 9, intro: true, W: 1, H: 1, f: { x: 0.5, y: 0.5, w: 1, h: 1 }, dpr: 1, fa: 0.016, fn: 0, labels: [], dirty: true, gate: false, orbit: 0, nud: 0, nudT: 0, glide: 1, f0: null, fT: null };
  const reducedMQ = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const OV = { t: new V3(0, 1.2, 0.6), dir: new V3(0, 0.5, 0.87).normalize(), r: 11.2, ov: 1 };
  const cam = { t: OV.t.clone(), dir: OV.dir.clone(), r: OV.r, ov: 1, q: [], seg: null, segT: 0, from: null, bump: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  // warm the simulation so the first frame already shows molecules and ions in motion
  if (W3) { for (let i = 0; i < 90; i++) { S.time += 0.05; W3.update(S.time, 0.05); } }

  function stPose(i) {
    const st = W3.stations[i];
    const t = st.group.localToWorld(st.target.clone());
    const d = new V3(st.view[0], st.view[1], st.view[2]).normalize().applyAxisAngle(Y_AXIS, st.yaw);
    return { t, dir: d, r: st.r, ov: 0 };
  }
  function fly(list) { cam.q = list.slice(); cam.seg = null; }
  function snap(P) { cam.t.copy(P.t); cam.dir.copy(P.dir); cam.r = P.r; cam.ov = P.ov; cam.q = []; cam.seg = null; }
  function stepCam(dt) {
    if (!cam.seg && cam.q.length) { cam.seg = cam.q.shift(); cam.segT = 0; cam.from = { t: cam.t.clone(), dir: cam.dir.clone(), r: cam.r, ov: cam.ov }; cam.bump = cam.from.t.distanceTo(cam.seg.pose.t) > 4 ? 0.22 : 0.05; }
    if (!cam.seg) return;
    cam.segT += dt; const s = cam.seg, p = s.dur > 0 ? clamp(cam.segT / s.dur, 0, 1) : 1, e = easeIO(p);
    cam.t.lerpVectors(cam.from.t, s.pose.t, e);
    cam.dir.lerpVectors(cam.from.dir, s.pose.dir, e).normalize();
    cam.r = lerp(cam.from.r, s.pose.r, e) * (1 + cam.bump * Math.sin(Math.PI * e));
    cam.ov = lerp(cam.from.ov, s.pose.ov, e);
    if (cam.segT >= s.dur + (s.hold || 0)) cam.seg = null;
  }
  const settled = () => !cam.q.length && (!cam.seg || cam.segT > cam.seg.dur * 0.8);

  function applyCam(time) {
    const f = S.f, tanh = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = (cam.r * S.H) / (tanh * Math.max(80, Math.min(f.w, f.h)));
    _sph.setFromVector3(cam.dir);
    _sph.theta += S.yaw + S.orbit + S.nud + (S.reduced ? 0 : Math.sin(time * 0.21) * 0.06);
    _sph.phi = clamp(_sph.phi - S.pitch + (S.reduced ? 0 : Math.sin(time * 0.17) * 0.02), 0.22, 1.42);
    _v.setFromSpherical(_sph);
    camera.position.copy(cam.t).addScaledVector(_v, dist); camera.lookAt(cam.t); camera.updateMatrixWorld();
    const fog = W3.scene.fog; fog.near = dist * 0.92 + 1; fog.far = dist + 22; W3.K.fade.value.set(fog.near, fog.far);
  }

  /* ---------- chapters & UI ---------- */
  function go(i, o = {}) {
    S.ch = i; S.ct = 0; S.dirty = true;
    if (W3) {
      if (!S.reduced && W3.stations[i].enter) W3.stations[i].enter();
      const P = stPose(i);
      if (S.reduced) snap(P);
      else if (o.via) fly([{ pose: OV, dur: 2.0, hold: 0.8 }, { pose: P, dur: 2.3 }]);
      else fly([{ pose: P, dur: o.user ? 1.6 : 2.1 }]);
    }
    ui();
  }
  function ui() {
    const sec = S.sec; if (!sec) return;
    sec.style.setProperty("--h3c", cssHex(ACC[S.ch]));
    sec.setAttribute("data-ch", S.ch);
    S.btns.forEach((b, k) => { b.classList.toggle("on", k === S.ch); b.setAttribute("aria-pressed", k === S.ch ? "true" : "false"); });
    S.caps.forEach((c, k) => c.classList.toggle("on", k === S.ch));
    S.bars.forEach((b, k) => { if (b && k !== S.ch) b.style.transform = "scaleX(0)"; });
    if (S.playBtn) {
      const T = TXT[S.lang];
      S.playBtn.setAttribute("aria-label", S.playing ? T.pause : T.play);
      S.playBtn.classList.toggle("paused", !S.playing);
    }
  }
  function buildLabels() {
    S.labels.forEach((L) => L.el.remove()); S.labels = [];
    if (!W3 || !S.lbBox) return;
    const T = TXT[S.lang];
    const mk = (text, c) => { const el = document.createElement("span"); el.className = "h3-lb"; el.style.setProperty("--c", cssHex(c)); el.textContent = text; S.lbBox.appendChild(el); return el; };
    W3.stations.forEach((st, i) => {
      S.labels.push({ el: mk(T.ov[i], ACC[i]), st: i, p: new V3(0, 4.3, 0), ov: true, wp: new V3(), on: false });
      st.labels.forEach((l) => S.labels.push({ el: mk(T[l.k] || "", l.c), st: i, p: l.p, ch: i, dyn: l.dyn, wp: new V3(), on: false, txt: "" }));
    });
  }
  function batText() { const b = W3.out.bat; const T = TXT[S.lang]; return `⚡ ${b.mode > 0 ? T.ba1 : T.ba1d} ${Math.round(b.level * 100)}%`; }
  function labels() {
    const ok = settled();
    for (const L of S.labels) {
      let vis = L.ov ? cam.ov > 0.62 : L.ch === S.ch && cam.ov < 0.2 && ok;
      if (vis) {
        L.wp.copy(L.p); W3.stations[L.st].group.localToWorld(L.wp); _v.copy(L.wp).project(camera);
        if (_v.z > 1 || Math.abs(_v.x) > 1.05 || Math.abs(_v.y) > 1.05) vis = false;
        else { const x = (_v.x * 0.5 + 0.5) * S.W, y = (-_v.y * 0.5 + 0.5) * S.H; L.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`; }
      }
      if (L.dyn && vis) { const s = batText(); if (s !== L.txt) { L.txt = s; L.el.textContent = s; } }
      if (vis !== L.on) { L.on = vis; L.el.classList.toggle("on", vis); }
    }
  }

  /* ---------- sizing ---------- */
  function resize() {
    const sec = S.sec; if (!sec) return;
    const sr = sec.getBoundingClientRect();
    S.W = Math.max(1, Math.round(sr.width)); S.H = Math.max(1, Math.round(sr.height));
    const fr = S.focus ? S.focus.getBoundingClientRect() : null;
    S.fT = fr && fr.width > 10 && fr.height > 10 ? { x: fr.left - sr.left + fr.width / 2, y: fr.top - sr.top + fr.height / 2, w: fr.width, h: fr.height } : { x: S.W / 2, y: S.H / 2, w: S.W, h: S.H };
    if (S.glide >= 1) S.f = S.fT;
    if (!renderer) return;
    renderer.setPixelRatio(S.dpr); renderer.setSize(S.W, S.H, false);
    camera.aspect = S.W / S.H; setView();
    const scale = (S.H * S.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    W3.K.mats.forEach((m) => { m.uniforms.uScale.value = scale; });
    S.dirty = true;
  }

  /* the scene sits in the middle of the focus box; after the language gate it glides to the hero's box */
  function setView() {
    if (S.glide < 1 && S.f0) { const e = easeIO(S.glide), a = S.f0, b = S.fT; S.f = { x: lerp(a.x, b.x, e), y: lerp(a.y, b.y, e), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) }; }
    camera.setViewOffset(S.W, S.H, S.W / 2 - S.f.x, S.H / 2 - S.f.y, S.W, S.H);
  }

  /* ---------- loop ---------- */
  function frame(now) {
    S.raf = requestAnimationFrame(frame);
    const dt = clamp((now - (S.last || now)) / 1000, 0, 0.05); S.last = now;
    if (S.playing && !S.drag && !S.gate) {
      S.ct += dt;
      if (S.ct >= DUR[S.ch]) go((S.ch + 1) % 5, { via: S.ch === 4 });
      const bar = S.bars[S.ch]; if (bar) bar.style.transform = `scaleX(${clamp(S.ct / DUR[S.ch], 0, 1).toFixed(4)})`;
    }
    if (!renderer) return;
    const sdt = S.reduced ? 0 : dt;
    S.time += sdt;
    if (!S.reduced || S.dirty) W3.update(S.time, sdt);
    stepCam(S.reduced ? 99 : dt);
    if (S.gate) { if (!S.reduced) { S.gt += dt; S.orbit = Math.sin(S.gt * 0.16) * 0.55; } }
    else if (S.orbit) { S.orbit *= Math.exp(-dt * 1.7); if (Math.abs(S.orbit) < 1e-4) S.orbit = 0; }
    S.nud += ((S.gate ? S.nudT : 0) - S.nud) * Math.min(1, dt * 2.6);
    if (S.glide < 1) { S.glide = Math.min(1, S.glide + dt / 2.2); setView(); }
    if (!S.drag) { S.idle += dt; if (S.idle > 1.4) { const k = Math.min(1, dt * 1.6); S.yaw -= S.yaw * k; S.pitch -= S.pitch * k; } }
    if (S.reduced && !S.dirty && !S.drag) return;
    applyCam(S.time);
    if (S.hover) { S.hover = false; pick(S.hx, S.hy, true); }
    labels();
    renderer.render(W3.scene, camera);
    S.dirty = false;
    if (!S.live) { S.live = true; S.sec.classList.add("h3-live"); }
    // adaptive quality: drop the pixel ratio when frames run long
    S.fa = S.fa * 0.96 + dt * 0.04;
    if (++S.fn > 150) { S.fn = 0; if (S.fa > 0.033 && S.dpr > 1) { S.dpr = Math.max(1, S.dpr - 0.5); resize(); } else if (S.fa > 0.04 && W3.dust.obj.visible) W3.dust.obj.visible = false; }
  }
  function start() { if (!S.raf && S.sec && S.vis && !document.hidden) { S.last = 0; S.raf = requestAnimationFrame(frame); } }
  function stop() { if (S.raf) cancelAnimationFrame(S.raf); S.raf = 0; }

  /* ---------- pointer ---------- */
  function pick(cx, cy, hoverOnly) {
    if (!renderer) return -1;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(W3.stations.map((s) => s.hit), false);
    const i = hits.length ? hits[0].object.userData.ch : -1;
    if (hoverOnly) renderer.domElement.classList.toggle("h3-hot", i >= 0 && i !== S.ch);
    return i;
  }
  const ev = {
    down(e) { if (e.button > 0) return; S.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== "mouse", moved: false }; S.idle = 0; },
    move(e) {
      if (!S.drag) { if (e.pointerType === "mouse") { S.hover = true; S.hx = e.clientX; S.hy = e.clientY; } return; }
      const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y; S.drag.x = e.clientX; S.drag.y = e.clientY;
      if (Math.abs(e.clientX - S.drag.x0) + Math.abs(e.clientY - S.drag.y0) > 6) S.drag.moved = true;
      S.yaw = clamp(S.yaw - dx * 0.005, -0.75, 0.75);
      if (!S.drag.touch) S.pitch = clamp(S.pitch + dy * 0.004, -0.35, 0.45);
      S.idle = 0; S.dirty = true;
    },
    up(e) {
      const d = S.drag; S.drag = null; S.idle = 0; if (!d) return;
      if (!d.moved && !S.gate && e.type === "pointerup") { const i = pick(e.clientX, e.clientY, false); if (i >= 0 && i !== S.ch) go(i, { user: true }); }
    },
    vis() { document.hidden ? stop() : start(); },
  };

  /* ---------- public ---------- */
  function attach(sec, opts) {
    const fromGate = S.gate && !(opts && opts.gate) && S.live;
    detach();
    S.gate = !!(opts && opts.gate); if (S.gate) { S.gt = 0; S.nudT = 0; }
    S.sec = sec; S.lang = opts && opts.lang === "en" ? "en" : "ko";
    S.reduced = !!reducedMQ.matches;
    S.stage = sec.querySelector(".h3-stage"); S.focus = sec.querySelector(".h3-focus"); S.lbBox = sec.querySelector(".h3-labels");
    S.btns = [...sec.querySelectorAll("[data-h3-ch]")]; S.caps = [...sec.querySelectorAll("[data-h3-cap]")];
    S.bars = S.btns.map((b) => b.querySelector(".pg i")); S.playBtn = sec.querySelector("[data-h3-play]");
    S.live = false; S.vis = true; S.glide = 1;
    if (S.firstAttach === undefined) { S.firstAttach = true; S.playing = !S.reduced; }
    if (!renderer) sec.classList.add("h3-nogl");
    else {
      S.stage.appendChild(renderer.domElement);
      S.dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 760 ? 1.6 : 2);
      const c = renderer.domElement;
      c.addEventListener("pointerdown", ev.down); window.addEventListener("pointermove", ev.move, { passive: true });
      window.addEventListener("pointerup", ev.up); window.addEventListener("pointercancel", ev.up);
      c.addEventListener("pointerleave", () => c.classList.remove("h3-hot"));
    }
    S.btns.forEach((b, k) => { b.onclick = () => { go(k, { user: true }); }; });
    if (S.playBtn) S.playBtn.onclick = () => { S.playing = !S.playing; ui(); };
    document.addEventListener("visibilitychange", ev.vis);
    S.ro = new ResizeObserver(() => resize()); S.ro.observe(sec);
    S.io = new IntersectionObserver(([e]) => { S.vis = e.isIntersecting; S.vis ? start() : stop(); }, { threshold: 0 }); S.io.observe(sec);
    if (fromGate && !S.reduced && renderer) { S.f0 = S.f; S.glide = 0; sec.classList.add("h3-cont", "h3-live"); S.live = true; } // same picture, no fade
    buildLabels(); resize();
    if (S.gate) { if (W3) { snap(OV); if (S.reduced) S.orbit = 0.3; } }
    else if (S.firstAttach) {
      S.firstAttach = false; S.ch = 0; S.ct = 0;
      if (W3) { if (S.reduced) { S.orbit = 0; snap(stPose(0)); } else { snap(OV); fly([{ pose: OV, dur: 0, hold: fromGate ? 0.25 : 0.9 }, { pose: stPose(0), dur: 2.4 }]); } }
    }
    ui(); start();
  }
  function detach() {
    stop();
    if (S.ro) S.ro.disconnect(); if (S.io) S.io.disconnect(); S.ro = S.io = null;
    document.removeEventListener("visibilitychange", ev.vis);
    if (renderer) {
      const c = renderer.domElement;
      c.removeEventListener("pointerdown", ev.down); window.removeEventListener("pointermove", ev.move);
      window.removeEventListener("pointerup", ev.up); window.removeEventListener("pointercancel", ev.up);
      if (c.parentNode) c.parentNode.removeChild(c);
    }
    S.labels.forEach((L) => L.el.remove()); S.labels = [];
    S.sec = null; S.drag = null;
  }
  return { attach, detach, get chapter() { return S.ch; }, go: (i) => go(i, { user: true }), nudge: (x) => { S.nudT = x; }, gl: !!renderer };
}

let CTRL = null;
const API = {
  mount(sec, opts) { if (!sec || !sec.isConnected) return; if (!CTRL) CTRL = createController(); CTRL.attach(sec, opts || {}); },
  unmount() { if (CTRL) CTRL.detach(); },
  get state() { return CTRL ? { chapter: CTRL.chapter, gl: CTRL.gl } : null; },
  go(i) { if (CTRL) CTRL.go(i); },
  nudge(x) { if (CTRL) CTRL.nudge(x); },   // language gate: lean toward the hovered button
};
window.NEEL_HERO3D = API;
const pending = window.NEEL_HERO3D_PENDING;
if (pending && pending.sec && pending.sec.isConnected) API.mount(pending.sec, pending);
