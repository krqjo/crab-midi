// Sons da página de backing track (backing-track.html). Parte é gravação de instrumento real (sons/*.m4a,
// listadas em backing-gravacoes.js, feito por tools/backing_gravacoes.py); o resto é calculado aqui.
// Toda gravação tem um som calculado de reserva, para quando o arquivo não carrega.
// Percussao[nome].f(sr, kit) e Instrumentos[nome].nota(sr, hz) devolvem um Float32Array.
(function (raiz) {
'use strict';
const TAU = 2 * Math.PI;
function dado(s) { return () => { s = s + 0x6D2B79F5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
const novo = (sr, s) => new Float32Array(Math.ceil(sr * s));
const soma = (...xs) => { const r = new Float32Array(Math.max(...xs.map(x => x.length))); for (const x of xs) for (let i = 0; i < x.length; i++) r[i] += x[i]; return r; };
// filtro biquad (receitas do Audio EQ Cookbook)
function filtro(x, sr, tipo, f, q = .707) {
  const w = TAU * Math.min(f, sr * .47) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q);
  let b0, b1, b2;
  if (tipo === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (tipo === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else { b0 = a; b1 = 0; b2 = -a; }
  const a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
// pele: senoide que cai de f0 para f1
function pele(sr, f0, f1, queda, dur, g = 1) {
  const y = novo(sr, dur * 6); let fase = 0;
  for (let i = 0; i < y.length; i++) { const s = i / sr; fase += TAU * (f1 + (f0 - f1) * Math.exp(-s / queda)) / sr; y[i] = g * Math.sin(fase) * Math.exp(-s / dur) * Math.min(1, s / .0008); }
  return y;
}
let variante = 0;   // 0 a 2: muda o sorteio do chiado e, de leve, a afinação
function chiado(sr, dur, g = 1, ataque = .0005, semente = 1) {
  const r = dado(semente + 97 * variante), y = novo(sr, dur * 6 + ataque);
  for (let i = 0; i < y.length; i++) { const s = i / sr; y[i] = g * (r() * 2 - 1) * (s < ataque ? s / ataque : Math.exp(-(s - ataque) / dur)); }
  return y;
}
// parciais: [frequência, volume, duração]
function metal(sr, lista, quadrada) {
  const y = novo(sr, Math.max(...lista.map(p => p[2])) * 6);
  lista.forEach(([f, g, d], k) => { for (let i = 0; i < y.length; i++) { const s = i / sr, v = Math.sin(TAU * f * s + k * 1.7); y[i] += g * (quadrada ? Math.sign(v) : v) * Math.exp(-s / d); } });
  return y;
}
const SEIS = [205.3, 304.4, 369.6, 522.7, 540, 800];
const prato = (sr, d, afina, corte, mix) => filtro(soma(metal(sr, SEIS.map(f => [f * afina, .17, d]), true), chiado(sr, d, mix, .0004, 7)), sr, 'hp', corte, .8);
const soalhas = (sr, d, g) => filtro(soma(metal(sr, [[6100, .22, d], [7350, .2, d * .8], [8900, .2, d], [10400, .15, d * .7]]), chiado(sr, d * .7, .6, .002, 5)), sr, 'hp', 5200).map(v => v * g);
const estalo = (sr, f, d, g, q = .9) => filtro(chiado(sr, d, 1, .0004, 11), sr, 'bp', f, q).map(v => v * g);

// pele com os modos de um tambor de verdade (não só uma senoide): é o que dá corpo em caixa pequena
function tambor(sr, f, dur, { sobe = .25, queda = .02, brilho = 1, modos = [[1, 1, 1], [1.59, .5, .5], [2.14, .32, .36], [2.3, .2, .3], [2.65, .2, .25], [2.92, .14, .2], [3.6, .1, .15]] } = {}) {
  f *= 1 + (variante - 1) * .008;
  return soma(...modos.map(([r, g, d], i) => pele(sr, f * r * (1 + sobe), f * r, queda, dur * d, g * (i ? brilho : 1))));
}
const satura = (y, k) => { const q = Math.tanh(k); return y.map(v => Math.tanh(k * v) / q); };
const pico1 = y => { let p = 0; for (const v of y) p = Math.max(p, Math.abs(v)); return y.map(v => v / (p || 1)); };
const atrasa = (sr, y, s, g = 1) => { const n = Math.round(sr * s), r = new Float32Array(y.length + n); for (let i = 0; i < y.length; i++) r[i + n] = y[i] * g; return r; };
// platinelas: pares de discos que batem várias vezes, cada par com a sua afinação
function platinelas(sr, dur, batidas, semente = 30) {
  const r = dado(semente + variante * 13), l = [];
  for (let k = 0; k < batidas; k++) {
    const at = k * .006 + r() * .007, f = 1 + (r() - .5) * .12, parciais = [3900, 5150, 6420, 7800, 9350, 11200].map(h => [h * f * (1 + (r() - .5) * .05), .1 + r() * .16, dur * (.5 + r() * .8)]);
    l.push(atrasa(sr, soma(metal(sr, parciais), chiado(sr, dur * .35, .5, .0008, 40 + k)), at, 1 - k * .14));
  }
  return filtro(soma(...l), sr, 'hp', 3300);
}

// cuíca: a mão escorrega na varinha e a pele geme. Quase uma voz: poucos harmônicos, altura que desliza,
// um sopro de atrito no mesmo ritmo da nota e a boca do tambor por cima
function cuica(sr, f0, f1, dur, curva = 1) {
  const y = novo(sr, dur + .09), r = dado(70 + variante), jeito = 1 + (variante - 1) * .03; let fase = 0, treme = 0, ar = 0;
  for (let i = 0; i < y.length; i++) {
    const s = i / sr, x = Math.min(1, s / dur); treme += .002 * (r() * 2 - 1 - treme);
    const f = jeito * (f0 + (f1 - f0) * Math.pow(x, curva)) * (1 + .25 * treme + .008 * Math.sin(TAU * 27 * s)); fase += TAU * f / sr;
    const forte = Math.sin(Math.PI * Math.min(1, .12 + .88 * x) ** .8) * .6 + .4; let v = 0;
    for (let n = 1; n <= 7; n++) v += Math.sin(n * fase + .6 * n) * Math.pow(n, -1.25) * (n === 2 ? 1.5 : 1) * Math.pow(forte, n * .5);
    ar += .35 * ((r() * 2 - 1) - ar);
    y[i] = (v + ar * .55 * (.5 + .5 * Math.sin(fase))) * forte * Math.min(1, s / .022) * (s < dur ? 1 : Math.exp(-(s - dur) / .016));
  }
  return filtro(soma(y.map(v => v * .5), filtro(y, sr, 'bp', 860, 1.6).map(v => v * .9), filtro(y, sr, 'bp', 2100, 2).map(v => v * .4)), sr, 'hp', 240);
}

// Prato de condução. Poucas frequências fixas soam como sino; um prato tem modos demais para o ouvido separar.
// O prato é sempre o mesmo (frequências fixas); o que muda em cada variação é onde a baqueta bate.
function conducao(sr) {
  const fixo = dado(81), bate = dado(90 + variante), y = novo(sr, 2.4);
  const modo = (f, g, d) => {   // senoide que morre, por recorrência: são mais de cem
    const r = Math.exp(-1 / (d * sr)), c = 2 * r * Math.cos(TAU * f / sr), r2 = r * r, fase = TAU * bate(), n = Math.min(y.length, Math.ceil(d * 7 * sr));
    let a = Math.sin(fase - TAU * f / sr) / r, b = Math.sin(fase);
    for (let i = 0; i < n; i++) { y[i] += g * b; const z = c * b - r2 * a; a = b; b = z; }
  };
  // corpo: de 300 Hz a 12 kHz, com os agudos morrendo antes
  for (let k = 0; k < 130; k++) { const f = 300 * Math.pow(40, (k + fixo()) / 130); modo(f, (.35 + .65 * bate()) * (f < 1200 ? .2 : f < 2600 ? .4 : f < 7000 ? .68 : .6), (.25 + .5 * fixo()) * Math.pow(2500 / f, .35)); }
  // ataque da baqueta: um feixe de modos curtos, sem nota definida
  for (let k = 0; k < 45; k++) modo(2300 + 5200 * fixo(), .9 + .8 * bate(), .018 + .05 * fixo());
  const fim = Math.round(sr * .3); for (let i = 0; i < fim; i++) y[y.length - 1 - i] *= i / fim;
  const som = pico1(y), tic = soma(estalo(sr, 4600, .0035, 1.1), estalo(sr, 2100, .006, .5)), chia = filtro(filtro(chiado(sr, .28, 1, .006, 83), sr, 'hp', 4200), sr, 'lp', 11000);
  return filtro(soma(som, tic, chia.map(v => v * .16)), sr, 'hp', 320);
}

// naipe: quantas pessoas tocam juntas, cada uma um pouco fora da outra.
// kit: 0 acústico, 1 seco, 2 eletrônico. v é o volume do som na mistura.
const Percussao = {
  bumbo: { nome: 'Bumbo', v: 1.2, f: (sr, k) => soma(pele(sr, [150, 130, 190][k], [52, 62, 45][k], [.022, .016, .035][k], [.13, .075, .33][k]), estalo(sr, [2600, 1900, 3200][k], .006, [.5, .6, .25][k])) },
  caixa: { nome: 'Caixa', v: .95, f: (sr, k) => soma(pele(sr, [260, 300, 240][k], [186, 215, 176][k], .012, [.075, .045, .09][k], .8), pele(sr, 420, [331, 372, 330][k], .01, .04, .35), filtro(chiado(sr, [.095, .055, .12][k], .85, .0006, 3), sr, 'hp', [1500, 1900, 1100][k])) },
  aro: { nome: 'Aro', v: .75, f: sr => soma(metal(sr, [[1720, .6, .014], [2480, .35, .009], [820, .5, .02]]), estalo(sr, 3000, .004, .8)) },
  chimbal: { nome: 'Chimbal fechado', v: .42, f: (sr, k) => prato(sr, [.032, .022, .036][k], [1.35, 1.5, 1][k], [7200, 7800, 7000][k], [.5, .55, .12][k]) },
  aberto: { nome: 'Chimbal aberto', v: .42, f: (sr, k) => prato(sr, [.2, .12, .22][k], [1.35, 1.5, 1][k], [6600, 7400, 7000][k], [.45, .5, .12][k]) },
  pe: { nome: 'Chimbal no pé', v: .34, f: sr => prato(sr, .024, 1.2, 5200, .6) },
  ride: { nome: 'Prato de condução', v: .72, f: conducao },
  ataque: { nome: 'Prato de ataque', v: .42, f: (sr, k) => prato(sr, [.55, .4, .6][k], 1.62, 3600, .8) },
  tomAlto: { nome: 'Tom agudo', v: .8, f: (sr, k) => soma(pele(sr, 215, 150, .03, [.16, .09, .2][k]), estalo(sr, 2400, .006, .35)) },
  tomGrave: { nome: 'Tom grave', v: .9, f: (sr, k) => soma(pele(sr, 140, 92, .035, [.2, .12, .26][k]), estalo(sr, 1900, .006, .35)) },
  vassoura: { nome: 'Vassourinha', v: .75, f: sr => filtro(filtro(chiado(sr, .07, 1, .028, 4), sr, 'hp', 1100), sr, 'lp', 7000) },
  surdo: { nome: 'Surdo de primeira', g: 'surdo', vg: 1.92, perc: 1, v: 1, f: sr => satura(pico1(soma(tambor(sr, 68, .34, { sobe: .3, queda: .03 }), estalo(sr, 420, .016, 1.1), estalo(sr, 1600, .006, .35))), 2.2) },
  surdo2: { nome: 'Surdo de segunda', g: 'surdo2', vg: 1.49, perc: 1, v: .8, f: sr => satura(pico1(soma(tambor(sr, 88, .24, { sobe: .25, queda: .025 }), estalo(sr, 520, .014, 1), estalo(sr, 1800, .006, .3))), 2) },
  surdoAbafado: { nome: 'Surdo abafado', g: 'surdoAbafado', vg: 1.14, perc: 1, v: .7, f: sr => satura(pico1(soma(tambor(sr, 82, .07, { brilho: .7 }), estalo(sr, 600, .012, 1.1))), 1.8) },
  tanta: { nome: 'Tantã', g: 'tanta', vg: 1.49, perc: 1, v: .78, f: sr => satura(pico1(soma(tambor(sr, 122, .15, { sobe: .18, queda: .016 }), estalo(sr, 620, .012, 1.1), estalo(sr, 1700, .005, .4))), 2) },
  repiqueMao: { nome: 'Repique de mão', g: 'repiqueMao', vg: 0.81, perc: 1, v: .42, f: sr => satura(pico1(soma(tambor(sr, 335, .05, { sobe: .08, queda: .006, brilho: 1.2 }), estalo(sr, 2100, .012, 1.5), metal(sr, [[1830, .2, .05], [2960, .16, .035], [4480, .1, .025]]))), 1.8) },
  repique: { nome: 'Repique', g: 'repique', vg: 1.08, perc: 1, v: .55, f: sr => satura(pico1(soma(tambor(sr, 268, .085, { sobe: .12, queda: .008 }), estalo(sr, 2600, .012, 1.3), estalo(sr, 5200, .005, .7))), 1.8) },
  caixaSamba: { nome: 'Caixa de samba', g: 'caixaSamba', vg: 0.78, perc: 1, naipe: 2, v: .46, f: sr => { const e = filtro(filtro(chiado(sr, .05, 1, .0006, 51), sr, 'hp', 1900), sr, 'lp', 9500); return satura(pico1(soma(tambor(sr, 232, .04, { sobe: .15, queda: .006, brilho: .8 }).map(v => v * .55), e, atrasa(sr, e, .011, .45), atrasa(sr, e, .021, .25))), 1.5); } },
  tamborim: { nome: 'Tamborim', g: 'tamborim', vg: 1.11, perc: 1, naipe: 3, v: .6, f: sr => { const b = soma(tambor(sr, 468, .05, { sobe: .1, queda: .004, modos: [[1, 1, 1], [1.59, .8, .7], [2.14, .6, .55], [2.65, .5, .4], [3.5, .4, .3], [4.9, .25, .2]] }), estalo(sr, 3100, .009, 2), estalo(sr, 6200, .004, 1)); return satura(pico1(soma(b, atrasa(sr, b, .0035, .4))), 2); } },
  pandeiro: { nome: 'Pandeiro, platinela', g: 'pandeiro', vg: 1.02, perc: 1, v: .6, f: sr => platinelas(sr, .034, 3) },
  pandeiroGrave: { nome: 'Pandeiro, grave', g: 'pandeiroGrave', vg: 1.63, perc: 1, v: .72, f: sr => satura(soma(pico1(soma(tambor(sr, 102, .15, { sobe: .2, queda: .02, brilho: .7 }), estalo(sr, 700, .01, .8))), pico1(platinelas(sr, .03, 2)).map(v => v * .28)), 1.6) },
  pandeiroTapa: { nome: 'Pandeiro, tapa', g: 'pandeiroTapa', vg: 1.11, perc: 1, v: .62, f: sr => satura(soma(pico1(soma(estalo(sr, 950, .02, 1.6), estalo(sr, 2400, .012, 1.5), tambor(sr, 310, .025, { sobe: .1 }).map(v => v * .4))), pico1(platinelas(sr, .045, 4)).map(v => v * .45)), 1.6) },
  ganza: { nome: 'Ganzá', g: 'ganza', vg: 1.49, perc: 1, naipe: 2, v: .85, f: sr => { const r = dado(60 + variante), y = novo(sr, .11); for (let k = 0; k < 90; k++) { const t = .004 + Math.pow(r(), .8) * .05, i0 = Math.round(t * sr), g = Math.exp(-Math.abs(t - .022) / .014) * (.4 + r() * .6), d = .0012 + r() * .002; for (let i = 0; i < sr * .01 && i0 + i < y.length; i++) y[i0 + i] += g * (r() * 2 - 1) * Math.exp(-i / sr / d); } return filtro(filtro(y, sr, 'hp', 3600), sr, 'lp', 12500); } },
  reco: { nome: 'Reco-reco', g: 'reco', vg: 0.6, perc: 1, v: .32, f: sr => { const y = novo(sr, .2), c = estalo(sr, 3300, .0035, 1, 2.2); for (let k = 0; k < 15; k++) { const i0 = Math.round(sr * (k * .0088 + .0006 * ((k * 7 + variante) % 3))), g = .45 + .55 * Math.sin(Math.PI * (k + 1) / 16); for (let i = 0; i < c.length && i0 + i < y.length; i++) y[i0 + i] += g * c[i]; } return y; } },
  cuicaAlta: { nome: 'Cuíca aguda', perc: 1, v: .34, f: sr => cuica(sr, 470, 760, .16, 1.4) },
  cuicaBaixa: { nome: 'Cuíca grave', perc: 1, v: .36, f: sr => cuica(sr, 345, 300, .19, .7) },
  agogoAlto: { nome: 'Agogô agudo', g: 'agogoAlto', vg: 1.14, perc: 1, v: .42, f: sr => soma(metal(sr, [[1046, .6, .09], [1560, .35, .06], [2860, .25, .035], [4300, .12, .02]]), estalo(sr, 4200, .003, .4)) },
  agogoBaixo: { nome: 'Agogô grave', g: 'agogoBaixo', vg: 0.92, perc: 1, v: .4, f: sr => soma(metal(sr, [[740, .6, .1], [1105, .35, .07], [2030, .25, .04], [3050, .12, .02]]), estalo(sr, 3200, .003, .4)) },
  trianguloAberto: { nome: 'Triângulo aberto', g: 'trianguloAberto', vg: 0.71, perc: 1, v: .24, f: sr => metal(sr, [[3080, .35, .3], [5210, .4, .26], [7900, .3, .2], [9640, .2, .14]]) },
  trianguloFechado: { nome: 'Triângulo fechado', g: 'trianguloFechado', vg: 0.57, perc: 1, v: .22, f: sr => metal(sr, [[3080, .35, .02], [5210, .4, .024], [7900, .3, .018], [9640, .2, .012]]) },
  zabumba: { nome: 'Zabumba', g: 'zabumba', vg: 1.75, perc: 1, v: 1, f: sr => satura(pico1(soma(tambor(sr, 76, .21, { sobe: .35, queda: .022, brilho: .9 }), estalo(sr, 520, .014, 1.1), estalo(sr, 1900, .005, .4))), 2.2) },
  bacalhau: { nome: 'Bacalhau da zabumba', g: 'bacalhau', vg: 0.6, perc: 1, v: .5, f: sr => satura(pico1(soma(estalo(sr, 2300, .012, 1.8, .7), tambor(sr, 255, .03, { sobe: .08 }).map(v => v * .5), atrasa(sr, estalo(sr, 3400, .006, .8), .004))), 1.5) },
  alfaia: { nome: 'Alfaia', g: 'alfaia', vg: 1.48, perc: 1, v: 1, f: sr => satura(pico1(soma(tambor(sr, 84, .25, { sobe: .3, queda: .025 }), estalo(sr, 800, .014, 1.2), estalo(sr, 2600, .005, .5))), 2.4) },
  conga: { nome: 'Conga aberta', g: 'conga', vg: 1.02, perc: 1, v: .66, f: sr => satura(pico1(soma(tambor(sr, 205, .15, { sobe: .08, queda: .01, brilho: .6 }), estalo(sr, 900, .01, .9), estalo(sr, 2600, .004, .35))), 1.5) },
  congaTapa: { nome: 'Conga, tapa', g: 'congaTapa', vg: 0.99, perc: 1, v: .55, f: sr => satura(pico1(soma(tambor(sr, 330, .035, { sobe: .05, brilho: 1.4 }), estalo(sr, 1900, .018, 2, 1.1), estalo(sr, 4200, .006, .8))), 1.8) },
  sino: { nome: 'Sino', g: 'sino', vg: 0.45, perc: 1, v: .3, f: sr => filtro(metal(sr, [[562, .5, .09], [845, .5, .07]], true), sr, 'bp', 1700, .7) },
  palmas: { nome: 'Palmas', g: 'palmas', vg: 1.06, perc: 1, v: .5, f: sr => { const r = dado(8), y = novo(sr, .4); for (let i = 0; i < y.length; i++) { const s = i / sr; let e = Math.exp(-Math.max(0, s - .022) / .05) * (s >= .022); for (const o of [0, .0095, .017]) if (s >= o && s < .022) e = Math.max(e, .9 * Math.exp(-(s - o) / .004)); y[i] = (r() * 2 - 1) * e; } return filtro(y, sr, 'bp', 1250, .9); } },
};

// corda pulsada (Karplus-Strong com afinação fina por passa-tudo)
function corda(sr, f, { t60, brilho, macio = .5, ponto = .18, dur = 3, semente = 2 }) {
  const P = sr / f, N = Math.floor(P - macio - .1), d = P - macio - N, c = (1 - d) / (1 + d);
  const r = dado(semente + Math.round(f)), linha = new Float32Array(N), g = Math.pow(10, -3 / (f * t60));
  let lp = 0; const a = 1 - Math.exp(-TAU * brilho / sr);
  for (let volta = 0; volta < 2; volta++) for (let i = 0; i < N; i++) { lp += a * ((r() * 2 - 1) - lp); linha[i] = lp; }
  const k = Math.max(1, Math.round(N * ponto)), ex = linha.map((v, i) => v - linha[(i - k + N) % N]);
  let m = 0, p = 0; for (const v of ex) m += v / N; for (let i = 0; i < N; i++) { ex[i] -= m; p = Math.max(p, Math.abs(ex[i])); }
  const y = novo(sr, dur); let ant = 0, x1 = 0, y1 = 0;
  for (let i = 0, j = 0; i < y.length; i++) {
    const v = ex[j]; y[i] = v / p;
    const s = g * ((1 - macio) * v + macio * ant); ant = v;
    const o = c * s + x1 - c * y1; x1 = s; y1 = o; ex[j] = o; if (++j === N) j = 0;
  }
  const fim = Math.round(sr * .05); for (let i = 0; i < fim; i++) y[y.length - 1 - i] *= i / fim;
  return y;
}
// som contínuo que repete sem emenda: toda frequência vira múltiplo de 1/4 Hz, e o laço tem 4 s
function continuo(sr, parciais) {
  const n = 4 * sr, y = new Float32Array(n);
  parciais.forEach(([f, g], k) => { f = Math.round(f * 4) / 4; if (f > sr * .4) return; const w = TAU * f / sr, c = 2 * Math.cos(w); let a = Math.sin(k * 2.1 - w), b = Math.sin(k * 2.1); for (let i = 0; i < n; i++) { y[i] += g * b; const z = c * b - a; a = b; b = z; } });
  return y;
}
// órgão de tubos elétricos com caixa giratória: cada registro ganha duas bandas laterais, que é o que o giro
// faz ao som, e a válvula no fim engrossa. Giro e notas são múltiplos de 1/4 Hz, então o laço não tem emenda
function orgao(sr, f) {
  const giro = 6.5, l = [];
  for (const [h, g] of [[.5, .55], [1.5, .38], [1, .8], [2, .5], [3, .24], [4, .26], [6, .1], [8, .12]]) { const d = Math.min(.42, .12 + f * h / 9000); l.push([f * h, g], [Math.round(f * h * 4) / 4 + giro, g * d], [Math.round(f * h * 4) / 4 - giro, g * d * .6]); }
  return satura(pico1(continuo(sr, l)), 1.5);
}
// clavinete: martelo de borracha prende a corda no metal. Dois captadores dão o som oco, e o pré-amplificador suja
function clavinete(sr, f) {
  const c = corda(sr, f, { t60: 2.2, brilho: 9500, macio: .22, ponto: .06, dur: 1.9 }), n = Math.round(sr / f * .19), y = c.map((v, i) => v - .75 * (i >= n ? c[i - n] : 0));
  const som = soma(y.map(v => v * .7), filtro(y, sr, 'bp', 1150, 1.1).map(v => v * 1.1), filtro(y, sr, 'bp', 2700, 1.6).map(v => v * .5), estalo(sr, 1900, .003, .5));
  return filtro(filtro(satura(pico1(som), 2.4), sr, 'hp', 190), sr, 'lp', 6500);
}
const Instrumentos = {
  // harmonia
  drive: { nome: 'Guitarra com drive', g: 'drive', vg: 0.76, v: 1.05, drive: true, quinta: true, dedos: .006, nota: (sr, f) => corda(sr, f, { t60: 5, brilho: 5200, macio: .35, ponto: .13, dur: 4 }) },
  limpa: { nome: 'Guitarra limpa', g: 'limpa', vg: 1.1, v: 1.2, corda: 1, dedos: .007, nota: (sr, f) => filtro(corda(sr, f, { t60: 3.2, brilho: 4200, macio: .4, ponto: .2 }), sr, 'lp', 4600) },
  violao: { nome: 'Violão', g: 'nylon', vg: 1.62, v: 1.5, corda: 1, dedos: .013, nota: (sr, f) => soma(caixa(corda(sr, f, { t60: 1.7, brilho: 3400, macio: .5, ponto: .24, dur: 2.2 }), sr, [[104, 4, 1.1], [205, 5, 1], [395, 4, .6], [2400, 1.2, .35]], .7), estalo(sr, 1500, .005, .16)) },
  cavaco: { nome: 'Cavaquinho', g: 'ukulele', vg: 0.84, v: 1.15, corda: 1, dedos: .007, centro: 73, nota: (sr, f) => filtro(soma(caixa(corda(sr, f, { t60: .95, brilho: 8500, macio: .4, ponto: .15, dur: 1.3 }), sr, [[430, 3, .8], [900, 2.5, .6], [3100, 1.2, .5]], .7), estalo(sr, 4200, .004, .3)), sr, 'hp', 260) },
  jazz: { nome: 'Guitarra de jazz', g: 'jazz', vg: 1.45, v: 1.35, corda: 1, dedos: .009, nota: (sr, f) => filtro(caixa(corda(sr, f, { t60: 2.4, brilho: 2100, macio: .5, ponto: .3, dur: 2.6 }), sr, [[180, 2, .5], [420, 1.5, .4]], .9), sr, 'lp', 2300) },
  eletrico: { nome: 'Piano elétrico', g: 'eletrico', vg: 1.05, v: .44, nota: (sr, f) => { const y = novo(sr, 4), d = 1.7 * Math.pow(220 / f, .4); for (let i = 0; i < y.length; i++) { const s = i / sr; y[i] = Math.exp(-s / d) * Math.min(1, s / .002) * Math.sin(TAU * f * s + (.9 * Math.exp(-s / .5) + .25) * Math.sin(TAU * f * s)) + .16 * Math.exp(-s / .05) * Math.sin(TAU * f * 7 * s); } const m = Math.round(sr * .2); for (let i = 0; i < m; i++) y[y.length - 1 - i] *= i / m; return y; } },
  piano: { nome: 'Piano', v: .72, nota: (sr, f) => { const y = novo(sr, 3.5), d = 1.5 * Math.pow(220 / f, .5); for (let n = 1; n <= 14; n++) { const h = f * n * Math.sqrt(1 + .0004 * n * n); if (h > sr * .4) break; const g = Math.abs(Math.sin(n * Math.PI / 8.2)) / Math.pow(n, 1.15) * Math.exp(-h / 5200), q = d / (1 + .32 * (n - 1)); for (let i = 0; i < y.length; i++) { const s = i / sr; y[i] += g * Math.sin(TAU * h * s) * (.7 * Math.exp(-s / q * 2.2) + .3 * Math.exp(-s / q * .6)); } } const p = estalo(sr, 900, .012, .12), m = Math.round(sr * .2); for (let i = 0; i < p.length; i++) y[i] += p[i]; for (let i = 0; i < m; i++) { y[y.length - 1 - i] *= i / m; if (i < sr * .001) y[i] *= i / (sr * .001); } return y; } },
  orgao: { nome: 'Órgão', v: .26, laco: true, nota: orgao },
  sanfona: { nome: 'Sanfona', g: 'sanfona', vg: 1.07, v: .95, laco: true, nota: (sr, f) => { const l = []; for (let n = 1; n <= 16; n++) { const g = Math.pow(n, -.85) * (n % 2 ? 1 : .75) * Math.exp(-f * n / 4200); l.push([f * n, g], [f * n + 2.5 * Math.min(n, 3), g * .6]); } return continuo(sr, l); } },
  clavinete: { nome: 'Clavinete', v: .58, dedos: .002, nota: clavinete },
  // baixo
  baixoEletrico: { nome: 'Baixo elétrico', g: 'baixo', vg: 1.44, v: .66, baixo: true, nota: (sr, f) => { const y = pico1(corda(sr, f, { t60: 4.5, brilho: 2600, macio: .5, ponto: .16, dur: 3.5 })); return filtro(satura(y.map((v, i) => .8 * v + .3 * Math.sin(TAU * f * i / sr) * Math.exp(-i / sr / 1.1) * Math.min(1, i / sr / .004)), 2.6), sr, 'lp', 3000); } },
  baixoAcustico: { nome: 'Contrabaixo', g: 'contrabaixo', vg: 1.9, v: .74, baixo: true, nota: (sr, f) => { const y = pico1(corda(sr, f, { t60: 2.1, brilho: 1500, macio: .5, ponto: .26, dur: 2.4 })), b = estalo(sr, 700, .014, .22); return filtro(satura(y.map((v, i) => .8 * v + .32 * Math.sin(TAU * f * i / sr) * Math.exp(-i / sr / .55) * Math.min(1, i / sr / .007) + (b[i] || 0)), 1.9), sr, 'lp', 2200); } },
  seteCordas: { nome: 'Violão de 7 cordas', g: 'nylon', vg: 1.5, v: .74, baixo: true, nota: (sr, f) => soma(satura(pico1(caixa(corda(sr, f, { t60: 1.7, brilho: 3000, macio: .5, ponto: .2, dur: 2 }), sr, [[104, 3, 1], [205, 4, .8], [395, 3, .5]], .8)), 1.5), estalo(sr, 1600, .005, .14)) },
  baixoSynth: { nome: 'Baixo synth', v: .5, baixo: true, nota: (sr, f) => { const y = novo(sr, 3); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { const s = i / sr; let v = 0; for (let n = 1; n < 12; n++) v += Math.sin(TAU * f * n * s) / n; const c = 1 - Math.exp(-TAU * (240 + 1500 * Math.exp(-s / .11)) / sr); a += c * (v - a); b += c * (a - b); y[i] = b * Math.exp(-s / 1.3) * Math.min(1, s / .003); } const m = Math.round(sr * .1); for (let i = 0; i < m; i++) y[y.length - 1 - i] *= i / m; return y; } },
};
// corpo de madeira: as ressonâncias da caixa somadas à corda
function caixa(y, sr, modos, direto) { const r = y.map(v => v * direto); for (const [f, q, g] of modos) { const b = filtro(y, sr, 'bp', f, q); for (let i = 0; i < r.length; i++) r[i] += g * b[i]; } return r; }
function normal(y, alvo = .9) { let p = 0; for (const v of y) p = Math.max(p, Math.abs(v)); if (p) for (let i = 0; i < y.length; i++) y[i] *= alvo / p; return y; }

// Guarda os sons prontos. As notas são calculadas de 3 em 3 semitons; o resto sai por velocidade.
const guardados = new Map();
function guardar(ctx, chave, faz) {
  chave = ctx.sampleRate + chave;
  let b = guardados.get(chave);
  if (!b) { const y = normal(faz(ctx.sampleRate)); b = ctx.createBuffer(1, y.length, ctx.sampleRate); b.copyToChannel(y, 0); guardados.set(chave, b); }
  return b;
}

// Gravações: o arquivo é baixado quando um ritmo usa o som. arquivos: nome -> { itens } quando pronto,
// { falhou } quando não deu, ou só { espera } enquanto baixa
const G = raiz.Gravacoes || { sons: {} }, arquivos = new Map();
function buscar(ctx, g) {
  const chave = ctx.sampleRate + g, tem = arquivos.get(chave);
  if (tem && !tem.falhou) return tem.espera;
  const a = {}; arquivos.set(chave, a);
  return a.espera = (async () => {
    try {
      const r = await fetch(`sons/${g}.m4a?v=${G.sons[g].v}`); if (!r.ok) throw Error(r.status);
      const dados = await r.arrayBuffer(), b = await new Promise((sim, nao) => { const p = ctx.decodeAudioData(dados, sim, nao); p?.catch?.(nao); });
      // o navegador pode atrasar o começo do arquivo: o estalo do início diz quanto
      const sr = b.sampleRate, x = b.getChannelData(0); let marca = 0; for (let i = 0; i < sr * .2; i++) if (Math.abs(x[i]) > Math.abs(x[marca])) marca = i;
      const desvio = marca / sr - G.marca;
      a.itens = G.sons[g].i.map(([midi, de, dur, l0, l1]) => { const i = Math.round((de + desvio) * sr), y = x.slice(i, i + Math.round((dur + .03) * sr)), c = ctx.createBuffer(1, y.length, sr); c.copyToChannel(y, 0); return { midi, buffer: c, laco: l1 && [l0, l1] }; });
    } catch { a.falhou = true; }
  })();
}
const gravacao = S => S && S.g && G.sons[S.g] ? S.g : null;
const carregar = (ctx, nomes) => Promise.all([...new Set(nomes.map(n => gravacao(Percussao[n] || Instrumentos[n])).filter(Boolean))].map(g => buscar(ctx, g)));
// itens da gravação, null se não há ou falhou (usa o som calculado), ou undefined se ainda está baixando (fica em silêncio)
function gravados(ctx, S) { const g = gravacao(S); if (!g) return null; const a = arquivos.get(ctx.sampleRate + g); if (!a) { buscar(ctx, g); return; } return a.falhou ? null : a.itens; }
// As duas devolvem o que tocar, { buffer, v, ... }, ou null se a gravação ainda não chegou
function percussao(ctx, nome, kit, va = Math.floor(Math.random() * 3)) {
  const P = Percussao[nome], l = gravados(ctx, P);
  if (l === undefined) return null;
  if (l) return { buffer: l[va % l.length].buffer, v: P.vg };
  return { buffer: guardar(ctx, `p${nome}${kit}/${va}`, sr => { variante = va; const y = P.f(sr, kit); variante = 0; return y; }), v: P.v };
}
function nota(ctx, inst, midi) {
  const I = Instrumentos[inst], l = gravados(ctx, I);
  if (l === undefined) return null;
  if (l) { const n = l.reduce((a, b) => Math.abs(b.midi - midi) < Math.abs(a.midi - midi) ? b : a); return { buffer: n.buffer, vel: 2 ** ((midi - n.midi) / 12), v: I.vg, laco: n.laco, gravada: true }; }
  const base = Math.round(midi / 3) * 3;
  return { buffer: guardar(ctx, `n${inst}${base}`, sr => I.nota(sr, 440 * 2 ** ((base - 69) / 12))), vel: 2 ** ((midi - base) / 12), v: I.v, laco: I.laco };
}
raiz.Sons = { Percussao, Instrumentos, percussao, nota, carregar, dado };
})(typeof window === 'undefined' ? globalThis : window);
