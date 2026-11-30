import * as THREE from 'three';

/**
 * Dual-touch mobile controls:
 * - Virtual left thumbstick (`#joy-base` / `#joy-knob`) for XZ walking relative to look direction
 * - Touch-drag anywhere on the canvas to look around (yaw + clamped pitch)
 * - Hold ↑ / ↓ buttons on the right to fly up and down!
 */
export function createTouchControls(
  camera,
  domElement,
  { joyBase, joyKnob, spotBtn, menuBtn, upBtn, downBtn, onCycleSpot, onOpenMenu, onSetFly } = {}
) {
  const EYE_HEIGHT = 1.68;
  const MAX_JOY_RADIUS = 40;

  let active = false;
  let joyTouchId = null;
  let lookTouchId = null;
  let joyOriginX = 0;
  let joyOriginY = 0;
  let joyVecX = 0;
  let joyVecY = 0;
  let lastLookX = 0;
  let lastLookY = 0;
  let flyUpHeld = false;
  let flyDownHeld = false;

  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const moveVec = new THREE.Vector3();

  function resetJoystick() {
    joyTouchId = null;
    joyVecX = 0;
    joyVecY = 0;
    if (joyKnob) {
      joyKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  const onJoyTouchStart = (e) => {
    if (!active) return;
    e.preventDefault();
    e.stopPropagation();
    if (joyTouchId !== null) return;
    const t = e.changedTouches[0];
    joyTouchId = t.identifier;
    const rect = joyBase.getBoundingClientRect();
    joyOriginX = rect.left + rect.width * 0.5;
    joyOriginY = rect.top + rect.height * 0.5;
    updateJoyFromTouch(t);
  };

  const updateJoyFromTouch = (t) => {
    const dx = t.clientX - joyOriginX;
    const dy = t.clientY - joyOriginY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_JOY_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 0.001 ? Math.sin(angle) * clamped : 0;

    if (joyKnob) {
      joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
    }
    joyVecX = kx / MAX_JOY_RADIUS;
    joyVecY = -ky / MAX_JOY_RADIUS;
  };

  const onCanvasTouchStart = (e) => {
    if (!active) return;
    for (const t of e.changedTouches) {
      if (lookTouchId === null && t.identifier !== joyTouchId) {
        lookTouchId = t.identifier;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        break;
      }
    }
  };

  const onWindowTouchMove = (e) => {
    if (!active) return;
    let handled = false;
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        updateJoyFromTouch(t);
        handled = true;
      } else if (t.identifier === lookTouchId) {
        const dx = t.clientX - lastLookX;
        const dy = t.clientY - lastLookY;
        lastLookX = t.clientX;
        lastLookY = t.clientY;
        camera.rotation.y -= dx * 0.0045;
        camera.rotation.x = THREE.MathUtils.clamp(
          camera.rotation.x - dy * 0.0045,
          -Math.PI * 0.46,
          Math.PI * 0.46
        );
        handled = true;
      }
    }
    if (handled) {
      e.preventDefault();
    }
  };

  const onWindowTouchEnd = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === joyTouchId) {
        resetJoystick();
      } else if (t.identifier === lookTouchId) {
        lookTouchId = null;
      }
    }
  };

  joyBase?.addEventListener('touchstart', onJoyTouchStart, { passive: false });
  domElement.addEventListener('touchstart', onCanvasTouchStart, { passive: true });
  window.addEventListener('touchmove', onWindowTouchMove, { passive: false });
  window.addEventListener('touchend', onWindowTouchEnd);
  window.addEventListener('touchcancel', onWindowTouchEnd);

  const bindHold = (btn, onSet) => {
    if (!btn) return;
    const start = (e) => {
      e.preventDefault();
      e.stopPropagation();
      onSet(true);
    };
    const end = (e) => {
      e.preventDefault();
      onSet(false);
    };
    btn.addEventListener('touchstart', start, { passive: false });
    btn.addEventListener('touchend', end, { passive: false });
    btn.addEventListener('touchcancel', end);
    btn.addEventListener('mousedown', start);
    btn.addEventListener('mouseup', end);
    btn.addEventListener('mouseleave', () => onSet(false));
  };

  bindHold(upBtn, (v) => {
    flyUpHeld = v;
  });
  bindHold(downBtn, (v) => {
    flyDownHeld = v;
  });

  spotBtn?.addEventListener('click', () => onCycleSpot?.());
  menuBtn?.addEventListener('click', () => {
    setActive(false);
    onOpenMenu?.();
  });

  function setActive(enabled) {
    active = Boolean(enabled);
    if (!active) {
      resetJoystick();
      lookTouchId = null;
      flyUpHeld = false;
      flyDownHeld = false;
    }
  }

  function update(dt) {
    if (!active) return;

    const hasStick = Math.abs(joyVecX) >= 0.06 || Math.abs(joyVecY) >= 0.06;
    if (!hasStick && !flyUpHeld && !flyDownHeld) return;

    const isFlying = camera.position.y > EYE_HEIGHT + 0.15 || flyUpHeld;
    const speed = isFlying ? 11.0 : 4.8;

    if (hasStick) {
      camera.getWorldDirection(forwardVec);
      forwardVec.y = 0;
      if (forwardVec.lengthSq() > 0.0001) {
        forwardVec.normalize();
      }
      rightVec.crossVectors(forwardVec, camera.up).normalize();

      moveVec.set(0, 0, 0);
      moveVec.addScaledVector(forwardVec, joyVecY);
      moveVec.addScaledVector(rightVec, joyVecX);
      if (moveVec.lengthSq() > 1) moveVec.normalize();

      camera.position.addScaledVector(moveVec, speed * dt);
      camera.position.x = THREE.MathUtils.clamp(camera.position.x, -340, 340);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z, -340, 340);
    }

    if (flyUpHeld) {
      onSetFly?.(true);
      camera.position.y += 10.0 * dt;
    }
    if (flyDownHeld) {
      camera.position.y -= 10.0 * dt;
      if (camera.position.y <= EYE_HEIGHT + 0.05) {
        onSetFly?.(false);
      }
    }
    camera.position.y = THREE.MathUtils.clamp(camera.position.y, EYE_HEIGHT, 160);
  }

  function dispose() {
    joyBase?.removeEventListener('touchstart', onJoyTouchStart);
    domElement.removeEventListener('touchstart', onCanvasTouchStart);
    window.removeEventListener('touchmove', onWindowTouchMove);
    window.removeEventListener('touchend', onWindowTouchEnd);
    window.removeEventListener('touchcancel', onWindowTouchEnd);
  }

  return {
    setActive,
    isActive: () => active,
    update,
    dispose,
  };
}
