"use strict";
/* Aifan の夢工廠：2D 等角像素場景。所有物件都用小方塊模型即時算成像素圖，沒有外部圖檔。 */
(() => {
const $ = s => document.querySelector(s);
const FONT = "Cubic11, 'PingFang TC', 'Noto Sans TC', monospace";
const EM = 0x1000000;                       // 自體發光旗標
const hex = s => parseInt(s.replace("#", ""), 16);
const mix = (a, b, t) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s; return o; };
const mul = (c, k) => { let o = 0; for (const s of [16, 8, 0]) o |= Math.min(255, Math.round(((c >> s) & 255) * k)) << s; return o; };
const rnd = (x, y = 0) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- 方塊模型 → 像素圖 ----------
   part: [x0,x1,y0,y1,z0,z1,color|fn(x,y,z,face)]  face: f 正面 b 背 l 左 r 右 t 頂 */
const FACES = { f: [0, 1], b: [0, -1], l: [-1, 0], r: [1, 0] };
const ROT = [(x, y) => [x, y], (x, y) => [y, -x], (x, y) => [-x, -y], (x, y) => [-y, x]];
const ROTC = [(x, y) => [x, y], (x, y) => [y, -x - 1], (x, y) => [-x - 1, -y - 1], (x, y) => [-y - 1, x]];
function render(parts, rot = 0, outline = 0x1b1420) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  for (const p of parts) for (const X of [p[0], p[1]]) for (const Y of [p[2], p[3]]) for (const Z of [p[4], p[5]]) {
    const [x, y] = ROT[rot](X, Y), sx = x - y, sy = (x + y) / 2 - Z;
    a = Math.min(a, sx); b = Math.max(b, sx); c = Math.min(c, sy); d = Math.max(d, sy);
  }
  const ox = Math.ceil(-a) + 3, oy = Math.ceil(-c) + 3, w = Math.ceil(b) + ox + 4, h = Math.ceil(d) + oy + 4;
  const dep = new Float32Array(w * h).fill(-1e9), col = new Int32Array(w * h).fill(-1);
  const plot = (sx, sy, k, v) => { const i = (sy + oy) * w + sx + ox; if (k >= dep[i]) { dep[i] = k; col[i] = v; } };
  const rc = ROTC[rot], vis = [];
  for (const f in FACES) { const [x, y] = ROT[rot](...FACES[f]); if (x === 1) vis.push([f, 1]); if (y === 1) vis.push([f, 0]); }
  for (const p of parts) {
    const [x0, x1, y0, y1, z0, z1, cf] = p, fn = typeof cf === "function" ? cf : null;
    const put = (x, y, z, f, side) => {
      let v = fn ? fn(x, y, z, f) : cf; if (v == null) return;
      if (!(v & EM)) v = mul(v, side === 2 ? 1.12 : side ? .74 : .95);
      const [X, Y] = rc(x, y), k = X + Y + z;
      if (side === 2) { const s = Math.floor((X + Y) / 2) - z - 1; plot(X - Y - 1, s, k, v); plot(X - Y, s, k, v); }
      else plot(side ? X - Y : X - Y - 1, Math.floor((X + Y + 1) / 2) - z - 1, k + .2, v);
    };
    for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) put(x, y, z1 - 1, "t", 2);
    for (const [f, side] of vis) for (let z = z0; z < z1; z++) {
      if (f === "f" || f === "b") for (let x = x0, y = f === "f" ? y1 - 1 : y0; x < x1; x++) put(x, y, z, f, side);
      else for (let y = y0, x = f === "r" ? x1 - 1 : x0; y < y1; y++) put(x, y, z, f, side);
    }
  }
  const cv = canvas(w, h), gl = canvas(w, h), ol = canvas(w, h);
  const g = cv.getContext("2d"), im = g.createImageData(w, h), ig = g.createImageData(w, h), io = g.createImageData(w, h);
  const solid = new Uint8Array(w * h); let lit = false;
  const px = (m, i, v) => { m.data[i * 4] = v >> 16 & 255; m.data[i * 4 + 1] = v >> 8 & 255; m.data[i * 4 + 2] = v & 255; m.data[i * 4 + 3] = 255; };
  for (let i = 0; i < w * h; i++) if (col[i] >= 0) { px(im, i, col[i]); solid[i] = 1; if (col[i] & EM) { px(ig, i, col[i]); lit = true; } }
  if (outline != null) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (col[i] < 0 && (col[i - 1] >= 0 || col[i + 1] >= 0 || col[i - w] >= 0 || col[i + w] >= 0)) { px(im, i, outline); px(io, i, 0xffd84a); }
  }
  g.putImageData(im, 0, 0); gl.getContext("2d").putImageData(ig, 0, 0); ol.getContext("2d").putImageData(io, 0, 0);
  return { cv, gl: lit ? gl : null, ol, ox, oy, w, h, solid };
}

/* ---------- 平面貼圖（文字、封面） ---------- */
function tex(w, h, draw, cut) {
  const c = canvas(w, h), g = c.getContext("2d", { willReadFrequently: true }); draw(g);
  let d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { return null; }
  return (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const i = (y * w + x) * 4; return d[i + 3] < (cut || 110) ? null : d[i] << 16 | d[i + 1] << 8 | d[i + 2]; };
}
const textTex = (s, size, w, h, col = "#fff", x = w / 2, align = "center") => tex(w, h, g => {
  g.font = `${size}px ${FONT}`; g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = col;
  const adv = c => c.charCodeAt(0) > 0x2000 ? size : Math.round(g.measureText(c).width), ch = []; let W = 0;   // 逐字貼齊像素格
  for (const c of s) { const a = adv(c); if (W + a > w + 1) break; ch.push([c, W]); W += a; }
  const ox = align === "center" ? Math.floor((w - W + size / 12) / 2) : x, y = Math.round(h / 2 + size * .36); for (const [c, p] of ch) g.fillText(c, ox + p, y);
}, 120);
const coverTex = (img, w, h, fo = [.5, .5, 1]) => img ? tex(w, h, g => {
  const r = fo[2] * Math.max(w / img.naturalWidth, h / img.naturalHeight), W = img.naturalWidth * r, H = img.naturalHeight * r;
  g.imageSmoothingQuality = "high"; g.filter = "contrast(1.08) saturate(1.15)"; const at = (v, S, f) => Math.min(0, Math.max(v - S, v / 2 - S * f)); g.drawImage(img, at(w, W, fo[0]), at(h, H, fo[1]), W, H);
}) : null;
const loadImg = src => new Promise(r => { if (!src) return r(null); const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

/* ---------- 物件模型 ---------- */
const slope = pts => z => { for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return Math.round(p + (q - p) * (z - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
function cabinet(game, img) {                 // 60 寬 × 50 深 × 118 高
  const body = hex(game.color), dark = mul(body, .55), trim = 0xf6e7c4, black = 0x17131c, yb = -28;
  const F = slope([[0, 42], [4, 42], [5, 45], [43, 45], [50, 55], [51, 56], [60, 44], [62, 40], [94, 34], [95, 34], [96, 45], [118, 45]]);
  const G = slope([[0, 46], [43, 47], [50, 57], [54, 58], [62, 50], [68, 47], [94, 46], [96, 49], [118, 48]]);
  const scr = coverTex(img, 50, 32, game.focus), name = textTex(game.name, 12, 60, 16);
  const parts = [], stripe = mix(body, 0xffe9b8, .85), hot = mix(body, 0xffc23a, .8);
  for (let z = 0; z < 96; z++) {
    parts.push([-28, 28, yb, yb + F(z), z, z + 1, (x, y, Z, f) => {
      const u = x + 28;
      if (f === "f" || f === "t") {
        if (Z >= 61 && Z < 93) { const c = scr && scr(u - 3, 92 - Z); return u < 3 || u > 52 ? black : (c == null ? 0x24506b : c) | EM; }
        if (Z >= 51 && Z <= 60) return f === "t" && (u + y * 3 & 15) === 0 ? 0x4a4458 : 0x2c2736;
        if (Z >= 94) return body;
        if (Z > 8 && Z < 40 && u > 15 && u < 41) {          // 投幣口
          if (Z === 9 || Z === 39 || u === 16 || u === 40) return 0x8d8996;
          if (Z > 26 && Z < 34 && (u > 19 && u < 26 || u > 30 && u < 37)) return Z > 28 && Z < 32 && (u === 22 || u === 33) ? black : 0xff6a3a | EM;
          return Z > 12 && Z < 20 && u > 21 && u < 35 ? black : 0x45414f;
        }
        return Z < 5 ? black : Z > 40 ? trim : mix(body, dark, .35);
      }
      return dark;
    }]);
    const side = (x, y, Z, f) => {
      const v = y - yb, e = G(Z);
      if (f === "f" || f === "t") return trim;
      if (f !== "r" && f !== "l") return dark;
      if (v > e - 3) return trim;
      const k = v + Z * .8; return k > 62 && k < 72 ? stripe : k > 75 && k < 81 ? hot : k > 84 && k < 87 ? stripe : Z < 5 ? black : body;
    };
    parts.push([-30, -28, yb, yb + G(z), z, z + 1, side], [28, 30, yb, yb + G(z), z, z + 1, side]);
  }
  parts.push([-30, 30, yb, 18, 96, 118, (x, y, Z, f) => {
    if (f === "t") return body; if (f !== "f") return Z > 115 || Z < 98 ? trim : dark;
    if (Z < 98 || Z > 115 || x < -29 || x > 28) return trim;
    return (name && name(x + 30, 114 - Z) != null ? mul(body, .32) : Z > 113 || Z < 100 ? 0xffc93a : 0xffe48a) | EM;
  }]);
  parts.push([-17, -15, 23, 25, 54, 62, 0xc9c6d2], [-19, -13, 21, 27, 62, 68, 0xff4b3e]);
  [[2, 0xffd23f], [9, 0x4fd6a5], [16, 0x5ab6ff]].forEach(([x, c], i) => parts.push([x, x + 5, 22 - i, 27 - i, 54, 57, c | EM]));
  return parts;
}
function covered(first) {                     // 蓋著布、等新遊戲的機台
  const parts = [], F = slope([[0, 50], [50, 52], [62, 46], [104, 42], [110, 34]]);
  const plus = textTex("NEW", 12, 34, 14);
  for (let z = 0; z < 110; z++) {
    const i = z > 104 ? z - 104 : 0;
    parts.push([-29 + i, 29 - i, -28 + i, -28 + F(z), z, z + 1, (x, y, Z, f) => {
      if (f === "t" && Z < 104) f = "f"; const u = f === "f" ? x : y, w = Math.sin(u * .42 + Math.sin(Z * .05) * 1.6) + Math.sin(u * .17 + 2) * .7;
      if (f === "f" && first && Z >= 60 && Z < 96 && x >= -17 && x < 17) {
        const p = x >= -2 && x < 2 && Z >= 78 && Z < 94 || x >= -8 && x < 8 && Z >= 84 && Z < 88, c = plus && plus(x + 17, 76 - Z);
        return (x === -17 || x === 16 || Z === 60 || Z === 95 ? 0x7a2b1d : p || c != null ? 0xb23a22 : 0xffd84a) | EM;
      }
      return mix(0x86a79c, 0xb9d2c4, f === "t" ? .8 : .5 + w * .28) ;
    }]);
  }
  return parts;
}
function claw() {
  const toy = (u, z) => { let best = null; for (let i = 0; i < 26; i++) { const cx = rnd(i, 3) * 44, cz = 44 + rnd(i, 7) * 17, r = 4 + rnd(i, 1) * 2; if ((u - cx) ** 2 + (z - cz) ** 2 < r * r) best = (u - cx + 1.5) ** 2 + (z - cz - 1) ** 2 < 1 ? 0x2a2230 : [0xff8fa3, 0xffd23f, 0x7ed0ff, 0xfff1d6, 0x9be07a, 0xff9a4a][i % 6]; } return best; };
  const sign = textTex("夾娃娃", 12, 40, 14);
  return [[-24, 24, -24, 24, 0, 40, (x, y, z, f) => f === "f" && z > 8 && z < 28 && x > -18 && x < -2 ? (z < 10 || z > 26 || x < -16 || x > -4 ? 0xfff0d0 : 0x241c2b) : z > 33 && z < 37 ? 0xfff0d0 : z < 4 ? 0x241c2b : 0xe85d8a],
    [-24, 24, -24, 24, 40, 88, (x, y, z, f) => {
      const u = (f === "f" ? x : y) + 24; if (u < 3 || u > 44) return 0xfff0d0;
      const t = toy(u, z); if (t != null) return t | EM;
      if (z > 72 && Math.abs(u - 25) < 1 || z > 66 && z <= 72 && Math.abs(Math.abs(u - 25) - (72 - z) * .8 - 1) < 1.2) return 0xdfe3ea | EM;
      return ((u + z) % 31 < 4 ? 0xc4f0ee : 0x79c7cc) | EM;
    }],
    [-24, 24, -24, 24, 88, 106, (x, y, z, f) => { const c = f === "f" && sign && sign(x + 20, 103 - z); return c != null && c !== false ? 0xffffff | EM : z > 103 || z < 91 ? 0xfff0d0 : 0xe85d8a; }],
    [6, 14, 24, 29, 32, 37, 0x3a3344], [9, 11, 25, 27, 37, 42, 0xc9c6d2], [8, 12, 24, 28, 42, 46, 0x3ec28f]];
}
function gacha() {
  const parts = [];
  for (const [x, c] of [[-17, 0xe9492f], [1, 0x2f7fd1]]) for (const z of [0, 36]) parts.push(
    [x, x + 16, -10, 8, z, z + 14, (X, y, Z, f) => f === "f" && Math.abs(X - x - 8) < 4 && Z - z > 5 && Z - z < 11 ? 0xf4ead2 : f === "f" && Z - z < 4 && Math.abs(X - x - 8) < 5 ? 0x241c2b : c],
    [x + 1, x + 15, -9, 7, z + 14, z + 32, (X, y, Z, f) => { const u = (f === "f" ? X : y) >> 2, v = Z >> 2; return [0xff9fb0, 0xffe27a, 0x9fe3c4, 0xa9d8ff, 0xfff7e6][Math.floor(rnd(u + z, v) * 5)]; }],
    [x, x + 16, -10, 8, z + 32, z + 35, c]);
  return parts;
}
function vending() {
  return [[-22, 22, -17, 17, 0, 100, (x, y, z, f) => {
    if (f !== "f") return z < 4 ? 0x241c2b : 0xe8f0ea;
    const u = x + 22; if (u > 3 && u < 32 && z > 44 && z < 94) {
      const r = (z - 45) % 16, k = (u - 4) % 7; if (r < 2) return 0x9fb3b0;
      if (k < 5 && r < 13) return (r > 10 ? 0xf5f5f0 : r > 5 && r < 8 ? 0xffffff : [0xe9492f, 0x2f9e6b, 0xffb52e, 0x3c6fd1][Math.floor(rnd(Math.floor((u - 4) / 7), Math.floor((z - 45) / 16)) * 4)]) | EM;
      return 0xd8f4ee | EM;
    }
    if (u > 34 && u < 41 && z > 60 && z < 84) return z > 76 ? 0x5fe08a | EM : 0x3a3344;
    return z > 10 && z < 26 && u > 5 && u < 34 ? 0x241c2b : z < 4 ? 0x241c2b : z > 95 || z > 36 && z < 41 ? 0xe9492f : 0xf4f8f2;
  }]];
}
const stool = [[-7, 7, -7, 7, 15, 18, 0xe23b2e], [-7, -4, -7, -4, 0, 15, 0xc22c22], [4, 7, -7, -4, 0, 15, 0xc22c22], [-7, -4, 4, 7, 0, 15, 0xc22c22], [4, 7, 4, 7, 0, 15, 0xc22c22], [-5, 5, -5, 5, 8, 10, 0xc22c22]];
function table() {                            // 早期的桌上型機台
  return [[-22, 22, -14, 14, 0, 24, (x, y, z, f) => z < 3 ? 0x241c2b : f === "f" && z > 15 && z < 21 && Math.abs(x) < 9 ? 0x241c2b : 0x8a4b2a],
    [-27, 27, -18, 18, 24, 28, (x, y, z, f) => {
      if (f !== "t") return 0xf6e7c4; if (Math.abs(x) > 16 || Math.abs(y) > 11) return 0x2c2736;
      const a = (x + 32) >> 1, b = (y + 32) >> 1;
      if (y > 7 && Math.abs(x) < 4) return 0xffffff | EM;
      if (y < 2 && y > -10 && (x + 40) % 7 < 4 && (y + 40) % 5 < 3) return [0xff7a9a, 0xffd23f, 0x6fe0b0][((y + 40) / 5 | 0) % 3] | EM;
      return (rnd(a, b) > .95 ? 0x9fc6d8 : 0x173c4a) | EM;
    }]];
}
function plant() {
  const p = [[-7, 7, -7, 7, 0, 14, (x, y, z) => z > 11 ? 0xffb35c : 0xd97a3a]];
  for (let i = 0; i < 34; i++) { const a = rnd(i) * 6.3, r = rnd(i, 2) * 11, z = 16 + Math.round(rnd(i, 5) * 30), x = Math.round(Math.cos(a) * r), y = Math.round(Math.sin(a) * r); p.push([x - 3, x + 3, y - 3, y + 3, z, z + 4, [0x2f8f5b, 0x46ab62, 0x237550][i % 3]]); }
  return p;
}
/* 角色：正面朝 +y */
function person(fr) {
  const s = [0, 3, 0, -3][fr], up = fr % 2, skin = 0xf6c79b, hair = 0x3b2430, top = 0xffb52e, pants = 0x2f5d8c, cap = 0xe4472f;
  return [
    [-6, -1, -3 + s, 3 + s, 0, 3, 0xfaf4e6], [1, 6, -3 - s, 3 - s, 0, 3, 0xfaf4e6],
    [-6, -1, -3 + s, 2 + s, 3, 11, pants], [1, 6, -3 - s, 2 - s, 3, 11, pants],
    [-7, 7, -4, 4, 11 + up, 24 + up, (x, y, z, f) => z < 13 + up ? 0xe79a1e : f === "f" && z > 15 + up && z < 21 + up && Math.abs(x + .5) < 3 ? 0xfff4da : f === "b" ? 0x3a8f7a : top],
    [-10, -7, -2 - s, 3 - s, 12 + up, 23 + up, (x, y, z) => z < 15 + up ? skin : top], [7, 10, -2 + s, 3 + s, 12 + up, 23 + up, (x, y, z) => z < 15 + up ? skin : top],
    [-8, 8, -7, 7, 24 + up, 38 + up, (x, y, z, f) => {
      const v = z - 24 - up;
      if (f === "f") return v > 4 && v < 9 && (x === -5 || x === -4 || x === 3 || x === 4) ? 0x2a1a26 : v > 2 && v < 5 && (x < -5 || x > 4) ? 0xf39a86 : v === 3 && x > -2 && x < 1 ? 0xb5523f : v > 11 ? hair : skin;
      if (f === "b") return v < 2 ? skin : hair;
      return v > 6 || y < -1 ? hair : v > 3 && y < 3 && y > 0 ? 0xe8b083 : skin;
    }],
    [-8, 8, -7, 8, 38 + up, 43 + up, (x, y, z, f) => f === "f" && Math.abs(x + .5) < 3 ? 0xfff4da : cap], [-7, 7, 8, 13, 38 + up, 40 + up, 0xb8321f], [-1, 1, -1, 1, 43 + up, 45 + up, 0xfff4da]];
}
function shiba(fr) {
  const s = [0, 2, 0, -2][fr], u = fr % 2, o = 0xe88b3a, w = 0xfff0da;
  return [[-5, -2, 5 + s, 8 + s, 0, 6, w], [2, 5, 5 - s, 8 - s, 0, 6, w], [-5, -2, -9 - s, -6 - s, 0, 6, w], [2, 5, -9 + s, -6 + s, 0, 6, w],
    [-5, 5, -10, 8, 5 + u, 14 + u, (x, y, z, f) => z < 8 + u || f === "f" ? w : o], [-6, 6, 5, 8, 12 + u, 14 + u, 0xe23b2e],
    [-7, 7, 5, 16, 13 + u, 24 + u, (x, y, z, f) => { const v = z - 13 - u; return f === "f" ? (v > 5 && v < 8 && (x === -5 || x === -4 || x === 3 || x === 4) ? 0x2a1a26 : v > 8 && v < 10 && (Math.abs(x + .5) > 2 && Math.abs(x + .5) < 5) ? w : v < 5 ? w : o) : v < 4 && f !== "t" ? w : o; }],
    [-4, 4, 16, 19, 14 + u, 18 + u, (x, y, z) => z > 15 + u && Math.abs(x + .5) < 2 ? 0x2a1a26 : w], [-7, -3, 7, 10, 24 + u, 28 + u, o], [3, 7, 7, 10, 24 + u, 28 + u, o],
    [-3, 3, -14, -9, 13 + u, 20 + u, (x, y, z, f) => f === "b" || z < 15 + u ? w : o]];
}
const cat = (() => { const o = 0xc98a4e, d = 0x6b4226, w = 0xfff0da, st = (x, y, z, f) => (y + 40) % 5 < 2 ? d : o;
  return [[-6, 6, -10, 8, 0, 9, st], [-6, 6, 5, 14, 2, 12, (x, y, z, f) => f === "f" ? (z === 7 && (x < -1 && x > -5 || x > 0 && x < 4) ? 0x2a1a26 : z < 6 ? w : o) : f === "t" && Math.abs(x + .5) < 2 ? d : o], [-6, -3, 7, 9, 12, 15, d], [3, 6, 7, 9, 12, 15, d], [6, 9, -8, 6, 0, 4, st]]; })();

/* ---------- 店面 ---------- */
const PITCH = 80, X0 = 100, LEN_B = 222, WALL = 176;
const PAL = ["#1f9a86", "#e98a1c", "#c2457d", "#4a8a3a", "#7a4fb0", "#2b7fc0"];
const st = { lenA: 0, machines: [], statics: [], blocks: [], bg: null, near: null, open: false, sprites: {} };
const player = { x: 178, y: 132, dir: 0, fr: 0, t: 0, path: null, goal: null };
const dog = { x: 134, y: 166, dir: 0, fr: 0, t: 0 };
const cam = { x: 0, y: 0, set: false };
const KEY = "aifan.custom.v1";
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
let custom = store.get(KEY) || []; if (!Array.isArray(custom)) custom = [];
const allGames = () => [...(window.GAMES || []), ...custom];

function blit(id, w, h, sx, sy, fn) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fn(x, y); if (v == null) continue; const X = sx(x, y), Y = sy(x, y); if (X < 0 || Y < 0 || X >= id.width || Y >= id.height) continue; const i = (Y * id.width + X) * 4; id.data[i] = v >> 16 & 255; id.data[i + 1] = v >> 8 & 255; id.data[i + 2] = v & 255; id.data[i + 3] = 255; } }
function buildRoom() {
  const A = st.lenA, B = LEN_B, ox = B + 8, oy = WALL + 12, w = A + B + 16, h = (A + B) / 2 + WALL + 40;
  const cv = canvas(w, h), g = cv.getContext("2d"), id = g.createImageData(w, h);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const lights = st.machines.map(m => m.game ? [m.x, m.y + 58, 52, hex(m.game.color)] : m.first ? [m.x, m.y + 54, 34, 0xffd84a] : null).filter(Boolean);
  lights.push([66, 84, 40, 0x79e0dc], [58, 134, 40, 0xc9fff0], [A - 66, 146, 46, 0x5fc7d8]);
  for (let sy = 0; sy < h; sy++) for (let sx = 0; sx < w; sx++) {
    const X = sx - ox, Y = sy - oy, x = Y + X / 2, y = Y - X / 2; let c = null;
    if (x >= 0 && y >= 0 && x < A && y < B) {
      const tx = x / 24 | 0, ty = y / 24 | 0, seam = x % 24 < 1 || y % 24 < 1;
      c = (tx + ty) % 2 ? 0xe5d3ab : 0xc7694f; const n = rnd(sx, sy);
      if (n > .965) c = (tx + ty) % 2 ? 0xc9a67c : 0xe0927a; else if (n < .02) c = (tx + ty) % 2 ? 0x9cb5a2 : 0x8f4537;
      if (seam) c = mul(c, .84);
      if (x > A - 176 && x < A - 104 && y > B - 30) c = x < A - 173 || x > A - 107 || y < B - 27 ? 0xffd84a : (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 0x2f7d6f : 0x358a7a;
      const b = bayer[(sy & 3) * 4 + (sx & 3)] / 16;
      let sh = Math.min(x, y) / 26; if (sh < 1 && sh < b) c = mul(c, .82);
      for (const [lx, ly, r, lc] of lights) { const d = Math.hypot(x - lx, (y - ly)) / r; if (d < 1 && (1 - d) * 1.5 > b) c = mix(c, mix(lc, 0xffffff, .35), .3); }
    } else if ((y >= B || x >= A) && x >= 0 && y >= 0) {           // 地板厚度
      const over = Math.max(y - B, x - A); const e = y - B > x - A;
      if (x < A + 12 && y < B + 12 && over < 12) { const inside = e ? (X >= -B && X < A - B) : (X >= A - B && X < A); if (inside) c = over < 3 ? (e ? 0xf6e7c4 : 0xd2bd93) : e ? 0x7a3a2b : 0x5a2a22; }
    }
    if (c != null) { const i = (sy * w + sx) * 4; id.data[i] = c >> 16 & 255; id.data[i + 1] = c >> 8 & 255; id.data[i + 2] = c & 255; id.data[i + 3] = 255; }
  }
  // 牆面貼圖：u 由左至右、v 由上至下
  const wall = shade => (u, v) => { const z = WALL - v; let c;
    if (z > WALL - 5) c = 0xfff4d8; else if (z > 66) c = (u % 24 === 0) ? 0xe2c796 : rnd(u, v) > .985 ? 0xe0c594 : 0xefd8a8;
    else if (z > 60) c = 0xfbeccb; else if (z > 8) c = u % 12 === 0 ? 0x2f8472 : u % 12 === 1 ? 0x58b39c : 0x429b86; else c = 0x6b3a2a;
    if (z > 66 && z < 66 + 30 && rnd(u >> 1, v >> 1) < .02) c = 0xe2c796; return mul(c, shade); };
  const layersA = [wall(1)], layersB = [wall(.84)];
  for (const m of st.machines) if (m.game) {                        // 機台上方的封面海報
    const W = 72, H = 40, u0 = m.x - 36, v0 = WALL - 168, t = coverTex(m.img, W, H);
    layersA.push((u, v) => { const x = u - u0, y = v - v0; if (x < -3 || y < -3 || x >= W + 3 || y >= H + 3) return y >= H + 3 && y < H + 5 && x >= -1 && x < W + 5 ? 0xc9ab78 : null; if (x < 0 || y < 0 || x >= W || y >= H) return (x + y & 3) === 0 ? 0xffe58a : 0x7a2b1d; const c = t && t(x, y); return c == null ? 0x24506b : c; });
  }
  // 壓克力招牌
  const big = textTex("夢工廠", 48, 146, 54);
  layersB.push((u, v) => { const x = u - 28, y = v - 12; if (x < 0 || y < 0 || x >= 192 || y >= 62) return y >= 62 && y < 65 && x > 2 && x < 194 ? 0xb29666 : null;
    if (x < 3 || y < 3 || x >= 189 || y >= 59) return 0x7a2b1d;
    if (x < 43 && x >= 3) { const c = tag(x - 1, y); return c != null ? 0xffffff : 0xd8432f; }
    const c = big && big(x - 43, y - 3); return c != null ? 0xc92f20 : big && big(x - 45, y - 5) != null ? 0xf0b43c : y > 53 ? 0xffd84a : 0xfff3c9; });
  const a1 = textTex("Aifan", 12, 44, 16), a2 = textTex("の", 24, 44, 28), tag = (x, y) => (a1 && a1(x, y - 10)) ?? (a2 && a2(x, y - 26));
  layersB.push((u, v) => { const d = Math.hypot(u - 12, v - 34); return d > 11 ? null : d > 8.5 ? 0x7a2b1d : (Math.abs(u - 12) < 1 && v < 35 && v > 27) || (Math.abs(v - 34) < 1 && u >= 12 && u < 18) ? 0x2a1a26 : 0xfffaf0; });
  const strip = textTex("1分鐘療癒小遊戲", 12, 110, 16);
  layersB.push((u, v) => { const x = u - 66, y = v - 80; if (x < 0 || y < 0 || x >= 110 || y >= 16) return null; const c = strip && strip(x, y); return c != null ? 0xfff3c9 : 0x1f6e60; });
  const pick = L => (u, v) => { for (let i = L.length - 1; i >= 0; i--) { const c = L[i](u, v); if (c != null) return c; } };
  const pa = pick(layersA), pb = pick(layersB);
  blit(id, A, WALL, u => ox + u, (u, v) => oy + (u >> 1) - WALL + v, pa);
  blit(id, B, WALL, u => ox - B + u, (u, v) => oy + (B - 1 - u >> 1) - WALL + v, pb);
  g.putImageData(id, 0, 0);
  g.fillStyle = "#fff4d8"; for (let u = 0; u < A; u++) g.fillRect(ox + u, oy + (u >> 1) - WALL - 4, 1, 4); for (let u = 0; u < B; u++) g.fillRect(ox - B + u, oy + (B - 1 - u >> 1) - WALL - 4, 1, 4);
  g.fillStyle = "#c9ab78"; for (let v = 0; v < WALL; v++) g.fillRect(ox, oy - v, 1, 1);
  st.bg = { cv, ox, oy, w, h };
}

const HALF = { cab: [30, 28], claw: [24, 24], gacha: [10, 18], vend: [17, 22], table: [27, 18], stool: [7, 7], plant: [9, 9] };
async function build() {
  const games = allGames(), n = Math.max(3, games.length + 1);
  st.lenA = X0 - 34 + n * PITCH + 18; st.lenA += st.lenA % 2;
  st.machines = []; st.statics = [];
  const imgs = await Promise.all(games.map(async g => (g.thumb && await loadImg(g.thumb)) || loadImg(g.cover)));
  const cloth = render(covered(false)), clothNew = render(covered(true));
  for (let i = 0; i < n; i++) {
    const game = games[i] ? { ...games[i], color: /^#[0-9a-f]{6}$/i.test(games[i].color || "") ? games[i].color : PAL[i % PAL.length] } : null, first = i === games.length;
    const m = { kind: "cab", i, x: X0 + i * PITCH, y: 30, game, first, img: imgs[i], spr: game ? render(cabinet(game, imgs[i])) : first ? clothNew : cloth };
    m.spot = [m.x, 74]; st.machines.push(m); st.statics.push(m);
  }
  const S = st.sprites, A = st.lenA, tx = A - 66, ty = 146;
  S.claw ||= render(claw(), 1); S.gacha ||= render(gacha(), 1); S.vend ||= render(vending(), 1); S.table ||= render(table()); S.stool ||= render(stool); S.plant ||= render(plant()); S.cat ||= render(cat, 0);
  const add = (kind, x, y, extra) => st.statics.push({ kind, x, y, spr: S[kind], ...extra });
  add("plant", 18, 18); add("claw", 28, 82); add("vend", 21, 134); add("gacha", 16, 178); add("plant", 16, 208);
  add("table", tx, ty); add("stool", tx - 14, ty + 34); add("stool", tx + 18, ty - 34);
  st.cat = { kind: "cat", x: tx + 12, y: ty - 4, z: 28, spr: S.cat };
  st.blocks = st.statics.map(o => { const [a, b] = HALF[o.kind]; o.box = [o.x - a, o.x + a, o.y - b, o.y + b]; return o.box; });
  st.blocks.push([0, X0 + (n - 1) * PITCH + 30, 0, 58]);     // 牆角和機台之間不能鑽
  st.statics.sort((p, q) => (p.x + p.y) - (q.x + q.y));
  buildRoom(); list();
}
const ACT = {}; const actor = (k, d, f) => ACT[k + d + f] ||= render((k === "p" ? person : shiba)(f), d);

/* ---------- 走路 ---------- */
const free = (x, y, r = 7) => x > r + 1 && y > r + 1 && x < st.lenA - r && y < LEN_B - r && !st.blocks.some(b => x > b[0] - r && x < b[1] + r && y > b[2] - r && y < b[3] + r);
function route(tx, ty) {
  const C = 8, W = Math.ceil(st.lenA / C), H = Math.ceil(LEN_B / C), id = (x, y) => y * W + x, ok = (x, y) => x >= 0 && y >= 0 && x < W && y < H && free(x * C + 4, y * C + 4);
  const near = (px, py) => { let b = null, bd = 1e9; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ok(x, y)) { const d = Math.hypot(x * C + 4 - px, y * C + 4 - py); if (d < bd) { bd = d; b = [x, y]; } } return b; };
  const s = near(player.x, player.y), e = near(tx, ty); if (!s || !e) return null;
  const prev = new Map([[id(...e), null]]), q = [e];
  for (let i = 0; i < q.length; i++) { const [x, y] = q[i]; if (x === s[0] && y === s[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const X = x + dx, Y = y + dy; if (ok(X, Y) && ok(X, y) && ok(x, Y) && !prev.has(id(X, Y))) { prev.set(id(X, Y), [x, y]); q.push([X, Y]); } } }
  if (!prev.has(id(...s))) return null;
  const out = []; for (let p = prev.get(id(...s)); p; p = prev.get(id(...p))) out.push([p[0] * C + 4, p[1] * C + 4]);
  if (free(tx, ty)) out.push([tx, ty]); return out;
}
function face(a, dx, dy) { if (Math.abs(dx) + Math.abs(dy) < .01) return; const p = Math.abs(dx) - Math.abs(dy); if (Math.abs(p) < .15 * (Math.abs(dx) + Math.abs(dy))) { const keep = [dy > 0, dx > 0, dy < 0, dx < 0][a.dir]; if (keep) return; } a.dir = p > 0 ? (dx > 0 ? 1 : 3) : (dy > 0 ? 0 : 2); }
const keys = new Set(); let stick = [0, 0];
function goMachine(m) { player.path = route(...m.spot); player.goal = m; }
function step(dt) {
  let sx = stick[0], sy = stick[1];
  if (keys.has("l")) sx--; if (keys.has("r")) sx++; if (keys.has("u")) sy--; if (keys.has("d")) sy++;
  const L = Math.hypot(sx, sy), v = 92 * dt; let mx = 0, my = 0;
  if (L > .15) { player.path = null; player.goal = null; const k = Math.min(1, L) / L; const dx = sx * k, dy = sy * k * 1.25; mx = (dx / 2 + dy) * v; my = (dy - dx / 2) * v; const n = Math.hypot(mx, my) / v; if (n > 1) { mx /= n; my /= n; } hideHint(); }
  else if (player.path) { let left = v; while (left > 0 && player.path && player.path.length) { const [tx, ty] = player.path[0], d = Math.hypot(tx - player.x - mx, ty - player.y - my); if (d <= left) { mx = tx - player.x; my = ty - player.y; left -= d; player.path.shift(); } else { mx += (tx - player.x - mx) / d * left; my += (ty - player.y - my) / d * left; left = 0; } } if (!player.path.length) { player.path = null; if (player.goal) player.dir = 2; player.goal = null; } }
  const walking = Math.hypot(mx, my) > .02;
  if (walking) { face(player, mx, my);
    if (L > .15) { if (free(player.x + mx, player.y)) player.x += mx; if (free(player.x, player.y + my)) player.y += my; } else { player.x += mx; player.y += my; }
    player.t += dt; const f = Math.floor(player.t * 9) % 4; if (f !== player.fr && f % 2) beep(f === 1 ? 190 : 165, .025, .02, "triangle"); player.fr = f;
  } else player.fr = 0;
  const dx = player.x - dog.x, dy = player.y - dog.y, D = Math.hypot(dx, dy);
  if (D > (dog.run ? 26 : 40)) { dog.run = true; const s = Math.min(D - 24, (D > 90 ? 130 : 88) * dt), X = dog.x + dx / D * s, Y = dog.y + dy / D * s; if (free(X, dog.y, 5)) dog.x = X; if (free(dog.x, Y, 5)) dog.y = Y; face(dog, dx, dy); dog.t += dt; dog.fr = Math.floor(dog.t * 10) % 4; } else { dog.run = false; dog.fr = 0; }
  let near = null, bd = 1e9; for (const m of st.machines) if (m.game || m.first) { const d = Math.hypot((player.x - m.spot[0]), (player.y - m.spot[1]) * .8); if (d < 36 && d < bd) { bd = d; near = m; } }
  if (player.goal && player.goal !== near) near = null;
  if (near !== st.near) { st.near = near; if (near) beep(660, .06, .05); tip(); }
}

/* ---------- 畫面 ---------- */
const view = $("#view"), ctx = view.getContext("2d"); let S = 2, VW = 0, VH = 0;
function resize() {
  const d = devicePixelRatio || 1, W = innerWidth, H = innerHeight; let s = Math.min(W / 560, H / 400); s = Math.max(W < 700 || H < 520 ? 1.3 : 1.75, Math.min(4, s));
  S = Math.max(1, Math.round(s * d)) / d; VW = Math.ceil(W / S); VH = Math.ceil(H / S); view.width = VW; view.height = VH; view.style.width = VW * S + "px"; view.style.height = VH * S + "px"; cam.set = false;
}
const proj = (x, y, z = 0) => [Math.round(x - y) + st.bg.ox, Math.round((x + y) / 2 - z) + st.bg.oy];
function camera(dt) {
  const b = st.bg, [px, py] = proj(player.x, player.y, VW > 520 && VH > 340 ? 100 : 40), top = Math.min(100 / S, VH * .25), bot = matchMedia("(pointer:coarse)").matches ? Math.min(150 / S, VH * .22) : 24;
  const clamp = (p, v, size, a, z) => size + a + z <= v ? -(a + (v - a - z - size) / 2) : Math.max(-a, Math.min(size + z - v, p - v / 2));
  const cx = clamp(px, VW, b.w, 8, 8), cy = clamp(py, VH, b.h, innerWidth > 700 && innerHeight > 520 ? 14 : innerWidth > 700 ? 40 : top, bot), k = cam.set && !calm ? 1 - Math.exp(-dt * 6) : 1; cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k; cam.set = true;
}
const hearts = [];
function draw(t) {
  const cx = Math.round(cam.x), cy = Math.round(cam.y), b = st.bg; ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1; ctx.fillStyle = "#143c42"; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = "#1a474d"; for (let y = -(cy % 16) - 16; y < VH; y += 16) for (let x = -(cx % 32) - 32; x < VW; x += 32) { ctx.fillRect(x, y, 2, 1); ctx.fillRect(x + 16, y + 8, 2, 1); }
  ctx.drawImage(b.cv, -cx, -cy);
  const P = (o, x, y, z, a) => { const [sx, sy] = proj(x, y, z); ctx.drawImage(o, sx - a.ox - cx, sy - a.oy - cy); };
  const L = st.statics.slice(), act = [{ a: player, k: "p" }, { a: dog, k: "d" }].sort((p, q) => p.a.x + p.a.y - q.a.x - q.a.y);
  for (const o of act) { let i = L.findIndex(s => s.box && !(o.a.x >= s.box[1] || o.a.y >= s.box[3])); L.splice(i < 0 ? L.length : i, 0, o); }
  for (const o of L) {
    if (o.a) { const s = actor(o.k, o.a.dir, o.a.fr), [sx, sy] = proj(o.a.x, o.a.y); ctx.globalAlpha = .3; ctx.fillStyle = "#1b1420"; const r = o.k === "p" ? 11 : 9; for (let i = -r / 2 | 0; i <= r / 2; i++) { const w = Math.round(Math.sqrt(1 - (i / (r / 2 + .5)) ** 2) * r); ctx.fillRect(sx - cx - w, sy - cy + i, w * 2, 1); } ctx.globalAlpha = 1; P(s.cv, o.a.x, o.a.y, 0, s); continue; }
    let z = o.drop || 0; P(o.spr.cv, o.x, o.y, z, o.spr);
    if (o.spr.gl) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = o === st.near ? .16 + (calm ? 0 : .07 * Math.sin(t / 160)) : calm ? .04 : .05 + .035 * Math.sin(t / 420 + o.x) + (Math.sin(t / 90 + o.x * 3) > .97 ? .08 : 0); P(o.spr.gl, o.x, o.y, z, o.spr); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    if (o === st.near) P(o.spr.ol, o.x, o.y, z, o.spr);
    if (o.kind === "table") P(st.cat.spr.cv, st.cat.x, st.cat.y, 28, st.cat.spr);
  }
  if (player.path && player.path.length && !player.goal) { const [x, y] = player.path[player.path.length - 1], [sx, sy] = proj(x, y), r = 5 + (t / 160 | 0) % 3; ctx.fillStyle = "#fff4d8"; for (const [i, j] of [[-r, 0], [r, 0], [0, -r / 2], [0, r / 2]]) ctx.fillRect(Math.round(sx - cx + i) - 1, Math.round(sy - cy + j), 3, 1); }
  for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i], a = (t - h.t) / 1100; if (a > 1) { hearts.splice(i, 1); continue; } const [sx, sy] = proj(h.x, h.y, h.z + a * 22); heart(sx - cx, sy - cy); }
}
const HEART = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
const heart = (x, y) => HEART.forEach((r, j) => [...r].forEach((c, i) => { if (c === "1") { ctx.fillStyle = i === 1 && j === 1 ? "#fff4d8" : "#e23b2e"; ctx.fillRect(x - 3 + i, y + j, 1, 1); } }));

/* ---------- 操作 ---------- */
const hit = (o, wx, wy, x = o.x, y = o.y, z = 0) => { const [sx, sy] = proj(x, y, z), u = Math.floor(wx - sx + o.spr.ox), v = Math.floor(wy - sy + o.spr.oy); return u >= 0 && v >= 0 && u < o.spr.w && v < o.spr.h && o.spr.solid[v * o.spr.w + u]; };
function pick(cx, cy) {
  const wx = cx / S + Math.round(cam.x), wy = cy / S + Math.round(cam.y);
  if (hit({ spr: actor("d", dog.dir, dog.fr), x: dog.x, y: dog.y }, wx, wy)) return { pet: dog, z: 34 };
  if (hit(st.cat, wx, wy, st.cat.x, st.cat.y, 28)) return { pet: st.cat, z: 48 };
  for (let i = st.statics.length - 1; i >= 0; i--) if (hit(st.statics[i], wx, wy)) return { o: st.statics[i] };
  const X = wx - st.bg.ox, Y = wy - st.bg.oy, x = Y + X / 2, y = Y - X / 2;
  if (y < 0 && x > 0) { const m = st.machines.find(m => m.game && Math.abs(X - m.x) < 38); if (m) return { o: m }; }
  return { x, y };
}
let hold = null;
function press(e) {
  if (st.open) return; const p = pick(e.clientX, e.clientY);
  if (p.pet) { hearts.push({ x: p.pet.x, y: p.pet.y, z: p.z, t: performance.now() }); beep(880, .07, .05); setTimeout(() => beep(1175, .09, .05), 80); return; }
  if (p.o && (p.o.game || p.o.first)) { if (st.near === p.o) return enter(p.o); hideHint(); return goMachine(p.o); }
  const x = p.o ? p.o.x + 40 : p.x, y = p.o ? p.o.y + 40 : p.y;
  if (!p.o && (x < -10 || y < -10 || x > st.lenA + 10 || y > LEN_B + 10)) return;
  player.goal = null; player.path = route(x, y); hideHint(); return !p.o;
}
view.addEventListener("pointerdown", e => { if (e.button) return; e.preventDefault(); view.focus({ preventScroll: true }); if (press(e)) { hold = { x: e.clientX, y: e.clientY, t: performance.now() }; try { view.setPointerCapture(e.pointerId); } catch (_) {} } });
view.addEventListener("pointermove", e => { if (hold) { hold.x = e.clientX; hold.y = e.clientY; } else if (e.pointerType === "mouse" && !st.open && st.bg) { const p = pick(e.clientX, e.clientY); view.style.cursor = p.pet || p.o && (p.o.game || p.o.first) ? "pointer" : "default"; } });
for (const n of ["pointerup", "pointercancel"]) view.addEventListener(n, () => hold = null);
const KM = { ArrowLeft: "l", a: "l", ArrowRight: "r", d: "r", ArrowUp: "u", w: "u", ArrowDown: "d", s: "d" };
addEventListener("keydown", e => {
  if ($("#dlg").open) return; if (st.open) { if (e.key === "Escape") leave(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return; const k = KM[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (k) { keys.add(k); e.preventDefault(); }
  else if ((e.key === "Enter" || e.key === " " || e.key === "e") && st.near && !e.repeat && (e.target === view || e.target === document.body)) { e.preventDefault(); enter(st.near); }
});
addEventListener("keyup", e => keys.delete(KM[e.key.length === 1 ? e.key.toLowerCase() : e.key])); addEventListener("blur", () => { keys.clear(); hold = null; });
const pad = $("#stick"), knob = pad.firstElementChild; let pid = null;
const move = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / (R * .62), y = (e.clientY - r.top - R) / (R * .62); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick = [x, y]; knob.style.transform = `translate(${Math.round(x * R * .5)}px,${Math.round(y * R * .5)}px)`; };
pad.addEventListener("pointerdown", e => { e.preventDefault(); pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (_) {} move(e); }); pad.addEventListener("pointermove", e => { if (e.pointerId === pid) move(e); });
const stop = () => { pid = null; stick = [0, 0]; knob.style.transform = ""; }; for (const n of ["pointerup", "pointercancel", "lostpointercapture"]) pad.addEventListener(n, stop);

/* ---------- 音效 ---------- */
let ac = null, mute = store.get("aifan.mute.v1") === true; const mb = $("#mute");
function beep(f, len, vol, type = "square") { if (mute) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") { if (!navigator.userActivation || navigator.userActivation.hasBeenActive) ac.resume(); } const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); } catch (e) {} }
const coin = () => { beep(988, .08, .06); setTimeout(() => beep(1319, .3, .06), 80); };
const paintMute = () => { mb.setAttribute("aria-pressed", String(!mute)); mb.setAttribute("aria-label", mute ? "開啟音效" : "關閉音效"); mb.classList.toggle("off", mute); };
mb.onclick = () => { mute = !mute; store.set("aifan.mute.v1", mute); paintMute(); if (!mute) coin(); }; paintMute();

/* ---------- 提示泡泡 ---------- */
const tipEl = $("#tip"), act = $("#act"); let hint = $("#hint");
function hideHint() { if (hint) { hint.remove(); hint = null; } }
function tip() { const m = st.near; tipEl.hidden = !m || st.open; act.disabled = !m; if (m) tipEl.textContent = m.game ? "點螢幕開始玩" : "加一台新遊戲"; }
function placeTip() { if (tipEl.hidden) return; const m = st.near, [x, y] = proj(m.x, m.y, 124); const w = tipEl.offsetWidth / 2 + 8; tipEl.style.transform = `translate(${Math.round(Math.max(w, Math.min(innerWidth - w, (x - cam.x) * S)))}px,${Math.round(Math.max(120, (y - cam.y) * S))}px) translate(-50%,-100%)`; }
tipEl.onclick = act.onclick = () => st.near && enter(st.near);
function list() { const u = $("#list"); u.textContent = ""; for (const m of st.machines) if (m.game || m.first) { const b = document.createElement("button"); b.textContent = m.game ? `走到機台並開啟：${m.game.name}` : "新增遊戲機台"; b.onclick = () => { player.x = m.spot[0]; player.y = m.spot[1]; player.path = null; player.dir = 2; cam.set = false; st.near = m; enter(m); }; u.append(b); } }

/* ---------- 進入機台 ---------- */
const cab = $("#cab"), scr = $("#screen"), shot = $("#shot"), go = $("#go"), msg = $("#msg"), del = $("#del");
const framed = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
let cur = null, frame = null, timer = 0;
function zoomTo(m, on) {
  const [x, y] = proj(m.x, m.y + 12, 76), X = (x - Math.round(cam.x)) * S, Y = (y - Math.round(cam.y)) * S; view.style.transformOrigin = `${X}px ${Y}px`;
  view.style.transform = on ? `translate(${innerWidth / 2 - X}px,${innerHeight / 2 - Y}px) scale(${Math.min(innerWidth, innerHeight * 1.5) / (50 * S)})` : "";
}
function enter(m) {
  if (st.open) return; if (!m.game) return openAdd();
  st.open = true; cur = m; keys.clear(); hold = null; player.path = null; player.dir = 2; tip(); hideHint(); coin(); step(0); draw(performance.now());
  const g = m.game; cab.style.setProperty("--body", g.color); $("#cname").textContent = g.name; $("#cdesc").textContent = g.desc || ""; shot.src = g.cover; shot.alt = `${g.name} 封面`; $("#ext").href = go.href = g.url;
  del.hidden = !custom.some(c => c.id === g.id); del.textContent = "撤走"; del.dataset.ok = "";
  cab.classList.remove("playing"); cab.classList.toggle("framed", framed); msg.textContent = framed ? "" : "讀取中…"; go.hidden = !framed;
  document.body.classList.add("zoom"); zoomTo(m, true);
  setTimeout(() => { if (!st.open) return; cab.hidden = false; requestAnimationFrame(() => cab.classList.add("on")); (framed ? go : $("#exit")).focus({ preventScroll: true }); if (!framed) start(g); }, calm ? 0 : 430);
}
function start(g) {
  frame = document.createElement("iframe"); frame.title = g.name; frame.allow = "fullscreen; autoplay; gamepad; accelerometer; gyroscope"; frame.referrerPolicy = "no-referrer";
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-popups allow-pointer-lock allow-modals allow-forms"); frame.src = g.url;
  frame.onload = () => { clearTimeout(timer); cab.classList.add("playing"); msg.textContent = ""; try { frame && frame.focus(); } catch (e) {} };
  timer = setTimeout(() => { msg.textContent = "載入較久，也可以用新分頁開啟"; go.hidden = false; }, 9000); scr.append(frame);
}
function leave() {
  if (!st.open) return; clearTimeout(timer); if (frame) { frame.remove(); frame = null; } cab.classList.remove("on", "playing"); beep(330, .08, .05);
  setTimeout(() => { cab.hidden = true; if (cur) zoomTo(cur, false); document.body.classList.remove("zoom"); st.open = false; cur = null; tip(); view.focus({ preventScroll: true }); }, calm ? 0 : 160);
}
$("#exit").onclick = leave;
del.onclick = () => { if (!del.dataset.ok) { del.dataset.ok = 1; del.textContent = "確定？"; return; } custom = custom.filter(c => c.id !== cur.game.id); store.set(KEY, custom); leave(); st.near = null; setTimeout(build, 200); };

/* ---------- 新增機台 ---------- */
const dlg = $("#dlg"), form = $("#form"), prev = $("#prev"), err = $("#err"); let pic = null;
function openAdd() { form.reset(); pic = null; prev.removeAttribute("src"); prev.hidden = true; err.textContent = ""; keys.clear(); dlg.showModal(); }
$("#add").onclick = openAdd; $("#cancel").onclick = () => dlg.close(); dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
$("#fimg").onchange = async e => {
  const f = e.target.files[0]; pic = null; prev.hidden = true; if (!f) return; const u = URL.createObjectURL(f), im = await loadImg(u); URL.revokeObjectURL(u);
  if (!im) { err.textContent = "這張圖讀不到，請換 JPG、PNG 或 WebP。"; return; }
  const c = canvas(960, 540), g = c.getContext("2d"), r = Math.max(960 / im.naturalWidth, 540 / im.naturalHeight); g.imageSmoothingQuality = "high"; g.drawImage(im, (960 - im.naturalWidth * r) / 2, (540 - im.naturalHeight * r) / 2, im.naturalWidth * r, im.naturalHeight * r);
  pic = c.toDataURL("image/jpeg", .82); prev.src = pic; prev.hidden = false; err.textContent = "";
};
form.onsubmit = async e => {
  e.preventDefault(); const name = $("#fname").value.trim(); let url; const bad = (m, id) => { err.textContent = m; $(id).focus(); };
  if (!name) return bad("請填遊戲名稱。", "#fname");
  try { url = new URL($("#furl").value.trim()); } catch (_) {} if (!url || url.protocol !== "https:") return bad("網址要以 https:// 開頭。", "#furl");
  if (allGames().some(g => new URL(g.url).href === url.href)) return bad("這個網址已經有機台了。", "#furl");
  if (!pic) return bad("請上傳一張封面圖。", "#fimg");
  const g = { id: "c" + Date.now().toString(36), name, url: url.href, cover: pic, color: PAL[allGames().length % PAL.length] };
  if (!store.set(KEY, [...custom, g])) { store.set(KEY, custom); return bad("這台裝置的儲存空間不夠，請先撤走一台自己加的機台。", "#fimg"); }
  custom.push(g); dlg.close(); await build(); const m = st.machines.find(m => m.game && m.game.id === g.id); m.drop = calm ? 0 : 150; goMachine(m); coin();
};

/* ---------- 主迴圈 ---------- */
let last = 0;
function loop(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (!st.open && st.bg) {
    if (hold && t - hold.t > 260) { const p = pick(hold.x, hold.y); if (p.x != null) { player.goal = null; player.path = route(p.x, p.y); } hold.t = t - 160; }
    for (const m of st.machines) if (m.drop) { m.v = (m.v || 0) + 700 * dt; m.drop -= m.v * dt; if (m.drop <= 0) { m.drop = 0; beep(90, .16, .12, "triangle"); } }
    step(dt); camera(dt); draw(t); placeTip();
  }
  requestAnimationFrame(loop);
}
addEventListener("resize", () => { resize(); if (st.bg) { camera(0); if (cur) zoomTo(cur, true); } });
(async () => {
  try { await Promise.race([document.fonts.load("11px Cubic11", "夢A"), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
  resize(); await build(); window.arcade = { st, player, dog, cam, proj, scale: () => S }; document.body.classList.add("ready"); requestAnimationFrame(loop);
})();
})();
