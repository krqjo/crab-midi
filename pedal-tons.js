// Modelos NAM e IRs de fora para a pedaleira: busca na TONE3000 e leitura dos arquivos.
// Sem interface: quem desenha é pedal-editor.html.
(() => {
// Chave pública (t3k_pub_...) criada em tone3000.com/settings, com o endereço de tone3000.html
// como redirect URI. Ela é feita para ficar na página; a secreta (t3k_cs_...) nunca entra aqui.
const Tons = { chave: 't3k_pub_i3bYyay3lIaGXMF7i6OezvKxkf-dO_Jg' };
const T3K = 'https://www.tone3000.com', API = T3K + '/api/v1';
const PESOS = 1871, TAPS = 1024, SUMIR = 128;

// ---- Arquivos: as mesmas contas de Pedaleira/tools/nam2h.py e wav2h.py ----
const DIL7 = [1, 3, 7, 17, 41, 101, 239], DIL = [...DIL7, ...DIL7, 1, 13, ...DIL7];
const KS = [...Array(14).fill(6), 15, 15, ...Array(7).fill(6)];
const iguais = (a, b) => Array.isArray(a) && a.length === b.length && a.every((v, i) => v === b[i]);
// Acha a rede de 3 canais, dentro do pacote ou sozinha, e confere o formato
function lite(m) {
  if (!m || !m.config) return null;
  if (m.architecture === 'SlimmableContainer') {
    for (const s of m.config.submodels || []) { const r = lite(s.model); if (r) return r; }
    return null;
  }
  if (m.architecture !== 'WaveNet' || (m.config.layers || []).length !== 1) return null;
  const c = m.config.layers[0], ativ = [].concat(c.activation);
  const ok = c.channels === 3 && (c.bottleneck ?? 3) === 3 && iguais(c.dilations, DIL) && iguais(c.kernel_sizes, KS)
    && ativ.every(a => a && a.type === 'LeakyReLU' && Math.abs((a.negative_slope ?? .01) - .01) < 1e-9)
    && [].concat(c.gating_mode || []).every(g => g === 'none')
    && !Object.entries(c).some(([k, v]) => k.endsWith('_film') && v && v.active)
    && (c.head || {}).kernel_size === 16 && Array.isArray(m.weights) && m.weights.length === PESOS && m.weights.every(Number.isFinite)
    && (m.sample_rate == null || m.sample_rate === 48000);
  return ok ? m : null;
}
Tons.lerNam = texto => {
  let m;
  try { m = JSON.parse(texto); } catch { throw new Error(t('Este arquivo não é um modelo NAM.')); }
  const r = lite(m);
  if (!r) throw new Error(t('A pedaleira só roda modelos NAM A2. Este é de outro tipo.'));
  const fora = m.metadata || {}, dentro = r.metadata || {}, tipo = String(fora.gear_type || dentro.gear_type || '');
  const num = (...v) => v.find(Number.isFinite) ?? NaN;
  return { dados: Float32Array.from(r.weights), volume: num(dentro.loudness, fora.loudness), dbu: num(fora.input_level_dbu, dentro.input_level_dbu),
    caixa: /cab|rig/.test(tipo), credito: [fora.name, fora.modeled_by].filter(x => typeof x === 'string' && x).join(' · ') };
};
Tons.lerIr = async bytes => {
  let x;
  // o navegador lê qualquer WAV e já converte para 48 kHz; em estéreo, usa o lado esquerdo
  try { x = (await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes)).getChannelData(0); } catch { throw new Error(t('Não consegui ler este arquivo de áudio.')); }
  const pico = x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
  if (!pico) throw new Error(t('Este arquivo está em silêncio.'));
  // tira o silêncio do começo, que viraria atraso
  const ini = Math.max(0, x.findIndex(v => Math.abs(v) > pico * .01) - 2), h = new Float64Array(TAPS);
  h.set(x.subarray(ini, ini + TAPS));
  for (let k = 0; k < SUMIR; k++) h[TAPS - SUMIR + k] *= .5 * (1 + Math.cos(Math.PI * (k + 1) / SUMIR));
  // volume médio 1 entre 80 Hz e 5 kHz, para trocar de caixa sem mudar o volume
  let soma = 0;
  for (let k = 0; k < 48; k++) {
    const w = -2 * Math.PI * 80 * (5000 / 80) ** (k / 47) / 48000;
    let re = 0, im = 0;
    for (let n = 0; n < TAPS; n++) { re += h[n] * Math.cos(w * n); im += h[n] * Math.sin(w * n); }
    soma += re * re + im * im;
  }
  const g = 1 / Math.sqrt(soma / 48);
  return { dados: Float32Array.from(h, v => v * g), volume: NaN, dbu: NaN, caixa: false, credito: '' };
};

// ---- Envio: as linhas de comandoMeus(), em Pedaleira/src/main.cpp ----
function crc32(b) {
  let c = ~0;
  for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 && 0xEDB88320); }
  return ~c >>> 0;
}
const utf8 = new TextEncoder();
// O nome é cortado em bytes na placa; cortar aqui do mesmo jeito deixa a página achar o que mandou
const cortar = (s, max) => { s = [...s]; while (utf8.encode(s.join('')).length > max) s.pop(); return s.join('').trim(); };
Tons.nome = (s, usados) => {
  const n = cortar(s.replace(/[|"\\,=\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').trim(), 39);
  for (let k = 2, v = n; ; k++) { if (!usados.includes(v)) return v; v = cortar(n, 36) + ' ' + k; }
};
Tons.linhas = (tipo, nome, x, credito) => {
  const b = new Uint8Array(x.dados.buffer), l = [`@novo ${tipo}|${x.volume}|${x.dbu}|${x.caixa ? 1 : 0}|${nome}|${cortar(credito.replace(/[|"\\\x00-\x1f]/g, ' '), 599)}`];
  for (let i = 0; i < b.length; i += 768) l.push(`@parte ${i} ${btoa(String.fromCharCode(...b.subarray(i, i + 768)))}`);
  return [...l, `@fim ${crc32(b)}`];
};

// ---- TONE3000 ----
// A busca é a da própria TONE3000, numa janela: sair desta página derrubaria o USB. No fim, ela
// volta para tone3000.html, que repassa a resposta para cá.
let token = '', cancelar = null;
const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const sorte = () => b64url(crypto.getRandomValues(new Uint8Array(32)));
const falhou = () => new Error(t('A TONE3000 não respondeu como esperado. Tente de novo.'));
async function pegar(url) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } }).catch(() => { throw falhou(); });
  if (r.status === 401) throw new Error(t('O acesso à TONE3000 venceu. Busque de novo.'));
  if (r.status === 429) throw new Error(t('Muitos pedidos à TONE3000. Espere um minuto e tente de novo.'));
  if (!r.ok) throw falhou();
  return r;
}
Tons.cancelar = () => { if (cancelar) cancelar(); };
// Devolve { tom, modelos }, ou null se a pessoa desistir. Chame direto no clique, senão o navegador barra a janela.
Tons.buscar = async tipo => {
  Tons.cancelar();
  const w = 480, h = 700, x = screenX + (outerWidth - w) / 2, y = screenY + (outerHeight - h) / 2;
  const janela = open('', 'tone3000', `popup,width=${w},height=${h},left=${x},top=${y}`);
  if (!janela) throw new Error(t('O navegador barrou a janela da TONE3000. Permita pop-ups desta página e tente de novo.'));
  const verificador = sorte(), estado = sorte(), volta = new URL('tone3000.html', location.href).href.split(/[?#]/)[0], canal = new BroadcastChannel('tone3000');
  let r;
  try {
    const resposta = new Promise(ok => { cancelar = () => ok(null); canal.onmessage = e => { if (e.data && e.data.state === estado) ok(e.data); }; });
    const desafio = b64url(await crypto.subtle.digest('SHA-256', utf8.encode(verificador)));
    janela.location = `${API}/oauth/authorize?` + new URLSearchParams({ client_id: Tons.chave, redirect_uri: volta, response_type: 'code', code_challenge: desafio, code_challenge_method: 'S256',
      state: estado, prompt: 'select_tone', menubar: 'true', ...(tipo === 'i' ? { format: 'ir' } : { format: 'nam', architecture: '2', gears: 'amp_amp-cab_pedal' }) });
    r = await resposta;
  } finally { canal.close(); cancelar = null; try { janela.close(); } catch {} }
  if (!r || r.canceled || r.error === 'access_denied') return null;
  if (r.error || !r.code || !/^\w[\w-]*$/.test(r.tone_id || '')) throw falhou();
  const f = await fetch(API + '/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: r.code, code_verifier: verificador, redirect_uri: volta, client_id: Tons.chave }) }).catch(() => { throw falhou(); });
  if (!f.ok) throw falhou();
  token = (await f.json()).access_token;
  const [tom, lista] = await Promise.all([pegar(`${API}/tones/${r.tone_id}`), pegar(`${API}/models?tone_id=${r.tone_id}&page_size=300${tipo === 'i' ? '' : '&architecture=2'}`)].map(async p => (await p).json()));
  if (!lista.data || !lista.data.length) throw new Error(t('Este tom não tem nada que a pedaleira consiga usar.'));
  return { tom, modelos: lista.data };
};
Tons.baixar = async (tipo, tom, modelo) => {
  const u = new URL(modelo.model_url, T3K);
  // o acesso da pessoa só vai para a TONE3000
  if (!/(^|\.)tone3000\.com$/.test(u.hostname)) throw falhou();
  const r = await pegar(T3K + u.pathname + u.search);
  if (tipo === 'i') return Tons.lerIr(await r.arrayBuffer());
  const x = Tons.lerNam(await r.text());
  if (['amp-cab', 'full-rig'].includes(tom.gear)) x.caixa = true;
  return x;
};
Tons.entrou = () => !!token;
// sem o que vem depois do ?: em som particular, é uma chave de acesso
Tons.link = tom => { try { const u = new URL(tom.url, T3K); if (u.protocol === 'https:' && u.hostname === 'www.tone3000.com') return u.origin + u.pathname; } catch {} return `${T3K}/tones/${tom.id}`; };
Tons.autor = tom => (tom.user && (tom.user.display_name || tom.user.username)) || '';
Tons.licenca = tom => ({ t3k: 'T3K', cco: 'CC0' })[tom.license] || String(tom.license || '').toUpperCase().replace('CC-', 'CC ');
const https = s => { try { const u = new URL(s); return u.protocol === 'https:' ? u.href : ''; } catch { return ''; } };
Tons.foto = tom => https((tom.images || [])[0]);
Tons.avatar = tom => https(tom.user && tom.user.avatar_url);
Tons.equipamento = tom => ({ amp: 'Amp', 'amp-cab': 'Amp + Cab', 'full-rig': 'Amp + Cab', pedal: 'Pedal', cab: 'Cab', space: 'Space', outboard: 'Outboard' })[tom.gear] || '';
// O que fica guardado na placa: "link foto texto", com "-" se não há foto que caiba
Tons.credito = (tom, tipo) => {
  const foto = Tons.foto(tom);
  return [Tons.link(tom), foto && foto.length <= 300 ? foto : '-', [cortar(tom.title || '', 60), cortar(Tons.autor(tom), 40), Tons.equipamento(tom), tipo === 'm' ? 'NAM' : 'IR', Tons.licenca(tom)].filter(Boolean).join(' · ')].join(' ');
};
Tons.lerCredito = c => { const p = /^(https:\/\/www\.tone3000\.com\/\S*) (\S+) (.*)$/.exec(c); return p ? { link: p[1], foto: https(p[2]), texto: p[3] } : { texto: c }; };
window.Tons = Tons;
})();
