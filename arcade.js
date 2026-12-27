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
const NIGHT = [[.88, .2], [.6, .36], [1.08, .1]];                       // 正面、側面、頂面：亮度與夜色比例
function render(parts, rot = 0, outline = 0x0b0820, raw = false) {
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
      if (!(v & EM)) v = raw ? mul(v, side === 2 ? 1.12 : side ? .74 : .95) : mix(mul(v, NIGHT[side][0]), 0x2a1c66, NIGHT[side][1]);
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
  return { cv, gl: lit ? gl : null, bl: lit ? bloom(gl, 20) : null, ol, ox, oy, w, h, solid };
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

/* ---------- 物件模型（夜街霓虹） ---------- */
const slope = pts => z => { for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return Math.round(p + (q - p) * (z - a) / (b - a || 1)); } return pts[pts.length - 1][1]; };
const INK = 0x0b0820, PINK = 0xff4fa3, CYAN = 0x49e0f0, YEL = 0xffd23f, WARM = 0xffb35c, GRN = 0x6dff9a, RED = 0xff4a4a;
const cyl = (cx, cy, r, z0, z1, c) => { const o = []; for (let x = -r; x < r; x++) { const h = Math.round(Math.sqrt(r * r - (x + .5) ** 2)); if (h) o.push([cx + x, cx + x + 1, cy - h, cy + h, z0, z1, c]); } return o; };
/* 霓虹招牌：lines = [文字, 字級, 中心 x, 中心 y, 色, 下半部色] */
function neon(w, h, lines, frame, bg = 0x120c2e) {
  const T = lines.map(([s, size, cx, cy, c, c2]) => { const W = size * s.length + 8, H = size + 8, t = textTex(s, size, W, H), ox = Math.round(cx - W / 2), oy = Math.round(cy - H / 2); return { t: (x, y) => t && t(x - ox, y - oy) != null, c, c2: c2 || c, cy, halo: size > 12 }; });
  return (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    const e = Math.min(x, y, w - 1 - x, h - 1 - y); if (e < 2) return INK; if (e < 4) return frame | EM; if (e === 4) return mix(bg, frame, .45) | EM;
    for (const l of T) if (l.t(x, y)) return mix(y < l.cy ? l.c : l.c2, 0xffffff, .12) | EM;
    for (const l of T) if (l.halo && (l.t(x - 1, y) || l.t(x + 1, y) || l.t(x, y - 1) || l.t(x, y + 1))) return mix(bg, l.c, .42) | EM;
    return mix(bg, frame, Math.max(0, .22 - e * .02));
  };
}
function cabinet(game, img, fresh) {          // 60 寬 × 50 深 × 118 高
  const hue = hex(game.color), body = mix(hue, 0x1a1440, .52), dark = mix(hue, INK, .8), edge = mix(hue, 0xffffff, .3) | EM, yb = -28;
  const F = slope([[0, 42], [4, 42], [5, 45], [43, 45], [50, 55], [51, 56], [60, 44], [62, 40], [94, 34], [95, 34], [96, 45], [118, 45]]);
  const G = slope([[0, 46], [43, 47], [50, 57], [54, 58], [62, 50], [68, 47], [94, 46], [96, 49], [118, 48]]);
  const scr = fresh ? neon(58, 40, [["NEW", 12, 36, 31, YEL], ["＋", 24, 29, 14, YEL]], 0x120c2e, 0x1b1440) : coverTex(img, 50, 32, game.focus), nt = textTex(game.name, 12, 60, 16), name = (x, y) => y < 2 || y > 19 ? hue | EM : nt && nt(x, y - 3) != null ? (y < 11 ? 0xfff4c0 : 0xffdc6a) | EM : mix(0x1b0f33, hue, y < 5 || y > 16 ? .3 : .12);
  const parts = [], art = mix(hue, 0xffffff, .28), art2 = mix(hue, 0x49e0f0, .6);
  for (let z = 0; z < 96; z++) {
    parts.push([-28, 28, yb, yb + F(z), z, z + 1, (x, y, Z, f) => {
      const u = x + 28;
      if (f === "f" || f === "t") {
        if (Z >= 61 && Z < 93) { const c = scr && (fresh ? scr(u + 1, 96 - Z) : scr(u - 3, 92 - Z)); return u < 3 || u > 52 ? INK : (c == null ? 0x1f5a7a : (92 - Z) % 3 === 2 ? mul(c & 0xffffff, .86) : c & 0xffffff) | EM; }
        if (Z >= 51 && Z <= 60) return f === "t" && (u * 3 + y * 5 & 31) === 0 ? 0x6a5f9a : 0x2a2350;
        if (Z >= 94) return dark;
        if (Z > 8 && Z < 40 && u > 15 && u < 41) {
          if (Z === 9 || Z === 39 || u === 16 || u === 40) return 0x6d6a92;
          if (Z > 26 && Z < 34 && (u > 19 && u < 26 || u > 30 && u < 37)) return Z > 28 && Z < 32 && (u === 22 || u === 33) ? INK : 0xff5a3a | EM;
          return Z > 12 && Z < 20 && u > 21 && u < 35 ? INK : 0x2f2b4c;
        }
        return Z < 5 ? INK : Z > 40 && Z < 43 ? edge : (u + Z >> 2) % 9 === 0 ? mix(body, dark, .3) : mix(body, dark, .5);
      }
      return dark;
    }]);
    const side = (x, y, Z, f) => {
      const v = y - yb, e = G(Z); if (f === "f" || f === "t") return edge; if (f !== "r" && f !== "l") return dark; if (v > e - 2) return edge;
      if (Z < 5) return INK; const k = v + Z * .8, s = (v - 22) ** 2 + (Z - 30) ** 2;
      return s < 90 ? (s < 40 ? art2 : art) : k > 64 && k < 72 ? art : k > 75 && k < 79 ? art2 : rnd(v, Z) > .97 ? mix(body, art, .4) : body;
    };
    parts.push([-30, -28, yb, yb + G(z), z, z + 1, side], [28, 30, yb, yb + G(z), z, z + 1, side]);
  }
  parts.push([-30, 30, yb, 18, 96, 118, (x, y, Z, f) => f === "f" ? name(x + 30, 117 - Z) : f === "t" ? (y > 14 ? body : dark) : Z > 116 || y > 15 ? edge : dark]);
  parts.push([-17, -15, 23, 25, 54, 62, 0xb9b6d6], [-19, -13, 21, 27, 62, 68, 0xff3b4e]);
  [[2, YEL], [9, 0x4fe6a5], [16, 0x5ab6ff]].forEach(([x, c], i) => parts.push([x, x + 5, 22 - i, 27 - i, 54, 57, c | EM]));
  return parts;
}
function vending() {
  return [[-22, 22, -17, 17, 0, 100, (x, y, z, f) => {
    if (f !== "f") return z < 4 ? INK : z % 24 === 0 ? 0x24386e : 0x2f4f93;
    const u = x + 22; if (u > 3 && u < 32 && z > 44 && z < 94) {
      const r = (z - 45) % 16, k = (u - 4) % 7; if (r < 2) return 0x3f8fae | EM;
      if (k < 5 && r < 13) return (r > 10 ? 0xf5f5f0 : r > 5 && r < 8 ? 0xffffff : [0xff4a4a, 0x36c98a, 0xffb52e, 0x4f86ff][Math.floor(rnd(Math.floor((u - 4) / 7), Math.floor((z - 45) / 16)) * 4)]) | EM;
      return 0xb8f6f4 | EM;
    }
    if (u > 34 && u < 41 && z > 60 && z < 84) return z > 76 ? 0x5fff9a | EM : INK;
    return z > 10 && z < 26 && u > 5 && u < 34 ? INK : z < 4 ? INK : z > 95 ? 0x9ff4ff | EM : 0x3a62ad;
  }]];
}
const stool = [...cyl(0, 0, 8, 19, 23, 0xb0364e), ...cyl(0, 0, 7, 17, 19, 0x6d6a92), [-6, -4, -5, -3, 0, 17, 0x6d6a92], [4, 6, -5, -3, 0, 17, 0x6d6a92], [-6, -4, 4, 6, 0, 17, 0x8d8ab4], [4, 6, 4, 6, 0, 17, 0x8d8ab4], [-5, 5, 4, 5, 7, 9, 0x6d6a92], [5, 6, -4, 5, 7, 9, 0x6d6a92]];
function table() {
  return [[-22, 22, -14, 14, 0, 24, (x, y, z, f) => z < 3 ? INK : f === "f" && z > 15 && z < 21 && Math.abs(x) < 9 ? INK : z === 22 ? PINK | EM : 0x3d2a5e],
    [-27, 27, -18, 18, 24, 28, (x, y, z, f) => {
      if (f !== "t") return z === 26 ? CYAN | EM : 0x2a2350; if (Math.abs(x) > 16 || Math.abs(y) > 11) return 0x2f2856;
      if (y > 7 && Math.abs(x) < 4) return 0xffffff | EM;
      if (y < 2 && y > -10 && (x + 40) % 7 < 4 && (y + 40) % 5 < 3) return [0xff7a9a, 0xffd23f, 0x6fe0b0][((y + 40) / 5 | 0) % 3] | EM;
      return (rnd(x + 32 >> 1, y + 32 >> 1) > .95 ? 0x9fc6d8 : 0x143a58) | EM;
    }]];
}
const trash = (() => { const c = (x, y, z, f) => f === "t" ? 0x7d86a0 : ((x + y + 60) >> 1) % 3 === 0 ? 0x4d5570 : 0x737c98; return [...cyl(0, 0, 9, 0, 22, c), ...cyl(0, 0, 10, 22, 25, 0x8c95b0), ...cyl(0, 0, 7, 25, 27, 0x7d86a0), [-3, 3, -1, 1, 27, 29, 0x4d5570]]; })();
const lantern = (() => { const p = []; for (let z = 0; z < 22; z++) { const r = z < 2 || z > 19 ? 4 : z < 4 || z > 17 ? 7 : 8; p.push(...cyl(0, 0, r, z, z + 1, z < 2 || z > 19 ? 0x2a1a2e : (z % 4 === 0 ? 0xc9521f : z > 6 && z < 16 ? 0xffc764 : 0xff8c3a) | EM)); } p.push([0, 1, 0, 1, 22, 34, INK]); return p; })();
const board = (() => { const t = textTex("今日", 12, 26, 14), s = textTex("拉麵", 12, 26, 14); return [[-15, 15, 0, 3, 3, 40, (x, y, z, f) => { if (f !== "f") return 0x6b4632; if (x < -13 || x > 12 || z < 6 || z > 37) return 0x8a5c3e; return t && t(x + 13, 36 - z) != null ? 0xf0e6c8 : s && s(x + 13, 22 - z) != null ? 0xffb35c : 0x16202c; }], [-15, -12, 0, 3, 0, 3, 0x6b4632], [12, 15, 0, 3, 0, 3, 0x6b4632], [-14, -12, -9, -7, 0, 30, 0x4a3024], [12, 14, -9, -7, 0, 30, 0x4a3024]]; });
const awning = [[0, 18, -74, 74, 0, 4, (x, y, z, f) => f === "t" ? ((y + 80) % 8 < 1 ? 0x241c3e : 0x3a3158) : 0x4b3a5c], [0, 13, -74, 74, 4, 8, (x, y, z, f) => (y + 80) % 8 < 1 ? 0x241c3e : 0x3f365f], [0, 8, -74, 74, 8, 12, (x, y, z, f) => (y + 80) % 8 < 1 ? 0x241c3e : 0x453b68],
  [15, 16, -70, 70, -15, 0, (x, y, z, f) => (y + 70) % 28 < 1 ? null : z < -13 ? 0x2a4b8a : 0x233d78]];
function hang(txt, col, face) {                // 垂直吊掛招牌
  const H = txt.length * 28 + 12, t = neon(34, H, [...txt].map((c, i) => [c, 24, 17, 20 + i * 28, col]), col);
  return face === "r" ? [[-2, 2, -17, 17, 0, H, (x, y, z, f) => f === "r" ? t(16 - y, H - 1 - z) : INK]] : [[-17, 17, -2, 2, 0, H, (x, y, z, f) => f === "f" ? t(x + 17, H - 1 - z) : INK]];
}
function pole() {
  const p = [...cyl(0, 0, 3, 0, 230, (x, y, z) => z > 26 && z < 50 ? ((z + x) % 10 < 5 ? 0xd9a82a : 0x241c2e) : 0x5b5674)];
  p.push([-26, 26, -1, 2, 206, 210, 0x4a4462], [-22, 22, -1, 2, 190, 193, 0x4a4462], ...cyl(-12, 0, 6, 160, 184, 0x59627e));
  return p;
}
function lamp() {
  const p = [...cyl(0, 0, 2, 0, 112, 0x4a4462), ...cyl(0, 0, 5, 0, 6, 0x3a3452), [-20, 20, -1, 1, 104, 107, 0x4a4462]];
  for (const x of [-19, 19]) p.push([x - 1, x + 1, -1, 1, 98, 104, 0x4a4462], ...cyl(x, 0, 6, 95, 98, 0x5b5674), ...cyl(x, 0, 5, 84, 95, (a, b, z) => (z > 86 && z < 93 ? 0xfff0b0 : 0xffc85a) | EM));
  return p;
}
function scooter() {
  const wheel = cy => [-2, 2, cy - 8, cy + 8, 0, 16, (x, y, z, f) => { if (f === "f" || f === "t") return Math.abs(y - cy) < 5 && z > 13 || f === "f" && z > 4 && z < 12 ? 0x17142c : null; const d = (y - cy + .5) ** 2 + (z - 7.5) ** 2; return d > 64 ? null : d < 12 ? 0x9aa0bc : d < 24 ? 0x4a4866 : 0x17142c; }];
  const b = 0x2fa6b8;
  return [wheel(-18), wheel(19), [-5, 5, -28, -6, 10, 24, (x, y, z) => z < 13 ? 0x1e5f74 : b], [-5, 5, -27, -3, 24, 28, 0x2a2038], [-5, 5, -6, 12, 8, 11, 0x1e5f74], [-5, 5, 9, 13, 11, 38, b], [-3, 3, 12, 22, 12, 18, b], [-2, 2, 10, 12, 38, 46, 0x8d92ae], [-10, 10, 9, 12, 45, 47, 0x2a2038], [-4, 4, 10, 15, 38, 45, b], [-2, 2, 15, 16, 39, 44, 0xffe9a0 | EM], [-3, 3, -30, -28, 18, 21, RED | EM]];
}
const crate = [[-10, 10, -10, 10, 0, 14, (x, y, z, f) => f === "t" ? ((x + 20) % 5 < 1 ? 0x4a3024 : 0x8a5c3e) : z % 5 === 0 ? 0x4a3024 : 0x7a4f36]];

/* 主角：擬真比例，正面朝 +y */
function person(fr) {
  const s = [0, 1, 0, -1][fr], up = fr % 2 ? 1 : 0, skin = 0xf2b98c, sk2 = 0xc98663, hair = 0x2a1d3a, hl = 0x5a3f78, jk = 0x18b3b0, jk2 = 0x0f7d86, jean = 0x3f68b4, jd = 0x2d4a8a, shoe = 0xe8394a, P = [];
  const leg = (x0, k) => { for (let z = 4; z < 29; z += 3) { const o = Math.round(k * 7 * (1 - z / 30)), kn = z > 14 && z < 19; P.push([x0, x0 + 6, -3 + o, 3 + o, z + up, Math.min(29, z + 3) + up, (x, y, Z, f) => f === "f" && kn && (x + Z) % 3 === 0 ? 0x86a8e0 : (x === x0 || Z % 7 === 0) ? jd : jean]); } const o = Math.round(k * 6), l = k && o > 0 ? 1 : 0; P.push([x0, x0 + 6, -4 + o, 5 + o, l, 3 + l, (x, y, Z, f) => Z === l ? 0xf4f0ff : shoe], [x0, x0 + 6, -4 + o, 2 + o, 3 + l, 6 + l, (x, y, Z) => Z === 5 + l ? 0xf4f0ff : shoe]); };
  leg(-7, s); leg(1, -s);
  const b = 28 + up;
  P.push([-8, 8, -4, 4, b, b + 21, (x, y, z, f) => { const v = z - b; if (f === "f") { const o = 2 + (v >> 3); if (x >= -o && x < o) return v < 2 ? 0x3a2a30 : v > 18 ? skin : (v % 6 === 0 ? 0xcfcbe6 : 0xf4f0ff); return x === -o - 1 || x === o ? YEL : v < 3 ? jk2 : (x + v) % 9 === 0 ? jk2 : jk; } if (f === "b") return v < 3 ? jk2 : v > 8 && v < 16 && Math.abs(x + .5) < 5 ? (Math.abs(x + .5) + Math.abs(v - 12) < 5 ? YEL : jk2) : jk; return v < 3 ? jk2 : jk; }]);
  const arm = (x0, k) => { for (let z = 0; z < 20; z += 4) { const o = Math.round(k * 6 * (1 - z / 20)); P.push([x0, x0 + 4, -3 + o, 3 + o, b + z, b + z + 4, (x, y, Z, f) => z === 0 ? skin : z === 4 && Z === b + 4 ? YEL : f === "r" && Z > b + 6 && y === o ? 0xf4f0ff : (Z + x) % 8 === 0 ? jk2 : jk]); } };
  arm(-12, -s); arm(8, s);
  const h = b + 21; P.push([-3, 3, -3, 3, h, h + 2, sk2]);
  P.push([-6, 6, -6, 6, h + 2, h + 15, (x, y, z, f) => { const v = z - h - 2; if (f === "f") { if (v > 9) return (x + v) % 4 === 0 ? hl : hair; if (v > 4 && v < 8 && (x === -4 || x === -3 || x === 2 || x === 3)) return v === 7 ? hair : (x === -4 || x === 3) ? 0xffffff : 0x1d1430; if (v === 2 && x > -3 && x < 2) return 0xb0524a; return v < 1 || x === 5 && v < 5 ? sk2 : skin; } if (f === "b") return v < 2 ? sk2 : (x * 3 + v) % 7 === 0 ? hl : hair; return v > 7 || y < 0 ? (y + v) % 6 === 0 ? hl : hair : v > 3 && y < 3 ? sk2 : skin; }]);
  P.push([-7, 7, -7, 6, h + 15, h + 18, (x, y, z) => (x + y) % 4 === 0 ? hl : hair], [-5, 6, -5, 7, h + 18, h + 20, hair], [-7, -3, 4, 8, h + 12, h + 17, hair], [0, 5, 5, 8, h + 13, h + 17, hair], [-2, 3, -4, 3, h + 20, h + 21, hl]);
  P.push([-8, -6, -2, 3, h + 5, h + 11, YEL], [6, 8, -2, 3, h + 5, h + 11, YEL], [-7, 7, -1, 1, h + 20, h + 22, YEL], [-8, -7, -1, 1, h + 10, h + 21, YEL], [7, 8, -1, 1, h + 10, h + 21, YEL]);
  return P;
}
/* 柴犬：維持原樣 */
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


/* ---------- 夜街 ---------- */
const PITCH = 80, X0 = 104, LEN_B = 244, WALL = 268, EXT = 190;
const PAL = ["#22c9a4", "#ff9a2e", "#ff4fa3", "#7ddc4a", "#a56bff", "#3aa8ff"];
const st = { lenA: 0, machines: [], statics: [], blocks: [], bg: null, near: null, open: false, sprites: {} };
const player = { x: 176, y: 140, dir: 0, fr: 0, t: 0, path: null, goal: null };
const dog = { x: 128, y: 172, dir: 0, fr: 0, t: 0 };
const cam = { x: 0, y: 0, set: false };
const KEY = "aifan.custom.v1";
const store = { get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
let custom = store.get(KEY) || []; if (!Array.isArray(custom)) custom = [];
const allGames = () => [...(window.GAMES || []), ...custom];


function blit(id, w, h, sx, sy, fn) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = fn(x, y); if (v == null) continue; const X = sx(x, y), Y = sy(x, y); if (X < 0 || Y < 0 || X >= id.width || Y >= id.height) continue; const i = (Y * id.width + X) * 4; id.data[i] = v >> 16 & 255; id.data[i + 1] = v >> 8 & 255; id.data[i + 2] = v & 255; id.data[i + 3] = 255; if (v & EM) id.em[Y * id.width + X] = 1; } }
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16 - .47);
/* 底色 × (環境光 + 彩色點光)，再用有序抖色壓成少數色階 */
function shade(c, L, px, py) { const d = bayer[(py & 3) * 4 + (px & 3)] * 13; let o = 0; for (let k = 0; k < 3; k++) { const s = 16 - 8 * k; let v = ((c >> s) & 255) * L[k] + d; v = Math.round(v / 11) * 11; o |= Math.max(0, Math.min(255, v)) << s; } return o; }
const rgb = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
/* 光暈：縮小再放大，Safari 也能用 */
function bloom(src, pad = 0) {
  const w = src.width + pad * 2, h = src.height + pad * 2, a = canvas(Math.ceil(w / 4), Math.ceil(h / 4)), b = canvas(Math.ceil(w / 10), Math.ceil(h / 10)), o = canvas(w, h);
  const A = a.getContext("2d"), B = b.getContext("2d"), O = o.getContext("2d"); for (const g of [A, B, O]) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; }
  A.drawImage(src, pad / 4, pad / 4, src.width / 4, src.height / 4); B.drawImage(a, 0, 0, w / 10, h / 10); O.globalAlpha = .55; O.drawImage(a, 0, 0, a.width * 4, a.height * 4); O.globalAlpha = .75; O.drawImage(b, 0, 0, b.width * 10, b.height * 10); return o;
}
function buildRoom() {
  const A = st.lenA, B = LEN_B, WA = A + EXT, WB = B + EXT, ox = WB + 2, oy = WALL + 4, w = WA + WB + 4, h = (WA + WB) / 2 + WALL + 6, mid = X0 + PITCH * (st.machines.length - 1) / 2;
  const cv = canvas(w, h), g = cv.getContext("2d"), id = g.createImageData(w, h); id.em = new Uint8Array(w * h);
  const G = st.machines.map(m => [m.x, m.y + 44, 72, m.game ? mix(hex(m.game.color), 0x9fd8ff, .35) : YEL, .95]);
  G.push([mid, 104, 210, PINK, .42], [30, 160, 120, WARM, 1.15], [34, 90, 60, 0xff8c3a, .7], [34, 226, 70, 0xff8c3a, .7], [48, 46, 74, CYAN, .95], [A + 96, 34, 150, 0x3fe6d0, .95], [A + 34, B + 26, 140, 0xffc060, 1.05], [A - 60, 160, 56, CYAN, .5]);
  const lights = G.map(([x, y, r, c, k]) => [x, y, r, rgb(c), k]);
  const puddles = [[150, 176, 30, 15], [84, 124, 17, 10], [A + 24, 126, 34, 14], [A - 96, B + 22, 32, 14], [60, B + 26, 24, 12]];
  const street = (x, y) => { const s = 9, i = Math.floor(x / s), j = Math.floor(y / s), d = ((i - j) % 4 + 4) % 4, fx = x - i * s, fy = y - j * s; const hz = d < 2, bi = d === 1 ? i - 1 : i, bj = d === 2 ? j - 1 : j;
    const edge = hz ? fy < 1 || d === 0 && fx < 1 : fx < 1 || d === 2 ? fx < 1 : fy < 1; if (edge) return 0x35324e; const r = rnd(bi, bj + 50); return mix(r > .86 ? 0x7d7a96 : 0x696682, 0x57546f, r); };
  for (let sy = WALL; sy < h; sy++) for (let sx = 0; sx < w; sx++) {
    const X = sx - ox, Y = sy - oy, x = Y + X / 2, y = Y - X / 2; if (x < 0 || y < 0 || x >= WA || y >= WB) continue;
    const walk = y < 88 || x < 56; let c;
    const curb = Math.max(88 - y, 56 - x);
    if (walk) { const u = x % 30, v = y % 30; c = u < 1 || v < 1 ? 0x47455f : mix(0x7f8098, 0x6c6c86, rnd(x / 30 | 0, y / 30 | 0)); if (rnd(sx, sy) > .985) c = 0x5b5a74; if (curb < 4) c = 0xa2a3ba; }
    else { c = street(x, y); if (curb > -5) c = 0x2b2844; }
    let wet = 0; if (!walk) for (const [px, py, rx, ry] of puddles) { const a = Math.atan2(y - py, x - px), d = Math.hypot((x - px) / rx, (y - py) / ry) + Math.sin(a * 3 + px) * .14 + Math.sin(a * 5) * .07; if (d < 1) wet = d > .9 ? 1 : 2; }
    if (!walk && rnd(sx * 3, sy) > .9985) c = 0xb9a88a;
    const L = [.4, .38, .62]; for (const [lx, ly, r, k, p] of lights) { const d = Math.hypot(x - lx, y - ly) / r; if (d < 1) { const f = (1 - d) ** 2 * p * 1.25; L[0] += k[0] * f; L[1] += k[1] * f; L[2] += k[2] * f; } }
    if (wet) { const s = rnd(sy, sx + sy * 7 >> 4); c = wet === 1 ? 0x8088b4 : s > .9 ? 0xd0e0ff : s > .74 ? 0x7a98dc : 0x3c5296; for (let k = 0; k < 3; k++) L[k] *= 1.18; }
    const out = Math.max(0, x - A - 6, y - B - 6) / 150, k = Math.max(0, 1 - out * out * 1.15 - out * .2); if (k < 1) for (let q = 0; q < 3; q++) L[q] *= k;
    c = shade(c, L, sx, sy); const i = (sy * w + sx) * 4; id.data[i] = Math.max(7, c >> 16 & 255); id.data[i + 1] = Math.max(5, c >> 8 & 255); id.data[i + 2] = Math.max(22, c & 255); id.data[i + 3] = 255;
  }
  const brick = (u, z, a, b) => { const r = z / 7 | 0, o = r % 2 * 8, k = (u + o) / 16 | 0; return z % 7 < 1 || (u + o) % 16 < 1 ? mul(a, .6) : mix(a, b, rnd(k, r)); };
  const win = (u, z, u0, z0, W, H, lit) => { const x = u - u0, y = z - z0; if (x < -3 || y < -3 || x >= W + 3 || y >= H + 3) return null; if (x < 0 || y < 0 || x >= W || y >= H) return 0x2a2140; if (x % (W >> 1) < 2 || y % (H >> 1) < 2) return 0x3a2c4a; return lit ? mix(0xd08a3c, 0x9a5230, 1 - y / H + rnd(u >> 2, 3) * .15) | EM : mix(0x1c2550, 0x34407a, (x + y) % 23 < 4 ? 1 : 0); };
  const rail = (u, z, u0, W, z0) => u < u0 || u >= u0 + W || z < z0 || z >= z0 + 26 ? null : z < z0 + 3 || z > z0 + 22 || (u - u0) % 6 < 1 ? 0x1a1430 : null;
  // A 牆：電玩店、便利商店
  const signW = 176, S0 = Math.round(mid - signW / 2), sign = neon(signW, 86, [["Aifan", 24, 62, 20, CYAN], ["の", 24, 112, 20, CYAN], ["夢工廠", 48, 88, 56, YEL, 0xff6a9a]], PINK), shop = neon(92, 34, [["24H", 24, 46, 17, 0xff7a9a]], 0x3fe6d0), s1 = A + 40;
  const posters = st.machines.filter(m => m.game).map(m => ({ x: m.x - 36, t: coverTex(m.img, 72, 40), c: hex(m.game.color) }));
  const wallA = (u, z) => {
    let c = sign(u - S0, 260 - z); if (c != null) return c;
    for (const p of posters) { const x = u - p.x, y = 164 - z; if (x >= -3 && y >= -3 && x < 75 && y < 43) { if (x < -1 || y < -1 || x >= 73 || y >= 41) return mix(p.c, 0xffffff, .3) | EM; if (x < 0 || y < 0 || x >= 72 || y >= 40) return INK; const q = p.t && p.t(x, y); return (q == null ? 0x1f5a7a : mul(q, .92)) | EM; } }
    c = shop(u - s1 - 14, 158 - z); if (c != null) return c;
    if (u > s1 && u < s1 + 124 && z > 6 && z < 112) { const x = u - s1; if (x < 4 || x > 119 || z > 107 || z < 10) return 0x1f4a58; if (x % 40 < 2) return 0x2a6a74; const r = z % 24; return (r < 2 ? 0x2a8a90 : r < 14 && rnd(x >> 2, z / 24 | 0) > .3 ? [0xf08aa0, 0xffe08a, 0x9af0d0, 0x8ac0ff, 0xf4fbff][Math.floor(rnd(x >> 2, (z / 24 | 0) + 9) * 5)] : 0x7fe8dc) | EM; }
    if (u < 62) { if (u > 60) return 0x1a1430; const x = u - 14, y = z - 150; if (x >= 0 && x < 34 && y >= 0 && y < 24) return x < 1 || y < 1 || x > 32 || y > 22 ? 0x2a2844 : Math.hypot(x - 12, y - 12) < 9 ? (Math.hypot(x - 12, y - 12) | 0) % 3 === 0 ? 0x23213c : 0x5d6280 : 0x7d83a2; }
    const wn = win(u, z, A + 6, 188, 34, 44, true) ?? win(u, z, A + 108, 188, 34, 44, false) ?? win(u, z, 12, 196, 30, 40, false); const rl = rail(u, z, A - 6, 170, 176); if (rl != null) return rl; if (wn != null) return wn;
    if (u >= 62 && u < A + 6) return z > 170 ? brick(u, z, 0x4b3f6e, 0x3b3159) : z > 166 ? 0x6a5a94 : u % 20 < 1 ? 0x2b2350 : z < 8 ? 0x1f1938 : mix(0x453a72, 0x3a3062, rnd(u / 20 | 0, 2));
    return z < 8 ? 0x2a2440 : brick(u, z, 0x57466e, 0x43365c);
  };
  // B 牆：拉麵店（u 用 y 座標）
  const rs = neon(126, 58, [["拉麵", 36, 63, 29, 0xff5a4a, 0xff8a4a]], CYAN), ro = neon(70, 22, [["RAMEN", 12, 35, 11, YEL]], 0xffa03a), wm = (u, z, base) => mix(base, 0xffd98a, Math.max(0, 1 - Math.hypot((u % 44) - 26, z - 62) / 40) * .5) | EM;
  const wallB = (y, z) => {
    const q = 221 - y; let c = rs(q - 8, 192 - z); if (c != null) return c;                  // q：由左至右
    c = ro(q - 36, 132 - z); if (c != null) return c;
    if (q >= 2 && q < 140 && z < 100) {
      const x = q - 2; if (x < 4 || x > 133 || z < 5) return 0x4a2f3a; if (x % 44 < 4 || z > 92) return 0x5e3b42;
      const k = x % 44, p = x / 44 | 0; if (z < 24 && p !== 1) return k % 8 < 1 ? 0x3f2832 : 0x6b4448;
      if (k === 4 || k === 43) return 0x3a2430; if (p === 0) { const a = k - 24, b = z - 56; if (b < 4 && b > -12 && a * a / 170 + (b - 4) ** 2 / 230 < 1) return 0xd9482f | EM; if (b >= 4 && b < 6 && Math.abs(a) < 14) return 0xfff4d8 | EM; if (b > 8 && b < 20 && (a + Math.round(Math.sin(b * .8) * 2) + 40) % 8 < 1 && Math.abs(a) < 10) return 0xf6e0b0 | EM; }
      if (p === 1 && (k === 23 || z === 50)) return 0x8a5a3a; if (p === 2 && k > 12 && k < 34 && z > 44 && z < 74) return (z % 6 < 2 && k > 15 && k < 31 ? 0xb0693a : 0xe8cf9c) | EM;
      return wm(k + 4, z, 0xc07a34);
    }
    const rl = rail(y, z, 96, 120, 200); if (rl != null) return rl; const wn = win(y, z, 112, 214, 36, 42, true) ?? win(y, z, 166, 214, 36, 42, false) ?? win(y, z, B + 40, 150, 40, 50, true) ?? win(y, z, B + 110, 150, 40, 50, false); if (wn != null) return wn;
    if (y > 226 && y < 230 || y > 74 && y < 77) return z % 30 < 3 ? 0x7d83a2 : 0x4a4e6c;                    // 水管
    return z < 8 ? 0x2a2440 : brick(y, z, 0x4e3f66, 0x3a2f52);
  };
  const lit = (F, WL, dim) => (u, v) => { const z = WALL - 1 - v, c = F(u, z); if (c == null || c & EM) return c; const L = [.42 * dim, .38 * dim, .66 * dim]; for (const [a, b, p, q, k, r, s] of WL) { const d = Math.hypot(Math.max(a - u, 0, u - b), Math.max(p - z, 0, z - q)) / r; if (d < 1) { const f = (1 - d) ** 2 * s; L[0] += k[0] * f; L[1] += k[1] * f; L[2] += k[2] * f; } } const t = z > 200 ? Math.max(.18, 1 - (z - 200) / 85) : 1, e = u > (F === wallA ? A : B) + 60 ? Math.max(0, 1 - (u - (F === wallA ? A : B) - 60) / 130) : 1; for (let i = 0; i < 3; i++) L[i] *= t * e; return shade(c, L, u, v); };
  const la = [[S0, S0 + signW, 174, 260, rgb(PINK), 70, 1.1], [s1, s1 + 124, 10, 112, rgb(0x3fe6d0), 60, .9], [s1 + 14, s1 + 106, 124, 158, rgb(0xff7a9a), 40, .8], [40, 60, 150, 220, rgb(CYAN), 50, .8], ...posters.map(p => [p.x, p.x + 72, 124, 164, rgb(p.c), 34, .9]), ...st.machines.map(m => [m.x - 20, m.x + 20, 60, 100, [.6, .7, 1], 60, .5])];
  const lb = [[87, 213, 134, 192, rgb(CYAN), 60, .9], [90, 210, 134, 192, rgb(RED), 90, .5], [80, 220, 20, 90, rgb(WARM), 60, .9], [24, 70, 20, 100, rgb(CYAN), 60, .8]];
  blit(id, WA, WALL, u => ox + u, (u, v) => oy + (u >> 1) - WALL + v, lit(wallA, la, 1));
  blit(id, WB, WALL, y => ox - 1 - y, (y, v) => oy + (y >> 1) - WALL + v, lit(wallB, lb, .88));
  g.putImageData(id, 0, 0);
  const gc = canvas(w, h), gg = gc.getContext("2d"), gi = gg.createImageData(w, h); for (let i = 0; i < w * h; i++) if (id.em[i]) for (let k = 0; k < 4; k++) gi.data[i * 4 + k] = id.data[i * 4 + k]; gg.putImageData(gi, 0, 0);
  st.bg = { cv, ox, oy, w, h, bl: bloom(gc) };
}

const HALF = { cab: [30, 28], vend: [17, 22], table: [27, 18], stool: [8, 8], trash: [10, 10], pole: [4, 4], lamp: [5, 5], scooter: [10, 30], crate: [10, 10], board: [15, 8], lantern: [8, 8], awning: [9, 74], signR: [2, 17], signF: [17, 2] };
async function build() {
  const games = allGames(), n = Math.max(3, games.length + 1);
  st.lenA = X0 - 34 + n * PITCH + 24; st.lenA += st.lenA % 2; st.machines = []; st.statics = [];
  const imgs = await Promise.all(games.map(async g => (g.thumb && await loadImg(g.thumb)) || loadImg(g.cover)));
  for (let i = 0; i < n; i++) {
    const game = games[i] ? { ...games[i], color: /^#[0-9a-f]{6}$/i.test(games[i].color || "") ? games[i].color : PAL[i % PAL.length] } : null, first = i === games.length;
    const m = { kind: "cab", i, x: X0 + i * PITCH, y: 30, game, first, img: imgs[i], spr: render(game ? cabinet(game, imgs[i]) : cabinet({ name: first ? "加新機台" : "準備中", color: "#8a7a3a" }, null, true)) };
    m.spot = [m.x, 74]; st.machines.push(m); st.statics.push(m);
  }
  const S = st.sprites, A = st.lenA, tx = A - 60, ty = 164;
  const make = { vend: () => render(vending(), 1), table: () => render(table()), stool: () => render(stool), cat: () => render(cat, 0), trash: () => render(trash), lantern: () => render(lantern), board: () => render(board(), 0), awning: () => render(awning), pole: () => render(pole()), lamp: () => render(lamp()), scooter: () => render(scooter(), 0), crate: () => render(crate), signR: () => render(hang("電玩", CYAN, "r")), signF: () => render(hang("茶", GRN, "f")) };
  for (const k in make) S[k] ||= make[k]();
  const add = (kind, x, y, z = 0, solid = true) => st.statics.push({ kind, x, y, z, solid: solid && !z, spr: S[kind] });
  add("vend", 21, 42); add("awning", 0, 150, 102); add("lantern", 22, 76, 62); add("lantern", 22, 224, 62); add("board", 40, 100); add("trash", 14, 222); add("trash", 18, B0 - 4); add("signR", 54, 20, 146); add("signF", 20, 238, 118);
  add("table", tx, ty); add("stool", tx - 14, ty + 36); add("stool", tx + 18, ty - 36); for (let i = 0; i + 1 < n; i++) add("stool", X0 + 40 + i * PITCH, 72);
  add("scooter", A + 26, 56); add("crate", A + 4, 14); add("trash", A + 160, 70); add("pole", A + 58, 98); add("lamp", A + 34, LEN_B + 26);
  st.cat = { kind: "cat", x: tx + 12, y: ty - 4, z: 28, spr: S.cat };
  for (const o of st.statics) { const [a, b] = HALF[o.kind]; o.box = o.kind === "awning" ? [0, 18, o.y - b, o.y + b] : [o.x - a, o.x + a, o.y - b, o.y + b]; }
  st.blocks = st.statics.filter(o => o.solid !== false).map(o => o.box); st.blocks.push([0, X0 + (n - 1) * PITCH + 30, 0, 58]);
  st.statics.sort((p, q) => (p.x + p.y) - (q.x + q.y));
  buildRoom(); list(); face0();
}
const B0 = LEN_B;
const ACT = {}; const actor = (k, d, f) => ACT[k + d + f] ||= k === "p" ? render(person(f), d) : render(shiba(f), d, 0x1b1420, true);
/* 抬頭顯示：主角頭像與療癒值 */
function face0() { const s = actor("p", 0, 0), c = $("#pic"), g = c.getContext("2d"); g.imageSmoothingEnabled = false; g.fillStyle = "#2b3f86"; g.fillRect(0, 0, 26, 26); g.drawImage(s.cv, s.ox - 13, s.oy - 74, 26, 26, 0, 0, 26, 26); }
let heal = 30; const setHeal = v => { heal = Math.min(100, v); $("#heal").style.width = heal + "%"; $("#pct").textContent = heal + "%"; };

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
  // 柴犬沿著主角走過的腳印跟，才不會卡在凳子旁
  const T = dog.trail ||= [], end = T[T.length - 1] || [dog.x, dog.y]; if (Math.hypot(player.x - end[0], player.y - end[1]) > 6) T.push([player.x, player.y]);
  const D = Math.hypot(player.x - dog.x, player.y - dog.y);
  if (D > 240) { T.length = 0; dog.x = player.x; dog.y = player.y; }
  if (D > (dog.run ? 26 : 40) && T.length) { dog.run = true; let left = (T.length > 14 ? 140 : 96) * dt; while (left > 0 && T.length) { const [x, y] = T[0], dx = x - dog.x, dy = y - dog.y, d = Math.hypot(dx, dy); if (d <= left) { dog.x = x; dog.y = y; left -= d; T.shift(); } else { dog.x += dx / d * left; dog.y += dy / d * left; left = 0; face(dog, dx, dy); } } dog.t += dt; dog.fr = Math.floor(dog.t * 10) % 4; } else { dog.run = false; dog.fr = 0; }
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
  const b = st.bg, [px, py] = proj(player.x, player.y, VW > 520 && VH > 340 ? 114 : 44), top = Math.min(100 / S, VH * .25), bot = matchMedia("(pointer:coarse)").matches ? Math.min(150 / S, VH * .22) : 24;
  const lim = (p, v, lo, hi) => hi - lo <= v ? (lo + hi - v) / 2 : Math.max(lo, Math.min(hi - v, p - v / 2)), cxm = b.ox, cym = b.oy, A = st.lenA, B = LEN_B;
  const cx = lim(px, VW, cxm - B - 60, cxm + A + 60), cy = lim(py, VH, cym - WALL - (innerWidth > 700 ? 0 : top), cym + (A + B) / 2 + 40 + (innerWidth > 700 ? 0 : bot * .6)), k = cam.set && !calm ? 1 - Math.exp(-dt * 6) : 1; cam.x += (cx - cam.x) * k; cam.y += (cy - cam.y) * k; cam.set = true;
}
const hearts = [];
function draw(t) {
  const cx = Math.round(cam.x), cy = Math.round(cam.y), b = st.bg; ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = "#070516"; ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(b.cv, -cx, -cy); const buzz = calm ? .5 : .46 + .05 * Math.sin(t / 700) - (Math.sin(t / 2300) > .97 && (t / 70 | 0) % 2 ? .22 : 0);
  ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = buzz; ctx.drawImage(b.bl, -cx, -cy); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  const P = (o, x, y, z, a) => { const [sx, sy] = proj(x, y, z); ctx.drawImage(o, sx - a.ox - cx, sy - a.oy - cy); };
  const L = st.statics.slice(), act = [{ a: player, k: "p" }, { a: dog, k: "d" }].sort((p, q) => p.a.x + p.a.y - q.a.x - q.a.y);
  for (const o of act) { let i = L.findIndex(s => s.box && !(o.a.x >= s.box[1] || o.a.y >= s.box[3])); L.splice(i < 0 ? L.length : i, 0, o); }
  for (const o of L) {
    if (o.a) { const s = actor(o.k, o.a.dir, o.a.fr), [sx, sy] = proj(o.a.x, o.a.y); ctx.globalAlpha = .5; ctx.fillStyle = "#070516"; const r = o.k === "p" ? 12 : 9; for (let i = -r / 2 | 0; i <= r / 2; i++) { const w = Math.round(Math.sqrt(1 - (i / (r / 2 + .5)) ** 2) * r); ctx.fillRect(sx - cx - w, sy - cy + i, w * 2, 1); } ctx.globalAlpha = 1; P(s.cv, o.a.x, o.a.y, 0, s); continue; }
    let z = (o.drop || 0) + (o.z || 0); P(o.spr.cv, o.x, o.y, z, o.spr);
    if (o.spr.gl) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = o === st.near ? .16 + (calm ? 0 : .07 * Math.sin(t / 160)) : calm ? .04 : .05 + .035 * Math.sin(t / 420 + o.x) + (Math.sin(t / 90 + o.x * 3) > .97 ? .08 : 0); P(o.spr.gl, o.x, o.y, z, o.spr); ctx.globalAlpha = o === st.near ? .75 : .5; { const [sx, sy] = proj(o.x, o.y, z); ctx.drawImage(o.spr.bl, sx - o.spr.ox - 20 - cx, sy - o.spr.oy - 20 - cy); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over"; }
    if (o === st.near) P(o.spr.ol, o.x, o.y, z, o.spr);
    if (o.kind === "table") P(st.cat.spr.cv, st.cat.x, st.cat.y, 28, st.cat.spr);
  }
  ctx.fillStyle = "#0b0820"; const pl = st.statics.find(o => o.kind === "pole"); if (pl) for (const [dx, dz, ex, ey, ez] of [[-22, 211, 0, 120, 236], [22, 211, 0, 80, 220]]) { const [ax, ay] = proj(pl.x + dx, pl.y, dz), [qx, qy] = proj(ex, ey, ez), N = Math.abs(ax - qx); for (let i = 0; i <= N; i++) { const f = i / N; ctx.fillRect(Math.round(ax + (qx - ax) * f) - cx, Math.round(ay + (qy - ay) * f + Math.sin(f * Math.PI) * 20) - cy, 1, 1); } }
  if (player.path && player.path.length && !player.goal) { const [x, y] = player.path[player.path.length - 1], [sx, sy] = proj(x, y), r = 5 + (t / 160 | 0) % 3; ctx.fillStyle = "#49e0f0"; for (const [i, j] of [[-r, 0], [r, 0], [0, -r / 2], [0, r / 2]]) ctx.fillRect(Math.round(sx - cx + i) - 1, Math.round(sy - cy + j), 3, 1); }
  for (let i = hearts.length - 1; i >= 0; i--) { const h = hearts[i], a = (t - h.t) / 1100; if (a > 1) { hearts.splice(i, 1); continue; } const [sx, sy] = proj(h.x, h.y, h.z + a * 22); heart(sx - cx, sy - cy); }
}
const HEART = ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"];
const heart = (x, y) => HEART.forEach((r, j) => [...r].forEach((c, i) => { if (c === "1") { ctx.fillStyle = i === 1 && j === 1 ? "#ffffff" : "#ff4f7a"; ctx.fillRect(x - 3 + i, y + j, 1, 1); } }));

/* ---------- 操作 ---------- */
const hit = (o, wx, wy, x = o.x, y = o.y, z = 0) => { const [sx, sy] = proj(x, y, z), u = Math.floor(wx - sx + o.spr.ox), v = Math.floor(wy - sy + o.spr.oy); return u >= 0 && v >= 0 && u < o.spr.w && v < o.spr.h && o.spr.solid[v * o.spr.w + u]; };
function pick(cx, cy) {
  const wx = cx / S + Math.round(cam.x), wy = cy / S + Math.round(cam.y);
  if (hit({ spr: actor("d", dog.dir, dog.fr), x: dog.x, y: dog.y }, wx, wy)) return { pet: dog, z: 34 };
  if (hit(st.cat, wx, wy, st.cat.x, st.cat.y, 28)) return { pet: st.cat, z: 48 };
  for (let i = st.statics.length - 1; i >= 0; i--) if (hit(st.statics[i], wx, wy, st.statics[i].x, st.statics[i].y, st.statics[i].z || 0)) return { o: st.statics[i] };
  const X = wx - st.bg.ox, Y = wy - st.bg.oy, x = Y + X / 2, y = Y - X / 2;
  if (y < 0 && x > 0 && Y - X / 2 > -168) { const m = st.machines.find(m => m.game && Math.abs(X - m.x) < 38); if (m) return { o: m }; }
  return { x: Math.max(8, Math.min(st.lenA - 8, x)), y: Math.max(8, Math.min(LEN_B - 8, y)) };
}
let hold = null;
function press(e) {
  if (st.open) return; const p = pick(e.clientX, e.clientY);
  if (p.pet) { hearts.push({ x: p.pet.x, y: p.pet.y, z: p.z, t: performance.now() }); setHeal(heal + 10); beep(880, .07, .05); setTimeout(() => beep(1175, .09, .05), 80); return; }
  if (p.o && (p.o.game || p.o.first)) { if (st.near === p.o) return enter(p.o); hideHint(); return goMachine(p.o); }
  const x = p.o ? p.o.x + 40 : p.x, y = p.o ? p.o.y + 40 : p.y;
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
  resize(); await build(); setHeal(30); window.arcade = { st, player, dog, cam, proj, scale: () => S }; document.body.classList.add("ready"); requestAnimationFrame(loop);
})();
})();
