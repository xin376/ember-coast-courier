// Ember Coast Courier — main game controller, loop, UI wiring, and deterministic shot loader.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function bootstrapEmberCoastCourier() {
  const glCanvas = document.getElementById('glCanvas');
  const hudCanvas = document.getElementById('hudCanvas');
  const hudCtx = hudCanvas.getContext('2d');

  const titleOverlay = document.getElementById('titleOverlay');
  const pauseOverlay = document.getElementById('pauseOverlay');
  const debriefOverlay = document.getElementById('debriefOverlay');
  const crashOverlay = document.getElementById('crashOverlay');
  const controlsToast = document.getElementById('controlsToast');

  const renderer = window.ECC.createWebGLRenderer(glCanvas);
  const camera = window.ECC.createCameraRig();
  const audio = window.ECC.createFlightAudio();

  const CAMERA_NAMES = ['CHASE', 'COCKPIT', 'WINGMAN'];
  let sortieIndex = 0;
  let mode = 'title'; // 'title' | 'playing' | 'paused' | 'debrief' | 'crash'
  let sortie = window.ECC.SORTIES[sortieIndex];
  let aircraft = window.ECC.createAircraftState(sortie);
  let mission = window.ECC.createMissionState(sortie);
  let simTime = 0;
  let toastTimer = 0;
  let shotFrozen = false;

  function showToast(msg) {
    controlsToast.textContent = msg;
    controlsToast.classList.remove('hidden');
    toastTimer = 2.1;
  }

  function resizeCanvases() {
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;
    if (glCanvas.width !== w || glCanvas.height !== h) {
      glCanvas.width = w;
      glCanvas.height = h;
      hudCanvas.width = w;
      hudCanvas.height = h;
    }
  }

  function syncOverlays() {
    titleOverlay.classList.toggle('hidden', mode !== 'title');
    pauseOverlay.classList.toggle('hidden', mode !== 'paused');
    debriefOverlay.classList.toggle('hidden', mode !== 'debrief');
    crashOverlay.classList.toggle('hidden', mode !== 'crash');
  }

  function selectSortie(idx) {
    sortieIndex = ((idx % window.ECC.SORTIES.length) + window.ECC.SORTIES.length) % window.ECC.SORTIES.length;
    sortie = window.ECC.SORTIES[sortieIndex];
    const buttons = document.querySelectorAll('.sortie-btn');
    for (let i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('active', Number(buttons[i].dataset.sortie) === sortieIndex);
    }
  }

  function startSortie(idx) {
    if (idx !== undefined) selectSortie(idx);
    shotFrozen = false;
    sortie = window.ECC.SORTIES[sortieIndex];
    aircraft = window.ECC.createAircraftState(sortie);
    mission = window.ECC.createMissionState(sortie);
    renderer.particles.length = 0;
    renderer.trailsLeft.length = 0;
    renderer.trailsRight.length = 0;
    window.ECC.updateCameraRig(camera, aircraft, 0.016, true);
    mode = 'playing';
    syncOverlays();
    audio.unlock();
    showToast(sortie.code + ' · W TO THROTTLE UP · ↑ TO ROTATE');
  }

  function populateDebrief() {
    const sum = window.ECC.computeDebriefSummary(aircraft, mission, sortie);
    document.getElementById('debriefSortieLabel').textContent = sum.sortieLabel;
    document.getElementById('debriefHeadline').textContent = sum.headline;
    document.getElementById('debriefRank').textContent = sum.rank;
    document.getElementById('debriefTouchdown').textContent = sum.touchdownText;
    document.getElementById('debriefTotal').textContent = sum.total.toLocaleString('en-US');

    const rowsEl = document.getElementById('debriefRows');
    rowsEl.innerHTML = '';
    for (let i = 0; i < sum.rows.length; i++) {
      const row = sum.rows[i];
      const div = document.createElement('div');
      div.className = 'score-row';
      const lbl = document.createElement('span');
      lbl.textContent = row.label;
      const val = document.createElement('span');
      val.className = 'val ' + (row.cls || '');
      val.textContent = row.value;
      div.appendChild(lbl);
      div.appendChild(val);
      rowsEl.appendChild(div);
    }
  }

  function populateCrash() {
    document.getElementById('crashHeadline').textContent = aircraft.crashReason || 'AIRFRAME LOST';
    document.getElementById('crashDetail').textContent = aircraft.crashDetail || 'Check sink rate and gear before touchdown.';
    const el = document.getElementById('crashStats');
    el.innerHTML = '';
    const stats = [
      { label: 'Rings Cleared', value: mission.ringsCleared + '/' + mission.rings.length },
      { label: 'Flight Time', value: Math.round(mission.elapsed) + ' s' },
      { label: 'Score So Far', value: String(mission.score) },
    ];
    for (let i = 0; i < stats.length; i++) {
      const div = document.createElement('div');
      div.className = 'score-row';
      div.innerHTML = '<span>' + stats[i].label + '</span><span class="val warn">' + stats[i].value + '</span>';
      el.appendChild(div);
    }
  }

  const input = window.ECC.createFlightInput(glCanvas, {
    onAnyInput: function () {
      audio.unlock();
    },
    onPause: function () {
      if (mode === 'playing') {
        mode = 'paused';
        syncOverlays();
      } else if (mode === 'paused') {
        mode = 'playing';
        syncOverlays();
      }
    },
    onRestart: function () {
      if (mode !== 'title') startSortie(sortieIndex);
    },
    onCamera: function () {
      camera.mode = (camera.mode + 1) % 3;
      document.getElementById('cameraPreviewBtn').textContent = 'CAMERA: ' + CAMERA_NAMES[camera.mode];
      showToast('CAMERA: ' + CAMERA_NAMES[camera.mode]);
      audio.playToggle();
    },
    onFlaps: function () {
      if (mode !== 'playing') return;
      aircraft.flaps = (aircraft.flaps + 1) % 3;
      showToast('FLAPS ' + window.ECC.AIRCRAFT_SPEC.flapAngles[aircraft.flaps] + '°');
      audio.playToggle();
    },
    onGear: function () {
      if (mode !== 'playing') return;
      aircraft.gearDown = !aircraft.gearDown;
      showToast(aircraft.gearDown ? 'LANDING GEAR DOWN' : 'LANDING GEAR UP');
      audio.playToggle();
    },
    onSelectSortie: function (idx) {
      if (mode === 'title') selectSortie(idx);
    },
    onStart: function () {
      if (mode === 'title') startSortie(sortieIndex);
    },
    onToast: showToast,
  });

  // Wire UI buttons.
  const sortieButtons = document.querySelectorAll('.sortie-btn');
  for (let i = 0; i < sortieButtons.length; i++) {
    sortieButtons[i].addEventListener('click', function () {
      selectSortie(Number(this.dataset.sortie));
    });
  }
  document.getElementById('startBtn').addEventListener('click', function () { startSortie(sortieIndex); });
  document.getElementById('cameraPreviewBtn').addEventListener('click', function () {
    camera.mode = (camera.mode + 1) % 3;
    this.textContent = 'CAMERA: ' + CAMERA_NAMES[camera.mode];
  });
  document.getElementById('resumeBtn').addEventListener('click', function () { mode = 'playing'; syncOverlays(); });
  document.getElementById('pauseRestartBtn').addEventListener('click', function () { startSortie(sortieIndex); });
  document.getElementById('pauseMenuBtn').addEventListener('click', function () { mode = 'title'; syncOverlays(); });
  document.getElementById('debriefNextBtn').addEventListener('click', function () { startSortie((sortieIndex + 1) % window.ECC.SORTIES.length); });
  document.getElementById('debriefReplayBtn').addEventListener('click', function () { startSortie(sortieIndex); });
  document.getElementById('crashRestartBtn').addEventListener('click', function () { startSortie(sortieIndex); });
  document.getElementById('crashMenuBtn').addEventListener('click', function () { mode = 'title'; syncOverlays(); });

  // Apply deterministic screenshot mode (?shot=ring|takeoff|vista|landing) using the real renderer.
  function applyShotPresetIfRequested() {
    const params = new URLSearchParams(window.location.search);
    const shotName = params.get('shot');
    if (!shotName || !window.ECC.SHOT_PRESETS[shotName]) return false;

    const preset = window.ECC.SHOT_PRESETS[shotName];
    selectSortie(preset.sortie);
    sortie = window.ECC.SORTIES[sortieIndex];
    aircraft = window.ECC.createAircraftState(sortie);
    Object.assign(aircraft, preset.aircraft);
    aircraft.agl = Math.max(
      0,
      aircraft.y - window.ECC.AIRCRAFT_SPEC.gearHeight - Math.max(window.ECC.RUNWAY_SPEC.elevation, window.ECC.sampleTerrainHeight(aircraft.x, aircraft.z))
    );
    mission = window.ECC.createMissionState(sortie);
    mission.ringsCleared = preset.ringsCleared;
    mission.targetRingIndex = preset.targetRingIndex;
    mission.allRingsDone = preset.ringsCleared >= mission.rings.length;
    mission.score = preset.score;
    mission.combo = preset.combo;
    mission.peakCombo = preset.combo;
    mission.bullseyeCount = Math.min(preset.ringsCleared, 4);
    mission.elapsed = preset.elapsed;
    mission.banner = preset.ringBanner;
    for (let i = 0; i < mission.rings.length; i++) {
      mission.rings[i].cleared = i < preset.ringsCleared;
    }

    camera.mode = preset.cameraMode;
    mode = preset.mode;
    simTime = 12.5;
    shotFrozen = true;
    window.ECC.updateCameraRig(camera, aircraft, 0.016, true);
    if (mode === 'debrief') {
      // Frame the landed EC-7 cleanly on the lit twilight runway beside the right-docked debrief card.
      camera.pos = [aircraft.x - 10, aircraft.y + 6.2, aircraft.z + 24];
      camera.target = [aircraft.x + 9, aircraft.y + 0.5, aircraft.z - 55];
      camera.up = [0, 1, 0];
      populateDebrief();
    }
    syncOverlays();
    return true;
  }

  resizeCanvases();
  window.addEventListener('resize', resizeCanvases);
  const inShot = applyShotPresetIfRequested();
  if (!inShot) {
    // Scenic live orbit on title screen showing the golden-hour coast and EC-7 on Runway 02.
    camera.pos = [aircraft.x - 19, aircraft.y + 6.5, aircraft.z + 20];
    camera.target = [aircraft.x + 12, aircraft.y + 1.5, aircraft.z - 40];
    syncOverlays();
  }

  let lastTs = performance.now();
  function frame(now) {
    const dt = clamp((now - lastTs) / 1000, 0.004, 0.05);
    lastTs = now;

    if (!shotFrozen) {
      simTime += dt;
      if (toastTimer > 0) {
        toastTimer -= dt;
        if (toastTimer <= 0) controlsToast.classList.add('hidden');
      }

      if (mode === 'title') {
        const orbit = simTime * 0.14;
        camera.pos = [
          aircraft.x + Math.sin(orbit) * 28,
          aircraft.y + 9.0 + Math.sin(simTime * 0.5) * 1.2,
          aircraft.z + Math.cos(orbit) * 28,
        ];
        camera.target = [aircraft.x + 2, aircraft.y + 1.8, aircraft.z - 16];
        camera.up = [0, 1, 0];
        audio.update(aircraft, false, dt);
      } else if (mode === 'playing') {
        const cmd = input.sample();
        const touchEvent = window.ECC.stepFlightDynamics(aircraft, cmd, sortie, simTime, dt);
        const missionEvent = window.ECC.stepMissionLogic(aircraft, mission, sortie, dt);
        window.ECC.stepVisualEffects(renderer, aircraft, dt);
        window.ECC.updateCameraRig(camera, aircraft, dt, false);
        audio.update(aircraft, true, dt);

        if (missionEvent === 'ring' && mission.pendingEffect) {
          window.ECC.spawnRingBurst(
            renderer,
            mission.pendingEffect.x,
            mission.pendingEffect.y,
            mission.pendingEffect.z,
            mission.pendingEffect.bullseye
          );
          audio.playRing(mission.pendingEffect.bullseye);
        }
        if (touchEvent === 'landed') {
          audio.playTouchdown();
          showToast(aircraft.touchdownGrade + ' · APPLY SPACE BRAKE');
        }
        if (touchEvent === 'crash') {
          window.ECC.spawnCrashSmoke(renderer, aircraft.x, aircraft.y, aircraft.z);
          audio.playCrash();
          mode = 'crash';
          populateCrash();
          syncOverlays();
        } else if (missionEvent === 'complete') {
          audio.playFanfare();
          mode = 'debrief';
          populateDebrief();
          syncOverlays();
        }
      } else {
        audio.update(aircraft, false, dt);
      }
    }

    const viewProj = window.ECC.renderScene(renderer, aircraft, mission, camera, simTime);
    window.ECC.renderFlightHud(
      hudCtx,
      hudCanvas.width,
      hudCanvas.height,
      aircraft,
      mission,
      sortie,
      viewProj,
      camera.mode,
      mode === 'playing' || mode === 'debrief'
    );

    window.__ECC_STATE__ = {
      mode: mode,
      sortieId: sortieIndex,
      cameraMode: camera.mode,
      x: Number(aircraft.x.toFixed(2)),
      y: Number(aircraft.y.toFixed(2)),
      z: Number(aircraft.z.toFixed(2)),
      speedKt: Number((aircraft.speed * 1.94384).toFixed(1)),
      headingDeg: Number(headingDegFromYaw(aircraft.yaw).toFixed(1)),
      fuel: Number(aircraft.fuel.toFixed(1)),
      health: Number(aircraft.health.toFixed(1)),
      flaps: aircraft.flaps,
      gearDown: aircraft.gearDown,
      onGround: aircraft.onGround,
      ringsCleared: mission.ringsCleared,
      score: mission.score,
      shotFrozen: shotFrozen,
    };

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

window.addEventListener('DOMContentLoaded', bootstrapEmberCoastCourier);
