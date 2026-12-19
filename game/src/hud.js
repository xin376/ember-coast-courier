// Ember Coast Courier — backlit avionics HUD, Attitude Indicator, compass tape, minimap, and cockpit bezel.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function formatClock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
}

function drawCompassTape(ctx, width, headingDeg, bearingDeg, objLabel) {
  const tapeW = 360;
  const tapeH = 38;
  const x0 = width * 0.5 - tapeW * 0.5;
  const y0 = 16;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 17, 32, 0.72)';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.48)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x0, y0, tapeW, tapeH, 8);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.rect(x0 + 6, y0, tapeW - 12, tapeH);
  ctx.clip();

  const pxPerDeg = 3.2;
  const centerX = width * 0.5;
  ctx.font = '700 12px Consolas, ui-monospace, monospace';
  ctx.textAlign = 'center';
  const startDeg = Math.floor(headingDeg / 5) * 5 - 60;
  for (let d = startDeg; d <= headingDeg + 60; d += 5) {
    const dx = centerX + (d - headingDeg) * pxPerDeg;
    if (dx < x0 || dx > x0 + tapeW) continue;
    const norm = ((d % 360) + 360) % 360;
    const isMajor = norm % 15 === 0;
    ctx.strokeStyle = isMajor ? 'rgba(255, 224, 160, 0.85)' : 'rgba(203, 213, 225, 0.4)';
    ctx.beginPath();
    ctx.moveTo(dx, y0 + (isMajor ? 22 : 28));
    ctx.lineTo(dx, y0 + 36);
    ctx.stroke();
    if (norm % 30 === 0) {
      let lbl = String(norm).padStart(3, '0');
      if (norm === 0) lbl = 'N';
      else if (norm === 90) lbl = 'E';
      else if (norm === 180) lbl = 'S';
      else if (norm === 270) lbl = 'W';
      ctx.fillStyle = norm % 90 === 0 ? '#ffd584' : '#e2e8f0';
      ctx.fillText(lbl, dx, y0 + 17);
    }
  }

  // Waypoint bearing bug (gold diamond).
  let rel = ((bearingDeg - headingDeg + 540) % 360) - 180;
  const bugX = clamp(centerX + rel * pxPerDeg, x0 + 12, x0 + tapeW - 12);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(bugX, y0 + 2);
  ctx.lineTo(bugX + 6, y0 + 9);
  ctx.lineTo(bugX, y0 + 16);
  ctx.lineTo(bugX - 6, y0 + 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Digital heading readout pill under center lubber line.
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(centerX, y0 + tapeH + 1);
  ctx.lineTo(centerX - 6, y0 + tapeH + 8);
  ctx.lineTo(centerX + 6, y0 + tapeH + 8);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(10, 17, 32, 0.85)';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.65)';
  ctx.beginPath();
  ctx.roundRect(centerX - 42, y0 + tapeH + 9, 84, 21, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3d6';
  ctx.font = '700 12px Consolas, ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(Math.round(headingDeg)).padStart(3, '0') + '°', centerX, y0 + tapeH + 23);

  if (objLabel) {
    ctx.fillStyle = 'rgba(255, 224, 150, 0.92)';
    ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(objLabel, centerX, y0 + tapeH + 44);
  }
}

function drawPitchLadder(ctx, width, height, aircraft) {
  const cx = width * 0.5;
  const cy = height * 0.45;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-aircraft.roll);
  const pxPerDeg = 5.4;
  const pitchDeg = radToDeg(aircraft.pitch);
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.42)';
  ctx.fillStyle = 'rgba(207, 250, 254, 0.62)';
  ctx.lineWidth = 1.4;
  ctx.font = '600 10px Consolas, ui-monospace, monospace';

  for (let p = -30; p <= 30; p += 10) {
    if (p === 0) continue;
    const py = (pitchDeg - p) * pxPerDeg;
    if (Math.abs(py) > 125) continue;
    const half = 48;
    ctx.setLineDash(p < 0 ? [5, 4] : []);
    ctx.beginPath();
    ctx.moveTo(-half, py);
    ctx.lineTo(-18, py);
    ctx.moveTo(18, py);
    ctx.lineTo(half, py);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'right';
    ctx.fillText(String(p), -half - 5, py + 3);
    ctx.textAlign = 'left';
    ctx.fillText(String(p), half + 5, py + 3);
  }
  ctx.restore();

  // Fixed subtle aircraft center boresight reticle.
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 213, 132, 0.68)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 22, cy);
  ctx.lineTo(cx - 8, cy);
  ctx.lineTo(cx - 4, cy + 5);
  ctx.moveTo(cx + 22, cy);
  ctx.lineTo(cx + 8, cy);
  ctx.lineTo(cx + 4, cy + 5);
  ctx.stroke();
  ctx.restore();
}

function drawAttitudeIndicator(ctx, cx, cy, radius, aircraft) {
  ctx.save();
  // Brushed dark bezel ring.
  ctx.fillStyle = '#0d1424';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  ctx.translate(cx, cy);
  ctx.rotate(-aircraft.roll);
  const pitchOff = clamp(radToDeg(aircraft.pitch) * 1.65, -radius * 0.9, radius * 0.9);
  ctx.fillStyle = '#2563a8';
  ctx.fillRect(-radius * 1.8, -radius * 2 + pitchOff, radius * 3.6, radius * 2);
  ctx.fillStyle = '#7c4d2c';
  ctx.fillRect(-radius * 1.8, pitchOff, radius * 3.6, radius * 2);
  ctx.strokeStyle = '#fff5dc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius * 1.6, pitchOff);
  ctx.lineTo(radius * 1.6, pitchOff);
  ctx.stroke();

  // Inner pitch bars.
  ctx.lineWidth = 1.2;
  for (let p = -20; p <= 20; p += 10) {
    if (p === 0) continue;
    const y = pitchOff - p * 1.65;
    const w = p % 20 === 0 ? 18 : 11;
    ctx.beginPath();
    ctx.moveTo(-w, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // Fixed yellow aircraft gull-wing reference.
  ctx.save();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy);
  ctx.lineTo(cx - 7, cy);
  ctx.lineTo(cx - 3, cy + 5);
  ctx.moveTo(cx + 24, cy);
  ctx.lineTo(cx + 7, cy);
  ctx.lineTo(cx + 3, cy + 5);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, x, y, size, aircraft, mission) {
  const world = window.ECC.WORLD_CONFIG;
  const r = window.ECC.RUNWAY_SPEC;
  const mapSpan = 2600;
  const toMapX = (wx) => x + size * 0.5 + (wx / mapSpan) * size;
  const toMapY = (wz) => y + size * 0.5 + (wz / mapSpan) * size;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 22, 42, 0.84)';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.62)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, 10);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, size - 4, size - 4, 8);
  ctx.clip();

  // Coastal landmass silhouette.
  ctx.fillStyle = '#28453a';
  ctx.beginPath();
  for (let wz = -1300; wz <= 1300; wz += 80) {
    const cx = window.ECC.sampleCoastlineX(wz);
    if (wz === -1300) ctx.moveTo(toMapX(cx), toMapY(wz));
    else ctx.lineTo(toMapX(cx), toMapY(wz));
  }
  ctx.lineTo(x + size, y + size);
  ctx.lineTo(x + size, y);
  ctx.closePath();
  ctx.fill();

  // River winding inland.
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let wx = -260; wx <= 1250; wx += 75) {
    const rz = window.ECC.sampleRiverCenterZ(wx);
    if (wx === -260) ctx.moveTo(toMapX(wx), toMapY(rz));
    else ctx.lineTo(toMapX(wx), toMapY(rz));
  }
  ctx.stroke();

  // Alpine ridge shading.
  ctx.fillStyle = 'rgba(218, 200, 212, 0.25)';
  ctx.fillRect(toMapX(620), y, size, size);

  // Runway 02 bar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(toMapX(r.centerX), toMapY(r.thresholdNorthZ));
  ctx.lineTo(toMapX(r.centerX), toMapY(r.thresholdSouthZ));
  ctx.stroke();

  // Mail rings color-coded by status.
  for (let i = 0; i < mission.rings.length; i++) {
    const rg = mission.rings[i];
    const rx = toMapX(rg.x);
    const ry = toMapY(rg.z);
    const isActive = !mission.allRingsDone && i === mission.targetRingIndex;
    ctx.beginPath();
    ctx.arc(rx, ry, isActive ? 5.2 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = rg.cleared ? '#34d399' : isActive ? '#fbbf24' : 'rgba(103, 232, 249, 0.55)';
    ctx.fill();
    if (isActive) {
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  // Player aircraft chevron.
  const px = clamp(toMapX(aircraft.x), x + 8, x + size - 8);
  const py = clamp(toMapY(aircraft.z), y + 8, y + size - 8);
  ctx.translate(px, py);
  ctx.rotate(aircraft.yaw);
  ctx.fillStyle = '#fef3c7';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawArcDial(ctx, cx, cy, r, frac, color, valueText, label) {
  const start = Math.PI * 0.78;
  const sweep = Math.PI * 1.44;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 17, 32, 0.80)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, start, start + sweep);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, start, start + sweep * clamp(frac, 0, 1));
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 18px Consolas, ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(valueText, cx, cy + 5);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(label, cx, cy + 20);
  ctx.restore();
}

function drawTargetProjection(ctx, width, height, aircraft, objective, viewProj) {
  if (!objective) return;
  const dist = Math.hypot(objective.x - aircraft.x, objective.y - aircraft.y, objective.z - aircraft.z);
  const p = projectWorldToScreen([objective.x, objective.y, objective.z], viewProj, width, height);
  const pad = 44;
  const sx = clamp(p.x, pad, width - pad);
  const sy = clamp(p.y, pad + 56, height - pad - 96);
  const onScreen = !p.behind && p.x > pad && p.x < width - pad && p.y > pad + 40 && p.y < height - pad - 80;

  ctx.save();
  if (onScreen) {
    ctx.strokeStyle = objective.type === 'runway' ? '#5ef2a8' : '#ffd584';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 16);
    ctx.lineTo(p.x + 16, p.y);
    ctx.lineTo(p.x, p.y + 16);
    ctx.lineTo(p.x - 16, p.y);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.font = '700 11px Consolas, ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(Math.round(dist) + ' m', p.x, p.y - 22);
  } else {
    ctx.fillStyle = objective.type === 'runway' ? '#5ef2a8' : '#fbbf24';
    const ang = Math.atan2(sy - height * 0.5, sx - width * 0.5);
    ctx.translate(sx, sy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCockpitOverlay(ctx, width, height, aircraft) {
  ctx.save();
  // Glare shield silhouette and backlit avionics panel for cockpit mode.
  ctx.fillStyle = '#0e131d';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, height - 118);
  ctx.quadraticCurveTo(width * 0.5, height - 188, width, height - 118);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Windshield canopy frame struts.
  ctx.strokeStyle = '#18202c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(width * 0.16, 0);
  ctx.lineTo(width * 0.21, height - 142);
  ctx.moveTo(width * 0.84, 0);
  ctx.lineTo(width * 0.79, height - 142);
  ctx.stroke();

  const knots = Math.round(aircraft.speed * 1.94384);
  const altM = Math.round(aircraft.y);
  const hdg = Math.round(headingDegFromYaw(aircraft.yaw));
  drawArcDial(ctx, width * 0.34, height - 66, 44, knots / 180, '#67e8f9', String(knots), 'IAS KT');
  drawAttitudeIndicator(ctx, width * 0.5, height - 68, 48, aircraft);
  drawArcDial(ctx, width * 0.66, height - 66, 44, altM / 450, '#fbbf24', String(altM), 'ALT M');
  ctx.fillStyle = '#ffd584';
  ctx.font = '700 13px Consolas, ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HDG ' + String(hdg).padStart(3, '0') + '°  ·  THR ' + Math.round(aircraft.throttle * 100) + '%', width * 0.5, height - 128);
  ctx.restore();
}

function renderFlightHud(ctx, width, height, aircraft, mission, sortie, viewProj, cameraMode, showHud) {
  ctx.clearRect(0, 0, width, height);
  if (!showHud) return;

  // Damage vignette pulse.
  if (aircraft.damageFlash > 0.01) {
    const grad = ctx.createRadialGradient(width * 0.5, height * 0.5, width * 0.2, width * 0.5, height * 0.5, width * 0.65);
    grad.addColorStop(0, 'rgba(255, 60, 40, 0)');
    grad.addColorStop(1, 'rgba(255, 60, 40, ' + (aircraft.damageFlash * 0.55) + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  const objective = window.ECC.getActiveObjective(mission);
  const headingDeg = headingDegFromYaw(aircraft.yaw);
  const dx = objective.x - aircraft.x;
  const dz = objective.z - aircraft.z;
  const bearingDeg = (radToDeg(Math.atan2(dx, -dz)) + 360) % 360;
  const objDist = Math.round(Math.hypot(dx, objective.y - aircraft.y, dz));

  // Top-left branding strip.
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(10, 17, 32, 0.72)';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(18, 16, 250, 44, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffd584';
  ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('EMBER COAST COURIER', 32, 35);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 10.5px Consolas, ui-monospace, monospace';
  ctx.fillText(sortie.code + ' · ' + sortie.name.toUpperCase(), 32, 51);
  ctx.restore();

  // Top-right mission telemetry card.
  ctx.save();
  ctx.fillStyle = 'rgba(10, 17, 32, 0.72)';
  ctx.strokeStyle = 'rgba(246, 178, 77, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(width - 284, 16, 266, 44, 9);
  ctx.fill();
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 9.5px Consolas, ui-monospace, monospace';
  ctx.fillText('SCORE', width - 268, 31);
  ctx.fillText('RINGS', width - 178, 31);
  ctx.fillText('TIME', width - 102, 31);
  ctx.fillStyle = '#ffe29f';
  ctx.font = '800 15px Consolas, ui-monospace, monospace';
  ctx.fillText(String(mission.score), width - 268, 50);
  ctx.fillStyle = '#67e8f9';
  ctx.fillText(mission.ringsCleared + '/' + mission.rings.length, width - 178, 50);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(formatClock(mission.elapsed), width - 102, 50);
  ctx.restore();

  // Top center compass tape + waypoint readout.
  drawCompassTape(
    ctx,
    width,
    headingDeg,
    bearingDeg,
    mission.allRingsDone && aircraft.onGround
      ? 'LANDED · RUNWAY 02 COMPLETE'
      : objective.type === 'runway'
      ? 'LAND ON RWY 02 · ' + objDist + ' m'
      : 'GATE ' + (objective.index + 1) + ' · ' + objective.label + ' · ' + objDist + ' m'
  );

  // Subtle central pitch ladder & active 3D target bracket (hidden once landed in debrief).
  const isFinished = mission.allRingsDone && aircraft.onGround;
  if (!isFinished && (cameraMode === 0 || cameraMode === 1)) {
    drawPitchLadder(ctx, width, height, aircraft);
  }
  if (!isFinished && (!mission.allRingsDone || objective.type === 'runway')) {
    drawTargetProjection(ctx, width, height, aircraft, objective, viewProj);
  }

  // Status banner callout below compass.
  if (mission.banner) {
    ctx.save();
    ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(mission.banner.text).width + 32;
    ctx.fillStyle = 'rgba(11, 18, 33, 0.72)';
    ctx.strokeStyle = 'rgba(246, 178, 77, 0.6)';
    ctx.beginPath();
    ctx.roundRect(width * 0.5 - tw * 0.5, 118, tw, 30, 999);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe29f';
    ctx.fillText(mission.banner.text, width * 0.5, 138);
    ctx.restore();
  }

  // Stall / low-fuel alerts.
  if (aircraft.stalling || aircraft.engineOut || aircraft.fuel < 15) {
    ctx.save();
    ctx.font = '800 14px Consolas, ui-monospace, monospace';
    ctx.textAlign = 'center';
    const warn = aircraft.stalling ? 'STALL WARNING · PITCH DOWN' : aircraft.engineOut ? 'ENGINE OUT · GLIDE TO RWY 02' : 'LOW FUEL · ' + Math.round(aircraft.fuel) + '%';
    ctx.fillStyle = 'rgba(127, 29, 29, 0.85)';
    ctx.strokeStyle = '#ff7a6b';
    ctx.beginPath();
    ctx.roundRect(width * 0.5 - 150, 158, 300, 28, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fee2e2';
    ctx.fillText(warn, width * 0.5, 177);
    ctx.restore();
  }

  if (cameraMode === 1) {
    drawCockpitOverlay(ctx, width, height, aircraft);
  } else {
    // Primary flown-instrument cluster bottom-left & bottom-right.
    const knots = Math.round(aircraft.speed * 1.94384);
    const altM = Math.round(aircraft.y);
    const fuelPct = Math.round(aircraft.fuel);
    const healthPct = Math.round(aircraft.health);

    // Throttle vertical gauge bar.
    ctx.save();
    ctx.textAlign = 'left';
    const tx = 24;
    const ty = height - 156;
    ctx.fillStyle = 'rgba(10, 17, 32, 0.78)';
    ctx.strokeStyle = 'rgba(246, 178, 77, 0.44)';
    ctx.beginPath();
    ctx.roundRect(tx, ty, 136, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(tx + 60, ty + 7, 66, 10);
    ctx.fillStyle = aircraft.throttle > 0.85 ? '#ff7a6b' : '#fbbf24';
    ctx.fillRect(tx + 60, ty + 7, 66 * aircraft.throttle, 10);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 10px Consolas, ui-monospace, monospace';
    ctx.fillText('THR ' + Math.round(aircraft.throttle * 100) + '%', tx + 8, ty + 16);

    // Status pills: FLAPS, GEAR.
    const drawPill = (px, py, label, activeCol) => {
      ctx.fillStyle = 'rgba(10, 17, 32, 0.82)';
      ctx.strokeStyle = activeCol;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(px, py, 66, 21, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = activeCol;
      ctx.textAlign = 'center';
      ctx.font = '700 9.5px Consolas, ui-monospace, monospace';
      ctx.fillText(label, px + 33, py + 14);
      ctx.textAlign = 'left';
    };
    drawPill(tx, ty + 30, 'FLP ' + window.ECC.AIRCRAFT_SPEC.flapAngles[aircraft.flaps] + '°', aircraft.flaps > 0 ? '#67e8f9' : '#94a3b8');
    drawPill(tx + 70, ty + 30, aircraft.gearDown ? 'GEAR DN' : 'GEAR UP', aircraft.gearDown ? '#5ef2a8' : '#fbbf24');
    ctx.restore();

    drawArcDial(ctx, 64, height - 58, 38, knots / 180, knots < 60 ? '#ff7a6b' : '#67e8f9', String(knots), 'IAS KT');
    drawArcDial(ctx, 152, height - 58, 38, altM / 420, '#fbbf24', String(altM), 'ALT M');
    drawAttitudeIndicator(ctx, 244, height - 58, 38, aircraft);

    // Bottom-right gauges + coastal tactical minimap.
    drawArcDial(ctx, width - 266, height - 58, 35, fuelPct / 100, fuelPct < 20 ? '#ff7a6b' : '#fbbf24', fuelPct + '%', 'FUEL');
    drawArcDial(ctx, width - 186, height - 58, 35, healthPct / 100, healthPct < 45 ? '#ff7a6b' : '#5ef2a8', healthPct + '%', 'FRAME');
    drawMinimap(ctx, width - 134, height - 132, 114, aircraft, mission);

    // Crisp AGL & VSI micro-strip.
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(10, 17, 32, 0.78)';
    ctx.strokeStyle = 'rgba(246, 178, 77, 0.34)';
    ctx.beginPath();
    ctx.roundRect(width - 306, height - 130, 160, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10.5px Consolas, ui-monospace, monospace';
    ctx.fillText('AGL ' + Math.round(aircraft.agl) + 'm · VSI ' + (aircraft.verticalSpeed >= 0 ? '+' : '') + aircraft.verticalSpeed.toFixed(1), width - 296, height - 114);
    ctx.restore();
  }
}

window.ECC.renderFlightHud = renderFlightHud;
