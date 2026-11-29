import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MAP_ID,
  FINAL_BOSS_PHASES,
  FLAGSHIP_BOSS_DEF,
  MAP_CATALOG,
  MAX_FLIGHT_ALTITUDE,
  MAX_WEAPON_SLOTS,
  MIN_FLIGHT_ALTITUDE,
  PERIODIC_BOSS_ROSTER,
  SHIP_MAP,
  SKY_ISLAND_COLLISION_CONFIG,
  WEAPON_CATALOG,
  WEAPON_MAP,
  WEATHER_CATALOG,
  WEATHER_MAP,
  advanceWindState,
  applyDamage,
  applyLevelUpChoice,
  buyMetaUpgrade,
  clampAltitude,
  computeAdjacentStrataAngles,
  computeAltitudeRatio,
  computeBossMaxHp,
  computeDifficultyMultipliers,
  computeEdgeFadeAlpha,
  computeEnemyDamageScale,
  computeEnemyHpScale,
  computeInitialMaxHp,
  computeInitialRerolls,
  computeKeyboardFlightInput,
  computeProjectileWindDrift,
  computeTierMasteryBonuses,
  computeWaveSpawnState,
  computeWindAlignment,
  computeWindAtAltitude,
  computeXpCrateValue,
  createInitialBuildState,
  createInitialMetaProgression,
  createInitialWindState,
  generateWaveConfig,
  getCardinalLabel,
  getEligibleEvolutions,
  getEnemyGoldValue,
  getEnemyXpValue,
  getFinalBossArchetypeForMap,
  getFinalBossPhaseForHp,
  getFirstPeriodicBossDelay,
  getMetaUpgradeCost,
  getPeriodicBossInterval,
  getWindStanceModifiers,
  getWindStratumForAltitude,
  grantExperience,
  isMapUnlocked,
  isShipUnlocked,
  pickChestRewards,
  pickLevelUpChoices,
  pickPeriodicBoss,
  pickWeatherForState,
  pickWeightedEnemyKind,
  recordMapVictory,
  refundAllMetaUpgrades,
  resolvePillarImpact,
  resolveSkyIslandImpact,
  rollRareEnemyCrateDrop,
  unlockMapWithGold,
  wrapCoordAround,
  xpRequiredForLevel,
} from './rules';

test('computeWindAlignment boosts tailwind speed and slows headwind', () => {
  const tailwind = computeWindAlignment(0, 0, 1.0);
  const crosswind = computeWindAlignment(Math.PI / 2, 0, 1.0);
  const headwind = computeWindAlignment(Math.PI, 0, 1.0);

  assert.equal(tailwind.relation, 'tailwind');
  assert.equal(crosswind.relation, 'crosswind');
  assert.equal(headwind.relation, 'headwind');
  assert.ok(tailwind.speedMultiplier > 1.25);
  assert.ok(headwind.speedMultiplier < 0.75);
});

test('beating rigging passive mitigates headwind penalty', () => {
  const baseHeadwind = computeWindAlignment(Math.PI, 0, 1.2);
  const upgraded = applyLevelUpChoice(createInitialBuildState(), 'passive:beating_rigging').build;
  const riggedHeadwind = computeWindAlignment(Math.PI, 0, 1.2, upgraded);
  assert.ok(riggedHeadwind.speedMultiplier > baseHeadwind.speedMultiplier + 0.1);
});

test('advanceWindState enters warning phase and shifts cleanly to nextAngle', () => {
  let rngTick = 0;
  const deterministicRng = () => {
    rngTick = (rngTick + 0.37) % 1;
    return rngTick;
  };

  let state = createInitialWindState(10, 1.0, deterministicRng);
  const plannedNext = state.nextAngle;

  let enteredWarning = false;
  for (let i = 0; i < 65; i++) {
    const out = advanceWindState(state, 0.1, 10, 1.0, deterministicRng);
    state = out.wind;
    if (out.justEnteredWarning) enteredWarning = true;
    assert.equal(out.didShift, false);
  }
  assert.equal(enteredWarning, true);
  assert.equal(state.isWarning, true);

  let shifted = false;
  for (let i = 0; i < 40; i++) {
    const out = advanceWindState(state, 0.1, 10, 1.0, deterministicRng);
    state = out.wind;
    if (out.didShift) {
      shifted = true;
      break;
    }
  }
  assert.equal(shifted, true);
  assert.equal(state.shiftCount, 1);
  assert.equal(state.targetAngle, plannedNext);
});

test('XP leveling carries overflow cleanly and scales smoothly', () => {
  const lv1Need = xpRequiredForLevel(1);
  const lv2Need = xpRequiredForLevel(2);
  assert.ok(lv2Need > lv1Need);

  const single = grantExperience(1, 0, lv1Need + 10);
  assert.equal(single.level, 2);
  assert.equal(single.levelsGained, 1);
  assert.equal(single.xp, 10);

  const multi = grantExperience(1, 0, lv1Need + lv2Need + 5);
  assert.equal(multi.level, 3);
  assert.equal(multi.levelsGained, 2);
  assert.equal(multi.xp, 5);
});

test('pickLevelUpChoices guarantees a weapon option, attaches spriteKey, and respects max weapon slots', () => {
  let build = createInitialBuildState();
  assert.equal(build.weapons.broadside_cannons, 1);

  for (let step = 0; step < 12; step++) {
    const choices = pickLevelUpChoices(build, 3, () => ((step * 0.29 + 0.11) % 1));
    assert.equal(choices.length, 3);
    assert.ok(
      choices.some(
        (c) => c.kind === 'weapon_new' || c.kind === 'weapon_upgrade' || c.kind === 'weapon_evolution',
      ),
      'every level up must offer at least one weapon or evolution when eligible',
    );
    assert.ok(
      choices.every((c) => c.spriteKey.startsWith('weapon:') || c.spriteKey.startsWith('passive:')),
      'every choice must specify a 3D spriteKey for turntable rendering',
    );
    const ids = new Set(choices.map((c) => c.choiceId));
    assert.equal(ids.size, 3);
  }

  for (let i = 1; i < MAX_WEAPON_SLOTS; i++) {
    build = applyLevelUpChoice(build, `weapon:${WEAPON_CATALOG[i].id}`).build;
  }
  assert.equal(build.weaponOrder.length, MAX_WEAPON_SLOTS);

  for (let i = 0; i < 10; i++) {
    const choices = pickLevelUpChoices(build, 3, () => (i * 0.17) % 1);
    assert.equal(
      choices.some((c) => c.kind === 'weapon_new'),
      false,
      'must not offer new weapons past MAX_WEAPON_SLOTS',
    );
  }
});

test('pickLevelUpChoices reroll excludes previous choices when fresh options exist', () => {
  const build = createInitialBuildState('frigate');
  const first = pickLevelUpChoices(build, 3, () => 0.2);
  const exclude = new Set(first.map((c) => c.choiceId));
  const rerolled = pickLevelUpChoices(build, 3, () => 0.2, exclude);

  assert.equal(rerolled.length, 3);
  for (const c of rerolled) {
    assert.equal(exclude.has(c.choiceId), false, 'rerolled choice should not repeat excluded id');
  }
});

test('weapon evolutions unlock at max weapon level + paired passive and take top priority', () => {
  let build = createInitialBuildState('frigate');
  const maxLv = WEAPON_MAP.broadside_cannons.maxLevel;

  for (let i = 1; i < maxLv; i++) {
    build = applyLevelUpChoice(build, 'weapon:broadside_cannons').build;
  }
  assert.equal(build.weapons.broadside_cannons, maxLv);
  assert.equal(getEligibleEvolutions(build).length, 0);

  build = applyLevelUpChoice(build, 'passive:powder_keg').build;
  const eligible = getEligibleEvolutions(build);
  assert.equal(eligible.length, 1);
  assert.equal(eligible[0].id, 'broadside_cannons');

  const choices = pickLevelUpChoices(build, 3, () => 0.4);
  assert.equal(choices[0].kind, 'weapon_evolution');
  assert.equal(choices[0].choiceId, 'evolve:broadside_cannons');

  const chestItems = pickChestRewards(build, false, () => 0.4);
  assert.equal(chestItems.length, 1);
  assert.equal(chestItems[0].kind, 'weapon_evolution');

  const evolvedRes = applyLevelUpChoice(build, 'evolve:broadside_cannons');
  assert.equal(evolvedRes.evolvedWeapon, 'broadside_cannons');
  assert.equal(evolvedRes.build.evolvedWeapons.broadside_cannons, true);
  assert.ok(evolvedRes.hpHeal > 0);
  assert.equal(getEligibleEvolutions(evolvedRes.build).length, 0);
});

test('3 playable ships initialize distinct starter weapons, HP, and stats', () => {
  const frigate = createInitialBuildState('frigate');
  const interceptor = createInitialBuildState('interceptor');
  const galleon = createInitialBuildState('galleon');

  assert.equal(frigate.weapons[SHIP_MAP.frigate.starterWeapon], 1);
  assert.equal(interceptor.weapons[SHIP_MAP.interceptor.starterWeapon], 1);
  assert.equal(galleon.weapons[SHIP_MAP.galleon.starterWeapon], 1);

  assert.ok(computeInitialMaxHp('galleon') > computeInitialMaxHp('frigate'));
  assert.ok(computeInitialMaxHp('frigate') > computeInitialMaxHp('interceptor'));
  assert.ok(interceptor.speedBonus > frigate.speedBonus);
  assert.ok(interceptor.critChance > galleon.critChance);
  assert.ok(galleon.damageMul > frigate.damageMul);
});

test('meta progression purchases, applies permanent bonuses, and refunds 100% gold', () => {
  let meta = { ...createInitialMetaProgression(), gold: 500 };
  const baseHp = computeInitialMaxHp('frigate', meta);
  const baseRerolls = computeInitialRerolls(meta);

  const hullCost = getMetaUpgradeCost('meta_hull', 0);
  const rerollCost = getMetaUpgradeCost('meta_reroll', 0);

  meta = buyMetaUpgrade(meta, 'meta_hull');
  meta = buyMetaUpgrade(meta, 'meta_reroll');
  assert.equal(meta.levels.meta_hull, 1);
  assert.equal(meta.levels.meta_reroll, 1);
  assert.equal(meta.gold, 500 - hullCost - rerollCost);
  assert.equal(computeInitialMaxHp('frigate', meta), baseHp + 15);
  assert.equal(computeInitialRerolls(meta), baseRerolls + 1);

  const refunded = refundAllMetaUpgrades(meta);
  assert.equal(refunded.gold, 500);
  assert.equal(refunded.levels.meta_hull, 0);
  assert.equal(refunded.levels.meta_reroll, 0);
});

test('applyLevelUpChoice upgrades weapon levels and passive modifiers accurately', () => {
  let build = createInitialBuildState();
  const unlock = applyLevelUpChoice(build, 'weapon:blade_orbitals');
  build = unlock.build;
  assert.equal(unlock.unlockedWeapon, 'blade_orbitals');
  assert.equal(build.weapons.blade_orbitals, 1);

  build = applyLevelUpChoice(build, 'weapon:blade_orbitals').build;
  assert.equal(build.weapons.blade_orbitals, 2);

  const oak = applyLevelUpChoice(build, 'passive:oak_plating');
  assert.equal(oak.maxHpGain, 28);
  assert.equal(oak.hpHeal, 32);

  const multi = applyLevelUpChoice(oak.build, 'passive:multishot_rack');
  assert.equal(multi.build.extraProjectiles, 1);
});

test('heavy 3D projectiles deflect along wind XZ and altitude stays clamped', () => {
  const drift = computeProjectileWindDrift(Math.PI / 2, 1.2, 1.0, 0.1);
  assert.ok(Math.abs(drift.dvx) < 1e-6);
  assert.ok(drift.dvz > 2.5);
  assert.equal(clampAltitude(-50), MIN_FLIGHT_ALTITUDE);
  assert.equal(clampAltitude(200), MAX_FLIGHT_ALTITUDE);
  assert.equal(computeAltitudeRatio(MIN_FLIGHT_ALTITUDE), 0);
  assert.equal(computeAltitudeRatio(MAX_FLIGHT_ALTITUDE), 1);
});

test('infinite world coordinate wrapping and horizon edge fade behave seamlessly', () => {
  const wrapped1 = wrapCoordAround(310, 0, 250);
  assert.ok(wrapped1 >= -250 && wrapped1 <= 250);
  assert.equal(Math.round(wrapped1), -190);
  assert.equal(computeEdgeFadeAlpha(100, 0, 180, 260), 1);
  assert.equal(computeEdgeFadeAlpha(260, 0, 180, 260), 0);
});

test('horde waves start calm with few enemies and steadily escalate count, HP, and damage', () => {
  const w1 = generateWaveConfig(1, 'standard');
  const w4 = generateWaveConfig(4, 'standard');
  const w5 = generateWaveConfig(5, 'standard');

  assert.equal(w1.maxActiveEnemies, 12);
  assert.ok(w1.eliteAtSeconds !== null);
  assert.ok(w4.maxActiveEnemies >= w1.maxActiveEnemies * 2.5);
  assert.equal(w5.isBossWave, true);

  const w1Start = computeWaveSpawnState(w1, 0);
  const w1End = computeWaveSpawnState(w1, w1.durationSeconds);
  assert.ok(w1Start.maxActiveEnemies <= 6, 'early Wave 1 should start with very few enemies');
  assert.ok(w1End.maxActiveEnemies > w1Start.maxActiveEnemies);
  assert.ok(w1Start.spawnInterval > w1End.spawnInterval);

  const earlyHpScale = computeEnemyHpScale(1, 5, 'standard');
  const lateHpScale = computeEnemyHpScale(4, 180, 'standard');
  const earlyDmgScale = computeEnemyDamageScale(1, 5, 'standard');
  const lateDmgScale = computeEnemyDamageScale(4, 180, 'standard');
  assert.ok(earlyHpScale < 1.0, 'Wave 1 opening enemy HP should start forgiving');
  assert.ok(lateHpScale > earlyHpScale * 1.8);
  assert.ok(earlyDmgScale < 0.85, 'Wave 1 opening enemy damage should start forgiving');
  assert.ok(lateDmgScale > earlyDmgScale * 1.8);

  assert.ok(getEnemyXpValue('boss') > getEnemyXpValue('dirigible'));
  assert.ok(getEnemyXpValue('dirigible') > getEnemyXpValue('wasp'));
  assert.ok(getEnemyGoldValue('wasp', true) > getEnemyGoldValue('wasp', false));
  assert.equal(computeDifficultyMultipliers('standard').goldMul, 1.0);
  assert.equal(pickWeightedEnemyKind({ wasp: 1 }, () => 0.5), 'wasp');
});

test('applyDamage reaches defeat cleanly and getCardinalLabel maps English directions', () => {
  const hit = applyDamage(20, 25);
  assert.equal(hit.hp, 0);
  assert.equal(hit.defeated, true);
  assert.equal(getCardinalLabel(0), 'E');
  assert.equal(getCardinalLabel(-Math.PI / 2), 'N');
  assert.equal(getCardinalLabel(Math.PI), 'W');
  assert.equal(getCardinalLabel((Math.PI * 3) / 4), 'SW');
  assert.equal(getCardinalLabel((-Math.PI * 3) / 4), 'NW');
});

test('computeKeyboardFlightInput maps intuitive 3D keyboard axes with auto-cruise', () => {
  const neutral = computeKeyboardFlightInput({
    turnLeft: false,
    turnRight: false,
    thrustFwd: false,
    thrustBack: false,
    climbUp: false,
    diveDown: false,
  });
  assert.equal(neutral.turn, 0);
  assert.equal(neutral.climb, 0);
  assert.ok(neutral.thrust > 0.5 && neutral.thrust < 0.8, 'neutral thrust should auto-cruise smoothly');

  const fullClimbRight = computeKeyboardFlightInput({
    turnLeft: false,
    turnRight: true,
    thrustFwd: true,
    thrustBack: false,
    climbUp: true,
    diveDown: false,
  });
  assert.equal(fullClimbRight.turn, 1);
  assert.equal(fullClimbRight.climb, 1);
  assert.ok(fullClimbRight.thrust > 1.0);

  const brakeDiveLeft = computeKeyboardFlightInput({
    turnLeft: true,
    turnRight: false,
    thrustFwd: false,
    thrustBack: true,
    climbUp: false,
    diveDown: true,
  });
  assert.equal(brakeDiveLeft.turn, -1);
  assert.equal(brakeDiveLeft.climb, -1);
  assert.ok(brakeDiveLeft.thrust < 0);
});

test('rare and heavy enemies drop XP supply crates or upgrade chests with wave-scaled XP', () => {
  const bossDrop = rollRareEnemyCrateDrop('boss', false, true, true, () => 0.99);
  assert.deepEqual(bossDrop, { kind: 'chest', fromBoss: true });

  const eliteChest = rollRareEnemyCrateDrop('gunboat', true, false, false, () => 0.1);
  assert.deepEqual(eliteChest, { kind: 'chest', fromBoss: false });

  const eliteXpCrate = rollRareEnemyCrateDrop('gunboat', true, false, false, () => 0.3);
  assert.deepEqual(eliteXpCrate, { kind: 'xp_crate', fromBoss: false });

  const eliteNothing = rollRareEnemyCrateDrop('gunboat', true, false, false, () => 0.8);
  assert.equal(eliteNothing, null);

  const dirigibleCrate = rollRareEnemyCrateDrop('dirigible', false, false, false, () => 0.08);
  assert.equal(dirigibleCrate?.kind, 'xp_crate');

  const dirigibleNothing = rollRareEnemyCrateDrop('dirigible', false, false, false, () => 0.25);
  assert.equal(dirigibleNothing, null);

  const waspDrop = rollRareEnemyCrateDrop('wasp', false, false, false, () => 0.01);
  assert.equal(waspDrop, null);

  assert.ok(computeXpCrateValue(3, 'standard') > computeXpCrateValue(1, 'standard'));
});

test('rebalanced XP curve requires sustained kills per level and scales steeply', () => {
  const lv1 = xpRequiredForLevel(1);
  const lv2 = xpRequiredForLevel(2);
  const lv5 = xpRequiredForLevel(5);
  assert.equal(lv1, 65);
  assert.ok(lv2 >= 140);
  assert.ok(lv5 > lv2 * 2.5);

  const waspXp = getEnemyXpValue('wasp');
  assert.ok(waspXp <= 10, 'early swarm enemies must not grant instant level-ups');
  assert.ok(lv1 / waspXp >= 7, 'reaching level 2 should require ~7+ basic enemy kills');
});

test('dynamic weather catalog and deterministic picker cover all 5 states with distinct modifiers', () => {
  assert.equal(WEATHER_CATALOG.length, 5);
  assert.ok(WEATHER_MAP.storm.electricWindDmgMul > 1.0);
  assert.ok(WEATHER_MAP.rain.burnDecayMul > 1.5);
  assert.ok(WEATHER_MAP.fog.fogDensity > WEATHER_MAP.clear.fogDensity);

  assert.equal(pickWeatherForState(5, 'standard', 0, () => 0.1), 'storm');
  assert.equal(pickWeatherForState(1, 'standard', 0, () => 0.1), 'clear');
});

test('periodic Vampire Survivors-style bosses rotate roster and scale HP', () => {
  assert.ok(PERIODIC_BOSS_ROSTER.length >= 4);
  assert.equal(FLAGSHIP_BOSS_DEF.isFlagship, true);

  const b0 = pickPeriodicBoss(0);
  const b1 = pickPeriodicBoss(1);
  const b4 = pickPeriodicBoss(PERIODIC_BOSS_ROSTER.length);
  assert.notEqual(b0.id, b1.id);
  assert.equal(b4.id, b0.id);

  assert.ok(getFirstPeriodicBossDelay('standard') > 0);
  assert.ok(getPeriodicBossInterval('standard') > 0);

  const earlyHp = computeBossMaxHp(b0, 0, 1, 'standard');
  const laterHp = computeBossMaxHp(b0, 2, 3, 'standard');
  const flagshipHp = computeBossMaxHp(FLAGSHIP_BOSS_DEF, 4, 5, 'standard');
  assert.ok(laterHp > earlyHp);
  assert.ok(flagshipHp > earlyHp);
});

test('resolveSkyIslandImpact bounces player outward and deals damage on collision', () => {
  const miss = resolveSkyIslandImpact({
    playerX: 150,
    playerY: 40,
    playerZ: 0,
    playerVx: -20,
    playerVy: 0,
    playerVz: 0,
    islandX: 100,
    islandY: 40,
    islandZ: 0,
    islandScale: 1.0,
  });
  assert.equal(miss, null);

  const above = resolveSkyIslandImpact({
    playerX: 100,
    playerY: 62,
    playerZ: 0,
    playerVx: 15,
    playerVy: 0,
    playerVz: 0,
    islandX: 100,
    islandY: 40,
    islandZ: 0,
    islandScale: 1.0,
  });
  assert.equal(above, null);

  const hit = resolveSkyIslandImpact({
    playerX: 112,
    playerY: 38,
    playerZ: 0,
    playerVx: -30,
    playerVy: 0,
    playerVz: 0,
    islandX: 100,
    islandY: 38,
    islandZ: 0,
    islandScale: 1.0,
  });
  assert.ok(hit !== null);
  assert.equal(hit.damage, SKY_ISLAND_COLLISION_CONFIG.impactDamage);
  assert.ok(hit.x > 112);
  assert.ok(hit.vx > 0);
  assert.ok(hit.normalX > 0.9);
});

test('new weapons and passives apply modifiers and unlock evolutions cleanly', () => {
  let b = createInitialBuildState('frigate');
  b = applyLevelUpChoice(b, 'weapon:gale_harpoon').build;
  b = applyLevelUpChoice(b, 'weapon:sky_mines').build;
  b = applyLevelUpChoice(b, 'passive:chrono_gyro').build;
  b = applyLevelUpChoice(b, 'passive:aether_furnace').build;

  assert.equal(b.weapons.gale_harpoon, 1);
  assert.equal(b.weapons.sky_mines, 1);
  assert.ok(b.projectileSpeedMul > 1.1);
  assert.ok(b.damageReduction > 0.05);
  assert.ok(b.critDamageMul > 2.2);
  assert.ok(b.areaMul > 1.1);

  for (let i = 0; i < 5; i++) {
    b = applyLevelUpChoice(b, 'weapon:gale_harpoon').build;
  }
  const evoChoices = pickLevelUpChoices(b, 3, () => 0.5);
  assert.ok(evoChoices.some((c) => c.kind === 'weapon_evolution' && c.weaponId === 'gale_harpoon'));
});

test('altitude wind strata offset wind angles and expose adjacent layers', () => {
  assert.equal(getWindStratumForAltitude(18), 'low');
  assert.equal(getWindStratumForAltitude(48), 'mid');
  assert.equal(getWindStratumForAltitude(80), 'jet');

  const low = computeWindAtAltitude(0, 1.0, 18);
  const mid = computeWindAtAltitude(0, 1.0, 48);
  const jet = computeWindAtAltitude(0, 1.0, 80);

  assert.equal(mid.angle, 0);
  assert.ok(Math.abs(low.angle + (2 * Math.PI) / 3) < 1e-4);
  assert.ok(Math.abs(jet.angle - (2 * Math.PI) / 3) < 1e-4);
  assert.ok(jet.strength > mid.strength);
  assert.ok(mid.strength > low.strength);

  const adjLow = computeAdjacentStrataAngles(0, 'low');
  assert.equal(adjLow.lowerAngle, null);
  assert.equal(adjLow.upperAngle, 0);

  const adjMid = computeAdjacentStrataAngles(0, 'mid');
  assert.ok(adjMid.upperAngle !== null && adjMid.lowerAngle !== null);

  const adjJet = computeAdjacentStrataAngles(0, 'jet');
  assert.equal(adjJet.upperAngle, null);
  assert.equal(adjJet.lowerAngle, 0);
});

test('wind stances differentiate tailwind speed, crosswind area/pierce, and headwind heavy damage', () => {
  const tail = getWindStanceModifiers('tailwind');
  const cross = getWindStanceModifiers('crosswind');
  const head = getWindStanceModifiers('headwind');

  assert.ok(tail.projectileSpeedMul > cross.projectileSpeedMul);
  assert.ok(cross.projectileSpeedMul > head.projectileSpeedMul);
  assert.ok(tail.fireRateMul > head.fireRateMul);
  assert.ok(cross.areaMul > tail.areaMul);
  assert.ok(cross.pierceBonus >= 1);
  assert.ok(head.damageMul > cross.damageMul);
  assert.ok(head.critBonus > tail.critBonus);
  assert.ok(head.knockbackForce > cross.knockbackForce);
});

test('unlockable maps unlock via victory progression or gold purchase and scale bosses', () => {
  assert.ok(MAP_CATALOG.length >= 5);
  let meta = createInitialMetaProgression();
  assert.equal(isMapUnlocked(meta, DEFAULT_MAP_ID), true);
  assert.equal(isMapUnlocked(meta, 'iron_metropolis'), false);
  assert.equal(isMapUnlocked(meta, 'crimson_caldera'), false);

  const victoryRes = recordMapVictory(meta, DEFAULT_MAP_ID);
  meta = victoryRes.meta;
  assert.equal(victoryRes.newlyUnlockedMap?.id, 'iron_metropolis');
  assert.equal(isMapUnlocked(meta, 'iron_metropolis'), true);
  assert.equal(isMapUnlocked(meta, 'crimson_caldera'), false);

  const richMeta = { ...meta, gold: 2000 };
  const bought = unlockMapWithGold(richMeta, 'crimson_caldera');
  assert.equal(isMapUnlocked(bought, 'crimson_caldera'), true);
  assert.ok(bought.gold < richMeta.gold);

  const boss1 = getFinalBossArchetypeForMap('azure_archipelago');
  const boss2 = getFinalBossArchetypeForMap('iron_metropolis');
  const boss5 = getFinalBossArchetypeForMap('aether_maelstrom');
  assert.ok(boss1.scaleMul >= 2.0);
  assert.ok(boss1.baseHp >= 5000);
  assert.ok(boss2.baseHp > boss1.baseHp);
  assert.ok(boss5.baseHp > boss2.baseHp);
  assert.notEqual(boss1.name, boss2.name);
  assert.notEqual(boss2.name, boss5.name);

  const pb1 = pickPeriodicBoss(0, 'azure_archipelago');
  const pb2 = pickPeriodicBoss(0, 'iron_metropolis');
  const pb5 = pickPeriodicBoss(0, 'aether_maelstrom');
  assert.notEqual(pb1.name, pb2.name);
  assert.notEqual(pb2.name, pb5.name);

  const w1Map1 = generateWaveConfig(1, 'standard', 'azure_archipelago');
  const w1Map5 = generateWaveConfig(1, 'standard', 'aether_maelstrom');
  assert.ok(w1Map5.maxActiveEnemies > w1Map1.maxActiveEnemies);
  assert.ok(w1Map5.spawnInterval < w1Map1.spawnInterval);
  assert.ok((w1Map5.weights.dirigible ?? 0) > (w1Map1.weights.dirigible ?? 0));
});

test('resolvePillarImpact blocks flying through skyscrapers and allows flying over roofs', () => {
  const overRoof = resolvePillarImpact({
    playerX: 100,
    playerY: 85,
    playerZ: 0,
    playerVx: 10,
    playerVy: 0,
    playerVz: 0,
    pillarX: 100,
    pillarZ: 0,
    pillarRadius: 12,
    pillarTopY: 70,
  });
  assert.equal(overRoof, null);

  const sideHit = resolvePillarImpact({
    playerX: 110,
    playerY: 42,
    playerZ: 0,
    playerVx: -25,
    playerVy: 0,
    playerVz: 0,
    pillarX: 100,
    pillarZ: 0,
    pillarRadius: 12,
    pillarTopY: 70,
  });
  assert.ok(sideHit !== null);
  assert.ok(sideHit.x > 115);
  assert.ok(sideHit.vx > 0);
  assert.ok(sideHit.normalX > 0.9);
});

test('colossal final boss transitions through 3 escalating phases as HP drops', () => {
  assert.equal(FINAL_BOSS_PHASES.length, 3);
  const p1 = getFinalBossPhaseForHp(6200, 6200);
  const p2 = getFinalBossPhaseForHp(3600, 6200);
  const p3 = getFinalBossPhaseForHp(1200, 6200);

  assert.equal(p1.phase, 1);
  assert.equal(p2.phase, 2);
  assert.equal(p3.phase, 3);
  assert.equal(p1.twinBroadside, false);
  assert.equal(p2.twinBroadside, true);
  assert.ok(p2.spiralCount > 0);
  assert.ok(p3.lanceCount > 0);
  assert.ok(p3.fireCooldown < p1.fireCooldown);
});

test('clearing map tiers unlocks exclusive airships and permanent mastery bonuses', () => {
  let meta = createInitialMetaProgression();
  assert.equal(isShipUnlocked(meta, 'frigate'), true);
  assert.equal(isShipUnlocked(meta, 'sky_lancer'), false);
  assert.equal(isShipUnlocked(meta, 'tempest_dreadnought'), false);

  const t2Clear = recordMapVictory(meta, 'iron_metropolis');
  meta = t2Clear.meta;
  assert.equal(isShipUnlocked(meta, 'sky_lancer'), true);
  assert.ok(t2Clear.unlockedRewardLabel?.includes('Aegis Sky-Lancer'));

  const t3Clear = recordMapVictory(meta, 'crimson_caldera');
  meta = t3Clear.meta;
  assert.equal(isShipUnlocked(meta, 'tempest_dreadnought'), true);
  assert.ok(t3Clear.unlockedRewardLabel?.includes('Tempest Dreadnought'));

  const baseRerolls = computeInitialRerolls(meta);
  const t4Clear = recordMapVictory(meta, 'frostbite_spire');
  meta = t4Clear.meta;
  const t5Clear = recordMapVictory(meta, 'aether_maelstrom');
  meta = t5Clear.meta;

  const mastery = computeTierMasteryBonuses(meta);
  assert.ok(mastery.speedBonus > 0);
  assert.ok(mastery.goldBonus > 0);
  assert.ok(mastery.damageBonus > 0);
  assert.equal(computeInitialRerolls(meta), baseRerolls + 1);
});
