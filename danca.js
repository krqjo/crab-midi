// Vídeos dos produtos em movimento (home e snap.html). O do Crab Snap são dois sobrepostos, um por cor, sempre no mesmo quadro; Crab Touch e pedaleira têm um só.
// Começa pela cor do primeiro vídeo da página, também quando o bloco volta a aparecer. A cor troca sozinha a cada data-troca milissegundos, até a pessoa escolher uma. Fora da tela ou num slide escondido, tudo para.
// Quem pede menos movimento no sistema vê a imagem parada e pode ligar pelo botão.
for (const caixa of document.querySelectorAll('.pano')) {
  const videos = [...caixa.querySelectorAll('video')], cores = [...caixa.querySelectorAll('button[data-cor]')], mover = caixa.querySelector('.mover');
  const troca = +caixa.dataset.troca;
  let cor = videos[0].dataset.cor, alternar = true, ligado = !matchMedia('(prefers-reduced-motion: reduce)').matches, perto = false, passou = 0, antes = 0, estava = false;
  const daCor = c => videos.find(v => v.dataset.cor === c);
  const mostrar = c => {
    cor = c; passou = 0;
    videos.forEach(v => { const on = v.dataset.cor === c; v.classList.toggle('on', on); on ? v.removeAttribute('aria-hidden') : v.setAttribute('aria-hidden', 'true'); });
    cores.forEach(b => b.setAttribute('aria-pressed', b.dataset.cor === c));
  };
  const passo = () => {
    const agora = performance.now(), dt = agora - antes; antes = agora;
    const aVista = perto && !document.hidden && getComputedStyle(caixa).visibility === 'visible', andar = ligado && aVista;
    if (aVista && !estava && alternar && videos.length > 1) mostrar(videos[0].dataset.cor);      // sempre que volta a aparecer, recomeça pela primeira cor
    estava = aVista;
    videos.forEach(v => { if (andar && v.paused) v.play().catch(() => {}); else if (!andar && !v.paused) v.pause(); });
    if (!andar || videos.length < 2 || videos.some(v => v.readyState < 3)) return;
    const fora = daCor(cor === 'claro' ? 'grafite' : 'claro'), d = Math.abs(videos[0].currentTime - videos[1].currentTime);
    if (d > .06 && d < videos[0].duration - .06) fora.currentTime = daCor(cor).currentTime;      // acerta o que está escondido
    if (alternar && (passou += Math.min(dt, 1000)) > troca - 125) mostrar(fora.dataset.cor);
  };
  cores.forEach(b => b.addEventListener('click', () => { alternar = false; mostrar(b.dataset.cor); }));
  mover.addEventListener('click', () => { ligado = !ligado; mover.textContent = t(ligado ? 'Pausar' : 'Animar'); passo(); });
  if (!ligado) mover.textContent = t('Animar');
  new IntersectionObserver(e => { perto = e[e.length - 1].isIntersecting; passo(); }, {threshold: .15}).observe(caixa);
  setInterval(passo, 250);
}
