// Partes comuns do setup (setup.html) e do criador de tela (editor.html):
// presets de tela, desenho da prévia e conexão USB com a placa.
// Tela da placa: 320 x 240 deitada (o: 'L') ou 240 x 320 em pé (o: 'P').
// Controle: {k:'PAD'|'SLIDER'|'VISOR', x, y, w, h, n, l: rótulo, i: ícone, c: cor, m: mensagem}
//   c = cor (0 é o padrão do tema; 1 em diante, a paleta do tema); i = id do ícone ('' = sem ícone)
//   m = o que envia: 0 padrão (pad = nota, slider = CC), 1 CC (pad manda CC 127/0), 2 Mackie Control,
//       3 CC que alterna (só pad: um toque manda 127, o seguinte manda 0)
//       no visor: 1 = texto girado, lido de baixo para cima
//   n = nota ou CC; no Mackie, a nota do botão (pad) ou o fader 1 a 8, 9 = master (slider);
//   no visor, o que mostra: 0 relógio da DAW (compasso ou tempo), 1 a 8 nome da faixa
//   ch = canal só dele (sem ch, vale o da tela); f, p, pl = função pronta, parâmetros e plugin (veja funcoes.js)
// Tela: {ch, t: tema, o: 'L'|'P', a: controles, name, enc: primeiro encoder, encs: [segundo, terceiro]}
// Encoder: {m, n, ch, r, l, c} (nos presets, a forma curta {m, n, k: nota do clique ou 128}; encOf() devolve a completa)
//   m = o giro: 0 CC absoluto, 1 CC relativo, 2 jog Mackie, 3 V-Pot Mackie (n = 1 a 8), 4 fader Mackie (n = 1 a 9),
//       5 um botão para cada lado: r (direita) e l (esquerda); c = o clique. r, l e c são {m, n, ch}, como num pad

// Tradução (i18n.js): nomes, descrições e rótulos dos presets, temas, ícones e mensagens.
const T = (s, ...a) => globalThis.t ? globalThis.t(s, ...a) : s;

const pad = (x, y, w, h, n, l, i = '', c = 0, m = 0) => ({k: 'PAD', x, y, w, h, n, l: T(l), i, c, m});
const slider = (x, y, w, h, n, l, i = '', c = 0, m = 0) => ({k: 'SLIDER', x, y, w, h, n, l: T(l), i, c, m});
const visor = (x, y, w, h, n, l = '', c = 0) => ({k: 'VISOR', x, y, w, h, n, l: T(l), i: '', c, m: 0});
// Grade de sliders que ocupa a largura toda: list = [rótulo, cor], CC a partir de cc
const sliders = (cols, y, h, list, cc = 20) => list.map(([l, c = 0], i) => { const n = Math.ceil(list.length / cols), X = k => Math.round(k * 320 / cols), Y = k => y + Math.round(k * h / n), a = i % cols, b = Math.floor(i / cols); return slider(X(a), Y(b), X(a + 1) - X(a), Y(b + 1) - Y(b), cc + i, l, '', c); });
// Tela de um plugin da Neural DSP. Cada controle leva em p os parâmetros que ele move (os nomes internos do plugin),
// e midiMaps(), em funcoes.js, faz o arquivo de mapa com isso. Mais de um parâmetro: um por amplificador, e só o escolhido soa.
// As telas usam todas o canal 4, com CCs (cc) e notas (note) próprios, para uma não mexer no plugin da outra.
const neural = (id, name, plugin, cc, note, perRow, pads, slid) => {
  const rows = Math.ceil(pads.length / perRow), w = i => Math.round(i * 320 / perRow), H = 48;
  return {id: 'neural-' + id, plug: 1, map: plugin, name, ch: 4,
    desc: T('Tela para o {0}, com mapa MIDI pronto: é só importar no plugin.', plugin),
    a: pads.map(([l, ic, p], i) => { const c = i % perRow; return {...pad(w(c), Math.floor(i / perRow) * H, w(c + 1) - w(c), H, note + i, l, ic), p: [p]}; })
      .concat(sliders(2, rows * H, 240 - rows * H, slid, cc).map((o, i) => ({...o, p: slid[i][2]})))};
};
export const NO_CLICK = 128;
export const ENC_DEFAULT = {m: 0, n: 1, k: NO_CLICK};
const JOG = {m: 2, n: 0, k: NO_CLICK};

// Botões do Mackie Control (notas no canal 1). O Logic e o Ableton concordam no transporte, no loop,
// nos botões de cada faixa e no banco; em outros botões cada um faz uma coisa.
export const MK_BOTH = {91: 'Retroceder', 92: 'Avançar', 93: 'Parar', 94: 'Tocar', 95: 'Gravar', 86: 'Loop (ciclo)',
  46: 'Banco anterior (8 faixas)', 47: 'Próximo banco (8 faixas)', 48: 'Faixas uma para a esquerda', 49: 'Faixas uma para a direita',
  96: 'Seta para cima', 97: 'Seta para baixo', 98: 'Seta para a esquerda', 99: 'Seta para a direita', 100: 'Zoom', 101: 'Scrub'};
export const MK_LOGIC = {80: 'Salvar', 81: 'Desfazer', 82: 'Cancelar', 83: 'Enter', 84: 'Marcador', 85: 'Nudge', 87: 'Drop', 88: 'Replace',
  89: 'Click (metrônomo)', 90: 'Solo', 74: 'Automação: Read', 75: 'Automação: Write', 76: 'Automação: Trim', 77: 'Automação: Touch', 78: 'Automação: Latch', 79: 'Grupo'};
export const MK_ABLETON = {76: 'Desfazer', 79: 'Refazer', 82: 'Criar/apagar marcador', 84: 'Marcador anterior', 85: 'Próximo marcador',
  87: 'Punch in', 88: 'Punch out', 89: 'Ir ao início', 90: 'Ir ao fim', 80: 'Voltar ao arranjo', 81: 'Modo desenho'};
// Descrição do que um botão Mackie faz em cada DAW
export function mackieName(n) {
  const strip = ['Armar gravação', 'Solo', 'Mudo', 'Selecionar'];
  if (n < 32) return T('{0} da faixa {1}', T(strip[n >> 3]), (n & 7) + 1);
  if (MK_BOTH[n]) return T(MK_BOTH[n]);
  const l = MK_LOGIC[n], a = MK_ABLETON[n];
  if (l || a) return `Logic: ${T(l || 'nada')} · Ableton: ${T(a || 'nada')}`;
  return T('Sem função conhecida no Logic e no Ableton');
}

export const PRESETS = [
  {
    id: 'bateria', name: T('Bateria'), desc: T('8 pads de bateria e 2 controles deslizantes. É a tela que vem instalada.'), ch: 1,
    a: [['Kick', 36], ['Snare', 38], ['HH', 42], ['Open HH', 46], ['Tom 1', 41], ['Tom 2', 45], ['Crash', 49], ['Ride', 51]]
      .map(([l, n], i) => pad(i % 4 * 80, i < 4 ? 0 : 70, 80, 70, n, l))
      .concat(slider(0, 145, 320, 45, 74, 'Cutoff'), slider(0, 195, 320, 45, 7, 'Volume')),
  },
  {
    id: 'pads16', name: T('16 pads'), desc: T('Grade 4 x 4 para samples e bateria, notas 36 a 51.'), ch: 1,
    a: Array.from({length: 16}, (_, i) => pad(i % 4 * 80, (3 - Math.floor(i / 4)) * 60, 80, 60, 36 + i, 'Pad ' + (i + 1))),
  },
  {
    id: 'teclado', name: T('Teclado'), desc: T('Uma escala de Dó maior, com modulação e volume.'), ch: 1,
    a: [['Do', 60], ['Re', 62], ['Mi', 64], ['Fa', 65], ['Sol', 67], ['La', 69], ['Si', 71], ['Do', 72]]
      .map(([l, n], i) => pad(i % 4 * 80, i < 4 ? 75 : 0, 80, 75, n, l))
      .concat(slider(0, 155, 320, 40, 1, 'Modulacao'), slider(0, 200, 320, 40, 7, 'Volume')),
  },
  {
    id: 'mixer', name: T('Mixer'), desc: T('5 faders em pé para o volume das faixas (CC 20 a 24). Mais curso, mais precisão.'), ch: 1, o: 'P',
    a: Array.from({length: 5}, (_, i) => slider(i * 48, 0, 48, 320, 20 + i, 'F' + (i + 1))),
  },
  {
    id: 'aovivo', name: T('Ao vivo'), desc: T('4 botões de cena e 3 controles de efeito.'), ch: 1,
    a: [['Cena 1', 60, 'cena'], ['Cena 2', 61, 'cena'], ['Cena 3', 62, 'cena'], ['Parar', 63, 'stop']]
      .map(([l, n, ic], i) => pad(i * 80, 0, 80, 90, n, l, ic))
      .concat(slider(0, 95, 320, 48, 74, 'Filtro', 'filtro'), slider(0, 143, 320, 48, 91, 'Reverb', 'reverb'), slider(0, 191, 320, 49, 94, 'Delay', 'delay')),
  },
  {
    id: 'logic', name: T('Logic Pro'), daw: 'logic', enc: JOG,
    desc: T('Transporte, ciclo, click, desfazer e salvar, com o compasso na tela e o fader master. Usa o Mackie Control: funciona sem mapear nada.'), ch: 1,
    a: [['voltar', 91], ['play', 94], ['stop', 93], ['rec', 95, 2]]
      .map(([ic, n, c], i) => pad(i * 80, 0, 80, 50, n, '', ic, c || 0, 2))
      .concat([['Ciclo', 86, 'loop'], ['Click', 89, 'metronomo'], ['Desfazer', 81, 'desfazer'], ['Salvar', 80, 'salvar']]
        .map(([l, n, ic], i) => pad(i * 80, 50, 80, 66, n, l, ic, 0, 2)))
      .concat(visor(0, 116, 320, 56, 0, 'Compasso'), slider(0, 172, 320, 68, 9, 'Master', 'volume', 0, 2)),
  },
  {
    id: 'ableton', name: T('Ableton Live'), daw: 'ableton', enc: JOG,
    desc: T('Transporte, loop, voltar ao início, desfazer e refazer, com o compasso na tela e o fader master. Usa o Mackie Control: funciona sem mapear nada.'), ch: 1,
    a: [['voltar', 91], ['play', 94], ['stop', 93], ['rec', 95, 2]]
      .map(([ic, n, c], i) => pad(i * 80, 0, 80, 50, n, '', ic, c || 0, 2))
      .concat([['Loop', 86, 'loop'], ['Inicio', 89, 'inicio'], ['Desfazer', 76, 'desfazer'], ['Refazer', 79, 'refazer']]
        .map(([l, n, ic], i) => pad(i * 80, 50, 80, 66, n, l, ic, 0, 2)))
      .concat(visor(0, 116, 320, 56, 0, 'Compasso'), slider(0, 172, 320, 68, 9, 'Master', 'volume', 0, 2)),
  },
  {
    id: 'mixermk', name: T('Mixer da DAW'), daw: 'both', enc: JOG, o: 'P',
    desc: T('8 faders em pé que seguem as faixas do Logic ou do Ableton, com o nome de cada faixa, botão de mudo e troca de banco. Usa o Mackie Control.'), ch: 1,
    a: Array.from({length: 8}, (_, i) => [visor(i * 30, 0, 30, 26, i + 1),
        slider(i * 30, 26, 30, 236, i + 1, '', '', 0, 2), pad(i * 30, 262, 30, 28, 16 + i, 'M', '', 2, 2)]).flat()
      .concat(pad(0, 290, 120, 30, 46, '', 'esquerda', 0, 2), pad(120, 290, 120, 30, 47, '', 'direita', 0, 2)),
  },
  {
    id: 'daw', name: T('Outros apps'), desc: T('Transporte com ícones para qualquer app de música: associe cada botão com o "MIDI learn" do app.'), ch: 1,
    a: [['', 100, 'voltar'], ['', 101, 'play'], ['', 102, 'stop'], ['', 103, 'rec', 2]]
      .map(([l, n, ic, c], i) => pad(i * 80, 0, 80, 80, n, l, ic, c || 0))
      .concat([['Loop', 104, 'loop'], ['Click', 105, 'metronomo'], ['Desfazer', 106, 'desfazer'], ['Refazer', 107, 'refazer']]
        .map(([l, n, ic], i) => pad(i * 80, 80, 80, 80, n, l, ic)))
      .concat(slider(0, 160, 320, 80, 7, 'Volume', 'volume')),
  },
  // ---------- Plugins ----------
  // Só sliders e botões com os nomes dos controles do plugin: a ligação é feita uma vez, com o "MIDI learn".
  // Cada tela tem o seu canal, para o mesmo CC nunca mexer em dois plugins.
  // Botões: nota (liga e desliga) no Neural DSP; CC 127/0 (disparo) no Pro-Q;
  // CC que alterna entre 127 e 0 no AmpliTube (que não aceita notas) e no Decapitator.
  {
    id: 'uad-comp', plug: 1, name: 'UAD Comp', desc: T('Compressores 1176 e LA-2A da Universal Audio na mesma tela.'), ch: 2,
    a: sliders(2, 0, 240, [['Input', 2], ['Output', 2], ['Attack', 2], ['Release', 2], ['Ratio', 2], ['LA2A Gain', 4], ['LA2A Peak Rd', 4], ['LA2A Limit', 4]]),
  },
  {
    id: 'uad-pultec', plug: 1, name: 'UAD Pultec', desc: T('Equalizador Pultec EQP-1A da Universal Audio: graves à esquerda, agudos à direita.'), ch: 3,
    a: sliders(2, 0, 240, [['Low Boost', 4], ['High Boost', 1], ['Low Atten', 4], ['High Atten', 1], ['Low Freq', 4], ['High Freq', 1], ['Bandwidth', 1], ['Atten Sel', 1]]),
  },
  {
    id: 'neural', plug: 1, name: 'Neural DSP', desc: T('Amplificador e 4 botões para ligar e desligar pedais e efeitos. Serve para os plugins Archetype e os outros da Neural DSP.'), ch: 4,
    a: [['Comp', 60, 'compressor'], ['Drive', 61, 'distorcao'], ['Delay', 62, 'delay'], ['Reverb', 63, 'reverb']]
      .map(([l, n, ic], i) => pad(i * 80, 0, 80, 64, n, l, ic))
      .concat(sliders(2, 64, 176, [['Gain', 2], ['Master', 2], ['Bass'], ['Middle'], ['Treble'], ['Presence'], ['Input', 4], ['Output', 4]])),
  },
  neural('mayer', 'Mayer X', 'Archetype John Mayer X', 28, 64, 4,
    [['Boost', 'mais', 'katanaActive'], ['Env Filter', 'filtro', 'qTronActive'], ['Drive 1', 'distorcao', 'centaurActive'], ['Drive 2', 'distorcao', 'overdriveActive'],
      ['Echo', 'delay', 'aquapussActive'], ['Tremolo', 'onda', 'reverberatoActive'], ['Delay', 'delay', 'delayActive'], ['Reverb', 'reverb', 'reverbActive']],
    [['Gain', 2, ['vibroverbVolume', 'dumbleGain', 'twoRockGain', 'threeInOneGain']], ['Master', 2, ['dumbleMaster', 'twoRockMaster']],
      ['Bass', 0, ['vibroverbBass', 'dumbleBass', 'twoRockBass']], ['Middle', 0, ['dumbleMid', 'twoRockMid']],
      ['Treble', 0, ['vibroverbTreble', 'dumbleTreble', 'twoRockTreble']], ['Delay Mix', 1, ['delayMix']], ['Reverb Mix', 1, ['reverbMix']], ['Output', 4, ['outputGain']]]),
  neural('gojira', 'Gojira X', 'Archetype Gojira X', 36, 72, 4,
    [['Pitch', 'cima', 'whammyActive'], ['Octaver', 'baixo', 'octaverActive'], ['Drive', 'distorcao', 'odActive'], ['Distortion', 'distorcao', 'drtActive'],
      ['Phaser', 'onda', 'phsrActive'], ['Chorus', 'efeito', 'chrActive'], ['Delay', 'delay', 'delayActive'], ['Reverb', 'reverb', 'reverbActive']],
    [['Gain', 2, ['cleanAmpGain', 'rhythmAmpGain', 'leadAmpGain']], ['Master', 2, ['rhythmAmpMaster', 'leadAmpMaster']],
      ['Bass', 0, ['cleanAmpBass', 'rhythmAmpLow', 'leadAmpLow']], ['Middle', 0, ['cleanAmpMid', 'rhythmAmpMid', 'leadAmpMid']],
      ['Treble', 0, ['cleanAmpTreble', 'rhythmAmpHigh', 'leadAmpHigh']], ['Delay Mix', 1, ['delayMix']], ['Reverb Mix', 1, ['reverbMix']], ['Output', 4, ['outputGain']]]),
  neural('plini', 'Plini X', 'Archetype Plini X', 44, 80, 4,
    [['Comp', 'compressor', 'compressorActive'], ['Octaver', 'baixo', 'octaverActive'], ['Drive', 'distorcao', 'driveActive'], ['Pre Delay', 'delay', 'preDelayActive'],
      ['Chorus', 'efeito', 'chorusActive'], ['Delay', 'delay', 'delayActive'], ['Reverb', 'reverb', 'reverbActive'], ['Gate', 'liga', 'gateActive']],
    [['Gain', 2, ['cleanAmpGain', 'crunchAmpGain', 'leadAmpGain']], ['Master', 2, ['cleanAmpMaster', 'crunchAmpMaster', 'leadAmpMaster']],
      ['Bass', 0, ['cleanAmpBass', 'crunchAmpBass', 'leadAmpBass']], ['Middle', 0, ['cleanAmpMid', 'crunchAmpMid', 'leadAmpMid']],
      ['Treble', 0, ['cleanAmpTreble', 'crunchAmpTreble', 'leadAmpTreble']], ['Delay Mix', 1, ['delayMix']], ['Reverb Mix', 1, ['reverbMix']], ['Output', 4, ['outputGain']]]),
  neural('nolly', 'Nolly X', 'Archetype Nolly X', 52, 88, 4,
    [['Comp', 'compressor', 'compressorActive'], ['Drive 1', 'distorcao', 'overdrive1Active'], ['Drive 2', 'distorcao', 'overdrive2Active'], ['Pre Delay', 'delay', 'preDelayActive'],
      ['Delay', 'delay', 'postDelayActive'], ['Reverb', 'reverb', 'reverbActive'], ['Doubler', 'duplicar', 'doublerActive'], ['Gate', 'liga', 'gateActive']],
    [['Gain', 2, ['cleanGain', 'crunchGain', 'rhythmGain', 'leadGain']], ['Master', 2, ['cleanMaster', 'crunchMaster', 'rhythmMaster', 'leadMaster']],
      ['Bass', 0, ['cleanBass', 'crunchBass', 'rhythmBass', 'leadBass']], ['Middle', 0, ['cleanMid', 'crunchMid', 'rhythmMid', 'leadMid']],
      ['Treble', 0, ['cleanTreble', 'crunchTreble', 'rhythmTreble', 'leadTreble']], ['Delay Mix', 1, ['postDelayMix']], ['Reverb Mix', 1, ['reverbMix']], ['Output', 4, ['outputGain']]]),
  neural('cory', 'Cory Wong X', 'Archetype Cory Wong X', 102, 96, 4,
    [['Wah', 'filtro', 'wahActive'], ['Env Filter', 'filtro', 'postalActive'], ['Comp', 'compressor', 'compressorActive'], ['Drive 1', 'distorcao', 'tuberActive'],
      ['Drive 2', 'distorcao', 'bigRigActive'], ['Chorus', 'efeito', 'chorusActive'], ['Delay', 'delay', 'delayActive'], ['Reverb', 'reverb', 'washActive']],
    [['Volume', 2, ['funkVolume', 'cleanVolume', 'snobVolume']], ['Presence', 2, ['cleanPresence', 'snobPresence']],
      ['Bass', 0, ['funkLows', 'cleanBass', 'snobBass']], ['Middle', 0, ['funkMids', 'cleanMid', 'snobMid']],
      ['Treble', 0, ['funkHighs', 'cleanTreble', 'snobTreble']], ['Delay Mix', 1, ['delayMix']], ['Reverb Mix', 1, ['washMix']], ['Output', 4, ['outputGain']]]),
  neural('parallax', 'Parallax X', 'Parallax X', 110, 104, 3,
    [['Low', 'compressor', 'lowCompActive'], ['Mid', 'distorcao', 'midDistActive'], ['High', 'distorcao', 'highDistActive'],
      ['EQ', 'eq', 'eqActive'], ['Cab', 'volume', 'cabActive'], ['Gate', 'liga', 'gateActive']],
    [['Low Comp', 2, ['lowCompCompression']], ['Low Level', 4, ['lowCompLowLevel']], ['Mid Drive', 2, ['midDistDrive']], ['Mid Level', 4, ['midDistLevel']],
      ['High Drive', 2, ['highDistDrive']], ['High Level', 4, ['highDistHighLevel']], ['Input', 0, ['inputGain']], ['Output', 0, ['outputGain']]]),
  {
    id: 'amplitube', plug: 1, name: 'AmpliTube', desc: T('Controles do amplificador no AmpliTube e no TONEX, da IK Multimedia, com 4 botões que ligam e desligam pedais e um slider para o wah.'), ch: 5,
    a: [1, 2, 3, 4].map((k, i) => pad(i * 80, 0, 80, 64, 101 + k, 'Stomp ' + k, 'liga', 0, 3)).concat(sliders(2, 64, 176, [['Gain', 2], ['Volume', 2], ['Bass'], ['Middle'], ['Treble'], ['Presence'], ['Reverb', 4], ['Wah', 3]])),
  },
  {
    id: 'ssl-strip', plug: 1, name: 'SSL Channel', desc: T('SSL Channel Strip 2: equalizador, filtros, compressor, gate e fader.'), ch: 6,
    a: sliders(3, 0, 240, [['HF Gain', 2], ['HMF Gain', 3], ['HMF Freq', 3], ['LF Gain', 1], ['LMF Gain', 4], ['LMF Freq', 4],
      ['HP Filter'], ['LP Filter'], ['Fader'], ['Gate Thresh', 5], ['Gate Range', 5], ['Gate Release', 5], ['Comp Thresh', 5], ['Comp Ratio', 5], ['Comp Release', 5]]),
  },
  {
    id: 'ssl-bus', plug: 1, name: 'SSL Bus Comp', desc: T('SSL Bus Compressor 2, para a mixagem ou grupos.'), ch: 7,
    a: [...sliders(1, 0, 60, [['Threshold', 2]]), ...sliders(2, 60, 180, [['Ratio'], ['Make-Up', 3], ['Attack'], ['Release'], ['S/C HPF'], ['Mix', 4]], 21)],
  },
  {
    id: 'pro-q', plug: 1, name: 'FabFilter Q', desc: T('FabFilter Pro-Q: mexe na banda selecionada, com botões para trocar de banda e apagar. Ligue pelo MIDI Learn do próprio Pro-Q, sem banda selecionada.'), ch: 8,
    a: [['Anterior', 102, 'esquerda'], ['Proxima', 103, 'direita'], ['Apagar', 104, 'apagar', 2]]
      .map(([l, n, ic, c], i) => pad(Math.round(i * 320 / 3), 0, Math.round((i + 1) * 320 / 3) - Math.round(i * 320 / 3), 60, n, l, ic, c || 0, 1))
      .concat(sliders(1, 60, 180, [['Freq', 4], ['Gain', 1], ['Q', 5]])),
  },
  {
    id: 'pro-c', plug: 1, name: 'FabFilter C', desc: T('Compressor FabFilter Pro-C.'), ch: 9,
    a: sliders(2, 0, 240, [['Threshold', 2], ['Ratio', 2], ['Attack'], ['Release'], ['Knee'], ['Range'], ['Hold'], ['Wet Gain', 4], ['Mix', 4], ['Output', 4]]),
  },
  {
    id: 'valhalla', plug: 1, name: 'Valhalla', desc: T('Reverb Valhalla VintageVerb.'), ch: 10,
    a: sliders(2, 0, 240, [['Mix', 4], ['Decay', 4], ['PreDelay'], ['Size'], ['Attack'], ['BassMult'], ['HighCut', 1], ['LowCut', 1]]),
  },
  {
    id: 'decapitator', plug: 1, name: 'Decapitator', desc: T('Saturação Soundtoys Decapitator.'), ch: 11,
    a: [{...sliders(1, 0, 80, [['Drive', 2]])[0], w: 230}, pad(230, 0, 90, 80, 26, 'Punish', 'liga', 2, 3), ...sliders(1, 80, 80, [['Tone', 1]], 21), ...sliders(2, 160, 80, [['Low Cut'], ['High Cut'], ['Mix', 4], ['Output', 4]], 22)],
  },
  {
    id: 'echoboy', plug: 1, name: 'EchoBoy', desc: T('Delay Soundtoys EchoBoy.'), ch: 12,
    a: [...sliders(1, 0, 80, [['Echo Time', 4]]), ...sliders(1, 80, 80, [['Feedback', 2]], 21), ...sliders(2, 160, 80, [['Low Cut'], ['High Cut'], ['Saturation', 1], ['Mix', 4]], 22)],
  },
];

export const clone = (p, t = 'grafite') => ({ch: p.ch, t, o: p.o || 'L', name: ascii(p.name), enc: {...(p.enc || ENC_DEFAULT)}, ...(p.plug && {plug: 1}), ...(p.map && {map: p.map}), a: p.a.map(o => ({...o}))});
// Os três encoders de uma tela: o primeiro é enc; o segundo e o terceiro ficam em encs. Sem encs vale o padrão
// da placa (defaultEnc() no firmware): V-Pot (pan das faixas 1 e 2) nas telas Mackie, CC 17 e 18 nas outras.
export function encOf(layout, i) {
  const e = i === 0 ? layout.enc || ENC_DEFAULT : layout.encs?.[i - 1]
    || (layout.enc?.m === 2 ? {m: 3, n: i, k: 0x20 + i - 1} : {m: 0, n: 16 + i, k: NO_CLICK});
  const {k = NO_CLICK, ...x} = e;
  return {...x, r: {m: 0, n: 61, ...e.r}, l: {m: 0, n: 60, ...e.l}, c: e.c ? {...e.c} : {m: e.m === 2 || e.m === 3 ? 2 : 0, n: k}};
}
export const usesMackie = layout => layout.a.some(o => o.m === 2 || o.k === 'VISOR') || [0, 1, 2].some(i => {
  const e = encOf(layout, i);
  return e.m >= 2 && e.m <= 4 || e.m === 5 && (e.r.m === 2 || e.l.m === 2) || e.c.n < NO_CLICK && e.c.m === 2;
});
// Linhas do protocolo para um encoder (E e EX) e se elas pedem o firmware novo
const ownCh = (layout, o) => o.m !== 2 && o.ch && o.ch !== layout.ch ? o.ch : 0;
function encLines(layout, i) {
  const e = encOf(layout, i), split = e.m === 5, turn = split ? e.r : e;
  const v = [e.c.m || 0, ownCh(layout, e.c), split ? e.r.m : 0, split || e.m < 2 ? (turn.ch && turn.ch !== layout.ch ? turn.ch : 0) : 0, split ? e.l.m : 0, split ? e.l.n : 0, split ? ownCh(layout, e.l) : 0];
  const off = e.c.n >= NO_CLICK, fresh = e.m > 3 || v[3] > 0 || !off && (v[1] > 0 || v[0] !== (e.m === 2 || e.m === 3 ? 2 : 0));
  return {lines: [`E${i ? i + 1 : ''} ${e.m} ${turn.n} ${off ? NO_CLICK : e.c.n}`, `EX ${i + 1} ${v.join(' ')}`], fresh};
}

// Tamanho da tela conforme a orientação.
export const dims = layout => layout.o === 'P' ? [240, 320] : [320, 240];
// Área dos controles na tela de 7" (800 x 432, abaixo das abas), na escala da prévia: a placa estica
// o desenho de 320 x 240 para essa medida, e a prévia mostra já esticado.
export const viewDims = layout => layout.o === 'P' ? [240, 376] : [444, 240];
// Gira a tela 90 graus: o que estava embaixo vai para a direita, e os sliders deitados ficam em pé
// (esquerda→direita vira baixo→cima, então o valor continua crescendo no mesmo sentido).
export function rotate(layout) {
  // visor girado volta a escrever deitado se a virada da tela o deixar mais largo que alto
  const toP = layout.o !== 'P', flat = c => c.k === 'VISOR' && c.m === 1 && c.h > c.w ? {m: 0} : {};
  return {...layout, o: toP ? 'P' : 'L', a: layout.a.map(c => toP
    ? {...c, x: c.y, y: 320 - c.x - c.w, w: c.h, h: c.w, ...flat(c)}
    : {...c, x: 320 - c.y - c.h, y: c.x, w: c.h, h: c.w, ...flat(c)})};
}

// Rótulos só com letras sem acento: a fonte da placa não tem acentos.
export const ascii = s => s.normalize('NFD').replace(/[^ -~]/g, '').slice(0, 12);

// Temas: gerados de themes.json por tools/gen_themes.py, junto com as tabelas do firmware.
// Cada tema tem styles: o 0 é o padrão e os outros são as cores da paleta. A placa guarda os números.
export const THEMES = await (await fetch(new URL('./themes.gen.json?v=79fcb23c', import.meta.url))).json();
for (const th of THEMES) { th.name = T(th.name); th.desc = T(th.desc); for (const st of th.styles) st.name = T(st.name); }
export const styleOf = (t, c) => t.styles[c > 0 && c < t.styles.length ? c : 0];

// Ícones: gerados de icons.json por tools/gen_icons.py, junto com as tabelas do firmware.
// O controle guarda o id (i); a placa recebe a posição + 1 (0 = sem ícone).
export const ICONS = await (await fetch(new URL('./icons.gen.json?v=f937e703', import.meta.url))).json();
for (const c of ICONS.categories) c.name = T(c.name);
for (const ic of ICONS.icons) { const k = T('ícone: ' + ic.name), n = k.startsWith('ícone: ') ? T(ic.name) : k; if (n !== ic.name) ic.tags += ' ' + n.toLowerCase(); ic.name = n; }   // busca acha nos dois idiomas
const iconIndex = id => id ? ICONS.icons.findIndex(x => x.id === id) + 1 : 0;

// Desenha um ícone centrado em (cx, cy) com o lado size, como drawIcon() do firmware.
export function iconSVG(id, cx, cy, size, color) {
  const ic = ICONS.icons.find(x => x.id === id);
  if (!ic) return '';
  const k = size / 96, wd = Math.max(1.5, size / 12) / k;
  const parts = ic.p.map(([op, a, b, c, d, e, f]) => {
    if (op === 'L') return `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;
    if (op === 'D') return `<circle cx="${a}" cy="${b}" r="${c}" stroke="none"/>`;
    if (op === 'T') return `<polygon points="${a},${b} ${c},${d} ${e},${f}" stroke="none"/>`;
    return `<rect x="${a}" y="${b}" width="${c}" height="${d}" rx="${Math.min(e, c / 2, d / 2)}" stroke="none"/>`;
  }).join('');
  return `<g transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${k})" fill="${color}" stroke="${color}" stroke-width="${wd}" stroke-linecap="round">${parts}</g>`;
}

// Onde vão o ícone e o nome dentro do botão: mesma regra de layoutContent() no firmware.
export function layoutContent(pad, vert, px, py, pw, ph, hasIcon, hasLabel) {
  const cx = px + Math.floor(pw / 2), cy = py + Math.floor(ph / 2);
  const c = {showIcon: false, showLabel: hasLabel, ix: 0, iy: 0, is: 0, lx: cx, ly: cy};
  if (!hasIcon) return c;
  c.showIcon = true; c.ix = cx; c.iy = cy;
  const h2 = v => Math.floor(v / 2);
  if (!pad) {
    if (vert) { c.is = Math.min(20, pw - 12); c.iy = py + ph - 8 - h2(c.is); }
    else { c.is = Math.min(20, ph - 10); c.ix = px + 8 + h2(c.is); }
  } else if (!hasLabel) c.is = Math.min(36, Math.min(pw, ph) - 12);
  else if (ph >= 56) { c.is = Math.min(24, pw - 12); c.iy = cy - 9; c.ly = cy + 13; }
  else if (pw >= 76) { c.is = Math.min(20, ph - 10); c.ix = px + 8 + h2(c.is); c.lx = h2(px + 10 + c.is + px + pw); }
  else { c.is = Math.min(24, Math.min(pw, ph) - 12); c.showLabel = false; }
  if (c.is < 8) c.showIcon = false;
  return c;
}
export const themeOf = layout => THEMES.find(t => t.id === layout.t) || THEMES[0];

// Prévia em SVG, desenhada como a placa desenha (ver draw() em src/main.cpp).
let uid = 0;
export function previewSVG(layout, label = T('Prévia da tela'), {active = -1} = {}) {
  const t = themeOf(layout), p = 'p' + (++uid) + '_', [W, H] = viewDims(layout), [uw, uh] = dims(layout);
  const sx = v => Math.round(v * W / uw), sy = v => Math.round(v * H / uh);   // escala as bordas: vizinhos continuam encostados
  layout = {...layout, a: layout.a.map(o => ({...o, x: sx(o.x), y: sy(o.y), w: sx(o.x + o.w) - sx(o.x), h: sy(o.y + o.h) - sy(o.y)}))};
  const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
  const defs = [], body = [];
  const grads = {};
  const grad = g => {                      // degradê vertical, reaproveitado
    const k = g.join();
    if (!grads[k]) {
      grads[k] = p + 'g' + Object.keys(grads).length;
      defs.push(`<linearGradient id="${grads[k]}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient>`);
    }
    return `url(#${grads[k]})`;
  };
  // bloco com degradê; com brilho, a metade de cima usa o degradê do brilho
  const block = (x, y, w, h, g, gloss) => {
    if (w <= 0) return '';
    if (!gloss) return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${grad(g)}"/>`;
    const half = Math.floor(h / 2);
    return `<rect x="${x}" y="${y}" width="${w}" height="${half}" fill="${grad(gloss)}"/>` +
      `<rect x="${x}" y="${y + half}" width="${w}" height="${h - half}" fill="${grad(g)}"/>`;
  };
  // slider em pé: o preenchimento usa o degradê da altura toda, recortado a partir de fillTop
  const clipRows = (x, y, w, h, top, g, gloss) => {
    const id = p + 'r' + (++uid);
    defs.push(`<clipPath id="${id}"><rect x="${x}" y="${top}" width="${w}" height="${y + h - top}"/></clipPath>`);
    return `<g clip-path="url(#${id})">${block(x, y, w, h, g, gloss)}</g>`;
  };
  body.push(`<rect width="${W}" height="${H}" fill="${grad(t.bg)}"/>`);
  const SAMPLE_NAMES = ['Kick', 'Snare', 'Bass', 'Synth', 'Vocal', 'Pad', 'FX', 'Bus'];
  layout.a.forEach((o, i) => {
    if (o.k === 'VISOR') {   // como drawVisor() no firmware
      const st = styleOf(t, o.c || 0);
      const px = o.x + t.gap, py = o.y + t.gap, pw = o.w - 2 * t.gap, ph = o.h - 2 * t.gap;
      const r = Math.min(t.radius, Math.floor(Math.min(pw, ph) / 2));
      body.push(`<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${r}" fill="${grad(t.track)}"/>`);
      for (let k = 0; k < t.borderW; k++)
        body.push(`<rect x="${px + k + 0.5}" y="${py + k + 0.5}" width="${pw - 2 * k - 1}" height="${ph - 2 * k - 1}" rx="${Math.max(0, r - k)}" fill="none" stroke="${st.border}"/>`);
      let text = o.n >= 1 && o.n <= 8 ? SAMPLE_NAMES[o.n - 1] : '12.3';
      // girado: o texto usa a caixa com largura e altura trocadas, e o desenho gira junto
      const rot = o.m === 1, tw = rot ? ph : pw, th = rot ? pw : ph, tx = rot ? 0 : px, ty = rot ? 0 : py;
      const caption = o.l && th >= 50, cy = ty + th / 2 + (caption ? 7 : 0);
      const big = th >= 30 && text.length * 14 <= tw - 8, mid = !big && text.length * 7 <= tw - 4, size = big ? 22 : mid ? 13 : 9;
      if (!big && !mid) text = text.slice(0, Math.max(1, Math.floor((tw - 2) / 6)));   // a fonte pequena da placa tem 6 px por letra
      if (rot) body.push(`<g transform="translate(${px} ${py + ph}) rotate(-90)">`);
      if (caption) body.push(`<text x="${tx + tw / 2}" y="${ty + 4}" fill="${t.trackText}" opacity=".65" font-size="12" font-family="system-ui,sans-serif" text-anchor="middle" dominant-baseline="hanging">${esc(o.l)}</text>`);
      body.push(`<text x="${tx + tw / 2}" y="${cy}" fill="${o.c ? st.fill[0] : t.trackText}" font-size="${size}" font-weight="600" font-family="ui-monospace,Menlo,monospace" text-anchor="middle" dominant-baseline="central">${esc(text)}</text>${rot ? '</g>' : ''}`);
      return;
    }
    const pad = o.k === 'PAD', on = pad && i === active, st = styleOf(t, o.c || 0);
    const px = o.x + t.gap, py = o.y + t.gap, pw = o.w - 2 * t.gap, ph = o.h - 2 * t.gap;
    const r = Math.min(t.radius, Math.floor(Math.min(pw, ph) / 2));
    const vert = !pad && o.h > o.w;
    const fillEnd = pad ? px + pw : px + Math.floor(pw * 0.45);
    const fillTop = py + ph - Math.floor(ph * 0.45);
    const c = p + 'c' + i;
    defs.push(`<clipPath id="${c}"><rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="${r}"/></clipPath>`);
    let inner;
    if (pad) inner = block(px, py, pw, ph, on ? st.active : st.pad, on ? st.activeGloss : st.padGloss);
    else if (vert) inner = block(px, py, pw, ph, t.track, null) + clipRows(px, py, pw, ph, fillTop, st.fill, st.fillGloss);
    else inner = block(px, py, fillEnd - px, ph, st.fill, st.fillGloss) + block(fillEnd, py, px + pw - fillEnd, ph, t.track, null);
    body.push(`<g clip-path="url(#${c})">${inner}</g>`);
    if (st.glow) body.push(`<rect x="${px - 0.5}" y="${py - 0.5}" width="${pw + 1}" height="${ph + 1}" rx="${r ? r + 1 : 0}" fill="none" stroke="${st.glow}"/>`);
    for (let k = 0; k < t.borderW; k++)
      body.push(`<rect x="${px + k + 0.5}" y="${py + k + 0.5}" width="${pw - 2 * k - 1}" height="${ph - 2 * k - 1}" rx="${Math.max(0, r - k)}" fill="none" stroke="${st.border}"/>`);
    const lay = layoutContent(pad, vert, px, py, pw, ph, !!(o.i && ICONS.icons.some(x => x.id === o.i)), !!o.l);
    const txt = color => (lay.showIcon ? iconSVG(o.i, lay.ix, lay.iy, lay.is, color) : '') + (lay.showLabel
      ? `<text x="${lay.lx}" y="${lay.ly}" fill="${color}" font-size="13" font-weight="500" font-family="system-ui,sans-serif" text-anchor="middle" dominant-baseline="central">${esc(o.l)}</text>` : '');
    if (pad) body.push(txt(on ? st.activeText : st.padText));
    else {
      defs.push(vert
        ? `<clipPath id="${c}f"><rect x="${px}" y="${fillTop}" width="${pw}" height="${py + ph - fillTop}"/></clipPath>` +
          `<clipPath id="${c}t"><rect x="${px}" y="${py}" width="${pw}" height="${fillTop - py}"/></clipPath>`
        : `<clipPath id="${c}f"><rect x="${px}" y="${py}" width="${fillEnd - px}" height="${ph}"/></clipPath>` +
          `<clipPath id="${c}t"><rect x="${fillEnd}" y="${py}" width="${px + pw - fillEnd}" height="${ph}"/></clipPath>`);
      body.push(`<g clip-path="url(#${c}f)">${txt(st.fillText)}</g><g clip-path="url(#${c}t)">${txt(t.trackText)}</g>`);
    }
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}"><defs>${defs.join('')}</defs>${body.join('')}</svg>`;
}

// ---------- Conexão USB com a placa (Web Serial) ----------
// Protocolo de texto do firmware (ver handleLine em src/main.cpp): PING -> CRAB 2; GET [slot] -> TELA ... FIM;
// SET, N slot, NOME, C canal, T tema, O L|P, E encoder, P|S|V controles..., END -> OK n; LISTA; USAR n; APAGA n; ENC liga inverte
const NATIVE = 0x303a;   // USB nativo do ESP32-S3 (Crab Touch de 7")
const USB_IDS = [{usbVendorId: NATIVE}, {usbVendorId: 0x1a86}, {usbVendorId: 0x10c4}];   // e CH340 e CP210x, das placas de teste

export class Board {
  static supported() { return 'serial' in navigator; }

  async open() {
    const known = (await navigator.serial.getPorts()).filter(p => {
      const v = p.getInfo().usbVendorId;
      return USB_IDS.some(f => f.usbVendorId === v);
    });
    this.port = known.length === 1 ? known[0] : await navigator.serial.requestPort({filters: USB_IDS});
    try {
      await this.port.open({baudRate: 115200});
    } catch (e) {
      throw new Error(T('A porta da Crab Touch está ocupada. Feche outras abas ou programas que estejam usando a Crab Touch e tente de novo.'));
    }
    // no USB nativo a placa só responde com o DTR ligado; nas de teste, DTR e RTS ligados reiniciam a placa
    const native = this.port.getInfo().usbVendorId === NATIVE;
    this.encoders = native ? 3 : 1;
    await this.port.setSignals({dataTerminalReady: native, requestToSend: native}).catch(() => {});
    this.lines = [];
    this.buf = '';
    this.reader = this.port.readable.getReader();   // direto na porta: com pipeThrough ela continuava presa ao fechar
    this.reading = this.readLoop();
    // a placa pode reiniciar ao abrir a porta: insiste no PING por alguns segundos
    for (let i = 0; i < 12; i++) {
      await this.send('PING');
      const r = await this.waitLine(l => /^CRAB \d+$/.test(l), 500);
      if (r) { this.version = +r.slice(5); return this; }
    }
    throw new Error(T('A Crab Touch não respondeu. Desligue e ligue o cabo USB e tente de novo.'));
  }

  async readLoop() {
    const dec = new TextDecoder();
    try {
      for (;;) {
        const {value, done} = await this.reader.read();
        if (done) break;
        this.buf += dec.decode(value, {stream: true});
        let i;
        while ((i = this.buf.indexOf('\n')) >= 0) {
          this.lines.push(this.buf.slice(0, i).replace(/\r$/, ''));
          this.buf = this.buf.slice(i + 1);
        }
      }
    } catch (e) { /* porta fechada */ }
  }

  async waitLine(test, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const i = this.lines.findIndex(test);
      if (i >= 0) return this.lines.splice(0, i + 1).pop();
      await new Promise(r => setTimeout(r, 20));
    }
    return null;
  }

  async send(text) {
    const w = this.port.writable.getWriter();
    try { await w.write(new TextEncoder().encode(text + '\n')); } finally { w.releaseLock(); }
  }

  // placa com firmware antigo (uma tela só, sem Mackie): pede para atualizar
  needNew() {
    if (this.version < 2) throw new Error(T('A Crab Touch está com uma versão antiga do programa interno, que não funciona com este criador de tela.'));
  }

  async getLayout(slot) {
    this.needNew();
    this.lines = [];
    await this.send(slot === undefined ? 'GET' : 'GET ' + slot);
    const first = await this.waitLine(l => l === 'TELA' || l.startsWith('ERRO'), 2000);
    if (!first) throw new Error(T('A placa não enviou a tela.'));
    if (first.startsWith('ERRO')) throw new Error(T('Esse slot está vazio.'));
    const layout = {ch: 1, t: THEMES[0].id, o: 'L', a: [], name: '', enc: {...ENC_DEFAULT}};
    for (;;) {
      const l = await this.waitLine(() => true, 2000);
      if (l === null) throw new Error(T('A leitura da tela foi interrompida.'));
      if (l === 'FIM') return layout;
      if (l.startsWith('NOME ')) { layout.name = l.slice(5); continue; }
      const en2 = l.match(/^E([23]) (\d+) (\d+) (\d+)$/);
      if (en2) { (layout.encs ||= [])[en2[1] - 2] = {m: +en2[2], n: +en2[3], k: +en2[4]}; continue; }
      const ex = l.match(/^EX ([123]) (.*)$/);
      if (ex) {
        const e = ex[1] === '1' ? layout.enc : layout.encs?.[ex[1] - 2], [cm, cc, tm, tc, lm, ln, lc] = ex[2].split(' ').map(Number);
        if (!e) continue;
        e.c = {m: cm, n: e.k, ...(cc && {ch: cc})};
        if (e.m === 5) { e.r = {m: tm, n: e.n, ...(tc && {ch: tc})}; e.l = {m: lm, n: ln, ...(lc && {ch: lc})}; } else if (tc) e.ch = tc;
        continue;
      }
      if (l.startsWith('K ')) { const o = layout.a[layout.a.length - 1]; if (o && +l.slice(2)) o.ch = +l.slice(2); continue; }
      const m = l.match(/^([CTOPSVNE]) (.*)$/);
      if (!m) continue;
      if (m[1] === 'N') { layout.slot = +m[2]; continue; }
      if (m[1] === 'E') { const [em, en, ek] = m[2].split(' ').map(Number); layout.enc = {m: em, n: en, k: ek}; continue; }
      if (m[1] === 'C') { layout.ch = +m[2]; continue; }
      if (m[1] === 'O') { layout.o = m[2] === 'P' ? 'P' : 'L'; continue; }
      if (m[1] === 'T') { layout.t = (THEMES[+m[2]] || THEMES[0]).id; continue; }
      const [x, y, w, h, n, c, ic, msg, ...rest] = m[2].split(' ');
      const icon = ICONS.icons[(+ic || 0) - 1];
      layout.a.push({k: {P: 'PAD', S: 'SLIDER', V: 'VISOR'}[m[1]], x: +x, y: +y, w: +w, h: +h, n: +n, c: +c || 0, i: icon ? icon.id : '', m: +msg || 0, l: rest.join(' ')});
    }
  }

  // slot: 0 a 7, ou undefined para a tela em uso
  async sendLayout(layout, slot) {
    this.needNew();
    const encs = (this.encoders > 1 ? [0, 1, 2] : [0]).map(i => encLines(layout, i));
    if (encs.some(e => e.fresh) || layout.a.some(o => ownCh(layout, o))) {   // funções que a placa antiga ignoraria sem avisar
      this.lines = [];
      await this.send('PLACA');
      const r = await this.waitLine(l => l.startsWith('PLACA '), 1500);
      if (!(+(r || '').split(' ')[4] >= 2)) throw new Error(T('Esta tela usa funções novas dos encoders ou controles em canais diferentes, e a Crab Touch está com uma versão antiga do programa interno. Atualize a placa para enviar.'));
    }
    this.lines = [];
    const out = ['SET', ...(slot === undefined ? [] : ['N ' + slot]), 'NOME ' + (ascii(layout.name || '') || ascii(T('Minha tela'))),
      'C ' + layout.ch, 'T ' + Math.max(0, THEMES.indexOf(themeOf(layout))), 'O ' + (layout.o === 'P' ? 'P' : 'L'),
      ...encs.flatMap(e => e.lines),
      ...layout.a.flatMap(o => [
      `${{PAD: 'P', SLIDER: 'S', VISOR: 'V'}[o.k]} ${Math.round(o.x)} ${Math.round(o.y)} ${Math.round(o.w)} ${Math.round(o.h)} ${o.n} ${o.c || 0} ${iconIndex(o.i)} ${o.m || 0} ${ascii(o.l)}`, ...(ownCh(layout, o) ? ['K ' + ownCh(layout, o)] : [])]), 'END'];
    for (const l of out) {                 // linha a linha, para não encher o buffer da placa
      await this.send(l);
      await new Promise(r => setTimeout(r, 15));
    }
    const r = await this.waitLine(l => l.startsWith('OK') || l.startsWith('ERRO'), 3000);
    if (!r) throw new Error(T('A placa não confirmou o recebimento.'));
    if (r.startsWith('ERRO')) throw new Error(T('A placa recusou a tela: ') + r.slice(5));
    return +r.slice(3);
  }

  // telas guardadas: [{slot, name}] e o slot em uso
  async list() {
    this.needNew();
    this.lines = [];
    await this.send('LISTA');
    const head = await this.waitLine(l => l.startsWith('SLOTS '), 2000);
    if (!head) throw new Error(T('A placa não enviou a lista de telas.'));
    const [cur, total] = head.slice(6).split(' ').map(Number);
    const slots = [];
    for (;;) {
      const l = await this.waitLine(() => true, 2000);
      if (l === null || l === 'FIM') break;
      const m = l.match(/^L (\d+) ?(.*)$/);
      if (m) slots.push({slot: +m[1], name: m[2]});
    }
    return {cur, total, slots};
  }

  async command(text) {
    this.needNew();
    this.lines = [];
    await this.send(text);
    const r = await this.waitLine(l => l.startsWith('OK') || l.startsWith('ERRO') || l.startsWith('ENC '), 2000);
    if (!r) throw new Error(T('A placa não respondeu.'));
    if (r.startsWith('ERRO')) throw new Error(r.slice(5));
    return r;
  }
  useSlot(n) { return this.command('USAR ' + n); }
  deleteSlot(n) { return this.command('APAGA ' + n); }
  // programa do botão quick access: 0 Logic, 1 Ableton no Mac, 2 Ableton no Windows; sem n, só lê
  async quickAccess(n) {
    this.lines = [];
    await this.send(n === undefined ? 'ATALHO' : 'ATALHO ' + n);
    const r = await this.waitLine(l => l.startsWith('ATALHO '), 1500);
    if (!r) throw new Error(T('A placa não respondeu.'));
    return parseInt(r.slice(7));
  }

  async close() {
    try { await this.reader?.cancel(); } catch (e) {}
    await this.reading;
    try { this.reader?.releaseLock(); } catch (e) {}   // sem soltar a leitura, a porta não fecha e a próxima ação a encontra ocupada
    try { await this.port?.close(); } catch (e) {}
  }
}

// Abre, executa e fecha: a porta fica livre para outros programas entre um uso e outro.
export async function withBoard(fn) {
  const b = new Board();
  try { await b.open(); return await fn(b); } finally { await b.close(); }
}
