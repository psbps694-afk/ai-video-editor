import { bake, LN, lutById } from './luts'
import type { Adj, BlendId, MaskShape, TransId } from './types'
export type Src = TexImageSource
const VS = `#version 300 es
in vec2 p; out vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0,1); }`
const HEAD = `#version 300 es
precision highp float; precision highp sampler3D; in vec2 v; out vec4 o;`
/* one layer over what is already drawn. All colours are premultiplied; row 0 is the top. */
const FS_LAYER = HEAD + `
uniform sampler2D uTex,uBack,uSeg,uBlur,uBgImg; uniform sampler3D uLut; uniform vec2 uFrame,uPos,uSize,uImg; uniform float uRot,uOp,uFlip; uniform vec4 uCrop;
uniform int uQuarter,uBlend,uSegMode,uMask,uGrade,uOut; uniform vec3 uKey,uBgCol; uniform vec4 uKeyP; uniform vec4 uMaskP; uniform vec2 uMaskC; uniform float uMaskInv,uSegAmt; uniform vec2 uBgScale;
uniform float uEv,uCon,uSat,uTemp,uTint,uLutAmt,uLutN; uniform vec4 uFix; uniform float uFixTint;
vec3 sat3(vec3 c,float s){ float y=dot(c,vec3(.2126,.7152,.0722)); return y+(c-y)*s; }
vec3 temp(vec3 c,float t,float g){ float y=dot(c,vec3(.2126,.7152,.0722)); c*=vec3(1.+t*.28,1.-g*.2,1.-t*.3); float z=dot(c,vec3(.2126,.7152,.0722)); return c*(y/max(z,1e-4)); }
vec3 curve(vec3 c,float k){ vec3 a=clamp(c,0.,1.); if(k>=0.){ vec3 s=a*a*(3.-2.*a); return mix(c,s,k*.9);} return mix(c,vec3(.46),-k*.6); }
float skin(vec3 c){ float y=dot(c,vec3(.299,.587,.114)); float cb=(c.b-y)*.564+.5, cr=(c.r-y)*.713+.5; vec2 d=(vec2(cb,cr)-vec2(.42,.595))/vec2(.075,.06); return exp(-dot(d,d))*smoothstep(.08,.25,y); }
vec3 grade(vec3 c){
 c*=exp2(uFix.x); c=temp(c,uFix.w,uFixTint); c=curve(c,uFix.y); c=sat3(c,1.+uFix.z);
 c*=exp2(uEv*1.4); c=temp(c,uTemp,uTint); c=curve(c,uCon); c=sat3(c,1.+uSat); c=clamp(c,0.,1.);
 if(uLutAmt>0.){ vec3 l=texture(uLut,(c*(uLutN-1.)+.5)/uLutN).rgb; c=mix(c,l,uLutAmt*(1.-.35*skin(c))); } return c; }
float heart(vec2 p){ p.y=-p.y+.25; p.x=abs(p.x); if(p.y+p.x>1.) return length(p-vec2(.25,.75))-.3535; return sqrt(min(dot(p-vec2(0,1),p-vec2(0,1)),dot(p-.5*max(p.x+p.y,0.),p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y); }
vec3 blendf(vec3 b,vec3 s){ if(uBlend==1) return b+s-b*s; if(uBlend==2) return b*s; if(uBlend==3) return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,b)); if(uBlend==4) return mix(b-(1.-2.*s)*b*(1.-b),b+(2.*s-1.)*(sqrt(max(b,0.))-b),step(.5,s)); if(uBlend==5) return max(b,s); if(uBlend==6) return min(b,s); if(uBlend==7) return min(b+s,1.); if(uBlend==8) return abs(b-s); return s; }
void main(){
 vec4 back=texture(uBack,v); vec2 d=v*uFrame-uPos; float c=cos(uRot),s=sin(uRot); vec2 l=vec2(c*d.x+s*d.y,-s*d.x+c*d.y)/uSize; vec2 aa=.75/uSize; vec2 e=smoothstep(vec2(.5)+aa,vec2(.5)-aa,abs(l)); float al=e.x*e.y;
 vec2 q=l; if(uFlip>.5) q.x=-q.x; if(uQuarter==1) q=vec2(q.y,-q.x); else if(uQuarter==2) q=-q; else if(uQuarter==3) q=vec2(-q.y,q.x);
 vec2 uv=clamp(q+.5,0.,1.); uv=uCrop.xy+uv*(1.-uCrop.xy-uCrop.zw); vec4 t=texture(uTex,uv);
 float seg=1.; if(uSegMode>0||uOut==1) seg=smoothstep(.32,.7,texture(uSeg,uv).r);
 if(uOut==1){ o=vec4(vec3(al*seg*uOp),1.); return; }
 float a=t.a; vec3 col=a>.001?t.rgb/a:vec3(0);
 if(uKeyP.x>.5){ float y1=dot(col,vec3(.299,.587,.114)),y2=dot(uKey,vec3(.299,.587,.114)); vec2 c1=vec2((col.b-y1)*.564,(col.r-y1)*.713),c2=vec2((uKey.b-y2)*.564,(uKey.r-y2)*.713); float dist=distance(c1,c2); float k=smoothstep(uKeyP.y*.5,uKeyP.y*.5+uKeyP.z*.5+.005,dist); a*=k; float sp=max(0.,dot(normalize(c1+1e-5),normalize(c2+1e-5)))*(1.-smoothstep(uKeyP.y*.5,uKeyP.y+.25,dist)); col=mix(col,vec3(y1),sp*.85); }
 if(uGrade==1) col=grade(col);
 if(uSegMode==1) a*=seg; else if(uSegMode==2){ vec3 b=texture(uBlur,uv).rgb; if(uGrade==1) b=grade(b); col=mix(mix(col,b,uSegAmt),col,seg); } else if(uSegMode==3) col=mix(uBgCol,col,seg); else if(uSegMode==4) col=mix(texture(uBgImg,(l)*uBgScale+.5).rgb,col,seg);
 if(uMask>0){ vec2 m=(l-uMaskC)*uSize/min(uSize.x,uSize.y); float r=uMaskP.x*.5,f=max(uMaskP.y*.5,.004),k; if(uMask==1) k=1.-smoothstep(r-f,r+f*.2,length(m)); else if(uMask==2){ vec2 z=abs(m)-r; k=1.-smoothstep(-f,f*.2,max(z.x,z.y)); } else if(uMask==3) k=1.-smoothstep(-f,f*.2,heart(m/(uMaskP.x*.95))*uMaskP.x*.95); else if(uMask==4) k=1.-smoothstep(-f,f,m.y-(uMaskP.x-.5)); else k=1.-smoothstep(r-f,r+f*.2,abs(m.y)); a*=uMaskInv>.5?1.-k:k; }
 a*=al*uOp; if(uBlend>0){ vec3 bb=back.a>.001?back.rgb/back.a:vec3(0); col=mix(col,blendf(bb,col),back.a); }
 o=vec4(col*a,a)+back*(1.-a);
}`
const FS_BLUR = HEAD + `uniform sampler2D uTex; uniform vec2 uDir; void main(){ vec4 s=texture(uTex,v)*.196; s+=(texture(uTex,v+uDir*1.41)+texture(uTex,v-uDir*1.41))*.297; s+=(texture(uTex,v+uDir*3.29)+texture(uTex,v-uDir*3.29))*.094; s+=(texture(uTex,v+uDir*5.18)+texture(uTex,v-uDir*5.18))*.0103; o=s; }`
const FS_COPY = HEAD + `uniform sampler2D uTex; uniform float uFlipY; void main(){ o=vec4(texture(uTex,uFlipY>.5?vec2(v.x,1.-v.y):v).rgb,1.); }`
const FS_BRIGHT = HEAD + `uniform sampler2D uTex; void main(){ vec3 c=texture(uTex,v).rgb; float y=dot(c,vec3(.2126,.7152,.0722)); o=vec4(c*smoothstep(.55,.95,y),1.); }`
const FS_POST = HEAD + `uniform sampler2D uTex,uGlowT; uniform float uGlow,uVig,uGrain,uT,uBars; uniform vec2 uFrame; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c=texture(uTex,v).rgb; vec3 g=texture(uGlowT,v).rgb*uGlow*1.1; c=1.-(1.-c)*(1.-clamp(g,0.,1.)); vec2 d=(v-.5)*vec2(min(1.,uFrame.x/uFrame.y*1.15),min(1.,uFrame.y/uFrame.x*1.15)); c*=1.-uVig*smoothstep(.22,.78,length(d)*1.25)*.9;
 if(uGrain>0.){ float k=max(1.,min(uFrame.x,uFrame.y)/620.); vec2 p=floor(v*uFrame/k); float n=h(p+uT*61.)+h(p*1.7+uT*37.+9.)-1.; float y=dot(c,vec3(.3,.6,.1)); c+=n*uGrain*.17*(1.-.55*y); } float b=abs(v.y-.5)*2.; c*=1.-smoothstep(1.-uBars,1.-uBars+2./uFrame.y,b)*step(.001,uBars); o=vec4(clamp(c,0.,1.),1.); }`
const FS_TRANS = HEAD + `uniform sampler2D uA,uB; uniform float u,uS; uniform int uType; uniform vec2 uFrame; float h(float n){ return fract(sin(n*127.1)*43758.5); }
vec4 A(vec2 p){ return texture(uA,clamp(p,0.,1.)); } vec4 B(vec2 p){ return texture(uB,clamp(p,0.,1.)); } vec2 mir(vec2 p){ return abs(mod(p+1.,2.)-1.); }
void main(){ float e=u*u*(3.-2.*u); vec4 c;
 if(uType==1) c=mix(A(v),B(v),e);
 else if(uType==2){ float k=abs(u*2.-1.); c=(u<.5?A(v):B(v))*smoothstep(0.,.9,k); c.a=1.; }
 else if(uType==3){ float k=1.-abs(u*2.-1.); c=mix(u<.5?A(v):B(v),vec4(1),k*k*.96); }
 else if(uType==4){ c=v.x<1.-e?A(v+vec2(e*.35,0)):B(vec2(v.x-(1.-e),v.y)); c.rgb*=v.x<1.-e?1.-.4*e:1.; }
 else if(uType==5){ c=v.y<1.-e?A(v+vec2(0,e)):B(vec2(v.x,v.y-(1.-e))); }
 else if(uType==6){ vec4 s=vec4(0); for(int i=0;i<10;i++){ float k=float(i)/10.*.12*sin(u*3.1416); vec2 a=(v-.5)/(1.+e*1.1+k)+.5,b=(v-.5)/(.55+.45*e+k)+.5; s+=mix(A(a),B(mir(b)),smoothstep(.35,.65,u)); } c=s/10.; }
 else if(uType==7){ vec4 s=vec4(0); float m=sin(u*3.1416)*.16; for(int i=0;i<14;i++){ float k=(float(i)/13.-.5)*m; s+=mix(A(mir(v+vec2(e*1.2+k,0))),B(mir(v+vec2((e-1.)*1.2+k,0))),step(.5,u)); } c=s/14.; }
 else if(uType==8){ float w=smoothstep(-.02,.02,(v.x+v.y*.25)-(1.25-e*1.3)); c=mix(A(v),B(v),w); }
 else if(uType==9){ float k=sin(u*3.1416); float b=floor(v.y*18.); float x=(h(b+floor(u*9.)*7.+uS)-.5)*.22*k*step(.45,h(b*3.+floor(u*9.))); vec2 p=v+vec2(x,0),q=vec2(.014*k,0); c=u<.5?vec4(A(p+q).r,A(p).g,A(p-q).b,1.):vec4(B(p+q).r,B(p).g,B(p-q).b,1.); }
 else { float a=(u<.5?e*2.:(e-1.)*2.)*1.2; float z=1.+sin(u*3.1416)*.6; vec4 s=vec4(0); for(int i=0;i<8;i++){ float r=a+(float(i)/8.-.5)*.22*sin(u*3.1416); vec2 p=(v-.5)*uFrame; p=vec2(cos(r)*p.x-sin(r)*p.y,sin(r)*p.x+cos(r)*p.y)/uFrame/z+.5; s+=u<.5?A(mir(p)):B(mir(p)); } c=s/8.; }
 o=c; }`
const FS_BEHIND = HEAD + `uniform sampler2D uA,uB,uM; void main(){ o=mix(texture(uB,v),texture(uA,v),texture(uM,v).r); }`
const BL: BlendId[] = ['normal', 'screen', 'multiply', 'overlay', 'soft', 'lighten', 'darken', 'add', 'difference']
const TR: TransId[] = ['none', 'fade', 'black', 'white', 'slide', 'push', 'zoom', 'whip', 'wipe', 'glitch', 'spin']
const MK: MaskShape[] = ['none', 'circle', 'rect', 'heart', 'linear', 'mirror']
const hex = (h: string): [number, number, number] => { const n = parseInt(h.slice(1, 7), 16) || 0; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255] }
export interface Draw {
  tex: WebGLTexture; iw: number; ih: number; x: number; y: number; w: number; h: number; rot: number; opacity: number; flip?: boolean; quarter?: number; crop?: [number, number, number, number]; blend?: BlendId
  seg?: WebGLTexture | null; segMode?: number; segAmt?: number; bgCol?: string; bgImg?: WebGLTexture; bgAR?: number; blur?: WebGLTexture
  key?: { color: string; sim: number; smooth: number }; mask?: { shape: MaskShape; size: number; feather: number; invert: boolean; x: number; y: number }
  grade?: { fix: Adj; adj: Adj; lut: WebGLTexture | null; lutN: number; lutAmt: number }; maskOnly?: boolean
}
interface FB { f: WebGLFramebuffer; t: WebGLTexture; w: number; h: number }
type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> }
export class GL {
  gl: WebGL2RenderingContext; w = 0; h = 0; lost = false; private pr: Record<string, Prog> = {}; private pool: Record<string, FB> = {}; private luts = new Map<string, { t: WebGLTexture; n: number }>(); private texs = new Map<string, { t: WebGLTexture; w: number; h: number; ver: unknown }>(); private white: WebGLTexture; private lut0: WebGLTexture; acc = 'a0'
  constructor(public canvas: HTMLCanvasElement | OffscreenCanvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }) as WebGL2RenderingContext | null; if (!gl) throw new Error('WebGL2 is not available'); this.gl = gl
    canvas.addEventListener('webglcontextlost', (e: Event) => { e.preventDefault(); this.lost = true }); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    for (const [k, f] of Object.entries({ layer: FS_LAYER, blur: FS_BLUR, copy: FS_COPY, bright: FS_BRIGHT, post: FS_POST, trans: FS_TRANS, behind: FS_BEHIND })) this.pr[k] = this.prog(f)
    this.white = this.solid([255, 255, 255, 255]); this.lut0 = this.lutTex(bake(c => c, 2), 2)
  }
  private prog(fs: string): Prog { const gl = this.gl, p = gl.createProgram()!; for (const [ty, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(ty)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('shader: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s) } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); const u: Prog['u'] = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) ?? 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name] = gl.getUniformLocation(p, a.name)! } return { p, u } }
  private params(t: number, f: number) { const gl = this.gl; gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (t === gl.TEXTURE_3D) gl.texParameteri(t, gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE) }
  private solid(c: number[]) { const gl = this.gl, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(c)); this.params(gl.TEXTURE_2D, gl.LINEAR); return t }
  private lutTex(d: Uint8Array, n: number) { const gl = this.gl, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); this.params(gl.TEXTURE_3D, gl.LINEAR); return t }
  addLut(id: string, d: Uint8Array, n: number) { if (!this.luts.has(id)) this.luts.set(id, { t: this.lutTex(d, n), n }) }
  hasLut(id: string) { return this.luts.has(id) || !!lutById(id) }
  lut(id: string) { let l = this.luts.get(id); if (l) return l; const b = lutById(id); if (!b) return null; l = { t: this.lutTex(bake(b.f), LN), n: LN }; this.luts.set(id, l); return l }
  fb(k: string, w: number, h: number): FB { let b = this.pool[k]; const gl = this.gl; if (b && b.w === w && b.h === h) return b; if (b) { gl.deleteFramebuffer(b.f); gl.deleteTexture(b.t) } const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.params(gl.TEXTURE_2D, gl.LINEAR); const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return this.pool[k] = { f, t, w, h } }
  /** upload a picture; `ver` lets still pictures skip the upload */
  tex(key: string, src: Src | { data: Float32Array; w: number; h: number }, w: number, h: number, ver?: unknown) {
    const gl = this.gl; let e = this.texs.get(key); if (e && ver !== undefined && e.ver === ver) return e.t; const fresh = !e || e.w !== w || e.h !== h; if (!e) this.texs.set(key, e = { t: gl.createTexture()!, w, h, ver })
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, e.t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    if ('data' in src && src.data instanceof Float32Array) { const u = new Uint8Array(src.data.length); for (let i = 0; i < u.length; i++) u[i] = src.data[i] * 255; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, u); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4) }
    else { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); if (fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src as TexImageSource); else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src as TexImageSource) }
    this.params(gl.TEXTURE_2D, gl.LINEAR); e.w = w; e.h = h; e.ver = ver; return e.t
  }
  dropTex(live: Set<string>) { for (const [k, e] of this.texs) if (!live.has(k)) { this.gl.deleteTexture(e.t); this.texs.delete(k) } }
  private run(name: string, to: FB | null, tx: Record<string, WebGLTexture>, set: (u: Prog['u'], gl: WebGL2RenderingContext) => void) { const gl = this.gl, P = this.pr[name]; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : this.canvas.width, to ? to.h : this.canvas.height); gl.disable(gl.BLEND); gl.useProgram(P.p); let i = 0; for (const [k, t] of Object.entries(tx)) if (P.u[k]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k === 'uLut' ? gl.TEXTURE_3D : gl.TEXTURE_2D, t); gl.uniform1i(P.u[k], i++) } set(P.u, gl); gl.drawArrays(gl.TRIANGLES, 0, 3) }
  size(w: number, h: number) { if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h } this.w = w; this.h = h }
  clear(k: string, col: string) { const b = this.fb(k, this.w, this.h), gl = this.gl, c = hex(col); gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.clearColor(c[0], c[1], c[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); return b }
  /** soft copy of a picture (about 1/8 size) */
  blurred(key: string, tex: WebGLTexture, w: number, h: number, amt: number) { const k = Math.min(1, 220 / Math.max(w, h)), bw = Math.max(8, Math.round(w * k)), bh = Math.max(8, Math.round(h * k)); const a = this.fb('bl1', bw, bh), b = this.fb(key, bw, bh); this.run('copy', b, { uTex: tex }, (u, g) => g.uniform1f(u.uFlipY, 0)); const n = 1 + Math.round(amt * 3); for (let i = 0; i < n; i++) { const r = 1 + i * 1.1; this.run('blur', a, { uTex: b.t }, (u, g) => g.uniform2f(u.uDir, r / bw, 0)); this.run('blur', b, { uTex: a.t }, (u, g) => g.uniform2f(u.uDir, 0, r / bh)) } return b.t }
  /** draws a layer onto buffer `k`; the result is again called `k` */
  draw(k: string, d: Draw) {
    const back = this.fb(k, this.w, this.h), out = this.fb('tmp', this.w, this.h), g0 = d.grade, z: Adj = { brightness: 0, contrast: 0, saturation: 0, temperature: 0, tint: 0 }
    this.run('layer', out, { uTex: d.tex, uBack: back.t, uSeg: d.seg ?? this.white, uBlur: d.blur ?? this.white, uBgImg: d.bgImg ?? this.white, uLut: g0?.lut ?? this.lut0 }, (u, g) => {
      g.uniform2f(u.uFrame, this.w, this.h); g.uniform2f(u.uPos, d.x, d.y); g.uniform2f(u.uSize, Math.max(1, d.w), Math.max(1, d.h)); g.uniform1f(u.uRot, d.rot); g.uniform1f(u.uOp, d.opacity); g.uniform1f(u.uFlip, d.flip ? 1 : 0); g.uniform4f(u.uCrop, ...(d.crop ?? [0, 0, 0, 0])); g.uniform1i(u.uQuarter, d.quarter ?? 0); g.uniform1i(u.uBlend, BL.indexOf(d.blend ?? 'normal')); g.uniform1i(u.uSegMode, d.segMode ?? 0); g.uniform1f(u.uSegAmt, d.segAmt ?? 1); g.uniform1i(u.uOut, d.maskOnly ? 1 : 0)
      g.uniform3f(u.uBgCol, ...hex(d.bgCol ?? '#000000')); const ar = d.w / d.h, ba = d.bgAR ?? 1; g.uniform2f(u.uBgScale, ba > ar ? ar / ba : 1, ba > ar ? 1 : ba / ar)
      g.uniform4f(u.uKeyP, d.key ? 1 : 0, d.key?.sim ?? 0, d.key?.smooth ?? 0, 0); g.uniform3f(u.uKey, ...hex(d.key?.color ?? '#00ff00')); g.uniform1i(u.uMask, MK.indexOf(d.mask?.shape ?? 'none')); g.uniform4f(u.uMaskP, d.mask?.size ?? 1, d.mask?.feather ?? 0, 0, 0); g.uniform2f(u.uMaskC, d.mask?.x ?? 0, d.mask?.y ?? 0); g.uniform1f(u.uMaskInv, d.mask?.invert ? 1 : 0)
      g.uniform1i(u.uGrade, g0 ? 1 : 0); const f = g0?.fix ?? z, a = g0?.adj ?? z; g.uniform4f(u.uFix, f.brightness, f.contrast, f.saturation, f.temperature); g.uniform1f(u.uFixTint, f.tint); g.uniform1f(u.uEv, a.brightness); g.uniform1f(u.uCon, a.contrast); g.uniform1f(u.uSat, a.saturation); g.uniform1f(u.uTemp, a.temperature); g.uniform1f(u.uTint, a.tint); g.uniform1f(u.uLutAmt, g0?.lut ? g0.lutAmt : 0); g.uniform1f(u.uLutN, g0?.lutN || 2)
    }); this.pool.tmp = back; this.pool[k] = out
  }
  mix(a: string, b: string, to: string, type: TransId, u0: number, seed: number) { const A = this.fb(a, this.w, this.h), B = this.fb(b, this.w, this.h), T = this.fb('tmp', this.w, this.h), old = this.fb(to, this.w, this.h); this.run('trans', T, { uA: A.t, uB: B.t }, (u, g) => { g.uniform1f(u.u, u0); g.uniform1i(u.uType, TR.indexOf(type)); g.uniform1f(u.uS, seed); g.uniform2f(u.uFrame, this.w, this.h) }); this.pool.tmp = old; this.pool[to] = T }
  copy(a: string, b: string) { this.run('copy', this.fb(b, this.w, this.h), { uTex: this.fb(a, this.w, this.h).t }, (u, g) => g.uniform1f(u.uFlipY, 0)) }
  behind(person: string, text: string, mask: string, to: string) { const T = this.fb('tmp', this.w, this.h), old = this.fb(to, this.w, this.h); this.run('behind', T, { uA: this.fb(person, this.w, this.h).t, uB: this.fb(text, this.w, this.h).t, uM: this.fb(mask, this.w, this.h).t }, () => { }); this.pool.tmp = old; this.pool[to] = T }
  post(k: string, glow: number, vig: number, grain: number, bars: number, t: number) {
    const src = this.fb(k, this.w, this.h); let gt = this.white; if (glow > 0) { const q = this.fb('br', Math.max(8, this.w >> 2), Math.max(8, this.h >> 2)); this.run('bright', q, { uTex: src.t }, () => { }); gt = this.blurred('glow', q.t, q.w, q.h, 1) }
    const T = this.fb('tmp', this.w, this.h); this.run('post', T, { uTex: src.t, uGlowT: gt }, (u, g) => { g.uniform1f(u.uGlow, glow > 0 ? glow : 0); g.uniform1f(u.uVig, vig); g.uniform1f(u.uGrain, grain); g.uniform1f(u.uBars, bars); g.uniform1f(u.uT, (Math.floor(t * 24) % 97) / 97); g.uniform2f(u.uFrame, this.w, this.h) }); this.pool.tmp = src; this.pool[k] = T
  }
  show(k: string) { this.run('copy', null, { uTex: this.fb(k, this.w, this.h).t }, (u, g) => g.uniform1f(u.uFlipY, 1)) }
  destroy() { const e = this.gl.getExtension('WEBGL_lose_context'); this.texs.clear(); this.luts.clear(); this.pool = {}; e?.loseContext() }
}
