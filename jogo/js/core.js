'use strict';
// ============================================================
//  Núcleo: números aleatórios, ruído, isometria, cores, brilhos
// ============================================================
const G = (window.G = window.G || {});

G.TS = 32;      // tamanho do tile em pixels de arte (alta resolução)
G.WH = 16;      // altura visível da face frontal das paredes (vista 3/4)
G.TW = 64; G.TH = 32; G.ZH = 20; // (legado)

G.rng = function (seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

G.hash = function (x, y, s) {
  let h = (x | 0) * 374761393 + (y | 0) * 668265263 + (s | 0) * 2147483647;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
};

G.noise = function (x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = G.hash(xi, yi, s), b = G.hash(xi + 1, yi, s);
  const c = G.hash(xi, yi + 1, s), d = G.hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

G.fbm = function (x, y, s, oct) {
  let f = 0, amp = 0.5, tot = 0;
  for (let i = 0; i < (oct || 4); i++) {
    f += G.noise(x, y, s + i * 17) * amp;
    tot += amp; x *= 2.03; y *= 2.03; amp *= 0.5;
  }
  return f / tot;
};

G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
G.lerp = (a, b, t) => a + (b - a) * t;
G.dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
G.ease = (t) => t * t * (3 - 2 * t);

// mundo (x, y, z em níveis) -> tela
G.iso = function (x, y, z) {
  return { x: (x - y) * (G.TW / 2), y: (x + y) * (G.TH / 2) - (z || 0) * G.ZH };
};
G.isoX = (x, y) => (x - y) * (G.TW / 2);
G.isoY = (x, y, z) => (x + y) * (G.TH / 2) - (z || 0) * G.ZH;

// ---------- cores ----------
const _hexCache = {};
G.rgb = function (hex) {
  if (_hexCache[hex]) return _hexCache[hex];
  const n = parseInt(hex.slice(1), 16);
  return (_hexCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
};
const _shadeCache = {};
G.shade = function (hex, amt) {
  const k = hex + amt;
  if (_shadeCache[k]) return _shadeCache[k];
  const [r, g, b] = G.rgb(hex);
  const f = (c) => G.clamp(Math.round(amt >= 0 ? c + (255 - c) * amt : c * (1 + amt)), 0, 255);
  return (_shadeCache[k] = 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')');
};
G.mix = function (h1, h2, t) {
  const a = G.rgb(h1), b = G.rgb(h2);
  const r = a.map((v, i) => Math.round(v + (b[i] - v) * t));
  return '#' + r.map((v) => v.toString(16).padStart(2, '0')).join('');
};
G.rgba = function (hex, a) {
  const [r, g, b] = G.rgb(hex);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
};

// ---------- sprites de brilho pré-renderizados ----------
const _glow = {};
G.glow = function (hex) {
  if (_glow[hex]) return _glow[hex];
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, G.rgba(hex, 1));
  gr.addColorStop(0.25, G.rgba(hex, 0.55));
  gr.addColorStop(0.6, G.rgba(hex, 0.15));
  gr.addColorStop(1, G.rgba(hex, 0));
  x.fillStyle = gr;
  x.fillRect(0, 0, 128, 128);
  return (_glow[hex] = c);
};
// máscara de luz (branca, para "destination-out")
G.lightMask = (function () {
  let c = null;
  return function () {
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    gr.addColorStop(0.75, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 256, 256);
    return c;
  };
})();

// desenha um caminho com contorno de "cartoon"
G.INK = '#1c1226';
G.fillStroke = function (ctx, fill, lw, stroke) {
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke || G.INK;
    ctx.stroke();
  }
};
G.ellipse = function (ctx, x, y, rx, ry, rot) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
};
G.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
