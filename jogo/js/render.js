'use strict';
// ==================================================================
//  Renderização: mundo 3/4, luz, partículas, HUD, telas e loop
// ==================================================================
(function () {
  const G = window.G, T = G.T, S = G.S;
  const TS = G.TS, WH = G.WH;
  const { P, E } = G.px;

  let cv, cx;            // tela (resolução nativa)
  let wc, wx;            // mundo (resolução de arte)
  let lc, lx;            // luz (meia resolução de arte)
  let mmC, mmX;          // minimapa (1 px por tile)
  let DW = 0, DH = 0, Z = 2, AW = 0, AH = 0, U = 1, DPR = 1;
  let ox = 0, oy = 0;
  let regions = [];
  const FONT = (px, w) => (w || 'bold') + ' ' + Math.round(px) + 'px "Trebuchet MS", "Segoe UI", Verdana, sans-serif';

  // ---------------- configuração ----------------
  G.initRender = function (canvas) {
    cv = canvas; cx = cv.getContext('2d');
    [wc, wx] = G.mkCanvas(8, 8);
    [lc, lx] = G.mkCanvas(8, 8);
    G.resize();
    window.addEventListener('resize', G.resize);
  };
  G.resize = function (w, h) {
    DPR = Math.min(window.devicePixelRatio || 1, 3);
    DW = Math.round((w || window.innerWidth) * DPR); DH = Math.round((h || window.innerHeight) * DPR);
    cv.width = DW; cv.height = DH;
    if (!w) { cv.style.width = window.innerWidth + 'px'; cv.style.height = window.innerHeight + 'px'; }
    // zoom: ~22 x 13 tiles visíveis, nítido em qualquer resolução (até 4K)
    Z = Math.max(1, Math.min(DW / (TS * 22), DH / (TS * 13)));
    Z = Math.round(Z * 4) / 4;
    AW = Math.ceil(DW / Z); AH = Math.ceil(DH / Z);
    wc.width = AW; wc.height = AH; wx.imageSmoothingEnabled = false;
    lc.width = Math.ceil(AW / 2); lc.height = Math.ceil(AH / 2);
    U = DH / 720;
  };
  G.onNewWorld = function () {
    const N = S.W.N;
    [mmC, mmX] = G.mkCanvas(N, N);
    mmX.fillStyle = '#000'; mmX.fillRect(0, 0, N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (S.W.explored[S.W.id(x, y)]) G.minimapDirty(x, y);
  };
  G.minimapDirty = function (x, y) {
    if (!mmX) return;
    const W = S.W, i = W.id(x, y), t = W.t[i];
    let c;
    if (W.ore[i]) c = G.MINERAIS[W.ore[i] - 1].cor;
    else if (t === T.CASCATA) c = '#8ad8ff';
    else if (t === T.TEMPLO) c = '#e8c860';
    else if (t === T.EMBASAMENTO) c = '#0c0a10';
    else if (G.isWall(t)) c = G.shade(G.ROCHAS[t].face[1], -0.55);
    else if (t === T.AGUA || t === T.FUNDA) c = '#2f8fd0';
    else if (t === T.LAVA) c = '#ff6a1a';
    else c = G.shade(G.BIOMAS[W.b[i]].cor, -0.25);
    mmX.fillStyle = c; mmX.fillRect(x, y, 1, 1);
  };

  // ---------------- coordenadas ----------------
  const sxOf = (x) => Math.round(x * TS - ox);
  const syOf = (y) => Math.round(y * TS - oy);
  G.worldToScreen = (x, y) => ({ x: (x * TS - ox) * Z, y: (y * TS - oy) * Z });
  function updateMouseWorld() {
    const m = S.mouse;
    const ax = m.x / Z + ox, ay = m.y / Z + oy;
    m.wx = ax / TS; m.wy = ay / TS;
    const tx = Math.floor(ax / TS);
    const r1 = Math.floor((ay + WH) / TS);
    const W = S.W;
    m.tx = tx;
    m.ty = W.inb(tx, r1) && G.isWall(W.t[W.id(tx, r1)]) ? r1 : Math.floor(ay / TS);
  }

  // ================================================================
  //  MUNDO
  // ================================================================
  function drawWorld() {
    const W = S.W, t = S.t;
    const shk = S.cam.shake * 6;
    ox = Math.round(S.cam.x * TS - AW / 2 + (Math.random() - 0.5) * shk);
    oy = Math.round(S.cam.y * TS - AH / 2 + (Math.random() - 0.5) * shk);
    updateMouseWorld();
    wx.globalCompositeOperation = 'source-over';
    wx.globalAlpha = 1;
    wx.fillStyle = '#06040a';
    wx.fillRect(0, 0, AW, AH);
    const x0 = Math.max(0, Math.floor(ox / TS) - 1), x1 = Math.min(W.N - 1, Math.ceil((ox + AW) / TS) + 1);
    const y0 = Math.max(0, Math.floor(oy / TS) - 1), y1 = Math.min(W.N - 1, Math.ceil((oy + AH) / TS) + 1);
    const isW = (x, y) => !W.inb(x, y) || G.isWall(W.t[W.id(x, y)]);
    const exp = W.explored;

    // ---- pisos ----
    for (let y = y0; y <= y1 + 1 && y < W.N; y++) for (let x = x0; x <= x1; x++) {
      const i = W.id(x, y);
      if (!exp[i]) continue;
      const tt = W.t[i];
      if (G.isWall(tt)) continue;
      const dx = x * TS - ox, dy = y * TS - oy;
      if (tt === T.AGUA || tt === T.FUNDA || tt === T.LAVA) {
        wx.drawImage(G.liquid(tt === T.AGUA ? 'agua' : tt === T.FUNDA ? 'funda' : 'lava', t + (x * 0.13 + y * 0.07)), dx, dy);
        // margens com espuma
        const land = (xx, yy) => { if (!W.inb(xx, yy)) return false; const q = W.t[W.id(xx, yy)]; return q !== T.AGUA && q !== T.FUNDA && q !== T.LAVA && q !== T.PONTE; };
        const fc = tt === T.LAVA ? '#ffd060' : '#d8f4ff';
        const wob = Math.sin(t * 3 + x + y) > 0 ? 1 : 0;
        if (land(x, y - 1)) { P(wx, fc, dx, dy, TS, 2); P(wx, 'rgba(0,0,0,0.25)', dx, dy + 2, TS, 3); }
        if (land(x, y + 1)) P(wx, fc, dx, dy + TS - 2 - wob, TS, 2);
        if (land(x - 1, y)) P(wx, fc, dx, dy, 2, TS);
        if (land(x + 1, y)) P(wx, fc, dx + TS - 2, dy, 2, TS);
        if (W.ouro[i]) {
          for (let k = 0; k < 4; k++) {
            const s = Math.sin(t * 5 + k * 1.7 + x * 3 + y);
            if (s > 0.5) { const px = dx + 6 + ((k * 11 + x * 7) % 20), py = dy + 6 + ((k * 13 + y * 5) % 20); P(wx, '#fff6b0', px, py, 2, 2); if (s > 0.85) { P(wx, '#ffffff', px - 1, py + 0.5, 4, 1); P(wx, '#ffffff', px + 0.5, py - 1, 1, 4); } }
          }
        }
        // poço da cachoeira: espuma
        if (W.inb(x, y - 1) && W.t[W.id(x, y - 1)] === T.CASCATA) {
          for (let k = 0; k < 10; k++) { const fx = dx + ((k * 7 + Math.floor(t * 20)) % TS), fy = dy + ((k * 5 + Math.floor(t * 31) * 3) % 12); P(wx, '#ffffff', fx, fy, 3, 2); }
        }
      } else {
        wx.drawImage(G.floorTex(tt, x, y), dx, dy);
        if (tt === T.PONTE) { P(wx, '#4a2e18', dx, dy, TS, 2); P(wx, '#4a2e18', dx, dy + TS - 2, TS, 2); }
      }
      // halo de alteração: solo manchado (indício geológico)
      if (W.mancha[i]) {
        const M = G.MINERAIS[W.mancha[i] - 1];
        const mc = M.id === 'hematita' ? '#b0442a' : M.id === 'enxofre' ? '#e8d040' : M.id === 'cassiterita' ? '#8a5a3a' : M.cor;
        wx.globalAlpha = 0.5;
        for (let k = 0; k < 5; k++) { const hx = G.hash(x, y, k), hy = G.hash(y, x, k + 9); E(wx, mc, dx + 4 + hx * 24, dy + 4 + hy * 24, 2 + hx * 4, 1.5 + hy * 2.5); }
        wx.globalAlpha = 1;
      }
      // sombra (oclusão) das paredes
      if (isW(x, y - 1)) { P(wx, 'rgba(0,0,0,0.38)', dx, dy, TS, 3); P(wx, 'rgba(0,0,0,0.22)', dx, dy + 3, TS, 4); P(wx, 'rgba(0,0,0,0.1)', dx, dy + 7, TS, 4); }
      if (isW(x - 1, y)) P(wx, 'rgba(0,0,0,0.22)', dx, dy, 4, TS);
      if (isW(x + 1, y)) P(wx, 'rgba(0,0,0,0.22)', dx + TS - 4, dy, 4, TS);
    }

    // ---- entidades por linha ----
    const rows = new Map();
    const add = (row, o) => { if (!rows.has(row)) rows.set(row, []); rows.get(row).push(o); };
    add(Math.floor(S.p.y), { k: 'p', y: S.p.y });
    for (const m of S.mobs) if (!m.dead && m.x > x0 - 2 && m.x < x1 + 2 && m.y > y0 - 2 && m.y < y1 + 4) add(Math.floor(m.y + (m.k === 'morcego' ? 0.9 : 0)), { k: 'm', m, y: m.y });
    for (const it of S.itens) add(Math.floor(it.y), { k: 'i', it, y: it.y });
    for (const b of S.boulders) add(Math.floor(b.y), { k: 'b', b, y: b.y });

    // ---- linhas: paredes, objetos, entidades ----
    for (let y = y0; y <= Math.min(W.N - 1, y1 + 4); y++) {
      for (let x = x0; x <= x1; x++) {
        const i = W.id(x, y);
        const tt = W.t[i];
        if (!G.isWall(tt)) continue;
        const revealed = S.reveal.get(i) > S.t;
        if (!exp[i] && !revealed) continue;
        const dx = x * TS - ox, dy = y * TS - oy;
        if (!exp[i]) { // anomalia revelada pelo magnetômetro através da rocha
          const M = G.MINERAIS[W.ore[i] - 1];
          if (M) { wx.globalAlpha = 0.55 + 0.35 * Math.sin(S.t * 6 + x + y); wx.drawImage(G.oreTex(W.ore[i] - 1, x, y, false), dx, dy - WH); wx.globalAlpha = 1; }
          continue;
        }
        const R = G.ROCHAS[tt];
        if (tt === T.CASCATA) {
          wx.drawImage(G.liquid('agua', t * 2 + x * 0.3), dx, dy - WH);
          for (let k = 0; k < 6; k++) P(wx, '#d8f4ff', dx + 3 + k * 5, dy - WH + ((Math.floor(t * 50) + k * 9) % (TS - 2)), 1, 3);
        } else {
          wx.drawImage(G.wallTop(tt, x, y), dx, dy - WH);
          if (W.ore[i]) wx.drawImage(G.oreTex(W.ore[i] - 1, x, y, false), dx, dy - WH);
          // bordas iluminadas onde a rocha encontra o vazio
          const rim = G.shade(R.top, 0.35);
          if (!isW(x, y - 1)) P(wx, rim, dx, dy - WH, TS, 2);
          if (!isW(x - 1, y)) P(wx, rim, dx, dy - WH, 2, TS);
          if (!isW(x + 1, y)) P(wx, G.shade(R.top, -0.4), dx + TS - 2, dy - WH, 2, TS);
          // trincas do martelo
          const dmg = 1 - W.hp[i] / (R.hp + (W.ore[i] ? 3 : 0));
          if (dmg > 0.01) {
            const n = Math.ceil(dmg * 5);
            for (let k = 0; k < n; k++) {
              let px = dx + 6 + G.hash(x, y, k) * 20, py = dy - WH + 6 + G.hash(y, x, k) * 18;
              for (let s = 0; s < 6; s++) { P(wx, '#0a060e', px, py); px += G.hash(k, s, x) < 0.5 ? 1 : -1; py += 1; }
            }
            if (dmg > 0.5) P(wx, 'rgba(255,255,255,0.15)', dx, dy - WH, TS, TS);
          }
        }
        // face frontal
        if (!isW(x, y + 1) || (W.t[W.id(x, y + 1)] === T.CASCATA && tt !== T.CASCATA)) {
          const fy = dy + TS - WH;
          if (tt === T.CASCATA) {
            P(wx, '#5ab8e8', dx, fy, TS, WH);
            for (let c = 0; c < TS; c += 2) {
              const off = (Math.floor(t * 70) + Math.floor(G.hash(c, x, 3) * 40)) % (WH + 8);
              P(wx, '#b8ecff', dx + c, fy + off - 8, 2, 5); P(wx, '#2f8fd0', dx + c + 1, fy + ((off + 9) % WH), 1, 3);
            }
            P(wx, '#ffffff', dx, fy + WH - 3, TS, 3);
          } else {
            wx.drawImage(G.wallFace(tt, x, y), dx, fy);
            if (W.ore[i]) wx.drawImage(G.oreTex(W.ore[i] - 1, x, y, true), dx, fy);
            P(wx, G.shade(R.top, 0.15), dx, fy, TS, 1);
          }
        }
      }
      // objetos
      for (let x = x0; x <= x1; x++) {
        const i = W.id(x, y), o = W.obj[i];
        if (!o || !exp[i]) continue;
        drawObj(o, x, y);
      }
      // entidades
      const list = rows.get(y);
      if (list) {
        list.sort((a, b) => a.y - b.y);
        for (const e of list) {
          if (e.k === 'p') drawPlayer();
          else if (e.k === 'm') drawMob(e.m);
          else if (e.k === 'i') drawItem(e.it);
          else if (e.k === 'b') drawBoulder(e.b);
        }
      }
    }

    // pedras caindo (sombra + pedra)
    for (const r of S.pedras) {
      const u = 1 - r.t / r.max, sx = sxOf(r.x), sy = syOf(r.y);
      wx.globalAlpha = 0.25 + u * 0.4; E(wx, '#000000', sx, sy, 4 + u * 10, 2 + u * 5); wx.globalAlpha = 1;
      if (u > 0.5) { const s = G.mobSprite('pedra', 0); const zz = (1 - u) * 2 * 200; wx.drawImage(s, sx - 10, sy - 18 - zz, 20, 20); }
    }
    // telégrafo do golpe do Guardião
    if (S.boss && S.boss.estado === 'carregar') {
      const b = S.boss, u = 1 - b.st;
      wx.globalAlpha = 0.25 + 0.25 * Math.sin(S.t * 30);
      E(wx, '#ff3020', sxOf(b.sx), syOf(b.sy), 2.1 * TS * Math.min(1, u + 0.3), 1.05 * TS * Math.min(1, u + 0.3));
      wx.globalAlpha = 1;
    }
    // partículas normais
    for (const q of S.parts) {
      if (q.glow) continue;
      if (q.ring) {
        const u = 1 - q.life / q.max;
        wx.strokeStyle = 'rgba(255,240,200,' + (1 - u) + ')'; wx.lineWidth = 2;
        wx.beginPath(); wx.ellipse(sxOf(q.x), syOf(q.y), q.r * TS * u, q.r * TS * u * 0.5, 0, 0, 7); wx.stroke();
        continue;
      }
      P(wx, q.c, sxOf(q.x), syOf(q.y) - q.z * TS, q.sz, q.sz);
    }
    // anel do magnetômetro
    if (S.detector && S.detector.t < 1.2) {
      const u = S.detector.t / 1.2;
      wx.strokeStyle = 'rgba(120,240,255,' + (1 - u) + ')'; wx.lineWidth = 2;
      wx.beginPath(); wx.ellipse(sxOf(S.p.x), syOf(S.p.y), u * 9 * TS, u * 9 * TS * 0.6, 0, 0, 7); wx.stroke();
    }
  }

  function shadow(x, y, rx) { wx.globalAlpha = 0.35; E(wx, '#000000', x, y, rx, rx * 0.4); wx.globalAlpha = 1; }

  function drawObj(o, x, y) {
    const spr = G.objSprite(o, S.t);
    const bx = x * TS - ox + TS / 2, by = y * TS - oy + TS - 3;
    if (o.k === 'tocha') {
      wx.drawImage(spr, bx - spr.width / 2, by - spr.height);
      flame(bx, by - spr.height + 2, 1);
      return;
    }
    if (!spr) return;
    const big = spr.height > 40;
    if (big && o.k !== 'selo' && o.k !== 'elevador') shadow(bx, by, spr.width * 0.35);
    let sway = 0;
    if ((o.k === 'arvore' || o.k === 'samambaia' || o.k === 'junco') && G.hash(x, y, 1) > 0.3) sway = Math.sin(S.t * 1.5 + x) * 0.6;
    const dy = o.k === 'vitoria' ? Math.sin(S.t * 2 + x) * 1 : 0;
    if (o.k === 'selo') { wx.drawImage(spr, bx - spr.width / 2, by - spr.height + 6); return; }
    wx.drawImage(spr, Math.round(bx - spr.width / 2 + sway), Math.round(by - spr.height + dy + 2));
    if (o.k === 'braseiro' && o.aceso) flame(bx, by - 26, 1.6);
    if (o.k === 'fumarola' && Math.random() < 0.15) S.parts.push({ x: x + 0.5 + (Math.random() - 0.5) * 0.3, y: y + 0.6, z: 0.1, vx: (Math.random() - 0.5) * 0.2, vy: 0, vz: 0.8, g: -0.3, life: 2.2, max: 2.2, c: Math.random() < 0.5 ? '#d8d0a8' : '#f4e88a', sz: 3 });
    if (o.k === 'elevador' && S.coracao) { // seta piscando
      if (Math.sin(S.t * 8) > 0) { P(wx, '#ffe070', bx - 4, by - 110, 8, 8); P(wx, '#ffe070', bx - 8, by - 104, 16, 4); }
    }
  }
  function flame(x, y, s) {
    const t = S.t * 12;
    const h = (6 + Math.sin(t) * 1.5 + Math.sin(t * 1.7) * 1) * s;
    E(wx, '#ff6a1a', x, y - h * 0.4, 3.5 * s, h * 0.6);
    E(wx, '#ffb030', x, y - h * 0.3, 2.5 * s, h * 0.45);
    E(wx, '#fff0a0', x, y - h * 0.15, 1.2 * s, h * 0.25);
    if (Math.random() < 0.08 * s) S.parts.push({ x: (x + ox) / TS, y: (y + oy) / TS + 0.1, z: 0.1, vx: (Math.random() - 0.5) * 0.4, vy: 0, vz: 1.6, g: -0.5, life: 0.9, max: 0.9, c: '#ffd040', sz: 1, glow: true });
  }

  function drawPlayer() {
    const p = S.p;
    const sx = sxOf(p.x), sy = syOf(p.y);
    if (p.inv > 0 && !S.cine && Math.floor(S.t * 16) % 2 === 0 && S.mode === 'play') return;
    shadow(sx, sy, 8);
    const dirSpr = p.dir === 3 ? 2 : p.dir;
    const moving = p.anim > 0;
    const frame = moving ? Math.floor(p.anim) % 4 : 0;
    const acao = p.swing > 0 ? (p.swing > 0.16 ? 1 : 2) : 0;
    const spr = G.heroSprite(dirSpr, frame, acao);
    const flip = p.dir === 3;
    const dx = Math.round(sx - spr.width / 2), dy = Math.round(sy - spr.height + 3);
    // martelo atrás quando de costas
    const drawHammer = () => {
      if (p.swing <= 0) return;
      const u = 1 - p.swing / 0.3; // 0 → 1
      const ang0 = Math.atan2(p.fy, p.fx);
      const a = ang0 + (-2.0 + u * 2.6) * (p.fx >= 0 ? 1 : -1) * (p.dir === 0 || p.dir === 1 ? 1 : 1);
      const hs = G.hammerSprite();
      wx.save();
      wx.translate(sx + (p.dir === 3 ? -5 : 5), sy - 18);
      wx.rotate(a);
      wx.drawImage(hs, -2, -hs.height / 2);
      wx.restore();
      if (u > 0.45 && u < 0.75) { wx.globalAlpha = 0.5; wx.strokeStyle = '#ffffff'; wx.lineWidth = 1.5; wx.beginPath(); wx.arc(sx, sy - 18, 16, a - 0.9, a); wx.stroke(); wx.globalAlpha = 1; }
    };
    if (p.dir === 1) drawHammer();
    if (flip) { wx.save(); wx.translate(dx + spr.width, dy); wx.scale(-1, 1); wx.drawImage(spr, 0, 0); wx.restore(); }
    else wx.drawImage(spr, dx, dy);
    if (p.dir !== 1) drawHammer();
    if (p.pan > 0) { const b = G.bateiaSprite(); wx.drawImage(b, sx - b.width / 2 + Math.sin(S.t * 10) * 2, sy - 14); }
    // lanterna no cinto
    P(wx, '#ffe48a', sx + (flip ? 5 : -7), sy - 11, 2, 3);
  }

  function drawMob(m) {
    let frame = Math.floor(m.anim * (m.k === 'morcego' ? 8 : 6)) % 2;
    let extra = '';
    if (m.k === 'tatu' && m.estado === 'rolar') { extra = 'bola'; frame = Math.floor(m.anim * 12) % 2; }
    const spr = G.mobSprite(m.k, frame, extra);
    const sx = sxOf(m.x), sy = syOf(m.y);
    shadow(sx, sy, m.k === 'golem' ? 26 : 9);
    let dy = sy - spr.height + 2 - (m.z || 0) * TS;
    if (m.k === 'golem' && m.estado === 'despertar') { const u = 1 - m.st / 2.6; dy += (1 - u) * 50; wx.globalAlpha = Math.min(1, u * 2); }
    if (m.k === 'golem' && m.estado === 'carregar') dy -= 6;
    if (m.flash > 0) wx.filter = 'brightness(3)';
    if (m.face < 0) { wx.save(); wx.translate(Math.round(sx + spr.width / 2), Math.round(dy)); wx.scale(-1, 1); wx.drawImage(spr, 0, 0); wx.restore(); }
    else wx.drawImage(spr, Math.round(sx - spr.width / 2), Math.round(dy));
    wx.filter = 'none'; wx.globalAlpha = 1;
    if (m.k === 'tatu' && m.estado === 'tonto') for (let k = 0; k < 3; k++) { const a = S.t * 6 + k * 2.1; P(wx, '#ffe070', sx + Math.cos(a) * 8, dy - 2 + Math.sin(a) * 3, 2, 2); }
    if (m.k !== 'golem' && m.hp < m.max) { P(wx, '#1a1020', sx - 9, dy - 5, 18, 3); P(wx, '#ff4a5a', sx - 8, dy - 4, 16 * Math.max(0, m.hp / m.max), 1); }
  }
  function drawItem(it) {
    const ic = G.mineralIcon(it.m);
    const sx = sxOf(it.x), sy = syOf(it.y);
    shadow(sx, sy, 5);
    const bob = it.z > 0 ? it.z * TS : Math.sin(S.t * 4 + it.x * 5) * 1.5 + 2;
    wx.drawImage(ic, Math.round(sx - ic.width / 2), Math.round(sy - ic.height - bob));
  }
  function drawBoulder(b) {
    const spr = G.mobSprite('pedra', Math.floor(b.rot) % 4);
    const sx = sxOf(b.x), sy = syOf(b.y);
    shadow(sx, sy, 14);
    wx.drawImage(spr, Math.round(sx - spr.width / 2), Math.round(sy - spr.height + 4));
  }

  // ================================================================
  //  LUZ
  // ================================================================
  function drawLight(amb) {
    const W = S.W, t = S.t;
    const lw = lc.width, lh = lc.height;
    lx.globalCompositeOperation = 'source-over';
    lx.globalAlpha = 1;
    lx.fillStyle = 'rgba(4,2,12,' + amb + ')';
    lx.clearRect(0, 0, lw, lh);
    lx.fillRect(0, 0, lw, lh);
    lx.globalCompositeOperation = 'destination-out';
    const mask = G.lightMask();
    const glows = [];
    const L = (x, y, r, a, c) => {
      const sx = (x * TS - ox) / 2, sy = (y * TS - oy) / 2, rr = (r * TS) / 2;
      if (sx < -rr || sy < -rr || sx > lw + rr || sy > lh + rr) return;
      lx.globalAlpha = a;
      lx.drawImage(mask, sx - rr, sy - rr, rr * 2, rr * 2);
      if (c) glows.push([x, y, r, c, a]);
    };
    // lanterna do geólogo
    const fl = 1 + Math.sin(t * 9) * 0.015 + Math.sin(t * 23) * 0.01;
    if (S.mode !== 'title') { L(S.p.x, S.p.y - 0.4, G.lightRadius() * fl, 1, '#ffd890'); L(S.p.x, S.p.y - 0.4, G.lightRadius() * 0.5, 1); }
    for (const l of W.lights) {
      const i = W.id(Math.floor(l.x), Math.floor(l.y));
      if (!W.explored[i]) continue;
      const f = l.f ? 1 + Math.sin(t * 11 + l.x * 3) * 0.05 * l.f + Math.sin(t * 17 + l.y) * 0.04 * l.f : 1;
      L(l.x, l.y, l.r * f, 0.9, l.c);
    }
    for (const s of W.shafts) if (W.explored[W.id(Math.floor(s.x), Math.floor(s.y))]) L(s.x, s.y, s.r * 2.2, 1, '#cfe8ff');
    for (const m of S.mobs) {
      if (m.dead) continue;
      if (m.k === 'aranha') L(m.x, m.y - 0.3, 1.6, 0.7, '#60e0ff');
      if (m.k === 'salamandra') L(m.x, m.y - 0.2, 1.8, 0.7, '#ff7a2a');
      if (m.k === 'golem') L(m.x, m.y - 1.2, 3, 0.8, '#ffd84a');
    }
    for (const it of S.itens) L(it.x, it.y - 0.3, 1.2, 0.8, G.MINERAIS[it.m].cor);
    for (const q of S.parts) if (q.glow) L(q.x, q.y - q.z, 0.6, 0.6);
    lx.globalAlpha = 1;
    lx.globalCompositeOperation = 'source-over';
    wx.imageSmoothingEnabled = true;
    wx.drawImage(lc, 0, 0, lw * 2, lh * 2);
    wx.imageSmoothingEnabled = false;
    // brilho colorido aditivo
    wx.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c, a] of glows) {
      const g = G.glow(c), sx = x * TS - ox, sy = y * TS - oy, rr = r * TS * 0.55;
      wx.globalAlpha = 0.22 * a;
      wx.drawImage(g, sx - rr, sy - rr, rr * 2, rr * 2);
    }
    // fachos de luz do teto (clarabóias)
    for (const s of W.shafts) {
      if (!W.explored[W.id(Math.floor(s.x), Math.floor(s.y))]) continue;
      const sx = s.x * TS - ox, sy = s.y * TS - oy, r = s.r * TS;
      const gr = wx.createLinearGradient(sx, sy - AH, sx, sy);
      gr.addColorStop(0, 'rgba(200,230,255,0)'); gr.addColorStop(0.6, 'rgba(200,230,255,0.10)'); gr.addColorStop(1, 'rgba(220,240,255,0.22)');
      wx.globalAlpha = 0.8 + Math.sin(t * 0.7 + s.x) * 0.2;
      wx.fillStyle = gr;
      wx.beginPath(); wx.moveTo(sx - r * 0.5 + 60, sy - AH); wx.lineTo(sx + r * 0.3 + 60, sy - AH); wx.lineTo(sx + r, sy); wx.lineTo(sx - r, sy); wx.closePath(); wx.fill();
      for (let k = 0; k < 14; k++) { // poeira dançando
        const px = sx + Math.sin(t * 0.5 + k * 2.3) * r * 0.7, py = sy - ((t * 12 + k * 37) % (r * 2.5));
        wx.globalAlpha = 0.6; P(wx, '#ffffff', px, py, 1, 1);
      }
    }
    // partículas brilhantes
    wx.globalAlpha = 1;
    for (const q of S.parts) if (q.glow) P(wx, q.c, sxOf(q.x), syOf(q.y) - q.z * TS, q.sz, q.sz);
    wx.globalCompositeOperation = 'source-over';
    wx.globalAlpha = 1;
    // vinheta e alerta de fuga
    if (S.coracao && !S.venceu) {
      wx.fillStyle = 'rgba(255,20,30,' + (0.06 + 0.06 * Math.sin(t * 5)) + ')';
      wx.fillRect(0, 0, AW, AH);
    }
  }

  // ================================================================
  //  HUD (resolução nativa)
  // ================================================================
  function txt(s, x, y, size, col, align, base, weight) {
    cx.font = FONT(size * U, weight);
    cx.textAlign = align || 'left';
    cx.textBaseline = base || 'alphabetic';
    cx.lineJoin = 'round';
    cx.lineWidth = Math.max(2, size * U * 0.22);
    cx.strokeStyle = '#120a18';
    cx.strokeText(s, x, y);
    cx.fillStyle = col || '#ffffff';
    cx.fillText(s, x, y);
  }
  function wrap(s, maxW, size) {
    cx.font = FONT(size * U, 'normal');
    const words = s.split(' '), lines = [];
    let cur = '';
    for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (cx.measureText(tst).width > maxW && cur) { lines.push(cur); cur = w; } else cur = tst; }
    if (cur) lines.push(cur);
    return lines;
  }
  function panel(x, y, w, h, alpha) {
    const b = Math.max(2, Math.round(2 * U));
    cx.fillStyle = 'rgba(18,10,26,' + (alpha == null ? 0.86 : alpha) + ')';
    cx.fillRect(x, y, w, h);
    cx.fillStyle = '#e8c07a'; cx.fillRect(x, y, w, b); cx.fillRect(x, y + h - b, w, b); cx.fillRect(x, y, b, h); cx.fillRect(x + w - b, y, b, h);
    cx.fillStyle = '#7a5a30'; cx.fillRect(x + b, y + b, w - 2 * b, b); cx.fillRect(x + b, y + b, b, h - 2 * b);
    cx.fillStyle = '#fff0c0'; [[x, y], [x + w - b * 2, y], [x, y + h - b * 2], [x + w - b * 2, y + h - b * 2]].forEach(([a, c]) => cx.fillRect(a, c, b * 2, b * 2));
  }
  function spr(img, x, y, s, flip) {
    cx.imageSmoothingEnabled = false;
    if (flip) { cx.save(); cx.translate(x + img.width * s, y); cx.scale(-1, 1); cx.drawImage(img, 0, 0, img.width * s, img.height * s); cx.restore(); }
    else cx.drawImage(img, x, y, img.width * s, img.height * s);
  }
  const HEART = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
  function heart(x, y, s, cheio) {
    for (let r = 0; r < HEART.length; r++) for (let c = 0; c < 7; c++) if (HEART[r][c] === '#') {
      cx.fillStyle = cheio ? (r === 1 && c === 1 ? '#ffd0d8' : r > 3 ? '#b0102a' : '#ff3050') : '#3a2030';
      cx.fillRect(x + c * s, y + r * s, s, s);
    }
  }
  function hit(x, y, w, h, fn) { regions.push({ x, y, w, h, fn }); }

  function drawHUD() {
    const pad = 14 * U;
    // vida
    const hs = Math.round(3.2 * U);
    for (let i = 0; i < S.maxHp; i++) heart(pad + i * hs * 8, pad, hs, i < S.hp);
    // valores
    let y = pad + hs * 6 + 22 * U;
    txt('$ ' + S.dinheiro.toLocaleString('pt-BR'), pad, y, 18, '#ffe070');
    const tc = G.objSprite({ k: 'tocha' });
    spr(tc, pad + 120 * U, y - 20 * U, U * 1);
    txt('×' + S.tochas, pad + 132 * U, y, 16, '#ffd090');
    y += 20 * U;
    txt(G.FERRAMENTAS[S.tier].nome + (S.lanterna > 1 ? ' · lente de quartzo' : ''), pad, y, 13, '#c8d0e0', 'left', 'alphabetic', 'normal');
    // objetivos
    y += 14 * U;
    const nJ = S.achados.filter(Boolean).length;
    const obj = [
      ['Registrar jazidas minerais', nJ + '/12', nJ >= 12],
      ['Tábuas rúnicas de Ouralém', S.tabs + '/3', S.tabs >= 3],
      ['Derrotar o Guardião', S.bossMorto ? '✓' : S.boss ? '!' : '', S.bossMorto],
      ['Recuperar o Coração de Ouralém', '', S.coracao],
      ['Fugir pelo elevador', '', S.venceu],
    ];
    const ow = 250 * U, oh = (obj.length * 19 + 30) * U;
    panel(pad - 4 * U, y, ow, oh, 0.6);
    txt('CADERNETA — OBJETIVOS', pad + 6 * U, y + 18 * U, 11, '#e8c07a');
    let atual = obj.findIndex((o) => !o[2]);
    obj.forEach((o, k) => {
      const yy = y + (36 + k * 19) * U;
      const col = o[2] ? '#7affa0' : k === atual ? '#ffffff' : '#8a8098';
      cx.fillStyle = col; cx.fillRect(pad + 6 * U, yy - 9 * U, 8 * U, 8 * U);
      if (!o[2]) { cx.fillStyle = '#18101e'; cx.fillRect(pad + 7.5 * U, yy - 7.5 * U, 5 * U, 5 * U); }
      txt(o[0], pad + 20 * U, yy, 12, col, 'left', 'alphabetic', k === atual ? 'bold' : 'normal');
      if (o[1]) txt(o[1], pad + ow - 16 * U, yy, 12, col, 'right');
    });

    // minimapa
    const ms = 170 * U, mx = DW - ms - pad, my = pad;
    panel(mx - 6 * U, my - 6 * U, ms + 12 * U, ms + 12 * U, 0.9);
    const span = 56;
    cx.save(); cx.beginPath(); cx.rect(mx, my, ms, ms); cx.clip();
    cx.imageSmoothingEnabled = false;
    const k = ms / span;
    cx.drawImage(mmC, mx - (S.p.x - span / 2) * k, my - (S.p.y - span / 2) * k, S.W.N * k, S.W.N * k);
    // marcadores
    const mk = (x, y, c, r) => { cx.fillStyle = c; cx.fillRect(mx + (x - S.p.x + span / 2) * k - r, my + (y - S.p.y + span / 2) * k - r, r * 2, r * 2); };
    for (const br of S.W.braseiros) if (br.aceso) mk(br.x + 0.5, br.y + 0.5, '#ffa040', 2.5 * U);
    for (const tb of S.W.tabuas) if (!tb.pega && S.W.explored[S.W.id(tb.x, tb.y)]) mk(tb.x + 0.5, tb.y + 0.5, '#7affd8', 3 * U);
    mk(S.W.elevador.x + 0.5, S.W.elevador.y + 0.5, '#ffffff', 3 * U);
    if (Math.sin(S.t * 6) > -0.3) mk(S.p.x, S.p.y, '#ff3050', 3 * U);
    cx.restore();
    const bi = G.BIOMAS[S.W.b[S.W.id(Math.floor(S.p.x), Math.floor(S.p.y))]];
    txt(bi.nome, mx + ms / 2, my + ms + 24 * U, 12, bi.cor, 'center');
    txt('[M] mapa', mx + ms / 2, my + ms + 40 * U, 10, '#8a8098', 'center', 'alphabetic', 'normal');

    // barra de ferramentas
    const slots = [
      { ic: 'martelo', k: 'Espaço', n: '' }, { ic: 'tocha', k: 'T', n: S.tochas }, { ic: 'bateia', k: 'E', n: '' },
      { ic: 'detector', k: 'Q', n: '' }, { ic: 'caderneta', k: 'J', n: '' },
    ];
    const sw = 54 * U, sg = 8 * U, tw = slots.length * sw + (slots.length - 1) * sg;
    const sx0 = DW / 2 - tw / 2, sy0 = DH - sw - 18 * U;
    slots.forEach((s, i) => {
      const x = sx0 + i * (sw + sg);
      panel(x, sy0, sw, sw, 0.8);
      const c = x + sw / 2, m = sy0 + sw / 2;
      if (s.ic === 'martelo') { cx.save(); cx.translate(c, m); cx.rotate(-0.7); spr(G.hammerSprite(), -18 * U, -8 * U, 2 * U); cx.restore(); }
      if (s.ic === 'tocha') { spr(G.objSprite({ k: 'tocha' }), c - 5 * U, m - 14 * U, 1.3 * U); cx.fillStyle = '#ffb030'; cx.fillRect(c - 3 * U, m - 20 * U, 6 * U, 7 * U); cx.fillStyle = '#fff0a0'; cx.fillRect(c - 1.5 * U, m - 17 * U, 3 * U, 4 * U); }
      if (s.ic === 'bateia') spr(G.bateiaSprite(), c - 21 * U, m - 9 * U, 2 * U);
      if (s.ic === 'detector') {
        cx.fillStyle = '#3a4a5a'; cx.fillRect(c - 12 * U, m - 8 * U, 24 * U, 18 * U);
        cx.fillStyle = '#9ad8ff'; cx.fillRect(c - 9 * U, m - 5 * U, 18 * U, 9 * U);
        cx.strokeStyle = '#e04040'; cx.lineWidth = 2 * U; cx.beginPath(); cx.moveTo(c, m + 4 * U); cx.lineTo(c + Math.sin(S.t * 3) * 7 * U, m - 4 * U); cx.stroke();
        cx.fillStyle = '#8a8a9a'; cx.fillRect(c + 8 * U, m - 18 * U, 2 * U, 10 * U);
        if (S.detCd > 0) { cx.fillStyle = 'rgba(0,0,0,0.6)'; cx.fillRect(x + 4 * U, sy0 + 4 * U, (sw - 8 * U) * (S.detCd / 3.5), sw - 8 * U); }
      }
      if (s.ic === 'caderneta') { cx.fillStyle = '#6a3e1e'; cx.fillRect(c - 11 * U, m - 14 * U, 22 * U, 28 * U); cx.fillStyle = '#f0e0b0'; cx.fillRect(c - 8 * U, m - 12 * U, 17 * U, 24 * U); cx.fillStyle = '#c03030'; cx.fillRect(c + 4 * U, m - 14 * U, 3 * U, 10 * U); cx.fillStyle = '#8a7a60'; for (let l = 0; l < 4; l++) cx.fillRect(c - 6 * U, m - 7 * U + l * 5 * U, 11 * U, 1 * U); }
      txt(s.k, c, sy0 + sw + 13 * U, 10, '#e8c07a', 'center');
      if (s.n !== '') txt(String(s.n), x + sw - 6 * U, sy0 + sw - 6 * U, 13, '#ffffff', 'right');
      hit(x, sy0, sw, sw, () => { if (s.ic === 'tocha') G.keyPress('t'); if (s.ic === 'detector') G.keyPress('q'); if (s.ic === 'caderneta') G.keyPress('j'); if (s.ic === 'bateia') G.keyPress('e'); });
    });

    // prompt
    if (S.prompt) {
      const s = '[E]  ' + S.prompt;
      cx.font = FONT(15 * U); const w = cx.measureText(s).width + 30 * U;
      panel(DW / 2 - w / 2, sy0 - 48 * U, w, 34 * U, 0.85);
      txt(s, DW / 2, sy0 - 25 * U, 15, '#ffffff', 'center');
    }

    // textos flutuantes
    for (const f of S.floats) {
      const p = G.worldToScreen(f.x, f.y);
      cx.globalAlpha = Math.min(1, 2 - f.t * 1.5);
      txt(f.txt, p.x, p.y - f.t * 40 * U, 13, f.cor, 'center');
      cx.globalAlpha = 1;
    }

    // lupa: dica geológica sob o mouse
    if (S.mouse.active && S.mode === 'play' && !S.lore) {
      const W = S.W, tx = S.mouse.tx, ty = S.mouse.ty;
      if (W.inb(tx, ty) && W.explored[W.id(tx, ty)] && Math.hypot(tx + 0.5 - S.p.x, ty + 0.5 - S.p.y) < 8) {
        const i = W.id(tx, ty), t = W.t[i];
        const lines = [];
        if (G.isWall(t)) {
          const R = G.ROCHAS[t];
          lines.push([R.nome, '#ffe6a0', 'bold']); lines.push([R.tipo, '#c8d0e0', 'normal']);
          if (W.ore[i]) { const M = G.MINERAIS[W.ore[i] - 1]; lines.push(['◆ ' + (S.achados[M.i] ? M.nome : 'Mineral desconhecido') + ' na rocha', M.cor === '#24222a' ? '#c8c8d8' : M.cor, 'bold']); }
          if (R.tier > G.FERRAMENTAS[S.tier].tier && R.tier < 99) lines.push(['Dura demais para seu martelo', '#ff9a8a', 'normal']);
        } else if (W.mancha[i]) {
          const M = G.MINERAIS[W.mancha[i] - 1];
          const cor = { malaquita: 'esverdeado', hematita: 'avermelhado (gossan)', enxofre: 'amarelado', cassiterita: 'castanho' }[M.id] || 'manchado';
          lines.push(['Solo ' + cor, '#ffe6a0', 'bold']); lines.push(['Halo de alteração: há minério na rocha próxima!', '#c8d0e0', 'normal']);
        } else if (W.ouro[i]) { lines.push(['Cascalho do leito com brilho', '#ffe070', 'bold']); lines.push(['Ouro de aluvião — use a bateia [E]', '#c8d0e0', 'normal']); }
        else if (W.obj[i] && G.OBJ[W.obj[i].k]) lines.push([G.OBJ[W.obj[i].k].nome, '#ffe6a0', 'bold']);
        if (lines.length) {
          const px = S.mouse.x + 18 * U, py = S.mouse.y + 10 * U;
          cx.font = FONT(12 * U);
          const w = Math.max(...lines.map((l) => cx.measureText(l[0]).width)) + 20 * U, h = lines.length * 17 * U + 12 * U;
          const qx = Math.min(px, DW - w - 4), qy = Math.min(py, DH - h - 4);
          panel(qx, qy, w, h, 0.92);
          lines.forEach((l, k) => txt(l[0], qx + 10 * U, qy + (20 + k * 17) * U, 12, l[1], 'left', 'alphabetic', l[2]));
        }
      }
    }

    // banner de bioma
    if (S.biomaT < 4.5 && S.bioma >= 0) {
      const a = Math.min(1, S.biomaT * 2, (4.5 - S.biomaT));
      cx.globalAlpha = a;
      const b = G.BIOMAS[S.bioma];
      txt(b.nome, DW / 2, 90 * U, 30, b.cor, 'center');
      txt(b.sub, DW / 2, 116 * U, 15, '#e8e0f0', 'center', 'alphabetic', 'normal');
      cx.globalAlpha = 1;
    }

    // avisos
    S.toasts.forEach((t, k) => {
      const a = Math.min(1, t.t * 4, (t.dur - t.t) * 2);
      cx.globalAlpha = a;
      cx.font = FONT(14 * U);
      const w = cx.measureText(t.txt).width + 28 * U;
      const yy = 140 * U + k * 36 * U;
      panel(DW / 2 - w / 2, yy, w, 28 * U, 0.85);
      txt(t.txt, DW / 2, yy + 19 * U, 14, t.cor, 'center');
      cx.globalAlpha = 1;
    });

    // ficha do mineral descoberto
    if (S.card) {
      const M = G.MINERAIS[S.card.m];
      const u = Math.min(1, S.card.t * 3), out = Math.max(0, S.card.t - 4.5) * 2;
      const w = 300 * U, h = 190 * U, x = DW - pad - w + (1 - G.ease(u)) * (w + 40 * U) + out * (w + 40 * U), y = 270 * U;
      panel(x, y, w, h, 0.94);
      txt('NOVA JAZIDA REGISTRADA', x + w / 2, y + 22 * U, 12, '#e8c07a', 'center');
      spr(G.mineralIcon(M.i), x + 14 * U, y + 34 * U, 4 * U);
      txt(M.nome, x + 92 * U, y + 52 * U, 20, M.cor === '#24222a' ? '#d0d0e0' : M.cor);
      txt(M.formula, x + 92 * U, y + 72 * U, 12, '#ffffff', 'left', 'alphabetic', 'normal');
      txt('Mohs ' + M.mohs + ' · traço ' + M.traco, x + 92 * U, y + 90 * U, 11, '#c8d0e0', 'left', 'alphabetic', 'normal');
      const ls = wrap(M.amb, w - 28 * U, 11);
      ls.slice(0, 4).forEach((l, k) => txt(l, x + 14 * U, y + (114 + k * 16) * U, 11, '#e8e0f0', 'left', 'alphabetic', 'normal'));
    }

    // barra do chefe
    if (S.boss && !S.boss.dead) {
      const w = 420 * U, x = DW / 2 - w / 2, y = 52 * U;
      txt('GUARDIÃO DE OURALÉM', DW / 2, y - 8 * U, 16, '#ffd84a', 'center');
      panel(x, y, w, 20 * U, 0.9);
      cx.fillStyle = '#ff3a3a'; cx.fillRect(x + 5 * U, y + 5 * U, (w - 10 * U) * Math.max(0, S.boss.hp / S.boss.max), 10 * U);
    }
    // fuga
    if (S.coracao && !S.venceu) {
      const tt = Math.max(0, S.fuga);
      txt('DESABAMENTO! ' + Math.floor(tt / 60) + ':' + String(Math.floor(tt % 60)).padStart(2, '0'), DW / 2, 40 * U, 24, Math.sin(S.t * 8) > 0 ? '#ff5050' : '#ffe070', 'center');
      arrowTo(S.W.elevador.x + 0.5, S.W.elevador.y + 0.5, '#ffe070', 'ELEVADOR');
    }
    // seta do magnetômetro
    if (S.detector && S.detector.alvo && S.detector.t < 4) {
      cx.globalAlpha = Math.min(1, 4 - S.detector.t);
      arrowTo(S.detector.alvo.x, S.detector.alvo.y, '#8af0ff', 'anomalia ' + Math.round(S.detector.forca * 100) + '%');
      cx.globalAlpha = 1;
    }
    // dica de controles
    if (S.tempo < 25 && !S.auto) {
      cx.globalAlpha = Math.min(1, (25 - S.tempo) / 2);
      txt('WASD mover · Espaço/clique martelar · E interagir · T/botão direito tocha · Q magnetômetro · J caderneta · M mapa · Esc pausa', DW / 2, sy0 - 62 * U - (S.prompt ? 40 * U : 0), 12, '#e8e0f0', 'center', 'alphabetic', 'normal');
      cx.globalAlpha = 1;
    }
    // lore
    if (S.lore) {
      const w = Math.min(DW - 80 * U, 720 * U), ls = wrap(S.lore.txt, w - 50 * U, 15), h = (ls.length * 22 + 56) * U;
      const x = DW / 2 - w / 2, y = DH / 2 - h / 2;
      cx.fillStyle = '#e8d8b0'; cx.fillRect(x, y, w, h);
      cx.fillStyle = '#c8b088'; cx.fillRect(x, y, w, 5 * U); cx.fillRect(x, y + h - 5 * U, w, 5 * U);
      cx.strokeStyle = '#6a4a2a'; cx.lineWidth = 3 * U; cx.strokeRect(x, y, w, h);
      cx.font = FONT(15 * U, 'italic'); cx.fillStyle = '#3a2414'; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
      ls.forEach((l, k) => cx.fillText(l, x + 25 * U, y + (32 + k * 22) * U));
      cx.font = FONT(11 * U); cx.fillStyle = '#7a5a3a'; cx.textAlign = 'right';
      cx.fillText('[Enter] continuar', x + w - 16 * U, y + h - 12 * U);
    }
  }
  function arrowTo(wxp, wyp, col, label) {
    const p = G.worldToScreen(S.p.x, S.p.y - 0.6), q = G.worldToScreen(wxp, wyp);
    const a = Math.atan2(q.y - p.y, q.x - p.x), d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < 80 * U) return;
    const r = 70 * U, x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
    cx.save(); cx.translate(x, y); cx.rotate(a);
    cx.fillStyle = col; cx.strokeStyle = '#120a18'; cx.lineWidth = 3 * U;
    cx.beginPath(); cx.moveTo(14 * U, 0); cx.lineTo(-8 * U, -10 * U); cx.lineTo(-3 * U, 0); cx.lineTo(-8 * U, 10 * U); cx.closePath(); cx.stroke(); cx.fill();
    cx.restore();
    txt(label, x, y + 26 * U, 11, col, 'center');
  }

  // ---------------- telas ----------------
  function dim(a) { cx.fillStyle = 'rgba(8,4,14,' + a + ')'; cx.fillRect(0, 0, DW, DH); }

  function drawLogo(cxp, cyp, sc) {
    txt('JONAS PEDREIRA', cxp, cyp - 62 * sc * U, 22 * sc, '#e8c07a', 'center');
    txt('e o Reino Perdido de', cxp, cyp - 34 * sc * U, 18 * sc, '#f0e6d0', 'center', 'alphabetic', 'italic');
    cx.font = FONT(86 * U * sc);
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    const y = cyp + 50 * sc * U;
    cx.lineJoin = 'round';
    cx.lineWidth = 14 * U * sc; cx.strokeStyle = '#1a0e14'; cx.strokeText('OURALÉM', cxp, y);
    cx.lineWidth = 6 * U * sc; cx.strokeStyle = '#7a4a10'; cx.strokeText('OURALÉM', cxp, y);
    const g = cx.createLinearGradient(0, y - 70 * U * sc, 0, y);
    g.addColorStop(0, '#fff6c0'); g.addColorStop(0.45, '#ffd23a'); g.addColorStop(0.5, '#e89a10'); g.addColorStop(1, '#ffcf5a');
    cx.fillStyle = g; cx.fillText('OURALÉM', cxp, y);
    // brilho que passa
    const sh = ((S.t * 0.4) % 2) - 0.5;
    cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.5;
    cx.fillStyle = '#ffffff';
    cx.beginPath(); cx.rect(cxp - 260 * U * sc + sh * 520 * U * sc, y - 80 * U * sc, 18 * U * sc, 90 * U * sc); cx.clip();
    cx.fillText('OURALÉM', cxp, y); cx.restore();
    // gemas ladeando
    [-1, 1].forEach((s, k) => spr(G.mineralIcon([G.MIN.esmeralda, G.MIN.rubi][k]), cxp + s * 230 * U * sc - 24 * U * sc, y - 56 * U * sc, 3 * U * sc));
    txt('Um jogo de exploração geológica', cxp, y + 34 * U * sc, 16 * sc, '#c8e0ff', 'center', 'alphabetic', 'normal');
  }

  function drawTitle() {
    dim(0.35);
    const g = cx.createRadialGradient(DW / 2, DH / 2, DH * 0.2, DW / 2, DH / 2, DH * 0.9);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.75)');
    cx.fillStyle = g; cx.fillRect(0, 0, DW, DH);
    drawLogo(DW / 2, DH * 0.34, 1);
    // herói grande
    const hs = Math.round(5 * U);
    const hero = G.heroSprite(0, Math.floor(S.t * 2) % 2 ? 0 : 0, 0);
    const hx = DW / 2 - hero.width * hs / 2, hy = DH * 0.52;
    const gl = G.glow('#ffd890');
    cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.5;
    cx.drawImage(gl, DW / 2 - 140 * U, hy - 40 * U, 280 * U, 280 * U);
    cx.globalCompositeOperation = 'source-over'; cx.globalAlpha = 1;
    spr(hero, hx, hy + Math.sin(S.t * 2) * 3 * U, hs);
    if (Math.sin(S.t * 3) > -0.4) txt('Clique ou pressione ENTER para descer à caverna', DW / 2, DH * 0.88, 18, '#ffffff', 'center');
    txt('Mundo gerado proceduralmente · semente ' + S.seed, DW / 2, DH - 16 * U, 11, '#8a8098', 'center', 'alphabetic', 'normal');
    hit(0, 0, DW, DH, () => G.comecar());
  }

  function drawIntro() {
    dim(0.92);
    const lines = [
      'Diário de campo — dia 1.',
      'Mapeando uma mina abandonada, encontrei um poço que não constava em nenhuma planta.',
      'Lá embaixo, iluminada por cogumelos e cristais, existe uma cidade inteira esculpida em mármore: Ouralém.',
      'Os antigos reis-geólogos liam a história da Terra nas rochas. Guardaram suas riquezas em jazidas',
      'que só um olhar treinado encontra: solos manchados, veios, geodos, chaminés de kimberlito...',
      'Minha missão: descrever as rochas, registrar as jazidas, achar as três Tábuas Rúnicas',
      'e recuperar o lendário Coração de Ouralém. — Jonas Pedreira, geólogo',
    ];
    const n = Math.floor(S.intro * 1.3);
    lines.slice(0, n + 1).forEach((l, k) => {
      const a = Math.min(1, S.intro * 1.3 - k);
      cx.globalAlpha = Math.max(0, a);
      txt(l, DW / 2, DH * 0.25 + k * 34 * U, k === 0 ? 20 : 16, k === 0 ? '#e8c07a' : '#f0e6d0', 'center', 'alphabetic', k === 0 ? 'bold' : 'normal');
    });
    cx.globalAlpha = 1;
    spr(G.heroSprite(2, Math.floor(S.t * 8) % 4, 0), DW / 2 - 70 * U, DH * 0.62, 3.5 * U);
    if (S.intro > 2) txt('[Enter] começar a exploração', DW / 2, DH * 0.9, 16, Math.sin(S.t * 3) > 0 ? '#ffffff' : '#e8c07a', 'center');
    hit(0, 0, DW, DH, () => { S.mode = 'play'; });
  }

  function drawJournal() {
    dim(0.7);
    const w = Math.min(DW - 40 * U, 980 * U), h = Math.min(DH - 40 * U, 600 * U), x = DW / 2 - w / 2, y = DH / 2 - h / 2;
    // caderneta de campo (capa de couro + páginas)
    cx.fillStyle = '#5a3418'; cx.fillRect(x - 10 * U, y - 10 * U, w + 20 * U, h + 20 * U);
    cx.fillStyle = '#efe2bf'; cx.fillRect(x, y, w, h);
    cx.fillStyle = '#d8c8a0'; cx.fillRect(x + w / 2 - 2 * U, y, 4 * U, h);
    cx.strokeStyle = 'rgba(120,150,200,0.25)'; cx.lineWidth = 1;
    for (let yy = y + 60 * U; yy < y + h; yy += 22 * U) { cx.beginPath(); cx.moveTo(x, yy); cx.lineTo(x + w, yy); cx.stroke(); }
    const ink = (s, xx, yy, size, col, al, wt) => { cx.font = FONT(size * U, wt || 'normal'); cx.fillStyle = col || '#2a1a10'; cx.textAlign = al || 'left'; cx.textBaseline = 'alphabetic'; cx.fillText(s, xx, yy); };
    // abas
    ['Minerais e jazidas', 'Rochas descritas'].forEach((s, k) => {
      const tx = x + 20 * U + k * 200 * U;
      cx.fillStyle = S.tela.aba === k ? '#c8a060' : '#a8804a'; cx.fillRect(tx, y - 34 * U, 190 * U, 28 * U);
      ink(s, tx + 95 * U, y - 14 * U, 14, '#2a1a10', 'center', 'bold');
      hit(tx, y - 34 * U, 190 * U, 28 * U, () => { S.tela.aba = k; S.tela.sel = 0; });
    });
    ink('CADERNETA DE CAMPO — J. Pedreira', x + 24 * U, y + 36 * U, 16, '#5a3418', 'left', 'bold');
    const lx0 = x + 24 * U, rw = w / 2 - 48 * U, rx = x + w / 2 + 24 * U;
    if (S.tela.aba === 0) {
      const nJ = S.achados.filter(Boolean).length;
      ink(nJ + ' de 12 jazidas registradas', x + w - 24 * U, y + 36 * U, 12, '#5a3418', 'right');
      G.MINERAIS.forEach((M, k) => {
        const yy = y + (60 + k * 22) * U;
        if (k === S.tela.sel) { cx.fillStyle = 'rgba(200,150,60,0.35)'; cx.fillRect(lx0 - 6 * U, yy, rw + 12 * U, 22 * U); }
        const ok = S.achados[k];
        if (ok) spr(G.mineralIcon(k), lx0, yy + 2 * U, 1.1 * U);
        ink(ok ? M.nome : '? ? ? ? ?', lx0 + 26 * U, yy + 16 * U, 13, ok ? '#2a1a10' : '#9a8a70', 'left', ok ? 'bold' : 'normal');
        ink(ok ? '×' + S.inv[k] : '', lx0 + rw, yy + 16 * U, 12, '#5a3418', 'right');
        hit(lx0 - 6 * U, yy, rw + 12 * U, 22 * U, () => { S.tela.sel = k; });
      });
      const M = G.MINERAIS[S.tela.sel], ok = S.achados[S.tela.sel];
      if (ok) {
        spr(G.mineralIcon(M.i), rx, y + 50 * U, 5 * U);
        ink(M.nome, rx + 96 * U, y + 80 * U, 24, '#2a1a10', 'left', 'bold');
        ink(M.formula, rx + 96 * U, y + 104 * U, 13, '#5a3418');
        const rows = [['Dureza (Mohs)', M.mohs], ['Traço', M.traco], ['Brilho', M.brilho], ['Sistema cristalino', M.sistema], ['Rocha hospedeira', M.hosp], ['Uso', M.uso]];
        rows.forEach(([a, b], k) => { ink(a, rx, y + (154 + k * 22) * U, 12, '#7a5a3a', 'left', 'bold'); ink(b, rx + 140 * U, y + (154 + k * 22) * U, 12, '#2a1a10'); });
        ink('Ambiente de formação', rx, y + 300 * U, 12, '#7a5a3a', 'left', 'bold');
        wrap(M.amb, rw, 12).forEach((l, k) => ink(l, rx, y + (322 + k * 20) * U, 12, '#2a1a10'));
        ink('Valor por amostra: $ ' + M.valor, rx, y + h - 30 * U, 12, '#5a3418', 'left', 'bold');
      } else {
        ink('Mineral ainda não encontrado.', rx, y + 90 * U, 15, '#7a5a3a', 'left', 'bold');
        ink('Dica de campo:', rx, y + 130 * U, 12, '#7a5a3a', 'left', 'bold');
        wrap('Procure em: ' + M.hosp.toLowerCase() + '. Use o magnetômetro [Q] para detectar anomalias e a lupa (passe o mouse) para identificar as rochas.', rw, 12).forEach((l, k) => ink(l, rx, y + (152 + k * 20) * U, 12, '#2a1a10'));
      }
    } else {
      const ids = Object.keys(G.ROCHAS).map(Number);
      ids.forEach((t, k) => {
        const R = G.ROCHAS[t], yy = y + (60 + k * 22) * U, ok = S.rochas[t] || t === T.EMBASAMENTO || t === T.TEMPLO || t === T.CASCATA;
        if (k === S.tela.sel) { cx.fillStyle = 'rgba(200,150,60,0.35)'; cx.fillRect(lx0 - 6 * U, yy, rw + 12 * U, 22 * U); }
        cx.imageSmoothingEnabled = false;
        if (ok && t !== T.CASCATA) cx.drawImage(G.wallFace(t, 0, 0), lx0, yy + 4 * U, 20 * U, 14 * U);
        ink(ok ? R.nome : '? ? ? ? ?', lx0 + 28 * U, yy + 16 * U, 13, ok ? '#2a1a10' : '#9a8a70', 'left', ok ? 'bold' : 'normal');
        hit(lx0 - 6 * U, yy, rw + 12 * U, 22 * U, () => { S.tela.sel = k; });
      });
      const t = ids[Math.min(S.tela.sel, ids.length - 1)], R = G.ROCHAS[t];
      const ok = S.rochas[t] || t === T.EMBASAMENTO || t === T.TEMPLO || t === T.CASCATA;
      if (ok) {
        cx.imageSmoothingEnabled = false;
        if (t !== T.CASCATA) { cx.drawImage(G.wallTop(t, 0, 0), rx, y + 50 * U, 96 * U, 96 * U); cx.drawImage(G.wallFace(t, 0, 0), rx, y + 146 * U, 96 * U, 48 * U); }
        ink(R.nome, rx + 112 * U, y + 80 * U, 22, '#2a1a10', 'left', 'bold');
        ink(R.tipo, rx + 112 * U, y + 104 * U, 13, '#5a3418');
        ink('Dureza p/ martelo: ' + (R.tier >= 99 ? '—' : R.tier), rx + 112 * U, y + 126 * U, 12, '#7a5a3a', 'left', 'bold');
        wrap(R.desc, rw, 13).forEach((l, k) => ink(l, rx, y + (226 + k * 22) * U, 13, '#2a1a10'));
      } else ink('Escave esta rocha para descrevê-la.', rx, y + 90 * U, 14, '#7a5a3a', 'left', 'bold');
    }
    txt('↑↓ selecionar · ←→ trocar aba · J/Esc fechar', DW / 2, y + h + 32 * U, 12, '#e8e0f0', 'center', 'alphabetic', 'normal');
  }

  function drawCraft() {
    dim(0.65);
    const w = Math.min(DW - 40 * U, 760 * U), h = (G.RECEITAS.length * 92 + 80) * U, x = DW / 2 - w / 2, y = DH / 2 - h / 2;
    panel(x, y, w, h, 0.95);
    txt('BANCADA DE CAMPO', x + w / 2, y + 34 * U, 20, '#e8c07a', 'center');
    G.RECEITAS.forEach((r, k) => {
      const yy = y + (56 + k * 92) * U, disp = r.ok();
      if (k === S.tela.sel) { cx.fillStyle = 'rgba(232,192,122,0.18)'; cx.fillRect(x + 12 * U, yy, w - 24 * U, 86 * U); }
      txt((k + 1) + '. ' + r.nome, x + 24 * U, yy + 24 * U, 16, disp ? '#ffffff' : '#7a7088');
      if (!disp) txt('✓ feito', x + w - 24 * U, yy + 24 * U, 13, '#7affa0', 'right');
      wrap(r.desc, w - 48 * U, 12).forEach((l, j) => txt(l, x + 24 * U, yy + (44 + j * 16) * U, 12, '#c8c0d8', 'left', 'alphabetic', 'normal'));
      let rx = x + 24 * U;
      for (const [m, n] of Object.entries(r.req)) {
        const i = G.MIN[m], tem = S.inv[i];
        spr(G.mineralIcon(i), rx, yy + 62 * U, 1.2 * U);
        txt(tem + '/' + n, rx + 24 * U, yy + 77 * U, 12, tem >= n ? '#7affa0' : '#ff8a8a');
        rx += 80 * U;
      }
      hit(x + 12 * U, yy, w - 24 * U, 86 * U, () => { if (S.tela.sel === k) G.fabricar(k); S.tela.sel = k; });
    });
    txt('Clique/Enter para fabricar · Esc fechar', DW / 2, y + h + 28 * U, 12, '#e8e0f0', 'center', 'alphabetic', 'normal');
  }

  function drawMap() {
    dim(0.8);
    const s = Math.min(DW, DH) * 0.82, x = DW / 2 - s / 2, y = DH / 2 - s / 2 + 10 * U;
    panel(x - 10 * U, y - 10 * U, s + 20 * U, s + 20 * U, 0.95);
    cx.imageSmoothingEnabled = false;
    cx.drawImage(mmC, x, y, s, s);
    const k = s / S.W.N;
    const mk = (xx, yy, c, r, label) => { cx.fillStyle = c; cx.fillRect(x + xx * k - r, y + yy * k - r, r * 2, r * 2); if (label) txt(label, x + xx * k, y + yy * k - r - 4 * U, 11, c, 'center'); };
    for (const br of S.W.braseiros) if (br.aceso) mk(br.x + 0.5, br.y + 0.5, '#ffa040', 4 * U);
    for (const tb of S.W.tabuas) if (!tb.pega && S.W.explored[S.W.id(tb.x, tb.y)]) mk(tb.x + 0.5, tb.y + 0.5, '#7affd8', 5 * U, 'Tábua');
    mk(S.W.elevador.x + 0.5, S.W.elevador.y + 0.5, '#ffffff', 5 * U, 'Acampamento');
    if (S.W.explored[S.W.id(S.W.porta.x, S.W.porta.y)]) mk(S.W.porta.x + 0.5, S.W.porta.y - 3, '#ffd84a', 5 * U, 'Santuário');
    mk(S.p.x, S.p.y, Math.sin(S.t * 8) > 0 ? '#ff3050' : '#ffffff', 5 * U);
    txt('MAPA GEOLÓGICO DE CAMPO', DW / 2, y - 22 * U, 18, '#e8c07a', 'center');
    txt('Cores das rochas e minerais conforme descritos · M/Esc fechar', DW / 2, y + s + 30 * U, 12, '#e8e0f0', 'center', 'alphabetic', 'normal');
  }

  function drawPause() {
    dim(0.7);
    const w = 560 * U, h = 380 * U, x = DW / 2 - w / 2, y = DH / 2 - h / 2;
    panel(x, y, w, h, 0.95);
    txt('PAUSA', DW / 2, y + 40 * U, 26, '#e8c07a', 'center');
    const c = [['WASD / setas', 'mover'], ['Espaço / clique esquerdo', 'martelo geológico (segure)'], ['E', 'interagir · bateia na água com brilho'],
      ['T / clique direito', 'colocar tocha'], ['Q', 'magnetômetro (anomalias minerais)'], ['Mouse sobre rocha', 'lupa: identifica rocha e minério'],
      ['J / Tab', 'caderneta de campo'], ['M', 'mapa'], ['K', 'som: ' + (G.audio.on ? 'ligado' : 'desligado')], ['Esc', 'voltar ao jogo']];
    c.forEach(([a, b], k) => { txt(a, x + 40 * U, y + (84 + k * 27) * U, 14, '#ffe6a0'); txt(b, x + 250 * U, y + (84 + k * 27) * U, 14, '#e8e0f0', 'left', 'alphabetic', 'normal'); });
  }

  function drawDead() {
    const a = Math.min(0.85, S.deadT * 0.6);
    cx.fillStyle = 'rgba(60,0,10,' + a + ')'; cx.fillRect(0, 0, DW, DH);
    txt('Você desmaiou...', DW / 2, DH / 2, 34, '#ffb0b0', 'center');
    txt('Um bom geólogo nunca explora sozinho sem voltar ao acampamento.', DW / 2, DH / 2 + 34 * U, 14, '#ffe0e0', 'center', 'alphabetic', 'normal');
  }

  function drawWin() {
    const a = Math.min(1, S.winT * 0.6);
    cx.fillStyle = 'rgba(255,240,200,' + a * 0.92 + ')'; cx.fillRect(0, 0, DW, DH);
    cx.globalAlpha = a;
    drawLogo(DW / 2, DH * 0.2, 0.7);
    const nJ = S.achados.filter(Boolean).length, nR = Object.keys(S.rochas).length;
    const rank = nJ >= 12 && S.dinheiro > 3000 ? 'Geólogo Lendário' : nJ >= 9 ? 'Geólogo Sênior' : nJ >= 6 ? 'Geólogo de Campo' : 'Estagiário de Geologia';
    const ink = (s, y, size, col, wt) => { cx.font = FONT(size * U, wt || 'bold'); cx.fillStyle = col; cx.textAlign = 'center'; cx.fillText(s, DW / 2, y); };
    ink('Você escapou com o Coração de Ouralém!', DH * 0.42, 26, '#5a2a10');
    const tt = Math.floor(S.tempo);
    const linhas = ['Tempo de expedição: ' + Math.floor(tt / 60) + ' min ' + (tt % 60) + ' s', 'Jazidas registradas: ' + nJ + ' de 12', 'Rochas descritas: ' + nR, 'Valor coletado: $ ' + S.dinheiro.toLocaleString('pt-BR'), 'Desmaios: ' + S.mortes];
    linhas.forEach((l, k) => ink(l, DH * 0.5 + k * 30 * U, 17, '#3a2414', 'normal'));
    ink('Classificação: ' + rank, DH * 0.5 + 170 * U, 24, '#a0400a');
    if (S.winT > 3) ink('[Enter] nova expedição (novo mundo)', DH * 0.92, 15, '#5a3418');
    cx.globalAlpha = 1;
  }

  // ================================================================
  //  QUADRO
  // ================================================================
  G.render = function () {
    regions = [];
    const titulo = S.mode === 'title' || S.mode === 'intro';
    drawWorld();
    drawLight(titulo ? 0.8 : S.cine && S.cine.amb != null ? S.cine.amb : 0.93);
    cx.imageSmoothingEnabled = false;
    cx.drawImage(wc, 0, 0, AW * Z, AH * Z);
    if (S.cine && S.cine.post) S.cine.post(cx, DW, DH, U, { txt, panel, spr, drawLogo, wrap });
    if (S.mode === 'title') { drawTitle(); return; }
    if (S.mode === 'intro') { drawIntro(); return; }
    if (S.hud && !(S.cine && S.cine.semHud)) drawHUD();
    if (S.mode === 'journal') drawJournal();
    if (S.mode === 'craft') drawCraft();
    if (S.mode === 'map') drawMap();
    if (S.mode === 'pause') drawPause();
    if (S.mode === 'dead') drawDead();
    if (S.mode === 'win') drawWin();
    if (G.touch && G.touch.on) G.drawTouch(cx, DW, DH, U, txt);
  };
  G.ui = { txt: (...a) => txt(...a), panel: (...a) => panel(...a), spr: (...a) => spr(...a), get U() { return U; }, get DW() { return DW; }, get DH() { return DH; }, drawLogo: (...a) => drawLogo(...a) };

  G.clickRegions = function (mx, my) {
    for (let i = regions.length - 1; i >= 0; i--) {
      const r = regions[i];
      if (mx >= r.x && my >= r.y && mx < r.x + r.w && my < r.y + r.h) { r.fn(); G.audio.sfx('ui'); return true; }
    }
    return false;
  };
  G.getDPR = () => DPR;
})();
