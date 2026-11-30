import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';

/**
 * WebXR controller rig for Meta Quest 2:
 * - Left thumbstick: smooth XZ movement relative to headset look direction
 * - Right thumbstick: 30-degree snap turn with debounce
 * - Visual controller laser rays
 */
export function createVRControls(renderer, scene, camera) {
  const playerRig = new THREE.Group();
  playerRig.name = 'VRPlayerRig';
  playerRig.add(camera);
  scene.add(playerRig);

  const rayGeometry = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0, -4),
  ]);
  const rayMaterial = new THREE.LineBasicMaterial({
    color: 0x7ec8ff,
    transparent: true,
    opacity: 0.55,
  });

  const controller0 = renderer.xr.getController(0);
  const controller1 = renderer.xr.getController(1);
  controller0.add(new THREE.Line(rayGeometry, rayMaterial));
  controller1.add(new THREE.Line(rayGeometry, rayMaterial));
  playerRig.add(controller0, controller1);

  const vrButton = VRButton.createButton(renderer);
  document.body.appendChild(vrButton);

  let savedDesktopPos = new THREE.Vector3();
  let snapCooldown = 0;

  const lookDir = new THREE.Vector3();
  const rightDir = new THREE.Vector3();
  const moveVec = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  renderer.xr.addEventListener('sessionstart', () => {
    savedDesktopPos.copy(camera.position);
    playerRig.position.set(camera.position.x, Math.max(0, camera.position.y - 1.68), camera.position.z);
    playerRig.rotation.set(0, 0, 0);
    camera.position.set(0, 0, 0);
  });

  renderer.xr.addEventListener('sessionend', () => {
    camera.position.set(
      playerRig.position.x,
      Math.max(1.68, playerRig.position.y + 1.68),
      playerRig.position.z
    );
    playerRig.position.set(0, 0, 0);
    playerRig.rotation.set(0, 0, 0);
  });

  function update(dt) {
    const session = renderer.xr.getSession();
    if (!session) return;

    if (snapCooldown > 0) {
      snapCooldown -= dt;
    }

    const xrCamera = renderer.xr.getCamera();
    xrCamera.getWorldDirection(lookDir);
    lookDir.y = 0;
    if (lookDir.lengthSq() > 0.0001) {
      lookDir.normalize();
    } else {
      lookDir.set(0, 0, -1);
    }
    rightDir.crossVectors(lookDir, upVec).normalize();

    for (const source of session.inputSources) {
      const gp = source.gamepad;
      if (!gp || gp.axes.length < 4) continue;

      const ax = gp.axes[2];
      const ay = gp.axes[3];

      if (source.handedness === 'left') {
        // Smooth locomotion
        const deadzone = 0.16;
        const moveX = Math.abs(ax) > deadzone ? ax : 0;
        const moveY = Math.abs(ay) > deadzone ? ay : 0;

        if (moveX !== 0 || moveY !== 0) {
          const speed = 4.6;
          moveVec.set(0, 0, 0);
          moveVec.addScaledVector(rightDir, moveX);
          moveVec.addScaledVector(lookDir, -moveY);
          if (moveVec.lengthSq() > 1) moveVec.normalize();
          playerRig.position.addScaledVector(moveVec, speed * dt);

          playerRig.position.x = THREE.MathUtils.clamp(playerRig.position.x, -340, 340);
          playerRig.position.z = THREE.MathUtils.clamp(playerRig.position.z, -340, 340);
        }
      } else if (source.handedness === 'right') {
        // Snap turn (+/- 30 deg)
        if (Math.abs(ax) > 0.65 && snapCooldown <= 0) {
          const angle = ax > 0 ? -Math.PI / 6 : Math.PI / 6;
          playerRig.rotateY(angle);
          snapCooldown = 0.28;
        }
      }
    }
  }

  return {
    playerRig,
    vrButton,
    update,
  };
}
