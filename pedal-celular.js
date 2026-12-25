// O editor da pedaleira no celular: reorganiza a página em três telas. Só mexe no arranjo;
// presets, desfazer, envio para a placa e afinador continuam sendo os da página.
if (celular) {
  const ico = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const app = novo('div', 'app', `
    <div class="topo"></div>
    <div class="fala"><button class="meds" aria-label="${t('Ver o volume e os níveis')}"><span>${t('Guitarra')}</span><i id="mE"></i><span>${t('Saída')}</span><i id="mS"></i></button></div>
    <section class="tela tocar" aria-label="${t('Tocar')}"><button class="btn ghost novoPreset">${t('Novo preset com este som')}</button><div class="pes" role="group" aria-label="${t('Ligar e desligar efeitos')}"></div></section>
    <section class="tela ajustar" aria-label="${t('Ajustar')}"></section>
    <div class="acoes mao"></div>
    <nav class="telas" aria-label="${t('Telas do editor')}">
      <button data-ir="tocar">${ico('M12 3a9 9 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0')}${t('Tocar')}</button>
      <button data-ir="ajustar">${ico('M4 7h7M15 7h5M4 17h3M11 17h9M13 4.5v5M9 14.5v5')}${t('Ajustar')}</button>
      <button data-ir="afinar">${ico('M8 3v7a4 4 0 0 0 8 0V3M12 14v7')}${t('Afinar')}</button>
    </nav>`);
  const q = s => app.querySelector(s);
  $('tudo').append(app);
  // o que já existe muda de lugar, com os mesmos eventos
  const titulo = document.querySelector('#mesa h1'); titulo.className = 'so-voz';
  q('.topo').append(titulo, $('nomeAtual'), document.querySelector('.mudo'), document.querySelector('.menu-mais'));
  $('menu').append($('desconectar')); $('desconectar').className = '';
  q('.fala').append($('aviso'), $('sinal'), $('falado'));
  q('.tocar').prepend($('presets'));
  q('.ajustar').append($('cadeia'), $('paineis'));
  q('.mao').append($('desfazer'), $('refazer'), $('comparar'), $('salvar'));
  $('mesa').hidden = true;

  // ---- Telas ----
  let tela = 'tocar', pedal = 'amp', trava = null;
  const abrirAntes = abrir;
  function irPara(nova) {
    if (nova === 'afinar' && aberto !== 'afinador') { pedal = aberto; abrirAntes('afinador'); }
    if (nova !== 'afinar' && aberto === 'afinador') abrirAntes(pedal);
    tela = app.dataset.tela = nova;
    for (const b of app.querySelectorAll('.telas button')) b.toggleAttribute('aria-current', false), b.dataset.ir === nova && b.setAttribute('aria-current', 'page');
    if (aberto === 'eq') desenharCurva();
    if (nova === 'tocar' && estado) $('presets').children[estado.preset]?.scrollIntoView({ block: 'nearest' });
  }
  for (const b of app.querySelectorAll('.telas button')) b.onclick = () => irPara(b.dataset.ir);
  abrir = id => { abrirAntes(id); if (id !== 'afinador' && tela === 'afinar') irPara('ajustar'); $('p-' + id).querySelector('.miolo').scrollTop = 0; };
  irPara('tocar');

  // ---- Pedais: miolo que rola, e o nome com a chave sempre no pé ----
  nos.guitarra.classList.add('guitarra');
  nos.saida.querySelector('b').textContent = $('t-saida').textContent = t('Volume');
  $('cadeia').removeAttribute('aria-description');
  for (const [id, curto] of [['comp', 'Comp'], ['eq', 'EQ'], ['amp', 'Amp']]) { const h = $('t-' + id); h.innerHTML = `<span class="longo">${h.textContent}</span><span class="breve">${curto}</span>`; }
  q('.meds').onclick = () => { irPara('ajustar'); abrir('saida'); };
  // quanto do efeito entra é o que mais se mexe: vem primeiro
  for (const k of ['reverbMix', 'chorusMix']) { const l = campos[k].i.closest('.linha'); l.parentElement.prepend(l); }
  for (const p of $('paineis').children) {
    const cab = p.firstElementChild, miolo = novo('div', 'miolo'), tipo = cab.querySelector('.tipo');
    miolo.append(...[tipo, ...[...p.children].slice(1)].filter(Boolean));
    p.append(miolo);
    if (p.id === 'p-ir') cab.append(novo('p', 'dica', t('Liga junto com o amplificador.')));
  }
  // o ganho se mexe mais do que trazer um modelo de fora
  $('c-amp').after(document.querySelector('#p-amp .meus'));
  // a guitarra e a saída ficam juntas: é onde se procura por que o som está baixo
  { const g = $('p-guitarra').querySelector('.miolo'); $('p-saida').querySelector('.miolo').prepend(...g.children); }

  // ---- Menos e mais em cada régua; segurar repete ----
  // toques seguidos no mesmo controle contam como uma mudança só no Desfazer
  let ultimo = {}; const rotulos = [];
  document.addEventListener('pointerdown', e => { if (e.target.closest('.regua') !== ultimo.r) ultimo = {}; }, true);
  for (const [campo, { i }] of Object.entries(campos)) {
    const r = novo('div', 'regua'), titulo = i.parentElement.querySelector('label span');
    i.before(r);
    const botao = (d, lado, texto) => {
      const b = novo('button', '', ico(d)); b.type = 'button';
      const rotular = () => b.setAttribute('aria-label', t(texto, titulo.textContent)); rotular(); rotulos.push(rotular);
      let espera, repete, segurou = false;
      const passo = () => { if (ultimo.r === r && Date.now() - ultimo.t < 1500) gesto.nome = campo; ultimo = { r, t: Date.now() }; const antes = i.value; i[lado](); if (i.value !== antes) i.dispatchEvent(new Event('input')); };
      const parar = () => { clearTimeout(espera); clearInterval(repete); };
      b.onpointerdown = () => { segurou = false; espera = setTimeout(() => { segurou = true; repete = setInterval(passo, 55); }, 420); };
      b.onpointerup = b.onpointerleave = b.onpointercancel = parar;
      b.oncontextmenu = e => e.preventDefault();
      b.onclick = () => { if (!segurou) passo(); segurou = false; };
      return b;
    };
    r.append(botao('M5 12h14', 'stepDown', 'Diminuir {0}'), i, botao('M5 12h14M12 5v14', 'stepUp', 'Aumentar {0}'));
  }

  // ---- Equalizador: escolhe a banda, mexe em dois controles ----
  const bandas = [...document.querySelectorAll('.bandas>div')], qual = novo('div', 'qual');
  qual.setAttribute('role', 'group'); qual.setAttribute('aria-label', t('Banda'));
  let banda = 0;
  const verBanda = n => { bandas.forEach((d, i) => d.classList.toggle('vale', i === n)); [...qual.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n)); banda = n; desenharCurva(); };
  const curvaAntes = desenharCurva;
  desenharCurva = () => { curvaAntes(); [...$('curva').querySelectorAll('.alca')].forEach((a, i) => a.classList.toggle('vale', i === banda)); };
  addEventListener('resize', () => desenharCurva());
  qual.append(...BANDAS.map((n, i) => { const b = novo('button', 'btn ghost'); b.textContent = t(n); b.onclick = () => verBanda(i); return b; }));
  $('curva').after(qual); verBanda(0);
  // o modo se escolhe uma vez; a curva vem primeiro
  $('p-eq').querySelector('.miolo').append($('p-eq').querySelector('.tipo'), $('p-eq').querySelector('.miolo>.dica'));
  $('curva').addEventListener('pointerdown', e => { const a = e.target.closest('.alca'); if (a) verBanda(+a.dataset.b); });

  // ---- Tocar ----
  const PES = ['comp', 'wah', 'amp', 'gate', 'eq', 'chorus', 'delay', 'reverb'], pes = {};
  for (const id of PES) {
    const e = EFEITOS.find(x => x.id === id), b = novo('button', '', `<span>${e && e.apertado || aqui(NOMES[id])}</span><i></i>`);
    b.setAttribute('aria-label', aqui(NOMES[id])); b.onclick = () => alternar(id);
    q('.pes').append(b); pes[id] = b;
  }
  const semPreset = novo('p', 'semPreset', t('Nenhum preset salvo ainda. Monte um som em Ajustar e toque em Salvar.'));
  const cadeiaAntes = mostrarCadeia;
  mostrarCadeia = () => {
    cadeiaAntes();
    for (const id in VISOR) $('p-' + id).classList.toggle('liga', nos[id].classList.contains('liga'));
    for (const id of PES) { pes[id].hidden = !(id in estado); pes[id].setAttribute('aria-pressed', !!estado[id]); }
  };
  let ultimoPreset = -1;
  const mostrarAtivo = () => $('presets').children[estado.preset].scrollIntoView({ block: 'nearest' });
  const presetsAntes = mostrarPresets;
  mostrarPresets = () => {
    presetsAntes();
    const cheios = [...$('presets').children].filter(b => !b.classList.contains('vazio'));
    $('presets').classList.toggle('impar', cheios.length % 2 === 1);
    cheios.forEach((b, i) => b.classList.toggle('ultimo', i === cheios.length - 1));
    cheios.length ? semPreset.remove() : $('presets').after(semPreset);
    $('presets').hidden = !cheios.length;
    if (ultimoPreset !== estado.preset) { ultimoPreset = estado.preset; mostrarAtivo(); }
    q('.novoPreset').hidden = cheios.length === estado.presets.length;
  };

  // ---- A linha de recados ----
  let some = null;
  const diz = () => {
    // um recado por vez: sobrecarga, depois erro ou recado com botão, depois o motivo do silêncio
    const l = [], tem = some !== null && $('aviso').textContent, urgente = tem && (some === 0 || $('aviso').className === 'erro');
    if ($('sinal').classList.contains('alerta') && (sobrecarga || !urgente)) l.push('sinal');
    else if (tem) l.push('aviso');
    q('.fala').toggleAttribute('data-mudo', !!(estado && estado.mudo) && !sobrecarga);
    l.length ? q('.fala').dataset.diz = l.join(' ') : delete q('.fala').dataset.diz;
  };
  const avisarAntes = avisar;
  avisar = (texto, erro, botao, acao) => {
    avisarAntes(texto, erro, botao, acao);
    clearTimeout(some);
    // com botão, o recado espera a pessoa; sem botão, sai sozinho
    some = botao ? 0 : setTimeout(() => { some = null; diz(); }, erro ? 10000 : 5000);
    const b = $('aviso').querySelector('button');
    if (b) b.addEventListener('click', diz);
    diz();
  };
  const anotarAntes = anotar;
  anotar = nome => {
    const mesmo = nome && gesto.nome === nome, era = editado;
    // o recado com botão sai na primeira mudança nova, para não apagar o que veio depois dele
    if (!mesmo && some === 0) { some = null; diz(); }
    anotarAntes(nome);
    if (era) avisar(t('Você partiu do som salvo.'), false, t('Voltar aos meus ajustes'), () => { anotar(null); aplicar(era); avisar(t('Seus ajustes voltaram.')); });
  };
  q('.novoPreset').onclick = () => salvarComo();
  // ouvindo o salvo, um preset novo sairia sem os ajustes da pessoa
  const alteradoAntes = marcarAlterado;
  marcarAlterado = () => { alteradoAntes(); q('.novoPreset').disabled = !!editado; };
  const tiposAntes = mostrarTipos;
  mostrarTipos = () => { tiposAntes(); rotulos.forEach(f => f()); };
  const focarAntes = focarPedal;
  focarPedal = () => tela === 'tocar' ? pes.amp.focus() : tela === 'afinar' ? q('[data-ir=afinar]').focus() : focarAntes();
  $('paineis').addEventListener('keydown', e => { if (e.key === 'Escape' && tela === 'afinar') { e.stopImmediatePropagation(); irPara('ajustar'); q('[data-ir=ajustar]').focus(); } }, true);
  document.querySelector('.mudo').onclick = () => { ouvidos = []; mudar_mudo(); if (!estado.mudo) { $('sinal').className = ''; $('sinal').dataset.texto = ''; } diz(); };
  $('hz').setAttribute('aria-live', 'off');
  // cents dizem quanto falta; a frequência não ajuda a girar a tarraxa
  const afinacaoAntes = afinacao;
  afinacao = f => { afinacaoAntes(f); if (f > 0 && ouvida.nota !== null && !ouvida.longe) { const c = Math.round(ouvida.cents); $('hz').textContent = c ? t('{0} cents', (c > 0 ? '+' : '−') + Math.abs(c)) : t('Exata'); } };
  const sinalAntes = mostrarSinal;
  mostrarSinal = () => {
    sinalAntes();
    // a linha é estreita: mesmo aviso, mais curto
    if (sobrecarga && estado) { $('sinal').firstChild.data = t('Amp desligado por sobrecarga. Desligue um efeito.'); $('sinal').querySelector('button').textContent = t('Ligar o amp'); }
    diz();
  };
  document.querySelector('#p-afinador .dica').textContent = t('Uma corda por vez. Com o Mudo ligado, você afina em silêncio.');
  // o Android não conhece .nam e pode esconder o arquivo na lista; quem confere é Tons.lerNam
  $('arquivoTom').addEventListener('click', e => { if (e.target.dataset.tipo === 'm') e.target.accept = ''; });
  const fimAntes = fim;
  fim = (s, erro) => { fimAntes(s, erro); ultimoPreset = -1; irPara('tocar'); if (trava) { trava.release().catch(() => {}); trava = null; } };
  const medirAntes = medir;
  medir = (id, v) => { medirAntes(id, v); const m = $('m' + id); m.style.setProperty('--n', Math.max(0, Math.min(1, (v + 60) / 60))); m.classList.toggle('alta', v > -1); };

  // ---- A tela não apaga enquanto a pedaleira está ligada ----
  const acordada = async () => { try { if (!demo && ligado && document.visibilityState === 'visible') trava = await navigator.wakeLock.request('screen'); } catch {} };
  document.addEventListener('visibilitychange', acordada);
  new MutationObserver(() => { if (!$('tudo').hidden) acordada(); }).observe($('tudo'), { attributeFilter: ['hidden'] });
  // na demonstração a página já conectou antes deste arquivo
  if (estado) { mostrar(); avisar(t('Demonstração: nada aqui vai para uma pedaleira.')); }
}
