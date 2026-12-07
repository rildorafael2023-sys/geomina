// Gera os vídeos conceituais (trailer e gameplay) quadro a quadro a partir do jogo.
// Uso: node ferramentas/capturar_video.js [trailer|gameplay]
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), { execSync } = require('child_process');
const RAIZ = path.resolve(__dirname, '..'), OUT = path.join(RAIZ, 'arte');
const FPS = 30, qual = process.argv[2] || 'trailer';

// Cada tomada: prep (roda na página uma vez), seg (duração), rot/sub (legenda), hud
const TOMADAS = {
  trailer: [
    { seg: 4.5, titulo: true, prep: (G, S) => { S.mode = 'title'; S.t = 0; } },
    { seg: 5, rot: 'Desça ao reino perdido sob a terra', sub: 'Floresta dos Cogumelos Luminosos',
      prep: (G, S) => { const f = S.W.sites[2]; ir(G, S, f.x - 8, f.y + 1); G.setAuto([{ x: f.x + 6, y: f.y + 2, acao: 'ir' }]); } },
    { seg: 6, rot: 'Leia as rochas como um geólogo', sub: 'Solo manchado de verde: há malaquita (cobre) na parede', hud: true,
      prep: (G, S) => { const o = acharMinerio(G, S, G.MIN.malaquita); ir(G, S, o.x, o.y + 2); G.setAuto([{ x: o.x, y: o.y, acao: 'quebrar' }, { esperar: 3 }]); } },
    { seg: 5.5, rot: 'Cachoeiras e ouro de aluvião', sub: 'O rio concentra o ouro que a montanha perde',
      prep: (G, S) => { const v = S.W.sites.find((s) => s.b === 4); ir(G, S, v.x - 3, v.y + 5); S.cam.y -= 2; G.setAuto([{ x: v.x + 3, y: v.y - 1, acao: 'ir' }]); } },
    { seg: 4.5, rot: 'Câmara dos Cristais', sub: 'Pegmatitos, esmeraldas e uma chaminé de kimberlito',
      prep: (G, S) => { const v = S.W.sites.find((s) => s.b === 6); ir(G, S, v.x - 4, v.y + 3); G.setAuto([{ x: v.x + 4, y: v.y - 1, acao: 'ir' }]); } },
    { seg: 4.5, rot: 'Caldeira Adormecida', sub: 'Geodos de ametista no basalto, enxofre nas fumarolas',
      prep: (G, S) => { const v = S.W.sites.find((s) => s.b === 5); ir(G, S, v.x - 1, v.y + 2); G.setAuto([{ x: v.x + 1, y: v.y - 2, acao: 'ir' }]); } },
    { seg: 6.5, rot: 'Ouralém guarda seus segredos...', sub: 'Uma placa de pressão na avenida das colunas — CORRA!',
      prep: (G, S) => { const C = S.W.cidade, tr = S.W.traps[0]; acender(S); S.mobs = []; ir(G, S, C.x, tr.py + 1); S.p.y = tr.py + 1.2; S.cam.y = tr.py + 3; G.setAuto([{ x: C.x, y: tr.py, acao: 'ir' }, { esperar: 1.2 }, { x: C.x, y: S.W.templo.y1 + 3, acao: 'ir' }, { x: C.x - 2, y: S.W.templo.y1 + 3, acao: 'ir' }]); } },
    { seg: 6, rot: 'O Guardião de Ouralém', sub: 'Encaixe as três Tábuas Rúnicas no portal',
      prep: (G, S) => { const C = S.W.cidade; acender(S); ir(G, S, C.x, S.W.templo.y1 + 9); S.p.dir = 1; S.tabs = 3; G.despertarBoss(); S.toasts = []; S.boss.st = 1.2; G.setAuto([{ esperar: 1.5 }, { x: C.x + 2, y: S.W.templo.y1 + 8, acao: 'ir' }, { x: C.x - 2, y: S.W.templo.y1 + 9, acao: 'ir' }]); } },
    { seg: 5, rot: 'Pegue o Coração... e CORRA!', sub: 'A caverna desaba atrás de você',
      prep: (G, S) => { const C = S.W.cidade; ir(G, S, C.x, S.W.templo.y1 + 4); S.coracao = true; S.fuga = 150; S.W.altar.coracao = false; S.W.selo.aberto = true; S.W.rebuildLights(); acender(S); G.setAuto([{ x: C.x, y: C.y + 12, acao: 'ir' }]); } },
    { seg: 5, fim: true, prep: (G, S) => { S.mode = 'title'; S.t = 20; } },
  ],
  gameplay: [
    { seg: 32, hud: true, rot: '', prep: (G, S) => {
      S.p.x = S.W.start.x; S.p.y = S.W.start.y; S.cam.x = S.p.x; S.cam.y = S.p.y;
      const f = S.W.sites[2];
      const alvos = [{ x: f.x, y: f.y + 4, acao: 'ir' }, { x: f.x, y: f.y + 4, acao: 'detector' }];
      const W = S.W; const ores = [];
      for (let y = f.y - 12; y < f.y + 12; y++) for (let x = f.x - 12; x < f.x + 12; x++) if (W.ore[W.id(x, y)]) ores.push({ x, y, d: Math.hypot(x - f.x, y - f.y - 4) });
      ores.sort((a, b) => a.d - b.d).slice(0, 5).forEach((o) => alvos.push({ x: o.x, y: o.y, acao: 'quebrar' }));
      alvos.push({ esperar: 1 }, { x: f.x, y: f.y - 14, acao: 'ir' });
      G.setAuto(alvos);
    } },
  ],
};

(async () => {
  const dir = path.join(RAIZ, '.quadros_' + qual);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })).newPage();
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('file://' + path.join(RAIZ, 'index.html'));
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    GAME.manual(true);
    const G = GAME.G, S = GAME.S;
    window.ir = (G, S, x, y) => { const W = S.W; for (let r = 0; r < 10; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const i = W.id(x + dx, y + dy); if (G.isFloorWalk(W.t[i]) && W.t[i] !== G.T.AGUA && !W.obj[i]) { S.p.x = x + dx + 0.5; S.p.y = y + dy + 0.5; S.cam.x = S.p.x; S.cam.y = S.p.y - 0.5; G.revealAround(S.p.x, S.p.y, 22); return; } } };
    window.acharMinerio = (G, S, m) => { const W = S.W; for (let y = 40; y < 115; y++) for (let x = 20; x < 100; x++) { const i = W.id(x, y); if (W.ore[i] - 1 === m && G.isFloorWalk(W.t[W.id(x, y + 1)]) && G.isFloorWalk(W.t[W.id(x, y + 2)]) && !W.obj[W.id(x, y + 1)] && !W.obj[W.id(x, y + 2)]) return { x, y }; } return { x: 60, y: 90 }; };
    window.acender = (S) => { S.W.braseiros.forEach((b) => (b.aceso = true)); S.W.rebuildLights(); };
  });
  let n = 0;
  const tomadas = TOMADAS[qual];
  for (const tk of tomadas) {
    await p.evaluate(({ prep, tk }) => {
      const G = GAME.G, S = GAME.S;
      G.newGame(S.seed); S.mode = 'play'; S.tempo = 99; S.hp = 99; S.maxHp = 5; S.lanterna = 2;
      S.toasts = []; S.biomaT = 99;
      eval('(' + prep + ')')(G, S);
      if (S.mode === 'play') { S.hp = 99; S.biomaT = 99; }
      const t0 = { v: 0 };
      window._tk = t0;
      S.cine = { semHud: !tk.hud, amb: 0.86, post: (cx, DW, DH, U, ui) => {
        const t = t0.v, a = Math.min(1, t * 2, (tk.seg - t) * 2);
        if (tk.rot) {
          const g = cx.createLinearGradient(0, DH * 0.72, 0, DH); g.addColorStop(0, 'rgba(6,4,10,0)'); g.addColorStop(1, 'rgba(6,4,10,0.85)');
          cx.globalAlpha = a; cx.fillStyle = g; cx.fillRect(0, DH * 0.72, DW, DH * 0.28);
          ui.txt(tk.rot, 70 * U, DH - 78 * U, 34, '#ffd23a'); ui.txt(tk.sub || '', 72 * U, DH - 44 * U, 17, '#e8e0f0', 'left', 'alphabetic', 'normal');
          cx.globalAlpha = 1;
        }
        if (tk.fim) {
          cx.fillStyle = 'rgba(6,4,10,' + Math.min(0.85, t) + ')'; cx.fillRect(0, 0, DW, DH);
          cx.globalAlpha = Math.min(1, t);
          ui.drawLogo(DW / 2, DH * 0.42, 1.1);
          ui.txt('Jogue no navegador — sem instalar nada', DW / 2, DH * 0.72, 20, '#ffffff', 'center');
          ui.txt('Escave · Descreva rochas · Registre jazidas · Encontre o Coração de Ouralém', DW / 2, DH * 0.77, 16, '#c8e0ff', 'center', 'alphabetic', 'normal');
          cx.globalAlpha = 1;
        }
        // barras de cinema e fade
        if (!tk.hud) { cx.fillStyle = '#000'; cx.fillRect(0, 0, DW, 54 * U); cx.fillRect(0, DH - 20 * U, DW, 20 * U); }
        const f = Math.max(0, 1 - t * 3, 1 - (tk.seg - t) * 3);
        if (f > 0) { cx.fillStyle = 'rgba(0,0,0,' + f + ')'; cx.fillRect(0, 0, DW, DH); }
      } };
    }, { prep: String(tk.prep), tk: { seg: tk.seg, rot: tk.rot, sub: tk.sub, hud: tk.hud, fim: tk.fim } });
    const frames = Math.round(tk.seg * FPS);
    for (let f = 0; f < frames; f++) {
      await p.evaluate(() => { window._tk.v += 1 / 30; const S = GAME.S; if (S.mode === 'play') S.hp = Math.max(S.hp, 3); GAME.step(1 / 60, 2); });
      await p.screenshot({ path: path.join(dir, String(n++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 92 });
    }
    console.log('tomada ok', tk.rot || (tk.titulo ? 'título' : tk.fim ? 'fim' : 'gameplay'));
  }
  await b.close();
  // trilha sonora sintetizada
  const dur = n / FPS;
  execSync(`python3 "${path.join(__dirname, 'trilha.py')}" ${dur.toFixed(2)} "${path.join(dir, 'trilha.wav')}" ${qual === 'trailer' ? 1 : 0}`);
  const out = path.join(OUT, qual === 'trailer' ? 'trailer_ouralem.mp4' : 'gameplay_ouralem.mp4');
  execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i "${dir}/%05d.jpg" -i "${dir}/trilha.wav" -c:v libx264 -preset slow -crf 21 -pix_fmt yuv420p -c:a aac -b:a 160k -shortest -movflags +faststart "${out}"`);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('vídeo:', out, dur.toFixed(1) + 's');
})();
