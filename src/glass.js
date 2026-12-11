/*  Let Me See: Sisop · mesin "Liquid Glass" (WebGL2)
 *  Dimuat hanya saat pengguna memilih tampilan Liquid Glass. Mode klasik tidak memuat file ini.
 *
 *  Cara kerja: wallpaper + motif jaringan dirender ke tekstur; setiap elemen DOM yang cocok dengan
 *  daftar selector di bawah digambar sebagai kaca (SDF rounded-rect -> profil tepi squircle ->
 *  pembiasan Snell -> dispersi warna -> frost + tint -> cahaya specular). Teks tetap elemen HTML
 *  biasa di atas kaca, sehingga tajam dan mudah dibaca.
 *
 *  API:  SJKGlass.supported()  -> boolean
 *        SJKGlass.start()      -> boolean (false = gagal, pakai tampilan "lite" CSS)
 *        SJKGlass.stop()
 */
(function () {
  'use strict';

  /* ---------- elemen mana yang jadi kaca ---------- */
  const SEL1 = ['.side', '.card'];                                                     // lapisan dasar
  const SEL2 = ['.opt', '.match-row', '.ord li', '.btn:not(.ghost)', '.icon-btn',      // lapisan atas
                '.nav-item.active', '.grid button.cur'];
  const MAXN = 24, CAP1 = 8, CAP2 = 16;

  /* ---------- material (px CSS; dikali dpr saat dikirim ke shader) ---------- */
  const KIND = {
    panel: { bezel: 24, thick: 18, blur: 28, spec: .85, hs: .9, shadow: 1,  disp: .012, tD: .50, tL: .58, press: 0 },
    opt:   { bezel: 18, thick: 14, blur: 22, spec: .8,  hs: .9, shadow: .55, disp: .012, tD: .52, tL: .62, press: .012 },
    btn:   { bezel: 15, thick: 16, blur: 18, spec: .9,  hs: .9, shadow: .7,  disp: .015, tD: .52, tL: .58, press: .05 },
    pill:  { bezel: 14, thick: 18, blur: 12, spec: 1,   hs: 1,  shadow: .6,  disp: .02,  tD: .50, tL: .60, press: .05 }
  };
  /* warna tint per status: [r,g,b, jumlah]  (gelap / terang) */
  const STATE = {
    dark:  { ok: [.09, .52, .30, .64], bad: [.62, .13, .20, .64], sel: [.16, .32, .80, .62], primary: [.10, .30, .90, .80], active: [.20, .34, .80, .58], base: [.05, .08, .20] },
    light: { ok: [.70, .94, .78, .78], bad: [1.0, .78, .80, .78], sel: [.74, .85, 1.0, .78], primary: [.20, .44, .95, .88], active: [.72, .83, 1.0, .74], base: [.97, .98, 1.0] }
  };

  /* ================= shader ================= */
  const VS = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}`;

  const FS_WALL = `#version 300 es
precision highp float;
uniform vec2 uRes;uniform float uTime;uniform int uWall;uniform float uDim;uniform sampler2D uUI;
out vec4 o;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 aurora(vec2 q,float t){
  q+=.10*vec2(vn(q*1.6+t*.12),vn(q*1.6+9.-t*.1))-.05;
  vec3 c=mix(vec3(.04,.05,.24),vec3(.20,.07,.42),smoothstep(-.6,.6,q.y+q.x*.3));
  vec3 P[5];P[0]=vec3(.05,.85,1.);P[1]=vec3(1.,.25,.62);P[2]=vec3(1.,.72,.12);P[3]=vec3(.2,.95,.55);P[4]=vec3(.45,.35,1.);
  for(int i=0;i<5;i++){float fi=float(i);
    vec2 ctr=vec2(sin(t*.21+fi*1.9)*.75,cos(t*.17+fi*2.4)*.38);
    float r=.22+.07*sin(t*.3+fi);
    float w=exp(-dot(q-ctr,q-ctr)/(r*r));
    c=mix(c,P[i],clamp(w*.95,0.,1.));}
  return c;}
vec3 paper(vec2 q,float t){
  vec3 c=vec3(.955,.94,.915);
  c=mix(c,vec3(1.,.82,.78),exp(-dot(q-vec2(-.7+.05*sin(t*.2),.3),q-vec2(-.7,.3))*2.2)*.7);
  c=mix(c,vec3(.74,.86,1.),exp(-dot(q-vec2(.8,-.25+.05*cos(t*.2)),q-vec2(.8,-.25))*2.)*.75);
  c=mix(c,vec3(.80,.95,.84),exp(-dot(q-vec2(.1,.55),q-vec2(.1,.55))*3.)*.55);
  return c+(vn(q*500.)-.5)*.012;}
void main(){
  vec2 q=(gl_FragCoord.xy-.5*uRes)/uRes.y;float t=uTime;
  vec3 c=(uWall==0)?aurora(q,t):paper(q,t);
  if(uWall==0)c=mix(vec3(.02,.03,.09),c,uDim);
  vec4 u=texture(uUI,gl_FragCoord.xy/uRes);
  c=u.rgb+c*(1.-u.a);
  o=vec4(c,1.);}`;

  const FS_GLASS = `#version 300 es
precision highp float;
#define MAXN ${MAXN}
uniform sampler2D uTex;uniform vec2 uRes;uniform int uN;
uniform vec4 uP0[MAXN];  /* cx, cy, halfW, halfH */
uniform vec4 uP1[MAXN];  /* radius, bezel, thickness, blur */
uniform vec4 uP2[MAXN];  /* tint, saturation, brightness, dispersion */
uniform vec4 uP3[MAXN];  /* tintRGB, specular */
uniform vec4 uP4[MAXN];  /* press, shadow, height-scale, alpha */
uniform vec2 uLight;uniform vec2 uPtr;uniform float uIor;
out vec4 o;
float sdRR(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 gsd(vec2 p,vec2 h,float r){const float e=.6;
  return normalize(vec2(sdRR(p+vec2(e,0),h,r)-sdRR(p-vec2(e,0),h,r),sdRR(p+vec2(0,e),h,r)-sdRR(p-vec2(0,e),h,r))+1e-6);}
float prof(float t){return pow(1.-pow(1.-t,4.),.25);}
vec3 smp(vec2 pt,float rad){
  vec2 uv=vec2(pt.x/uRes.x,1.-pt.y/uRes.y);
  if(rad<.6)return textureLod(uTex,uv,0.).rgb;
  float lod=max(log2(rad)-.4,0.);
  vec3 s=textureLod(uTex,uv,lod).rgb*2.;
  for(int i=0;i<6;i++){float a=float(i)*1.0471976+.35;vec2 d=vec2(cos(a),sin(a))*rad/uRes;s+=textureLod(uTex,uv+d,lod).rgb;}
  return s/8.;}
void main(){
  vec2 fc=gl_FragCoord.xy;vec2 pt=vec2(fc.x,uRes.y-fc.y);
  vec3 base=textureLod(uTex,fc/uRes,0.).rgb;
  float shade=1.;int hit=-1;
  for(int i=0;i<MAXN;i++){
    if(i>=uN)break;
    vec4 a=uP0[i];vec2 p=pt-a.xy;float r=uP1[i].x;
    float sd=sdRR(p,a.zw,r);
    if(sd<.9){hit=i;}
    else if(sd<60.){
      float sh=uP4[i].y*uP4[i].w*(1.-smoothstep(-8.,30.,sdRR(p-vec2(0.,uP1[i].y*.55+5.),a.zw,r)))*.30;
      shade*=1.-sh;}
  }
  vec3 outside=base*shade;
  if(hit<0){o=vec4(outside,1.);return;}
  vec4 a=uP0[hit],b=uP1[hit],c=uP2[hit],d=uP3[hit],e=uP4[hit];
  vec2 p=pt-a.xy;float sd=sdRR(p,a.zw,b.x);
  float cov=1.-smoothstep(-.9,.9,sd);
  float bez=max(b.y,1.),thick=b.z,blur=b.w,tint=c.x,sat=c.y,bri=c.z,disp=c.w,spec=d.w,press=e.x,hs=e.z,alpha=e.w;
  float dd=max(-sd,0.);float t=clamp(dd/bez,0.,1.);
  vec2 g=gsd(p,a.zw,b.x);
  float ee=.02;float tt=clamp(t,ee,1.-ee);
  float slope=min((prof(tt+ee)-prof(tt-ee))/(2.*ee)*hs,4.2);
  vec3 N=normalize(vec3(g*slope,1.));
  vec3 col;
  {vec3 R=refract(vec3(0.,0.,-1.),N,1./(uIor-disp));col.r=smp(pt+R.xy/(-R.z+1e-3)*thick,blur).r;}
  {vec3 R=refract(vec3(0.,0.,-1.),N,1./uIor);        col.g=smp(pt+R.xy/(-R.z+1e-3)*thick,blur).g;}
  {vec3 R=refract(vec3(0.,0.,-1.),N,1./(uIor+disp));col.b=smp(pt+R.xy/(-R.z+1e-3)*thick,blur).b;}
  float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,sat)*bri;
  col=mix(col,d.rgb,tint);                      /* tint dulu supaya teks di atasnya kontras */
  vec2 L=normalize(uLight);
  float s1=max(dot(g,L),0.),s2=max(dot(g,-L),0.);
  float r1=exp(-dd/1.5),r2=pow(1.-t,2.6);
  float rim=(pow(s1,1.15)+pow(s2,2.)*.55)*r1;
  float glow=(pow(s1,2.)*.40+pow(s2,2.)*.22)*r2;
  float ring=exp(-dd/.9)*.16;
  col+=vec3(spec*(rim*.9+glow*.8)+ring*spec*.7);
  float pg=exp(-length(pt-uPtr)/(.95*min(a.z,a.w)+24.));
  col+=press*(.06+.16*pg);
  o=vec4(mix(outside,col,cov*alpha),1.);}`;

  /* ================= state ================= */
  let gl = null, cv = null, raf = 0, on = false, supportedCache = null;
  let PW = null, PG = null, vao = null, uiTex = null, uiCv = null;
  const fbo = [{}, {}];
  let W = 0, H = 0, dpr = 1, theme = '', last = 0, T0 = 0, lostHandler = null;
  const press = new WeakMap(), drawn = new Set();
  const ptr = { x: 0, y: 0 }, mouse = { x: -.35, y: -.6, sx: -.35, sy: -.6 };
  const reduce = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function supported() {
    if (supportedCache !== null) return supportedCache;
    try { const c = document.createElement('canvas'); supportedCache = !!c.getContext('webgl2'); } catch (e) { supportedCache = false; }
    return supportedCache;
  }
  function mk(type, src) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function prog(fs) {
    const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const nm = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[nm] = gl.getUniformLocation(p, nm.indexOf('uP') === 0 ? nm + '[0]' : nm); }
    return { p, u };
  }
  function mkTarget(t) {
    if (t.tex) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    t.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  }

  /* ================= motif jaringan di wallpaper (yang dibiaskan kaca) ================= */
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function drawDeco() {
    const dark = theme === 'dark';
    uiCv.width = W; uiCv.height = H;
    const c = uiCv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const vw = innerWidth, vh = innerHeight, R = rng(20261211);
    const ink = dark ? '255,255,255' : '20,28,70';
    /* teks raksasa samar */
    c.font = `900 ${Math.max(110, Math.min(240, vw * .16))}px -apple-system,"Inter","Segoe UI",system-ui,sans-serif`; c.letterSpacing = '-5px';
    [['APPLICATION', -30, .30], ['TRANSPORT', vw * .08, .56], ['NETWORK', -10, .82]].forEach(([t, x, fy]) => {
      c.fillStyle = `rgba(${ink},${dark ? .075 : .06})`; c.fillText(t, x, vh * fy);
    });
    c.letterSpacing = '0px';
    /* topologi: simpul + garis */
    const n = Math.round(Math.max(18, Math.min(46, vw * vh / 30000))), nodes = [];
    for (let i = 0; i < n; i++) nodes.push({ x: R() * vw, y: R() * vh, r: 2.5 + R() * 4.5, k: R() });
    c.lineWidth = 1.4;
    nodes.forEach((a, i) => {
      const near = nodes.map((b, j) => ({ j, d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 })).filter(o => o.j !== i).sort((p, q) => p.d - q.d).slice(0, 2);
      near.forEach(o => { const b = nodes[o.j]; c.strokeStyle = `rgba(${ink},${dark ? .20 : .16})`; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); });
    });
    const accent = dark ? ['125,211,252', '244,114,182', '252,211,77', '110,231,183'] : ['37,99,235', '219,39,119', '217,119,6', '5,150,105'];
    nodes.forEach(a => {
      const col = a.k > .72 ? accent[(a.k * 100 | 0) % 4] : ink;
      if (a.k > .72) { const g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, 38); g.addColorStop(0, `rgba(${col},.35)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(a.x, a.y, 38, 0, 7); c.fill(); }
      c.fillStyle = `rgba(${col},${a.k > .72 ? .85 : dark ? .42 : .34})`; c.beginPath(); c.arc(a.x, a.y, a.r * (a.k > .72 ? 1.6 : 1), 0, 7); c.fill();
    });
    /* cincin besar */
    for (let i = 0; i < 4; i++) { c.strokeStyle = `rgba(${ink},${dark ? .10 : .09})`; c.lineWidth = 2; c.beginPath(); c.arc(R() * vw, R() * vh, 90 + R() * 170, 0, 7); c.stroke(); }
    gl.bindTexture(gl.TEXTURE_2D, uiTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, uiCv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  function currentTheme() { return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, innerWidth < 900 ? 1.5 : 2);
    const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
    if (w === W && h === H && theme === currentTheme()) return;
    W = w; H = h; theme = currentTheme(); cv.width = W; cv.height = H;
    mkTarget(fbo[0]); mkTarget(fbo[1]); drawDeco();
  }

  /* ================= elemen DOM -> bentuk kaca ================= */
  class Spring { constructor() { this.x = 0; this.v = 0; this.t = 0; this.pressed = false; }
    step(dt) { this.t = this.pressed ? 1 : 0; const a = 300 * (this.t - this.x) - 20 * this.v; this.v += a * dt; this.x += this.v * dt; } }
  function pst(el) { let s = press.get(el); if (!s) { s = new Spring(); press.set(el, s); } return s; }
  function visible(r) { return r.width > 6 && r.height > 6 && r.bottom > -40 && r.top < innerHeight + 40 && r.right > -40 && r.left < innerWidth + 40; }
  function collect(sel, cap) {
    const vh2 = innerHeight / 2, list = [];
    document.querySelectorAll(sel.join(',')).forEach((el, i) => {
      if (!el.getClientRects().length) return;
      const r = el.getBoundingClientRect(); if (!visible(r)) return;
      list.push({ el, r, i, d: Math.abs(r.top + r.height / 2 - vh2) });
    });
    if (list.length > cap) { list.sort((a, b) => a.d - b.d); list.length = cap; list.sort((a, b) => a.i - b.i); }
    return list;
  }
  function material(el, dark) {
    const k = el.matches('.side,.card') ? 'panel' : el.matches('.opt,.match-row,.ord li') ? 'opt' : el.matches('.nav-item.active,.grid button.cur') ? 'pill' : 'btn';
    const m = KIND[k], S = STATE[dark ? 'dark' : 'light'];
    let col = S.base, amt = dark ? m.tD : m.tL;
    const pick = x => { col = [x[0], x[1], x[2]]; amt = x[3]; };
    if (el.matches('.ok')) pick(S.ok); else if (el.matches('.bad')) pick(S.bad); else if (el.matches('.sel')) pick(S.sel);
    else if (el.matches('.btn.primary')) pick(S.primary); else if (k === 'pill') pick(S.active);
    return { m, col, amt };
  }

  /* ================= render ================= */
  const A = [0, 1, 2, 3, 4].map(() => new Float32Array(MAXN * 4));
  function pass(list, srcTex, target, dt, dark, Lx, Ly) {
    const n = Math.min(list.length, MAXN);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null); gl.viewport(0, 0, W, H);
    gl.useProgram(PG.p); const u = PG.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, srcTex); gl.uniform1i(u.uTex, 0);
    gl.uniform2f(u.uRes, W, H); gl.uniform1i(u.uN, n); gl.uniform2f(u.uLight, Lx, Ly); gl.uniform2f(u.uPtr, ptr.x, ptr.y); gl.uniform1f(u.uIor, 1.5);
    for (let i = 0; i < n; i++) {
      const o = list[i], el = o.el, s = pst(el), { m, col, amt } = material(el, dark);
      s.step(dt); const pr = Math.max(0, s.x), k = 1 + m.press * pr;
      const cs = getComputedStyle(el);
      let hw = o.r.width / 2 * dpr * k, hh = o.r.height / 2 * dpr * k;
      const cx = (o.r.left + o.r.width / 2) * dpr, cy = (o.r.top + o.r.height / 2) * dpr;
      let rad = parseFloat(cs.borderTopLeftRadius) || 0; if (cs.borderTopLeftRadius.indexOf('%') > -1) rad = Math.min(hw, hh) / dpr;
      rad = Math.min(rad * dpr * k, hw, hh);
      const op = parseFloat(cs.opacity); const alpha = isNaN(op) ? 1 : op;
      const j = i * 4;
      A[0][j] = cx; A[0][j + 1] = cy; A[0][j + 2] = hw; A[0][j + 3] = hh;
      A[1][j] = rad; A[1][j + 1] = Math.min(m.bezel * dpr, Math.min(hw, hh)); A[1][j + 2] = m.thick * dpr * (1 + .2 * pr); A[1][j + 3] = m.blur * dpr * (1 - .4 * pr);
      A[2][j] = Math.min(.92, amt + .08 * pr); A[2][j + 1] = dark ? 1.2 : 1.12; A[2][j + 2] = dark ? 1.0 : 1.02; A[2][j + 3] = m.disp * (1 + pr);
      A[3][j] = col[0]; A[3][j + 1] = col[1]; A[3][j + 2] = col[2]; A[3][j + 3] = m.spec;
      A[4][j] = pr; A[4][j + 1] = m.shadow; A[4][j + 2] = m.hs; A[4][j + 3] = alpha;
    }
    ['uP0', 'uP1', 'uP2', 'uP3', 'uP4'].forEach((nm, q) => gl.uniform4fv(u[nm], A[q]));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (target) { gl.bindTexture(gl.TEXTURE_2D, target.tex); gl.generateMipmap(gl.TEXTURE_2D); }
  }
  function frame(now) {
    if (!on) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden || now - last < 32) return;           // batasi ~30 fps, jeda saat tab tersembunyi
    const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
    if (theme !== currentTheme() || Math.round(innerWidth * dpr) !== W) { W = -1; resize(); }
    const dark = theme === 'dark';
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 6); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 6);
    gl.bindVertexArray(vao);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[0].fb); gl.viewport(0, 0, W, H);
    gl.useProgram(PW.p); gl.uniform2f(PW.u.uRes, W, H);
    gl.uniform1f(PW.u.uTime, reduce() ? 4 : (now - T0) / 1000 * .5); gl.uniform1i(PW.u.uWall, dark ? 0 : 2); gl.uniform1f(PW.u.uDim, .62);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, uiTex); gl.uniform1i(PW.u.uUI, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, fbo[0].tex); gl.generateMipmap(gl.TEXTURE_2D);
    const l1 = collect(SEL1, CAP1), l2 = collect(SEL2, CAP2);
    const Lx = -.55 + mouse.sx * .35, Ly = -.78 + mouse.sy * .35;
    if (l1.length && l2.length) { pass(l1, fbo[0].tex, fbo[1], dt, dark, Lx, Ly); pass(l2, fbo[1].tex, null, dt, dark, Lx, Ly); }
    else if (l1.length) pass(l1, fbo[0].tex, null, dt, dark, Lx, Ly);
    else pass(l2, fbo[0].tex, null, dt, dark, Lx, Ly);
    /* elemen yang digambar shader -> CSS-nya transparan (class .gx); sisanya tetap kaca "frosted" CSS */
    const now2 = new Set(); l1.concat(l2).forEach(o => now2.add(o.el));
    drawn.forEach(el => { if (!now2.has(el)) { el.classList.remove('gx'); drawn.delete(el); } });
    now2.forEach(el => { if (!drawn.has(el)) { el.classList.add('gx'); drawn.add(el); } });
  }

  /* ================= input ================= */
  function onMove(e) { mouse.x = (e.clientX / innerWidth) * 2 - 1; mouse.y = (e.clientY / innerHeight) * 2 - 1; if (held) { ptr.x = e.clientX * dpr; ptr.y = e.clientY * dpr; } }
  let held = null;
  function onDown(e) {
    let el = e.target; while (el && el !== document.body && !drawn.has(el)) el = el.parentElement;
    if (el && drawn.has(el)) { held = el; pst(el).pressed = true; ptr.x = e.clientX * dpr; ptr.y = e.clientY * dpr; }
  }
  function onUp() { if (held) { pst(held).pressed = false; held = null; } }

  /* ================= start / stop ================= */
  function start() {
    if (on) return true;
    if (!supported()) return false;
    try {
      cv = document.createElement('canvas'); cv.id = 'glx';
      cv.setAttribute('aria-hidden', 'true');
      cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block';
      document.body.insertBefore(cv, document.body.firstChild);
      gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
      if (!gl) throw new Error('webgl2');
      PW = prog(FS_WALL); PG = prog(FS_GLASS);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      uiTex = gl.createTexture(); uiCv = document.createElement('canvas');
      fbo[0] = {}; fbo[1] = {}; W = H = 0; theme = ''; resize();
      lostHandler = e => { e.preventDefault(); stop(); document.documentElement.setAttribute('data-style-lite', '1'); };
      cv.addEventListener('webglcontextlost', lostHandler);
    } catch (err) {
      console.warn('[SJKGlass]', err); teardown(); return false;
    }
    window.addEventListener('resize', resize); window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, true); window.addEventListener('pointerup', onUp, true); window.addEventListener('pointercancel', onUp, true);
    on = true; T0 = last = performance.now(); raf = requestAnimationFrame(frame);
    document.documentElement.classList.add('gl-on');
    return true;
  }
  function teardown() {
    drawn.forEach(el => el.classList.remove('gx')); drawn.clear();
    if (gl) { const ext = gl.getExtension('WEBGL_lose_context'); try { ext && ext.loseContext(); } catch (e) {} }
    if (cv) { cv.removeEventListener('webglcontextlost', lostHandler); cv.remove(); }
    gl = cv = null; PW = PG = vao = uiTex = uiCv = null; W = H = 0;
  }
  function stop() {
    on = false; cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize); window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerdown', onDown, true); window.removeEventListener('pointerup', onUp, true); window.removeEventListener('pointercancel', onUp, true);
    teardown(); document.documentElement.classList.remove('gl-on');
  }
  window.SJKGlass = { supported, start, stop, get running() { return on; }, get shapes() { return drawn.size; } };
})();
