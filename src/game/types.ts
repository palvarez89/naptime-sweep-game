export type GameScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type UpgradeId =
  | 'carry'
  | 'speed'
  | 'kick'
  | 'miniBin'
  | 'quietRugs'
  | 'whiteNoise';

export interface UpgradeDefinition {
  id: UpgradeId;
  name: string;
  shortTag: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
}

export type UpgradeLevels = Record<UpgradeId, number>;

export interface Vec2 {
  x: number;
  z: number;
}

export interface AABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface DiaperItem {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotationY: number;
  tiltX: number;
  tiltZ: number;
  spinVel: number;
  tintIndex: number;
  kickCooldown: number;
  bounceSquash: number;
}

export interface NoiseRippleEvent {
  x: number;
  z: number;
  strength: number; // 0..1
}

export interface HudSnapshot {
  screen: GameScreenState;
  napLevel: number;
  stars: number;
  timeRemaining: number;
  totalNapTime: number;
  wakeMeter: number; // 0..100
  floorDiapers: number;
  carriedDiapers: number;
  carryCapacity: number;
  miniBinPurchased: boolean;
  miniBinStored: number;
  miniBinCapacity: number;
  carryingMiniBin: boolean;
  totalDiapersLeft: number;
  totalDiapersInNap: number;
  binnedThisNap: number;
  nearMiniBin: boolean;
  nearKitchenBin: boolean;
  kickUnlocked: boolean;
  isTiptoeing: boolean;
  muted: boolean;
}

export interface EndRunSnapshot {
  victory: boolean;
  reason: 'cleared' | 'noise' | 'timeout';
  napLevel: number;
  binnedThisNap: number;
  totalDiapersInNap: number;
  starsEarned: number;
  timeRemaining: number;
}

export const APARTMENT_BOUNDS = {
  minX: -7.2,
  maxX: 7.2,
  minZ: -5.4,
  maxZ: 5.4,
} as const;

export const CRIB_POS: Vec2 = { x: -5.1, z: -3.5 };
export const CRIB_PILE_POS: Vec2 = { x: -4.25, z: -1.45 };
export const KITCHEN_BIN_POS: Vec2 = { x: 5.5, z: 2.3 };
export const BATHROOM_BIN_DOCK_POS: Vec2 = { x: -4.8, z: 3.1 };
export const DAD_SPAWN_POS: Vec2 = { x: 0.4, z: 0.6 };

export const MINI_BIN_CAPACITY = 5;
export const KITCHEN_BIN_RADIUS = 1.25;
export const BATHROOM_BIN_RADIUS = 1.15;
export const PICKUP_RADIUS = 0.85;
export const KICK_TRIGGER_RADIUS = 1.05;
export const DAD_RADIUS = 0.36;
