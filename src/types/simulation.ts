export type RoomId =
  | 'living'
  | 'balcony'
  | 'kitchen'
  | 'foyer'
  | 'hallway'
  | 'bathroom'
  | 'master'
  | 'bedroom2'
  | 'bedroom3';

export type SubstanceMode = 'silver_liquid' | 'translucent_water' | 'pearl_white';

export type CameraPresetId = 'axonometric' | 'top' | 'grazing' | 'balcony';

export interface RoomDefinition {
  id: RoomId;
  areaSqm: number;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  center: [number, number];
  /** Characteristic flow direction/vortex tendency */
  flowProfile: {
    vortexStrength: number;
    driftX: number;
    driftZ: number;
    turbulence: number;
    elevationBias: number;
  };
}

export interface WallSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
  kind: 'exterior' | 'interior' | 'mamad' | 'parapet' | 'sill';
  /** Optional relative height multiplier (1.0 = full relief height, < 1.0 = threshold/parapet) */
  heightFactor?: number;
}

export interface DoorArc {
  hingeX: number;
  hingeZ: number;
  radius: number;
  startAngle: number;
  endAngle: number;
}

export interface FloorEngraving {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  kind: 'threshold' | 'balcony_slat' | 'fixture';
}

export interface CameraPreset {
  id: CameraPresetId;
  labelHe: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface SubstancePreset {
  id: SubstanceMode;
  labelHe: string;
  swatchPrimary: string;
  swatchSecondary: string;
}
