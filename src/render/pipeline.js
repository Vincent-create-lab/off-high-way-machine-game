import { PALETTE } from '../geo/palette.js';
import { QUALITY_TIERS } from '../core/quality.js';

const RN_WEATHERS = ['sunny', 'dust', 'rain'];
export const RN_QUALITY_TIERS = QUALITY_TIERS;

const RN_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const RN_NORM_VERT = [
  'varying vec3 vViewNormal;',
  'varying float vViewZ;',
  'void main(){',
  '  #include <beginnormal_vertex>',
  '  #include <defaultnormal_vertex>',
  '  #include <begin_vertex>',
  '  #include <project_vertex>',
  '  vViewNormal = normalize(transformedNormal);',
  '  vViewZ = -mvPosition.z;',
  '}'
].join('\n');
const RN_NORM_FRAG = [
  'varying vec3 vViewNormal;',
  'varying float vViewZ;',
  'void main(){',
  '  gl_FragColor = vec4(normalize(vViewNormal) * 0.5 + 0.5, clamp(vViewZ / 240.0, 0.0, 1.0));',
  '}'
].join('\n');
const RN_FRAG = [
  'uniform sampler2D tDiffuse; uniform sampler2D tNormDepth; uniform vec2 uInvRes; uniform vec3 uInk; uniform float uOutline;',
  'varying vec2 vUv;',
  'float lum(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }',
  'vec3 sampleN(vec2 off){ return texture2D(tNormDepth, vUv + off * uInvRes).rgb * 2.0 - 1.0; }',
  'float sampleD(vec2 off){ return texture2D(tNormDepth, vUv + off * uInvRes).a; }',
  'void main(){',
  '  vec4 c = texture2D(tDiffuse, vUv);',
  '  vec3 nTL = sampleN(vec2(-1.0,  1.0)), nT = sampleN(vec2(0.0,  1.0)), nTR = sampleN(vec2(1.0,  1.0));',
  '  vec3 nL  = sampleN(vec2(-1.0,  0.0)),                                 nR  = sampleN(vec2(1.0,  0.0));',
  '  vec3 nBL = sampleN(vec2(-1.0, -1.0)), nB = sampleN(vec2(0.0, -1.0)), nBR = sampleN(vec2(1.0, -1.0));',
  '  vec3 gx = (nTR + 2.0 * nR + nBR) - (nTL + 2.0 * nL + nBL);',
  '  vec3 gy = (nBL + 2.0 * nB + nBR) - (nTL + 2.0 * nT + nTR);',
  '  float normDiff = sqrt(dot(gx, gx) + dot(gy, gy)) * 0.25;',
  '  float depthC = sampleD(vec2(0.0, 0.0));',
  '  float dL = sampleD(vec2(-1.0, 0.0)), dR = sampleD(vec2(1.0, 0.0));',
  '  float dU = sampleD(vec2(0.0, 1.0)),  dD = sampleD(vec2(0.0, -1.0));',
  '  float depthLap = abs(4.0 * depthC - dL - dR - dU - dD);',
  '  float edge = smoothstep(0.18, 0.45, max(smoothstep(0.28, 0.65, normDiff), smoothstep(0.032, 0.085, depthLap))) * (1.0 - smoothstep(0.35, 0.85, depthC));',
  '  vec3 base = clamp(mix(vec3(lum(c.rgb)), c.rgb, 1.10), 0.0, 1.0);',
  '  gl_FragColor = vec4(mix(base, uInk, edge * 0.42 * uOutline), 1.0);',
  '  #include <colorspace_fragment>',
  '}'
].join('\n');

const RN_HIDE_NORM_NAMES = new Set([
  'RN_WEATHER_FX', 'ENV_SKY', 'ENV_SUN_CORE', 'ENV_SUN_HALO', 'ENV_CLOUDS', 'SITE_ACTIVE_ZONE'
]);

const rnStdCache = new WeakMap();
const rnSt = {
  mode: 'Sandbox', targetBlend: 0, blend: 0, weather: 'sunny', mounted: false, lastScene: null,
  TH: null, rt: null, normRt: null, normMat: null, prevClearCol: null, normClearCol: null,
  postScene: null, postCam: null, postMat: null, wMesh: null, wDummy: null, drops: [],
  pairs: [], sun: null, hemi: null, colWarm: null, colCool: null, colInk: null, fogTmp: null,
  calls: 0, tris: 0, perfDegraded: false, qualityTier: 'high', dpr: 1, rtW: 1280, rtH: 720,
  frameSamples: [], cooldown: 0, lastDrawNow: 0, fps: 60
};

function rnCalcTargetSize(renderer) {
  const tier = RN_QUALITY_TIERS[rnSt.qualityTier] || RN_QUALITY_TIERS.high;
  const w = Math.max(2, (typeof window !== 'undefined' ? window.innerWidth : 0) || 1280);
  const h = Math.max(2, (typeof window !== 'undefined' ? window.innerHeight : 0) || 720);
  const rawDpr = renderer?.getPixelRatio?.() || (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
  const dpr = Math.max(1, Math.min(rawDpr, tier.dprCap));
  const postScale = tier.postScale === 0.5 ? Math.SQRT1_2 : (tier.postScale || 1);
  return {
    w,
    h,
    dpr,
    rtW: Math.max(2, Math.round(w * dpr * postScale)),
    rtH: Math.max(2, Math.round(h * dpr * postScale))
  };
}

function rnInitThree(THREE, scene, renderer) {
  if (!scene || !THREE || (typeof location !== 'undefined' && new URLSearchParams(location.search).get('bucket') === '1')) return;
  if (rnSt.mounted && rnSt.lastScene === scene) return;
  if (rnSt.lastScene && rnSt.lastScene !== scene) {
    rnSt.pairs = [];
    rnSt.frameSamples = [];
    rnSt.cooldown = 0;
    rnSt.lastDrawNow = 0;
    rnSt.fps = 60;
    rnSt.sun = null;
    rnSt.hemi = null;
  }
  rnSt.mounted = true;
  rnSt.lastScene = scene;
  rnSt.TH = THREE;
  const P = window.EM?.look?.PALETTE || PALETTE;
  rnSt.colWarm = new THREE.Color(P.SKY_LOW);
  rnSt.colCool = new THREE.Color(P.SKY_TOP);
  rnSt.colInk = new THREE.Color(P.INK_BROWN);
  rnSt.fogTmp = new THREE.Color(P.SKY_LOW);
  for (const ch of scene.children) {
    if (ch.isDirectionalLight) rnSt.sun = ch;
    else if (ch.isHemisphereLight) rnSt.hemi = ch;
  }
  const sz = rnCalcTargetSize(renderer);
  rnSt.dpr = sz.dpr;
  rnSt.rtW = sz.rtW;
  rnSt.rtH = sz.rtH;
  if (typeof THREE.WebGLRenderTarget === 'function' && typeof THREE.ShaderMaterial === 'function') {
    const samples = renderer?.capabilities?.isWebGL2 ? 4 : 0;
    rnSt.rt = new THREE.WebGLRenderTarget(sz.rtW, sz.rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      samples
    });
    rnSt.normRt = new THREE.WebGLRenderTarget(sz.rtW, sz.rtH, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      samples: 0
    });
    rnSt.normMat = new THREE.ShaderMaterial({
      vertexShader: RN_NORM_VERT,
      fragmentShader: RN_NORM_FRAG
    });
    rnSt.prevClearCol = new THREE.Color();
    rnSt.normClearCol = new THREE.Color(0.5, 0.5, 1.0);
    rnSt.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    rnSt.postScene = new THREE.Scene();
    rnSt.postMat = new THREE.ShaderMaterial({
      vertexShader: RN_VERT, fragmentShader: RN_FRAG, depthTest: false, depthWrite: false,
      uniforms: {
        tDiffuse: { value: rnSt.rt.texture },
        tNormDepth: { value: rnSt.normRt.texture },
        uInvRes: { value: new THREE.Vector2(1 / sz.rtW, 1 / sz.rtH) },
        uInk: { value: rnSt.colInk },
        uOutline: { value: 1.0 }
      }
    });
    rnSt.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rnSt.postMat));
  }
  rnSt.wDummy = new THREE.Object3D();
  rnSt.wMesh = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.015, 0.015, 0.55, 4),
    new THREE.MeshBasicMaterial({ color: P.SKY_LOW, transparent: true, opacity: 0.45 }),
    160
  );
  rnSt.wMesh.name = 'RN_WEATHER_FX';
  rnSt.wMesh.frustumCulled = false;
  rnSt.wMesh.visible = false;
  rnSt.drops = Array.from({ length: 160 }, () => ({
    x: (Math.random() - 0.5) * 38,
    y: Math.random() * 14,
    z: (Math.random() - 0.5) * 38,
    spd: 12 + Math.random() * 6
  }));
  scene.add(rnSt.wMesh);
  rnScanPairs(scene, renderer);
}

function rnScanPairs(scene, renderer) {
  const THREE = rnSt.TH;
  if (!THREE || !scene) return;
  scene.traverse((o) => {
    if (!o.isMesh || !o.material || o.userData?.rnPaired) return;
    const m = o.material;
    if (m.isMeshToonMaterial) {
      let std = rnStdCache.get(m);
      if (!std) {
        std = new THREE.MeshStandardMaterial({
          color: m.color,
          vertexColors: !!m.vertexColors,
          map: m.map || null,
          transparent: !!m.transparent,
          opacity: m.opacity ?? 1,
          depthWrite: m.depthWrite !== false,
          side: m.side,
          flatShading: !!m.flatShading,
          polygonOffset: !!m.polygonOffset,
          polygonOffsetFactor: m.polygonOffsetFactor || 0,
          metalness: m.transparent ? 0.42 : 0.32,
          roughness: m.transparent ? 0.14 : 0.58
        });
        rnStdCache.set(m, std);
      }
      o.userData.rnPaired = { toon: m, std };
      rnSt.pairs.push({ mesh: o, toon: m, std, isInstanced: !!o.isInstancedMesh });
    }
  });
  if (renderer?.compile && window.EM?.camera) try { renderer.compile(scene, window.EM.camera); } catch (_) {}
}

function rnSetMode(mode) {
  rnSt.mode = mode === 'Operating' ? 'Operating' : 'Sandbox';
  rnSt.targetBlend = rnSt.mode === 'Operating' ? 1 : 0;
  if (window.EM?.scene) rnScanPairs(window.EM.scene, window.EM.renderer);
  const useStd = rnSt.mode === 'Operating';
  for (const p of rnSt.pairs) p.mesh.material = useStd ? p.std : p.toon;
  rnSyncStateDom();
  return rnSt.mode;
}

function rnSetWeather(w) {
  if (!RN_WEATHERS.includes(w)) return rnSt.weather;
  rnSt.weather = w;
  if (rnSt.wMesh) {
    rnSt.wMesh.visible = w !== 'sunny';
    const P = window.EM?.look?.PALETTE || PALETTE;
    if (rnSt.wMesh.material?.color?.set && P) rnSt.wMesh.material.color.set(w === 'dust' ? P.SKY_WARM : P.SKY_LOW);
  }
  rnSyncStateDom();
  return rnSt.weather;
}

function rnStepWeather(dt) {
  const wm = rnSt.wMesh;
  const d = rnSt.wDummy;
  if (!wm || !d || rnSt.weather === 'sunny') return;
  const focus = window.EM?.machines?.[window.EM?.selectedId || 'exc']?.getRig?.()?.root?.position || { x: 0, z: 0 };
  const isDust = rnSt.weather === 'dust';
  for (let i = 0; i < rnSt.drops.length; i++) {
    const p = rnSt.drops[i];
    if (isDust) {
      p.x += dt * 4.2;
      p.y += Math.sin(p.x + i) * dt * 0.4;
      if (p.x > 19) p.x = -19;
    } else {
      p.y -= p.spd * dt;
      if (p.y < 0) p.y = 14;
    }
    d.position.set(focus.x + p.x, p.y, focus.z + p.z);
    d.scale.set(isDust ? 4.5 : 1, isDust ? 0.35 : 1.4, isDust ? 4.5 : 1);
    d.updateMatrix();
    wm.setMatrixAt(i, d.matrix);
  }
  wm.instanceMatrix.needsUpdate = true;
}

function rnStep(dt) {
  const d = Math.min(0.05, Math.max(0, dt || 0));
  if (!rnSt.mounted && window.EM?.scene && rnSt.TH) rnInitThree(rnSt.TH, window.EM.scene, window.EM.renderer);
  rnSt.blend += (rnSt.targetBlend - rnSt.blend) * Math.min(1, d * 4.5);
  const b = rnSt.blend;
  const cam = window.EM?.camera;
  const sc = window.EM?.scene;
  if (cam && Math.abs((cam.fov || 30) - (30 + 35 * b)) > 0.05) {
    cam.fov = 30 + 35 * b;
    cam.updateProjectionMatrix?.();
  }
  if (rnSt.sun) rnSt.sun.intensity = 2.35 + 0.2 * b;
  if (rnSt.hemi) rnSt.hemi.intensity = 1.15 - 0.1 * b;
  if (sc && rnSt.colWarm && rnSt.colCool && rnSt.fogTmp) {
    rnSt.fogTmp.copy(rnSt.colWarm).lerp(rnSt.colCool, b * 0.55);
    if (sc.background?.copy) sc.background.copy(rnSt.fogTmp);
    if (sc.fog) {
      sc.fog.color?.copy?.(rnSt.fogTmp);
      sc.fog.near = rnSt.weather === 'sunny' ? (150 - 30 * b) : 38;
      sc.fog.far = rnSt.weather === 'sunny' ? (520 - 140 * b) : 185;
    }
  }
  const tierCfg = RN_QUALITY_TIERS[rnSt.qualityTier] || RN_QUALITY_TIERS.high;
  if (rnSt.postMat) rnSt.postMat.uniforms.uOutline.value = tierCfg.postOutline ? Math.max(0, 1 - b) : 0;
  rnStepWeather(d);
  rnSyncStateDom();
}

function rnSetQualityTier(tier, renderer = window.EM?.renderer) {
  const key = RN_QUALITY_TIERS[tier] ? tier : 'high';
  const cfg = RN_QUALITY_TIERS[key];
  rnSt.qualityTier = key;
  rnSt.perfDegraded = key !== 'high';
  const sun = rnSt.sun || window.EM?.sun || window.EM?.scene?.children?.find?.((c) => c.isDirectionalLight);
  if (sun?.shadow?.mapSize && sun.shadow.mapSize.x !== cfg.shadowSize) {
    sun.shadow.mapSize.set(cfg.shadowSize, cfg.shadowSize);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  if (renderer) {
    const rawDpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    const dpr = Math.max(1, Math.min(rawDpr, cfg.dprCap));
    renderer.setPixelRatio?.(dpr);
    const w = (typeof window !== 'undefined' ? window.innerWidth : 0) || 1280;
    const h = (typeof window !== 'undefined' ? window.innerHeight : 0) || 720;
    renderer.setSize?.(w, h, false);
  }
  rnSyncStateDom();
  return key;
}

function rnRecordFrameMs(ms) {
  if (!(ms >= 1 && ms <= 250)) return rnSt.fps;
  rnSt.frameSamples.push(ms);
  if (rnSt.frameSamples.length > 60) rnSt.frameSamples.shift();
  const sum = rnSt.frameSamples.reduce((a, b) => a + b, 0);
  rnSt.fps = +(1000 / (sum / rnSt.frameSamples.length)).toFixed(1);
  if (rnSt.cooldown > 0) rnSt.cooldown--;
  return rnSt.fps;
}

// #13: 60-frame measured FPS quality scaling (replaces broken calls > 220 startup threshold)
function rnCheckPerf(renderer) {
  if (!renderer || rnSt.cooldown > 0 || rnSt.frameSamples.length < 60) return false;
  if (rnSt.fps >= 24) return false;
  const next = rnSt.qualityTier === 'high' ? 'balanced' : (rnSt.qualityTier === 'balanced' ? 'low' : null);
  if (!next) return false;
  if (window.EM?.quality?.setTier) window.EM.quality.setTier(next, { persist: false, renderer });
  else rnSetQualityTier(next, renderer);
  rnSt.cooldown = 60;
  window.EM?.toast?.(`帧率偏低（${rnSt.fps} FPS），画质已平滑切换至${next === 'balanced' ? '均衡' : '流畅'}档`);
  return true;
}

function rnDraw(renderer, scene, camera) {
  if (!rnSt.mounted && window.EM && window.EM.renderer !== renderer) window.EM.renderer = renderer;
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (rnSt.lastDrawNow > 0 && now > rnSt.lastDrawNow) rnRecordFrameMs(now - rnSt.lastDrawNow);
  if (now > 0) rnSt.lastDrawNow = now;

  const tierCfg = RN_QUALITY_TIERS[rnSt.qualityTier] || RN_QUALITY_TIERS.high;
  const sz = rnCalcTargetSize(renderer);
  rnSt.dpr = sz.dpr;
  rnSt.rtW = sz.rtW;
  rnSt.rtH = sz.rtH;

  if (!tierCfg.postOutline || !rnSt.rt || !rnSt.postScene || !rnSt.postCam || !renderer?.setRenderTarget) {
    renderer.render(scene, camera);
    const ri = renderer.info?.render;
    if (ri) { rnSt.calls = ri.calls || 0; rnSt.tris = ri.triangles || 0; }
    rnCheckPerf(renderer);
    return;
  }
  if (rnSt.rt.width !== sz.rtW || rnSt.rt.height !== sz.rtH) {
    rnSt.rt.setSize(sz.rtW, sz.rtH);
    rnSt.normRt?.setSize?.(sz.rtW, sz.rtH);
    rnSt.postMat.uniforms.uInvRes.value.set(1 / sz.rtW, 1 / sz.rtH);
  }
  if (rnSt.normRt && rnSt.normMat) {
    const hidden = [];
    scene?.traverse?.((o) => {
      if (!o.visible) return;
      const m = o.material;
      const isTrans = !!(m && !Array.isArray(m) && m.transparent && (m.opacity ?? 1) < 0.7);
      if (RN_HIDE_NORM_NAMES.has(o.name) || (o.isMesh && isTrans)) {
        o.visible = false;
        hidden.push(o);
      }
    });
    const prevOverride = scene.overrideMaterial;
    const prevBg = scene.background;
    const hasClearApi = typeof renderer.getClearColor === 'function' && typeof renderer.setClearColor === 'function';
    let prevAlpha = 1;
    if (hasClearApi && rnSt.prevClearCol && rnSt.normClearCol) {
      renderer.getClearColor(rnSt.prevClearCol);
      prevAlpha = typeof renderer.getClearAlpha === 'function' ? renderer.getClearAlpha() : 1;
      renderer.setClearColor(rnSt.normClearCol, 1.0);
    }
    try {
      scene.background = null;
      renderer.setRenderTarget(rnSt.normRt);
      renderer.clear?.();
      scene.overrideMaterial = rnSt.normMat;
      renderer.render(scene, camera);
    } finally {
      scene.overrideMaterial = prevOverride;
      scene.background = prevBg;
      if (hasClearApi && rnSt.prevClearCol) renderer.setClearColor(rnSt.prevClearCol, prevAlpha);
      for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
    }
  }
  renderer.setRenderTarget(rnSt.rt);
  renderer.clear?.();
  renderer.render(scene, camera);
  const ri = renderer.info?.render;
  if (ri) { rnSt.calls = ri.calls || 0; rnSt.tris = ri.triangles || 0; }
  rnCheckPerf(renderer);
  renderer.setRenderTarget(null);
  renderer.render(rnSt.postScene, rnSt.postCam);
}

function rnGetStats() {
  const mem = window.EM?.renderer?.info?.memory;
  const ren = window.EM?.renderer?.info?.render;
  const pairedInstanced = rnSt.pairs.filter((p) => p.isInstanced).length;
  const tierCfg = RN_QUALITY_TIERS[rnSt.qualityTier] || RN_QUALITY_TIERS.high;
  return {
    mode: rnSt.mode,
    blend: +rnSt.blend.toFixed(2),
    weather: rnSt.weather,
    pairedMats: rnSt.pairs.length,
    pairedInstanced,
    postActive: !!(tierCfg.postOutline && rnSt.rt && rnSt.postMat),
    outlineMode: !tierCfg.postOutline ? 'off' : (tierCfg.postScale < 1 ? 'half' : 'full'),
    shadowSize: tierCfg.shadowSize,
    calls: rnSt.calls || ren?.calls || 0,
    tris: rnSt.tris || ren?.triangles || 0,
    geoms: mem?.geometries || 0,
    textures: mem?.textures || 0,
    perfDegraded: rnSt.perfDegraded,
    qualityTier: rnSt.qualityTier,
    fps: rnSt.fps,
    dpr: rnSt.dpr,
    rtWidth: rnSt.rt?.width || rnSt.rtW,
    rtHeight: rnSt.rt?.height || rnSt.rtH
  };
}

function rnSyncStateDom() {
  const hm = typeof document !== 'undefined' && document.getElementById('hud-mach');
  if (hm) hm.dataset.renderState = JSON.stringify(rnGetStats());
}

export function handleRenderKey(e) {
  if (e.code === 'KeyN' && !window.EM?.ui?.isBusy?.()) {
    const nxt = RN_WEATHERS[(RN_WEATHERS.indexOf(rnSt.weather) + 1) % RN_WEATHERS.length];
    rnSetWeather(nxt);
    window.EM?.toast?.(`天气切换：${nxt}`);
  }
}

export const renderApi = {
  init: rnInitThree,
  scanPairs: rnScanPairs,
  setMode: rnSetMode,
  setWeather: rnSetWeather,
  setQualityTier: rnSetQualityTier,
  recordFrameMs: rnRecordFrameMs,
  draw: rnDraw,
  step: rnStep,
  getStats: rnGetStats,
  checkPerf: () => rnCheckPerf(window.EM?.renderer)
};
