'use strict';
// ==================================================================
//  Inicialização, entrada (teclado/mouse/toque), loop e API de captura
// ==================================================================
(function () {
  const G = window.G, S = G.S;
  const canvas = document.getElementById('jogo');
  const qs = new URLSearchParams(location.search);
  const seed = +(qs.get('semente') || qs.get('seed') || 20261207);

  G.warmSprites();
  G.initRender(canvas);
  G.newGame(seed);

  // ---------- teclado ----------
  window.addEventListener('keydown', (e) => G.onKey(e, true));
  window.addEventListener('keyup', (e) => G.onKey(e, false));
  window.addEventListener('blur', () => { for (const k in G.keys) G.keys[k] = false; S.mouse.down = false; });

  // ---------- mouse ----------
  const pos = (e) => { const r = canvas.getBoundingClientRect(), d = G.getDPR(); return { x: (e.clientX - r.left) * d, y: (e.clientY - r.top) * d }; };
  canvas.addEventListener('mousemove', (e) => { const p = pos(e); S.mouse.x = p.x; S.mouse.y = p.y; S.mouse.active = true; });
  canvas.addEventListener('mousedown', (e) => {
    G.audio.init();
    const p = pos(e); S.mouse.x = p.x; S.mouse.y = p.y; S.mouse.active = true;
    if (G.clickRegions(p.x, p.y)) return;
    if (S.mode !== 'play') return;
    if (S.lore) { S.lore = null; return; }
    if (e.button === 2) S.mouse.rdown = true; else S.mouse.down = true;
  });
  window.addEventListener('mouseup', () => { S.mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseleave', () => { S.mouse.active = false; });

  // ---------- toque (celular/tablet) ----------
  const touch = (G.touch = { on: false, joy: null, golpe: false, id: null, base: null, btns: [] });
  function btnLayout(DW, DH, U) {
    const r = 38 * U, bx = DW - 70 * U, by = DH - 90 * U;
    return [
      { k: 'golpe', x: bx, y: by, r: r * 1.25, label: 'Martelo' },
      { k: 'e', x: bx - 100 * U, y: by + 20 * U, r, label: 'Usar' },
      { k: 't', x: bx - 20 * U, y: by - 100 * U, r: r * 0.8, label: 'Tocha' },
      { k: 'q', x: bx - 110 * U, y: by - 70 * U, r: r * 0.8, label: 'Detector' },
      { k: 'j', x: DW - 50 * U, y: 260 * U, r: r * 0.65, label: 'Diário' },
      { k: 'm', x: DW - 120 * U, y: 260 * U, r: r * 0.65, label: 'Mapa' },
    ];
  }
  G.drawTouch = function (cx, DW, DH, U, txt) {
    touch.btns = btnLayout(DW, DH, U);
    cx.globalAlpha = 0.55;
    for (const b of touch.btns) {
      cx.fillStyle = b.k === 'golpe' && touch.golpe ? '#e8c07a' : '#2a1a34';
      cx.beginPath(); cx.arc(b.x, b.y, b.r, 0, 7); cx.fill();
      cx.strokeStyle = '#e8c07a'; cx.lineWidth = 3 * U; cx.stroke();
      txt(b.label, b.x, b.y + 5 * U, 13, '#ffffff', 'center');
    }
    if (touch.base) {
      cx.fillStyle = '#2a1a34'; cx.beginPath(); cx.arc(touch.base.x, touch.base.y, 60 * U, 0, 7); cx.fill();
      cx.fillStyle = '#e8c07a';
      const j = touch.joy || { x: 0, y: 0 };
      cx.beginPath(); cx.arc(touch.base.x + j.x * 50 * U, touch.base.y + j.y * 50 * U, 26 * U, 0, 7); cx.fill();
    }
    cx.globalAlpha = 1;
  };
  const tpos = (t) => { const r = canvas.getBoundingClientRect(), d = G.getDPR(); return { x: (t.clientX - r.left) * d, y: (t.clientY - r.top) * d }; };
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    G.audio.init();
    touch.on = true; S.mouse.active = false;
    for (const t of e.changedTouches) {
      const p = tpos(t);
      if (S.mode !== 'play') { G.clickRegions(p.x, p.y); continue; }
      if (S.lore) { S.lore = null; continue; }
      const b = touch.btns.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < b.r);
      if (b) { if (b.k === 'golpe') { touch.golpe = true; touch.golpeId = t.identifier; } else G.keyPress(b.k); continue; }
      if (G.clickRegions(p.x, p.y)) continue;
      if (p.x < canvas.width / 2 && touch.id == null) { touch.id = t.identifier; touch.base = p; touch.joy = { x: 0, y: 0 }; }
    }
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) if (t.identifier === touch.id) {
      const p = tpos(t), U = canvas.height / 720;
      let dx = (p.x - touch.base.x) / (50 * U), dy = (p.y - touch.base.y) / (50 * U);
      const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; }
      touch.joy = { x: dx, y: dy };
    }
  }, { passive: false });
  const tend = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === touch.id) { touch.id = null; touch.base = null; touch.joy = null; }
      if (t.identifier === touch.golpeId) touch.golpe = false;
    }
  };
  canvas.addEventListener('touchend', tend); canvas.addEventListener('touchcancel', tend);

  // ---------- loop ----------
  let last = performance.now(), manual = false;
  const fps = { n: 0, t: 0, v: 60 };
  function frame(now) {
    if (manual) return;
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    try { G.update(dt); G.updateFx(dt); G.render(); } catch (err) { console.error(err); }
    fps.n++; fps.t += dt; if (fps.t > 1) { fps.v = fps.n / fps.t; fps.n = 0; fps.t = 0; }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // ---------- API para captura de vídeo/arte (Playwright) ----------
  window.GAME = {
    G, S,
    manual(on) { manual = on; if (!on) { last = performance.now(); requestAnimationFrame(frame); } },
    step(dt, n) { for (let i = 0; i < (n || 1); i++) { G.update(dt); G.updateFx(dt); } G.render(); },
    resize(w, h) { G.resize(w, h); },
    fps: () => fps.v,
  };
  if (qs.get('fps')) setInterval(() => console.log('fps', fps.v.toFixed(1)), 2000);
})();
