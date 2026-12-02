import * as THREE from 'three';
import {
  APARTMENT_BOUNDS,
  createFloorplanLiquidMaskTexture,
  DRAIN_POSITION,
  WALLS,
} from '../architecture/apartmentPlan';
import { SubstanceMode } from '../types/simulation';
import {
  createContactShadowTexture,
  createPlasterFloorTexture,
} from './proceduralTextures';

/** Base physical relief height in meters representing the tall initial state (14 cm scale) */
export const BASE_RELIEF_HEIGHT = 0.56;

export interface LiquidUpdateParams {
  dt: number;
  elapsed: number;
  substance: SubstanceMode;
  pointerWorld: THREE.Vector3 | null;
  pointerStrength: number;
  liquidLevel: number;
  overflowCover: number;
  drainReveal: number;
  spillProgress: number;
  drainOutProgress: number;
  isPlaying: boolean;
}

export interface ApartmentSceneRig {
  root: THREE.Group;
  wallsGroup: THREE.Group;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
  triggerPulse: () => void;
  updateScene: (params: LiquidUpdateParams) => void;
  setReliefScale: (scaleY: number) => void;
}

/**
 * Smoothly rounded wall ribbon extrusion with gentle bevels and soft end-caps
 * for a delicate porcelain/alabaster architectural aesthetic.
 */
function createDelicateWallGeometry(
  length: number,
  thickness: number,
  height: number
): THREE.ExtrudeGeometry {
  const halfL = length * 0.5;
  const halfT = thickness * 0.5;
  const bevel = Math.min(0.0045, height * 0.05, thickness * 0.14);
  const innerHalfL = Math.max(0.004, halfL - bevel);
  const innerHalfT = Math.max(0.004, halfT - bevel);
  const cornerR = Math.min(innerHalfT * 0.72, innerHalfL * 0.45);

  const shape = new THREE.Shape();
  shape.moveTo(-innerHalfL + cornerR, -innerHalfT);
  shape.lineTo(innerHalfL - cornerR, -innerHalfT);
  shape.quadraticCurveTo(
    innerHalfL,
    -innerHalfT,
    innerHalfL,
    -innerHalfT + cornerR
  );
  shape.lineTo(innerHalfL, innerHalfT - cornerR);
  shape.quadraticCurveTo(
    innerHalfL,
    innerHalfT,
    innerHalfL - cornerR,
    innerHalfT
  );
  shape.lineTo(-innerHalfL + cornerR, innerHalfT);
  shape.quadraticCurveTo(
    -innerHalfL,
    innerHalfT,
    -innerHalfL,
    innerHalfT - cornerR
  );
  shape.lineTo(-innerHalfL, -innerHalfT + cornerR);
  shape.quadraticCurveTo(
    -innerHalfL,
    -innerHalfT,
    -innerHalfL + cornerR,
    -innerHalfT
  );
  shape.closePath();

  const extrudeHeight = Math.max(0.004, height - bevel * 2);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeHeight,
    steps: 1,
    curveSegments: 6,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
  });

  geom.rotateX(-Math.PI / 2);
  geom.translate(0, bevel, 0);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Creates a seamless, cornerless curved plaster cyclorama hall (floor -> gentle cove -> curved perimeter wall)
 * with inward/upward normals so there are zero hard corners or lines anywhere in the surrounding space.
 */
function createSeamlessCycloramaGeometry(): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  const flatRadius = 14.5;
  const coveRadius = 7.0;
  const totalRadius = flatRadius + coveRadius; // 21.5m
  const wallTopY = 16.5;

  points.push(new THREE.Vector2(totalRadius, wallTopY));
  points.push(new THREE.Vector2(totalRadius, coveRadius));

  const curveSteps = 24;
  for (let i = 1; i <= curveSteps; i++) {
    const theta = (i / curveSteps) * (Math.PI / 2);
    const r = flatRadius + Math.cos(theta) * coveRadius;
    const y = coveRadius - Math.sin(theta) * coveRadius;
    points.push(new THREE.Vector2(r, Math.max(0, y)));
  }

  points.push(new THREE.Vector2(7.0, 0));
  points.push(new THREE.Vector2(0.0, 0));

  const geom = new THREE.LatheGeometry(points, 84);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Radial recessed shadow texture for the floor drain throat so it reads as an authentic
 * deep opening in the floor without Z-fighting against the solid cyclorama floor plane.
 */
function createDrainWellTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const cx = size * 0.5;
  const grad = ctx.createRadialGradient(cx, cx, 8, cx, cx, cx * 0.94);
  grad.addColorStop(0.0, 'rgba(18, 14, 10, 0.98)');
  grad.addColorStop(0.58, 'rgba(26, 20, 15, 0.95)');
  grad.addColorStop(0.84, 'rgba(54, 44, 34, 0.78)');
  grad.addColorStop(0.95, 'rgba(85, 72, 58, 0.25)');
  grad.addColorStop(1.0, 'rgba(85, 72, 58, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildApartmentRelief(maxAnisotropy: number): ApartmentSceneRig {
  const root = new THREE.Group();
  const wallsGroup = new THREE.Group();
  root.add(wallsGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  // 1. Seamless, cornerless warm cream-pearl cyclorama hall
  const plasterTex = createPlasterFloorTexture(maxAnisotropy);
  const contactTex = createContactShadowTexture();
  const liquidMaskTex = createFloorplanLiquidMaskTexture();
  const drainWellTex = createDrainWellTexture();
  textures.push(plasterTex, contactTex, liquidMaskTex, drainWellTex);

  const cycloramaGeo = createSeamlessCycloramaGeometry();
  const cycloramaMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#eee1cb'),
    map: plasterTex,
    roughness: 0.94,
    metalness: 0.0,
    envMapIntensity: 0.18,
  });
  const cycloramaMesh = new THREE.Mesh(cycloramaGeo, cycloramaMat);
  cycloramaMesh.receiveShadow = true;
  cycloramaMesh.position.set(0.15, 0, 0);
  root.add(cycloramaMesh);
  geometries.push(cycloramaGeo);
  materials.push(cycloramaMat);

  // Ultra-subtle warm grounding bloom beneath the apartment
  const contactGeo = new THREE.PlaneGeometry(18.5, 14.5);
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const contactMesh = new THREE.Mesh(contactGeo, contactMat);
  contactMesh.position.set(0.15, 0.0005, 0.0);
  root.add(contactMesh);
  geometries.push(contactGeo);
  materials.push(contactMat);

  // 2. Smooth, delicate satin-porcelain cream-pearl apartment walls (zero rough bump, zero curb blocks)
  const exteriorWallMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f8f1e4'),
    roughness: 0.36,
    metalness: 0.0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
    sheen: 0.18,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color('#fffaf2'),
    envMapIntensity: 0.32,
  });
  const interiorWallMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f6eee0'),
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.45,
    sheen: 0.16,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color('#fffaf2'),
    envMapIntensity: 0.3,
  });
  const mamadWallMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f2e8d6'),
    roughness: 0.38,
    metalness: 0.0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.44,
    envMapIntensity: 0.3,
  });
  const sillWallMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#efe4d1'),
    roughness: 0.34,
    metalness: 0.0,
    clearcoat: 0.16,
    clearcoatRoughness: 0.4,
    envMapIntensity: 0.32,
  });
  const parapetWallMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#f6eee0'),
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.14,
    clearcoatRoughness: 0.42,
    envMapIntensity: 0.32,
  });

  materials.push(
    exteriorWallMat,
    interiorWallMat,
    mamadWallMat,
    sillWallMat,
    parapetWallMat
  );

  for (const seg of WALLS) {
    const dx = seg.x2 - seg.x1;
    const dz = seg.z2 - seg.z1;
    const length = Math.hypot(dx, dz);
    const angle = Math.atan2(dz, dx);
    const cx = (seg.x1 + seg.x2) * 0.5;
    const cz = (seg.z1 + seg.z2) * 0.5;
    const height = BASE_RELIEF_HEIGHT * (seg.heightFactor ?? 1.0);

    const wallGeo = createDelicateWallGeometry(length, seg.thickness, height);
    geometries.push(wallGeo);

    let mat = interiorWallMat;
    if (seg.kind === 'exterior') mat = exteriorWallMat;
    else if (seg.kind === 'mamad') mat = mamadWallMat;
    else if (seg.kind === 'sill') mat = sillWallMat;
    else if (seg.kind === 'parapet') mat = parapetWallMat;

    const wallMesh = new THREE.Mesh(wallGeo, mat);
    wallMesh.position.set(cx, 0, cz);
    wallMesh.rotation.y = -angle;
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    wallsGroup.add(wallMesh);
  }

  // 3. Recessed Floor Drain Opening (hidden initially; appears ONLY when liquid descends)
  const drainGroup = new THREE.Group();
  drainGroup.position.set(DRAIN_POSITION[0], 0, DRAIN_POSITION[1]);
  drainGroup.visible = false;
  root.add(drainGroup);

  const drainWellGeo = new THREE.CircleGeometry(0.35, 64);
  drainWellGeo.rotateX(-Math.PI / 2);
  const drainWellMat = new THREE.MeshBasicMaterial({
    map: drainWellTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const drainWellMesh = new THREE.Mesh(drainWellGeo, drainWellMat);
  drainWellMesh.position.y = 0.0016;
  drainWellMesh.renderOrder = 0;
  drainGroup.add(drainWellMesh);

  const drainMetalMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c8c1b5'),
    metalness: 0.84,
    roughness: 0.24,
    envMapIntensity: 1.4,
    transparent: true,
    opacity: 0,
  });

  const outerRingGeo = new THREE.RingGeometry(0.3, 0.37, 64);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMesh = new THREE.Mesh(outerRingGeo, drainMetalMat);
  outerRingMesh.position.y = 0.0022;
  outerRingMesh.receiveShadow = true;
  drainGroup.add(outerRingMesh);

  const rimTorusGeo = new THREE.TorusGeometry(0.335, 0.011, 14, 64);
  rimTorusGeo.rotateX(Math.PI / 2);
  rimTorusGeo.scale(1, 0.32, 1);
  const rimTorusMesh = new THREE.Mesh(rimTorusGeo, drainMetalMat);
  rimTorusMesh.position.y = 0.0025;
  drainGroup.add(rimTorusMesh);

  const innerRingGeo = new THREE.RingGeometry(0.145, 0.168, 48);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRingMesh = new THREE.Mesh(innerRingGeo, drainMetalMat);
  innerRingMesh.position.y = 0.0024;
  drainGroup.add(innerRingMesh);

  const barGeo = new THREE.PlaneGeometry(0.58, 0.016);
  barGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const barMesh = new THREE.Mesh(barGeo, drainMetalMat);
    barMesh.position.y = 0.0024;
    barMesh.rotation.y = (i * Math.PI) / 4;
    drainGroup.add(barMesh);
  }

  geometries.push(
    drainWellGeo,
    outerRingGeo,
    rimTorusGeo,
    innerRingGeo,
    barGeo
  );
  materials.push(drainWellMat, drainMetalMat);

  // 4. Expanded Translucent Silver Liquid Memory Surface (wide floor basin for free-flowing spill + drain)
  const spanX = APARTMENT_BOUNDS.maxX - APARTMENT_BOUNDS.minX;
  const spanZ = APARTMENT_BOUNDS.maxZ - APARTMENT_BOUNDS.minZ;
  const liquidMinX = -11.5;
  const liquidMaxX = 11.8;
  const liquidMinZ = -8.8;
  const liquidMaxZ = 10.6;
  const liquidSpanX = liquidMaxX - liquidMinX;
  const liquidSpanZ = liquidMaxZ - liquidMinZ;
  const liquidCenterX = (liquidMinX + liquidMaxX) * 0.5;
  const liquidCenterZ = (liquidMinZ + liquidMaxZ) * 0.5;

  const liquidGeo = new THREE.PlaneGeometry(liquidSpanX, liquidSpanZ, 256, 216);
  liquidGeo.rotateX(-Math.PI / 2);
  geometries.push(liquidGeo);

  const liquidUniforms = {
    uTime: { value: 0 },
    uMaskMap: { value: liquidMaskTex },
    uPointerPos: { value: new THREE.Vector3(999, 0, 999) },
    uPointerStrength: { value: 0 },
    uPulseEnergy: { value: 0 },
    uCrestTint: { value: new THREE.Color('#eef2f8') },
    uTroughTint: { value: new THREE.Color('#8c97a8') },
    uWaveAmplitude: { value: 0.017 },
    uMinAlphaFactor: { value: 0.62 },
    uApartmentMin: {
      value: new THREE.Vector2(APARTMENT_BOUNDS.minX, APARTMENT_BOUNDS.minZ),
    },
    uApartmentSize: { value: new THREE.Vector2(spanX, spanZ) },
    uDrainPos: {
      value: new THREE.Vector2(DRAIN_POSITION[0], DRAIN_POSITION[1]),
    },
    uSpillProgress: { value: 0 },
    uDrainOutProgress: { value: 0 },
    uDrainReveal: { value: 0 },
    uOverflowCover: { value: 0 },
    uLiquidLevel: { value: 0.24 },
  };

  const liquidMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#a3adbc'),
    roughness: 0.09,
    metalness: 0.78,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence: 0.34,
    iridescenceIOR: 1.33,
    sheen: 0.25,
    sheenRoughness: 0.2,
    sheenColor: new THREE.Color('#fffaf0'),
    envMapIntensity: 1.8,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });

  liquidMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = liquidUniforms.uTime;
    shader.uniforms.uMaskMap = liquidUniforms.uMaskMap;
    shader.uniforms.uPointerPos = liquidUniforms.uPointerPos;
    shader.uniforms.uPointerStrength = liquidUniforms.uPointerStrength;
    shader.uniforms.uPulseEnergy = liquidUniforms.uPulseEnergy;
    shader.uniforms.uCrestTint = liquidUniforms.uCrestTint;
    shader.uniforms.uTroughTint = liquidUniforms.uTroughTint;
    shader.uniforms.uWaveAmplitude = liquidUniforms.uWaveAmplitude;
    shader.uniforms.uMinAlphaFactor = liquidUniforms.uMinAlphaFactor;
    shader.uniforms.uApartmentMin = liquidUniforms.uApartmentMin;
    shader.uniforms.uApartmentSize = liquidUniforms.uApartmentSize;
    shader.uniforms.uDrainPos = liquidUniforms.uDrainPos;
    shader.uniforms.uSpillProgress = liquidUniforms.uSpillProgress;
    shader.uniforms.uDrainOutProgress = liquidUniforms.uDrainOutProgress;
    shader.uniforms.uDrainReveal = liquidUniforms.uDrainReveal;
    shader.uniforms.uOverflowCover = liquidUniforms.uOverflowCover;
    shader.uniforms.uLiquidLevel = liquidUniforms.uLiquidLevel;

    const sharedFieldHelpers = /* glsl */ `
      uniform float uTime;
      uniform sampler2D uMaskMap;
      uniform vec2 uApartmentMin;
      uniform vec2 uApartmentSize;
      uniform vec2 uDrainPos;
      uniform float uSpillProgress;
      uniform float uDrainOutProgress;
      uniform float uDrainReveal;
      uniform float uOverflowCover;

      float sminLiquid(float a, float b, float k) {
        float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
        return mix(b, a, h) - k * h * (1.0 - h);
      }

      float sdBoxLiquid(vec2 p, vec2 b) {
        vec2 d = abs(p) - b;
        return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
      }

      float sdSegmentLiquid(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a;
        vec2 ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        return length(pa - ba * h);
      }

      float organicFlowNoise(vec2 wp) {
        float t = uTime * 0.65;
        vec2 q = wp * 0.45 + vec2(sin(wp.y * 0.35 + t * 0.7), cos(wp.x * 0.38 - t * 0.6)) * 0.75;
        float n1 = sin(q.x * 1.35 + q.y * 0.95 + t) * cos(q.x * 0.85 - q.y * 1.45 - t * 0.8);
        float n2 = sin((q.x * 1.9 - q.y * 1.6) + t * 1.1) * 0.52;
        float n3 = cos((wp.x * 0.55 + wp.y * 0.72) - t * 0.5) * 0.68;
        return n1 * 0.55 + n2 * 0.32 + n3 * 0.42;
      }

      float evalLiquidMask(vec2 wp) {
        vec2 aptUv = (wp - uApartmentMin) / uApartmentSize;
        float inApt = step(0.0, aptUv.x) * step(aptUv.x, 1.0) * step(0.0, aptUv.y) * step(aptUv.y, 1.0);
        float rawAptMask = texture2D(uMaskMap, clamp(aptUv, 0.002, 0.998)).r * inApt;

        float dAptBoxRaw = sdBoxLiquid(wp - vec2(0.15, 0.0), vec2(6.65, 4.8));
        float insideEnvelope = 1.0 - smoothstep(-0.04, 0.04, dAptBoxRaw);
        float baseMask = mix(rawAptMask, max(rawAptMask, insideEnvelope), uOverflowCover);

        if (uSpillProgress > 0.001) {
          float flowN = organicFlowNoise(wp);
          float sp = uSpillProgress;
          float spSmooth = smoothstep(0.0, 1.0, sp);

          // Free, asymmetric organic expansion instead of rigid rectangle offset
          float dAptBox = dAptBoxRaw - (0.08 + spSmooth * 1.85) + flowN * (0.25 + spSmooth * 1.05);

          // Free sweeping lobes spilling outward from living/balcony, east wing, and west kitchen
          float dWestLobe = length((wp - vec2(-6.6 - spSmooth * 1.35, 1.4)) * vec2(0.85, 0.58)) - spSmooth * 2.15 + flowN * 0.65;
          float dEastLobe = length((wp - vec2(6.9 + spSmooth * 1.25, 0.8)) * vec2(0.82, 0.55)) - spSmooth * 2.05 + flowN * 0.65;
          float dSouthWestLobe = length((wp - vec2(-3.2, 4.9 + spSmooth * 1.65)) * vec2(0.62, 0.9)) - spSmooth * 2.1 + flowN * 0.6;

          // Primary curved spill stream flowing freely from balcony/living toward the drain
          float streamReach = mix(4.0, uDrainPos.y + 0.35, smoothstep(0.03, 0.65, sp));
          vec2 curveMid = vec2(0.85 + sin(uTime * 0.45) * 0.25, mix(4.1, 5.4, spSmooth));
          float dStream1 = sdSegmentLiquid(wp, vec2(0.55, 3.8), curveMid) - (0.85 + spSmooth * 1.05) + flowN * 0.65;
          float dStream2 = sdSegmentLiquid(wp, curveMid, vec2(uDrainPos.x, streamReach)) - (0.78 + spSmooth * 1.15) + flowN * 0.62;

          float poolRadius = smoothstep(0.25, 0.92, sp) * 2.45;
          float dPool = length((wp - uDrainPos) * vec2(0.92, 1.05)) - poolRadius + flowN * 0.72;

          float dSpill = sminLiquid(dAptBox, dWestLobe, 1.25);
          dSpill = sminLiquid(dSpill, dEastLobe, 1.25);
          dSpill = sminLiquid(dSpill, dSouthWestLobe, 1.2);
          dSpill = sminLiquid(dSpill, dStream1, 1.1);
          dSpill = sminLiquid(dSpill, dStream2, 1.05);
          dSpill = sminLiquid(dSpill, dPool, 1.15);

          float spillMask = 1.0 - smoothstep(-0.26, 0.14, dSpill);
          baseMask = mix(baseMask, max(baseMask, spillMask), smoothstep(0.02, 0.48, sp));
        }

        if (uDrainOutProgress > 0.001) {
          float dDrain = length(wp - uDrainPos);
          float drainRipple = organicFlowNoise(wp * 1.25) * 0.65 * (1.0 - uDrainOutProgress);
          float drainThreshold = mix(20.5, -0.45, pow(uDrainOutProgress, 0.78));
          float drainKeep = 1.0 - smoothstep(drainThreshold - 1.45, drainThreshold + 0.22, dDrain + drainRipple);
          baseMask *= mix(1.0, drainKeep, smoothstep(0.0, 0.12, uDrainOutProgress));
        }

        if (uDrainReveal > 0.01) {
          float dHole = length(wp - uDrainPos);
          float throatCut = mix(1.0, smoothstep(0.07, 0.27, dHole), uDrainReveal);
          baseMask *= throatCut;
        }

        return baseMask;
      }
    `;

    const vertexHelpers = /* glsl */ `
      uniform vec3 uPointerPos;
      uniform float uPointerStrength;
      uniform float uPulseEnergy;
      uniform float uWaveAmplitude;
      uniform float uLiquidLevel;

      float liquidWaveOnly(vec2 wp, float maskVal) {
        float t = uTime * 0.92;
        float w1 = sin(wp.x * 1.28 + wp.y * 0.92 + t * 1.15) * 0.45;
        float w2 = cos(wp.x * 2.05 - wp.y * 1.68 - t * 0.9) * 0.3;
        float w3 = sin((wp.x * 0.75 + wp.y * 1.15) * 2.95 + t * 1.5) * 0.18;
        float swell = sin(length(wp - vec2(0.15, 0.0)) * 0.85 - t * 0.75) * 0.28;

        float ptrDist = length(wp - uPointerPos.xz);
        float ptrWave = sin(ptrDist * 8.5 - uTime * 6.5) * exp(-ptrDist * 1.15) * uPointerStrength * 0.95;

        float cDist = length(wp - vec2(0.15, 0.0));
        float pulseWave = sin(cDist * 4.5 - uTime * 7.0) * exp(-abs(cDist - (1.0 - uPulseEnergy) * 7.5) * 0.8) * uPulseEnergy * 1.35;

        float dDrain = length(wp - uDrainPos);
        float drainAngle = atan(wp.y - uDrainPos.y, wp.x - uDrainPos.x);
        float spiralVortex = sin(dDrain * 7.5 + drainAngle * 2.0 + uTime * 5.2)
          * exp(-dDrain * 0.85) * uDrainReveal * (1.0 - uDrainOutProgress * 0.65) * 0.52;
        float outwardSpillWave = sin(cDist * 2.6 - uTime * 2.8) * uSpillProgress * (1.0 - uDrainOutProgress * 0.85) * 0.34;
        float inwardFlow = sin(dDrain * 3.6 + uTime * 3.6) * uDrainReveal * (1.0 - uDrainOutProgress * 0.8) * 0.28;

        float combined = (w1 + w2 + w3 + swell + ptrWave + pulseWave + spiralVortex + outwardSpillWave + inwardFlow) * uWaveAmplitude;
        return combined * smoothstep(0.03, 0.38, maskVal);
      }

      float liquidMacroHeight(vec2 wp, float maskVal) {
        float dAptBox = sdBoxLiquid(wp - vec2(0.15, 0.0), vec2(6.65, 4.8));
        float fallSpan = 1.05 + organicFlowNoise(wp * 0.85) * 0.35;
        float fallT = smoothstep(0.02, max(0.55, fallSpan), dAptBox);
        float baseH = mix(uLiquidLevel, 0.009, fallT);
        float dDrain = length(wp - uDrainPos);
        float funnelDip = -min(baseH * 0.75 + 0.015, 0.035) * exp(-dDrain * dDrain * 4.6) * uDrainReveal;
        return baseH + funnelDip * smoothstep(0.02, 0.28, maskVal);
      }
    `;

    shader.vertexShader =
      sharedFieldHelpers +
      vertexHelpers +
      '\nvarying vec2 vWorldXZ;\nvarying float vLiquidElevation;\n' +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `
      #include <beginnormal_vertex>
      vec3 wpApprox = (modelMatrix * vec4(position, 1.0)).xyz;
      vWorldXZ = wpApprox.xz;
      float liqMaskV = evalLiquidMask(wpApprox.xz);

      float eps = 0.08;
      float wC = liquidWaveOnly(wpApprox.xz, liqMaskV);
      float hC = liquidMacroHeight(wpApprox.xz, liqMaskV) + wC;
      float hX = liquidMacroHeight(wpApprox.xz + vec2(eps, 0.0), liqMaskV) + liquidWaveOnly(wpApprox.xz + vec2(eps, 0.0), liqMaskV);
      float hZ = liquidMacroHeight(wpApprox.xz + vec2(0.0, eps), liqMaskV) + liquidWaveOnly(wpApprox.xz + vec2(0.0, eps), liqMaskV);
      vec3 waveNormalWorld = normalize(vec3((hC - hX) * 1.4, eps, (hC - hZ) * 1.4));
      objectNormal = waveNormalWorld;
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
      #include <begin_vertex>
      vLiquidElevation = wC;
      transformed.y += hC;
      `
    );

    shader.fragmentShader =
      sharedFieldHelpers +
      /* glsl */ `
      uniform vec3 uCrestTint;
      uniform vec3 uTroughTint;
      uniform float uMinAlphaFactor;
      varying vec2 vWorldXZ;
      varying float vLiquidElevation;
      ` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      /* glsl */ `
      #include <color_fragment>
      float liqMask = evalLiquidMask(vWorldXZ);
      if (liqMask < 0.025) discard;

      float crestFactor = smoothstep(-0.008, 0.012, vLiquidElevation);
      diffuseColor.rgb = mix(uTroughTint, uCrestTint, crestFactor);
      float edgeSoftness = smoothstep(0.025, 0.32, liqMask);
      float waveOpacity = mix(uMinAlphaFactor, 1.0, crestFactor);
      diffuseColor.a *= edgeSoftness * waveOpacity;
      `
    );
  };

  materials.push(liquidMat);

  const liquidMesh = new THREE.Mesh(liquidGeo, liquidMat);
  liquidMesh.position.set(liquidCenterX, 0.0, liquidCenterZ);
  liquidMesh.receiveShadow = true;
  liquidMesh.renderOrder = 1;
  root.add(liquidMesh);

  let pulseEnergy = 0;

  const triggerPulse = () => {
    pulseEnergy = 1.0;
  };

  const updateScene = ({
    dt,
    elapsed,
    substance,
    pointerWorld,
    pointerStrength,
    liquidLevel,
    overflowCover,
    drainReveal,
    spillProgress,
    drainOutProgress,
    isPlaying,
  }: LiquidUpdateParams) => {
    if (isPlaying && pulseEnergy > 0.001) {
      pulseEnergy *= Math.exp(-dt * 1.15);
    } else if (pulseEnergy <= 0.001) {
      pulseEnergy = 0;
    }

    liquidUniforms.uTime.value = elapsed;
    if (pointerWorld) {
      liquidUniforms.uPointerPos.value.copy(pointerWorld);
    }
    liquidUniforms.uPointerStrength.value = pointerStrength;
    liquidUniforms.uPulseEnergy.value = pulseEnergy;

    liquidUniforms.uLiquidLevel.value = liquidLevel;
    liquidUniforms.uOverflowCover.value = overflowCover;
    liquidUniforms.uDrainReveal.value = drainReveal;
    liquidUniforms.uSpillProgress.value = spillProgress;
    liquidUniforms.uDrainOutProgress.value = drainOutProgress;

    liquidUniforms.uWaveAmplitude.value = THREE.MathUtils.lerp(
      0.018,
      0.008,
      drainOutProgress
    );

    // Hide liquid mesh completely once fully drained to skip unnecessary shading
    liquidMesh.visible = drainOutProgress < 0.996;

    // Reveal the recessed floor drain ONLY when liquid descends, then swallow it back into itself once drained
    const drainVisible = drainReveal > 0.003;
    drainGroup.visible = drainVisible;
    if (drainVisible) {
      const ease = drainReveal * drainReveal * (3 - 2 * drainReveal);
      const scale = 0.015 + 0.985 * ease;
      drainGroup.scale.set(scale, 1, scale);
      drainGroup.rotation.y =
        drainOutProgress > 0.8 ? (1 - ease) * 0.65 : 0;
      drainWellMat.opacity = ease;
      drainMetalMat.opacity = ease;
    }

    if (substance === 'silver_liquid') {
      liquidMat.color.set('#a3adbc');
      liquidMat.metalness = 0.78;
      liquidMat.roughness = 0.09;
      liquidMat.clearcoat = 1.0;
      liquidMat.iridescence = 0.34;
      liquidMat.opacity = 0.54;
      liquidMat.envMapIntensity = 1.8;
      liquidUniforms.uTroughTint.value.set('#8c97a8');
      liquidUniforms.uCrestTint.value.set('#edf2f8');
      liquidUniforms.uMinAlphaFactor.value = 0.62;
    } else if (substance === 'translucent_water') {
      liquidMat.color.set('#d2dae3');
      liquidMat.metalness = 0.24;
      liquidMat.roughness = 0.04;
      liquidMat.clearcoat = 1.0;
      liquidMat.iridescence = 0.32;
      liquidMat.opacity = 0.4;
      liquidMat.envMapIntensity = 1.85;
      liquidUniforms.uTroughTint.value.set('#bac4d0');
      liquidUniforms.uCrestTint.value.set('#f7f9fc');
      liquidUniforms.uMinAlphaFactor.value = 0.48;
    } else {
      liquidMat.color.set('#eee4d2');
      liquidMat.metalness = 0.28;
      liquidMat.roughness = 0.14;
      liquidMat.clearcoat = 0.95;
      liquidMat.iridescence = 0.2;
      liquidMat.opacity = 0.58;
      liquidMat.envMapIntensity = 1.45;
      liquidUniforms.uTroughTint.value.set('#ded1ba');
      liquidUniforms.uCrestTint.value.set('#fffaf0');
      liquidUniforms.uMinAlphaFactor.value = 0.62;
    }
  };

  const setReliefScale = (scaleY: number) => {
    wallsGroup.scale.y = scaleY;
  };

  return {
    root,
    wallsGroup,
    disposables: { geometries, materials, textures },
    triggerPulse,
    updateScene,
    setReliefScale,
  };
}
