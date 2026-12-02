import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CAMERA_PRESETS,
  SEQUENCE_DURATION_SEC,
  TALL_RELIEF_CM,
} from '../architecture/apartmentPlan';
import { CameraPresetId, SubstanceMode } from '../types/simulation';
import { buildApartmentRelief } from './buildApartmentRelief';

interface MemorySpaceCanvasProps {
  substance: SubstanceMode;
  flowSpeed: number;
  isPlaying: boolean;
  cameraPreset: CameraPresetId;
  cameraTrigger: number;
  pulseTrigger: number;
  replayTrigger: number;
  scrubCommand: { progress: number; seq: number } | null;
  onSequenceUpdate?: (progress: number, reliefCm: number) => void;
}

const _raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const _hitPoint = new THREE.Vector3();
const _targetCamPos = new THREE.Vector3();
const _targetCtrlTarget = new THREE.Vector3();

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function evaluateChoreography(seqTime: number) {
  const clamped = Math.max(0, Math.min(SEQUENCE_DURATION_SEC, seqTime));

  // Keep house walls steady at their full tall height throughout
  const reliefCm = TALL_RELIEF_CM;

  // Phase 1 (0..3.8s): Liquid rests inside the tall walls (0.24m)
  // Phase 2 (3.8..10.5s): Swells up and overflows freely over the top of the 0.56m walls (up to 0.64m)
  // Phase 3 (10.5..25.0s): Drain opens as liquid descends and drains freely inward
  // Phase 4 (24.6..28.5s): Drain swallows itself back into the floor once dry
  const riseT = smoothstep(3.8, 9.5, clamped);
  const dropT = smoothstep(11.5, 21.0, clamped);
  const liquidLevel =
    THREE.MathUtils.lerp(0.24, 0.64, riseT) * (1 - dropT) + 0.01 * dropT;

  const overflowCover = smoothstep(6.8, 9.5, clamped);
  const spillProgress = smoothstep(7.8, 15.0, clamped);
  const drainOpen = smoothstep(10.5, 12.6, clamped);
  const drainClose = smoothstep(24.6, SEQUENCE_DURATION_SEC, clamped);
  const drainReveal = drainOpen * (1.0 - drainClose);
  const drainOutProgress = smoothstep(14.5, 25.0, clamped);

  return {
    progress: clamped / SEQUENCE_DURATION_SEC,
    reliefCm,
    liquidLevel,
    overflowCover,
    drainReveal,
    spillProgress,
    drainOutProgress,
  };
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export const MemorySpaceCanvas: React.FC<MemorySpaceCanvasProps> = ({
  substance,
  flowSpeed,
  isPlaying,
  cameraPreset,
  cameraTrigger,
  pulseTrigger,
  replayTrigger,
  scrubCommand,
  onSequenceUpdate,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const stateRef = useRef({
    substance,
    flowSpeed,
    isPlaying,
    onSequenceUpdate,
  });
  stateRef.current = {
    substance,
    flowSpeed,
    isPlaying,
    onSequenceUpdate,
  };

  const cameraGoalRef = useRef<{
    active: boolean;
    pos: [number, number, number];
    target: [number, number, number];
  }>({
    active: false,
    pos: CAMERA_PRESETS[0].position,
    target: CAMERA_PRESETS[0].target,
  });

  const pulseFnRef = useRef<(() => void) | null>(null);
  const sequenceTimeRef = useRef<number>(0);

  useEffect(() => {
    const preset =
      CAMERA_PRESETS.find((p) => p.id === cameraPreset) ?? CAMERA_PRESETS[0];
    cameraGoalRef.current = {
      active: true,
      pos: preset.position,
      target: preset.target,
    };
  }, [cameraPreset, cameraTrigger]);

  useEffect(() => {
    if (pulseTrigger > 0) {
      pulseFnRef.current?.();
    }
  }, [pulseTrigger]);

  useEffect(() => {
    if (replayTrigger > 0) {
      sequenceTimeRef.current = 0;
    }
  }, [replayTrigger]);

  useEffect(() => {
    if (scrubCommand) {
      sequenceTimeRef.current =
        Math.max(0, Math.min(1, scrubCommand.progress)) *
        SEQUENCE_DURATION_SEC;
    }
  }, [scrubCommand]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const warmCreamColor = new THREE.Color('#e6d7c0');
    scene.background = warmCreamColor;
    scene.fog = new THREE.Fog('#e6d7c0', 22, 58);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 120);
    const initialPreset = CAMERA_PRESETS[0];
    camera.position.set(...initialPreset.position);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setContextLost(true);
      return;
    }
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    const pixelRatio = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    // Studio environment reflection for liquid silver & smooth porcelain highlights
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.045).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Multi-Angle Soft Warm Sunlight & Gallery Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xfaead0, 0xc9b18e, 0.66);
    hemiLight.position.set(0, 22, 0);
    scene.add(hemiLight);

    // 1. Primary low-angle golden afternoon sun
    const sunKeyLight = new THREE.DirectionalLight(0xffc978, 1.85);
    sunKeyLight.position.set(-13.5, 6.8, 10.5);
    sunKeyLight.castShadow = !isSoftwareGl;
    sunKeyLight.shadow.mapSize.width = 2048;
    sunKeyLight.shadow.mapSize.height = 2048;
    sunKeyLight.shadow.camera.near = 1;
    sunKeyLight.shadow.camera.far = 42;
    const shadowBound = 12.0;
    sunKeyLight.shadow.camera.left = -shadowBound;
    sunKeyLight.shadow.camera.right = shadowBound;
    sunKeyLight.shadow.camera.top = shadowBound;
    sunKeyLight.shadow.camera.bottom = -shadowBound;
    sunKeyLight.shadow.bias = -0.0002;
    sunKeyLight.shadow.normalBias = 0.005;
    sunKeyLight.shadow.radius = 4.2;
    scene.add(sunKeyLight);

    // 2. Secondary warm grazing side sun
    const sideSunLight = new THREE.DirectionalLight(0xffe1b0, 0.78);
    sideSunLight.position.set(12.5, 7.8, 7.5);
    scene.add(sideSunLight);

    // 3. Soft warm back-rim light separating the delicate walls
    const backRimLight = new THREE.DirectionalLight(0xffebd0, 0.62);
    backRimLight.position.set(1.5, 10.5, -14.0);
    scene.add(backRimLight);

    // 4. Wide overhead gallery skylight spot
    const gallerySpot = new THREE.SpotLight(0xfff1d6, 165, 42, Math.PI / 3.0, 1.0, 1.5);
    gallerySpot.position.set(-3.5, 15.5, -2.5);
    gallerySpot.target.position.set(1.5, 0, 1.0);
    scene.add(gallerySpot);
    scene.add(gallerySpot.target);

    const controls = new OrbitControls(camera, canvas);
    controls.target.set(...initialPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.minPolarAngle = 0.02;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 3.2;
    controls.maxDistance = 17.5;
    controls.panSpeed = 0.72;
    controls.rotateSpeed = 0.75;
    controls.update();

    const onControlsStart = () => {
      cameraGoalRef.current.active = false;
    };
    controls.addEventListener('start', onControlsStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const apartmentRig = buildApartmentRelief(maxAniso);
    scene.add(apartmentRig.root);
    pulseFnRef.current = apartmentRig.triggerPulse;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointerWorld = new THREE.Vector3(999, 0, 999);
    let pointerActive = false;
    let pointerStrength = 0;
    let lastRaycastTime = 0;
    let lastHudNotifyTime = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastTime < 30) return;
      lastRaycastTime = now;

      const rect = canvas.getBoundingClientRect();
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_ndc, camera);

      if (_raycaster.ray.intersectPlane(_groundPlane, _hitPoint)) {
        pointerWorld.copy(_hitPoint);
        pointerActive = true;
        pointerStrength = Math.min(1, pointerStrength + 0.45);
      }
    };

    const handlePointerLeave = () => {
      pointerActive = false;
    };

    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('pointerleave', handlePointerLeave);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const clock = new THREE.Clock();
    let simTime = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.08);
      const st = stateRef.current;

      if (st.isPlaying) {
        simTime += dt * st.flowSpeed;
        if (sequenceTimeRef.current < SEQUENCE_DURATION_SEC) {
          sequenceTimeRef.current = Math.min(
            SEQUENCE_DURATION_SEC,
            sequenceTimeRef.current + dt
          );
        }
      }

      if (cameraGoalRef.current.active) {
        _targetCamPos.set(...cameraGoalRef.current.pos);
        _targetCtrlTarget.set(...cameraGoalRef.current.target);

        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          _targetCamPos.x,
          4.2,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          _targetCamPos.y,
          4.2,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          _targetCamPos.z,
          4.2,
          dt
        );

        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          _targetCtrlTarget.x,
          4.5,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          _targetCtrlTarget.y,
          4.5,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          _targetCtrlTarget.z,
          4.5,
          dt
        );

        if (
          camera.position.distanceTo(_targetCamPos) < 0.04 &&
          controls.target.distanceTo(_targetCtrlTarget) < 0.02
        ) {
          cameraGoalRef.current.active = false;
        }
      }

      controls.update();

      const choreo = evaluateChoreography(sequenceTimeRef.current);
      apartmentRig.setReliefScale(choreo.reliefCm / TALL_RELIEF_CM);

      if (!pointerActive) {
        pointerStrength = THREE.MathUtils.damp(pointerStrength, 0, 3.0, dt);
      } else {
        pointerStrength = THREE.MathUtils.damp(pointerStrength, 0.35, 1.8, dt);
      }

      const ptrArg = pointerStrength > 0.01 ? pointerWorld : null;

      apartmentRig.updateScene({
        dt,
        elapsed: simTime,
        substance: st.substance,
        pointerWorld: ptrArg,
        pointerStrength,
        liquidLevel: choreo.liquidLevel,
        overflowCover: choreo.overflowCover,
        drainReveal: choreo.drainReveal,
        spillProgress: choreo.spillProgress,
        drainOutProgress: choreo.drainOutProgress,
        isPlaying: st.isPlaying,
      });

      const now = performance.now();
      if (st.onSequenceUpdate && now - lastHudNotifyTime > 90) {
        lastHudNotifyTime = now;
        st.onSequenceUpdate(choreo.progress, choreo.reliefCm);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);

      window.removeEventListener('resize', handleResize);
      controls.removeEventListener('start', onControlsStart);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('pointerleave', handlePointerLeave);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);

      controls.dispose();
      envTexture.dispose();

      apartmentRig.disposables.geometries.forEach((g) => g.dispose());
      apartmentRig.disposables.materials.forEach((m) => m.dispose());
      apartmentRig.disposables.textures.forEach((t) => t.dispose());

      renderer.dispose();
      if (canvas.parentNode === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#e6d7c0]">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {contextLost && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#e6d7c0] text-center p-6">
          <div className="max-w-sm space-y-2">
            <h2 className="font-display text-2xl text-[#24201b]">
              תצוגת התלת-ממד הושהתה
            </h2>
            <p className="text-sm text-[#6b6255]">
              הקשר הגרפי של הדפדפן הופסק זמנית. רענן את העמוד כדי לחדש את הסימולציה.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
