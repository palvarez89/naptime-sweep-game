import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyKickToDiaper,
  applyPacifierSoothe,
  calculateKickNoiseBurst,
  calculateNoiseRate,
  canKickDiaper,
  canPickupDiaper,
  checkCreakingPlankTrigger,
  checkSqueakyToyTrigger,
  createInitialUpgrades,
  createThrownDiaper,
  generateCreakingPlanks,
  generateDiapersForNap,
  generateSqueakyToys,
  getBlowoutCountForNap,
  getCarryCapacity,
  getClearBonus,
  getCurvedKickStrength,
  getDiaperCountForNap,
  getDiaperReward,
  getMoveSpeed,
  getRollingCartCapacity,
  getThrowStats,
  getTotalMaxUpgradeCost,
  getUnseenLevelFeatures,
  getUpgradeLockReason,
  hasMiniBinUpgrade,
  hasRollingCartUpgrade,
  isNapVictory,
  isPointClearOfObstacles,
  purchaseUpgrade,
  resolveCircleAgainstAABBs,
  settleDiaperMountain,
  stepDiaperPhysics,
  tryDepositToKitchenBin,
  tryDepositToMiniBin,
  tryDepositToRollingCart,
  tryDropMiniBin,
  tryPickupWholeMiniBin,
  tryTogglePushRollingCart,
  APARTMENT_OBSTACLES,
} from './logic';
import {
  BATHROOM_BIN_DOCK_POS,
  CRIB_PILE_POS,
  CRIB_POS,
  DAD_SPAWN_POS,
  DiaperItem,
  KITCHEN_BIN_POS,
  LevelFeatureId,
  MINI_BIN_CAPACITY,
  ROLLING_CART_BASE_CAPACITY,
  ROLLING_CART_DOCK_POS,
} from './types';

function makeDiaper(overrides: Partial<DiaperItem> = {}): DiaperItem {
  return {
    id: 1,
    kind: 'standard',
    weight: 1,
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
    ...overrides,
  };
}

test('initial upgrades start with carry 1, no kick, no mini-bin, no cart, and small diaper count', () => {
  const upgrades = createInitialUpgrades();
  assert.equal(getCarryCapacity(upgrades), 1);
  assert.equal(hasMiniBinUpgrade(upgrades), false);
  assert.equal(hasRollingCartUpgrade(upgrades), false);
  assert.equal(upgrades.kick, 0);
  assert.equal(upgrades.throw, 0);
  assert.equal(upgrades.pacifier, 0);
  assert.equal(getDiaperCountForNap(1), 4);
  assert.equal(getBlowoutCountForNap(3), 0);
});

test('purchasing upgrades deducts stars and increases stats', () => {
  let upgrades = createInitialUpgrades();
  let stars = 150;

  const r1 = purchaseUpgrade(stars, upgrades, 'carry');
  assert.equal(r1.success, true);
  stars = r1.newStars;
  upgrades = r1.newUpgrades;
  assert.equal(getCarryCapacity(upgrades), 2);
  assert.equal(stars, 115);

  const r2 = purchaseUpgrade(stars, upgrades, 'speed');
  assert.equal(r2.success, true);
  assert.ok(getMoveSpeed(r2.newUpgrades) > getMoveSpeed(upgrades));

  const r3 = purchaseUpgrade(10, upgrades, 'miniBin');
  assert.equal(r3.success, false);
});

test('economy pacing prevents maxing upgrades before Nap #10 and unlocks full mastery around Nap #25+', () => {
  const totalMaxCost = getTotalMaxUpgradeCost();

  const carryUnlocked = { ...createInitialUpgrades(), carry: 1 };
  let cumulativeByNap10 = 0;
  let cumulativeByNap28 = 0;
  for (let nap = 1; nap <= 28; nap++) {
    const diatoms = generateDiapersForNap(
      nap,
      () => 0.5,
      nap >= 4 ? carryUnlocked : createInitialUpgrades(),
    );
    const totalWeight = diatoms.reduce((acc, d) => acc + d.weight, 0);
    const reward = totalWeight * getDiaperReward(nap) + getClearBonus(nap) + 12;
    if (nap <= 10) cumulativeByNap10 += reward;
    cumulativeByNap28 += reward;
  }

  assert.ok(
    cumulativeByNap10 < totalMaxCost * 0.2,
    `expected Nap 10 stars (${cumulativeByNap10}) to be well below total max cost (${totalMaxCost})`,
  );
  assert.ok(
    cumulativeByNap28 >= totalMaxCost,
    `expected Nap 28 cumulative stars (${cumulativeByNap28}) to reach total max cost (${totalMaxCost})`,
  );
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
    assert.ok(Math.hypot(d.x - CRIB_PILE_POS.x, d.z - CRIB_PILE_POS.z) <= 1.25);
    assert.equal(resolveCircleAgainstAABBs(d.x, d.z, 0.24).collided, false);
  }

  const stackedOnly = nap5.filter((d) => d.y > 0.2);
  const beforeY = stackedOnly[0].y;
  settleDiaperMountain(stackedOnly, 0.05);
  assert.ok(stackedOnly[0].y < beforeY);
});

test('heavy blowout diapers never spawn without Gentle Arms upgrade and require 2 carry slots', () => {
  const baseUpgrades = createInitialUpgrades();
  assert.equal(getBlowoutCountForNap(4, baseUpgrades), 0);
  assert.equal(getBlowoutCountForNap(12, baseUpgrades), 0);
  assert.equal(
    generateDiapersForNap(10, () => 0.5, baseUpgrades).some(
      (d) => d.kind === 'blowout',
    ),
    false,
  );

  const upgradedCarry = { ...baseUpgrades, carry: 1 };
  const nap4 = generateDiapersForNap(4, () => 0.5, upgradedCarry);
  const blowouts = nap4.filter((d) => d.kind === 'blowout');
  assert.ok(blowouts.length >= 1);
  assert.equal(blowouts[0].weight, 2);

  const blowoutNearDad = makeDiaper({
    kind: 'blowout',
    weight: 2,
    x: DAD_SPAWN_POS.x,
    z: DAD_SPAWN_POS.z,
  });

  // Carry capacity 1 cannot pick up a 2-slot blowout
  assert.equal(canPickupDiaper(DAD_SPAWN_POS, blowoutNearDad, 0, 1, false), false);
  // Carry capacity 2 with 1 already carried cannot pick up a 2-slot blowout
  assert.equal(canPickupDiaper(DAD_SPAWN_POS, blowoutNearDad, 1, 2, false), false);
  // Carry capacity 2 with 0 carried succeeds
  assert.equal(canPickupDiaper(DAD_SPAWN_POS, blowoutNearDad, 0, 2, false), true);
});

test('new-level intro selector reports only unseen hazards/items for the starting nap', () => {
  const seen = new Set<LevelFeatureId>();
  assert.deepEqual(
    getUnseenLevelFeatures({
      creakPlankCount: 0,
      squeakyToyCount: 0,
      blowoutCount: 0,
      seenFeatures: seen,
    }),
    [],
  );

  const nap4Features = getUnseenLevelFeatures({
    creakPlankCount: 1,
    squeakyToyCount: 0,
    blowoutCount: 0,
    seenFeatures: seen,
  });
  assert.deepEqual(nap4Features, ['creakingPlank']);
  for (const f of nap4Features) seen.add(f);

  const nap5WithCarry = getUnseenLevelFeatures({
    creakPlankCount: 1,
    squeakyToyCount: 1,
    blowoutCount: 1,
    seenFeatures: seen,
  });
  assert.deepEqual(nap5WithCarry, ['squeakyToy', 'blowout']);
});

test('creaking floorboards respect tiptoe while squeaky toys always squeak', () => {
  assert.equal(generateCreakingPlanks(3).length, 0);
  assert.equal(generateSqueakyToys(4).length, 0);

  const planks = generateCreakingPlanks(6);
  const toys = generateSqueakyToys(6);
  assert.ok(planks.length >= 1);
  assert.ok(toys.length >= 1);

  for (const t of toys) {
    assert.equal(isPointClearOfObstacles(t.x, t.z, 0.3), true);
  }

  const plank = planks[0];
  assert.equal(
    checkCreakingPlankTrigger({ x: plank.x, z: plank.z }, plank, false, 3.0),
    true,
  );
  // Tiptoeing avoids triggering creaking floorboards!
  assert.equal(
    checkCreakingPlankTrigger({ x: plank.x, z: plank.z }, plank, true, 1.8),
    false,
  );

  const toy = toys[0];
  // Squeaky toys trigger even when tiptoeing
  assert.equal(
    checkSqueakyToyTrigger({ x: toy.x, z: toy.z }, toy, 1.5),
    true,
  );
});

test('kick and guided curved kick bend kicked diaper trajectories toward the nearest bin', () => {
  const upgrades = createInitialUpgrades();
  const diaper = makeDiaper();

  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 1, 1, false, true), false);

  upgrades.kick = 1;
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 1, 1, false, false), true);
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 0, 1, false, false), false);
  assert.equal(canKickDiaper(DAD_SPAWN_POS, diaper, upgrades, 0, 1, false, true), true);

  // Compare straight kick vs guided curve toward kitchen bin
  const straight = makeDiaper({ x: 1.5, z: 0.0 });
  const curved = makeDiaper({ x: 1.5, z: 0.0 });
  applyKickToDiaper(straight, 1, 0, upgrades);
  applyKickToDiaper(curved, 1, 0, upgrades);

  upgrades.curvedKick = 3;
  const strength = getCurvedKickStrength(upgrades);
  assert.ok(strength > 0);

  for (let s = 0; s < 10; s++) {
    stepDiaperPhysics(straight, 0.03, APARTMENT_OBSTACLES, [], 0);
    stepDiaperPhysics(curved, 0.03, APARTMENT_OBSTACLES, [KITCHEN_BIN_POS], strength);
  }
  // Kitchen bin is at z = +2.3, so curved kick should drift meaningfully toward +Z
  assert.ok(curved.z > straight.z + 0.15, `expected curved.z (${curved.z}) > straight.z (${straight.z})`);
});

test('rolling nursery cart holds 8+ diapers, pushes with Dad, and dumps whole load at kitchen bin', () => {
  const upgrades = createInitialUpgrades();
  upgrades.rollingCart = 1;
  const cap = getRollingCartCapacity(upgrades);
  assert.equal(cap, ROLLING_CART_BASE_CAPACITY);

  const cartPos = { ...ROLLING_CART_DOCK_POS };
  const depBeforeGrab = tryDepositToRollingCart({
    pos: cartPos,
    cartPos,
    rollingCartPurchased: true,
    pushingCart: false,
    carriedDiapers: 2,
    rollingCartStored: 5,
    rollingCartCapacity: cap,
  });
  assert.equal(depBeforeGrab.storedNow, 2);

  const toggleOn = tryTogglePushRollingCart({
    pos: cartPos,
    cartPos,
    rollingCartPurchased: true,
    pushingCart: false,
    carryingMiniBin: false,
    rollingCartStored: depBeforeGrab.newRollingCartStored,
    rollingCartCapacity: cap,
    carriedDiapers: depBeforeGrab.newCarried,
  });
  assert.equal(toggleOn.toggled, true);
  assert.equal(toggleOn.newPushingCart, true);
  assert.equal(toggleOn.newRollingCartStored, 7);
  assert.equal(toggleOn.newCarriedDiapers, 0);
  assert.equal(toggleOn.droppedFromHands, 0);

  const dumpRes = tryDepositToKitchenBin({
    pos: KITCHEN_BIN_POS,
    carriedDiapers: 0,
    carryingMiniBin: false,
    miniBinStored: 0,
    pushingCart: true,
    rollingCartStored: 7,
  });
  assert.equal(dumpRes.deposited, 7);
  // Keeps pushing without teleporting back to initial corner!
  assert.equal(dumpRes.newPushingCart, true);
  assert.equal(dumpRes.newRollingCartStored, 0);
});

test('pacifier soothe reduces wake meter, consumes charge, and grants hush duration', () => {
  const upgrades = createInitialUpgrades();
  assert.equal(
    applyPacifierSoothe({ wakeMeter: 60, chargesRemaining: 0, upgrades }).used,
    false,
  );

  upgrades.pacifier = 2;
  const res = applyPacifierSoothe({
    wakeMeter: 65,
    chargesRemaining: 1,
    upgrades,
  });
  assert.equal(res.used, true);
  assert.ok(res.newWakeMeter < 40);
  assert.equal(res.newCharges, 0);
  assert.ok(res.hushDuration >= 2.5);
});

test('bathroom mini-bin starts in bathroom corner, moves anywhere, and does not teleport on empty', () => {
  // Initial locations: mini-bin in bathroom corner, cart in kitchen corner
  assert.ok(BATHROOM_BIN_DOCK_POS.x < -1.9 && BATHROOM_BIN_DOCK_POS.z > 0.7);
  assert.equal(
    resolveCircleAgainstAABBs(BATHROOM_BIN_DOCK_POS.x, BATHROOM_BIN_DOCK_POS.z, 0.32).collided,
    false,
  );
  assert.ok(ROLLING_CART_DOCK_POS.x > 2.5 && ROLLING_CART_DOCK_POS.z > 3.0);
  assert.equal(
    resolveCircleAgainstAABBs(ROLLING_CART_DOCK_POS.x, ROLLING_CART_DOCK_POS.z, 0.38).collided,
    false,
  );
  assert.ok(
    Math.hypot(
      ROLLING_CART_DOCK_POS.x - KITCHEN_BIN_POS.x,
      ROLLING_CART_DOCK_POS.z - KITCHEN_BIN_POS.z,
    ) > 1.5,
  );

  // Can pick up mini-bin even when empty (0 stored) to move it wherever desired
  const pickEmpty = tryPickupWholeMiniBin({
    pos: BATHROOM_BIN_DOCK_POS,
    miniBinPos: BATHROOM_BIN_DOCK_POS,
    miniBinPurchased: true,
    carryingMiniBin: false,
    miniBinStored: 0,
    carriedDiapers: 0,
  });
  assert.equal(pickEmpty.pickedUp, true);
  assert.equal(pickEmpty.newCarryingMiniBin, true);

  // Can place/drop mini-bin anywhere in the apartment (e.g. near nursery rug)
  const dropRes = tryDropMiniBin({
    dadPos: { x: -3.5, z: -1.2 },
    facing: 0,
    carryingMiniBin: true,
  });
  assert.equal(dropRes.dropped, true);
  assert.equal(dropRes.newCarryingMiniBin, false);

  const storeRes = tryDepositToMiniBin({
    pos: dropRes.dropPos,
    miniBinPos: dropRes.dropPos,
    miniBinPurchased: true,
    carryingMiniBin: false,
    carriedDiapers: 3,
    miniBinStored: 3,
  });
  assert.equal(storeRes.storedNow, 2);
  assert.equal(storeRes.newMiniBinStored, MINI_BIN_CAPACITY);
  assert.equal(storeRes.newCarried, 1);

  const pickRes = tryPickupWholeMiniBin({
    pos: dropRes.dropPos,
    miniBinPos: dropRes.dropPos,
    miniBinPurchased: true,
    carryingMiniBin: false,
    miniBinStored: 5,
    carriedDiapers: 0,
  });
  assert.equal(pickRes.pickedUp, true);
  assert.equal(pickRes.newCarryingMiniBin, true);

  assert.equal(
    canPickupDiaper(
      DAD_SPAWN_POS,
      makeDiaper({ x: DAD_SPAWN_POS.x, z: DAD_SPAWN_POS.z }),
      0,
      3,
      true,
    ),
    false,
  );

  const dumpRes = tryDepositToKitchenBin({
    pos: KITCHEN_BIN_POS,
    carriedDiapers: 0,
    carryingMiniBin: true,
    miniBinStored: 5,
  });
  assert.equal(dumpRes.deposited, 5);
  // Keeps carrying emptied mini-bin without teleporting back to bathroom!
  assert.equal(dumpRes.newCarryingMiniBin, true);
  assert.equal(dumpRes.newMiniBinStored, 0);
});

test('noise scales with crib proximity, tiptoe, hush, and quiet rug upgrades', () => {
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

test('nap victory requires floor, arms, mini-bin, and rolling cart all empty', () => {
  assert.equal(
    isNapVictory({
      floorDiapersCount: 0,
      carriedDiapers: 0,
      miniBinStored: 2,
      rollingCartStored: 0,
    }),
    false,
  );
  assert.equal(
    isNapVictory({
      floorDiapersCount: 0,
      carriedDiapers: 0,
      miniBinStored: 0,
      rollingCartStored: 3,
    }),
    false,
  );
  assert.equal(
    isNapVictory({
      floorDiapersCount: 0,
      carriedDiapers: 0,
      miniBinStored: 0,
      rollingCartStored: 0,
    }),
    true,
  );
});

test('guided kick upgrade is locked until Soft Footwork kick upgrade is unlocked', () => {
  const upgrades = createInitialUpgrades();
  assert.ok(getUpgradeLockReason('curvedKick', upgrades) !== null);
  const blocked = purchaseUpgrade(500, upgrades, 'curvedKick');
  assert.equal(blocked.success, false);
  assert.equal(blocked.newUpgrades.curvedKick, 0);

  const unlockedKick = purchaseUpgrade(500, upgrades, 'kick');
  assert.equal(unlockedKick.success, true);
  assert.equal(getUpgradeLockReason('curvedKick', unlockedKick.newUpgrades), null);

  const allowedCurved = purchaseUpgrade(
    unlockedKick.newStars,
    unlockedKick.newUpgrades,
    'curvedKick',
  );
  assert.equal(allowedCurved.success, true);
  assert.equal(allowedCurved.newUpgrades.curvedKick, 1);
});

test('throwing a diaper is locked at Lv 0 and travels farther as Diaper Toss upgrades', () => {
  const upgrades = createInitialUpgrades();
  assert.equal(getThrowStats(upgrades).unlocked, false);

  upgrades.throw = 1;
  const lv1Stats = getThrowStats(upgrades);
  assert.equal(lv1Stats.unlocked, true);
  const thrownLv1 = createThrownDiaper({
    id: 99,
    kind: 'blowout',
    dadPos: DAD_SPAWN_POS,
    dirX: 1,
    dirZ: 0,
    upgrades,
    rng: () => 0.5,
  });
  assert.equal(thrownLv1.kind, 'blowout');
  assert.equal(thrownLv1.weight, 2);
  assert.ok(thrownLv1.vx > 4.5);
  assert.ok(thrownLv1.vy > 1.5);
  assert.ok(thrownLv1.kickCooldown > 0.3);
  assert.equal(
    canPickupDiaper(DAD_SPAWN_POS, thrownLv1, 0, 4, false, false),
    false,
  );

  const upgradesLv5 = { ...upgrades, throw: 5 };
  const thrownLv5 = createThrownDiaper({
    id: 100,
    kind: 'standard',
    dadPos: DAD_SPAWN_POS,
    dirX: 1,
    dirZ: 0,
    upgrades: upgradesLv5,
    rng: () => 0.5,
  });
  const stdLv1 = createThrownDiaper({
    id: 101,
    kind: 'standard',
    dadPos: DAD_SPAWN_POS,
    dirX: 1,
    dirZ: 0,
    upgrades,
    rng: () => 0.5,
  });
  assert.ok(thrownLv5.vx > stdLv1.vx + 4);
  assert.ok(thrownLv5.vy > stdLv1.vy + 1.2);
});

test('repeated throws from the same spot scatter rather than landing identically', () => {
  const upgrades = createInitialUpgrades();
  upgrades.throw = 3;

  const landings: { x: number; z: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const diaper = createThrownDiaper({
      id: 200 + i,
      kind: 'standard',
      dadPos: { x: 0, z: 0 },
      dirX: 1,
      dirZ: 0,
      upgrades,
    });
    for (let step = 0; step < 60; step++) {
      stepDiaperPhysics(diaper, 0.03, []);
    }
    landings.push({
      x: Math.round(diaper.x * 100) / 100,
      z: Math.round(diaper.z * 100) / 100,
    });
  }

  const uniqueSpots = new Set(landings.map((p) => `${p.x},${p.z}`));
  assert.ok(
    uniqueSpots.size >= 5,
    `expected throws from same spot to scatter across distinct spots, got ${uniqueSpots.size}`,
  );
  const xs = landings.map((p) => p.x);
  const zs = landings.map((p) => p.z);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.25);
  assert.ok(Math.max(...zs) - Math.min(...zs) > 0.2);
});

test('both mini-bin and rolling cart require Dad to drop/park before picking up and loading nappies', () => {
  const diaper = makeDiaper({ x: -2.0, z: 1.0 });
  const dadAtDiaper = { x: -2.0, z: 1.0 };

  // Cannot pick up floor nappies while carrying mini-bin or pushing cart
  assert.equal(canPickupDiaper(dadAtDiaper, diaper, 0, 3, true, false), false);
  assert.equal(canPickupDiaper(dadAtDiaper, diaper, 0, 3, false, true), false);

  // Cannot deposit into cart while actively pushing it or into mini-bin while carrying it
  assert.equal(
    tryDepositToRollingCart({
      pos: dadAtDiaper,
      cartPos: dadAtDiaper,
      rollingCartPurchased: true,
      pushingCart: true,
      carriedDiapers: 2,
      rollingCartStored: 0,
      rollingCartCapacity: 8,
    }).storedNow,
    0,
  );
  assert.equal(
    tryDepositToMiniBin({
      pos: dadAtDiaper,
      miniBinPos: dadAtDiaper,
      miniBinPurchased: true,
      carryingMiniBin: true,
      carriedDiapers: 2,
      miniBinStored: 0,
      miniBinCapacity: 5,
    }).storedNow,
    0,
  );

  // Once dropped/parked, Dad can pick up nappies and carry them into the container
  assert.equal(canPickupDiaper(dadAtDiaper, diaper, 0, 3, false, false), true);
  assert.equal(
    tryDepositToRollingCart({
      pos: dadAtDiaper,
      cartPos: dadAtDiaper,
      rollingCartPurchased: true,
      pushingCart: false,
      carriedDiapers: 2,
      rollingCartStored: 0,
      rollingCartCapacity: 8,
    }).storedNow,
    2,
  );

  // Grabbing the rolling cart or mini-bin while still holding nappies drops all held nappies from hands
  const grabCartWithHandsFull = tryTogglePushRollingCart({
    pos: dadAtDiaper,
    cartPos: dadAtDiaper,
    rollingCartPurchased: true,
    pushingCart: false,
    carryingMiniBin: false,
    rollingCartStored: 2,
    rollingCartCapacity: 8,
    carriedDiapers: 3,
  });
  assert.equal(grabCartWithHandsFull.toggled, true);
  assert.equal(grabCartWithHandsFull.newPushingCart, true);
  assert.equal(grabCartWithHandsFull.newCarriedDiapers, 0);
  assert.equal(grabCartWithHandsFull.droppedFromHands, 3);
  assert.equal(grabCartWithHandsFull.newRollingCartStored, 2);

  const grabMiniBinWithHandsFull = tryPickupWholeMiniBin({
    pos: dadAtDiaper,
    miniBinPos: dadAtDiaper,
    miniBinPurchased: true,
    carryingMiniBin: false,
    miniBinStored: 1,
    carriedDiapers: 2,
    miniBinCapacity: 5,
  });
  assert.equal(grabMiniBinWithHandsFull.pickedUp, true);
  assert.equal(grabMiniBinWithHandsFull.newCarryingMiniBin, true);
  assert.equal(grabMiniBinWithHandsFull.newCarriedDiapers, 0);
  assert.equal(grabMiniBinWithHandsFull.droppedFromHands, 2);
  assert.equal(grabMiniBinWithHandsFull.newMiniBinStored, 1);
});
