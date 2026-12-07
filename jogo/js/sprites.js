'use strict';
// ==================================================================
//  Pixel art procedural (estilo "hi-bit"): tiles, rochas, minérios,
//  objetos, o geólogo Jonas Pedreira e as criaturas
// ==================================================================
(function () {
  const G = window.G;
  const T = G.T;
  const TS = G.TS, WH = G.WH;
  const INK = '#1a1020';

  // ---------- utilitários de pixel ----------
  function mk(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return [c, x];
  }
  G.mkCanvas = mk;
  const P = (x, c, X, Y, w, h) => { x.fillStyle = c; x.fillRect(X | 0, Y | 0, w || 1, h || 1); };
  // elipse preenchida por linhas (borda serrilhada = pixel art)
  function E(x, c, cx, cy, rx, ry) {
    x.fillStyle = c;
    for (let y = -Math.floor(ry); y <= Math.floor(ry); y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
      if (w > 0) x.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
    }
  }
  function L(x, c, x0, y0, x1, y1) {
    x0 |= 0; y0 |= 0; x1 |= 0; y1 |= 0;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    x.fillStyle = c;
    for (let k = 0; k < 400; k++) {
      x.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  // triângulo/polígono preenchido por varredura
  function Poly(x, c, pts) {
    let minY = 1e9, maxY = -1e9;
    pts.forEach((p) => { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
    x.fillStyle = c;
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y + 0.5 && b[1] > y + 0.5) || (b[1] <= y + 0.5 && a[1] > y + 0.5)) {
          xs.push(a[0] + ((y + 0.5 - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) x.fillRect(Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]), 1);
    }
  }
  G.px = { P, E, L, Poly, mk };

  // contorno automático de 1px (estilo cartoon/pixel)
  function outline(src, col) {
    const [s, sx] = mk(src.width, src.height);
    sx.drawImage(src, 0, 0);
    sx.globalCompositeOperation = 'source-in';
    sx.fillStyle = col || INK;
    sx.fillRect(0, 0, s.width, s.height);
    const [o, ox] = mk(src.width + 2, src.height + 2);
    ox.drawImage(s, 0, 1); ox.drawImage(s, 2, 1); ox.drawImage(s, 1, 0); ox.drawImage(s, 1, 2);
    ox.drawImage(src, 1, 1);
    return o;
  }
  G.outline = outline;

  // ruído determinístico local
  const h = (a, b, s) => G.hash(a, b, s || 0);
  const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];

  // =================================================================
  //  PISOS
  // =================================================================
  const FLOOR = {
    [T.GRAMA]: { base: '#4f9a3c', d: '#3d8030', l: '#6cb84a' },
    [T.MUSGO]: { base: '#2c7468', d: '#215a52', l: '#3f9282' },
    [T.TERRA]: { base: '#7c5a3c', d: '#634530', l: '#93704c' },
    [T.PEDRA]: { base: '#6a6678', d: '#565264', l: '#7e7a8c' },
    [T.AREIA]: { base: '#d4bd86', d: '#bca472', l: '#e6d29e' },
    [T.RUINA]: { base: '#b9996a', d: '#9a7c54', l: '#d2b484' },
    [T.CRISTAL]: { base: '#4e4272', d: '#3c335a', l: '#6a5a96' },
    [T.CINZA]: { base: '#3c3338', d: '#2c252a', l: '#4c4248' },
    [T.RAIZ]: { base: '#4a8a36', d: '#3a6e2a', l: '#5ea444' },
    [T.PONTE]: { base: '#9a6a3a', d: '#6e4826', l: '#b8844c' },
  };
  G.FLOORCOL = FLOOR;
  const floorTex = {};
  function makeFloor(t, v) {
    const [c, x] = mk(TS, TS);
    const F = FLOOR[t];
    P(x, F.base, 0, 0, TS, TS);
    const s = t * 100 + v * 7;
    // granulação
    for (let i = 0; i < 70; i++) {
      const X = Math.floor(h(i, s, 1) * TS), Y = Math.floor(h(i, s, 2) * TS);
      P(x, h(i, s, 3) < 0.5 ? F.d : F.l, X, Y, 1 + (h(i, s, 4) < 0.3 ? 1 : 0), 1);
    }
    if (t === T.GRAMA || t === T.RAIZ) {
      for (let i = 0; i < 14; i++) {
        const X = Math.floor(h(i, s, 5) * (TS - 2)), Y = 2 + Math.floor(h(i, s, 6) * (TS - 4));
        P(x, F.l, X, Y, 1, 2); P(x, '#8ad060', X + 1, Y - 1, 1, 2);
      }
      if (t === T.RAIZ) {
        let X = 0, Y = Math.floor(h(v, s, 7) * TS);
        for (let k = 0; k < TS; k++) { P(x, '#6a4a2a', X, Y, 1, 2); X++; if (h(k, s, 8) < 0.3) Y += h(k, s, 9) < 0.5 ? 1 : -1; }
      }
      if (v === 2) { P(x, '#ffe070', 20, 9, 1, 1); P(x, '#ff8ab0', 9, 22, 1, 1); }
    } else if (t === T.MUSGO) {
      for (let i = 0; i < 8; i++) E(x, F.l, h(i, s, 10) * TS, h(i, s, 11) * TS, 2, 1);
      if (v % 2 === 0) { P(x, '#7affe0', 7, 9); P(x, '#7affe0', 24, 20); }
    } else if (t === T.TERRA || t === T.CINZA || t === T.AREIA) {
      for (let i = 0; i < 5; i++) {
        const X = h(i, s, 12) * (TS - 4), Y = h(i, s, 13) * (TS - 3);
        P(x, F.d, X, Y + 1, 3, 2); P(x, F.l, X, Y, 2, 1);
      }
      if (t === T.CINZA) for (let i = 0; i < 2; i++) P(x, '#ff7a2a', h(i, s, 14) * TS, h(i, s, 15) * TS);
    } else if (t === T.PEDRA || t === T.CRISTAL) {
      let X = Math.floor(h(v, s, 16) * TS), Y = 0;
      for (let k = 0; k < 20; k++) { P(x, F.d, X, Y); Y++; X += h(k, s, 17) < 0.5 ? 1 : -1; }
      if (t === T.CRISTAL) for (let i = 0; i < 4; i++) {
        const X2 = h(i, s, 18) * (TS - 3), Y2 = h(i, s, 19) * (TS - 3);
        P(x, '#b49aff', X2, Y2, 2, 1); P(x, '#e8dcff', X2, Y2 - 1, 1, 1); P(x, '#7a62c0', X2, Y2 + 1, 2, 1);
      }
    } else if (t === T.RUINA) {
      // lajes de mármore lavrado
      P(x, F.d, 0, 0, TS, 1); P(x, F.d, 0, 0, 1, TS);
      P(x, F.d, 0, 16, TS, 1); P(x, F.d, (v % 2) * 16 + 8, 0, 1, 16); P(x, F.d, ((v + 1) % 2) * 16 + 4, 16, 1, 16);
      P(x, F.l, 1, 1, TS - 1, 1); P(x, F.l, 1, 17, TS - 1, 1);
      if (v === 3) L(x, F.d, 6, 20, 14, 28);
      if (v === 1) { P(x, '#4f8a3a', 3, 15, 3, 2); P(x, '#6cb84a', 4, 14, 1, 1); }
    } else if (t === T.PONTE) {
      for (let k = 0; k < 4; k++) { P(x, F.d, 0, k * 8 + 7, TS, 1); P(x, F.l, 0, k * 8, TS, 1); P(x, '#3a2414', 3, k * 8 + 3); P(x, '#3a2414', 28, k * 8 + 3); }
    }
    return c;
  }
  G.floorTex = function (t, x, y) {
    const v = Math.floor(G.hash(x, y, 77) * 4);
    const k = t * 10 + v;
    return floorTex[k] || (floorTex[k] = makeFloor(t, v));
  };

  // água / lava animadas (8 quadros)
  const liq = {};
  function makeLiquid(kind, f) {
    const [c, x] = mk(TS, TS);
    const ph = (f / 8) * Math.PI * 2;
    const pal = kind === 'agua' ? ['#2f8fd0', '#2678b8', '#5ab8ec', '#a8e4ff']
      : kind === 'funda' ? ['#1c5a9a', '#164a84', '#2f78bc', '#6ab0e8']
        : ['#e8501a', '#c23a12', '#ff8a2a', '#ffe070'];
    P(x, pal[0], 0, 0, TS, TS);
    for (let y = 0; y < TS; y++) for (let X = 0; X < TS; X++) {
      const v = Math.sin(X * 0.4 + ph + Math.sin(y * 0.3) * 1.5) + Math.sin(y * 0.55 - ph * (kind === 'lava' ? 0.5 : 1) + X * 0.1);
      if (v > 1.45) P(x, pal[3], X, y);
      else if (v > 0.9) P(x, pal[2], X, y);
      else if (v < -1.3) P(x, pal[1], X, y);
    }
    if (kind === 'lava') for (let i = 0; i < 4; i++) {
      const X = (h(i, 1) * TS + f * 2) % TS, Y = h(i, 2) * TS;
      P(x, '#3a1a10', X, Y, 3, 1);
    }
    return c;
  }
  G.liquid = function (kind, t) {
    const f = Math.floor(t * (kind === 'lava' ? 4 : 7)) % 8;
    const k = kind + f;
    return liq[k] || (liq[k] = makeLiquid(kind, f));
  };

  // =================================================================
  //  PAREDES (topo escuro + face frontal com textura litológica)
  // =================================================================
  const wallTop = {}, wallFace = {};
  function makeWallTop(t, v) {
    const R = G.ROCHAS[t];
    const [c, x] = mk(TS, TS);
    P(x, R.top, 0, 0, TS, TS);
    const s = t * 31 + v;
    for (let i = 0; i < 26; i++) {
      const X = h(i, s, 1) * TS, Y = h(i, s, 2) * TS;
      P(x, G.shade(R.top, h(i, s, 3) < 0.5 ? 0.1 : -0.25), X, Y, 2, 1);
    }
    if (t === T.CASCATA) {
      // topo da cachoeira é água correndo
      return null;
    }
    if (t === T.TEMPLO) for (let i = 0; i < 3; i++) P(x, '#7a6232', 6 + i * 9, 14, 4, 1);
    return c;
  }
  function makeWallFace(t, v) {
    const R = G.ROCHAS[t];
    const [c, x] = mk(TS, WH);
    const [a, b, l] = R.face;
    P(x, a, 0, 0, TS, WH);
    const s = t * 53 + v * 3;
    switch (t) {
      case T.ARENITO: // estratificação cruzada
        for (let y = 2; y < WH; y += 4) { P(x, b, 0, y, TS, 1); P(x, l, 0, y - 1, TS, 1); }
        for (let i = 0; i < 4; i++) L(x, b, i * 9 + v * 2, 1, i * 9 + 6 + v * 2, 7);
        break;
      case T.FOLHELHO: // laminação fina
        for (let y = 1; y < WH; y += 2) P(x, y % 4 === 1 ? b : l, 0, y, TS, 1);
        break;
      case T.GRANITO: // textura fanerítica (sal e pimenta)
        for (let i = 0; i < 70; i++) {
          const X = h(i, s, 1) * TS, Y = h(i, s, 2) * WH, r = h(i, s, 3);
          P(x, r < 0.25 ? '#1e1a1e' : r < 0.55 ? '#e8a890' : r < 0.8 ? '#f4eee8' : b, X, Y, r < 0.4 ? 1 : 2, 1);
        }
        break;
      case T.ITABIRITO: // bandamento ferrífero
        for (let y = 0; y < WH; y++) {
          const band = Math.floor((y + Math.sin((y + v) * 0.7)) / 3) % 2;
          P(x, band ? '#58525e' : '#8a3a32', 0, y, TS, 1);
          if (band && h(y, s, 4) < 0.5) P(x, '#c8c8d8', h(y, s, 5) * TS, y, 4, 1);
        }
        break;
      case T.XISTO: // foliação ondulada com micas brilhantes
        for (let y = 0; y < WH; y += 3) for (let X = 0; X < TS; X++) {
          const yy = y + Math.round(Math.sin(X * 0.35 + v) * 1.2);
          if (yy >= 0 && yy < WH) P(x, b, X, yy);
        }
        for (let i = 0; i < 12; i++) P(x, '#e8f4ff', h(i, s, 6) * TS, h(i, s, 7) * WH);
        break;
      case T.QUARTZITO:
        for (let i = 0; i < 30; i++) P(x, h(i, s, 8) < 0.5 ? b : l, h(i, s, 9) * TS, h(i, s, 10) * WH, 2, 1);
        L(x, b, 4 + v * 5, 0, 10 + v * 5, WH);
        break;
      case T.MARMORE: // veios cinzentos
        for (let i = 0; i < 20; i++) P(x, l, h(i, s, 11) * TS, h(i, s, 12) * WH, 2, 1);
        { let X = h(v, s, 13) * TS, Y = 0; for (let k = 0; k < WH; k++) { P(x, '#9a94a4', X, Y); Y++; X += h(k, s, 14) < 0.5 ? 1 : -1; } }
        break;
      case T.BASALTO: // disjunção colunar
        for (let X = (v * 3) % 8; X < TS; X += 8) { P(x, '#1e1c24', X, 0, 1, WH); P(x, l, X + 1, 0, 1, WH); }
        for (let i = 0; i < 4; i++) P(x, '#1e1c24', h(i, s, 15) * TS, h(i, s, 16) * WH, 4, 1);
        for (let i = 0; i < 6; i++) P(x, '#5a5466', h(i, s, 17) * TS, h(i, s, 18) * WH, 1, 1); // vesículas
        break;
      case T.PEGMATITO: // cristais gigantes
        for (let i = 0; i < 9; i++) {
          const X = h(i, s, 19) * TS, Y = h(i, s, 20) * WH, r = h(i, s, 21);
          P(x, r < 0.3 ? '#fff6f0' : r < 0.6 ? '#d8908a' : r < 0.8 ? '#2a2228' : '#c0c8d0', X, Y, 4 + r * 5, 3 + r * 2);
        }
        break;
      case T.KIMBERLITO: // brecha
        for (let i = 0; i < 14; i++) {
          const X = h(i, s, 22) * TS, Y = h(i, s, 23) * WH, r = h(i, s, 24);
          P(x, r < 0.3 ? '#2a3a3a' : r < 0.6 ? l : '#7a9a5a', X, Y, 2 + r * 4, 2 + r * 2);
        }
        break;
      case T.TIJOLO:
      case T.TEMPLO:
        for (let y = 0; y < WH; y += 7) {
          P(x, b, 0, y, TS, 1);
          const off = (y / 7) % 2 ? 8 : 0;
          for (let X = off; X < TS; X += 16) P(x, b, X, y, 1, 7);
          P(x, l, 0, y + 1, TS, 1);
        }
        if (t === T.TEMPLO) { P(x, '#fff0a8', 10, 9, 2, 5); P(x, '#fff0a8', 9, 11, 4, 1); P(x, '#fff0a8', 22, 9, 3, 1); P(x, '#fff0a8', 23, 10, 1, 4); }
        break;
      case T.EMBASAMENTO: // gnaisse bandado
        for (let y = 0; y < WH; y++) for (let X = 0; X < TS; X++) if (Math.sin(X * 0.3 + y * 0.9 + v) > 0.7) P(x, l, X, y);
        break;
    }
    // sombreamento: base escura, topo iluminado
    P(x, 'rgba(255,255,255,0.18)', 0, 0, TS, 1);
    P(x, 'rgba(0,0,0,0.25)', 0, WH - 3, TS, 3);
    return c;
  }
  G.wallTop = function (t, x, y) {
    const v = Math.floor(G.hash(x, y, 91) * 3), k = t * 10 + v;
    if (!(k in wallTop)) wallTop[k] = makeWallTop(t, v);
    return wallTop[k];
  };
  G.wallFace = function (t, x, y) {
    const v = Math.floor(G.hash(x, y, 93) * 3), k = t * 10 + v;
    return wallFace[k] || (wallFace[k] = makeWallFace(t, v));
  };

  // ---------- minérios na rocha ----------
  const oreTex = {};
  function makeOre(m, v, face) {
    const M = G.MINERAIS[m];
    const H = face ? WH : TS;
    const [c, x] = mk(TS, H);
    const s = m * 17 + v * 5 + (face ? 3 : 0);
    const n = face ? 4 : 5;
    for (let i = 0; i < n; i++) {
      const X = 3 + h(i, s, 1) * (TS - 9), Y = 2 + h(i, s, 2) * (H - 7);
      switch (M.id) {
        case 'carvao': case 'hematita': case 'cassiterita':
          P(x, M.cor, X, Y, 5, 3); P(x, M.cor, X + 1, Y - 1, 3, 5);
          P(x, M.cor2, X + 1, Y, 2, 1); P(x, G.shade(M.cor, -0.4), X + 2, Y + 2, 3, 1);
          break;
        case 'malaquita': // botrioidal bandado
          E(x, M.cor2, X + 2, Y + 2, 3, 2.5); E(x, M.cor, X + 2, Y + 1.5, 2, 1.5); P(x, '#9affc8', X + 1, Y + 1);
          break;
        case 'ouro': // pepitas no veio de quartzo
          P(x, '#f0f0f8', X - 1, Y, 7, 3);
          P(x, M.cor, X + 1, Y, 2, 2); P(x, '#fff6b0', X + 1, Y); P(x, M.cor2, X + 3, Y + 1, 2, 1);
          break;
        case 'enxofre':
          P(x, M.cor, X, Y, 4, 3); P(x, '#fffab0', X + 1, Y, 1, 1); P(x, M.cor2, X, Y + 2, 4, 1);
          break;
        default: { // cristais prismáticos (gemas, quartzo)
          const hgt = 4 + Math.floor(h(i, s, 3) * 3);
          P(x, M.cor2, X, Y - hgt + 3, 2, hgt);
          P(x, M.cor, X + 2, Y - hgt + 3, 2, hgt);
          P(x, G.shade(M.cor, -0.35), X + 4, Y - hgt + 4, 1, hgt - 1);
          P(x, '#ffffff', X, Y - hgt + 3);
        }
      }
    }
    return c;
  }
  G.oreTex = function (m, x, y, face) {
    const v = Math.floor(G.hash(x, y, 95) * 3), k = m * 10 + v + (face ? 100 : 0);
    return oreTex[k] || (oreTex[k] = makeOre(m, v, face));
  };

  // ícone de mineral (para HUD, caderneta e itens soltos)
  const icon = {};
  G.mineralIcon = function (m) {
    if (icon[m]) return icon[m];
    const M = G.MINERAIS[m];
    const [c, x] = mk(16, 16);
    switch (M.id) {
      case 'carvao': Poly(x, M.cor, [[3, 10], [6, 4], [12, 5], [13, 11], [8, 13]]); P(x, M.cor2, 6, 6, 3, 1); P(x, M.cor2, 8, 8, 2, 1); break;
      case 'hematita': Poly(x, '#4a4450', [[3, 10], [6, 4], [12, 5], [13, 11], [8, 13]]); P(x, M.cor, 5, 8, 6, 2); P(x, M.cor2, 6, 5, 4, 1); break;
      case 'cassiterita': Poly(x, M.cor, [[4, 11], [5, 5], [8, 3], [11, 5], [12, 11], [8, 13]]); P(x, M.cor2, 6, 5, 2, 4); P(x, '#fff0d0', 6, 5); break;
      case 'malaquita': E(x, M.cor2, 8, 8, 6, 5); E(x, M.cor, 8, 7, 4, 3); E(x, '#7affb8', 7, 6, 2, 1); break;
      case 'ouro': Poly(x, M.cor, [[3, 9], [5, 5], [9, 4], [13, 7], [12, 11], [6, 12]]); P(x, '#fff6b0', 6, 6, 3, 1); P(x, M.cor2, 8, 10, 4, 1); break;
      case 'enxofre': Poly(x, M.cor, [[2, 12], [5, 4], [8, 7], [11, 3], [14, 12]]); P(x, '#fffab0', 5, 6, 1, 3); P(x, M.cor2, 3, 11, 10, 1); break;
      case 'diamante': Poly(x, M.cor, [[2, 6], [5, 3], [11, 3], [14, 6], [8, 14]]); P(x, '#ffffff', 5, 4, 3, 2); L(x, '#6ac0e0', 2, 6, 14, 6); L(x, '#6ac0e0', 8, 14, 5, 6); L(x, '#6ac0e0', 8, 14, 11, 6); break;
      default: // prismas
        Poly(x, M.cor, [[3, 13], [3, 6], [6, 2], [9, 6], [9, 13]]);
        Poly(x, M.cor2, [[8, 13], [8, 8], [11, 4], [14, 8], [14, 13]]);
        P(x, G.shade(M.cor, -0.35), 7, 6, 2, 7); P(x, '#ffffff', 4, 6, 1, 3); P(x, '#ffffff', 10, 8);
        if (M.id === 'turmalina') { P(x, '#3ad0a0', 3, 10, 6, 3); }
    }
    return (icon[m] = outline(c));
  };

  // =================================================================
  //  OBJETOS (pré-renderizados com contorno)
  // =================================================================
  const objCache = {};
  function objSprite(key, w, hgt, fn) {
    if (objCache[key]) return objCache[key];
    const [c, x] = mk(w, hgt);
    fn(x, w, hgt);
    return (objCache[key] = outline(c));
  }
  const MUSH = [['#3ad8e8', '#1f9ab0', '#a8fbff'], ['#e050c8', '#a02a90', '#ffb0f0']];
  const CRYS = [['#a070f0', '#6a40b8', '#e0c8ff'], ['#4ad0f0', '#2a8ab8', '#c8f4ff'], ['#f060b0', '#b03a7a', '#ffc8e8']];

  G.objSprite = function (o, t) {
    const v = o.v || 0;
    switch (o.k) {
      case 'cogumelo': return objSprite('cog' + o.cor + (v % 3), 44, 60, (x) => {
        const [a, b, l] = MUSH[o.cor];
        const sh = (v % 3) * 2;
        P(x, '#e8dcc0', 18, 26 - sh, 8, 34 + sh); P(x, '#c8b898', 23, 26 - sh, 3, 34 + sh); P(x, '#fff4dc', 19, 30, 1, 20);
        E(x, b, 22, 24 - sh, 21, 10); E(x, a, 22, 21 - sh, 20, 10); E(x, l, 16, 17 - sh, 7, 3);
        for (let i = 0; i < 5; i++) E(x, '#ffffff', 8 + i * 7, 20 - sh + (i % 2) * 4, 2, 1.5);
        P(x, G.shade(b, -0.3), 4, 30 - sh, 36, 2); // lamelas
        for (let i = 0; i < 6; i++) P(x, l, 8 + i * 5, 31 - sh, 1, 2);
      });
      case 'cogumelinho': return objSprite('cogp' + (v % 2), 22, 16, (x) => {
        P(x, '#e8dcc0', 5, 8, 2, 7); E(x, '#3ad8e8', 6, 7, 4, 3); P(x, '#a8fbff', 4, 5, 2, 1);
        P(x, '#e8dcc0', 14, 6, 2, 9); E(x, '#e050c8', 15, 5, 5, 3); P(x, '#ffb0f0', 13, 3, 2, 1);
        if (v % 2) { P(x, '#e8dcc0', 10, 11, 1, 4); E(x, '#3ad8e8', 10, 10, 3, 2); }
      });
      case 'samambaia': return objSprite('sam' + (v % 2), 30, 24, (x) => {
        const g = ['#2f8a3a', '#4fb04a', '#76d060'];
        for (let k = -3; k <= 3; k++) {
          const ex = 15 + k * 4, ey = 4 + Math.abs(k) * 3;
          L(x, g[0], 15, 23, ex, ey);
          for (let s2 = 0; s2 < 6; s2++) { const px = Math.round(15 + (ex - 15) * s2 / 6), py = Math.round(23 + (ey - 23) * s2 / 6); P(x, g[1 + (s2 % 2)], px - 1, py, 3, 1); }
        }
      });
      case 'arvore': return objSprite('arv' + (v % 3), 64, 84, (x) => {
        P(x, '#6a4428', 26, 44, 12, 38); P(x, '#4a2e1a', 34, 44, 4, 38); P(x, '#8a5a34', 28, 48, 2, 30);
        L(x, '#6a4428', 26, 80, 18, 83); L(x, '#6a4428', 37, 80, 46, 83);
        const g = ['#2a6a2a', '#3d8a34', '#5aac44', '#84d060'];
        E(x, g[0], 32, 30, 30, 22); E(x, g[1], 30, 26, 27, 19); E(x, g[2], 26, 20, 18, 12); E(x, g[3], 22, 15, 8, 5);
        E(x, g[1], 12, 36, 9, 7); E(x, g[1], 52, 34, 9, 8);
        for (let i = 0; i < 5; i++) { const vx = 10 + i * 11 + (v % 3); L(x, '#3d8a34', vx, 40, vx + (i % 2), 52 + (i * 3) % 9); P(x, '#ff6a9a', vx, 44 + i); }
      });
      case 'arbusto': return objSprite('arb' + (v % 2), 28, 20, (x) => {
        E(x, '#2f7a30', 14, 12, 13, 8); E(x, '#4a9a3a', 12, 9, 10, 6); E(x, '#6cba4c', 10, 7, 5, 3);
        if (v % 2) { P(x, '#ff5a5a', 7, 12, 2, 2); P(x, '#ff5a5a', 18, 9, 2, 2); }
      });
      case 'flor': return objSprite('flor' + (v % 2), 16, 18, (x) => {
        L(x, '#3d8a34', 8, 17, 8, 7); P(x, '#4fb04a', 9, 12, 3, 1);
        const pc = v % 2 ? '#ff8af0' : '#c8ff6a';
        E(x, pc, 8, 5, 5, 4); E(x, '#ffffff', 8, 5, 2, 2); P(x, '#ffe060', 8, 5);
      });
      case 'pedregulho': return objSprite('ped' + (v % 3), 28, 22, (x) => {
        E(x, '#5a5466', 14, 13, 13, 8); E(x, '#76708a', 12, 11, 10, 6); E(x, '#9a94aa', 9, 8, 4, 2);
        P(x, '#3e3a48', 16, 15, 8, 1);
      });
      case 'estalagmite': return objSprite('est' + (v % 2), 20, 38, (x) => {
        Poly(x, '#bca88c', [[2, 37], [9, 2], [11, 2], [18, 37]]);
        Poly(x, '#d8c8aa', [[5, 37], [9, 6], [10, 37]]);
        for (let y = 10; y < 37; y += 6) P(x, '#9a8668', 3 + (37 - y) / 6, y, 14 - (37 - y) / 3, 1);
      });
      case 'cristal': return objSprite('cri' + o.cor + (v % 2), 34, 44, (x) => {
        const [a, b, l] = CRYS[o.cor];
        const prism = (cx, by, w, hh, tilt) => {
          Poly(x, b, [[cx - w, by], [cx - w + tilt, by - hh], [cx + tilt, by - hh - w], [cx + w + tilt, by - hh], [cx + w, by]]);
          Poly(x, a, [[cx - w, by], [cx - w + tilt, by - hh], [cx + tilt, by - hh - w], [cx + tilt, by]]);
          L(x, l, cx - w + 1 + tilt, by - hh + 1, cx - w + 1, by - 2);
        };
        prism(10, 42, 4, 16, -3); prism(25, 42, 4, 20, 3); prism(17, 43, 6, 30, 0);
        P(x, '#ffffff', 14, 14, 2, 4);
      });
      case 'cristalinho': return objSprite('cris' + o.cor, 20, 16, (x) => {
        const [a, b, l] = CRYS[o.cor];
        Poly(x, a, [[3, 15], [5, 5], [8, 15]]); Poly(x, b, [[8, 15], [11, 2], [14, 15]]); Poly(x, a, [[13, 15], [16, 8], [18, 15]]);
        P(x, l, 10, 5, 1, 4);
      });
      case 'obsidiana': return objSprite('obs' + (v % 2), 24, 32, (x) => {
        Poly(x, '#141018', [[2, 31], [7, 6], [11, 31]]); Poly(x, '#1e1826', [[9, 31], [15, 1], [21, 31]]);
        L(x, '#7a5ab0', 14, 5, 12, 28); L(x, '#5a4a80', 7, 10, 5, 28); P(x, '#c8b0ff', 15, 4);
      });
      case 'fumarola': return objSprite('fum', 28, 14, (x) => {
        E(x, '#c8b030', 14, 7, 13, 6); E(x, '#f4e04a', 14, 6, 11, 4); E(x, '#3a2a20', 14, 7, 5, 2.5); E(x, '#120c0c', 14, 7, 3, 1.5);
        P(x, '#fffab0', 6, 4, 2, 1); P(x, '#fffab0', 20, 9, 2, 1);
      });
      case 'tronco': return objSprite('tro', 28, 44, (x) => {
        P(x, '#5a4a4a', 11, 10, 6, 33); L(x, '#5a4a4a', 13, 18, 4, 6); L(x, '#5a4a4a', 15, 14, 24, 5); L(x, '#5a4a4a', 4, 6, 2, 2);
        P(x, '#7a6868', 12, 12, 1, 28); P(x, '#3a2e30', 16, 12, 1, 31);
      });
      case 'junco': return objSprite('jun' + (v % 2), 18, 26, (x) => {
        for (let k = 0; k < 5; k++) { const bx = 3 + k * 3; L(x, k % 2 ? '#5a9a3a' : '#7aba4a', bx, 25, bx + (k - 2), 6 + (k % 3) * 3); }
        P(x, '#7a4a2a', 5, 7, 2, 5); P(x, '#7a4a2a', 12, 4, 2, 5);
      });
      case 'entulho': return objSprite('ent' + (v % 2), 30, 16, (x) => {
        P(x, '#a8906a', 2, 8, 9, 7); P(x, '#c8b088', 2, 8, 9, 2); P(x, '#b89a72', 13, 5, 7, 10); P(x, '#d4bc94', 13, 5, 7, 2);
        P(x, '#9a8060', 21, 10, 7, 5); P(x, '#c4ac84', 21, 10, 7, 1);
      });
      case 'coluna': return objSprite('col', 26, 66, (x) => {
        P(x, '#c8b48a', 2, 58, 22, 7); P(x, '#e4d4ae', 2, 58, 22, 2);
        P(x, '#d8c8a0', 5, 10, 16, 48); for (let X = 7; X < 20; X += 4) P(x, '#b4a07a', X, 10, 1, 48);
        P(x, '#f0e4c4', 6, 10, 2, 48);
        P(x, '#c8b48a', 1, 2, 24, 8); P(x, '#e4d4ae', 1, 2, 24, 2); P(x, '#e8c860', 3, 6, 20, 1);
        P(x, '#4f8a3a', 5, 30, 3, 6); P(x, '#6cb84a', 4, 34, 2, 4);
      });
      case 'colunaq': return objSprite('colq' + (v % 2), 40, 24, (x) => {
        P(x, '#c8b48a', 4, 16, 14, 7); P(x, '#d8c8a0', 6, 10, 26, 10); for (let X = 9; X < 32; X += 4) P(x, '#b4a07a', X, 10, 1, 10);
        P(x, '#f0e4c4', 6, 10, 26, 2); E(x, '#e4d4ae', 33, 15, 4, 5); E(x, '#b4a07a', 33, 15, 2, 3);
      });
      case 'estatua': return objSprite('esta', 34, 68, (x) => {
        P(x, '#b8a47a', 3, 54, 28, 13); P(x, '#d8c8a0', 3, 54, 28, 3); P(x, '#e8c860', 8, 60, 18, 2);
        // rei-geólogo com martelo e cristal
        P(x, '#cfc4b0', 11, 30, 12, 24); P(x, '#b0a48e', 19, 30, 4, 24);
        E(x, '#d8ccb8', 17, 22, 6, 7); P(x, '#ffd060', 14, 21, 2, 1); P(x, '#ffd060', 19, 21, 2, 1);
        P(x, '#cfc4b0', 8, 12, 18, 3); P(x, '#d8ccb8', 11, 8, 12, 5); // chapéu de aba
        P(x, '#cfc4b0', 5, 32, 5, 10); P(x, '#cfc4b0', 24, 32, 5, 10);
        P(x, '#8a7a60', 3, 28, 2, 16); P(x, '#a8a8b8', 0, 26, 8, 3); // martelo
        Poly(x, '#7affd8', [[26, 30], [28, 22], [31, 30]]);
      });
      case 'braseiro': return objSprite('bra', 24, 28, (x) => {
        L(x, '#6a4a24', 4, 27, 9, 14); L(x, '#6a4a24', 19, 27, 14, 14); P(x, '#6a4a24', 11, 14, 2, 13);
        E(x, '#a8743a', 12, 11, 11, 4); E(x, '#d8a050', 12, 9, 10, 3); E(x, '#3a2418', 12, 9, 8, 2);
      });
      case 'bau': return objSprite('bau' + (o.aberto ? 1 : 0), 28, 22, (x) => {
        if (o.aberto) {
          P(x, '#6a3e1e', 2, 2, 24, 6); P(x, '#3a2010', 3, 7, 22, 4);
          P(x, '#8a5a2c', 2, 10, 24, 11); P(x, '#e0b040', 2, 10, 24, 2); P(x, '#e0b040', 12, 12, 4, 4);
        } else {
          P(x, '#8a5a2c', 2, 6, 24, 15); P(x, '#a8743a', 2, 2, 24, 8); P(x, '#c4904c', 3, 3, 22, 2);
          P(x, '#e0b040', 2, 9, 24, 2); P(x, '#e0b040', 6, 2, 2, 19); P(x, '#e0b040', 20, 2, 2, 19);
          P(x, '#ffe080', 12, 10, 4, 5); P(x, '#3a2010', 13, 12, 2, 2);
        }
      });
      case 'placa': return objSprite('pla' + (o.on ? 1 : 0), 26, 14, (x) => {
        P(x, '#8a7a5a', 1, 2 + (o.on ? 2 : 0), 24, 11 - (o.on ? 2 : 0)); P(x, '#b8a47a', 1, 2 + (o.on ? 2 : 0), 24, 8 - (o.on ? 2 : 0));
        P(x, '#5a4a30', 11, 5 + (o.on ? 1 : 0), 4, 4);
      });
      case 'tabua': return objSprite('tab' + (o.pega ? 1 : 0), 26, 42, (x) => {
        P(x, '#a8946a', 4, 26, 18, 15); P(x, '#c8b48a', 2, 22, 22, 5); P(x, '#e8c860', 2, 26, 22, 1);
        if (!o.pega) {
          P(x, '#3a8a7a', 6, 2, 14, 20); P(x, '#5ac8b0', 7, 3, 12, 18);
          for (let y = 5; y < 20; y += 3) P(x, '#b0fff0', 9, y, 2 + ((y * 7) % 7), 1);
          P(x, '#3a8a7a', 6, 2, 14, 1);
        }
      });
      case 'altar': return objSprite('alt' + (o.coracao ? 1 : 0), 36, 40, (x) => {
        P(x, '#c8a860', 2, 22, 32, 17); P(x, '#e8cc80', 0, 18, 36, 6); P(x, '#a88840', 4, 28, 28, 1);
        P(x, '#7a2a3a', 8, 30, 4, 4); P(x, '#7a2a3a', 24, 30, 4, 4);
        if (o.coracao) {
          Poly(x, '#c0103a', [[10, 8], [14, 3], [18, 7], [22, 3], [26, 8], [18, 19]]);
          Poly(x, '#ff3a6a', [[11, 8], [14, 4], [18, 8], [18, 17]]);
          P(x, '#ffd0dc', 13, 5, 2, 2);
        }
      });
      case 'selo': return objSprite('sel' + (o.aberto ? 1 : 0), 32, 50, (x) => {
        if (o.aberto) { P(x, '#3a2a18', 2, 6, 28, 44); P(x, '#c8a860', 0, 0, 32, 6); return; }
        P(x, '#c8a860', 0, 0, 32, 50); P(x, '#a88840', 3, 5, 26, 45);
        P(x, '#5a4020', 15, 5, 2, 45);
        const run = '#fff08a';
        E(x, run, 16, 24, 9, 9); E(x, '#a88840', 16, 24, 7, 7);
        P(x, run, 15, 17, 2, 14); P(x, run, 10, 23, 12, 2);
        P(x, run, 6, 10, 3, 1); P(x, run, 23, 10, 3, 1); P(x, run, 6, 40, 3, 1); P(x, run, 23, 40, 3, 1);
        for (let k = 0; k < 3; k++) E(x, o.tabs > k ? '#7affd8' : '#5a4020', 9 + k * 7, 44, 2, 2);
      });
      case 'elevador': return objSprite('ele', 52, 96, (x) => {
        // castelo de mina (madeira) com gaiola
        P(x, '#6a4428', 4, 6, 5, 90); P(x, '#6a4428', 43, 6, 5, 90); P(x, '#8a5a34', 5, 6, 2, 90); P(x, '#8a5a34', 44, 6, 2, 90);
        P(x, '#6a4428', 2, 2, 48, 6); P(x, '#8a5a34', 2, 2, 48, 2);
        L(x, '#6a4428', 8, 10, 42, 40); L(x, '#6a4428', 43, 10, 9, 40);
        E(x, '#4a4a58', 26, 6, 6, 4); E(x, '#8a8a9a', 26, 6, 3, 2);
        P(x, '#c8b088', 25, 0, 1, 50); P(x, '#c8b088', 27, 0, 1, 50);
        P(x, '#4a4a58', 12, 50, 28, 42); P(x, '#2a2a34', 14, 54, 24, 36);
        for (let X = 14; X < 38; X += 5) P(x, '#8a8a9a', X, 54, 1, 36);
        P(x, '#8a8a9a', 12, 50, 28, 2); P(x, '#8a8a9a', 12, 70, 28, 2); P(x, '#ffd060', 30, 74, 4, 4);
      });
      case 'barraca': return objSprite('bar', 58, 44, (x) => {
        Poly(x, '#c8a060', [[2, 43], [24, 4], [56, 43]]); Poly(x, '#a8803e', [[24, 4], [56, 43], [40, 43]]);
        Poly(x, '#3a2a1a', [[16, 43], [24, 22], [32, 43]]);
        L(x, '#e8c880', 24, 4, 6, 40); P(x, '#6a4428', 23, 0, 2, 6);
        P(x, '#d04030', 42, 30, 8, 4);
      });
      case 'bancada': return objSprite('ban', 46, 36, (x) => {
        P(x, '#8a5a2c', 2, 14, 42, 6); P(x, '#a8743a', 2, 14, 42, 2); P(x, '#6a4428', 4, 20, 4, 15); P(x, '#6a4428', 38, 20, 4, 15);
        // microscópio, amostras, martelo, caderneta
        P(x, '#3a3a4a', 8, 4, 3, 10); P(x, '#5a5a6a', 6, 12, 8, 2); P(x, '#8a8a9a', 9, 2, 4, 3);
        E(x, '#a650e8', 19, 12, 3, 2); E(x, '#2fc47a', 25, 12, 3, 2); E(x, '#9a2e2e', 31, 12, 3, 2);
        P(x, '#f0e0b0', 34, 9, 7, 5); P(x, '#c03030', 34, 9, 1, 5);
        P(x, '#6a4428', 14, 18, 16, 1);
      });
      case 'caixote': return objSprite('cai', 24, 24, (x) => {
        P(x, '#9a6a3a', 1, 3, 22, 20); P(x, '#b8844c', 1, 3, 22, 3); P(x, '#6e4826', 1, 3, 22, 1);
        L(x, '#6e4826', 2, 6, 21, 22); L(x, '#6e4826', 21, 6, 2, 22); P(x, '#6e4826', 1, 13, 22, 1);
      });
      case 'tocha': return objSprite('toc', 8, 22, (x) => {
        P(x, '#6a4428', 3, 6, 2, 16); P(x, '#8a5a34', 3, 6, 1, 16); P(x, '#3a2418', 2, 4, 4, 3);
      });
      case 'ossos': return objSprite('oss' + (v % 2), 26, 14, (x) => {
        E(x, '#e8e0c8', 7, 6, 5, 4); P(x, '#2a2020', 5, 5, 2, 2); P(x, '#2a2020', 9, 5, 2, 2); P(x, '#e8e0c8', 5, 9, 5, 2);
        L(x, '#d8d0b8', 13, 11, 24, 6); P(x, '#e8e0c8', 23, 5, 2, 2); P(x, '#e8e0c8', 12, 11, 2, 2);
      });
      case 'vitoria': return objSprite('vit' + (v % 2), 24, 14, (x) => {
        E(x, '#2f8a3a', 12, 8, 11, 5); E(x, '#4fb04a', 11, 7, 9, 4); Poly(x, '#2f78bc', [[12, 8], [22, 5], [22, 10]]);
        if (v % 2) { E(x, '#ffb0e0', 9, 6, 3, 2); P(x, '#ffffff', 9, 5); }
      });
    }
    return null;
  };

  // =================================================================
  //  JONAS PEDREIRA, o geólogo
  // =================================================================
  const C = {
    pele: '#f1b98c', peleS: '#cf8e64', chapeu: '#9a6430', chapeuD: '#6a3f1c', faixa: '#3a2414',
    cabelo: '#4a2e1a', barba: '#6a4a30', camisa: '#e3cf98', camisaS: '#b9a46c', colete: '#6f7d3c',
    coleteD: '#4f5a2a', calca: '#6a5440', calcaD: '#4a3a2c', bota: '#3a2618', botaL: '#5a3a24',
    alca: '#7a4422', bolsa: '#8f5a2c', cinto: '#4a2e18', fivela: '#e0b040', mochila: '#7a5a3a', rolo: '#b04a3a',
  };
  G.CORES_JONAS = C;
  const heroCache = {};
  // dir: 0=baixo,1=cima,2=lado(direita); frame 0..3; acao: 0 normal, 1 martelo erguido, 2 golpe, 3 bateia
  G.heroSprite = function (dir, frame, acao) {
    const k = dir + '_' + frame + '_' + acao;
    if (heroCache[k]) return heroCache[k];
    const W2 = 28, H2 = 40;
    const [c, x] = mk(W2, H2);
    const bob = frame % 2 === 1 ? -1 : 0;
    const legA = [0, -2, 0, 1][frame], legB = [0, 1, 0, -2][frame];
    const armA = [0, 1, 0, -1][frame];
    const ox = 2, oy = 1 + bob; // deslocamento base
    if (dir === 0 || dir === 1) {
      // pernas
      P(x, C.calca, ox + 7, oy + 28, 4, 6 + legA); P(x, C.calca, ox + 13, oy + 28, 4, 6 + legB);
      P(x, C.calcaD, ox + 10, oy + 28, 1, 6 + legA); P(x, C.calcaD, ox + 16, oy + 28, 1, 6 + legB);
      P(x, C.bota, ox + 6, oy + 33 + legA, 5, 3); P(x, C.bota, ox + 13, oy + 33 + legB, 5, 3);
      P(x, C.botaL, ox + 6, oy + 33 + legA, 5, 1); P(x, C.botaL, ox + 13, oy + 33 + legB, 5, 1);
      // tronco
      P(x, C.camisa, ox + 5, oy + 18, 14, 10);
      P(x, C.colete, ox + 5, oy + 18, 4, 9); P(x, C.colete, ox + 15, oy + 18, 4, 9);
      P(x, C.coleteD, ox + 8, oy + 18, 1, 9); P(x, C.coleteD, ox + 15, oy + 18, 1, 9);
      if (dir === 0) {
        P(x, C.coleteD, ox + 6, oy + 21, 2, 2); P(x, C.coleteD, ox + 16, oy + 21, 2, 2); // bolsos
        P(x, '#c03030', ox + 16, oy + 20, 1, 2); // lápis no bolso
        P(x, C.camisaS, ox + 9, oy + 18, 6, 1);
        L(x, C.alca, ox + 16, oy + 18, ox + 9, oy + 26); // alça da bolsa de amostras
      } else {
        // mochila de campo com saco de dormir
        P(x, C.mochila, ox + 6, oy + 17, 12, 11); P(x, G.shade(C.mochila, -0.25), ox + 6, oy + 25, 12, 3);
        P(x, C.rolo, ox + 5, oy + 15, 14, 3); P(x, G.shade(C.rolo, -0.3), ox + 5, oy + 17, 14, 1);
        P(x, '#8a5a34', ox + 16, oy + 8, 2, 9); P(x, '#a8b0c0', ox + 14, oy + 7, 6, 2); // cabo do martelo
      }
      P(x, C.cinto, ox + 5, oy + 26, 14, 2); if (dir === 0) P(x, C.fivela, ox + 11, oy + 26, 2, 2);
      // braços
      const aL = dir === 0 ? armA : -armA;
      P(x, C.camisa, ox + 2, oy + 19 + aL, 3, 5); P(x, C.pele, ox + 2, oy + 24 + aL, 3, 3);
      if (acao === 0) { P(x, C.camisa, ox + 19, oy + 19 - aL, 3, 5); P(x, C.pele, ox + 19, oy + 24 - aL, 3, 3); }
      else { P(x, C.camisa, ox + 19, oy + 17, 3, 5); P(x, C.pele, ox + 19, oy + 15, 3, 3); }
      // bolsa de amostras / lanterna
      if (dir === 0) { P(x, C.bolsa, ox + 4, oy + 25, 5, 5); P(x, G.shade(C.bolsa, -0.3), ox + 4, oy + 29, 5, 1); P(x, C.fivela, ox + 6, oy + 26, 1, 1); }
      // cabeça
      P(x, C.pele, ox + 6, oy + 9, 12, 9);
      if (dir === 0) {
        P(x, C.peleS, ox + 17, oy + 10, 1, 8);
        P(x, C.cabelo, ox + 6, oy + 9, 1, 4); P(x, C.cabelo, ox + 17, oy + 9, 1, 4);
        P(x, INK, ox + 9, oy + 12, 2, 2); P(x, INK, ox + 14, oy + 12, 2, 2); P(x, '#ffffff', ox + 9, oy + 12, 1, 1); P(x, '#ffffff', ox + 14, oy + 12, 1, 1);
        P(x, '#e8907a', ox + 7, oy + 14, 2, 1); P(x, '#e8907a', ox + 16, oy + 14, 2, 1);
        P(x, C.barba, ox + 8, oy + 15, 9, 3); P(x, C.pele, ox + 9, oy + 15, 7, 1); P(x, '#8a4a3a', ox + 11, oy + 16, 3, 1);
        P(x, C.cabelo, ox + 9, oy + 11, 2, 1); P(x, C.cabelo, ox + 14, oy + 11, 2, 1); // sobrancelhas
      } else {
        P(x, C.cabelo, ox + 6, oy + 9, 12, 8); P(x, G.shade(C.cabelo, -0.3), ox + 6, oy + 16, 12, 1);
        P(x, C.peleS, ox + 5, oy + 12, 1, 3); P(x, C.peleS, ox + 18, oy + 12, 1, 3);
        P(x, C.pele, ox + 9, oy + 17, 6, 1);
      }
      // chapéu de aba larga
      P(x, C.chapeu, ox + 7, oy + 2, 10, 5); P(x, C.chapeu, ox + 8, oy + 1, 8, 1);
      P(x, C.chapeuD, ox + 11, oy + 2, 2, 2);
      P(x, C.faixa, ox + 7, oy + 6, 10, 2);
      P(x, C.chapeu, ox + 1, oy + 8, 22, 2); P(x, C.chapeuD, ox + 2, oy + 9, 20, 1);
      P(x, G.shade(C.chapeu, 0.25), ox + 8, oy + 2, 3, 1);
    } else {
      // ---- perfil (direita) ----
      P(x, C.calca, ox + 8 + legA, oy + 28, 4, 6); P(x, C.calcaD, ox + 12 + legB, oy + 28, 4, 6);
      P(x, C.bota, ox + 8 + legA, oy + 33, 6, 3); P(x, C.bota, ox + 12 + legB, oy + 33, 6, 3);
      P(x, C.botaL, ox + 9 + legA, oy + 33, 5, 1); P(x, C.botaL, ox + 13 + legB, oy + 33, 5, 1);
      // mochila nas costas
      P(x, C.mochila, ox + 3, oy + 17, 5, 10); P(x, C.rolo, ox + 3, oy + 15, 6, 3); P(x, G.shade(C.mochila, -0.25), ox + 3, oy + 25, 5, 2);
      P(x, C.camisa, ox + 7, oy + 18, 10, 10); P(x, C.colete, ox + 7, oy + 18, 3, 9); P(x, C.coleteD, ox + 14, oy + 19, 3, 8);
      P(x, C.cinto, ox + 7, oy + 26, 10, 2);
      P(x, C.bolsa, ox + 14, oy + 25, 4, 4);
      // braço
      if (acao === 0) { P(x, C.camisa, ox + 10 + armA, oy + 19, 3, 5); P(x, C.pele, ox + 10 + armA * 2, oy + 24, 3, 3); }
      else { P(x, C.camisa, ox + 12, oy + 17, 5, 3); P(x, C.pele, ox + 16, oy + 16, 3, 3); }
      // cabeça
      P(x, C.pele, ox + 8, oy + 9, 10, 9); P(x, C.pele, ox + 18, oy + 12, 1, 3); // nariz
      P(x, C.cabelo, ox + 8, oy + 9, 4, 5); P(x, C.peleS, ox + 10, oy + 12, 2, 2); // orelha
      P(x, INK, ox + 15, oy + 12, 2, 2); P(x, '#ffffff', ox + 15, oy + 12);
      P(x, C.cabelo, ox + 14, oy + 11, 3, 1);
      P(x, C.barba, ox + 12, oy + 15, 6, 3); P(x, '#8a4a3a', ox + 16, oy + 16, 2, 1);
      P(x, '#e8907a', ox + 14, oy + 14, 2, 1);
      // chapéu
      P(x, C.chapeu, ox + 8, oy + 2, 10, 5); P(x, C.chapeu, ox + 9, oy + 1, 8, 1); P(x, C.faixa, ox + 8, oy + 6, 10, 2);
      P(x, C.chapeu, ox + 3, oy + 8, 21, 2); P(x, C.chapeuD, ox + 4, oy + 9, 20, 1); P(x, G.shade(C.chapeu, 0.25), ox + 10, oy + 2, 3, 1);
    }
    return (heroCache[k] = outline(c));
  };

  // martelo geológico (desenhado girando na mão)
  G.hammerSprite = (function () {
    let s = null;
    return function () {
      if (s) return s;
      const [c, x] = mk(18, 8);
      P(x, '#8a5a34', 0, 3, 12, 2); P(x, '#5a3a20', 0, 4, 12, 1); P(x, '#2a2a3a', 0, 3, 4, 2); // cabo com empunhadura
      P(x, '#a8b0c0', 11, 0, 4, 8); P(x, '#d8dce8', 11, 0, 1, 8); // cabeça
      P(x, '#a8b0c0', 15, 1, 2, 3); P(x, '#a8b0c0', 17, 2, 1, 1); // ponta de picareta
      P(x, '#7a8090', 11, 6, 4, 2);
      return (s = outline(c));
    };
  })();
  // bateia
  G.bateiaSprite = (function () {
    let s = null;
    return function () {
      if (s) return s;
      const [c, x] = mk(20, 8);
      E(x, '#3a2a1a', 10, 4, 9, 3); E(x, '#6a4a2a', 10, 3, 8, 2); E(x, '#c8a050', 10, 3, 3, 1); P(x, '#ffd23a', 9, 3, 2, 1);
      return (s = outline(c));
    };
  })();

  // =================================================================
  //  CRIATURAS
  // =================================================================
  const mobCache = {};
  G.mobSprite = function (k, frame, extra) {
    const key = k + frame + (extra || '');
    if (mobCache[key]) return mobCache[key];
    let w = 24, hh = 18, fn;
    switch (k) {
      case 'besouro': w = 26; hh = 18; fn = (x) => {
        const l = frame ? 1 : -1;
        for (let i = 0; i < 3; i++) { L(x, '#1a1420', 6, 8 + i * 3, 1, 8 + i * 3 + l * (i % 2 ? 1 : -1)); L(x, '#1a1420', 19, 8 + i * 3, 24, 8 + i * 3 - l * (i % 2 ? 1 : -1)); }
        E(x, '#1e5a6a', 13, 10, 8, 7); E(x, '#2a8a9a', 13, 9, 7, 6); P(x, '#1a1420', 13, 3, 1, 14);
        E(x, '#6af0ff', 10, 7, 2, 2); E(x, '#6af0ff', 16, 7, 2, 2);
        E(x, '#2a2230', 13, 3, 4, 2); P(x, '#ff5a5a', 11, 2, 1, 1); P(x, '#ff5a5a', 15, 2, 1, 1);
      }; break;
      case 'morcego': w = 30; hh = 16; fn = (x) => {
        const up = frame === 0;
        Poly(x, '#4a2a5a', up ? [[15, 8], [2, 1], [5, 6], [1, 9], [8, 10]] : [[15, 7], [3, 14], [6, 10], [2, 8], [9, 6]]);
        Poly(x, '#4a2a5a', up ? [[15, 8], [28, 1], [25, 6], [29, 9], [22, 10]] : [[15, 7], [27, 14], [24, 10], [28, 8], [21, 6]]);
        E(x, '#6a3a7a', 15, 8, 4, 4); P(x, '#6a3a7a', 12, 3, 2, 3); P(x, '#6a3a7a', 17, 3, 2, 3);
        P(x, '#ffe04a', 13, 7, 1, 1); P(x, '#ffe04a', 17, 7, 1, 1); P(x, '#ffffff', 14, 10, 1, 1); P(x, '#ffffff', 16, 10, 1, 1);
      }; break;
      case 'tatu': w = 28; hh = 20; if (extra === 'bola') { w = 22; hh = 22; fn = (x) => {
        E(x, '#6a5a50', 11, 11, 10, 10); for (let i = -2; i <= 2; i++) P(x, '#4a3e38', 11 + i * 4 + (frame % 2) * 2 - 1, 2, 1, 18);
        E(x, '#9a8a78', 8, 7, 3, 2);
      }; } else fn = (x) => {
        const l = frame ? 1 : 0;
        P(x, '#4a3e38', 6, 15 + l, 3, 4); P(x, '#4a3e38', 19, 15 - l + 1, 3, 4);
        E(x, '#6a5a50', 14, 11, 11, 7); for (let i = -2; i <= 2; i++) P(x, '#4a3e38', 14 + i * 4, 4, 1, 12);
        E(x, '#9a8a78', 10, 8, 4, 2);
        E(x, '#a88a78', 25, 13, 3, 3); P(x, '#1a1420', 26, 12, 1, 1); P(x, '#a88a78', 23, 8, 2, 3);
        L(x, '#6a5a50', 3, 13, 0, 16);
      }; break;
      case 'salamandra': w = 30; hh = 14; fn = (x) => {
        const l = frame ? 1 : -1;
        L(x, '#c83a1a', 2, 7, 8, 7 + l); P(x, '#e85a2a', 8, 4, 14, 7); E(x, '#e85a2a', 24, 7, 5, 4);
        P(x, '#a8280e', 9, 10, 12, 1);
        P(x, '#ffe04a', 11, 5, 2, 2); P(x, '#ffe04a', 16, 6, 2, 2); P(x, '#ffe04a', 21, 5, 1, 1);
        P(x, '#c83a1a', 9, 10 + l, 2, 3); P(x, '#c83a1a', 18, 10 - l, 2, 3);
        P(x, '#1a1420', 26, 5, 1, 2); P(x, '#ffd0a0', 27, 9, 2, 1);
      }; break;
      case 'aranha': w = 30; hh = 22; fn = (x) => {
        const l = frame ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          L(x, '#2a3a5a', 11, 11 + i, 2, 6 + i * 4 + l * (i % 2 ? 1 : -1)); L(x, '#2a3a5a', 18, 11 + i, 28, 6 + i * 4 - l * (i % 2 ? 1 : -1));
        }
        E(x, '#3a4a6a', 15, 14, 7, 6); E(x, '#3a4a6a', 15, 8, 4, 3);
        Poly(x, '#60e0ff', [[11, 12], [13, 3], [15, 12]]); Poly(x, '#a0f0ff', [[15, 12], [18, 5], [20, 12]]);
        P(x, '#ff3a6a', 13, 8, 1, 1); P(x, '#ff3a6a', 17, 8, 1, 1); P(x, '#ff3a6a', 14, 7, 1, 1); P(x, '#ff3a6a', 16, 7, 1, 1);
      }; break;
      case 'golem': w = 60; hh = 70; fn = (x) => {
        const l = frame ? 2 : 0;
        P(x, '#b8a47a', 14, 50 + l, 12, 18 - l); P(x, '#b8a47a', 34, 52 - l, 12, 16 + l);
        P(x, '#d8c8a0', 10, 20, 40, 34); P(x, '#b8a47a', 40, 20, 10, 34); P(x, '#f0e4c4', 12, 22, 4, 28);
        for (let y = 26; y < 52; y += 8) P(x, '#9a8a64', 10, y, 40, 1);
        P(x, '#d8c8a0', 0, 22 - l, 10, 26); P(x, '#d8c8a0', 50, 22 + l, 10, 26);
        P(x, '#b8a47a', 0, 44 - l, 12, 10); P(x, '#b8a47a', 48, 44 + l, 12, 10);
        P(x, '#d8c8a0', 18, 4, 24, 18); P(x, '#b8a47a', 36, 4, 6, 18);
        P(x, '#ffd84a', 22, 11, 5, 3); P(x, '#ffd84a', 33, 11, 5, 3);
        P(x, '#fff08a', 26, 32, 8, 2); P(x, '#fff08a', 29, 28, 2, 10);
        Poly(x, '#7affd8', [[27, 2], [30, -2], [33, 2]]);
      }; break;
      case 'pedra': w = 30; hh = 30; fn = (x) => {
        E(x, '#7a7060', 15, 15, 14, 14); E(x, '#9a907c', 12, 12, 10, 10); E(x, '#b8ae98', 9, 8, 4, 3);
        const a = frame * 0.8;
        for (let i = 0; i < 3; i++) { const ang = a + i * 2.1; P(x, '#5a5244', 15 + Math.cos(ang) * 9, 15 + Math.sin(ang) * 9, 3, 3); }
        P(x, '#e8c860', 13, 14, 5, 1); P(x, '#e8c860', 15, 12, 1, 5);
      }; break;
    }
    const [c, x] = mk(w, hh);
    fn(x);
    return (mobCache[key] = outline(c));
  };

  // pré-aquecimento
  G.warmSprites = function () {
    for (let d = 0; d < 3; d++) for (let f = 0; f < 4; f++) for (let a = 0; a < 3; a++) G.heroSprite(d, f, a);
    G.MINERAIS.forEach((m, i) => G.mineralIcon(i));
  };
})();
