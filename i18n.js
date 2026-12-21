// Idioma do site. O texto das páginas é escrito em português; em inglês, este arquivo troca
// cada trecho pela tradução do dicionário EN (i18n-en.js), antes dos scripts da página rodarem.
// Quem decide: ?lang=pt|en (guardado), depois a escolha guardada, depois o domínio (.br = português).
(function () {
  const KEY = 'crab-lang';
  const url = new URL(location.href);
  const q = url.searchParams.get('lang');
  if (q === 'pt' || q === 'en') {
    try { localStorage.setItem(KEY, q); } catch (e) {}
    url.searchParams.delete('lang');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) {}
  const lang = saved === 'pt' || saved === 'en' ? saved : /\.br$/i.test(location.hostname) ? 'pt' : 'en';
  document.documentElement.lang = lang === 'en' ? 'en' : 'pt-BR';

  const EN = window.I18N_EN || {};
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  const has = s => lang === 'en' && Object.prototype.hasOwnProperty.call(EN, s);
  // t('texto {0}', valor): traduz e preenche os {n}
  function t(s, ...args) {
    const k = has(s) ? s : norm(s);   // exato primeiro: alguns trechos começam com espaço
    const r = has(k) ? EN[k] : s;
    return r.replace(/\{(\d)\}/g, (m, i) => args[i] !== undefined ? args[i] : m);
  }

  // Trechos traduzíveis: um elemento com texto misturado a negrito, links etc. vira um trecho só
  // (o innerHTML inteiro); fora isso, cada nó de texto é um trecho. Atributos de texto também.
  const INLINE = new Set(['B', 'I', 'SPAN', 'A', 'KBD', 'BR', 'SMALL', 'EM', 'STRONG', 'CODE']);
  const ATTRS = ['aria-label', 'alt', 'title', 'placeholder'];
  const words = s => /[A-Za-zÀ-ÿ]/.test(s);
  const inlineDeep = e => INLINE.has(e.tagName) && [...e.children].every(inlineDeep);
  function walk(el, f) {
    for (const a of ATTRS) if (el.hasAttribute(a) && words(el.getAttribute(a))) f.attr(el, a);
    if (/^(SCRIPT|STYLE|TEXTAREA|TEMPLATE)$/.test(el.tagName)) return;
    const kids = [...el.childNodes], els = kids.filter(n => n.nodeType === 1);
    if (els.length && els.every(inlineDeep) && kids.some(n => n.nodeType === 3 && words(n.data))) {
      f.html(el);
      for (const e of el.querySelectorAll('*')) for (const a of ATTRS) if (e.hasAttribute(a) && words(e.getAttribute(a))) f.attr(e, a);
      return;
    }
    for (const n of kids) {
      if (n.nodeType === 3) { if (words(n.data)) f.text(n); }
      else if (n.nodeType === 1) walk(n, f);
    }
  }
  const keep = (orig, rep) => orig.match(/^\s*/)[0] + rep + orig.match(/\s*$/)[0];
  const missing = new Set();
  function apply(root = document.body) {
    addToggle();
    if (lang !== 'en') return;
    walk(root, {
      html: el => { const k = norm(el.innerHTML); if (has(k)) el.innerHTML = EN[k]; else missing.add(k); },
      text: n => { const k = norm(n.data); if (has(k)) n.data = keep(n.data, EN[k]); else missing.add(k); },
      attr: (el, a) => { const k = norm(el.getAttribute(a)); if (has(k)) el.setAttribute(a, EN[k]); else missing.add(k); },
    });
    document.title = t(document.title);
    const d = document.querySelector('meta[name=description]');
    if (d) d.content = t(d.content);
  }
  // botão PT | EN no topo: guarda a escolha e recarrega a página no mesmo ponto
  function addToggle() {
    const h = document.querySelector('header');
    if (!h || h.querySelector('.lang')) return;
    const g = document.createElement('div');
    g.className = 'lang'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'Idioma / Language');
    for (const [id, label, name] of [['pt', 'PT', 'Português'], ['en', 'EN', 'English']]) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.title = name; b.lang = id === 'pt' ? 'pt-BR' : 'en';
      b.setAttribute('aria-pressed', id === lang);
      b.onclick = () => { if (id === lang) return; try { localStorage.setItem(KEY, id); } catch (e) {} location.reload(); };
      g.append(b);
    }
    h.append(g);
  }
  // para conferir traduções faltando: I18N.collect() lista os trechos da página
  function collect(root = document.body) {
    const out = [];
    walk(root, {html: el => out.push(norm(el.innerHTML)), text: n => out.push(norm(n.data)), attr: (el, a) => out.push(norm(el.getAttribute(a)))});
    return [...new Set([document.title, document.querySelector('meta[name=description]')?.content, ...out].filter(Boolean))];
  }
  window.t = t;
  window.I18N = {lang, t, apply, collect, missing};
})();
