import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const H = Math.PI / 2;
const EXPLODE = 2.45;

const COLORS = {
  heat: 0xd93829,
  return: 0x1b6db0,
  cold: 0x1565a8,
  hot: 0xe05234,
  drain: 0x556270,
  wp: 0x00854d,
  gas: 0xf2bf00,
  iso: 0x8d97a3
};

// Thermal false-color palette (ironbow-inspired)
const THERM = {
  bg: 0x090718,
  ground: 0x100d26,
  wall: 0x1c1540,
  floor: 0x231b4f,
  cold12: 0x00c2ff,   // 12-14 °C crisp cold water
  cool20: 0x3b4cca,   // ~20 °C room / idle
  warm35: 0xff9e1b,   // 28-42 °C LTV / hotspot / lukewarm backflow
  hot65: 0xff2a1a,    // 60-70 °C CV supply & DHW
  hotCore: 0xffe869   // glowing core
};

const BASE_ROOMS = [
  { id: 'keuken', name: 'Keuken', floor: 0, rects: [[0, 4, 0, 3.5]], kind: 'keuken', labelAt: [1.9, 2.05, 1.9] },
  { id: 'toilet', name: 'Toilet', floor: 0, rects: [[0, 2, 3.5, 5.5]], kind: 'nat', labelAt: [1.0, 2.05, 4.5] },
  { id: 'meterkast', name: 'Hal & meterkast', floor: 0, rects: [[0, 4, 5.5, 8], [2, 4, 3.5, 5.5]], kind: 'hal', labelAt: [1.65, 2.05, 6.85] },
  { id: 'woonkamer', name: 'Woonkamer', floor: 0, rects: [[4, 10, 0, 8]], kind: 'hout', labelAt: [7.0, 2.05, 2.6] },
  { id: 'badkamer', name: 'Badkamer', floor: 1, rects: [[0, 4, 0, 3.5]], kind: 'nat', labelAt: [2.0, 2.05, 1.9] },
  { id: 'installatie', name: 'Zolder / techniek', floor: 1, rects: [[0, 2.6, 3.5, 6.2]], kind: 'beton', labelAt: [1.15, 2.25, 5.1] },
  { id: 'overloop', name: 'Overloop', floor: 1, rects: [[0, 4, 6.2, 8], [2.6, 4, 3.5, 6.2]], kind: 'hout', labelAt: [2.3, 1.95, 7.1] },
  { id: 'slaap1', name: 'Slaapkamer', floor: 1, rects: [[4, 10, 0, 8]], kind: 'hout', labelAt: [7.2, 2.05, 2.2] }
];

const ROOM_CAMS = {
  ketel:     { floor: 1, pos: [4.9, 2.8, 8.6], target: [0.55, 1.15, 4.95], label: '🔍 Ketelruimte' },
  badkamer:  { floor: 1, pos: [5.4, 3.1, 5.4], target: [1.85, 0.85, 1.35], label: '🔍 Badkamer' },
  meterkast: { floor: 0, pos: [4.8, 2.9, 9.8], target: [0.45, 0.75, 6.95], label: '🔍 Meterkast' },
  woonkamer: { floor: 0, pos: [11.6, 4.8, 10.6], target: [6.8, 0.55, 2.8], label: '🔍 Woonkamer' },
  dak:       { floor: 1, pos: [6.5, 4.6, 8.2], target: [2.0, 2.95, 4.05], label: '🔍 Dakdoorvoer' },
  buiten:    { floor: 0, pos: [14.4, 3.8, 6.2], target: [9.8, 0.65, 1.35], label: '🔍 Buitenunit' },
  uitbouw:   { floor: 0, pos: [16.2, 4.6, 8.4], target: [11.4, 0.65, 2.9], label: '🔍 Uitbouw' }
};

/* ---------- Procedural textures & basic builders ---------- */
const TEX = {};
function canvasTex(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function woodTex() {
  return TEX.wood || (TEX.wood = canvasTex(512, (g, s) => {
    const rows = 8, rh = s / rows;
    for (let i = 0; i < rows; i++) {
      const y = i * rh, off = (i * 173) % 256;
      for (let k = -1; k < 3; k++) {
        const x = off + k * (s / 2), l = 61 + ((i * 7 + k * 3 + 10) % 5) * 2.2;
        g.fillStyle = `hsl(31, 38%, ${l}%)`;
        g.fillRect(x, y, s / 2, rh);
        g.strokeStyle = 'rgba(110,70,35,0.12)';
        g.lineWidth = 1.1;
        for (let n = 0; n < 6; n++) {
          const yy = y + 6 + n * (rh - 12) / 5;
          g.beginPath();
          g.moveTo(x, yy);
          g.bezierCurveTo(x + s / 6, yy + 2.5, x + s / 3, yy - 2.5, x + s / 2, yy + 1);
          g.stroke();
        }
        g.fillStyle = 'rgba(70,45,20,0.30)';
        g.fillRect(x, y, 2, rh);
      }
      g.fillStyle = 'rgba(70,45,20,0.28)';
      g.fillRect(0, y, s, 2);
    }
  }));
}

function tileTex(key, h, sat, l, n, grout) {
  return TEX[key] || (TEX[key] = canvasTex(512, (g, s) => {
    g.fillStyle = grout;
    g.fillRect(0, 0, s, s);
    const t = s / n;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const v = ((i * 31 + j * 17) % 7) - 3;
        g.fillStyle = `hsl(${h}, ${sat}%, ${l + v * 0.7}%)`;
        g.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
        g.fillStyle = 'rgba(255,255,255,0.09)';
        g.fillRect(i * t + 2, j * t + 2, t - 4, (t - 4) * 0.32);
      }
    }
  }));
}

function floorMat(kind, w, d) {
  const base = kind === 'keuken' ? tileTex('keuken', 30, 8, 80, 6, '#b9b3aa')
    : kind === 'nat' ? tileTex('nat', 206, 16, 89, 8, '#a9b5c2')
    : kind === 'beton' ? tileTex('beton', 215, 6, 72, 3, '#8f97a0')
    : kind === 'hal' ? tileTex('hal', 215, 8, 58, 5, '#7c848d')
    : woodTex();
  const t = base.clone();
  t.needsUpdate = true;
  const scale = kind === 'hout' ? 2.4 : 1.6;
  t.repeat.set(w / scale, d / scale);
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: kind === 'hout' ? 0.68 : 0.45, metalness: 0 });
  m.userData = { archRole: 'floor' };
  return m;
}

function mat(color, o = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.r ?? 0.6,
    metalness: o.m ?? 0.06,
    transparent: o.t != null,
    opacity: o.t ?? 1,
    emissive: o.e ?? 0x000000,
    emissiveIntensity: o.ei ?? 1,
    depthWrite: o.t == null || o.t > 0.65
  });
  if (o.role) m.userData.archRole = o.role;
  if (o.temp != null) m.userData.tempC = o.temp;
  return m;
}

function shade(obj, role = null) {
  obj.traverse(o => {
    if (o.isMesh) {
      if (role && o.material && !o.material.userData.archRole) o.material.userData.archRole = role;
      const tr = o.material && o.material.transparent;
      o.castShadow = !tr;
      o.receiveShadow = true;
    }
  });
  return obj;
}

function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const g = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  g.position.set(x, y, z);
  return g;
}

function rbox(w, h, d, r, m, x = 0, y = 0, z = 0) {
  const rad = Math.max(0.002, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
  const g = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, rad), m);
  g.position.set(x, y, z);
  return g;
}

function cyl(rt, rb, h, m, x = 0, y = 0, z = 0, seg = 22) {
  const g = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  g.position.set(x, y, z);
  return g;
}

function makeRoomSprite(text, opts = {}) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.font = '700 42px Figtree, "Segoe UI", Arial, sans-serif';
  const tw = Math.min(486, ctx.measureText(text).width + (opts.dot === false ? 66 : 94));
  const x0 = (512 - tw) / 2;
  ctx.shadowColor = 'rgba(30,40,55,0.22)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = opts.bg || '#ffffff';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, 24, tw, 80, 40);
  else ctx.rect(x0, 24, tw, 80);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  if (opts.dot !== false && !opts.bg) {
    ctx.fillStyle = '#e4002b';
    ctx.beginPath();
    ctx.arc(x0 + 38, 64, 9.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = opts.bg ? '#ffffff' : '#36404d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256 + (!opts.bg && opts.dot !== false ? 15 : 0), 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  const w = (opts.w || 1.95) * 0.068;
  sp.scale.set(w, w / 4, 1);
  sp.renderOrder = 8;
  return sp;
}

function makeSpeechSprite(text, tone = 'warn') {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.font = '700 32px Figtree, "Segoe UI", Arial, sans-serif';
  const short = text.length > 44 ? text.slice(0, 43) + '…' : text;
  const tw = Math.min(736, Math.max(260, ctx.measureText(short).width + 76));
  const x0 = (768 - tw) / 2;
  const bg = tone === 'ok' ? '#00854d' : tone === 'err' ? '#c10d1a' : '#36404d';

  ctx.shadowColor = 'rgba(20,30,45,0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = bg;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, 18, tw, 92, 46);
  else ctx.rect(x0, 18, tw, 92);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();

  // Speech pointer triangle
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(368, 110);
  ctx.lineTo(400, 110);
  ctx.lineTo(384, 138);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(short, 384, 65);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  const w = 2.75 * 0.072;
  sp.scale.set(w, w * (160 / 768), 1);
  sp.renderOrder = 19;
  return sp;
}

function makeBadgeSprite(badgeText, titleText, bgHex, borderHex = '#ffffff', wScale = 2.05) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 144;
  const ctx = c.getContext('2d');
  ctx.font = '700 38px Figtree, "Segoe UI", Arial, sans-serif';
  const labelW = ctx.measureText(titleText).width;
  const tw = Math.min(616, Math.max(200, labelW + 148));
  const x0 = (640 - tw) / 2;

  ctx.shadowColor = 'rgba(20,30,45,0.32)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = bgHex;
  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 6;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x0, 22, tw, 96, 48);
  else ctx.rect(x0, 22, tw, 96);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x0 + 48, 70, 31, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = bgHex;
  ctx.font = '800 36px Figtree, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeText, x0 + 48, 72);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 35px Figtree, "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(titleText, x0 + 92, 72);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  const w = wScale * 0.072;
  sp.scale.set(w, w * (144 / 640), 1);
  sp.renderOrder = 22;
  return sp;
}

function makeScreenCanvas(line1, line2, ok = true) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#0d1e2e';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = ok ? '#246b4b' : '#9e1c28';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 122);
  g.fillStyle = ok ? '#7ef2b1' : '#ff8a8a';
  g.font = '700 42px monospace';
  g.textAlign = 'center';
  g.fillText(line1, 128, 56);
  g.fillStyle = ok ? '#b9dcff' : '#ffd166';
  g.font = '700 28px monospace';
  g.fillText(line2, 128, 100);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ---------- Stylized 3D Resident (Bewoner) ---------- */
function makeResident3D(mood = 'cold', bubbleText = '') {
  const g = new THREE.Group();
  const coatCol = mood === 'happy' ? 0x00854d : mood === 'err' ? 0xc10d1a : 0x52677f;
  const skin = mat(0xf2c6a0, { r: 0.65, role: 'prop' });
  const coat = mat(coatCol, { r: 0.7, role: 'prop' });
  const pants = mat(0x2f3844, { r: 0.75, role: 'prop' });
  // Legs
  g.add(cyl(0.065, 0.055, 0.68, pants, -0.09, 0.34, 0));
  g.add(cyl(0.065, 0.055, 0.68, pants, 0.09, 0.34, 0));
  // Torso
  g.add(rbox(0.34, 0.56, 0.22, 0.07, coat, 0, 0.94, 0));
  // Scarf when cold
  if (mood === 'cold') {
    g.add(cyl(0.12, 0.12, 0.08, mat(0xe4002b, { r: 0.7, role: 'prop' }), 0, 1.24, 0));
  }
  // Head & hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 16), skin);
  head.position.set(0, 1.40, 0);
  g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat(0x3b2c22, { r: 0.8, role: 'prop' }));
  hair.position.set(0, 1.42, -0.01);
  g.add(hair);
  if (bubbleText) {
    const sp = makeSpeechSprite(bubbleText, mood === 'happy' ? 'ok' : mood === 'err' ? 'err' : 'warn');
    sp.position.set(0, 1.92, 0);
    g.add(sp);
  }
  return shade(g, 'prop');
}

/* ---------- Pipe geometry helpers (with thermal tagging!) ---------- */
function makePipeMaterial(hex, tempC = 20) {
  const col = thermalMode ? thermalColorForTemp(tempC) : hex;
  const em = thermalMode ? col : 0x000000;
  const ei = thermalMode ? (tempC >= 50 ? 0.65 : tempC >= 28 ? 0.45 : 0.28) : 0;
  const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.32, metalness: thermalMode ? 0.05 : 0.35, emissive: em, emissiveIntensity: ei });
  m.userData = { pipeHex: hex, tempC };
  return m;
}

function thermalColorForTemp(t) {
  if (t <= 15) return THERM.cold12;
  if (t <= 23) return THERM.cool20;
  if (t <= 46) return THERM.warm35;
  return THERM.hot65;
}

function addSegment(a, b, r, material, group) {
  const len = a.distanceTo(b);
  if (len < 0.002) return;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), material);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = !xrayMode && !thermalMode;
  group.add(m);
  const j = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 12, 10), material);
  j.position.copy(b);
  j.castShadow = !xrayMode && !thermalMode;
  group.add(j);
}

function addPipe(pts, r, colorHex, group, tempC = null) {
  const defaultTemp = tempC != null ? tempC
    : (colorHex === COLORS.heat || colorHex === COLORS.hot) ? 62
    : colorHex === COLORS.cold ? 13
    : colorHex === COLORS.return ? 44
    : colorHex === COLORS.wp ? 36 : 20;
  const m = makePipeMaterial(colorHex, defaultTemp);
  const v = pts.map(p => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  for (let i = 0; i < v.length - 1; i++) addSegment(v[i], v[i + 1], r, m, group);
}

/* ---------- Detailed 3D Fixtures & Selectable Parts ---------- */
function makeBoilerUnit(line1 = '1.8 bar', line2 = 'GEREED', ok = true, bodyTemp = 45) {
  const g = new THREE.Group();
  const white = mat(thermalMode ? thermalColorForTemp(bodyTemp) : 0xffffff, { r: 0.2, m: 0.04, e: thermalMode ? thermalColorForTemp(bodyTemp) : 0, ei: thermalMode ? 0.35 : 0 });
  const slate = mat(0x617993, { r: 0.4, m: 0.2 });
  const steel = mat(0xc4ccd4, { r: 0.28, m: 0.75 });
  g.add(rbox(0.34, 0.78, 0.48, 0.04, white, 0.17, 1.56, 0));
  g.add(box(0.31, 0.045, 0.46, slate, 0.16, 1.19, 0));
  const scrTex = makeScreenCanvas(line1, line2, ok);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.12), new THREE.MeshBasicMaterial({ map: scrTex }));
  scr.rotation.y = H;
  scr.position.set(0.345, 1.48, 0);
  g.add(scr);
  g.userData.screen = scr;
  g.add(cyl(0.055, 0.055, 0.95, steel, 0.17, 2.38, 0));
  g.add(cyl(0.085, 0.085, 0.08, mat(0x2f343a, { r: 0.6 }), 0.17, 2.7, 0));
  g.add(cyl(0.075, 0.055, 0.12, mat(0x2f343a, { r: 0.5 }), 0.17, 2.9, 0));
  [[-0.16, COLORS.heat, 65], [-0.05, COLORS.hot, 60], [0.06, COLORS.cold, 13], [0.16, COLORS.return, 48]].forEach(([dz, col, tc]) => {
    g.add(cyl(0.016, 0.016, 0.12, makePipeMaterial(col, tc), 0.17, 1.12, dz));
  });
  return shade(g);
}

function makeRadiatorUnit(width = 1.15, tempC = 21) {
  const g = new THREE.Group();
  const baseCol = thermalMode ? thermalColorForTemp(tempC) : 0xf6f6f4;
  const emCol = thermalMode ? baseCol : 0xff3b1f;
  const emInt = thermalMode ? (tempC >= 50 ? 0.65 : 0.25) : (tempC >= 55 ? 0.42 : 0);
  const rm = new THREE.MeshStandardMaterial({ color: baseCol, roughness: 0.34, metalness: 0.06, emissive: emCol, emissiveIntensity: emInt });
  const count = Math.max(6, Math.round(width / 0.1));
  const start = -((count - 1) * 0.1) / 2;
  for (let i = 0; i < count; i++) {
    g.add(rbox(0.075, 0.56, 0.095, 0.02, rm, start + i * 0.1, 0.43, 0.11));
  }
  g.add(rbox(width, 0.032, 0.105, 0.01, rm, 0, 0.72, 0.11));
  const chrome = mat(0xf0f4f7, { r: 0.1, m: 0.95 });
  g.add(cyl(0.014, 0.014, 0.12, chrome, -width / 2 - 0.04, 0.62, 0.11));
  g.add(cyl(0.024, 0.024, 0.065, mat(0xffffff, { r: 0.2 }), -width / 2 - 0.04, 0.68, 0.11));
  g.userData.radMat = rm;
  return shade(g);
}

function makeWasherUnit() {
  const g = new THREE.Group();
  const white = mat(0xfafbfc, { r: 0.25 });
  const dark = mat(0x2f3640, { r: 0.35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe8f7, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.1 });
  g.add(rbox(0.62, 0.86, 0.6, 0.03, white, 0, 0.43, 0));
  g.add(rbox(0.6, 0.13, 0.02, 0.01, mat(0xe6ebf0, { r: 0.4 }), 0, 0.76, -0.305));
  g.add(cyl(0.026, 0.026, 0.025, dark, 0, 0.76, -0.32).rotateX(H));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 12, 32), dark);
  ring.position.set(0, 0.42, -0.305);
  g.add(ring);
  const door = cyl(0.17, 0.17, 0.02, glass, 0, 0.42, -0.30).rotateX(H);
  g.add(door);
  return shade(g);
}

function makeHeatPumpOutdoor() {
  const g = new THREE.Group();
  const casingCol = thermalMode ? THERM.cold12 : 0xeeeff2;
  const casing = mat(casingCol, { r: 0.35, m: 0.15, e: thermalMode ? THERM.cold12 : 0x7ec8ff, ei: thermalMode ? 0.3 : 0 });
  const dark = mat(0x2b3138, { r: 0.5, m: 0.3 });
  const pad = mat(0x8e959e, { r: 0.9 });
  g.add(box(0.22, 0.08, 0.62, pad, -0.34, 0.04, 0));
  g.add(box(0.22, 0.08, 0.62, pad, 0.34, 0.04, 0));
  g.add(rbox(1.02, 0.78, 0.42, 0.035, casing, 0, 0.47, 0));
  g.add(rbox(1.04, 0.04, 0.44, 0.015, mat(0x52677f, { r: 0.4 }), 0, 0.87, 0));
  const shroud = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.28, 32), dark);
  shroud.position.set(-0.16, 0.47, 0.214);
  g.add(shroud);
  g.add(cyl(0.24, 0.24, 0.02, mat(0x1b2026, { r: 0.8 }), -0.16, 0.47, 0.205).rotateX(H));
  const fan = new THREE.Group();
  fan.position.set(-0.16, 0.47, 0.215);
  fan.add(cyl(0.055, 0.055, 0.03, dark, 0, 0, 0).rotateX(H));
  for (let i = 0; i < 3; i++) {
    const blade = rbox(0.08, 0.21, 0.012, 0.005, mat(0x3a434e, { r: 0.35 }), 0, 0.11, 0);
    const holder = new THREE.Group();
    holder.rotation.z = (i * Math.PI * 2) / 3;
    blade.rotation.y = 0.35;
    holder.add(blade);
    fan.add(holder);
  }
  g.add(fan);
  g.userData.fan = fan;
  g.userData.casingMat = casing;
  g.add(rbox(0.22, 0.56, 0.01, 0.005, mat(0xdce1e7, { r: 0.4 }), 0.32, 0.47, 0.213));
  return shade(g);
}

function makePart3D(partId, tempOverride = null) {
  const g = new THREE.Group();
  const brass = mat(0xc79a4b, { r: 0.25, m: 0.88 });
  const chrome = mat(0xf0f4f8, { r: 0.1, m: 0.96 });
  const red = mat(0xd92b2b, { r: 0.32, m: 0.1 });
  const blue = mat(0x1565a8, { r: 0.32, m: 0.15 });
  const green = mat(0x00854d, { r: 0.35 });
  const pvc = mat(0x505b68, { r: 0.45, m: 0.08 });
  const black = mat(0x23282e, { r: 0.4, m: 0.2 });

  if (partId === 'expansievat') {
    const tCol = thermalMode ? thermalColorForTemp(tempOverride ?? 22) : 0xd63629;
    const vessel = mat(tCol, { r: 0.3, m: 0.18, e: thermalMode ? tCol : 0, ei: thermalMode ? 0.4 : 0 });
    g.add(cyl(0.17, 0.17, 0.30, vessel, 0, 0, 0));
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 14), vessel);
    top.scale.set(1, 0.55, 1);
    top.position.y = 0.15;
    const bot = top.clone();
    bot.position.y = -0.15;
    g.add(top, bot);
    g.add(cyl(0.174, 0.174, 0.03, black, 0, 0, 0));
    g.add(cyl(0.025, 0.025, 0.1, brass, 0, 0.27, 0));
  } else if (partId === 'ontluchter') {
    g.add(cyl(0.055, 0.05, 0.13, brass, 0, 0.06, 0));
    g.add(cyl(0.02, 0.02, 0.06, brass, 0, -0.02, 0));
    g.add(cyl(0.018, 0.018, 0.035, red, 0.02, 0.14, 0));
  } else if (partId === 'overstort3' || partId === 'overstort8_fake') {
    const capCol = partId === 'overstort3' ? red : blue;
    g.add(cyl(0.04, 0.04, 0.1, brass, 0, 0, 0));
    g.add(cyl(0.046, 0.042, 0.075, capCol, 0, 0.085, 0));
    g.add(cyl(0.024, 0.024, 0.09, brass, 0, -0.04, 0.045).rotateX(H));
  } else if (partId === 'inlaatcombi') {
    g.add(cyl(0.032, 0.032, 0.22, brass, 0, 0, 0));
    g.add(cyl(0.038, 0.038, 0.07, green, 0.055, 0.02, 0).rotateZ(H));
    g.add(rbox(0.03, 0.08, 0.03, 0.008, black, -0.055, 0.04, 0));
    g.add(cyl(0.03, 0.018, 0.08, black, 0.065, -0.06, 0));
  } else if (partId === 'vulkraan') {
    g.add(cyl(0.028, 0.028, 0.12, brass, 0, 0, 0).rotateZ(H));
    g.add(rbox(0.09, 0.025, 0.025, 0.008, red, 0, 0.055, 0));
    g.add(cyl(0.022, 0.018, 0.07, brass, 0, -0.05, 0.03).rotateX(0.5));
  } else if (partId === 'keerklep_ea') {
    g.add(cyl(0.042, 0.042, 0.18, brass, 0, 0, 0));
    g.add(cyl(0.05, 0.05, 0.035, brass, 0, 0.07, 0));
    g.add(cyl(0.05, 0.05, 0.035, brass, 0, -0.07, 0));
    g.add(cyl(0.018, 0.018, 0.05, green, 0.045, 0, 0).rotateZ(H));
  } else if (partId === 'beluchte_kraan') {
    g.add(cyl(0.024, 0.024, 0.14, chrome, 0, 0, 0).rotateX(H));
    g.add(cyl(0.032, 0.032, 0.045, chrome, 0, 0.05, -0.02));
    g.add(rbox(0.08, 0.024, 0.024, 0.008, blue, 0, 0.05, 0.04));
    g.add(cyl(0.018, 0.015, 0.08, chrome, 0, -0.05, 0.04));
  } else if (partId === 'sifon') {
    const white = mat(0xffffff, { r: 0.25 });
    const waterSeal = new THREE.MeshStandardMaterial({ color: 0x3ea4f5, transparent: true, opacity: 0.72, roughness: 0.1 });
    g.add(cyl(0.024, 0.024, 0.16, white, 0, 0.09, 0));
    g.add(cyl(0.055, 0.052, 0.15, white, 0, -0.03, 0));
    g.add(cyl(0.058, 0.058, 0.06, waterSeal, 0, -0.06, 0));
    g.add(cyl(0.024, 0.024, 0.16, white, 0, 0.01, -0.08).rotateX(H));
  } else if (partId === 'ontspanning') {
    g.add(cyl(0.062, 0.062, 0.22, pvc, 0, 0, 0));
    g.add(cyl(0.12, 0.075, 0.08, pvc, 0, 0.15, 0));
  } else if (partId === 'tstuk45') {
    g.add(cyl(0.06, 0.06, 0.26, pvc, 0, 0, 0));
    const br = cyl(0.05, 0.05, 0.22, pvc, 0, 0.04, -0.08);
    br.rotation.x = Math.PI / 4;
    g.add(br);
  } else if (partId === 'tstuk90_fake') {
    g.add(cyl(0.06, 0.06, 0.26, pvc, 0, 0, 0));
    g.add(cyl(0.05, 0.05, 0.22, red, 0, 0, -0.1).rotateX(H));
  } else if (partId === 'vuilscheider') {
    g.add(cyl(0.065, 0.065, 0.24, black, 0, 0, 0));
    g.add(cyl(0.072, 0.072, 0.05, brass, 0, 0.04, 0));
    g.add(cyl(0.022, 0.022, 0.06, brass, 0, 0.15, 0));
  } else if (partId === 'buffervat') {
    const tCol = thermalMode ? THERM.warm35 : 0xf2f4f7;
    const tank = mat(tCol, { r: 0.28, m: 0.12, e: thermalMode ? tCol : 0, ei: thermalMode ? 0.38 : 0 });
    g.add(cyl(0.24, 0.24, 0.72, tank, 0, 0.12, 0));
    g.add(cyl(0.242, 0.242, 0.04, mat(0x617993, { r: 0.4 }), 0, 0.47, 0));
    g.add(cyl(0.04, 0.04, 0.02, mat(0xffffff), 0, 0.26, 0.242).rotateX(H));
  } else if (partId === 'ltv_verdeler' || partId === 'htv_verdeler_fake') {
    const rvs = mat(0xd2dae2, { r: 0.22, m: 0.88 });
    g.add(rbox(0.08, 0.06, 0.52, 0.012, rvs, 0, 0.16, 0));
    g.add(rbox(0.08, 0.06, 0.52, 0.012, rvs, 0, -0.02, 0));
    for (let i = 0; i < 4; i++) {
      const z = -0.18 + i * 0.12;
      g.add(cyl(0.016, 0.016, 0.05, red, 0, 0.21, z));
      g.add(cyl(0.018, 0.018, 0.055, mat(0xffffff), 0, 0.035, z));
      g.add(cyl(0.011, 0.011, 0.24, makePipeMaterial(COLORS.heat, 36), 0.02, -0.14, z));
      g.add(cyl(0.011, 0.011, 0.16, makePipeMaterial(COLORS.return, 30), -0.02, -0.10, z + 0.03));
    }
    if (partId === 'htv_verdeler_fake') {
      g.add(cyl(0.075, 0.075, 0.14, black, 0.06, 0.08, -0.32).rotateZ(H));
      g.add(cyl(0.055, 0.055, 0.04, red, 0.13, 0.08, -0.32).rotateZ(H));
    }
  } else if (partId === 'maxthermostaat') {
    g.add(rbox(0.11, 0.13, 0.09, 0.02, mat(0xf5f6f8, { r: 0.3 }), 0, 0.06, 0));
    g.add(cyl(0.032, 0.032, 0.025, mat(0xe86a17, { r: 0.35 }), 0.055, 0.06, 0).rotateZ(H));
    g.add(cyl(0.04, 0.04, 0.03, brass, 0, -0.02, 0).rotateZ(H));
  }
  return shade(g);
}

/* ---------- Per-Job 3D Spatial Metadata ---------- */
const JOB_3D = {
  wb01: {
    rooms: ['ketel', 'woonkamer', 'badkamer', 'meterkast'],
    resident: { floor: 0, pos: [5.4, 0, 5.2], rot: 0.4, idleMsg: 'Wordt het al warm in huis?', okMsg: 'Heerlijk 21 °C en warm douchewater!' },
    cam: { pos: [15.2, 12.0, 17.6], target: [3.8, 3.1, 4.1] },
    slots: {
      slotA: { floor: 1, pos: [0.42, 0.82, 5.82], labelPos: [0.60, 1.42, 6.05], camOffset: [4.6, 3.0, 4.6] },
      slotB: { floor: 1, pos: [0.34, 2.34, 3.88], labelPos: [0.60, 2.68, 3.72], camOffset: [4.6, 2.8, 4.5] },
      slotC: { floor: 1, pos: [0.34, 0.98, 4.35], labelPos: [0.62, 1.32, 4.02], camOffset: [4.5, 2.9, 4.4] },
      slotD: { floor: 1, pos: [0.34, 0.74, 4.95], labelPos: [0.75, 0.34, 4.82], camOffset: [4.5, 2.9, 4.5] },
      slotE: { floor: 1, pos: [1.35, 0.48, 5.45], labelPos: [1.75, 0.90, 5.55], camOffset: [4.6, 3.0, 4.6] }
    }
  },
  wb02: {
    rooms: ['ketel', 'woonkamer', 'meterkast'],
    resident: { floor: 0, pos: [5.4, 0, 5.2], rot: 0.4, idleMsg: 'Mijn ketel valt steeds op drukstoring!', okMsg: 'Top, de druk blijft nu keurig stabiel!' },
    cam: { pos: [15.6, 12.2, 18.0], target: [4.0, 3.0, 4.1] },
    probes: {
      manometer:   { floor: 1, pos: [0.42, 1.52, 4.90], labelPos: [0.58, 1.88, 4.90], short: 'CV-manometer', camOffset: [4.4, 2.8, 4.4] },
      overstort:   { floor: 1, pos: [0.36, 0.92, 4.35], labelPos: [0.58, 1.18, 4.20], short: 'Overstort 3 bar', camOffset: [4.4, 2.8, 4.4] },
      expansievat: { floor: 1, pos: [0.45, 0.82, 5.82], labelPos: [0.60, 1.42, 6.02], short: 'Expansievat', camOffset: [4.6, 2.9, 4.6] },
      leidingen:   { floor: 1, pos: [1.18, 0.55, 4.90], labelPos: [1.35, 0.92, 4.90], short: 'Aanvoer/Retour', camOffset: [4.6, 3.0, 4.6] },
      radiator:    { floor: 0, pos: [7.00, 0.62, 0.32], labelPos: [7.00, 1.12, 0.45], short: 'Radiator BG', camOffset: [4.2, 3.4, 5.6] }
    }
  },
  wb03: {
    rooms: ['badkamer', 'meterkast', 'dak'],
    resident: { floor: 1, pos: [3.35, 0, 2.25], rot: -0.7, idleMsg: 'Fijn als wasmachine en afvoer veilig zijn!', okMsg: 'Alles loopt vlot weg zonder rioollucht!' },
    cam: { pos: [15.6, 12.4, 18.0], target: [3.6, 3.2, 3.8] },
    slots: {
      slotA: { floor: 0, pos: [0.26, 0.55, 6.72], labelPos: [0.55, 0.98, 6.72], camOffset: [4.8, 3.2, 4.6] },
      slotB: { floor: 1, pos: [1.05, 1.10, 3.30], labelPos: [1.05, 1.48, 3.15], camOffset: [4.5, 3.1, 4.6] },
      slotC: { floor: 1, pos: [2.70, 0.58, 0.34], labelPos: [2.70, 0.34, 0.65], camOffset: [4.2, 3.0, 4.8] },
      slotD: { floor: 1, pos: [2.35, 3.08, 3.95], labelPos: [2.55, 3.50, 3.95], camOffset: [5.2, 3.2, 5.2] },
      slotE: { floor: 1, pos: [2.35, 0.24, 3.55], labelPos: [2.65, 0.62, 3.45], camOffset: [4.6, 3.2, 4.6] }
    }
  },
  wb04: {
    rooms: ['badkamer', 'dak', 'meterkast'],
    resident: { floor: 1, pos: [3.25, 0, 1.85], rot: -0.8, idleMsg: 'Bah, rioollucht in de badkamer!', okMsg: 'Frisse lucht én veilig kraanwater, top!' },
    cam: { pos: [15.8, 12.5, 18.2], target: [3.6, 3.2, 3.9] },
    probes: {
      sifon:     { floor: 1, pos: [1.15, 0.22, 0.75], labelPos: [1.15, 0.66, 0.85], short: 'Douche-sifon', camOffset: [4.4, 3.2, 4.8] },
      dak:       { floor: 1, pos: [2.35, 3.10, 3.95], labelPos: [2.55, 3.52, 3.95], short: 'Standleiding dak', camOffset: [5.2, 3.0, 5.2] },
      meter:     { floor: 0, pos: [0.26, 0.58, 7.20], labelPos: [0.55, 1.02, 7.20], short: 'Watermeter', camOffset: [4.8, 3.2, 4.5] },
      schacht:   { floor: 1, pos: [2.18, 1.10, 3.72], labelPos: [2.55, 1.48, 3.72], short: 'Leidingschacht', camOffset: [4.8, 3.0, 4.8] },
      warmkraan: { floor: 1, pos: [2.70, 1.02, 0.28], labelPos: [2.70, 1.42, 0.35], short: 'Warmwaterkraan', camOffset: [4.2, 3.0, 4.8] }
    }
  },
  wb05: {
    defaultFloor: 'bg',
    rooms: ['woonkamer', 'buiten', 'meterkast'],
    resident: { floor: 0, pos: [5.2, 0, 5.5], rot: 0.5, idleMsg: 'Hopelijk draait de warmtepomp lekker zuinig!', okMsg: 'Warme vloer en een superhoge COP!' },
    cam: { pos: [14.2, 9.6, 15.2], target: [6.4, 0.6, 3.6] },
    slots: {
      slotA: { floor: 0, pos: [9.15, 0.44, 1.65], labelPos: [9.15, 0.98, 1.85], camOffset: [4.0, 3.0, 4.4] },
      slotB: { floor: 0, pos: [8.05, 0.52, 0.85], labelPos: [8.05, 1.38, 0.85], camOffset: [4.0, 3.0, 4.4] },
      slotC: { floor: 0, pos: [5.55, 0.56, 0.85], labelPos: [5.55, 1.22, 0.95], camOffset: [4.0, 3.0, 4.5] },
      slotD: { floor: 0, pos: [6.75, 0.88, 0.85], labelPos: [6.75, 1.36, 0.85], camOffset: [4.0, 3.0, 4.4] }
    }
  },
  wb06: {
    uitbouw: true,
    rooms: ['uitbouw', 'ketel', 'badkamer', 'woonkamer'],
    resident: { floor: 0, pos: [10.6, 0, 4.5], rot: -0.5, idleMsg: 'Brr, hier in de uitbouw blijft het ijskoud!', okMsg: 'Eindelijk warm in de uitbouw én 38 °C douche!' },
    cam: { pos: [19.6, 13.4, 21.0], target: [6.5, 2.5, 3.6] },
    probes: {
      drieweg: { floor: 1, pos: [0.42, 1.05, 4.78], labelPos: [0.62, 1.36, 4.65], short: 'Driewegklep', camOffset: [4.5, 2.9, 4.5] },
      rad1:    { floor: 0, pos: [4.85, 0.62, 0.32], labelPos: [4.85, 1.12, 0.42], short: 'Radiator 1 (dichtbij)', camOffset: [4.2, 3.4, 5.4] },
      rad2:    { floor: 0, pos: [12.45, 0.62, 3.10], labelPos: [12.25, 1.15, 3.10], short: 'Radiator 2 (uitbouw)', camOffset: [4.2, 3.5, 5.0] },
      douche:  { floor: 1, pos: [0.48, 1.08, 0.30], labelPos: [0.68, 1.46, 0.40], short: 'Douchekraan', camOffset: [4.3, 3.0, 4.8] },
      vat:     { floor: 1, pos: [0.45, 0.82, 5.78], labelPos: [0.62, 1.32, 5.78], short: 'Expansievat', camOffset: [4.6, 2.9, 4.6] }
    }
  }
};

/* ---------- Engine State ---------- */
let renderer = null, scene = null, camera = null, controls = null, raycaster = null, pointer = null;
let groundMesh = null, pathMesh = null;
let initialized = false, webglSupported = true, active = false;
let currentJobId = null, floorMode = 'beide';
let xrayMode = false, thermalMode = false;
let lastJob = null, lastState = null;

const houseRoot = new THREE.Group();
const floorGroups = [new THREE.Group(), new THREE.Group()];
const jobStaticGroup = [new THREE.Group(), new THREE.Group()];
const pipeWorldGroup = new THREE.Group();
const markerGroup = new THREE.Group();
const flowGroup = new THREE.Group();
const fxGroup = new THREE.Group();

let hitMeshes = [];
let camGoal = null;
let flows = [], drips = [], bubbles = [], odors = [], sprays = [], jets = [];
let dynRefs = {};

function disposeClear(grp) {
  grp.children.slice().forEach(ch => {
    grp.remove(ch);
    ch.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (m) {
        if (m.map && !Object.values(TEX).includes(m.map)) m.map.dispose();
        if (typeof m.dispose === 'function') m.dispose();
      }
    });
  });
}

function floorY(f) {
  return f === 0 ? 0 : (floorMode === 'beide' ? 2.8 + EXPLODE : 2.8);
}

/* ---------- Apply X-ray & Thermal Visual Modes to Base House ---------- */
function applyArchModes() {
  if (!scene) return;
  scene.background.setHex(thermalMode ? THERM.bg : 0xeaedf1);
  scene.fog.color.setHex(thermalMode ? THERM.bg : 0xeaedf1);
  if (groundMesh) groundMesh.material.color.setHex(thermalMode ? THERM.ground : 0xc9d6bf);
  if (pathMesh) pathMesh.material.color.setHex(thermalMode ? 0x1a1538 : 0xd9dcdf);

  floorGroups.forEach((fg, fIdx) => {
    fg.traverse(o => {
      if (!o.isMesh || !o.material) return;
      // Skip jobStaticGroup children (handled in buildJobInstallation)
      let p = o.parent;
      while (p) { if (p === jobStaticGroup[0] || p === jobStaticGroup[1]) return; p = p.parent; }

      const role = o.material.userData?.archRole;
      if (!role) return;
      if (o.material.userData.origColor == null && o.material.color) {
        o.material.userData.origColor = o.material.color.getHex();
        o.material.userData.origMap = o.material.map || null;
        o.material.userData.origOpacity = o.material.opacity ?? 1;
        o.material.userData.origTrans = !!o.material.transparent;
      }

      if (thermalMode) {
        o.material.map = null;
        o.material.color.setHex(role === 'floor' ? THERM.floor : THERM.wall);
      } else {
        o.material.map = o.material.userData.origMap;
        o.material.color.setHex(o.material.userData.origColor);
      }

      if (xrayMode) {
        o.material.transparent = true;
        o.material.opacity = role === 'floor' ? 0.20 : 0.14;
        o.material.depthWrite = false;
      } else {
        o.material.transparent = o.material.userData.origTrans;
        o.material.opacity = o.material.userData.origOpacity;
        o.material.depthWrite = !o.material.transparent || o.material.opacity > 0.65;
      }
      o.material.needsUpdate = true;
    });
  });
}

/* ---------- Build Architectural House ---------- */
function buildBaseHouse(withUitbouw) {
  floorGroups.forEach(fg => {
    fg.children.slice().forEach(c => {
      if (c !== jobStaticGroup[0] && c !== jobStaticGroup[1]) fg.remove(c);
    });
  });
  if (!floorGroups[0].children.includes(jobStaticGroup[0])) floorGroups[0].add(jobStaticGroup[0]);
  if (!floorGroups[1].children.includes(jobStaticGroup[1])) floorGroups[1].add(jobStaticGroup[1]);

  const plaster = mat(0xf5f2ed, { r: 0.92, role: 'wall' });
  const plasterIn = mat(0xfbfaf7, { r: 0.9, role: 'wall' });
  const cap = mat(0x36404d, { r: 0.78, role: 'wall' });
  const concrete = mat(0xb4bac2, { r: 0.95, role: 'floor' });
  const frameM = mat(0x36404d, { r: 0.5, m: 0.2, role: 'wall' });
  const glassM = new THREE.MeshStandardMaterial({ color: 0xbfdcf0, emissive: 0x9cc7e8, emissiveIntensity: 0.34, roughness: 0.06, metalness: 0.25 });

  for (let f = 0; f < 2; f++) {
    const g = new THREE.Group();
    g.add(box(10.5, f === 0 ? 0.32 : 0.22, 8.5, concrete, 5, f === 0 ? -0.28 : -0.23, 4));

    BASE_ROOMS.filter(r => r.floor === f).forEach(r => {
      r.rects.forEach(([x0, x1, z0, z1]) => {
        g.add(box(x1 - x0, 0.12, z1 - z0, floorMat(r.kind, x1 - x0, z1 - z0), (x0 + x1) / 2, -0.06, (z0 + z1) / 2));
      });
      const lbl = makeRoomSprite(r.name, { w: r.id === 'meterkast' || r.id === 'installatie' ? 2.15 : 1.85 });
      lbl.position.set(...r.labelAt);
      g.add(lbl);
    });

    const wall = (w, h, d, x, z, m = plaster) => {
      g.add(box(w, h, d, m, x, h / 2, z));
      g.add(box(w + 0.004, 0.025, d + 0.004, cap, x, h + 0.0125, z));
    };

    wall(10.3, 2.6, 0.15, 5, -0.075);
    wall(0.15, 2.6, 8.0, -0.075, 4);
    if (f === 0 && withUitbouw) {
      wall(0.15, 0.42, 1.3, 10.075, 0.65);
      wall(0.15, 0.42, 2.5, 10.075, 6.75);
    } else {
      wall(0.15, 0.42, 8.3, 10.075, 4);
    }
    wall(10.15, 0.42, 0.15, 5, 8.075);

    const win = (cx, cz, w, h, y, alongX) => {
      const fw = alongX ? [w + 0.1, h + 0.1, 0.04] : [0.04, h + 0.1, w + 0.1];
      const gw = alongX ? [w, h, 0.045] : [0.045, h, w];
      const ox = alongX ? 0 : 0.012, oz = alongX ? 0.012 : 0;
      g.add(box(...fw, frameM, cx + ox, y, cz + oz));
      g.add(box(...gw, glassM, cx + ox * 1.6, y, cz + oz * 1.6));
      g.add(alongX ? box(0.035, h, 0.05, frameM, cx, y, cz + 0.02) : box(0.05, h, 0.035, frameM, cx + 0.02, y, cz));
      g.add(alongX ? box(w + 0.16, 0.04, 0.12, mat(0xffffff, { r: 0.4, role: 'wall' }), cx, y - h / 2 - 0.05, cz + 0.06)
        : box(0.12, 0.04, w + 0.16, mat(0xffffff, { r: 0.4, role: 'wall' }), cx + 0.06, y - h / 2 - 0.05, cz));
    };
    win(7.0, 0, 2.1, 1.22, 1.56, true);
    win(f === 0 ? 1.45 : 2.1, 0, f === 0 ? 1.2 : 0.85, f === 0 ? 0.88 : 0.62, f === 0 ? 1.66 : 1.84, true);
    win(0, 2.1, 0.9, 1.08, 1.6, false);

    const iw = (x0, z0, x1, z1, h = 0.88) => {
      const w = Math.abs(x1 - x0) || 0.1, d = Math.abs(z1 - z0) || 0.1;
      wall(w, h, d, (x0 + x1) / 2, (z0 + z1) / 2, plasterIn);
    };
    if (f === 0) {
      iw(4, 0, 4, 2.0, 0.88);
      iw(4, 3.2, 4, 5.5, 0.88);
      iw(4, 6.6, 4, 8, 0.88);
      iw(0, 3.5, 2.0, 3.5, 0.88);
      iw(2, 3.5, 2, 5.5, 0.88);
      iw(0, 5.5, 2, 5.5, 0.88);
    } else {
      iw(4, 0, 4, 5.5, 0.65);
      iw(0, 3.5, 2.0, 3.5, 0.52);
      iw(2.6, 4.1, 2.6, 6.2, 0.42);
      iw(0, 6.2, 2.6, 6.2, 0.42);
    }

    g.add(box(0.6, 2.74, 0.6, mat(0x617993, { t: 0.16 }), 2.3, 1.37, 3.8));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 2.74, 0.6)), new THREE.LineBasicMaterial({ color: 0x617993 }));
    edges.position.set(2.3, 1.37, 3.8);
    g.add(edges);

    if (f === 0) {
      g.add(rbox(1.5, 0.82, 0.58, 0.015, mat(0xeeeae4, { r: 0.45, role: 'prop' }), 1.45, 0.45, 0.30));
      g.add(rbox(1.54, 0.04, 0.62, 0.012, mat(0x3a3f45, { r: 0.28, role: 'prop' }), 1.45, 0.88, 0.31));
      g.add(rbox(0.48, 0.03, 0.38, 0.01, mat(0xc9d0d7, { r: 0.25, m: 0.85, role: 'prop' }), 1.45, 0.90, 0.30));
      g.add(cyl(0.015, 0.018, 0.26, mat(0xf2f5f7, { r: 0.1, m: 0.95, role: 'prop' }), 1.45, 1.03, 0.08));
      g.add(rbox(0.16, 1.12, 0.56, 0.02, mat(0xe9edf1, { r: 0.5, role: 'prop' }), 0.09, 0.56, 4.5));
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.19, 24, 16), mat(0xffffff, { r: 0.2, role: 'prop' }));
      bowl.scale.set(1.35, 0.58, 0.95);
      bowl.position.set(0.38, 0.38, 4.5);
      g.add(bowl);
      g.add(rbox(0.5, 0.03, 0.36, 0.012, mat(0xffffff, { r: 0.2, role: 'prop' }), 0.38, 0.45, 4.5));
      g.add(rbox(0.07, 2.2, 1.5, 0.02, mat(0xd2b48c, { r: 0.6, role: 'prop' }), 0.035, 1.1, 7.05));
      g.add(rbox(0.2, 0.3, 0.28, 0.03, mat(0xd9d4c4, { r: 0.4, role: 'prop' }), 0.14, 1.12, 6.55));
      g.add(box(1.1, 0.04, 0.55, concrete, 2.55, 0.0, 8.42));
      g.add(box(0.85, 0.015, 0.5, mat(0x5a4a3f, { r: 0.95, role: 'prop' }), 2.55, 0.01, 7.65));
      for (let st = 0; st < 8; st++) {
        g.add(rbox(0.68, 0.045, 0.24, 0.008, mat(0xc79f72, { r: 0.55, role: 'prop' }), 3.52, 0.22 + st * 0.24, 7.55 - st * 0.23));
      }
      g.add(box(2.9, 0.012, 2.1, mat(0xd8d2c7, { r: 0.95, role: 'prop' }), 7.2, 0.008, 5.05));
      const sofaM = mat(0x617993, { r: 0.85, role: 'prop' });
      g.add(rbox(2.2, 0.42, 0.82, 0.08, sofaM, 7.2, 0.21, 5.75));
      g.add(rbox(2.2, 0.42, 0.22, 0.06, sofaM, 7.2, 0.56, 6.06));
      g.add(rbox(0.95, 0.32, 0.55, 0.03, mat(0xa67c52, { r: 0.55, role: 'prop' }), 7.2, 0.16, 4.65));
      g.add(rbox(0.03, 0.12, 0.12, 0.02, mat(0xffffff, { r: 0.2, role: 'prop' }), 4.07, 1.42, 2.35));
      g.add(cyl(0.04, 0.04, 0.032, mat(0x142230, { e: 0x2b7bd9, ei: 0.5 }), 4.08, 1.42, 2.35).rotateZ(H));

      if (withUitbouw) {
        g.add(box(2.9, 0.32, 5.2, concrete, 11.45, -0.28, 3.1));
        g.add(box(2.8, 0.12, 5.0, floorMat('hout', 2.8, 5.0), 11.4, -0.06, 3.1));
        wall(2.95, 2.6, 0.15, 11.45, 0.525);
        wall(0.15, 0.42, 5.15, 12.875, 3.1);
        wall(2.95, 0.42, 0.15, 11.45, 5.675);
        win(11.45, 0.6, 1.9, 1.25, 1.56, true);
        g.add(rbox(1.3, 0.05, 0.8, 0.015, mat(0xa67c52, { r: 0.5, role: 'prop' }), 11.2, 0.74, 3.1));
        [[-0.55, -0.32], [0.55, -0.32], [-0.55, 0.32], [0.55, 0.32]].forEach(([dx, dz]) => {
          g.add(cyl(0.025, 0.02, 0.74, frameM, 11.2 + dx, 0.37, 3.1 + dz));
        });
        const ul = makeRoomSprite('Uitbouw woonkamer', { w: 2.2 });
        ul.position.set(11.35, 2.05, 1.9);
        g.add(ul);
      }
    } else {
      const white = mat(0xffffff, { r: 0.2, role: 'prop' }), chrome = mat(0xf0f4f7, { r: 0.1, m: 0.95, role: 'prop' });
      g.add(rbox(0.92, 0.05, 0.92, 0.02, white, 0.62, 0.025, 0.50));
      g.add(box(0.014, 1.92, 0.92, new THREE.MeshPhysicalMaterial({ color: 0xdff1fb, transparent: true, opacity: 0.28, roughness: 0.03 }), 1.08, 0.98, 0.50));
      g.add(cyl(0.013, 0.013, 1.05, chrome, 0.38, 1.48, 0.09));
      g.add(cyl(0.11, 0.11, 0.02, chrome, 0.38, 2.02, 0.26));
      g.add(rbox(0.28, 0.065, 0.065, 0.025, chrome, 0.38, 1.06, 0.10));
      g.add(rbox(0.66, 0.13, 0.46, 0.035, white, 2.7, 0.84, 0.28));
      g.add(rbox(0.6, 0.68, 0.015, 0.006, mat(0xd6e8f2, { r: 0.02, m: 1, role: 'prop' }), 2.7, 1.50, 0.03));
      g.add(cyl(0.014, 0.014, 0.16, chrome, 2.7, 0.98, 0.11));

      const roofM = mat(0x3a434e, { t: 0.78, r: 0.75, role: 'wall' });
      g.add(box(2.85, 0.09, 2.35, roofM, 1.38, 2.72, 4.45));
      const roofEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.85, 0.09, 2.35)), new THREE.LineBasicMaterial({ color: 0x36404d }));
      roofEdges.position.set(1.38, 2.72, 4.45);
      g.add(roofEdges);
      const rl = makeRoomSprite('Dakvlak', { w: 1.35, bg: '#52677f', dot: false });
      rl.position.set(0.65, 2.95, 3.6);
      g.add(rl);

      g.add(rbox(1.75, 0.34, 2.05, 0.05, mat(0xe6e1d8, { r: 0.8, role: 'prop' }), 7.5, 0.17, 1.35));
      g.add(rbox(1.68, 0.14, 1.35, 0.06, mat(0x617993, { r: 0.85, role: 'prop' }), 7.5, 0.36, 1.65));
      g.add(rbox(0.65, 0.10, 0.38, 0.04, mat(0xffffff, { r: 0.7, role: 'prop' }), 7.05, 0.38, 0.62));
      g.add(rbox(0.65, 0.10, 0.38, 0.04, mat(0xffffff, { r: 0.7, role: 'prop' }), 7.95, 0.38, 0.62));
    }

    floorGroups[f].add(shade(g));
  }
  applyArchModes();
}

/* ---------- Build Job-Specific Static Fixtures, Resident & Pipes ---------- */
function buildJobInstallation(job, state) {
  jobStaticGroup.forEach(disposeClear);
  disposeClear(pipeWorldGroup);
  dynRefs = {};

  const y0 = floorY(0), y1 = floorY(1);
  const f0Vis = floorGroups[0].visible, f1Vis = floorGroups[1].visible;
  const P0 = (x, y, z) => new THREE.Vector3(x, y0 + y, z);
  const P1 = (x, y, z) => new THREE.Vector3(x, y1 + y, z);
  const variant = state.variantIndex || 0;
  const fault = state.faultSim || null;

  // Resident in the house with live reaction speech bubble!
  const resMeta = JOB_3D[job.id]?.resident;
  if (resMeta) {
    const happy = state.solved || (job.mode === 'build' ? state.completedTests.size > 0 : state.repaired);
    const mood = fault ? 'err' : happy ? 'happy' : 'cold';
    const msg = fault ? fault.bubble : happy ? resMeta.okMsg : resMeta.idleMsg;
    const res = makeResident3D(mood, msg);
    res.position.set(resMeta.pos[0], 0, resMeta.pos[2]);
    res.rotation.y = resMeta.rot || 0;
    jobStaticGroup[resMeta.floor].add(res);
  }

  // Watermeter in meterkast on floor 0
  const wm = new THREE.Group();
  wm.add(cyl(0.022, 0.022, 0.75, makePipeMaterial(COLORS.cold, 12), 0.22, 0.38, 7.25));
  wm.add(cyl(0.065, 0.065, 0.09, mat(0x2a5d9f, { r: 0.3, m: 0.5 }), 0.26, 0.55, 7.25).rotateZ(H));
  jobStaticGroup[0].add(wm);

  if (job.id === 'wb01' || job.id === 'wb02') {
    const isDiag = job.id === 'wb02';
    const rep = !!state.repaired;
    let pVal = isDiag ? (rep ? (state.activeTestId === 't_warm' ? 2.1 : 1.8) : 0.7)
      : (state.activeTestId === 't_heat' ? state.sliders.cvPressure + 0.2 : state.sliders.cvPressure);
    let modeStr = isDiag ? (state.activeTestId === 't_warm' ? 'VOLLAST 70C' : rep ? 'GEREED' : 'DRUKSTORING')
      : (state.activeTestId === 't_heat' ? 'CV 70C' : state.activeTestId === 't_tap' ? 'TAP 60C' : state.activeTestId === 't_air' ? 'ONTLUCHT' : 'STANDBY');
    let okDisp = isDiag ? rep : (pVal >= 1.5 && pVal <= 2.2);

    if (fault?.kind === 'overpressure') { pVal = 3.2; modeStr = 'OVERDRUK!'; okDisp = false; }
    if (fault?.kind === 'lowpressure') { pVal = 0.8; modeStr = 'E118 DRUK!'; okDisp = false; }

    const boiler = makeBoilerUnit(`${pVal.toFixed(1)} bar`, modeStr, okDisp, 58);
    boiler.position.set(0.08, 0, 4.9);
    jobStaticGroup[1].add(boiler);
    dynRefs.boiler = boiler;

    const funnel = new THREE.Group();
    funnel.add(cyl(0.055, 0.022, 0.09, mat(0xd8e0e8, { r: 0.4 }), 0.34, 0.62, 4.35));
    funnel.add(cyl(0.018, 0.018, 0.48, makePipeMaterial(COLORS.drain, 20), 0.34, 0.35, 4.35));
    jobStaticGroup[1].add(funnel);

    const radHot = state.activeTestId === 't_heat' || state.activeTestId === 't_warm';
    const rad = makeRadiatorUnit(1.25, radHot ? 65 : 22);
    rad.position.set(7.0, 0, 0.06);
    jobStaticGroup[0].add(rad);
    dynRefs.rads = [rad];

    if (isDiag) {
      // Variant 0: broken expansion vessel (38 °C full of water!). Variant 1: healthy vessel (21 °C), leaking radiator coupling downstairs!
      const vesselBroken = variant === 0 && !rep;
      const ev = makePart3D('expansievat', vesselBroken ? 39 : 21);
      if (vesselBroken && !thermalMode) {
        ev.traverse(o => { if (o.isMesh && o.material.color.getHex() === 0xd63629) o.material = mat(0x7d2922, { r: 0.65 }); });
      }
      ev.position.set(0.42, 0.82, 5.82);
      jobStaticGroup[1].add(ev);

      const ov = makePart3D('overstort3');
      ov.position.set(0.34, 0.98, 4.35);
      jobStaticGroup[1].add(ov);

      if (variant === 1 && !rep) {
        // Visible blue water puddle under living-room radiator valve!
        const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.38, 24), new THREE.MeshBasicMaterial({ color: 0x2a8bf2, transparent: true, opacity: 0.58 }));
        puddle.rotation.x = -H;
        puddle.position.set(6.35, 0.015, 0.30);
        jobStaticGroup[0].add(puddle);
      }
    }

    if (f1Vis) {
      addPipe([P1(0.25, 1.12, 4.74), P1(0.34, 1.12, 4.35), P1(0.34, 2.34, 4.35), P1(0.34, 2.34, 3.68), P1(2.14, 2.34, 3.68), P1(2.14, 0.18, 3.68)], 0.024, COLORS.heat, pipeWorldGroup, 66);
      addPipe([P1(0.34, 1.12, 4.35), P1(0.34, 0.88, 4.35)], 0.022, COLORS.heat, pipeWorldGroup, 62);
      addPipe([P1(2.30, 0.16, 3.80), P1(2.30, 0.48, 5.45), P1(0.42, 0.48, 5.45), P1(0.42, 0.48, 5.82), P1(0.42, 0.82, 5.82)], 0.024, COLORS.return, pipeWorldGroup, 46);
      addPipe([P1(0.42, 0.48, 5.45), P1(0.25, 0.48, 5.06), P1(0.25, 1.12, 5.06)], 0.024, COLORS.return, pipeWorldGroup, 46);
      addPipe([P1(2.08, 0.15, 3.60), P1(0.34, 0.15, 3.60), P1(0.34, 0.15, 4.95), P1(0.34, 1.12, 4.95)], 0.02, COLORS.cold, pipeWorldGroup, fault?.kind === 'backflow' ? 38 : 13);
      addPipe([P1(0.25, 1.12, 4.85), P1(0.25, 0.22, 4.85), P1(0.25, 0.22, 0.25), P1(2.70, 0.22, 0.25), P1(2.70, 0.82, 0.25)], 0.02, COLORS.hot, pipeWorldGroup, 60);
    }
    if (f0Vis) {
      addPipe([P0(2.14, 0.18, 3.68), P0(6.35, 0.18, 3.68), P0(6.35, 0.18, 0.18), P0(6.35, 0.58, 0.18)], 0.024, COLORS.heat, pipeWorldGroup, 65);
      addPipe([P0(7.65, 0.22, 0.18), P0(7.65, 0.16, 3.80), P0(2.30, 0.16, 3.80)], 0.024, COLORS.return, pipeWorldGroup, 48);
      addPipe([P0(0.22, 0.55, 7.25), P0(2.08, 0.55, 7.25), P0(2.08, 0.15, 3.60)], 0.02, COLORS.cold, pipeWorldGroup, 13);
    }
    if (f0Vis && f1Vis) {
      addPipe([P0(2.14, 0.18, 3.68), P1(2.14, 0.18, 3.68)], 0.024, COLORS.heat, pipeWorldGroup, 65);
      addPipe([P0(2.30, 0.16, 3.80), P1(2.30, 0.16, 3.80)], 0.024, COLORS.return, pipeWorldGroup, 48);
      addPipe([P0(2.08, 0.15, 3.60), P1(2.08, 0.15, 3.60)], 0.02, COLORS.cold, pipeWorldGroup, 13);
    }
  } else if (job.id === 'wb03') {
    const wmUnit = makeWasherUnit();
    wmUnit.position.set(1.05, 0, 2.95);
    jobStaticGroup[1].add(wmUnit);

    const slope = state.sliders.pipeSlope ?? 0;
    const drop = Math.min(0.22, slope * 0.0048);

    const stackBottom = f0Vis ? -0.55 : y1 - 0.35;
    const stackTop = f1Vis ? y1 + 3.05 : y0 + 2.6;
    addPipe([[2.35, stackBottom, 3.95], [2.35, stackTop, 3.95]], 0.055, COLORS.drain, pipeWorldGroup, 20);

    if (f0Vis) {
      addPipe([P0(0.22, 0.55, 7.25), P0(0.26, 0.55, 6.20), P0(2.08, 0.55, 6.20), P0(2.08, 0.16, 3.62)], 0.022, COLORS.cold, pipeWorldGroup, 13);
      addPipe([P0(0.35, 0.28, 4.5), P0(2.35, 0.22, 3.95)], 0.048, COLORS.drain, pipeWorldGroup, 20);
    }
    if (f1Vis) {
      addPipe([P1(2.08, 0.16, 3.62), P1(1.05, 0.16, 3.34), P1(1.05, 1.10, 3.34)], 0.02, COLORS.cold, pipeWorldGroup, 13);
      addPipe([P1(2.08, 0.16, 3.62), P1(2.70, 0.16, 0.26), P1(2.70, 0.84, 0.26)], 0.02, COLORS.cold, pipeWorldGroup, 13);
      addPipe([P1(2.70, 0.78, 0.34), P1(2.70, 0.30, 0.34)], 0.032, COLORS.drain, pipeWorldGroup, 22);
      addPipe([P1(2.70, 0.30, 0.34), P1(2.35, 0.30 - drop, 3.55), P1(2.35, 0.28 - drop, 3.95)], 0.042, fault?.kind === 'clog' ? 0xb5531a : COLORS.drain, pipeWorldGroup, 22);
      addPipe([P1(1.42, 0.72, 3.25), P1(1.42, 0.29 - drop * 0.7, 3.25), P1(2.35, 0.29 - drop, 3.55)], 0.03, COLORS.drain, pipeWorldGroup, 22);
    }
    if (f0Vis && f1Vis) {
      addPipe([P0(2.08, 0.16, 3.62), P1(2.08, 0.16, 3.62)], 0.022, COLORS.cold, pipeWorldGroup, 13);
    }
  } else if (job.id === 'wb04') {
    const rep = !!state.repaired;
    const wc2 = new THREE.Group();
    wc2.add(rbox(0.52, 1.08, 0.15, 0.02, mat(0xe9edf1, { r: 0.5, role: 'prop' }), 3.45, 0.54, 3.38));
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 14), mat(0xffffff, { r: 0.2, role: 'prop' }));
    b2.scale.set(0.95, 0.58, 1.35);
    b2.position.set(3.45, 0.38, 3.05);
    wc2.add(b2);
    jobStaticGroup[1].add(shade(wc2));

    const stackBottom = f0Vis ? -0.55 : y1 - 0.35;
    const stackTop = f1Vis ? y1 + 3.08 : y0 + 2.6;
    addPipe([[2.35, stackBottom, 3.95], [2.35, stackTop, 3.95]], 0.055, COLORS.drain, pipeWorldGroup, 20);
    // Variant 0: roof capped + hot shaft (>28.5C). Variant 1: roof open + dry floor trap + boiler DHW on Eco 44C!
    const roofCapped = variant === 0 && !rep;
    const shaftHotspot = variant === 0 && !rep;
    const lowDhwTemp = variant === 1 && !rep;

    if (f1Vis) {
      if (roofCapped) {
        pipeWorldGroup.add(cyl(0.078, 0.078, 0.12, mat(0xc10d1a, { r: 0.35 }), 2.35, y1 + 3.12, 3.95));
      } else {
        const cowl = makePart3D('ontspanning');
        cowl.position.set(2.35, y1 + 3.08, 3.95);
        pipeWorldGroup.add(cowl);
      }
      addPipe([P1(0.62, 0.06, 0.50), P1(1.15, 0.18, 0.75), P1(2.35, 0.16, 3.95)], 0.04, COLORS.drain, pipeWorldGroup, 20);
      addPipe([P1(3.45, 0.26, 3.25), P1(2.35, 0.22, 3.95)], 0.048, COLORS.drain, pipeWorldGroup, 20);
    }

    const coldX = !shaftHotspot ? 2.06 : 2.19;
    const heatX = !shaftHotspot ? 2.42 : 2.24;
    const coldPipeTemp = shaftHotspot ? 30 : 13;
    const hotPipeTemp = lowDhwTemp ? 43 : 62;

    if (f0Vis) {
      addPipe([P0(0.22, 0.55, 7.25), P0(coldX, 0.55, 7.25), P0(coldX, 0.2, 3.68)], 0.022, COLORS.cold, pipeWorldGroup, 13);
      addPipe([P0(heatX, 0.2, 3.72), P0(6.5, 0.2, 3.72)], 0.024, COLORS.heat, pipeWorldGroup, hotPipeTemp);
    }
    if (f1Vis) {
      addPipe([P1(coldX, 0.2, 3.68), P1(coldX, 1.55, 3.68), P1(2.70, 0.84, 0.28)], 0.022, COLORS.cold, pipeWorldGroup, coldPipeTemp);
      addPipe([P1(heatX, 0.2, 3.72), P1(heatX, 1.55, 3.72), P1(2.70, 0.88, 0.20)], 0.024, lowDhwTemp ? 0xe69524 : COLORS.heat, pipeWorldGroup, hotPipeTemp);
      if (shaftHotspot) {
        const glow = cyl(0.11, 0.11, 1.35, new THREE.MeshBasicMaterial({ color: 0xff6b2b, transparent: true, opacity: 0.30 }), 2.21, y1 + 0.9, 3.70);
        pipeWorldGroup.add(glow);
      } else {
        pipeWorldGroup.add(cyl(0.038, 0.038, 1.3, makePipeMaterial(COLORS.iso, 19), coldX, y1 + 0.88, 3.68));
        pipeWorldGroup.add(cyl(0.04, 0.04, 1.3, makePipeMaterial(COLORS.iso, 22), heatX, y1 + 0.88, 3.72));
      }
    }
    if (f0Vis && f1Vis) {
      addPipe([P0(coldX, 0.2, 3.68), P1(coldX, 0.2, 3.68)], !shaftHotspot ? 0.034 : 0.022, !shaftHotspot ? COLORS.iso : COLORS.cold, pipeWorldGroup, coldPipeTemp);
      addPipe([P0(heatX, 0.2, 3.72), P1(heatX, 0.2, 3.72)], !shaftHotspot ? 0.036 : 0.024, !shaftHotspot ? COLORS.iso : COLORS.heat, pipeWorldGroup, hotPipeTemp);
    }
  } else if (job.id === 'wb05') {
    const temp = state.sliders.wpTemp ?? 55;
    const flow = state.sliders.wpFlow ?? 6;
    const h = job.computeHydraulics(temp, flow);

    const ou = makeHeatPumpOutdoor();
    ou.position.set(10.78, 0, 1.45);
    ou.rotation.y = Math.PI / 6;
    jobStaticGroup[0].add(ou);
    const ouLbl = makeRoomSprite('Buitenunit 6 kW (tuin)', { w: 2.05, bg: '#00854d', dot: false });
    ouLbl.position.set(10.85, 1.25, 1.45);
    jobStaticGroup[0].add(ouLbl);
    dynRefs.outdoorUnit = ou;
    dynRefs.fanSpeed = fault?.kind === 'lowcop' ? 0.4 : 2.0 + flow * 0.28;

    const scr1 = fault?.kind === 'lowcop' ? 'COP 2.1!' : `COP ${h.cop.toFixed(1)}`;
    const hydro = makeBoilerUnit(scr1, `${temp}C ${flow}L/m`, !fault && h.tempOk && h.dtOk, temp);
    hydro.rotation.y = -H;
    hydro.position.set(9.25, -0.08, 0.08);
    jobStaticGroup[0].add(hydro);

    const ufhGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 5.4),
      new THREE.MeshBasicMaterial({
        color: fault?.kind === 'lowcop' ? 0x2b7bd9 : (thermalMode ? THERM.warm35 : 0xff5c2b),
        transparent: true,
        opacity: state.activeTestId === 't_ltv' || thermalMode ? 0.26 : 0.08
      })
    );
    ufhGlow.rotation.x = -H;
    ufhGlow.position.set(6.85, 0.015, 4.65);
    jobStaticGroup[0].add(ufhGlow);
    dynRefs.ufhGlow = ufhGlow;

    if (f0Vis) {
      addPipe([P0(10.45, 0.44, 1.35), P0(9.55, 0.44, 1.35), P0(9.40, 0.98, 0.35)], 0.024, COLORS.wp, pipeWorldGroup, temp);
      addPipe([P0(10.45, 0.32, 1.55), P0(9.15, 0.32, 1.65)], 0.024, COLORS.return, pipeWorldGroup, Math.max(18, temp - h.dT));
      addPipe([P0(9.10, 0.96, 0.35), P0(8.05, 0.88, 0.85), P0(6.75, 0.88, 0.85), P0(5.55, 0.88, 0.85), P0(5.55, 0.68, 0.85)], 0.024, COLORS.heat, pipeWorldGroup, temp);
      addPipe([P0(5.55, 0.44, 1.15), P0(9.15, 0.44, 1.65), P0(9.38, 0.44, 0.35), P0(9.38, 0.96, 0.35)], 0.024, COLORS.return, pipeWorldGroup, Math.max(18, temp - h.dT));

      const loopPts = [
        [5.45, 0.04, 0.95], [4.55, 0.04, 2.05], [9.25, 0.04, 2.05], [9.25, 0.04, 2.85],
        [4.55, 0.04, 2.85], [4.55, 0.04, 3.65], [9.25, 0.04, 3.65], [9.25, 0.04, 6.85],
        [4.55, 0.04, 6.85], [4.55, 0.04, 7.35], [9.25, 0.04, 7.35], [5.70, 0.04, 1.15]
      ].map(p => P0(p[0], p[1], p[2]));
      addPipe(loopPts, 0.016, state.activeTestId === 't_ltv' ? 0xe43d24 : 0xd97a54, pipeWorldGroup, temp);
      dynRefs.ufhPath = loopPts;
    }
  } else if (job.id === 'wb06') {
    const rep = !!state.repaired;
    // Variant 0: 3-way valve stuck + unbalanced Rad1/Rad2 + shower check-valve backflow (vessel OK).
    // Variant 1: air-locked Rad2 + calcified showerhead + broken expansion vessel (3-way & check-valve OK!).
    const v3Broken = variant === 0 && !rep;
    const vesselBroken = variant === 1 && !rep;
    const showerBackflow = variant === 0 && !rep;

    const boiler = makeBoilerUnit(vesselBroken ? '0.8 bar (!)' : '1.7 bar', rep ? 'IN BALANS' : 'COMBI-STORING', rep, 60);
    boiler.position.set(0.08, 0, 4.9);
    jobStaticGroup[1].add(boiler);

    const v3 = rbox(0.12, 0.11, 0.12, 0.02, mat(!v3Broken ? 0x00854d : 0xd98a16, { r: 0.35 }), 0.36, 1.04, 4.78);
    jobStaticGroup[1].add(v3);
    const ev = makePart3D('expansievat', vesselBroken ? 38 : 21);
    if (vesselBroken && !thermalMode) {
      ev.traverse(o => { if (o.isMesh && o.material.color.getHex() === 0xd63629) o.material = mat(0x7d2922, { r: 0.65 }); });
    }
    ev.position.set(0.45, 0.82, 5.78);
    jobStaticGroup[1].add(ev);

    const rad1 = makeRadiatorUnit(0.95, !rep || state.activeTestId === 't_balans' ? 64 : 55);
    rad1.position.set(4.85, 0, 0.06);
    const rad2 = makeRadiatorUnit(1.15, !rep ? 19 : 60);
    rad2.position.set(12.72, 0, 3.1);
    rad2.rotation.y = -H;
    jobStaticGroup[0].add(rad1, rad2);
    dynRefs.rad1 = rad1;
    dynRefs.rad2 = rad2;

    if (!thermalMode) {
      if (!rep) {
        rad1.userData.radMat.emissiveIntensity = 0.45;
        rad2.userData.radMat.emissiveIntensity = 0.0;
      } else if (state.activeTestId === 't_balans') {
        rad1.userData.radMat.emissiveIntensity = 0.38;
        rad2.userData.radMat.emissiveIntensity = 0.38;
      }
    }

    if (f1Vis) {
      addPipe([P1(0.36, 1.04, 4.78), P1(2.14, 1.04, 3.68), P1(2.14, 0.18, 3.68)], 0.024, COLORS.heat, pipeWorldGroup, 64);
      addPipe([P1(2.30, 0.16, 3.80), P1(0.45, 0.48, 5.78), P1(0.25, 0.48, 5.06), P1(0.25, 1.12, 5.06)], 0.024, COLORS.return, pipeWorldGroup, 46);
      addPipe([P1(0.36, 1.00, 4.78), P1(0.36, 0.22, 0.16), P1(0.38, 1.06, 0.16)], 0.02, COLORS.hot, pipeWorldGroup, 60);
      addPipe([P1(2.08, 0.16, 3.60), P1(0.52, 0.16, 0.16), P1(0.52, 1.06, 0.16)], 0.02, showerBackflow ? 0xe07b24 : COLORS.cold, pipeWorldGroup, showerBackflow ? 42 : 13);
    }
    if (f0Vis) {
      addPipe([P0(2.14, 0.18, 3.68), P0(4.40, 0.18, 0.18), P0(4.40, 0.56, 0.18)], 0.024, COLORS.heat, pipeWorldGroup, 64);
      addPipe([P0(4.40, 0.18, 0.18), P0(9.85, 0.18, 0.18), P0(9.85, 0.18, 0.75), P0(12.60, 0.18, 0.75), P0(12.60, 0.56, 2.55)], 0.022, !rep ? 0x8b99a8 : COLORS.heat, pipeWorldGroup, !rep ? 20 : 60);
      addPipe([P0(5.30, 0.20, 0.18), P0(5.30, 0.14, 3.80), P0(2.30, 0.14, 3.80)], 0.024, COLORS.return, pipeWorldGroup, !rep ? 60 : 46);
      addPipe([P0(12.60, 0.20, 3.65), P0(9.85, 0.14, 3.65), P0(5.30, 0.14, 3.80)], 0.022, COLORS.return, pipeWorldGroup, !rep ? 19 : 44);
      addPipe([P0(0.22, 0.55, 7.25), P0(2.08, 0.55, 7.25), P0(2.08, 0.16, 3.60)], 0.02, COLORS.cold, pipeWorldGroup, 13);
    }
    if (f0Vis && f1Vis) {
      addPipe([P0(2.14, 0.18, 3.68), P1(2.14, 0.18, 3.68)], 0.024, COLORS.heat, pipeWorldGroup, 64);
      addPipe([P0(2.30, 0.14, 3.80), P1(2.30, 0.16, 3.80)], 0.024, COLORS.return, pipeWorldGroup, 48);
      addPipe([P0(2.08, 0.16, 3.60), P1(2.08, 0.16, 3.60)], 0.02, COLORS.cold, pipeWorldGroup, 13);
    }
  }
}

/* ---------- Rebuild Interactive Markers, Mounted Parts & Live Effects ---------- */
function rebuildDynamic(job, state) {
  disposeClear(markerGroup);
  disposeClear(fxGroup);
  clearAnimations();
  hitMeshes = [];

  const meta = JOB_3D[job.id];
  if (!meta) return;
  const variant = state.variantIndex || 0;
  const vakman = state.skillMode === 'vakman';

  if (job.mode === 'build') {
    job.slots.forEach(slot => {
      const sm = meta.slots[slot.id];
      if (!sm || !floorGroups[sm.floor].visible) return;
      const yBase = floorY(sm.floor);
      const pos = new THREE.Vector3(sm.pos[0], yBase + sm.pos[1], sm.pos[2]);
      const lpos = new THREE.Vector3(sm.labelPos[0], yBase + sm.labelPos[1], sm.labelPos[2]);
      const partId = state.placed[slot.id];
      const part = partId ? job.parts.find(p => p.id === partId) : null;
      const status = state.slotStatus[slot.id];
      const isFocused = state.step === 1 && state.focusedSlotId === slot.id;

      if (partId) {
        const model = makePart3D(partId);
        model.position.copy(pos);
        if (job.id === 'wb05' && slot.id === 'slotC') model.rotation.y = H;
        markerGroup.add(model);
      } else if (state.step === 1) {
        const ghost = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 18, 14),
          new THREE.MeshBasicMaterial({ color: isFocused ? 0xe4002b : 0x52677f, wireframe: true, transparent: true, opacity: 0.75 })
        );
        ghost.position.copy(pos);
        markerGroup.add(ghost);
      }

      if (state.step === 1 || status === 'err') {
        const bg = status === 'ok' ? '#00854d' : status === 'err' ? '#c10d1a' : isFocused ? '#e4002b' : part ? '#52677f' : '#36404d';
        const txt = part ? (part.name.length > 15 ? part.name.slice(0, 14) + '…' : part.name) : (vakman ? `Punt ${slot.label}` : `Vak ${slot.label}`);
        const sp = makeBadgeSprite(slot.label, txt, bg, isFocused ? '#ffe3e8' : '#ffffff', part ? 1.88 : 1.48);
        sp.position.copy(lpos);
        markerGroup.add(sp);

        if (isFocused) {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 12, 36), new THREE.MeshBasicMaterial({ color: 0xe4002b }));
          ring.rotation.x = -H;
          ring.position.set(pos.x, pos.y - 0.1, pos.z);
          ring.userData.pulse = true;
          markerGroup.add(ring);
        }

        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        hit.position.copy(pos).lerp(lpos, 0.45);
        hit.userData = { kind: 'slot', id: slot.id };
        markerGroup.add(hit);
        hitMeshes.push(hit);
      }
    });
  } else {
    // Diagnose pre-repair symptoms
    if (!state.repaired) {
      if (job.id === 'wb02') {
        const dropGeo = new THREE.SphereGeometry(0.024, 8, 6);
        const dropMat = new THREE.MeshBasicMaterial({ color: 0x2a8bf2 });
        if (variant === 0 && floorGroups[1].visible) {
          const yBase = floorY(1);
          for (let i = 0; i < 4; i++) {
            const d = new THREE.Mesh(dropGeo, dropMat);
            fxGroup.add(d);
            drips.push({ mesh: d, x: 0.34, z: 4.35, yTop: yBase + 0.90, yBot: yBase + 0.62, ph: i * 0.25 });
          }
        } else if (variant === 1 && floorGroups[0].visible) {
          for (let i = 0; i < 3; i++) {
            const d = new THREE.Mesh(dropGeo, dropMat);
            fxGroup.add(d);
            drips.push({ mesh: d, x: 6.35, z: 0.26, yTop: 0.52, yBot: 0.03, ph: i * 0.33 });
          }
        }
      }
      if (job.id === 'wb04' && floorGroups[1].visible) {
        const yBase = floorY(1);
        const wispGeo = new THREE.SphereGeometry(0.065, 10, 8);
        const wispMat = new THREE.MeshBasicMaterial({ color: 0x9ab84b, transparent: true, opacity: 0.40 });
        for (let i = 0; i < 6; i++) {
          const w = new THREE.Mesh(wispGeo, wispMat);
          fxGroup.add(w);
          odors.push({ mesh: w, x: 0.95 + (i % 3) * 0.14, z: 0.65 + (i % 2) * 0.16, y0: yBase + 0.12, ph: i / 6 });
        }
      }
    }

    if (state.step < 4) {
      job.probes.forEach((probe, idx) => {
        const pm = meta.probes[probe.id];
        if (!pm || !floorGroups[pm.floor].visible) return;
        const yBase = floorY(pm.floor);
        const pos = new THREE.Vector3(pm.pos[0], yBase + pm.pos[1], pm.pos[2]);
        const lpos = new THREE.Vector3(pm.labelPos[0], yBase + pm.labelPos[1], pm.labelPos[2]);

        const done = state.measuredProbes.has(probe.id);
        const hasAlert = state.logs.some(l => l.probeId === probe.id && l.alert);
        const isSel = state.activeProbeId === probe.id;
        const hex = hasAlert ? '#e4002b' : done ? '#00854d' : '#d98a16';
        const numCol = hasAlert ? 0xe4002b : done ? 0x00854d : 0xd98a16;

        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 18, 14),
          new THREE.MeshStandardMaterial({ color: numCol, emissive: numCol, emissiveIntensity: 0.35, roughness: 0.25 })
        );
        orb.position.copy(pos);
        markerGroup.add(orb);

        if (!done || isSel) {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.025, 10, 32), new THREE.MeshBasicMaterial({ color: isSel ? 0xe4002b : numCol }));
          halo.rotation.x = -H;
          halo.position.copy(pos);
          halo.userData.pulse = true;
          markerGroup.add(halo);
        }

        const labelStr = vakman && !done ? `Meetpunt ${idx + 1}` : (pm.short || probe.name);
        const sp = makeBadgeSprite(hasAlert ? '!' : String(idx + 1), labelStr, hex, isSel ? '#ffe3e8' : '#ffffff', 2.05);
        sp.position.copy(lpos);
        markerGroup.add(sp);

        const hit = new THREE.Mesh(new THREE.SphereGeometry(0.44, 12, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        hit.position.copy(pos).lerp(lpos, 0.45);
        hit.userData = { kind: 'probe', id: probe.id };
        markerGroup.add(hit);
        hitMeshes.push(hit);
      });
    }
  }

  // Live Fault Simulation ("Veilig falen"!)
  if (state.faultSim) startFaultVisuals(job, state.faultSim);
  else if (state.activeTestId) startOperationalVisuals(job, state.activeTestId);
}

/* ---------- Live Fault Consequence Visuals ("Veilig falen") ---------- */
function startFaultVisuals(job, fault) {
  const y0 = floorY(0), y1 = floorY(1);
  if (fault.kind === 'overpressure' && floorGroups[1].visible) {
    // Spraying relief valve fountain in zolder!
    const geo = new THREE.SphereGeometry(0.032, 8, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0x2a8bf2 });
    for (let i = 0; i < 24; i++) {
      const p = new THREE.Mesh(geo, m);
      flowGroup.add(p);
      jets.push({ mesh: p, x0: 0.36, y0: y1 + 0.90, z0: 4.35, vx: 0.35 + (i % 4) * 0.12, vz: ((i % 3) - 1) * 0.18, ph: i / 24 });
    }
    const warn = makeBadgeSprite('!', '3,2 bar — Overstort spuit open!', '#c10d1a', '#ffffff', 2.65);
    warn.position.set(0.85, y1 + 1.55, 4.35);
    flowGroup.add(warn);
  } else if (fault.kind === 'lowpressure') {
    const warn = makeBadgeSprite('!', 'E118 — Ketel slaat af (te weinig druk)', '#c10d1a', '#ffffff', 2.75);
    warn.position.set(0.85, y1 + 1.65, 4.9);
    flowGroup.add(warn);
  } else if (fault.kind === 'backflow') {
    addFlowBalls([new THREE.Vector3(0.34, y1 + 1.12, 4.95), new THREE.Vector3(0.34, y1 + 0.15, 4.95), new THREE.Vector3(2.08, y1 + 0.15, 3.60), new THREE.Vector3(2.08, y0 + 0.55, 7.25)], 0xff6b2b, 1.8);
    const warn = makeBadgeSprite('!', 'Warm water stroomt terug drinkwaternet in!', '#c10d1a', '#ffffff', 2.85);
    warn.position.set(1.1, y1 + 0.95, 4.5);
    flowGroup.add(warn);
  } else if (fault.kind === 'clog' && floorGroups[1].visible) {
    // Brown blockage backup + overflowing bathroom drain puddle!
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.52, 24), new THREE.MeshBasicMaterial({ color: 0x8b6a3e, transparent: true, opacity: 0.55 }));
    puddle.rotation.x = -H;
    puddle.position.set(2.45, y1 + 0.02, 0.65);
    flowGroup.add(puddle);
    const warn = makeBadgeSprite('!', 'Afvoer verstopt — water loopt terug!', '#c10d1a', '#ffffff', 2.65);
    warn.position.set(2.35, y1 + 0.95, 1.85);
    flowGroup.add(warn);
  } else if (fault.kind === 'odor' && floorGroups[1].visible) {
    const wispGeo = new THREE.SphereGeometry(0.08, 10, 8);
    const wispMat = new THREE.MeshBasicMaterial({ color: 0x8db63b, transparent: true, opacity: 0.52 });
    for (let i = 0; i < 12; i++) {
      const w = new THREE.Mesh(wispGeo, wispMat);
      flowGroup.add(w);
      odors.push({ mesh: w, x: 2.55 + ((i % 3) - 1) * 0.18, z: 0.45 + (i % 2) * 0.2, y0: y1 + 0.55, ph: i / 12 });
    }
    const warn = makeBadgeSprite('!', 'Sifon leeggezogen — rioolstank in badkamer!', '#c10d1a', '#ffffff', 2.8);
    warn.position.set(2.45, y1 + 1.55, 0.95);
    flowGroup.add(warn);
  } else if (fault.kind === 'lowcop') {
    const warn = makeBadgeSprite('!', 'Warmtepomp pendelt / lage COP!', '#c10d1a', '#ffffff', 2.65);
    warn.position.set(7.8, y0 + 1.45, 1.35);
    flowGroup.add(warn);
  }
}

/* ---------- Live Operational Test 3D Animations ---------- */
function clearAnimations() {
  disposeClear(flowGroup);
  flows = [];
  drips = [];
  bubbles = [];
  odors = [];
  sprays = [];
  jets = [];
}

function addFlowBalls(ptsRaw, colorHex, speed = 1.65) {
  const pts = ptsRaw.map(p => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2])));
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = lens[lens.length - 1];
  if (total < 0.05) return;
  const count = Math.max(4, Math.ceil(total / 0.55));
  const geo = new THREE.SphereGeometry(0.052, 10, 8);
  const m = new THREE.MeshBasicMaterial({ color: colorHex });
  const balls = [];
  for (let i = 0; i < count; i++) {
    const b = new THREE.Mesh(geo, m);
    flowGroup.add(b);
    balls.push(b);
  }
  flows.push({ pts, lens, total, balls, speed });
}

function startOperationalVisuals(job, testId) {
  const y0 = floorY(0), y1 = floorY(1);
  const P0 = (x, y, z) => new THREE.Vector3(x, y0 + y, z);
  const P1 = (x, y, z) => new THREE.Vector3(x, y1 + y, z);

  if ((job.id === 'wb01' && testId === 't_heat') || (job.id === 'wb02' && testId === 't_warm')) {
    addFlowBalls([P1(0.25, 1.12, 4.74), P1(0.34, 2.34, 4.35), P1(2.14, 2.34, 3.68), P0(2.14, 0.18, 3.68), P0(6.35, 0.18, 0.18), P0(6.35, 0.58, 0.18)], 0xff7b29);
    addFlowBalls([P0(7.65, 0.22, 0.18), P0(2.30, 0.16, 3.80), P1(2.30, 0.16, 3.80), P1(0.42, 0.48, 5.45), P1(0.25, 1.12, 5.06)], 0x5cb3ff);
    (dynRefs.rads || []).forEach(r => { r.userData.radMat.emissiveIntensity = 0.48; });
  } else if (job.id === 'wb01' && testId === 't_tap') {
    addFlowBalls([P0(0.22, 0.55, 7.25), P0(2.08, 0.15, 3.60), P1(2.08, 0.15, 3.60), P1(0.34, 0.15, 4.95), P1(0.34, 1.12, 4.95)], 0x3ea4f5);
    addFlowBalls([P1(0.25, 1.12, 4.85), P1(0.25, 0.22, 0.25), P1(2.70, 0.22, 0.25), P1(2.70, 0.82, 0.25)], 0xff5a36);
    addShowerSpray(0.38, y1, 0.26);
  } else if (job.id === 'wb01' && testId === 't_air') {
    const geo = new THREE.SphereGeometry(0.038, 8, 6);
    const m = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 8; i++) {
      const b = new THREE.Mesh(geo, m);
      flowGroup.add(b);
      bubbles.push({ mesh: b, x: 0.34 + (i % 2) * 0.04, z: 3.88, y0: y1 + 2.38, ph: i / 8 });
    }
  } else if (job.id === 'wb03' && testId === 't_drink') {
    addFlowBalls([P0(0.22, 0.55, 7.25), P0(2.08, 0.55, 6.20), P0(2.08, 0.16, 3.62), P1(2.08, 0.16, 3.62), P1(1.05, 0.16, 3.34), P1(1.05, 1.10, 3.34)], 0x3ea4f5);
    addFlowBalls([P1(2.08, 0.16, 3.62), P1(2.70, 0.16, 0.26), P1(2.70, 0.84, 0.26)], 0x3ea4f5);
  } else if ((job.id === 'wb03' && testId === 't_vent') || (job.id === 'wb04' && testId === 't_flush')) {
    addFlowBalls([P1(2.35, 3.28, 3.95), P1(2.35, 1.40, 3.95)], 0x57e39c, 1.3);
    addFlowBalls([P1(2.35, 0.85, 3.95), P0(2.35, -0.45, 3.95)], 0x3ea4f5, 2.1);
  } else if (job.id === 'wb03' && testId === 't_drain') {
    const drop = Math.min(0.22, (lastState?.sliders?.pipeSlope ?? 10) * 0.0048);
    addFlowBalls([P1(2.70, 0.82, 0.34), P1(2.70, 0.30, 0.34), P1(2.35, 0.30 - drop, 3.55), P1(2.35, 0.28 - drop, 3.95), P0(2.35, -0.4, 3.95)], 0x3ea4f5);
  } else if (job.id === 'wb04' && testId === 't_cold') {
    addFlowBalls([P0(0.22, 0.55, 7.25), P0(2.06, 0.2, 3.68), P1(2.06, 1.55, 3.68), P1(2.70, 0.84, 0.28)], 0x3ea4f5);
  } else if (job.id === 'wb04' && testId === 't_hot') {
    addFlowBalls([P0(2.42, 0.2, 3.72), P1(2.42, 1.55, 3.72), P1(2.70, 0.88, 0.20)], 0xff5a36);
  } else if (job.id === 'wb05' && testId === 't_ltv') {
    if (dynRefs.ufhPath) addFlowBalls(dynRefs.ufhPath, 0xff7b29, 1.9);
    addFlowBalls([P0(9.10, 0.96, 0.35), P0(8.05, 0.88, 0.85), P0(5.55, 0.88, 0.85)], 0xff7b29);
  } else if (job.id === 'wb05' && testId === 't_defrost') {
    if (dynRefs.outdoorUnit) dynRefs.outdoorUnit.userData.casingMat.emissiveIntensity = 0.48;
    addFlowBalls([P0(8.05, 0.88, 0.85), P0(9.40, 0.98, 0.35), P0(10.45, 0.44, 1.35)], 0x6ac5ff, 1.8);
  } else if (job.id === 'wb05' && testId === 't_hybride') {
    addFlowBalls([P0(9.10, 0.96, 0.35), P0(6.75, 0.88, 0.85)], 0xff2e1f, 1.8);
    addFlowBalls([P0(6.75, 0.88, 0.85), P0(5.55, 0.88, 0.85)], 0xff9f40, 1.5);
  } else if (job.id === 'wb06' && testId === 't_3weg') {
    addFlowBalls([P1(0.36, 1.00, 4.78), P1(0.36, 0.22, 0.16), P1(0.38, 1.06, 0.16)], 0xff5a36);
  } else if (job.id === 'wb06' && testId === 't_balans') {
    addFlowBalls([P1(0.36, 1.04, 4.78), P1(2.14, 0.18, 3.68), P0(2.14, 0.18, 3.68), P0(4.40, 0.18, 0.18), P0(4.40, 0.56, 0.18)], 0xff7b29);
    addFlowBalls([P0(4.40, 0.18, 0.18), P0(9.85, 0.18, 0.75), P0(12.60, 0.18, 0.75), P0(12.60, 0.56, 2.55)], 0xff7b29);
  } else if (job.id === 'wb06' && testId === 't_douche') {
    addFlowBalls([P0(0.22, 0.55, 7.25), P0(2.08, 0.16, 3.60), P1(2.08, 0.16, 3.60), P1(0.52, 1.06, 0.16)], 0x3ea4f5);
    addFlowBalls([P1(0.36, 1.00, 4.78), P1(0.36, 0.22, 0.16), P1(0.38, 1.06, 0.16)], 0xff5a36);
    addShowerSpray(0.38, y1, 0.26);
  }
}

function addShowerSpray(hx, yBase, hz) {
  const geo = new THREE.SphereGeometry(0.022, 6, 5);
  const m = new THREE.MeshBasicMaterial({ color: 0x6fb7ff, transparent: true, opacity: 0.82 });
  for (let i = 0; i < 32; i++) {
    const d = new THREE.Mesh(geo, m);
    flowGroup.add(d);
    sprays.push({ mesh: d, x: hx + (Math.random() - 0.5) * 0.16, z: hz + (Math.random() - 0.5) * 0.16, y0: yBase, ph: Math.random() });
  }
}

/* ---------- Init & Render Loop ---------- */
function init() {
  if (initialized) return;
  initialized = true;
  const canvas = document.getElementById('house3dCanvas');
  const wrap = document.getElementById('house3dWrap');
  if (!canvas || !wrap) return;

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch (e) {
    webglSupported = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeaedf1);
  scene.fog = new THREE.Fog(0xeaedf1, 44, 92);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  camera = new THREE.PerspectiveCamera(41, 1.5, 0.1, 200);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.49;
  controls.minDistance = 2.4;
  controls.maxDistance = 42;
  controls.addEventListener('start', () => { camGoal = null; });

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc3cbd4, 0.92));
  const sun = new THREE.DirectionalLight(0xfff4e6, 2.15);
  sun.position.set(16, 25, 14);
  sun.target.position.set(5.5, 0, 4);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 5, far: 65 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 4;

  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.45);
  fill.position.set(-10, 8, -4);
  scene.add(fill);

  groundMesh = new THREE.Mesh(new THREE.CircleGeometry(44, 64), mat(0xc9d6bf, { r: 1 }));
  groundMesh.rotation.x = -H;
  groundMesh.position.y = -0.44;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  pathMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 6.2), mat(0xd9dcdf, { r: 0.9 }));
  pathMesh.rotation.x = -H;
  pathMesh.position.set(2.55, -0.43, 11.6);
  pathMesh.receiveShadow = true;
  scene.add(pathMesh);

  houseRoot.add(floorGroups[0], floorGroups[1], pipeWorldGroup, markerGroup, flowGroup, fxGroup);
  scene.add(houseRoot);

  raycaster = new THREE.Raycaster();
  pointer = new THREE.Vector2();

  let down = null;
  canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(hitMeshes, false)[0];
    if (!hit) return;
    const d = hit.object.userData;
    if (d.kind === 'slot' && window.handleSlotClick) window.handleSlotClick(d.id);
    if (d.kind === 'probe' && window.handleProbeClick) window.handleProbeClick(d.id);
  });
  canvas.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    canvas.style.cursor = raycaster.intersectObjects(hitMeshes, false).length ? 'pointer' : 'grab';
  });

  new ResizeObserver(resize).observe(wrap);
  resize();
  renderer.setAnimationLoop(animate);
}

function resize() {
  if (!renderer) return;
  const wrap = document.getElementById('house3dWrap');
  if (!wrap) return;
  const w = wrap.clientWidth, h = wrap.clientHeight;
  if (w < 10 || h < 10) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function pointOnPath(f, s) {
  const { pts, lens } = f;
  let i = 1;
  while (i < lens.length - 1 && lens[i] < s) i++;
  const a = pts[i - 1], b = pts[i];
  const seg = lens[i] - lens[i - 1] || 1;
  return a.clone().lerp(b, Math.min(1, Math.max(0, (s - lens[i - 1]) / seg)));
}

function animate(time) {
  if (!active || !renderer) return;
  const t = time / 1000;

  markerGroup.children.forEach(c => {
    if (c.userData && c.userData.pulse) {
      const s = 1 + Math.sin(t * 4) * 0.12;
      c.scale.set(s, s, s);
    }
  });

  if (dynRefs.outdoorUnit && dynRefs.outdoorUnit.userData.fan) {
    dynRefs.outdoorUnit.userData.fan.rotation.z = -t * (dynRefs.fanSpeed || 4);
  }

  flows.forEach(f => {
    f.balls.forEach((b, i) => {
      const s = ((t * f.speed) + i * (f.total / f.balls.length)) % f.total;
      b.position.copy(pointOnPath(f, s));
    });
  });

  drips.forEach(d => {
    const k = (t * 1.15 + d.ph) % 1;
    d.mesh.position.set(d.x, d.yTop - k * (d.yTop - d.yBot), d.z);
  });

  bubbles.forEach(b => {
    const k = (t * 0.9 + b.ph) % 1;
    b.mesh.position.set(b.x + Math.sin(t * 5 + b.ph * 6) * 0.03, b.y0 + k * 0.42, b.z);
    b.mesh.scale.setScalar(1 - k * 0.45);
  });

  odors.forEach(o => {
    const k = (t * 0.55 + o.ph) % 1;
    o.mesh.position.set(o.x + Math.sin(t * 2 + o.ph * 8) * 0.08, o.y0 + k * 0.85, o.z);
    o.mesh.scale.setScalar(0.7 + k * 0.9);
  });

  sprays.forEach(p => {
    const k = (t * 1.7 + p.ph) % 1;
    p.mesh.position.set(p.x, p.y0 + 1.98 - k * 1.92, p.z);
  });

  jets.forEach(j => {
    const k = (t * 1.6 + j.ph) % 1;
    j.mesh.position.set(j.x0 + j.vx * k, j.y0 + 0.18 * k - 0.55 * k * k, j.z0 + j.vz * k);
  });

  if (camGoal) {
    camera.position.lerp(camGoal.pos, 0.11);
    controls.target.lerp(camGoal.target, 0.11);
    if (camera.position.distanceTo(camGoal.pos) < 0.04) camGoal = null;
  }

  controls.update();
  renderer.render(scene, camera);
}

/* ---------- Camera, Rooms & Public Bridge ---------- */
function defaultCamFor(jobId) {
  const meta = JOB_3D[jobId];
  const base = meta?.cam || { pos: [16, 12.4, 18.4], target: [4.2, 2.9, 4] };
  if (meta?.defaultFloor === floorMode) return base;
  if (floorMode === 'bg') return { pos: [13.8, 9.8, 15.8], target: [4.8, 0.7, 4] };
  if (floorMode === 'verd') return { pos: [13.5, 12.2, 15.2], target: [3.8, 3.4, 3.8] };
  return base;
}

function goCam(pos, target, instant = false) {
  if (!camera) return;
  if (instant) {
    camera.position.set(...pos);
    controls.target.set(...target);
    controls.update();
    camGoal = null;
    return;
  }
  camGoal = { pos: new THREE.Vector3(...pos), target: new THREE.Vector3(...target) };
}

function focusItem(jobId, itemMeta) {
  if (!camera || !itemMeta) return;
  if (floorMode !== 'beide' && ((floorMode === 'bg') !== (itemMeta.floor === 0))) {
    setFloorView('beide', true);
  }
  const yBase = floorY(itemMeta.floor);
  const t = [itemMeta.pos[0], yBase + itemMeta.pos[1], itemMeta.pos[2]];
  const off = itemMeta.camOffset || [4.6, 3.1, 4.8];
  goCam([t[0] + off[0], t[1] + off[1], t[2] + off[2]], t, false);
}

function focusRoom(roomKey) {
  const rc = ROOM_CAMS[roomKey];
  if (!rc || !camera) return;
  if (floorMode !== 'beide' && ((floorMode === 'bg') !== (rc.floor === 0))) {
    setFloorView('beide', true);
  }
  const yb = floorY(rc.floor);
  goCam([rc.pos[0], yb + rc.pos[1], rc.pos[2]], [rc.target[0], yb + rc.target[1], rc.target[2]], false);
}

function setFloorView(mode, skipCam = false) {
  floorMode = mode;
  document.querySelectorAll('[data-h3d-floor]').forEach(b => {
    b.classList.toggle('active', b.dataset.h3dFloor === mode);
  });
  if (!scene) return;
  floorGroups[0].visible = mode !== 'verd';
  floorGroups[1].visible = mode !== 'bg';
  floorGroups[1].position.y = floorY(1);
  if (lastJob && lastState) {
    buildJobInstallation(lastJob, lastState);
    rebuildDynamic(lastJob, lastState);
  }
  if (!skipCam && currentJobId) {
    const c = defaultCamFor(currentJobId);
    goCam(c.pos, c.target, false);
  }
}

function refreshModes() {
  document.getElementById('btnXray')?.classList.toggle('active', xrayMode);
  document.getElementById('btnThermal')?.classList.toggle('active', thermalMode);
  document.getElementById('thermalScale')?.classList.toggle('hidden', !thermalMode);
  applyArchModes();
  if (lastJob && lastState) {
    buildJobInstallation(lastJob, lastState);
    rebuildDynamic(lastJob, lastState);
  }
}

function sync(job, state) {
  init();
  if (!webglSupported || !job) return false;
  active = true;
  resize();

  const isNewJob = currentJobId !== job.id;
  currentJobId = job.id;
  lastJob = job;
  lastState = state;

  if (isNewJob) {
    xrayMode = false;
    thermalMode = false;
    document.getElementById('btnXray')?.classList.remove('active');
    document.getElementById('btnThermal')?.classList.remove('active');
    document.getElementById('thermalScale')?.classList.add('hidden');

    floorMode = JOB_3D[job.id]?.defaultFloor || 'beide';
    document.querySelectorAll('[data-h3d-floor]').forEach(b => {
      b.classList.toggle('active', b.dataset.h3dFloor === floorMode);
    });
    buildBaseHouse(!!JOB_3D[job.id]?.uitbouw);
    floorGroups[0].visible = floorMode !== 'verd';
    floorGroups[1].visible = floorMode !== 'bg';
    floorGroups[1].position.y = floorY(1);
    const c = defaultCamFor(job.id);
    goCam(c.pos, c.target, true);
  }

  buildJobInstallation(job, state);
  rebuildDynamic(job, state);
  return true;
}

window.House3D = {
  isSupported: () => webglSupported,
  sync,
  setActive(v) { active = !!v; if (active) resize(); },
  setFloorView: mode => setFloorView(mode, false),
  toggleXray() { xrayMode = !xrayMode; refreshModes(); return xrayMode; },
  toggleThermal() { thermalMode = !thermalMode; refreshModes(); return thermalMode; },
  getRoomsForJob: jobId => (JOB_3D[jobId]?.rooms || []).map(k => ({ key: k, label: ROOM_CAMS[k]?.label || k })),
  focusRoom,
  resetCamera() {
    if (!currentJobId) return;
    const c = defaultCamFor(currentJobId);
    goCam(c.pos, c.target, false);
  },
  focusSlot(jobId, slotId) {
    const sm = JOB_3D[jobId]?.slots?.[slotId];
    if (sm) focusItem(jobId, sm);
  },
  focusProbe(jobId, probeId) {
    const pm = JOB_3D[jobId]?.probes?.[probeId];
    if (pm) focusItem(jobId, pm);
  }
};

if (window.onHouse3DReady) window.onHouse3DReady();
