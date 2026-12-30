// Visualizador 3D da pedaleira. O modelo (img/pedal-3d.bin) vem de tools/gen_pedal3d.py; luz e materiais são os de crab3d.js.
// pedal3d(canvas, url) devolve {knobs, press, view}; o giro é com arrastar ou com as setas.
import {VS, FS, FVS, FFS, mul, move, rotZ, persp, look, hex} from './crab3d.js?v=6cdf518d';
const MATS = {   // cor, cor de destaque, aspereza, brilho
  corpo: ['#bdb4a4', '#bdb4a4', .62, .6], texto: ['#2f3035', '#2f3035', .6, .8], coral: ['#e0492f', '#e0492f', .55, .8], knob: ['#2f3035', '#ff6a4a', .5, .9],
  metal: ['#b9bdc2', '#b9bdc2', .3, 1], borracha: ['#24262a', '#24262a', .9, .4], tela: ['#0b0c0e', '#0b0c0e', .05, 1],
};
const SONS = ['CLEAN 01', 'CRUNCH 02', 'LEAD 03'], ACESA = [-24.48, -18.36, 48.96, 36.72];   // mm, nos eixos da tela

export async function pedal3d(canvas, url) {
  const gl = canvas.getContext('webgl2', {antialias: true, alpha: true, premultipliedAlpha: false}); if (!gl) throw new Error('sem WebGL');
  const res = await fetch(url); if (!res.ok) throw new Error('modelo ' + res.status);
  const buf = await res.arrayBuffer(), hl = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
  const P = prog(VS, FS), F = prog(FVS, FFS), u = (p, n) => gl.getUniformLocation(p, n);
  const U = Object.fromEntries(['V', 'M', 'eye', 'base', 'accent', 'rough', 'coat', 'kind', 'lit4'].map(n => [n, u(P, n)])), UF = {V: u(F, 'V'), r: u(F, 'r'), lift: u(F, 'lift')};
  let off = 4+hl;
  const meshes = meta.meshes.map(m => {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, off, m.v*12), gl.STATIC_DRAW); off += m.v*12;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, off, m.i*2), gl.STATIC_DRAW); off += m.i*2; off = off+3 & ~3;
    return {vao, n: m.i};
  });
  const up = move(0, 0, meta.z); let kn = 0;   // apoia os pés na mesa
  // o botão da página pisa só no footswitch esquerdo; a função do direito ainda não foi definida
  const items = meta.items.map(i => ({...i, k: i.mov === 'knob' ? kn++ : i.mov === 'volume' ? 3 : -1, pisa: i.mov === 'pisa' && i.M[12] < 0, M: mul(up, new Float32Array(i.M)), mat: MATS[i.mat].map(x => typeof x === 'string' ? hex(x) : x)}));
  const fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-400,-400, 400,-400, -400,500, 400,500]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const rad = Math.PI/180, V0 = {az: -24, el: 44}, D = {...V0, press: 0, k: [.55, .7, .35, .3]}, S = {...V0, press: 0, k: [...D.k]};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let t0 = 0, raf = 0, visible = true, som = 0, dirty = true;
  // o que a tela mostraria: nome do som e uma barra para cada encoder
  const ui = document.createElement('canvas'); ui.width = 640; ui.height = 480; const g = ui.getContext('2d'), tex = gl.createTexture();
  function screen() {
    g.fillStyle = '#10151f'; g.fillRect(0, 0, 640, 480); g.fillStyle = '#9fe3ff'; g.textAlign = 'center'; g.font = '700 88px Archivo, sans-serif'; g.fillText(SONS[som], 320, 200);
    for (let i = 0; i < 3; i++) { const x = 116+i*204; g.strokeStyle = '#3f6377'; g.lineWidth = 4; g.strokeRect(x-84, 366, 168, 30); g.fillRect(x-78, 372, 156*S.k[i], 18); }
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ui); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE); dirty = false;
  }
  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr); if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (dirty) screen();
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const asp = w/h, far = Math.max(1, 1.36/asp)*450, az = S.az*rad, el = S.el*rad, c = [0, 0, 28];
    const eye = [c[0]+far*Math.sin(az)*Math.cos(el), c[1]-far*Math.cos(az)*Math.cos(el), c[2]+far*Math.sin(el)], V = mul(persp(4.2, asp, 50, 4000), look(eye, c));
    gl.useProgram(P); gl.uniformMatrix4fv(U.V, false, V); gl.uniform3fv(U.eye, eye); gl.uniform4f(U.lit4, ...ACESA); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const i of items) {
      const M = i.k >= 0 ? mul(i.M, rotZ((i.k === 3 ? 90-S.k[3]*300 : 135-S.k[i.k]*270)*rad)) : i.pisa ? mul(i.M, move(0, 0, -2.5*S.press)) : i.M;
      gl.uniformMatrix4fv(U.M, false, M); gl.uniform3fv(U.base, i.mat[0]); gl.uniform3fv(U.accent, i.mat[1]); gl.uniform1f(U.rough, i.mat[2]); gl.uniform1f(U.coat, i.mat[3]); gl.uniform1i(U.kind, i.n === 'tela' ? 1 : 0);
      gl.bindVertexArray(meshes[i.m].vao); gl.drawElements(gl.TRIANGLES, meshes[i.m].n, gl.UNSIGNED_SHORT, 0);
    }
    if (S.el > 0) { gl.useProgram(F); gl.uniformMatrix4fv(UF.V, false, V); gl.uniform4f(UF.r, 0, 0, 73, 63); gl.uniform1f(UF.lift, 0); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(fv); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  function tick(t) {
    raf = 0; const dt = Math.min((t-t0)/1000 || .016, .05); t0 = t; let busy = false;
    const go = (o, k, to, sp) => { const d = to-o[k]; if (!d) return; busy = true; o[k] = Math.abs(d) < 5e-4*(Math.abs(to) > 2 ? 40 : 1) || calm.matches ? to : o[k]+d*(1-Math.exp(-dt*sp)); };
    go(S, 'az', D.az, 9); go(S, 'el', D.el, 9); go(S, 'press', D.press, 22);
    for (let i = 0; i < 4; i++) if (S.k[i] !== D.k[i]) { go(S.k, i, D.k[i], 4); dirty = true; }
    draw(); if (busy) wake();
  }
  const wake = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };
  // arrastar na horizontal gira; na vertical, o dedo continua rolando a página
  let drag = null; canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = [e.clientX, e.clientY, D.az, D.el]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; D.az = drag[2]-(e.clientX-drag[0])*.45; D.el = Math.max(-35, Math.min(85, drag[3]+(e.clientY-drag[1])*.35)); S.az = D.az; S.el = D.el; wake(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, () => drag = null);
  canvas.addEventListener('keydown', e => { const k = {ArrowLeft: ['az', 15], ArrowRight: ['az', -15], ArrowUp: ['el', 10], ArrowDown: ['el', -10]}[e.key]; if (!k) return; e.preventDefault(); D[k[0]] += k[1]; D.el = Math.max(-35, Math.min(85, D.el)); wake(); });
  new ResizeObserver(wake).observe(canvas); new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
  document.fonts?.load('700 88px Archivo').then(() => { dirty = true; wake(); }, () => {});
  const near = to => { D.az = S.az+((to-S.az+540)%360+360)%360-180; };
  wake();
  return {
    knobs() { D.k = D.k.map(v => { const n = Math.random(); return Math.abs(n-v) < .3 ? (v+.5)%1 : n; }); wake(); },
    press() { D.press = 1; som = (som+1)%SONS.length; dirty = true; setTimeout(() => { D.press = 0; wake(); }, 260); wake(); },
    view(az = V0.az, el = V0.el) { near(az); D.el = el; wake(); },
    foto(az, el) { S.az = D.az = az; S.el = D.el = el; draw(); },   // quadro na hora, para gerar as imagens do site
  };
}
