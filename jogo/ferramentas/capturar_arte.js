// Gera as artes conceituais (PNG 4K) a partir do jogo e das folhas de conceito.
// Uso: node ferramentas/capturar_arte.js   (Playwright + Chromium)
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const RAIZ = path.resolve(__dirname, '..'), OUT = path.join(RAIZ, 'arte');
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERRO', e.message));

  // ---------- folhas de conceito ----------
  for (const f of ['personagem', 'minerais', 'rochas', 'bestiario', 'objetos']) {
    await p.goto('file://' + path.join(RAIZ, 'ferramentas/conceitos.html') + '?folha=' + f);
    await p.waitForFunction(() => document.title === 'pronto');
    await p.screenshot({ path: path.join(OUT, `conceito_${f}.png`) });
    console.log('folha', f);
  }

  // ---------- cenas renderizadas pelo motor do jogo ----------
  await p.goto('file://' + path.join(RAIZ, 'index.html'));
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    GAME.manual(true);
    const G = GAME.G, S = GAME.S;
    window.cena = function (o) {
      G.newGame(S.seed); S.mode = 'play';
      S.mode = 'play'; S.hp = S.maxHp; S.toasts = []; S.card = null; S.lore = null; S.auto = null; S.tempo = 99; S.biomaT = 99;
      S.p.x = o.px + 0.5; S.p.y = o.py + 0.5; S.p.dir = o.dir || 0; S.p.fx = 0; S.p.fy = 1; S.p.anim = o.anim || 0;
      S.cam.x = o.cx != null ? o.cx : S.p.x; S.cam.y = o.cy != null ? o.cy : S.p.y - 0.5; S.cam.shake = 0;
      G.revealAround(S.cam.x, S.cam.y, o.rev || 20);
      S.lanterna = 2;
      S.cine = { semHud: !o.hud, amb: o.amb != null ? o.amb : 0.86, post: (cx, DW, DH, U, ui) => {
        if (o.logo) {
          const g = cx.createLinearGradient(0, 0, 0, DH * 0.45); g.addColorStop(0, 'rgba(6,4,10,0.85)'); g.addColorStop(1, 'rgba(6,4,10,0)');
          cx.fillStyle = g; cx.fillRect(0, 0, DW, DH * 0.45);
          ui.drawLogo(DW / 2, DH * 0.17, 1.05);
        }
        if (o.rotulo) {
          const g = cx.createLinearGradient(0, DH * 0.75, 0, DH); g.addColorStop(0, 'rgba(6,4,10,0)'); g.addColorStop(1, 'rgba(6,4,10,0.85)');
          cx.fillStyle = g; cx.fillRect(0, DH * 0.75, DW, DH * 0.25);
          ui.txt(o.rotulo, 60 * U, DH - 70 * U, 34, '#ffd23a');
          ui.txt(o.sub || '', 62 * U, DH - 38 * U, 17, '#e8e0f0', 'left', 'alphabetic', 'normal');
        }
      } };
      if (o.prep) o.prep(G, S);
      GAME.step(1 / 30, o.passos || 20);
    };
    window.livre = function (x, y) { // piso livre mais próximo
      const W = S.W;
      for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const i = W.id(x + dx, y + dy);
        if (W.inb(x + dx, y + dy) && G.isFloorWalk(W.t[i]) && W.t[i] !== G.T.AGUA && !W.obj[i]) return { x: x + dx, y: y + dy };
      }
      return { x, y };
    };
  });
  const site = async (b) => p.evaluate((b) => GAME.S.W.sites.find((s) => s.b === b), b);
  async function shot(nome, o) {
    await p.evaluate((o) => { o.prep = o.prep ? eval('(' + o.prep + ')') : null; window.cena(o); }, o);
    await p.screenshot({ path: path.join(OUT, nome + '.png') });
    console.log('cena', nome);
  }
  const B = { ACAMP: 0, FLORESTA: 1, CIDADE: 2, SELVA: 3, CACHOEIRAS: 4, VULCAO: 5, CRISTAIS: 6 };

  const vf = await site(B.CACHOEIRAS);
  let L = await p.evaluate(([x, y]) => livre(x, y), [vf.x - 2, vf.y]);
  await shot('arte_chave_4k', { px: L.x, py: L.y, cx: vf.x, cy: vf.y - 3, logo: true, amb: 0.8, rev: 26, dir: 0 });

  const fl = await site(B.FLORESTA);
  L = await p.evaluate(([x, y]) => livre(x, y), [fl.x - 3, fl.y + 1]);
  await shot('bioma_floresta', { px: L.x, py: L.y, rotulo: 'Floresta dos Cogumelos Luminosos', sub: 'Arenitos com cobre sedimentar: o solo manchado de verde denuncia a malaquita', amb: 0.86 });

  const ci = await site(B.CIDADE);
  await shot('bioma_ouralem', {
    px: ci.x, py: ci.y + 4, cy: ci.y + 1, dir: 1, rotulo: 'Ouralém, a Cidade Perdida', sub: 'Templo de mármore, avenida de colunas e o Portal Rúnico',
    prep: String((G, S) => { S.W.braseiros.forEach((b) => (b.aceso = true)); S.W.rebuildLights(); }), amb: 0.84,
  });

  const sv = await site(B.SELVA);
  L = await p.evaluate(([x, y]) => livre(x, y), [sv.x - 2, sv.y]);
  await shot('bioma_selva', { px: L.x, py: L.y, rotulo: 'Selva das Raízes', sub: 'Granito com veios de cassiterita e itabirito bandado (hematita)', amb: 0.86 });

  L = await p.evaluate(([x, y]) => livre(x, y), [vf.x + 1, vf.y + 6]);
  await shot('bioma_cachoeiras', { px: L.x, py: L.y, cy: vf.y + 3, rotulo: 'Vale das Cachoeiras', sub: 'Quartzito e xisto em degraus — ouro de aluvião brilha no leito', amb: 0.84 });

  const vc = await site(B.VULCAO);
  L = await p.evaluate(([x, y]) => livre(x, y), [vc.x, vc.y + 1]);
  await shot('bioma_caldeira', { px: L.x, py: L.y, rotulo: 'Caldeira Adormecida', sub: 'Derrames de basalto, lava e fumarolas com enxofre', amb: 0.88, prep: String((G, S) => { S.p.dir = 0; }) });

  const cr = await site(B.CRISTAIS);
  L = await p.evaluate(([x, y]) => livre(x, y), [cr.x, cr.y + 2]);
  await shot('bioma_cristais', { px: L.x, py: L.y, rotulo: 'Câmara dos Cristais', sub: 'Pegmatito gigante, esmeraldas no xisto e a chaminé de kimberlito', amb: 0.86 });

  // chefe
  await shot('cena_guardiao', {
    px: ci.x, py: ci.y + 10, cy: ci.y + 7, dir: 1, rotulo: 'O Guardião desperta', sub: 'As três Tábuas Rúnicas foram encaixadas no portal...', amb: 0.84, passos: 2,
    prep: String((G, S) => { S.W.braseiros.forEach((b) => (b.aceso = true)); S.W.rebuildLights(); S.tabs = 3; G.despertarBoss(); S.boss.estado = 'carregar'; S.boss.st = 0.4; S.boss.sx = S.p.x; S.boss.sy = S.p.y; S.boss.x = S.p.x; S.boss.y = S.p.y - 2.2; S.toasts = []; }),
  });
  // pedra rolante
  await shot('cena_pedra_rolante', {
    px: ci.x, py: ci.y + 9, cy: ci.y + 9, dir: 0, rotulo: 'Pedra rolante!', sub: 'Uma placa de pressão na avenida de Ouralém', amb: 0.84, passos: 1,
    prep: String((G, S) => { S.mobs = []; S.W.braseiros.forEach((b) => (b.aceso = true)); S.W.rebuildLights(); S.boulders.push({ x: S.p.x, y: S.p.y + 3.2, dx: 0, dy: -1, spd: 5, rot: 1 }); S.p.dir = 0; S.cam.shake = 0; }),
  });
  // mineração + descoberta (com HUD)
  await shot('cena_mineracao_hud', {
    px: 0, py: 0, hud: true, amb: 0.9, passos: 1,
    prep: String((G, S) => {
      const W = S.W; let best = null;
      for (let y = 60; y < 110 && !best; y++) for (let x = 40; x < 80 && !best; x++) {
        const i = W.id(x, y);
        if (W.ore[i] - 1 === G.MIN.malaquita && G.isFloorWalk(W.t[W.id(x, y + 1)]) && G.isFloorWalk(W.t[W.id(x, y + 2)]) && !W.obj[W.id(x, y + 1)] && !W.obj[W.id(x, y + 2)]) best = { x, y };
      }
      if (!best) return;
      S.p.x = best.x + 0.5; S.p.y = best.y + 1.5; S.p.dir = 1; S.p.fx = 0; S.p.fy = -1; S.cam.x = S.p.x; S.cam.y = S.p.y - 0.5;
      G.revealAround(S.p.x, S.p.y, 10);
      S.p.swing = 0.12; S.p.swingHit = true;
      W.hp[W.id(best.x, best.y)] = 2;
      G.burst(best.x + 0.5, best.y + 0.8, G.ROCHAS[W.t[W.id(best.x, best.y)]].face, 14, 2.5, 0.5, { up: 2 });
      G.burst(best.x + 0.5, best.y + 0.8, ['#2fc47a', '#9affc8'], 8, 2, 0.6, { glow: true });
      S.inv[G.MIN.malaquita] = 3; S.inv[G.MIN.carvao] = 5; S.achados[G.MIN.malaquita] = true; S.achados[G.MIN.carvao] = true; S.dinheiro = 128;
      S.card = { m: G.MIN.malaquita, t: 1 };
      S.mouse.active = true; const sc = G.worldToScreen(best.x + 0.5, best.y + 0.2); S.mouse.x = sc.x; S.mouse.y = sc.y;
      S.tempo = 99;
    }),
  });
  await b.close();
})();
