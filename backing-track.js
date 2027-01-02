// Interface da página de backing track. O som está em backing-motor.js e backing-sons.js.
// Toda mudança do usuário passa por mudar(): é o que faz desfazer e salvar funcionarem.
(() => {
'use strict';
const { MAX_ACORDES, TIPOS, Estilos, Familias, Prontas, Motor, lerCompasso, lerCifra, tonica, nomeNota, partes, transpor, efetivo, sortear, batida } = Banda;
const { Percussao, Instrumentos } = Sons;
const $ = id => document.getElementById(id), CHAVE = 'backing-track', ING = I18N.lang === 'en', MAX = 32;
const novo = (tag, classe, texto) => { const e = document.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
const opcao = (v, texto) => { const o = novo('option', '', texto); o.value = v; return o; };
const KITS = ['Bateria acústica', 'Bateria seca', 'Bateria eletrônica'];

// ---------- Estado ----------
function comEstilo(e, id) {
  const E = Estilos[id];
  return Object.assign(e, { estilo: id, bpm: E.bpm, kit: E.kit, harm: E.harm, harm2: E.harm2, baixo: E.baixo, bat: e.batidas[id] || batida(id) });
}
// canais do mixer: [id, nome, campo do instrumento no estado]
const CANAIS = [['bat', 'Bateria', 'kit'], ['perc', 'Percussão'], ['baixo', 'Linha de baixo', 'baixo'], ['harm', 'Acompanhamento 1', 'harm'], ['harm2', 'Acompanhamento 2', 'harm2']];
const todos = v => Object.fromEntries(CANAIS.map(([k]) => [k, v]));
const mesa = () => ({ vol: todos(75), mudo: todos(false), solo: todos(false), pan: { ...todos(0), harm: -25, harm2: 30 } });
const inicial = () => comEstilo({ comp: lerCifra(Prontas[1][2]), tom: 9, menor: 1, batidas: {}, viradas: 8, contagem: true, ...mesa() }, 'rock');
// Lê o que veio do navegador, de um arquivo ou de um link, que qualquer pessoa pode ter mexido:
// confere tudo e monta um estado novo só com o que conhece. Devolve null se algo não servir.
function conferir(g) {
  try {
    const nota = n => Number.isInteger(n) && n >= 0 && n < 12, entre = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, tem = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
    const exige = x => { if (!x) throw 0; }, sinal = x => x === '#' || x === 'b' ? x : undefined;
    const linhas = (b, k) => { const E = Estilos[k], pc = E.tempos * E.div * (E.tempos === 2 ? 2 : 1); exige(Array.isArray(b) && b.length <= 60); return b.map(([s, p]) => { exige(tem(Percussao, s) && typeof p === 'string' && p.length === pc && /^[Xxo.]+$/.test(p)); return [s, p]; }); };
    exige(tem(Estilos, g.estilo) && Array.isArray(g.comp) && entre(g.comp.length, 1, MAX) && nota(g.tom) && entre(g.bpm, 40, 240));
    const comp = g.comp.map(c => { exige(Array.isArray(c) && c.length <= MAX_ACORDES); return c.map(a => { exige(nota(a.r) && tem(TIPOS, a.q) && (a.b === null || nota(a.b))); return { r: a.r, q: a.q, b: a.b, s: sinal(a.s), sb: sinal(a.sb) }; }); });
    const batidas = {}; for (const k of Object.keys(g.batidas || {})) { exige(tem(Estilos, k)); batidas[k] = linhas(g.batidas[k], k); }
    const base = comEstilo({ comp, tom: g.tom, menor: g.menor ? 1 : 0, batidas, viradas: [0, 4, 8].includes(g.viradas) ? g.viradas : 8, contagem: !!g.contagem, ...mesa() }, g.estilo);
    base.bpm = Math.round(g.bpm);
    if (!g.solo) return base;   // de antes do mixer de cinco canais: fica a música, com os sons novos
    const som = (i, baixo) => i === 'nenhum' || (tem(Instrumentos, i) && !!Instrumentos[i].baixo === baixo);
    exige(som(g.harm, false) && som(g.harm2, false) && som(g.baixo, true) && [0, 1, 2].includes(g.kit));
    Object.assign(base, { harm: g.harm, harm2: g.harm2, baixo: g.baixo, kit: g.kit });
    for (const [k] of CANAIS) { exige(entre(g.vol[k], 0, 100) && entre(g.pan[k], -100, 100)); base.vol[k] = g.vol[k]; base.pan[k] = g.pan[k]; base.mudo[k] = !!g.mudo[k]; base.solo[k] = !!g.solo[k]; }
    return base;
  } catch { return null; }
}
let e = inicial(), sel = 0, qual = 0;
try { e = conferir(JSON.parse(localStorage.getItem(CHAVE))) || e; } catch {}
const passado = []; let ultimoNome = null;
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(e)); } catch {} }
// nome igual ao da mudança anterior conta como um passo só (arrastar um volume); null abre sempre um passo novo
function mudar(nome, f) {
  if (nome === null || nome !== ultimoNome) { passado.push(JSON.stringify(e)); if (passado.length > 100) passado.shift(); }
  ultimoNome = nome; f(e); salvar(); mostrar();
}
function desfazer() {
  if (!passado.length) return;
  const estilo = e.estilo; e = JSON.parse(passado.pop()); ultimoNome = null;
  if (e.estilo !== estilo) saltar(); salvar(); mostrar();
}

// ---------- Tocar ----------
let ctx, motor, previa, relogio, prox = 0, c = 0, s = 0, volta = 0, giro = 0, conta = 0, fila = [], trava = null;
function audio() {
  if (!ctx) { try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); }
  ctx.resume();
  return ctx;
}
const passos = () => Estilos[e.estilo].tempos * Estilos[e.estilo].div;
// Calcula antes os sons que vão tocar. Um por vez, com pausas, para não travar a página nem a música.
async function aquecer(e) {
  await Sons.carregar(ctx, Banda.sonsDe(e));
  const l = [], m = new Motor(ctx); m.saida.disconnect();
  for (const [som] of e.bat) for (let v = 0; v < 3; v++) l.push(() => Sons.percussao(ctx, som, e.kit, v));
  for (const canal of ['harm', 'harm2']) if (Instrumentos[e[canal]]) for (const n of new Set(e.comp.flatMap((x, i) => efetivo(e.comp, i)).flatMap(a => m.montar(a, e, canal)))) l.push(() => Sons.nota(ctx, e[canal], n));
  if (Instrumentos[e.baixo]) for (let n = 27; n <= 48; n += 3) l.push(() => Sons.nota(ctx, e.baixo, n));
  let t = performance.now();
  for (const f of l) { f(); if (performance.now() - t > 20) { await new Promise(r => setTimeout(r, 0)); if (motor) agendar(); t = performance.now(); } }
}
let pedido = 0;
function agendar() {
  const limite = ctx.currentTime + (document.hidden ? 1.6 : .16);
  if (prox < ctx.currentTime - .1) prox = ctx.currentTime + .05;   // o computador dormiu ou a aba travou
  while (prox < limite) {
    const E = Estilos[e.estilo], dur = 60 / e.bpm / E.div;
    if (conta > 0) {
      const total = E.tempos === 2 ? 4 : E.tempos;
      motor.bater('aro', conta === total ? 1.2 : .9, prox, 0);
      fila.push({ t: prox, conta: total - conta + 1 }); conta--; prox += 60 / e.bpm; continue;
    }
    if (s >= passos()) { s = 0; c++; volta++; }
    if (c >= e.comp.length) { c = 0; giro++; }
    motor.passo(e, volta, c, s, prox);
    fila.push({ t: prox, c, tempo: Math.floor(s / E.div), g: (volta % (e.bat.length ? e.bat[0][1].length / passos() : 1)) * passos() + s, giro });
    s++; prox += dur;
  }
}
const saltar = () => { s = 1e9; };   // ritmo novo entra no começo do próximo compasso
async function tocar(de = 0) {
  audio(); const meu = ++pedido;
  $('tocar').textContent = t_('Preparando…');
  await aquecer(e); if (meu !== pedido) return;
  if (motor) motor.desligar();
  clearInterval(relogio);
  motor = new Motor(ctx); motor.volumes(e);
  c = de; volta = de; s = 0; giro = 0; fila = [];
  const t = Estilos[e.estilo].tempos; conta = e.contagem ? (t === 2 ? 4 : t) : 0;
  prox = ctx.currentTime + .12;
  relogio = setInterval(agendar, 25); agendar();
  $('tocar').textContent = t_('Parar');
  requestAnimationFrame(quadro);
  navigator.wakeLock?.request('screen').then(x => { if (motor) trava = x; else x.release(); }).catch(() => {});
}
const t_ = (...a) => window.t(...a);
function parar() {
  clearInterval(relogio); motor.desligar(); motor = null; fila = [];
  trava?.release().catch(() => {}); trava = null;
  $('tocar').textContent = t_('Tocar'); marcar(null);
  for (const [k] of CANAIS) musicos[k].nivel(0);
}
const alternar = () => { if (motor) { pedido++; parar(); } else tocar(); };
document.addEventListener('visibilitychange', () => { if (motor) agendar(); });

let aceso = {};
function marcar(p) {
  const chave = p && p.c !== undefined ? p.c + ':' + p.tempo : '';
  if (aceso.chave !== chave) {
    document.querySelectorAll('.comp.toca,.tp .ja').forEach(x => x.classList.remove('toca', 'ja'));
    const b = chave && $('cifra').children[p.c]?.firstChild;
    if (b) {
      b.classList.add('toca'); b.querySelectorAll('.tp i').forEach((x, i) => x.classList.toggle('ja', i <= p.tempo));
    }
  }
  const g = p && p.g !== undefined ? p.g : -1;
  if (aceso.g !== g) { document.querySelectorAll('.cel.ja').forEach(x => x.classList.remove('ja')); if (g >= 0) document.querySelectorAll(`.cel[data-p="${g}"]`).forEach(x => x.classList.add('ja')); }
  aceso = { chave, g };
  const texto = !p ? '' : p.conta ? String(p.conta) : t_('Compasso {0} de {1}', p.c + 1, e.comp.length);
  if ($('onde').textContent !== texto) $('onde').textContent = texto;
}
function quadro() {
  if (!motor) return;
  const agora = ctx.currentTime - (ctx.outputLatency || 0); let p = null;
  while (fila.length && fila[0].t <= agora) p = fila.shift();
  if (p && !(p.c >= e.comp.length)) marcar(p);
  for (const [k] of CANAIS) musicos[k].nivel(motor.nivel(k));
  requestAnimationFrame(quadro);
}
let ouvido = 0;   // só a última prévia toca, se várias esperam o som baixar
async function ouvir(f, sons) { const meu = ++ouvido; audio(); await Sons.carregar(ctx, sons); if (meu !== ouvido || motor) return; if (!previa) previa = new Motor(ctx); previa.volumes({ vol: e.vol, pan: e.pan, mudo: {}, solo: {} }); f(previa, ctx.currentTime + .02); }
function ouvirAcorde(a, canal = Instrumentos[e.harm] ? 'harm' : 'harm2') {
  if (!a || motor) return;
  ouvir((m, t) => { if (Instrumentos[e[canal]]) m.acorde(a, e, t, .8, 1.1, canal); m.calar('baixo', t); if (Instrumentos[e.baixo]) m.tocarNota('baixo', e.baixo, m.grau(a, 'R'), .7, t, 1.1); }, [e[canal], e.baixo]);
}

// ---------- Desenhar ----------
const nome = a => partes(a, e.tom, e.menor, ING).join('');
function desenharAcorde(a) { const [n, tipo, b] = partes(a, e.tom, e.menor, ING), x = novo('span', '', n); if (tipo || b) x.append(novo('small', '', tipo + b)); return x; }
function desenharCompasso(cs, i) {
  const li = novo('li'), b = novo('button', 'comp'), ac = novo('span', 'ac'), tp = novo('span', 'tp');
  b.type = 'button'; b.setAttribute('aria-pressed', i === sel); b.tabIndex = i === sel ? 0 : -1;
  b.setAttribute('aria-label', t_('Compasso {0}: {1}', i + 1, cs.length ? cs.map(nome).join(', ') : t_('repete o anterior')));
  if (cs.length) {
    const larg = cs.map(a => partes(a, e.tom, e.menor, ING)[0].length + .72 * (nome(a).length - 1) + .5);
    // em linhas com letra legível: a menor quantidade de linhas em que cabe
    let porLinha = cs.length, linhas;
    for (let q = 1; ; q++) {
      porLinha = Math.ceil(cs.length / q); linhas = Array.from({ length: q }, (_, k) => larg.slice(k * porLinha, (k + 1) * porLinha).reduce((x, y) => x + y, 0));
      if (q === cs.length || Math.max(...linhas) <= 13) break;
    }
    for (let k = 0; k < cs.length; k += porLinha) {
      const l = novo('span', 'lin'), parte = cs.slice(k, k + porLinha);
      if (parte.length > 1) l.style.gridTemplateColumns = larg.slice(k, k + porLinha).map(x => `minmax(max-content,${x}fr)`).join(' ');
      l.append(...parte.map(desenharAcorde)); ac.append(l);
    }
    ac.style.setProperty('--k', 138 / Math.max(...linhas));
  } else { ac.style.setProperty('--k', 40); ac.append(novo('span', 'rep', '%')); }
  for (let k = 0; k < Estilos[e.estilo].tempos; k++) tp.append(novo('i'));
  b.append(novo('span', 'n', i + 1), ac, tp);
  b.onclick = () => { if (i === sel && li.dataset.pronto) return digitar(); escolher(i); ouvirAcorde(efetivo(e.comp, i)[0]); };
  if (i === sel) li.dataset.pronto = 1;   // já escolhido: o próximo clique abre para digitar
  li.append(b); return li;
}
function mostrarCifra() {
  if (campo) return;   // quem digita não pode perder o cursor; fechar() redesenha o compasso
  const foco = !!document.activeElement?.closest?.('#cifra li');
  $('cifra').replaceChildren(...e.comp.map(desenharCompasso));
  aceso = {}; if (motor) $('onde').textContent = '';
  if (foco) $('cifra').children[sel].firstChild.focus({ preventScroll: true });
}

// ---------- Digitar no próprio compasso ----------
// O texto vale na hora em que faz sentido; o que foi digitado num compasso é um passo só de desfazer.
let campo = null;
const motivo = txt => txt.trim().split(/[\s,]+/).length > MAX_ACORDES ? t_('No máximo {0} acordes', MAX_ACORDES) : t_('Não entendi');
function digitar(texto) {
  if (campo) return;
  const i = sel, li = $('cifra').children[i], caixa = novo('div', 'comp digita'), erro = novo('span', 'nao');
  const x = campo = novo('input'); let mudou = false;
  ultimoNome = null;
  x.type = 'text'; x.value = texto ?? e.comp[i].map(nome).join(' '); x.autocomplete = 'off'; x.spellcheck = false; x.setAttribute('autocapitalize', 'off'); x.setAttribute('autocorrect', 'off');
  x.setAttribute('aria-label', t_('Acordes do compasso {0}', i + 1)); erro.setAttribute('role', 'alert');
  caixa.append(novo('span', 'n', i + 1), x, erro); li.replaceChildren(caixa);
  const por = f => { mudar('digita', f); mudou = true; };
  const recusar = () => { erro.textContent = motivo(x.value); x.setAttribute('aria-invalid', 'true'); return false; };
  const fechar = foco => {
    if (campo !== x) return;
    campo = null; aceso = {};
    const ruim = !lerCompasso(x.value), novoLi = desenharCompasso(e.comp[i], i);
    li.replaceWith(novoLi);   // só este compasso: um clique em outro lugar não pode perder o alvo
    if (ruim) { const n = novo('span', 'nao', motivo(x.value)); n.setAttribute('role', 'alert'); novoLi.querySelector('.tp').replaceWith(n); }
    if (foco) novoLi.firstChild.focus({ preventScroll: true });
  };
  const ir = (d, cria) => {
    if (!lerCompasso(x.value)) return recusar();
    if (d > 0 && !motor) ouvirAcorde(efetivo(e.comp, i)[0]);
    fechar(true);
    if (cria && i + d >= e.comp.length && e.comp.length < MAX) mudar(null, e => { e.comp.push([]); });
    if (i + d < 0 || i + d >= e.comp.length) return;
    escolher(i + d, true); digitar(); campo.select();
  };
  x.oninput = () => {
    const p = x.selectionStart; x.value = x.value.replace(/(^|[\s,|])([a-g])/g, (m, a, b) => a + b.toUpperCase()); x.setSelectionRange(p, p);
    erro.textContent = ''; x.removeAttribute('aria-invalid');
    if (!x.value.includes('|')) { const l = lerCompasso(x.value); if (l) por(e => { e.comp[i] = l; qual = Math.max(0, l.length - 1); }); return; }
    // barra de compasso: passa para o próximo; colar "Dm7 | G7 | C7M" preenche vários
    const partes = x.value.replace(/^\s*\|+/, '').split('|'), segue = !partes.at(-1).trim(); if (segue) partes.pop();
    const ls = partes.map(lerCompasso).slice(0, MAX - i);
    if (ls.includes(null)) { if (partes.length === 1) x.value = partes[0]; return recusar(); }
    if (ls.length) por(e => { ls.forEach((l, k) => { e.comp[i + k] = l; }); });
    x.value = ls.length ? partes[0] : '';
    if (ls.length > 1) { fechar(true); mostrarCifra(); escolher(i + ls.length - 1, true); digitar(); campo.setSelectionRange(99, 99); }
    else if (segue) ir(1, true);
  };
  x.onkeydown = ev => {
    if (ev.isComposing) return;
    const a = x.selectionStart === x.selectionEnd ? x.selectionStart : -1;
    if (ev.key === 'Escape') { ev.preventDefault(); x.value = ''; fechar(true); if (mudou) desfazer(); }
    else if (ev.key === 'Enter') { ev.preventDefault(); ir(ev.shiftKey ? -1 : 1); }
    else if (ev.key === 'Tab' && e.comp[i + (ev.shiftKey ? -1 : 1)]) { ev.preventDefault(); ir(ev.shiftKey ? -1 : 1); }
    else if (ev.key === 'ArrowLeft' && a === 0 && i) { ev.preventDefault(); ir(-1); }
    else if (ev.key === 'ArrowRight' && a === x.value.length && i < e.comp.length - 1) { ev.preventDefault(); ir(1); }
  };
  x.onblur = () => fechar(false);
  x.focus(); if (texto === undefined) x.select(); else x.dispatchEvent(new Event('input'));
}
function escolher(i, foco) { sel = Math.max(0, Math.min(e.comp.length - 1, i)); qual = 0; mostrarCifra(); mostrarEditor(); if (foco) $('cifra').children[sel].firstChild.focus(); }
const COMUNS = ['M', 'm', '7', 'm7', '7M', '6', 'm6', '9', 'm9', 'm7b5', 'dim', '5'];
function botao(texto, marcado, f, rotulo) { const b = novo('button', 'op', texto); b.type = 'button'; if (marcado !== undefined) b.setAttribute('aria-pressed', marcado); if (rotulo) b.setAttribute('aria-label', rotulo); b.onclick = f; return b; }
// redesenhar não pode tirar o foco de quem usa o teclado
function trocar(caixa, filhos) { const i = [...caixa.children].indexOf(document.activeElement); caixa.replaceChildren(...filhos); if (i >= 0) caixa.children[Math.min(i, filhos.length - 1)]?.focus({ preventScroll: true }); }
function mostrarEditor() {
  const cs = e.comp[sel]; qual = Math.min(qual, Math.max(0, cs.length - 1));
  const a = cs[qual] || efetivo(e.comp, sel)[0] || { r: e.tom, q: 'M', b: null };
  $('t-ed').textContent = t_('Compasso {0}', sel + 1);
  const l = cs.map((x, i) => botao(nome(x), i === qual, () => { qual = i; mostrarEditor(); ouvirAcorde(x); }));
  if (!l.length) l.push(novo('p', 'dica', t_('Repete o compasso anterior. Escolha uma nota para mudar.')));
  else if (l.length < MAX_ACORDES) { const b = botao('+', undefined, () => { mudar(null, e => { e.comp[sel].splice(qual + 1, 0, { ...a }); qual++; }); }, t_('Pôr outro acorde neste compasso')); b.classList.add('mais'); b.title = t_('Pôr outro acorde neste compasso'); l.push(b); }
  trocar($('acordes'), l);
  const trocarAc = m => { mudar(null, e => { const x = { ...a, ...m }; if (x.b === x.r) x.b = null; if (e.comp[sel].length) e.comp[sel][qual] = x; else e.comp[sel] = [x]; }); ouvirAcorde(e.comp[sel][qual]); };
  trocar($('notas'), Array.from({ length: 12 }, (_, r) => botao(nomeNota(r, e.tom, e.menor), a.r === r, () => trocarAc({ r, b: null, s: undefined }))));
  const tipo = q => botao(TIPOS[q][ING ? 2 : 1] || t_('maior'), a.q === q, () => trocarAc({ q }));
  trocar($('tipos'), COMUNS.map(tipo)); trocar($('tipos2'), Object.keys(TIPOS).filter(q => !COMUNS.includes(q)).map(tipo));
  $('baixo').replaceChildren(opcao('', t_('A fundamental')), ...Array.from({ length: 12 }, (_, r) => r).filter(r => r !== a.r).map(r => opcao(r, nomeNota(r, e.tom, e.menor))));
  $('baixo').value = a.b === null ? '' : a.b;
  $('baixo').onchange = () => trocarAc({ b: $('baixo').value === '' ? null : +$('baixo').value, sb: undefined });
  $('tira-ac').hidden = cs.length < 2; $('igual').disabled = !cs.length || e.comp.length < 2;
  $('inserir').disabled = e.comp.length >= MAX; $('apagar').disabled = e.comp.length < 2;
}
const FORCAS = { '.': 'sem batida', x: 'normal', X: 'forte', o: 'fraco' }, PROXIMA = { '.': 'x', x: 'X', X: 'o', o: '.' };
let formato = '';
function mostrarGrade() {
  const E = Estilos[e.estilo], P = E.tempos * E.div * (E.tempos === 2 ? 2 : 1), f = e.estilo + e.bat.map(l => l[0]).join();
  const rotulo = (som, i, v) => t_('{0}, passo {1}: {2}', t_(Percussao[som].nome), i + 1, t_(FORCAS[v]));
  if (f !== formato) {   // só refaz quando mudam as linhas; clicar num passo só troca o valor
    formato = f; $('grade').style.setProperty('--p', P);
    const conta = novo('div', 'linha conta'); conta.setAttribute('aria-hidden', 'true'); conta.append(novo('span'));
    for (let i = 0; i < P; i++) conta.append(novo('span', '', i % E.div ? '' : Math.floor(i / E.div) % E.tempos + 1));
    $('grade').replaceChildren(conta, ...e.bat.map(([som], li) => {
      const d = novo('div', 'linha'), n = novo('button', 'som', t_(Percussao[som].nome)), x = novo('button', 'tira', '×');
      d.setAttribute('role', 'group'); d.setAttribute('aria-label', t_(Percussao[som].nome));
      n.onclick = () => ouvir((m, t) => m.bater(som, 1, t, e.kit), [som]); n.title = t_('Ouvir');
      x.title = t_('Tirar {0}', t_(Percussao[som].nome)); x.setAttribute('aria-label', x.title);
      x.onclick = () => { mudar(null, e => { e.bat.splice(li, 1); guardarBatida(e); }); $('por').focus({ preventScroll: true }); };
      d.append(n);
      for (let i = 0; i < P; i++) {
        const b = novo('button', 'cel' + (i % E.div ? '' : ' t')); b.dataset.p = i; b.dataset.l = li; b.tabIndex = i ? -1 : 0;
        b.onclick = () => { const v = PROXIMA[e.bat[li][1][i]]; mudar(null, e => { const p = e.bat[li][1]; e.bat[li][1] = p.slice(0, i) + v + p.slice(i + 1); guardarBatida(e); }); if (v !== '.' && !motor) ouvir((m, t) => m.bater(som, { x: .7, X: 1, o: .32 }[v], t, e.kit), [som]); };
        d.append(b);
      }
      d.append(x); return d;
    }));
  }
  for (const b of $('grade').querySelectorAll('.cel')) { const [som, p] = e.bat[b.dataset.l], v = p[b.dataset.p]; if (b.dataset.v !== v) { b.dataset.v = v; b.setAttribute('aria-label', rotulo(som, +b.dataset.p, v)); } }
  const tem = e.bat.map(l => l[0]);
  $('por').replaceChildren(opcao('', t_('Adicionar um som')), ...Object.keys(Percussao).filter(k => !tem.includes(k)).map(k => opcao(k, t_(Percussao[k].nome))));
  $('original').disabled = !e.batidas[e.estilo];
}
const guardarBatida = e => { e.batidas[e.estilo] = e.bat; };
const musicos = {};
function montarMixer() {
  const sons = { kit: KITS.map((n, i) => [i, n]), baixo: Object.keys(Instrumentos).filter(i => Instrumentos[i].baixo).map(i => [i, Instrumentos[i].nome]) };
  sons.harm = sons.harm2 = Object.keys(Instrumentos).filter(i => !Instrumentos[i].baixo).map(i => [i, Instrumentos[i].nome]);
  for (const [k, nomeCanal, campoSom] of CANAIS) {
    const rot = t_(nomeCanal), d = novo('div', 'canal'), s = campoSom && novo('select'), vol = novo('input'), pan = novo('input'), ov = novo('output'), op = novo('output'), luz = novo('i', 'luz');
    d.setAttribute('role', 'group'); d.setAttribute('aria-label', rot);
    const chave = (texto, campo, rotulo) => { const b = novo('button', 'op', texto); b.type = 'button'; b.title = rotulo; b.setAttribute('aria-label', rotulo + ': ' + rot); b.onclick = () => mudar(null, e => { e[campo][k] = !e[campo][k]; }); return b; };
    const mudo = chave('M', 'mudo', t_('Silenciar')), solo = chave('S', 'solo', t_('Ouvir só este'));
    if (s) {
      s.setAttribute('aria-label', t_('Som de {0}', rot)); if (campoSom !== 'kit') s.append(opcao('nenhum', t_('Nenhum'))); s.append(...sons[campoSom].map(([i, n]) => opcao(i, t_(n))));
      s.onchange = () => { mudar(null, e => { e[campoSom] = campoSom === 'kit' ? +s.value : s.value; }); if (motor) { motor.media = {}; motor.vozes = {}; } const a = efetivo(e.comp, sel)[0]; if (k === 'baixo' || k === 'harm' || k === 'harm2') ouvirAcorde(a, k === 'baixo' ? undefined : k); };
    }
    for (const [r, min, max, rotulo] of [[vol, 0, 100, 'Volume'], [pan, -100, 100, 'Lado']]) { r.type = 'range'; r.min = min; r.max = max; r.setAttribute('aria-label', t_(rotulo) + ': ' + rot); }
    pan.step = 5; pan.className = 'pan'; pan.title = t_('Dois cliques voltam ao centro');
    vol.oninput = () => mudar('vol' + k, e => { e.vol[k] = +vol.value; }); pan.oninput = () => mudar('pan' + k, e => { e.pan[k] = +pan.value; });
    pan.ondblclick = () => mudar(null, e => { e.pan[k] = 0; });
    const cv = novo('div', 'cv'), cp = novo('div', 'cp'), ms = novo('div', 'ms'), barra = novo('div', 'medidor'); barra.append(luz); barra.setAttribute('aria-hidden', 'true');
    cv.append(vol, ov, barra); cp.append(pan, op); ms.append(mudo, solo);
    d.append(novo('b', '', rot), s || novo('span', 'dica', t_('Sons da máquina de ritmos')), cv, cp, ms); $('mixer').append(d);
    let altura = 0;
    musicos[k] = {
      mostrar() {
        if (s) s.value = e[campoSom]; vol.value = ov.textContent = e.vol[k]; vol.style.setProperty('--b', `calc(12px + (100% - 24px) * ${e.vol[k] / 100})`);
        const p = e.pan[k], lado = p ? t_(p < 0 ? 'E {0}' : 'D {0}', Math.abs(p)) : t_('Centro'); pan.value = p; op.textContent = lado; pan.setAttribute('aria-valuetext', lado);
        mudo.setAttribute('aria-pressed', e.mudo[k]); solo.setAttribute('aria-pressed', e.solo[k]);
        d.classList.toggle('calado', e.mudo[k] || (Object.values(e.solo).some(Boolean) && !e.solo[k]));
      },
      nivel(v) { const alvo = v > .001 ? Math.max(0, 1 + 20 * Math.log10(v) / 42) : 0; altura = v ? Math.max(Math.min(1, alvo), altura - .03) : 0; luz.style.transform = `scaleX(${altura.toFixed(3)})`; },
    };
  }
}
function mostrar() {
  sel = Math.min(sel, e.comp.length - 1);
  document.querySelectorAll('#estilos button').forEach(b => b.setAttribute('aria-pressed', b.dataset.e === e.estilo));
  if (document.activeElement !== $('bpm')) $('bpm').value = e.bpm;
  $('regua').value = e.bpm; $('regua').style.setProperty('--b', `calc(12px + (100% - 24px) * ${(e.bpm - 40) / 200})`);
  $('contagem').checked = e.contagem; $('viradas').value = e.viradas;
  $('tom').replaceChildren(...Array.from({ length: 12 }, (_, i) => opcao(i, tonica(i, e.menor) + (e.menor ? 'm' : '')))); $('tom').value = e.tom;
  $('c-n').textContent = e.comp.length; $('c-rotulo').textContent = t_(e.comp.length === 1 ? 'compasso' : 'compassos');
  $('c-menos').disabled = e.comp.length < 2; $('c-mais').disabled = e.comp.length >= MAX; $('dobrar').disabled = e.comp.length * 2 > MAX;
  $('desfazer').disabled = !passado.length;
  const fam = Estilos[e.estilo].familia;
  $('prontas').replaceChildren(opcao('', t_('Progressões prontas')), ...Object.keys(Familias).sort((a, b) => (b === fam) - (a === fam)).map(f => { const g = novo('optgroup'); g.label = t_(Familias[f]); Prontas.forEach((p, i) => { if (p[0] === f) g.append(opcao(i, t_(p[1]))); }); return g; }));
  mostrarCifra(); mostrarEditor(); mostrarGrade(); for (const k in musicos) musicos[k].mostrar();
  if (motor) motor.volumes(e);
}

// ---------- Ações ----------
for (const f in Familias) {
  const d = novo('div'), h = novo('h2', '', t_(Familias[f])), o = novo('div', 'ops'); h.id = 'f-' + f; o.setAttribute('role', 'group'); o.setAttribute('aria-labelledby', h.id);
  for (const k in Estilos) if (Estilos[k].familia === f) { const b = novo('button', '', t_(Estilos[k].nome)); b.type = 'button'; b.dataset.e = k; b.onclick = async () => { if (k === e.estilo) return; if (motor) { const meu = ++pedido; await aquecer(comEstilo({ ...e }, k)); if (meu !== pedido) return; } mudar(null, e => comEstilo(e, k)); if (motor) { motor.vozes = {}; motor.media = {}; motor.sorte = null; saltar(); } }; o.append(b); }
  d.append(h, o); $('estilos').append(d);
}
montarMixer();
$('padrao').onclick = () => mudar(null, e => Object.assign(e, mesa()));
$('tocar').onclick = alternar;
const bpm = v => { if (Number.isFinite(v)) mudar('bpm', e => { e.bpm = Math.max(40, Math.min(240, Math.round(v))); }); };
$('menos').onclick = () => bpm(e.bpm - 1); $('mais').onclick = () => bpm(e.bpm + 1);
$('regua').oninput = () => bpm(+$('regua').value);
$('bpm').onchange = () => { bpm($('bpm').value === '' ? NaN : +$('bpm').value); $('bpm').value = e.bpm; };
let toques = [];
$('marcar').onclick = () => { const a = performance.now(); if (a - toques.at(-1) > 2000) toques = []; toques.push(a); toques = toques.slice(-6); if (toques.length > 1) bpm(60000 * (toques.length - 1) / (a - toques[0])); };
$('contagem').onchange = () => mudar(null, e => { e.contagem = $('contagem').checked; });
$('viradas').onchange = () => mudar(null, e => { e.viradas = +$('viradas').value; });
$('tom').onchange = () => { const n = +$('tom').value; mudar(null, e => { e.comp = transpor(e.comp, n - e.tom); e.tom = n; }); };
$('c-mais').onclick = () => mudar(null, e => { e.comp.push([]); sel = e.comp.length - 1; qual = 0; });
$('c-menos').onclick = () => mudar(null, e => { e.comp.pop(); });
$('dobrar').onclick = () => mudar(null, e => { e.comp = [...e.comp, ...JSON.parse(JSON.stringify(e.comp))]; });
const nova = (comp, tom, menor) => { mudar(null, e => { e.comp = comp; e.tom = tom; e.menor = menor; sel = 0; qual = 0; }); };
$('prontas').onchange = () => { const p = Prontas[$('prontas').value]; if (p) nova(lerCifra(p[2]), p[3], p[4]); };
for (const [id, m] of [['s-maior', 0], ['s-menor', 1]]) $(id).onclick = () => nova(sortear(Estilos[e.estilo].familia, e.comp.length, e.tom, m), e.tom, m);
$('desfazer').onclick = desfazer;
$('daqui').onclick = () => tocar(sel);
$('tira-ac').onclick = () => mudar(null, e => { e.comp[sel].splice(qual, 1); qual = 0; });
$('igual').onclick = () => mudar(null, e => { e.comp[sel] = []; });
$('inserir').onclick = () => mudar(null, e => { e.comp.splice(sel + 1, 0, []); sel++; qual = 0; });
$('apagar').onclick = () => mudar(null, e => { e.comp.splice(sel, 1); qual = 0; });
$('por').onchange = () => { const som = $('por').value; if (!som) return; mudar(null, e => { const E = Estilos[e.estilo]; e.bat.push([som, '.'.repeat(E.tempos * E.div * (E.tempos === 2 ? 2 : 1))]); guardarBatida(e); }); ouvir((m, t) => m.bater(som, 1, t, e.kit), [som]); };
$('original').onclick = () => mudar(null, e => { delete e.batidas[e.estilo]; e.bat = batida(e.estilo); });
$('limpar').onclick = () => mudar(null, e => { e.bat = e.bat.map(([s, p]) => [s, '.'.repeat(p.length)]); guardarBatida(e); });

$('cifra').onkeydown = ev => {
  if (campo) return;
  const col = getComputedStyle($('cifra')).gridTemplateColumns.split(' ').length, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -col, ArrowDown: col }[ev.key];
  if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (d) { ev.preventDefault(); escolher(sel + d, true); }
  else if (/^(Delete|Backspace)$/.test(ev.key)) { ev.preventDefault(); if (e.comp[sel].length && e.comp.length > 1) $('igual').click(); }
  else if (ev.key === 'F2') { ev.preventDefault(); digitar(); }
};
$('grade').onkeydown = ev => {
  const b = ev.target.closest('.cel'), d = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key]; if (!b || !d) return;
  const n = $('grade').querySelector(`.cel[data-l="${+b.dataset.l + d[0]}"][data-p="${+b.dataset.p + d[1]}"]`); ev.preventDefault(); if (!n) return;
  n.parentNode.querySelectorAll('.cel').forEach(x => x.tabIndex = -1); n.tabIndex = 0; n.focus();
};
addEventListener('keydown', ev => {
  const emCampo = ev.target.closest?.('input:not([type=range]):not([type=checkbox]),select');
  // uma letra de nota, em qualquer lugar fora da grade e da banda, começa a escrever no compasso escolhido
  if (/^[a-g]$/i.test(ev.key) && !emCampo && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !ev.target.closest?.('#grade,#mesa')) { ev.preventDefault(); digitar(ev.key.toUpperCase()); return; }
  if (ev.key === ' ' && !emCampo && !ev.target.closest?.('button,input,summary,a')) { ev.preventDefault(); alternar(); }
  if ((ev.metaKey || ev.ctrlKey) && !ev.shiftKey && ev.key.toLowerCase() === 'z' && !emCampo) { ev.preventDefault(); desfazer(); }
});
// ---------- Salvar, abrir e compartilhar ----------
// O link leva tudo depois do #, que o navegador não manda para o site.
const recado = (texto, ruim) => { $('recado').textContent = texto; $('recado').classList.toggle('ruim', !!ruim); };
const pacote = () => JSON.stringify({ tipo: 'crab-backing-track', versao: 1, ...e, bat: undefined });   // as batidas mexidas vão em "batidas"
function receber(texto, ok) {
  let g = null; try { g = JSON.parse(texto); } catch {}
  g = g && g.tipo === 'crab-backing-track' ? conferir(g) : null;
  if (!g) return false;
  if (motor) { pedido++; parar(); }
  sel = 0; qual = 0; mudar(null, e => Object.assign(e, g)); recado(ok); return true;
}
const passar = async (bytes, f) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(f)).arrayBuffer());
async function fazerLink() {
  const b = await passar(new TextEncoder().encode(pacote()), new CompressionStream('deflate-raw'));
  return location.origin + location.pathname + '#m=' + btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function abrirLink() {
  const m = /^#m=([\w-]{1,20000})$/.exec(location.hash); if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  let ok = false;
  try {
    // um link malicioso poderia crescer sem fim ao descompactar: para em 200 kB
    const r = new Blob([Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), d = new TextDecoder();
    let texto = ''; for (;;) { const { done, value } = await r.read(); if (done) break; texto += d.decode(value, { stream: true }); if (texto.length > 2e5) throw 0; }
    ok = receber(texto, t_('Música do link aberta. Desfazer traz de volta a que estava aqui.'));
  } catch {}
  if (!ok) recado(t_('Este link está incompleto ou estragado. Peça para enviarem de novo.'), true);
}
$('salvar').onclick = () => {
  const a = novo('a'), u = URL.createObjectURL(new Blob([pacote()], { type: 'application/json' }));
  a.href = u; a.download = `backing-track-${e.estilo}-${e.bpm}bpm.json`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  recado(t_('Arquivo salvo. Quem receber abre em "Abrir arquivo", nesta página.'));
};
$('abrir').onclick = () => $('arquivo').click();
$('arquivo').onchange = async () => {
  const f = $('arquivo').files[0]; $('arquivo').value = ''; if (!f) return;
  if (f.size > 2e5 || !receber(await f.text(), t_('Arquivo aberto. Desfazer traz de volta o que estava aqui.'))) recado(t_('Este arquivo não é de uma backing track daqui.'), true);
};
$('link').onclick = async () => {
  try {
    const url = fazerLink();
    // o Safari só deixa copiar depois de uma espera se a promessa já for entregue no clique
    if (window.ClipboardItem && navigator.clipboard?.write) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': url.then(u => new Blob([u], { type: 'text/plain' })) })]);
    else await navigator.clipboard.writeText(await url);
    recado(t_('Link copiado. Quem abrir vê a música com tudo montado.'));
  } catch {
    try { window.prompt(t_('Copie o link:'), await fazerLink()); } catch { recado(t_('Este navegador não consegue criar o link. Use "Salvar arquivo".'), true); }
  }
};
addEventListener('hashchange', abrirLink);
mostrar(); abrirLink();
})();
