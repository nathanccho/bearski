import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export class PhysicsWorld {
  public world!: RAPIER.World;
  public characterController!: RAPIER.KinematicCharacterController;
  private initialized = false;

  async init(): Promise<void> {
    await RAPIER.init();
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });

    this.characterController = this.world.createCharacterController(0.01);
    this.characterController.setMaxSlopeClimbAngle(Math.PI / 3);
    this.characterController.enableSnapToGround(0.5);
    this.characterController.setApplyImpulsesToDynamicBodies(true);
    this.characterController.enableAutostep(0.3, 0.1, true);

    this.initialized = true;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }

  public step(dt: number): void {
    if (!this.initialized) return;
    this.world.timestep = dt;
    this.world.step();
  }

  public createRigidBody(desc: RAPIER.RigidBodyDesc): RAPIER.RigidBody {
    return this.world.createRigidBody(desc);
  }

  public createCollider(
    desc: RAPIER.ColliderDesc,
    body: RAPIER.RigidBody
  ): RAPIER.Collider {
    return this.world.createCollider(desc, body);
  }

  public removeRigidBody(body: RAPIER.RigidBody): void {
    this.world.removeRigidBody(body);
  }

  public syncMeshToBody(mesh: THREE.Object3D, body: RAPIER.RigidBody): void {
    const position = body.translation();
    const rotation = body.rotation();
    mesh.position.set(position.x, position.y, position.z);
    mesh.quaternion.set(rotation.x, rotation.y, rotation.z, rotation.w);
  }

  public castRay(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxToi: number,
    excludeBody?: RAPIER.RigidBody
  ): { point: THREE.Vector3; normal: THREE.Vector3; toi: number } | null {
    const ray = new RAPIER.Ray(
      { x: origin.x, y: origin.y, z: origin.z },
      { x: direction.x, y: direction.y, z: direction.z }
    );

    const hit = this.world.castRay(
      ray,
      maxToi,
      true,
      undefined,
      undefined,
      excludeBody ? this.world.getRigidBody(excludeBody.handle)?.collider(0) : undefined
    );

    if (hit) {
      const point = ray.pointAt(hit.timeOfImpact);
      const collider = hit.collider;
      const normal = collider.castRayAndGetNormal(ray, maxToi, true)?.normal;

      if (normal) {
        return {
          point: new THREE.Vector3(point.x, point.y, point.z),
          normal: new THREE.Vector3(normal.x, normal.y, normal.z),
          toi: hit.timeOfImpact,
        };
      }
    }

    return null;
  }

  public dispose(): void {
    if (this.initialized) {
      this.world.free();
    }
  }
}
