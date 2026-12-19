// Ember Coast Courier — keyboard and optional mouse steering controls.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createFlightInput(canvas, handlers) {
  const keys = {};
  const state = {
    mouseActive: false,
    invertPitch: false,
    mouseX: 0,
    mouseY: 0,
    pendingThrottle: null,
  };

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) >= 0) {
      e.preventDefault();
    }
    if (e.repeat) return;
    keys[code] = true;

    if (handlers.onAnyInput) handlers.onAnyInput();
    if (code === 'KeyP' && handlers.onPause) handlers.onPause();
    else if (code === 'KeyR' && handlers.onRestart) handlers.onRestart();
    else if (code === 'KeyC' && handlers.onCamera) handlers.onCamera();
    else if (code === 'KeyF' && handlers.onFlaps) handlers.onFlaps();
    else if (code === 'KeyG' && handlers.onGear) handlers.onGear();
    else if (code === 'KeyM') {
      state.mouseActive = !state.mouseActive;
      if (handlers.onToast) {
        handlers.onToast(state.mouseActive ? 'MOUSE STEERING: ON' : 'MOUSE STEERING: OFF');
      }
    } else if (code === 'KeyI') {
      state.invertPitch = !state.invertPitch;
      if (handlers.onToast) {
        handlers.onToast(state.invertPitch ? 'PITCH INVERT: ON' : 'PITCH INVERT: OFF');
      }
    } else if (code === 'Digit1' && handlers.onSelectSortie) handlers.onSelectSortie(0);
    else if (code === 'Digit2' && handlers.onSelectSortie) handlers.onSelectSortie(1);
    else if (code === 'Digit3' && handlers.onSelectSortie) handlers.onSelectSortie(2);
    else if (code === 'Enter' && handlers.onStart) handlers.onStart();
  }

  function onKeyUp(e) {
    keys[e.code] = false;
  }

  function onMouseMove(e) {
    if (!state.mouseActive) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    state.mouseX = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    state.mouseY = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
  }

  function onWheel(e) {
    state.pendingThrottle = clamp((state.pendingThrottle || 0) + (e.deltaY < 0 ? 0.06 : -0.06), -0.5, 0.5);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('wheel', onWheel, { passive: true });

  function sample() {
    let pitch = 0;
    let roll = 0;
    let rudder = 0;
    let throttleDelta = 0;

    if (keys.ArrowUp) pitch -= 1;
    if (keys.ArrowDown) pitch += 1;
    if (keys.ArrowLeft || keys.KeyA) roll -= 1;
    if (keys.ArrowRight || keys.KeyD) roll += 1;
    if (keys.KeyQ) rudder -= 1;
    if (keys.KeyE) rudder += 1;
    if (keys.KeyW || keys.ShiftLeft || keys.ShiftRight) throttleDelta += 1;
    if (keys.KeyS || keys.ControlLeft || keys.ControlRight) throttleDelta -= 1;

    if (state.mouseActive) {
      roll = clamp(roll + state.mouseX * 1.15, -1, 1);
      pitch = clamp(pitch - state.mouseY * 1.1, -1, 1);
    }
    if (state.invertPitch) {
      pitch = -pitch;
    }
    if (state.pendingThrottle !== null) {
      throttleDelta += state.pendingThrottle * 8;
      state.pendingThrottle = null;
    }

    return {
      pitch: pitch,
      roll: roll,
      rudder: rudder,
      throttleDelta: throttleDelta,
      throttleSet: null,
      brake: !!keys.Space,
    };
  }

  return { sample: sample, state: state };
}

window.ECC.createFlightInput = createFlightInput;
