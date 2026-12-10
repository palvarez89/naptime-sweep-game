import {
  AABB,
  APARTMENT_BOUNDS,
  BATHROOM_BIN_DOCK_POS,
  BATHROOM_BIN_RADIUS,
  CreakingPlank,
  CRIB_PILE_POS,
  CRIB_POS,
  DAD_RADIUS,
  DAD_SPAWN_POS,
  DiaperItem,
  KITCHEN_BIN_POS,
  KITCHEN_BIN_RADIUS,
  LevelFeatureId,
  MINI_BIN_CAPACITY,
  PICKUP_RADIUS,
  ROLLING_CART_BASE_CAPACITY,
  ROLLING_CART_DOCK_POS,
  ROLLING_CART_RADIUS,
  SqueakyToy,
  UpgradeDefinition,
  UpgradeId,
  UpgradeLevels,
  Vec2,
} from './types';

export const UPGRADE_CATALOG: UpgradeDefinition[] = [
  {
    id: 'carry',
    name: 'Gentle Arms',
    shortTag: '+1 Carry',
    description: 'Carry +1 diaper slot in your arms (blowouts take 2).',
    maxLevel: 7,
    baseCost: 35,
    costMultiplier: 1.65,
  },
  {
    id: 'speed',
    name: 'Grip Socks',
    shortTag: '+12% Speed',
    description: 'Walk faster across rooms without adding extra noise.',
    maxLevel: 8,
    baseCost: 30,
    costMultiplier: 1.55,
  },
  {
    id: 'kick',
    name: 'Soft Footwork',
    shortTag: 'Kick Diapers',
    description: 'Kick floor diapers across the room (Space or bump).',
    maxLevel: 6,
    baseCost: 42,
    costMultiplier: 1.72,
  },
  {
    id: 'curvedKick',
    name: 'Guided Kick',
    shortTag: 'Curved Aim',
    description: 'Kicked diapers curve gently toward the kitchen bin.',
    maxLevel: 5,
    baseCost: 60,
    costMultiplier: 1.8,
  },
  {
    id: 'throw',
    name: 'Diaper Toss',
    shortTag: 'Throw + Range',
    description: 'Lob standard nappies (F / Action). Never throw heavy ones!',
    maxLevel: 6,
    baseCost: 45,
    costMultiplier: 1.65,
  },
  {
    id: 'miniBin',
    name: 'Bathroom Mini-Bin',
    shortTag: 'Holds 5–9',
    description: 'Corner bin: drop it (E), load nappies, carry to kitchen.',
    maxLevel: 3,
    baseCost: 65,
    costMultiplier: 2.35,
  },
  {
    id: 'rollingCart',
    name: 'Rolling Nursery Cart',
    shortTag: 'Holds 8+',
    description: 'Corner cart: park it (E), load nappies, roll to kitchen.',
    maxLevel: 4,
    baseCost: 130,
    costMultiplier: 1.9,
  },
  {
    id: 'pacifier',
    name: 'Pacifier Soothe',
    shortTag: 'Calm Baby [Q]',
    description: 'Press Q or tap HUD to calm Baby Stir and hush noise.',
    maxLevel: 5,
    baseCost: 70,
    costMultiplier: 1.85,
  },
  {
    id: 'quietRugs',
    name: 'Plush Felt Pads',
    shortTag: '-11% Noise',
    description: 'Cuts footstep, kick, and creak noise near the crib.',
    maxLevel: 8,
    baseCost: 36,
    costMultiplier: 1.56,
  },
  {
    id: 'whiteNoise',
    name: 'Lullaby Hum',
    shortTag: '+6s Nap Time',
    description: 'Adds +6s to each nap before baby wakes naturally.',
    maxLevel: 8,
    baseCost: 32,
    costMultiplier: 1.56,
  },
];

export function createInitialUpgrades(): UpgradeLevels {
  return {
    carry: 0,
    speed: 0,
    kick: 0,
    curvedKick: 0,
    throw: 0,
    miniBin: 0,
    rollingCart: 0,
    pacifier: 0,
    quietRugs: 0,
    whiteNoise: 0,
  };
}

export function getUpgradeCost(
  def: UpgradeDefinition,
  currentLevel: number,
): number {
  if (currentLevel >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentLevel));
}

export function getTotalMaxUpgradeCost(): number {
  let total = 0;
  for (const def of UPGRADE_CATALOG) {
    for (let lvl = 0; lvl < def.maxLevel; lvl++) {
      total += getUpgradeCost(def, lvl);
    }
  }
  return total;
}

export function getCarryCapacity(upgrades: UpgradeLevels): number {
  return 1 + upgrades.carry;
}

export function getMoveSpeed(upgrades: UpgradeLevels): number {
  return 3.15 * (1 + upgrades.speed * 0.12);
}

export function getKickSpeed(upgrades: UpgradeLevels): number {
  if (upgrades.kick <= 0) return 0;
  return 6.6 + (upgrades.kick - 1) * 1.35;
}

export function getCurvedKickStrength(upgrades: UpgradeLevels): number {
  if (upgrades.curvedKick <= 0) return 0;
  return 1.35 + (upgrades.curvedKick - 1) * 0.65;
}

export function getThrowStats(upgrades: UpgradeLevels): {
  unlocked: boolean;
  speed: number;
  vy: number;
} {
  const lvl = upgrades.throw;
  if (lvl <= 0) {
    return { unlocked: false, speed: 0, vy: 0 };
  }
  return {
    unlocked: true,
    speed: 5.5 + (lvl - 1) * 1.45, // 5.5 -> 12.75
    vy: 2.3 + (lvl - 1) * 0.42, // 2.3 -> 4.4 higher arc & farther carry
  };
}

export function hasMiniBinUpgrade(upgrades: UpgradeLevels): boolean {
  return upgrades.miniBin >= 1;
}

export function getMiniBinCapacity(upgrades: UpgradeLevels): number {
  if (upgrades.miniBin <= 0) return 0;
  return MINI_BIN_CAPACITY + (upgrades.miniBin - 1) * 2; // 5 -> 7 -> 9
}

export function hasRollingCartUpgrade(upgrades: UpgradeLevels): boolean {
  return upgrades.rollingCart >= 1;
}

export function getRollingCartCapacity(upgrades: UpgradeLevels): number {
  if (upgrades.rollingCart <= 0) return 0;
  const bonus = [0, 0, 2, 3, 4][Math.min(4, upgrades.rollingCart)];
  return ROLLING_CART_BASE_CAPACITY + bonus; // 8 -> 10 -> 11 -> 12
}

export function getRollingCartSpeedFactor(upgrades: UpgradeLevels): number {
  if (upgrades.rollingCart <= 0) return 1;
  return 0.92 + (upgrades.rollingCart - 1) * 0.05; // 0.92 -> 1.07
}

export function getPacifierStats(upgrades: UpgradeLevels): {
  maxCharges: number;
  calmAmount: number;
  hushDuration: number;
} {
  const lvl = upgrades.pacifier;
  if (lvl <= 0) {
    return { maxCharges: 0, calmAmount: 0, hushDuration: 0 };
  }
  const maxCharges = lvl >= 5 ? 3 : lvl >= 3 ? 2 : 1;
  const calmAmount = 28 + (lvl - 1) * 4; // 28% -> 44%
  const hushDuration = 2.5 + (lvl - 1) * 0.4; // 2.5s -> 4.1s
  return { maxCharges, calmAmount, hushDuration };
}

export function applyPacifierSoothe(params: {
  wakeMeter: number;
  chargesRemaining: number;
  upgrades: UpgradeLevels;
}): {
  used: boolean;
  newWakeMeter: number;
  newCharges: number;
  hushDuration: number;
} {
  const { wakeMeter, chargesRemaining, upgrades } = params;
  const stats = getPacifierStats(upgrades);
  if (stats.maxCharges <= 0 || chargesRemaining <= 0) {
    return {
      used: false,
      newWakeMeter: wakeMeter,
      newCharges: chargesRemaining,
      hushDuration: 0,
    };
  }
  return {
    used: true,
    newWakeMeter: Math.max(0, wakeMeter - stats.calmAmount),
    newCharges: chargesRemaining - 1,
    hushDuration: stats.hushDuration,
  };
}

export function getNoiseMultiplier(upgrades: UpgradeLevels): number {
  return Math.pow(0.89, upgrades.quietRugs);
}

export function getNapDuration(
  napLevel: number,
  upgrades: UpgradeLevels,
): number {
  const base = 44 + Math.min(napLevel - 1, 12) * 3.5;
  return base + upgrades.whiteNoise * 6;
}

export function getDiaperCountForNap(napLevel: number): number {
  // Starts gentle ("there are not many diapers") and scales smoothly through Nap #25+
  if (napLevel === 1) return 4;
  if (napLevel === 2) return 6;
  return Math.min(36, 6 + (napLevel - 2) * 2);
}

export function getBlowoutCountForNap(
  napLevel: number,
  upgrades: UpgradeLevels = createInitialUpgrades(),
): number {
  if (napLevel <= 3 || upgrades.carry < 1) return 0;
  return Math.min(11, 1 + Math.floor((napLevel - 4) * 0.55));
}

export function getUnseenLevelFeatures(params: {
  creakPlankCount: number;
  squeakyToyCount: number;
  blowoutCount: number;
  seenFeatures: ReadonlySet<LevelFeatureId>;
}): LevelFeatureId[] {
  const unseen: LevelFeatureId[] = [];
  if (params.creakPlankCount > 0 && !params.seenFeatures.has('creakingPlank')) {
    unseen.push('creakingPlank');
  }
  if (params.squeakyToyCount > 0 && !params.seenFeatures.has('squeakyToy')) {
    unseen.push('squeakyToy');
  }
  if (params.blowoutCount > 0 && !params.seenFeatures.has('blowout')) {
    unseen.push('blowout');
  }
  return unseen;
}

export function getDiaperReward(napLevel: number): number {
  return 4 + Math.floor((napLevel - 1) * 0.85);
}

export function getClearBonus(napLevel: number): number {
  return 10 + (napLevel - 1) * 5;
}

// Interior partition walls & furniture AABBs (corridors kept >= 2.4m wide)
export const APARTMENT_OBSTACLES: AABB[] = [
  // Partition wall between Nursery (top-left) and Bathroom (bottom-left) with wide doorway
  { id: 'wall_nurs_bath_left', minX: -7.2, maxX: -4.2, minZ: 0.45, maxZ: 0.75 },
  // Partition wall between Nursery/Bathroom wing and Hallway (open central doorway z: -1.4..1.8)
  { id: 'wall_wing_top', minX: -1.95, maxX: -1.65, minZ: -5.4, maxZ: -1.65 },
  { id: 'wall_wing_bot', minX: -1.95, maxX: -1.65, minZ: 1.95, maxZ: 5.4 },
  // Partition wall framing Kitchen entrance (open wide doorway z: -1.5..2.0)
  { id: 'wall_kitchen_top', minX: 2.35, maxX: 2.65, minZ: -5.4, maxZ: -1.7 },
  // Nursery Crib
  { id: 'crib', minX: -6.15, maxX: -4.05, minZ: -4.45, maxZ: -2.55 },
  // Nursery Changing Table
  { id: 'changing_table', minX: -6.95, maxX: -6.15, minZ: -1.5, maxZ: -0.1 },
  // Bathroom Tub
  { id: 'bathtub', minX: -6.95, maxX: -5.55, minZ: 2.4, maxZ: 5.05 },
  // Living Area Sofa (top-center)
  { id: 'sofa', minX: -0.75, maxX: 1.55, minZ: -4.85, maxZ: -3.65 },
  // Living Area Low Ottoman
  { id: 'ottoman', minX: 0.0, maxX: 0.85, minZ: -2.95, maxZ: -2.25 },
  // Kitchen Counter (top-right)
  { id: 'kitchen_counter', minX: 3.3, maxX: 6.95, minZ: -4.95, maxZ: -3.8 },
  // Kitchen Island (middle-right, plenty of space around)
  { id: 'kitchen_island', minX: 4.15, maxX: 5.65, minZ: -1.25, maxZ: 0.15 },
  // Kitchen Main Bin footprint
  { id: 'kitchen_bin', minX: 5.05, maxX: 5.95, minZ: 1.85, maxZ: 2.75 },
];

export function resolveCircleAgainstAABBs(
  x: number,
  z: number,
  radius: number,
  obstacles: AABB[] = APARTMENT_OBSTACLES,
): { x: number; z: number; collided: boolean } {
  let nx = Math.max(
    APARTMENT_BOUNDS.minX + radius + 0.12,
    Math.min(APARTMENT_BOUNDS.maxX - radius - 0.12, x),
  );
  let nz = Math.max(
    APARTMENT_BOUNDS.minZ + radius + 0.12,
    Math.min(APARTMENT_BOUNDS.maxZ - radius - 0.12, z),
  );
  let collided = nx !== x || nz !== z;

  for (let pass = 0; pass < 2; pass++) {
    for (const box of obstacles) {
      const closestX = Math.max(box.minX, Math.min(nx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(nz, box.maxZ));
      const dx = nx - closestX;
      const dz = nz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        collided = true;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          nx += (dx / dist) * overlap;
          nz += (dz / dist) * overlap;
        } else {
          const left = Math.abs(nx - box.minX);
          const right = Math.abs(box.maxX - nx);
          const top = Math.abs(nz - box.minZ);
          const bottom = Math.abs(box.maxZ - nz);
          const minEdge = Math.min(left, right, top, bottom);
          if (minEdge === left) nx = box.minX - radius;
          else if (minEdge === right) nx = box.maxX + radius;
          else if (minEdge === top) nz = box.minZ - radius;
          else nz = box.maxZ + radius;
        }
      }
    }
  }

  return { x: nx, z: nz, collided };
}

export function isPointClearOfObstacles(
  x: number,
  z: number,
  margin = 0.45,
): boolean {
  if (
    x < APARTMENT_BOUNDS.minX + margin ||
    x > APARTMENT_BOUNDS.maxX - margin ||
    z < APARTMENT_BOUNDS.minZ + margin ||
    z > APARTMENT_BOUNDS.maxZ - margin
  ) {
    return false;
  }
  for (const box of APARTMENT_OBSTACLES) {
    if (
      x >= box.minX - margin &&
      x <= box.maxX + margin &&
      z >= box.minZ - margin &&
      z <= box.maxZ + margin
    ) {
      return false;
    }
  }
  if (Math.hypot(x - KITCHEN_BIN_POS.x, z - KITCHEN_BIN_POS.z) < 1.35)
    return false;
  if (
    Math.hypot(x - BATHROOM_BIN_DOCK_POS.x, z - BATHROOM_BIN_DOCK_POS.z) < 1.1
  )
    return false;
  return true;
}

const DIAPER_LAYER_HEIGHT = 0.14;
const DIAPER_SUPPORT_RADIUS = 0.36;

// Concentric mountain layout centered right beside the crib (up to 36 slots across 5 tiers)
const MOUNTAIN_SLOTS: { dx: number; dz: number; layer: number }[] = [
  // Layer 0 core (7 slots right on the nursery rug beside crib)
  { dx: 0.0, dz: 0.0, layer: 0 },
  { dx: 0.42, dz: 0.12, layer: 0 },
  { dx: -0.42, dz: 0.14, layer: 0 },
  { dx: 0.22, dz: -0.36, layer: 0 },
  { dx: -0.24, dz: -0.34, layer: 0 },
  { dx: 0.18, dz: 0.42, layer: 0 },
  { dx: -0.22, dz: 0.44, layer: 0 },
  // Layer 1 core (2nd tier starts at 8th diaper)
  { dx: 0.08, dz: 0.04, layer: 1 },
  { dx: -0.22, dz: 0.08, layer: 1 },
  { dx: 0.24, dz: -0.18, layer: 1 },
  { dx: -0.14, dz: -0.2, layer: 1 },
  // Layer 2 core (3rd tier starts at 12th diaper)
  { dx: 0.0, dz: 0.0, layer: 2 },
  { dx: 0.2, dz: 0.1, layer: 2 },
  { dx: -0.18, dz: -0.06, layer: 2 },
  { dx: 0.04, dz: -0.22, layer: 2 },
  // Layer 0 outer ring (widens the base as the mountain grows past 15)
  { dx: 0.68, dz: -0.14, layer: 0 },
  { dx: -0.58, dz: -0.12, layer: 0 },
  { dx: 0.62, dz: 0.34, layer: 0 },
  { dx: -0.62, dz: 0.36, layer: 0 },
  { dx: 0.0, dz: -0.64, layer: 0 },
  // Layer 1 outer ring
  { dx: 0.02, dz: 0.28, layer: 1 },
  { dx: 0.38, dz: 0.18, layer: 1 },
  { dx: -0.36, dz: 0.2, layer: 1 },
  { dx: 0.04, dz: -0.42, layer: 1 },
  { dx: 0.42, dz: -0.04, layer: 1 },
  // Layer 2 outer
  { dx: -0.14, dz: 0.18, layer: 2 },
  { dx: 0.22, dz: -0.12, layer: 2 },
  { dx: -0.24, dz: -0.14, layer: 2 },
  // Layer 3 (4th tier, 5 slots)
  { dx: 0.02, dz: 0.02, layer: 3 },
  { dx: -0.12, dz: 0.06, layer: 3 },
  { dx: 0.14, dz: -0.08, layer: 3 },
  { dx: -0.06, dz: -0.14, layer: 3 },
  { dx: 0.1, dz: 0.12, layer: 3 },
  // Layer 4 (mountain peak, 3 slots)
  { dx: 0.0, dz: 0.0, layer: 4 },
  { dx: -0.08, dz: 0.05, layer: 4 },
  { dx: 0.08, dz: -0.05, layer: 4 },
];

export function generateDiapersForNap(
  napLevel: number,
  rng: () => number = Math.random,
  upgrades: UpgradeLevels = createInitialUpgrades(),
): DiaperItem[] {
  const count = getDiaperCountForNap(napLevel);
  const blowoutTarget = getBlowoutCountForNap(napLevel, upgrades);
  const items: DiaperItem[] = [];

  // Spread blowout diapers evenly toward upper-middle & outer pile spots
  const blowoutIndices = new Set<number>();
  if (blowoutTarget > 0) {
    const step = Math.max(1, Math.floor(count / blowoutTarget));
    for (let b = 0; b < blowoutTarget; b++) {
      const idx = Math.min(count - 1, b * step + 1);
      blowoutIndices.add(idx);
    }
  }

  for (let i = 0; i < count; i++) {
    const slot = MOUNTAIN_SLOTS[i % MOUNTAIN_SLOTS.length];
    const jitterScale = slot.layer === 0 ? 0.11 : 0.065;
    let x = CRIB_PILE_POS.x + slot.dx + (rng() - 0.5) * jitterScale;
    let z = CRIB_PILE_POS.z + slot.dz + (rng() - 0.5) * jitterScale;
    if (!isPointClearOfObstacles(x, z, 0.28)) {
      x = CRIB_PILE_POS.x + slot.dx;
      z = CRIB_PILE_POS.z + slot.dz;
    }
    const y = slot.layer * DIAPER_LAYER_HEIGHT;
    const tiltAmount = slot.layer > 0 ? 0.14 : 0.03;
    const isBlowout = blowoutIndices.has(i);

    items.push({
      id: i + 1,
      kind: isBlowout ? 'blowout' : 'standard',
      weight: isBlowout ? 2 : 1,
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      rotationY: rng() * Math.PI * 2,
      tiltX: (rng() - 0.5) * tiltAmount,
      tiltZ: (rng() - 0.5) * tiltAmount,
      spinVel: 0,
      tintIndex: i % 3,
      kickCooldown: 0,
      bounceSquash: 0,
    });
  }
  return items;
}

// Curated walkway plank locations (all verified obstacle-free and away from spawn/docks)
const CREAKING_PLANK_CANDIDATES: {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
}[] = [
  { x: -1.8, z: 0.15, halfW: 0.65, halfD: 0.42 }, // Nursery -> Hallway doorway threshold
  { x: 2.5, z: -0.2, halfW: 0.65, halfD: 0.45 }, // Hallway -> Kitchen doorway threshold
  { x: -3.05, z: -1.35, halfW: 0.55, halfD: 0.42 }, // Nursery corridor toward rug
  { x: 1.1, z: 1.35, halfW: 0.6, halfD: 0.42 }, // Central living-to-kitchen shortcut
  { x: -2.9, z: 1.85, halfW: 0.55, halfD: 0.4 }, // Bathroom approach lane
];

// Curated squeaky toy locations (off main spawn, clear of obstacles & planks, dodgeable)
const SQUEAKY_TOY_CANDIDATES: { x: number; z: number }[] = [
  { x: -0.3, z: -1.1 }, // Living room rug edge
  { x: 2.75, z: 1.15 }, // Kitchen lower threshold
  { x: -2.85, z: -0.15 }, // Nursery wing edge
  { x: 1.55, z: -1.55 }, // Upper hallway path
  { x: 3.45, z: 2.65 }, // Kitchen bin lower approach
];

export function generateCreakingPlanks(napLevel: number): CreakingPlank[] {
  if (napLevel <= 3) return [];
  const count = Math.min(
    CREAKING_PLANK_CANDIDATES.length,
    1 + Math.floor((napLevel - 4) / 3),
  );
  const planks: CreakingPlank[] = [];
  for (let i = 0; i < count; i++) {
    const idx = (i + (napLevel - 4)) % CREAKING_PLANK_CANDIDATES.length;
    const c = CREAKING_PLANK_CANDIDATES[idx];
    planks.push({
      id: i + 1,
      x: c.x,
      z: c.z,
      halfW: c.halfW,
      halfD: c.halfD,
      cooldown: 0,
      flashTimer: 0,
    });
  }
  return planks;
}

export function generateSqueakyToys(napLevel: number): SqueakyToy[] {
  if (napLevel <= 4) return [];
  const count = Math.min(
    SQUEAKY_TOY_CANDIDATES.length,
    1 + Math.floor((napLevel - 5) / 3),
  );
  const toys: SqueakyToy[] = [];
  for (let i = 0; i < count; i++) {
    const idx = (i * 2 + (napLevel - 5)) % SQUEAKY_TOY_CANDIDATES.length;
    const c = SQUEAKY_TOY_CANDIDATES[idx];
    // Ensure not spawned right on Dad spawn
    if (Math.hypot(c.x - DAD_SPAWN_POS.x, c.z - DAD_SPAWN_POS.z) < 0.9) {
      continue;
    }
    toys.push({
      id: i + 1,
      x: c.x,
      z: c.z,
      radius: 0.28,
      rotationY: (i * 1.1 + napLevel * 0.6) % (Math.PI * 2),
      variant: i % 2,
      cooldown: 0,
      squash: 0,
    });
  }
  return toys;
}

export function checkCreakingPlankTrigger(
  dadPos: Vec2,
  plank: CreakingPlank,
  isTiptoeing: boolean,
  speed: number,
): boolean {
  if (isTiptoeing || speed < 0.45 || plank.cooldown > 0) return false;
  const pad = DAD_RADIUS * 0.55;
  return (
    Math.abs(dadPos.x - plank.x) <= plank.halfW + pad &&
    Math.abs(dadPos.z - plank.z) <= plank.halfD + pad
  );
}

export function checkSqueakyToyTrigger(
  dadPos: Vec2,
  toy: SqueakyToy,
  speed: number,
): boolean {
  if (speed < 0.25 || toy.cooldown > 0) return false;
  return (
    Math.hypot(dadPos.x - toy.x, dadPos.z - toy.z) <=
    DAD_RADIUS + toy.radius
  );
}

export function distanceBetween(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function calculateNoiseRate(params: {
  speed: number;
  baseSpeed: number;
  dadPos: Vec2;
  isTiptoeing: boolean;
  upgrades: UpgradeLevels;
  hushActive?: boolean;
}): number {
  const { speed, baseSpeed, dadPos, isTiptoeing, upgrades, hushActive } = params;
  if (speed < 0.15) return 0;

  const cribDist = distanceBetween(dadPos, CRIB_POS);
  const proximity = 1 / (1 + Math.max(0, cribDist - 1.4) * 0.4);
  const speedRatio = speed / Math.max(1, baseSpeed);
  const tiptoeFactor = isTiptoeing ? 0.14 : 1.0;
  const rugFactor = getNoiseMultiplier(upgrades);
  const hushFactor = hushActive ? 0.22 : 1.0;

  return 11.2 * speedRatio * proximity * tiptoeFactor * rugFactor * hushFactor;
}

export function calculateKickNoiseBurst(
  diaperPos: Vec2,
  upgrades: UpgradeLevels,
): number {
  const cribDist = distanceBetween(diaperPos, CRIB_POS);
  const proximity = 1 / (1 + Math.max(0, cribDist - 1.4) * 0.4);
  const rugFactor = getNoiseMultiplier(upgrades);
  const kickMuffle = 1 - (upgrades.kick - 1) * 0.11;
  return 7.2 * proximity * rugFactor * Math.max(0.42, kickMuffle);
}

export function calculateThrowNoiseBurst(
  diaperPos: Vec2,
  upgrades: UpgradeLevels,
): number {
  const cribDist = distanceBetween(diaperPos, CRIB_POS);
  const proximity = 1 / (1 + Math.max(0, cribDist - 1.4) * 0.4);
  const rugFactor = getNoiseMultiplier(upgrades);
  const throwMuffle = 1 - Math.max(0, upgrades.throw - 1) * 0.09;
  return 4.0 * proximity * rugFactor * Math.max(0.48, throwMuffle);
}

export function calculateHazardNoiseBurst(
  hazardPos: Vec2,
  baseBurst: number,
  upgrades: UpgradeLevels,
  hushActive = false,
): number {
  const cribDist = distanceBetween(hazardPos, CRIB_POS);
  const proximity = 0.55 + 0.65 / (1 + Math.max(0, cribDist - 1.8) * 0.28);
  const rugFactor = getNoiseMultiplier(upgrades);
  const hushFactor = hushActive ? 0.35 : 1.0;
  return baseBurst * proximity * rugFactor * hushFactor;
}

export function stepDiaperPhysics(
  diaper: DiaperItem,
  dt: number,
  obstacles: AABB[] = APARTMENT_OBSTACLES,
  curvedTargets: Vec2[] = [],
  curvedStrength = 0,
): { bounced: boolean } {
  if (diaper.kickCooldown > 0) {
    diaper.kickCooldown = Math.max(0, diaper.kickCooldown - dt);
  }
  if (diaper.bounceSquash > 0) {
    diaper.bounceSquash = Math.max(0, diaper.bounceSquash - dt * 4.5);
  }

  const speed = Math.hypot(diaper.vx, diaper.vz);
  let bounced = false;

  if (speed >= 0.02) {
    // Guided Kick upgrade: gently curve velocity vector toward nearest eligible bin ahead
    if (curvedStrength > 0 && curvedTargets.length > 0 && speed > 0.8) {
      const dirX = diaper.vx / speed;
      const dirZ = diaper.vz / speed;
      let bestTarget: Vec2 | null = null;
      let bestScore = Infinity;

      for (const target of curvedTargets) {
        const tx = target.x - diaper.x;
        const tz = target.z - diaper.z;
        const dist = Math.hypot(tx, tz);
        if (dist < 0.35) continue;
        const dot = (tx / dist) * dirX + (tz / dist) * dirZ;
        if (dot > -0.1) {
          const score = dist * (1.35 - dot * 0.5);
          if (score < bestScore) {
            bestScore = score;
            bestTarget = target;
          }
        }
      }

      if (bestTarget) {
        const tx = bestTarget.x - diaper.x;
        const tz = bestTarget.z - diaper.z;
        const dist = Math.hypot(tx, tz) || 1;
        const wantX = tx / dist;
        const wantZ = tz / dist;
        const turnRate = Math.min(1, curvedStrength * dt);
        const blendedX = dirX + (wantX - dirX) * turnRate;
        const blendedZ = dirZ + (wantZ - dirZ) * turnRate;
        const bLen = Math.hypot(blendedX, blendedZ) || 1;
        diaper.vx = (blendedX / bLen) * speed;
        diaper.vz = (blendedZ / bLen) * speed;
      }
    }

    const nextX = diaper.x + diaper.vx * dt;
    const nextZ = diaper.z + diaper.vz * dt;
    const diaperRadius = diaper.kind === 'blowout' ? 0.28 : 0.24;

    const resX = resolveCircleAgainstAABBs(
      nextX,
      diaper.z,
      diaperRadius,
      obstacles,
    );
    if (resX.collided) {
      diaper.vx = -diaper.vx * 0.55;
      bounced = true;
    } else {
      diaper.x = resX.x;
    }

    const resZ = resolveCircleAgainstAABBs(
      diaper.x,
      nextZ,
      diaperRadius,
      obstacles,
    );
    if (resZ.collided) {
      diaper.vz = -diaper.vz * 0.55;
      bounced = true;
    } else {
      diaper.z = resZ.z;
    }

    const damping = Math.exp(-3.6 * dt);
    diaper.vx *= damping;
    diaper.vz *= damping;
    diaper.rotationY += diaper.spinVel * dt;
    diaper.spinVel *= damping;
    diaper.tiltX *= damping;
    diaper.tiltZ *= damping;

    if (bounced) {
      diaper.bounceSquash = 0.35;
    }
  } else {
    diaper.vx = 0;
    diaper.vz = 0;
    diaper.spinVel = 0;
  }

  if (diaper.y > 0 || diaper.vy !== 0) {
    diaper.vy -= 14.0 * dt;
    diaper.y += diaper.vy * dt;
    if (diaper.y <= 0) {
      diaper.y = 0;
      if (diaper.vy < -1.5) {
        diaper.bounceSquash = Math.max(diaper.bounceSquash, 0.22);
      }
      diaper.vy = 0;
      diaper.tiltX = 0;
      diaper.tiltZ = 0;
    }
  }

  return { bounced };
}

export function settleDiaperMountain(diapers: DiaperItem[], dt: number): void {
  for (let i = 0; i < diapers.length; i++) {
    const d = diapers[i];
    if (d.y <= 0.001) continue;
    if (Math.hypot(d.vx, d.vz) > 0.4) continue;

    let highestSupportY = 0;
    for (let j = 0; j < diapers.length; j++) {
      if (i === j) continue;
      const other = diapers[j];
      if (other.y < d.y - 0.04) {
        const dist = Math.hypot(d.x - other.x, d.z - other.z);
        if (dist <= DIAPER_SUPPORT_RADIUS) {
          highestSupportY = Math.max(
            highestSupportY,
            other.y + DIAPER_LAYER_HEIGHT,
          );
        }
      }
    }

    if (d.y > highestSupportY + 0.01) {
      d.y = Math.max(highestSupportY, d.y - 2.4 * dt);
      if (d.y <= 0.01) {
        d.y = 0;
        d.tiltX = 0;
        d.tiltZ = 0;
      }
    }
  }
}

export function canPickupDiaper(
  dadPos: Vec2,
  diaper: DiaperItem,
  carriedWeight: number,
  carryCapacity: number,
  carryingMiniBin: boolean,
  pushingCart = false,
): boolean {
  if (carryingMiniBin || pushingCart) return false;
  if (carriedWeight + diaper.weight > carryCapacity) return false;
  if (diaper.kickCooldown > 0.15) return false;
  return distanceBetween(dadPos, diaper) <= PICKUP_RADIUS;
}

export function canKickDiaper(
  dadPos: Vec2,
  diaper: DiaperItem,
  upgrades: UpgradeLevels,
  carriedWeight: number,
  carryCapacity: number,
  carryingMiniBin: boolean,
  forceKickPressed: boolean,
  pushingCart = false,
): boolean {
  if (upgrades.kick <= 0) return false;
  if (diaper.kickCooldown > 0) return false;
  const dist = distanceBetween(dadPos, diaper);
  if (forceKickPressed) {
    return dist <= 1.25;
  }
  if (
    carryingMiniBin ||
    pushingCart ||
    carriedWeight + diaper.weight > carryCapacity
  ) {
    return dist <= PICKUP_RADIUS + 0.08;
  }
  return false;
}

export function applyKickToDiaper(
  diaper: DiaperItem,
  dirX: number,
  dirZ: number,
  upgrades: UpgradeLevels,
): void {
  const len = Math.hypot(dirX, dirZ) || 1;
  const speed =
    getKickSpeed(upgrades) * (diaper.kind === 'blowout' ? 0.86 : 1.0);
  diaper.vx = (dirX / len) * speed;
  diaper.vz = (dirZ / len) * speed;
  diaper.vy = 1.65;
  diaper.spinVel = (Math.random() > 0.5 ? 1 : -1) * 7.5;
  diaper.kickCooldown = 0.35;
  diaper.bounceSquash = 0.45;
}

export function tryDepositToKitchenBin(params: {
  pos: Vec2;
  carriedDiapers: number;
  carryingMiniBin: boolean;
  miniBinStored: number;
  pushingCart?: boolean;
  rollingCartStored?: number;
}): {
  deposited: number;
  newCarried: number;
  newCarryingMiniBin: boolean;
  newMiniBinStored: number;
  newPushingCart: boolean;
  newRollingCartStored: number;
} {
  const {
    pos,
    carriedDiapers,
    carryingMiniBin,
    miniBinStored,
    pushingCart = false,
    rollingCartStored = 0,
  } = params;
  if (distanceBetween(pos, KITCHEN_BIN_POS) > KITCHEN_BIN_RADIUS) {
    return {
      deposited: 0,
      newCarried: carriedDiapers,
      newCarryingMiniBin: carryingMiniBin,
      newMiniBinStored: miniBinStored,
      newPushingCart: pushingCart,
      newRollingCartStored: rollingCartStored,
    };
  }

  let deposited = 0;
  let newCarried = carriedDiapers;
  let newCarryingMiniBin = carryingMiniBin;
  let newMiniBinStored = miniBinStored;
  let newPushingCart = pushingCart;
  let newRollingCartStored = rollingCartStored;

  if (carryingMiniBin && miniBinStored > 0) {
    deposited += miniBinStored;
    newMiniBinStored = 0;
  }
  if (pushingCart && rollingCartStored > 0) {
    deposited += rollingCartStored;
    newRollingCartStored = 0;
  }
  if (carriedDiapers > 0) {
    deposited += carriedDiapers;
    newCarried = 0;
  }

  return {
    deposited,
    newCarried,
    newCarryingMiniBin,
    newMiniBinStored,
    newPushingCart,
    newRollingCartStored,
  };
}

export function tryDepositToMiniBin(params: {
  pos: Vec2;
  miniBinPos?: Vec2;
  miniBinPurchased: boolean;
  carryingMiniBin: boolean;
  carriedDiapers: number;
  miniBinStored: number;
  miniBinCapacity?: number;
}): { storedNow: number; newCarried: number; newMiniBinStored: number } {
  const {
    pos,
    miniBinPos = BATHROOM_BIN_DOCK_POS,
    miniBinPurchased,
    carryingMiniBin,
    carriedDiapers,
    miniBinStored,
    miniBinCapacity = MINI_BIN_CAPACITY,
  } = params;
  if (!miniBinPurchased || carryingMiniBin || carriedDiapers <= 0) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newMiniBinStored: miniBinStored,
    };
  }
  if (distanceBetween(pos, miniBinPos) > BATHROOM_BIN_RADIUS) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newMiniBinStored: miniBinStored,
    };
  }
  const space = miniBinCapacity - miniBinStored;
  if (space <= 0) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newMiniBinStored: miniBinStored,
    };
  }
  const transfer = Math.min(space, carriedDiapers);
  return {
    storedNow: transfer,
    newCarried: carriedDiapers - transfer,
    newMiniBinStored: miniBinStored + transfer,
  };
}

export function tryPickupWholeMiniBin(params: {
  pos: Vec2;
  miniBinPos?: Vec2;
  miniBinPurchased: boolean;
  carryingMiniBin: boolean;
  miniBinStored: number;
  carriedDiapers: number;
  miniBinCapacity?: number;
  pushingCart?: boolean;
}): {
  pickedUp: boolean;
  newCarryingMiniBin: boolean;
  newMiniBinStored: number;
  newCarriedDiapers: number;
  droppedFromHands: number;
} {
  const {
    pos,
    miniBinPos = BATHROOM_BIN_DOCK_POS,
    miniBinPurchased,
    carryingMiniBin,
    miniBinStored,
    carriedDiapers,
    pushingCart = false,
  } = params;
  if (!miniBinPurchased || carryingMiniBin || pushingCart) {
    return {
      pickedUp: false,
      newCarryingMiniBin: carryingMiniBin,
      newMiniBinStored: miniBinStored,
      newCarriedDiapers: carriedDiapers,
      droppedFromHands: 0,
    };
  }
  if (distanceBetween(pos, miniBinPos) > BATHROOM_BIN_RADIUS + 0.25) {
    return {
      pickedUp: false,
      newCarryingMiniBin: carryingMiniBin,
      newMiniBinStored: miniBinStored,
      newCarriedDiapers: carriedDiapers,
      droppedFromHands: 0,
    };
  }
  // Grabbing the mini-bin uses both hands, dropping any nappies still held
  return {
    pickedUp: true,
    newCarryingMiniBin: true,
    newMiniBinStored: miniBinStored,
    newCarriedDiapers: 0,
    droppedFromHands: carriedDiapers,
  };
}

export function tryDropMiniBin(params: {
  dadPos: Vec2;
  facing: number;
  carryingMiniBin: boolean;
  obstacles?: AABB[];
}): {
  dropped: boolean;
  newCarryingMiniBin: boolean;
  dropPos: Vec2;
} {
  const {
    dadPos,
    facing,
    carryingMiniBin,
    obstacles = APARTMENT_OBSTACLES,
  } = params;
  if (!carryingMiniBin) {
    return {
      dropped: false,
      newCarryingMiniBin: false,
      dropPos: { ...dadPos },
    };
  }
  const rawX = dadPos.x + Math.sin(facing) * 0.68;
  const rawZ = dadPos.z + Math.cos(facing) * 0.68;
  const resolved = resolveCircleAgainstAABBs(rawX, rawZ, 0.32, obstacles);
  return {
    dropped: true,
    newCarryingMiniBin: false,
    dropPos: { x: resolved.x, z: resolved.z },
  };
}

export function tryDepositToRollingCart(params: {
  pos: Vec2;
  cartPos?: Vec2;
  rollingCartPurchased: boolean;
  pushingCart: boolean;
  carriedDiapers: number;
  rollingCartStored: number;
  rollingCartCapacity: number;
}): { storedNow: number; newCarried: number; newRollingCartStored: number } {
  const {
    pos,
    cartPos = ROLLING_CART_DOCK_POS,
    rollingCartPurchased,
    pushingCart,
    carriedDiapers,
    rollingCartStored,
    rollingCartCapacity,
  } = params;
  if (!rollingCartPurchased || pushingCart || carriedDiapers <= 0) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newRollingCartStored: rollingCartStored,
    };
  }
  if (distanceBetween(pos, cartPos) > ROLLING_CART_RADIUS) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newRollingCartStored: rollingCartStored,
    };
  }
  const space = rollingCartCapacity - rollingCartStored;
  if (space <= 0) {
    return {
      storedNow: 0,
      newCarried: carriedDiapers,
      newRollingCartStored: rollingCartStored,
    };
  }
  const transfer = Math.min(space, carriedDiapers);
  return {
    storedNow: transfer,
    newCarried: carriedDiapers - transfer,
    newRollingCartStored: rollingCartStored + transfer,
  };
}

export function tryTogglePushRollingCart(params: {
  pos: Vec2;
  cartPos: Vec2;
  rollingCartPurchased: boolean;
  pushingCart: boolean;
  carryingMiniBin: boolean;
  rollingCartStored: number;
  rollingCartCapacity: number;
  carriedDiapers: number;
}): {
  toggled: boolean;
  newPushingCart: boolean;
  newRollingCartStored: number;
  newCarriedDiapers: number;
  droppedFromHands: number;
} {
  const {
    pos,
    cartPos,
    rollingCartPurchased,
    pushingCart,
    carryingMiniBin,
    rollingCartStored,
    carriedDiapers,
  } = params;
  if (!rollingCartPurchased || carryingMiniBin) {
    return {
      toggled: false,
      newPushingCart: pushingCart,
      newRollingCartStored: rollingCartStored,
      newCarriedDiapers: carriedDiapers,
      droppedFromHands: 0,
    };
  }
  if (pushingCart) {
    // Release/park the cart right where it is
    return {
      toggled: true,
      newPushingCart: false,
      newRollingCartStored: rollingCartStored,
      newCarriedDiapers: carriedDiapers,
      droppedFromHands: 0,
    };
  }
  if (distanceBetween(pos, cartPos) > ROLLING_CART_RADIUS + 0.3) {
    return {
      toggled: false,
      newPushingCart: pushingCart,
      newRollingCartStored: rollingCartStored,
      newCarriedDiapers: carriedDiapers,
      droppedFromHands: 0,
    };
  }
  // Grabbing the rolling cart uses both hands, dropping any nappies still held
  return {
    toggled: true,
    newPushingCart: true,
    newRollingCartStored: rollingCartStored,
    newCarriedDiapers: 0,
    droppedFromHands: carriedDiapers,
  };
}

export function isNapVictory(params: {
  floorDiapersCount: number;
  carriedDiapers: number;
  miniBinStored: number;
  rollingCartStored?: number;
}): boolean {
  return (
    params.floorDiapersCount === 0 &&
    params.carriedDiapers === 0 &&
    params.miniBinStored === 0 &&
    (params.rollingCartStored ?? 0) === 0
  );
}

export function getUpgradeLockReason(
  id: UpgradeId,
  upgrades: UpgradeLevels,
): string | null {
  if (id === 'curvedKick' && upgrades.kick < 1) {
    return 'Requires Soft Footwork';
  }
  return null;
}

export function createThrownDiaper(params: {
  id: number;
  kind: 'standard' | 'blowout';
  dadPos: Vec2;
  dirX: number;
  dirZ: number;
  upgrades: UpgradeLevels;
  rng?: () => number;
}): DiaperItem {
  const {
    id,
    kind,
    dadPos,
    dirX,
    dirZ,
    upgrades,
    rng = Math.random,
  } = params;
  const len = Math.hypot(dirX, dirZ) || 1;
  const baseNx = dirX / len;
  const baseNz = dirZ / len;
  const baseAngle = Math.atan2(baseNz, baseNx);
  const angleSpread = (rng() - 0.5) * 0.34; // ~±9.7 deg natural human toss spread
  const thrownAngle = baseAngle + angleSpread;
  const nx = Math.cos(thrownAngle);
  const nz = Math.sin(thrownAngle);

  const throwStats = getThrowStats(upgrades);
  const baseThrowSpeed = throwStats.unlocked ? throwStats.speed : 5.5;
  const speedVariance = 0.88 + rng() * 0.24;
  const vyVariance = 0.9 + rng() * 0.22;
  const throwSpeed =
    (baseThrowSpeed + upgrades.speed * 0.18) *
    (kind === 'blowout' ? 0.88 : 1.0) *
    speedVariance;
  const throwVy =
    (throwStats.unlocked ? throwStats.vy : 2.3) *
    (kind === 'blowout' ? 0.92 : 1.0) *
    vyVariance;

  const spawnPos = resolveCircleAgainstAABBs(
    dadPos.x + nx * 0.44,
    dadPos.z + nz * 0.44,
    kind === 'blowout' ? 0.28 : 0.24,
  );

  return {
    id,
    kind,
    weight: kind === 'blowout' ? 2 : 1,
    x: spawnPos.x,
    y: 0.62,
    z: spawnPos.z,
    vx: nx * throwSpeed,
    vy: throwVy,
    vz: nz * throwSpeed,
    rotationY: Math.atan2(nx, nz),
    tiltX: 0.08 + (rng() - 0.5) * 0.24,
    tiltZ: (rng() - 0.5) * 0.24,
    spinVel: (rng() > 0.5 ? 1 : -1) * (4.5 + rng() * 5.0),
    tintIndex: id % 3,
    kickCooldown: 0.42,
    bounceSquash: 0.25,
  };
}

export function purchaseUpgrade(
  stars: number,
  upgrades: UpgradeLevels,
  id: UpgradeId,
  bypassRequirements = false,
): { success: boolean; newStars: number; newUpgrades: UpgradeLevels } {
  const def = UPGRADE_CATALOG.find((u) => u.id === id);
  if (!def) return { success: false, newStars: stars, newUpgrades: upgrades };
  const current = upgrades[id];
  if (current >= def.maxLevel) {
    return { success: false, newStars: stars, newUpgrades: upgrades };
  }
  if (!bypassRequirements && getUpgradeLockReason(id, upgrades) !== null) {
    return { success: false, newStars: stars, newUpgrades: upgrades };
  }
  const cost = bypassRequirements ? 0 : getUpgradeCost(def, current);
  if (stars < cost) {
    return { success: false, newStars: stars, newUpgrades: upgrades };
  }
  return {
    success: true,
    newStars: stars - cost,
    newUpgrades: { ...upgrades, [id]: current + 1 },
  };
}
