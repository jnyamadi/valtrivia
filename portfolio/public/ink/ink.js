/* Ink in water.
   One fluid simulation runs for the whole page. The words marked .ink and the pictures marked .fluid stay in the
   HTML for layout, search and screen readers, but are drawn here so the same currents can bend them.
   Without WebGL 2 the page falls back to ordinary HTML. */
{
const $ = (s, r = document) => [...r.querySelectorAll(s)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
const cv = document.getElementById('water');
const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
const GPU = !!(gl && gl.getExtension('EXT_color_buffer_float'));
let W = innerWidth, H = innerHeight, D = 1, asp = 1, scroll = scrollY, items = { words: [], pics: [], masks: [], dots: [] };
const mouse = { x: 0, y: 0, lx: 0, ly: 0, on: false, at: -1e9 };

/* ---------- shaders ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o; uniform vec2 px, res; uniform float asp, dt, time; uniform sampler2D V, T, C;
`;
const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5, s=0.; for(int i=0;i<4;i++){ s+=a*ns(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
`;
// what the water looks like at a point: shared by the backdrop and by anything that has to react to it
const LOOK = NOISE + `
uniform sampler2D INK, MASK, VEL; uniform float scroll, level, k;
const vec3 A1 = vec3(2.2,1.75,.17), A2 = vec3(.05,1.45,2.35); // how strongly each ink absorbs red, green and blue
vec4 inkAt(vec2 u){ vec4 d = texture(INK,u); float m = texture(MASK,vec2(u.x,1.-u.y)).r; d.rg *= 1.-.93*m; return d; }
float under(vec2 u){ // 1 below the flood line, 0 above it
  float x = u.x*asp, y = (1.-u.y)*res.y; vec2 v = texture(VEL,u).xy;
  float l = level + k*(16.*sin(x*4.1+time*1.1)+9.*sin(x*9.7-time*1.7)+5.*sin(x*21.+time*2.3)) - v.y*k*90.;
  return smoothstep(-1.2,1.2,y-l); }
`;
const SH = {
  advV: `uniform float shift; void main(){ vec2 v=texture(V,uv).xy; vec2 q=uv-dt*v/vec2(asp,1.)-vec2(0.,shift);
    vec2 r=texture(V,q).xy*exp(-dt*.85); vec2 d=texture(C,q).rg; r.y -= dt*min(d.x+d.y,2.)*.10; r=clamp(r,-1.2,1.2); if(any(isnan(r))) r=vec2(0.); o=vec4(r,0.,1.); }`,
  advD: `uniform float shift; void main(){ vec2 v=texture(V,uv).xy; vec2 q=uv-dt*v/vec2(asp,1.)-vec2(0.,shift);
    vec4 d=texture(T,q); if(q.y<0.||q.y>1.||any(isnan(d))) d=vec4(0.); d=clamp(d,0.,3.); o=d*vec4(vec2(exp(-dt*.13)),1.,exp(-dt*.75)); }`,
  curl: `void main(){ float l=texture(V,uv-vec2(px.x,0)).y,r=texture(V,uv+vec2(px.x,0)).y,b=texture(V,uv-vec2(0,px.y)).x,t=texture(V,uv+vec2(0,px.y)).x; o=vec4(r-l-t+b,0,0,1); }`,
  vort: `void main(){ float l=texture(T,uv-vec2(px.x,0)).x,r=texture(T,uv+vec2(px.x,0)).x,b=texture(T,uv-vec2(0,px.y)).x,t=texture(T,uv+vec2(0,px.y)).x,c=texture(T,uv).x;
    vec2 f=vec2(abs(t)-abs(b),abs(l)-abs(r)); f/=length(f)+1e-4; o=vec4(clamp(texture(V,uv).xy+f*c*dt*1.6,-1.2,1.2),0,1); }`,
  div: `void main(){ float l=texture(V,uv-vec2(px.x,0)).x,r=texture(V,uv+vec2(px.x,0)).x,b=texture(V,uv-vec2(0,px.y)).y,t=texture(V,uv+vec2(0,px.y)).y; o=vec4(.5*(r-l+t-b),0,0,1); }`,
  jac: `void main(){ float l=texture(T,uv-vec2(px.x,0)).x,r=texture(T,uv+vec2(px.x,0)).x,b=texture(T,uv-vec2(0,px.y)).x,t=texture(T,uv+vec2(0,px.y)).x; o=vec4((l+r+b+t-texture(V,uv).x)*.25,0,0,1); }`,
  proj: `void main(){ float l=texture(T,uv-vec2(px.x,0)).x,r=texture(T,uv+vec2(px.x,0)).x,b=texture(T,uv-vec2(0,px.y)).x,t=texture(T,uv+vec2(0,px.y)).x; o=vec4(texture(V,uv).xy-.5*vec2(r-l,t-b),0,1); }`,
  splat: `uniform vec2 a,b; uniform vec4 add; uniform float rad; void main(){ vec2 s=vec2(asp,1.),q=uv*s,A=a*s,d=b*s-A; float h=clamp(dot(q-A,d)/max(dot(d,d),1e-8),0.,1.); vec2 e=q-A-d*h;
    vec4 c=texture(V,uv)+add*exp(-dot(e,e)/(rad*rad)); c.a=min(c.a,1.); o=c; }`,
  back: LOOK + `uniform vec3 N[8]; uniform int n; uniform float fill;
    float smin(float a,float b,float s){ float h=clamp(.5+.5*(b-a)/s,0.,1.); return mix(b,a,h)-s*h*(1.-h); }
    void main(){
      vec2 p=vec2(uv.x,1.-uv.y)*res, v=texture(VEL,uv).xy; vec2 w=vec2(p.x,p.y+scroll)/res.y;
      // light through a rippling surface
      float c1=fbm(w*2.2+vec2(time*.05,time*.03)), c2=fbm(w*2.2+c1*1.4-vec2(time*.04,0.)); float ca=pow(1.-abs(c2-.47)*2.,14.);
      vec3 water=mix(vec3(.935,.962,.966),vec3(.985,.992,.99),c1)+ca*.035;
      vec4 d=inkAt(uv); float up=dot(inkAt(uv+vec2(-.006/asp,.010)).rg,vec2(1.)), sum=d.x+d.y;
      float lit=clamp((sum-up)*1.5,-.35,.5); // thicker than its neighbour towards the light means it catches some
      vec3 col=water*exp(-(d.x*A1+d.y*A2)*1.25); col+=lit*smoothstep(.05,.6,sum)*vec3(.34,.33,.42);
      // the timeline: a tube of ink that necks and joins like a real drop
      if(n>0){ vec2 q=p+v*vec2(1.,-1.)*k*26.; q.x+=sin(q.y*.021/k+time*1.3)*2.6*k; float x=N[0].x, y0=N[0].y, y1=N[n-1].y;
        float trk=max(abs(p.x-x)-1.*k, max(y0-p.y,p.y-y1)); col=mix(col,vec3(.72,.77,.84),1.-smoothstep(0.,1.4,trk));
        float s=max(abs(q.x-x)-(3.+1.2*sin(q.y*.03-time*3.))*k, max(y0-q.y,q.y-fill));
        for(int i=0;i<n;i++){ float r=length(p-N[i].xy); col=mix(col,vec3(.72,.77,.84),(1.-N[i].z)*(1.-smoothstep(0.,1.4,abs(r-8.*k)-1.*k))); col=mix(col,water,(1.-N[i].z)*(1.-smoothstep(-1.,.6,r-7.*k))); if(N[i].z>.001) s=smin(s,length(q-N[i].xy)-(4.+9.*N[i].z)*k,16.*k); }
        s=smin(s,length((q-vec2(x,fill))*vec2(1.,.86))-(10.+1.5*sin(time*2.6))*k,20.*k);
        vec3 tube=mix(vec3(.105,.17,.84),vec3(.36,.45,1.),smoothstep(-2.,-9.,s/k)*smoothstep(4.,-7.,q.x-x)); col=mix(col,tube,1.-smoothstep(-.7,.7,s)); }
      // the flood: same water, now all ink, so new drops show up light and hot
      float f=under(uv); if(f>0.){ float y=(p.y-level)/res.y; vec3 deep=mix(vec3(.13,.21,.90),vec3(.055,.085,.52),clamp(y*.8,0.,1.))+ca*.05*(1.-clamp(y,0.,1.))+c1*.03;
        deep=mix(deep,vec3(.36,.50,1.),clamp(d.x*.62,0.,.7)); deep=mix(deep,vec3(.95,.29,.12),clamp(d.y*.95,0.,.92)); deep+=lit*.4*smoothstep(.05,.6,sum);
        float rim=smoothstep(26.*k,0.,p.y-level+10.*k); col=mix(col,deep+rim*.05,f); }
      o=vec4(col+(h21(p)-.5)/255.,1.); }`,
  word: LOOK + `uniform vec4 box; uniform float form; uniform sampler2D W; in vec2 l; void main(){
      vec2 v=texture(VEL,uv).xy, q=l; float a=fbm(l*vec2(box.z/box.w,1.)*2.3+time*.06), b=fbm(l*vec2(box.z/box.w,1.)*2.3+9.-time*.05);
      q-=v*vec2(1.,-1.)*res.y/box.zw*.085; q+=(vec2(a,b)-.47)*form*vec2(.5,.95); float t=texture(W,q).r; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) t=0.;
      float e=fwidth(t)*.7+.06+form*.42; t=smoothstep(.5-e,.5+e,t)*(1.-form*form); if(t<.004) discard;
      vec4 d=inkAt(uv); float dark=max(smoothstep(.3,.62,d.x*.9+d.y*.62),under(uv)); o=vec4(mix(vec3(.043,.07,.2),vec3(1.),dark)*t,t); }`,
  pic: LOOK + `uniform vec4 box; uniform float open, bend, seed; uniform sampler2D P, Q; in vec2 l;
      vec3 blank(vec2 q){ vec2 p=q*vec2(1.6,1.)*1.5+seed*7.3; float a=fbm(p+time*.05), b=fbm(p+a*2.2-time*.04), c=fbm(p*1.3+b*2.6+a); float d1=smoothstep(.38,.75,c)*1.5, d2=smoothstep(.45,.78,b)*1.3; if(seed>1.5){ float s=d1; d1=d2; d2=s; }
        vec3 col=vec3(.93,.955,.965)*exp(-(d1*A1+d2*A2)*1.2); return col+clamp((c-fbm(p*1.3+b*2.6+a+vec2(.05,-.07)))*2.6,-.1,.2); }
      void main(){ vec2 v=texture(VEL,uv).xy*vec2(1.,-1.)*res.y/box.zw; vec2 q=l-v*.05; q.y+=bend*sin(q.x*3.1416)*.5;
        vec2 e=fwidth(q); vec2 in2=smoothstep(-e,e,q)*smoothstep(-e,e,1.-q); float a=in2.x*in2.y;
        float edge=q.y+(fbm(vec2(q.x*3.,seed+time*.1))-.5)*.5; a*=smoothstep(0.,.012,open*1.6-.3-edge); if(a<.004) discard; q=clamp(q,0.,1.);
        vec3 c; if(seed>.5) c=blank(q-v*.03); else { vec2 z=(q-.5)*(1.-(1.-open)*.18)+.5, s=v*.007;
          c=vec3(texture(P,z+s).r,texture(P,z).g,texture(P,z-s).b); float r=texture(INK,uv).a; float m=smoothstep(.2,.32,r+(fbm(q*vec2(9.,6.)+time*.1)-.5)*.14);
          vec2 g=vec2(dFdx(r),dFdy(r)); vec3 u=texture(Q,z+g*.9).rgb; c=mix(c,u,m); c+=smoothstep(.0,.5,m)*smoothstep(1.,.5,m)*vec3(.16,.2,.45); }
        o=vec4(c*a,a); }`
};
const VQ = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv=p*.5+.5; gl_Position=vec4(p,0,1); }`;
const VB = `#version 300 es
in vec2 p; out vec2 uv, l; uniform vec4 box; uniform vec2 res; uniform float pad; void main(){ vec2 c=p*.5+.5, g=pad/box.zw; l=c*(1.+2.*g)-g; vec2 s=(box.xy+l*box.zw)/res; uv=vec2(s.x,1.-s.y); gl_Position=vec4(uv*2.-1.,0,1); }`;
const prog = {};
function compile() {
  const make = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const vq = make(gl.VERTEX_SHADER, VQ), vb = make(gl.VERTEX_SHADER, VB);
  for (const [name, src] of Object.entries(SH)) { const g = gl.createProgram(); gl.attachShader(g, name === 'word' || name === 'pic' ? vb : vq); gl.attachShader(g, make(gl.FRAGMENT_SHADER, HEAD + src)); gl.bindAttribLocation(g, 0, 'p'); gl.linkProgram(g);
    if (!gl.getProgramParameter(g, gl.LINK_STATUS)) throw Error(name + ' ' + gl.getProgramInfoLog(g)); const u = {}; for (let i = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(g, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(g, n); } prog[name] = { g, u }; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
const params = (min = gl.LINEAR) => { for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); };
const field = (w, h) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); params(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); return { t, f, w, h }; };
const two = (w, h) => ({ a: field(w, h), b: field(w, h), flip() { [this.a, this.b] = [this.b, this.a]; } });
let vel, ink, prs, tmp, maskTex, clock = 0;
function pass(name, out, tex, uni) {
  const { g, u } = prog[name]; gl.useProgram(g); gl.bindFramebuffer(gl.FRAMEBUFFER, out ? out.f : null); gl.viewport(0, 0, out ? out.w : cv.width, out ? out.h : cv.height);
  let i = 0; for (const [k, t] of Object.entries(tex)) if (u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t || t); gl.uniform1i(u[k], i++); }
  if (u.px) { const s = tex.V || tex.T; gl.uniform2f(u.px, 1 / s.w, 1 / s.h); } if (u.asp) gl.uniform1f(u.asp, asp); if (u.time) gl.uniform1f(u.time, clock); if (u.res) gl.uniform2f(u.res, W, H);
  for (const [k, v] of Object.entries(uni || {})) if (u[k]) Array.isArray(v) ? gl[`uniform${v.length}f`](u[k], ...v) : gl.uniform1f(u[k], v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
const splat = (f, a, b, add, rad) => { pass('splat', f.b, { V: f.a }, { a, b, add, rad }); f.flip(); };
const toUV = (x, y) => [x / W, 1 - y / H];

/* ---------- drops: a pulse of ink with a push behind it curls into a ring by itself ---------- */
const drops = [];
function drop(x, y, kind, size = 1, dir = Math.PI / 2) { drops.push({ x, y, kind, size, dir, n: 0 }); }
function feed() {
  for (let i = drops.length; i--;) { const d = drops[i], u = toUV(d.x, d.y), s = d.size, f = 1 - d.n / 16; splat(vel, u, u, [Math.cos(d.dir) * .095 * s * f, -Math.sin(d.dir) * .095 * s * f, 0, 0], .042 * s); splat(ink, u, u, d.kind ? [0, .24 * f, 0, 0] : [.26 * f, 0, 0, 0], .038 * s); if (++d.n > 15) drops.splice(i, 1); }
}
let nextDrop = 0, turn = 0;
function weather(now) { // where ink falls when nobody is touching the page
  if (now < nextDrop) return; nextDrop = now + 1500 + Math.random() * 1500; const hero = view === 'home' ? Math.max(0, 1 - scroll / H) : 0, wet = level() < H * .55; turn++;
  if (hero > .35) { const w = items.words[0]; drop(W * (.18 + .7 * ((turn * .618) % 1)), Math.max(60, (w ? w.y - scroll : H * .2) - H * (W < 800 ? .3 : .04) * Math.random()), turn % 3 === 0, (W < 800 ? .95 : 1.7) * (.7 + Math.random() * .6)); nextDrop -= turn < 6 ? 1350 : 500; }
  else if (items.dots.length && items.dots[0].x > W * .2 && items.dots[0].y - scroll < H * .7 && items.dots.at(-1).y - scroll > H * .3) drop(W * (.06 + Math.random() * .16), H * (.1 + Math.random() * .25), turn % 3 === 0, 1.25);
  else { const side = turn % 2; drop(W * (side ? .9 + Math.random() * .08 : .02 + Math.random() * .08), H * (.08 + Math.random() * .3), wet ? 1 : turn % 3 === 0, .7, Math.PI * (side ? .62 : .38)); }
}

/* ---------- reading the page ---------- */
const level = () => items.flood == null ? 1e5 : items.flood - scroll;
function wordTex(el, w, h) {
  const s = Math.min(2, 2400 / w), c = document.createElement('canvas'), x = c.getContext('2d'), cs = getComputedStyle(el), pad = 0; c.width = Math.ceil(w * s); c.height = Math.ceil(h * s); x.scale(s, s); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff';
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; if ('letterSpacing' in x) x.letterSpacing = cs.letterSpacing; const m = x.measureText('H'), P = WPAD(el), lh = parseFloat(cs.lineHeight); x.fillText(el.textContent, P, P + (lh - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
  return upload(c, true); }
const WPAD = el => parseFloat(getComputedStyle(el).fontSize) * .28;
function upload(src, mips) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); params(mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mips) gl.generateMipmap(gl.TEXTURE_2D); return t; }
const photos = new Map(); // one texture per file
function photo(img) { const key = img.getAttribute('src'); if (!photos.has(key)) { photos.set(key, null); const go = () => { try { photos.set(key, upload(img, true)); if (calm.matches) paint(); } catch { $('.fluid').forEach(e => { if (e.getAttribute('src') === key) { e.style.opacity = 1; e.dataset.plain = 1; } }); } }; img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true }); } return photos.get(key); }
const memo = new WeakMap();
function survey() {
  if (!GPU) return; const main = document.getElementById(view === 'home' ? 'home' : 'case'), sy = scrollY, at = e => { const b = e.getBoundingClientRect(); return { el: e, x: b.left, y: b.top + sy, w: b.width, h: b.height }; };
  items.words = $('.ink', main).map(el => { const r = at(el), p = WPAD(el), key = [r.w, r.h, getComputedStyle(el).fontSize].join(); let m = memo.get(el); if (!m) memo.set(el, m = { form: calm.matches ? 0 : 1 }); if (m.key !== key) { if (m.tex) gl.deleteTexture(m.tex); m.key = key; m.tex = wordTex(el, r.w + p * 2, r.h + p * 2); } return Object.assign(r, { m, x: r.x - p, y: r.y - p, w: r.w + p * 2, h: r.h + p * 2 }); });
  items.pics = $('.fluid', main).filter(e => !e.dataset.plain).map(el => { const r = at(el); let m = memo.get(el); if (!m) memo.set(el, m = { open: calm.matches ? 1 : 0 }); r.m = m; r.seed = +el.dataset.seed || 0; if (!r.seed) { r.src = el; r.under = document.getElementById(el.dataset.under); photo(el); photo(r.under); } return r; });
  items.dots = $('.dot', main).map(el => { const r = at(el); let m = memo.get(el); if (!m) memo.set(el, m = { z: 0 }); return { x: r.x + r.w / 2, y: r.y + r.h / 2, m }; });
  items.masks = $('p,li,h3,h4,h2:not(.ink),dl,.btn,.back,form,.ways', main).map(el => { const r = at(el); if (el.matches('p')) { const q = document.createRange(); q.selectNodeContents(el); const b = q.getBoundingClientRect(); r.w = b.width; } return r; });
  const f = $('.flood', main)[0]; items.flood = f ? at(f).y : null; items.nav = $('#bar .me,#bar nav').filter(e => e.offsetParent !== null || e.getClientRects().length).map(at).map(r => ({ ...r, y: r.y - sy }));
}
const mc = document.createElement('canvas'), mx = mc.getContext('2d');
function mask() { // a small picture of where the reading text is. ink thins out there so words stay clear
  const s = 1 / 14; mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#000'; mx.fillRect(0, 0, mc.width, mc.height); mx.setTransform(mc.width / W, 0, 0, mc.height / H, 0, 0); mx.fillStyle = '#fff';
  const box = (x, y, w, h) => { for (const [g, a] of [[42, .3], [24, .45], [8, 1]]) { mx.globalAlpha = a; mx.fillRect(x - g, y - g, w + g * 2, h + g * 2); } }; for (const r of items.masks) if (r.y - scroll < H + 60 && r.y + r.h - scroll > -60) box(r.x, r.y - scroll, r.w, r.h); for (const r of items.nav || []) box(r.x, r.y, r.w, r.h); mx.globalAlpha = 1;
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mc); }

function resize(force) {
  const w = innerWidth, h = innerHeight; if (!force && w === W && Math.abs(h - H) < 120 && vel) return survey(); W = w; H = h; asp = W / H; D = Math.min(devicePixelRatio || 1, W < 800 ? 1.6 : 1.5) * quality; cv.width = Math.round(W * D); cv.height = Math.round(H * D); cv.style.height = H + 'px';
  for (const f of [vel?.a, vel?.b, ink?.a, ink?.b, prs?.a, prs?.b, tmp]) if (f) { gl.deleteTexture(f.t); gl.deleteFramebuffer(f.f); }
  const grid = n => [Math.round(n * Math.max(asp, 1)), Math.round(n / Math.min(asp, 1))]; vel = two(...grid(W < 800 ? 96 : 150)); prs = two(...grid(W < 800 ? 96 : 150)); tmp = field(...grid(W < 800 ? 96 : 150)); ink = two(...grid((W < 800 ? 380 : 720) * quality));
  mc.width = Math.round(W / 14); mc.height = Math.round(H / 14); if (!maskTex) { maskTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, maskTex); } gl.bindTexture(gl.TEXTURE_2D, maskTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mc); params(); survey();
}

/* ---------- one frame ---------- */
let bend = 0, fill = 0, swipe = 0, quality = 1, slow = 0, seenFrames = 0;
function pace(gap) { // if frames keep arriving late, draw fewer pixels rather than stutter
  if (gap > 200 || ++seenFrames < 40) return; slow = lerp(slow || 16, gap, .04); if (slow > 25 && quality > .5) { quality *= .78; slow = 0; seenFrames = 0; resize(true); } }
function flow(dt, ds, now) {
  gl.disable(gl.BLEND); const shift = ds / H; pass('advV', vel.b, { V: vel.a, C: ink.a }, { dt, shift }); vel.flip(); pass('curl', tmp, { V: vel.a }); pass('vort', vel.b, { V: vel.a, T: tmp }, { dt }); vel.flip();
  const over = mouse.on && items.pics.find(r => !r.seed && mouse.x > r.x && mouse.x < r.x + r.w && mouse.y + scroll > r.y && mouse.y + scroll < r.y + r.h), dx = mouse.x - mouse.lx, dy = mouse.y - mouse.ly, sp = Math.hypot(dx, dy);
  if (mouse.on && sp > .4) { const a = toUV(mouse.lx, mouse.ly), b = toUV(mouse.x, mouse.y), g = Math.min(1, 1.6 / (sp / H / dt)); splat(vel, a, b, [dx / H / dt * .3 * g, -dy / H / dt * .3 * g, 0, 0], .05); const q = Math.min(.12, sp * .0045); splat(ink, a, b, over ? [0, 0, 0, .5] : [q, q * .12, 0, 0], over ? .11 : .022); }
  mouse.lx = mouse.x; mouse.ly = mouse.y;
  const show = items.pics.find(r => !r.seed && r.m.open > .9 && r.y + r.h * .5 - scroll > H * .1 && r.y + r.h * .5 - scroll < H * .95); // with no pointer about, a slow swipe shows there's a second picture underneath
  if (show && now - mouse.at > 2600) { swipe += dt * .2; const p = t => [show.x + show.w * (.5 + .42 * Math.sin(t * 6.283)), show.y - scroll + show.h * (.5 + .3 * Math.sin(t * 12.566 + .6))], [x1, y1] = p(swipe), [x2, y2] = p(swipe + dt * .2), on = (swipe % 2) < 1.15; if (on) { splat(vel, toUV(x1, y1), toUV(x2, y2), [(x2 - x1) / H / dt * .13, -(y2 - y1) / H / dt * .13, 0, 0], .06); splat(ink, toUV(x1, y1), toUV(x2, y2), [0, 0, 0, .09], show.h / H * .2); } }
  weather(now); feed(); if (Math.abs(ds) > 1) { const f = clamp(ds / H * 1.6, -.12, .12); splat(vel, [0, .5], [1, .5], [0, f * .5 * Math.sin(now * .002), 0, 0], .25); }
  pass('div', tmp, { V: vel.a }); for (let i = 0; i < (W < 800 ? 14 : 22) * quality; i++) { pass('jac', prs.b, { V: tmp, T: prs.a }); prs.flip(); } pass('proj', vel.b, { V: vel.a, T: prs.a }); vel.flip(); pass('advD', ink.b, { V: vel.a, T: ink.a }, { dt, shift }); ink.flip();
}
function paint(dt = 0) {
  mask(); const k = clamp(W / 1200, .7, 1.25), look = { INK: ink.a, MASK: maskTex, VEL: vel.a }, base = { scroll, level: level(), k }, ds = items.dots;
  if (ds.length) { const y0 = ds[0].y, y1 = ds[ds.length - 1].y, goal = calm.matches ? y1 : clamp(scroll + H * .62, y0, y1); fill = dt ? lerp(fill || y0, goal, 1 - Math.exp(-dt * 4.2)) : goal; for (const d of ds) d.m.z = dt ? lerp(d.m.z, fill > d.y - 6 ? 1 : 0, 1 - Math.exp(-dt * 6)) : +(fill > d.y - 6); }
  gl.disable(gl.BLEND); const vis = ds.length && ds[0].y - scroll < H + 80 && ds[ds.length - 1].y - scroll > -80; const { g, u } = prog.back; gl.useProgram(g); gl.uniform1i(u.n, vis ? ds.length : 0); if (vis) gl.uniform3fv(u.N, ds.flatMap(d => [d.x, d.y - scroll, d.m.z])); pass('back', null, look, { ...base, fill: fill - scroll });
  gl.enable(gl.BLEND); const seen = r => r.y - scroll < H + 40 && r.y + r.h - scroll > -40;
  for (const r of items.pics) { if (r.y - scroll < H * .86) r.m.go = true; if (r.m.go) r.m.open = dt ? Math.min(1, r.m.open + dt / 1.5) : 1; if (!seen(r) || !r.m.open) continue; const P = r.seed ? maskTex : photo(r.src), Q = r.seed ? maskTex : photo(r.under); if (!P) continue; const o = 1 - (1 - r.m.open) ** 3; pass('pic', null, { ...look, P, Q: Q || P }, { ...base, box: [r.x, r.y - scroll, r.w, r.h], pad: 60 * k, open: o, bend, seed: r.seed }); }
  for (const r of items.words) { if (r.y + r.h * .4 - scroll < H * .97) r.m.go = true; if (r.m.go) r.m.form = dt ? Math.max(0, r.m.form - dt / 1.7) : 0; if (!seen(r) || r.m.form >= 1) continue; pass('word', null, { ...look, W: r.m.tex }, { ...base, box: [r.x, r.y - scroll, r.w, r.h], pad: 0, form: r.m.form ** 2 * (3 - 2 * r.m.form) }); }
}

/* ---------- scrolling with a little weight, for a mouse wheel only ---------- */
let want = scrollY, gliding = false;
addEventListener('wheel', e => { if (calm.matches || !fine.matches || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; e.preventDefault(); if (!gliding) want = scrollY; gliding = true; want = clamp(want + e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? H : 1), 0, root.scrollHeight - innerHeight); }, { passive: false });
for (const n of ['keydown', 'pointerdown', 'touchstart']) addEventListener(n, () => gliding = false, { passive: true });
function glideTo(y) { y = clamp(y, 0, root.scrollHeight - innerHeight); if (calm.matches) return scrollTo(0, y); want = y; gliding = true; }

/* ---------- moving between the home page and the case study ---------- */
let view = 'home', busy = false; const veil = document.getElementById('veil'), sheets = $('path', veil);
const edge = (y, t, a, i) => { let s = ''; for (let n = 0; n <= 24; n++) { const x = n / 24; s += `${n ? 'L' : ''}${(x * W).toFixed(0)} ${(y + a * (Math.sin(x * 5 + t * 5 + i) * .6 + Math.sin(x * 11 - t * 7 + i * 2) * .3 + Math.sin(x * 2.2 + t * 3) * .7)).toFixed(1)}`; } return s; };
function wash(swap) { return new Promise(done => { if (calm.matches) { swap(); return done(); } busy = true; veil.style.visibility = 'visible'; const t0 = performance.now(), ease = x => x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2; let half = false;
  const tick = now => { const t = (now - t0) / 1000, A = Math.min(150, H * .16); sheets.forEach((p, i) => { const a = ease(clamp((t - i * .13) / .85, 0, 1)), b = ease(clamp((t - 1.12 - (1 - i) * .13) / .9, 0, 1)), top = lerp(H + A * 1.8, -A * 1.8, a), bot = lerp(H + A * 1.8, -A * 1.8, b); p.setAttribute('d', `M${edge(top, t, A * Math.sin(a * 3.14) + 6, i)}L${W} ${bot + 2}` + edge(bot, t, A * Math.sin(b * 3.14), i + 3).split('L').reverse().map(q => 'L' + q).join('') + 'Z'); });
    if (!half && t > 1.04) { half = true; swap(); } if (t < 2.25) requestAnimationFrame(tick); else { veil.style.visibility = 'hidden'; busy = false; done(); } }; requestAnimationFrame(tick); }); }
function show(name) { view = name; document.getElementById('home').hidden = name !== 'home'; document.getElementById('case').hidden = name !== 'case'; document.title = name === 'home' ? 'Jason, in ink' : 'Valtrivia, by Jason'; arrive(); }
const jump = y => { gliding = false; scrollTo({ top: y, behavior: 'instant' }); scroll = want = scrollY; status(); };
async function route(hash, smooth) {
  const id = hash.replace('#', '') || 'top', to = id === 'valtrivia' ? 'case' : 'home'; const place = glide => { const e = document.getElementById(id), top = e.getBoundingClientRect().top + scrollY + (id === 'top' ? 0 : parseFloat(getComputedStyle(e).paddingTop) - Math.min(110, innerHeight * .13)); id === 'top' ? (glide ? glideTo(0) : jump(0)) : glide ? glideTo(top) : jump(top); };
  if (to !== view) { const swap = () => { show(to); to === 'case' ? jump(0) : place(false); if (GPU) { resize(); for (const f of [ink.a, ink.b, vel.a, vel.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); } if (calm.matches) paint(); } }; if (smooth) await wash(swap); else swap(); const h = document.querySelector(`#${to} .ink`); if (to === 'case') { h.tabIndex = -1; h.focus({ preventScroll: true }); h.style.outline = 'none'; } }
  else if (to === 'home') place(smooth); else jump(0);
}
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); if (busy) return; const h = a.getAttribute('href'); try { history.pushState(null, '', h); } catch {} route(h, true); });
addEventListener('popstate', () => { if (!busy) route(location.hash, true); });

/* ---------- arrivals, menu, buttons ---------- */
const risers = '.lead,.intro .btn,.cap h3,.cap p,.cap .links,.pair h3,.pair p,.stop>div,.skills li,.ways,form>*,.facts dl,.split h2,.split p,.tiers li,.end .links';
const eye = new IntersectionObserver(es => { let i = 0; for (const e of es) if (e.isIntersecting) { const el = e.target; el.style.transitionDelay = el.querySelector('i')?.closest('.tiers') ? i * 70 + 'ms' : i * 60 + 'ms'; if (el.closest('.tiers')) el.querySelector('i').style.transitionDelay = i * 70 + 'ms'; i++; el.classList.add('risen'); el.classList.remove('rise'); eye.unobserve(el); setTimeout(() => { el.classList.remove('risen'); el.style.transitionDelay = ''; }, 2200); } }, { rootMargin: '0px 0px -7% 0px' });
function arrive() { if (calm.matches) return; for (const el of $(risers, document.getElementById(view === 'home' ? 'home' : 'case'))) if (!el.dataset.seen) { el.dataset.seen = 1; if (el.getBoundingClientRect().top > innerHeight * .9) { el.classList.add('rise'); eye.observe(el); } } }
addEventListener('beforeprint', () => $('.rise').forEach(e => e.classList.remove('rise')));
const bar = document.getElementById('bar'), menu = $('nav a', bar);
function status() { const f = $('.flood', document.getElementById(view === 'home' ? 'home' : 'case'))[0]; const y = scrollY, mv = y - (status.y ?? y); status.y = y; bar.classList.toggle('wet', f.getBoundingClientRect().top < 34); bar.classList.toggle('solid', y > innerHeight * .5); if (Math.abs(mv) > 2 || y < 80) bar.classList.toggle('away', mv > 0 && y > innerHeight * .5 && !bar.matches(':focus-within')); let on = null; if (view === 'home') for (const a of menu) if (document.querySelector(a.hash).getBoundingClientRect().top < innerHeight * .4) on = a; for (const a of menu) a === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); }
document.addEventListener('pointerover', e => { const b = e.target.closest?.('.btn,form button,.skills li'); if (b && !b.contains(e.relatedTarget)) { const r = b.getBoundingClientRect(); b.style.setProperty('--x', e.clientX - r.left + 'px'); b.style.setProperty('--y', e.clientY - r.top + 'px'); } });

/* ---------- form lines are strings: typing plucks them ---------- */
const strings = $('#contact-form input:not(#cf-website),#contact-form textarea').map(el => { const box = document.createElement('div'); box.className = 'field'; el.replaceWith(box); box.append(el); box.insertAdjacentHTML('beforeend', '<svg aria-hidden="true"><path/></svg>'); const s = { el, path: box.querySelector('path'), h: new Float32Array(41), v: new Float32Array(41), live: true };
  s.pluck = (x, f) => { for (let i = 1; i < 40; i++) s.v[i] += f * Math.exp(-(((i / 40 - x) * 11) ** 2)); s.live = true; }; el.addEventListener('focus', () => s.pluck(.1, 5)); el.addEventListener('input', () => { if (!calm.matches) s.pluck(clamp((el.value.length % 46) / 46, .03, .97), 3.4); }); box.addEventListener('pointermove', e => { const r = box.getBoundingClientRect(); if (!calm.matches && Math.abs(e.clientY - r.bottom) < 16) s.pluck((e.clientX - r.left) / r.width, clamp(e.movementY * .35, -3, 3)); }); return s; });
function strum() { for (const s of strings) { if (!s.live) continue; const { h, v } = s; let e = 0; for (let n = 0; n < 2; n++) { for (let i = 1; i < 40; i++) v[i] += (h[i - 1] + h[i + 1] - 2 * h[i]) * .3 - h[i] * .012; for (let i = 1; i < 40; i++) { v[i] *= .972; h[i] = clamp(h[i] + v[i] * .5, -15, 15); e += Math.abs(h[i]) + Math.abs(v[i]); } } const w = s.el.clientWidth || 1; let d = 'M0 22'; if (e < .3) { h.fill(0); v.fill(0); s.live = false; d += `L${w} 22`; } else for (let i = 1; i <= 40; i++) d += `L${(i / 40 * w).toFixed(1)} ${(22 + h[i]).toFixed(2)}`; s.path.setAttribute('d', d); } }

/* ---------- go ---------- */
addEventListener('pointermove', e => { if (!mouse.on) { mouse.lx = e.clientX; mouse.ly = e.clientY; } mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true; mouse.at = performance.now(); }, { passive: true });
addEventListener('pointerdown', e => { mouse.x = mouse.lx = e.clientX; mouse.y = mouse.ly = e.clientY; mouse.on = true; if (GPU && !calm.matches && !e.target.closest('a,button,input,textarea,.pic')) drop(e.clientX, e.clientY, level() < e.clientY || Math.random() < .4, .9, Math.random() * 6.28); }, { passive: true });
root.addEventListener('pointerleave', () => mouse.on = false); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (e.pointerType !== 'mouse') mouse.on = false; });
let raf = 0, last = 0;
function frame(now) { raf = requestAnimationFrame(frame); const gap = now - last; if (gap < 7) return; last = now; const dt = clamp(gap / 1000, .004, .033);
  if (gliding) { const cur = scrollY, nx = lerp(cur, want, 1 - Math.exp(-dt * 7.5)); if (Math.abs(want - nx) < .6) { scrollTo(0, want); gliding = false; } else scrollTo(0, Math.abs(nx - cur) < 1 ? cur + Math.sign(want - cur) : nx); }
  pace(gap); const s = scrollY, ds = s - scroll; scroll = s; bend = lerp(bend, clamp(ds / H * 1.3, -.09, .09), .14); if (GPU) { clock += dt; flow(dt, clamp(ds, -H, H), now); paint(dt); } strum(); if (ds || !(frame.n = (frame.n | 0) + 1 & 15)) status(); }
function play() { cancelAnimationFrame(raf); if (calm.matches) { strum(); status(); if (GPU) { scroll = scrollY; clock = 4; if (!play.done) { play.done = 1; for (let i = 0; i < 150; i++) { if (i % 34 === 0) drop(W * (.2 + .19 * (i / 34)), H * .26, i % 3 === 0, 1.1); feed(); flow(.016, 0, 0); } } paint(); } } else if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } }
addEventListener('scroll', () => { if (!gliding) want = scrollY; if (calm.matches) { const ds = scrollY - scroll; scroll = scrollY; status(); if (GPU) { gl.disable(gl.BLEND); pass('advD', ink.b, { V: vel.a, T: ink.a }, { dt: 0, shift: ds / H }); ink.flip(); paint(); } } }, { passive: true });
document.addEventListener('visibilitychange', play); calm.addEventListener('change', play);
function start() {
  if (GPU) { try { compile(); resize(true); root.classList.add('gl'); addEventListener('resize', () => { resize(); if (calm.matches) paint(); }); new ResizeObserver(() => { survey(); if (calm.matches) paint(); }).observe(document.body); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); root.classList.remove('gl'); }); } catch (e) { console.error(e); return root.classList.remove('gl'), arrive(); } }
  try { history.scrollRestoration = 'manual'; } catch {} if (location.hash) route(location.hash, false); arrive(); play();
}
Promise.race([document.fonts.load('700 100px "Rethink Sans"').then(() => document.fonts.ready), new Promise(r => setTimeout(r, 2500))]).catch(() => {}).then(start);
}
