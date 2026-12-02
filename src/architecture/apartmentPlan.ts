import * as THREE from 'three';
import {
  CameraPreset,
  DoorArc,
  FloorEngraving,
  RoomDefinition,
  SubstancePreset,
  WallSegment,
} from '../types/simulation';

export const APARTMENT_BOUNDS = {
  minX: -6.5,
  maxX: 6.8,
  minZ: -4.8,
  maxZ: 4.8,
};

export const TALL_RELIEF_CM = 14.0;
export const LOW_RELIEF_CM = 1.0;
export const SEQUENCE_DURATION_SEC = 28.5;
export const DRAIN_POSITION: [number, number] = [0.2, 6.3];

export const ROOMS: RoomDefinition[] = [
  {
    id: 'living',
    areaSqm: 26.4,
    bounds: { minX: -6.5, maxX: -0.5, minZ: 0.4, maxZ: 4.8 },
    center: [-3.5, 2.6],
    flowProfile: {
      vortexStrength: 0.44,
      driftX: 0.16,
      driftZ: 0.04,
      turbulence: 0.36,
      elevationBias: 0.032,
    },
  },
  {
    id: 'balcony',
    areaSqm: 14.1,
    bounds: { minX: -0.5, maxX: 2.7, minZ: 0.4, maxZ: 4.8 },
    center: [1.1, 2.6],
    flowProfile: {
      vortexStrength: 0.24,
      driftX: -0.14,
      driftZ: -0.18,
      turbulence: 0.44,
      elevationBias: 0.036,
    },
  },
  {
    id: 'kitchen',
    areaSqm: 20.8,
    bounds: { minX: -6.5, maxX: -2.5, minZ: -4.8, maxZ: 0.4 },
    center: [-4.5, -2.2],
    flowProfile: {
      vortexStrength: 0.52,
      driftX: 0.08,
      driftZ: 0.14,
      turbulence: 0.4,
      elevationBias: 0.032,
    },
  },
  {
    id: 'foyer',
    areaSqm: 5.4,
    bounds: { minX: -2.5, maxX: -1.0, minZ: -4.8, maxZ: -1.2 },
    center: [-1.75, -3.0],
    flowProfile: {
      vortexStrength: 0.18,
      driftX: 0.03,
      driftZ: 0.26,
      turbulence: 0.28,
      elevationBias: 0.028,
    },
  },
  {
    id: 'hallway',
    areaSqm: 10.4,
    bounds: { minX: -2.5, maxX: 4.0, minZ: -1.2, maxZ: 0.4 },
    center: [0.75, -0.4],
    flowProfile: {
      vortexStrength: 0.14,
      driftX: 0.32,
      driftZ: 0.02,
      turbulence: 0.24,
      elevationBias: 0.028,
    },
  },
  {
    id: 'bathroom',
    areaSqm: 8.3,
    bounds: { minX: -1.0, maxX: 1.3, minZ: -4.8, maxZ: -1.2 },
    center: [0.15, -3.0],
    flowProfile: {
      vortexStrength: 0.58,
      driftX: 0.0,
      driftZ: 0.06,
      turbulence: 0.3,
      elevationBias: 0.03,
    },
  },
  {
    id: 'master',
    areaSqm: 18.0,
    bounds: { minX: 2.7, maxX: 6.8, minZ: 0.4, maxZ: 4.8 },
    center: [4.75, 2.6],
    flowProfile: {
      vortexStrength: 0.38,
      driftX: -0.06,
      driftZ: -0.08,
      turbulence: 0.26,
      elevationBias: 0.032,
    },
  },
  {
    id: 'bedroom2',
    areaSqm: 14.5,
    bounds: { minX: 4.0, maxX: 6.8, minZ: -4.8, maxZ: 0.4 },
    center: [5.4, -2.2],
    flowProfile: {
      vortexStrength: 0.54,
      driftX: -0.1,
      driftZ: 0.12,
      turbulence: 0.46,
      elevationBias: 0.034,
    },
  },
  {
    id: 'bedroom3',
    areaSqm: 9.7,
    bounds: { minX: 1.3, maxX: 4.0, minZ: -4.8, maxZ: -1.2 },
    center: [2.65, -3.0],
    flowProfile: {
      vortexStrength: 0.34,
      driftX: -0.04,
      driftZ: 0.08,
      turbulence: 0.28,
      elevationBias: 0.03,
    },
  },
];

// Delicate, continuous, sleek architectural wall ribbons (no thick fragmented curb blocks)
export const WALLS: WallSegment[] = [
  // === NORTH OUTER WALL (z = -4.8) — continuous sleek ribbon with subtle entrance break ===
  { id: 'n_left', x1: -6.54, z1: -4.8, x2: -2.25, z2: -4.8, thickness: 0.078, kind: 'exterior' },
  { id: 'n_entry_sill', x1: -2.25, z1: -4.8, x2: -1.25, z2: -4.8, thickness: 0.055, kind: 'sill', heightFactor: 0.22 },
  { id: 'n_right', x1: -1.25, z1: -4.8, x2: 6.84, z2: -4.8, thickness: 0.078, kind: 'exterior' },

  // === SOUTH OUTER WALL (z = 4.8) — continuous sleek envelope with refined internal balcony parapet ===
  { id: 's_living', x1: -6.54, z1: 4.8, x2: -0.5, z2: 4.8, thickness: 0.078, kind: 'exterior' },
  { id: 's_bal_parapet', x1: -0.5, z1: 4.8, x2: 2.7, z2: 4.8, thickness: 0.068, kind: 'parapet', heightFactor: 0.84 },
  { id: 's_master', x1: 2.7, z1: 4.8, x2: 6.84, z2: 4.8, thickness: 0.078, kind: 'exterior' },

  // === WEST OUTER WALL (x = -6.5) ===
  { id: 'w_outer', x1: -6.5, z1: -4.84, x2: -6.5, z2: 4.84, thickness: 0.078, kind: 'exterior' },

  // === EAST OUTER WALL (x = 6.8) ===
  { id: 'e_outer', x1: 6.8, z1: -4.84, x2: 6.8, z2: 4.84, thickness: 0.078, kind: 'exterior' },

  // === INTERIOR PARTITION WALLS ===
  { id: 'int_kf_1', x1: -2.5, z1: -4.8, x2: -2.5, z2: -1.1, thickness: 0.056, kind: 'interior' },
  { id: 'int_fb', x1: -1.0, z1: -4.8, x2: -1.0, z2: -1.2, thickness: 0.056, kind: 'interior' },
  { id: 'int_bm', x1: 1.3, z1: -4.8, x2: 1.3, z2: -1.2, thickness: 0.082, kind: 'mamad' },
  { id: 'int_mb2_1', x1: 4.0, z1: -4.8, x2: 4.0, z2: -0.95, thickness: 0.082, kind: 'mamad' },
  { id: 'int_mb2_2', x1: 4.0, z1: -0.05, x2: 4.0, z2: 0.4, thickness: 0.056, kind: 'interior' },

  // Living Room / Internal Balcony sliding threshold
  { id: 'int_lb_1', x1: -0.5, z1: 0.4, x2: -0.5, z2: 1.0, thickness: 0.056, kind: 'interior' },
  { id: 'int_lb_rail', x1: -0.5, z1: 1.0, x2: -0.5, z2: 4.1, thickness: 0.038, kind: 'sill', heightFactor: 0.14 },
  { id: 'int_lb_2', x1: -0.5, z1: 4.1, x2: -0.5, z2: 4.8, thickness: 0.056, kind: 'interior' },

  // Internal Balcony / Master Bedroom partition
  { id: 'int_bmast', x1: 2.7, z1: 0.4, x2: 2.7, z2: 4.8, thickness: 0.056, kind: 'interior' },

  // Hallway north wall
  { id: 'int_hn_1', x1: -1.0, z1: -1.2, x2: -0.25, z2: -1.2, thickness: 0.056, kind: 'interior' },
  { id: 'int_hn_2', x1: 0.55, z1: -1.2, x2: 1.8, z2: -1.2, thickness: 0.082, kind: 'mamad' },
  { id: 'int_hn_3', x1: 2.7, z1: -1.2, x2: 4.0, z2: -1.2, thickness: 0.082, kind: 'mamad' },

  // Horizontal axis z = 0.4
  { id: 'int_z04_kl', x1: -6.5, z1: 0.4, x2: -4.6, z2: 0.4, thickness: 0.056, kind: 'interior' },
  { id: 'int_z04_pier', x1: -0.7, z1: 0.4, x2: -0.5, z2: 0.4, thickness: 0.056, kind: 'interior' },
  { id: 'int_z04_hb1', x1: -0.5, z1: 0.4, x2: 0.4, z2: 0.4, thickness: 0.056, kind: 'interior' },
  { id: 'int_z04_hb_sill', x1: 0.4, z1: 0.4, x2: 1.3, z2: 0.4, thickness: 0.038, kind: 'sill', heightFactor: 0.14 },
  { id: 'int_z04_hb2', x1: 1.3, z1: 0.4, x2: 2.9, z2: 0.4, thickness: 0.056, kind: 'interior' },
  { id: 'int_z04_hm2', x1: 3.8, z1: 0.4, x2: 6.8, z2: 0.4, thickness: 0.056, kind: 'interior' },
];

export const DOOR_ARCS: DoorArc[] = [
  { hingeX: -2.2, hingeZ: -4.8, radius: 0.9, startAngle: 0, endAngle: Math.PI / 2 },
  { hingeX: -0.25, hingeZ: -1.2, radius: 0.78, startAngle: -Math.PI / 2, endAngle: 0 },
  { hingeX: 1.8, hingeZ: -1.2, radius: 0.85, startAngle: 0, endAngle: Math.PI / 2 },
  { hingeX: 4.0, hingeZ: -0.95, radius: 0.85, startAngle: 0, endAngle: Math.PI / 2 },
  { hingeX: 2.9, hingeZ: 0.4, radius: 0.85, startAngle: 0, endAngle: Math.PI / 2 },
  { hingeX: 0.4, hingeZ: 0.4, radius: 0.82, startAngle: 0, endAngle: Math.PI / 2 },
];

export const FLOOR_ENGRAVINGS: FloorEngraving[] = [
  { x1: -5.85, z1: -4.68, x2: -5.85, z2: -0.5, kind: 'fixture' },
  { x1: -5.85, z1: -4.15, x2: -2.8, z2: -4.15, kind: 'fixture' },
  { x1: -0.88, z1: -3.2, x2: 1.18, z2: -3.2, kind: 'fixture' },
  { x1: -0.45, z1: 1.0, x2: -0.45, z2: 4.1, kind: 'threshold' },
  { x1: -0.55, z1: 1.0, x2: -0.55, z2: 4.1, kind: 'threshold' },
];

export const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'axonometric',
    labelHe: 'מבט אדריכלי',
    position: [-9.8, 11.4, 14.0],
    target: [0.15, 0.1, 0.9],
  },
  {
    id: 'top',
    labelHe: 'מבט על',
    position: [0.15, 18.6, 1.0],
    target: [0.15, 0, 0.7],
  },
  {
    id: 'grazing',
    labelHe: 'מבט נמוך',
    position: [-6.8, 1.65, 9.2],
    target: [0.2, 0.12, 1.4],
  },
  {
    id: 'balcony',
    labelHe: 'מרפסת פנימית',
    position: [-2.4, 3.6, 7.6],
    target: [0.75, 0.08, 3.0],
  },
];

export const SUBSTANCE_PRESETS: SubstancePreset[] = [
  {
    id: 'silver_liquid',
    labelHe: 'כסף שקוף',
    swatchPrimary: '#9ea8b6',
    swatchSecondary: '#dce2eb',
  },
  {
    id: 'translucent_water',
    labelHe: 'מים צלולים',
    swatchPrimary: '#cfd6de',
    swatchSecondary: '#f5f7fa',
  },
  {
    id: 'pearl_white',
    labelHe: 'פנינה חמה',
    swatchPrimary: '#e8decb',
    swatchSecondary: '#fcf8ef',
  },
];

export function findRoomAt(x: number, z: number): RoomDefinition | null {
  for (const room of ROOMS) {
    const b = room.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return room;
    }
  }
  return null;
}

/**
 * Computes a smooth 2D interior mask texture (512x384) over APARTMENT_BOUNDS.
 * Value 1.0 = inside rooms / open doorways; 0.0 = inside walls or outside perimeter.
 * Smooth falloff near solid walls ensures the liquid meniscus hugs the 1cm walls cleanly.
 */
export function createFloorplanLiquidMaskTexture(): THREE.DataTexture {
  const width = 512;
  const height = 384;
  const data = new Uint8Array(width * height * 4);

  const minX = APARTMENT_BOUNDS.minX;
  const maxX = APARTMENT_BOUNDS.maxX;
  const minZ = APARTMENT_BOUNDS.minZ;
  const maxZ = APARTMENT_BOUNDS.maxZ;
  const spanX = maxX - minX;
  const spanZ = maxZ - minZ;

  for (let py = 0; py < height; py++) {
    const v = py / (height - 1);
    const wz = minZ + v * spanZ;
    for (let px = 0; px < width; px++) {
      const u = px / (width - 1);
      const wx = minX + u * spanX;

      // Distance inside outer apartment boundary
      const edgeDist = Math.min(
        wx - minX,
        maxX - wx,
        wz - minZ,
        maxZ - wz
      );

      let minWallClearance = edgeDist - 0.039;

      for (let i = 0; i < WALLS.length; i++) {
        const w = WALLS[i];
        // Allow liquid to flow smoothly across interior sliding thresholds while keeping North entry sealed
        if (w.kind === 'sill' && w.id !== 'n_entry_sill') continue;

        const wMinX = Math.min(w.x1, w.x2);
        const wMaxX = Math.max(w.x1, w.x2);
        const wMinZ = Math.min(w.z1, w.z2);
        const wMaxZ = Math.max(w.z1, w.z2);

        const cx = Math.max(wMinX, Math.min(wx, wMaxX));
        const cz = Math.max(wMinZ, Math.min(wz, wMaxZ));
        const dist = Math.hypot(wx - cx, wz - cz);
        const clearance = dist - w.thickness * 0.5;
        if (clearance < minWallClearance) {
          minWallClearance = clearance;
        }
      }

      // Smooth 0..1 ramp over ~5cm from delicate wall edge into room interior
      const t = Math.max(0, Math.min(1, (minWallClearance + 0.008) / 0.055));
      const smooth = t * t * (3 - 2 * t);
      const byte = Math.round(smooth * 255);

      const idx = (py * width + px) * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Closest-point repulsion from solid wall segments (skipping low doorway/balcony sills)
 * so suspended liquid flecks swirl inside each room and cross through real openings.
 */
export function applyWallContainment(
  x: number,
  z: number,
  vx: number,
  vz: number,
  margin = 0.14
): { x: number; z: number; vx: number; vz: number } {
  let nx = x;
  let nz = z;
  let nvx = vx;
  let nvz = vz;

  if (nx < APARTMENT_BOUNDS.minX + margin) {
    nx = APARTMENT_BOUNDS.minX + margin;
    nvx = Math.abs(nvx) * 0.65;
  } else if (nx > APARTMENT_BOUNDS.maxX - margin) {
    nx = APARTMENT_BOUNDS.maxX - margin;
    nvx = -Math.abs(nvx) * 0.65;
  }

  if (nz < APARTMENT_BOUNDS.minZ + margin) {
    nz = APARTMENT_BOUNDS.minZ + margin;
    nvz = Math.abs(nvz) * 0.65;
  } else if (nz > APARTMENT_BOUNDS.maxZ - margin) {
    nz = APARTMENT_BOUNDS.maxZ - margin;
    nvz = -Math.abs(nvz) * 0.65;
  }

  for (let i = 0; i < WALLS.length; i++) {
    const w = WALLS[i];
    if (w.kind === 'sill') continue;

    const halfThick = w.thickness * 0.5 + margin * 0.65;
    const minX = Math.min(w.x1, w.x2);
    const maxX = Math.max(w.x1, w.x2);
    const minZ = Math.min(w.z1, w.z2);
    const maxZ = Math.max(w.z1, w.z2);

    const cx = Math.max(minX, Math.min(nx, maxX));
    const cz = Math.max(minZ, Math.min(nz, maxZ));
    const dx = nx - cx;
    const dz = nz - cz;
    const distSq = dx * dx + dz * dz;

    if (distSq < halfThick * halfThick) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const push = (halfThick - dist) / dist;
      nx += dx * push;
      nz += dz * push;

      const normX = dx / dist;
      const normZ = dz / dist;
      const dot = nvx * normX + nvz * normZ;
      if (dot < 0) {
        nvx -= 1.35 * dot * normX;
        nvz -= 1.35 * dot * normZ;
      }
    }
  }

  return { x: nx, z: nz, vx: nvx, vz: nvz };
}
