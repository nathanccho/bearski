import * as THREE from 'three';
import type { Player } from './Player';
import type { TerrainChunkManager } from '../terrain/TerrainChunkManager';
import type { InputState } from '../core/InputHandler';
import type { DebugParams } from '../utils/DebugUI';
import { lerp, mapRange } from '../utils/MathUtils';

export class PlayerController {
  private player: Player;
  private terrain: TerrainChunkManager;
  private params: DebugParams;

  private velocity: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private forward: THREE.Vector3 = new THREE.Vector3(0, 0, 1);
  private isGrounded = true;
  private currentTilt = 0;
  private crashed = false;

  private smoothedNormal: THREE.Vector3 = new THREE.Vector3(0, 1, 0);
  private currentRotation: THREE.Quaternion = new THREE.Quaternion();
  private smoothedHeight: number = 0;

  private distanceTraveled: number = 0;
  private lastPosition: THREE.Vector3 = new THREE.Vector3();

  private speedDisplay: HTMLElement | null;
  private distanceDisplay: HTMLElement | null;
  private headingDisplay: HTMLElement | null;
  private compassDirs: NodeListOf<Element> | null;

  constructor(
    player: Player,
    terrain: TerrainChunkManager,
    params: DebugParams
  ) {
    this.player = player;
    this.terrain = terrain;
    this.params = params;
    this.speedDisplay = document.getElementById('speed');
    this.distanceDisplay = document.getElementById('distance');
    this.headingDisplay = document.getElementById('heading');
    this.compassDirs = document.querySelectorAll('.compass-dir');
    this.smoothedHeight = player.getPosition().y;
    this.lastPosition.copy(player.getPosition());
  }

  public update(dt: number, input: InputState): boolean {
    if (this.crashed) return true;

    const position = this.player.getPosition();

    const terrainHeight = this.terrain.getHeightAt(position.x, position.z);
    const terrainNormal = this.terrain.getNormalAt(position.x, position.z);
    const targetNormal = new THREE.Vector3(terrainNormal.x, terrainNormal.y, terrainNormal.z);

    const normalSmoothFactor = 1 - Math.exp(-8 * dt);
    this.smoothedNormal.lerp(targetNormal, normalSmoothFactor);
    this.smoothedNormal.normalize();

    const groundCheckOffset = 0.7;
    this.isGrounded = position.y <= terrainHeight + groundCheckOffset;

    // Check for jump input first (before grounded logic)
    let justJumped = false;
    if (this.isGrounded && input.jump) {
      this.velocity.y = this.params.jumpForce;
      this.isGrounded = false;
      justJumped = true;
    }

    if (this.isGrounded) {
      // Project velocity onto slope plane (remove Y component, work in 2D on slope)
      this.velocity.y = 0;

      // Downhill direction is +Z (South)
      const downhill = new THREE.Vector3(0, 0, 1);

      // W key accelerates downhill
      if (input.forward) {
        const pushForce = downhill.clone().multiplyScalar(25.0 * dt);
        this.velocity.add(pushForce);
      }

      // Apply gravity - always pulls slightly downhill
      const slopeSteepness = 1 - this.smoothedNormal.y;
      const gravityMagnitude = this.params.gravity * slopeSteepness * dt;
      this.velocity.add(downhill.clone().multiplyScalar(gravityMagnitude));

      // A/D steering - rotate the velocity direction (like steering a car)
      const speed = this.velocity.length();
      if (speed > 0.5 && input.steerValue !== 0) {
        const turnSpeed = 2.0; // radians per second at full input
        const steerAngle = input.steerValue * turnSpeed * dt;
        this.velocity.applyAxisAngle(new THREE.Vector3(0, 1, 0), -steerAngle);
      }

      // Update forward direction to match velocity
      if (speed > 0.1) {
        this.forward.set(this.velocity.x, 0, this.velocity.z).normalize();
      }

      this.currentTilt = lerp(this.currentTilt, input.steerValue * 0.6, 8 * dt);

      if (Math.abs(this.currentTilt) > this.params.maxTiltAngle) {
        this.crashed = true;
        return true;
      }

    } else {
      this.velocity.y -= this.params.gravity * dt;

      const airCarve = input.steerValue * this.params.carveForceMultiplier * this.params.airControlMultiplier;
      const right = new THREE.Vector3(1, 0, 0);
      this.velocity.add(right.multiplyScalar(airCarve * dt));

      this.currentTilt = lerp(this.currentTilt, input.steerValue * 0.2, 5 * dt);
    }

    const currentSpeed = this.velocity.length();
    if (currentSpeed > this.params.maxSpeed) {
      this.velocity.multiplyScalar(this.params.maxSpeed / currentSpeed);
    }

    const drag = 0.99;
    this.velocity.multiplyScalar(drag);

    const newPosition = position.clone().add(this.velocity.clone().multiplyScalar(dt));

    if (this.isGrounded && !justJumped) {
      const newTerrainHeight = this.terrain.getHeightAt(newPosition.x, newPosition.z);
      const targetHeight = newTerrainHeight + 0.5;

      // Directly set height - no smoothing needed since Y velocity is zeroed
      newPosition.y = targetHeight;
    }

    this.player.setPosition(newPosition);

    // Check for tree collision
    if (this.terrain.checkTreeCollision(newPosition.x, newPosition.y, newPosition.z, 0.5)) {
      this.crashed = true;
      return true;
    }

    // Track distance traveled (horizontal distance only)
    const dx = newPosition.x - this.lastPosition.x;
    const dz = newPosition.z - this.lastPosition.z;
    this.distanceTraveled += Math.sqrt(dx * dx + dz * dz);
    this.lastPosition.copy(newPosition);

    this.updateRotation(this.smoothedNormal, dt);

    this.player.setSkiRotation(input.steerValue);

    this.updateDisplay(currentSpeed);

    return false;
  }

  private updateRotation(terrainNormal: THREE.Vector3, dt: number): void {
    // Use terrain normal so skis follow the slope
    const up = this.isGrounded ? terrainNormal : new THREE.Vector3(0, 1, 0);

    // Project forward onto the terrain plane
    const projectedForward = this.forward.clone()
      .sub(up.clone().multiplyScalar(this.forward.dot(up)))
      .normalize();

    if (projectedForward.length() < 0.01) {
      projectedForward.set(0, 0, 1);
    }

    const right = new THREE.Vector3().crossVectors(projectedForward, up).normalize();
    const correctedUp = new THREE.Vector3().crossVectors(right, projectedForward).normalize();

    const rotationMatrix = new THREE.Matrix4();
    rotationMatrix.makeBasis(right, correctedUp, projectedForward);

    // Apply left/right lean for turning
    const tiltMatrix = new THREE.Matrix4();
    tiltMatrix.makeRotationZ(this.currentTilt);

    rotationMatrix.multiply(tiltMatrix);

    const targetRotation = new THREE.Quaternion().setFromRotationMatrix(rotationMatrix);

    const rotationSmoothFactor = 1 - Math.exp(-12 * dt);
    this.currentRotation.slerp(targetRotation, rotationSmoothFactor);

    this.player.setRotation(this.currentRotation);
  }

  private updateDisplay(speed: number): void {
    if (this.speedDisplay) {
      this.speedDisplay.textContent = `Speed: ${speed.toFixed(1)} m/s`;
    }
    if (this.distanceDisplay) {
      const distanceKm = this.distanceTraveled / 1000;
      this.distanceDisplay.textContent = `Distance: ${distanceKm.toFixed(2)} km`;
    }

    // Update compass - calculate heading from forward vector
    // atan2 gives angle from +X axis, we want angle from +Z axis (South in game)
    const angle = Math.atan2(this.forward.x, this.forward.z);
    const degrees = ((angle * 180 / Math.PI) + 360) % 360;

    // Map degrees to 8 cardinal directions
    // 0° = S, 45° = SW, 90° = W, 135° = NW, 180° = N, 225° = NE, 270° = E, 315° = SE
    const directions = ['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'];
    const index = Math.round(degrees / 45) % 8;
    const heading = directions[index];

    if (this.headingDisplay) {
      this.headingDisplay.textContent = `Heading: ${heading}`;
    }

    if (this.compassDirs) {
      // Order in HTML: N, NE, E, SE, S, SW, W, NW
      const htmlOrder = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      this.compassDirs.forEach((el, i) => {
        if (htmlOrder[i] === heading) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      });
    }
  }

  public getPosition(): THREE.Vector3 {
    return this.player.getPosition();
  }

  public getVelocity(): THREE.Vector3 {
    return this.velocity.clone();
  }

  public getForward(): THREE.Vector3 {
    return this.forward.clone();
  }

  public isCrashed(): boolean {
    return this.crashed;
  }

  public isOnGround(): boolean {
    return this.isGrounded;
  }

  public reset(position: THREE.Vector3): void {
    this.player.setPosition(position);
    this.velocity.set(0, 0, 5);
    this.forward.set(0, 0, 1);
    this.currentTilt = 0;
    this.crashed = false;
    this.isGrounded = true;
    this.smoothedNormal.set(0, 1, 0);
    this.currentRotation.identity();
    this.smoothedHeight = position.y;
    this.distanceTraveled = 0;
    this.lastPosition.copy(position);
  }
}
