// Visualizador 3D da Crab Touch, em WebGL puro. O modelo (touch-3d.bin) vem de tools/gen_modelo3d.py.
// crab3d(canvas, url, opções) devolve {foot, knobs, press, view}; o giro é com arrastar ou com as setas.
const VS = `#version 300 es
layout(location=0) in vec4 p; layout(location=1) in vec3 n;
uniform mat4 V, M; uniform vec3 eye; out vec3 wp, wn, lp; flat out float c;
void main(){ vec4 w = M*vec4(p.xyz*.01, 1.); wp = w.xyz; wn = mat3(M)*n; lp = p.xyz*.01; c = p.w; gl_Position = V*w; }`;
const FS = `#version 300 es
precision highp float; in vec3 wp, wn, lp; flat in float c; out vec4 o;
uniform vec3 eye, base, accent; uniform float rough, coat; uniform int kind; uniform sampler2D ui; uniform vec4 lit4;
float box(vec3 d, vec3 dir, float w, float s){ return smoothstep(w-s, w+s, dot(d, normalize(dir))); }
vec3 env(vec3 d, float r){               // estúdio: céu suave, luz grande de cima e duas laterais
  float s = .03+r*.45;
  return mix(vec3(.10,.105,.115), vec3(.34,.36,.40), smoothstep(-.4-r, .9+r, d.z))
    + vec3(1.5,1.46,1.4)*box(d, vec3(-.35,.3,1.), .9-r*.12, s*.5) + vec3(.55,.62,.75)*box(d, vec3(1.,-.25,.45), .9-r*.15, s) + vec3(.35)*box(d, vec3(-1.,-.5,.3), .93-r*.2, s);
}
void main(){
  vec3 N = normalize(wn), E = normalize(eye-wp); if(dot(N,E) < 0.) N = -N;
  vec3 col = c > .5 ? accent : base; float ro = rough, co = coat;
  if(kind == 1 && c > .5){               // imagem da tela acesa, atrás do vidro
    vec2 uv = vec2((lp.x-lit4.x)/lit4.z, 1.-(lp.y-lit4.y)/lit4.w); vec3 em = pow(texture(ui, uv).rgb, vec3(2.2));
    float fr = .04+.96*pow(1.-max(dot(N,E),0.), 5.); col = em*1.05+env(reflect(-E,N), .04)*fr*.8; o = vec4(pow(col/(col*.25+.85), vec3(1./2.2)), 1.); return;
  }
  col = pow(col, vec3(2.2));
  float occ = mix(.55, 1., smoothstep(-6., 30., wp.z)) * mix(.75, 1., N.z*.5+.5);
  vec3 L = env(N, 1.)*1.15*occ; float fr = .04+(1.-.04)*pow(1.-max(dot(N,E),0.), 5.)*(1.-ro*.75);
  vec3 lit = col*L + env(reflect(-E,N), ro)*fr*co*occ;
  o = vec4(pow(lit/(lit*.25+.85), vec3(1./2.2)), 1.);
}`;
const FVS = `#version 300 es
layout(location=0) in vec2 p; uniform mat4 V; out vec2 q; void main(){ q = p; gl_Position = V*vec4(p, 0., 1.); }`;
const FFS = `#version 300 es
precision highp float; in vec2 q; out vec4 o; uniform vec4 r; uniform float lift;
float sd(vec2 p, vec2 b, float k){ vec2 d = abs(p)-b+k; return length(max(d,0.))+min(max(d.x,d.y),0.)-k; }
void main(){ float d = sd(q-r.xy, r.zw, 12.); float back = clamp((q.y-r.y+r.w)/(2.*r.w), 0., 1.);
  float w = mix(5., 5.+lift*.8, back); float a = (1.-smoothstep(-w, w, d))*mix(.62, .62/(1.+lift*.02), back) + .16*(1.-smoothstep(-10., 60., d)); o = vec4(0., 0., 0., a); }`;

const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[j*4+i] += a[k*4+i]*b[j*4+k]; return r; };
const move = (x, y, z) => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]);
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); };
const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); };
const persp = (f, asp, n, r) => new Float32Array([f/asp,0,0,0, 0,f,0,0, 0,0,(r+n)/(n-r),-1, 0,0,2*r*n/(n-r),0]);
const norm = v => { const l = Math.hypot(...v); return v.map(x => x/l); };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function look(e, t) { const z = norm([e[0]-t[0], e[1]-t[1], e[2]-t[2]]), x = norm(cross([0,0,1], z)), y = cross(z, x);
  return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,e),-dot(y,e),-dot(z,e),1]); }
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i+2), 16)/255);
const MATS = {
  moldura: ['#54575e', '#54575e', .62, .8], tampa: ['#474a50', '#474a50', .7, .7], pe: ['#e0492f', '#e0492f', .55, .8], sola: ['#24262a', '#24262a', .9, .4],
  apoios: ['#24262a', '#24262a', .9, .4], tela: ['#0b0c0e', '#0b0c0e', .05, 1], placa: ['#1f4f86', '#1f4f86', .5, .6], botao: ['#e0492f', '#33363c', .3, 1], knob: ['#3a3c42', '#ff6a4a', .42, 1],
};

export {VS, FS, FVS, FFS, mul, move, rotZ, persp, look, hex};   // também usados por pedal3d.js

export async function crab3d(canvas, url, {screens = [], onfoot} = {}) {
  const gl = canvas.getContext('webgl2', {antialias: true, alpha: true, premultipliedAlpha: false}); if (!gl) throw new Error('sem WebGL');
  const buf = await (await fetch(url)).arrayBuffer(), hl = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl)));
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); return p; };
  const P = prog(VS, FS), F = prog(FVS, FFS), u = (p, n) => gl.getUniformLocation(p, n);
  const U = Object.fromEntries(['V', 'M', 'eye', 'base', 'accent', 'rough', 'coat', 'kind', 'lit4'].map(n => [n, u(P, n)])), UF = {V: u(F, 'V'), r: u(F, 'r'), lift: u(F, 'lift')};
  let off = 4+hl; const parts = {};
  for (const m of meta.parts) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(buf, off, m.v*12), gl.STATIC_DRAW); off += m.v*12;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 8);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(buf, off, m.i*2), gl.STATIC_DRAW); off += m.i*2; off = off+3 & ~3;
    parts[m.n] = {vao, n: m.i, mat: MATS[m.n].map(x => typeof x === 'string' ? hex(x) : x)};
  }
  const fv = gl.createVertexArray(); gl.bindVertexArray(fv); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-400,-400, 400,-400, -400,500, 400,500]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // telas: imagens de 800 × 480 que o próprio firmware desenhou (Crab Touch/tools/host)
  const shots = await Promise.all(screens.map(async src => { const i = new Image(); i.src = src; await i.decode(); return i; })); let shown = 0; const tex = gl.createTexture(); let dirty = true;
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  const rad = Math.PI/180, D = {az: -28, el: 34, dist: 1, foot: 1, press: 0, k: [.72, .5, .3]}, S = {az: -28, el: 34, dist: 1, foot: 1, press: 0, k: [...D.k]};
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); let t0 = 0, raf = 0, visible = true, footT = 0, footFrom = 1;
  // a ponta do pé nunca atravessa a mesa: a inclinação do corpo é a que encosta a ponta nela
  const [py, pz] = meta.pivot, [fy, fz] = meta.front, l = (meta.open-90+meta.tilt)*rad, tl = meta.tilt*rad, reach = (py-fy)*Math.sin(tl)+(pz-fz)*Math.cos(tl);
  const tips = [[-(reach+(pz-.4)*Math.sin(l))/Math.cos(l), .4-pz], [-(reach-(6.6-pz)*Math.sin(l))/Math.cos(l), 6.6-pz]];
  const low = (a, t) => Math.min(...tips.map(([y, z]) => { const Y = py+y*Math.cos(a)-z*Math.sin(a)-fy, Z = pz+y*Math.sin(a)+z*Math.cos(a)-fz; return Y*Math.sin(t)+Z*Math.cos(t); }));
  function tiltFor(a) { if (low(a, 0) >= 0) return 0; let lo = 0, hi = 40*rad; for (let i = 0; i < 24; i++) { const m = (lo+hi)/2; low(a, m) < 0 ? lo = m : hi = m; } return hi; }

  function draw() {
    const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth*dpr), h = Math.round(canvas.clientHeight*dpr); if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    if (dirty && shots.length) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shots[shown]); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); dirty = false; }
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST);
    const a = S.foot*meta.open*rad, tilt = tiltFor(a), asp = w/h, f = 4.2, far = Math.max(1, 1.36/asp)*500*S.dist, az = S.az*rad, el = S.el*rad, c = [0, 0, 24+tilt*50];
    const eye = [c[0]+far*Math.sin(az)*Math.cos(el), c[1]-far*Math.cos(az)*Math.cos(el), c[2]+far*Math.sin(el)], V = mul(persp(f, asp, 50, 4000), look(eye, c));
    const body = mul(move(0, fy-16, 0), mul(rotX(tilt), move(0, -fy, -fz)));
    gl.useProgram(P); gl.uniformMatrix4fv(U.V, false, V); gl.uniform3fv(U.eye, eye); gl.uniform4f(U.lit4, -77.44, -44.38, 154.88, 86.72);   // área acesa da tela: canto e tamanho
    const put = (n, M) => { const p = parts[n]; if (!p) return; gl.uniformMatrix4fv(U.M, false, M); gl.uniform3fv(U.base, p.mat[0]); gl.uniform3fv(U.accent, p.mat[1]); gl.uniform1f(U.rough, p.mat[2]); gl.uniform1f(U.coat, p.mat[3]); gl.uniform1i(U.kind, n === 'tela' ? 1 : 0); gl.bindVertexArray(p.vao); gl.drawElements(gl.TRIANGLES, p.n, gl.UNSIGNED_SHORT, 0); };
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const n of ['moldura', 'tampa', 'tela', 'placa', 'apoios']) put(n, body);
    put('botao', mul(body, move(0, -1.6*S.press, 0)));
    const leg = mul(body, mul(move(0, py, pz), mul(rotX(a), move(0, -py, -pz)))); put('pe', leg); put('sola', leg);
    meta.knobs.forEach((k, i) => put('knob', mul(body, mul(move(...k), rotZ((135-S.k[i]*270)*rad)))));
    if (S.el > 0) { gl.useProgram(F); gl.uniformMatrix4fv(UF.V, false, V); const dy = 151*Math.cos(tilt); gl.uniform4f(UF.r, 0, fy-16-4+dy/2, 98, dy/2); gl.uniform1f(UF.lift, 150*Math.sin(tilt)); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindVertexArray(fv); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
  function tick(t) {
    raf = 0; const dt = Math.min((t-t0)/1000 || .016, .05); t0 = t; let busy = false;
    const go = (o, k, to, sp) => { const d = to-o[k]; if (Math.abs(d) < 5e-4*(Math.abs(to) > 2 ? 40 : 1) || calm.matches) { if (d) busy = true; o[k] = to; } else { o[k] += d*(1-Math.exp(-dt*sp)); busy = true; } };
    go(S, 'az', D.az, 9); go(S, 'el', D.el, 9); go(S, 'dist', D.dist, 9); go(S, 'press', D.press, 22);
    if (S.foot !== D.foot) { footT = calm.matches ? 1 : Math.min(1, footT+dt/1.3); const e = footT*footT*(3-2*footT); S.foot = footFrom+(D.foot-footFrom)*e; if (footT === 1) S.foot = D.foot; busy = true; }
    for (let i = 0; i < 3; i++) if (S.k[i] !== D.k[i]) go(S.k, i, D.k[i], 4);
    draw(); if (busy) wake();
  }
  const wake = () => { if (!raf && visible) raf = requestAnimationFrame(tick); };
  // arrastar na horizontal gira; na vertical, o dedo continua rolando a página
  let drag = null; canvas.addEventListener('pointerdown', e => { if (e.button) return; drag = [e.clientX, e.clientY, D.az, D.el]; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; D.az = drag[2]-(e.clientX-drag[0])*.45; D.el = Math.max(-35, Math.min(85, drag[3]+(e.clientY-drag[1])*.35)); S.az = D.az; S.el = D.el; wake(); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(n, () => drag = null);
  canvas.addEventListener('keydown', e => { const k = {ArrowLeft: ['az', 15], ArrowRight: ['az', -15], ArrowUp: ['el', 10], ArrowDown: ['el', -10]}[e.key]; if (!k) return; e.preventDefault(); D[k[0]] += k[1]; D.el = Math.max(-35, Math.min(85, D.el)); wake(); });
  new ResizeObserver(wake).observe(canvas); new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
  const near = to => { D.az = S.az+((to-S.az+540)%360+360)%360-180; };
  wake();
  return {
    foot(open) { footFrom = S.foot; footT = 0; D.foot = open ? 1 : 0; onfoot?.(open); wake(); },
    knobs() { D.k = D.k.map(v => { const n = Math.random(); return Math.abs(n-v) < .3 ? (v+.5)%1 : n; }); wake(); },
    press() { near(152); D.el = 22; setTimeout(() => { D.press = 1; wake(); }, calm.matches ? 0 : 650); setTimeout(() => { D.press = 0; near(-20); D.el = 36; wake(); }, 1250); wake(); },
    screen(i) { shown = (i+shots.length)%shots.length; dirty = true; if (Math.cos(S.az*rad) < .5) near(-28); D.el = 40; wake(); return shown; },
    view(az, el) { near(az); D.el = el; wake(); }, get state() { return {...S, tilt: tiltFor(S.foot*meta.open*rad)/rad}; },
  };
}
