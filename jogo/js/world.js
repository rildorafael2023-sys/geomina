'use strict';
// ==================================================================
//  Mundo: geologia, cavernas, cidade de Ouralém, cachoeiras, jazidas
// ==================================================================
(function () {
  const G = window.G;

  // ---------------- tipos de tile ----------------
  // pisos (andáveis, exceto DEEP e LAVA)
  const T = (G.T = {
    GRAMA: 1, MUSGO: 2, TERRA: 3, PEDRA: 4, AREIA: 5, AGUA: 6, FUNDA: 7,
    RUINA: 8, CRISTAL: 9, CINZA: 10, LAVA: 11, PONTE: 12, RAIZ: 13,
    // paredes (rochas) — valores >= 32
    ARENITO: 32, FOLHELHO: 33, GRANITO: 34, ITABIRITO: 35, XISTO: 36,
    QUARTZITO: 37, MARMORE: 38, BASALTO: 39, PEGMATITO: 40, KIMBERLITO: 41,
    TEMPLO: 42, EMBASAMENTO: 43, CASCATA: 44, TIJOLO: 45,
  });
  G.isWall = (t) => t >= 32;
  G.isFloorWalk = (t) => t > 0 && t < 32 && t !== T.FUNDA && t !== T.LAVA;

  // ---------------- litologias (paredes) ----------------
  // tier: dureza mínima do martelo; hp: resistência
  G.ROCHAS = {
    [T.ARENITO]: { nome: 'Arenito', tipo: 'Rocha sedimentar clástica', hp: 4, tier: 1,
      desc: 'Grãos de areia (quartzo) cimentados. Depositado por rios e desertos antigos.',
      top: '#3a2d28', face: ['#c79a62', '#b5864f', '#d8ad74'] },
    [T.FOLHELHO]: { nome: 'Folhelho carbonoso', tipo: 'Rocha sedimentar fina', hp: 3, tier: 1,
      desc: 'Lama compactada em lâminas, rica em matéria orgânica — hospeda camadas de carvão.',
      top: '#262229', face: ['#5b5258', '#4a4248', '#6b6168'] },
    [T.GRANITO]: { nome: 'Granito', tipo: 'Rocha ígnea plutônica', hp: 7, tier: 1,
      desc: 'Quartzo, feldspato e mica cristalizados lentamente em profundidade. Fonte de estanho (greisen).',
      top: '#2e282c', face: ['#b9a6a0', '#9d8a86', '#d4c2b8'] },
    [T.ITABIRITO]: { nome: 'Itabirito', tipo: 'Formação ferrífera bandada', hp: 7, tier: 1,
      desc: 'Bandas alternadas de hematita e quartzo, precipitadas em mares de 2,5 bilhões de anos.',
      top: '#2c2224', face: ['#8a3a34', '#5a5462', '#a8463c'] },
    [T.XISTO]: { nome: 'Xisto', tipo: 'Rocha metamórfica foliada', hp: 6, tier: 1,
      desc: 'Rocha transformada por pressão e calor; micas orientadas dão brilho e foliação.',
      top: '#26262c', face: ['#6f7a7e', '#5c666c', '#8a979a'] },
    [T.QUARTZITO]: { nome: 'Quartzito', tipo: 'Rocha metamórfica', hp: 7, tier: 1,
      desc: 'Arenito recristalizado — muito resistente. Cortado por veios de quartzo aurífero.',
      top: '#2e2c30', face: ['#d9cdb8', '#c2b59e', '#ece2cf'] },
    [T.MARMORE]: { nome: 'Mármore', tipo: 'Rocha metamórfica carbonática', hp: 6, tier: 1,
      desc: 'Calcário recristalizado. Material de construção de Ouralém e rocha hospedeira do rubi.',
      top: '#2d2a33', face: ['#e8e2ea', '#cfc6d4', '#f6f1f6'] },
    [T.BASALTO]: { nome: 'Basalto', tipo: 'Rocha ígnea vulcânica', hp: 10, tier: 2,
      desc: 'Lava solidificada em colunas. Bolhas de gás viram geodos de ametista.',
      top: '#1d1a20', face: ['#3d3a44', '#2f2c36', '#4c4854'] },
    [T.PEGMATITO]: { nome: 'Pegmatito', tipo: 'Rocha ígnea de cristais gigantes', hp: 9, tier: 2,
      desc: 'Último magma granítico, rico em água e elementos raros: turmalina, berilo, quartzo.',
      top: '#2e2629', face: ['#e7b8a8', '#f2d9cc', '#c99484'] },
    [T.KIMBERLITO]: { nome: 'Kimberlito', tipo: 'Rocha ultramáfica (chaminé)', hp: 11, tier: 2,
      desc: 'Magma vindo de mais de 150 km de profundidade em erupção explosiva: traz diamantes.',
      top: '#1c2426', face: ['#3f6a68', '#2f5452', '#52807c'] },
    [T.TIJOLO]: { nome: 'Alvenaria de Ouralém', tipo: 'Blocos de mármore lavrado', hp: 8, tier: 1,
      desc: 'Blocos de mármore cortados pelos antigos mestres canteiros de Ouralém.',
      top: '#2e2a30', face: ['#d9c9a8', '#c4b28e', '#e9dbbd'] },
    [T.TEMPLO]: { nome: 'Muralha do Santuário', tipo: 'Mármore encantado', hp: 1e9, tier: 99,
      desc: 'Indestrutível. Runas antigas brilham na pedra.', top: '#3a3024', face: ['#e7cf86', '#cdb36a', '#f5e2a4'] },
    [T.EMBASAMENTO]: { nome: 'Embasamento cristalino', tipo: 'Gnaisse arqueano', hp: 1e9, tier: 99,
      desc: 'Rocha mais antiga e profunda — impenetrável.', top: '#120f16', face: ['#2a2430', '#221d28', '#332c3a'] },
    [T.CASCATA]: { nome: 'Cachoeira', tipo: 'Queda d’água sobre degrau de rocha', hp: 1e9, tier: 99,
      desc: 'A água erode a rocha mais branda e forma degraus.', top: '#2e7ab8', face: ['#7fd0f2', '#5ab8e8', '#b8ecff'] },
  };

  // ---------------- minerais (jazidas) ----------------
  G.MINERAIS = [
    { id: 'carvao', nome: 'Carvão mineral', formula: 'C (+H, O, N, S)', mohs: '1–2,5', traco: 'preto', brilho: 'fosco a submetálico', sistema: 'amorfo (rocha)',
      hosp: 'Camadas no folhelho', amb: 'Restos de florestas soterradas em bacias sedimentares: turfa → linhito → hulha.', cor: '#24222a', cor2: '#6a6a7a', valor: 2, uso: 'Combustível para tochas.' },
    { id: 'quartzo', nome: 'Quartzo', formula: 'SiO₂', mohs: '7', traco: 'branco', brilho: 'vítreo', sistema: 'trigonal',
      hosp: 'Veios em quartzito, xisto e pegmatito', amb: 'O mineral mais comum da crosta continental; preenche fraturas por fluidos hidrotermais.', cor: '#eef0ff', cor2: '#b8c0e8', valor: 3, uso: 'Lentes de lanterna, vidro.' },
    { id: 'malaquita', nome: 'Malaquita', formula: 'Cu₂CO₃(OH)₂', mohs: '3,5–4', traco: 'verde-claro', brilho: 'sedoso', sistema: 'monoclínico',
      hosp: 'Arenito oxidado (cobre sedimentar)', amb: 'Zona de oxidação de depósitos de cobre: manchas verdes no solo denunciam o minério.', cor: '#2fc47a', cor2: '#0e7a46', valor: 6, uso: 'Minério de cobre (Cu).' },
    { id: 'cassiterita', nome: 'Cassiterita', formula: 'SnO₂', mohs: '6–7', traco: 'branco a castanho', brilho: 'adamantino', sistema: 'tetragonal',
      hosp: 'Veios de greisen no granito', amb: 'Fluidos da última fase do granito alteram a rocha (greisen) e depositam estanho. Rondônia é grande produtora.', cor: '#7a4a2e', cor2: '#c88a5a', valor: 6, uso: 'Minério de estanho (Sn).' },
    { id: 'hematita', nome: 'Hematita', formula: 'Fe₂O₃', mohs: '5,5–6,5', traco: 'vermelho-castanho', brilho: 'metálico', sistema: 'trigonal',
      hosp: 'Itabirito (formação ferrífera)', amb: 'Bandas de ferro precipitadas em oceanos antigos — como no Quadrilátero Ferrífero (MG) e em Carajás (PA).', cor: '#9a2e2e', cor2: '#c8c8d8', valor: 5, uso: 'Minério de ferro (Fe) → aço.' },
    { id: 'ouro', nome: 'Ouro', formula: 'Au', mohs: '2,5–3', traco: 'amarelo-ouro', brilho: 'metálico', sistema: 'cúbico',
      hosp: 'Veios de quartzo no quartzito e aluviões', amb: 'Liberado dos veios pela erosão e concentrado no leito dos rios por ser muito denso (19,3 g/cm³): ouro de aluvião.', cor: '#ffd23a', cor2: '#c88a10', valor: 20, uso: 'Valor e ligas.' },
    { id: 'turmalina', nome: 'Turmalina', formula: '(Na,Ca)(Li,Mg,Al)₃Al₆(BO₃)₃Si₆O₁₈(OH)₄', mohs: '7–7,5', traco: 'branco', brilho: 'vítreo', sistema: 'trigonal',
      hosp: 'Diques de pegmatito', amb: 'Cristaliza nos pegmatitos ricos em boro. A turmalina Paraíba é famosa pelo azul-neon.', cor: '#ff4f9a', cor2: '#3ad0a0', valor: 14, uso: 'Gema.' },
    { id: 'rubi', nome: 'Rubi', formula: 'Al₂O₃ (Cr)', mohs: '9', traco: 'branco', brilho: 'adamantino', sistema: 'trigonal',
      hosp: 'Mármore', amb: 'Coríndon colorido por cromo, formado no metamorfismo de calcários impuros.', cor: '#e8204e', cor2: '#ff8aa8', valor: 30, uso: 'Gema.' },
    { id: 'ametista', nome: 'Ametista', formula: 'SiO₂ (Fe³⁺)', mohs: '7', traco: 'branco', brilho: 'vítreo', sistema: 'trigonal',
      hosp: 'Geodos no basalto', amb: 'Bolhas de gás no derrame de lava são preenchidas por quartzo violeta — como em Ametista do Sul (RS).', cor: '#a650e8', cor2: '#e0b0ff', valor: 12, uso: 'Gema.' },
    { id: 'enxofre', nome: 'Enxofre nativo', formula: 'S', mohs: '1,5–2,5', traco: 'branco-amarelado', brilho: 'resinoso', sistema: 'ortorrômbico',
      hosp: 'Bordas de fumarolas', amb: 'Gases vulcânicos esfriam e depositam cristais amarelos ao redor das fumarolas.', cor: '#f4e04a', cor2: '#b8a020', valor: 4, uso: 'Pólvora, ácido sulfúrico.' },
    { id: 'diamante', nome: 'Diamante', formula: 'C', mohs: '10', traco: '—', brilho: 'adamantino', sistema: 'cúbico',
      hosp: 'Chaminé de kimberlito', amb: 'Formado a mais de 150 km de profundidade e trazido por erupções de kimberlito.', cor: '#aef0ff', cor2: '#ffffff', valor: 60, uso: 'Gema e abrasivo.' },
    { id: 'esmeralda', nome: 'Esmeralda', formula: 'Be₃Al₂Si₆O₁₈ (Cr, V)', mohs: '7,5–8', traco: 'branco', brilho: 'vítreo', sistema: 'hexagonal',
      hosp: 'Xisto no contato com pegmatito', amb: 'O berilo do pegmatito encontra o cromo do xisto: nasce a esmeralda (BA, GO, MG).', cor: '#16c45e', cor2: '#9affc4', valor: 45, uso: 'Gema.' },
  ];
  G.MIN = {};
  G.MINERAIS.forEach((m, i) => { m.i = i; G.MIN[m.id] = i; });

  // ---------------- biomas ----------------
  const B = (G.B = { ACAMP: 0, FLORESTA: 1, CIDADE: 2, SELVA: 3, CACHOEIRAS: 4, VULCAO: 5, CRISTAIS: 6 });
  G.BIOMAS = [
    { nome: 'Acampamento Base', sub: 'Bacia sedimentar — arenito e folhelho', cor: '#c79a62', luz: '#ffd28a' },
    { nome: 'Floresta dos Cogumelos Luminosos', sub: 'Arenitos com cobre sedimentar e carvão', cor: '#2fb7a0', luz: '#5ff0ff' },
    { nome: 'Ouralém, a Cidade Perdida', sub: 'Mármore lavrado pelos antigos', cor: '#e0c07a', luz: '#ffcf6a' },
    { nome: 'Selva das Raízes', sub: 'Granito e formação ferrífera bandada', cor: '#6cc048', luz: '#b0ff7a' },
    { nome: 'Vale das Cachoeiras', sub: 'Quartzito, xisto e pegmatitos', cor: '#4ab0e8', luz: '#9ae6ff' },
    { nome: 'Caldeira Adormecida', sub: 'Derrames de basalto e fumarolas', cor: '#e85a2a', luz: '#ff8a3a' },
    { nome: 'Câmara dos Cristais', sub: 'Pegmatito gigante e chaminé de kimberlito', cor: '#a070f0', luz: '#c89aff' },
  ];

  // ---------------- objetos ----------------
  // block: bloqueia passagem; hp: quebrável com martelo
  G.OBJ = {
    cogumelo: { block: true, hp: 3, nome: 'Cogumelo gigante' },
    cogumelinho: { block: false, nome: 'Cogumelos' },
    samambaia: { block: false, nome: 'Samambaia' },
    arvore: { block: true, hp: 5, nome: 'Árvore da selva' },
    arbusto: { block: false, nome: 'Arbusto' },
    flor: { block: false, nome: 'Flor luminosa' },
    pedregulho: { block: true, hp: 3, nome: 'Pedregulho' },
    estalagmite: { block: true, hp: 4, nome: 'Estalagmite (calcita)' },
    cristal: { block: true, hp: 4, nome: 'Drusa de quartzo' },
    cristalinho: { block: false, nome: 'Cristais' },
    obsidiana: { block: true, hp: 4, nome: 'Obsidiana (vidro vulcânico)' },
    fumarola: { block: false, nome: 'Fumarola' },
    tronco: { block: true, hp: 3, nome: 'Árvore petrificada' },
    junco: { block: false, nome: 'Juncos' },
    entulho: { block: false, nome: 'Entulho' },
    coluna: { block: true, nome: 'Coluna de Ouralém' },
    colunaq: { block: true, hp: 6, nome: 'Coluna caída' },
    estatua: { block: true, nome: 'Estátua do Rei-Geólogo' },
    braseiro: { block: true, nome: 'Braseiro antigo' },
    bau: { block: true, nome: 'Baú' },
    placa: { block: false, nome: 'Placa de pressão' },
    tabua: { block: true, nome: 'Pedestal' },
    altar: { block: true, nome: 'Altar do Coração' },
    selo: { block: true, nome: 'Portal Rúnico' },
    elevador: { block: true, nome: 'Elevador de mina' },
    barraca: { block: true, nome: 'Barraca' },
    bancada: { block: true, nome: 'Bancada de campo' },
    caixote: { block: true, hp: 2, nome: 'Caixote' },
    tocha: { block: false, nome: 'Tocha' },
    ossos: { block: false, nome: 'Ossos' },
    vitoria: { block: false, nome: 'Vitória-régia' },
    afloramento: { block: false, nome: 'Afloramento' },
  };

  // =================================================================
  G.genWorld = function (seed) {
    seed = seed >>> 0;
    const N = 120;
    const R = G.rng(seed);
    const W = {
      N, seed,
      t: new Uint8Array(N * N),
      b: new Uint8Array(N * N),
      ore: new Uint8Array(N * N),      // mineral+1
      hp: new Float32Array(N * N),
      mancha: new Uint8Array(N * N),   // halo de alteração no solo (mineral+1)
      ouro: new Uint8Array(N * N),     // brilho de ouro aluvionar no leito
      explored: new Uint8Array(N * N),
      obj: new Array(N * N).fill(null),
      fallDir: new Uint8Array(N * N),
      lights: [], shafts: [], spawns: [], traps: [], tabuas: [], braseiros: [],
    };
    const id = (W.id = (x, y) => y * N + x);
    const inb = (W.inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N);

    // ---- sítios das cavernas ----
    const sites = [
      { b: B.CIDADE, x: 60, y: 58, r: 15 },
      { b: B.ACAMP, x: 60, y: 104, r: 5.5 },
      { b: B.FLORESTA, x: 58, y: 84, r: 10 },
      { b: B.SELVA, x: 23, y: 70, r: 11 },
      { b: B.CACHOEIRAS, x: 97, y: 62, r: 13 },
      { b: B.VULCAO, x: 27, y: 25, r: 11 },
      { b: B.CRISTAIS, x: 94, y: 22, r: 11 },
    ];
    W.sites = sites;

    // ---- 1. biomas (Voronoi com distorção) e litologia de base ----
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const wx = x + (G.fbm(x * 0.05, y * 0.05, seed + 3) - 0.5) * 16;
      const wy = y + (G.fbm(x * 0.05, y * 0.05, seed + 7) - 0.5) * 16;
      let best = 1e9, bb = 0;
      for (const s of sites) {
        const d = Math.hypot(wx - s.x, wy - s.y) / (0.75 + s.r / 40);
        if (d < best) { best = d; bb = s.b; }
      }
      W.b[id(x, y)] = bb;
    }

    // estratigrafia / estrutura de cada domínio
    const ridged = (x, y, f, s) => 1 - Math.abs(2 * G.noise(x * f, y * f, s) - 1);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = id(x, y), b = W.b[i];
      let t = T.ARENITO;
      if (b === B.ACAMP || b === B.FLORESTA) {
        // camadas sedimentares sub-horizontais (estratificação)
        const band = Math.floor((y + (G.noise(x * 0.07, y * 0.07, seed + 11) - 0.5) * 6) / 2.2);
        t = (band % 3 === 0) ? T.FOLHELHO : T.ARENITO;
      } else if (b === B.SELVA) {
        // granito com faixa de itabirito dobrada
        const fold = x * 0.5 + y + Math.sin(x * 0.18) * 5 + (G.noise(x * 0.08, y * 0.08, seed + 13) - 0.5) * 6;
        t = ((fold % 14) + 14) % 14 < 5 ? T.ITABIRITO : T.GRANITO;
      } else if (b === B.CACHOEIRAS) {
        const fol = x - y * 0.6 + (G.noise(x * 0.09, y * 0.09, seed + 17) - 0.5) * 8;
        t = ((fol % 10) + 10) % 10 < 4 ? T.XISTO : T.QUARTZITO;
        if (ridged(x, y, 0.07, seed + 19) > 0.94) t = T.PEGMATITO; // diques
      } else if (b === B.CIDADE) {
        t = T.MARMORE;
      } else if (b === B.VULCAO) {
        t = T.BASALTO;
      } else if (b === B.CRISTAIS) {
        t = T.XISTO;
        if (G.fbm(x * 0.09, y * 0.09, seed + 23) > 0.56) t = T.PEGMATITO;
      }
      W.t[i] = t;
    }
    // chaminé de kimberlito na Câmara dos Cristais
    const kimb = { x: 104, y: 14, r: 4.2 };
    W.kimb = kimb;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (Math.hypot(x - kimb.x, (y - kimb.y) * 1.15) < kimb.r + (G.noise(x * 0.4, y * 0.4, seed) - 0.5) * 1.5)
        W.t[id(x, y)] = T.KIMBERLITO;
    }

    // ---- 2. escavar cavernas ----
    const open = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      for (let k = 0; k < sites.length; k++) {
        const s = sites[k];
        const d = Math.hypot(x - s.x, (y - s.y) * 1.08);
        const rr = s.r * (0.78 + 0.5 * G.fbm(x * 0.09, y * 0.09, seed + 31 + k));
        if (d < rr) { open[id(x, y)] = 1; W.b[id(x, y)] = s.b; }
      }
    }
    // túneis naturais (o resto, o geólogo escava!)
    const tunnel = (a, b2, w) => {
      const n = Math.ceil(Math.hypot(b2.x - a.x, b2.y - a.y) * 1.5);
      const ph = R() * 10;
      for (let s = 0; s <= n; s++) {
        const u = s / n;
        const px = G.lerp(a.x, b2.x, u) + Math.sin(u * 7 + ph) * 3.5 * Math.sin(u * Math.PI);
        const py = G.lerp(a.y, b2.y, u) + Math.cos(u * 5 + ph) * 3 * Math.sin(u * Math.PI);
        for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
          if (Math.hypot(ox, oy) <= w) {
            const xx = Math.round(px + ox), yy = Math.round(py + oy);
            if (inb(xx, yy)) open[id(xx, yy)] = 1;
          }
        }
      }
    };
    const S = (b) => sites.find((s) => s.b === b);
    tunnel(S(B.ACAMP), S(B.FLORESTA), 1.6);
    tunnel(S(B.FLORESTA), S(B.CIDADE), 1.7);
    tunnel(S(B.CIDADE), S(B.SELVA), 1.4);
    tunnel(S(B.CIDADE), S(B.CACHOEIRAS), 1.4);
    // bolsões (pequenas cavernas)
    for (let k = 0; k < 26; k++) {
      const cx = 8 + R() * (N - 16), cy = 8 + R() * (N - 16), r = 1.8 + R() * 2.2;
      for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++)
        if (inb(x, y) && Math.hypot(x - cx, y - cy) < r * (0.7 + 0.6 * G.noise(x * 0.5, y * 0.5, seed + k))) open[id(x, y)] = 1;
    }

    // ---- 3. pisos por bioma ----
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = id(x, y);
      if (!open[i]) continue;
      const b = W.b[i], n = G.noise(x * 0.2, y * 0.2, seed + 41), n2 = G.noise(x * 0.5, y * 0.5, seed + 43);
      let t = T.TERRA;
      switch (b) {
        case B.ACAMP: t = n > 0.6 ? T.GRAMA : T.TERRA; break;
        case B.FLORESTA: t = n > 0.66 ? T.TERRA : T.MUSGO; break;
        case B.SELVA: t = n > 0.68 ? T.RAIZ : n2 > 0.82 ? T.TERRA : T.GRAMA; break;
        case B.CACHOEIRAS: t = n > 0.62 ? T.PEDRA : T.GRAMA; break;
        case B.CIDADE: t = n2 > 0.8 ? T.GRAMA : T.RUINA; break;
        case B.VULCAO: t = T.CINZA; break;
        case B.CRISTAIS: t = n > 0.6 ? T.CRISTAL : T.PEDRA; break;
      }
      W.t[i] = t;
    }

    // ---- 4. borda de embasamento ----
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const e = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (e < 2 + G.noise(x * 0.3, y * 0.3, seed + 51) * 2.5) { W.t[id(x, y)] = T.EMBASAMENTO; open[id(x, y)] = 0; }
    }

    const setF = (x, y, t) => { if (inb(x, y)) { W.t[id(x, y)] = t; open[id(x, y)] = 1; } };
    const isOpen = (x, y) => inb(x, y) && open[id(x, y)];
    const put = (x, y, k, data) => {
      if (!inb(x, y)) return null;
      const o = Object.assign({ k, x, y }, data || {});
      if (G.OBJ[k] && G.OBJ[k].hp) o.hp = G.OBJ[k].hp;
      W.obj[id(x, y)] = o;
      return o;
    };

    // ---- 5. Vale das Cachoeiras: degraus de rocha, rios e poços ----
    const vf = S(B.CACHOEIRAS);
    const ledges = [vf.y - 6, vf.y + 3];
    for (const ly of ledges) {
      for (let x = vf.x - 18; x <= vf.x + 18; x++) {
        const yy = ly + Math.round(Math.sin(x * 0.4) * 0.6);
        if (isOpen(x, yy) && W.b[id(x, yy)] === B.CACHOEIRAS) { W.t[id(x, yy)] = T.QUARTZITO; open[id(x, yy)] = 0; }
      }
    }
    const rivers = [];
    for (const rx0 of [vf.x - 5, vf.x + 4]) {
      let rx = rx0;
      const pts = [];
      for (let y = vf.y - 16; y <= vf.y + 13; y++) {
        rx += Math.round((G.noise(y * 0.3, rx0, seed + 61) - 0.5) * 1.6);
        pts.push({ x: rx, y });
      }
      rivers.push(pts);
    }
    for (const pts of rivers) {
      for (const p of pts) {
        for (const ox of [0, 1]) {
          const x = p.x + ox, y = p.y, i = id(x, y);
          if (!inb(x, y) || W.b[i] !== B.CACHOEIRAS) continue;
          if (W.t[i] === T.QUARTZITO && !open[i] && ledges.some((l) => Math.abs(l - y) <= 1)) {
            W.t[i] = T.CASCATA; // queda d'água
            // poço de mergulho abaixo
            for (let dy = 1; dy <= 2; dy++) for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx, yy = y + dy;
              if (inb(xx, yy) && open[id(xx, yy)] && W.t[id(xx, yy)] !== T.CASCATA)
                W.t[id(xx, yy)] = (dy === 1 && dx === 0) ? T.FUNDA : T.AGUA;
            }
          } else if (open[i] || W.t[i] !== T.CASCATA) {
            if (W.t[i] !== T.FUNDA && W.t[i] !== T.CASCATA) { setF(x, y, T.AGUA); }
          }
        }
      }
    }
    // lago ao sul do vale
    const lk = { x: vf.x, y: vf.y + 10 };
    for (let y = lk.y - 4; y <= lk.y + 4; y++) for (let x = lk.x - 8; x <= lk.x + 8; x++) {
      if (!isOpen(x, y)) continue;
      const d = Math.hypot((x - lk.x) / 7.5, (y - lk.y) / 3.6) + (G.noise(x * 0.4, y * 0.4, seed + 71) - 0.5) * 0.3;
      if (d < 0.55) W.t[id(x, y)] = T.FUNDA; else if (d < 1) W.t[id(x, y)] = T.AGUA;
      else if (d < 1.25 && W.t[id(x, y)] !== T.AGUA) W.t[id(x, y)] = T.AREIA;
    }
    // ponte de madeira sobre o lago
    for (let x = lk.x - 9; x <= lk.x + 9; x++) {
      const i = id(x, lk.y);
      if (W.t[i] === T.FUNDA || W.t[i] === T.AGUA) W.t[i] = T.PONTE;
    }

    // ---- riacho na floresta ----
    const fl = S(B.FLORESTA);
    let sy = fl.y - 3;
    for (let x = fl.x - 14; x <= fl.x + 14; x++) {
      sy += Math.round((G.noise(x * 0.25, 3, seed + 73) - 0.5) * 1.4);
      for (const oy of [0, 1]) if (isOpen(x, sy + oy) && W.b[id(x, sy + oy)] === B.FLORESTA) W.t[id(x, sy + oy)] = T.AGUA;
    }
    // pequeno lago na selva
    const sv = S(B.SELVA);
    for (let y = sv.y - 3; y <= sv.y + 3; y++) for (let x = sv.x + 1; x <= sv.x + 8; x++) {
      if (!isOpen(x, y)) continue;
      const d = Math.hypot((x - sv.x - 4.5) / 3.6, (y - sv.y) / 2.6);
      if (d < 0.5) W.t[id(x, y)] = T.FUNDA; else if (d < 1) W.t[id(x, y)] = T.AGUA;
    }

    // ---- 6. lava na caldeira ----
    const vc = S(B.VULCAO);
    for (let y = vc.y - 12; y <= vc.y + 12; y++) for (let x = vc.x - 12; x <= vc.x + 12; x++) {
      if (!isOpen(x, y) || W.b[id(x, y)] !== B.VULCAO) continue;
      if (Math.hypot(x - vc.x, y - vc.y) < 3.5) continue; // plataforma central
      if (G.fbm(x * 0.14, y * 0.14, seed + 81) > 0.6) W.t[id(x, y)] = T.LAVA;
    }

    // ---- 7. Ouralém: templo, avenida, casas em ruínas ----
    const C = S(B.CIDADE);
    W.cidade = C;
    const tx0 = C.x - 5, tx1 = C.x + 5, ty0 = C.y - 8, ty1 = C.y - 1;
    for (let y = ty0 - 2; y <= ty1 + 14; y++) for (let x = tx0 - 3; x <= tx1 + 3; x++) setF(x, y, T.RUINA);
    for (let y = ty0; y <= ty1; y++) for (let x = tx0; x <= tx1; x++) {
      const edge = x === tx0 || x === tx1 || y === ty0 || y === ty1;
      if (edge) { W.t[id(x, y)] = T.TEMPLO; open[id(x, y)] = 0; } else setF(x, y, T.RUINA);
    }
    W.templo = { x0: tx0, x1: tx1, y0: ty0, y1: ty1 };
    W.porta = { x: C.x, y: ty1 };
    setF(C.x, ty1, T.RUINA);
    W.selo = put(C.x, ty1, 'selo', { aberto: false });
    W.altar = put(C.x, ty0 + 3, 'altar', { coracao: true });
    put(tx0 + 2, ty0 + 2, 'coluna'); put(tx1 - 2, ty0 + 2, 'coluna');
    put(tx0 + 2, ty1 - 2, 'coluna'); put(tx1 - 2, ty1 - 2, 'coluna');
    put(C.x - 2, ty1 + 2, 'estatua'); put(C.x + 2, ty1 + 2, 'estatua');
    W.braseiros.push(put(C.x - 1, ty1 + 3, 'braseiro', { aceso: false }));
    W.braseiros.push(put(C.x + 1, ty1 + 3, 'braseiro', { aceso: false }));
    // avenida para o sul ladeada de colunas
    const avY0 = ty1 + 5, avY1 = C.y + 13;
    for (let y = avY0; y <= avY1; y++) {
      for (let x = C.x - 1; x <= C.x + 1; x++) setF(x, y, T.RUINA);
      if ((y - avY0) % 2 === 0) {
        setF(C.x - 3, y, T.RUINA); setF(C.x + 3, y, T.RUINA);
        put(C.x - 3, y, R() < 0.25 ? 'colunaq' : 'coluna');
        put(C.x + 3, y, R() < 0.25 ? 'colunaq' : 'coluna');
      }
    }
    // armadilha da pedra rolante na avenida
    W.traps.push({ px: C.x, py: avY0 + 4, dx: 0, dy: -1, sx: C.x, sy: avY1 + 1, ativa: true });
    put(C.x, avY0 + 4, 'placa');
    // casas
    let casas = 0;
    for (let tries = 0; tries < 300 && casas < 14; tries++) {
      const w = 4 + Math.floor(R() * 3), h = 3 + Math.floor(R() * 2);
      const x0 = Math.floor(C.x - 14 + R() * 28), y0 = Math.floor(C.y - 12 + R() * 24);
      if (x0 + w > tx0 - 4 && x0 < tx1 + 4 && y0 + h > ty0 - 3 && y0 < avY1 + 2) continue;
      let ok = true;
      for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++)
        if (!isOpen(x, y) || W.b[id(x, y)] !== B.CIDADE || W.obj[id(x, y)] || W.t[id(x, y)] === T.TIJOLO) ok = false;
      if (!ok) continue;
      casas++;
      const door = Math.floor(R() * (w - 2)) + 1;
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const edge = x === x0 || x === x0 + w - 1 || y === y0 || y === y0 + h - 1;
        if (edge && !(y === y0 + h - 1 && x === x0 + door) && R() > 0.18) { W.t[id(x, y)] = T.TIJOLO; open[id(x, y)] = 0; }
        else if (!edge) W.t[id(x, y)] = T.RUINA;
      }
      if (R() < 0.6) put(x0 + 1 + Math.floor(R() * (w - 2)), y0 + 1, 'bau', { aberto: false });
    }
    // praças e colunas caídas
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(C.x - 14 + R() * 28), y = Math.floor(C.y - 13 + R() * 26);
      if (isOpen(x, y) && W.b[id(x, y)] === B.CIDADE && !W.obj[id(x, y)] && W.t[id(x, y)] === T.RUINA)
        put(x, y, R() < 0.5 ? 'entulho' : R() < 0.5 ? 'colunaq' : 'coluna');
    }

    // ---- 8. acampamento ----
    const A = S(B.ACAMP);
    for (let y = A.y - 4; y <= A.y + 3; y++) for (let x = A.x - 5; x <= A.x + 5; x++)
      if (Math.hypot(x - A.x, (y - A.y) * 1.2) < 4.6) setF(x, y, Math.abs(x - A.x) < 2 && y > A.y - 3 ? T.TERRA : T.GRAMA);
    W.elevador = put(A.x, A.y - 3, 'elevador');
    put(A.x + 3, A.y - 2, 'barraca');
    W.bancada = put(A.x - 3, A.y - 1, 'bancada');
    W.braseiros.push(put(A.x + 2, A.y + 1, 'braseiro', { aceso: true, base: true }));
    put(A.x - 3, A.y + 1, 'caixote'); put(A.x - 4, A.y, 'caixote');
    W.start = { x: A.x + 0.5, y: A.y + 0.5 };

    // ---- 9. tábuas rúnicas ----
    const tabSpots = [
      { b: B.VULCAO, x: vc.x, y: vc.y },
      { b: B.CRISTAIS, x: S(B.CRISTAIS).x, y: S(B.CRISTAIS).y },
      { b: B.CACHOEIRAS, x: vf.x + 1, y: vf.y - 11 },
    ];
    tabSpots.forEach((s, n) => {
      for (let y = s.y - 2; y <= s.y + 2; y++) for (let x = s.x - 2; x <= s.x + 2; x++)
        if (W.t[id(x, y)] === T.LAVA || !isOpen(x, y) || W.t[id(x, y)] === T.AGUA || W.t[id(x, y)] === T.FUNDA) setF(x, y, s.b === B.VULCAO ? T.CINZA : T.PEDRA);
      W.tabuas.push(put(s.x, s.y, 'tabua', { n, pega: false }));
      W.braseiros.push(put(s.x + 2, s.y + 1, 'braseiro', { aceso: false }));
    });
    // braseiros nos demais biomas
    W.braseiros.push(put(fl.x + 2, fl.y + 2, 'braseiro', { aceso: false }));
    W.braseiros.push(put(sv.x - 2, sv.y + 1, 'braseiro', { aceso: false }));
    W.braseiros.push(put(vf.x - 2, vf.y + 6, 'braseiro', { aceso: false }));
    W.braseiros = W.braseiros.filter(Boolean);
    for (const br of W.braseiros) setF(br.x, br.y, W.t[id(br.x, br.y)] < 32 && W.t[id(br.x, br.y)] !== T.AGUA ? W.t[id(br.x, br.y)] : T.PEDRA);

    // ---- 10. fumarolas (antes dos minérios: controlam o enxofre) ----
    const fumarolas = [];
    for (let k = 0; k < 60 && fumarolas.length < 9; k++) {
      const x = Math.floor(vc.x - 10 + R() * 20), y = Math.floor(vc.y - 10 + R() * 20);
      if (isOpen(x, y) && W.t[id(x, y)] === T.CINZA && !W.obj[id(x, y)] && Math.hypot(x - vc.x, y - vc.y) > 2.5) {
        put(x, y, 'fumarola'); fumarolas.push({ x, y });
      }
    }

    // ---- 11. MINÉRIOS (controle litológico) ----
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = id(x, y), t = W.t[i];
      if (!G.isWall(t) || t === T.EMBASAMENTO || t === T.TEMPLO || t === T.CASCATA) continue;
      const b = W.b[i];
      const nz = (k, f) => G.noise(x * f + k * 13.7, y * f - k * 7.3, seed + 100 + k);
      let m = -1;
      if (t === T.FOLHELHO) {
        if (nz(0, 0.22) > 0.62) m = G.MIN.carvao; // camadas de carvão
      } else if (t === T.ARENITO) {
        if (b === B.FLORESTA && nz(2, 0.2) > 0.78) m = G.MIN.malaquita;
        else if (b === B.ACAMP && nz(2, 0.2) > 0.84) m = G.MIN.malaquita;
      } else if (t === T.GRANITO) {
        if (ridged(x, y, 0.09, seed + 103) > 0.93) m = G.MIN.cassiterita; // veios de greisen
      } else if (t === T.ITABIRITO) {
        if (nz(4, 0.25) > 0.64) m = G.MIN.hematita; // bandas ricas
      } else if (t === T.QUARTZITO) {
        const v = ridged(x, y, 0.08, seed + 105);
        if (v > 0.955) m = G.noise(x * 0.6, y * 0.6, seed + 106) > 0.55 ? G.MIN.ouro : G.MIN.quartzo; // veios de quartzo aurífero
      } else if (t === T.XISTO) {
        // esmeralda: xisto em contato com pegmatito
        let contato = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (W.t[id(x + dx, y + dy)] === T.PEGMATITO) contato = true;
        if (contato && b === B.CRISTAIS && G.hash(x, y, seed + 107) > 0.72) m = G.MIN.esmeralda;
        else if (ridged(x, y, 0.1, seed + 108) > 0.965) m = G.MIN.quartzo;
      } else if (t === T.PEGMATITO) {
        const h = G.hash(x, y, seed + 109);
        if (b === B.CACHOEIRAS ? h > 0.8 : h > 0.86) m = G.MIN.turmalina;
        else if (h < 0.1) m = G.MIN.quartzo;
      } else if (t === T.MARMORE) {
        if (G.hash(x, y, seed + 111) > 0.955) m = G.MIN.rubi;
      } else if (t === T.BASALTO) {
        // geodos: pequenos bolsões arredondados
        if (nz(6, 0.45) > 0.83) m = G.MIN.ametista;
        // enxofre perto de fumarolas
        for (const f of fumarolas) if (Math.hypot(f.x - x, f.y - y) < 3.2 && G.hash(x, y, seed + 113) > 0.4) m = G.MIN.enxofre;
      } else if (t === T.KIMBERLITO) {
        if (G.hash(x, y, seed + 115) > 0.82) m = G.MIN.diamante;
      }
      if (m >= 0) W.ore[i] = m + 1;
    }

    // ---- ouro aluvionar: no leito dos rios abaixo dos veios ----
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = id(x, y);
      if (W.t[i] !== T.AGUA) continue;
      const b = W.b[i];
      if ((b === B.CACHOEIRAS && G.hash(x, y, seed + 121) > 0.72) || (b === B.FLORESTA && G.hash(x, y, seed + 122) > 0.9))
        W.ouro[i] = 1 + Math.floor(G.hash(x, y, seed + 123) * 3);
    }

    // ---- halos de alteração (solo manchado ao redor dos minérios) ----
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      const i = id(x, y);
      if (G.isWall(W.t[i]) || W.t[i] === T.AGUA || W.t[i] === T.FUNDA || W.t[i] === T.LAVA) continue;
      for (let dy = -2; dy <= 2 && !W.mancha[i]; dy++) for (let dx = -2; dx <= 2; dx++) {
        const o = W.ore[id(x + dx, y + dy)];
        if (o) {
          const mm = o - 1;
          if ((mm === G.MIN.malaquita || mm === G.MIN.hematita || mm === G.MIN.enxofre || mm === G.MIN.cassiterita) &&
            G.hash(x, y, seed + 131) < 0.7 - Math.hypot(dx, dy) * 0.18) { W.mancha[i] = o; break; }
        }
      }
    }

    // ---- 12. vegetação e decoração ----
    for (let y = 2; y < N - 2; y++) for (let x = 2; x < N - 2; x++) {
      const i = id(x, y), t = W.t[i];
      if (W.obj[i] || G.isWall(t)) continue;
      const b = W.b[i], r = G.hash(x, y, seed + 141), dens = G.noise(x * 0.18, y * 0.18, seed + 143);
      if (Math.hypot(x + 0.5 - W.start.x, y + 0.5 - W.start.y) < 4) continue;
      if (t === T.AGUA) {
        if ((b === B.FLORESTA || b === B.SELVA || b === B.CACHOEIRAS) && r < 0.05 && !W.ouro[i]) put(x, y, 'vitoria', { v: Math.floor(r * 100) });
        continue;
      }
      if (t === T.FUNDA || t === T.LAVA || t === T.PONTE) continue;
      // margem d'água: juncos
      let nearWater = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (W.t[id(x + dx, y + dy)] === T.AGUA) nearWater = true;
      const v = Math.floor(G.hash(x, y, seed + 145) * 1000);
      if (nearWater && b !== B.VULCAO && r < 0.25) { put(x, y, 'junco', { v }); continue; }
      if (b === B.FLORESTA) {
        if (r < 0.07 + dens * 0.06) put(x, y, 'cogumelo', { v, cor: G.hash(x, y, 9) < 0.6 ? 0 : 1 });
        else if (r < 0.2) put(x, y, 'cogumelinho', { v });
        else if (r < 0.3) put(x, y, 'samambaia', { v });
        else if (r < 0.34) put(x, y, 'flor', { v });
        else if (r < 0.36) put(x, y, 'pedregulho', { v });
      } else if (b === B.SELVA) {
        if (r < 0.06 + dens * 0.07) put(x, y, 'arvore', { v });
        else if (r < 0.2) put(x, y, 'arbusto', { v });
        else if (r < 0.28) put(x, y, 'samambaia', { v });
        else if (r < 0.33) put(x, y, 'flor', { v });
      } else if (b === B.CACHOEIRAS) {
        if (r < 0.06) put(x, y, 'samambaia', { v });
        else if (r < 0.09) put(x, y, 'pedregulho', { v });
        else if (r < 0.12) put(x, y, 'arbusto', { v });
        else if (r < 0.14) put(x, y, 'flor', { v });
      } else if (b === B.VULCAO) {
        if (r < 0.05) put(x, y, 'obsidiana', { v });
        else if (r < 0.08) put(x, y, 'tronco', { v });
        else if (r < 0.11) put(x, y, 'ossos', { v });
      } else if (b === B.CRISTAIS) {
        if (r < 0.06 + dens * 0.05) put(x, y, 'cristal', { v, cor: Math.floor(G.hash(x, y, 5) * 3) });
        else if (r < 0.13) put(x, y, 'estalagmite', { v });
        else if (r < 0.24) put(x, y, 'cristalinho', { v, cor: Math.floor(G.hash(x, y, 6) * 3) });
      } else if (b === B.ACAMP) {
        if (r < 0.06) put(x, y, 'cogumelinho', { v });
      } else if (b === B.CIDADE) {
        if (t === T.GRAMA && r < 0.15) put(x, y, 'arbusto', { v });
      }
      // estalagmites em bolsões fora das cavernas principais
      if (!W.obj[i] && r > 0.985) put(x, y, 'estalagmite', { v });
    }

    // ---- 13. baús espalhados ----
    let baus = 0;
    for (let k = 0; k < 400 && baus < 9; k++) {
      const x = 4 + Math.floor(R() * (N - 8)), y = 4 + Math.floor(R() * (N - 8)), i = id(x, y);
      if (W.obj[i] || !G.isFloorWalk(W.t[i]) || W.t[i] === T.AGUA || W.b[i] === B.ACAMP) continue;
      // de preferência em bolsões fechados (prêmio por escavar)
      let walls = 0;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inb(x + dx, y + dy) && G.isWall(W.t[id(x + dx, y + dy)])) walls++;
      if (walls < 18) continue;
      put(x, y, 'bau', { aberto: false }); baus++;
    }

    // ---- 14. clarabóias (fachos de luz do teto) ----
    W.shafts.push({ x: fl.x - 4, y: fl.y + 1, r: 3.5 });
    W.shafts.push({ x: sv.x - 3, y: sv.y - 3, r: 3.5 });
    W.shafts.push({ x: vf.x - 1, y: vf.y - 1, r: 4 });
    W.shafts.push({ x: C.x - 8, y: C.y + 6, r: 3 });

    // ---- 15. criaturas ----
    const spawnIn = (b, k, n) => {
      let c = 0;
      for (let tries = 0; tries < 500 && c < n; tries++) {
        const x = 3 + Math.floor(R() * (N - 6)), y = 3 + Math.floor(R() * (N - 6)), i = id(x, y);
        if (W.b[i] !== b || W.obj[i] || !G.isFloorWalk(W.t[i])) continue;
        if (Math.hypot(x - W.start.x, y - W.start.y) < 14) continue;
        W.spawns.push({ k, x: x + 0.5, y: y + 0.5 }); c++;
      }
    };
    spawnIn(B.FLORESTA, 'besouro', 4); spawnIn(B.FLORESTA, 'morcego', 2);
    spawnIn(B.SELVA, 'tatu', 4); spawnIn(B.SELVA, 'morcego', 2);
    spawnIn(B.CACHOEIRAS, 'besouro', 3); spawnIn(B.CACHOEIRAS, 'morcego', 3);
    spawnIn(B.CIDADE, 'tatu', 3); spawnIn(B.CIDADE, 'morcego', 2);
    spawnIn(B.VULCAO, 'salamandra', 5);
    spawnIn(B.CRISTAIS, 'aranha', 5); spawnIn(B.CRISTAIS, 'morcego', 2);

    // ---- 16. resistência das paredes ----
    for (let i = 0; i < N * N; i++) {
      const t = W.t[i];
      if (G.isWall(t)) W.hp[i] = G.ROCHAS[t].hp + (W.ore[i] ? 3 : 0);
    }

    // ---- 17. garantia de acesso (com escavação) aos objetivos ----
    const pass = (i) => {
      const t = W.t[i];
      if (t === T.EMBASAMENTO || t === T.TEMPLO || t === T.CASCATA || t === T.FUNDA || t === T.LAVA) return false;
      return true;
    };
    const reach = new Uint8Array(N * N);
    const q = [id(Math.floor(W.start.x), Math.floor(W.start.y))];
    reach[q[0]] = 1;
    while (q.length) {
      const c = q.pop(), cx = c % N, cy = (c / N) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (!inb(nx, ny)) continue;
        const j = id(nx, ny);
        if (!reach[j] && pass(j)) { reach[j] = 1; q.push(j); }
      }
    }
    W.reach = reach;
    // tábuas inacessíveis? cria ponte de pedra até a área alcançável
    for (const tb of W.tabuas) {
      let ok = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (reach[id(tb.x + dx, tb.y + dy)]) ok = true;
      if (!ok) {
        let x = tb.x, y = tb.y + 1;
        while (inb(x, y) && !reach[id(x, y)]) { if (W.t[id(x, y)] === T.LAVA || W.t[id(x, y)] === T.FUNDA) W.t[id(x, y)] = T.PONTE; y++; }
      }
    }

    // luzes estáticas
    W.rebuildLights = function () {
      W.lights = [];
      for (let i = 0; i < N * N; i++) {
        const o = W.obj[i];
        const x = (i % N) + 0.5, y = ((i / N) | 0) + 0.5;
        if (W.t[i] === T.LAVA && (i % 3 === 0)) W.lights.push({ x, y, r: 3.2, c: '#ff6a1a', f: 1 });
        if (W.t[i] === T.CASCATA) W.lights.push({ x, y: y + 0.5, r: 2.6, c: '#7fd8ff', f: 0 });
        if (!o) continue;
        switch (o.k) {
          case 'cogumelo': W.lights.push({ x, y: y - 0.6, r: 3.6, c: o.cor ? '#ff5ce0' : '#4ff0ff', f: 0.2 }); break;
          case 'cogumelinho': W.lights.push({ x, y, r: 1.4, c: '#5ff0d0', f: 0 }); break;
          case 'flor': W.lights.push({ x, y, r: 1.6, c: W.b[i] === B.SELVA ? '#c0ff6a' : '#ff9af0', f: 0 }); break;
          case 'cristal': W.lights.push({ x, y: y - 0.4, r: 3.4, c: ['#b080ff', '#60e0ff', '#ff70c8'][o.cor], f: 0.1 }); break;
          case 'cristalinho': W.lights.push({ x, y, r: 1.6, c: ['#b080ff', '#60e0ff', '#ff70c8'][o.cor], f: 0 }); break;
          case 'fumarola': W.lights.push({ x, y, r: 2, c: '#ffe04a', f: 0.5 }); break;
          case 'braseiro': if (o.aceso) W.lights.push({ x, y: y - 0.4, r: 6, c: '#ffa040', f: 1 }); break;
          case 'tocha': W.lights.push({ x, y: y - 0.3, r: 5, c: '#ffb050', f: 1 }); break;
          case 'altar': W.lights.push({ x, y: y - 0.4, r: o.coracao ? 6 : 2, c: '#ff3a6a', f: 0.3 }); break;
          case 'selo': W.lights.push({ x, y: y - 0.2, r: o.aberto ? 2 : 4, c: '#ffd84a', f: 0.3 }); break;
          case 'tabua': if (!o.pega) W.lights.push({ x, y: y - 0.4, r: 3.5, c: '#7affd8', f: 0.3 }); break;
          case 'elevador': W.lights.push({ x, y, r: 4, c: '#ffe0a0', f: 0.1 }); break;
          case 'estatua': W.lights.push({ x, y: y - 0.8, r: 1.6, c: '#ffd060', f: 0 }); break;
        }
      }
    };
    W.rebuildLights();
    return W;
  };
})();
