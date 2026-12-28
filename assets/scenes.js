/* The two 3D scenes on the page. All of them are drawn live with three.js.
   1. catalyst: red molecules land on a nanoparticle, react and leave green
   2. search:   an AI explores a landscape of possible catalysts */
import * as T from "./three.js";

const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const WHITE = new T.Color("#f1f4f1"), PALE = new T.Color("#cfd8d1");
const GREEN = new T.Color("#078a48"), DEEP = new T.Color("#04562d"), RED = new T.Color("#d3141f");
const mat = new T.Matrix4(), pos = new T.Vector3(), scl = new T.Vector3(), rot = new T.Quaternion(), col = new T.Color();
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;

/* Shared setup: renderer, soft studio light, dragging, and a loop that
   only runs while the canvas is on screen. */
function stage(canvas, { fov = 30, onFrame, onSize, spin = 0.12, tilt = 0.35, limit = Infinity }) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = T.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov, 1, 0.1, 400), world = new T.Group();
  scene.add(world);

  const studio = new T.Scene();
  const box = (w, h, d, x, y, z, v, side = T.FrontSide) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(v, v, v), side }));
    m.position.set(x, y, z); studio.add(m);
  };
  box(20, 20, 20, 0, 0, 0, 0.62, T.BackSide);
  box(9, 0.2, 9, 0, 9, 0, 5);
  box(0.2, 7, 6, -9, 2, 3, 3);
  box(6, 5, 0.2, 5, 2, 9, 2);
  const pm = new T.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(studio, 0.03).texture;
  scene.environmentIntensity = 0.75;
  const sun = new T.DirectionalLight("#ffffff", 1.5);
  scene.add(sun);

  let turn = 0, lean = tilt, speed = 0, held = null, moved = 0, visible = false, last = 0, frame = 0;
  const api = { renderer, scene, camera, world, sun, canvas, redraw, dragged: () => moved > 6 };

  function render(dt, now) {
    if (!held) { turn += speed * dt; speed *= Math.pow(0.05, dt); if (!calm) turn += spin * dt; }
    turn = Math.max(-limit, Math.min(limit, turn));
    world.rotation.y = turn; world.rotation.x = 0;
    api.lean = lean;
    onFrame(api, dt, now);
    renderer.render(scene, camera);
  }
  function loop(now) {
    frame = 0;
    if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
    render(dt, now / 1000);
    if (!calm || held || Math.abs(speed) > 0.01) frame = requestAnimationFrame(loop);
  }
  function redraw() { if (visible && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } }

  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; onSize(api, w, h); camera.updateProjectionMatrix();
    render(0, performance.now() / 1000);
    redraw();
  }
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; redraw(); }).observe(canvas);

  canvas.addEventListener("pointerdown", e => { held = { x: e.clientX, y: e.clientY }; moved = 0; speed = 0; canvas.setPointerCapture(e.pointerId); redraw(); });
  canvas.addEventListener("pointermove", e => {
    if (!held) return;
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    held = { x: e.clientX, y: e.clientY }; moved += Math.abs(dx) + Math.abs(dy);
    turn += dx * 0.007; speed = dx * 0.25;
    if (e.pointerType === "mouse") lean = Math.max(0.1, Math.min(1.1, lean + dy * 0.004));
  });
  const drop = () => { held = null; redraw(); };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);
  return api;
}

function look(api, dist, y = 0) {
  api.camera.position.set(0, y + Math.sin(api.lean) * dist, Math.cos(api.lean) * dist);
  api.camera.lookAt(0, y, 0);
}

function atoms(count, detail = 24, extra = {}) {
  const m = new T.InstancedMesh(new T.SphereGeometry(1, detail, Math.round(detail * 0.7)),
    new T.MeshStandardMaterial({ roughness: 0.28, metalness: 0.05, ...extra }), count);
  m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
  for (let i = 0; i < count; i++) m.setColorAt(i, WHITE);
  return m;
}
function put(mesh, i, x, y, z, s, sy = s) { mesh.setMatrixAt(i, mat.compose(pos.set(x, y, z), rot, scl.set(s, sy, s))); }
function sunlight(sun, r, x, y, z) {
  sun.position.set(x, y, z); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 0.1, far: 200 });
  sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04; sun.shadow.radius = 5;
}

/* A 309-atom cuboctahedron, the usual shape of a small metal nanoparticle. */
function cuboctahedron(n) {
  const out = [];
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let k = -n; k <= n; k++) {
    if ((i + j + k) % 2 || Math.abs(i) + Math.abs(j) + Math.abs(k) > 2 * n) continue;
    const m = Math.max(Math.abs(i), Math.abs(j), Math.abs(k)), s = Math.abs(i) + Math.abs(j) + Math.abs(k);
    out.push({ x: i, y: j, z: k, skin: m === n || s === 2 * n, rim: m === n && s === 2 * n });
  }
  return out;
}

function catalyst(canvas) {
  const cluster = cuboctahedron(4), R = 0.74, count = 13;
  const metal = atoms(cluster.length, 28), gas = atoms(count * 3, 20);
  cluster.forEach((a, i) => {
    put(metal, i, a.x, a.y, a.z, R);
    metal.setColorAt(i, a.rim && (a.x + 2 * a.y + 3 * a.z) % 3 === 0 ? GREEN : a.rim ? PALE : WHITE);
  });
  const sites = cluster.filter(a => a.skin).map(a => new T.Vector3(a.x, a.y, a.z));
  const away = () => new T.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.8, Math.random() - 0.5).normalize();
  const fresh = m => {
    const site = sites[Math.floor(Math.random() * sites.length)], out = site.clone().normalize();
    m.at = site.clone().addScaledVector(out, 1.35);
    m.from = m.at.clone().addScaledVector(away().add(out.clone().multiplyScalar(1.5)).normalize(), 2.9);
    m.to = m.at.clone().addScaledVector(away().add(out.clone().multiplyScalar(1.5)).normalize(), 2.9);
    m.axis = away(); m.t = 0; m.life = 6 + Math.random() * 3; m.phase = Math.random() * 6;
    return m;
  };
  const list = Array.from({ length: count }, () => { const m = fresh({}); m.t = Math.random(); return m; });
  const off = [[0, 0, 0], [0.72, 0.28, 0], [-0.62, 0.42, 0.15]], v = new T.Vector3(), o = new T.Vector3();
  return stage(canvas, {
    fov: 28, spin: 0.16, tilt: 0.3,
    onSize(api, w, h) { api.dist = 38 / Math.min(1, w / h); sunlight(api.sun, 12, -9, 14, 10); if (!metal.parent) api.world.add(metal, gas); },
    onFrame(api, dt, now) {
      list.forEach((m, i) => {
        m.t += dt / m.life; if (m.t > 1) fresh(m);
        const a = ease(m.t / 0.4), b = ease((m.t - 0.6) / 0.4);
        v.lerpVectors(m.from, m.at, a); if (b > 0) v.lerpVectors(m.at, m.to, b);
        const s = ease(m.t / 0.12) * ease((1 - m.t) / 0.12), spin = now * 0.9 * (1 - (a - b) * 0.85) + m.phase;
        col.lerpColors(RED, GREEN, ease((m.t - 0.44) / 0.12));
        off.forEach((p, k) => {
          o.set(...p).applyAxisAngle(m.axis, spin).add(v);
          put(gas, i * 3 + k, o.x, o.y, o.z, (k ? 0.4 : 0.56) * s); gas.setColorAt(i * 3 + k, col);
        });
      });
      gas.instanceMatrix.needsUpdate = gas.instanceColor.needsUpdate = true;
      look(api, api.dist);
    }
  });
}

/* AI-guided experiments, simulated.
   Every column is a possible catalyst with a hidden, invented yield.
   A Gaussian process predicts the yield of all columns from the experiments
   done so far, and an upper confidence bound picks the next one to test. */
function search(canvas) {
  const reading = document.getElementById("reading"), again = document.getElementById("again");
  const pause = document.getElementById("pause"), tag = document.getElementById("tag");
  const PRIOR = 0.3, SPREAD = 0.3, NOISE = 1e-4, STEP = 1.15, TALL = 7;
  let cols = 0, rows = 0, dots, truth, tests, from, to, total, blend = 1, wait = 0.6, paused = false;
  let columns, balls, stems, floor;

  const kernel = (a, b) => Math.exp(-((a.u - b.u) ** 2 + (a.v - b.v) ** 2) / (2 * 0.27 ** 2));

  function landscape() {
    const aspect = cols / rows, hills = [], n = Math.round(3 + aspect * 1.6);
    for (let i = 0; i < n; i++) hills.push({
      u: Math.random() * aspect, v: 0.12 + Math.random() * 0.76,
      a: i ? 0.25 + Math.random() * 0.45 : 1, s: 0.2 + Math.random() * 0.14
    });
    const raw = dots.map(d => hills.reduce((m, h) =>
      m + h.a * Math.exp(-((d.u - h.u) ** 2 + (d.v - h.v) ** 2) / (2 * h.s ** 2)), 0));
    const max = Math.max(...raw);
    truth = raw.map(r => 0.06 + 0.88 * r / max);
  }

  // Exact Gaussian process regression through a Cholesky factor.
  function predict() {
    const n = tests.length, L = [], z = [];
    for (let i = 0; i < n; i++) {
      L.push([]);
      for (let j = 0; j <= i; j++) {
        let s = kernel(dots[tests[i]], dots[tests[j]]) + (i === j ? NOISE : 0);
        for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
        L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-9)) : s / L[j][j];
      }
      let y = (truth[tests[i]] - PRIOR) / SPREAD;
      for (let k = 0; k < i; k++) y -= L[i][k] * z[k];
      z.push(y / L[i][i]);
    }
    return dots.map(d => {
      let mean = 0, used = 0; const w = [];
      for (let i = 0; i < n; i++) {
        let s = kernel(d, dots[tests[i]]);
        for (let k = 0; k < i; k++) s -= L[i][k] * w[k];
        w.push(s / L[i][i]); mean += w[i] * z[i]; used += w[i] * w[i];
      }
      return { m: PRIOR + SPREAD * mean, s: Math.sqrt(Math.max(0, 1 - used)) };
    });
  }

  function choose() {
    if (!tests.length) return Math.floor(rows / 2) * cols + Math.floor(cols * 0.3);
    // Survey the map for the first two thirds, then refine the best regions.
    const survey = tests.length < total * 0.67, curious = SPREAD * (survey ? 4 : 0.4);
    const room = survey ? 5 : 1.9; // never test two near-identical options
    let best = -1, value = -Infinity;
    to.forEach((p, i) => {
      const v = p.m + curious * p.s;
      if (v <= value || tests.some(q => (dots[q].x - dots[i].x) ** 2 + (dots[q].z - dots[i].z) ** 2 < room)) return;
      value = v; best = i;
    });
    return best;
  }

  const best = () => tests.reduce((a, b) => truth[b] > truth[a] ? b : a);
  const height = p => 0.18 + (1 - p.s) * Math.max(0, p.m) * TALL;

  function report() {
    const n = tests.length, y = n ? Math.round(100 * truth[best()]) : 0, done = n >= total;
    reading.setAttribute("aria-live", done ? "polite" : "off");
    reading.innerHTML = done
      ? `<strong>${y}% yield</strong> <span>found by testing ${n} of ${dots.length.toLocaleString("en")} options (highest possible: 94%)</span>`
      : `<strong>${y}% yield</strong> <span>is the best after ${n} ${n === 1 ? "experiment" : "experiments"}</span>`;
    pause.disabled = done;
  }

  function experiment(q) {
    if (q < 0 || tests.includes(q) || tests.length >= total) return;
    from = to; tests.push(q); to = predict(); blend = 0; wait = STEP; report();
  }

  function start() {
    paused = false; pause.textContent = "Pause"; tests = []; landscape(); wait = 0.6; blend = 1;
    from = to = dots.map(() => ({ m: PRIOR, s: 1 })); report();
    if (calm) { while (tests.length < total) experiment(choose()); blend = 1; }
  }

  function build(api, c, r) {
    cols = c; rows = r; total = c > 30 ? 24 : 14;
    api.world.clear();
    dots = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++)
      dots.push({ x: i - (cols - 1) / 2, z: j - (rows - 1) / 2, u: i / rows, v: j / rows });
    columns = new T.InstancedMesh(new T.CylinderGeometry(0.43, 0.43, 1, 20), new T.MeshStandardMaterial({ roughness: 0.42 }), dots.length);
    columns.castShadow = columns.receiveShadow = true; columns.frustumCulled = false;
    dots.forEach((_, i) => columns.setColorAt(i, PALE));
    balls = atoms(24, 28); stems = new T.InstancedMesh(new T.CylinderGeometry(0.07, 0.07, 1, 8), new T.MeshStandardMaterial({ color: DEEP, roughness: 0.4 }), 24);
    stems.frustumCulled = false; stems.castShadow = true;
    floor = new T.Mesh(new T.PlaneGeometry(cols * 3, rows * 5), new T.ShadowMaterial({ opacity: 0.13 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    api.world.add(columns, stems, balls, floor);
    start();
  }

  const spot = new T.Vector3(), ray = new T.Raycaster(), mouse = new T.Vector2();
  const api = stage(canvas, {
    fov: 26, spin: 0, tilt: 0.62, limit: 0.42,
    onSize(a, w, h) {
      const small = w < 700;
      if (!dots || small !== (cols < 30)) build(a, small ? 20 : 46, small ? 18 : 17);
      const half = Math.tan(13 * Math.PI / 180) * (w / h);
      a.dist = Math.max((cols * 0.5 + 1) / half + rows * 0.36, 46);
      sunlight(a.sun, cols * 0.62, -cols * 0.4, 26, 14);
    },
    onFrame(a, dt) {
      if (!paused && tests.length < total && !calm) { wait -= dt; if (wait <= 0) experiment(choose()); }
      if (calm) blend = 1; else blend = Math.min(1, blend + dt / 0.8);
      const e = 1 - (1 - blend) ** 3, lead = tests.length ? best() : -1;
      const tops = [];
      dots.forEach((d, i) => {
        const h = mix(height(from[i]), height(to[i]), e), know = 1 - mix(from[i].s, to[i].s, e), m = mix(from[i].m, to[i].m, e);
        tops[i] = h; put(columns, i, d.x, h / 2, d.z, 1, h);
        const g = Math.max(0, Math.min(1, m * 1.15)) * Math.min(1, know * 1.3);
        g < 0.6 ? col.lerpColors(WHITE, GREEN, g / 0.6) : col.lerpColors(GREEN, DEEP, (g - 0.6) / 0.6);
        columns.setColorAt(i, col);
      });
      for (let k = 0; k < 24; k++) {
        const q = tests[k];
        if (q === undefined) { put(balls, k, 0, -50, 0, 0.001); put(stems, k, 0, -50, 0, 0.001); continue; }
        const d = dots[q], fresh = k === tests.length - 1, drop = fresh ? (1 - ease(blend * 1.6)) * 9 : 0, big = q === lead;
        const y = tops[q] + (big ? 2.1 : 1.2) + drop;
        put(balls, k, d.x, y, d.z, big ? 0.85 : 0.5); balls.setColorAt(k, RED);
        put(stems, k, d.x, tops[q] + (y - tops[q]) / 2, d.z, 1, y - tops[q]);
      }
      [columns, balls, stems].forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
      columns.boundingSphere = null;
      look(a, a.dist, 2);
      if (lead >= 0) {
        a.camera.updateMatrixWorld(); a.world.updateMatrixWorld();
        spot.set(dots[lead].x, tops[lead] + 3.3, dots[lead].z).applyMatrix4(a.world.matrixWorld).project(a.camera);
        const w = canvas.clientWidth, x = Math.max(46, Math.min(w - 46, (spot.x + 1) / 2 * w));
        tag.style.transform = `translate(${x}px, ${(1 - spot.y) / 2 * canvas.clientHeight}px) translate(-50%, -100%)`;
      }
      tag.hidden = lead < 0;
    }
  });

  canvas.addEventListener("click", e => {
    if (api.dragged() || tests.length >= total) return;
    const b = canvas.getBoundingClientRect();
    mouse.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(mouse, api.camera);
    const hit = ray.intersectObject(columns)[0];
    if (hit) { experiment(hit.instanceId); api.redraw(); }
  });
  again.addEventListener("click", () => { start(); api.redraw(); });
  pause.addEventListener("click", () => { paused = !paused; pause.textContent = paused ? "Continue" : "Pause"; wait = 0.2; });
}

/* The portrait slab leans gently towards the pointer. */
const slab = document.querySelector(".slab");
if (slab && !calm && matchMedia("(hover: hover)").matches) addEventListener("pointermove", e => {
  slab.style.setProperty("--ry", 20 + (e.clientX / innerWidth - 0.5) * 16 + "deg");
  slab.style.setProperty("--rx", 10 - (e.clientY / innerHeight - 0.5) * 10 + "deg");
}, { passive: true });

try {
  catalyst(document.getElementById("catalyst"));
  search(document.getElementById("search"));
} catch (err) {
  // Without WebGL the page still reads normally; only the scenes are hidden.
  document.documentElement.classList.add("flat");
}
