'use strict';
// ==================================================================
//  Lógica: estado, controles, geologia de campo, inimigos, missões
// ==================================================================
(function () {
  const G = window.G, T = G.T, B = G.B;
  const S = (G.S = {});

  const FERRAMENTAS = [
    null,
    { nome: 'Martelo geológico', poder: 2, tier: 1, dano: 2 },
    { nome: 'Martelo de bronze', poder: 3.6, tier: 2, dano: 3 },
    { nome: 'Martelo de aço', poder: 6, tier: 3, dano: 5 },
  ];
  G.FERRAMENTAS = FERRAMENTAS;

  G.RECEITAS = [
    { id: 'tochas', nome: '4 Tochas', desc: 'Carvão + madeira dos caixotes. Luz permanente na caverna.', req: { carvao: 2 }, ok: () => true,
      fazer: () => { S.tochas += 4; } },
    { id: 'lente', nome: 'Lanterna com lente de quartzo', desc: 'Lente de quartzo polido: a lanterna ilumina muito mais longe.', req: { quartzo: 5, carvao: 2 },
      ok: () => S.lanterna < 2, fazer: () => { S.lanterna = 2; } },
    { id: 'bronze', nome: 'Martelo de bronze', desc: 'Bronze = cobre (malaquita) + estanho (cassiterita). Quebra basalto, pegmatito e kimberlito.',
      req: { malaquita: 6, cassiterita: 3 }, ok: () => S.tier < 2, fazer: () => { S.tier = 2; } },
    { id: 'aco', nome: 'Martelo de aço', desc: 'Ferro da hematita + carbono do carvão = aço. Escava muito mais rápido.',
      req: { hematita: 8, carvao: 4 }, ok: () => S.tier === 2, fazer: () => { S.tier = 3; } },
    { id: 'kit', nome: 'Kit de primeiros socorros', desc: '+1 coração máximo. Todo geólogo de campo leva um.',
      req: { quartzo: 3, malaquita: 2, enxofre: 1 }, ok: () => S.maxHp < 7, fazer: () => { S.maxHp++; S.hp = S.maxHp; } },
  ];

  const LORE = [
    'Tábua da Caldeira: "Quando o fogo da terra esfriou, suas bolhas guardaram violetas." — os reis sabiam que geodos de ametista nascem no basalto.',
    'Tábua dos Cristais: "A pedra azul veio do fundo do mundo trazendo estrelas." — o kimberlito trouxe diamantes de 150 km de profundidade.',
    'Tábua das Águas: "O rio peneira o ouro que a montanha perde." — o ouro de aluvião se concentra no leito, rio abaixo dos veios.',
  ];

  // ---------------- novo jogo ----------------
  G.newGame = function (seed) {
    const W = (S.W = G.genWorld(seed || 20261207));
    Object.assign(S, {
      mode: 'title', t: 0, seed: W.seed,
      p: { x: W.start.x, y: W.start.y, vx: 0, vy: 0, dir: 0, fx: 0, fy: 1, anim: 0, swing: 0, swingHit: false, inv: 0, pan: 0, panTile: -1, kb: { x: 0, y: 0 }, stepT: 0 },
      hp: 5, maxHp: 5, tier: 1, lanterna: 1, tochas: 6, dinheiro: 0,
      inv: new Array(G.MINERAIS.length).fill(0), achados: new Array(G.MINERAIS.length).fill(false),
      rochas: {}, tabs: 0, coracao: false, fuga: 0, venceu: false, mortes: 0,
      checkpoint: { x: W.start.x, y: W.start.y + 1 },
      mobs: [], itens: [], parts: [], floats: [], toasts: [], card: null, pedras: [], boulders: [],
      boss: null, bossMorto: false, detector: null, detCd: 0, reveal: new Map(),
      cam: { x: W.start.x, y: W.start.y, shake: 0 }, hud: true, bioma: -1, biomaT: 0,
      mouse: { x: 0, y: 0, wx: 0, wy: 0, down: false, rdown: false, active: false, moved: 0 },
      tela: { sel: 0, aba: 0 }, prompt: '', tempo: 0, auto: null, cine: null, intro: 0,
    });
    for (const s of W.spawns) S.mobs.push(G.makeMob(s.k, s.x, s.y));
    G.revealAround(S.p.x, S.p.y, 6);
    if (G.onNewWorld) G.onNewWorld();
    return S;
  };

  // ---------------- consultas do mapa ----------------
  const N = () => S.W.N;
  G.tileAt = (x, y) => { const W = S.W; x = Math.floor(x); y = Math.floor(y); return W.inb(x, y) ? W.t[W.id(x, y)] : T.EMBASAMENTO; };
  G.blocked = function (x, y, flying) {
    const W = S.W;
    x = Math.floor(x); y = Math.floor(y);
    if (!W.inb(x, y)) return true;
    const i = W.id(x, y), t = W.t[i];
    if (G.isWall(t)) return true;
    if (flying) return false;
    if (t === T.FUNDA || t === T.LAVA) return true;
    const o = W.obj[i];
    if (o && G.OBJ[o.k] && G.OBJ[o.k].block && !(o.k === 'selo' && o.aberto)) return true;
    return false;
  };
  function collide(e, nx, ny, rx, ryT, ryB, flying) {
    return G.blocked(nx - rx, ny - ryT, flying) || G.blocked(nx + rx, ny - ryT, flying) ||
      G.blocked(nx - rx, ny + ryB, flying) || G.blocked(nx + rx, ny + ryB, flying);
  }
  G.moveEnt = function (e, dx, dy, rx, ryT, ryB, flying) {
    let hitX = false, hitY = false;
    if (dx) { if (!collide(e, e.x + dx, e.y, rx, ryT, ryB, flying)) e.x += dx; else hitX = true; }
    if (dy) { if (!collide(e, e.x, e.y + dy, rx, ryT, ryB, flying)) e.y += dy; else hitY = true; }
    return hitX || hitY;
  };

  G.revealAround = function (px, py, r) {
    const W = S.W;
    const x0 = Math.max(0, Math.floor(px - r)), x1 = Math.min(W.N - 1, Math.ceil(px + r));
    const y0 = Math.max(0, Math.floor(py - r)), y1 = Math.min(W.N - 1, Math.ceil(py + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = W.id(x, y);
      if (!W.explored[i] && (x + 0.5 - px) ** 2 + (y + 0.5 - py) ** 2 < r * r) { W.explored[i] = 1; if (G.minimapDirty) G.minimapDirty(x, y); }
    }
  };

  G.lightRadius = () => (S.lanterna >= 2 ? 6.6 : 4.8) + (S.coracao ? 0.6 : 0);

  // ---------------- partículas e textos ----------------
  G.burst = function (x, y, cols, n, spd, life, opts) {
    opts = opts || {};
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * (spd || 3);
      S.parts.push({
        x, y, z: opts.z != null ? opts.z : 0.3, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: (opts.up || 3) * (0.5 + Math.random()),
        g: opts.g != null ? opts.g : 14, life: (life || 0.6) * (0.6 + Math.random() * 0.6), max: life || 0.6,
        c: cols[Math.floor(Math.random() * cols.length)], sz: opts.sz || (Math.random() < 0.3 ? 2 : 1), glow: opts.glow,
      });
    }
  };
  G.float = (x, y, txt, cor) => S.floats.push({ x, y, txt, cor: cor || '#ffffff', t: 0 });
  G.toast = function (txt, cor, dur) {
    if (S.toasts.length && S.toasts[S.toasts.length - 1].txt === txt) { S.toasts[S.toasts.length - 1].t = 0; return; }
    S.toasts.push({ txt, cor: cor || '#ffe6a0', t: 0, dur: dur || 3.2 });
    if (S.toasts.length > 4) S.toasts.shift();
  };

  // ---------------- itens ----------------
  G.dropItem = function (x, y, m, n) {
    for (let k = 0; k < (n || 1); k++) {
      const a = Math.random() * Math.PI * 2;
      S.itens.push({ x, y, z: 0.4, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, vz: 4 + Math.random() * 2, m, t: 0 });
    }
  };
  function pegar(it) {
    const M = G.MINERAIS[it.m];
    S.inv[it.m]++;
    S.dinheiro += M.valor;
    G.audio.sfx('pickup', it.m);
    G.float(S.p.x, S.p.y - 1.2, '+1 ' + M.nome, M.cor === '#24222a' ? '#bfc0d0' : M.cor);
    if (!S.achados[it.m]) {
      S.achados[it.m] = true;
      S.card = { m: it.m, t: 0 };
      S.dinheiro += M.valor * 10;
      G.audio.sfx('discover');
      G.toast('Nova jazida registrada na caderneta: ' + M.nome + '!', '#ffe070', 4);
    }
  }

  // ---------------- mineração / golpe ----------------
  function alvoGolpe() {
    const p = S.p;
    if (S.mouse.active) {
      const tx = S.mouse.tx, ty = S.mouse.ty;
      if (Math.hypot(tx + 0.5 - p.x, ty + 0.5 - (p.y - 0.2)) < 2.1) return { tx, ty, px: S.mouse.wx, py: S.mouse.wy };
    }
    const px = p.x + p.fx * 0.85, py = p.y - 0.15 + p.fy * 0.85;
    return { tx: Math.floor(px), ty: Math.floor(py), px, py };
  }
  G.alvoGolpe = alvoGolpe;

  function golpe() {
    const p = S.p, W = S.W, F = FERRAMENTAS[S.tier];
    const a = alvoGolpe();
    // 1) criaturas
    let acertou = false;
    for (const m of S.mobs) {
      if (m.dead) continue;
      const d = Math.hypot(m.x - a.px, m.y - a.py), dp = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < 0.95 || (dp < 1.3 && (m.x - p.x) * p.fx + (m.y - p.y) * p.fy > 0)) {
        G.hurtMob(m, F.dano, p.fx, p.fy);
        acertou = true;
      }
    }
    if (acertou) return;
    if (!W.inb(a.tx, a.ty)) return;
    const i = W.id(a.tx, a.ty), t = W.t[i];
    // 2) paredes de rocha
    if (G.isWall(t)) {
      const R = G.ROCHAS[t];
      const cx = a.tx + 0.5, cy = a.ty + 0.8;
      if (R.tier > F.tier) {
        G.audio.sfx('clank');
        G.burst(cx, cy, ['#ffffff', '#ffe080'], 5, 2, 0.3, { glow: true });
        S.cam.shake = Math.max(S.cam.shake, 0.08);
        if (R.tier >= 99) G.toast(R.nome + ': ' + (t === T.CASCATA ? 'não dá para escavar uma cachoeira!' : 'impenetrável.'), '#ffb0a0');
        else G.toast(R.nome + ' é dura demais (dureza ' + R.tier + '). Fabrique um ' + FERRAMENTAS[R.tier].nome.toLowerCase() + ' na bancada.', '#ffb0a0');
        return;
      }
      W.hp[i] -= F.poder;
      G.audio.sfx('hit');
      G.burst(cx, cy, R.face, 6, 2.5, 0.5, { up: 2 });
      if (W.ore[i]) G.burst(cx, cy, [G.MINERAIS[W.ore[i] - 1].cor, G.MINERAIS[W.ore[i] - 1].cor2], 3, 2, 0.5, { glow: true });
      S.cam.shake = Math.max(S.cam.shake, 0.05);
      if (W.hp[i] <= 0) G.quebrarParede(a.tx, a.ty);
      return;
    }
    // 3) objetos quebráveis
    const o = W.obj[i];
    if (o && o.hp) {
      o.hp -= F.poder;
      G.audio.sfx('hit');
      G.burst(a.tx + 0.5, a.ty + 0.7, ['#c8b088', '#8a6a48', '#ffffff'], 5, 2, 0.4);
      if (o.hp <= 0) {
        W.obj[i] = null;
        G.audio.sfx('break');
        G.burst(a.tx + 0.5, a.ty + 0.7, ['#c8b088', '#8a6a48', '#6a5a50'], 14, 3, 0.6);
        if (o.k === 'caixote') { S.tochas += 2; G.float(a.tx + 0.5, a.ty, '+2 tochas', '#ffd080'); }
        if (o.k === 'cristal') G.dropItem(a.tx + 0.5, a.ty + 0.5, G.MIN.quartzo, 2);
        W.rebuildLights();
      }
    }
  }

  G.quebrarParede = function (tx, ty) {
    const W = S.W, i = W.id(tx, ty), t = W.t[i], R = G.ROCHAS[t];
    const b = W.b[i];
    const piso = (b === B.ACAMP || b === B.FLORESTA || b === B.SELVA) ? T.TERRA : b === B.VULCAO ? T.CINZA : T.PEDRA;
    W.t[i] = piso;
    G.audio.sfx('break');
    G.burst(tx + 0.5, ty + 0.7, R.face, 16, 3.5, 0.7, { up: 4 });
    S.cam.shake = Math.max(S.cam.shake, 0.12);
    if (!S.rochas[t]) {
      S.rochas[t] = true;
      G.toast('Rocha descrita: ' + R.nome + ' — ' + R.tipo + '.', '#c8e0ff', 3.5);
    }
    if (W.ore[i]) {
      const m = W.ore[i] - 1;
      W.ore[i] = 0;
      const n = m === G.MIN.diamante ? 1 : m === G.MIN.carvao || m === G.MIN.hematita ? 2 + Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2);
      G.dropItem(tx + 0.5, ty + 0.6, m, n);
    }
    if (G.minimapDirty) G.minimapDirty(tx, ty);
  };

  G.hurtMob = function (m, dmg, kx, ky) {
    if (m.k === 'golem' && m.estado === 'despertar') return;
    if (m.k === 'tatu' && m.estado === 'tonto') dmg *= 2;
    m.hp -= dmg; m.flash = 0.15;
    const kb = m.k === 'golem' ? 0.5 : 4;
    m.kbx = (kx || 0) * kb; m.kby = (ky || 0) * kb;
    G.audio.sfx('mobhit');
    G.float(m.x, m.y - 1, '-' + dmg, '#ffffff');
    G.burst(m.x, m.y, ['#ffffff', '#ffd0a0'], 5, 2.5, 0.3);
    if (m.hp <= 0) {
      m.dead = true;
      G.audio.sfx('mobdie');
      G.burst(m.x, m.y, ['#ffffff', '#c8c0e0', '#8a80a0'], 18, 3, 0.7);
      if (m.k === 'golem') G.bossDerrotado();
      else if (Math.random() < 0.5) {
        const drop = { besouro: 'quartzo', tatu: 'hematita', salamandra: 'enxofre', aranha: 'ametista', morcego: 'carvao' }[m.k];
        if (drop) G.dropItem(m.x, m.y, G.MIN[drop], 1);
      }
    }
  };

  G.ferir = function (dmg, fx, fy) {
    if (S.p.inv > 0 || S.mode !== 'play') return;
    S.hp -= dmg; S.p.inv = 1.1;
    S.p.kb.x = (fx || 0) * 7; S.p.kb.y = (fy || 0) * 7;
    S.cam.shake = Math.max(S.cam.shake, 0.25);
    G.audio.sfx('hurt');
    G.burst(S.p.x, S.p.y - 0.4, ['#ff4a5a', '#ffffff'], 8, 2.5, 0.4);
    if (S.hp <= 0) { S.hp = 0; S.mode = 'dead'; S.deadT = 0; S.mortes++; }
  };

  // ---------------- criaturas ----------------
  const MOBDEF = {
    besouro: { hp: 4, spd: 1.6, dmg: 1, aggro: 5.5, r: 0.3 },
    tatu: { hp: 6, spd: 1.2, dmg: 2, aggro: 6, r: 0.32 },
    morcego: { hp: 3, spd: 3, dmg: 1, aggro: 6, r: 0.3, fly: true },
    salamandra: { hp: 5, spd: 2.4, dmg: 1, aggro: 6, r: 0.3 },
    aranha: { hp: 6, spd: 2.2, dmg: 1, aggro: 6, r: 0.32 },
    golem: { hp: 46, spd: 1.25, dmg: 2, aggro: 30, r: 0.7 },
  };
  G.makeMob = (k, x, y) => ({ k, x, y, hx: x, hy: y, hp: MOBDEF[k].hp, max: MOBDEF[k].hp, estado: 'vagar', t: Math.random() * 3, tx: x, ty: y, kbx: 0, kby: 0, flash: 0, cd: 0, anim: Math.random() * 3, face: 1, z: 0 });

  function updMob(m, dt) {
    const D = MOBDEF[m.k], p = S.p;
    if (m.dead) return;
    m.t += dt; m.cd -= dt; m.flash -= dt; m.anim += dt;
    const dx = p.x - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy) || 0.001;
    // empurrão
    if (Math.abs(m.kbx) + Math.abs(m.kby) > 0.05) {
      G.moveEnt(m, m.kbx * dt, m.kby * dt, D.r, 0.2, 0.3, D.fly);
      m.kbx *= Math.pow(0.002, dt); m.kby *= Math.pow(0.002, dt);
    }
    if (d > 26 && m.k !== 'golem') return; // longe: dorme
    let mvx = 0, mvy = 0, spd = D.spd;
    const ver = d < D.aggro && S.mode === 'play';
    switch (m.k) {
      case 'morcego': {
        m.z = 1 + Math.sin(m.t * 3) * 0.3;
        if (ver && m.cd <= 0) { mvx = dx / d; mvy = dy / d; spd = 3.4; if (d < 0.6) { G.ferir(D.dmg, dx / d, dy / d); m.cd = 2; } }
        else { const a = m.t * 1.3; m.tx = m.hx + Math.cos(a) * 2.5; m.ty = m.hy + Math.sin(a * 2) * 1.5; const ex = m.tx - m.x, ey = m.ty - m.y, el = Math.hypot(ex, ey) || 1; mvx = ex / el; mvy = ey / el; spd = m.cd > 0 ? 3 : 2; }
        break;
      }
      case 'tatu': {
        if (m.estado === 'rolar') {
          mvx = m.rx; mvy = m.ry; spd = 7.5; m.rt -= dt;
          if (d < 0.7) { G.ferir(D.dmg, m.rx, m.ry); }
          if (m.rt <= 0) { m.estado = 'tonto'; m.st = 1.3; }
        } else if (m.estado === 'tonto') {
          m.st -= dt; if (m.st <= 0) m.estado = 'vagar';
        } else if (ver && m.cd <= 0) {
          m.estado = 'rolar'; m.rx = dx / d; m.ry = dy / d; m.rt = 1.4; m.cd = 3.5;
          G.audio.sfx('rumble');
        } else if (m.t > 2) { m.t = 0; m.tx = m.hx + (Math.random() - 0.5) * 6; m.ty = m.hy + (Math.random() - 0.5) * 6; }
        if (m.estado === 'vagar') { const ex = m.tx - m.x, ey = m.ty - m.y, el = Math.hypot(ex, ey); if (el > 0.3) { mvx = ex / el; mvy = ey / el; } }
        break;
      }
      case 'golem': return updBoss(m, dt, dx, dy, d);
      default: {
        if (ver) {
          mvx = dx / d; mvy = dy / d;
          if (m.k === 'aranha' && d < 2.6 && m.cd <= 0) { m.salto = 0.3; m.cd = 2; m.lx = mvx; m.ly = mvy; }
          if (m.salto > 0) { m.salto -= dt; mvx = m.lx; mvy = m.ly; spd = 8; m.z = Math.sin((0.3 - m.salto) / 0.3 * Math.PI) * 0.6; } else m.z = 0;
          if (d < 0.65) G.ferir(D.dmg, mvx, mvy);
        } else {
          if (m.t > 2.5) { m.t = 0; m.tx = m.hx + (Math.random() - 0.5) * 5; m.ty = m.hy + (Math.random() - 0.5) * 5; }
          const ex = m.tx - m.x, ey = m.ty - m.y, el = Math.hypot(ex, ey);
          if (el > 0.3) { mvx = ex / el * 0.5; mvy = ey / el * 0.5; }
        }
      }
    }
    if (mvx || mvy) {
      if (Math.abs(mvx) > 0.1) m.face = mvx > 0 ? 1 : -1;
      const hit = G.moveEnt(m, mvx * spd * dt, mvy * spd * dt, D.r, 0.2, 0.3, D.fly);
      if (hit && m.k === 'tatu' && m.estado === 'rolar') { m.estado = 'tonto'; m.st = 1.5; S.cam.shake = 0.2; G.audio.sfx('slam'); G.burst(m.x, m.y, ['#c8b088', '#ffffff'], 10, 3, 0.5); }
      if (hit && m.estado === 'vagar') m.t = 3;
    }
  }

  // ---------------- chefe: Guardião de Ouralém ----------------
  G.despertarBoss = function () {
    const W = S.W, C = W.cidade;
    const b = G.makeMob('golem', C.x + 0.5, W.templo.y1 + 6.5);
    b.estado = 'despertar'; b.st = 2.6;
    S.mobs.push(b); S.boss = b;
    G.audio.sfx('roar'); G.audio.mood = 'tensa';
    S.cam.shake = 0.6;
    G.toast('O Guardião de Ouralém despertou!', '#ff9a7a', 4);
  };
  function updBoss(m, dt, dx, dy, d) {
    const D = MOBDEF.golem;
    const fase2 = m.hp < m.max / 2;
    if (m.estado === 'despertar') { m.st -= dt; S.cam.shake = Math.max(S.cam.shake, 0.15); if (m.st <= 0) { m.estado = 'andar'; m.t = 0; } return; }
    if (m.estado === 'andar') {
      const spd = D.spd * (fase2 ? 1.45 : 1);
      G.moveEnt(m, dx / d * spd * dt, dy / d * spd * dt, 0.6, 0.3, 0.4);
      if (Math.abs(dx) > 0.1) m.face = dx > 0 ? 1 : -1;
      if (d < 2.4 && m.cd <= 0) { m.estado = 'carregar'; m.st = fase2 ? 0.7 : 0.95; m.sx = S.p.x; m.sy = S.p.y; }
      if (m.t > (fase2 ? 5 : 7.5)) { m.t = 0; for (let k = 0; k < (fase2 ? 7 : 4); k++) G.pedraCai(S.p.x + (Math.random() - 0.5) * 5, S.p.y + (Math.random() - 0.5) * 4, 0.9 + Math.random() * 0.6); G.audio.sfx('roar'); }
      if (d < 0.9) G.ferir(D.dmg, dx / d, dy / d);
    } else if (m.estado === 'carregar') {
      m.st -= dt;
      if (m.st <= 0) {
        m.estado = 'andar'; m.cd = fase2 ? 1.2 : 1.8;
        G.audio.sfx('slam'); S.cam.shake = 0.5;
        G.burst(m.sx, m.sy, ['#d8c8a0', '#ffffff', '#ffd84a'], 30, 5, 0.7);
        S.parts.push({ ring: true, x: m.sx, y: m.sy, life: 0.4, max: 0.4, r: 2.2 });
        if (Math.hypot(S.p.x - m.sx, S.p.y - m.sy) < 2.1) G.ferir(2, S.p.x - m.sx, S.p.y - m.sy);
      }
    }
  }
  G.bossDerrotado = function () {
    S.bossMorto = true; S.boss = null;
    S.W.selo.aberto = true;
    S.W.rebuildLights();
    G.audio.mood = 'calma';
    S.cam.shake = 0.8;
    G.toast('O Guardião caiu. O Portal Rúnico se abriu!', '#ffe070', 5);
    for (let k = 0; k < 4; k++) G.dropItem(S.W.cidade.x + 0.5, S.W.templo.y1 + 5, G.MIN.rubi, 1);
    G.dropItem(S.W.cidade.x + 0.5, S.W.templo.y1 + 5, G.MIN.esmeralda, 2);
  };

  // ---------------- pedras que caem ----------------
  G.pedraCai = function (x, y, delay) {
    if (G.blocked(x, y)) return;
    S.pedras.push({ x, y, t: delay || 1, max: delay || 1 });
  };
  function updPedras(dt) {
    for (const r of S.pedras) {
      r.t -= dt;
      if (r.t <= 0 && !r.done) {
        r.done = true;
        G.audio.sfx('rockfall');
        G.burst(r.x, r.y, ['#8a8070', '#b8ae98', '#5a5244'], 12, 3, 0.6);
        S.cam.shake = Math.max(S.cam.shake, 0.18);
        if (Math.hypot(S.p.x - r.x, S.p.y - r.y) < 0.75) G.ferir(1, S.p.x - r.x, S.p.y - r.y);
      }
    }
    S.pedras = S.pedras.filter((r) => !r.done);
  }

  // ---------------- pedra rolante (armadilha) ----------------
  function updArmadilhas(dt) {
    const W = S.W, p = S.p;
    for (const tr of W.traps) {
      if (!tr.ativa) continue;
      if (Math.floor(p.x) === tr.px && Math.floor(p.y) === tr.py) {
        tr.ativa = false;
        const o = W.obj[W.id(tr.px, tr.py)]; if (o) o.on = true;
        S.boulders.push({ x: tr.sx + 0.5, y: tr.sy + 0.5, dx: tr.dx, dy: tr.dy, spd: 0, rot: 0 });
        G.audio.sfx('rumble'); G.audio.sfx('rumble');
        S.cam.shake = 0.5;
        G.toast('CLIQUE! Uma placa de pressão... PEDRA ROLANDO! Desvie entre as colunas!', '#ffb070', 4);
      }
    }
    for (const b of S.boulders) {
      if (b.parou) continue;
      b.spd = Math.min(6.2, b.spd + dt * 5);
      const nx = b.x + b.dx * b.spd * dt, ny = b.y + b.dy * b.spd * dt;
      b.rot += b.spd * dt * 2;
      S.cam.shake = Math.max(S.cam.shake, 0.06 * Math.max(0, 1 - Math.hypot(p.x - b.x, p.y - b.y) / 10) + 0.02);
      if (G.blocked(nx + b.dx * 0.45, ny + b.dy * 0.45)) {
        b.parou = true;
        G.audio.sfx('slam'); S.cam.shake = 0.5;
        G.burst(b.x, b.y, ['#8a8070', '#b8ae98', '#ffffff'], 30, 5, 0.8);
        continue;
      }
      b.x = nx; b.y = ny;
      if (Math.random() < 0.3) G.burst(b.x, b.y + 0.3, ['#c8b088', '#a8906a'], 1, 1, 0.5, { up: 1 });
      if (Math.hypot(p.x - b.x, p.y - b.y) < 0.85) G.ferir(2, (p.x - b.x) * 2 + b.dx, (p.y - b.y) * 2 + b.dy);
      for (const m of S.mobs) if (!m.dead && Math.hypot(m.x - b.x, m.y - b.y) < 0.85) G.hurtMob(m, 10, b.dx, b.dy);
    }
    S.boulders = S.boulders.filter((b) => !b.parou);
  }

  // ---------------- interação (E) ----------------
  G.interativo = function () {
    const W = S.W, p = S.p;
    let best = null, bd = 1.6;
    const cx = Math.floor(p.x), cy = Math.floor(p.y);
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      if (!W.inb(x, y)) continue;
      const o = W.obj[W.id(x, y)];
      if (!o) continue;
      const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (d > bd) continue;
      let txt = null;
      switch (o.k) {
        case 'bau': if (!o.aberto) txt = 'Abrir baú'; break;
        case 'braseiro': txt = o.aceso ? 'Descansar (recupera vida, salva o ponto)' : 'Acender braseiro antigo'; break;
        case 'bancada': txt = 'Bancada de campo — fabricar'; break;
        case 'tabua': if (!o.pega) txt = 'Pegar a Tábua Rúnica'; break;
        case 'selo': if (!o.aberto) txt = S.tabs < 3 ? 'Portal Rúnico (' + S.tabs + '/3 tábuas)' : S.boss ? '' : 'Encaixar as 3 tábuas'; break;
        case 'altar': if (o.coracao) txt = 'Pegar o Coração de Ouralém'; break;
        case 'elevador': txt = S.coracao ? 'SUBIR! Sair da caverna' : 'Elevador para a superfície'; break;
        case 'estatua': txt = 'Ler inscrição'; break;
      }
      if (txt) { best = { o, txt, d }; bd = d; }
    }
    // bateia: água com brilho de ouro
    const i = W.id(cx, cy);
    if (W.ouro[i] && (!best || best.d > 0.7)) best = { bateia: i, txt: 'Bateia — concentrar ouro de aluvião' };
    return best;
  };

  function interagir() {
    const it = G.interativo();
    if (!it) return;
    const W = S.W;
    if (it.bateia != null) {
      if (S.p.pan <= 0) { S.p.pan = 1.6; S.p.panTile = it.bateia; G.audio.sfx('pan'); }
      return;
    }
    const o = it.o;
    switch (o.k) {
      case 'bau': {
        o.aberto = true; G.audio.sfx('chest');
        const b = W.b[W.id(o.x, o.y)];
        const pool = {
          [B.CIDADE]: ['rubi', 'esmeralda', 'ouro', 'quartzo'], [B.FLORESTA]: ['malaquita', 'carvao', 'quartzo'],
          [B.SELVA]: ['cassiterita', 'hematita', 'carvao'], [B.CACHOEIRAS]: ['ouro', 'turmalina', 'quartzo'],
          [B.VULCAO]: ['enxofre', 'ametista'], [B.CRISTAIS]: ['ametista', 'quartzo', 'esmeralda'], [B.ACAMP]: ['carvao'],
        }[b] || ['quartzo'];
        for (let k = 0; k < 3; k++) G.dropItem(o.x + 0.5, o.y + 0.6, G.MIN[pool[Math.floor(Math.random() * pool.length)]], 1);
        S.tochas += 2; G.float(o.x + 0.5, o.y - 0.5, '+2 tochas', '#ffd080');
        G.burst(o.x + 0.5, o.y + 0.5, ['#ffe080', '#ffffff'], 16, 2.5, 0.6, { glow: true });
        break;
      }
      case 'braseiro':
        if (!o.aceso) { o.aceso = true; W.rebuildLights(); G.audio.sfx('fire'); G.toast('Braseiro aceso. Ponto de retorno salvo.', '#ffc070'); G.burst(o.x + 0.5, o.y + 0.2, ['#ffd040', '#ff7a2a'], 20, 2, 0.8, { glow: true, g: -2 }); }
        S.hp = S.maxHp; S.checkpoint = { x: o.x + 0.5, y: o.y + 1.5 };
        G.float(o.x + 0.5, o.y - 0.8, 'Vida restaurada', '#ff8aa0');
        break;
      case 'bancada': S.mode = 'craft'; S.tela.sel = 0; G.audio.sfx('ui'); break;
      case 'tabua':
        o.pega = true; S.tabs++; W.rebuildLights();
        G.audio.sfx('discover');
        G.toast('Tábua Rúnica ' + S.tabs + '/3 obtida!', '#7affd8', 4);
        S.lore = { txt: LORE[o.n], t: 0 };
        if (S.tabs === 3) G.toast('Leve as 3 tábuas ao Portal Rúnico, no Santuário de Ouralém.', '#ffe070', 6);
        break;
      case 'selo':
        if (S.tabs < 3) { G.toast('O portal tem três encaixes vazios. Faltam ' + (3 - S.tabs) + ' tábua(s).', '#ffd0a0'); break; }
        if (!S.boss && !S.bossMorto) { o.tabs = 3; G.despertarBoss(); }
        break;
      case 'altar':
        o.coracao = false; S.coracao = true; W.rebuildLights();
        S.fuga = 150; G.audio.mood = 'tensa'; G.audio.sfx('rumble'); G.audio.sfx('discover');
        S.dinheiro += 1000;
        S.cam.shake = 1;
        G.toast('Você pegou o Coração de Ouralém! A caverna está DESABANDO!', '#ff6a6a', 5);
        G.toast('Corra até o elevador do acampamento!', '#ffe070', 6);
        break;
      case 'elevador':
        if (S.coracao) { S.mode = 'win'; S.venceu = true; S.winT = 0; G.audio.sfx('win'); G.audio.mood = 'calma'; }
        else G.toast('Ainda há segredos lá embaixo... o Coração de Ouralém espera.', '#ffe6a0');
        break;
      case 'estatua':
        S.lore = { txt: 'Inscrição: "Nós, reis-geólogos, lemos a história da Terra nas pedras. Quem trouxer as três tábuas despertará o guardião do Coração."', t: 0 };
        break;
    }
  }

  function colocarTocha() {
    if (S.tochas <= 0) { G.toast('Sem tochas. Fabrique na bancada com carvão.', '#ffb0a0'); return; }
    const W = S.W, a = alvoGolpe();
    let tx = a.tx, ty = a.ty;
    const ok = (x, y) => W.inb(x, y) && G.isFloorWalk(W.t[W.id(x, y)]) && W.t[W.id(x, y)] !== T.AGUA && !W.obj[W.id(x, y)];
    if (!ok(tx, ty)) { tx = Math.floor(S.p.x); ty = Math.floor(S.p.y); }
    if (!ok(tx, ty)) return;
    W.obj[W.id(tx, ty)] = { k: 'tocha', x: tx, y: ty };
    S.tochas--;
    W.rebuildLights();
    G.audio.sfx('torch');
    G.burst(tx + 0.5, ty + 0.2, ['#ffd040', '#ff7a2a'], 8, 1.5, 0.5, { glow: true, g: -3 });
  }

  // ---------------- magnetômetro / cintilômetro ----------------
  function detector() {
    if (S.detCd > 0) return;
    S.detCd = 3.5;
    const W = S.W, p = S.p;
    let best = null, bd = 32, bestAny = null, bda = 32;
    const r = 30;
    for (let y = Math.max(0, Math.floor(p.y - r)); y < Math.min(W.N, p.y + r); y++)
      for (let x = Math.max(0, Math.floor(p.x - r)); x < Math.min(W.N, p.x + r); x++) {
        const o = W.ore[W.id(x, y)];
        if (!o) continue;
        const d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (!S.achados[o - 1] && d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5, m: o - 1 }; }
        if (d < bda) { bda = d; bestAny = { x: x + 0.5, y: y + 0.5, m: o - 1 }; }
        if (d < 9) S.reveal.set(W.id(x, y), S.t + 7);
      }
    // ouro de aluvião também conta
    const alvo = best || bestAny;
    const dd = alvo ? Math.hypot(alvo.x - p.x, alvo.y - p.y) : 99;
    const forca = alvo ? G.clamp(1 - dd / 32, 0, 1) : 0;
    S.detector = { t: 0, alvo, forca, novo: !!best };
    G.audio.sfx('ping', forca);
    if (!alvo) G.toast('Magnetômetro: nenhuma anomalia num raio de 30 m.', '#c8e0ff');
    else G.toast('Anomalia ' + (forca > 0.7 ? 'FORTE' : forca > 0.4 ? 'moderada' : 'fraca') + (best ? ' — mineral ainda não registrado!' : '') + ' (' + Math.round(dd) + ' m)', '#a8f0ff');
  }

  // ---------------- entrada ----------------
  const keys = (G.keys = {});
  G.onKey = function (e, down) {
    const k = e.key.toLowerCase();
    if (down && !keys[k]) G.keyPress(k, e);
    keys[k] = down;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
  };
  G.keyPress = function (k) {
    G.audio.init();
    if (S.mode === 'title') { if (k === 'enter' || k === ' ') G.comecar(); return; }
    if (S.mode === 'intro') { if (k === 'enter' || k === ' ' || k === 'escape') S.mode = 'play'; return; }
    if (S.lore && (k === 'enter' || k === 'escape' || k === 'e' || k === ' ')) { S.lore = null; return; }
    if (S.mode === 'win') { if (S.winT > 3 && (k === 'enter' || k === ' ')) { G.newGame(S.seed + 1); S.mode = 'title'; } return; }
    if (S.mode === 'journal' || S.mode === 'craft' || S.mode === 'map' || S.mode === 'pause') {
      if (k === 'escape' || (k === 'j' && S.mode === 'journal') || (k === 'tab' && S.mode === 'journal') || (k === 'm' && S.mode === 'map') || (k === 'e' && S.mode === 'craft')) { S.mode = 'play'; return; }
      const nItems = S.mode === 'journal' ? (S.tela.aba === 0 ? G.MINERAIS.length : Object.keys(G.ROCHAS).length) : G.RECEITAS.length;
      if (k === 'arrowdown' || k === 's') S.tela.sel = (S.tela.sel + 1) % nItems;
      if (k === 'arrowup' || k === 'w') S.tela.sel = (S.tela.sel + nItems - 1) % nItems;
      if (S.mode === 'journal' && (k === 'arrowleft' || k === 'arrowright' || k === 'a' || k === 'd')) { S.tela.aba = 1 - S.tela.aba; S.tela.sel = 0; }
      if (S.mode === 'craft' && (k === 'enter' || k === ' ')) G.fabricar(S.tela.sel);
      if (S.mode === 'craft' && k >= '1' && k <= '9') G.fabricar(+k - 1);
      if (S.mode === 'pause' && k === 'k') G.audio.toggle();
      G.audio.sfx('ui');
      return;
    }
    if (S.mode !== 'play') return;
    if (S.lore) { S.lore = null; return; }
    if (k === 'e' || k === 'f') interagir();
    else if (k === 't') colocarTocha();
    else if (k === 'q') detector();
    else if (k === 'j' || k === 'tab') { S.mode = 'journal'; S.tela.sel = 0; }
    else if (k === 'm') S.mode = 'map';
    else if (k === 'escape' || k === 'p') S.mode = 'pause';
    else if (k === 'k') G.audio.toggle();
    else if (k === 'h') S.hud = !S.hud;
  };
  G.fabricar = function (idx) {
    const r = G.RECEITAS[idx];
    if (!r) return;
    if (!r.ok()) { G.toast('Já fabricado / indisponível.', '#ffb0a0'); return; }
    for (const [m, n] of Object.entries(r.req)) if (S.inv[G.MIN[m]] < n) { G.toast('Faltam materiais: ' + n + '× ' + G.MINERAIS[G.MIN[m]].nome + '.', '#ffb0a0'); return; }
    for (const [m, n] of Object.entries(r.req)) S.inv[G.MIN[m]] -= n;
    r.fazer();
    G.audio.sfx('craft');
    G.toast('Fabricado: ' + r.nome + '!', '#b0ffb0');
  };
  G.comecar = function () { S.mode = 'intro'; S.intro = 0; G.audio.init(); };

  // ---------------- atualização ----------------
  G.update = function (dt) {
    S.t += dt;
    if (S.mode === 'title') { updTitleCam(dt); return; }
    if (S.mode === 'intro') { S.intro += dt; return; }
    if (S.mode === 'dead') {
      S.deadT += dt;
      if (S.deadT > 2.4) {
        S.mode = 'play'; S.hp = S.maxHp; S.p.x = S.checkpoint.x; S.p.y = S.checkpoint.y; S.p.inv = 2;
        S.dinheiro = Math.floor(S.dinheiro * 0.9);
        for (const m of S.mobs) if (!m.dead) { m.hp = m.max; m.x = m.hx; m.y = m.hy; }
        G.toast('Você acordou junto ao braseiro. (-10% do valor coletado)', '#ffb0a0');
      }
      return;
    }
    if (S.mode === 'win') { S.winT += dt; return; }
    if (S.mode !== 'play') return;
    if (S.lore) { S.lore.t += dt; if (S.lore.t > 14) S.lore = null; }
    S.tempo += dt;
    const p = S.p;

    // movimento
    let mx = 0, my = 0;
    if (S.auto) { const a = G.autopilot(dt); mx = a.mx; my = a.my; }
    else {
      if (keys.w || keys.arrowup) my -= 1;
      if (keys.s || keys.arrowdown) my += 1;
      if (keys.a || keys.arrowleft) mx -= 1;
      if (keys.d || keys.arrowright) mx += 1;
      if (G.touch && G.touch.joy) { mx += G.touch.joy.x; my += G.touch.joy.y; }
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    const ti = S.W.id(Math.floor(p.x), Math.floor(p.y));
    const naAgua = S.W.t[ti] === T.AGUA;
    let spd = (naAgua ? 2.7 : 4.4) * (p.swing > 0 ? 0.55 : 1) * (p.pan > 0 ? 0 : 1);
    if (ml > 0.1) {
      p.fx = mx / Math.max(ml, 1); p.fy = my / Math.max(ml, 1);
      const fl = Math.hypot(p.fx, p.fy) || 1; p.fx /= fl; p.fy /= fl;
      if (!S.mouse.active || !(S.mouse.down || keys[' '])) p.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 2 : 3) : (my > 0 ? 0 : 1);
      p.anim += dt * 9 * (spd / 4.4);
      p.stepT -= dt;
      if (p.stepT <= 0 && spd > 0) { p.stepT = 0.3; if (naAgua) G.audio.sfx('splash'); else G.audio.sfx('step'); if (naAgua) G.burst(p.x, p.y, ['#a8e4ff', '#ffffff'], 3, 1.2, 0.4, { up: 2 }); }
    } else p.anim = 0;
    // mira com o mouse define a direção ao golpear
    if (S.mouse.active && (S.mouse.down || p.swing > 0)) {
      const ax = S.mouse.wx - p.x, ay = S.mouse.wy - (p.y - 0.3), al = Math.hypot(ax, ay) || 1;
      p.fx = ax / al; p.fy = ay / al;
      p.dir = Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? 2 : 3) : (ay > 0 ? 0 : 1);
    }
    G.moveEnt(p, mx * spd * dt + p.kb.x * dt, my * spd * dt + p.kb.y * dt, 0.28, 0.12, 0.42);
    p.kb.x *= Math.pow(0.001, dt); p.kb.y *= Math.pow(0.001, dt);
    p.inv -= dt;

    // golpe do martelo (segurar)
    const querGolpe = keys[' '] || S.mouse.down || (G.touch && G.touch.golpe) || (S.auto && S.auto.golpe);
    if (p.swing > 0) {
      p.swing -= dt;
      if (!p.swingHit && p.swing < 0.16) { p.swingHit = true; golpe(); }
    } else if (querGolpe && p.pan <= 0) { p.swing = 0.3; p.swingHit = false; }
    if (S.mouse.rdown) { S.mouse.rdown = false; colocarTocha(); }

    // bateia
    if (p.pan > 0) {
      p.pan -= dt;
      if (Math.random() < 0.3) G.burst(p.x, p.y + 0.2, ['#a8e4ff', '#ffffff'], 1, 0.8, 0.4, { up: 1.5 });
      if (p.pan <= 0) {
        const W = S.W, i = p.panTile, n = W.ouro[i];
        if (n) { W.ouro[i] = 0; G.dropItem(p.x, p.y, G.MIN.ouro, n); G.audio.sfx('discover'); if (!S.bateiaDica) { S.bateiaDica = true; G.toast('Ouro de aluvião! Denso, ele fica no fundo da bateia enquanto a água leva a areia.', '#ffe070', 5); } }
      }
    }

    // itens
    for (const it of S.itens) {
      it.t += dt;
      it.vz -= 16 * dt; it.z += it.vz * dt;
      if (it.z < 0) { it.z = 0; it.vz *= -0.4; it.vx *= 0.6; it.vy *= 0.6; }
      const ox = it.x, oy = it.y;
      it.x += it.vx * dt; it.y += it.vy * dt;
      if (G.blocked(it.x, it.y, true)) { it.x = ox; it.y = oy; it.vx *= -0.3; it.vy *= -0.3; }
      const d = Math.hypot(p.x - it.x, p.y - 0.2 - it.y);
      if (it.t > 0.45 && d < 2.6) { const s = (2.7 - d) * 9 * dt; it.x += (p.x - it.x) / d * s; it.y += (p.y - 0.2 - it.y) / d * s; }
      if (it.t > 0.45 && d < 0.45) { it.got = true; pegar(it); }
    }
    S.itens = S.itens.filter((i) => !i.got);

    for (const m of S.mobs) updMob(m, dt);
    S.mobs = S.mobs.filter((m) => !m.dead || m === S.boss);
    updArmadilhas(dt);
    updPedras(dt);

    // perigo: lava nas bordas
    for (const [dx, dy] of [[0.4, 0], [-0.4, 0], [0, 0.45], [0, -0.2]]) {
      if (G.tileAt(p.x + dx, p.y + dy) === T.LAVA && p.inv <= 0 && Math.random() < dt * 2) { G.ferir(1, -dx, -dy); G.toast('Cuidado: lava basáltica a ~1.100 °C!', '#ff9a6a'); }
    }

    // fuga final
    if (S.coracao && !S.venceu) {
      S.fuga -= dt;
      S.cam.shake = Math.max(S.cam.shake, S.fuga < 0 ? 0.25 : 0.1);
      const taxa = S.fuga < 0 ? 4 : 1.6;
      if (Math.random() < dt * taxa) G.pedraCai(p.x + (Math.random() - 0.5) * 7, p.y + (Math.random() - 0.5) * 5, 0.9 + Math.random() * 0.6);
      if (Math.random() < dt * taxa * 0.5) G.pedraCai(p.x + p.fx * 2 + (Math.random() - 0.5) * 2, p.y + p.fy * 2 + (Math.random() - 0.5) * 2, 1.1);
    }

    // exploração
    G.revealAround(p.x, p.y, G.lightRadius() + 0.5);

    // bioma
    const b = S.W.b[ti];
    if (b !== S.bioma) { S.bioma = b; S.biomaT = 0; }
    S.biomaT += dt;

    // som de água
    let wd = 99;
    for (let y = Math.floor(p.y) - 7; y <= p.y + 7; y++) for (let x = Math.floor(p.x) - 7; x <= p.x + 7; x++) if (G.tileAt(x, y) === T.CASCATA) wd = Math.min(wd, Math.hypot(x - p.x, y - p.y));
    G.audio.water(G.clamp(1 - wd / 8, 0, 1));

    // prompt de interação
    const it = G.interativo();
    S.prompt = it ? it.txt : '';

    // câmera
    camFollow(dt, p.x, p.y - 0.5);
    S.detCd -= dt;
    if (S.detector) S.detector.t += dt;
    if (S.card) S.card.t += dt;
    if (S.card && S.card.t > 5) S.card = null;
  };

  function camFollow(dt, tx, ty) {
    const c = S.cam;
    const k = 1 - Math.pow(0.0005, dt);
    c.x += (tx - c.x) * k; c.y += (ty - c.y) * k;
  }
  // câmera da tela de título: passeio cinematográfico
  const TOUR = () => {
    const W = S.W, s = W.sites;
    return [s[1], s[2], s[0], s[4], s[3]].map((q) => ({ x: q.x, y: q.y }));
  };
  function updTitleCam(dt) {
    const tour = TOUR();
    const seg = 9, i = Math.floor(Math.max(0, S.t) / seg) % tour.length, u = (S.t % seg) / seg;
    const a = tour[i], b = tour[(i + 1) % tour.length];
    const e = G.ease(u);
    S.cam.x = G.lerp(a.x, b.x, e * 0.35) + Math.sin(S.t * 0.2) * 2;
    S.cam.y = G.lerp(a.y, b.y, e * 0.35);
    G.revealAround(S.cam.x, S.cam.y, 14);
  }

  // partículas/textos — atualizados sempre (também em pausa visual)
  G.updateFx = function (dt) {
    for (const q of S.parts) {
      q.life -= dt;
      if (q.ring) continue;
      q.vz -= q.g * dt; q.z += q.vz * dt;
      if (q.z < 0 && q.g > 0) { q.z = 0; q.vz *= -0.3; q.vx *= 0.5; q.vy *= 0.5; }
      q.x += q.vx * dt; q.y += q.vy * dt;
    }
    S.parts = S.parts.filter((q) => q.life > 0);
    if (S.parts.length > 900) S.parts.splice(0, S.parts.length - 900);
    for (const f of S.floats) f.t += dt;
    S.floats = S.floats.filter((f) => f.t < 1.3);
    for (const t of S.toasts) t.t += dt;
    S.toasts = S.toasts.filter((t) => t.t < t.dur);
    S.cam.shake = Math.max(0, S.cam.shake - dt * 1.2);
  };

  // ==================================================================
  //  A* (com custo de escavação) e piloto automático (vídeos/demo)
  // ==================================================================
  G.astar = function (sx, sy, gx, gy, maxN) {
    const W = S.W, NN = W.N;
    const F = FERRAMENTAS[S.tier];
    const cost = (i) => {
      const t = W.t[i];
      if (G.isWall(t)) { const R = G.ROCHAS[t]; return R.tier > F.tier ? -1 : 3 + R.hp / F.poder; }
      if (t === T.FUNDA || t === T.LAVA) return -1;
      const o = W.obj[i];
      if (o && G.OBJ[o.k] && G.OBJ[o.k].block && !(o.k === 'selo' && o.aberto)) return o.hp ? 4 : -1;
      return t === T.AGUA ? 1.6 : 1;
    };
    const start = W.id(sx, sy), goal = W.id(gx, gy);
    const g = new Float32Array(NN * NN).fill(1e9), from = new Int32Array(NN * NN).fill(-1), closed = new Uint8Array(NN * NN);
    const heap = [];
    const push = (i, f) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const pp = (c - 1) >> 1; if (heap[pp][0] <= heap[c][0]) break; [heap[pp], heap[c]] = [heap[c], heap[pp]]; c = pp; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    g[start] = 0; push(start, 0);
    let n = 0;
    while (heap.length && n++ < (maxN || 40000)) {
      const [, c] = pop();
      if (c === goal) break;
      if (closed[c]) continue;
      closed[c] = 1;
      const cx = c % NN, cy = (c / NN) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!W.inb(nx, ny)) continue;
        const j = W.id(nx, ny);
        let k = j === goal ? 1 : cost(j);
        if (k < 0) continue;
        const ng = g[c] + k;
        if (ng < g[j]) { g[j] = ng; from[j] = c; push(j, ng + Math.abs(nx - gx) + Math.abs(ny - gy)); }
      }
    }
    if (from[goal] < 0 && start !== goal) return null;
    const path = [];
    for (let c = goal; c !== start && c >= 0; c = from[c]) path.push({ x: c % NN, y: (c / NN) | 0 });
    return path.reverse();
  };

  // objetivo do piloto: { x, y, acao: 'ir'|'interagir'|'bateia' }
  G.setAuto = function (alvos) { S.auto = { alvos: alvos.slice(), path: null, golpe: false, stuck: 0 }; };
  G.autopilot = function (dt) {
    const A = S.auto, p = S.p, W = S.W;
    A.golpe = false;
    if (!A.alvos.length) return { mx: 0, my: 0 };
    const alvo = A.alvos[0];
    if (alvo.esperar) { alvo.esperar -= dt; if (alvo.esperar <= 0) A.alvos.shift(); return { mx: 0, my: 0 }; }
    if (!A.path) { A.path = G.astar(Math.floor(p.x), Math.floor(p.y), alvo.x, alvo.y) || []; }
    // chegou?
    const dAlvo = Math.hypot(alvo.x + 0.5 - p.x, alvo.y + 0.5 - p.y);
    const perto = alvo.acao === 'ir' || alvo.acao === 'bateia' ? 0.45 : 1.25;
    if (dAlvo < perto || (A.path.length <= (alvo.acao === 'ir' ? 0 : 1) && dAlvo < 1.6)) {
      if (alvo.acao === 'interagir' || alvo.acao === 'bateia') { interagir(); }
      if (alvo.acao === 'quebrar') {
        if (G.isWall(W.t[W.id(alvo.x, alvo.y)])) { p.fx = alvo.x + 0.5 - p.x; p.fy = alvo.y + 0.5 - p.y; const l = Math.hypot(p.fx, p.fy); p.fx /= l; p.fy /= l; p.dir = Math.abs(p.fx) > Math.abs(p.fy) ? (p.fx > 0 ? 2 : 3) : (p.fy > 0 ? 0 : 1); A.golpe = true; return { mx: 0, my: 0 }; }
      }
      if (alvo.acao === 'detector') detector();
      A.alvos.shift(); A.path = null;
      return { mx: 0, my: 0 };
    }
    // próximo passo
    while (A.path.length && Math.hypot(A.path[0].x + 0.5 - p.x, A.path[0].y + 0.5 - p.y) < 0.3) A.path.shift();
    if (!A.path.length) { A.path = null; return { mx: 0, my: 0 }; }
    const nxt = A.path[0];
    const i = W.id(nxt.x, nxt.y);
    const bloqueado = G.isWall(W.t[i]) || (W.obj[i] && W.obj[i].hp && G.OBJ[W.obj[i].k].block);
    const ex = nxt.x + 0.5 - p.x, ey = nxt.y + 0.5 - p.y, el = Math.hypot(ex, ey) || 1;
    if (bloqueado) {
      p.fx = ex / el; p.fy = ey / el; p.dir = Math.abs(ex) > Math.abs(ey) ? (ex > 0 ? 2 : 3) : (ey > 0 ? 0 : 1);
      A.golpe = true;
      // centraliza no corredor para mirar bem
      const cx = Math.floor(p.x) + 0.5 - p.x, cy = Math.floor(p.y) + 0.5 - p.y;
      return { mx: Math.abs(ex) > Math.abs(ey) ? 0 : cx * 2, my: Math.abs(ex) > Math.abs(ey) ? cy * 2 : 0 };
    }
    // mobs perto? golpeia
    for (const m of S.mobs) if (!m.dead && Math.hypot(m.x - p.x, m.y - p.y) < 1.3) { const dx = m.x - p.x, dy = m.y - p.y, l = Math.hypot(dx, dy) || 1; p.fx = dx / l; p.fy = dy / l; A.golpe = true; }
    A.stuck += dt;
    return { mx: ex / el, my: ey / el };
  };
})();
