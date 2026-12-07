import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PAINT_PRESETS } from '../core/GameState.js';

const WHEEL_RADIUS = 0.334;

export class VehicleController {
  constructor(scene, world, settingsManager) {
    this.scene = scene;
    this.world = world;
    this.settings = settingsManager;

    this.root = new THREE.Group();
    this.bodyTiltGroup = new THREE.Group();
    this.root.add(this.bodyTiltGroup);
    this.scene.add(this.root);

    // Wheel rigs
    this.frontPivots = [];
    this.wheelMeshes = [];
    this.materials = {
      paint: null,
      headlight: null,
      taillight: null,
    };

    // Real headlights
    this.headlights = [];
    this.lightsOn = true;
    this.paintId = 'pearl-white';

    // Driving physics state
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.verticalVel = 0;
    this.yaw = 0;
    this.speed = 0; // signed forward speed (m/s)
    this.steerAngle = 0;
    this.boostEnergy = 100;
    this.isBraking = false;
    this.isBoosting = false;
    this.bodyPitch = 0;
    this.bodyRoll = 0;

    // Camera state
    this.cameraMode = this.settings.get('cameraMode') || 'chase';
    this.camCurrentPos = new THREE.Vector3(0, 3.2, -7.5);
    this.camCurrentLook = new THREE.Vector3(0, 1.1, 2);

    // Showcase orbit state
    this.orbitAngle = 0.72;
    this.orbitAuto = true;
    this.orbitRadius = 6.2;
    this.orbitHeight = 2.05;
    this._setupOrbitPointer();
  }

  async loadModel(url, onProgress) {
    const loader = new GLTFLoader();
    return new Promise((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const model = gltf.scene;
          this._rigModel(model);
          this.bodyTiltGroup.add(model);
          this._setupHeadlightBeams();
          this.setPaint(this.paintId);
          this.setLights(this.lightsOn);
          resolve(model);
        },
        (evt) => {
          if (onProgress && evt.total) {
            onProgress(evt.loaded / evt.total);
          }
        },
        reject
      );
    });
  }

  _rigModel(model) {
    const wheelNodes = {};
    model.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (!m) return;
          if (m.name === 'car_paint') this.materials.paint = m;
          if (m.name === 'headlight_emissive') {
            this.materials.headlight = m;
            m.emissive = new THREE.Color(0xeef6ff);
          }
          if (m.name === 'taillight_emissive') {
            this.materials.taillight = m;
            m.emissive = new THREE.Color(0xff1e27);
          }
        });
      }
      if (['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].includes(obj.name)) {
        wheelNodes[obj.name] = obj;
      }
    });

    // Wrap front wheels in steering pivots so Y steering + X rolling never gimbal-lock
    ['wheel_fl', 'wheel_fr'].forEach((name) => {
      const wheel = wheelNodes[name];
      if (!wheel || !wheel.parent) return;
      const pivot = new THREE.Group();
      pivot.name = `${name}_pivot`;
      pivot.position.copy(wheel.position);
      wheel.parent.add(pivot);
      wheel.position.set(0, 0, 0);
      pivot.add(wheel);
      this.frontPivots.push(pivot);
      this.wheelMeshes.push(wheel);
    });

    ['wheel_rl', 'wheel_rr'].forEach((name) => {
      const wheel = wheelNodes[name];
      if (wheel) this.wheelMeshes.push(wheel);
    });
  }

  _setupHeadlightBeams() {
    [-0.68, 0.68].forEach((x) => {
      const spot = new THREE.SpotLight(0xeef6ff, 18, 48, Math.PI / 5, 0.55, 1.5);
      spot.position.set(x, 0.72, 2.25);
      const target = new THREE.Object3D();
      target.position.set(x * 1.15, 0.1, 20);
      this.bodyTiltGroup.add(spot);
      this.bodyTiltGroup.add(target);
      spot.target = target;
      this.headlights.push(spot);
    });
  }

  _setupOrbitPointer() {
    let dragging = false;
    let lastX = 0;
    const dom = document.getElementById('viewport');
    if (!dom) return;

    dom.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
    });
    window.addEventListener('pointerup', () => { dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (!dragging || this.orbitAuto) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      this.orbitAngle -= dx * 0.008;
    });
  }

  setPaint(paintId) {
    const preset = PAINT_PRESETS.find((p) => p.id === paintId) || PAINT_PRESETS[0];
    this.paintId = preset.id;
    if (this.materials.paint) {
      this.materials.paint.color.set(preset.hex);
      this.materials.paint.metalness = preset.metalness;
      this.materials.paint.roughness = preset.roughness;
      this.materials.paint.needsUpdate = true;
    }
  }

  setLights(on) {
    this.lightsOn = Boolean(on);
    this.headlights.forEach((l) => { l.intensity = this.lightsOn ? 22 : 0; });
    if (this.materials.headlight) {
      this.materials.headlight.emissiveIntensity = this.lightsOn ? 3.5 : 0.1;
    }
    this._updateTaillights();
  }

  _updateTaillights() {
    if (!this.materials.taillight) return;
    if (this.isBraking) {
      this.materials.taillight.emissiveIntensity = 4.6;
    } else if (this.lightsOn) {
      this.materials.taillight.emissiveIntensity = 1.4;
    } else {
      this.materials.taillight.emissiveIntensity = 0.08;
    }
  }

  setPose(x, y, z, yaw) {
    this.position.set(x, y, z);
    this.velocity.set(0, 0, 0);
    this.verticalVel = 0;
    this.yaw = yaw;
    this.speed = 0;
    this.steerAngle = 0;
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);
  }

  resetToPlaza() {
    this.setPose(0, 0, 0, 0);
    this.boostEnergy = 100;
  }

  cycleCameraMode() {
    const order = ['chase', 'hood', 'cinematic'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    return this.cameraMode;
  }

  updateDriving(dt, controls) {
    const maxSpeed = 64.7; // ~233 km/h
    const maxReverse = -18;
    const baseAccel = 24;
    const brakePower = 38;

    this.isBoosting = controls.boost && controls.throttle > 0 && this.boostEnergy > 4;
    if (this.isBoosting) {
      this.boostEnergy = Math.max(0, this.boostEnergy - dt * 28);
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + dt * 11);
    }

    const forwardDir = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const rightDir = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    // Decompose velocity into forward & lateral components for responsive arcade-sim drift
    let forwardSpeed = this.velocity.dot(forwardDir);
    let lateralSpeed = this.velocity.dot(rightDir);

    this.isBraking = false;
    if (controls.throttle > 0) {
      if (forwardSpeed < -0.5) {
        forwardSpeed += brakePower * dt;
        this.isBraking = true;
      } else {
        const accel = this.isBoosting ? baseAccel * 1.45 : baseAccel;
        forwardSpeed += accel * dt;
      }
    } else if (controls.throttle < 0) {
      if (forwardSpeed > 0.5) {
        forwardSpeed -= brakePower * dt;
        this.isBraking = true;
      } else {
        forwardSpeed -= 14 * dt;
      }
    } else {
      // Regenerative EV coasting drag
      forwardSpeed *= Math.max(0, 1 - 1.35 * dt);
      if (Math.abs(forwardSpeed) < 0.08) forwardSpeed = 0;
    }

    if (controls.handbrake) {
      forwardSpeed *= Math.max(0, 1 - 2.6 * dt);
      this.isBraking = true;
    }

    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, maxReverse, this.isBoosting ? maxSpeed * 1.12 : maxSpeed);

    // Steering sensitivity tapers gently at high speed
    const speedFactor = Math.min(Math.abs(forwardSpeed) / 14, 1);
    const highSpeedDamp = 1 / (1 + Math.abs(forwardSpeed) * 0.025);
    const maxSteer = 0.52 * highSpeedDamp + 0.14;
    const targetSteer = controls.steer * maxSteer;
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer, Math.min(1, dt * 10));

    if (Math.abs(forwardSpeed) > 0.15) {
      const dirSign = forwardSpeed >= 0 ? 1 : -1;
      const turnRate = (controls.handbrake ? 2.55 : 1.95) * this.steerAngle * speedFactor * dirSign;
      this.yaw += turnRate * dt;
    }

    // Lateral tire grip (lower during handbrake for smooth GTA drifts)
    const lateralGrip = controls.handbrake ? 2.2 : 8.5;
    lateralSpeed *= Math.max(0, 1 - lateralGrip * dt);

    // Recompose world velocity
    const newForward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const newRight = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.velocity.copy(newForward.multiplyScalar(forwardSpeed)).add(newRight.multiplyScalar(lateralSpeed));
    this.speed = forwardSpeed;

    // Integrate horizontal position + collision check
    const nextX = this.position.x + this.velocity.x * dt;
    const nextZ = this.position.z + this.velocity.z * dt;
    const resolved = this._resolveCollisions(nextX, nextZ);
    this.position.x = resolved.x;
    this.position.z = resolved.z;

    // Vertical gravity & ramp elevation
    const groundY = this.world.getGroundHeight(this.position.x, this.position.z);
    if (this.position.y > groundY || this.verticalVel > 0) {
      this.verticalVel -= 22 * dt;
      this.position.y += this.verticalVel * dt;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.verticalVel = 0;
      }
    } else {
      const prevY = this.position.y;
      this.position.y = groundY;
      // Launch upward if driving fast off top of ramp
      if (groundY > prevY) {
        this.verticalVel = Math.min((groundY - prevY) / Math.max(dt, 0.008), 11);
      }
    }

    // Apply transform
    this.root.position.copy(this.position);
    this.root.rotation.set(0, this.yaw, 0);

    // Subtle suspension pitch (acceleration squat / brake dive) & cornering roll
    const targetPitch = this.isBraking ? 0.032 : controls.throttle > 0 ? -0.024 : 0;
    const targetRoll = -this.steerAngle * Math.min(Math.abs(forwardSpeed) / 28, 1) * 0.14;
    this.bodyPitch = THREE.MathUtils.lerp(this.bodyPitch, targetPitch, Math.min(1, dt * 8));
    this.bodyRoll = THREE.MathUtils.lerp(this.bodyRoll, targetRoll, Math.min(1, dt * 8));
    this.bodyTiltGroup.rotation.set(this.bodyPitch, 0, this.bodyRoll);

    // Animate wheels
    const spinDelta = (forwardSpeed * dt) / WHEEL_RADIUS;
    this.frontPivots.forEach((p) => { p.rotation.y = this.steerAngle; });
    this.wheelMeshes.forEach((w) => { w.rotation.x += spinDelta; });

    this._updateTaillights();
  }

  _resolveCollisions(x, z) {
    const pad = 1.65;
    const limit = this.world.worldHalfSize;
    let rx = x;
    let rz = z;

    if (rx < -limit) { rx = -limit; this.velocity.x *= -0.35; }
    if (rx > limit) { rx = limit; this.velocity.x *= -0.35; }
    if (rz < -limit) { rz = -limit; this.velocity.z *= -0.35; }
    if (rz > limit) { rz = limit; this.velocity.z *= -0.35; }

    for (const c of this.world.colliders) {
      if (rx > c.minX - pad && rx < c.maxX + pad && rz > c.minZ - pad && rz < c.maxZ + pad) {
        const dxLeft = Math.abs(rx - (c.minX - pad));
        const dxRight = Math.abs((c.maxX + pad) - rx);
        const dzTop = Math.abs(rz - (c.minZ - pad));
        const dzBottom = Math.abs((c.maxZ + pad) - rz);
        const minPen = Math.min(dxLeft, dxRight, dzTop, dzBottom);
        if (minPen === dxLeft) { rx = c.minX - pad; this.velocity.x *= -0.3; }
        else if (minPen === dxRight) { rx = c.maxX + pad; this.velocity.x *= -0.3; }
        else if (minPen === dzTop) { rz = c.minZ - pad; this.velocity.z *= -0.3; }
        else { rz = c.maxZ + pad; this.velocity.z *= -0.3; }
      }
    }
    return { x: rx, z: rz };
  }

  updateCamera(dt, camera, mode, menuPanel = null) {
    if (mode === 'showcase') {
      if (this.orbitAuto) {
        this.orbitAngle += dt * 0.22;
      }
      const radius = menuPanel === 'garage' ? 5.1 : 6.4;
      const height = menuPanel === 'garage' ? 1.65 : 2.15;
      const lateralOffset = menuPanel ? -1.1 : 0; // frame car cleanly beside menu rail

      const targetPos = new THREE.Vector3(
        this.position.x + Math.sin(this.orbitAngle) * radius,
        this.position.y + height,
        this.position.z + Math.cos(this.orbitAngle) * radius
      );
      const targetLook = new THREE.Vector3(
        this.position.x + lateralOffset,
        this.position.y + 0.82,
        this.position.z
      );

      this.camCurrentPos.lerp(targetPos, Math.min(1, dt * 4.2));
      this.camCurrentLook.lerp(targetLook, Math.min(1, dt * 5));
      camera.position.copy(this.camCurrentPos);
      camera.lookAt(this.camCurrentLook);
      return;
    }

    // Driving camera modes
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    let desiredPos;
    let desiredLook;

    if (this.cameraMode === 'hood') {
      desiredPos = this.position.clone()
        .addScaledVector(forward, 0.75)
        .add(new THREE.Vector3(0, 1.38, 0));
      desiredLook = this.position.clone()
        .addScaledVector(forward, 18)
        .add(new THREE.Vector3(0, 1.0, 0));
      camera.position.copy(desiredPos);
      camera.lookAt(desiredLook);
      this.camCurrentPos.copy(desiredPos);
      this.camCurrentLook.copy(desiredLook);
      return;
    }

    const speedStretch = Math.min(Math.abs(this.speed) * 0.045, 2.2);
    if (this.cameraMode === 'cinematic') {
      const side = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      desiredPos = this.position.clone()
        .addScaledVector(forward, -(6.8 + speedStretch))
        .addScaledVector(side, 2.2)
        .add(new THREE.Vector3(0, 1.9, 0));
      desiredLook = this.position.clone()
        .addScaledVector(forward, 6)
        .add(new THREE.Vector3(0, 0.9, 0));
    } else {
      // Standard GTA chase camera
      desiredPos = this.position.clone()
        .addScaledVector(forward, -(7.2 + speedStretch))
        .add(new THREE.Vector3(0, 2.85, 0));
      desiredLook = this.position.clone()
        .addScaledVector(forward, 5.5)
        .add(new THREE.Vector3(0, 1.15, 0));
    }

    this.camCurrentPos.lerp(desiredPos, Math.min(1, dt * 6.5));
    this.camCurrentLook.lerp(desiredLook, Math.min(1, dt * 9.0));
    camera.position.copy(this.camCurrentPos);
    camera.lookAt(this.camCurrentLook);
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  getGearLabel() {
    if (Math.abs(this.speed) < 0.25) return 'P';
    if (this.speed < -0.25) return 'R';
    return this.isBoosting ? 'S+' : 'D';
  }
}
