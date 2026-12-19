// Ember Coast Courier — mail ring progression, combo streaks, banners, and debrief scoring.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createMissionState(sortie) {
  return {
    sortieId: sortie.id,
    rings: sortie.rings.map(function (rg, i) {
      return {
        index: i,
        x: rg.x,
        y: rg.y,
        z: rg.z,
        heading: rg.heading,
        label: rg.label,
        cleared: false,
        bullseye: false,
        pulse: i * 0.7,
      };
    }),
    targetRingIndex: 0,
    ringsCleared: 0,
    bullseyeCount: 0,
    score: 0,
    combo: 1,
    peakCombo: 1,
    comboTimer: 0,
    elapsed: 0,
    allRingsDone: false,
    banner: { text: sortie.code + ' · ' + sortie.name.toUpperCase(), timer: 3.4 },
    pendingEffect: null,
  };
}

function getActiveObjective(mission) {
  if (!mission.allRingsDone && mission.targetRingIndex < mission.rings.length) {
    const rg = mission.rings[mission.targetRingIndex];
    return { type: 'ring', x: rg.x, y: rg.y, z: rg.z, label: rg.label, index: rg.index };
  }
  const r = window.ECC.RUNWAY_SPEC;
  return { type: 'runway', x: r.centerX, y: r.elevation + 4, z: r.centerZ + 40, label: r.name, index: -1 };
}

function stepMissionLogic(aircraft, mission, sortie, dt) {
  mission.elapsed += dt;
  mission.pendingEffect = null;

  if (mission.banner) {
    mission.banner.timer -= dt;
    if (mission.banner.timer <= 0) mission.banner = null;
  }

  if (mission.comboTimer > 0) {
    mission.comboTimer -= dt;
    if (mission.comboTimer <= 0) {
      mission.combo = 1;
    }
  }

  // Check active target mail ring fly-through.
  if (!mission.allRingsDone && mission.targetRingIndex < mission.rings.length) {
    const rg = mission.rings[mission.targetRingIndex];
    const dist = Math.hypot(aircraft.x - rg.x, aircraft.y - rg.y, aircraft.z - rg.z);
    if (dist < window.ECC.AIRCRAFT_SPEC.ringCaptureRadius) {
      rg.cleared = true;
      mission.ringsCleared += 1;
      const isBullseye = dist < window.ECC.AIRCRAFT_SPEC.ringCenterRadius;
      rg.bullseye = isBullseye;
      if (isBullseye) mission.bullseyeCount += 1;

      const basePts = 250 + (isBullseye ? 150 : 0);
      const earned = basePts * mission.combo;
      mission.score += earned;
      mission.combo = Math.min(4, mission.combo + 1);
      mission.peakCombo = Math.max(mission.peakCombo, mission.combo);
      mission.comboTimer = 26.0;
      aircraft.fuel = Math.min(100, aircraft.fuel + window.ECC.AIRCRAFT_SPEC.ringFuelBonus);

      mission.targetRingIndex += 1;
      if (mission.targetRingIndex >= mission.rings.length) {
        mission.allRingsDone = true;
        mission.banner = {
          text: 'ALL MAIL DELIVERED · LAND ON RWY 02',
          timer: 5.0,
        };
      } else {
        const tag = isBullseye ? 'BULLSEYE ' : '';
        mission.banner = {
          text: tag + rg.label + '  +' + earned + '  (x' + mission.combo + ')',
          timer: 3.1,
        };
      }

      mission.pendingEffect = {
        type: 'ring',
        x: rg.x,
        y: rg.y,
        z: rg.z,
        bullseye: isBullseye,
      };
      return 'ring';
    }
  }

  // Check successful landing rollout to trigger debrief.
  if (
    aircraft.onGround &&
    aircraft.onRunway &&
    !aircraft.crashed &&
    aircraft.touchdownGrade !== '' &&
    (mission.allRingsDone || mission.ringsCleared > 0) &&
    aircraft.speed < 14.0
  ) {
    aircraft.landedSuccess = true;
    return 'complete';
  }

  return null;
}

function computeDebriefSummary(aircraft, mission, sortie) {
  const ringBonus = mission.score;
  const centerBonus = mission.bullseyeCount * 100;
  const fuelBonus = Math.round(aircraft.fuel * 14);
  const timeBonus = Math.max(0, Math.round((sortie.parTime - mission.elapsed) * 12));
  const healthBonus = Math.round(aircraft.health * 6);
  let touchdownBonus = 250;
  if (aircraft.touchdownGrade === 'BUTTER LANDING') touchdownBonus = 600;
  else if (aircraft.touchdownGrade === 'SOLID TOUCHDOWN') touchdownBonus = 400;
  const completionBonus = mission.allRingsDone ? 700 : 0;

  const total = ringBonus + fuelBonus + timeBonus + healthBonus + touchdownBonus + completionBonus;
  let rank = 'C';
  if (mission.allRingsDone && total >= 4600) rank = 'S';
  else if (mission.allRingsDone && total >= 3600) rank = 'A';
  else if (total >= 2400) rank = 'B';

  return {
    sortieLabel: sortie.code + ' · ' + (mission.allRingsDone ? 'COMPLETE' : 'DIVERTED'),
    headline: mission.allRingsDone ? 'MAIL DELIVERED' : 'SAFE DIVERSION',
    rank: rank,
    touchdownText:
      (aircraft.touchdownGrade || 'RUNWAY STOP') +
      ' · ' +
      Math.abs(aircraft.touchdownRate || 1.35).toFixed(1) +
      ' m/s',
    rows: [
      { label: 'Mail Rings (' + mission.ringsCleared + '/' + mission.rings.length + ')', value: '+' + ringBonus, cls: 'good' },
      { label: 'Bullseyes / Peak Combo', value: mission.bullseyeCount + ' · x' + mission.peakCombo, cls: '' },
      { label: 'Delivery Bonus', value: '+' + completionBonus, cls: mission.allRingsDone ? 'good' : '' },
      { label: 'Fuel Reserve (' + Math.round(aircraft.fuel) + '%)', value: '+' + fuelBonus, cls: '' },
      { label: 'Time Bonus (' + Math.round(mission.elapsed) + 's)', value: '+' + timeBonus, cls: '' },
      { label: 'Airframe (' + Math.round(aircraft.health) + '%)', value: '+' + healthBonus, cls: '' },
      { label: 'Touchdown Quality', value: '+' + touchdownBonus, cls: 'good' },
    ],
    centerBonus: centerBonus,
    total: total,
  };
}

window.ECC.createMissionState = createMissionState;
window.ECC.getActiveObjective = getActiveObjective;
window.ECC.stepMissionLogic = stepMissionLogic;
window.ECC.computeDebriefSummary = computeDebriefSummary;
