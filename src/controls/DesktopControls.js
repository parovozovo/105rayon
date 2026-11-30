import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';

export function createDesktopControls(
  camera,
  domElement,
  { onLockChange, onToggleFly, onToggleTrip, onTeleport } = {}
) {
  camera.rotation.order = 'YXZ';
  const controls = new PointerLockControls(camera, domElement);
  const EYE_HEIGHT = 1.68;

  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    sprint: false,
    up: false,
    down: false,
  };

  let flyMode = false;
  let fallbackActive = false;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;

  const forwardVec = new THREE.Vector3();
  const rightVec = new THREE.Vector3();
  const moveVec = new THREE.Vector3();

  const isActive = () => controls.isLocked || fallbackActive;

  controls.addEventListener('lock', () => {
    fallbackActive = false;
    onLockChange?.(true);
  });

  controls.addEventListener('unlock', () => {
    if (!fallbackActive) {
      onLockChange?.(false);
    }
  });

  const handlePointerLockError = () => {
    fallbackActive = true;
    isDragging = false;
    onLockChange?.(true);
  };
  document.addEventListener('pointerlockerror', handlePointerLockError);

  const handleMouseDown = (e) => {
    if (!fallbackActive || e.target !== domElement || e.button !== 0) return;
    isDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  };

  const handleMouseMove = (e) => {
    if (!fallbackActive || !isDragging || (e.buttons & 1) === 0) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    camera.rotation.y -= dx * 0.0045;
    camera.rotation.x = THREE.MathUtils.clamp(
      camera.rotation.x - dy * 0.0045,
      -Math.PI * 0.48,
      Math.PI * 0.48
    );
  };

  const handleMouseUp = () => {
    isDragging = false;
  };

  domElement.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('mousemove', handleMouseMove);
  window.addEventListener('mouseup', handleMouseUp);

  const handleKeyDown = (e) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.forward = true;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = true;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = true;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = true;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = true;
        break;
      case 'Space':
        keys.up = true;
        break;
      case 'KeyC':
      case 'ControlLeft':
        keys.down = true;
        break;
      case 'KeyF':
        if (!e.repeat) {
          flyMode = !flyMode;
          if (!flyMode && camera.position.y < EYE_HEIGHT) {
            camera.position.y = EYE_HEIGHT;
          }
          onToggleFly?.(flyMode);
        }
        break;
      case 'KeyG':
        if (!e.repeat) {
          onToggleTrip?.();
        }
        break;
      case 'Digit1':
      case 'Digit2':
      case 'Digit3':
      case 'Digit4':
      case 'Digit5':
        if (!e.repeat) {
          onTeleport?.(Number(e.code.replace('Digit', '')));
        }
        break;
      case 'Escape':
        if (fallbackActive) {
          fallbackActive = false;
          isDragging = false;
          onLockChange?.(false);
        }
        break;
    }
  };

  const handleKeyUp = (e) => {
    switch (e.code) {
      case 'KeyW':
      case 'ArrowUp':
        keys.forward = false;
        break;
      case 'KeyS':
      case 'ArrowDown':
        keys.backward = false;
        break;
      case 'KeyA':
      case 'ArrowLeft':
        keys.left = false;
        break;
      case 'KeyD':
      case 'ArrowRight':
        keys.right = false;
        break;
      case 'ShiftLeft':
      case 'ShiftRight':
        keys.sprint = false;
        break;
      case 'Space':
        keys.up = false;
        break;
      case 'KeyC':
      case 'ControlLeft':
        keys.down = false;
        break;
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  window.addEventListener('keyup', handleKeyUp);

  function lock() {
    isDragging = false;
    try {
      const maybePromise = controls.lock();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          fallbackActive = true;
          isDragging = false;
          onLockChange?.(true);
        });
      }
    } catch {
      fallbackActive = true;
      isDragging = false;
      onLockChange?.(true);
    }
  }

  function update(dt) {
    if (!isActive()) return;

    const baseSpeed = flyMode ? 14.0 : 4.5;
    const speed = keys.sprint ? baseSpeed * 2.2 : baseSpeed;

    camera.getWorldDirection(forwardVec);
    if (!flyMode) {
      forwardVec.y = 0;
    }
    if (forwardVec.lengthSq() > 0.0001) {
      forwardVec.normalize();
    }

    rightVec.crossVectors(forwardVec, camera.up).normalize();

    moveVec.set(0, 0, 0);
    if (keys.forward) moveVec.add(forwardVec);
    if (keys.backward) moveVec.sub(forwardVec);
    if (keys.right) moveVec.add(rightVec);
    if (keys.left) moveVec.sub(rightVec);

    if (flyMode) {
      if (keys.up) moveVec.y += 1;
      if (keys.down) moveVec.y -= 1;
    }

    if (moveVec.lengthSq() > 0) {
      moveVec.normalize().multiplyScalar(speed * dt);
      camera.position.add(moveVec);
    }

    // Clamp world bounds and ground height
    camera.position.x = THREE.MathUtils.clamp(camera.position.x, -340, 340);
    camera.position.z = THREE.MathUtils.clamp(camera.position.z, -340, 340);
    if (flyMode) {
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, EYE_HEIGHT, 160);
    } else {
      camera.position.y = EYE_HEIGHT;
    }
  }

  function dispose() {
    document.removeEventListener('pointerlockerror', handlePointerLockError);
    domElement.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mouseup', handleMouseUp);
    window.removeEventListener('keydown', handleKeyDown);
    window.removeEventListener('keyup', handleKeyUp);
    controls.dispose();
  }

  function setFlyMode(enabled) {
    flyMode = Boolean(enabled);
    if (!flyMode && camera.position.y < EYE_HEIGHT) {
      camera.position.y = EYE_HEIGHT;
    }
    onToggleFly?.(flyMode);
  }

  return {
    controls,
    lock,
    update,
    dispose,
    setFlyMode,
    isFlyMode: () => flyMode,
  };
}
