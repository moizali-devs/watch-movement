// Renderer and passes: height map, picture, loupe, then depth of field and print.
import {
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NearestFilter,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  LinearSRGBColorSpace,
  NoBlending,
} from 'three';
import { heightMaterial, LIGHT, U } from './material.js';

const quadVert = 'varying vec2 uv0; void main(){ uv0=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
export function stage(canvas) {
  const r = new WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    depth: false,
    stencil: false,
    alpha: false,
  });
  r.toneMapping = NoToneMapping;
  r.outputColorSpace = LinearSRGBColorSpace;
  r.info.autoReset = false;
  r.setClearColor(0x000000, 1);
  const scene = new Scene(),
    camera = new PerspectiveCamera(24, 1, 8, 420);
  scene.matrixWorldAutoUpdate = false;

  // seamless paper behind the watch, catching its soft shadow
  const back = new ShaderMaterial({
    depthWrite: false,
    uniforms: {
      ...U,
      uTop: { value: new Color() },
      uLow: { value: new Color() },
      uHot: { value: new Vector3(0.5, 0.6, 1) },
      uRes: { value: new Vector2() },
      uFall: { value: 0.5 },
      tC: { value: null },
    },
    vertexShader:
      'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
    fragmentShader: `precision highp float; ${LIGHT} varying vec3 w; uniform vec3 uTop,uLow,uHot; uniform vec2 uRes; uniform float uFall; uniform sampler2D tC;
      void main(){ vec2 s=gl_FragCoord.xy/uRes; float g=length((s-uHot.xy)*vec2(uRes.x/uRes.y,1.)); vec3 c=mix(uTop,uLow,smoothstep(.0,1.25,g)); vec3 h=(uHM*vec4(w,1.)).xyz; float o=0.;
      o=texture2D(tC,h.xy).r; float e=smoothstep(0.,.12,min(min(h.x,1.-h.x),min(h.y,1.-h.y)));
      gl_FragColor=vec4(c*(1.-o*e*uFall),1.); }`,
  });
  const wall = new Mesh(new PlaneGeometry(1400, 900), back);
  wall.renderOrder = -10;
  wall.frustumCulled = false;
  scene.add(wall);

  const H = 2048,
    heights = new WebGLRenderTarget(H, H, {
      type: HalfFloatType,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      depthBuffer: true,
    });
  U.uHeight.value = heights.texture;
  const sun = new OrthographicCamera(-1, 1, 1, -1, 1, 400);
  sun.layers.set(1);
  const lens = new WebGLRenderTarget(768, 768, {
      samples: 4,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
    }),
    lensCam = new PerspectiveCamera();
  let pic, soft;
  const make = (w, h) => {
    pic?.dispose();
    pic?.depthTexture?.dispose();
    soft?.dispose();
    pic = new WebGLRenderTarget(w, h, { samples: 4, type: UnsignedByteType });
    pic.depthTexture = new DepthTexture(w, h, UnsignedIntType);
    pic.depthTexture.minFilter = pic.depthTexture.magFilter = NearestFilter;
    soft = new WebGLRenderTarget(w >> 1, h >> 1, { depthBuffer: false });
  };

  const post = new Scene(),
    pcam = new OrthographicCamera(-1, 1, 1, -1, 0, 1),
    quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  post.add(quad);
  const P = {
    tP: { value: null },
    tD: { value: null },
    tS: { value: null },
    uPx: { value: new Vector2() },
    uF: { value: new Vector3() },
    uNF: { value: new Vector2(8, 420) },
    uVig: { value: 0.1 },
  };
  const COC =
    'uniform sampler2D tP,tD,tS; uniform vec2 uPx,uNF; uniform vec3 uF; uniform float uVig; varying vec2 uv0; float coc(vec2 u){ float z=texture2D(tD,u).x; float d=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x)); return clamp((d-uF.x)/d*uF.y,-uF.z,uF.z); }';
  const gather = new ShaderMaterial({
    uniforms: P,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVert,
    fragmentShader: `precision highp float; ${COC}
    void main(){ float c0=coc(uv0), r0=abs(c0); vec3 s=texture2D(tP,uv0).rgb; s*=s; float w=1.; float near=0.; for(int i=0;i<26;i++){ float f=sqrt((float(i)+.6)/26.), a=float(i)*2.39996; float R=f*uF.z; vec2 u=uv0+vec2(cos(a),sin(a))*R*uPx; float c=coc(u); float q=c>c0+.8?min(abs(c),r0):abs(c); float k=smoothstep(R-1.2,R+1.2,q); vec3 t=texture2D(tP,u).rgb; s+=t*t*k; w+=k; if(c<-1.) near+=k; } gl_FragColor=vec4(sqrt(s/w),clamp(max(smoothstep(.6,2.,r0),near/9.),0.,1.)); }`,
  });
  const print = new ShaderMaterial({
    uniforms: P,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVert,
    fragmentShader: `precision highp float; ${COC}
    float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec3 c=texture2D(tP,uv0).rgb; if(uF.y>.01){ vec4 b=vec4(0.); for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) b+=texture2D(tS,uv0+vec2(i,j)*uPx*1.7)*(i==0&&j==0?.25:i==0||j==0?.125:.0625); c=mix(c,b.rgb,b.a); } vec2 v=uv0-.5; c*=1.-uVig*dot(v,v)*1.6; c+=(n(gl_FragCoord.xy)-.5)*.013; gl_FragColor=vec4(c,1.); }`,
  });
  // coverage, blurred wide and cheaply, for the shadow on the paper
  const cov = [0, 1].map(() => new WebGLRenderTarget(192, 192, { depthBuffer: false })),
    BL = { t: { value: null }, uD: { value: new Vector2() }, uLod: { value: 0 } };
  const blur = new ShaderMaterial({
    uniforms: BL,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
    vertexShader: quadVert,
    fragmentShader:
      'uniform sampler2D t; uniform vec2 uD; uniform float uLod; varying vec2 uv0; void main(){ float s=0., w=0.; for(int i=-10;i<=10;i++){ float f=float(i)/10., g=exp(-f*f*3.2); vec4 q=textureLod(t,uv0+uD*f,uLod); s+=(uLod>0.?q.y:q.x)*g; w+=g; } gl_FragColor=vec4(s/w,0.,0.,1.); }',
  });
  const pass = (m, t) => {
    quad.material = m;
    r.setRenderTarget(t);
    r.render(post, pcam);
  };

  const up = new Vector3(0, 1, 0);
  function light(center, half) {
    // aim the height camera and publish its matrix as (u, v, millimetres along the key)
    const k = U.uKey.value;
    sun.left = sun.bottom = -half;
    sun.right = sun.top = half;
    sun.updateProjectionMatrix();
    sun.position.copy(center).addScaledVector(k, 200);
    sun.up.copy(up);
    sun.lookAt(center);
    sun.updateMatrixWorld();
    const e = sun.matrixWorldInverse.elements,
      q = 0.5 / half;
    U.uHM.value.set(
      e[0] * q,
      e[4] * q,
      e[8] * q,
      e[12] * q + 0.5,
      e[1] * q,
      e[5] * q,
      e[9] * q,
      e[13] * q + 0.5,
      e[2],
      e[6],
      e[10],
      e[14] + 200,
      0,
      0,
      0,
      1,
    );
    U.uTexel.value = q;
  }
  return {
    r,
    scene,
    camera,
    wall,
    back,
    light,
    P,
    lens,
    size(w, h, dpr) {
      r.setPixelRatio(1);
      const W = Math.round(w * dpr),
        Hh = Math.round(h * dpr);
      r.setSize(W, Hh, false);
      make(W, Hh);
      camera.aspect = w / h;
      P.uPx.value.set(1 / W, 1 / Hh);
      back.uniforms.uRes.value.set(W, Hh);
    },
    /** magnified view: the camera itself, looking only through the small window (cx, cy, half) in clip units */
    loupe(cx, cy, half, asp, hide) {
      lensCam.copy(camera, false);
      lensCam.aspect = 1;
      const w = 1000,
        h = 1000 / asp,
        s = half * h;
      lensCam.setViewOffset(w, h, (cx * 0.5 + 0.5) * w - s / 2, (0.5 - cy * 0.5) * h - s / 2, s, s);
      lensCam.projectionMatrix.copy(lensCam.projectionMatrix);
      lensCam.aspect = asp;
      lensCam.updateProjectionMatrix();
      hide.visible = false;
      back.uniforms.uRes.value.set(768, 768);
      r.setRenderTarget(lens);
      r.clear();
      r.render(scene, lensCam);
      hide.visible = true;
      back.uniforms.uRes.value.set(pic.width, pic.height);
    },
    draw(extra) {
      r.info.reset();
      wall.visible = false;
      scene.overrideMaterial = heightMaterial;
      r.setClearColor(0x000000, 0);
      r.setRenderTarget(heights);
      r.clear();
      r.render(scene, sun);
      scene.overrideMaterial = null;
      wall.visible = true;
      r.setClearColor(0x000000, 1);
      const b = 8 * U.uTexel.value;
      BL.t.value = heights.texture;
      BL.uLod.value = 3.4;
      BL.uD.value.set(b, 0);
      pass(blur, cov[0]);
      BL.t.value = cov[0].texture;
      BL.uLod.value = 0;
      BL.uD.value.set(0, b);
      pass(blur, cov[1]);
      back.uniforms.tC.value = cov[1].texture;
      extra?.();
      P.tP.value = pic.texture;
      P.tD.value = pic.depthTexture;
      P.tS.value = soft.texture;
      r.setRenderTarget(pic);
      r.clear();
      r.render(scene, camera);
      if (P.uF.value.y > 0.01) pass(gather, soft);
      pass(print, null);
    },
  };
}
