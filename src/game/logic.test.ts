import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyKickToDiaper,
  calculateKickNoiseBurst,
  calculateNoiseRate,
  canKickDiaper,
  canPickupDiaper,
  createInitialUpgrades,
  generateDiapersForNap,
  getCarryCapacity,
  getDiaperCountForNap,
  getMoveSpeed,
  hasMiniBinUpgrade,
  isNapVictory,
  purchaseUpgrade,
  resolveCircleAgainstAABBs,
  settleDiaperMountain,
  stepDiaperPhysics,
  tryDepositToKitchenBin,
  tryDepositToMiniBin,
  tryPickupWholeMiniBin,
} from './logic';
import {
  BATHROOM_BIN_DOCK_POS,
  CRIB_PILE_POS,
  CRIB_POS,
  DAD_SPAWN_POS,
  KITCHEN_BIN_POS,
  MINI_BIN_CAPACITY,
} from './types';

test('initial upgrades start with carry 1, no kick, no mini-bin, and small diaper count', () => {
  const upgrades = createInitialUpgrades();
  assert.equal(getCarryCapacity(upgrades), 1);
  assert.equal(hasMiniBinUpgrade(upgrades), false);
  assert.equal(upgrades.kick, 0);
  assert.equal(getDiaperCountForNap(1), 4);
});

test('purchasing upgrades deducts stars and increases stats', () => {
  let upgrades = createInitialUpgrades();
  let stars = 100;

  const r1 = purchaseUpgrade(stars, upgrades, 'carry');
  assert.equal(r1.success, true);
  stars = r1.newStars;
  upgrades = r1.newUpgrades;
  assert.equal(getCarryCapacity(upgrades), 2);
  assert.equal(stars, 80);

  const r2 = purchaseUpgrade(stars, upgrades, 'speed');
  assert.equal(r2.success, true);
  assert.ok(getMoveSpeed(r2.newUpgrades) > getMoveSpeed(upgrades));

  const r3 = purchaseUpgrade(10, upgrades, 'miniBin');
  assert.equal(r3.success, false);
});

test('all diapers spawn near the crib and stack into a mountain as count grows', () => {
  const res = resolveCircleAgainstAABBs(DAD_SPAWN_POS.x, DAD_SPAWN_POS.z, 0.36);
  assert.equal(res.collided, false);

  const nap1 = generateDiapersForNap(1, () => 0.5);
  assert.equal(nap1.length, 4);
  for (const d of nap1) {
    assert.ok(Math.hypot(d.x - CRIB_PILE_POS.x, d.z - CRIB_PILE_POS.z) <= 1.2);
    assert.equal(resolveCircleAgainstAABBs(d.x, d.z, 0.24).collided, false);
  }

  const nap5 = generateDiapersForNap(5, () => 0.5);
  assert.equal(nap5.length, getDiaperCountForNap(5));
  const maxY = Math.max(...nap5.map((d) => d.y));
  assert.ok(maxY >= 0.28, `expected stacked mountain height >= 0.28, got ${maxY}`);
  for (const d of nap5) {
    assert.ok(Math.hypot(d.x - CRIB_PILE_POS.x, d.z - CRIB_PILE_POS.z) <= 1.2);
    assert.equal(resolveCircleAgainstAABBs(d.x, d.z, 0.24).collided, false);
  }

  // Removing base layer allows top diapers to settle downward
  const stackedOnly = nap5.filter((d) => d.y > 0.2);
  const beforeY = stackedOnly[0].y;
  settleDiaperMountain(stackedOnly, 0.05);
  assert.ok(stackedOnly[0].y < beforeY);
});

test('kick upgrade allows kicking floor diapers when arms are full or Space is pressed', () => {
  const upgrades = createInitialUpgrades();
  const diaper = {
    id: 1,
    x: 0.5,
    y: 0,
    z: 0.6,
    vx: 0,
    vy: 0,
    vz: 0,
    rotationY: 0,
    tiltX: 0,
    tiltZ: 0,
    spinVel: 0,
    tintIndex: 0,
    kickCooldown: 0,
    bounceSquash: 0,
  };

  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 1, 1, false, true), false);

  upgrades.kick = 1;
  // Arms full (1/1) auto-kick when walking over
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 1, 1, false, false), true);
  // Arms not full (0/1) only kicks if forceKickPressed
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 0, 1, false, false), false);
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 0, 1, false, true), true);

  applyKickToDiaper(diaper, 1, 0, upgrades);
  assert.ok(diaper.vx > 5);
  const startX = diaper.x;
  stepDiaperPhysics(diaper, 0.05);
  assert.ok(diaper.x > startX);
});

test('bathroom mini-bin holds up to 5 diapers and can be carried whole to kitchen bin', () => {
  // Store 3 diapers from dad arms into bathroom mini-bin
  const storeRes = tryDepositToMiniBin({
    pos: BATHROOM_BIN_DOCK_POS,
    miniBinPurchased: true,
    carryingMiniBin: false,
    carriedDiapers: 3,
    miniBinStored: 3,
  });
  assert.equal(storeRes.storedNow, 2); // capped at MINI_BIN_CAPACITY (5)
  assert.equal(storeRes.newMiniBinStored, MINI_BIN_CAPACITY);
  assert.equal(storeRes.newCarried, 1);

  // Pick up whole mini-bin
  const pickRes = tryPickupWholeMiniBin({
    pos: BATHROOM_BIN_DOCK_POS,
    miniBinPurchased: true,
    carryingMiniBin: false,
    miniBinStored: 5,
    carriedDiapers: 0,
  });
  assert.equal(pickRes.pickedUp, true);
  assert.equal(pickRes.newCarryingMiniBin, true);

  // Cannot pick up floor diapers while carrying mini-bin
  assert.equal(
    canPickupDiaper(
      DAD_SPAWN_POS,
      {
        id: 1,
        x: DAD_SPAWN_POS.x,
        y: 0,
        z: DAD_SPAWN_POS.z,
        vx: 0,
        vy: 0,
        vz: 0,
        rotationY: 0,
        tiltX: 0,
        tiltZ: 0,
        spinVel: 0,
        tintIndex: 0,
        kickCooldown: 0,
        bounceSquash: 0,
      },
      0,
      3,
      true,
    ),
    false,
  );

  // Deposit whole mini-bin at kitchen bin
  const dumpRes = tryDepositToKitchenBin({
    pos: KITCHEN_BIN_POS,
    carriedDiapers: 0,
    carryingMiniBin: true,
    miniBinStored: 5,
  });
  assert.equal(dumpRes.deposited, 5);
  assert.equal(dumpRes.newCarryingMiniBin, false);
  assert.equal(dumpRes.newMiniBinStored, 0);
});

test('noise scales with crib proximity, tiptoe, and quiet rug upgrades', () => {
  const upgrades = createInitialUpgrades();
  const baseSpeed = getMoveSpeed(upgrades);

  const nearNormal = calculateNoiseRate({
    speed: baseSpeed,
    baseSpeed,
    dadPos: { x: CRIB_POS.x + 1.5, z: CRIB_POS.z },
    isTiptoeing: false,
    upgrades,
  });
  const farNormal = calculateNoiseRate({
    speed: baseSpeed,
    baseSpeed,
    dadPos: KITCHEN_BIN_POS,
    isTiptoeing: false,
    upgrades,
  });
  const nearTiptoe = calculateNoiseRate({
    speed: baseSpeed * 0.6,
    baseSpeed,
    dadPos: { x: CRIB_POS.x + 1.5, z: CRIB_POS.z },
    isTiptoeing: true,
    upgrades,
  });

  assert.ok(nearNormal > farNormal * 2);
  assert.ok(nearTiptoe < nearNormal * 0.2);

  const kickNoiseBase = calculateKickNoiseBurst(CRIB_POS, upgrades);
  upgrades.quietRugs = 2;
  const kickNoiseMuffled = calculateKickNoiseBurst(CRIB_POS, upgrades);
  assert.ok(kickNoiseMuffled < kickNoiseBase);
});

test('nap victory requires floor, arms, and bathroom mini-bin all empty', () => {
  assert.equal(
    isNapVictory({ floorDiapersCount: 0, carriedDiapers: 0, miniBinStored: 2 }),
    false,
  );
  assert.equal(
    isNapVictory({ floorDiapersCount: 0, carriedDiapers: 1, miniBinStored: 0 }),
    false,
  );
  assert.equal(
    isNapVictory({ floorDiapersCount: 0, carriedDiapers: 0, miniBinStored: 0 }),
    true,
  );
});
