// Os efeitos da pedaleira no navegador, para a página de teste pedal-sax.html.
// É a mesma conta de Pedaleira/src/efeitos.cpp, pre.cpp e eq.cpp: mudou lá, mude aqui.
// Pedaleira/tools/host/web.sh compara a saída dos dois.
const B = 32;  // amostras por bloco, como na placa
const prender = (x, a, b) => x < a ? a : x > b ? b : x;
const VOLTA = 2 * Math.PI, K = 0.002;  // K: perto de 30 ms
const fr = Math.fround;  // a placa conta em 32 bits; nos valores que se acumulam, o arredondamento muda o som

const PADRAO = {
  gate: 0, gateLimiar: -65,
  chorus: 0, chorusVel: 0.8, chorusProf: 0.5, chorusMix: 0.5, chorusTipo: 0, chorusDetune: 7,
  delay: 0, delayTempo: 380, delayRep: 0.35, delayMix: 0.3,
  reverb: 0, reverbDur: 1.8, reverbBrilho: 0.5, reverbMix: 0.25, reverbTipo: 0, reverbInt: 0.5,
  comp: 0, compLimiar: -30, compRazao: 4, compAtaque: 10, compRetorno: 200, compNivel: 6, compMix: 1,
  wah: 0, wahSens: 0.5, wahFreq: 300, wahRes: 0.5, wahMix: 1, wahTipo: 0,
  eq: 0, eqModo: 0, eqF1: 120, eqF2: 400, eqF3: 2000, eqF4: 5000, eqG1: 0, eqG2: 0, eqG3: 0, eqG4: 0,
};

// ---- Compressor e touch wah (pre.cpp) ----
const G = 8;
class Pre {
  constructor(fs, a) {
    this.FS = fs; this.a = a;
    this.cEnv = this.cRed = this.cLiga = 0; this.cGanho = 1;
    this.cSolta = Math.exp(-G / (0.020 * fs));
    this.wEnv = this.wPos = this.wLiga = this.w1 = this.w2 = 0;
    this.wA = [1, 0, 0];
    this.wSobe = 1 - Math.exp(-G / (0.004 * fs));
    this.wDesce = 1 - Math.exp(-G / (0.110 * fs));
  }
  compressor(x, n) {
    const a = this.a, liga = a.comp > 0.5 ? prender(a.compMix, 0, 1) : 0;
    if (liga === 0 && this.cLiga < 1e-4) { this.cLiga = this.cEnv = this.cRed = 0; this.cGanho = 1; return; }
    const ka = 1 - Math.exp(-G * 1000 / (this.FS * Math.max(a.compAtaque, 0.1)));
    const kr = 1 - Math.exp(-G * 1000 / (this.FS * Math.max(a.compRetorno, 1)));
    const corta = 1 - 1 / Math.max(a.compRazao, 1);
    for (let i = 0; i < n; i += G) {
      let pico = 0;
      for (let k = 0; k < G; k++) pico = Math.max(pico, Math.abs(x[i + k]));
      this.cEnv = Math.max(pico, this.cEnv * this.cSolta);
      const passa = 6.0206 * Math.log2(this.cEnv + 1e-6) - a.compLimiar;
      const red = corta * (passa <= -3 ? 0 : passa < 3 ? (passa + 3) * (passa + 3) / 12 : passa);
      this.cRed += (red - this.cRed) * (red > this.cRed ? ka : kr);
      this.cLiga += (liga - this.cLiga) * 0.008;
      const alvo = 1 + this.cLiga * (2 ** ((a.compNivel - this.cRed) * 0.166096) - 1), passo = (alvo - this.cGanho) / G;
      for (let k = 0; k < G; k++) x[i + k] *= this.cGanho += passo;
      this.cGanho = alvo;
    }
  }
  wah(cru, x, n) {
    const a = this.a, liga = a.wah > 0.5 ? prender(a.wahMix, 0, 1) : 0;
    if (liga === 0 && this.wLiga < 1e-4) { this.wLiga = this.w1 = this.w2 = this.wEnv = 0; return; }
    const sens = 2 ** (6 * prender(a.wahSens, 0, 1)), q = 2 * 2 ** (2.3219 * prender(a.wahRes, 0, 1));
    const k = 1 / q, volume = 1.3 * Math.sqrt(q) * k, base = prender(a.wahFreq, 60, 1200) * Math.PI / this.FS;
    const A = this.wA;
    for (let i = 0; i < n; i += G) {
      let pico = 0;
      for (let j = 0; j < G; j++) pico = Math.max(pico, Math.abs(cru[i + j]));
      this.wEnv += (pico - this.wEnv) * (pico > this.wEnv ? this.wSobe : this.wDesce);
      let pos = 1 - 2 ** (-this.wEnv * sens);
      if (a.wahTipo > 0.5) pos = 1 - pos;
      this.wPos += (pos - this.wPos) * 0.08;
      const w = base * 2 ** (3 * this.wPos), g = w * (1 + w * w * (0.33333 + w * w * 0.13333));
      const n1 = 1 / (1 + g * (g + k)), n2 = g * n1, n3 = g * n2;
      let [a1, a2, a3] = A;
      const p1 = (n1 - a1) / G, p2 = (n2 - a2) / G, p3 = (n3 - a3) / G;
      A[0] = n1; A[1] = n2; A[2] = n3;
      for (let j = 0; j < G; j++) {
        a1 += p1; a2 += p2; a3 += p3;
        this.wLiga += (liga - this.wLiga) * 0.001;
        const e = x[i + j], v3 = e - this.w2;
        const v1 = a1 * this.w1 + a2 * v3, v2 = this.w2 + a2 * this.w1 + a3 * v3;
        this.w1 = 2 * v1 - this.w1 + 1e-18;
        this.w2 = 2 * v2 - this.w2;
        x[i + j] = e + this.wLiga * (volume * v1 - e);
      }
    }
  }
}

// ---- Equalizador (eq.cpp) ----
const EQ_FAIXAS = [
  [[60, 300, 120], [150, 1000, 400], [700, 5000, 2000], [2500, 10000, 5000]],
  [[30, 150, 60], [80, 600, 250], [400, 3000, 900], [1500, 7000, 3500]],
];
const EQ_Q = [[0.707, 0.9, 0.9, 0.707], [0.707, 1.0, 0.8, 0.707]];
class Eq {
  constructor(fs, a) {
    this.FS = fs; this.a = a; this.vez = 0;
    this.banda = [0, 1, 2, 3].map(() => ({ ganho: 0, freq: 0, q: 0.7, passa: true, c: new Float64Array(6), passo: new Float64Array(6), anda: 0, s1: 0, s2: 0 }));
  }
  calcular(b, i) {
    const a = 10 ** (b.ganho / 40);
    let g = Math.tan(Math.PI * 2 ** b.freq / this.FS), k = 1 / b.q, m0 = 1, m1, m2 = 0;
    if (i === 0) { g /= Math.sqrt(a); m1 = k * (a - 1); m2 = a * a - 1; }
    else if (i === 3) { g *= Math.sqrt(a); m0 = a * a; m1 = k * (1 - a) * a; m2 = 1 - a * a; }
    else { k /= a; m1 = k * (a * a - 1); }
    const c0 = 1 / (1 + g * (g + k));
    return [c0, g * c0, g * g * c0, m0, m1, m2];
  }
  processar(x, n) {
    const a = this.a, modo = a.eqModo > 0.5 ? 1 : 0, vez = this.vez = (this.vez + 1) % 4, v = this.banda[vez], f = EQ_FAIXAS[modo][vez];
    const ganho = a.eq > 0.5 ? prender(a['eqG' + (vez + 1)], -12, 12) : 0;
    const freq = Math.log2(prender(a['eqF' + (vez + 1)], f[0], f[1])), q = EQ_Q[modo][vez];
    if (v.passa && ganho !== 0) {
      v.passa = false; v.freq = freq; v.q = q; v.s1 = v.s2 = 0;
      v.c.set(this.calcular(v, vez));
    }
    if (!v.passa && (v.ganho !== ganho || v.freq !== freq || v.q !== q)) {
      v.ganho += (ganho - v.ganho) * 0.06; v.freq += (freq - v.freq) * 0.06; v.q += (q - v.q) * 0.06;
      if (Math.abs(v.ganho - ganho) < 0.005 && Math.abs(v.freq - freq) < 0.0005 && Math.abs(v.q - q) < 0.001) { v.ganho = ganho; v.freq = freq; v.q = q; }
      const novo = this.calcular(v, vez);
      for (let k = 0; k < 6; k++) v.passo[k] = (novo[k] - v.c[k]) / (n * 4);
      v.anda = 4;
    }
    if (v.ganho === 0 && ganho === 0 && !v.anda) v.passa = true;
    for (const b of this.banda) {
      if (b.passa) continue;
      const c = b.c, p = b.passo, anda = b.anda > 0;
      let { s1, s2 } = b;
      for (let i = 0; i < n; i++) {
        if (anda) for (let k = 0; k < 6; k++) c[k] += p[k];
        const v3 = x[i] - s2, v1 = c[0] * s1 + c[1] * v3, v2 = s2 + c[1] * s1 + c[2] * v3;
        s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
        x[i] = c[3] * x[i] + c[4] * v1 + c[5] * v2;
      }
      if (anda) b.anda--;
      b.s1 = s1 + 1e-18; b.s2 = s2;
    }
  }
}

// ---- Chorus (efeitos.cpp) ----
const CN = 2048, CM = CN - 1, VOZ_BASE = [0.0100, 0.0125, 0.0150];
const DT_MIN = 240, DT_MAX = 1200, SALTO_MIN = 240, SALTO_MAX = 960, EMENDA = 1024;
class Chorus {
  constructor(fs, a) {
    this.FS = fs; this.a = a; this.buf = new Float32Array(CN);
    this.pos = this.fase = this.antesE = this.antesD = this.mix = this.prof = this.tipo = this.detNivel = 0;
    this.antes = [0, 0, 0];
    this.det = [{ atraso: DT_MAX, velho: 0, emenda: 0 }, { atraso: DT_MIN, velho: 0, emenda: 0 }];
    this.salto = this.melhorT = 600; this.cand = SALTO_MIN; this.melhor = 1e9;
  }
  ler(atraso) {
    const k = Math.trunc(atraso), a = this.buf[(this.pos - k) & CM], b = this.buf[(this.pos - k - 1) & CM];
    return a + (b - a) * (atraso - k);
  }
  andarFase(n) { this.fase = fr(this.fase + VOLTA * this.a.chorusVel * n / this.FS); if (this.fase > VOLTA) this.fase = fr(this.fase - VOLTA); }
  andarProf() { return (this.prof = fr(this.prof + (this.a.chorusProf - this.prof) * 0.05)) * 0.0035 * this.FS; }
  classico(e, d, n, alvo) {
    this.andarFase(n);
    const p = this.andarProf(), base = 0.011 * this.FS, fimE = fr(base + p * Math.sin(this.fase)), fimD = fr(base + p * Math.cos(this.fase));
    if (this.antesE === 0) { this.antesE = fimE; this.antesD = fimD; }
    const pe = fr((fimE - this.antesE) / n), pd = fr((fimD - this.antesD) / n);
    for (let i = 0; i < n; i++) {
      this.buf[this.pos] = e[i];
      this.antesE = fr(this.antesE + pe); this.antesD = fr(this.antesD + pd);
      const m = this.mix = fr(this.mix + (alvo - this.mix) * K), seco = e[i] * (1 - 0.4 * m);
      e[i] = seco + m * 0.8 * this.ler(this.antesE);
      d[i] = seco + m * 0.8 * this.ler(this.antesD);
      this.pos = (this.pos + 1) & CM;
    }
    this.antesE = fimE; this.antesD = fimD;
  }
  medirSalto() {
    for (let c = 0; c < 2; c++) {
      let dif = 0, soma = 1e-9;
      for (let k = 0; k < 64; k++) {
        const q = this.pos - DT_MIN - 8 * k, a = this.buf[q & CM], b = this.buf[(q - this.cand) & CM];
        dif += (a - b) * (a - b); soma += a * a + b * b;
      }
      if (dif < this.melhor * soma) { this.melhor = dif / soma; this.melhorT = this.cand; }
      if ((this.cand += 4) > SALTO_MAX) { this.salto = this.melhorT; this.melhor = 1e9; this.cand = SALTO_MIN; }
    }
  }
  lerDetune(v, passo) {
    v.atraso = fr(v.atraso + passo);
    let r = this.ler(v.atraso);
    if (v.emenda > 0) { v.velho = fr(v.velho + passo); r += (this.ler(v.velho) - r) * (v.emenda / EMENDA); v.emenda--; }
    return r;
  }
  tres(e, d, n, alvo) {
    this.andarFase(n);
    const p = this.andarProf(), at = this.antes, passo = [], fim = [];
    for (let k = 0; k < 3; k++) {
      fim[k] = fr(VOZ_BASE[k] * this.FS + p * Math.sin(this.fase + k * (VOLTA / 3)));
      if (at[k] === 0) at[k] = fim[k];
      passo[k] = fr((fim[k] - at[k]) / n);
    }
    const cents = prender(this.a.chorusDetune, 0, 20), anda = fr(cents * 0.00057779), nivelDet = Math.min(1, cents * 0.5);
    this.medirSalto();
    const [sobe, desce] = this.det;
    if (!sobe.emenda && sobe.atraso < DT_MIN) { sobe.velho = sobe.atraso; sobe.atraso += this.salto; sobe.emenda = EMENDA; }
    if (!desce.emenda && desce.atraso > DT_MAX) { desce.velho = desce.atraso; desce.atraso -= this.salto; desce.emenda = EMENDA; }
    for (let i = 0; i < n; i++) {
      this.buf[this.pos] = e[i];
      for (let k = 0; k < 3; k++) at[k] = fr(at[k] + passo[k]);
      const m = this.mix = fr(this.mix + (alvo - this.mix) * K), seco = e[i] * (1 - 0.4 * m);
      const centro = 0.38 * this.ler(at[1]), nd = 0.42 * (this.detNivel = fr(this.detNivel + (nivelDet - this.detNivel) * K));
      e[i] = seco + m * (0.54 * this.ler(at[0]) + centro + nd * this.lerDetune(sobe, -anda));
      d[i] = seco + m * (0.54 * this.ler(at[2]) + centro + nd * this.lerDetune(desce, anda));
      this.pos = (this.pos + 1) & CM;
    }
    this.antes = fim;
  }
  processar(e, d, n) {
    const pedido = this.a.chorusTipo > 0.5 ? 1 : 0;
    if (pedido !== this.tipo && this.mix < 0.001) this.tipo = pedido;
    const alvo = pedido === this.tipo && this.a.chorus > 0.5 ? this.a.chorusMix : 0;
    this.tipo ? this.tres(e, d, n, alvo) : this.classico(e, d, n, alvo);
  }
}

// ---- Delay (efeitos.cpp) ----
class Delay {
  constructor(fs, a) {
    this.FS = fs; this.a = a; this.buf = new Float32Array(65536);
    this.pos = this.filtro = this.envio = this.mix = this.rep = 0;
    this.tempo = prender(a.delayTempo, 20, 1200) * 0.001 * fs;
  }
  processar(e, d, n) {
    const a = this.a, buf = this.buf, ligado = a.delay > 0.5 ? 1 : 0, alvo = fr(prender(a.delayTempo, 20, 1200) * 0.001 * this.FS), rep = prender(a.delayRep, 0, 0.9);
    for (let i = 0; i < n; i++) {
      this.tempo = fr(this.tempo + fr(fr(alvo - this.tempo) * fr(0.0003)));
      const k = Math.trunc(this.tempo), x = buf[(this.pos - k) & 65535], y = buf[(this.pos - k - 1) & 65535];
      const eco = x + (y - x) * (this.tempo - k);
      this.filtro += (eco - this.filtro) * 0.45;
      this.envio += (ligado - this.envio) * K; this.rep += (rep - this.rep) * K; this.mix += (a.delayMix - this.mix) * K;
      buf[this.pos] = 0.5 * (e[i] + d[i]) * this.envio + this.filtro * this.rep + 1e-18;
      this.pos = (this.pos + 1) & 65535;
      e[i] += eco * this.mix; d[i] += eco * this.mix;
    }
  }
}

// ---- Reverb (efeitos.cpp) ----
const L = 8, EN = 2048, EM = EN - 1, JANELA = 1600, MEIA = JANELA / 2;
const tipo = (comp, difusor, difGanho, espera, refl, reflGanho, corteMin, corteMax, grave, mod, modVel, oitava, nivel, intMod) =>
  ({ comp, difusor, difGanho, espera, refl, reflGanho, corteMin, corteMax, grave, mod, modVel, oitava, nivel, intMod });
const TIPOS = [
  tipo([1109, 1277, 1429, 1601, 1783, 1949, 2137, 2311], [241, 557], 0.6, 0, [], 0, 0.12, 0.80, 0, 0, 0, 0, 1),
  tipo([331, 397, 463, 541, 613, 691, 761, 839], [113, 337], 0.6, 0, [293, 479, 727, 1103], 0.5, 0.15, 0.70, 0, 0, 0, 0, 0.70),
  tipo([809, 929, 1049, 1171, 1303, 1447, 1579, 1723], [142, 107, 379, 277], 0.7, 0, [], 0, 0.30, 0.95, 0.02, 3, 0.9, 0, 0.80),
  tipo([1499, 1787, 2039, 2333, 2633, 2939, 3271, 3607], [241, 557, 379], 0.65, 1056, [], 0, 0.08, 0.60, 0, 4, 0.5, 0, 1.41),
  tipo([1109, 1277, 1429, 1601, 1783, 1949, 2137, 2311], [241, 557, 379], 0.6, 480, [], 0, 0.12, 0.75, 0, 22, 0.7, 0, 1.03, true),
  tipo([1499, 1787, 2039, 2333, 2633, 2939, 3271, 3607], [241, 557, 379], 0.65, 0, [], 0, 0.10, 0.60, 0.01, 8, 0.6, 0.6, 1.43),
];
class Reverb {
  constructor(fs, a) {
    this.FS = fs; this.a = a;
    this.x = new Float32Array(B); this.soma = new Float32Array(B);
    this.o = Array.from({ length: L }, () => new Float32Array(B));
    this.envio = this.mix = 0; this.int = a.reverbInt; this.fase = 0; this.oitava = 0; this.ganho = new Float64Array(L);
    this.troca = this.trocaAlvo = 1; this.limpar = 0;
    this.montar(0);
  }
  montar(t) {
    this.tipo = t; this.dur = -1; this.grave = 0; this.entPos = 0; this.nivel = 0;
    this.linha = TIPOS[t].comp.map(c => new Float32Array(c));
    this.pos = new Int32Array(L); this.filtro = new Float64Array(L); this.modAntes = new Float64Array(L);
    this.dif = TIPOS[t].difusor.map(c => new Float32Array(c)); this.difPos = this.dif.map(() => 0);
    this.ent = new Float32Array(EN);
  }
  bloco(e, d, n) {
    const a = this.a, t = TIPOS[this.tipo], { x, soma, o, ent } = this, dur = prender(a.reverbDur, 0.2, 6);
    if (dur !== this.dur) {
      this.dur = dur;
      for (let i = 0; i < L; i++) this.ganho[i] = 10 ** (-3 * t.comp[i] / (this.FS * dur));
      this.nivel = 0.5 * Math.min(1, Math.sqrt(1.5 / dur)) * t.nivel;
    }
    const liga = a.reverb > 0.5 ? 1 : 0, corte = t.corteMin + (t.corteMax - t.corteMin) * prender(a.reverbBrilho, 0, 1);
    for (let i = 0; i < n; i++) {
      this.envio += (liga - this.envio) * K;
      x[i] = 0.5 * (e[i] + d[i]) * this.envio + 1e-18;
      if (t.grave) { this.grave += (x[i] - this.grave) * t.grave; x[i] -= this.grave; }
    }
    const inten = this.int += (prender(a.reverbInt, 0, 1) - this.int) * 0.02;
    const oit = t.oitava * inten * (7 - 2 * inten) / 3, balanco = t.intMod ? t.mod * 2 * inten : t.mod;
    const p0 = this.entPos, refl = t.refl;
    for (let i = 0; i < n; i++) ent[(p0 + i) & EM] = x[i];
    this.entPos = (p0 + n) & EM;
    if (t.oitava) {
      for (let i = 0; i < n; i++) {
        if (++this.oitava >= JANELA) this.oitava = 0;
        const q = this.oitava, volta = q >= MEIA;
        const v = ent[(p0 + i - JANELA + q) & EM], w = ent[(p0 + i - JANELA + (volta ? q - MEIA : q + MEIA)) & EM];
        x[i] = x[i] * (1 - oit) + 1.6 * oit * (w + (v - w) * (volta ? JANELA - q : q) / MEIA);
      }
    } else if (t.espera) for (let i = 0; i < n; i++) x[i] = ent[(p0 + i - t.espera) & EM];
    for (let k = 0; k < this.dif.length; k++) {
      const b = this.dif[k], g = t.difGanho;
      let p = this.difPos[k];
      for (let i = 0; i < n; i++) {
        const y = b[p], v = x[i] - g * y;
        b[p] = v; x[i] = y + g * v;
        if (++p === b.length) p = 0;
      }
      this.difPos[k] = p;
    }
    let sf = 0, cf = 0;
    if (t.mod) {
      this.fase = fr(this.fase + VOLTA * t.modVel * n / this.FS);
      if (this.fase > VOLTA) this.fase = fr(this.fase - VOLTA);
      sf = balanco * Math.sin(this.fase); cf = balanco * Math.cos(this.fase);
    }
    soma.fill(0);
    for (let k = 0; k < L; k++) {
      const linha = this.linha[k], c = linha.length, s = o[k], g = this.ganho[k], anda = t.mod && k & 1;
      let f = this.filtro[k], m = this.modAntes[k], alvo = 0, passo = 0;
      if (anda) { alvo = balanco + (k & 2 ? sf : cf) * (k & 4 ? -1 : 1); passo = (alvo - m) / n; }
      for (let i = 0; i < n; i++) {
        m = fr(m + passo);
        const q = Math.trunc(m), b = (this.pos[k] + i + q) % c, v = linha[b];
        const lido = anda ? v + (linha[b + 1 === c ? 0 : b + 1] - v) * (m - q) : v;
        f += (lido - f) * corte;
        soma[i] += s[i] = f * g;
      }
      this.filtro[k] = f;
      if (anda) this.modAntes[k] = alvo;
    }
    for (let i = 0; i < n; i++) soma[i] = x[i] - soma[i] * (2 / L);
    for (let k = 0; k < L; k++) {
      const linha = this.linha[k], c = linha.length;
      let p = this.pos[k];
      for (let i = 0; i < n; i++) { linha[p] = soma[i] + o[k][i]; if (++p === c) p = 0; }
      this.pos[k] = p;
    }
    const passoTroca = (this.trocaAlvo - this.troca) / n;
    for (let i = 0; i < n; i++) {
      this.troca += passoTroca;
      this.mix += (a.reverbMix - this.mix) * K;
      const m = this.mix * this.nivel * this.troca;
      let p = o[0][i] - o[3][i] + o[4][i] - o[7][i];
      const q = o[1][i] - o[2][i] + o[5][i] - o[6][i];
      for (let k = 0; k < refl.length; k++) p += ent[(p0 + i - refl[k]) & EM] * t.reflGanho * (k & 1 ? -0.7 : 1);
      e[i] += m * (p - q); d[i] += m * (p + q);
    }
    this.troca = this.trocaAlvo;
  }
  processar(e, d, n) {
    const pedido = Math.trunc(prender(this.a.reverbTipo + 0.5, 0, TIPOS.length - 1));
    // a placa apaga a memória aos poucos, em 41 blocos mudos; aqui só se espera o mesmo tempo
    if (this.limpar && --this.limpar) return;
    if (this.limpar === 0 && this.aguarda) { this.aguarda = false; this.montar(pedido); this.envio = 0; }
    this.trocaAlvo = pedido === this.tipo ? 1 : Math.max(0, this.troca - 0.04);
    if (pedido !== this.tipo && this.troca <= 0) { this.limpar = 41; this.aguarda = true; return; }
    if (this.trocaAlvo > this.troca + 0.04) this.trocaAlvo = this.troca + 0.04;
    this.bloco(e, d, n);
  }
}

// A cadeia inteira, em blocos de B amostras: antes() e processar() do firmware
class Motor {
  constructor(fs, ajustes = {}) {
    const a = this.ajustes = { ...PADRAO, ...ajustes };
    this.pre = new Pre(fs, a); this.eq = new Eq(fs, a); this.chorus = new Chorus(fs, a); this.delay = new Delay(fs, a); this.reverb = new Reverb(fs, a);
    this.gNivel = 0; this.gGanho = 1; this.gEspera = 0; this.gAberto = true;
    this.gSoltar = Math.exp(-1 / (0.015 * fs)); this.gAbrir = 1 - Math.exp(-1 / (0.001 * fs)); this.gFechar = 1 - Math.exp(-1 / (0.060 * fs));
    this.gSegurar = Math.trunc(0.05 * fs);
  }
  antes(cru, x, n) { this.pre.compressor(x, n); this.pre.wah(cru, x, n); }
  gate(chave, x, n) {
    const ligado = this.ajustes.gate > 0.5, abre = 10 ** (this.ajustes.gateLimiar / 20), fecha = abre * 0.5;
    for (let i = 0; i < n; i++) {
      const a = Math.abs(chave[i]);
      this.gNivel = a > this.gNivel ? a : this.gNivel * this.gSoltar;
      if (this.gNivel > abre) { this.gAberto = true; this.gEspera = this.gSegurar; }
      else if (this.gNivel > fecha && this.gAberto) this.gEspera = this.gSegurar;
      else if (this.gEspera > 0) this.gEspera--;
      else this.gAberto = false;
      const alvo = !ligado || this.gAberto ? 1 : 0;
      this.gGanho += (alvo - this.gGanho) * (alvo > this.gGanho ? this.gAbrir : this.gFechar);
      x[i] *= this.gGanho;
    }
  }
  processar(chave, x, e, d, n) {
    e.set(x);
    this.gate(chave, e, n); this.eq.processar(e, n); this.chorus.processar(e, d, n); this.delay.processar(e, d, n); this.reverb.processar(e, d, n);
  }
}

// ---- O tocador, na linha de áudio do navegador ----
// Faz o papel do tarefaA/tarefaB em main.cpp, sem o amplificador (como no bypass da placa).
if (typeof registerProcessor === 'function') registerProcessor('pedal-sax', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.som = new Float32Array(0); this.banda = null; this.bg = this.bandaGanho = 0; this.pos = 0; this.tocando = false; this.de = 0; this.ate = 0;
    this.volume = 0; this.original = 0; this.originalAlvo = 0; this.entrada = 1; this.g = 1; this.saida = 1; this.gs = 1;
    this.cru = new Float32Array(B); this.x = new Float32Array(B); this.e = new Float32Array(B); this.be = new Float32Array(B); this.bd = new Float32Array(B); this.d = new Float32Array(B);
    this.pe = this.ps = this.blocos = 0;
    this.motor = new Motor(sampleRate);
    this.port.onmessage = ({ data: m }) => {
      if (m.som) { this.som = m.som; this.banda = m.banda; this.pos = m.pos; this.de = 0; this.ate = m.som.length; this.tocando = false; this.volume = 0; this.motor = new Motor(sampleRate, this.motor.ajustes); }
      if (m.ajustes) Object.assign(this.motor.ajustes, m.ajustes);
      if ('ir' in m) { this.pular = m.ir; if (!this.tocando) this.pos = m.ir; }
      for (const k of ['tocando', 'de', 'ate', 'originalAlvo', 'entrada', 'saida', 'bandaGanho']) if (k in m) this[k] = m[k];
    };
  }
  process(_, [[E, D]]) {
    const passo = 1 / 240;  // 5 ms: tocar, parar e pular sem estalo
    for (let b = 0; b < E.length; b += B) {
      const { cru, x, e, d, som, banda, be, bd } = this;
      for (let n = 0; n < B; n++) {
        const quer = this.tocando && this.pular === undefined;
        this.volume = quer ? Math.min(1, this.volume + passo) : Math.max(0, this.volume - passo);
        if (!this.volume && this.pular !== undefined) { this.pos = this.pular; this.pular = undefined; }
        this.g += (this.entrada - this.g) * 0.005;
        cru[n] = this.volume ? prender((som[this.pos] || 0) * this.volume * this.g, -1, 1) : 0;
        // a banda não passa pela pedaleira: soma no fim, na mesma posição do sax
        this.bg += (this.bandaGanho - this.bg) * 0.002;
        const gb = banda ? this.volume * this.bg : 0;
        be[n] = gb && (banda[0][this.pos] || 0) * gb;
        bd[n] = gb && (banda[1][this.pos] || 0) * gb;
        if (this.volume) {
          this.pos++;
          // no fim do trecho, 5 ms de saída antes de voltar ao começo
          if (this.pos >= this.ate - 240 && this.pular === undefined && this.tocando) this.pular = this.de;
        }
        this.pe = Math.max(this.pe, Math.abs(cru[n]));
      }
      x.set(cru);
      this.motor.antes(cru, x, B);
      const seco = 10 ** (-6 / 20);  // IGUALAR: o bypass sai da placa com a tensão que entrou
      for (let n = 0; n < B; n++) x[n] *= seco;
      this.motor.processar(cru, x, e, d, B);
      for (let n = 0; n < B; n++) {
        this.gs += (this.saida - this.gs) * 0.005;
        this.original += (this.originalAlvo - this.original) * 0.005;
        const o = this.original, l = (e[n] + (cru[n] * seco - e[n]) * o) * this.gs, r = (d[n] + (cru[n] * seco - d[n]) * o) * this.gs;
        this.ps = Math.max(this.ps, Math.abs(l), Math.abs(r));
        E[b + n] = prender(l, -0.999, 0.999) + be[n];
        if (D) D[b + n] = prender(r, -0.999, 0.999) + bd[n];
      }
    }
    if (++this.blocos % 16 === 0) { this.port.postMessage({ pos: this.pos, pe: this.pe, ps: this.ps }); this.pe = this.ps = 0; }
    return true;
  }
});
else if (typeof module !== 'undefined') module.exports = { Motor, PADRAO, B };
