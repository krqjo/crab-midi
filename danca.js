// Vídeo do Crab Snap dançando (home e snap.html): dois vídeos sobrepostos, um por cor, sempre no mesmo quadro.
// Começa pela cor do primeiro vídeo da página. A cor troca sozinha a cada data-troca milissegundos, até a pessoa escolher uma. Fora da tela ou num slide escondido, tudo para.
// Quem pede menos movimento no sistema vê a imagem parada e pode ligar pelo botão.
for (const caixa of document.querySelectorAll('.pano')) {
  const videos = [...caixa.querySelectorAll('video')], cores = [...caixa.querySelectorAll('button[data-cor]')], mover = caixa.querySelector('.mover');
  const troca = +caixa.dataset.troca;
  let cor = videos[0].dataset.cor, alternar = true, ligado = !matchMedia('(prefers-reduced-motion: reduce)').matches, perto = false, passou = 0, antes = 0;
  const daCor = c => videos.find(v => v.dataset.cor === c);
  const mostrar = c => {
    cor = c; passou = 0;
    videos.forEach(v => { const on = v.dataset.cor === c; v.classList.toggle('on', on); on ? v.removeAttribute('aria-hidden') : v.setAttribute('aria-hidden', 'true'); });
    cores.forEach(b => b.setAttribute('aria-pressed', b.dataset.cor === c));
  };
  const passo = () => {
    const agora = performance.now(), dt = agora - antes; antes = agora;
    const andar = ligado && perto && !document.hidden && getComputedStyle(caixa).visibility === 'visible';
    videos.forEach(v => { if (andar && v.paused) v.play().catch(() => {}); else if (!andar && !v.paused) v.pause(); });
    if (!andar || videos.some(v => v.readyState < 3)) return;
    const fora = daCor(cor === 'claro' ? 'grafite' : 'claro'), d = Math.abs(videos[0].currentTime - videos[1].currentTime);
    if (d > .06 && d < videos[0].duration - .06) fora.currentTime = daCor(cor).currentTime;      // acerta o que está escondido
    if (alternar && (passou += Math.min(dt, 1000)) > troca) mostrar(fora.dataset.cor);
  };
  cores.forEach(b => b.addEventListener('click', () => { alternar = false; mostrar(b.dataset.cor); }));
  mover.addEventListener('click', () => { ligado = !ligado; mover.textContent = t(ligado ? 'Pausar' : 'Animar'); passo(); });
  if (!ligado) mover.textContent = t('Animar');
  new IntersectionObserver(e => { perto = e[e.length - 1].isIntersecting; passo(); }, {threshold: .15}).observe(caixa);
  setInterval(passo, 250);
}
