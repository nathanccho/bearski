import * as THREE from 'three';
import type { DebugParams } from '../utils/DebugUI';
import { dampedLerp } from '../utils/MathUtils';

export class FollowCamera {
  private camera: THREE.PerspectiveCamera;
  private params: DebugParams;

  private currentPosition: THREE.Vector3 = new THREE.Vector3();
  private currentLookAt: THREE.Vector3 = new THREE.Vector3();

  constructor(camera: THREE.PerspectiveCamera, params: DebugParams) {
    this.camera = camera;
    this.params = params;
  }

  public update(
    dt: number,
    targetPosition: THREE.Vector3,
    targetForward: THREE.Vector3,
    targetVelocity: THREE.Vector3
  ): void {
    const speed = targetVelocity.length();

    const behindOffset = targetForward.clone().negate().multiplyScalar(this.params.cameraDistance);
    const heightOffset = new THREE.Vector3(0, this.params.cameraHeight, 0);

    const idealPosition = targetPosition.clone()
      .add(behindOffset)
      .add(heightOffset);

    const lookAheadOffset = targetForward.clone().multiplyScalar(this.params.cameraLookAhead);
    const idealLookAt = targetPosition.clone().add(lookAheadOffset);

    this.currentPosition.x = dampedLerp(this.currentPosition.x, idealPosition.x, this.params.cameraSmoothness, dt);
    this.currentPosition.y = dampedLerp(this.currentPosition.y, idealPosition.y, this.params.cameraSmoothness, dt);
    this.currentPosition.z = dampedLerp(this.currentPosition.z, idealPosition.z, this.params.cameraSmoothness, dt);

    this.currentLookAt.x = dampedLerp(this.currentLookAt.x, idealLookAt.x, this.params.cameraSmoothness * 1.5, dt);
    this.currentLookAt.y = dampedLerp(this.currentLookAt.y, idealLookAt.y, this.params.cameraSmoothness * 1.5, dt);
    this.currentLookAt.z = dampedLerp(this.currentLookAt.z, idealLookAt.z, this.params.cameraSmoothness * 1.5, dt);

    this.camera.position.copy(this.currentPosition);
    this.camera.lookAt(this.currentLookAt);

    const baseFOV = 75;
    const maxFOVIncrease = 15;
    const speedFactor = Math.min(speed / 40, 1);
    const targetFOV = baseFOV + maxFOVIncrease * speedFactor;
    this.camera.fov = dampedLerp(this.camera.fov, targetFOV, 3, dt);
    this.camera.updateProjectionMatrix();
  }

  public setPosition(position: THREE.Vector3, lookAt: THREE.Vector3): void {
    this.currentPosition.copy(position);
    this.currentLookAt.copy(lookAt);
    this.camera.position.copy(position);
    this.camera.lookAt(lookAt);
  }
}
