// One material for the whole watch, lit by a studio that exists only as mathematics:
// rectangular softboxes at real positions, so flat steel gets gradients the way it does in front of a camera.
// Occlusion and shadows come from a height map drawn from the key light's side.
import {
  AddEquation,
  CustomBlending,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  NoBlending,
  OneFactor,
  OneMinusSrcAlphaFactor,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
} from 'three';

const N = 256,
  px = new Uint8Array(N * N * 4);
{
  let s = 7;
  for (let i = 0; i < px.length; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    px[i] = (s >> 16) & 255;
  }
}
export const noise = new DataTexture(px, N, N, RGBAFormat);
noise.wrapS = noise.wrapT = RepeatWrapping;
noise.magFilter = LinearFilter;
noise.minFilter = LinearMipmapLinearFilter;
noise.generateMipmaps = true;
noise.anisotropy = 8;
noise.needsUpdate = true;

// softboxes: centre, half width, half height, intensity. Each one faces the watch.
const BOXES = [
  { c: [-34, 84, 62], w: 52, h: 26, i: 2.7 }, // overhead key
  { c: [92, 14, 44], w: 9, h: 62, i: 3.4 }, // tall strip, right
  { c: [-96, 4, 40], w: 24, h: 62, i: 2.0, t: [0.95, 0.98, 1] }, // tall strip, left
  { c: [10, -22, 150], w: 95, h: 42, i: 0.42, t: [0.95, 0.98, 1] }, // big weak fill behind the camera
  { c: [20, 78, -62], w: 70, h: 22, i: 2.4 }, // back light
  { c: [-10, -90, 40], w: 60, h: 14, i: 0.7 }, // low bounce card
  { c: [-100, 26, -52], w: 34, h: 40, i: 1.7, t: [0.96, 0.985, 1] }, // left and behind: lights the faces of the opened movement
];
const L = BOXES.map((b) => {
  const c = new Vector3(...b.c),
    n = c.clone().negate().normalize(),
    u = new Vector3(0, 1, 0).cross(n).normalize(),
    v = n.clone().cross(u);
  return { c, n, u: u.divideScalar(1), v, d: new Vector3(b.w, b.h, b.i) };
});

export const U = {
  uLC: { value: L.map((l) => l.c) },
  uLN: { value: L.map((l) => l.n) },
  uLU: { value: L.map((l) => l.u) },
  uLV: { value: L.map((l) => l.v) },
  uLD: { value: L.map((l) => l.d) },
  uLT: { value: BOXES.map((b) => new Vector3(...(b.t || [1, 0.985, 0.955]))) },
  uGain: { value: [1, 1, 1, 1, 1, 1, 1] },
  uBase: { value: new Vector3(1, 1, 1) },
  uExp: { value: 1.22 },
  uHeight: { value: null },
  uHM: { value: new Matrix4() },
  uKey: { value: new Vector3(-0.3, 0.5, 1).normalize() },
  uTexel: { value: 0.03 },
  uShade: { value: 1 },
  uNoise: { value: noise },
  uTwist: { value: 0 },
  uRise: { value: new Vector4(0, 0, 0, 0) },
};

export const LIGHT = /* glsl */ `
#define NL 7
uniform vec3 uLC[NL], uLN[NL], uLU[NL], uLV[NL], uLD[NL]; uniform float uGain[NL]; uniform vec3 uLT[NL]; uniform vec3 uBase, uKey; uniform float uExp, uTexel, uShade;
uniform sampler2D uHeight, uNoise; uniform mat4 uHM;
float sg(float x){ return x/sqrt(1.+x*x); }
// blurred view of the studio from P along R. w: cone width of the reflection
vec3 studio(vec3 P, vec3 R, float w){
  float y=R.y*.62+R.z*.38;
  vec3 c=mix(vec3(.035,.039,.045),vec3(.53,.555,.585),smoothstep(-.75-w,.95+w,y))*uBase;
  for(int i=0;i<NL;i++){
    float dn=-dot(R,uLN[i]); if(dn<.02) continue;
    vec3 q=uLC[i]-P; float t=-dot(q,uLN[i])/dn; if(t<=0.) continue;
    vec3 h=R*t-q; float s=1./(w*t+2.2), x=dot(h,uLU[i]), z=dot(h,uLV[i]);
    float a=(sg((x+uLD[i].x)*s)-sg((x-uLD[i].x)*s))*(sg((z+uLD[i].y)*s)-sg((z-uLD[i].y)*s))*.25;
    // softboxes are never even: brighter towards the lamp
    a*=.82+.36*clamp(.5-z/(uLD[i].y*2.),0.,1.);
    c+=uLT[i]*uLD[i].z*uGain[i]*a*smoothstep(.02,.2,dn);
  }
  return c;
}
float high(vec2 u, float l){ vec2 s=textureLod(uHeight,u,l).xy; return s.y>.35?s.x/s.y:-500.; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
// x: openness to the sky above the surface, y: key light visibility
vec2 shade(vec3 P, vec3 Nw){
  vec4 h=uHM*vec4(P+Nw*.05,1.); vec2 uv=h.xy; float z=h.z;
  if(uShade<.5||uv.x<.0||uv.y<.0||uv.x>1.||uv.y>1.) return vec2(1.);
  float rot=ign(gl_FragCoord.xy)*6.2832, occ=0., bl=0., bn=.001;
  for(int i=0;i<12;i++){ float f=(float(i)+.5)/12., r=mix(.12,2.8,f), a=float(i)*2.39996+rot; float d=high(uv+vec2(cos(a),sin(a))*r*uTexel,clamp(1.+f*2.6,0.,3.4))-z-.05;
    if(d>0.){ float e=d/sqrt(d*d+r*r); occ+=e*(1.-smoothstep(3.,16.,d)*.75)*(1.1-.45*f); bl+=d; bn+=1.; } }
  occ/=10.3; bl/=bn; float rr=clamp(bl*.16,.05,2.2), sh=0.;
  for(int i=0;i<13;i++){ float f=sqrt((float(i)+.5)/13.), a=float(i)*2.39996+rot*1.7; float d=high(uv+vec2(cos(a),sin(a))*rr*f*uTexel,clamp(.6+rr*1.4,0.,3.))-z; sh+=smoothstep(.03,.12+rr*.1,d); }
  return vec2(clamp(1.-occ,0.,1.),1.-sh/13.);
}
vec3 develop(vec3 c){ c*=uExp; vec3 x=max(c,0.); // gentle shoulder: linear to mid grey, whites roll off
  x=x*(1.+x*.16)/(1.+x*.78)*1.16; return clamp(x,0.,1.); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }
`;

const VERT = /* glsl */ `
attribute float aFin; attribute float aK; attribute vec4 aSpr;
uniform float uTwist; uniform vec4 uRise;
varying vec3 vP, vN, vO, vON; varying float vF, vK; varying vec2 vE; varying mat3 vM;
#ifdef ENGRAVE
uniform vec4 uER; uniform vec2 uEC;
#endif
${/* the two small deformations: a breathing hairspring and the index lines that rise out of their ring */ ''}
vec3 bend(vec3 p){
#ifdef SPRING
  float a=uTwist*(1.-aSpr.x); a*=.55; float c=cos(a), s=sin(a); p.xy=mat2(c,s,-s,c)*p.xy;
#endif
#ifdef RISE
  float k=aK-1.; float up=max(smoothstep(k-1.5,k+.5,uRise.x),uRise.z); p.z+=up*uRise.y;
#endif
  return p; }
void main(){ vec3 p=bend(position); vO=p; vON=normal; vF=aFin; vK=0.;
#ifdef RISE
  vK=max(smoothstep(aK-2.5,aK-.5,uRise.x),uRise.z);
#endif
#ifdef ENGRAVE
  vec2 q=p.xy-uER.xy; vE=vec2(q.x*uEC.x+q.y*uEC.y,-q.x*uEC.y+q.y*uEC.x)/uER.zw+.5;
#endif
  vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vM=mat3(modelMatrix); vN=vM*normal; gl_Position=projectionMatrix*viewMatrix*w; }
`;

const FRAG = /* glsl */ `
precision highp float;
${LIGHT}
uniform vec3 uF0, uDiff; uniform float uRough, uAniso, uGrain, uScale, uMetal, uEdge, uAlpha; uniform vec2 uCen; uniform float uDepth;
#ifdef MAP
uniform sampler2D uMap; uniform vec4 uMapR;
#endif
#ifdef ENGRAVE
uniform sampler2D uEng; uniform float uCut, uFlip;
#endif
#ifdef DIAL
uniform vec4 uGap; uniform vec4 uGap2;
#endif
varying vec3 vP, vN, vO, vON; varying float vF, vK; varying vec2 vE; varying mat3 vM;
float grain(float x, float y){ return texture2D(uNoise,vec2(x,y)).r-.5; }
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
  vec3 No=normalize(vON); float fin=floor(vF+.5), rough=uRough, aniso=0., tone=1.; vec3 T=vec3(1.,0.,0.); vec3 dN=vec3(0.); vec3 F0=uF0, diff=uDiff;
  vec2 p=vO.xy-uCen;
  bool face=fin<.5;
#ifdef EVERY
  face=true;
#endif
  if(face){
#if FIN==1 // sunray: brushed outward from the centre
    float r=length(p), a=atan(p.y,p.x); T=vec3(p/max(r,.01),0.); aniso=uAniso; float g=grain(a*uScale,r*.004)+.5*grain(a*uScale*2.7,r*.003+.3); tone+=g*uGrain;
#elif FIN==2 // turned: circular grain
    float r=length(p); T=vec3(-p.y,p.x,0.)/max(r,.01); aniso=uAniso; float g=grain(r*uScale,.2)+.6*grain(r*uScale*2.3,atan(p.y,p.x)*.02); tone+=g*uGrain;
#elif FIN==3 // river stripes: shallow scallops ground side by side
    float c=cos(uCen.x), s=sin(uCen.x); vec2 q=mat2(c,-s,s,c)*vO.xy; float x=q.x/uScale, k=fract(x)-.5, fw=fwidth(x); float e=smoothstep(.5,.5-fw*1.5-.02,abs(k)); dN=vec3(c,s,0.)*k*uDepth*e; dN=vec3(c*k*uDepth*e,s*k*uDepth*e,0.);
    vec2 u=vec2(k*uScale, q.y); float R0=uScale*.9; T=normalize(vec3(c,s,0.)*sqrt(max(.05,1.-k*k*2.6))+vec3(-s,c,0.)*k*1.6); aniso=uAniso; tone+=(grain((q.y+sqrt(max(0.,R0*R0-u.x*u.x)))*1.9,floor(x)*.37)+.5*grain(q.y*4.1+k*.6,k*.02))*uGrain; tone*=mix(.86,1.,e);
#elif FIN==4 // perlage: overlapping spotted circles
    vec2 g=p/uScale; vec2 best=vec2(0.); float bi=-1e9; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 id=floor(g)+vec2(i,j); float od=mod(id.y,2.)*.5; vec2 cc=vec2(id.x+od+.5,id.y+.5); vec2 d=g-cc; float o=id.y*100.+id.x; if(dot(d,d)<.62&&o>bi){ bi=o; best=d; } }
    float r=length(best); T=vec3(-best.y,best.x,0.)/max(r,.02); aniso=uAniso; tone+=grain(r*.9,bi*.013)*uGrain-.22*smoothstep(.62,.787,r);
#elif FIN==5 // bead blasted
    vec4 a=texture2D(uNoise,p*.9*uScale), b=texture2D(uNoise,p*.33*uScale+.4); dN=vec3((a.xy-.5)*.7+(b.xy-.5)*.5,0.)*uGrain;
#elif FIN==6 // straight brushing
    float c=cos(uCen.x), s=sin(uCen.x); vec2 q=mat2(c,-s,s,c)*vO.xy; T=vec3(-s,c,0.); aniso=uAniso; tone+=(grain(q.x*uScale,q.y*.006)+.6*grain(q.x*uScale*2.7,q.y*.01+.4))*uGrain;
#elif FIN==7 // leather
    vec3 a=texture2D(uNoise,vO.xy*.085).rgb+texture2D(uNoise,vO.xy*.19+.3).rgb*.7+texture2D(uNoise,vO.xy*.5).rgb*.4-1.05; dN=vec3(a.xy*uGrain,0.); tone+=a.z*.16;
#endif
#ifdef PANEL // a flat frosted field milled into the stripes, with a thin polished border
    { vec2 q=abs(vE-.5)-vec2(.5)+.02; float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.05, f=max(fwidth(d),.002); float in0=1.-smoothstep(-f,f,d); if(in0>0.){ dN*=1.-in0; aniso*=1.-in0*.75; rough=mix(rough,.27,in0); tone=mix(tone,1.+(texture2D(uNoise,p*2.1).r-.5)*.05,in0); } float b=1.-smoothstep(.012,.012+f,abs(d)); tone*=1.-.35*b; }
#endif
  } else { rough=fin<1.5?uEdge:max(uEdge,.2); if(fin>1.5) tone=.86; }
#ifdef MAP
  if(face){ vec2 uv=(vO.xy-uMapR.xy)/uMapR.zw+.5; vec4 m=texture2D(uMap,uv); F0=mix(F0,m.rgb*.12,m.a); diff=mix(diff,m.rgb,m.a); rough=mix(rough,.34,m.a); aniso*=1.-m.a; }
#endif
#ifdef ENGRAVE
  float cutv=0.;
  if(face&&vON.z*uFlip>0.&&vE.x>0.&&vE.x<1.&&vE.y>0.&&vE.y<1.){ vec2 tx=vec2(1.)/vec2(textureSize(uEng,0)); vec2 fw=max(fwidth(vE)*.7,tx*1.1); cutv=texture2D(uEng,vE).r; float gx=texture2D(uEng,vE+vec2(fw.x,0.)).r-texture2D(uEng,vE-vec2(fw.x,0.)).r, gy=texture2D(uEng,vE+vec2(0.,fw.y)).r-texture2D(uEng,vE-vec2(0.,fw.y)).r; dN+=vec3(gx,gy,0.)*.55*uCut; tone*=1.-cutv*.86*uCut; rough=mix(rough,.32,cutv); aniso*=1.-cutv; }
#endif
  if(dN!=vec3(0.)) N=normalize(N+normalize(vM[0])*dN.x+normalize(vM[1])*dN.y+normalize(vM[2])*dN.z);
  vec2 sh=shade(vP,normalize(vN)*sign(dot(vN,V)+1e-5)); float open=sh.x, key=sh.y;
  vec3 R=reflect(-V,N); float nv=clamp(dot(N,V),0.,1.); vec3 spec=vec3(0.);
  float w=rough*rough*1.7+.006;
  if(aniso>0.){ vec3 Tw=normalize(vM*T), B=normalize(cross(N,Tw)); float sum=0.; for(int i=-3;i<=3;i++){ float f=float(i)/3., g=exp(-f*f*1.8); vec3 n=normalize(N+B*f*aniso); spec+=studio(vP,reflect(-V,n),w)*g; sum+=g; } spec/=sum; }
  else spec=studio(vP,R,w);
  vec4 k=vec4(-1.,-.0275,-.572,.022)*rough+vec4(1.,.0425,1.04,-.04); float a004=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; vec2 ab=vec2(-1.04,1.04)*a004+k.zw;
  // steel surrounded by steel: what is hidden from the lights reflects its darker neighbours
  float so=mix(1.,open*open*.35+open*.65,.94)*mix(.44,1.,key);
  vec3 c=spec*(F0*ab.x+ab.y*mix(.3,1.,uMetal))*tone*mix(.10,1.,so);
  if(uMetal<.99){ vec3 d=studio(vP,normalize(N*1.2+V*.15),.9); c+=diff*d*tone*open*mix(.42,1.,key)*1.05; }
#ifdef DIAL
  c*=1.28; { float r=length(vO.xy), a=atan(vO.x,vO.y); a=a<0.?a+6.28319:a; float aa=.05/max(r,.5); float g=smoothstep(uGap.x-aa,uGap.x+aa,a)*(1.-smoothstep(uGap.y-aa,uGap.y+aa,a))*uGap.z*smoothstep(uGap2.x-.04,uGap2.x+.04,r)*(1.-smoothstep(uGap2.y-.04,uGap2.y+.04,r)); c=mix(c,c*uGap.w+vec3(uGap2.z),g); }
#endif
#ifdef RISE
  c*=mix(.20,1.6,vK);
#endif
  gl_FragColor=vec4(srgb(develop(c)),1.);
}`;

const RUBY = /* glsl */ `
precision highp float; ${LIGHT}
varying vec3 vP, vN, vO, vON; varying float vF, vK; varying vec2 vE; varying mat3 vM;
void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.);
  vec3 ax=normalize(vM[2]); if(dot(ax,V)<0.) ax=-ax;
  vec3 I=refract(-V,N,1./1.77), J=reflect(I,ax), K=normalize(J+N*.35), K2=normalize(reflect(I,normalize(ax+N*.5)));
  float open=mix(.55,1.,shade(vP,N).x);
  vec3 kt=uKey-ax*dot(uKey,ax), nt=N-ax*dot(N,ax); float cres=pow(clamp(dot(nt,-normalize(kt)),0.,1.),1.6), dim=length(vO.xy)*step(.45,dot(N,ax));
  vec3 body=vec3(1.15,.055,.05)*cres*.62*(.12+.88*dot(uBase,vec3(.333)))+vec3(.40,.002,.012)*(studio(vP,K,.10)*.85+studio(vP,K2,.05)*.55+.10*uBase)+vec3(.8,.02,.03)*pow(1.-nv,2.5)*.22*uBase;
  float f=.077+.923*pow(1.-nv,5.); vec3 c=body*open*(1.-f)*(dim>0.?mix(.45,1.,smoothstep(.13,.21,dim)):1.)+studio(vP,reflect(-V,N),.008)*f*1.15;
  gl_FragColor=vec4(srgb(develop(c)),1.); }`;

const GLASS = /* glsl */ `
precision highp float; ${LIGHT}
uniform float uAlpha; varying vec3 vP, vN, vO, vON; varying float vF, vK; varying vec2 vE; varying mat3 vM;
void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N; float nv=clamp(dot(N,V),0.,1.), f=.022+.9*pow(1.-nv,5.); if(vF>.5) f=max(f,.16);
  vec3 c=max(studio(vP,reflect(-V,N),.012)-.95,0.)*f; float a=min(.5,f*.55)*uAlpha; gl_FragColor=vec4(develop(c)*.8*uAlpha,a); }`;

const base = (o) => ({ uCen: { value: new Vector2() }, uDepth: { value: 0.5 }, uAlpha: { value: 1 }, ...o });
/** finish names map to FIN in the shader */
const FINISH = { polish: 0, sunray: 1, turned: 2, stripes: 3, perlage: 4, blast: 5, brushed: 6, leather: 7 };
export function metal({
  f0 = [0.8, 0.81, 0.825],
  diff = [0, 0, 0],
  rough = 0.2,
  finish = 'polish',
  aniso = 0.3,
  grain = 0.3,
  scale = 1,
  depth = 0.35,
  center = [0, 0],
  edge = 0.07,
  metalness = 1,
  map,
  mapRect,
  engrave,
  dial,
  every,
  rise,
  spring,
} = {}) {
  const u = {
      ...U,
      ...base({
        uF0: { value: new Vector3(...f0) },
        uDiff: { value: new Vector3(...diff) },
        uRough: { value: rough },
        uAniso: { value: aniso },
        uGrain: { value: grain },
        uScale: { value: scale },
        uMetal: { value: metalness },
        uEdge: { value: edge },
        uCen: { value: new Vector2(...center) },
        uDepth: { value: depth },
      }),
    },
    defines = { FIN: FINISH[finish] };
  if (map) {
    defines.MAP = 1;
    u.uMap = { value: map };
    u.uMapR = { value: new Vector4(...mapRect) };
  }
  if (engrave) {
    defines.ENGRAVE = 1;
    u.uEng = { value: engrave.map };
    u.uFlip = { value: engrave.flip ? -1 : 1 };
    u.uCut = { value: engrave.cut ?? 1 };
    u.uER = { value: new Vector4(...engrave.rect) };
    u.uEC = { value: new Vector2(Math.cos(engrave.rot ?? 0), Math.sin(engrave.rot ?? 0)) };
    if (engrave.flip) u.uER.value.z *= -1;
    if (engrave.panel) defines.PANEL = 1;
  }
  if (dial) {
    defines.DIAL = 1;
    u.uGap = { value: new Vector4(0, 0, 0, 1) };
    u.uGap2 = { value: new Vector4(0, 20, 0, 0) };
  }
  if (every) defines.EVERY = 1;
  if (rise) defines.RISE = 1;
  if (spring) defines.SPRING = 1;
  return new ShaderMaterial({ uniforms: u, defines, vertexShader: VERT, fragmentShader: FRAG });
}
export const ruby = () => new ShaderMaterial({ uniforms: { ...U }, vertexShader: VERT, fragmentShader: RUBY });
export const glass = () =>
  new ShaderMaterial({
    uniforms: { ...U, uAlpha: { value: 1 } },
    vertexShader: VERT,
    fragmentShader: GLASS,
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
/** height along the key light; g is coverage, used for the soft shadow on the backdrop */
export const heightMaterial = new ShaderMaterial({
  uniforms: { uHM: U.uHM, uRise: U.uRise },
  blending: NoBlending,
  side: 2,
  vertexShader:
    'attribute float aK; uniform vec4 uRise; varying float h; uniform mat4 uHM; void main(){ vec3 p=position; if(aK>.5) p.z+=max(smoothstep(aK-2.5,aK-.5,uRise.x),uRise.z)*uRise.y; vec4 w=modelMatrix*vec4(p,1.); h=(uHM*w).z; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: 'varying float h; void main(){ gl_FragColor=vec4(h,1.,0.,1.); }',
});
