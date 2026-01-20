import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsWorld } from '../core/PhysicsWorld';

export class Player {
  public mesh: THREE.Group;
  public rigidBody: RAPIER.RigidBody;
  public collider: RAPIER.Collider;

  private static readonly CAPSULE_RADIUS = 0.25;
  private static readonly CAPSULE_HEIGHT = 0.9;

  private leftSki!: THREE.Mesh;
  private rightSki!: THREE.Mesh;

  constructor(physicsWorld: PhysicsWorld, scene: THREE.Scene, startPosition: THREE.Vector3) {
    this.mesh = this.createMesh();
    this.mesh.position.copy(startPosition);
    scene.add(this.mesh);

    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased()
      .setTranslation(startPosition.x, startPosition.y, startPosition.z);
    this.rigidBody = physicsWorld.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.capsule(
      Player.CAPSULE_HEIGHT / 2,
      Player.CAPSULE_RADIUS
    );
    colliderDesc.setFriction(0.1);
    this.collider = physicsWorld.createCollider(colliderDesc, this.rigidBody);
  }

  private createMesh(): THREE.Group {
    const group = new THREE.Group();

    // Materials
    const furMaterial = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.9 });
    const lightFurMaterial = new THREE.MeshStandardMaterial({ color: 0xD2691E, roughness: 0.9 });
    const noseMaterial = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.5 });
    const eyeMaterial = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3 });

    // Bear body (slightly squashed sphere)
    const bodyGeo = new THREE.SphereGeometry(0.25, 16, 12);
    const body = new THREE.Mesh(bodyGeo, furMaterial);
    body.scale.set(1, 1.1, 0.9);
    body.position.y = 0.1;
    body.castShadow = true;
    group.add(body);

    // Belly
    const bellyGeo = new THREE.SphereGeometry(0.18, 12, 8);
    const belly = new THREE.Mesh(bellyGeo, lightFurMaterial);
    belly.position.set(0, 0.05, 0.12);
    belly.scale.set(0.8, 1, 0.5);
    group.add(belly);

    // Head
    const headGeo = new THREE.SphereGeometry(0.2, 16, 12);
    const head = new THREE.Mesh(headGeo, furMaterial);
    head.position.set(0, 0.45, 0.05);
    head.castShadow = true;
    group.add(head);

    // Snout
    const snoutGeo = new THREE.SphereGeometry(0.1, 12, 8);
    const snout = new THREE.Mesh(snoutGeo, lightFurMaterial);
    snout.position.set(0, 0.42, 0.2);
    snout.scale.set(0.8, 0.7, 0.8);
    group.add(snout);

    // Nose
    const noseGeo = new THREE.SphereGeometry(0.04, 8, 6);
    const nose = new THREE.Mesh(noseGeo, noseMaterial);
    nose.position.set(0, 0.44, 0.28);
    group.add(nose);

    // Eyes
    const eyeGeo = new THREE.SphereGeometry(0.035, 8, 6);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMaterial);
    leftEye.position.set(-0.08, 0.5, 0.17);
    group.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMaterial);
    rightEye.position.set(0.08, 0.5, 0.17);
    group.add(rightEye);

    // Eye highlights
    const highlightGeo = new THREE.SphereGeometry(0.015, 6, 4);
    const highlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const leftHighlight = new THREE.Mesh(highlightGeo, highlightMat);
    leftHighlight.position.set(-0.07, 0.51, 0.2);
    group.add(leftHighlight);
    const rightHighlight = new THREE.Mesh(highlightGeo, highlightMat);
    rightHighlight.position.set(0.09, 0.51, 0.2);
    group.add(rightHighlight);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.08, 8, 6);
    const leftEar = new THREE.Mesh(earGeo, furMaterial);
    leftEar.position.set(-0.15, 0.6, 0);
    leftEar.scale.set(1, 0.8, 0.6);
    leftEar.castShadow = true;
    group.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, furMaterial);
    rightEar.position.set(0.15, 0.6, 0);
    rightEar.scale.set(1, 0.8, 0.6);
    rightEar.castShadow = true;
    group.add(rightEar);

    // Inner ears
    const innerEarGeo = new THREE.SphereGeometry(0.04, 6, 4);
    const innerEarMat = new THREE.MeshStandardMaterial({ color: 0xFFB6C1, roughness: 0.8 });
    const leftInnerEar = new THREE.Mesh(innerEarGeo, innerEarMat);
    leftInnerEar.position.set(-0.15, 0.6, 0.03);
    group.add(leftInnerEar);
    const rightInnerEar = new THREE.Mesh(innerEarGeo, innerEarMat);
    rightInnerEar.position.set(0.15, 0.6, 0.03);
    group.add(rightInnerEar);

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.06, 0.15, 4, 8);
    const leftArm = new THREE.Mesh(armGeo, furMaterial);
    leftArm.position.set(-0.28, 0.15, 0.1);
    leftArm.rotation.z = 0.5;
    leftArm.rotation.x = -0.3;
    leftArm.castShadow = true;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(armGeo, furMaterial);
    rightArm.position.set(0.28, 0.15, 0.1);
    rightArm.rotation.z = -0.5;
    rightArm.rotation.x = -0.3;
    rightArm.castShadow = true;
    group.add(rightArm);

    // Legs
    const legGeo = new THREE.CapsuleGeometry(0.07, 0.12, 4, 8);
    const leftLeg = new THREE.Mesh(legGeo, furMaterial);
    leftLeg.position.set(-0.12, -0.25, 0);
    leftLeg.castShadow = true;
    group.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, furMaterial);
    rightLeg.position.set(0.12, -0.25, 0);
    rightLeg.castShadow = true;
    group.add(rightLeg);

    // Skis
    const skiLength = 1.5;
    const skiWidth = 0.1;
    const skiHeight = 0.05;
    const skiGeometry = new THREE.BoxGeometry(skiWidth, skiHeight, skiLength);
    const skiMaterial = new THREE.MeshStandardMaterial({
      color: 0xcc3333,
      roughness: 0.3,
    });

    this.leftSki = new THREE.Mesh(skiGeometry, skiMaterial);
    this.leftSki.position.set(-0.12, -0.4, 0);
    this.leftSki.castShadow = true;
    group.add(this.leftSki);

    this.rightSki = new THREE.Mesh(skiGeometry, skiMaterial);
    this.rightSki.position.set(0.12, -0.4, 0);
    this.rightSki.castShadow = true;
    group.add(this.rightSki);

    // Ski poles - positioned at the bear's hands
    const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x444444, roughness: 0.3 });
    const poleGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.7, 6);

    // Left pole - starts at left hand position
    const leftPole = new THREE.Mesh(poleGeo, poleMaterial);
    leftPole.position.set(-0.38, -0.15, 0.18);
    leftPole.rotation.x = 0.3;
    leftPole.rotation.z = 0.15;
    leftPole.castShadow = true;
    group.add(leftPole);

    // Right pole - starts at right hand position
    const rightPole = new THREE.Mesh(poleGeo, poleMaterial);
    rightPole.position.set(0.38, -0.15, 0.18);
    rightPole.rotation.x = 0.3;
    rightPole.rotation.z = -0.15;
    rightPole.castShadow = true;
    group.add(rightPole);

    // Pole grips at hand level
    const gripMaterial = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
    const gripGeo = new THREE.CylinderGeometry(0.022, 0.018, 0.1, 6);

    const leftGrip = new THREE.Mesh(gripGeo, gripMaterial);
    leftGrip.position.set(-0.36, 0.15, 0.12);
    leftGrip.rotation.x = 0.3;
    leftGrip.rotation.z = 0.15;
    group.add(leftGrip);

    const rightGrip = new THREE.Mesh(gripGeo, gripMaterial);
    rightGrip.position.set(0.36, 0.15, 0.12);
    rightGrip.rotation.x = 0.3;
    rightGrip.rotation.z = -0.15;
    group.add(rightGrip);

    // Pole baskets (circles at bottom of poles)
    const basketMaterial = new THREE.MeshStandardMaterial({ color: 0x666666, roughness: 0.5 });
    const basketGeo = new THREE.TorusGeometry(0.035, 0.006, 6, 12);

    const leftBasket = new THREE.Mesh(basketGeo, basketMaterial);
    leftBasket.position.set(-0.4, -0.42, 0.28);
    leftBasket.rotation.x = Math.PI / 2;
    group.add(leftBasket);

    const rightBasket = new THREE.Mesh(basketGeo, basketMaterial);
    rightBasket.position.set(0.4, -0.42, 0.28);
    rightBasket.rotation.x = Math.PI / 2;
    group.add(rightBasket);

    // Shift entire bear down to sit on skis better
    group.position.y = -0.1;

    return group;
  }

  public getPosition(): THREE.Vector3 {
    const pos = this.rigidBody.translation();
    return new THREE.Vector3(pos.x, pos.y, pos.z);
  }

  public setPosition(position: THREE.Vector3): void {
    this.rigidBody.setTranslation({ x: position.x, y: position.y, z: position.z }, true);
    this.mesh.position.copy(position);
  }

  public setRotation(quaternion: THREE.Quaternion): void {
    this.rigidBody.setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w }, true);
    this.mesh.quaternion.copy(quaternion);
  }

  public syncMeshToBody(): void {
    const pos = this.rigidBody.translation();
    const rot = this.rigidBody.rotation();
    this.mesh.position.set(pos.x, pos.y, pos.z);
    this.mesh.quaternion.set(rot.x, rot.y, rot.z, rot.w);
  }

  public setSkiRotation(steerValue: number): void {
    const maxSkiAngle = 0.35;
    const skiAngle = -steerValue * maxSkiAngle;

    this.leftSki.rotation.y = skiAngle;
    this.rightSki.rotation.y = skiAngle;
  }
}
