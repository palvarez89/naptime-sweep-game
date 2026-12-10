export type GameScreenState = 'title' | 'intro' | 'playing' | 'paused' | 'gameover';

export type LevelFeatureId = 'creakingPlank' | 'squeakyToy' | 'blowout';

export type UpgradeId =
  | 'carry'
  | 'speed'
  | 'kick'
  | 'curvedKick'
  | 'throw'
  | 'miniBin'
  | 'rollingCart'
  | 'pacifier'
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

export type DiaperKind = 'standard' | 'blowout';

export interface DiaperItem {
  id: number;
  kind: DiaperKind;
  weight: number; // 1 for standard, 2 for heavy blowout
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

export interface CreakingPlank {
  id: number;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cooldown: number;
  flashTimer: number;
}

export interface SqueakyToy {
  id: number;
  x: number;
  z: number;
  radius: number;
  rotationY: number;
  variant: number;
  cooldown: number;
  squash: number;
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
  floorDiaperWeight: number;
  carriedDiapers: number; // carried weight slots
  carryCapacity: number;
  miniBinPurchased: boolean;
  miniBinStored: number;
  miniBinCapacity: number;
  carryingMiniBin: boolean;
  rollingCartPurchased: boolean;
  rollingCartStored: number;
  rollingCartCapacity: number;
  pushingCart: boolean;
  nearRollingCart: boolean;
  pacifierUnlocked: boolean;
  pacifierCharges: number;
  pacifierMaxCharges: number;
  hushRemaining: number;
  totalDiapersLeft: number; // total weight remaining across floor + arms + containers
  totalDiapersInNap: number;
  binnedThisNap: number;
  nearMiniBin: boolean;
  nearKitchenBin: boolean;
  kickUnlocked: boolean;
  curvedKickUnlocked: boolean;
  throwUnlocked: boolean;
  carryingBlowout: boolean;
  nextThrowIsBlowout: boolean;
  introFeatures: LevelFeatureId[];
  isTiptoeing: boolean;
  blowoutInNap: number;
  creakPlankCount: number;
  squeakyToyCount: number;
  blockedBlowoutHint: boolean;
  muted: boolean;
}

export interface EndRunSnapshot {
  victory: boolean;
  reason: 'cleared' | 'noise' | 'timeout' | 'blowoutMess';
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
export const BATHROOM_BIN_DOCK_POS: Vec2 = { x: -2.55, z: 4.75 };
export const ROLLING_CART_DOCK_POS: Vec2 = { x: 6.45, z: 4.55 };
export const DAD_SPAWN_POS: Vec2 = { x: 0.4, z: 0.6 };

export const MINI_BIN_CAPACITY = 5;
export const ROLLING_CART_BASE_CAPACITY = 8;
export const KITCHEN_BIN_RADIUS = 1.25;
export const BATHROOM_BIN_RADIUS = 0.85;
export const ROLLING_CART_RADIUS = 0.98;
export const PICKUP_RADIUS = 0.85;
export const KICK_TRIGGER_RADIUS = 1.05;
export const DAD_RADIUS = 0.36;
